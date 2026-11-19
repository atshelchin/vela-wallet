// Errors from wallets, the contract and the API, said in plain words.

import { BaseError, decodeErrorResult, toFunctionSelector, type Hex } from 'viem';
import { WalletRequestError } from './dapp/link';
import { ApiError } from './api';
import { sub3Abi } from './contract';

/** Sub3Checkout custom errors (and the token's), by name. contract.test.ts checks them against the ABI. */
export const CONTRACT_ERRORS: Record<string, string> = {
	ZeroAddress: 'An address is missing.',
	UnsupportedDecimals: 'This token is not supported: it must have 6 to 18 decimals.',
	NotTreasury: 'Only the sub3 treasury can initialize this deployment.',
	AlreadyInitialized: 'This deployment is already initialized.',
	NotInitialized: 'sub3 is not open on this network yet. Try again later.',
	InvalidKey:
		'Use 1–32 lowercase letters, digits or hyphens (handles: 3–32), not starting or ending with a hyphen.',
	NameTooLong: 'Names can be at most 64 bytes.',
	UrlTooLong: 'The website address can be at most 200 bytes.',
	HandleTaken: 'This handle is already registered. Choose another one.',
	UnknownMerchant: 'This merchant does not exist.',
	NotMerchantOwner: 'Only the wallet that owns this merchant can change it.',
	NotPendingOwner: 'This wallet has no pending transfer of this merchant to accept.',
	ProductExists: 'This merchant already has a product with this key.',
	UnknownProduct: 'This product does not exist.',
	InvalidItem:
		'This item is not valid: tiers need a level, packs need credits, lifetime items need neither.',
	DuplicateItem: 'Item keys must be unique within a product.',
	TooManyItems: 'A product can have at most 32 items.',
	WrongKind: 'An item’s kind cannot change, and this checkout does not match the item’s kind.',
	PriceTooLow: 'The minimum price is $0.10.',
	UnknownItem: 'This item does not exist.',
	ItemInactive: 'This item is no longer on sale.',
	TermsChanged:
		'The price or credits changed since this page loaded. Check the new terms and pay again.',
	InvalidUnits: 'Choose between 1 and 120 months or packs.',
	PaymentOverflow: 'The payment amount is too large.',
	ZeroOrderId: 'The payment has no order id. Reload the page and try again.',
	OrderUsed: 'This payment already went through.',
	TierMismatch:
		'Another tier is running for this account (someone may have just paid for it). Nothing was charged. The page now shows what can be done: renew it, upgrade to a higher level, or switch after it ends.',
	NoActiveMembership: 'There is no running membership to upgrade. Buy the tier instead.',
	NotAnUpgrade: 'An upgrade must be to a strictly higher level.',
	MembershipChangedSinceQuote:
		'Your membership changed while you were paying, and nothing was charged. The page now shows it as it is: check it and confirm again.',
	AlreadyOwned: 'You already own this.',
	ERC20InsufficientBalance: 'Not enough funds on this network.',
	ERC20InsufficientAllowance: 'The approval was not enough. Try again.'
};

/** API error codes (§2). */
const API_CODES: Record<string, string> = {
	unauthorized: 'Your session expired. Sign in again.',
	forbidden: 'This is not allowed.',
	unknown_merchant: 'This merchant does not exist.',
	unknown_product: 'This product does not exist.',
	unknown_item: 'This item does not exist in the product.',
	unknown_order: 'This order does not exist.',
	not_found: 'Not found.',
	too_large: 'The request is too large.',
	rate_limited: 'Too many requests. Wait a minute and try again.',
	unavailable: 'The network could not be read right now. Try again in a moment.',
	internal: 'sub3 had a problem. Try again in a moment.'
};

const WALLET: Record<number, string> = {
	4001: 'You cancelled in your wallet.',
	4100: 'Your wallet did not allow this account. Reconnect and try again.',
	4200: 'Your wallet does not support this request.',
	4900: 'The connection to your phone ended. Connect again.',
	4901: 'Your wallet is on another network. Switch it and try again.',
	4902: 'Your wallet does not know this network yet.',
	[-32005]: 'Too many requests are waiting in your wallet. Finish or reject them first.'
};

const SELECTORS: [string, string][] = sub3Abi.flatMap((e) =>
	e.type === 'error'
		? [
				[
					toFunctionSelector(`${e.name}(${e.inputs.map((i) => i.type).join(',')})`).slice(2),
					e.name
				] as [string, string]
			]
		: []
);

/** The contract error behind a revert: decoded from its data, or found by name or selector in a message. */
export function contractErrorName(error: unknown): string | undefined {
	const seen = new Set<unknown>();
	let current = error as { data?: unknown; cause?: unknown; message?: string } | undefined;
	while (current && typeof current === 'object' && !seen.has(current)) {
		seen.add(current);
		const data = current.data as { errorName?: string } | Hex | undefined;
		if (data && typeof data === 'object' && data.errorName) return data.errorName;
		if (typeof data === 'string' && /^0x[0-9a-fA-F]{8}/.test(data)) {
			try {
				return decodeErrorResult({ abi: sub3Abi, data }).errorName;
			} catch {
				// not one of ours
			}
		}
		current = current.cause as typeof current;
	}
	const message = String((error as Error)?.message ?? error);
	for (const key of Object.keys(CONTRACT_ERRORS))
		if (new RegExp(`\\b${key}\\b`).test(message)) return key;
	const lower = message.toLowerCase();
	return SELECTORS.find(([selector]) => lower.includes(`0x${selector}`))?.[1];
}

export function friendly(error: unknown): string {
	if (error instanceof WalletRequestError) {
		if (error.forPerson) return error.message;
		// 4902 can also mean a known network is outside the wallet's active network space.
		// Preserve the wallet's explanation and recovery steps instead of calling it unknown.
		if (error.code === 4902 && error.message.trim()) return error.message;
		if (error.code === -32602)
			return `The wallet rejected ${error.method ?? 'the request'} because its parameters were not accepted. ${error.message}`;
		const name = contractErrorName(error);
		if (name) return CONTRACT_ERRORS[name] ?? error.message;
		return WALLET[error.code] ?? error.message;
	}
	if (error instanceof ApiError) {
		if (error.code === 'bad_request') return error.message;
		if (API_CODES[error.code]) return API_CODES[error.code];
		if (error.status === 429) return API_CODES.rate_limited;
		if (error.status >= 500) return API_CODES.unavailable;
		return error.message;
	}
	const name = contractErrorName(error);
	if (name && CONTRACT_ERRORS[name]) return CONTRACT_ERRORS[name];
	const message = (error as Error)?.message ?? String(error);
	if (error instanceof BaseError) {
		if (/insufficient funds/i.test(message)) return 'Not enough funds for the network fee.';
		return error.shortMessage;
	}
	if (/Failed to fetch|NetworkError|Load failed/i.test(message))
		return 'Could not reach sub3. Check your connection.';
	return message;
}

// Errors from wallets, the contract and the API, said in plain words.

import { BaseError, decodeErrorResult, toFunctionSelector, type Hex } from 'viem';
import { WalletRequestError } from './dapp/link';
import { ApiError } from './api';
import { sub3Abi } from './contract';
import { minPrice } from './format';
import { money, t } from './i18n/index';
import { OUTCOME_UNKNOWN } from './walletpair/wallet';

/** Sub3Checkout custom errors (and the token's), by name: each one's message, in the current language.
 *  contract.test.ts checks them against the ABI. */
export const CONTRACT_ERRORS: Record<string, () => string> = {
	ZeroAddress: () => t('errors.contractZeroAddress'),
	UnsupportedDecimals: () => t('errors.contractUnsupportedDecimals'),
	NotTreasury: () => t('errors.contractNotTreasury'),
	AlreadyInitialized: () => t('errors.contractAlreadyInitialized'),
	NotInitialized: () => t('errors.contractNotInitialized'),
	InvalidKey: () => t('errors.contractInvalidKey'),
	NameTooLong: () => t('errors.contractNameTooLong'),
	UrlTooLong: () => t('errors.contractUrlTooLong'),
	HandleTaken: () => t('errors.contractHandleTaken'),
	UnknownMerchant: () => t('errors.contractUnknownMerchant'),
	NotMerchantOwner: () => t('errors.contractNotMerchantOwner'),
	NotPendingOwner: () => t('errors.contractNotPendingOwner'),
	ProductExists: () => t('errors.contractProductExists'),
	UnknownProduct: () => t('errors.contractUnknownProduct'),
	InvalidItem: () => t('errors.contractInvalidItem'),
	DuplicateItem: () => t('errors.contractDuplicateItem'),
	TooManyItems: () => t('errors.contractTooManyItems'),
	WrongKind: () => t('errors.contractWrongKind'),
	PriceTooLow: () => t('errors.contractPriceTooLow', { price: money(minPrice(6), 6) }),
	UnknownItem: () => t('errors.contractUnknownItem'),
	ItemInactive: () => t('errors.contractItemInactive'),
	TermsChanged: () => t('errors.contractTermsChanged'),
	InvalidUnits: () => t('errors.contractInvalidUnits'),
	PaymentOverflow: () => t('errors.contractPaymentOverflow'),
	ZeroOrderId: () => t('errors.contractZeroOrderId'),
	OrderUsed: () => t('errors.contractOrderUsed'),
	TierMismatch: () => t('errors.contractTierMismatch'),
	NoActiveMembership: () => t('errors.contractNoActiveMembership'),
	NotAnUpgrade: () => t('errors.contractNotAnUpgrade'),
	MembershipChangedSinceQuote: () => t('errors.contractMembershipChangedSinceQuote'),
	AlreadyOwned: () => t('errors.contractAlreadyOwned'),
	ERC20InsufficientBalance: () => t('errors.contractInsufficientBalance'),
	ERC20InsufficientAllowance: () => t('errors.contractInsufficientAllowance')
};

/** API error codes (§2). */
const API_CODES: Record<string, () => string> = {
	unauthorized: () => t('errors.apiUnauthorized'),
	forbidden: () => t('errors.apiForbidden'),
	unknown_merchant: () => t('errors.apiUnknownMerchant'),
	unknown_product: () => t('errors.apiUnknownProduct'),
	unknown_item: () => t('errors.apiUnknownItem'),
	unknown_order: () => t('errors.apiUnknownOrder'),
	not_found: () => t('errors.apiNotFound'),
	too_large: () => t('errors.apiTooLarge'),
	rate_limited: () => t('errors.apiRateLimited'),
	unavailable: () => t('errors.apiUnavailable'),
	internal: () => t('errors.apiInternal')
};

const WALLET: Record<number, () => string> = {
	4001: () => t('errors.walletCancelled'),
	4100: () => t('errors.walletAccountNotAllowed'),
	4200: () => t('errors.walletUnsupported'),
	4900: () => t('errors.walletPhoneDisconnected'),
	4901: () => t('errors.walletOtherNetwork'),
	4902: () => t('errors.walletUnknownNetwork'),
	[-32005]: () => t('errors.walletTooManyWaiting')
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
			return error.method
				? t('errors.walletRejectedParams', { method: error.method, reason: error.message })
				: t('errors.walletRejectedParamsUnnamed', { reason: error.message });
		// sub3's own words for a request whose answer was lost (wallet.ts), compared as they are sent.
		if (error.message === OUTCOME_UNKNOWN) return t('errors.walletOutcomeUnknown');
		const name = contractErrorName(error);
		if (name) return CONTRACT_ERRORS[name]?.() ?? error.message;
		return WALLET[error.code]?.() ?? error.message;
	}
	if (error instanceof ApiError) {
		if (error.code === 'bad_request') return error.message;
		if (API_CODES[error.code]) return API_CODES[error.code]();
		if (error.status === 429) return API_CODES.rate_limited();
		if (error.status >= 500) return API_CODES.unavailable();
		return error.message;
	}
	const name = contractErrorName(error);
	if (name && CONTRACT_ERRORS[name]) return CONTRACT_ERRORS[name]();
	const message = (error as Error)?.message ?? String(error);
	if (error instanceof BaseError) {
		if (/insufficient funds/i.test(message)) return t('errors.networkFeeFunds');
		return error.shortMessage;
	}
	if (/Failed to fetch|NetworkError|Load failed/i.test(message)) return t('errors.unreachable');
	return message;
}

// Paying for an order with USDC on another network than sub3's own (INTERFACES.md §2.9), from the hosted checkout.
//
// The wallet sends no transaction and needs no gas: it signs one USDC transfer (EIP-3009) on the paying network, to
// an address that can only carry the money to this order. sub3's relayer submits it, the money crosses with Circle's
// CCTP, and the order is bought on sub3's network. The page asks the same endpoint x402 clients use.
//
// What this file keeps:
// - One signature per payment. The signed payment is remembered (sessionStorage) until it has an answer, and the
//   same one is sent again after a reload, a lost answer or "on its way": an order is bought at most once.
// - A refund, when an order can no longer be bought, arrives on sub3's network at the paying address. A wallet with
//   a key has that address on every network. A smart account may not: `accountOn` says what the address is on both
//   networks, and `sameAccount` whether paying from it is safe.

import {
	getAddress,
	hashTypedData,
	recoverAddress,
	type Address,
	type Hex,
	type TypedDataDomain
} from 'viem';
import { ApiError, type Network, type SourceNetwork } from '../api';
import { API } from '../config';
import { reader } from '../contract';
import { chainIdOf } from '../walletpair/networks/evm';
import type { WalletLink } from './link';

/** One way to pay from the endpoint's answer (`accepts[i]`), as received: it is sent back unchanged. */
export interface Accepted {
	scheme: string;
	network: string;
	asset: Address;
	amount: string;
	payTo: Address;
	maxTimeoutSeconds: number;
	extra: {
		name: string;
		version: string;
		order: Record<string, unknown>;
		transfer?: { relayFee: string; relayTo: Address; refundTo: Address; [field: string]: unknown };
	};
}

/** What paying on a source network takes, from a quote. */
export interface Crossing {
	accepted: Accepted;
	/** Everything the payer pays there, in token units. */
	amount: bigint;
	/** Of it, the fixed fee for carrying the payment. */
	relayFee: bigint;
}

/** The purchase link for an item (§2.9): `product` is `handle/key`. */
export function purchaseUrl(
	product: string,
	item: string,
	options: { user: string; refund: string; units: number; chainId: number }
): string {
	const query = new URLSearchParams({
		user: options.user,
		refund: options.refund,
		units: String(options.units),
		network: String(options.chainId)
	});
	return `${API}/v1/x402/${product}/${encodeURIComponent(item)}?${query}`;
}

/** Why a purchase link did not answer with a receipt, as the API says it. */
async function refusal(response: Response): Promise<ApiError> {
	const body = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
	return new ApiError(response.status, body.error ?? `HTTP ${response.status}`, body.code ?? '');
}

/** Asks what paying on `chainId` takes. Throws the API's refusal (409: it cannot be bought for this user now). */
export async function quoteCrossing(url: string, chainId: number): Promise<Crossing> {
	const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });
	if (response.status !== 402) throw await refusal(response);
	const body = (await response.json()) as { accepts?: Accepted[] };
	const accepted = body.accepts?.find((option) => option.network === `eip155:${chainId}`);
	if (!accepted?.extra.transfer)
		throw new ApiError(
			503,
			'Paying from this network is not available right now.',
			'crossing_unavailable'
		);
	return {
		accepted,
		amount: BigInt(accepted.amount),
		relayFee: BigInt(accepted.extra.transfer.relayFee)
	};
}

export interface Authorization {
	from: Address;
	to: Address;
	value: string;
	validAfter: string;
	validBefore: string;
	nonce: Hex;
}

const TRANSFER_TYPES = {
	TransferWithAuthorization: [
		{ name: 'from', type: 'address' },
		{ name: 'to', type: 'address' },
		{ name: 'value', type: 'uint256' },
		{ name: 'validAfter', type: 'uint256' },
		{ name: 'validBefore', type: 'uint256' },
		{ name: 'nonce', type: 'bytes32' }
	]
} as const;

function domainOf(accepted: Accepted): TypedDataDomain {
	return {
		name: accepted.extra.name,
		version: accepted.extra.version,
		chainId: Number(chainIdOf(accepted.network)),
		verifyingContract: accepted.asset
	};
}

/** The transfer the payer signs for a quote: the quoted amount to the quoted address, usable once, for a while. */
export function authorizationFor(
	accepted: Accepted,
	from: Address,
	now: number,
	nonce: Hex
): Authorization {
	return {
		from: getAddress(from),
		to: getAddress(accepted.payTo),
		value: accepted.amount,
		validAfter: '0',
		validBefore: String(now + accepted.maxTimeoutSeconds),
		nonce
	};
}

/** `eth_signTypedData_v4`'s document for that transfer (EIP-3009 under the token's own domain). */
export function typedData(accepted: Accepted, authorization: Authorization) {
	return {
		types: {
			EIP712Domain: [
				{ name: 'name', type: 'string' },
				{ name: 'version', type: 'string' },
				{ name: 'chainId', type: 'uint256' },
				{ name: 'verifyingContract', type: 'address' }
			],
			...TRANSFER_TYPES
		},
		primaryType: 'TransferWithAuthorization' as const,
		domain: domainOf(accepted),
		message: authorization
	};
}

/** Whether `signature` is the plain signature of the key behind `from`: then `from` is a wallet with a key, and
 *  the same address on every network. Anything else is a contract account's signature. */
export async function isKeySignature(
	accepted: Accepted,
	authorization: Authorization,
	signature: Hex
): Promise<boolean> {
	if (signature.length !== 132) return false;
	try {
		const hash = hashTypedData({
			domain: domainOf(accepted),
			types: TRANSFER_TYPES,
			primaryType: 'TransferWithAuthorization',
			message: {
				...authorization,
				value: BigInt(authorization.value),
				validAfter: BigInt(authorization.validAfter),
				validBefore: BigInt(authorization.validBefore)
			}
		});
		const signer = await recoverAddress({ hash, signature });
		return signer.toLowerCase() === authorization.from.toLowerCase();
	} catch {
		return false;
	}
}

/** The x402 payment for the endpoint's `PAYMENT-SIGNATURE` header: standard base64 of its JSON. */
export function paymentHeader(
	accepted: Accepted,
	authorization: Authorization,
	signature: Hex
): string {
	const json = JSON.stringify({
		x402Version: 2,
		accepted,
		payload: { authorization, signature }
	});
	return btoa(String.fromCharCode(...new TextEncoder().encode(json)));
}

// --- what the paying address is on both networks ---

export interface AccountOn {
	/** The contract code at the address on sub3's network and on the paying one ("0x": none). */
	here: Hex;
	there: Hex;
}

export async function accountOn(
	network: Pick<Network, 'chainId'>,
	source: Pick<SourceNetwork, 'chainId'>,
	address: Address
): Promise<AccountOn> {
	const [here, there] = await Promise.all([
		reader(network).getCode({ address }),
		reader(source).getCode({ address })
	]);
	return { here: here ?? '0x', there: there ?? '0x' };
}

export type SameAccount =
	/** No contract on either network: a wallet with a key, or a smart account not created yet. The signature tells. */
	| 'key-or-new'
	/** The same contract on both networks. */
	| 'same-contract'
	/** A contract on one network only. */
	| 'one-side'
	/** Different contracts at the address. */
	| 'different';

export function sameAccount({ here, there }: AccountOn): SameAccount {
	const none = (code: Hex) => code === '0x';
	if (none(here) && none(there)) return 'key-or-new';
	if (none(here) || none(there)) return 'one-side';
	return here.toLowerCase() === there.toLowerCase() ? 'same-contract' : 'different';
}

// --- one signed payment per order, remembered until it has an answer ---

const STORE = 'sub3.payment.v1.';

function store(): Storage | null {
	try {
		return sessionStorage;
	} catch {
		return null;
	}
}

export interface Remembered {
	url: string;
	header: string;
}

export const rememberPayment = (key: string, payment: Remembered) =>
	store()?.setItem(STORE + key, JSON.stringify(payment));
export const forgetPayment = (key: string) => store()?.removeItem(STORE + key);
export function rememberedPayment(key: string): Remembered | undefined {
	try {
		const value = JSON.parse(store()?.getItem(STORE + key) ?? 'null');
		return value?.url && value?.header ? value : undefined;
	} catch {
		return undefined;
	}
}

/** The order as the endpoint answers it (§2.5), with the transaction that bought it. */
export interface PaidOrder {
	payer: Address;
	orderId: Hex;
	user: Address;
	action: string;
	units: number;
	credits: string;
	/** The purchase on sub3's network. Paid from another network, the same transaction also receives the money. */
	transaction: Hex | null;
	/** Paid from another network: where, and the transaction that sent the money from there. */
	source?: { network: string; transaction: Hex | null };
}

const RESEND_FOR_MS = 4 * 60_000;

/**
 * Sends a signed payment and waits for its receipt. "On its way" (202) and "could not tell" (502, a network error)
 * are answered by sending the same payment again: never by signing another. Throws the API's refusal.
 */
export async function sendPayment(
	payment: Remembered,
	onwait: () => void = () => {}
): Promise<PaidOrder> {
	const started = Date.now();
	for (;;) {
		let response: Response | undefined;
		try {
			response = await fetch(payment.url, {
				headers: { 'PAYMENT-SIGNATURE': payment.header },
				signal: AbortSignal.timeout(120_000)
			});
		} catch {
			response = undefined;
		}
		if (response?.status === 200) return (await response.json()) as PaidOrder;
		// 429: sub3 is taking no more payments this minute and has done nothing with this one yet.
		const unknown =
			!response || response.status === 202 || response.status === 429 || response.status >= 500;
		if (!unknown) throw await refusal(response!);
		if (Date.now() - started > RESEND_FOR_MS)
			throw new ApiError(
				202,
				'Your payment is on its way and has not arrived yet. Nothing is lost: open this page again in a few minutes and choose “Check payment”.',
				'crossing'
			);
		onwait();
		await new Promise((done) => setTimeout(done, 3000));
	}
}

/** Asks the wallet for the signature. A wallet signs for a network only while it is on it (the caller switches). */
export async function signAuthorization(
	link: WalletLink,
	accepted: Accepted,
	authorization: Authorization
): Promise<Hex> {
	return (await link.request('eth_signTypedData_v4', [
		authorization.from,
		JSON.stringify(typedData(accepted, authorization))
	])) as Hex;
}

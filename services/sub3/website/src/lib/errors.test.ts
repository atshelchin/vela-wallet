import { expect, test } from 'vitest';
import { encodeErrorResult, RawContractError, CallExecutionError } from 'viem';
import { WalletRequestError } from './dapp/link';
import { ApiError } from './api';
import { sub3Abi } from './contract';
import { contractErrorName, friendly } from './errors';

test('preserves the wallet recovery instructions when a known network is in another space', () => {
	const message =
		"Chain 5042002 is one of Vela's testnet networks; Vela is showing its mainnet networks. " +
		'Switch to the testnet space in Vela to use it.';
	expect(friendly(new WalletRequestError(4902, message))).toBe(message);
});

test('keeps the fallback when a wallet gives no reason for a network refusal', () => {
	expect(friendly(new WalletRequestError(4902, ''))).toBe(
		'Your wallet does not know this network yet.'
	);
});

test('keeps user rejection distinct from network refusal', () => {
	expect(friendly(new WalletRequestError(4001, 'User rejected request'))).toBe(
		'You cancelled in your wallet.'
	);
});

test('invalid wallet parameters identify the request that failed', () => {
	expect(
		friendly(new WalletRequestError(-32602, 'Invalid params', 'wallet_addEthereumChain'))
	).toContain('wallet_addEthereumChain');
});

test('raw revert data from a simulation is decoded with the v2 ABI', () => {
	for (const errorName of ['TierMismatch', 'NotAnUpgrade', 'AlreadyOwned', 'HandleTaken']) {
		const data = encodeErrorResult({ abi: sub3Abi, errorName });
		const error = new CallExecutionError(new RawContractError({ data }), {});
		expect(contractErrorName(error)).toBe(errorName);
	}
	expect(friendly(new Error('reverted: MembershipChangedSinceQuote()'))).toContain('changed');
});

test('a wallet reporting a revert by selector is explained', () => {
	const data = encodeErrorResult({ abi: sub3Abi, errorName: 'TermsChanged' });
	expect(friendly(new WalletRequestError(3, `execution reverted ${data}`))).toContain(
		'price or credits changed'
	);
	expect(friendly(new WalletRequestError(-32603, 'execution reverted: ItemInactive()'))).toBe(
		'This item is no longer on sale.'
	);
});

test('API error codes are explained; unavailable never reads as unpaid', () => {
	expect(friendly(new ApiError(404, 'no such product', 'unknown_product'))).toBe(
		'This product does not exist.'
	);
	expect(friendly(new ApiError(502, 'rpc failed', 'unavailable'))).toMatch(/could not be read/);
	expect(friendly(new ApiError(400, 'units must be 1–120', 'bad_request'))).toBe(
		'units must be 1–120'
	);
	expect(friendly(new ApiError(429, 'slow down'))).toMatch(/Too many requests/);
});

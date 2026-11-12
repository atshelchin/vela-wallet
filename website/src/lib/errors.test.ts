import { expect, test } from 'vitest';
import { WalletRequestError } from './dapp/link';
import { friendly } from './errors';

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

/**
 * The engine request derived from an AirKeys request (derive.ts), and its check: the digest of
 * what the engine is handed, read back from its text, equals the digest the phone shows.
 */
import { describe, expect, it } from 'vitest';
import { withWalletChain } from '#lib/ui/deeplink.ts';
import { deriveAirKeys, digestOfRequest } from './derive.ts';
import { readAirKeys } from './read.ts';
import { bytesOf, FROM, HELLO, MAIL, request, SAFE_ETH, SAFE_USDC } from './fixtures.ts';

const derive = (r: unknown) => deriveAirKeys(readAirKeys(bytesOf(r)));

describe('the engine request', () => {
	it('a SafeTx: eth_signTypedData_v4 of the AirKeys account, the typed data as received', () => {
		const d = derive(request({ typedData: SAFE_USDC.typedData }));
		expect(d.kind).toBe('derived');
		if (d.kind !== 'derived') return;
		expect(d.shape).toBe('safe-tx');
		expect(d.chain).toBe('8453');
		const r = JSON.parse(d.request);
		expect(r).toEqual({
			method: 'eth_signTypedData_v4',
			params: [FROM.address, SAFE_USDC.typedData]
		});
		expect(d.rebuilt).toBe(SAFE_USDC.digest);
		expect(d.checks).toBe(true);
	});

	it('other typed data', () => {
		const d = derive(request({ typedData: MAIL.typedData }));
		expect(d.kind === 'derived' && d.shape).toBe('typed-data');
		expect(d.kind === 'derived' && d.checks).toBe(true);
	});

	it('a message: personal_sign [message, account]', () => {
		const d = derive(request({ message: HELLO.message }));
		expect(d.kind).toBe('derived');
		if (d.kind !== 'derived') return;
		expect(d.shape).toBe('message');
		expect(d.chain).toBe(null);
		expect(JSON.parse(d.request)).toEqual({
			method: 'personal_sign',
			params: [HELLO.message, FROM.address]
		});
		expect(d.rebuilt).toBe(HELLO.digest);
		expect(d.checks).toBe(true);
	});

	it('an invalid request: nothing derived', () => {
		expect(derive(request({ message: '0xABCD' }))).toEqual({ kind: 'none' });
	});
});

describe('the check: the digest of what the engine is handed', () => {
	const typed = JSON.stringify({
		method: 'eth_signTypedData_v4',
		params: [FROM.address, SAFE_ETH.typedData]
	});

	it('is read from the text the page hands the engine (with the envelope’s chainId)', () => {
		const handed = withWalletChain(typed, '1');
		expect(handed).not.toBe(typed);
		expect(digestOfRequest(handed, FROM.address)).toBe(SAFE_ETH.digest);
		// Typed data given as its JSON text, as wallets also send it.
		const asText = JSON.stringify({
			method: 'eth_signTypedData_v4',
			params: [FROM.address, JSON.stringify(SAFE_ETH.typedData)]
		});
		expect(digestOfRequest(asText, FROM.address)).toBe(SAFE_ETH.digest);
	});

	it('fails for another signer, another method, or changed data', () => {
		expect(digestOfRequest(typed, '0x0000000000000000000000000000000000000001')).toBe(null);
		expect(
			digestOfRequest(typed.replace('eth_signTypedData_v4', 'eth_signTypedData_v3'), FROM.address)
		).toBe(null);
		const changed = typed.replace('"nonce":7', '"nonce":8');
		expect(changed).not.toBe(typed);
		expect(digestOfRequest(changed, FROM.address)).not.toBe(SAFE_ETH.digest);
		const sign = JSON.stringify({ method: 'personal_sign', params: [HELLO.message, FROM.address] });
		expect(digestOfRequest(sign, FROM.address)).toBe(HELLO.digest);
		expect(digestOfRequest(sign, '0x0000000000000000000000000000000000000001')).toBe(null);
		expect(digestOfRequest('not json', FROM.address)).toBe(null);
	});

	it('a derivation whose request would not give the digest does not check', () => {
		// The reader's digest replaced: the engine request (the real data) no longer matches it.
		const read = readAirKeys(bytesOf(request({ typedData: SAFE_ETH.typedData })));
		const d = deriveAirKeys({ ...read, digest: SAFE_USDC.digest });
		expect(d.kind === 'derived' && d.checks).toBe(false);
	});
});

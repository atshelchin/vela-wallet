/** A deep link carries the request byte for byte, even when it is given as an object. */
import { describe, expect, it } from 'vitest';
import { decodeFragment, encodeInspection, rawMember, withWalletChain } from './deeplink.ts';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import { requestHasChain } from './report/network.ts';

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

describe('deep links', () => {
	it('keeps integers beyond 2^53 in an object request exactly', () => {
		const text =
			'{"request": {"method": "eth_sendTransaction", "params": [{"value": 123456789012345678901234567890, "data": "0x"}]}, "chain": "1"}';
		const i = decodeFragment(`#r=${b64(text)}`);
		expect(i?.request).toBe(
			'{"method": "eth_sendTransaction", "params": [{"value": 123456789012345678901234567890, "data": "0x"}]}'
		);
		expect(i?.chain).toBe('1');
	});

	it('reads a request given as text unchanged', () => {
		const i = decodeFragment(`#r=${b64(JSON.stringify({ request: '{"a": 1}' }))}`);
		expect(i?.request).toBe('{"a": 1}');
	});

	it('finds a member after strings with braces and escapes', () => {
		expect(rawMember('{"x": "}{\\\\\\"", "request": [1, {"y": 2}], "z": 3}', 'request')).toBe(
			'[1, {"y": 2}]'
		);
		expect(rawMember('{"a": 1}', 'request')).toBeNull();
	});
});

describe('the wallet’s chain beside typed data (a link’s chain)', () => {
	const typed = (domainChain: number) =>
		JSON.stringify({
			method: 'eth_signTypedData_v4',
			params: [
				'0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
				JSON.stringify({
					types: {
						EIP712Domain: [
							{ name: 'name', type: 'string' },
							{ name: 'chainId', type: 'uint256' }
						],
						Mail: [{ name: 'contents', type: 'string' }]
					},
					primaryType: 'Mail',
					domain: { name: 'Example', chainId: domainChain },
					message: { contents: 'hello' }
				})
			]
		});

	it('carries the link’s chain as the envelope’s chainId, the rest byte for byte', () => {
		const req = typed(137);
		const out = withWalletChain(req, '1');
		expect(out).toBe(`{"chainId":"0x1",${req.slice(1)}`);
		expect(JSON.parse(out).chainId).toBe('0x1');
		expect(withWalletChain(req, '0x89')).toContain('"chainId":"0x89"');
	});

	it('leaves alone a request that states its own chainId, one that is not typed data, and no chain', () => {
		const own = JSON.stringify({ ...JSON.parse(typed(137)), chainId: '0x89' });
		expect(withWalletChain(own, '1')).toBe(own);
		const tx = JSON.stringify({
			method: 'eth_sendTransaction',
			params: [{ to: '0x' + '11'.repeat(20) }]
		});
		expect(withWalletChain(tx, '1')).toBe(tx);
		expect(withWalletChain(typed(1), undefined)).toBe(typed(1));
		expect(withWalletChain(typed(1), 'mainnet')).toBe(typed(1));
		expect(withWalletChain('{not json', '1')).toBe('{not json');
	});

	it('the core then finds the typed data is for another chain than the wallet’s', async () => {
		const risks = async (request: string) => {
			const v = await inspectOffline(request);
			const r = v.result as {
				kind: string;
				value?: { signature?: { risks: { title: string }[] } };
			};
			return (r.value?.signature?.risks ?? []).map((f) => f.title);
		};
		const TITLE = 'The typed data is for another chain';
		expect(await risks(withWalletChain(typed(137), '1'))).toContain(TITLE);
		expect(await risks(withWalletChain(typed(1), '1'))).not.toContain(TITLE);
		expect(await risks(typed(137))).not.toContain(TITLE);
	});
});

describe('a bare EIP-7702 authorization in the paste box (core round 21b)', () => {
	const tuple = {
		chainId: '0x0',
		address: '0x96221423681A6d52E184D440a8eFCEbB105C7242',
		nonce: '0x0'
	};
	for (const [name, text] of [
		['the tuple', JSON.stringify(tuple)],
		['a list of one', JSON.stringify({ authorizationList: [tuple] })],
		['the method', JSON.stringify({ method: 'wallet_signAuthorization', params: [tuple] })]
	] as const)
		it(`reaches the core and reads as an authorization: ${name}`, async () => {
			const v = await inspectOffline(text);
			expect(v.can_inspect).toBe(true);
			const r = v.result as { kind: string; value?: { kind?: string } };
			expect(r.kind).toBe('Classified');
			expect(r.value?.kind).toBe('EIP-7702 authorization');
			// It names its chain (0: every chain): no network is asked for.
			expect(requestHasChain(text)).toBe(true);
		});
});

describe('a transaction entered by its hash (txhash V1)', () => {
	const link =
		'https://etherscan.io/tx/0x93f7505340545a2039a09482352e088767ca41e91a9dd0d7f1ff8f1abfd19782';
	it('carries the link as typed, and the moment only when it is "now"', () => {
		const before = decodeFragment(`#${encodeInspection({ request: link })}`);
		expect(before).toEqual({ request: link, chain: undefined, at: undefined, appData: undefined });
		const now = decodeFragment(`#${encodeInspection({ request: link, moment: 'now' })}`);
		expect(now?.moment).toBe('now');
		expect(now?.request).toBe(link);
	});
	it('never carries a rebuilt request: only the text that names the transaction', () => {
		const frag = encodeInspection({ request: link, moment: 'now' });
		const json = JSON.parse(atob(frag.slice(2).replace(/-/g, '+').replace(/_/g, '/')));
		expect(Object.keys(json).sort()).toEqual(['moment', 'request']);
		expect(json.request).toBe(link);
	});
	it('ignores any other moment', () => {
		const odd = `#r=${btoa(JSON.stringify({ request: link, moment: 'later' })).replace(/=+$/, '')}`;
		expect(decodeFragment(odd)?.moment).toBeUndefined();
	});
});

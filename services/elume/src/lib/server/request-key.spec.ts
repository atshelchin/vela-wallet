// Which request a run is, for the 24-hour rule: the core's normalised request,
// its chain and the state moment asked for; nothing read from the chain.
import { describe, expect, it } from 'vitest';
import { requestKeyOf, stateMomentOf } from './request-key.ts';

const value = (over: Record<string, unknown> = {}) => ({
	method: 'eth_sendTransaction',
	kind: 'Call',
	request: { method: null, to: '0x00000000000000000000000000000000000000aa', value_wei: '0' },
	chain: { id: 1, name: 'Ethereum' },
	digests: {
		rows: [{ term: 'Calldata Digest', digest: '0x01', covers: 'Calldata to 0xAA…', call: null }],
		gaps: []
	},
	simulation: { position: { block: 100 } },
	...over
});

describe('stateMomentOf', () => {
	it('reads latest, a block and a transaction as the API takes them', () => {
		expect(stateMomentOf('')).toBe('latest');
		expect(stateMomentOf(undefined)).toBe('latest');
		expect(stateMomentOf('LATEST')).toBe('latest');
		expect(stateMomentOf('100')).toBe('block:100');
		expect(stateMomentOf('0x64')).toBe('block:100');
		expect(stateMomentOf(`0x${'AB'.repeat(32)}`)).toBe(`tx:0x${'ab'.repeat(32)}`);
		expect(stateMomentOf('soon')).toBeNull();
	});
});

describe('requestKeyOf', () => {
	it('is the same for the same request, whatever the chain state read or the key order', async () => {
		const a = await requestKeyOf(value(), '');
		// Another block read (a reload at latest), other display text: the same request.
		const b = await requestKeyOf(
			value({
				simulation: { position: { block: 101 } },
				chain: { name: 'Mainnet', id: 1 },
				digests: {
					rows: [{ call: null, digest: '0x01', term: 'Calldata Digest', covers: 'other words' }],
					gaps: []
				}
			}),
			'latest'
		);
		expect(a).toMatch(/^[0-9a-f]{64}$/);
		expect(b).toBe(a);
	});

	it('differs for another calldata, recipient, chain or state moment', async () => {
		const base = await requestKeyOf(value(), '');
		const others = await Promise.all([
			requestKeyOf(
				value({ digests: { rows: [{ term: 'Calldata Digest', digest: '0x02' }], gaps: [] } }),
				''
			),
			requestKeyOf(value({ request: { to: '0x00000000000000000000000000000000000000bb' } }), ''),
			requestKeyOf(value({ chain: { id: 8453 } }), ''),
			requestKeyOf(value(), '123'),
			requestKeyOf(value(), `0x${'cd'.repeat(32)}`)
		]);
		for (const other of others) expect(other).not.toBe(base);
		expect(new Set(others).size).toBe(others.length);
	});

	it('is null when nothing pins the request down', async () => {
		expect(
			await requestKeyOf(value({ digests: { rows: [], gaps: [] }, request: null }), '')
		).toBeNull();
		expect(await requestKeyOf(null, '')).toBeNull();
		expect(await requestKeyOf(value(), 'soon')).toBeNull();
	});
});

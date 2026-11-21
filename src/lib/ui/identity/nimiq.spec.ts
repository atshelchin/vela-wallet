/**
 * The Nimiq identicon is the owner's wallet's (vela-wallet): the same address
 * always draws the same icon, and the hashes and colours match vela-wallet's
 * own conformance vectors (`rust/crates/vela-core/tests/vectors/identicon.json`).
 */
import { describe, expect, it, vi } from 'vitest';
import { m as makeHash, u as params } from '#lib/vendor/identicons-esm/core.js';
import { identiconSvg } from './nimiq.ts';

const HASHES: [string, string][] = [
	['test', '39522148458090'],
	['hello', '7935187296325090'],
	['NQ07 0000 0000 0000 0000 0000 0000 0000 0000', '113682528368518']
];
const COLOURS: [string, string, string, string][] = [
	['0x0000000000000000000000000000000000000000', '#88B04B', '#0582CA', '#5961A8'],
	['0xffffffffffffffffffffffffffffffffffffffff', '#795548', '#E9B213', '#1A5493'],
	['0xd8da6bf26964af9d7eed9e03e53415d37aa96045', '#1A5493', '#0582CA', '#88B04B']
];

describe('Nimiq identicons', () => {
	it('hash as vela-wallet’s vectors say', () => {
		for (const [seed, hash] of HASHES) expect(makeHash(seed), seed).toBe(hash);
	});
	it('choose the colours vela-wallet draws', () => {
		for (const [seed, main, background, accent] of COLOURS) {
			const p = (params as (s: string) => { colors: Record<string, string> })(seed);
			expect(p.colors.main.toUpperCase(), seed).toBe(main);
			expect(p.colors.background.toUpperCase(), seed).toBe(background);
			expect(p.colors.accent.toUpperCase(), seed).toBe(accent);
		}
	});
	it('draw the same address the same way, whatever its case', async () => {
		const a = await identiconSvg('0xd8da6bf26964af9d7eed9e03e53415d37aa96045');
		const b = await identiconSvg('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
		expect(a).toBe(b);
		expect(a.startsWith('<svg')).toBe(true);
		expect(await identiconSvg('0x0000000000000000000000000000000000000001')).not.toBe(a);
	});
	it('draw a checksummed address, drawn first, from its lowercased form', async () => {
		const mixed = '0xAb5801a7D398351b8bE11C439e05C5B3259aeC9B';
		const lower = mixed.toLowerCase();
		// The seed matters: the library draws the two spellings differently.
		const colours = (s: string) =>
			(params as (s: string) => { colors: Record<string, string> })(s).colors;
		expect(colours(mixed)).not.toEqual(colours(lower));
		const first = await identiconSvg(mixed);
		// A fresh cache, drawing the lowercase spelling first: the same icon.
		vi.resetModules();
		const fresh = (await import('./nimiq.ts')) as typeof import('./nimiq.ts');
		expect(await fresh.identiconSvg(lower)).toBe(first);
		expect(fresh.identiconBackground(mixed)).toBe(colours(lower).background);
	});
	it('are round: a circle clip of the full size, an id of their own', async () => {
		const a = await identiconSvg('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045');
		expect(a).toMatch(/<clipPath id="nq-[0-9a-z]+"><circle cx="80" cy="80" r="80"\/>/);
		expect(a).not.toContain('url(#a)');
		const b = await identiconSvg('0x0000000000000000000000000000000000000001');
		expect(/id="(nq-[^"]+)"/.exec(a)?.[1]).not.toBe(/id="(nq-[^"]+)"/.exec(b)?.[1]);
	});
});

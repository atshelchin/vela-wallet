import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { allowLogos, chainLogo, tokenListing } from './logos.svelte.ts';
import copies from './static-logos.json';
import { NETWORKS, searchChains } from '../report/network.ts';
import { ETHEREUM_DATA } from '#lib/hosts.ts';

const L = [
	{ id: '1', name: 'Ethereum' },
	{ id: '5042002', name: 'Arc Network Testnet' },
	{ id: '42161', name: 'Arbitrum One' }
];

describe('the network list', () => {
	it('finds by name and id, best first', () => {
		expect(searchChains(L, 'arc').map((c) => c.id)).toEqual(['5042002']);
		expect(searchChains(L, '5042002')[0].id).toBe('5042002');
		expect(searchChains(L, 'ar').map((c) => c.id)).toEqual(['42161', '5042002']);
		expect(searchChains(L, 'testnet').map((c) => c.id)).toEqual(['5042002']);
		expect(searchChains(L, '  ')).toEqual([]);
	});
});

const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const USDT = '0xdAC17F958D2ee523a2206206994597C13D831ec7';
const NOT_COPIED = '0x0000000000000000000000000000000000000001';
const remote = (url: string | null | undefined) => !!url && url.startsWith(ETHEREUM_DATA);

// In this order: `allowLogos()` cannot be undone in a page's life.
describe('logos', () => {
	it("this site's copies exist for every built-in network and every listed logo", () => {
		for (const n of NETWORKS.slice(0, 6)) expect(copies.chains).toHaveProperty(n.id);
		for (const file of [...Object.values(copies.chains), ...Object.values(copies.tokens)])
			expect(fs.existsSync(`static${file}`), file).toBe(true);
		expect(copies.tokens).toHaveProperty(`1:${USDC}`);
		expect(copies.tokens).toHaveProperty(`1:${USDT.toLowerCase()}`);
	});

	it('asks the service nothing before an inspection, and never by symbol', () => {
		expect(remote(tokenListing('1', USDC)?.logo)).toBe(false);
		expect(tokenListing('1', NOT_COPIED)).toBeNull();
		expect(tokenListing('1', null)).toBeNull();
		expect(chainLogo('1')).toBe(copies.chains['1']);
		expect(chainLogo('5042002')).toBeNull();
	});

	it("a recorded case shows only this site's copies, by exact address", () => {
		allowLogos();
		expect(tokenListing('1', USDC, true)?.logo).toBe(`/showcase/logos/tokens/eip155-1/${USDC}.png`);
		expect(tokenListing('1', USDT, true)?.logo).not.toBe(tokenListing('1', USDC, true)?.logo);
		expect(tokenListing('1', NOT_COPIED, true)).toBeNull();
		expect(tokenListing('10', USDC, true)).toBeNull();
		expect(chainLogo('1', true)).toBe(copies.chains['1']);
		expect(chainLogo('5042002', true)).toBeNull();
	});

	it('a live inspection asks the service, by the checksummed address', () => {
		expect(tokenListing('1', USDC)?.logo).toBe(
			`${ETHEREUM_DATA}/assets/eip155-1/0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48/logo.png`
		);
		// A built-in network keeps its copy; another network comes from the directory.
		expect(chainLogo('8453')).toBe(copies.chains['8453']);
		expect(chainLogo('5042002')).toBe(`${ETHEREUM_DATA}/chainlogos/eip155-5042002.png`);
	});
});

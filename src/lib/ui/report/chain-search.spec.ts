// The network picker's search: what a person types finds the network, best first, in memory;
// the directory's list is fetched once (the whole file, nothing typed in it).
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { chainIndexUrl } from '#lib/hosts.ts';
import { ALCHEMY_NETWORKS } from '#lib/server/alchemy.ts';
import { CHAIN_NAMES } from '#lib/identity/name.ts';
import { NETWORKS } from './network.ts';
import {
	RULED,
	SHIPPED,
	buildIndex,
	forgetDirectory,
	loadDirectory,
	looksTestnet,
	norm,
	oneEdit,
	parseDirectory,
	queryId,
	searchNetworks
} from './chain-search.ts';
import { CHAIN_INDEX_JSON } from './chain-index.fixture.ts';

const DIR = parseDirectory(CHAIN_INDEX_JSON);
const FULL = buildIndex(DIR);
const SHIP = buildIndex(null);
const ids = (q: string, max = 12, index = FULL) =>
	searchNetworks(index, q, max).nets.map((n) => n.id);

describe('the search, query by query (the directory merged in)', () => {
	// [query, the first results, in order]
	const table: [string, string[]][] = [
		['arc', ['5042', '5042002', '1243', '1244']],
		['ARC', ['5042', '5042002', '1243', '1244']],
		['  Arc  ', ['5042', '5042002']],
		['arc test', ['5042002', '1244']],
		['arc network testnet', ['5042002']],
		['5042', ['5042', '5042002']],
		['5042002', ['5042002']],
		['0x4cef52', ['5042002']],
		['0x4CEF52', ['5042002']],
		['0x1', ['1']],
		['bsc', ['56']],
		['bnb', ['56', '97']],
		['op', ['10', '11155420']],
		['optimism', ['10', '11155420', '69']],
		['matic', ['137']],
		['polygon', ['137', '1101']],
		['avax', ['43114', '43113']],
		['x layer', ['196', '195', '1952']],
		['xlayer', ['196', '195', '1952']],
		['x-layer', ['196', '195', '1952']],
		['world chain', ['480', '4801']],
		['worldchain', ['480', '4801']],
		['arbitrum one', ['42161']],
		['robinhood', ['4663', '46630']],
		['tempo', ['4217', '42431', '42429']],
		['kaia', ['8217', '1001']],
		['bnb smart chain', ['56', '97']],
		['ethereum sepolia', ['11155111']]
	];
	for (const [q, first] of table)
		it(`"${q}" → ${first.join(', ')}`, () => {
			expect(ids(q).slice(0, first.length)).toEqual(first);
		});

	it('"arc" also finds names that merely contain it, after those that start with it', () => {
		const found = ids('arc', 50);
		for (const id of ['118', '5615', '5616', '4278608', '1578', '2013'])
			expect(found).toContain(id);
		// StarCHAIN and Panarchy contain "arc"; Arcology, Arcturus, Arcadia start with it.
		const at = (id: string) => found.indexOf(id);
		for (const starts of ['118', '5615', '5616', '4278608'])
			for (const contains of ['1578', '2013']) expect(at(starts)).toBeLessThan(at(contains));
	});

	it('one typo is forgiven only when nothing else matches, and says so', () => {
		const typo = searchNetworks(FULL, 'robnhood');
		expect(typo.closest).toBe(true);
		expect(typo.nets.map((n) => n.id).slice(0, 2)).toEqual(['4663', '46630']);
		expect(searchNetworks(FULL, 'arbitrun').nets[0].id).toBe('42161');
		// "arc" matches as typed: no typo match ("arb…") is mixed in.
		const exact = searchNetworks(FULL, 'arc');
		expect(exact.closest).toBe(false);
		expect(exact.nets.map((n) => n.id)).not.toContain('42161');
		// Two letters off: nothing.
		expect(searchNetworks(FULL, 'rbnhood').nets).toEqual([]);
	});

	it('a query that matches nothing finds nothing; an empty one, nothing', () => {
		expect(searchNetworks(FULL, 'zzqqxx')).toEqual({ nets: [], closest: false });
		expect(searchNetworks(FULL, '   ')).toEqual({ nets: [], closest: false });
		expect(searchNetworks(FULL, '-')).toEqual({ nets: [], closest: false });
	});

	it('labels testnets, and says which networks Elume has rules for', () => {
		const [arc, arcTest, other, otherTest] = searchNetworks(FULL, 'arc').nets;
		expect(arc).toMatchObject({ id: '5042', name: 'Arc', testnet: false, ruled: true });
		expect(arcTest).toMatchObject({ id: '5042002', testnet: true, ruled: true });
		expect(other).toMatchObject({ id: '1243', testnet: false, ruled: false, from: 'directory' });
		expect(otherTest).toMatchObject({ id: '1244', testnet: true, ruled: false });
		expect(looksTestnet('Arcturus Testneet')).toBe(true);
		expect(looksTestnet('Ethereum Sepolia')).toBe(true);
		expect(looksTestnet('Arcadia Mainnet')).toBe(false);
	});
});

describe('ranking', () => {
	const L = buildIndex([
		{ id: '900001', name: 'Arcadia Testnet' },
		{ id: '900002', name: 'Arc Mainnet Clone' },
		{ id: '900003', name: 'Monarch' },
		{ id: '900004', name: 'Arc' },
		{ id: '900005', name: 'Arc Clone Testnet' }
	]);

	it('an exact name first, even a directory one, then networks Elume has rules for', () => {
		// Elume's Arc and the directory's "Arc" (another chain) are both exact: Elume's first.
		expect(ids('arc', 3, L)).toEqual(['5042', '900004', '5042002']);
	});

	it('Elume’s networks before the directory’s; a name that starts with the query before one that contains it', () => {
		const found = ids('arc', 20, L);
		expect(found.indexOf('900002')).toBeLessThan(found.indexOf('900003'));
		expect(found.indexOf('5042002')).toBeLessThan(found.indexOf('900002'));
	});

	it('mainnets before testnets, a testnet right after its mainnet', () => {
		const found = ids('arc', 20, L);
		// Both exact names first; then Elume's Arc Testnet (its `of` is Elume's Arc).
		expect(found.slice(0, 3)).toEqual(['5042', '900004', '5042002']);
		// "Arc Clone Testnet" follows "Arc Mainnet Clone" (same family once "mainnet"/"testnet" go).
		expect(found[found.indexOf('900002') + 1]).toBe('900005');
		expect(found.indexOf('900001')).toBeGreaterThan(found.indexOf('900002'));
		// Unrelated testnets after the mainnets.
		expect(ids('sepolia', 20, SHIP)[0]).toBe('11155111');
	});

	it('an exact chain ID first, then the IDs it starts', () => {
		expect(ids('1', 4, SHIP)[0]).toBe('1');
		// Mainnets before testnets: Gnosis (100) before Kaia Kairos (1001).
		expect(ids('10', 3, SHIP)).toEqual(['10', '100', '1001']);
	});

	it('at most `max` results', () => {
		expect(ids('a', 5)).toHaveLength(5);
	});
});

describe('the shipped list: searchable with no network at all', () => {
	for (const [q, first] of [
		['arc', ['5042', '5042002']],
		['arc test', ['5042002']],
		['bsc', ['56']],
		['matic', ['137']],
		['op', ['10', '11155420']],
		['x layer', ['196']],
		['world chain', ['480']],
		['robinhood', ['4663']],
		['tempo', ['4217', '42431']],
		['kaia', ['8217', '1001']],
		['0x4cef52', ['5042002']]
	] as const)
		it(`"${q}" → ${first.join(', ')}`, () =>
			expect(ids(q, 12, SHIP).slice(0, first.length)).toEqual(first));

	it('is the core’s table of network rules, then the picker’s list and the relay’s', () => {
		// rust/crates/elume-core/src/simulate/chains.rs `NETWORKS`: the networks with rules of their own.
		const rust = readFileSync('rust/crates/elume-core/src/simulate/chains.rs', 'utf8');
		const table = rust.slice(rust.indexOf('pub static NETWORKS: &[Network] = &['));
		const core = [...table.slice(0, table.indexOf('\n];')).matchAll(/^\s+id: ([\d_]+),$/gm)].map(
			(m) => m[1].replace(/_/g, '')
		);
		expect(core.length).toBeGreaterThanOrEqual(20);
		expect([...RULED].sort()).toEqual([...core].sort());
		for (const n of NETWORKS)
			expect(
				SHIPPED.some((s) => s.id === n.id),
				n.name
			).toBe(true);
		for (const id of Object.keys(ALCHEMY_NETWORKS))
			expect(
				SHIPPED.some((s) => s.id === id),
				id
			).toBe(true);
		const ids = SHIPPED.map((s) => s.id);
		expect(new Set(ids).size).toBe(ids.length);
	});

	it('names each as Elume does elsewhere; the directory’s name finds it but is not shown', () => {
		for (const s of SHIPPED) {
			const featured = NETWORKS.find((n) => n.id === s.id);
			if (featured) expect(s.name, s.id).toBe(featured.name);
			else if (CHAIN_NAMES[s.id]) expect(s.name, s.id).toBe(CHAIN_NAMES[s.id]);
		}
		expect(searchNetworks(FULL, 'BNB Smart Chain Mainnet').nets[0]).toMatchObject({
			id: '56',
			name: 'BNB Chain'
		});
		// A directory network keeps the directory's name, as it gives it.
		expect(searchNetworks(FULL, 'arcturus testneet').nets[0].name).toBe('Arcturus Testneet');
	});

	it('the alias table: each alias finds one network, and renames none', () => {
		const seen = new Map<string, string>();
		for (const s of SHIPPED)
			for (const a of [s.name, ...(s.also ?? [])]) {
				const k = norm(a).replace(/ /g, '');
				expect(seen.get(k) ?? s.id, `"${a}"`).toBe(s.id);
				seen.set(k, s.id);
				expect(searchNetworks(SHIP, a).nets[0], `"${a}"`).toMatchObject({ id: s.id, name: s.name });
			}
		for (const [alias, id] of [
			['bsc', '56'],
			['binance', '56'],
			['matic', '137'],
			['pol', '137'],
			['optimism', '10'],
			['avax', '43114'],
			['xlayer', '196'],
			['okx', '196'],
			['worldchain', '480'],
			['arb', '42161'],
			['klaytn', '8217'],
			['xdai', '100'],
			['以太坊', '1']
		])
			expect(seen.get(norm(alias).replace(/ /g, '')), alias).toBe(id);
	});
});

describe('text', () => {
	it('reads IDs in decimal and hex', () => {
		expect(queryId('5042002')).toBe('5042002');
		expect(queryId('0x4cef52')).toBe('5042002');
		expect(queryId(' 0X1 ')).toBe('1');
		expect(queryId('0x')).toBe(null);
		expect(queryId('0x1')).toBe('1');
		expect(queryId('arc')).toBe(null);
	});
	it('one edit: insert, delete, change, swap', () => {
		expect(oneEdit('robnhood', 'robinhood')).toBe(true);
		expect(oneEdit('arbitrun', 'arbitrum')).toBe(true);
		expect(oneEdit('mantel', 'mantle')).toBe(true);
		expect(oneEdit('celo', 'celo')).toBe(true);
		expect(oneEdit('rbnhood', 'robinhood')).toBe(false);
		expect(oneEdit('abc', 'cba')).toBe(false);
	});
});

describe('the directory’s list', () => {
	afterEach(() => forgetDirectory());
	const ok = () => vi.fn<typeof fetch>(async () => Response.json(CHAIN_INDEX_JSON));

	it('checks what it is given: a row without an ID or a name is left out', () => {
		const list = parseDirectory({
			data: [
				{ chainId: 1, name: ' Ethereum Mainnet ' },
				{ chainId: '2', name: 'Two' },
				{ chainId: 3 },
				{ chainId: -4, name: 'Minus' },
				{ chainId: 1, name: 'Again' },
				null
			]
		});
		expect(list).toEqual([
			{ id: '1', name: 'Ethereum Mainnet', short: undefined, symbol: undefined }
		]);
		expect(() => parseDirectory({})).toThrow();
		expect(() => parseDirectory('<!doctype html>')).toThrow();
	});

	it('is fetched once for any number of keystrokes and picker openings, the whole file, nothing typed', async () => {
		const get = ok();
		const [a, b] = await Promise.all([loadDirectory(get), loadDirectory(get)]);
		expect(a).toBe(b);
		// Typing "arc", one keystroke at a time, in three pickers opened one after another.
		for (let picker = 0; picker < 3; picker++) {
			const list = await loadDirectory(get);
			const index = buildIndex(list);
			for (const q of ['a', 'ar', 'arc']) searchNetworks(index, q);
		}
		expect(get).toHaveBeenCalledTimes(1);
		expect(String(get.mock.calls[0][0])).toBe(chainIndexUrl);
		expect(get.mock.calls[0][1]).toMatchObject({
			credentials: 'omit',
			referrerPolicy: 'no-referrer'
		});
	});

	it('a failure is not kept: asked again on the next call (the next focus), then kept', async () => {
		const get = vi
			.fn(ok())
			.mockRejectedValueOnce(new TypeError('Failed to fetch'))
			.mockResolvedValueOnce(new Response('<!doctype html>', { status: 200 }))
			.mockResolvedValueOnce(new Response('', { status: 503 }));
		await expect(loadDirectory(get)).rejects.toThrow();
		await expect(loadDirectory(get)).rejects.toThrow();
		await expect(loadDirectory(get)).rejects.toThrow(/503/);
		expect((await loadDirectory(get)).length).toBe(CHAIN_INDEX_JSON.data.length);
		await loadDirectory(get);
		expect(get).toHaveBeenCalledTimes(4);
	});
});

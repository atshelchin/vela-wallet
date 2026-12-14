/**
 * Spec 111 D14: six built-in networks. A device that names a network Vela no
 * longer ships is settled once, by the core, from what this browser holds:
 * a network holding the person's money (or anything else of theirs) stays,
 * as a network they added; the rest are dropped. Nothing of theirs is hidden
 * in silence.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const kv = new Map<string, string>();
vi.mock('#lib/services/storage.ts', () => ({
	getItem: vi.fn(async (key: string) => kv.get(key) ?? null),
	setItem: vi.fn(async (key: string, value: string) => void kv.set(key, value)),
	removeItem: vi.fn(async (key: string) => void kv.delete(key))
}));

import { setItem } from '#lib/services/storage.ts';
import { CHAINS } from './chains';
import {
	ensureShownNetworks,
	getAllNetworksSync,
	getCustomChainIdsSync,
	isHiddenNetwork,
	networkRank,
	resetNetworksForTests,
	spaceNetworksSync
} from './networks';
import { RETIRED_NETWORKS_KEY } from './retired-networks';
import { SHOWN_NETWORKS_KEY } from './shown-networks';

const AVALANCHE = 43_114;
const GNOSIS = 100;
const PLUME = 98_866;
const FUJI = 43_113;
const SIX = [1, 56, 8453, 137, 42161, 5042];

const mainnets = () => spaceNetworksSync().map((n) => n.chainId);
const json = <T>(key: string): T | null => JSON.parse(kv.get(key) ?? 'null') as T | null;

function holding(chainId: number, balance: string, spam = false) {
	return {
		chain_id: chainId,
		symbol: 'X',
		name: 'X',
		balance,
		decimals: 18,
		token_address: null,
		price_usd: null,
		spam
	};
}

beforeEach(() => {
	kv.clear();
	vi.mocked(setItem).mockClear();
	resetNetworksForTests();
});

describe('the table', () => {
	it('is the six, in the core’s order, then their testnets; none shown only on the person’s word', () => {
		expect(CHAINS.filter((c) => !c.testnet).map((c) => c.chainId)).toEqual(SIX);
		expect(CHAINS.filter((c) => c.testnet).map((c) => c.chainId)).toEqual([
			11155111, 84532, 421614, 80002, 97, 5042002
		]);
		expect(CHAINS.some((c) => c.shownByDefault === false)).toBe(false);
		expect(networkRank(1)).toBe(0);
		expect(networkRank(8453)).toBeLessThan(networkRank(137));
		expect(networkRank(AVALANCHE)).toBeGreaterThan(networkRank(5042002));
	});
});

describe('a device settled once', () => {
	it('a fresh profile keeps nothing, lists the six, and stores the record', async () => {
		await ensureShownNetworks();
		expect(mainnets()).toEqual(SIX);
		expect(json(RETIRED_NETWORKS_KEY)).toEqual({ version: 1, kept: [] });
		expect(getCustomChainIdsSync()).toEqual([]);
		expect(isHiddenNetwork(PLUME)).toBe(false);
	});

	it('an Avalanche balance keeps Avalanche, as the person’s own network, with its stablecoins', async () => {
		kv.set(
			'vela.holdingsCache',
			JSON.stringify({
				'0xabc#mainnet': {
					at: 1,
					tokens: [holding(1, '0'), holding(AVALANCHE, '1000000000000000000')]
				}
			})
		);
		await ensureShownNetworks();
		expect(mainnets()).toEqual([...SIX, AVALANCHE]);
		const added = json<Record<string, unknown>[]>('vela.customNetworks') ?? [];
		expect(added).toEqual([
			expect.objectContaining({
				id: 'custom-43114',
				displayName: 'Avalanche',
				chainId: AVALANCHE,
				nativeSymbol: 'AVAX',
				rpcURL: 'https://avalanche-c-chain-rpc.publicnode.com',
				explorerURL: 'https://snowtrace.io',
				isTestnet: false
			})
		]);
		const tokens =
			json<{ chainId: number; symbol: string; networkName: string }[]>('vela.customTokens');
		expect(tokens?.map((t) => [t.chainId, t.symbol, t.networkName])).toEqual([
			[AVALANCHE, 'USDT', 'Avalanche'],
			[AVALANCHE, 'USDC', 'Avalanche']
		]);
		expect(json(RETIRED_NETWORKS_KEY)).toEqual({ version: 1, kept: [AVALANCHE] });
	});

	it('a testnet kept stays in the testnet space', async () => {
		kv.set('vela.transactionHistory', JSON.stringify([{ id: 't1', chainId: FUJI }]));
		await ensureShownNetworks();
		expect(mainnets()).toEqual(SIX);
		const fuji = getAllNetworksSync().find((n) => n.chainId === FUJI);
		expect(fuji?.isTestnet).toBe(true);
	});

	it('a spam airdrop or an empty row is not money, and the dropped network’s rows go', async () => {
		kv.set(
			'vela.holdingsCache',
			JSON.stringify({
				'0xabc#mainnet': {
					at: 1,
					tokens: [holding(1, '5'), holding(PLUME, '5', true), holding(988, '0')]
				}
			})
		);
		await ensureShownNetworks();
		expect(mainnets()).toEqual(SIX);
		const cache = json<Record<string, { tokens: { chain_id: number }[] }>>('vela.holdingsCache');
		expect(cache?.['0xabc#mainnet'].tokens.map((t) => t.chain_id)).toEqual([1]);
	});

	it('the person’s own node or their word keeps it; Vela’s own values written back do not', async () => {
		kv.set(
			'vela.networkConfig',
			JSON.stringify([
				{ chainId: 10, rpcURL: 'https://my-node.example' },
				{
					chainId: GNOSIS,
					rpcURL: 'https://rpc.gnosischain.com',
					explorerURL: 'https://gnosisscan.io'
				},
				{ chainId: 1, rpcURL: 'https://my-eth-node.example' }
			])
		);
		kv.set(SHOWN_NETWORKS_KEY, JSON.stringify({ version: 1, shown: [PLUME] }));
		await ensureShownNetworks();
		expect(mainnets()).toEqual([...SIX, 10, PLUME]);
		// Gnosis's echo of Vela's values goes with the network; the rest stay.
		const configs = json<{ chainId: number }[]>('vela.networkConfig') ?? [];
		expect(configs.map((c) => c.chainId)).toEqual([10, 1]);
		// The shown record names no retired network any more.
		expect(json(SHOWN_NETWORKS_KEY)).toEqual({ version: 1, shown: [] });
	});

	it('a stored record is final: a network deleted later is never brought back', async () => {
		kv.set(RETIRED_NETWORKS_KEY, JSON.stringify({ version: 1, kept: [AVALANCHE] }));
		kv.set(
			'vela.holdingsCache',
			JSON.stringify({ '0xabc#mainnet': { at: 1, tokens: [holding(AVALANCHE, '7')] } })
		);
		await ensureShownNetworks();
		expect(mainnets()).toEqual(SIX);
		expect(setItem).not.toHaveBeenCalledWith('vela.customNetworks', expect.any(String));
	});
});

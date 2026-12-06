/**
 * perf-5: the Ethereum Chainlink read used to gate every chain's read — one
 * slow Ethereum node held the home at "Checking…" for 42 s, and with Ethereum
 * unreachable nothing was read at all. Now each chain is read at once, and a
 * chain that needs Ethereum's price waits for it only after its own answer,
 * at most `CHAINLINK_PRICE_CAP_MS`, then prices with the last rounds known
 * (judged again by the core when used).
 *
 * The wire and the Chainlink rounds are mocked; the read plan is the core's
 * and the orchestration is the real code.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const price = vi.hoisted(() => ({
	/** What Ethereum's Chainlink read does: answer these asset prices, or never. */
	live: null as Record<string, number> | null,
	known: {} as Record<string, number>,
	asked: 0
}));

vi.mock('./rpc-pool', () => ({
	PoolFailedError: class PoolFailedError extends Error {},
	poolRpcCall: async () => ({
		result: '0x' + (10n ** 18n).toString(16).padStart(64, '0')
	}),
	getFailedRpcChains: () => new Set<number>(),
	getRateLimitedChains: () => new Set<number>()
}));

vi.mock('./abi', async (importOriginal) => {
	const actual = await importOriginal<typeof import('./abi')>();
	return {
		...actual,
		encAggregate3: () => '0x00',
		decAggregate3: (hex: string) => [{ success: true, data: hex }]
	};
});

vi.mock('./records', () => ({ loadCustomTokens: async () => [] }));

// A "round" here is the price itself, as a string: the core's judgement of
// a round is not under test, only which rounds a chain is priced with.
const asRounds = (prices: Record<string, number>) =>
	Object.fromEntries(Object.entries(prices).map(([asset, usd]) => [asset, String(usd)]));
vi.mock('./chainlink-feeds', () => ({
	readFeedRounds: () => {
		price.asked += 1;
		return price.live === null ? new Promise(() => {}) : Promise.resolve(asRounds(price.live));
	},
	lastKnownRounds: async () => asRounds(price.known),
	feedPriceUsd: (asset: string | null, rounds: Record<string, string>) =>
		asset && rounds[asset] !== undefined ? Number(rounds[asset]) : null
}));

import { CHAINLINK_PRICE_CAP_MS, clearTokenCache, fetchTokens } from './wallet-api';

const ADDRESS = '0x2C1c9400000000000000000000000000000347c23';

beforeEach(() => {
	clearTokenCache();
	price.live = null;
	price.known = {};
	vi.spyOn(console, 'log').mockImplementation(() => {});
});

describe('Ethereum’s price read never holds the chains (perf-5)', () => {
	it('a hung Ethereum read: the round ends at the cap, priced with the last known prices', async () => {
		vi.useFakeTimers();
		try {
			price.known = { ETH: 2_000 };
			let settled = false;
			const round = fetchTokens(ADDRESS, { forceRefresh: true }).then((tokens) => {
				settled = true;
				return tokens;
			});
			await vi.advanceTimersByTimeAsync(CHAINLINK_PRICE_CAP_MS - 1);
			expect(settled).toBe(false);
			await vi.advanceTimersByTimeAsync(1);
			const eth = (await round).filter((t) => t.symbol === 'ETH');
			expect(eth.length).toBeGreaterThan(0);
			expect(eth.every((t) => t.priceUsd === 2_000)).toBe(true);
		} finally {
			vi.useRealTimers();
		}
	});

	it('nothing known: the rows land unpriced at the cap, never waiting for Ethereum', async () => {
		vi.useFakeTimers();
		try {
			const round = fetchTokens(ADDRESS, { forceRefresh: true });
			await vi.advanceTimersByTimeAsync(CHAINLINK_PRICE_CAP_MS);
			const tokens = await round;
			expect(tokens.length).toBeGreaterThan(0);
			expect(tokens.every((t) => t.priceUsd === null)).toBe(true);
		} finally {
			vi.useRealTimers();
		}
	});

	it('r4D-18, spec 105: the testnet space prices nothing, so reads no price feed', async () => {
		const { networkSpace } = await import('#lib/network-space/network-space.svelte.ts');
		networkSpace.set('testnet');
		try {
			price.asked = 0;
			// No feed asked, and nothing waits for one: the round ends at once.
			await fetchTokens(ADDRESS, { forceRefresh: true });
			expect(price.asked).toBe(0);
		} finally {
			networkSpace.set('mainnet');
		}
	});

	it('an Ethereum read that answers in time is the price', async () => {
		price.live = { ETH: 3_100 };
		price.known = { ETH: 2_000 };
		const eth = (await fetchTokens(ADDRESS, { forceRefresh: true })).filter(
			(t) => t.symbol === 'ETH'
		);
		expect(eth.length).toBeGreaterThan(0);
		expect(eth.every((t) => t.priceUsd === 3_100)).toBe(true);
	});
});

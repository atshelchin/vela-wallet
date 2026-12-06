/**
 * Chainlink feeds on Ethereum mainnet, the only price source (spec 111 B5):
 * one multicall reads every feed of the core's table, and every price is the
 * core's judgement of a raw round at the moment it is used — a stale, zero or
 * missing round prices nothing, and a kept round is judged again, never
 * trusted for having been read once.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const wire = vi.hoisted(() => ({
	/** asset → [answer, updatedAt s]; an asset absent here fails its call. */
	rounds: new Map<string, [bigint, number]>(),
	fail: false,
	calls: 0,
	chains: [] as number[]
}));
const kv = vi.hoisted(() => new Map<string, string>());

vi.mock('./storage', () => ({
	getItem: async (key: string) => kv.get(key) ?? null,
	setItem: async (key: string, value: string) => void kv.set(key, value)
}));

/** `latestRoundData()`'s five words. */
function roundHex(answer: bigint, updatedAt: number): string {
	const word = (n: bigint) => (n < 0n ? (1n << 256n) + n : n).toString(16).padStart(64, '0');
	return '0x' + [1n, answer, BigInt(updatedAt), BigInt(updatedAt), 1n].map(word).join('');
}

vi.mock('./rpc-pool', () => ({
	poolRpcCall: async (_method: string, _params: unknown, chainId: number) => {
		wire.calls += 1;
		wire.chains.push(chainId);
		if (wire.fail) return { error: { code: -32000, message: 'down' } };
		return { result: 'multicall' };
	}
}));

let order: string[] = [];
vi.mock('./abi', async (original) => {
	const actual = await original<typeof import('./abi')>();
	return {
		...actual,
		encAggregate3: (calls: { target: string }[]) => {
			order = calls.map((c) => c.target);
			return '0x';
		},
		decAggregate3: () =>
			order.map((address) => {
				const asset = assetOf(address);
				const round = asset ? wire.rounds.get(asset) : undefined;
				return round
					? { success: true, data: roundHex(round[0], round[1]) }
					: { success: false, data: '0x' };
			})
	};
});

import {
	displayCurrencyCodes,
	feedPriceUsd,
	feedTable,
	readFeedRounds,
	resetFeedRoundsForTests,
	resolveDisplayRate,
	STORED_ROUNDS_KEY
} from './chainlink-feeds';

function assetOf(address: string): string | undefined {
	return feedTable().feeds.find((f) => f.address === address)?.asset;
}

const NOW_S = 1_800_000_000;
const now = () => NOW_S * 1000;

beforeEach(() => {
	resetFeedRoundsForTests();
	wire.rounds.clear();
	wire.fail = false;
	wire.calls = 0;
	wire.chains = [];
	kv.clear();
	vi.spyOn(console, 'warn').mockImplementation(() => {});
});

describe('the feed table is the core’s', () => {
	it('lives on Ethereum mainnet and offers USD plus the fiat feeds', () => {
		const table = feedTable();
		expect(table.chain_id).toBe(1);
		const fiat = table.feeds.filter((f) => f.kind === 'fiat').map((f) => f.asset);
		expect(displayCurrencyCodes()).toContain('USD');
		expect(new Set(displayCurrencyCodes())).toEqual(new Set(['USD', ...fiat]));
		// The BNB feed with no code on Ethereum (spec 111 Appendix A) is gone.
		expect(table.feeds.map((f) => f.address)).not.toContain(
			'0x14e613AC691a42F21B17a6Dc7232f070FF175d25'
		);
	});
});

describe('reading the rounds', () => {
	it('one call on chain 1 for every feed; a fresh round prices, a failed one does not', async () => {
		wire.rounds.set('ETH', [3000_00000000n, NOW_S - 60]);
		const rounds = await readFeedRounds(now);
		expect(wire.calls).toBe(1);
		expect(wire.chains).toEqual([1]);
		expect(feedPriceUsd('ETH', rounds, now())).toBe(3000);
		expect(feedPriceUsd('BTC', rounds, now())).toBeNull();
		expect(feedPriceUsd(null, rounds, now())).toBeNull();
		expect(feedPriceUsd('NOPE', rounds, now())).toBeNull();
	});

	it('a round past its heartbeat, zero or negative is "price unavailable"', async () => {
		const eth = feedTable().feeds.find((f) => f.asset === 'ETH')!;
		wire.rounds.set('ETH', [3000_00000000n, NOW_S - eth.max_age_s - 1]);
		wire.rounds.set('DAI', [0n, NOW_S - 10]);
		wire.rounds.set('USDC', [-1n, NOW_S - 10]);
		const rounds = await readFeedRounds(now);
		expect(feedPriceUsd('ETH', rounds, now())).toBeNull();
		expect(feedPriceUsd('DAI', rounds, now())).toBeNull();
		expect(feedPriceUsd('USDC', rounds, now())).toBeNull();
	});

	it('is not repeated while fresh, and a failed read answers the kept rounds, judged again', async () => {
		wire.rounds.set('ETH', [3000_00000000n, NOW_S - 60]);
		const first = await readFeedRounds(now);
		await readFeedRounds(now);
		expect(wire.calls).toBe(1);
		// The rounds are kept for the next visit, raw.
		expect(JSON.parse(kv.get(STORED_ROUNDS_KEY)!).rounds.ETH).toBe(first.ETH);

		resetFeedRoundsForTests();
		wire.fail = true;
		const kept = await readFeedRounds(now);
		expect(feedPriceUsd('ETH', kept, now())).toBe(3000);
		// A day later the same kept round prices nothing.
		expect(feedPriceUsd('ETH', kept, now() + 86_400_000)).toBeNull();
	});

	it('an old-shape stored record (prices, not rounds) reads as none', async () => {
		kv.set(STORED_ROUNDS_KEY, JSON.stringify({ prices: { ETH: 2000 }, at: Date.now() }));
		wire.fail = true;
		const rounds = await readFeedRounds(now);
		expect(rounds).toEqual({});
	});
});

describe('the display rate', () => {
	it('USD is 1 without a read; a listed currency is 1 / its feed’s answer', async () => {
		expect(await resolveDisplayRate('USD', now)).toBe(1);
		expect(wire.calls).toBe(0);
		wire.rounds.set('EUR', [1_25000000n, NOW_S - 600]);
		expect(await resolveDisplayRate('EUR', now)).toBeCloseTo(0.8, 10);
	});

	it('a currency the core does not list, or a stale round, is null — never 1', async () => {
		expect(await resolveDisplayRate('VND', now)).toBeNull();
		expect(await resolveDisplayRate('HKD', now)).toBeNull();
		wire.rounds.set('JPY', [1_000000n, NOW_S - 30 * 86_400]);
		expect(await resolveDisplayRate('JPY', now)).toBeNull();
	});
});

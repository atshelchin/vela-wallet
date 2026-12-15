/**
 * Chainlink price feeds on Ethereum mainnet — the wallet's ONLY price source
 * (spec 111 B5).
 *
 * Which feeds there are, their decimals and heartbeats, which feed prices
 * which holding, and when an answer is too old, zero or stamped in the future
 * are all the CORE's (`app::price_feeds`: `priceFeeds`, `priceFromRoundData`,
 * `displayRateFromRoundData`, the read plan's `price_feed`). This module only
 * carries bytes: one Multicall3 `aggregate3` on chain 1 that asks every feed
 * for `latestRoundData()`, and the raw 0x answers by feed asset.
 *
 * What is kept is the RAW round, never a price: a round held from an earlier
 * read (this visit's, or the one stored for the next) is judged again by the
 * core at the moment it is used, against the round's own `updatedAt`. So a
 * slow or absent Ethereum costs nothing a fresh read would not have said —
 * and a round past its heartbeat is "price unavailable", never a stale number.
 */

import {
	displayRateFromRoundData,
	priceFeeds,
	priceFromRoundData,
	type PriceFeed,
	type PriceFeedTable
} from '#lib/core/kernels.ts';
import { MULTICALL3, decAggregate3, encAggregate3, encLatestRound, type Call3 } from './abi';
import { poolRpcCall } from './rpc-pool';
import { getItem, setItem } from './storage';

/** Raw `latestRoundData()` answers by feed asset; a feed whose call failed is absent. */
export type FeedRounds = Readonly<Record<string, string>>;

/** A read this recent is not repeated (the feeds update hourly at the fastest). */
export const ROUNDS_FRESH_MS = 60_000;

/**
 * The rounds kept for the next visit — raw, and judged again when used. The
 * key the core's storage catalog files with the balances caches (perf-5's
 * last prices, now rounds); a record of the old shape reads as none.
 */
export const STORED_ROUNDS_KEY = 'vela.chainlinkPrices';

let table: PriceFeedTable | null = null;

/** The core's feed table, read once (it is compiled into the core). */
export function feedTable(): PriceFeedTable {
	table ??= priceFeeds();
	return table;
}

function feedOf(asset: string): PriceFeed | undefined {
	return feedTable().feeds.find((feed) => feed.asset === asset);
}

let kept: { rounds: FeedRounds; at: number } | null = null;
let inFlight: Promise<FeedRounds> | null = null;
let stored: Promise<FeedRounds> | null = null;

function storedRounds(): Promise<FeedRounds> {
	stored ??= (async () => {
		try {
			const raw = await getItem(STORED_ROUNDS_KEY);
			if (!raw) return {};
			const parsed = JSON.parse(raw) as { rounds?: unknown };
			const rounds: Record<string, string> = {};
			if (parsed.rounds !== null && typeof parsed.rounds === 'object') {
				for (const [asset, hex] of Object.entries(parsed.rounds as Record<string, unknown>)) {
					if (typeof hex === 'string' && /^0x[0-9a-fA-F]*$/.test(hex)) rounds[asset] = hex;
				}
			}
			return rounds;
		} catch {
			return {};
		}
	})();
	return stored;
}

/**
 * The last rounds this device read: this visit's, else the stored ones. Raw —
 * every one is judged by the core when it is used, so an old one prices
 * nothing.
 */
export async function lastKnownRounds(): Promise<FeedRounds> {
	if (kept && Object.keys(kept.rounds).length > 0) return kept.rounds;
	return storedRounds();
}

/**
 * Every feed's latest round, read in one call on Ethereum mainnet. One read
 * at a time, none repeated within {@link ROUNDS_FRESH_MS}; a read that fails
 * answers the last rounds known (judged again on use).
 */
export function readFeedRounds(now: () => number = Date.now): Promise<FeedRounds> {
	if (kept && now() - kept.at < ROUNDS_FRESH_MS) return Promise.resolve(kept.rounds);
	inFlight ??= readRounds(now).finally(() => {
		inFlight = null;
	});
	return inFlight;
}

async function readRounds(now: () => number): Promise<FeedRounds> {
	const { feeds, chain_id } = feedTable();
	try {
		const calls: Call3[] = feeds.map((feed) => ({
			target: feed.address,
			allowFailure: true,
			callData: encLatestRound()
		}));
		const response = await poolRpcCall(
			'eth_call',
			[{ to: MULTICALL3, data: encAggregate3(calls) }, 'latest'],
			chain_id
		);
		if (response.error) throw new Error(response.error.message);
		if (typeof response.result !== 'string' || response.result === '0x') {
			throw new Error('empty result');
		}
		const results = decAggregate3(response.result);
		const rounds: Record<string, string> = {};
		feeds.forEach((feed, i) => {
			const result = results[i];
			if (result?.success) rounds[feed.asset] = result.data;
		});
		kept = { rounds, at: now() };
		if (Object.keys(rounds).length > 0) {
			stored = Promise.resolve(rounds);
			void setItem(STORED_ROUNDS_KEY, JSON.stringify({ rounds })).catch(() => {});
		}
		return rounds;
	} catch (err) {
		console.warn(`[Chainlink] read failed: ${err instanceof Error ? err.message : String(err)}`);
		return lastKnownRounds();
	}
}

/**
 * The USD price of one unit of `asset` (a read-plan slot's `price_feed`), as
 * the core judges its round at `nowMs` — or `null`: no such feed, no round,
 * or a round too old, zero or from the future. Never a guess.
 */
export function feedPriceUsd(
	asset: string | null | undefined,
	rounds: FeedRounds,
	nowMs: number = Date.now()
): number | null {
	if (!asset) return null;
	const feed = feedOf(asset);
	const round = rounds[asset];
	if (feed === undefined || round === undefined) return null;
	return priceFromRoundData(round, feed.decimals, Math.floor(nowMs / 1000), feed.heartbeat_s);
}

/** The display currencies there are: USD and the fiat feeds (the core's list). */
export function displayCurrencyCodes(): string[] {
	return [...feedTable().display_currencies];
}

/**
 * US$1 in `code`, from its own feed's round as the core judges it — USD is 1;
 * `null` for a code that is not a display currency or whose round is missing
 * or stale. `null` is not 1: the core then formats in USD and refuses to
 * convert.
 */
export async function resolveDisplayRate(
	code: string,
	now: () => number = Date.now
): Promise<number | null> {
	if (code === 'USD') return 1;
	if (!feedTable().display_currencies.includes(code)) return null;
	const round = (await readFeedRounds(now))[code];
	if (round === undefined) return null;
	return displayRateFromRoundData(code, round, Math.floor(now() / 1000));
}

/** For tests: forget every round, read and table. */
export function resetFeedRoundsForTests(): void {
	kept = null;
	inFlight = null;
	stored = null;
	table = null;
}

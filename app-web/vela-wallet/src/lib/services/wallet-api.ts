// Ported from src/services/wallet-api.ts @ c13e89d4 (spec 025). Import seams
// only; the multicall pipeline is verbatim, the pricing is spec 111's.
/**
 * On-chain asset query engine.
 *
 * Direct on-chain queries using Multicall3. Each network is queried with a
 * single eth_call containing every balance its read plan names.
 *
 * Architecture:
 *   1. What to read per chain is the core's read plan (native coin, the
 *      built-in stablecoins, the person's tokens), each slot naming the
 *      Chainlink feed that prices it, or none
 *   2. Query balances via Multicall3 (one RPC call per network)
 *   3. Price each slot from its feed's round on Ethereum mainnet, as the core
 *      judges it (`chainlink-feeds.ts`) — no feed, or a stale round, is
 *      "price unavailable", never a number (spec 111 B5)
 *   4. Filter to non-zero balances, sort by USD value
 */

import type { APIToken, CustomToken } from './tokens-model';
import { tokenUsdValue, tokenChainId, isNativeToken } from './tokens-model';
import { networkSpace } from '#lib/network-space/network-space.svelte.ts';
import { spaceNetworksSync, networkId, chainName, nativeSymbol } from './networks';
import { loadCustomTokens } from './records';
import { poolRpcCall, getFailedRpcChains, PoolFailedError } from './rpc-pool';
import { priceShouldNull } from './fault-injection';
import { balanceChainReadDeadlineMs, balanceReadPlan } from '#lib/core/kernels.ts';
import { feedPriceUsd, lastKnownRounds, readFeedRounds, type FeedRounds } from './chainlink-feeds';
import {
	MULTICALL3,
	encAggregate3,
	decAggregate3,
	encBalanceOf,
	encDecimals,
	encGetEthBalance,
	decU256,
	decU8,
	type Call3,
	type McResult
} from './abi';

// ---------------------------------------------------------------------------
// Named holdings rule.
//
// `sortAndFilterHoldings` is ALSO implemented in `rust/crates/vela-core/src/
// app/balance_dashboard.rs` (`sort_by_usd_desc` + the
// `token_balance_double(...) > 0.0` merge filter) — the core re-applies it on
// web, and Hermes has no wasm so this file stays native's only
// implementation.
// ---------------------------------------------------------------------------

/**
 * Holdings as every surface consumes them: zero balances dropped (unless the
 * caller asked for the superset), most valuable first.
 */
export function sortAndFilterHoldings(
	tokens: APIToken[],
	includeZeroBalance?: boolean
): APIToken[] {
	return tokens
		.filter((t) => includeZeroBalance || parseFloat(t.balance) > 0)
		.sort((a, b) => tokenUsdValue(b) - tokenUsdValue(a));
}

/**
 * A chain whose RPC never answered this round. Deliberately distinct from a
 * chain that answered with nothing: the first means "unknown", the second
 * means "empty", and collapsing the two is what made held tokens disappear
 * from the Assets list and from the total (issue 196).
 */
class ChainUnreachableError extends Error {
	readonly chainId: number;
	constructor(chainId: number, options?: ErrorOptions) {
		super(`chain ${chainId} did not answer`, options);
		this.name = 'ChainUnreachableError';
		this.chainId = chainId;
	}
}

/**
 * Whether a chain's read failed INSIDE the app — nothing of it left the
 * device (PR 2 note 11, issue 483): the request pool faulted or never booted
 * (`PoolFailedError.internal`, which `vela.faultPool(chain)` stands in for),
 * or this code threw before a request was built or sent (a read plan or an
 * encode that broke). Home says that as Vela's own fault, never "Can't reach
 * Ethereum". A chain that did not answer — every node away or rate-limited,
 * an RPC error, an empty or unreadable answer (`ChainUnreachableError` over
 * anything but an internal pool fault), or the per-chain deadline — is the
 * network's.
 */
export function readFailedInsideApp(error: unknown): boolean {
	if (error instanceof ChainUnreachableError) {
		const cause = error.cause;
		return cause instanceof PoolFailedError && cause.internal;
	}
	if (error instanceof PoolFailedError) return error.internal;
	return true;
}

/**
 * The previous snapshot's holdings on chains that did not answer, kept
 * alongside the ones that did.
 *
 * The core's streaming merge already holds a chain's last value while it is
 * in flight (`chain_assets_arrived`, invariant ④), but the settled list
 * replaces everything — so before this, one round in which Gnosis or Base
 * timed out removed those tokens from the Assets list and dropped their
 * value out of the Total balance, while the send picker, which snapshots the
 * same fetch at a different moment, still listed them. A chain that ANSWERED
 * stays authoritative: tokens it no longer reports really have been spent.
 */
export function carryOverUnansweredChains(
	previous: readonly APIToken[],
	fresh: readonly APIToken[],
	answeredChainIds: ReadonlySet<number>
): APIToken[] {
	const carried = previous.filter((t) => !answeredChainIds.has(tokenChainId(t)));
	return carried.length === 0 ? [...fresh] : [...fresh, ...carried];
}

// ---------------------------------------------------------------------------
// Cache (same interface as before)
// ---------------------------------------------------------------------------

const TOKEN_CACHE_TTL_MS = 5 * 60 * 1000; // 5 min

type TokenCacheEntry = {
	fetchedAt: number;
	tokens: APIToken[];
	inFlight?: Promise<APIToken[]>;
	/**
	 * The chains the in-flight round could not read, known once it lands. A
	 * caller that JOINED that round hears them too: it used to get the tokens
	 * alone, and a balance-machine fetch that joined a launch-time blip
	 * reported "every chain answered", which the machine took at its word.
	 * `internal`: the subset whose read never left the app (PR 2 note 11).
	 */
	inFlightFailed?: Promise<FailedChains>;
	/**
	 * home-20: the in-flight round's streaming, for every caller — its first
	 * caller and every one that joined it. The home's balance round used to
	 * join a round the activity scan had started without `onProgress` and
	 * heard nothing until the slowest network answered: a new wallet showed
	 * no figure for 10 s while Gnosis had answered in one.
	 */
	inFlightProgress?: ProgressFanout;
};

/** One round's partial snapshots, handed to everyone listening to it. */
type ProgressFanout = {
	listeners: Set<(tokens: APIToken[]) => void>;
	/** The latest snapshot, for a caller that joins after it was sent. */
	last: APIToken[] | null;
};

const tokenCache = new Map<string, TokenCacheEntry>();

export type FetchTokensOptions = {
	forceRefresh?: boolean;
	maxAgeMs?: number;
	/** Include tokens with zero balance (for managing watchlist). Default: false. */
	includeZeroBalance?: boolean;
	/** Called each time a chain finishes, with the accumulated tokens so far (sorted by USD value). */
	onProgress?: (tokens: APIToken[]) => void;
	/**
	 * Called after all chains finish, with the chain IDs this round could not
	 * read — and, second, the subset whose read never left the app
	 * (`readFailedInsideApp`, PR 2 note 11): never "can't reach" those — and,
	 * third, the subset that was not read because its token list could not be
	 * loaded (PR 3 note 4) — always empty since the lists are built in (spec
	 * 111 B4); the balance machine still names the slot.
	 */
	onFailedChains?: (chainIds: number[], internalIds: number[], registryIds: number[]) => void;
	/**
	 * r10-1: called when the answer is the TTL cache's, with the time those rows
	 * were read — no network was asked, so the balance machine stamps that time
	 * (`read_at_ms`), never "Updated now" (offline, a cache hit said "now").
	 */
	onCached?: (fetchedAt: number) => void;
};

/**
 * The chains a round could not read, which of them failed inside the app, and
 * which were not read for want of their token list.
 */
type FailedChains = { failed: number[]; internal: number[]; registry: number[] };

// ---------------------------------------------------------------------------
// Public API (same interface as before)
// ---------------------------------------------------------------------------

/** Fetch token balances across all supported networks. */
export async function fetchTokens(
	address: string,
	options: FetchTokensOptions = {}
): Promise<APIToken[]> {
	const cacheKey = tokenCacheKey(address);
	const maxAgeMs = options.maxAgeMs ?? TOKEN_CACHE_TTL_MS;
	const cached = tokenCache.get(cacheKey);
	const now = Date.now();

	// includeZeroBalance bypasses cache (different result set)
	if (!options.forceRefresh && !options.includeZeroBalance && cached) {
		if (cached.inFlight) {
			const fanout = cached.inFlightProgress;
			const listen = options.onProgress;
			if (fanout && listen) {
				if (fanout.last) listen(cloneTokens(fanout.last));
				fanout.listeners.add(listen);
			}
			const tokens = await cached.inFlight.finally(() => {
				if (listen) fanout?.listeners.delete(listen);
			});
			const none: FailedChains = { failed: [], internal: [], registry: [] };
			const { failed, internal, registry } =
				(await cached.inFlightFailed?.catch(() => none)) ?? none;
			if (failed.length > 0) options.onFailedChains?.(failed, internal, registry);
			return cloneTokens(tokens);
		}
		if (now - cached.fetchedAt < maxAgeMs) {
			options.onCached?.(cached.fetchedAt);
			return cloneTokens(cached.tokens);
		}
	}

	let partial = false;
	let failedIds: FailedChains = { failed: [], internal: [], registry: [] };
	const fanout: ProgressFanout = {
		listeners: new Set(options.onProgress ? [options.onProgress] : []),
		last: null
	};
	const request = fetchAllChainTokens(
		address,
		// The snapshot a chain falls back to when it does not answer. The
		// zero-balance superset is a different result set with its own
		// (uncached) shape, so it carries nothing over.
		options.includeZeroBalance ? [] : (cached?.tokens ?? []),
		(tokens) => {
			fanout.last = tokens;
			for (const listen of [...fanout.listeners]) listen(cloneTokens(tokens));
		},
		(ids, internal, registry) => {
			partial = ids.length > 0;
			failedIds = { failed: ids, internal, registry };
			options.onFailedChains?.(ids, internal, registry);
		},
		options.includeZeroBalance
	);
	const requestFailed = request.then(() => failedIds);

	// Don't pollute the main cache with includeZeroBalance results
	if (!options.includeZeroBalance) {
		tokenCache.set(cacheKey, {
			fetchedAt: cached?.fetchedAt ?? 0,
			tokens: cached?.tokens ?? [],
			inFlight: request,
			inFlightFailed: requestFailed,
			inFlightProgress: fanout
		});
	}

	try {
		const tokens = await request;
		if (!options.includeZeroBalance) {
			// A round some chain did not answer is kept as the carry-over
			// snapshot, but NOT as fresh: served from the cache it reports no
			// failures (`onFailedChains` never fires on a hit), so the balance
			// machine's silent retry used to be told that a launch-time proxy
			// blip — every chain down, nothing known — was a complete, empty
			// wallet, and nothing ever re-read it (Send's retry-once rule could
			// not see the round had reached nothing). Only a complete round
			// may be held, the rule the fee-signal cache keeps too.
			// r12-3: and a partial round is never fresh at all. It kept the
			// previous complete round's time, so for that round's five minutes
			// every non-forced read (a focus, the poll) was a hit that said
			// "every chain answered" over the chain that had just failed.
			tokenCache.set(cacheKey, {
				fetchedAt: partial ? 0 : Date.now(),
				tokens
			});
		}
		return cloneTokens(tokens);
	} catch (error) {
		if (cached?.tokens.length) {
			tokenCache.set(cacheKey, cached);
		} else {
			tokenCache.delete(cacheKey);
		}
		throw error;
	}
}

/**
 * One cache entry per account and space (spec 105): the two spaces read
 * different networks, and one's holdings must never stand in for the other's.
 */
function tokenCacheKey(address: string): string {
	return `${address.trim().toLowerCase()}#${networkSpace.current}`;
}

export function clearTokenCache(address?: string): void {
	if (!address) return tokenCache.clear();
	for (const space of ['mainnet', 'testnet']) {
		tokenCache.delete(`${address.trim().toLowerCase()}#${space}`);
	}
}

/**
 * Synchronously read the ERC-20 token addresses the user is known to hold on a
 * chain, from the in-memory token cache (lowercased). Empty when the cache is
 * cold — never triggers a fetch. Used by transaction simulation to trust a
 * *received* token the user already holds (a real token, not a spoofed one).
 */
export function getCachedHeldTokens(address: string | undefined, chainId: number): string[] {
	if (!address) return [];
	const entry = tokenCache.get(tokenCacheKey(address));
	if (!entry?.tokens?.length) return [];
	const out: string[] = [];
	for (const t of entry.tokens) {
		if (tokenChainId(t) === chainId && !isNativeToken(t) && t.tokenAddress) {
			out.push(t.tokenAddress.toLowerCase());
		}
	}
	return out;
}

/**
 * Synchronously read what this wallet thinks one native coin is worth on a
 * chain, from the same in-memory balances cache — `null` when the cache is
 * cold or the price could not be found. Never triggers a fetch.
 *
 * Issue 682. The relay's in-band quote carries `usdPrice: null` for any coin
 * its price feed does not know, and a network the user ADDED is almost never
 * in that feed. The core then fell back to a blind flat 0.001 of the coin for
 * its "$0.01 worth" minimum: on XLayer's OKB (~$120) that is $0.12, twelve
 * times the cent, on every send. This wallet knew the price the whole time —
 * it is what the fee line renders "≈$0.12" from, read from the coin's
 * Chainlink feed on Ethereum (spec 111 B5) and stored on the native row of
 * the balances feed. `fee-executor.ts` hands it to the
 * core, which uses it for that MINIMUM ONLY.
 *
 * Deliberately the same source the send screen already trusts (the second rung
 * of `live-send.ts`'s `feeUnitPriceUsd`), not a third price of our own: two
 * prices for one coin is how a screen and a signature start disagreeing.
 *
 * WHAT THIS DOES NOT COVER, said plainly so nobody reads more into it. Two
 * things must both hold for an answer: the balances cache is warm for this
 * account (so the wallet's own screens, which fetch it — not the dApp request
 * window, which loads fresh and never does), and the coin has a Chainlink feed
 * whose round is fresh. A coin without one (a network someone added, OKB,
 * MNT…) answers `null`, and the core falls back to its blind floor there.
 */
export function getCachedNativePriceUsd(
	address: string | undefined,
	chainId: number
): number | null {
	if (!address) return null;
	const entry = tokenCache.get(tokenCacheKey(address));
	if (!entry?.tokens?.length) return null;
	const native = entry.tokens.find((t) => tokenChainId(t) === chainId && isNativeToken(t));
	const price = native?.priceUsd ?? null;
	// A zero or negative "price" is not a price — it must fall through to the
	// core's blind floor, never be used to value a cent.
	return price !== null && price > 0 ? price : null;
}

// ---------------------------------------------------------------------------
// Core: orchestrate all chains
// ---------------------------------------------------------------------------

type ChainOutcome = { answered: boolean; tokens: APIToken[] };

/**
 * How long a round waits for Ethereum's Chainlink read before pricing with the
 * last rounds it knew (perf-5). A chain that needs one waits at most this
 * long after its own answer — never for Ethereum's whole failover.
 */
export const CHAINLINK_PRICE_CAP_MS = 2_500;

/**
 * `live`, or — once {@link CHAINLINK_PRICE_CAP_MS} has passed, or the read
 * came back empty — the last rounds this device read (`lastKnownRounds`:
 * memory, then storage). Rounds, not prices: each is judged by the core when
 * it prices, so a kept round past its heartbeat prices nothing. The live read
 * is not abandoned: it lands in the kept rounds, and the next round uses it.
 */
export function cappedFeedRounds(
	live: Promise<FeedRounds>,
	capMs = CHAINLINK_PRICE_CAP_MS
): Promise<FeedRounds> {
	return new Promise((resolve) => {
		let done = false;
		const settle = (rounds: FeedRounds) => {
			if (done) return;
			done = true;
			clearTimeout(timer);
			resolve(rounds);
		};
		const fallback = () => {
			void lastKnownRounds().then(settle, () => settle({}));
		};
		const timer = setTimeout(fallback, capMs);
		live.then((rounds) => (Object.keys(rounds).length > 0 ? settle(rounds) : fallback()), fallback);
	});
}

async function fetchAllChainTokens(
	address: string,
	previous: readonly APIToken[],
	onProgress?: (tokens: APIToken[]) => void,
	onFailedChains?: (chainIds: number[], internalIds: number[], registryIds: number[]) => void,
	includeZeroBalance?: boolean
): Promise<APIToken[]> {
	// Phase 1: the person's tokens (local). The Ethereum Chainlink rounds are
	// NOT waited for here (perf-5): every chain's read used to start only once
	// Ethereum had answered, so one slow Ethereum node held the whole home at
	// "Checking…" for 42 s, and with Ethereum unreachable nothing was read at
	// all. They are read beside the chains, capped, and a chain that needs one
	// waits for it only after its own answer is in.
	const customTokens = await loadCustomTokens();
	// Spec 105: nothing in the testnet space is priced, so nothing reads
	// Ethereum's price feeds there (r4D-18: a mainnet node, and its chain
	// document, on every testnet-space load).
	const rounds =
		networkSpace.current === 'testnet'
			? Promise.resolve<FeedRounds>({})
			: cappedFeedRounds(readFeedRounds());

	// Phase 2: query each chain in parallel, streaming results as each chain finishes
	const networks = spaceNetworksSync();
	const accumulated: APIToken[] = [];
	const answered = new Set<number>();
	/** Chains whose read failed inside the app this round (PR 2 note 11). */
	const insideApp = new Set<number>();
	const carryable = new Set(previous.map(tokenChainId));

	const sortAndFilter = () =>
		sortAndFilterHoldings(
			carryOverUnansweredChains(previous, accumulated, answered),
			includeZeroBalance
		);

	// Cap each chain so one dead/slow RPC can't hold the whole fetch (a chain
	// with no healthy endpoint can otherwise burn ~60s on sequential failover).
	// A capped-out chain contributes nothing this round and is retried next time.
	// The cap is the core's (spec 092), the same on every shell.
	const PER_CHAIN_TIMEOUT_MS = balanceChainReadDeadlineMs();
	await Promise.allSettled(
		networks.map((net) => {
			const chainTokensP: Promise<ChainOutcome> = queryChainAssets(
				address,
				net.chainId,
				customTokens.filter((ct) => ct.chainId === net.chainId),
				rounds
			).then(
				(tokens) => ({ answered: true, tokens }),
				(error: unknown) => {
					if (readFailedInsideApp(error)) insideApp.add(net.chainId);
					return { answered: false, tokens: [] };
				}
			);
			const bounded = Promise.race([
				chainTokensP,
				new Promise<ChainOutcome>((resolve) =>
					setTimeout(() => resolve({ answered: false, tokens: [] }), PER_CHAIN_TIMEOUT_MS)
				)
			]);
			return bounded.then((outcome) => {
				// A chain that did not answer — RPC failure or the cap above —
				// keeps whatever the previous snapshot knew it held (issue 196);
				// only one that answered may shorten the list.
				if (!outcome.answered) return;
				answered.add(net.chainId);
				accumulated.push(...outcome.tokens);
				// An answered-empty chain still changes the list when it had
				// something to carry over; otherwise the snapshot is unmoved
				// and a tick would only churn the screen (issue 188).
				if (outcome.tokens.length > 0 || carryable.has(net.chainId)) {
					onProgress?.(sortAndFilter());
				}
			});
		})
	);

	// Report every chain this round could not read: the ones whose RPC
	// endpoints all failed, plus the ones that never answered (a rejection or
	// the per-chain cap). The core treats a round with any of these as partial
	// and refuses to promote its total to last-known-good — which it must,
	// now that such a round can be carrying a chain's stale holdings forward.
	const failed = networks
		.map((n) => n.chainId)
		.filter((id) => getFailedRpcChains().has(id) || !answered.has(id));
	// …and which of them never left the app: a subset, as the core's
	// `internal_chain_ids` is of `failed_chain_ids`.
	const internal = failed.filter((id) => insideApp.has(id) && !answered.has(id));
	// No chain goes unasked for want of its token list any more: the lists are
	// built in (spec 111 B4), so `registry_chain_ids` is always empty.
	if (failed.length > 0) onFailedChains?.(failed, internal, []);

	return sortAndFilter();
}

// ---------------------------------------------------------------------------
// Per-chain: build multicall, execute, decode
// ---------------------------------------------------------------------------

interface TokenSlot {
	symbol: string;
	name: string;
	contract: string | null; // null = native token
	knownDecimals: number | null;
	/** The Chainlink feed that prices it (the read plan's), or none. */
	priceFeed: string | null;
}

async function queryChainAssets(
	address: string,
	chainId: number,
	customTokens: CustomToken[],
	/**
	 * The Ethereum Chainlink rounds — a promise, awaited only once this chain
	 * has answered (perf-5): the chain's own read never waits on Ethereum's.
	 */
	roundsP: Promise<FeedRounds>
): Promise<APIToken[]> {
	// The native coin as the wallet names it; 18 decimals on every network it
	// ships and every one a person can add (EIP-3085 says so).
	const coin = nativeSymbol(chainId);

	const slots: TokenSlot[] = [];
	const calls: Call3[] = [];
	const balIdx: number[] = []; // calls index for each slot's balance
	const decIdx: (number | null)[] = []; // calls index for each slot's decimals

	// Which balances this chain's read covers, in what order, and which feed
	// prices each is the CORE's (spec 082 RE9, spec 111 B4/B5,
	// `balance_dashboard::read_plan`): the native coin (unless the chain has
	// none), the built-in stablecoins, then the person's tokens; a contract
	// once, a custom entry lending a built-in slot its saved metadata. This
	// only builds the calls.
	const plan = balanceReadPlan(
		chainId,
		customTokens.map((ct) => ({
			contract: ct.contractAddress,
			symbol: ct.symbol,
			name: ct.name,
			decimals: ct.decimals
		}))
	);
	for (const slot of plan) {
		if (slot.kind === 'native') {
			slots.push({
				symbol: coin,
				name: coin,
				contract: null,
				knownDecimals: 18,
				priceFeed: slot.price_feed
			});
			balIdx.push(calls.length);
			calls.push(mc(MULTICALL3, encGetEthBalance(address)));
			decIdx.push(null);
		} else {
			slots.push({
				symbol: slot.symbol,
				name: slot.name || slot.symbol,
				contract: slot.contract,
				knownDecimals: slot.known_decimals,
				priceFeed: slot.price_feed
			});
			pushTokenCalls(slot.contract!, slot.known_decimals);
		}
	}

	if (calls.length === 0) return [];

	// Built before the read: a batch this code could not encode never left
	// the app, and is thrown as that (`readFailedInsideApp`, PR 2 note 11) —
	// not as a chain that did not answer.
	const encoded = encAggregate3(calls);
	let results: McResult[];
	try {
		const raw = await ethCall(chainId, MULTICALL3, encoded);
		results = decAggregate3(raw);
	} catch (cause) {
		// NOT `return []` (issue 196): an empty list is how a chain says "this
		// account holds nothing here", and the core takes a settled list at
		// its word (`balance_dashboard.rs` `accept`). Returning it for an RPC
		// failure deleted that chain's holdings from the Assets list and from
		// the total. Rejecting instead lets `fetchAllChainTokens` keep the
		// last known holdings for a chain that never answered.
		throw new ChainUnreachableError(chainId, { cause });
	}

	// Prices: only a slot with a feed waits for Ethereum's rounds, and the core
	// judges each round now — a stale one is "price unavailable".
	const rounds: FeedRounds = slots.some((slot) => slot.priceFeed !== null) ? await roundsP : {};
	const now = Date.now();

	const netId = networkId(chainId);
	const netName = chainName(chainId);
	const tokens: APIToken[] = [];

	for (let i = 0; i < slots.length; i++) {
		const slot = slots[i];

		const balR = results[balIdx[i]];
		const rawBal = balR?.success ? decU256(balR.data) : 0n;

		let dec = slot.knownDecimals;
		if (dec == null && decIdx[i] != null) {
			const decR = results[decIdx[i]!];
			dec = decR?.success ? decU8(decR.data) : 18;
		}
		dec = dec ?? 18;

		tokens.push({
			network: netId,
			chainName: netName,
			symbol: slot.symbol,
			balance: formatRawBalance(rawBal, dec),
			decimals: dec,
			logo: null,
			name: slot.name,
			tokenAddress: slot.contract,
			priceUsd: feedPriceUsd(slot.priceFeed, rounds, now),
			spam: false
		});
	}

	// Dev fault injection: drop prices so held tokens still render but the total
	// undercounts — reproduces the "balance silently dropped" scenario.
	if (priceShouldNull(chainId)) {
		for (const tk of tokens) tk.priceUsd = null;
	}

	return tokens;

	/** A token's `balanceOf`, and its `decimals()` only when the plan does not know them. */
	function pushTokenCalls(contract: string, knownDecimals: number | null) {
		balIdx.push(calls.length);
		calls.push(mc(contract, encBalanceOf(address)));
		if (knownDecimals === null) {
			decIdx.push(calls.length);
			calls.push(mc(contract, encDecimals()));
		} else {
			decIdx.push(null);
		}
	}
}

// ---------------------------------------------------------------------------
// Multicall helper
// ---------------------------------------------------------------------------

function mc(target: string, callData: string): Call3 {
	return { target, allowFailure: true, callData };
}

// ---------------------------------------------------------------------------
// Balance formatting
// ---------------------------------------------------------------------------

/** Convert a raw bigint balance to a human-readable decimal string. */
function formatRawBalance(raw: bigint, decimals: number): string {
	if (raw === 0n) return '0';
	const s = raw.toString();
	if (decimals === 0) return s;

	let intPart: string;
	let decPart: string;

	if (s.length <= decimals) {
		intPart = '0';
		decPart = s.padStart(decimals, '0');
	} else {
		intPart = s.slice(0, s.length - decimals);
		decPart = s.slice(s.length - decimals);
	}

	// Trim trailing zeros
	decPart = decPart.replace(/0+$/, '');
	return decPart ? `${intPart}.${decPart}` : intPart;
}

// ---------------------------------------------------------------------------
// RPC helper (uses the global RPC pool for load balancing + failover)
// ---------------------------------------------------------------------------

async function ethCall(chainId: number, to: string, data: string): Promise<string> {
	const response = await poolRpcCall('eth_call', [{ to, data }, 'latest'], chainId);
	if (response.error) throw new Error(response.error.message);
	const result = response.result;
	if (typeof result !== 'string' || result === '0x') throw new Error('Empty result');
	return result;
}

// ---------------------------------------------------------------------------
// Utilities
// ---------------------------------------------------------------------------

function cloneTokens(tokens: APIToken[]): APIToken[] {
	return tokens.map((t) => ({ ...t }));
}

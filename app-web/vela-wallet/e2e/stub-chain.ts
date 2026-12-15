/**
 * The hermetic chain harness (spec 025 D11 / FR-108).
 *
 * Every read-path e2e runs against THIS, never a live chain: a default-deny
 * interception net over all off-origin traffic, with per-suite JSON-RPC and
 * HTTP handlers layered on top. 026's parallel-space port extends the same
 * seams with bundler stubs.
 */
import { readFileSync } from 'node:fs';
import type { Locator, Page, Route } from '@playwright/test';

/**
 * What a stub needs: somewhere to route. A `Page`, or a `BrowserContext` —
 * whose routes also cover the windows its pages open (Vela Connect's popup).
 */
export type Routable = Pick<Page, 'route'>;

export type RpcHandler = (method: string, params: unknown[], url: string) => unknown | undefined;

/**
 * Deny-by-default for everything that is not the app itself. Register BEFORE
 * any page.goto: silence about a missed stub must be a failed request, never
 * a live call escaping CI.
 */
export async function denyOffOrigin(page: Routable): Promise<void> {
	await page.route(/^https?:\/\/(?!localhost|127\.0\.0\.1)/, (route) => route.abort('failed'));
}

/**
 * The reads the wallet makes of EVERY network in the background, whatever a
 * suite is about: the deposit watch's `eth_getBalance` (home-5) and the
 * Activity scan's `eth_getLogs`. A suite that does not answer them gets what
 * a working node says of a method it does not serve — a JSON-RPC error, an
 * ANSWER — never the HTTP 500 the other unhandled methods get.
 *
 * A 500 is a transport failure to the pool, and the next endpoints of the
 * network are the shipped public nodes, which `denyOffOrigin` refuses: three
 * silent endpoints on every watch tick. Whenever five seconds then passed
 * before the stub answered anything else for that network (a loaded machine,
 * a slow first round), the pool's silence rule (r13-4) found the network
 * out of reach, and since r15-15 the home names a network found silent
 * during the first read at once: `home-truth` (webkit) listed two or three
 * extra unreachable networks beside the one it had faulted. The suite
 * faulted none of them; its stub did.
 */
const BACKGROUND_READS = new Set(['eth_getBalance', 'eth_getLogs']);

/**
 * R22 (review 1-2): a read a signing verdict stands on is asked of two
 * INDEPENDENT providers (`corroborate::provider_of`), each checked for its
 * chain id first. A stubbed network is an honest one: every `stub-rpc.test`
 * node a registry lists has a twin at `witness-rpc.test` — another provider
 * — answering exactly as it does. A suite that means one node's word, or two
 * that differ, routes the twin itself.
 */
export const WITNESS_HOST = 'witness-rpc.test';

/**
 * R22 (review 1-3): an "… anyway" or a danger confirm is HELD for the core's
 * `hold_ms` (1.5 s) — a pointer press held this long confirms it, and is a
 * plain press for a confirm the core holds for nothing.
 */
export const HOLD_PRESS_MS = 1_900;

/**
 * The same, from a script inside a page Playwright cannot drive (the side
 * panel): a held confirm is the assistive path — the first activation arms
 * it, the second confirms; a plain one is one activation. Held confirms are
 * the ones described by their hint (`aria-describedby`).
 */
/**
 * Press a confirm the way a person does: held for {@link HOLD_PRESS_MS}. A
 * window the confirm closes (a site's request window, answered) may be gone
 * before the press is let go — the press has done its work then.
 */
export async function holdPress(control: Locator, timeout = 60_000): Promise<void> {
	try {
		await control.click({ timeout, delay: HOLD_PRESS_MS });
	} catch (error) {
		if (!/has been closed/.test(String(error))) throw error;
	}
}

export const PRESS_IN_DOM =
	'const el = panel.document.querySelector(arg); el.click(); if (el.hasAttribute("aria-describedby")) el.click();';
const STUB_HOST = 'stub-rpc.test';

/** `pattern` for the witness twin of the stub host, or `null` when it names none. */
function witnessPattern(pattern: RegExp): RegExp | null {
	const source = pattern.source.replaceAll('stub-rpc\\.test', 'witness-rpc\\.test');
	return source === pattern.source ? null : new RegExp(source, pattern.flags);
}

/** A twin's URL as its stub's: a handler reads the URL it was written for. */
function asStubUrl(url: string): string {
	return url.replace(`://${WITNESS_HOST}/`, `://${STUB_HOST}/`);
}

/**
 * Spec 111: every home, send and dApp request reads whether the account is
 * active on Ethereum (`eth_getCode` on chain 1). A suite that does not answer
 * that read is about something else: its accounts are activated, as every
 * wallet that ever sent was — code at the address. A suite about activation
 * answers the read itself (its handler's answer wins).
 */
function activatedByDefault(method: string, url: string, result: unknown): unknown {
	if (result !== undefined || method !== 'eth_getCode') return result;
	return /\/rpc\/1$/.test(asStubUrl(url)) ? '0x6080' : result;
}

/**
 * Answer JSON-RPC POSTs on matching URLs; other non-matching methods 500
 * (the background reads: a JSON-RPC "method not found", see above).
 */
export async function stubJsonRpc(
	page: Routable,
	urlPattern: RegExp,
	handle: RpcHandler
): Promise<void> {
	const twin = witnessPattern(urlPattern);
	if (twin)
		await stubJsonRpc(page, twin, (method, params, url) => handle(method, params, asStubUrl(url)));
	await page.route(urlPattern, async (route: Route) => {
		const request = route.request();
		if (request.method() !== 'POST') return route.abort('failed');
		let body: { method?: string; params?: unknown[]; id?: number };
		try {
			body = JSON.parse(request.postData() ?? '{}');
		} catch {
			return route.fulfill({ status: 400, body: 'bad json' });
		}
		if (roundsGate && readsRounds(body.method ?? '', body.params ?? [])) await roundsGate;
		const result = activatedByDefault(
			body.method ?? '',
			request.url(),
			slimCoreReads(
				body.method ?? '',
				body.params ?? [],
				handle(body.method ?? '', body.params ?? [], request.url())
			)
		);
		if (result === undefined && BACKGROUND_READS.has(body.method ?? ''))
			return route.fulfill({
				contentType: 'application/json',
				body: JSON.stringify({
					jsonrpc: '2.0',
					id: body.id ?? 1,
					error: { code: -32601, message: 'the method is not available on this stub' }
				})
			});
		if (result === undefined) return route.fulfill({ status: 500, body: 'unhandled method' });
		return route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify({ jsonrpc: '2.0', id: body.id ?? 1, result })
		});
	});
}

/**
 * Spec 111: what a stubbed node's multicall answer means to the slim core.
 *
 * - Prices come only from Chainlink rounds, judged against their `updatedAt`
 *   (`app::price_feeds`): a stub's round stamped 0 is decades stale and
 *   prices nothing. A round a suite left unstamped is stamped now — a suite
 *   that means a stale one stamps it itself.
 * - Every network's read now covers its built-in stablecoins (USDC, USDT,
 *   USDT0, DAI — `token_registry`). A suite that answers every call of the
 *   batch with ONE blob (the 025/026 shape) meant the native coin and its own
 *   tokens; read as a stablecoin's balance the same blob is trillions of
 *   dollars. Under a uniform answer, a built-in stablecoin holds nothing.
 */
const LATEST_ROUND_DATA = 'feaf968c';

/** The core's Chainlink feeds on Ethereum (`price_feeds.rs`), by asset: address, decimals. */
export const PRICE_FEEDS: Record<string, { address: string; decimals: number }> =
	Object.fromEntries(
		[
			...readFileSync('../../rust/crates/vela-core/src/app/price_feeds.rs', 'utf8').matchAll(
				/feed\("([A-Z]+)", "[^"]*", "(0x[0-9a-fA-F]{40})", (\d+),/g
			)
		].map((m) => [m[1], { address: m[2].toLowerCase(), decimals: Number(m[3]) }])
	);

/** A suite's own answers for some feeds (`setFeedAnswer`), by lowercased address. */
const feedAnswers = new Map<string, bigint>();

/**
 * Answer `asset`'s feed with `answer` (in the feed's own decimals), stamped
 * fresh — or, `null`, as the suite's uniform blob again. A display
 * currency's rate is 1 / its feed's answer (EUR at 1.25 USD: €0.80 per $1).
 */
export function setFeedAnswer(asset: string, answer: bigint | null): void {
	const feed = PRICE_FEEDS[asset];
	if (!feed) throw new Error(`no feed for ${asset}`);
	if (answer === null) feedAnswers.delete(feed.address);
	else feedAnswers.set(feed.address, answer);
}

let roundsGate: Promise<void> | null = null;

/**
 * Hold every read of the Chainlink rounds until the returned release is
 * called — the prices and the display currency's rate alike: they are one
 * read on Ethereum since spec 111.
 */
export function holdFeedRounds(): () => void {
	let open = () => {};
	roundsGate = new Promise<void>((resolve) => (open = resolve));
	return () => {
		open();
		roundsGate = null;
	};
}

/** Forget every suite answer and hold (call between tests). */
export function resetFeedStubs(): void {
	feedAnswers.clear();
	roundsGate = null;
	chainClockOffsetMs = 0;
}

/**
 * How far the page's clock is from the runner's, when a suite pinned it
 * ({@link pinPageClock}): the stubbed chain stamps its rounds by the page's
 * clock, so a pinned page does not read them as stale or from the future.
 */
let chainClockOffsetMs = 0;

/** The stubbed chain's "now", epoch seconds: the page's clock. */
const chainNowS = () => Math.floor((Date.now() + chainClockOffsetMs) / 1000);

/**
 * Pin the page's clock to `atMs` (`page.clock.setSystemTime`: time flows on
 * from there) and stamp the stubbed chain's rounds by that clock. Undone by
 * {@link resetFeedStubs}.
 */
export async function pinPageClock(page: Page, atMs: number): Promise<void> {
	await page.clock.setSystemTime(atMs);
	chainClockOffsetMs = atMs - Date.now();
}
const BALANCE_OF = '70a08231';
const BUILTIN_TOKENS = new Set(
	readFileSync('../../rust/crates/vela-core/src/app/token_registry/table.rs', 'utf8').match(
		/0x[0-9a-f]{40}/g
	) ?? []
);

/** The `(target, selector)` of every call in an `aggregate3` calldata. */
function aggregateTargets(calldata: string): { target: string; selector: string }[] {
	const hex = calldata.startsWith('0x') ? calldata.slice(2) : calldata;
	if (!hex.startsWith('82ad56cb')) return [];
	const word = (pos: number) => parseInt(hex.slice(pos, pos + 64), 16);
	const lengthPos = 8 + word(8) * 2;
	const count = word(lengthPos);
	const elementsStart = lengthPos + 64;
	return Array.from({ length: count }, (_, i) => {
		const at = elementsStart + word(elementsStart + i * 64) * 2;
		const bytesAt = at + word(at + 128) * 2;
		return {
			target: '0x' + hex.slice(at + 24, at + 64).toLowerCase(),
			selector: hex.slice(bytesAt + 64, bytesAt + 72)
		};
	});
}

/** An `aggregate3` result, decoded: `(success, returnData)` per call. */
function decodeAggregate3Result(result: string): { success: boolean; data: string }[] {
	const hex = result.startsWith('0x') ? result.slice(2) : result;
	const word = (pos: number) => parseInt(hex.slice(pos, pos + 64), 16);
	const lengthPos = word(0) * 2;
	const count = word(lengthPos);
	const elementsStart = lengthPos + 64;
	return Array.from({ length: count }, (_, i) => {
		const at = elementsStart + word(elementsStart + i * 64) * 2;
		const bytesAt = at + word(at + 64) * 2;
		const length = word(bytesAt);
		return {
			success: word(at) === 1,
			data: '0x' + hex.slice(bytesAt + 64, bytesAt + 64 + length * 2)
		};
	});
}

/** Whether this request is a multicall that reads a Chainlink round. */
function readsRounds(method: string, params: unknown[]): boolean {
	if (method !== 'eth_call') return false;
	const data = (params[0] as { data?: unknown } | undefined)?.data;
	return (
		typeof data === 'string' &&
		aggregateTargets(data).some((call) => call.selector === LATEST_ROUND_DATA)
	);
}

function slimCoreReads(method: string, params: unknown[], result: unknown): unknown {
	if (method !== 'eth_call' || typeof result !== 'string') return result;
	const data = (params[0] as { data?: unknown } | undefined)?.data;
	if (typeof data !== 'string') return result;
	const calls = aggregateTargets(data);
	if (calls.length === 0) return result;
	let results: { success: boolean; data: string }[];
	try {
		results = decodeAggregate3Result(result);
	} catch {
		return result;
	}
	if (results.length !== calls.length) return result;
	const uniform = results.every(
		(r) => r.success === results[0].success && r.data === results[0].data
	);
	const now = abiWord(chainNowS());
	const zero = '0x' + abiWord(0);
	const fixed = results.map((r, i) => {
		const call = calls[i];
		if (!r.success) return r;
		if (call.selector === LATEST_ROUND_DATA) {
			const answer = feedAnswers.get(call.target);
			if (answer !== undefined) {
				return {
					success: true,
					data: '0x' + [abiWord(1), abiWord(answer), now, now, abiWord(1)].join('')
				};
			}
			const words = r.data.slice(2).match(/.{64}/g) ?? [];
			if (words.length >= 5 && BigInt('0x' + words[3]) === 0n) {
				return { success: true, data: '0x' + [words[0], words[1], now, now, words[4]].join('') };
			}
		}
		if (uniform && call.selector === BALANCE_OF && BUILTIN_TOKENS.has(call.target)) {
			return { success: true, data: zero };
		}
		return r;
	});
	return encodeAggregate3Result(fixed);
}

/** A fixed non-JSON failure (auth wall, rate limit…) on matching URLs. */
export async function stubHttpFailure(
	page: Page,
	urlPattern: RegExp,
	status: number
): Promise<void> {
	const twin = witnessPattern(urlPattern);
	if (twin) await page.route(twin, (route) => route.fulfill({ status, body: 'no' }));
	await page.route(urlPattern, (route) => route.fulfill({ status, body: 'no' }));
}

/** Read a key from the app's IndexedDB KV (the executors' storage). */
export async function readKv(page: Page, key: string): Promise<string | null> {
	return page.evaluate(
		(k) =>
			new Promise<string | null>((resolve, reject) => {
				const open = indexedDB.open('vela', 1);
				open.onupgradeneeded = () => open.result.createObjectStore('kv');
				open.onerror = () => reject(open.error);
				open.onsuccess = () => {
					const tx = open.result.transaction('kv', 'readonly');
					const get = tx.objectStore('kv').get(k);
					get.onsuccess = () => resolve(typeof get.result === 'string' ? get.result : null);
					get.onerror = () => reject(get.error);
				};
			}),
		key
	);
}

/** Drive one pool-routed read through the gated dev console. */
export async function poolCall(
	page: Page,
	method: string,
	params: unknown[],
	chainId: number
): Promise<unknown> {
	// The console arrives by DYNAMIC import after mount (so no core glue rides
	// the first-paint chunk) — a caller right after a reload must wait for it,
	// or a slow worker races the import and reads `undefined`.
	await page.waitForFunction(
		() =>
			typeof (window as unknown as { vela?: { poolCall?: unknown } }).vela?.poolCall === 'function',
		undefined,
		{ timeout: 15_000 }
	);
	return page.evaluate(
		async ({ method, params, chainId }) => {
			const vela = (
				window as unknown as {
					vela: { poolCall(m: string, p: unknown[], c: number): Promise<unknown> };
				}
			).vela;
			return vela.poolCall(method, params, chainId);
		},
		{ method, params, chainId }
	);
}

/** The legacy registry's chain (`registry_chain::REGISTRY_CHAIN`). */
const REGISTRY_CHAIN = 100;

/**
 * ABI-encode `aggregate3 -> Result[]` — the inverse of the app's
 * `decAggregate3`. A dynamic array of dynamic `(bool success, bytes
 * returnData)` tuples: head offset, length, per-element offsets relative to
 * the offsets table, then each element as [success][bytes offset=0x40][bytes
 * length][bytes data, right-padded].
 */
export function encodeAggregate3Result(results: { success: boolean; data: string }[]): string {
	const word = (n: number | bigint) => BigInt(n).toString(16).padStart(64, '0');
	const elements = results.map((r) => {
		const hex = r.data.startsWith('0x') ? r.data.slice(2) : r.data;
		const padded = hex.padEnd(Math.ceil(hex.length / 64) * 64, '0');
		return word(r.success ? 1 : 0) + word(0x40) + word(hex.length / 2) + padded;
	});
	let offset = results.length * 32;
	const offsets = elements.map((e) => {
		const here = offset;
		offset += e.length / 2;
		return word(here);
	});
	return '0x' + word(0x20) + word(results.length) + offsets.join('') + elements.join('');
}

/** How many `Call3`s an `aggregate3` calldata carries (the array length word). */
export function aggregate3CallCount(calldata: string): number {
	const hex = calldata.startsWith('0x') ? calldata.slice(2) : calldata;
	// selector (8) + head offset (64) + length (64)
	return parseInt(hex.slice(8 + 64, 8 + 128), 16);
}

/** A 32-byte word from a number/bigint, `0x`-less. */
export function abiWord(n: number | bigint): string {
	return BigInt(n).toString(16).padStart(64, '0');
}

/**
 * Seed the settings editor's per-network RPC overrides (its stored shape).
 *
 * A stub RPC on every chain is the test's plumbing, not the person's own
 * node: on a device not settled yet it would keep every Vela network shown
 * on the person's word in the lists (owner decision 2026-10-29). So the
 * device is settled first, as a fresh profile — every network shown by
 * default — unless the test settled it already.
 */
export async function seedNetworkOverrides(
	page: Page,
	entries: { chainId: number; rpcURL: string; onlyMine?: boolean }[]
): Promise<void> {
	// Spec 111 D14: the legacy registry's chain (Gnosis, 100) is no built-in
	// network any more, so a run that stubs every network in the table would
	// leave the wallet's registry reads to the public nodes. Where every entry
	// is one stub's `<base>/<chain id>`, that chain is stubbed too.
	const base = entries[0]?.rpcURL.replace(/\/\d+$/, '');
	if (
		base !== undefined &&
		entries.every((e) => e.rpcURL === `${base}/${e.chainId}`) &&
		!entries.some((e) => e.chainId === REGISTRY_CHAIN)
	) {
		entries = [...entries, { chainId: REGISTRY_CHAIN, rpcURL: `${base}/${REGISTRY_CHAIN}` }];
	}
	await page.evaluate((rows) => {
		return new Promise<void>((resolve, reject) => {
			const open = indexedDB.open('vela', 1);
			open.onupgradeneeded = () => open.result.createObjectStore('kv');
			open.onerror = () => reject(open.error);
			open.onsuccess = () => {
				const tx = open.result.transaction('kv', 'readwrite');
				const kv = tx.objectStore('kv');
				kv.put(JSON.stringify(rows), 'vela.networkConfig');
				const shown = kv.get('vela.shownNetworks');
				shown.onsuccess = () => {
					if (shown.result === undefined)
						kv.put(JSON.stringify({ version: 1, shown: [] }), 'vela.shownNetworks');
				};
				// …and settled for D14 as a fresh profile, so a stub of the
				// registry's chain is never read as a network the person kept.
				const retired = kv.get('vela.retiredNetworks');
				retired.onsuccess = () => {
					if (retired.result === undefined)
						kv.put(JSON.stringify({ version: 1, kept: [] }), 'vela.retiredNetworks');
				};
				tx.oncomplete = () => resolve();
				tx.onerror = () => reject(tx.error);
			};
		});
	}, entries);
}

// ---------------------------------------------------------------------------
// The relay (spec 026 T224)
// ---------------------------------------------------------------------------

/** What a stubbed relay answers, per JSON-RPC method. */
export type RelayHandler = (
	method: string,
	params: unknown[]
) => unknown | { error: { code: number; message: string } } | undefined;

export interface RelayRestAnswers {
	/** `/v1/account/{chainId}/{safe}` — the per-Safe gas deposit account. */
	account?: Record<string, unknown> | null;
	/** `/v1/treasury/{chainId}` — the relay's float. `null` ⇒ 404 (uncovered). */
	treasury?: Record<string, unknown> | null;
	/** `/v1/sponsor` — the silent sponsorship attempt. */
	sponsor?: Record<string, unknown> | null;
}

/**
 * Stub the relay: the ERC-4337 JSON-RPC methods the wallet speaks, plus the
 * three REST endpoints. Both halves are needed for a send — the quote and the
 * submit come over JSON-RPC, the gas account and the treasury over REST.
 *
 * `handler` answers the JSON-RPC methods; returning `undefined` falls through
 * to a null result, which is what a relay says for a receipt that has not
 * landed. Register this AFTER `stubJsonRpc` so the relay's origin wins.
 */
export async function stubRelay(
	page: Routable,
	urlPattern: RegExp,
	handler: RelayHandler,
	rest: RelayRestAnswers = {}
): Promise<void> {
	await page.route(/\/v1\/account\/(\d+)\/(0x[0-9a-fA-F]+)/, (route) => {
		if (rest.account === null) return route.fulfill({ status: 404, body: 'no account' });
		return route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify(
				rest.account ?? {
					activeDepositAddress: '0x' + 'a1'.repeat(20),
					onchainBalance: '0x2386f26fc10000', // 0.01
					spendableBalance: '0x2386f26fc10000',
					status: 'ACTIVE'
				}
			)
		});
	});
	await page.route(/\/v1\/treasury\/(\d+)/, (route) => {
		if (rest.treasury === null) return route.fulfill({ status: 404, body: 'uncovered' });
		return route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify(
				rest.treasury ?? {
					address: '0x' + 'b2'.repeat(20),
					asset: 'native',
					balance: '0x8ac7230489e80000', // 10
					floor: '0x2386f26fc10000',
					bootstrapNeeded: false
				}
			)
		});
	});
	await page.route(/\/v1\/sponsor/, (route) =>
		route.fulfill({
			contentType: 'application/json',
			body: JSON.stringify(rest.sponsor ?? { sponsored: true })
		})
	);
	await page.route(urlPattern, async (route) => {
		const request = route.request();
		if (request.method() !== 'POST') return route.fallback();
		const body = request.postDataJSON() as { id?: number; method: string; params?: unknown[] };
		const answer = handler(body.method, body.params ?? []);
		const payload =
			answer !== null && typeof answer === 'object' && 'error' in (answer as object)
				? { jsonrpc: '2.0', id: body.id ?? 1, error: (answer as { error: unknown }).error }
				: { jsonrpc: '2.0', id: body.id ?? 1, result: answer ?? null };
		return route.fulfill({ contentType: 'application/json', body: JSON.stringify(payload) });
	});
}

/**
 * A relay that quotes, accepts and confirms — the happy path, as one object.
 * `receipt` decides what the receipt poll answers: 'landed' (confirmed),
 * 'pending' (accepted, no receipt yet) or 'failed' (reverted on-chain).
 */
export function happyRelay(
	userOpHash: string,
	txHash: string,
	receipt: () => 'landed' | 'pending' | 'failed' = () => 'landed'
): RelayHandler {
	return (method) => {
		switch (method) {
			case 'pimlico_getUserOperationGasPrice':
				return {
					slow: { maxFeePerGas: '0x3b9aca00', maxPriorityFeePerGas: '0x3b9aca00' },
					standard: { maxFeePerGas: '0x3b9aca00', maxPriorityFeePerGas: '0x3b9aca00' },
					fast: { maxFeePerGas: '0x77359400', maxPriorityFeePerGas: '0x77359400' }
				};
			case 'eth_estimateUserOperationGas':
				return {
					preVerificationGas: '0xc350',
					verificationGasLimit: '0x186a0',
					callGasLimit: '0x186a0'
				};
			case 'vela_getInBandGasQuote':
				// The relay's in-band rows: the fee is paid from the Safe's own
				// balance to this recipient. Every chain is in-band, so a send
				// cannot be priced without them.
				return [
					{
						recipient: '0x' + 'fe'.repeat(20),
						asset: 'native',
						feeToken: null,
						balance: '0x14d1120d7b160000',
						decimals: 18,
						symbol: 'ETH',
						usdBalance: '4500',
						usdPrice: '3000'
					}
				];
			case 'eth_sendUserOperation':
				return userOpHash;
			// The relay's own method and statuses (spec 082 RA7, G13): the web
			// used to ask `eth_getUserOperationStatus`, which the relay never
			// served, and `pending` is not a status it ever answers.
			case 'pimlico_getUserOperationStatus':
				return { status: receipt() === 'pending' ? 'submitted' : 'included' };
			case 'eth_getUserOperationReceipt': {
				const state = receipt();
				if (state === 'pending') return null;
				return {
					userOpHash,
					success: state === 'landed',
					receipt: {
						transactionHash: txHash,
						status: state === 'landed' ? '0x1' : '0x0',
						blockNumber: '0x11',
						blockHash: '0x' + 'cd'.repeat(32),
						gasUsed: '0x5208',
						logs: []
					}
				};
			}
			default:
				return undefined;
		}
	};
}

/**
 * The shell's I/O for contract checks: plain transport, no decisions. Each
 * function always resolves: a failure becomes a `Failed` value the core
 * reads, never an exception. Which endpoint to use, what an answer means and
 * whether to try another is decided in the core (`contract_source`).
 */
import type { HttpResponse, RpcCall, RpcResponse } from './generated/inspect/inspect.ts';
import { RpcBatcher, RpcCache, type BatchSupport, type RpcTarget } from './batch.ts';
import { timeoutFor } from './timeouts.ts';

/** Sourcify's standard JSON for a large project runs to several MB. */
const MAX_BODY = 24 * 1024 * 1024;

const reasonOf = (error: unknown) =>
	error instanceof Error
		? error.name === 'TimeoutError'
			? 'no answer in time'
			: error.message || error.name
		: String(error);

async function readCapped(response: Response): Promise<string> {
	const length = Number(response.headers.get('content-length') ?? 0);
	if (length > MAX_BODY) throw new Error('the answer is too large');
	const reader = response.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > MAX_BODY) {
			await reader.cancel();
			throw new Error('the answer is too large');
		}
		chunks.push(value);
	}
	const all = new Uint8Array(total);
	let at = 0;
	for (const chunk of chunks) {
		all.set(chunk, at);
		at += chunk.byteLength;
	}
	return new TextDecoder().decode(all);
}

async function request(url: string, init: RequestInit = {}): Promise<HttpResponse> {
	try {
		const response = await fetch(url, {
			...init,
			headers: { accept: 'application/json', ...init.headers },
			signal: AbortSignal.timeout(timeoutFor(url))
		});
		return { kind: 'Ok', status: response.status, body: await readCapped(response) };
	} catch (error) {
		return { kind: 'Failed', reason: reasonOf(error) };
	}
}

/** A public API (Sourcify, Blockscout, 4byte), fetched as given. */
export const httpGet = (url: string) => request(url);

/**
 * For this page's session: answers pinned to a block hash (never "latest"),
 * which endpoints take JSON-RPC batches, and the batcher that groups the calls
 * of one tick into one POST per endpoint (batch.ts).
 */
const cache = new RpcCache(2048, 8 * 1024 * 1024);
const support = new Map<string, BatchSupport>();
const batcher = new RpcBatcher({ cache, support });

/** elume's proxy takes up to 100 calls a batch; another endpoint at most 10 at once to begin with (a free plan's usual cap), fewer once it refuses more. */
const PRIVATE_BATCH = 100;
const OTHER_BATCH = 10;

const post =
	(url: string) =>
	(body: string): Promise<HttpResponse> =>
		request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body });

function targetOf(call: RpcCall): RpcTarget {
	if (call.endpoint.kind === 'Private') {
		const chain = call.chain_id.toString(10);
		return {
			key: `private:${chain}`,
			batches: 'yes',
			max: PRIVATE_BATCH,
			post: post(`/api/rpc/${chain}`)
		};
	}
	const url = call.endpoint.url;
	return { key: `url:${url}`, batches: 'detect', max: OTHER_BATCH, post: post(url) };
}

/** One JSON-RPC call; calls made in the same tick to one endpoint share a POST. */
export const rpc = (call: RpcCall): Promise<RpcResponse> =>
	batcher.call(targetOf(call), call.method, call.params);

/**
 * A list file (an address or token list): the core sends a cache hint, the
 * shell keeps the copy in the Cache API with the time it was fetched, serves
 * it while it is younger than `max_age_secs`, and on a failed refresh serves
 * the last good copy (`keep_stale`) and says why. No decision here: what a
 * list says, and whether it counts as loaded, is the core's.
 */
const LIST_CACHE = 'elume-lists-v1';
const FETCHED_AT = 'x-elume-fetched-at';

export interface CachedGetOp {
	url: string;
	max_age_secs: bigint | number;
	keep_stale: boolean;
}
export interface CachedAnswer {
	response: HttpResponse;
	fetched_at: bigint | null;
	stale_because: string | null;
}

async function openListCache(): Promise<Cache | null> {
	try {
		return typeof caches === 'undefined' ? null : await caches.open(LIST_CACHE);
	} catch {
		return null;
	}
}

export async function cachedGet(op: CachedGetOp): Promise<CachedAnswer> {
	const now = Math.floor(Date.now() / 1000);
	const store = await openListCache();
	const hit = await store?.match(op.url).catch(() => undefined);
	const at = Number(hit?.headers.get(FETCHED_AT) ?? NaN);
	const kept = async (): Promise<CachedAnswer | null> =>
		hit && Number.isFinite(at)
			? {
					response: { kind: 'Ok', status: 200, body: await hit.clone().text() },
					fetched_at: BigInt(at),
					stale_because: null
				}
			: null;
	if (Number.isFinite(at) && now - at < Number(op.max_age_secs)) {
		const answer = await kept();
		if (answer) return answer;
	}
	const fresh = await request(op.url, { headers: { accept: 'application/json, */*' } });
	if (fresh.kind === 'Ok' && fresh.status === 200) {
		await store
			?.put(op.url, new Response(fresh.body, { headers: { [FETCHED_AT]: String(now) } }))
			.catch(() => undefined);
		return { response: fresh, fetched_at: BigInt(now), stale_because: null };
	}
	// A per-chain file the publisher does not have (404) is an answer, not a failure.
	const failedBecause =
		fresh.kind === 'Ok' ? (fresh.status === 404 ? null : `HTTP ${fresh.status}`) : fresh.reason;
	if (op.keep_stale && failedBecause !== null) {
		const answer = await kept();
		if (answer) return { ...answer, stale_because: failedBecause };
	}
	return { response: fresh, fetched_at: null, stale_because: null };
}

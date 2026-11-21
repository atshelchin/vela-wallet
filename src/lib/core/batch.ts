/**
 * JSON-RPC batching and an exact cache for the shell's `Rpc` effects, shared
 * by the browser's shell (effects.ts) and the server engine (engine.ts).
 * Transport only: every call still gets its own answer, mapped exactly as a
 * single call's answer is (`rpcAnswerOf`), and the core decides what it means.
 *
 * - Batching: calls made in the same tick to the same endpoint go out as one
 *   POST with an array body; the answers are matched back by id. An element
 *   the endpoint left out is asked again alone, once, and that answer is the
 *   one kept; an element's error
 *   that call's own `Error`. An answer too large for the cap is split in
 *   halves and asked again (one call alone is capped exactly as before).
 *   elume's own RPC is known to take batches; any other endpoint is tried
 *   once and, on an answer that is not an array or on any error, remembered
 *   as one that does not, and asked one call at a time from then on.
 * - Cache: only answers that cannot change are kept — a read of state pinned
 *   to a block hash (EIP-1898 `{ "blockHash": … }`), per endpoint, never a
 *   `null`, never an error, never anything at "latest" or a block number.
 *   Identical pinned calls in flight at once share one request.
 */
import type { HttpResponse, RpcResponse } from './generated/inspect/inspect.ts';

/** A refusal made before anything was sent (a budget, a stopped run): final, and says nothing about the endpoint. */
export interface Refused {
	kind: 'Refused';
	reason: string;
}

export interface RpcTarget {
	/** Identifies the endpoint for batching, batch support and the cache. Kept in memory only; may contain a key: never log it. */
	key: string;
	/** `yes`: known to take batches (elume's own RPC); `detect`: find out once. */
	batches: 'yes' | 'detect';
	/** Most calls in one batch. */
	max: number;
	/** POSTs one JSON body to the endpoint. */
	post(body: string): Promise<HttpResponse | Refused>;
}

/** The JSON-RPC body for one call, exactly as a single call has always been sent. */
export const singleBody = (method: string, params: unknown): string =>
	JSON.stringify({ jsonrpc: '2.0', id: 1, method, params });

const codeOf = (code: unknown) =>
	BigInt(typeof code === 'number' && Number.isInteger(code) ? code : 0);

/** One JSON-RPC answer object (a single answer, or one element of a batch) as the core reads it. */
function answerOfObject(body: unknown, status: number): RpcResponse {
	const object = body && typeof body === 'object' && !Array.isArray(body) ? body : undefined;
	if (status === 200 && object && 'result' in object) {
		return { kind: 'Result', json: JSON.stringify((object as { result: unknown }).result) };
	}
	const error = object ? (object as { error?: unknown }).error : undefined;
	// A JSON-RPC error object from the node.
	if (error && typeof error === 'object') {
		const { code, message } = error as { code?: unknown; message?: unknown };
		return { kind: 'Error', code: codeOf(code), message: String(message ?? 'error') };
	}
	// elume's own proxy explains itself as { error: "…" }.
	return { kind: 'Failed', reason: typeof error === 'string' ? error : `HTTP ${status}` };
}

/**
 * A single call's HTTP answer as the core reads it. The browser and the
 * server map the same bytes to the same `RpcResponse`.
 */
export function rpcAnswerOf(answer: HttpResponse): RpcResponse {
	if (answer.kind === 'Failed') return answer;
	let body: unknown;
	try {
		body = JSON.parse(answer.body);
	} catch {
		// Not JSON: the HTTP status says what happened.
	}
	return answerOfObject(body, answer.status);
}

/** Kept for callers that name it; a left-out call is now asked again alone instead. */
export const LEFT_OUT = 'the endpoint’s batch answer left this call out';
const TOO_LARGE = /too large/i;
/**
 * An element's error that may be about the batch rather than the call (a
 * batch-size or rate limit): that call is asked again alone, whose answer is
 * the one kept. Matching too much costs a request, never a conclusion.
 */
const BATCH_LIMIT = /batch|too many|rate.?limit|limit exceeded|exceeded .*(limit|capacity)/i;
const BATCH_LIMIT_CODES = new Set([429n, -32005n]);
const aboutTheBatch = (answer: RpcResponse) =>
	answer.kind === 'Error' &&
	(BATCH_LIMIT_CODES.has(answer.code) || BATCH_LIMIT.test(answer.message));

// ---------------------------------------------------------------------------
// The exact cache
// ---------------------------------------------------------------------------

/** Where each method takes its block: only these methods are ever cached. */
const BLOCK_PARAM: Readonly<Record<string, number>> = {
	eth_getBalance: 1,
	eth_getTransactionCount: 1,
	eth_getCode: 1,
	eth_getStorageAt: 2,
	eth_call: 1,
	eth_getProof: 2
};
const HASH = /^0x[0-9a-fA-F]{64}$/;

/** Whether a call reads state pinned to a block hash, so its answer can never change. */
export function isPinned(method: string, params: unknown): boolean {
	if (!Array.isArray(params)) return false;
	if (method === 'eth_getBlockByHash') return typeof params[0] === 'string' && HASH.test(params[0]);
	const at = Object.hasOwn(BLOCK_PARAM, method) ? BLOCK_PARAM[method] : undefined;
	if (at === undefined || params.length !== at + 1) return false;
	const block = params[at];
	if (!block || typeof block !== 'object' || Array.isArray(block)) return false;
	const keys = Object.keys(block);
	return (
		typeof (block as { blockHash?: unknown }).blockHash === 'string' &&
		HASH.test((block as { blockHash: string }).blockHash) &&
		keys.every((k) => k === 'blockHash' || k === 'requireCanonical')
	);
}

/** A small LRU of pinned answers, bounded by entries and by bytes. */
export class RpcCache {
	readonly #entries = new Map<string, string>();
	#bytes = 0;
	hits = 0;
	constructor(
		readonly maxEntries = 4096,
		readonly maxBytes = 8 * 1024 * 1024
	) {}

	get size(): number {
		return this.#entries.size;
	}

	get(key: string): RpcResponse | undefined {
		const json = this.#entries.get(key);
		if (json === undefined) return undefined;
		this.#entries.delete(key);
		this.#entries.set(key, json);
		this.hits++;
		return { kind: 'Result', json };
	}

	/** Keeps a `Result` (never `null`, never an error). */
	put(key: string, answer: RpcResponse): void {
		if (answer.kind !== 'Result' || answer.json === 'null') return;
		const size = answer.json.length + key.length;
		if (size > this.maxBytes / 8) return;
		const old = this.#entries.get(key);
		if (old !== undefined) {
			this.#entries.delete(key);
			this.#bytes -= old.length + key.length;
		}
		this.#entries.set(key, answer.json);
		this.#bytes += size;
		while (this.#entries.size > this.maxEntries || this.#bytes > this.maxBytes) {
			const [oldest, json] = this.#entries.entries().next().value as [string, string];
			this.#entries.delete(oldest);
			this.#bytes -= json.length + oldest.length;
		}
	}

	clear(): void {
		this.#entries.clear();
		this.#bytes = 0;
		this.hits = 0;
	}
}

// ---------------------------------------------------------------------------
// The batcher
// ---------------------------------------------------------------------------

interface Pending {
	method: string;
	params: unknown;
	resolve(answer: RpcResponse): void;
}

/**
 * What an endpoint (one that is not elume's own) was found to take: the
 * largest batch it answered as a batch, and the most calls sent to it in one
 * POST from now on (1: one call at a time). Free plans cap batches (drpc: 10;
 * more is refused whole, HTTP 400), so a refused batch lowers the limit to
 * what it is known to take and its calls are asked again in smaller batches.
 */
export interface BatchSupport {
	ok: number;
	limit: number;
}

export interface BatcherOptions {
	/** Pinned answers; share one per realm (a page, an isolate). */
	cache?: RpcCache;
	/** What each endpoint was found to take; share one per realm. */
	support?: Map<string, BatchSupport>;
	/** Runs `flush` once the current tick's calls are queued. */
	schedule?: (flush: () => void) => void;
}

export class RpcBatcher {
	readonly #queues = new Map<
		string,
		{ target: RpcTarget; calls: Pending[]; asked: Map<string, Pending> }
	>();
	readonly #inflight = new Map<string, Promise<RpcResponse>>();
	readonly #cache: RpcCache | undefined;
	readonly #support: Map<string, BatchSupport>;
	readonly #schedule: (flush: () => void) => void;
	/** Physical POSTs made, and calls they carried. */
	readonly stats = { posts: 0, calls: 0, cached: 0, shared: 0 };

	constructor({ cache, support, schedule }: BatcherOptions = {}) {
		this.#cache = cache;
		this.#support = support ?? new Map();
		// Never stored bare: a browser's queueMicrotask called on another `this` throws.
		this.#schedule = schedule ?? ((flush) => queueMicrotask(flush));
	}

	/** One call; always resolves, never throws. `params` is the JSON text the core sent. */
	call(target: RpcTarget, method: string, paramsText: string): Promise<RpcResponse> {
		let params: unknown;
		try {
			params = JSON.parse(paramsText);
		} catch (error) {
			return Promise.resolve({ kind: 'Failed', reason: (error as Error).message });
		}
		this.stats.calls++;
		const pinned = this.#cache && isPinned(method, params);
		if (!pinned) return this.#enqueue(target, method, params);

		const key = `${target.key}\n${method}\n${JSON.stringify(params)}`;
		const cached = this.#cache!.get(key);
		if (cached) {
			this.stats.cached++;
			return Promise.resolve(cached);
		}
		const running = this.#inflight.get(key);
		if (running) {
			this.stats.shared++;
			return running;
		}
		const answer = this.#enqueue(target, method, params).then((value) => {
			this.#inflight.delete(key);
			this.#cache!.put(key, value);
			return value;
		});
		this.#inflight.set(key, answer);
		return answer;
	}

	#enqueue(target: RpcTarget, method: string, params: unknown): Promise<RpcResponse> {
		return new Promise((resolve) => {
			const pending: Pending = { method, params, resolve };
			if (this.#limit(target) === 1) {
				void this.#single(target, pending);
				return;
			}
			// The same call twice in one tick (two checks asking for the head, a
			// profile and a check for one account's code) is one question asked at
			// one moment: sent once, the one answer given to both. Not a cache:
			// the next tick asks again, "latest" included.
			const same = `${method}\n${JSON.stringify(params)}`;
			const queue = this.#queues.get(target.key);
			if (queue) {
				const first = queue.asked.get(same);
				if (first) {
					const answerFirst = first.resolve;
					first.resolve = (answer) => {
						answerFirst(answer);
						resolve(answer);
					};
					this.stats.shared++;
					return;
				}
				queue.asked.set(same, pending);
				queue.calls.push(pending);
				return;
			}
			this.#queues.set(target.key, {
				target,
				calls: [pending],
				asked: new Map([[same, pending]])
			});
			this.#schedule(() => this.#flush(target.key));
		});
	}

	#flush(key: string): void {
		const queue = this.#queues.get(key);
		this.#queues.delete(key);
		if (!queue) return;
		void this.#chunks(queue.target, queue.calls);
	}

	/** The most calls one POST to this endpoint carries now. */
	#limit(target: RpcTarget): number {
		const max = Math.max(1, target.max);
		if (target.batches === 'yes') return max;
		return Math.min(max, this.#support.get(target.key)?.limit ?? max);
	}

	/** Sends calls in POSTs of at most the endpoint's current limit, all at once. */
	async #chunks(target: RpcTarget, calls: Pending[]): Promise<void> {
		const size = this.#limit(target);
		const sends: Promise<void>[] = [];
		for (let at = 0; at < calls.length; at += size) {
			sends.push(this.#send(target, calls.slice(at, at + size)));
		}
		await Promise.all(sends);
	}

	/** A batch of `n` was answered as a batch. */
	#answered(target: RpcTarget, n: number): void {
		if (target.batches === 'yes') return;
		const was = this.#support.get(target.key);
		const ok = Math.max(was?.ok ?? 0, n);
		this.#support.set(target.key, { ok, limit: was?.limit ?? Math.max(1, target.max) });
	}

	/**
	 * A batch of `n` was refused as a batch: from now on, at most what this
	 * endpoint is known to take (one call if it never took a batch).
	 */
	#refused(target: RpcTarget, n: number): void {
		const was = this.#support.get(target.key);
		const ok = was?.ok ?? 0;
		const limit = ok >= 2 && ok < n ? ok : 1;
		this.#support.set(target.key, { ok, limit: Math.min(limit, was?.limit ?? limit) });
	}

	#send(target: RpcTarget, calls: Pending[]): Promise<void> {
		return calls.length === 1 ? this.#single(target, calls[0]) : this.#batch(target, calls);
	}

	async #post(target: RpcTarget, body: string): Promise<HttpResponse | Refused> {
		this.stats.posts++;
		try {
			return await target.post(body);
		} catch (error) {
			// post is written not to throw; if it does, it is this call's failure.
			return { kind: 'Failed', reason: error instanceof Error ? error.message : String(error) };
		}
	}

	async #single(target: RpcTarget, call: Pending): Promise<void> {
		const answer = await this.#post(target, singleBody(call.method, call.params));
		call.resolve(
			answer.kind === 'Refused' ? { kind: 'Failed', reason: answer.reason } : rpcAnswerOf(answer)
		);
	}

	async #batch(target: RpcTarget, calls: Pending[]): Promise<void> {
		const body = JSON.stringify(
			calls.map((c, i) => ({ jsonrpc: '2.0', id: i + 1, method: c.method, params: c.params }))
		);
		const answer = await this.#post(target, body);
		if (answer.kind === 'Refused') {
			for (const c of calls) c.resolve({ kind: 'Failed', reason: answer.reason });
			return;
		}
		const own = target.batches === 'yes';

		let elements: unknown[] | undefined;
		let status = 0;
		if (answer.kind === 'Ok') {
			status = answer.status;
			try {
				const parsed: unknown = JSON.parse(answer.body);
				if (Array.isArray(parsed)) elements = parsed;
			} catch {
				// not JSON: not a batch answer
			}
		}

		if (own && !(elements && status === 200)) {
			const single = rpcAnswerOf(answer);
			if (single.kind === 'Failed' && TOO_LARGE.test(single.reason)) {
				// Over the cap together, perhaps not apart: ask again in halves.
				const half = Math.ceil(calls.length / 2);
				await Promise.all([
					this.#send(target, calls.slice(0, half)),
					this.#send(target, calls.slice(half))
				]);
				return;
			}
			// The endpoint's answer to all of them (refused, unconfigured, timed out): each call's own.
			for (const c of calls) c.resolve(single);
			return;
		}

		if (answer.kind === 'Failed') {
			// No answer at all (unreachable, timed out): each call's own failure,
			// not sent again here: whether to ask another endpoint is the core's.
			// Asked one call at a time from now on unless it took batches before.
			if (!this.#support.get(target.key)?.ok) this.#refused(target, calls.length);
			for (const c of calls) c.resolve(answer);
			return;
		}

		const byIdAll = new Map<number, unknown>();
		for (const element of elements ?? []) {
			const id = element && typeof element === 'object' ? (element as { id?: unknown }).id : null;
			if (typeof id === 'number' && !byIdAll.has(id)) byIdAll.set(id, element);
		}
		const batchRefused =
			!elements ||
			status !== 200 ||
			calls.every((_, i) => {
				const element = byIdAll.get(i + 1);
				return element === undefined || aboutTheBatch(answerOfObject(element, 200));
			});
		if (batchRefused) {
			// Refused as a batch (too many for its plan, batches not taken at
			// all, or ids that match none of ours): ask again in what it takes.
			this.#refused(target, calls.length);
			await this.#chunks(target, calls);
			return;
		}

		const byId = byIdAll;
		this.#answered(target, calls.length);
		const again: Pending[] = [];
		const leftOut: Pending[] = [];
		calls.forEach((c, i) => {
			const element = byId.get(i + 1);
			if (element === undefined) {
				// Left out of the answer: asked again alone, once; that answer is kept.
				leftOut.push(c);
				return;
			}
			const one = answerOfObject(element, 200);
			if (target.batches === 'detect' && aboutTheBatch(one)) {
				// The error is about the batch, not the call: this endpoint is asked one by one.
				again.push(c);
				return;
			}
			c.resolve(one);
		});
		if (again.length > 0) this.#refused(target, calls.length);
		await Promise.all([...again, ...leftOut].map((c) => this.#single(target, c)));
	}
}

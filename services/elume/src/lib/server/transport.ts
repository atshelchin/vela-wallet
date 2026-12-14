/**
 * The server engine's I/O for the core's effects: plain transport, no
 * decisions, the same rules as the browser's shell (src/lib/core/effects.ts):
 * a 20 s timeout, a capped body, and every failure returned as a `Failed`
 * value the core reads, never thrown. Kept apart from the browser's file
 * because the server injects its own fetch and abort signal, and calls the
 * private RPC directly instead of through its own URL.
 */
import type { HttpResponse, RpcResponse } from '#lib/core/generated/inspect/inspect.ts';

import { rpcAnswerOf } from '#lib/core/batch.ts';
import { timeoutFor } from '#lib/core/timeouts.ts';

export const TIMEOUT = 20_000;
/**
 * The largest answer read (a GET's; RPC answers have their own, smaller cap).
 * Measured over the examples: at most 842 KiB for a GET (the Uniswap token
 * list), 4.1 MB for an RPC batch (split when over its cap).
 */
export const MAX_BODY = 8 * 1024 * 1024;

/**
 * Bytes of answers being read at once in this isolate, every request's
 * together: an answer that would pass it fails as a labelled read failure
 * (`Failed`), never as an absent value. With MAX_INSPECTIONS and the caches,
 * it keeps the isolate's worst case well under its 128 MB.
 */
export const READING_BUDGET = 12 * 1024 * 1024;
const reading = { bytes: 0 };
/** Bytes being read now, isolate-wide (tests). */
export const readingNow = () => reading.bytes;

export type Fetch = typeof fetch;

export const reasonOf = (error: unknown): string =>
	error instanceof Error
		? error.name === 'TimeoutError'
			? 'no answer in time'
			: error.name === 'AbortError'
				? 'the run was stopped'
				: error.message || error.name
		: String(error);

/** Reads a body as text, refusing more than `max` bytes. */
export async function readCapped(
	response: Response,
	max = MAX_BODY,
	budget = READING_BUDGET
): Promise<string> {
	const length = Number(response.headers.get('content-length') ?? 0);
	if (length > max) {
		await response.body?.cancel().catch(() => {});
		throw new Error('the answer is too large');
	}
	const reader = response.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let total = 0;
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			total += value.byteLength;
			reading.bytes += value.byteLength;
			if (total > max) {
				await reader.cancel().catch(() => {});
				throw new Error('the answer is too large');
			}
			if (reading.bytes > budget) {
				await reader.cancel().catch(() => {});
				throw new Error('this server is reading too many answers at once');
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
	} finally {
		reading.bytes -= total;
	}
}

export interface RequestOptions {
	fetch: Fetch;
	/** Aborts the request when the whole run stops (deadline, dispose). */
	signal?: AbortSignal;
	maxBody?: number;
	timeout?: number;
	/** Sees the final response's headers (after redirects), before its body is read. */
	onHeaders?: (headers: Headers) => void;
}

/** Redirects followed per request, each re-checked: https only. */
export const MAX_REDIRECTS = 3;

/**
 * One HTTP exchange; never throws. Redirects are followed by hand, at most
 * three, and only to https:// URLs without credentials: a caller-supplied RPC
 * cannot bounce the server to plain http or elsewhere unchecked. A POST is
 * re-sent only on 307/308 (which keep the method and body).
 */
export async function request(
	url: string,
	init: RequestInit,
	{ fetch, signal, maxBody = MAX_BODY, timeout = timeoutFor(url), onHeaders }: RequestOptions
): Promise<HttpResponse> {
	try {
		const timer = AbortSignal.timeout(timeout);
		const both = signal ? AbortSignal.any([signal, timer]) : timer;
		let at = url;
		for (let hop = 0; ; hop++) {
			const response = await fetch(at, {
				...init,
				redirect: 'manual',
				headers: { accept: 'application/json', ...init.headers },
				signal: both
			});
			const location = response.headers.get('location');
			if (response.status < 300 || response.status > 399 || !location) {
				onHeaders?.(response.headers);
				return { kind: 'Ok', status: response.status, body: await readCapped(response, maxBody) };
			}
			await response.body?.cancel().catch(() => {});
			const next = new URL(location, at).href;
			const post = (init.method ?? 'GET').toUpperCase() !== 'GET';
			if (hop >= MAX_REDIRECTS) return { kind: 'Failed', reason: 'too many redirects' };
			if (!isServerFetchable(next)) {
				return { kind: 'Failed', reason: 'redirected to a URL that is not https: not followed' };
			}
			if (post && response.status !== 307 && response.status !== 308) {
				return {
					kind: 'Failed',
					reason: `HTTP ${response.status} redirect of a POST: not followed`
				};
			}
			at = next;
		}
	} catch (error) {
		return { kind: 'Failed', reason: reasonOf(error) };
	}
}

/**
 * A JSON-RPC answer as the core reads it: exactly the browser's mapping
 * (src/lib/core/effects.ts `rpc`), so a server run and a browser run see the
 * same `RpcResponse` for the same bytes.
 */
export const rpcResponseOf = (answer: HttpResponse): RpcResponse => rpcAnswerOf(answer);

/** The JSON-RPC body the browser sends for one call. */
export const rpcBody = (method: string, params: string): string =>
	JSON.stringify({ jsonrpc: '2.0', id: 1, method, params: JSON.parse(params) });

/** Whether a URL may be fetched from the server: https only, no credentials in it. */
export function isServerFetchable(url: string): boolean {
	try {
		const parsed = new URL(url);
		return parsed.protocol === 'https:' && !parsed.username && !parsed.password;
	} catch {
		return false;
	}
}

/** The longest a GET's answer is kept, whatever the origin allows. */
export const HTTP_CACHE_MAX_MS = 60_000;

/**
 * How long an answer may be reused, by its own Cache-Control: as long as the
 * origin allows (max-age less Age), at most 60 s; never one marked no-store,
 * no-cache or private, or one that varies by request headers.
 */
export function freshFor(headers: Headers): number {
	const control = (headers.get('cache-control') ?? '').toLowerCase();
	if (!control || /no-store|no-cache|private/.test(control)) return 0;
	if ((headers.get('vary') ?? '').trim() === '*') return 0;
	const maxAge = /(?:^|[\s,])max-age=(\d+)/.exec(control);
	if (!maxAge) return 0;
	const age = Number(headers.get('age') ?? 0);
	const seconds = Number(maxAge[1]) - (Number.isFinite(age) ? age : 0);
	return seconds > 0 ? Math.min(seconds * 1000, HTTP_CACHE_MAX_MS) : 0;
}

/**
 * GET answers kept as briefly as their own Cache-Control says (≤ 60 s), for
 * the isolate: the RPC directory, the ERC-7730 registry and the like, which
 * every check of an inspection asks for again. Only `200`s, bounded in
 * entries and bytes; an expired answer is never served.
 */
export class HttpCache {
	readonly #entries = new Map<string, { until: number; answer: HttpResponse & { kind: 'Ok' } }>();
	#bytes = 0;
	hits = 0;
	constructor(
		readonly maxEntries = 64,
		readonly maxBytes = 8 * 1024 * 1024,
		readonly now: () => number = () => Date.now()
	) {}

	get(url: string): HttpResponse | undefined {
		const entry = this.#entries.get(url);
		if (!entry) return undefined;
		if (entry.until <= this.now()) {
			this.#drop(url);
			return undefined;
		}
		this.hits++;
		return entry.answer;
	}

	put(url: string, answer: HttpResponse, ttl: number): void {
		if (ttl <= 0 || answer.kind !== 'Ok' || answer.status !== 200) return;
		// Two bytes a character: a string with any character past Latin-1 is held so.
		const size = (answer.body.length + url.length) * 2;
		if (size > this.maxBytes / 4) return;
		this.#drop(url);
		this.#entries.set(url, { until: this.now() + Math.min(ttl, HTTP_CACHE_MAX_MS), answer });
		this.#bytes += size;
		while (this.#entries.size > this.maxEntries || this.#bytes > this.maxBytes) {
			this.#drop(this.#entries.keys().next().value as string);
		}
	}

	#drop(url: string): void {
		const entry = this.#entries.get(url);
		if (!entry) return;
		this.#entries.delete(url);
		this.#bytes -= (entry.answer.body.length + url.length) * 2;
	}

	clear(): void {
		this.#entries.clear();
		this.#bytes = 0;
		this.hits = 0;
	}
}

/**
 * At most `size` tasks at once, the rest in order of arrival. A freed slot is
 * handed straight to the next in line, so no more than `size` ever run.
 */
export class Slots {
	#busy = 0;
	readonly #waiting: (() => void)[] = [];
	constructor(readonly size: number) {}

	get busy(): number {
		return this.#busy;
	}

	async run<T>(task: () => Promise<T>): Promise<T> {
		if (this.#busy >= this.size) await new Promise<void>((go) => this.#waiting.push(go));
		else this.#busy++;
		try {
			return await task();
		} finally {
			const next = this.#waiting.shift();
			if (next) next();
			else this.#busy--;
		}
	}
}

/**
 * One account's accepted explanation of one request, for the 24 hours in which that request is
 * not charged again (migrations/0009_ai_results.sql). A repeat within the window (a reload, the
 * block opened again, another tab) is answered from here with zero model calls: a free repeat
 * costs the owner nothing either.
 *
 * Why it is safe for a report a caller posts (unlike the shared claims cache, which is only for
 * reports this server's engine produced): the key includes the account, so whatever a caller
 * posts can only ever be served back to that same account. Another account, another locale or
 * other rules make another key, and never read this row.
 *
 * A D1 failure is never an explanation's failure: it answers "not cached".
 */
import type { Explanation } from '#lib/explain/types.ts';
import { sha256Hex } from './api.ts';
import type { SqlDb } from './ledger.ts';
import { SAME_REQUEST_MS } from './pricing.ts';

/** Runs that produced nothing, per account, request and locale in the window; then the stored outcome is the answer. */
export const NOTHING_ATTEMPTS = 2;

/**
 * What the explain route keeps for one account, request and locale:
 * - `explained`: the accepted explanation (served on a repeat; re-explain replaces it);
 * - `nothing`: runs that produced nothing (not charged), counted so that at most
 *   NOTHING_ATTEMPTS are made in the window; after that this outcome is the answer.
 */
export type StoredExplain =
	| { kind: 'explained'; explanation: Explanation; madeAt: number }
	| { kind: 'nothing'; attempts: number; explanation: Explanation; madeAt: number };

export const RESULTS_MAX_ROWS = 20_000;
export const RESULTS_MAX_VALUE = 256 * 1024;
/** A value longer than this is kept gzip-compressed (a whole inspect response: ~15x smaller). */
const PACK_ABOVE = 16 * 1024;
const PACKED = 'gz:';
/** One write in this many also sweeps expired and surplus rows. */
const SWEEP_EVERY = 50;

export interface ResultKey {
	/** The account (sub3's user id; the dev identity with billing off). */
	user: string;
	/** request-key.ts: which request it is (null: none, so nothing is cached). */
	requestKey: string | null;
	locale: string;
	/** The rules and models the result was made with: a change is a new key. */
	version: string;
}

export class ResultCache {
	readonly #db: SqlDb;
	readonly #now: () => number;
	readonly #random: () => number;
	readonly #maxRows: number;

	constructor(
		db: SqlDb,
		{
			now = Date.now,
			random = Math.random,
			maxRows = RESULTS_MAX_ROWS
		}: { now?: () => number; random?: () => number; maxRows?: number } = {}
	) {
		this.#db = db;
		this.#now = now;
		this.#random = random;
		this.#maxRows = maxRows;
	}

	/** The row's key: a hash, so neither the account nor the request is readable from it. */
	static async keyOf(k: ResultKey): Promise<string | null> {
		if (!k.requestKey || !k.user) return null;
		return `result2:${await sha256Hex(JSON.stringify([k.user, k.requestKey, k.locale, k.version]))}`;
	}

	async get<T>(k: ResultKey): Promise<T | undefined> {
		const key = await ResultCache.keyOf(k);
		if (!key) return undefined;
		try {
			const row = await this.#db
				.prepare('SELECT value FROM ai_results WHERE key = ? AND user = ? AND expires_at > ?')
				.bind(key, k.user, this.#now())
				.first<{ value: string }>();
			return row ? (JSON.parse(await unpack(row.value)) as T) : undefined;
		} catch (error) {
			console.warn('[ai-results] D1 read failed', error instanceof Error ? error.message : error);
			return undefined;
		}
	}

	/** Keeps `value` until `expiresAt` (default: the 24-hour window from now). */
	async put<T>(k: ResultKey, value: T, { expiresAt }: { expiresAt?: number } = {}): Promise<void> {
		const key = await ResultCache.keyOf(k);
		if (!key) return;
		const text = JSON.stringify(value);
		if (text === undefined) return;
		const now = this.#now();
		try {
			const json = text.length > PACK_ABOVE ? await pack(text) : text;
			if (json.length > RESULTS_MAX_VALUE) return;
			await this.#db
				.prepare(
					`INSERT INTO ai_results (key, user, value, created_at, expires_at) VALUES (?, ?, ?, ?, ?)
					ON CONFLICT (key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at,
					expires_at = excluded.expires_at`
				)
				.bind(key, k.user, json, now, expiresAt ?? now + SAME_REQUEST_MS)
				.run();
			if (this.#random() * SWEEP_EVERY < 1) await this.sweep();
		} catch (error) {
			console.warn('[ai-results] D1 write failed', error instanceof Error ? error.message : error);
		}
	}

	/** Drops expired rows, then the oldest beyond the row cap. */
	async sweep(): Promise<void> {
		await this.#db.batch([
			this.#db.prepare('DELETE FROM ai_results WHERE expires_at <= ?').bind(this.#now()),
			this.#db
				.prepare(
					'DELETE FROM ai_results WHERE key IN (SELECT key FROM ai_results ORDER BY created_at DESC LIMIT -1 OFFSET ?)'
				)
				.bind(this.#maxRows)
		]);
	}
}

/** gzip, then base64 (the column is TEXT): `gz:` marks it. */
async function pack(text: string): Promise<string> {
	const stream = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
	const bytes = new Uint8Array(await new Response(stream).arrayBuffer());
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return PACKED + btoa(binary);
}

async function unpack(value: string): Promise<string> {
	if (!value.startsWith(PACKED)) return value;
	const binary = atob(value.slice(PACKED.length));
	const bytes = Uint8Array.from(binary, (c) => c.charCodeAt(0));
	const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'));
	return new Response(stream).text();
}

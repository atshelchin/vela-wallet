/**
 * The AI layer's claims and rendering cache on D1 (migrations/0005_ai_cache.sql).
 * The layer keys one request's verified English claims as
 * `claims:<version>:<hash>` and their rendering into a locale as
 * `<that key>:<locale>`; the hash covers everything they depend on. Values are
 * about one request (no caller identity), so the table is bounded: 7 days per
 * row at most, and 20 000 rows (expired and oldest rows are swept now and
 * then on write). Other keys pass to the next store (readings, sources).
 * A D1 failure is never an explanation's failure: it answers "not cached".
 */
import type { SourceStore } from '#lib/server/ai/index.ts';
import type { SqlDb } from './ledger.ts';

export const CACHE_TTL_MS = 7 * 24 * 3600_000;
export const CACHE_MAX_ROWS = 20_000;
export const CACHE_MAX_VALUE = 256 * 1024;
/** One write in this many also sweeps expired and surplus rows. */
const SWEEP_EVERY = 50;

const CLAIMS_KEY = /^claims:[\w.-]+:(?:0x)?[0-9a-f]{64}(?::([a-z]{2}(?:-[A-Za-z0-9]+)*))?$/;

export class D1ClaimsStore implements SourceStore {
	readonly #db: SqlDb;
	readonly #next: SourceStore;
	readonly #now: () => number;
	readonly #random: () => number;

	readonly #maxRows: number;

	constructor(
		db: SqlDb,
		next: SourceStore,
		{
			now = Date.now,
			random = Math.random,
			maxRows = CACHE_MAX_ROWS
		}: { now?: () => number; random?: () => number; maxRows?: number } = {}
	) {
		this.#db = db;
		this.#next = next;
		this.#now = now;
		this.#random = random;
		this.#maxRows = maxRows;
	}

	async get<T>(key: string): Promise<T | undefined> {
		if (!CLAIMS_KEY.test(key)) return this.#next.get<T>(key);
		try {
			const row = await this.#db
				.prepare('SELECT value FROM ai_cache WHERE key = ? AND expires_at > ?')
				.bind(key, this.#now())
				.first<{ value: string }>();
			return row ? (JSON.parse(row.value) as T) : undefined;
		} catch (error) {
			console.warn('[ai-cache] D1 read failed', error instanceof Error ? error.message : error);
			return undefined;
		}
	}

	async put<T>(key: string, value: T, ttlMs?: number): Promise<void> {
		const m = CLAIMS_KEY.exec(key);
		if (!m) return this.#next.put(key, value, ttlMs);
		const json = JSON.stringify(value);
		if (json === undefined || json.length > CACHE_MAX_VALUE) return;
		const now = this.#now();
		const ttl = Math.min(ttlMs ?? CACHE_TTL_MS, CACHE_TTL_MS);
		try {
			await this.#db
				.prepare(
					`INSERT INTO ai_cache (key, kind, value, created_at, expires_at) VALUES (?, ?, ?, ?, ?)
					ON CONFLICT (key) DO UPDATE SET value = excluded.value, created_at = excluded.created_at,
					expires_at = excluded.expires_at`
				)
				.bind(key, m[1] ? 'rendering' : 'claims', json, now, now + ttl)
				.run();
			if (this.#random() * SWEEP_EVERY < 1) await this.sweep();
		} catch (error) {
			console.warn('[ai-cache] D1 write failed', error instanceof Error ? error.message : error);
		}
	}

	/** Drops expired rows, then the oldest beyond CACHE_MAX_ROWS. */
	async sweep(): Promise<void> {
		await this.#db.batch([
			this.#db.prepare('DELETE FROM ai_cache WHERE expires_at <= ?').bind(this.#now()),
			this.#db
				.prepare(
					`DELETE FROM ai_cache WHERE key IN (SELECT key FROM ai_cache ORDER BY created_at DESC LIMIT -1 OFFSET ?)`
				)
				.bind(this.#maxRows)
		]);
	}
}

/**
 * The store for a report a caller posted (`/api/v1/explain`): its claims are
 * never read from or written to anything shared, whatever the AI layer asks
 * for. Every other key (readings, fetched sources) goes on to `next`.
 */
export class WithoutClaims implements SourceStore {
	readonly #next: SourceStore;

	constructor(next: SourceStore) {
		this.#next = next;
	}

	async get<T>(key: string): Promise<T | undefined> {
		return key.startsWith('claims:') ? undefined : this.#next.get<T>(key);
	}

	async put<T>(key: string, value: T, ttlMs?: number): Promise<void> {
		if (!key.startsWith('claims:')) await this.#next.put(key, value, ttlMs);
	}
}

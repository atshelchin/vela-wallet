/**
 * The AI layer's SourceStore, backed by D1 for verified readings (table
 * `ai_readings`, migrations/0004_ai_readings.sql): a reading of a function is
 * paid for once per function version, across isolates and deploys. Fetched
 * sources and their slices stay in the isolate's memory (they are large and can
 * be fetched again). Only values under the layer's `read:` keys are written,
 * and only if they look like a reading: request-independent text by
 * construction. A D1 failure never fails an explanation: it falls back to memory.
 */
import type { SourceStore } from '#lib/server/ai/index.ts';
import { ISOLATE_STORE } from '#lib/server/ai/source/store.ts';
import type { SqlDb } from './ledger.ts';

/** The largest reading kept (JSON characters). */
export const MAX_READING = 64 * 1024;

const READING_KEY = /^read:v1:([^:]+):(0x[0-9a-f]{40}):(.+):([^:]+\(.*\))$/;

interface Reading {
	sentences: { text: string; ranges: string[] }[];
	model: string;
}
const isReading = (value: unknown): value is Reading =>
	!!value &&
	typeof value === 'object' &&
	Array.isArray((value as Reading).sentences) &&
	typeof (value as Reading).model === 'string';

export class D1ReadingStore implements SourceStore {
	readonly #db: SqlDb;
	readonly #memory: SourceStore;
	readonly #now: () => number;

	constructor(db: SqlDb, memory: SourceStore = ISOLATE_STORE, now: () => number = Date.now) {
		this.#db = db;
		this.#memory = memory;
		this.#now = now;
	}

	async get<T>(key: string): Promise<T | undefined> {
		if (!READING_KEY.test(key)) return this.#memory.get<T>(key);
		try {
			const row = await this.#db
				.prepare('SELECT reading FROM ai_readings WHERE key = ?')
				.bind(key)
				.first<{ reading: string }>();
			if (row) return JSON.parse(row.reading) as T;
		} catch (error) {
			console.warn('[readings] D1 read failed', error instanceof Error ? error.message : error);
		}
		return this.#memory.get<T>(key);
	}

	async put<T>(key: string, value: T, ttlMs?: number): Promise<void> {
		const m = READING_KEY.exec(key);
		if (!m || !isReading(value)) return this.#memory.put(key, value, ttlMs);
		const json = JSON.stringify(value);
		if (json.length > MAX_READING) return this.#memory.put(key, value, ttlMs);
		try {
			await this.#db
				.prepare(
					`INSERT INTO ai_readings (key, chain_id, address, match_id, signature, reading, model, created_at)
					VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (key) DO NOTHING`
				)
				.bind(key, m[1], m[2], m[3], m[4], json, value.model, this.#now())
				.run();
		} catch (error) {
			console.warn('[readings] D1 write failed', error instanceof Error ? error.message : error);
			await this.#memory.put(key, value, ttlMs);
		}
	}
}

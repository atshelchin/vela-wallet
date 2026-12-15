/**
 * Where fetched sources, their slices and verified readings are kept, so a
 * popular function is fetched, sliced and read once. An interface the server
 * can back with D1 (or KV) later; an in-memory LRU for now.
 */
export interface SourceStore {
	get<T>(key: string): Promise<T | undefined>;
	/** `ttlMs`: how long it may be served (sources can be re-verified; readings never change). */
	put<T>(key: string, value: T, ttlMs?: number): Promise<void>;
}

/**
 * An LRU by entry count and size, with per-entry expiry. Values are kept as their JSON text
 * (a copy: a caller changing its object later changes nothing here), and counted as the
 * isolate holds that text, two bytes a character: `maxBytes` is a real bound on memory.
 */
export class MemoryStore implements SourceStore {
	private readonly entries = new Map<string, { json: string; size: number; until: number }>();
	private bytes = 0;

	constructor(
		private readonly maxEntries = 256,
		private readonly maxBytes = 16 * 1024 * 1024,
		private readonly now: () => number = Date.now
	) {}

	async get<T>(key: string): Promise<T | undefined> {
		const e = this.entries.get(key);
		if (!e) return undefined;
		if (e.until < this.now()) {
			this.drop(key);
			return undefined;
		}
		// Most recently used last.
		this.entries.delete(key);
		this.entries.set(key, e);
		return JSON.parse(e.json) as T;
	}

	async put<T>(key: string, value: T, ttlMs = 24 * 3600_000): Promise<void> {
		const json = JSON.stringify(value);
		if (json === undefined) return;
		const size = 2 * (json.length + key.length);
		if (size > this.maxBytes) return;
		this.drop(key);
		this.entries.set(key, { json, size, until: this.now() + ttlMs });
		this.bytes += size;
		while (this.entries.size > this.maxEntries || this.bytes > this.maxBytes) {
			const oldest = this.entries.keys().next().value;
			if (oldest === undefined) break;
			this.drop(oldest);
		}
	}

	private drop(key: string) {
		const e = this.entries.get(key);
		if (!e) return;
		this.bytes -= e.size;
		this.entries.delete(key);
	}
}

/** The isolate's store of fetched sources (readings live in D1 on the server): 8 MiB at most. */
export const ISOLATE_STORE: SourceStore = new MemoryStore(256, 8 * 1024 * 1024);

/** Keys: what a cached value is about, nothing about the request. */
export const keys = {
	source: (chainId: string, address: string, channel: string) =>
		`src:v1:${chainId}:${address.toLowerCase()}:${channel}`,
	reading: (chainId: string, address: string, matchId: string, signature: string) =>
		`read:v1:${chainId}:${address.toLowerCase()}:${matchId}:${signature}`
};

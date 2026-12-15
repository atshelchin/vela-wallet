/**
 * Where a site's grant, its network and the wallet's published facts live
 * (spec 027 T330; spec 109).
 *
 * Vela Connect is the dApp channel: a site opens `wallet.getvela.app/dapp`
 * and asks there. Its grant has to outlive that window, show in Settings and
 * be revocable there — so the keys are kept in this origin's `localStorage`,
 * behind a `chrome.storage.local`-shaped interface (the shape the extension
 * this came from spoke).
 *
 * Stored under `vela.area.<key>` so the area's keys (`vela.perm.<origin>`,
 * `vela.chain.<origin>`, …) can never meet a key the wallet keeps for itself.
 * Values are JSON, as `chrome.storage` would keep them.
 *
 * `null` where there is none (a server render, a storage the browser
 * refuses): every caller already reads `null` as "no grants, nothing stored".
 */

export interface StorageAreaLike {
	get(keys: null | string | string[]): Promise<Record<string, unknown>>;
	set(items: Record<string, unknown>): Promise<void>;
	remove(keys: string | string[]): Promise<void>;
}

/** The web's own prefix for the area's keys. */
export const WEB_AREA_PREFIX = 'vela.area.';

function webStorage(): Storage | null {
	try {
		const storage = (globalThis as { localStorage?: Storage }).localStorage;
		return storage ?? null;
	} catch {
		// A browser that refuses storage (some private modes) throws on access.
		return null;
	}
}

function parse(raw: string | null): unknown {
	if (raw === null) return undefined;
	try {
		return JSON.parse(raw);
	} catch {
		return undefined;
	}
}

/** `localStorage` behind the `chrome.storage.local` interface. */
export function localStorageArea(storage: Storage): StorageAreaLike {
	const list = (keys: string | string[]) => (Array.isArray(keys) ? keys : [keys]);
	return {
		async get(keys) {
			const out: Record<string, unknown> = {};
			if (keys === null) {
				for (let i = 0; i < storage.length; i++) {
					const name = storage.key(i);
					if (!name || !name.startsWith(WEB_AREA_PREFIX)) continue;
					const value = parse(storage.getItem(name));
					if (value !== undefined) out[name.slice(WEB_AREA_PREFIX.length)] = value;
				}
				return out;
			}
			for (const key of list(keys)) {
				const value = parse(storage.getItem(WEB_AREA_PREFIX + key));
				if (value !== undefined) out[key] = value;
			}
			return out;
		},
		async set(items) {
			for (const [key, value] of Object.entries(items)) {
				if (value === undefined) storage.removeItem(WEB_AREA_PREFIX + key);
				else storage.setItem(WEB_AREA_PREFIX + key, JSON.stringify(value));
			}
		},
		async remove(keys) {
			for (const key of list(keys)) storage.removeItem(WEB_AREA_PREFIX + key);
		}
	};
}

/** This origin's `localStorage`, else `null`. */
export function dappArea(): StorageAreaLike | null {
	const storage = webStorage();
	return storage ? localStorageArea(storage) : null;
}

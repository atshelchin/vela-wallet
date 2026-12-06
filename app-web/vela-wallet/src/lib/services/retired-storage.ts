/**
 * Retired storage, deleted on sight (spec 111).
 *
 * The address book and the dApp browser are gone; what they kept on this
 * device (contacts, groups, browsing history, the Explore list) is the
 * person's data that nothing reads any more. Which keys those are is the
 * CORE's (`storage_catalog::RETIRED_KEYS`, `storageIsRetiredKey`): on start,
 * every stored key it names — in the IndexedDB store and in `localStorage`
 * alike — is deleted.
 *
 * Beside them, the caches of the rate services the wallet no longer reads
 * (the fiat-rate endpoint and the ENS-resolved fiat feeds, spec 111 B5):
 * nothing writes them any more, and a value in them is a rate nobody will
 * judge again.
 */
import { storageIsRetiredKey } from '#lib/core/kernels.ts';
import { getAllKeys, removeItem } from './storage';

/** The retired rate caches' prefixes (`vela.fiatRates.v1`, `vela.fxRates.v1`, `vela.fiatFeedAddrs.v1`). */
const RETIRED_CACHE_PREFIXES = ['vela.fiatRates', 'vela.fxRates', 'vela.fiatFeedAddrs'] as const;

function retired(key: string): boolean {
	return storageIsRetiredKey(key) || RETIRED_CACHE_PREFIXES.some((p) => key.startsWith(p));
}

/**
 * Delete every retired key this device still holds. The core must be loaded
 * (it says which keys); never throws — a key that could not be deleted is
 * tried again on the next start. Answers the keys it deleted.
 */
export async function purgeRetiredStorage(): Promise<string[]> {
	const deleted: string[] = [];
	try {
		for (const key of await getAllKeys()) {
			if (!retired(key)) continue;
			try {
				await removeItem(key);
				deleted.push(key);
			} catch {
				// Kept until the next start.
			}
		}
	} catch {
		// No store to read: nothing to delete from it.
	}
	try {
		if (typeof localStorage !== 'undefined') {
			const keys: string[] = [];
			for (let i = 0; i < localStorage.length; i++) {
				const key = localStorage.key(i);
				if (key !== null && retired(key)) keys.push(key);
			}
			for (const key of keys) {
				localStorage.removeItem(key);
				deleted.push(key);
			}
		}
	} catch {
		// A storage the page may not touch holds nothing of ours to delete.
	}
	return deleted;
}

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
 * (the fiat-rate endpoint and the ENS-resolved fiat feeds, spec 111 B5), and
 * step 6's: the registry publish's pending-upload outbox and the registry
 * backup's last check. The core names those too, prefixes included
 * (`RETIRED_PREFIXES`: `vela.fiatRates.v2` is as retired as `.v1`). And
 * D11's: the wallet never calls Elume, so the Elume credential, the
 * installation id made for it and the Elume address an older build kept go
 * too (`vela.elume.*`). And D17's: the wallet has no AI-agent connection of
 * its own, so the agent's settings (`vela.agent`: its switch, bridge address
 * and client token), its installation id and the pending bridge
 * sign-in (`vela.agent.*`, that one in `sessionStorage`) go as well — which
 * is why `sessionStorage` is swept beside `localStorage`. And D18's: the
 * wallet files no reports, so the failure counts a tab kept for one
 * (`vela.panel.counts`, `sessionStorage`) go too.
 */
import { storageIsRetiredKey } from '#lib/core/kernels.ts';
import { getAllKeys, removeItem } from './storage';

function retired(key: string): boolean {
	return storageIsRetiredKey(key);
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
	for (const name of ['localStorage', 'sessionStorage'] as const) {
		try {
			const store = (globalThis as Partial<Record<typeof name, Storage>>)[name];
			if (store === undefined) continue;
			const keys: string[] = [];
			for (let i = 0; i < store.length; i++) {
				const key = store.key(i);
				if (key !== null && retired(key)) keys.push(key);
			}
			for (const key of keys) {
				store.removeItem(key);
				deleted.push(key);
			}
		} catch {
			// A storage the page may not touch holds nothing of ours to delete.
		}
	}
	return deleted;
}

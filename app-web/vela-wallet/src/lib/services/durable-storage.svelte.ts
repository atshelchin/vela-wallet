/**
 * Spec 111 B14: ask the browser to keep this site's data.
 *
 * Until a wallet is activated on Ethereum, its address setup (the public-key
 * configuration its address is computed from) is stored only in this
 * browser. Web storage is "best effort" by default: a
 * browser may evict it under storage pressure, and Safari's tracking
 * prevention deletes script-writable storage after seven days without a
 * visit. `navigator.storage.persist()` asks for it to be kept until the person
 * clears it themselves. Asked when a wallet is created or signed in to (a
 * moment the person chose); never blocks anything, and its answer only adds a
 * line to the not-yet-active warning (`activation.storageAtRisk`, "This browser
 * may clear its data on its own.", the core's `pre_activation`).
 *
 * The extension (found 2026-12-07, Chrome's "Storage and cookies" guide for
 * extensions): its pages share the extension origin's storage, which is NOT
 * cleared when the person clears browsing data, only on uninstall; it can
 * still be evicted under heavy pressure, "although this is rare", and
 * `persist()` protects it (as the `unlimitedStorage` permission would). The
 * same call is made there; nothing more is needed.
 *
 * `durable`: `true` granted, `false` refused or unavailable (no
 * `navigator.storage`, or the call threw), `null` not known yet.
 */

class DurableStorage {
	durable = $state<boolean | null>(null);

	/**
	 * Ask for durable storage. Resolves to the answer; never throws. A
	 * browser may decide silently (Chrome) or ask the person (Firefox).
	 */
	async request(): Promise<boolean> {
		const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
		if (storage === undefined || typeof storage.persist !== 'function') {
			this.durable = false;
			return false;
		}
		try {
			if (typeof storage.persisted === 'function' && (await storage.persisted())) {
				this.durable = true;
				return true;
			}
			const granted = await storage.persist();
			this.durable = granted;
			return granted;
		} catch {
			this.durable = false;
			return false;
		}
	}

	/**
	 * What the browser says now, without asking (no prompt) — for a page that
	 * opens on a wallet made in an earlier visit.
	 */
	async read(): Promise<boolean> {
		const storage = typeof navigator === 'undefined' ? undefined : navigator.storage;
		if (storage === undefined || typeof storage.persisted !== 'function') {
			this.durable = false;
			return false;
		}
		try {
			const persisted = await storage.persisted();
			this.durable = persisted;
			return persisted;
		} catch {
			this.durable = false;
			return false;
		}
	}
}

export const durableStorage = new DurableStorage();

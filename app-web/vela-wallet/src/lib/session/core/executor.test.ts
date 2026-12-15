/**
 * The session executor — storage only (spec 111: no outbox, no landing watch).
 * These pin what this shell answers; the rules are the core's.
 */
import '#lib/i18n/wasm-init.server.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS } from '#lib/onboarding/core/storage.ts';
import { executeSession, sessionFailure } from './executor';

class MemoryStorage implements Storage {
	#map = new Map<string, string>();
	get length() {
		return this.#map.size;
	}
	clear() {
		this.#map.clear();
	}
	getItem(key: string) {
		return this.#map.get(key) ?? null;
	}
	key(index: number) {
		return [...this.#map.keys()][index] ?? null;
	}
	removeItem(key: string) {
		this.#map.delete(key);
	}
	setItem(key: string, value: string) {
		this.#map.set(key, value);
	}
}

describe('the restore read (settings set-21)', () => {
	let storage: MemoryStorage;
	beforeEach(() => {
		storage = new MemoryStorage();
		vi.stubGlobal('localStorage', storage);
	});
	afterEach(() => vi.unstubAllGlobals());

	it('a damaged account list is a failed read — accounts_unavailable — not an empty one', async () => {
		storage.setItem(STORAGE_KEYS.accounts, '{not json');
		const effect = { id: 1, operation: { type: 'load_accounts' as const } };
		await expect(executeSession(effect)).rejects.toThrow();
		expect(sessionFailure(effect)).toEqual({ type: 'accounts_unavailable' });
		expect(storage.getItem(STORAGE_KEYS.accounts)).toBe('{not json');
	});

	it('nothing stored is still an empty list', async () => {
		const effect = { id: 1, operation: { type: 'load_accounts' as const } };
		expect(await executeSession(effect)).toEqual({ type: 'accounts_loaded', accounts: [] });
	});

	it('signing out leaves an old outbox for the retired-storage sweep, not for itself', async () => {
		storage.setItem(STORAGE_KEYS.accounts, '[]');
		storage.setItem('vela.pendingUploads', '[{"id":"cred-1"}]');
		const effect = { id: 1, operation: { type: 'clear_signed_in_wallet' as const } };
		expect(await executeSession(effect)).toEqual({ type: 'signed_in_wallet_cleared' });
		expect(storage.getItem(STORAGE_KEYS.accounts)).toBeNull();
	});
});

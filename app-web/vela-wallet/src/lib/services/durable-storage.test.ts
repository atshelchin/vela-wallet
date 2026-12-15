/**
 * Spec 111 B14: asking the browser to keep this site's data — granted,
 * refused, already kept, unavailable, or throwing; never a throw out.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { durableStorage } from './durable-storage.svelte';

function stub(storage: Partial<StorageManager> | undefined) {
	vi.stubGlobal('navigator', storage === undefined ? {} : { storage });
}

afterEach(() => {
	vi.unstubAllGlobals();
	durableStorage.durable = null;
});

describe('durable storage (spec 111 B14)', () => {
	it('granted', async () => {
		const persist = vi.fn(async () => true);
		stub({ persist, persisted: async () => false });
		expect(await durableStorage.request()).toBe(true);
		expect(persist).toHaveBeenCalledOnce();
		expect(durableStorage.durable).toBe(true);
	});

	it('already kept: not asked again', async () => {
		const persist = vi.fn(async () => true);
		stub({ persist, persisted: async () => true });
		expect(await durableStorage.request()).toBe(true);
		expect(persist).not.toHaveBeenCalled();
	});

	it('refused, unavailable or throwing: false, never a throw', async () => {
		stub({ persist: async () => false, persisted: async () => false });
		expect(await durableStorage.request()).toBe(false);
		stub(undefined);
		expect(await durableStorage.request()).toBe(false);
		expect(await durableStorage.read()).toBe(false);
		stub({
			persist: async () => {
				throw new Error('no');
			},
			persisted: async () => false
		});
		expect(await durableStorage.request()).toBe(false);
		expect(durableStorage.durable).toBe(false);
	});

	it('read asks nothing', async () => {
		const persist = vi.fn(async () => true);
		stub({ persist, persisted: async () => true });
		expect(await durableStorage.read()).toBe(true);
		expect(persist).not.toHaveBeenCalled();
	});
});

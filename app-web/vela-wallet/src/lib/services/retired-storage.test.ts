/**
 * Spec 111: what the retired address book and dApp browser kept on this
 * device — and the retired rate services' caches — is deleted on start,
 * from both stores. Which keys are retired is the core's
 * (`storageIsRetiredKey`); everything else is left exactly as it was.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const kv = vi.hoisted(() => new Map<string, string>());
vi.mock('./storage', () => ({
	getAllKeys: async () => [...kv.keys()],
	removeItem: async (key: string) => void kv.delete(key)
}));

const local = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
	configurable: true,
	value: {
		get length() {
			return local.size;
		},
		key: (i: number) => [...local.keys()][i] ?? null,
		getItem: (k: string) => local.get(k) ?? null,
		setItem: (k: string, v: string) => void local.set(k, v),
		removeItem: (k: string) => void local.delete(k),
		clear: () => local.clear()
	}
});

import { storageIsRetiredKey } from '#lib/core/kernels.ts';
import { purgeRetiredStorage } from './retired-storage';

beforeEach(() => {
	kv.clear();
	local.clear();
});

describe('retired storage', () => {
	it('the core names the address book’s and the browser’s keys', () => {
		expect(storageIsRetiredKey('vela.contacts')).toBe(true);
		expect(storageIsRetiredKey('vela.browserHistory')).toBe(true);
		expect(storageIsRetiredKey('vela.accounts')).toBe(false);
	});

	it('the core names step 6’s outbox and backup check, and the rate caches by prefix', () => {
		expect(storageIsRetiredKey('vela.pendingUploads')).toBe(true);
		expect(storageIsRetiredKey('vela.backupCheck')).toBe(true);
		expect(storageIsRetiredKey('vela.fiatRates.v2')).toBe(true);
		expect(storageIsRetiredKey('vela.chainlinkPrices')).toBe(false);
	});

	it('deletes the Elume credential, installation id and address an older build kept (D11)', async () => {
		local.set('vela.elume.clients', '{"https://elume.dev":{}}');
		local.set('vela.elume.installation', 'abc');
		local.set('vela.elume.site', 'https://elume.example');
		local.set('vela.signthis.endpoints', '[]');

		const deleted = await purgeRetiredStorage();
		expect([...deleted].sort()).toEqual([
			'vela.elume.clients',
			'vela.elume.installation',
			'vela.elume.site'
		]);
		expect([...local.keys()]).toEqual(['vela.signthis.endpoints']);
	});

	it('deletes them, and the retired rate caches, from both stores — and nothing else', async () => {
		kv.set('vela.contacts', '[]');
		kv.set('vela.fxRates.v1', '{}');
		kv.set('vela.fiatFeedAddrs.v1', '{}');
		kv.set('vela.pendingUploads', '[]');
		kv.set('vela.transactionHistory', '[1]');
		kv.set('vela.chainlinkPrices', '{}');
		local.set('vela.contactGroups', '[]');
		local.set('vela.explore', '{}');
		local.set('vela.backupCheck', '{}');
		local.set('vela.accounts', '[1]');

		const deleted = await purgeRetiredStorage();
		expect([...deleted].sort()).toEqual([
			'vela.backupCheck',
			'vela.contactGroups',
			'vela.contacts',
			'vela.explore',
			'vela.fiatFeedAddrs.v1',
			'vela.fxRates.v1',
			'vela.pendingUploads'
		]);
		expect([...kv.keys()].sort()).toEqual(['vela.chainlinkPrices', 'vela.transactionHistory']);
		expect([...local.keys()]).toEqual(['vela.accounts']);
	});

	it('with nothing retired, deletes nothing', async () => {
		kv.set('vela.accounts', '[1]');
		expect(await purgeRetiredStorage()).toEqual([]);
		expect(kv.get('vela.accounts')).toBe('[1]');
	});
});

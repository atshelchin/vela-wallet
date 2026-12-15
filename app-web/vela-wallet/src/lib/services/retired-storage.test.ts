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

/** A Web Storage over a map, for `localStorage` and `sessionStorage`. */
function webStorage(name: 'localStorage' | 'sessionStorage'): Map<string, string> {
	const map = new Map<string, string>();
	Object.defineProperty(globalThis, name, {
		configurable: true,
		value: {
			get length() {
				return map.size;
			},
			key: (i: number) => [...map.keys()][i] ?? null,
			getItem: (k: string) => map.get(k) ?? null,
			setItem: (k: string, v: string) => void map.set(k, v),
			removeItem: (k: string) => void map.delete(k),
			clear: () => map.clear()
		}
	});
	return map;
}
const local = webStorage('localStorage');
const session = webStorage('sessionStorage');

import { storageIsRetiredKey } from '#lib/core/kernels.ts';
import { purgeRetiredStorage } from './retired-storage';

beforeEach(() => {
	kv.clear();
	local.clear();
	session.clear();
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

	it('deletes the AI agent’s settings, installation id and pending sign-in (D17)', async () => {
		local.set('vela.agent', '{"enabled":true,"url":"wss://bridge.example/connect"}');
		local.set('vela.agent.installation', 'abc');
		session.set('vela.agent.link', '{"verifier":"x"}');
		session.set('vela.other', '1');
		local.set('vela.accounts', '[1]');

		const deleted = await purgeRetiredStorage();
		expect([...deleted].sort()).toEqual([
			'vela.agent',
			'vela.agent.installation',
			'vela.agent.link'
		]);
		expect([...local.keys()]).toEqual(['vela.accounts']);
		expect([...session.keys()]).toEqual(['vela.other']);
	});

	it('deletes the failure counts a tab kept for the bug report (D18)', async () => {
		session.set('vela.panel.counts', '{"submit.not_sent":1}');
		session.set('vela.other', '1');

		const deleted = await purgeRetiredStorage();
		expect([...deleted]).toEqual(['vela.panel.counts']);
		expect([...session.keys()]).toEqual(['vela.other']);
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

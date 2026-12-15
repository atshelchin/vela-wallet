/**
 * Spec 112: the Keys screen's steps, with the chain and SignThis stood in
 * for — closed until saved (K5), a change built by the core and reviewed
 * before it signs (K11), SignThis opened in the press before anything is
 * awaited, the new set kept once it lands, and each network's Update.
 */
import { describe, expect, it, vi } from 'vitest';
import type { Account } from '#lib/core/generated/Account.ts';
import type { AccountRecord } from '#lib/core/generated/AccountRecord.ts';
import type { NetworkPlan } from '#lib/core/generated/NetworkPlan.ts';
import type { KeyChangeOutcome } from '#lib/core/keys.ts';
import {
	changeOf,
	KeyChangeController,
	PROBE_KEY,
	widens,
	type KeyChangeDeps
} from './key-change.svelte';

const K0 = `04${'a1'.repeat(64)}`;
const K1 = `04${'b2'.repeat(64)}`;
const NEW = `04${'d4'.repeat(64)}`;
const ADDRESS = '0x1111111111111111111111111111111111111111';
const P0 = '0xaaaa000000000000000000000000000000000000';
const P1 = '0xaaaa000000000000000000000000000000000001';

const RECORD: AccountRecord = {
	address: ADDRESS,
	key0: K0,
	current: {
		owners: [
			{ address: P0, kind: 'shared_signer', key: K0 },
			{ address: P1, kind: 'signer_proxy', key: K1 }
		],
		threshold: 1
	},
	founding: { keys: [K0, K1], threshold: 1, source: 'derived' } as AccountRecord['founding']
};

const ACCOUNT = {
	id: 'aa',
	name: 'Savings',
	address: ADDRESS,
	public_key_hex: K0,
	keys: [],
	activated: true
} as unknown as Account;

const PLAN = {
	chain_id: 1,
	calls: [{ to: ADDRESS, data: '0x694e80c3' }],
	resulting: { owners: RECORD.current.owners, threshold: 2 },
	signatures_needed: 1
};

const BASE_PLANS: NetworkPlan[] = [
	{
		type: 'needs_update',
		chain_id: 8453,
		calls: [{ to: ADDRESS, data: '0xbase' }],
		signers: RECORD.current
	},
	{ type: 'in_step', chain_id: 137 }
];

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

function harness(over: Partial<KeyChangeDeps> = {}) {
	const order: string[] = [];
	const deps: KeyChangeDeps = {
		activation: vi.fn(async () => 'active' as const),
		readRecord: vi.fn(async () => ({
			outcome: { type: 'record' as const, record: RECORD },
			record: RECORD
		})),
		readOwners: vi.fn(async () => ({ type: 'deployed' as const, owners: [P0], threshold: 1 })),
		build: vi.fn((): KeyChangeOutcome => ({ type: 'plan', plan: PLAN })),
		plan: vi.fn(() => ({ type: 'plans' as const, plans: BASE_PLANS })),
		networks: () => [
			{ chainId: 1, name: 'Ethereum' },
			{ chainId: 8453, name: 'Base' },
			{ chainId: 137, name: 'Polygon' }
		],
		threshold: () => 1,
		signsOnSignThis: () => true,
		prepareDoor: vi.fn(),
		openInPress: vi.fn(() => {
			order.push('open');
			return true;
		}),
		createKey: vi.fn(async ({ label }) => ({
			credential_id: 'dd',
			public_key_hex: NEW,
			name: label,
			transports: 'internal'
		})),
		submit: vi.fn(async () => {
			order.push('submit');
			return {};
		}),
		learn: vi.fn(),
		annotate: vi.fn((_address: string, record: AccountRecord) => record),
		storeFounding: vi.fn(),
		learnMigration: vi.fn(),
		failureOf: vi.fn(() => 'failed' as const),
		...over
	};
	return { deps, order, controller: new KeyChangeController(deps) };
}

describe('opening the Keys screen', () => {
	it('is closed, with nothing read, for a wallet not saved to Ethereum (K5)', async () => {
		const { deps, controller } = harness({ activation: vi.fn(async () => 'not_active' as const) });
		controller.open({ ...ACCOUNT, activated: false });
		await flush();
		expect(controller.record).toEqual({ type: 'closed' });
		expect(deps.readRecord).not.toHaveBeenCalled();
	});

	it('reads the record, then every other network, and plans them by the core', async () => {
		const { deps, controller } = harness();
		controller.open(ACCOUNT);
		await flush();
		expect(controller.record).toEqual({ type: 'record', record: RECORD });
		// Ethereum is the record: never read as "another network".
		expect(vi.mocked(deps.readOwners).mock.calls.map((c) => c[1])).toEqual([8453, 137]);
		expect(controller.networks).toEqual({ type: 'plans', plans: BASE_PLANS });
		expect(controller.names[1]).toBe('Ethereum');
	});

	it('says unreadable when the record could not be read', async () => {
		const { controller } = harness({
			readRecord: vi.fn(async () => ({ outcome: { type: 'unreadable' as const }, record: null }))
		});
		controller.open(ACCOUNT);
		await flush();
		expect(controller.record).toEqual({ type: 'unreadable' });
	});
});

describe('a change, made on Ethereum first', () => {
	it('builds a threshold change, reviews it, and signs only on the confirm', async () => {
		const { deps, order, controller } = harness();
		controller.open(ACCOUNT);
		await flush();
		controller.startThreshold();
		controller.setThreshold(2);
		controller.submitDraft();
		expect(deps.build).toHaveBeenCalledWith(RECORD, { type: 'change_threshold', threshold: 2 });
		expect(controller.stage.type).toBe('review');
		expect(deps.submit).not.toHaveBeenCalled();

		controller.confirm();
		// SignThis opened in the press, before anything was awaited.
		expect(order).toEqual(['open', 'submit']);
		expect(deps.submit).toHaveBeenCalledWith(ADDRESS, 1, PLAN.calls);
		await flush();
		expect(deps.learn).toHaveBeenCalledWith(ADDRESS, PLAN.resulting, null);
		// m raised: the founding keys still answer where it is not deployed (K7).
		expect(controller.stage).toEqual({ type: 'changed', widens: true, migrated: false });
	});

	it('opens nothing and signs nothing when SignThis did not open', async () => {
		const { deps, controller } = harness({ openInPress: vi.fn(() => false) });
		controller.open(ACCOUNT);
		await flush();
		controller.startThreshold();
		controller.setThreshold(2);
		controller.submitDraft();
		controller.confirm();
		expect(deps.submit).not.toHaveBeenCalled();
		expect(controller.stage).toMatchObject({ type: 'review', signing: false });
	});

	it('shows the core’s refusal and builds no review', async () => {
		const { controller } = harness({
			build: vi.fn((): KeyChangeOutcome => ({
				type: 'refused',
				reason: 'no_change',
				reason_key: 'keyChange.refused.noChange'
			}))
		});
		controller.open(ACCOUNT);
		await flush();
		controller.startThreshold();
		controller.submitDraft();
		expect(controller.stage).toMatchObject({
			type: 'draft',
			refusal: 'keyChange.refused.noChange'
		});
	});

	it('makes no passkey for an add the core refuses of any key', async () => {
		const { deps, controller } = harness({
			build: vi.fn((): KeyChangeOutcome => ({
				type: 'refused',
				reason: 'too_many_keys',
				reason_key: 'keyChange.refused.tooManyKeys'
			}))
		});
		controller.open(ACCOUNT);
		await flush();
		controller.startAdd();
		controller.setName('Tablet');
		controller.submitDraft();
		expect(vi.mocked(deps.build).mock.calls[0][1]).toEqual({
			type: 'add_key',
			key: PROBE_KEY,
			threshold: 1,
			rp_id: 'signthis.getvela.app'
		});
		expect(deps.openInPress).not.toHaveBeenCalled();
		expect(deps.createKey).not.toHaveBeenCalled();
		expect(controller.stage).toMatchObject({ refusal: 'keyChange.refused.tooManyKeys' });
	});

	it('adds a key: passkey made in the press, then reviewed, then kept once it lands', async () => {
		const { deps, controller } = harness();
		controller.open(ACCOUNT);
		await flush();
		controller.startAdd();
		controller.setName('Tablet');
		controller.submitDraft();
		// One window for two requests: the new key, then its proof.
		expect(deps.openInPress).toHaveBeenCalledWith(2);
		expect(controller.stage.type).toBe('creating');
		await flush();
		expect(vi.mocked(deps.build).mock.calls.at(-1)?.[1]).toEqual({
			type: 'add_key',
			key: NEW,
			threshold: 1,
			rp_id: 'signthis.getvela.app'
		});
		expect(controller.stage.type).toBe('review');
		controller.confirm();
		await flush();
		expect(deps.learn).toHaveBeenCalledWith(ADDRESS, PLAN.resulting, {
			credential_id: 'dd',
			public_key_hex: NEW,
			name: 'Tablet',
			transports: 'internal'
		});
	});

	it('adds no key that does not prove it signs, and says the change did not go through', async () => {
		const { deps, controller } = harness({
			createKey: vi.fn(async () => {
				throw new Error('the signature does not verify under the key it was made with');
			})
		});
		controller.open(ACCOUNT);
		await flush();
		controller.startAdd();
		controller.setName('Tablet');
		controller.submitDraft();
		await flush();
		expect(controller.stage).toMatchObject({ type: 'draft', failure: 'failed' });
		expect(vi.mocked(deps.build).mock.calls.map((c) => c[1].type)).toEqual(['add_key']);
		expect(deps.submit).not.toHaveBeenCalled();
	});

	it('goes back to the review on the person’s own no, saying nothing', async () => {
		const { controller } = harness({
			submit: vi.fn(async () => {
				throw new Error('closed');
			}),
			failureOf: vi.fn(() => null)
		});
		controller.open(ACCOUNT);
		await flush();
		controller.startThreshold();
		controller.setThreshold(2);
		controller.submitDraft();
		controller.confirm();
		await flush();
		expect(controller.stage).toMatchObject({ type: 'review', signing: false, failure: null });
	});

	it('defaults a remove to min(m, n − 1)', async () => {
		const { controller } = harness();
		controller.open(ACCOUNT);
		await flush();
		controller.startRemove(P1);
		expect(controller.stage).toMatchObject({
			draft: { type: 'remove', owner: P1, threshold: 1 }
		});
	});
});

describe('every other network follows', () => {
	it('updates a network with its own plan’s calls, signed there, and plans again', async () => {
		const { deps, order, controller } = harness();
		controller.open(ACCOUNT);
		await flush();
		controller.update(137); // in step: nothing to do
		expect(deps.submit).not.toHaveBeenCalled();
		controller.update(8453);
		expect(order).toEqual(['open', 'submit']);
		expect(deps.submit).toHaveBeenCalledWith(ADDRESS, 8453, [{ to: ADDRESS, data: '0xbase' }]);
		expect(controller.runs[8453]).toBe('updating');
		await flush();
		await flush();
		expect(controller.runs[8453]).toBe('updated');
		expect(deps.plan).toHaveBeenCalledTimes(2);
	});

	it('guides "Update every network" one press per network', async () => {
		const { deps, controller } = harness();
		controller.open(ACCOUNT);
		await flush();
		expect(controller.nextGuided).toBe(8453);
		controller.updateNext();
		expect(controller.guided).toBe(true);
		expect(deps.submit).toHaveBeenCalledTimes(1);
	});
});

describe('widens (K7)', () => {
	it('is true for a founding key removed or replaced, or m raised', () => {
		expect(widens({ type: 'remove', owner: P1, threshold: 1 }, RECORD)).toBe(true);
		expect(widens({ type: 'replace', owner: P0, name: 'x' }, RECORD)).toBe(true);
		expect(widens({ type: 'add', name: 'x', threshold: 2 }, RECORD)).toBe(true);
		expect(widens({ type: 'add', name: 'x', threshold: 1 }, RECORD)).toBe(false);
		const added = {
			...RECORD,
			current: {
				owners: [
					...RECORD.current.owners,
					{ address: '0xcc', kind: 'signer_proxy' as const, key: NEW }
				],
				threshold: 1
			}
		};
		expect(widens({ type: 'remove', owner: '0xcc', threshold: 1 }, added)).toBe(false);
	});
});

describe('spec 114: a legacy wallet moves to new passkeys', () => {
	const LEGACY = { ...RECORD, rp_id: 'getvela.app', founding_rp_id: 'getvela.app' };

	it('adds no key; makes as many new passkeys as it signs with, in one press, then one change', async () => {
		const { deps, controller, order } = harness({
			readRecord: vi.fn(async () => ({
				outcome: { type: 'record' as const, record: LEGACY },
				record: LEGACY
			}))
		});
		controller.open(ACCOUNT);
		await flush();
		await flush();
		expect(controller.legacy).toBe(true);
		controller.startMigrate();
		const stage = controller.stage;
		expect(stage.type === 'draft' && stage.draft).toEqual({
			type: 'migrate',
			count: RECORD.current.owners.length,
			threshold: RECORD.current.threshold
		});
		controller.submitDraft();
		// The window opened in the press, held for every key and its proof.
		expect(deps.openInPress).toHaveBeenCalledWith(2 * RECORD.current.owners.length);
		await flush();
		await flush();
		expect(deps.createKey).toHaveBeenCalledTimes(RECORD.current.owners.length);
		expect(deps.storeFounding).toHaveBeenCalled();
		const built = (deps.build as ReturnType<typeof vi.fn>).mock.calls.at(-1)?.[1];
		expect(built).toMatchObject({
			type: 'migrate_rp_id',
			rp_id: 'signthis.getvela.app',
			threshold: RECORD.current.threshold
		});
		expect(controller.stage.type).toBe('review');
		controller.confirm();
		await flush();
		expect(order).toContain('submit');
		expect(deps.learnMigration).toHaveBeenCalledWith(
			ADDRESS.toLowerCase(),
			PLAN.resulting,
			expect.any(Array),
			'signthis.getvela.app'
		);
		expect(deps.learn).not.toHaveBeenCalled();
		const after = controller.stage;
		expect(after.type === 'changed' && after.migrated).toBe(true);
	});

	it('refuses to move without the founding set: nothing is made', async () => {
		const unread = { ...LEGACY, founding: null };
		const { deps, controller } = harness({
			readRecord: vi.fn(async () => ({
				outcome: { type: 'record' as const, record: unread },
				record: unread
			}))
		});
		controller.open(ACCOUNT);
		await flush();
		await flush();
		controller.startMigrate();
		controller.submitDraft();
		expect(deps.openInPress).not.toHaveBeenCalled();
		const stage = controller.stage;
		expect(stage.type === 'draft' && stage.refusal).toBe(
			'settingsModals.keys.change.foundingUnread'
		);
	});

	it('a new key names the new rpId', () => {
		expect(changeOf({ type: 'add', name: 'x', threshold: 1 }, '04aa')).toEqual({
			type: 'add_key',
			key: '04aa',
			threshold: 1,
			rp_id: 'signthis.getvela.app'
		});
	});
});

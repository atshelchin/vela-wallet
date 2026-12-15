/**
 * Spec 112: what the Keys block draws of the record and its changes — the
 * owners as Ethereum holds them, "Signatures needed", closed before the
 * wallet is saved, the review's words, a refusal, and which network gets an
 * Update.
 */
import { describe, expect, it } from 'vitest';
import type { Account } from '#lib/core/generated/Account.ts';
import type { AccountRecord } from '#lib/core/generated/AccountRecord.ts';
import type { NetworkPlan } from '#lib/core/generated/NetworkPlan.ts';
import { resolveSettingsMessages } from '#lib/i18n/engine.server.ts';
import type { KeyChangeState } from './key-change-model';
import { failureText, networkRows, reviewLines, withKeyChange } from './key-change-model';
import type { WalletKeyRowModel, WalletKeysModel } from './model';

const m = resolveSettingsMessages('en');
const words = m.keys.change;

const K0 = `04${'a1'.repeat(64)}`;
const K1 = `04${'b2'.repeat(64)}`;
const K2 = `04${'c3'.repeat(64)}`;
const ADDRESS = '0x1111111111111111111111111111111111111111';

const owner = (address: string, key?: string) =>
	key ? { address, kind: 'signer_proxy' as const, key } : { address, kind: 'other' as const };

const record = (over: Partial<AccountRecord> = {}): AccountRecord => ({
	address: ADDRESS,
	key0: K0,
	current: {
		owners: [
			{ address: '0xaaaa000000000000000000000000000000000001', kind: 'signer_proxy', key: K2 },
			{ address: '0xaaaa000000000000000000000000000000000000', kind: 'shared_signer', key: K0 },
			owner('0xbbbb000000000000000000000000000000000000')
		],
		threshold: 2
	},
	founding: { keys: [K0, K1], threshold: 1, source: 'derived' } as AccountRecord['founding'],
	...over
});

const account = (over: Partial<Account> = {}): Account =>
	({
		id: 'cred0',
		name: 'Savings',
		address: ADDRESS,
		public_key_hex: K0,
		created_at_iso: '',
		keys: [
			{ credential_id: 'aa', public_key_hex: K0, name: 'Savings', transports: '' },
			{ credential_id: 'bb', public_key_hex: K1, name: 'Phone', transports: '' },
			{ credential_id: 'cc', public_key_hex: K2, name: 'Laptop', transports: '' }
		],
		signing_domain: 'getvela.app',
		signing_venue: { type: 'signthis', channel: 'web' },
		...over
	}) as unknown as Account;

const row = (name: string, publicKeyHex: string): WalletKeyRowModel => ({
	name,
	holderFallback: 'Built-in passkey',
	fingerprint: 'a1a1…a1a1',
	pills: [],
	pillRoom: [],
	details: [],
	publicKeyHex,
	key: {
		name,
		authenticator_attachment: '',
		transports: '',
		confirmed: true,
		synced: true,
		synced_known: true,
		aaguid: '',
		provider_name: '',
		method: 'platform',
		kind: 'platform'
	}
});

const keysModel = (rows: WalletKeyRowModel[]): WalletKeysModel => ({
	title: 'Keys',
	count: String(rows.length),
	loading: false,
	asking: false,
	rows,
	copy: { action: 'Copy', done: 'Copied' }
});

const state = (over: Partial<KeyChangeState> = {}): KeyChangeState => ({
	address: ADDRESS,
	record: { type: 'idle' },
	deviceThreshold: 1,
	stage: { type: 'none' },
	networks: { type: 'idle' },
	names: { 1: 'Ethereum', 8453: 'Base', 137: 'Polygon', 56: 'BNB Chain', 42161: 'Arbitrum' },
	runs: {},
	guided: false,
	busy: false,
	nextGuided: null,
	...over
});

const draw = (
	s: KeyChangeState,
	rows = [row('Key 1', K0), row('Phone', K1)],
	acct = account(),
	door: 'none' | 'ready' | 'checking' | 'failed' = 'ready'
) =>
	withKeyChange(keysModel(rows), {
		state: s,
		account: acct,
		words,
		keyN: m.keys.keyN,
		door,
		nameFits: (name) => name.trim() !== ''
	});

describe('before the wallet is saved to Ethereum (K5)', () => {
	it('is closed: one line, no actions, the rows as they were', () => {
		const model = draw(state({ record: { type: 'closed' } }));
		expect(model.change?.closed).toBe(words.closed);
		expect(model.change?.actions).toBeUndefined();
		expect(model.rows.map((r) => r.name)).toEqual(['Key 1', 'Phone']);
		expect(model.rows.every((r) => r.owner === undefined)).toBe(true);
	});

	it('says no "Signatures needed" for one key that alone signs', () => {
		const model = draw(state({ record: { type: 'closed' } }), [row('Key 1', K0)]);
		expect(model.change?.needed).toBeUndefined();
	});

	it('says m of n for several keys, from what the device knows', () => {
		const model = draw(state({ record: { type: 'closed' }, deviceThreshold: 2 }));
		expect(model.change?.needed).toBe('Signatures needed: 2 of 2');
	});

	it('offers "Try again" when the record could not be read', () => {
		const model = draw(state({ record: { type: 'unreadable' } }));
		expect(model.change?.status).toEqual({ text: words.unreadable, retry: words.retry });
	});

	it('draws nothing for another account than the one read', () => {
		const model = draw(state({ address: '0x2222222222222222222222222222222222222222' }));
		expect(model.change).toBeUndefined();
	});
});

describe('the owners, as Ethereum holds them (K3, K12)', () => {
	const model = draw(state({ record: { type: 'record', record: record() } }));

	it('lists the current owners in getOwners() order, a removed founding key gone', () => {
		expect(model.rows.map((r) => r.name)).toEqual(['Laptop', 'Key 1', words.otherKind]);
		expect(model.count).toBe('3');
	});

	it('says which are founding keys and which were added later', () => {
		expect(model.rows.map((r) => r.owner?.origin)).toEqual([words.added, words.founding, '']);
	});

	it('draws an owner of another kind without a passkey mark', () => {
		expect(model.rows[2].other).toBe(true);
		expect(model.rows[2].fingerprint).toBe('0xbbbb…0000');
	});

	it('says Signatures needed: m of n, and offers the actions', () => {
		expect(model.change?.needed).toBe('Signatures needed: 2 of 3');
		expect(model.change?.actions).toEqual({ add: words.add, threshold: words.changeNeeded });
		expect(model.rows.every((r) => r.owner?.remove && r.owner.replace)).toBe(true);
	});

	it('offers no Remove of the only key', () => {
		const lone = record({
			current: { owners: [{ address: '0xaa', kind: 'shared_signer', key: K0 }], threshold: 1 }
		});
		const one = draw(state({ record: { type: 'record', record: lone } }), [row('Key 1', K0)]);
		expect(one.rows[0].owner?.remove).toBe(false);
		expect(one.change?.needed).toBeUndefined();
		expect(one.change?.actions?.threshold).toBeUndefined();
	});

	it('with the founding set unread, says founding only of key 0', () => {
		const unread = draw(state({ record: { type: 'record', record: record({ founding: null }) } }));
		expect(unread.rows.map((r) => r.owner?.origin)).toEqual(['', words.founding, '']);
	});
});

describe('a draft and its review (K11)', () => {
	const r = record();
	const plan = {
		chain_id: 1,
		calls: [],
		resulting: { owners: [...r.current.owners, owner('0xcc')], threshold: 3 },
		signatures_needed: 2
	};

	it('states an add whole, then who signs it on Ethereum', () => {
		const lines = reviewLines(
			{ type: 'add', name: ' Tablet ', threshold: 3 },
			plan,
			2,
			() => '',
			words
		);
		expect(lines).toEqual([
			'Add key «Tablet» · Signatures needed: 3 of 4',
			'Made on Ethereum first, signed by 2 of the current keys.'
		]);
	});

	it('names the key a replace and a remove are about', () => {
		const nameOf = () => 'Laptop';
		const replaced = { ...plan, resulting: { owners: r.current.owners, threshold: 2 } };
		expect(
			reviewLines({ type: 'replace', owner: '0xaa', name: 'Tablet' }, replaced, 2, nameOf, words)[0]
		).toBe('Replace key «Laptop» with «Tablet» · Signatures needed: 2 of 3');
		expect(
			reviewLines({ type: 'remove', owner: '0xaa', threshold: 1 }, replaced, 2, nameOf, words)[0]
		).toBe('Remove key «Laptop» · Signatures needed: 2 of 3');
	});

	it('says the threshold change with the m it replaces', () => {
		const lowered = { ...plan, resulting: { owners: r.current.owners, threshold: 1 } };
		expect(reviewLines({ type: 'threshold', threshold: 1 }, lowered, 2, () => '', words)[0]).toBe(
			'Signatures needed: 1 of 3 (now 2)'
		);
	});

	it('draws the review with the confirm, shut while SignThis is still being checked', () => {
		const review = {
			type: 'review' as const,
			draft: { type: 'remove' as const, owner: r.current.owners[0].address, threshold: 1 },
			plan: { ...plan, resulting: { owners: r.current.owners.slice(1), threshold: 1 } },
			added: null,
			signing: false,
			failure: null
		};
		const ready = draw(state({ record: { type: 'record', record: r }, stage: review }));
		expect(ready.change?.review?.lines[0]).toBe('Remove key «Laptop» · Signatures needed: 1 of 2');
		expect(ready.change?.review?.confirm).toBe(words.confirm);
		expect(ready.change?.review?.disabled).toBe(false);
		// No other action starts while a change is under review.
		expect(ready.change?.actions).toBeUndefined();
		const checking = draw(
			state({ record: { type: 'record', record: r }, stage: review }),
			undefined,
			undefined,
			'checking'
		);
		expect(checking.change?.review?.disabled).toBe(true);
	});

	it('shows a refusal in the core’s words, and nothing to confirm', () => {
		const refused = draw(
			state({
				record: { type: 'record', record: r },
				stage: {
					type: 'draft',
					draft: { type: 'threshold', threshold: 2 },
					refusal: 'keyChange.refused.noChange',
					failure: null
				}
			})
		);
		expect(refused.change?.draft?.refusal).toBe('That changes nothing.');
		expect(refused.change?.review).toBeUndefined();
		expect(refused.change?.draft?.choices?.map((c) => c.label)).toEqual([
			'Signatures needed: 1 of 3',
			'Signatures needed: 2 of 3',
			'Signatures needed: 3 of 3'
		]);
	});

	it('offers an add 1…n+1 and names its key field', () => {
		const add = draw(
			state({
				record: { type: 'record', record: r },
				stage: {
					type: 'draft',
					draft: { type: 'add', name: '', threshold: 2 },
					refusal: null,
					failure: null
				}
			})
		);
		expect(add.change?.draft?.nameLabel).toBe(words.keyName);
		expect(add.change?.draft?.choices).toHaveLength(4);
		expect(add.change?.draft?.canSubmit).toBe(false);
		expect(add.change?.draft?.opensSignThis).toBe(true);
	});
});

describe('every other network follows Ethereum (K6, K7)', () => {
	const plans: NetworkPlan[] = [
		{ type: 'in_step', chain_id: 8453 },
		{ type: 'needs_update', chain_id: 137, calls: [], signers: { owners: [], threshold: 1 } },
		{
			type: 'needs_deploy_and_update',
			chain_id: 56,
			init_code: '0x',
			calls: [],
			signers: { owners: [], threshold: 1 }
		},
		{ type: 'not_deployed', chain_id: 42161 },
		{ type: 'unknown', chain_id: 5042, reason: 'founding_unread' }
	];

	it('puts Ethereum first, in step, and an Update only where the plan needs one', () => {
		const rows = networkRows(plans, state(), words, 'ready', false);
		expect(rows.map((r) => [r.chainId, r.status, r.update])).toEqual([
			[1, words.inStep, false],
			[8453, words.inStep, false],
			[137, words.needsUpdate, true],
			[56, words.needsUpdate, true],
			[42161, words.notDeployed, false],
			[5042, words.unknown, false]
		]);
	});

	it('says the founding keys sign where the account is not deployed', () => {
		const rows = networkRows(plans, state(), words, 'ready', false);
		expect(rows.find((r) => r.chainId === 56)?.foundingSign).toBe(words.foundingSign);
		expect(rows.find((r) => r.chainId === 137)?.foundingSign).toBeUndefined();
	});

	it('shuts every Update while Ethereum’s change is signing', () => {
		const rows = networkRows(plans, state(), words, 'ready', true);
		expect(rows.filter((r) => r.update).every((r) => r.disabled)).toBe(true);
	});

	it('says a network updated once it is', () => {
		const after = networkRows(
			[{ type: 'in_step', chain_id: 137 }],
			state({ runs: { 137: 'updated' } }),
			words,
			'ready',
			false
		);
		expect(after[1].status).toBe(words.updated);
	});

	it('says the founding keys could not be read, with Try again', () => {
		const model = draw(
			state({ record: { type: 'record', record: record() }, networks: { type: 'plans', plans } })
		);
		expect(model.change?.networks?.unread).toEqual({
			text: words.foundingUnread,
			retry: words.retry
		});
	});

	it('offers "Update every network" right after a change that widens, not before', () => {
		const base = state({
			record: { type: 'record', record: record() },
			networks: { type: 'plans', plans },
			nextGuided: 137
		});
		expect(draw(base).change?.updateAll).toBeUndefined();
		const done = draw({ ...base, stage: { type: 'changed', widens: true } });
		expect(done.change?.done).toBe(words.done);
		expect(done.change?.updateAll).toMatchObject({
			label: words.updateAll,
			body: words.updateAllBody
		});
		expect(draw({ ...base, stage: { type: 'changed', widens: false } }).change?.updateAll).toBe(
			undefined
		);
	});
});

describe('a step that did not land', () => {
	it('says the change did not go through, or that no coin covers the fee', () => {
		expect(failureText('failed', words)).toBe(
			'The change didn’t go through. Nothing changed on this network.'
		);
		expect(failureText('unpayable', words)).toBe('No coin on this network covers the fee.');
		expect(failureText(null, words)).toBeUndefined();
	});
});

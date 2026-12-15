/**
 * Spec 112 (K5–K7, K11): the Keys screen's changes — add a key, remove one,
 * replace one, change the signatures needed — made on Ethereum first, and
 * every other network brought in step after.
 *
 * This holds what the screen stands on (the record read from Ethereum, the
 * change being drafted or reviewed, each network's plan) and runs the steps.
 * Every judgement is the core's: the record (`readAccountRecord`), whether a
 * change is allowed and its calls (`keyChangeBuild`), what each network needs
 * (`networkUpdatePlan`). The services behind it are injected
 * ({@link KeyChangeDeps}, `key-change-deps.ts` for the browser's), so the
 * steps are tested without a chain.
 *
 * A step that signs opens SignThis IN the person's press — the browser opens
 * a window only inside one — so every method a button calls to sign starts,
 * before anything is awaited, with {@link KeyChangeDeps.openInPress}.
 *
 * **Spec 114: legacy passkeys.** The record carries both sets' rpIds
 * (`accountAnnotateRecord`): a wallet of `getvela.app` keys adds or replaces
 * none (C2: never mixed) — it moves to new passkeys instead, in ONE change
 * on Ethereum that replaces every legacy key and keeps m (C3), signed by the
 * legacy keys in SignThis's extension (C4). Its founding set is stored first
 * (after the move Ethereum's owners no longer derive it); then every other
 * network follows, signed by the legacy keys it still answers to.
 */
import type { Account } from '#lib/core/generated/Account.ts';
import type { AccountKey } from '#lib/core/generated/AccountKey.ts';
import type { AccountRecord } from '#lib/core/generated/AccountRecord.ts';
import type { KeyChange } from '#lib/core/generated/KeyChange.ts';
import type { KeyChangePlan } from '#lib/core/generated/KeyChangePlan.ts';
import type { NetworkInput } from '#lib/core/generated/NetworkInput.ts';
import type { NetworkPlan } from '#lib/core/generated/NetworkPlan.ts';
import type { NetworkReading } from '#lib/core/generated/NetworkReading.ts';
import type { OwnerSet } from '#lib/core/generated/OwnerSet.ts';
import type { RecordOutcome } from '#lib/core/generated/RecordOutcome.ts';
import type { SelfCall } from '#lib/core/generated/SelfCall.ts';
import type { KeyChangeOutcome, UpdatePlanOutcome } from '#lib/core/keys.ts';

/** Ethereum: the record, where every change is made first (K3, K5). */
export const RECORD_CHAIN_ID = 1;

/**
 * A P-256 public key that is no one's (the curve's generator): what an add or
 * a replace is checked with BEFORE a passkey is made, so a change the core
 * would refuse anyway (too many keys, the signatures needed) does not leave
 * an orphan passkey in the person's vault.
 */
export const PROBE_KEY =
	'046b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c2964fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5';

/** What the record on Ethereum says, as far as it was read. */
export type RecordPhase =
	| { type: 'idle' }
	/** Not saved to Ethereum: keys change only once it is (K5). */
	| { type: 'closed' }
	| { type: 'reading' }
	| { type: 'unreadable' }
	| { type: 'record'; record: AccountRecord };

/** The change the person is drafting. */
export type KeyDraft =
	| { type: 'add'; name: string; threshold: number }
	| { type: 'remove'; owner: string; threshold: number }
	| { type: 'replace'; owner: string; name: string }
	| { type: 'threshold'; threshold: number }
	/** Spec 114 (C3): `count` new passkeys replace every legacy one, m = `threshold`. */
	| { type: 'migrate'; count: number; threshold: number };

/** Spec 114 (C1): the rpId of every new passkey. */
export const NEW_RP_ID = 'signthis.getvela.app';

/** Spec 114 (C4): the legacy rpId. */
export const LEGACY_RP_ID = 'getvela.app';

/** Is the record's current set of legacy `getvela.app` keys? */
export function isLegacyRecord(record: AccountRecord): boolean {
	return (record.rp_id ?? '').toLowerCase() === LEGACY_RP_ID;
}

/**
 * Why a step did not land: it did not go through (nothing changed there — a
 * new key that did not prove it signs included), or no coin covers its fee.
 */
export type StepFailure = 'failed' | 'unpayable';

export type ChangeStage =
	| { type: 'none' }
	/** `refusal`: the core's `reason_key` for the draft as it stands, or the last failure. */
	| { type: 'draft'; draft: KeyDraft; refusal: string | null; failure: StepFailure | null }
	/** The new passkey is being made on SignThis (`made` of `total` for a move). */
	| { type: 'creating'; draft: KeyDraft; made?: number; total?: number }
	| {
			type: 'review';
			draft: KeyDraft;
			plan: KeyChangePlan;
			/** The passkey made for an add or a replace — stored once the change lands. */
			added: AccountKey | null;
			/** Spec 114: the passkeys made for a move to new passkeys. */
			addedKeys?: AccountKey[];
			signing: boolean;
			failure: StepFailure | null;
	  }
	/** Changed on Ethereum. `widens`: the founding keys still control an undeployed network (K7). */
	| { type: 'changed'; widens: boolean; migrated?: boolean };

export type NetworksPhase =
	{ type: 'idle' } | { type: 'reading' } | { type: 'plans'; plans: NetworkPlan[] };

/** A network's update, once pressed. */
export type NetworkRun = 'updating' | 'updated' | StepFailure;

/** A network the account is used on. */
export interface UsedNetwork {
	chainId: number;
	name: string;
}

export interface KeyChangeDeps {
	/** Is the account saved to Ethereum? (`readActivation`, cached once active). */
	activation(address: string): Promise<'active' | 'not_active' | 'unknown'>;
	readRecord(address: string): Promise<{ outcome: RecordOutcome; record: AccountRecord | null }>;
	/**
	 * Spec 114 (C2, C3): the record with what this device knows — both sets'
	 * rpIds, and the stored founding set when Ethereum's owners no longer
	 * derive it (`accountAnnotateRecord`).
	 */
	annotate(address: string, record: AccountRecord): AccountRecord;
	/** Spec 114 (C3): keep the record's founding set on the stored account, before a move. */
	storeFounding(address: string, record: AccountRecord): void;
	/** Spec 114 (C3): keep the move on the stored account (`accountAfterMigration`). */
	learnMigration(address: string, resulting: OwnerSet, added: AccountKey[], rpId: string): void;
	readOwners(address: string, chainId: number): Promise<NetworkReading>;
	build(record: AccountRecord, change: KeyChange): KeyChangeOutcome;
	plan(record: AccountRecord, networks: NetworkInput[]): UpdatePlanOutcome;
	/** The networks the account is used on, Ethereum included or not. */
	networks(): UsedNetwork[];
	/** m as this device knows it, before the record is read. */
	threshold(account: Account): number;
	/** Does this account sign on SignThis from here (its window opened in the press)? */
	signsOnSignThis(address: string): boolean;
	/** Start (or `again`: redo) the SignThis page's check for this account. */
	prepareDoor(address: string, again?: boolean): void;
	/**
	 * Inside the press: open the checked SignThis window, held for `requests`
	 * requests (a new key and its proof are two). `false`: nothing opened.
	 */
	openInPress(requests?: number): boolean;
	/**
	 * Make a new passkey for the account (on SignThis when it signs there),
	 * proved to sign under the key it was made with; throws otherwise.
	 */
	createKey(input: {
		account: Account;
		label: string;
		/** The window the press opened is already held. */
		/** More keys follow in the same window (a move to new passkeys): keep it. */
		keepWindow?: boolean;
	}): Promise<AccountKey>;
	/** Sign and submit `calls` on `chainId`; resolves once the transaction landed. */
	submit(address: string, chainId: number, calls: SelfCall[]): Promise<unknown>;
	/** Keep the set the change made on the stored account (`accountWithCurrent`). */
	learn(address: string, resulting: OwnerSet, added: AccountKey | null): void;
	/** A failure, as what the screen says — `null` for the person's own no. */
	failureOf(error: unknown): StepFailure | null;
}

const same = (a: string | undefined | null, b: string | undefined | null) =>
	(a ?? '').toLowerCase() === (b ?? '').toLowerCase();

/** The calls of a network's plan that brings it in step, when it needs any. */
export function updateCalls(plan: NetworkPlan): SelfCall[] | null {
	return plan.type === 'needs_update' || plan.type === 'needs_deploy_and_update'
		? plan.calls
		: null;
}

/**
 * Does `draft` leave the founding keys or m stronger than the current set on
 * a network where the account is not deployed (K7)? A founding key removed or
 * replaced, or m raised. With the founding set unread, it is said to.
 */
export function widens(draft: KeyDraft, record: AccountRecord): boolean {
	const m = record.current.threshold;
	const founding = record.founding?.keys;
	const isFounding = (owner: string) => {
		if (founding == null) return true;
		const key = record.current.owners.find((o) => same(o.address, owner))?.key;
		return key !== undefined && founding.some((k) => same(k, key));
	};
	switch (draft.type) {
		case 'add':
		case 'threshold':
			return draft.threshold > m;
		case 'remove':
			return draft.threshold > m || isFounding(draft.owner);
		case 'replace':
			return isFounding(draft.owner);
		case 'migrate':
			return true;
	}
}

/**
 * The core's change for a draft, with `key` for an add or a replace — a new
 * passkey is always `signthis.getvela.app`'s (spec 114 C1), and the core
 * refuses it for a wallet of another rpId (C2) — and `keys` for a move.
 */
export function changeOf(draft: KeyDraft, key: string, keys: string[] = []): KeyChange {
	switch (draft.type) {
		case 'add':
			return { type: 'add_key', key, threshold: draft.threshold, rp_id: NEW_RP_ID };
		case 'remove':
			return { type: 'remove_key', owner: draft.owner, threshold: draft.threshold };
		case 'replace':
			return { type: 'replace_key', owner: draft.owner, key, rp_id: NEW_RP_ID };
		case 'threshold':
			return { type: 'change_threshold', threshold: draft.threshold };
		case 'migrate':
			return { type: 'migrate_rp_id', keys, threshold: draft.threshold, rp_id: NEW_RP_ID };
	}
}

/** Refusals a probe key earns that the real one would not. */
const PROBE_ONLY = new Set(['keyChange.refused.invalidKey', 'keyChange.refused.keyAlreadyAdded']);

export class KeyChangeController {
	/** The account the screen is about (lowercase), `null` before one is opened. */
	address = $state<string | null>(null);
	record = $state.raw<RecordPhase>({ type: 'idle' });
	/** m as the device knows it — the "Signatures needed" line before the record is read. */
	deviceThreshold = $state(1);
	stage = $state.raw<ChangeStage>({ type: 'none' });
	networks = $state.raw<NetworksPhase>({ type: 'idle' });
	names = $state.raw<Record<number, string>>({});
	runs = $state<Record<number, NetworkRun>>({});
	/** The person chose "Update every network": one press per network follows. */
	guided = $state(false);

	#account: Account | null = null;
	#inputs: NetworkInput[] = [];
	#generation = 0;

	private readonly deps: KeyChangeDeps;

	constructor(deps: KeyChangeDeps) {
		this.deps = deps;
	}

	/** The screen meets `account`: read its record (once per account). */
	open(account: Account): void {
		const address = account.address.toLowerCase();
		this.#account = account;
		if (this.address === address && this.record.type !== 'idle') {
			// Saved to Ethereum since it was found closed: the record can be read now.
			if (this.record.type === 'closed' && account.activated === true) void this.#load(true);
			return;
		}
		this.address = address;
		this.deviceThreshold = this.deps.threshold(account);
		this.stage = { type: 'none' };
		this.networks = { type: 'idle' };
		this.runs = {};
		this.guided = false;
		this.#inputs = [];
		void this.#load(account.activated === true);
	}

	/** Read the record (and the networks) again: the person's "Try again". */
	retry(): void {
		if (this.#account === null) return;
		void this.#load(this.#account.activated === true);
	}

	async #load(knownActive: boolean): Promise<void> {
		const address = this.address;
		if (address === null) return;
		const generation = ++this.#generation;
		const current = () => generation === this.#generation && this.address === address;
		// A record already read stays drawn while it is read again.
		if (this.record.type !== 'record') this.record = { type: 'reading' };
		if (!knownActive) {
			const activation = await this.deps.activation(address).catch(() => 'unknown' as const);
			if (!current()) return;
			if (activation !== 'active') {
				this.record = { type: activation === 'not_active' ? 'closed' : 'unreadable' };
				return;
			}
		}
		const read = await this.deps
			.readRecord(address)
			.catch(() => ({ outcome: { type: 'unreadable' } as RecordOutcome, record: null }));
		if (!current()) return;
		if (read.record !== null) {
			this.record = { type: 'record', record: this.deps.annotate(address, read.record) };
			await this.#readNetworks(generation);
			return;
		}
		this.record = { type: read.outcome.type === 'not_deployed' ? 'closed' : 'unreadable' };
	}

	async #readNetworks(generation: number): Promise<void> {
		const address = this.address;
		if (address === null) return;
		const all = this.deps.networks();
		this.names = Object.fromEntries(all.map((n) => [n.chainId, n.name]));
		const used = all.filter((n) => n.chainId !== RECORD_CHAIN_ID);
		this.networks = { type: 'reading' };
		const inputs = await Promise.all(
			used.map(async (n): Promise<NetworkInput> => ({
				chain_id: n.chainId,
				reading: await this.deps
					.readOwners(address, n.chainId)
					.catch((): NetworkReading => ({ type: 'unreadable' }))
			}))
		);
		if (generation !== this.#generation || this.address !== address) return;
		this.#inputs = inputs;
		this.#replan();
	}

	#replan(): void {
		if (this.record.type !== 'record') return;
		const out = this.deps.plan(this.record.record, this.#inputs);
		this.networks = out.type === 'plans' ? { type: 'plans', plans: out.plans } : { type: 'idle' };
	}

	get #m(): number {
		return this.record.type === 'record' ? this.record.record.current.threshold : 1;
	}

	get #n(): number {
		return this.record.type === 'record' ? this.record.record.current.owners.length : 0;
	}

	/** A change is in flight, or a network is being updated: nothing else starts. */
	get busy(): boolean {
		const stage = this.stage;
		return (
			stage.type === 'creating' ||
			(stage.type === 'review' && stage.signing) ||
			Object.values(this.runs).includes('updating')
		);
	}

	#begin(draft: KeyDraft): void {
		if (this.record.type !== 'record' || this.busy) return;
		this.stage = { type: 'draft', draft, refusal: null, failure: null };
		if (this.address !== null) this.deps.prepareDoor(this.address);
	}

	startAdd(): void {
		this.#begin({ type: 'add', name: '', threshold: this.#m });
	}

	startRemove(owner: string): void {
		this.#begin({
			type: 'remove',
			owner,
			threshold: Math.max(1, Math.min(this.#m, this.#n - 1))
		});
	}

	startReplace(owner: string): void {
		this.#begin({ type: 'replace', owner, name: '' });
	}

	startThreshold(): void {
		this.#begin({ type: 'threshold', threshold: this.#m });
	}

	/** Spec 114: is the wallet's current set of legacy `getvela.app` passkeys? */
	get legacy(): boolean {
		return this.record.type === 'record' && isLegacyRecord(this.record.record);
	}

	/**
	 * Spec 114 (C3): "Move to new passkeys" — as many new passkeys as the
	 * keys Vela signs with now, the same signatures needed.
	 */
	startMigrate(): void {
		if (this.record.type !== 'record' || !this.legacy) return;
		const signable = this.record.record.current.owners.filter(
			(o) => o.kind !== 'other' && o.key
		).length;
		const count = Math.max(1, signable);
		this.#begin({ type: 'migrate', count, threshold: Math.min(this.#m, count) });
	}

	/** The draft's key name, as typed. */
	setName(name: string): void {
		const stage = this.stage;
		if (stage.type !== 'draft') return;
		if (stage.draft.type !== 'add' && stage.draft.type !== 'replace') return;
		this.stage = { ...stage, draft: { ...stage.draft, name }, refusal: null, failure: null };
	}

	/** The draft's signatures needed, as chosen. */
	setThreshold(threshold: number): void {
		const stage = this.stage;
		if (stage.type !== 'draft' || stage.draft.type === 'replace') return;
		this.stage = { ...stage, draft: { ...stage.draft, threshold }, refusal: null, failure: null };
	}

	/** Leave the draft or the review: nothing is sent. */
	cancel(): void {
		const stage = this.stage;
		if (stage.type === 'creating' || (stage.type === 'review' && stage.signing)) return;
		this.stage = { type: 'none' };
	}

	/** Does a press of this account's on SignThis need its window opened first? */
	#opened(requests = 1): boolean {
		const address = this.address;
		if (address === null) return false;
		return !this.deps.signsOnSignThis(address) || this.deps.openInPress(requests);
	}

	/**
	 * The draft's own button — in the press. An add or a replace makes the new
	 * passkey first (on SignThis, opened here); then the core builds the
	 * change, and its review follows, or its refusal.
	 */
	submitDraft(): void {
		const stage = this.stage;
		if (stage.type !== 'draft' || this.record.type !== 'record' || this.#account === null) return;
		const record = this.record.record;
		const draft = stage.draft;
		if (draft.type === 'migrate') {
			this.#submitMigrate(record, draft);
			return;
		}
		if (draft.type === 'remove' || draft.type === 'threshold') {
			this.#review(record, draft, changeOf(draft, ''), null);
			return;
		}
		const label = draft.name.trim();
		if (label === '') return;
		// What the core would refuse of any key, before a passkey is made.
		const probe = this.deps.build(record, changeOf(draft, PROBE_KEY));
		if (probe.type === 'refused' && !PROBE_ONLY.has(probe.reason_key)) {
			this.stage = { ...stage, refusal: probe.reason_key, failure: null };
			return;
		}
		// One press, one window, two requests: the new key, then its proof.
		if (!this.#opened(2)) return;
		const account = this.#account;
		this.stage = { type: 'creating', draft };
		void this.deps.createKey({ account, label }).then(
			(added) => {
				if (this.stage.type !== 'creating' || this.record.type !== 'record') return;
				this.#review(this.record.record, draft, changeOf(draft, added.public_key_hex), added);
			},
			(error: unknown) => {
				if (this.stage.type !== 'creating') return;
				const failure = this.deps.failureOf(error);
				this.stage = {
					type: 'draft',
					draft,
					refusal: null,
					failure
				};
			}
		);
	}

	/**
	 * Spec 114 (C3), in the press: the founding set must be known (after the
	 * move Ethereum's owners no longer derive it); the new passkeys are made
	 * one after another in the window the press opened (each, then its
	 * proof); then the core builds the one change.
	 */
	#submitMigrate(record: AccountRecord, draft: Extract<KeyDraft, { type: 'migrate' }>): void {
		const stage = this.stage;
		if (stage.type !== 'draft' || this.#account === null || this.address === null) return;
		if (record.founding == null) {
			this.stage = {
				...stage,
				refusal: 'settingsModals.keys.change.foundingUnread',
				failure: null
			};
			return;
		}
		const total = draft.count;
		if (!this.#opened(2 * total)) return;
		const account = this.#account;
		const address = this.address;
		this.stage = { type: 'creating', draft, made: 0, total };
		void (async () => {
			const made: AccountKey[] = [];
			for (let i = 0; i < total; i++) {
				const label = total === 1 ? account.name : `${account.name} ${i + 1}`;
				made.push(await this.deps.createKey({ account, label, keepWindow: i < total - 1 }));
				if (this.stage.type === 'creating') this.stage = { ...this.stage, made: i + 1 };
			}
			return made;
		})().then(
			(made) => {
				if (this.stage.type !== 'creating' || this.record.type !== 'record') return;
				const current = this.record.record;
				// Kept before anything is signed: networks not yet updated answer
				// to the founding keys, which only this device then knows.
				this.deps.storeFounding(address, current);
				const change = changeOf(
					draft,
					'',
					made.map((k) => k.public_key_hex)
				);
				const built = this.deps.build(current, change);
				if (built.type === 'refused') {
					this.stage = { type: 'draft', draft, refusal: built.reason_key, failure: null };
					return;
				}
				this.stage = {
					type: 'review',
					draft,
					plan: built.plan,
					added: null,
					addedKeys: made,
					signing: false,
					failure: null
				};
				this.deps.prepareDoor(address);
			},
			(error: unknown) => {
				if (this.stage.type !== 'creating') return;
				this.stage = { type: 'draft', draft, refusal: null, failure: this.deps.failureOf(error) };
			}
		);
	}

	#review(
		record: AccountRecord,
		draft: KeyDraft,
		change: KeyChange,
		added: AccountKey | null
	): void {
		const built = this.deps.build(record, change);
		if (built.type === 'refused') {
			this.stage = { type: 'draft', draft, refusal: built.reason_key, failure: null };
			return;
		}
		this.stage = { type: 'review', draft, plan: built.plan, added, signing: false, failure: null };
		if (this.address !== null) this.deps.prepareDoor(this.address);
	}

	/** "Change on Ethereum" — in the press: sign the change on chain 1 (K5). */
	confirm(): void {
		const stage = this.stage;
		const address = this.address;
		if (stage.type !== 'review' || stage.signing || address === null) return;
		if (this.record.type !== 'record') return;
		const record = this.record.record;
		if (!this.#opened()) return;
		const review = { ...stage, signing: true, failure: null };
		this.stage = review;
		void this.deps.submit(address, RECORD_CHAIN_ID, stage.plan.calls).then(
			() => {
				if (this.address !== address) return;
				const migrated = stage.draft.type === 'migrate';
				if (migrated) {
					this.deps.learnMigration(
						address,
						stage.plan.resulting,
						stage.addedKeys ?? [],
						stage.plan.resulting_rp_id ?? NEW_RP_ID
					);
				} else {
					this.deps.learn(address, stage.plan.resulting, stage.added);
				}
				this.stage = { type: 'changed', widens: widens(stage.draft, record), migrated };
				this.runs = {};
				this.guided = false;
				void this.#load(true);
			},
			(error: unknown) => {
				if (this.stage !== review) return;
				this.stage = { ...stage, signing: false, failure: this.deps.failureOf(error) };
			}
		);
	}

	/** The plan of `chainId`, when it is one an Update brings in step. */
	#updatable(chainId: number): SelfCall[] | null {
		if (this.networks.type !== 'plans') return null;
		const plan = this.networks.plans.find((p) => p.chain_id === chainId);
		return plan === undefined ? null : updateCalls(plan);
	}

	/** A network's Update — in the press: the self-calls its plan names, signed there. */
	update(chainId: number): void {
		const address = this.address;
		const calls = this.#updatable(chainId);
		if (address === null || calls === null || this.busy) return;
		if (this.runs[chainId] === 'updated') return;
		if (!this.#opened()) return;
		this.runs[chainId] = 'updating';
		const generation = this.#generation;
		void this.deps.submit(address, chainId, calls).then(
			async () => {
				if (this.address !== address) return;
				this.runs[chainId] = 'updated';
				const reading = await this.deps
					.readOwners(address, chainId)
					.catch((): NetworkReading => ({ type: 'unreadable' }));
				if (generation !== this.#generation || this.address !== address) return;
				this.#inputs = this.#inputs.map((input) =>
					input.chain_id === chainId ? { chain_id: chainId, reading } : input
				);
				this.#replan();
			},
			(error: unknown) => {
				if (this.address !== address) return;
				const failure = this.deps.failureOf(error);
				if (failure === null) delete this.runs[chainId];
				else this.runs[chainId] = failure;
			}
		);
	}

	/** The next network "Update every network" brings in step, in the list's order. */
	get nextGuided(): number | null {
		if (this.networks.type !== 'plans') return null;
		const next = this.networks.plans.find(
			(p) => updateCalls(p) !== null && this.runs[p.chain_id] !== 'updated'
		);
		return next?.chain_id ?? null;
	}

	/** "Update every network" — one press per network, each signed on its own. */
	updateNext(): void {
		const next = this.nextGuided;
		if (next === null) return;
		this.guided = true;
		this.update(next);
	}

	/** SignThis's check failed: check it again (the person's "Try again"). */
	recheckDoor(): void {
		if (this.address !== null) this.deps.prepareDoor(this.address, true);
	}
}

/**
 * Spec 112: what the Keys block draws of an account's keys as Ethereum holds
 * them, and of changing them — pure, from the controller's state
 * (`#lib/keys/key-change.svelte.ts`), the stored account and the words.
 *
 * - **The owners.** Once the record is read, the rows are the CURRENT owners
 *   on Ethereum, in `getOwners()` order: a row the keys block already drew
 *   for that key (by its public key) keeps its facts, a key added on another
 *   device is named from the stored account's keys (else "Key n"), and an
 *   owner of another kind is "A key Vela can't sign with here" (K12). Each
 *   says whether it is a founding key or was added later. Before the record,
 *   the rows are left as they are.
 * - **"Signatures needed: m of n"** — never for a lone key that alone signs.
 * - **Closed until saved to Ethereum** (K5): one line, no actions.
 * - **The networks** (K6, K7): Ethereum first, in step by definition (it is
 *   the record); each other network as the core planned it, with an Update
 *   where it needs one.
 */
import type { Account } from '#lib/core/generated/Account.ts';
import type { AccountRecord } from '#lib/core/generated/AccountRecord.ts';
import type { NetworkPlan } from '#lib/core/generated/NetworkPlan.ts';
import type {
	ChangeStage,
	KeyDraft,
	NetworkRun,
	NetworksPhase,
	RecordPhase,
	StepFailure
} from '#lib/keys/key-change.svelte.ts';
import {
	isLegacyRecord,
	LEGACY_RP_ID,
	RECORD_CHAIN_ID,
	updateCalls
} from '#lib/keys/key-change.svelte.ts';
import { fill } from '#lib/wallet/messages.ts';
import type { KeyChangeWords } from './messages';
import type { WalletKeyRowModel, WalletKeysModel } from './model';

/** What a row says of itself as an owner on Ethereum. */
export interface KeyOwnerLine {
	/** Its owner address (`getOwners()`), lowercase. */
	owner: string;
	/** "Founding key" / "Added later"; empty when that cannot be said. */
	origin: string;
	remove: boolean;
	replace: boolean;
}

export interface DraftView {
	kind: KeyDraft['type'];
	/** What the draft does: "Add key", "Remove", "Replace", "Change signatures needed". */
	title: string;
	/** The key a remove or a replace is about. */
	subject?: string;
	/** Spec 114: what a move to new passkeys does, said before it starts. */
	body?: string;
	/** Spec 114: "New passkey k of n" while a move makes them. */
	progress?: string;
	/** The new key's name (add, replace), and its label. */
	name?: string;
	nameLabel?: string;
	/** The signatures-needed choices, each said as "Signatures needed: k of n". */
	choices?: { value: number; label: string }[];
	threshold?: number;
	submit: string;
	cancel: string;
	canSubmit: boolean;
	/** The submit makes a passkey on SignThis: it opens there, in the press. */
	opensSignThis: boolean;
	/** The new passkey is being made. */
	working: boolean;
	refusal?: string;
	failure?: string;
}

export interface ReviewView {
	/** The change whole (K11), then who signs it on Ethereum. */
	lines: string[];
	confirm: string;
	cancel: string;
	signing: boolean;
	/** SignThis has not passed its check yet: the confirm cannot open it. */
	disabled: boolean;
	failure?: string;
}

export interface NetworkRowView {
	chainId: number;
	name: string;
	status: string;
	tone: 'ok' | 'needs' | 'quiet' | 'unknown';
	/** An Update is offered (the plan needs one and nothing else is running). */
	update: boolean;
	updating: boolean;
	/** Another step is running, or SignThis has not passed its check. */
	disabled: boolean;
	/** Not deployed there: the founding keys sign the update — said plainly. */
	foundingSign?: string;
	failure?: string;
}

export interface KeyChangeView {
	/** A row's own actions, said on the row. */
	rowWords: { remove: string; replace: string };
	/** "Signatures needed: m of n"; absent for one key that alone signs. */
	needed?: string;
	/** Not saved to Ethereum: keys can change once it is (K5). */
	closed?: string;
	/** Reading the record, or it could not be read (`retry`). */
	status?: { text: string; retry?: string };
	/** The block's own actions; absent while none is offered. */
	actions?: { add?: string; threshold?: string; migrate?: string };
	/**
	 * Spec 114: the wallet's passkeys are legacy `getvela.app` ones — what
	 * that means, and (no extension here) where they sign.
	 */
	legacy?: { title: string; body: string; locked: string; noExtension?: string };
	/** Spec 114 (O3): after a move — keep the older passkey, and why. */
	keepOld?: string;
	draft?: DraftView;
	review?: ReviewView;
	/** Changed on Ethereum. */
	done?: string;
	networks?: {
		title: string;
		rows: NetworkRowView[];
		update: string;
		/** A network could not be read: the line and its "Try again". */
		unread?: { text: string; retry: string };
	};
	/** K7: right after a change that leaves the founding keys stronger elsewhere. */
	updateAll?: { label: string; body: string; disabled: boolean; working: boolean };
	/** SignThis failed its check: say so, and check again. */
	door?: { retry: string };
}

/** The controller's state, as the view reads it. */
export interface KeyChangeState {
	address: string | null;
	record: RecordPhase;
	deviceThreshold: number;
	stage: ChangeStage;
	networks: NetworksPhase;
	names: Record<number, string>;
	runs: Record<number, NetworkRun>;
	guided: boolean;
	busy: boolean;
	nextGuided: number | null;
}

/** The SignThis page's check for a button that opens it (`none`: signs here). */
export type DoorPhase = 'none' | 'checking' | 'ready' | 'failed';

const lower = (text: string | null | undefined) => (text ?? '').toLowerCase().replace(/^0x/, '');

/** `04‖x‖y` or `x‖y`, as one spelling. */
const keyId = (key: string | null | undefined) => {
	const body = lower(key);
	return body.length === 130 && body.startsWith('04') ? body.slice(2) : body;
};

const shortHex = (body: string) =>
	body.length >= 8 ? `${body.slice(0, 4)}…${body.slice(-4)}`.toLowerCase() : body;

const shortAddress = (address: string) => {
	const body = lower(address);
	return body.length >= 8 ? `0x${body.slice(0, 4)}…${body.slice(-4)}` : address;
};

/** The words a step that did not land says. */
export function failureText(
	failure: StepFailure | null,
	words: KeyChangeWords
): string | undefined {
	switch (failure) {
		case 'failed':
			return words.failed;
		case 'unpayable':
			return words.unpayable;
		default:
			return undefined;
	}
}

/** The refusal's sentence, by the core's `reason_key`. */
export function refusalText(reasonKey: string | null, words: KeyChangeWords): string | undefined {
	if (reasonKey === null) return undefined;
	// A refusal of the screen's own (spec 114: a move needs the founding set).
	const own = /^settingsModals\.keys\.change\.(\w+)$/.exec(reasonKey)?.[1];
	if (own !== undefined && own in words) return (words as Record<string, unknown>)[own] as string;
	return (
		(words.refused as Record<string, string>)[reasonKey] ??
		words.refused['keyChange.refused.noChange']
	);
}

/** A blank create-flow row, for an owner the keys block did not draw. */
const blankKey: WalletKeyRowModel['key'] = {
	name: '',
	authenticator_attachment: '',
	transports: '',
	confirmed: true,
	synced: true,
	synced_known: false,
	aaguid: '',
	provider_name: '',
	method: 'platform',
	kind: 'platform'
};

/**
 * The rows as Ethereum's current owners: each owner, in `getOwners()` order,
 * as the row already drawn for its key, or named from the stored account.
 */
export function ownerRows(
	rows: WalletKeyRowModel[],
	record: AccountRecord,
	account: Pick<Account, 'name' | 'keys'> | undefined,
	words: KeyChangeWords,
	keyN: string,
	offer: { remove: boolean; replace: boolean }
): WalletKeyRowModel[] {
	const founding = record.founding?.keys.map(keyId) ?? null;
	const key0 = keyId(record.key0);
	const n = record.current.owners.length;
	return record.current.owners.map((owner, index) => {
		const line = (origin: string): WalletKeyRowModel['owner'] => ({
			owner: owner.address.toLowerCase(),
			origin,
			remove: offer.remove && n > 1,
			replace: offer.replace
		});
		if (owner.kind === 'other' || !owner.key) {
			return {
				name: words.otherKind,
				holderFallback: '',
				fingerprint: shortAddress(owner.address),
				pills: [],
				pillRoom: [],
				details: [],
				key: blankKey,
				other: true,
				owner: line('')
			};
		}
		const id = keyId(owner.key);
		const origin =
			founding !== null
				? founding.includes(id)
					? words.founding
					: words.added
				: id === key0
					? words.founding
					: '';
		const drawn = rows.find((row) => keyId(row.publicKeyHex) === id);
		if (drawn) return { ...drawn, owner: line(origin) };
		// A key this block did not draw (added on another device): its stored
		// name when this device knows one — never the account's — else "Key n".
		const stored = (account?.keys ?? []).findIndex((k) => keyId(k.public_key_hex) === id);
		const own = stored >= 0 ? (account?.keys[stored]?.name ?? '') : '';
		const name =
			own !== '' && own !== account?.name
				? own
				: keyN.replace('{{n}}', String((stored >= 0 ? stored : index) + 1));
		return {
			name,
			holderFallback: '',
			fingerprint: shortHex(id),
			pills: [],
			pillRoom: [],
			details: [],
			key: { ...blankKey, name },
			publicKeyHex: owner.key,
			owner: line(origin)
		};
	});
}

/** Each network's row: Ethereum first, then the plans in the list's order. */
export function networkRows(
	plans: NetworkPlan[],
	state: Pick<KeyChangeState, 'names' | 'runs' | 'busy'>,
	words: KeyChangeWords,
	door: DoorPhase,
	locked: boolean
): NetworkRowView[] {
	const name = (chainId: number) => state.names[chainId] ?? `Chain ${chainId}`;
	const blocked = locked || state.busy || (door !== 'none' && door !== 'ready');
	const ethereum: NetworkRowView = {
		chainId: RECORD_CHAIN_ID,
		name: name(RECORD_CHAIN_ID),
		status: words.inStep,
		tone: 'ok',
		update: false,
		updating: false,
		disabled: false
	};
	return [
		ethereum,
		...plans.map((plan): NetworkRowView => {
			const run = state.runs[plan.chain_id];
			const needs = updateCalls(plan) !== null;
			const base = {
				chainId: plan.chain_id,
				name: name(plan.chain_id),
				updating: run === 'updating',
				disabled: blocked && run !== 'updating',
				failure: run === 'failed' || run === 'unpayable' ? failureText(run, words) : undefined
			};
			if (run === 'updated' && !needs) {
				return { ...base, status: words.updated, tone: 'ok', update: false };
			}
			switch (plan.type) {
				case 'in_step':
					return { ...base, status: words.inStep, tone: 'ok', update: false };
				case 'not_deployed':
					return { ...base, status: words.notDeployed, tone: 'quiet', update: false };
				case 'unknown':
					return { ...base, status: words.unknown, tone: 'unknown', update: false };
				case 'needs_update':
					return { ...base, status: words.needsUpdate, tone: 'needs', update: true };
				case 'needs_deploy_and_update':
					return {
						...base,
						status: words.needsUpdate,
						tone: 'needs',
						update: true,
						foundingSign: words.foundingSign
					};
			}
		})
	];
}

/** The review's lines: the change whole, then who signs it on Ethereum (K11). */
export function reviewLines(
	draft: KeyDraft,
	plan: { resulting: { owners: unknown[]; threshold: number }; signatures_needed: number },
	from: number,
	nameOf: (owner: string) => string,
	words: KeyChangeWords
): string[] {
	const m = plan.resulting.threshold;
	const n = plan.resulting.owners.length;
	const head = (() => {
		switch (draft.type) {
			case 'add':
				return fill(words.reviewAdd, { name: draft.name.trim(), m, n });
			case 'remove':
				return fill(words.reviewRemove, { name: nameOf(draft.owner), m, n });
			case 'replace':
				return fill(words.reviewReplace, {
					old: nameOf(draft.owner),
					name: draft.name.trim(),
					m,
					n
				});
			case 'threshold':
				return fill(words.reviewThreshold, { m, n, from });
			case 'migrate':
				return '';
		}
	})();
	if (draft.type === 'migrate') {
		return [
			fill(words.migrateReview, { m, n }),
			fill(words.migrateSigned, { m: plan.signatures_needed })
		];
	}
	return [head, fill(words.onEthereum, { m: plan.signatures_needed })];
}

/** 1…`top`, each said as "Signatures needed: k of n". */
const choicesUpTo = (top: number, words: KeyChangeWords) =>
	Array.from({ length: Math.max(0, top) }, (_, i) => ({
		value: i + 1,
		label: fill(words.needed, { m: i + 1, n: top })
	}));

/**
 * The keys block with the record and the changes drawn in. `keyN` is the
 * block's own "Key {{n}}"; `nameFits` the core's rule for a key's name.
 */
export function withKeyChange(
	model: WalletKeysModel,
	input: {
		state: KeyChangeState;
		account: Account | undefined;
		words: KeyChangeWords;
		keyN: string;
		door: DoorPhase;
		/** Spec 114 (C4): the door failed because no extension is here for a legacy key. */
		doorExtensionNeeded?: boolean;
		nameFits: (name: string) => boolean;
	}
): WalletKeysModel {
	const { state, account, words, door } = input;
	if (state.address === null || account === undefined) return model;
	if (state.address !== account.address.toLowerCase()) return model;
	const view: KeyChangeView = { rowWords: { remove: words.remove, replace: words.replace } };
	const doorShut = door !== 'none' && door !== 'ready';
	if (door === 'failed') view.door = { retry: words.retry };
	const record = state.record.type === 'record' ? state.record.record : null;

	if (record === null) {
		const m = state.deviceThreshold;
		const n = model.rows.length;
		if (n > 0 && !(m === 1 && n === 1)) view.needed = fill(words.needed, { m, n });
		if (state.record.type === 'closed') view.closed = words.closed;
		if (state.record.type === 'reading') view.status = { text: words.reading };
		if (state.record.type === 'unreadable') {
			view.status = { text: words.unreadable, retry: words.retry };
		}
		return { ...model, change: view };
	}

	const m = record.current.threshold;
	const n = record.current.owners.length;
	if (!(m === 1 && n === 1)) view.needed = fill(words.needed, { m, n });
	const stage = state.stage;
	const idle = (stage.type === 'none' || stage.type === 'changed') && !state.busy;
	// Spec 114: a legacy wallet adds or replaces no key (C2) — it moves.
	const legacy = isLegacyRecord(record);
	const rows = ownerRows(model.rows, record, account, words, input.keyN, {
		remove: idle,
		replace: idle && !legacy
	});
	const nameOf = (owner: string) =>
		rows.find((row) => row.owner?.owner === owner.toLowerCase())?.name ?? shortAddress(owner);
	if (legacy) {
		view.legacy = {
			title: words.legacyTitle,
			body: words.legacyBody,
			locked: words.legacyLocked,
			...(input.doorExtensionNeeded ? { noExtension: words.legacyNoExtension } : {})
		};
	} else if ((record.founding_rp_id ?? '').toLowerCase() === LEGACY_RP_ID) {
		view.keepOld = words.keepOld;
	}
	if (idle) {
		view.actions = legacy
			? { migrate: words.migrate, ...(n > 1 ? { threshold: words.changeNeeded } : {}) }
			: { add: words.add, ...(n > 1 ? { threshold: words.changeNeeded } : {}) };
	}

	if (stage.type === 'draft' || stage.type === 'creating') {
		const draft = stage.draft;
		const working = stage.type === 'creating';
		const refusal = stage.type === 'draft' ? refusalText(stage.refusal, words) : undefined;
		const failure = stage.type === 'draft' ? failureText(stage.failure, words) : undefined;
		const base = { cancel: words.cancel, working, refusal, failure };
		switch (draft.type) {
			case 'add':
				view.draft = {
					...base,
					kind: 'add',
					title: words.add,
					name: draft.name,
					nameLabel: words.keyName,
					choices: choicesUpTo(n + 1, words),
					threshold: draft.threshold,
					submit: words.add,
					opensSignThis: door !== 'none',
					canSubmit: input.nameFits(draft.name) && !doorShut && !working
				};
				break;
			case 'replace':
				view.draft = {
					...base,
					kind: 'replace',
					title: words.replace,
					subject: nameOf(draft.owner),
					name: draft.name,
					nameLabel: words.keyName,
					submit: words.replace,
					opensSignThis: door !== 'none',
					canSubmit: input.nameFits(draft.name) && !doorShut && !working
				};
				break;
			case 'remove':
				view.draft = {
					...base,
					kind: 'remove',
					title: words.remove,
					subject: nameOf(draft.owner),
					choices: choicesUpTo(n - 1, words),
					threshold: draft.threshold,
					submit: words.remove,
					opensSignThis: false,
					canSubmit: !working
				};
				break;
			case 'threshold':
				view.draft = {
					...base,
					kind: 'threshold',
					title: words.changeNeeded,
					choices: choicesUpTo(n, words),
					threshold: draft.threshold,
					submit: words.changeNeeded,
					opensSignThis: false,
					canSubmit: !working
				};
				break;
			case 'migrate':
				view.draft = {
					...base,
					kind: 'migrate',
					title: words.migrate,
					body: words.migrateBody,
					...(working && stage.type === 'creating'
						? {
								progress: fill(words.migrateCreating, {
									n: Math.min((stage.made ?? 0) + 1, stage.total ?? draft.count),
									total: stage.total ?? draft.count
								})
							}
						: {}),
					submit: words.migrate,
					opensSignThis: door !== 'none',
					canSubmit: !doorShut && !working
				};
				break;
		}
	}

	if (stage.type === 'review') {
		view.review = {
			lines: reviewLines(stage.draft, stage.plan, m, nameOf, words),
			confirm: stage.draft.type === 'migrate' ? words.migrateConfirm : words.confirm,
			cancel: words.cancel,
			signing: stage.signing,
			disabled: doorShut && !stage.signing,
			failure: failureText(stage.failure, words)
		};
	}

	if (stage.type === 'changed') view.done = stage.migrated ? words.migrated : words.done;

	// The networks follow Ethereum only while no change of it is in flight.
	const locked = stage.type === 'creating' || (stage.type === 'review' && stage.signing);
	if (state.networks.type === 'plans') {
		const plans = state.networks.plans;
		const unread = plans.filter((p) => p.type === 'unknown');
		view.networks = {
			title: words.networks,
			rows: networkRows(plans, state, words, door, locked),
			update: words.update,
			...(unread.length > 0
				? {
						unread: {
							text: unread.some((p) => p.type === 'unknown' && p.reason === 'founding_unread')
								? words.foundingUnread
								: words.unknown,
							retry: words.retry
						}
					}
				: {})
		};
		const offerAll = (stage.type === 'changed' && stage.widens) || state.guided;
		if (offerAll && state.nextGuided !== null) {
			view.updateAll = {
				label: words.updateAll,
				body: words.updateAllBody,
				disabled: locked || state.busy || doorShut,
				working: Object.values(state.runs).includes('updating')
			};
		}
	} else if (state.networks.type === 'reading') {
		view.networks = { title: words.networks, rows: [], update: words.update };
	}

	return { ...model, rows, count: String(n), change: view };
}

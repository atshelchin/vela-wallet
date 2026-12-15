/**
 * The one place a challenge gets signed, by the passkey the account signs with
 * — on SignThis, or (in Vela's Chrome extension, per account) in its own
 * confirm.
 *
 * Every signing path (the dApp sheet's transactions and messages — on the web
 * and in the Chrome extension, which packages this same client — the wallet's
 * own send) calls this with the digest it computed, and continues exactly as
 * before: what comes back is an `Assertion` over THAT digest, by one of the
 * account's keys.
 *
 * WHICH key, and over which route, is not asked here (founder, 2026-09-26):
 * the account record names it and the core reads it (`signingPlan`).
 *
 * WHERE it is confirmed is the core's one rule (`signingRoute`, spec 111
 * B18, through `routeHere`):
 *
 * - `signthis` — the core's SignThis request over exactly the digest (the core
 *   refuses one whose `expect` is not it), for the account's rpId, handed to
 *   the endpoint the route names (checked by its hash before it opened), and
 *   the answer the core accepts (`signThisAccept`: from that endpoint's
 *   origin only, at a pinned release). No fallback to the wallet's own
 *   passkey;
 * - `in_vela` — a development host's own passkeys, as before;
 * - `blocked` — no SignThis here can sign for the account's domain; the
 *   refusal carries the core's reason to the sign/send core
 *   (`venue_blocked`), which says it in the person's language.
 *
 * An account this device holds no readable record of signs nothing here
 * where this shell's passkeys are `getvela.app`'s (spec 110 D1): the wallet's
 * own passkey call would sign outside SignThis, and SignThis cannot be asked
 * without the account's keys. Off `getvela.app` it signs as it always did.
 */

import {
	signingPlan,
	signThisAccept,
	signThisPasteRequestText,
	signThisReadPasteAnswer,
	signThisSignatureRequest,
	toHex,
	type SignerKey,
	type SignThisKept
} from '#lib/core/kernels.ts';
import {
	accountWithCredential,
	signatureProgress,
	type OwnerSet,
	type SignatureProgress
} from '#lib/core/keys.ts';
import type { CollectedAssertion } from '#lib/core/generated/CollectedAssertion.ts';
import type { SignatureUse } from '#lib/core/generated/SignatureUse.ts';
import { session } from '#lib/session/core/session.svelte.ts';
import { multiSign, type MultiSignView } from './multi-sign.svelte';
import type { KeyMethod } from '#lib/core/generated/KeyMethod.ts';
import type { PageFailure } from '#lib/core/generated/PageFailure.ts';
import type { KeyRoute } from '#lib/core/generated/KeyRoute.ts';
import type { VenueBlock } from '#lib/core/generated/VenueBlock.ts';
import { cancelSign, sign, signWithAny, type Assertion } from '#lib/onboarding/core/passkey.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { AskerGoneError } from '#lib/signing/core/sign-types.ts';
import { PageHandoffError } from './page-handoff.svelte';
import { handOffToSignThis, signThisSession, type SignThisDeps } from './signthis-handoff.svelte';
import {
	backToWebPage,
	isLegacyRpId,
	routeHere,
	signatureRpId,
	signsForVelaHere
} from './signthis-route';
import type { Account } from '#lib/core/generated/Account.ts';
import { clearAccountNotHere, markAccountNotHere } from './account-not-here.svelte';

export interface ChallengeSigner {
	/** The Safe the signature is for. */
	account: string;
	/** Its founding keys: a signature must be by one of them. */
	keys: SignerKey[];
	/** The allow-list for a record that names no sign-in key, as each path built it before. */
	credentials: { id: string; transports?: string }[];
	/**
	 * What was asked: a dApp's own method, params and origin; the wallet's own
	 * send says `''` for both.
	 */
	request: { method: string; params: unknown; origin: string; chainId: number };
	/**
	 * Tell the asker the request is still being answered while the page has it
	 * (spec 082: the extension's `claim('sign')`); `false` — the request is
	 * gone. Absent: nobody to keep.
	 */
	keepAlive?: () => Promise<boolean>;
}

/**
 * The operation a SafeOp digest covers, as the page decodes it
 * (`safe-transaction.ts` `OperationToSign`): the assembled op in the page's
 * field names, and the legs before the fee leg.
 */
export interface OperationForPage {
	userOp: Record<string, string>;
	calls: { to: string; value: string; data: string }[];
}

/**
 * This account cannot sign here (spec 102): nothing on this device can reach
 * its keys. `block` is the core's reason — the same one Settings draws under
 * the account's "Where you review and sign" — and the executors hand it back
 * to the core as `venue_blocked { block }` (the sign sheet's
 * `SignErrorNotice.venue_block`, the send screen's `SendView.tx_venue_block`),
 * which says it in the person's words. The message is for logs only: it names
 * the block's type, never a sentence of ours.
 */
export class VenueBlockedError extends Error {
	constructor(readonly block: VenueBlock) {
		super(`venue blocked: ${block.type}`);
		this.name = 'VenueBlockedError';
	}
}

/**
 * The person declined on the trusted signing page, or closed it unsigned. A
 * passkey cancel to every path that has no asker (the wallet's own send keeps
 * its confirm open for another try, `passkey_cancelled`); the dApp path
 * answers the site 4001 — the page is the venue, so its "no" is the person's
 * answer (`SignSubmitOutcome::PageDeclined`).
 */
export class PageDeclinedError extends Error {
	/** Read as a passkey prompt the person closed, wherever one is. */
	readonly kind = 'cancelled' as const;
	readonly timedOut = false;
	constructor() {
		super('The signing page was closed without signing');
		this.name = 'PageDeclinedError';
	}
}

/**
 * The page did not sign, and not because the person said no: it was not
 * opened (its check failed), never answered, refused by its own rules, or
 * answered with something that is not this account's signature of the core's
 * bytes. Nothing was signed. `failure` and `code` say which, for the sheet's
 * line and the logs.
 */
export class PageSignFailedError extends Error {
	constructor(
		readonly failure: string,
		readonly code = ''
	) {
		super(
			failure === 'unverified'
				? `The signing page's answer did not check out (${code}) — nothing was signed`
				: failure === 'declined'
					? 'The signing page refused this request — nothing was signed'
					: failure === 'not_opened'
						? 'The signing page did not pass its check, so it was not opened — nothing was signed'
						: failure === 'silent'
							? 'The signing page did not answer — nothing was signed'
							: 'The signing page could not take this request — nothing was signed'
		);
		this.name = 'PageSignFailedError';
	}

	/**
	 * The core's word for it (round 7, r7-2 / r7-7): the sheet and the asking
	 * site hear WHY the page did not sign — not answering, an answer that is
	 * not this request's, its own refusal, a check that failed — never "the
	 * transaction could not be submitted", which a message never is.
	 */
	get page(): PageFailure {
		switch (this.failure) {
			case 'silent':
				return 'unanswered';
			case 'unverified':
				return 'mismatch';
			case 'not_opened':
				return 'not_opened';
			default:
				return 'refused';
		}
	}
}

/**
 * Spec 110 D1: no readable record of the account on this device, where this
 * shell's passkeys are `getvela.app`'s — another tab removed it, or a newer
 * build wrote one this build cannot read. Nothing was signed: the wallet's
 * own passkey call would be a signature outside SignThis.
 */
export class AccountNotHereError extends Error {
	constructor() {
		super('This account cannot be read on this device — nothing was signed');
		this.name = 'AccountNotHereError';
	}
}

/**
 * How the stored `record` signs on `chainId` (`signingPlan`), its `domain`
 * the rpId of the keys asked there (spec 114 C2: the account's own, or the
 * founding keys' on a network not updated since a migration).
 */
function planFor(record: Account, chainId: number | undefined): ReturnType<typeof signingPlan> {
	const plan = signingPlan(record);
	if (plan === null) return null;
	return { ...plan, domain: signatureRpId(record, chainId) };
}

/** The kinds the page decodes from an assembled operation (`SignatureKind::{UserOperation, Batch}`). */
const OPERATION_METHODS = new Set(['', 'eth_sendTransaction', 'wallet_sendCalls']);

/**
 * Sign `challenge` where the account signs: with the key it signed in with,
 * over the route it signed in over (or, for a record written before it named
 * that key, the way it always did) — or on its trusted signing page, handed
 * the request the core builds from `signer.request` and `operation`.
 */
export async function signChallenge(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	operation?: OperationForPage
): Promise<Assertion> {
	const record = loadAccounts().find(
		(account) => account.address.toLowerCase() === signer.account.toLowerCase()
	);
	// The STORED record, read by the core: it migrates one from before 102.
	// Spec 114 (C2): asked of the keys of this network's rpId.
	const plan = record === undefined ? null : planFor(record, signer.request.chainId);
	clearAccountNotHere();
	if (record === undefined || plan === null) {
		// D1: on getvela.app nothing signs outside SignThis — and SignThis
		// cannot be asked for an account this device cannot read. The sheet
		// says so in its own sentence.
		if (signsForVelaHere()) {
			markAccountNotHere(signer.account);
			throw new AccountNotHereError();
		}
		return signAsBefore(challenge, signer);
	}
	// Spec 111 B18: the core's rule (`signingRoute`) — SignThis always, but
	// on a development host's own passkeys. A method it routes nowhere is
	// never signed.
	const route = routeHere(record, signer.request.method, plan.domain);
	if (route?.type === 'blocked') throw new VenueBlockedError(route.block);
	if (route?.type === 'signthis') {
		// A web endpoint (the one the route names), or the SignThis extension
		// the person chose (D13): the window the press opened shows one of
		// them, and the core takes the answer from that one's origin only.
		return signOnSignThis(challenge, signer, record.name, plan, operation);
	}
	if (route === null || signsForVelaHere()) {
		// A method nothing signs — or a `getvela.app` page whose route is not
		// SignThis: refused here, never signed in the wallet.
		throw new PageSignFailedError('unsupported', route?.type ?? signer.request.method);
	}
	// What remains: a development host's own passkeys, the parallel space.
	return signInVela(challenge, signer, record, plan);
}

/** The wallet's own passkey call: the key the account signs with, over the route it reaches it by. */
function signInVela(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	record: object,
	plan: NonNullable<ReturnType<typeof signingPlan>>
): Promise<Assertion> {
	const key = plan.key ?? null;
	if (key === null) return signWithAny(toHex(challenge), signer.credentials);
	// The one credential, over the transports the core names — where it was
	// chosen to be and where the sign-in found it. The chosen method's hint
	// only when that is the same place: a key the sign-in found somewhere else
	// must not be steered away from it, and a signature is never stricter than
	// the ceremony that proved the key answers.
	return sign(
		toHex(challenge),
		key.credential_id,
		key.transports,
		foundWhereChosen(record, key) ? (key.method as KeyMethod) : undefined
	);
}

/** Stands in for the browser in tests (`signthis-handoff.svelte.ts`). */
let signThisDeps: SignThisDeps | undefined;
export function setSignThisDeps(deps: SignThisDeps | undefined): void {
	signThisDeps = deps;
}

/** A hand-off's ending, as every signing path already reads one. */
function handoffOutcome(error: unknown): unknown {
	if (!(error instanceof PageHandoffError)) return error;
	if (error.failure === 'gone') return new AskerGoneError('sign');
	if (error.byPerson) return new PageDeclinedError();
	return new PageSignFailedError(error.failure, error.code);
}

/**
 * Spec 110: SignThis reviews and signs — the core's SignThis request over
 * exactly `challenge`, the page checked by its hash and opened on the card's
 * Open, and back the answer the core accepted (`signThisAccept`), as an
 * `Assertion` over `challenge` that every path continues with unchanged.
 */
async function signOnSignThis(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	name: string,
	plan: NonNullable<ReturnType<typeof signingPlan>>,
	operation: OperationForPage | undefined,
	/**
	 * Spec 112: one key of several — the credentials this request names (the
	 * keys still missing that this device knows by id; none when one of them
	 * it knows by its public key only), and whether the sign-in key's route
	 * applies (it is among them). Absent: the request as it always was.
	 */
	only?: { credentialIdsHex: string[]; useKeyRoute: boolean }
): Promise<Assertion> {
	const { method, params, origin, chainId } = signer.request;
	if (OPERATION_METHODS.has(method) && operation === undefined) {
		throw new PageSignFailedError('unsupported', 'no operation');
	}
	const digestHex = toHex(challenge);
	const stored = loadAccounts().find(
		(a) => a.address.toLowerCase() === signer.account.toLowerCase()
	);
	const here = stored === undefined ? null : routeHere(stored, method, plan.domain);
	// Spec 114 (C4): a legacy key signs in SignThis's extension or not at all.
	const legacy = isLegacyRpId(plan.domain);
	try {
		return await handOffToSignThis<Assertion>(
			{
				kind: 'signature',
				signer: name,
				keyLabel: plan.key_label,
				channel: here?.type === 'signthis' ? here.channel : 'web',
				endpoint: here?.type === 'signthis' ? (here.endpoint ?? undefined) : undefined,
				onUnusable: () => {
					if (!legacy) backToWebPage(signer.account);
				},
				extensionOnly: legacy,
				build: (idHex) => {
					const kept = signThisSignatureRequest(
						{
							method,
							params,
							origin,
							chainId,
							account: signer.account,
							accountName: name,
							credentialIdsHex: only?.credentialIdsHex ?? signer.keys.map((k) => k.credentialId),
							keyRoute: only && !only.useKeyRoute ? undefined : (plan.key ?? undefined),
							userOp: OPERATION_METHODS.has(method) ? operation?.userOp : null,
							calls: OPERATION_METHODS.has(method) ? operation?.calls : [],
							rpId: plan.domain,
							digestHex
						},
						idHex
					);
					return kept;
				},
				accept: (answer, kept) =>
					signThisAccept({ request: kept, answer, keys: signer.keys, digestHex }),
				keepAlive: signer.keepAlive
			},
			signThisDeps
		);
	} catch (error) {
		const outcome = handoffOutcome(error);
		if (outcome !== error) throw outcome;
		// The core would not build a request for this: nothing was opened.
		throw new PageSignFailedError(
			'unsupported',
			error instanceof Error ? error.message : String(error)
		);
	}
}

/**
 * Whether the sign-in found the key where the person chose it to be: the route
 * names nothing beyond what the choice alone would. "What the choice alone
 * would" is the core's answer for the same record without where the key was
 * found — the rule stays the core's, not a copy of it here.
 */
function foundWhereChosen(record: object, key: KeyRoute): boolean {
	const probe: Record<string, unknown> = {
		...record,
		sign_in_key: { credential_id: key.credential_id, method: key.method, transports: '' }
	};
	// An older build's copy would win over the probe when it names another key.
	delete probe.signed_in_with;
	const chosen = signingPlan(probe)?.key ?? null;
	return chosen === null || chosen.transports === key.transports;
}

/**
 * A record with no sign-in key (or none stored for the address): every
 * founding credential allowed, each with the transports it registered with,
 * and the browser left to pick.
 */
function signAsBefore(challenge: Uint8Array, signer: ChallengeSigner): Promise<Assertion> {
	return signWithAny(toHex(challenge), signer.credentials);
}

/** Abort whatever is signing — the passkey prompt, or a signature on SignThis. */
export function cancelChallenge(): void {
	cancelSign();
	if (signThisSession.current?.kind === 'signature') signThisSession.current.cancel();
}

// ---------------------------------------------------------------------------
// Spec 112: m signatures, one key at a time
// ---------------------------------------------------------------------------

/** What a signature collected key by key is for, and who checks it. */
export interface Collection {
	/** `user_operation` (its window) or `safe_message`. */
	use: SignatureUse;
	/** The owners and m that check it on the operation's network (or the founding set where undeployed). */
	signers: OwnerSet;
	/** Not yet updated on that network: the founding keys sign (K6). */
	foundingSigns: boolean;
}

/** The person chose "Start over" while signatures were being collected. */
export class CollectionAbandonedError extends PageDeclinedError {
	constructor() {
		super();
		this.name = 'CollectionAbandonedError';
	}
}

const strip0x = (hex: string) => (hex.startsWith('0x') ? hex.slice(2) : hex);
const norm = (key: string) => {
	const body = strip0x(key.trim()).toLowerCase();
	return body.length === 128 ? `04${body}` : body;
};

/**
 * Sign `challenge` with m of `collection.signers`' keys, one SignThis request
 * per key — each naming the keys still missing — and return the first
 * assertion with the whole signature the core put together
 * (`encodedSignature`: the window and the m parts, or the EIP-1271 parts).
 *
 * The first key is asked exactly as a one-key signature is (the press that
 * confirmed opened its window). While more are needed the sheet shows "k of m
 * signed" and waits for the person: another key here (SignThis opens in that
 * press), a key on another device (the request as text, its answer pasted
 * back, CHANNELS §4), or Start over. Every answer is checked by SignThis's
 * rules 1–8 (`signThisAccept`) and then by `signatureProgress` against the
 * keys of THIS network; one that does not count says so and is not used.
 */
export async function signChallengeCollected(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	operation: OperationForPage | undefined,
	collection: Collection
): Promise<Assertion & { encodedSignature: string }> {
	const record = loadAccounts().find(
		(account) => account.address.toLowerCase() === signer.account.toLowerCase()
	);
	const plan = record === undefined ? null : planFor(record, signer.request.chainId);
	if (record === undefined || plan === null) {
		markAccountNotHere(signer.account);
		throw new AccountNotHereError();
	}
	clearAccountNotHere();
	const route = routeHere(record, signer.request.method, plan.domain);
	if (route?.type === 'blocked') throw new VenueBlockedError(route.block);
	const onSignThis = route?.type === 'signthis';
	if (!onSignThis && (route === null || signsForVelaHere())) {
		throw new PageSignFailedError('unsupported', route?.type ?? signer.request.method);
	}
	// Every key this device holds for the account, by id where it knows one:
	// a key added on another device is known by its public key only, and
	// SignThis's accept finds it by its signature (B12).
	const rows =
		record.keys.length > 0
			? record.keys.map((k) => ({ credentialId: k.credential_id, publicKeyHex: k.public_key_hex }))
			: [{ credentialId: record.id, publicKeyHex: record.public_key_hex }];
	const keys = rows.map((row) => ({ ...row, publicKeyHex: norm(row.publicKeyHex) }));
	const idOf = (key: string) => keys.find((k) => k.publicKeyHex === key)?.credentialId ?? '';
	const challengeHex = toHex(challenge);
	const assertions: CollectedAssertion[] = [];
	let first: Assertion | null = null;
	let progress: SignatureProgress = signatureProgress({
		use: collection.use,
		challenge: challengeHex,
		signers: collection.signers,
		assertions
	});
	const deadlineMs =
		collection.use.type === 'user_operation' && collection.signers.threshold > 1
			? collection.use.valid_until * 1000
			: null;
	const view = (over: Partial<MultiSignView> = {}): MultiSignView => ({
		threshold: progress.threshold,
		collected: progress.collected,
		deadlineMs,
		busy: false,
		notice: null,
		requestText: multiSign.current?.requestText ?? null,
		foundingSigns: collection.foundingSigns,
		onSignThis,
		...over
	});
	/** The request for the keys still missing, as SignThis names them. */
	const missing = () => {
		const ids = progress.missing_keys.map(idOf);
		const unnamed = ids.some((id) => id === '');
		const signInKey = plan.key?.credential_id ?? '';
		return {
			credentialIdsHex: unnamed ? [] : ids,
			useKeyRoute:
				assertions.length === 0 && signInKey !== '' && ids.includes(signInKey) && !unnamed
		};
	};
	/** Count one accepted answer; `false` when the core did not. */
	const count = (assertion: Assertion): boolean => {
		const key = assertion.publicKeyHex
			? norm(assertion.publicKeyHex)
			: (keys.find((k) => k.credentialId.toLowerCase() === assertion.credentialId.toLowerCase())
					?.publicKeyHex ?? '');
		if (key === '') return false;
		const next = [
			...assertions,
			{
				public_key_hex: key,
				authenticator_data: assertion.authenticatorDataHex,
				client_data_json: assertion.clientDataJSONHex,
				signature_der: assertion.signatureHex
			}
		];
		const after = signatureProgress({
			use: collection.use,
			challenge: challengeHex,
			signers: collection.signers,
			assertions: next
		});
		if (after.refused.some((r) => r.index === next.length - 1)) return false;
		assertions.push(next[next.length - 1]);
		progress = after;
		first ??= assertion;
		learnCredential(signer.account, key, assertion.credentialId);
		return true;
	};
	const askHere = (): Promise<Assertion> => {
		const only = missing();
		if (onSignThis) {
			return signOnSignThis(challenge, signer, record.name, plan, operation, only);
		}
		// A development host's own passkeys (the parallel space).
		const allowed = only.credentialIdsHex.map((id) => ({ id }));
		return signWithAny(challengeHex, allowed);
	};

	try {
		// The first key: as a one-key signature is asked, in the press that
		// confirmed. Its refusal is the flow's, as it always was.
		const answer = await askHere();
		if (!count(answer)) throw new PageSignFailedError('unverified', 'not_a_signer');
		while (progress.signature === undefined) {
			multiSign.current = view();
			const action = await multiSign.wait();
			if (action.type === 'cancel') throw new CollectionAbandonedError();
			if (action.type === 'request_text') {
				multiSign.current = view({
					requestText: byHandText(challenge, signer, record.name, plan, operation, missing())
				});
				continue;
			}
			multiSign.current = view({ busy: true });
			let accepted: boolean;
			try {
				const next =
					action.type === 'paste' ? acceptPasted(action.text, keys, challengeHex) : await askHere();
				accepted = count(next);
			} catch (error) {
				// The window closed, the page refused, or a pasted text did not
				// check out: nothing counted, and the person chooses again.
				if (error instanceof AskerGoneError) throw error;
				accepted = false;
			}
			if (!accepted) multiSign.current = view({ notice: 'refused' });
		}
		const signature = progress.signature;
		if (first === null || signature === undefined) throw new Error('nothing signed');
		return { ...(first as Assertion), encodedSignature: signature };
	} finally {
		multiSign.end();
	}
}

/** The kept request given by hand, for the answer that comes back pasted. */
let handKept: SignThisKept | null = null;

/** The request for the keys still missing, as text for another device (CHANNELS §4). */
function byHandText(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	name: string,
	plan: NonNullable<ReturnType<typeof signingPlan>>,
	operation: OperationForPage | undefined,
	only: { credentialIdsHex: string[] }
): string {
	const { method, params, origin, chainId } = signer.request;
	const id = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) =>
		b.toString(16).padStart(2, '0')
	).join('');
	const kept = signThisSignatureRequest(
		{
			method,
			params,
			origin,
			chainId,
			account: signer.account,
			accountName: name,
			credentialIdsHex: only.credentialIdsHex,
			keyRoute: undefined,
			userOp: OPERATION_METHODS.has(method) ? operation?.userOp : null,
			calls: OPERATION_METHODS.has(method) ? operation?.calls : [],
			rpId: plan.domain,
			digestHex: toHex(challenge)
		},
		id
	);
	handKept = { ...kept, byHand: true };
	return signThisPasteRequestText(handKept);
}

/** A pasted answer to the request given by hand, checked as any SignThis answer is. */
function acceptPasted(
	text: string,
	keys: { credentialId: string; publicKeyHex: string }[],
	digestHex: string
): Assertion {
	if (handKept === null) throw new Error('no request given by hand');
	const { answer } = signThisReadPasteAnswer(text);
	return signThisAccept({ request: handKept, answer, keys, digestHex });
}

/** A key first seen signing here: its credential id is kept on the record (B12). */
function learnCredential(account: string, publicKeyHex: string, credentialId: string): void {
	if (!credentialId) return;
	const record = loadAccounts().find((a) => a.address.toLowerCase() === account.toLowerCase());
	if (record === undefined) return;
	const known = record.keys.find((k) => norm(k.public_key_hex) === publicKeyHex);
	if (known === undefined || known.credential_id !== '') return;
	const next = accountWithCredential(record, publicKeyHex, credentialId);
	if (next !== null) session.accountKeysKnown(account, next);
}

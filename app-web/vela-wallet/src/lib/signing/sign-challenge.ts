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
 * - `signthis` — the web wallet always, the extension when the account
 *   chose it: the core's SignThis request over exactly the digest (the core
 *   refuses one whose `expect` is not it), for the account's rpId, handed to
 *   the endpoint the route names (checked by its hash before it opened), and
 *   the answer the core accepts (`signThisAccept`: from that endpoint's
 *   origin only, at a pinned release). No fallback to the wallet's own
 *   passkey;
 * - `in_vela` with an `rp_id` — the extension's own confirm: its own full
 *   sheet showed it, its own passkey call names the account's domain, and
 *   the answer is taken only as the core takes it (`ownAccept`: that rpId's
 *   hash, this page's origin, the digest, the user verified, one of the
 *   account's keys);
 * - `in_vela` without one — a development host's own passkeys, as before;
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
	ownAccept,
	signingPlan,
	signThisAccept,
	signThisSignatureRequest,
	toHex,
	type SignerKey
} from '#lib/core/kernels.ts';
import type { KeyMethod } from '#lib/core/generated/KeyMethod.ts';
import type { PageFailure } from '#lib/core/generated/PageFailure.ts';
import type { KeyRoute } from '#lib/core/generated/KeyRoute.ts';
import type { VenueBlock } from '#lib/core/generated/VenueBlock.ts';
import { cancelSign, sign, signWithAny, type Assertion } from '#lib/onboarding/core/passkey.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { AskerGoneError } from '#lib/signing/core/sign-types.ts';
import { PageHandoffError } from './page-handoff.svelte';
import { handOffToSignThis, signThisSession, type SignThisDeps } from './signthis-handoff.svelte';
import { backToWebPage, routeHere, signsForVelaHere } from './signthis-route';
import { clearAccountNotHere, markAccountNotHere } from './account-not-here.svelte';
import { explainHanded } from '#lib/elume/explain.svelte.ts';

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
	const plan = record === undefined ? null : signingPlan(record);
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
	// Spec 111 B18: the core's rule for this shell (`signingRoute`) — SignThis
	// on the web always; in the extension, SignThis or its own confirm, as
	// the account chose. A method it routes nowhere is never signed.
	const route = routeHere(record, signer.request.method);
	if (route?.type === 'blocked') throw new VenueBlockedError(route.block);
	if (route?.type === 'signthis') {
		// A web endpoint (the one the route names), or the SignThis extension
		// the person chose (D13): the window the press opened shows one of
		// them, and the core takes the answer from that one's origin only.
		return signOnSignThis(challenge, signer, record.name, plan, operation);
	}
	if (route?.type === 'in_vela' && route.rp_id) {
		// The extension's own confirm: its own full sheet showed it; its own
		// passkey call signs for the account's domain, and the core takes the
		// answer.
		return signOwn(challenge, signer, record, plan, route.rp_id);
	}
	if (route === null || signsForVelaHere()) {
		// A method nothing signs — or a `getvela.app` shell whose route is not
		// its own confirm: refused here, never signed in the wallet.
		throw new PageSignFailedError('unsupported', route?.type ?? signer.request.method);
	}
	// What remains: a development host's own passkeys, the parallel space.
	return signInVela(challenge, signer, record, plan);
}

/**
 * Spec 111 B18: the extension's own passkey call for `rpId`, and its answer
 * held by the core to that rpId, this page's origin, the digest and the
 * account's keys — refused (nothing signed) otherwise.
 */
async function signOwn(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	record: object,
	plan: NonNullable<ReturnType<typeof signingPlan>>,
	rpId: string
): Promise<Assertion> {
	const assertion = await signInVela(challenge, signer, record, plan, rpId);
	try {
		ownAccept({
			rpId,
			origin: typeof location === 'undefined' ? '' : location.origin,
			digestHex: toHex(challenge),
			keys: signer.keys,
			credentialId: assertion.credentialId,
			authenticatorDataHex: assertion.authenticatorDataHex,
			clientDataJSONHex: assertion.clientDataJSONHex,
			signatureHex: assertion.signatureHex
		});
	} catch (error) {
		throw new OwnAnswerError(error instanceof Error ? error.message : String(error));
	}
	return assertion;
}

/**
 * The extension's own answer did not check out (the core's code: another
 * rpId's passkey, another page, another challenge, another key…). Nothing is
 * used.
 */
export class OwnAnswerError extends Error {
	constructor(readonly code: string) {
		super(`The passkey's answer did not check out (${code}) — nothing was signed`);
		this.name = 'OwnAnswerError';
	}
}

/** The wallet's own passkey call: the key the account signs with, over the route it reaches it by. */
function signInVela(
	challenge: Uint8Array,
	signer: ChallengeSigner,
	record: object,
	plan: NonNullable<ReturnType<typeof signingPlan>>,
	rpId?: string
): Promise<Assertion> {
	const key = plan.key ?? null;
	if (key === null) return signWithAny(toHex(challenge), signer.credentials, rpId);
	// The one credential, over the transports the core names — where it was
	// chosen to be and where the sign-in found it. The chosen method's hint
	// only when that is the same place: a key the sign-in found somewhere else
	// must not be steered away from it, and a signature is never stricter than
	// the ceremony that proved the key answers.
	return sign(
		toHex(challenge),
		key.credential_id,
		key.transports,
		foundWhereChosen(record, key) ? (key.method as KeyMethod) : undefined,
		rpId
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
	operation: OperationForPage | undefined
): Promise<Assertion> {
	const { method, params, origin, chainId } = signer.request;
	if (OPERATION_METHODS.has(method) && operation === undefined) {
		throw new PageSignFailedError('unsupported', 'no operation');
	}
	const digestHex = toHex(challenge);
	const stored = loadAccounts().find(
		(a) => a.address.toLowerCase() === signer.account.toLowerCase()
	);
	const here = stored === undefined ? null : routeHere(stored, method);
	try {
		return await handOffToSignThis<Assertion>(
			{
				kind: 'signature',
				signer: name,
				keyLabel: plan.key_label,
				channel: here?.type === 'signthis' ? here.channel : 'web',
				endpoint: here?.type === 'signthis' ? (here.endpoint ?? undefined) : undefined,
				onUnusable: () => backToWebPage(signer.account),
				build: (idHex) => {
					const kept = signThisSignatureRequest(
						{
							method,
							params,
							origin,
							chainId,
							account: signer.account,
							accountName: name,
							credentialIdsHex: signer.keys.map((k) => k.credentialId),
							keyRoute: plan.key ?? undefined,
							userOp: OPERATION_METHODS.has(method) ? operation?.userOp : null,
							calls: OPERATION_METHODS.has(method) ? operation?.calls : [],
							rpId: plan.domain,
							digestHex
						},
						idHex
					);
					// Spec 110 I2: the request about to go to SignThis is the one
					// Elume explains, when the sheet's press asked for it — beside
					// the hand-off, which nothing here waits on.
					try {
						explainHanded(signer.account, kept.request);
					} catch {
						/* an explanation never stands in the signature's way */
					}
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

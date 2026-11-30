/**
 * Spec 110 I2 — the explained block of the signing sheet: what Elume says
 * of the request the wallet hands to SignThis.
 *
 * - **What is sent, and when**: only for an account signed in to Elume
 *   (the person asked, once, on that account), and only the request the
 *   sheet's press hands to SignThis — the moment the core has built it
 *   ({@link explainHanded}, from `signOnSignThis`), so the explanation is of
 *   exactly the bytes about to be signed. The core strips what an
 *   explanation does not need (the claims, the passkeys' ids, the route
 *   hints) and asks `fields: "gist"`, `explain: true` and the page's locale.
 * - **It never holds the signature back**: it is asked beside the hand-off,
 *   and nothing waits for it. While SignThis has the request, the sheet's
 *   status says "Waiting for SignThis…" and, under it, this block.
 * - **What is shown**: only an answer whose `signthis` block is over the
 *   challenge the core computed (B5); Elume's words as Elume's, each line
 *   with its grade; `sign_in` and `payment_required` as the two offers (the
 *   credential is forgotten on `sign_in`); every other answer ends the wait
 *   and the block says nothing.
 * - **Signed out**: the waiting status offers "Read it on Elume", the
 *   hand-off link that runs in the browser, free; nothing is sent.
 */
import {
	elumeExplainAccept,
	elumeExplainRequest,
	elumeHandoffUrl,
	type ElumeExplained
} from './core';
import { elumeCredential, elumeForget, elumeSend, elumeSite, elumeUsed } from './link.svelte';

/** Longer than any run Elume makes (45 s) and its explanation after it. */
export const EXPLAIN_MS = 100_000;

export type ElumeBlockOutcome =
	| ElumeExplained
	/** The account has no live credential: "Read it on Elume" only. */
	| { kind: 'signed_out'; handoff: string };

class ElumeBlock {
	/** The sheet's request this block is for. */
	requestId = $state<string | null>(null);
	/** Asked, and not answered yet. */
	waiting = $state(false);
	outcome = $state<ElumeBlockOutcome | null>(null);
	/** The press that hands the request over, for this account and request. */
	armed: { account: string; requestId: string } | null = null;
	controller: AbortController | null = null;
}

export const elumeBlock = new ElumeBlock();

/** A new request on the sheet (or none): the last one's block goes. */
export function resetExplanation(requestId: string | null): void {
	elumeBlock.controller?.abort();
	elumeBlock.controller = null;
	elumeBlock.armed = null;
	elumeBlock.requestId = requestId;
	elumeBlock.waiting = false;
	elumeBlock.outcome = null;
}

/**
 * The sheet's press is about to hand `requestId`'s signature for `account`
 * to SignThis: the request the core builds next is the one to explain.
 */
export function armExplanation(account: string, requestId: string): void {
	if (elumeBlock.requestId !== requestId) resetExplanation(requestId);
	elumeBlock.armed = { account: account.toLowerCase(), requestId };
}

/** What the browser and the clock give, so a test can stand in for both. */
export interface ExplainDeps {
	send: typeof elumeSend;
	now: () => number;
	locale: () => string;
}

const browserDeps: ExplainDeps = {
	send: elumeSend,
	now: () => Date.now(),
	locale: () => (typeof document === 'undefined' ? 'en' : document.documentElement.lang || 'en')
};

/**
 * The core built `request` (its exact bytes) for `account`'s signature on
 * SignThis. When the sheet's press armed this account, Elume is asked —
 * beside the hand-off, never before it, never holding it. Returns at once.
 */
export function explainHanded(
	account: string,
	request: string,
	deps: ExplainDeps = browserDeps
): void {
	const armed = elumeBlock.armed;
	if (armed === null || armed.account !== account.toLowerCase()) return;
	elumeBlock.armed = null;
	const requestId = armed.requestId;
	const credential = elumeCredential(account);
	const asked = elumeExplainRequest(credential, request, deps.locale(), deps.now());
	if ('error' in asked) {
		// No live credential: the free hand-off only. A request Elume explains
		// nothing of (or one the core cannot read): nothing at all.
		elumeBlock.outcome =
			asked.error.kind === 'sign_in'
				? { kind: 'signed_out', handoff: elumeHandoffUrl(elumeSite(), request) }
				: null;
		return;
	}
	const explaining = asked.ok;
	const controller = new AbortController();
	elumeBlock.controller?.abort();
	elumeBlock.controller = controller;
	elumeBlock.waiting = true;
	const timer = setTimeout(() => controller.abort(), EXPLAIN_MS);
	const settle = (outcome: ElumeBlockOutcome | null) => {
		clearTimeout(timer);
		if (elumeBlock.controller !== controller || elumeBlock.requestId !== requestId) return;
		elumeBlock.controller = null;
		elumeBlock.waiting = false;
		elumeBlock.outcome = outcome;
	};
	void deps.send(explaining.request, controller.signal).then(
		({ status, body }) => {
			const outcome = elumeExplainAccept(explaining, status, body);
			if (outcome.kind === 'sign_in') {
				// The credential is dead (expired, removed, replaced): forgotten,
				// and the next sheet offers to sign in again.
				elumeForget(account);
			} else if (credential !== null && outcome.kind !== 'quiet') {
				elumeUsed(credential, deps.now());
			}
			settle(outcome);
		},
		// Unreachable, cut off, out of time: the wait ends, nothing is said.
		() => settle({ kind: 'quiet' })
	);
}

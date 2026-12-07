/**
 * What every hand-off to SignThis shares (`signthis-handoff.svelte.ts`): how
 * long a page may take, and how a signature that did not come back is told
 * apart. (Spec 111 B18 retired the trusted signing page this file was named
 * for; what stays is its vocabulary.)
 */

/** How long the page has to say it is ready once opened. */
export const READY_MS = 30_000;

/**
 * How long the page's check may take (round 7, r7-2): a host that answers
 * slowly — or never — is a page that is not answering, said as that, and the
 * asking site is answered.
 */
export const CHECK_MS = 20_000;

/**
 * How often the asker is told the request is still being answered while the
 * page has it — well inside the extension's five-minute request window
 * (spec 082 `REQUEST_TTL_MS`), so a person reading a long batch on the page
 * never has the request expire under them.
 */
export const KEEP_ALIVE_MS = 60_000;

/** Why a signature on the page did not come back. */
export type PageHandoffFailure =
	/** The page's check did not pass, or its window was blocked: it was not opened. */
	| 'not_opened'
	/** The person closed the hand-off without signing. */
	| 'closed'
	/** The page answered no — the person declined there (`user_rejected`), or its rules refused (`refused`, `code`). */
	| 'declined'
	/** The page answered, and the answer is not the account's signature of the core's bytes. */
	| 'unverified'
	/** The page never said it was ready, closed, or never answered in time. */
	| 'silent'
	/** The request is gone (the asking page left, its window ran out): nothing more is asked. */
	| 'gone';

export class PageHandoffError extends Error {
	constructor(
		readonly failure: PageHandoffFailure,
		/** The page's own code for a `declined` (`user_rejected` | `refused`), or the core's refusal for `unverified`. */
		readonly code = ''
	) {
		super(`the signing page did not sign: ${failure}${code ? ` (${code})` : ''}`);
		this.name = 'PageHandoffError';
	}

	/** The person's own "no": declined on the page, or the page closed unsigned. */
	get byPerson(): boolean {
		return this.failure === 'closed' || (this.failure === 'declined' && this.code !== 'refused');
	}
}

/**
 * Whose signature a hand-off is: the signing sheet's (`signature`), a key
 * ceremony (`ceremony`), or the wallet's own sign-in to Elume (`elume`,
 * spec 110 I3).
 */
export type HandoffKind = 'signature' | 'ceremony' | 'elume';

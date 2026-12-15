/**
 * The signed-in state of this browser: the sub3 session token (kept in
 * localStorage, dropped when it expires or the server says 401), the
 * server's billing config, the account, and what to resume after a trip to
 * sub3's hosted login or checkout.
 *
 * Nothing here is needed to inspect: the browser path works with all of it
 * absent. Only the AI explanation (and the account page) read it.
 */
import { browser } from '$app/env';
import type { Inspection } from '#lib/ui/deeplink.ts';
import { getAccount, getConfig, type ApiError } from './api.ts';
import {
	CANCELLED,
	CLOSED,
	IGNORED,
	openPopup,
	PopupBlocked,
	readRedirect,
	redirectTo
} from './sub3.ts';
import type { Account, Config, Sub3Result } from './types.ts';

const SESSION = 'elume.sub3.session';

/** A status line for the person, as a key into the locale's `account.notice`. */
export type Notice =
	| { key: 'expired' | 'explainExpired' | 'mismatch' | 'notConfigured' | 'wrongSite' }
	/** A stored session that does not read as one (no token, no address, no expiry). */
	| { key: 'invalid' }
	| { key: 'confirmed' | 'confirming' | 'stillConfirming' | 'ignored' }
	/** The sign-in or checkout window was closed, or cancelled with no reason given. */
	| { key: 'closed' | 'cancelled' }
	| { key: 'sub3'; arg: string }
	/** The token is for another origin than this deployment's sign-in audience. */
	| { key: 'audience'; expected: string; origin: string };
const RESUME = 'elume.resume';

/** sub3's reason as a notice: the shell's own two in the reader's words, sub3's own text quoted. */
const sub3Notice = (reason: string): Notice =>
	reason === CLOSED
		? { key: 'closed' }
		: reason === CANCELLED
			? { key: 'cancelled' }
			: { key: 'sub3', arg: reason };

/** The notices about the session itself: said once, where the sign-in is offered. */
export const SESSION_NOTICES: readonly Notice['key'][] = [
	'audience',
	'expired',
	'explainExpired',
	'invalid'
];

export interface Session {
	address: string;
	token: string;
	/** Milliseconds since the epoch. */
	expiresAt: number;
}

/** What to pick up again after a redirect to sub3 and back. */
export interface Resume {
	inspection: Inspection | null;
	/** Run the explanation again once the report is complete. */
	explain: boolean;
	locale: string;
}

/**
 * A time as milliseconds since the epoch, or null: sub3 says Unix seconds
 * (`/v1/auth/verify`, the hosted login's `expiresAt`); milliseconds (a session
 * stored as such) and an ISO date read too.
 */
export function epochMs(value: unknown): number | null {
	let n = NaN;
	if (typeof value === 'number') n = value;
	else if (typeof value === 'string' && value.trim())
		n = /^\s*\d+(\.\d+)?\s*$/.test(value) ? Number(value) : Date.parse(value);
	if (!Number.isFinite(n) || n <= 0) return null;
	return n < 1e12 ? n * 1000 : n;
}

/** The token's own `exp` (a JWT's, in seconds), in milliseconds; null when it has none. */
function tokenExpiry(token: string | undefined): number | null {
	try {
		const payload = JSON.parse(atob(token!.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
		return typeof payload.exp === 'number' ? epochMs(payload.exp) : null;
	} catch {
		return null;
	}
}

/** When a sub3 sign-in ends, in milliseconds: the earlier of `expiresAt` and the token's `exp`. */
export function expiryOf(result: Sub3Result, now = Date.now()): number {
	const said = epochMs(result.expiresAt);
	const exp = tokenExpiry(result.token);
	if (said !== null && exp !== null) return Math.min(said, exp);
	// Neither readable: keep it for a day, the server decides.
	return said ?? exp ?? now + 24 * 3600 * 1000;
}

/**
 * The session kept in this browser, read back: a valid one (its expiry in
 * milliseconds, even when kept in seconds), or none and the notice that says
 * why — expired, or not a session at all. Never dropped without a word;
 * nothing kept is nothing to say.
 */
export function readSession(
	raw: string | null,
	now = Date.now()
): { session: Session | null; notice: Notice | null } {
	if (raw === null) return { session: null, notice: null };
	const invalid = { session: null, notice: { key: 'invalid' } } as const;
	let saved: unknown;
	try {
		saved = JSON.parse(raw);
	} catch {
		return invalid;
	}
	if (!saved || typeof saved !== 'object') return invalid;
	const s = saved as Record<string, unknown>;
	const expiresAt = epochMs(s.expiresAt);
	if (
		typeof s.token !== 'string' ||
		!s.token ||
		typeof s.address !== 'string' ||
		!/^0x[0-9a-fA-F]{40}$/.test(s.address) ||
		expiresAt === null
	)
		return invalid;
	if (expiresAt <= now) return { session: null, notice: { key: 'expired' } };
	return { session: { address: s.address.toLowerCase(), token: s.token, expiresAt }, notice: null };
}

/**
 * What a 401 means: the server names the audience it expects when the token
 * is for another origin (a page opened on the wrong address) — said as such,
 * never as "expired"; otherwise the session is over.
 */
export function unauthorized(
	body: Record<string, unknown> | undefined,
	fallback: 'expired' | 'explainExpired' = 'expired'
): Notice {
	const expected = body?.expectedAudience;
	if (typeof expected === 'string' && expected)
		return {
			key: 'audience',
			expected,
			origin: typeof location === 'object' ? location.origin : String(body?.tokenAudience ?? '')
		};
	return { key: fallback };
}

/** This page cannot sign in: the deployment's audience is another origin. */
export function wrongOrigin(config: Config | null): { origin: string; audience: string } | null {
	const s = config?.sub3;
	if (!s?.originMismatch) return null;
	return {
		origin: s.requestOrigin ?? (typeof location === 'object' ? location.origin : ''),
		audience: s.audience ?? s.origin ?? ''
	};
}

const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

class AccountState {
	session: Session | null = $state(null);
	config: Config | null = $state(null);
	/** Why there is no config (the endpoint is missing or failing): worded by the page. */
	configError: ApiError | null = $state(null);
	account: Account | null = $state(null);
	/** Why the account could not be read: worded by the page (`ApiErrorLine`). */
	accountError: ApiError | null = $state(null);
	loadingAccount = $state(false);
	/** A short status line: a checkout confirming, a sign-in cancelled. */
	notice: Notice | null = $state(null);
	/** Set when we came back from sub3 with an explanation to finish. */
	resumeExplain: { locale: string } | null = $state(null);
	/** Bumped after a purchase is confirmed, so a waiting explanation can retry. */
	purchases = $state(0);

	/** Whether this page load is a return from sub3 (a `#sub3…` fragment was read). */
	returned = false;

	#started = false;
	#config: Promise<void> | undefined;

	/** Whether a session is held and not expired. */
	get signedIn(): boolean {
		return !!this.session && this.session.expiresAt > Date.now();
	}

	/** Whether the server wants a sub3 session for paid features ("off": local dev, open). */
	get needsSignIn(): boolean {
		return this.config?.billing !== 'off';
	}

	/**
	 * The signed-in address as the server verified it (`/api/v1/account`, from
	 * the token's signature), never the address the hosted page handed back.
	 * Null until the server has answered.
	 */
	get address(): string | null {
		if (this.config?.billing === 'off') return this.account?.address ?? null;
		if (!this.signedIn || !this.account) return null;
		const verified = this.account.address.toLowerCase();
		return verified === this.session!.address ? verified : null;
	}

	get token(): string | null {
		return this.signedIn ? this.session!.token : null;
	}

	/** Loads the session and the config, and reads a result sub3 sent back. Idempotent. */
	start(): void {
		if (!browser || this.#started) return;
		this.#started = true;
		let kept: string | null = null;
		try {
			kept = localStorage.getItem(SESSION);
		} catch {
			// No storage: no session kept.
		}
		const { session, notice } = readSession(kept);
		this.session = session;
		if (notice) {
			// A session that is not one, or is over: said, never dropped silently.
			this.notice = notice;
			try {
				localStorage.removeItem(SESSION);
			} catch {
				// Not kept anyway.
			}
		} else if (session && kept !== JSON.stringify(session)) {
			// Kept in seconds (or as a date): kept again as read, in milliseconds.
			try {
				localStorage.setItem(SESSION, JSON.stringify(session));
			} catch {
				// Read again next time.
			}
		}
		addEventListener('storage', (e) => {
			if (e.key !== SESSION) return;
			// Another tab signed in or out: the same check (signing out there says nothing here).
			const next = readSession(e.newValue);
			this.session = next.session;
			if (next.notice) this.notice = next.notice;
		});
		const back = readRedirect();
		this.returned = back !== null;
		void this.loadConfig().then(async () => {
			if (back && 'result' in back) await this.#handle(back.result);
			else if (back)
				this.notice = back.error === IGNORED ? { key: 'ignored' } : sub3Notice(back.error);
			if (this.signedIn || this.config?.billing === 'off') void this.refresh();
		});
	}

	loadConfig(): Promise<void> {
		this.#config ??= getConfig().then((answer) => {
			if (answer.ok) {
				this.config = answer.data;
				this.configError = null;
			} else {
				this.config = null;
				this.configError = answer;
			}
		});
		return this.#config;
	}

	/** Re-reads the account. A 401 signs out (the token is bad or expired). */
	async refresh(options: { fresh?: boolean; order?: { payer: string; orderId: string } } = {}) {
		if (this.needsSignIn && !this.signedIn) {
			this.account = null;
			return;
		}
		this.loadingAccount = true;
		const answer = await getAccount(this.token, options);
		this.loadingAccount = false;
		if (answer.ok) {
			if (
				this.needsSignIn &&
				this.session &&
				answer.data.address.toLowerCase() !== this.session.address
			) {
				// The token does not belong to the address the page was handed: drop both.
				this.signOut({ key: 'mismatch' });
				return answer;
			}
			this.account = answer.data;
			this.accountError = null;
		} else if (answer.status === 401) {
			this.signOut(unauthorized(answer.body));
		} else {
			this.accountError = answer;
		}
		return answer;
	}

	/** Sign in with sub3: a popup from this click, or a redirect when it is blocked. */
	async signIn(resume?: Resume): Promise<boolean> {
		await this.loadConfig();
		// On an origin the deployment does not sign in for: never open sub3 (it would only loop).
		const wrong = wrongOrigin(this.config);
		if (wrong) {
			this.notice = { key: 'audience', expected: wrong.audience, origin: wrong.origin };
			return false;
		}
		const url = this.config?.sub3?.loginUrl;
		if (!url) {
			this.notice = { key: 'notConfigured' };
			return false;
		}
		return this.#open(url, resume);
	}

	/** A sub3 checkout link from the server (plan or pack). */
	async checkout(url: string, resume?: Resume): Promise<boolean> {
		return this.#open(url, resume);
	}

	async #open(url: string, resume?: Resume): Promise<boolean> {
		this.notice = null;
		// Only sub3's own pages, on the site this server names.
		const site = this.config?.sub3?.site;
		if (!site || new URL(url).origin !== new URL(site).origin) {
			this.notice = { key: 'wrongSite' };
			return false;
		}
		try {
			return await this.#handle(await openPopup(url));
		} catch (error) {
			if (error instanceof PopupBlocked) {
				if (resume) sessionStorage.setItem(RESUME, JSON.stringify(resume));
				redirectTo(url);
				return false;
			}
			this.notice = sub3Notice(error instanceof Error ? error.message : String(error));
			return false;
		}
	}

	async #handle(result: Sub3Result): Promise<boolean> {
		if (result.token && result.address) {
			this.session = {
				address: result.address.toLowerCase(),
				token: result.token,
				expiresAt: expiryOf(result)
			};
			localStorage.setItem(SESSION, JSON.stringify(this.session));
			const answer = await this.refresh({ fresh: true });
			return !!answer?.ok && this.address !== null;
		}
		if (result.payer && result.orderId) {
			return this.#confirm({ payer: result.payer, orderId: result.orderId });
		}
		return false;
	}

	/** A checkout result is only a hint: ask the server, until the order is confirmed. */
	async #confirm(order: { payer: string; orderId: string }): Promise<boolean> {
		for (let attempt = 0; attempt < 20; attempt++) {
			const answer = await this.refresh({ order, fresh: true });
			if (!answer || !answer.ok) return false;
			if (!answer.data.pending) {
				this.notice = { key: 'confirmed' };
				this.purchases += 1;
				return true;
			}
			this.notice = { key: 'confirming' };
			await sleep(3000);
		}
		this.notice = { key: 'stillConfirming' };
		return false;
	}

	signOut(notice: Notice | null = null) {
		this.session = null;
		this.account = null;
		localStorage.removeItem(SESSION);
		this.notice = notice;
	}
}

export const account = new AccountState();

/**
 * After coming back from sub3 by redirect: the request that was on screen
 * (or null), and whether an explanation was waiting. Reads it once.
 */
export function consumeResume(): Inspection | null {
	if (!browser) return null;
	account.start();
	const raw = sessionStorage.getItem(RESUME);
	if (!raw) return null;
	sessionStorage.removeItem(RESUME);
	// Only right after coming back: a trip abandoned earlier is not resumed later.
	if (!account.returned) return null;
	try {
		const resume = JSON.parse(raw) as Resume;
		if (resume.explain) account.resumeExplain = { locale: resume.locale };
		return resume.inspection;
	} catch {
		return null;
	}
}

/**
 * "Explain in plain language", as state shared by the ticket's button and
 * the message under the ticket: an explicit action that sends the report
 * (never keys) to Elume's server, where a language model restates it in a
 * few sentences, each checked against the evidence it cites. Every state of
 * the API ends as one line with at most one action; none is "no block".
 *
 * Signed in with points to spend it runs by itself (the owner's rule), from the first time.
 * Until the visitor has answered once, a notice beside the automatic result says that it ran
 * by itself and what it costs, with "ask me each time" (kept in localStorage) and a dismiss.
 * Every classified request can be asked: the answer always has the plain paragraph ("In plain
 * words"), with supplement lines where the called code adds something. When the report alone
 * shows that no supplement line can be asked (`certainSkipOf`, the very check the server makes
 * first), it is not run by itself: the button stays, and the paragraph comes on asking.
 */
import { untrack } from 'svelte';
import { postExplain, reportJson, type ApiError } from '#lib/account/api.ts';
import { account, unauthorized, type Resume } from '#lib/account/session.svelte.ts';
import type { Config, ExplainResult } from '#lib/account/types.ts';
import { isExplainLocale } from '#lib/explain/locales.ts';
import type { InspectView } from '#lib/core/inspect.ts';
import type { Inspection } from '../deeplink.ts';
import { i18n, LOCALES } from '../i18n/index.svelte.ts';
import { gather } from '../report/gather.ts';
import { fnv } from '../identity/hash.ts';
import { briefOf } from './brief.ts';
import { certainSkipOf } from '#lib/explain/skip.ts';
import { cacheEntry, readCacheEntry, type CachedExplanation } from './cache.ts';

export type Phase =
	| { kind: 'idle' }
	| { kind: 'confirm' }
	/** Signing in is needed first: said in Elume's own words before sub3 opens. */
	| { kind: 'signin' }
	| { kind: 'waiting' }
	| { kind: 'loading' }
	/** `asked`: the visitor pressed for this one (an automatic or remembered one is not). */
	| { kind: 'done'; result: ExplainResult; asked?: boolean }
	| { kind: 'error'; error: ApiError };

const CONSENT = 'elume.ai.consent';
/** Set before going to sub3's sign-in, so the return can be confirmed. */
const VIA_SUB3 = 'elume.ai.via-sub3';
/** "1": explain as soon as a report is complete; "0": asked, declined; absent: not asked. */
const AUTO = 'elume.ai.auto';
/**
 * The "explain automatically" setting, for the account page (where it lives): '1' on, '0' ask
 * each time, null not answered yet (on, with a notice beside the first automatic result).
 */
export function autoExplainSetting(): string | null {
	return typeof localStorage === 'undefined' ? null : read(local, AUTO);
}
export function setAutoExplain(on: boolean): void {
	write(local, AUTO, on ? '1' : '0');
}
const CACHE = 'elume.explain.';
/** How many explanations were asked for by hand: the auto offer comes after the second. */
const MANUAL = 'elume.ai.manual';

const read = (store: () => Storage, key: string): string | null => {
	try {
		return store().getItem(key);
	} catch {
		return null;
	}
};
const write = (store: () => Storage, key: string, value: string | null) => {
	try {
		if (value === null) store().removeItem(key);
		else store().setItem(key, value);
	} catch {
		// Not kept: it still applies now.
	}
};
const local = () => localStorage;
const session = () => sessionStorage;

export interface Offer {
	title: string;
	price: string | number;
	url: string;
	kind: 'plan' | 'pack';
}

export class Explainer {
	#phase: Phase = $state({ kind: 'idle' });
	/** The run the phase belongs to: a new inspection leaves an older answer behind. */
	#phaseRun = $state(0);
	/** The explanation's language when chosen here; the interface's otherwise. */
	picked: string | null = $state(null);
	/** The auto setting, mirrored from localStorage. */
	autoSetting: string | null = $state(null);
	#get: () => { view: InspectView; run: number; inspection: Inspection | null };

	constructor(get: () => { view: InspectView; run: number; inspection: Inspection | null }) {
		this.#get = get;
		this.autoSetting = typeof localStorage === 'undefined' ? null : read(local, AUTO);
		// Asked to run while the report was still being checked: run once it is done.
		$effect(() => {
			if (this.phase.kind !== 'waiting' || this.pending > 0) return;
			untrack(() => void this.#send());
		});
		// A complete report: nothing to add (decided from the report alone) is said at once; an
		// explanation already made for it this session shows at once; signed in with a plan or
		// points to spend one is asked for by itself (with the notice beside it until answered once).
		$effect(() => {
			if (!this.report || this.pending > 0 || this.phase.kind !== 'idle') return;
			const run = this.#get().run;
			untrack(() => {
				const skip = this.#certainSkip();
				const cached = this.#cached();
				if (cached) {
					this.#notice = false;
					this.#phaseRun = run;
					this.#phase = { kind: 'done', result: cached.result, asked: cached.asked };
				} else if (!skip && this.canAuto && this.autoSetting !== '0') {
					// Run by itself only where a supplement line may come; the plain paragraph alone
					// (a certain skip of the lines) is on asking, never charged unasked.
					// Contract 6: a signed-in visitor with points to spend gets it by itself,
					// the first time too; not yet answered, the notice goes beside the result.
					this.#asked = false;
					this.#notice = this.autoSetting === null;
					void this.#send();
				}
			});
		});
		// Back from a redirect to sub3 with an explanation pending: finish it.
		$effect(() => {
			const waiting = account.resumeExplain;
			if (!waiting || !this.report || this.needsSignIn || this.unavailable || !this.config) return;
			untrack(() => {
				account.resumeExplain = null;
				if (isExplainLocale(waiting.locale)) this.picked = waiting.locale;
				// The visitor pressed Explain before the trip to sub3.
				this.#asked = true;
				void this.#send();
			});
		});
	}

	get view() {
		return this.#get().view;
	}
	get report() {
		return this.view.result.kind === 'Classified' ? this.view.result.value : undefined;
	}
	get pending() {
		return this.report ? gather(this.report).pending.length : 0;
	}
	get config() {
		return account.config;
	}
	get unavailable() {
		const config = this.config;
		return (
			// A page in a language the AI sentence is not written in: no AI at all (never another
			// language's sentence, never an offer to make one).
			!isExplainLocale(i18n.code) ||
			!!account.configError ||
			(config !== null && (!config.ai.enabled || (config.billing !== 'off' && !config.sub3)))
		);
	}
	/** Signed in with points to spend (or billing off): may explain without asking each time. */
	get canAuto() {
		if (this.unavailable || this.needsSignIn || !this.config) return false;
		if (this.config.billing === 'off') return true;
		const a = account.account;
		return !!a && (a.points?.left ?? 0) > 0;
	}
	/** Offer the auto setting once, after the second explanation asked for by hand. */
	get offerAuto() {
		return (
			this.phase.kind === 'done' && this.autoSetting === null && this.canAuto && this.#manual >= 2
		);
	}
	#manual = $state(0);
	/** Whether the run in progress was asked for by the visitor (said when it has nothing to add). */
	#asked = false;
	setAuto(on: boolean) {
		this.autoSetting = on ? '1' : '0';
		write(local, AUTO, this.autoSetting);
	}
	/** An automatic run made before the visitor answered the notice: it shows beside the result. */
	#notice = $state(false);
	/** The notice beside an automatic result: ran by itself, what it costs, "ask me each time". */
	get autoNotice() {
		const p = this.phase;
		return (
			this.#notice &&
			this.autoSetting === null &&
			(p.kind === 'done' || p.kind === 'error') &&
			!(p.kind === 'done' && p.asked)
		);
	}
	/** The notice answered: keep running by itself (dismissed), or ask each time from now on. */
	answerAutoNotice(auto: boolean) {
		this.setAuto(auto);
		this.#notice = false;
	}
	/** The points an automatic run costs (null: not said, e.g. billing off). */
	get autoPoints(): number | null {
		const config = this.config;
		return config && config.billing !== 'off' ? explainPoints(config) : null;
	}
	/** Whether explanations are charged here at all (billing on). */
	get billed() {
		return !!this.config && this.config.billing !== 'off';
	}
	#skipMemo: { run: number; locale: string; result: ExplainResult | null } | null = null;
	/**
	 * Nothing for the AI to add, decided from the report alone (`certainSkipOf`, the check the
	 * server makes before anything else): the answer it would give, made here, free.
	 */
	#certainSkip(): ExplainResult | null {
		const run = this.#get().run;
		const locale = this.locale;
		if (this.#skipMemo?.run === run && this.#skipMemo.locale === locale)
			return this.#skipMemo.result;
		let result: ExplainResult | null = null;
		if (this.report && this.pending === 0) {
			const skip = certainSkipOf(reportJson(this.view.result) as never);
			if (skip) result = skippedResult(skip.why, locale);
		}
		this.#skipMemo = { run, locale, result };
		return result;
	}
	/** The session cache's key for this report in `locale` (default: the one asked for now). */
	#key(locale = this.locale): string | null {
		const body = JSON.stringify(reportJson(this.view.result));
		return `${CACHE}${fnv(body).toString(36)}${fnv(body, 0x9747b28c).toString(36)}.${locale}`;
	}
	#cached(): CachedExplanation | null {
		const key = this.#key();
		return readCacheEntry(key ? read(session, key) : null);
	}

	/**
	 * What the explain button says before the click: it needs a sign-in, and what one
	 * request costs in points; null when it is free (billing off).
	 */
	get note(): { kind: 'signin' | 'cost'; points: number | null } | null {
		const config = this.config;
		if (!config || config.billing === 'off' || this.unavailable) return null;
		return { kind: this.needsSignIn ? 'signin' : 'cost', points: explainPoints(config) };
	}
	/** For a 402: why (`no_points`: buy a pack; `no_plan`: subscribe), and pack points frozen meanwhile. */
	get shortfall(): { reason: 'no_points' | 'no_plan'; frozen: number } | null {
		const p = this.phase;
		if (p.kind !== 'error' || p.error.status !== 402) return null;
		const body = p.error.body as Record<string, unknown>;
		const frozen = Number(body?.frozen ?? account.account?.points?.frozen ?? 0);
		const reason =
			body?.reason === 'no_plan' || body?.reason === 'no_points'
				? body.reason
				: account.account?.membership?.active
					? 'no_points'
					: 'no_plan';
		return { reason, frozen: Number.isFinite(frozen) ? frozen : 0 };
	}
	/** The visitor agreed once to send reports for explanation (remembered). */
	get consented() {
		try {
			return localStorage.getItem(CONSENT) === '1';
		} catch {
			return false;
		}
	}
	get needsSignIn() {
		return this.config !== null && account.needsSignIn && !account.signedIn;
	}
	/** The phase, if it belongs to the inspection on screen. */
	get phase(): Phase {
		return this.#phaseRun === this.#get().run ? this.#phase : { kind: 'idle' };
	}
	get offered() {
		return LOCALES.filter((l) => isExplainLocale(l.code));
	}
	/**
	 * Always the page's language: an explanation in another language is never asked for or shown.
	 * A page whose language has no AI sentence is `unavailable` (nothing is asked); its locale is
	 * then the page's own code, which the server refuses.
	 */
	get locale(): string {
		return i18n.code;
	}
	get brief() {
		const p = this.phase;
		return p.kind === 'done' ? briefOf(p.result.explanation) : null;
	}
	/** For a 402: the one offer to act on (the plan without one, else a point pack). */
	get offer(): Offer | null {
		const p = this.phase;
		if (p.kind !== 'error' || p.error.status !== 402) return null;
		const body = p.error.body as Record<string, unknown>;
		const pick = (x: unknown, kind: Offer['kind']): Offer | null => {
			const o = Array.isArray(x) ? x.find((o) => o && typeof o.url === 'string') : null;
			return o
				? { title: String(o.title ?? o.name ?? o.item ?? ''), price: o.price, url: o.url, kind }
				: null;
		};
		// Out of points with a plan: a pack; without a plan: the plan (packs only top one up).
		const fallback =
			this.shortfall?.reason === 'no_points'
				? pick(account.account?.purchase.packs, 'pack')
				: pick(account.account?.purchase.subscribe, 'plan');
		return pick(body?.subscribe, 'plan') ?? pick(body?.checkout, 'pack') ?? fallback;
	}

	#resume(): Resume {
		return { inspection: this.#get().inspection, explain: true, locale: this.locale };
	}
	#set(phase: Phase) {
		this.#phaseRun = this.#get().run;
		this.#phase = phase;
	}

	/** The button: asks once, then runs. */
	start() {
		const count = Number(read(local, MANUAL) ?? 0) + 1;
		write(local, MANUAL, String(count));
		this.#manual = count;
		this.#asked = true;
		let agreed = false;
		try {
			agreed = localStorage.getItem(CONSENT) === '1';
		} catch {
			// Not kept: asked each time.
		}
		// Not signed in: the sign-in panel says, in order, what it costs, that sub3 signs you in,
		// and what is sent; agreeing there is the consent. No separate data question first.
		// Not signed in: the button said what it is (one line, details on asking): sub3 opens now.
		// Signed in: signing in was the consent; the explanation runs.
		void agreed;
		if (this.needsSignIn) void this.signIn();
		else void this.#go();
	}
	confirm() {
		this.#asked = true;
		try {
			localStorage.setItem(CONSENT, '1');
		} catch {
			// Asked again next time.
		}
		void this.#go();
	}
	cancel() {
		this.#set({ kind: 'idle' });
	}

	async #go() {
		if (this.needsSignIn) return void (await this.signIn());
		await this.#send();
	}

	/** "Sign in with sub3": opens sub3's sign-in; back here, the explanation goes on. */
	async signIn() {
		write(session, VIA_SUB3, '1');
		try {
			// The panel said what is sent: going on is the consent.
			localStorage.setItem(CONSENT, '1');
		} catch {
			// Asked again next time.
		}
		this.#set({ kind: 'idle' });
		if (!(await account.signIn(this.#resume()))) return;
		await this.#send();
	}

	/** Back from sub3's sign-in, once: confirmed in place, then forgotten. */
	get signedInViaSub3() {
		return account.signedIn && read(session, VIA_SUB3) === '1';
	}
	forgetSub3() {
		write(session, VIA_SUB3, null);
	}

	async buy(url: string) {
		this.#asked = true;
		if (await account.checkout(url, this.#resume())) await this.#send();
	}

	async #send() {
		if (!this.report) return;
		if (this.pending > 0) {
			this.#set({ kind: 'waiting' });
			return;
		}
		const run = this.#get().run;
		const asked = this.#asked;
		// Asked: always the server (the plain paragraph is made for every request; a certain
		// skip of the supplement lines costs the server no line model and no source fetch).
		const cached = this.#cached();
		if (cached) {
			this.#set({ kind: 'done', result: cached.result, asked: asked || cached.asked });
			return;
		}
		this.#set({ kind: 'loading' });
		// The report and language this answer is for, fixed before the wait: a language picked
		// meanwhile must not file this answer under the other language.
		const locale = this.locale;
		const key = this.#key(locale);
		const fresh = this.#fresh;
		this.#fresh = false;
		const answer = await postExplain(
			account.token,
			reportJson(this.view.result),
			locale,
			this.#get().inspection?.at ?? null,
			fresh,
			// The first sentence shown as soon as it passed; the whole replaces it (it starts with it).
			(first) => {
				if (this.#get().run === run) this.#set({ kind: 'done', result: first, asked });
			}
		);
		if (this.#get().run !== run) return;
		if (answer.ok) {
			this.#set({ kind: 'done', result: answer.data, asked });
			if (key) write(session, key, cacheEntry(answer.data, asked));
			void account.refresh();
			return;
		}
		if (answer.status === 401) {
			account.signOut(unauthorized(answer.body, 'explainExpired'));
			this.#set({ kind: 'idle' });
			return;
		}
		if (answer.status === 402) void account.refresh({ fresh: true });
		this.#set({ kind: 'error', error: answer });
	}

	/**
	 * Re-explain is offered only to an account that can pay for it: a new run costs a point
	 * (`againPoints`; null: billing off, free). Not offered once the day's bound on runs that
	 * made nothing is reached.
	 */
	get canAgain(): boolean {
		if (this.unavailable || this.needsSignIn || !this.config) return false;
		const p = this.phase;
		if (p.kind === 'done' && p.result.exhausted) return false;
		if (this.config.billing === 'off') return true;
		const left = account.account?.points?.left ?? 0;
		return left >= (explainPoints(this.config) ?? 1);
	}
	get againPoints(): number | null {
		return this.billed ? explainPoints(this.config) : null;
	}
	/** Re-explain: asked anew of the server (its stored result not served), never looped. */
	again() {
		this.#asked = true;
		this.#fresh = true;
		const key = this.#key();
		if (key) write(session, key, null);
		void this.#go();
	}
	#fresh = false;
}

/** The server's answer for a certain skip, made in the browser (no call, no charge). */
function skippedResult(why: string, locale: string): ExplainResult {
	return {
		explanation: {
			locale,
			lines: [],
			skipped: why,
			more: { risks: 0, unknowns: 0 },
			verified: true,
			degraded: false,
			turns: 0,
			model: 'none'
		},
		evidence: [],
		charged: { kind: 'free', points: 0, reason: 'nothing_to_add' }
	};
}

/** Points one explanation costs, as the server publishes it (null: not said). */
export function explainPoints(config: Config | null): number | null {
	const n = Number(config?.prices?.perRequest);
	return Number.isFinite(n) && n > 0 ? n : null;
}

export const price = (p: string | number) =>
	typeof p === 'number' ? `$${p}` : /^\$/.test(p) ? p : `$${p}`;

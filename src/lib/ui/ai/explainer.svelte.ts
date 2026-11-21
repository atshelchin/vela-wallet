/**
 * "Explain in plain language", as state shared by the ticket's button and
 * the message under the ticket: an explicit action that sends the report
 * (never keys) to Elume's server, where a language model restates it in a
 * few sentences, each checked against the evidence it cites. The first use
 * asks once, inline, before sending; later the button just runs. Every
 * state of the API ends as one line with at most one action.
 */
import { untrack } from 'svelte';
import { postExplain, reportJson, type ApiError } from '#lib/account/api.ts';
import { account, unauthorized, type Resume } from '#lib/account/session.svelte.ts';
import type { Config, ExplainResult } from '#lib/account/types.ts';
import { EXPLAIN_LOCALES, isExplainLocale } from '#lib/explain/locales.ts';
import type { InspectView } from '#lib/core/inspect.ts';
import type { Inspection } from '../deeplink.ts';
import { i18n, LOCALES } from '../i18n/index.svelte.ts';
import { gather } from '../report/gather.ts';
import { fnv } from '../identity/hash.ts';
import { briefOf } from './brief.ts';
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
		// A complete report: an explanation already made for it this session
		// shows at once; with "explain automatically" on, one is asked for.
		$effect(() => {
			if (!this.report || this.pending > 0 || this.phase.kind !== 'idle') return;
			const run = this.#get().run;
			untrack(() => {
				const cached = this.#cached();
				if (cached) {
					// Asked for before (nothing to add, too): said again, never no block at all.
					this.#phaseRun = run;
					this.#phase = { kind: 'done', result: cached.result, asked: cached.asked };
				} else if (
					this.canAuto &&
					this.autoSetting !== '0' &&
					(this.autoSetting === '1' || this.consented || account.signedIn)
				) {
					// Contract 6: a signed-in visitor with allowance or credits who agreed once gets it by itself.
					this.#asked = false;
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
			!!account.configError ||
			(config !== null && (!config.ai.enabled || (config.billing !== 'off' && !config.sub3)))
		);
	}
	/** Signed in with a plan or credits (or billing off): may explain without asking each time. */
	get canAuto() {
		if (this.unavailable || this.needsSignIn || !this.config) return false;
		if (this.config.billing === 'off') return true;
		const a = account.account;
		return !!a && (!!a.membership || a.credits > 0);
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
	#key(): string | null {
		const body = JSON.stringify(reportJson(this.view.result));
		return `${CACHE}${fnv(body).toString(36)}${fnv(body, 0x9747b28c).toString(36)}.${this.locale}`;
	}
	#cached(): CachedExplanation | null {
		const key = this.#key();
		return readCacheEntry(key ? read(session, key) : null);
	}

	/**
	 * What the explain link is before the click: it needs a sign-in and costs
	 * about this much, or how many are left this month; null when it is free.
	 */
	get note(): { kind: 'signin'; price: string | null } | { kind: 'left'; n: number } | null {
		const config = this.config;
		if (!config || config.billing === 'off' || this.unavailable) return null;
		if (this.needsSignIn) return { kind: 'signin', price: explainPrice(config) };
		const a = account.account?.allowance?.explain;
		if (a && a.limit > 0) return { kind: 'left', n: Math.max(0, a.limit - a.used) };
		return null;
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
	get locale(): string {
		if (this.picked && isExplainLocale(this.picked)) return this.picked;
		return isExplainLocale(i18n.code) ? i18n.code : Object.keys(EXPLAIN_LOCALES)[0];
	}
	get brief() {
		const p = this.phase;
		return p.kind === 'done' ? briefOf(p.result.explanation) : null;
	}
	/** For a 402: the one offer to act on (a plan first, else a pack). */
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
		return (
			pick(body?.subscribe, 'plan') ??
			pick(body?.checkout, 'pack') ??
			pick(account.account?.purchase.subscribe, 'plan') ??
			pick(account.account?.purchase.packs, 'pack')
		);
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
		const cached = this.#cached();
		const asked = this.#asked;
		if (cached) {
			this.#set({ kind: 'done', result: cached.result, asked: asked || cached.asked });
			return;
		}
		this.#set({ kind: 'loading' });
		const answer = await postExplain(account.token, reportJson(this.view.result), this.locale);
		if (this.#get().run !== run) return;
		if (answer.ok) {
			this.#set({ kind: 'done', result: answer.data, asked });
			const key = this.#key();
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

	/** Run again (another language, after an error). */
	again() {
		this.#asked = true;
		const key = this.#key();
		if (key) write(session, key, null);
		void this.#go();
	}
}

/**
 * One explanation's price in USD ("$0.04"): the server's figure when it sends one,
 * else the cheapest pack's price per credit times the credits an explanation takes;
 * null (not shown) rather than a guess.
 */
export function explainPrice(config: Config | null): string | null {
	const p = config?.prices;
	if (!p) return null;
	if (p.usd?.explain) return price(p.usd.explain);
	const credits = Number(p.pack?.credits);
	const cost = Number(p.pack?.price);
	if (!(credits > 0) || !(cost >= 0) || !(p.explain > 0)) return null;
	const each = (cost / credits) * p.explain;
	return `$${each < 0.01 ? each.toPrecision(1) : each.toFixed(2)}`;
}

export const price = (p: string | number) =>
	typeof p === 'number' ? `$${p}` : /^\$/.test(p) ? p : `$${p}`;

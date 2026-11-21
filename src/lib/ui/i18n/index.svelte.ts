/**
 * The interface language: chosen with the header switch (kept in
 * localStorage), by `?lang=` in the URL, or from `navigator.languages`.
 * `<html lang>` and `dir` follow it. Components read words from `i18n.t`.
 */
import { browser } from '$app/env';
import {
	DEFAULT_LOCALE,
	localeOf,
	LOCALES,
	negotiate,
	type Locale,
	type LocaleCode
} from './locales.ts';

const KEY = 'elume.lang';

/**
 * On the server, each request renders in its own language: pages render
 * concurrently (async SSR), so one module-wide value would leak one visitor's
 * language into another's page. `hooks.server.ts` gives each request a slot
 * here (AsyncLocalStorage); in the browser there is one visitor and the
 * module's own state is used.
 */
export interface RequestLocale {
	getStore(): { code: LocaleCode } | undefined;
}
const perRequest = () =>
	browser ? undefined : (globalThis as { __elumeLocale?: RequestLocale }).__elumeLocale?.getStore();

class I18n {
	#code: LocaleCode = $state(DEFAULT_LOCALE);
	#started = false;

	get code(): LocaleCode {
		return perRequest()?.code ?? this.#code;
	}
	set code(code: LocaleCode) {
		const slot = perRequest();
		if (slot) slot.code = code;
		else this.#code = code;
	}

	get locale(): Locale {
		return localeOf(this.code) ?? LOCALES[0];
	}

	get t() {
		return this.locale.messages;
	}

	/** True when the interface is not English, so the core's English text is marked. */
	get foreign(): boolean {
		return this.code !== 'en';
	}

	start() {
		if (!browser || this.#started) return;
		this.#started = true;
		const here = new URL(location.href);
		const fromUrl = here.searchParams.get('lang');
		// /embed: its `lang`, else the browser's languages; the visitor's saved choice is elume's.
		const embed = here.pathname.startsWith('/embed');
		let saved: string | null = null;
		try {
			saved = embed ? null : localStorage.getItem(KEY);
		} catch {
			// Storage refused: the browser's languages decide.
		}
		const asked = localeOf(fromUrl)?.code;
		if (embed) {
			this.apply((asked ?? negotiate(navigator.languages ?? [])) as LocaleCode);
			return;
		}
		const code = asked ?? localeOf(saved)?.code ?? negotiate(navigator.languages ?? []);
		// `?lang=` sticks: a link in Chinese keeps the next pages in Chinese.
		if (asked) this.set(asked as LocaleCode);
		else this.apply(code as LocaleCode);
	}

	/** Switches the language; `persist` keeps the choice for later visits. */
	set(code: LocaleCode, persist = true) {
		this.apply(code);
		if (persist) {
			try {
				localStorage.setItem(KEY, code);
				// The server renders the next page in it too.
				document.cookie = `${KEY}=${code}; path=/; max-age=31536000; samesite=lax`;
			} catch {
				// Not kept: it still applies to this page.
			}
		}
	}

	apply(code: LocaleCode) {
		this.code = code;
		if (browser) {
			document.documentElement.lang = this.locale.intl;
			document.documentElement.dir = this.locale.dir;
			// The page now reads in the chosen language: show it (see app.html).
			document.documentElement.classList.remove('lang-pending');
		}
	}
}

export const i18n = new I18n();
export { LOCALES, type LocaleCode };

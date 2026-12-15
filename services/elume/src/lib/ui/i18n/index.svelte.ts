/**
 * The interface language of the page: the locale its URL is in (the prefix, English at the root;
 * #lib/locale/url.ts), applied by the root layout on the server and in the browser alike, and
 * again on every navigation. Choosing another language is following a link to the same page in
 * it (the header's language menu). `<html lang>` and `dir` follow it. Components read words from
 * `i18n.t`, and build internal links with `i18n.href`.
 *
 * /embed is the exception: it lives in someone else's page, so its language is its embedder's
 * (`lang` in its fragment or message), else the browser's (never Elume's saved choice).
 */
import { browser } from '$app/env';
import type { ResolvedPathname } from '$app/types';
import { readsCoreLanguage, REGISTRY, type ServedLocale } from '#lib/locale/registry.ts';
import { matchTag } from '#lib/locale/negotiate.ts';
import { localePath, rooted } from '#lib/locale/url.ts';
import {
	DEFAULT_LOCALE,
	localeOf,
	localeOfTag,
	LOCALES,
	negotiate,
	type Locale,
	type LocaleCode
} from './locales.ts';

/** The visitor's explicit choice (the menu, the banner), kept only to stop offering another. */
export const CHOICE_KEY = 'elume.lang';

/**
 * On the server, each request renders in its own language: pages render
 * concurrently (async SSR), so one module-wide value would leak one visitor's
 * language into another's page. `hooks.server.ts` gives each request a slot
 * here (AsyncLocalStorage); in the browser there is one visitor and the
 * module's own state is used.
 */
export interface RequestLocale {
	getStore(): { code: LocaleCode; zone?: string } | undefined;
}
const perRequest = () =>
	browser ? undefined : (globalThis as { __elumeLocale?: RequestLocale }).__elumeLocale?.getStore();

class I18n {
	#code: LocaleCode = $state(DEFAULT_LOCALE);
	#started = false;

	/** The string tables' key (`en`, `zh`). */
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

	/** The registry's locale code (`en`, `zh-CN`). */
	get tag(): ServedLocale {
		return this.locale.tag;
	}

	get t() {
		return this.locale.messages;
	}

	/** True when the interface is not in the core's language, so the core's English text is marked. */
	get foreign(): boolean {
		return !readsCoreLanguage(this.code);
	}

	/**
	 * An internal page path in the page's language: `href={i18n.href(resolve('/cases'))}` →
	 * "/zh-hans/cases" on a Simplified Chinese page. Every internal link goes through it. Always
	 * from the root (a server render's relative paths are made absolute first).
	 */
	href(path: string): ResolvedPathname {
		return localePath(this.tag, rooted(path)) as ResolvedPathname;
	}

	/** /embed only: its embedder's `lang` from the URL, else the browser's languages. */
	start() {
		if (!browser || this.#started) return;
		this.#started = true;
		const here = new URL(location.href);
		if (!here.pathname.startsWith('/embed')) {
			// The language cookie of the old `?lang=` scheme: no server reads it any more.
			if (document.cookie.includes(`${CHOICE_KEY}=`)) {
				document.cookie = `${CHOICE_KEY}=; path=/; max-age=0; samesite=lax`;
			}
			return;
		}
		const tag = matchTag(here.searchParams.get('lang'));
		const asked = tag ? localeOfTag(tag)?.code : undefined;
		this.apply(asked ?? negotiate(navigator.languages ?? []));
	}

	/** Shows the page in `code` (the root layout from the URL; /embed from its embedder). */
	apply(code: LocaleCode) {
		this.code = code;
		if (browser) {
			const { htmlLang, dir } = REGISTRY[this.tag];
			document.documentElement.lang = htmlLang;
			document.documentElement.dir = dir;
		}
	}

	/**
	 * Same as `apply` (the page's language in place: /embed, component tests). Nothing is kept:
	 * on the site, choosing a language is following a link (the second argument, once "persist",
	 * is accepted and ignored).
	 */
	set(code: LocaleCode, _persist?: boolean) {
		void _persist;
		this.apply(code);
	}
}

export const i18n = new I18n();
export { LOCALES, type LocaleCode };

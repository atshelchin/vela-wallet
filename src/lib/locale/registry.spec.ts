/**
 * The locale registry, negotiation and locale URLs: one source, consistent with itself; a
 * Traditional Chinese reader is never matched to Simplified; `?lang=` redirects keep the query
 * and never touch a fragment.
 */
import { describe, expect, it } from 'vitest';
import { matchTag, negotiate, offerFor } from './negotiate.ts';
import {
	DEFAULT_LOCALE,
	intlOfKey,
	LIVE_LOCALES,
	LOCALE_CODES,
	localeOfKey,
	REGISTRY,
	SERVED_LOCALES,
	type LocaleCode
} from './registry.ts';
import { langRedirect, localeOfPath, localePath, prefixRedirect, PREFIXES, rooted } from './url.ts';

const at = (path: string) => new URL(`https://elume.dev${path}`);

/**
 * One row marked `planned` for the length of a test. No locale is planned today; the refusal of a
 * locale the registry knows but does not serve still has to hold for the next one.
 */
function whilePlanned<T>(code: LocaleCode, run: () => T): T {
	const row = REGISTRY[code] as { status: string };
	const was = row.status;
	row.status = 'planned';
	try {
		return run();
	} finally {
		row.status = was;
	}
}

describe('the registry', () => {
	it('has the fifteen locales, with the decided codes and prefixes', () => {
		expect(LOCALE_CODES).toEqual([
			'en',
			'zh-CN',
			'zh-TW',
			'zh-HK',
			'ja',
			'ko',
			'vi',
			'id',
			'tr',
			'es-MX',
			'pt-BR',
			'fr',
			'de',
			'ru',
			'it'
		]);
		expect(LOCALE_CODES.map((c) => REGISTRY[c].prefix)).toEqual([
			'',
			'zh-hans',
			'zh-tw',
			'zh-hk',
			'ja',
			'ko',
			'vi',
			'id',
			'tr',
			'es-mx',
			'pt-br',
			'fr',
			'de',
			'ru',
			'it'
		]);
	});
	it('today English and Simplified Chinese are live; every other locale is in preview (none planned)', () => {
		expect(LIVE_LOCALES).toEqual(['en', 'zh-CN']);
		expect(SERVED_LOCALES).toEqual(LOCALE_CODES);
		expect(DEFAULT_LOCALE).toBe('en');
	});
	it('names each language by its own name (never a generated one), without flags', () => {
		expect(LOCALE_CODES.map((c) => REGISTRY[c].name)).toEqual([
			'English',
			'简体中文',
			'繁體中文（台灣）',
			'繁體中文（香港）',
			'日本語',
			'한국어',
			'Tiếng Việt',
			'Bahasa Indonesia',
			'Türkçe',
			'Español (México)',
			'Português (Brasil)',
			'Français',
			'Deutsch',
			'Русский',
			'Italiano'
		]);
		for (const c of LOCALE_CODES) expect(REGISTRY[c].name).not.toMatch(/\p{Regional_Indicator}/u);
	});
	it('codes, prefixes, keys and hreflang values are unique; tags are valid BCP 47', () => {
		const unique = (xs: string[]) => new Set(xs).size === xs.length;
		expect(unique(LOCALE_CODES.map((c) => REGISTRY[c].prefix))).toBe(true);
		expect(unique(LOCALE_CODES.map((c) => REGISTRY[c].key))).toBe(true);
		expect(unique(LOCALE_CODES.flatMap((c) => [...REGISTRY[c].hreflang]))).toBe(true);
		for (const c of LOCALE_CODES) {
			const r = REGISTRY[c];
			expect(r.code).toBe(c);
			expect(r.prefix).toMatch(/^[a-z-]*$/);
			for (const tag of [r.htmlLang, r.intl, ...r.hreflang]) {
				expect(Intl.getCanonicalLocales(tag)[0], tag).toBe(tag);
			}
			// Google's hreflang: a language, and a region or a script, never both.
			for (const h of r.hreflang) expect(h.split('-').length, h).toBeLessThanOrEqual(2);
			expect(r.ogLocale).toMatch(/^[a-z]{2}_[A-Z]{2}$/);
		}
	});
	it('the Chinese locales carry their script and region in <html lang> and their own glyphs', () => {
		expect(REGISTRY['zh-CN'].htmlLang).toBe('zh-Hans-CN');
		expect(REGISTRY['zh-TW'].htmlLang).toBe('zh-Hant-TW');
		expect(REGISTRY['zh-HK'].htmlLang).toBe('zh-Hant-HK');
		expect(['zh-CN', 'zh-TW', 'zh-HK', 'ja', 'ko'].map((c) => REGISTRY[c as 'ja'].glyphs)).toEqual([
			'sc',
			'tc',
			'hk',
			'jp',
			'kr'
		]);
		expect(REGISTRY['zh-CN'].hreflang).toEqual(['zh-Hans']);
	});
	it('Simplified Chinese’s strings are still stored under `zh`', () => {
		expect(REGISTRY['zh-CN'].key).toBe('zh');
		expect(localeOfKey('zh')).toBe('zh-CN');
		expect(intlOfKey('zh')).toBe('zh-CN');
		// `zh-CN` is a code, not a key; a key no locale has.
		expect(localeOfKey('zh-CN')).toBeUndefined();
		expect(localeOfKey('pl')).toBeUndefined();
	});
});

describe('negotiation, by full tag', () => {
	it('Traditional Chinese never matches Simplified', () => {
		expect(matchTag('zh-TW')).toBe('zh-TW');
		expect(matchTag('zh-HK')).toBe('zh-HK');
		expect(matchTag('zh-MO')).toBe('zh-HK');
		expect(matchTag('zh-Hant')).toBe('zh-TW');
		expect(matchTag('zh-Hant-HK')).toBe('zh-HK');
		expect(matchTag('zh')).toBe('zh-CN');
		expect(matchTag('zh-CN')).toBe('zh-CN');
		expect(matchTag('zh-SG')).toBe('zh-CN');
		expect(matchTag('zh-Hans-HK')).toBe('zh-CN');
	});
	it('other languages by language; aliases; nonsense is no match', () => {
		expect(matchTag('en-GB')).toBe('en');
		expect(matchTag('es-AR')).toBe('es-MX');
		expect(matchTag('pt-PT')).toBe('pt-BR');
		expect(matchTag('in')).toBe('id');
		expect(matchTag('ZH-cn')).toBe('zh-CN');
		expect(matchTag('uk')).toBeNull();
		expect(matchTag('not a tag')).toBeNull();
		expect(matchTag('')).toBeNull();
	});
	it('the first known language decides, whatever its status (a later zh is not a fallback)', () => {
		expect(negotiate(['zh-TW', 'zh', 'en'])).toBe('zh-TW');
		expect(negotiate(['uk', 'ru', 'en'])).toBe('ru');
		expect(negotiate(['xx'])).toBeNull();
	});
	it('the offer: a live locale other than the page’s, else nothing', () => {
		expect(offerFor(['zh-CN', 'en'], 'en')).toBe('zh-CN');
		expect(offerFor(['en-US'], 'zh-CN')).toBe('en');
		expect(offerFor(['zh-CN'], 'zh-CN')).toBeNull();
		// A Taiwan or Hong Kong browser: English, and nothing offered until its locale is live.
		expect(offerFor(['zh-TW', 'zh', 'en'], 'en')).toBeNull();
		expect(offerFor(['zh-HK', 'zh-CN'], 'en')).toBeNull();
		// A planned locale is never offered.
		expect(offerFor(['tr', 'en'], 'en')).toBeNull();
	});
});

describe('locale URLs', () => {
	it('a path’s locale is its first segment, when that is a registry prefix', () => {
		expect(localeOfPath('/')).toEqual({ locale: 'en', rest: '/', prefixed: false });
		expect(localeOfPath('/cases/bybit-2025')).toEqual({
			locale: 'en',
			rest: '/cases/bybit-2025',
			prefixed: false
		});
		expect(localeOfPath('/zh-hans')).toEqual({ locale: 'zh-CN', rest: '/', prefixed: true });
		expect(localeOfPath('/zh-hans/cases')).toEqual({
			locale: 'zh-CN',
			rest: '/cases',
			prefixed: true
		});
		expect(localeOfPath('/ja/cases').locale).toBe('ja');
		// Not a prefix: an English path (the route then decides: 404).
		expect(localeOfPath('/xx/cases')).toEqual({ locale: 'en', rest: '/xx/cases', prefixed: false });
		expect(localeOfPath('/ZH-HANS/cases').prefixed).toBe(false);
		expect(PREFIXES).toHaveLength(14);
	});
	it('the link helper puts a page in a locale, keeping its query and fragment', () => {
		expect(localePath('en', '/cases')).toBe('/cases');
		expect(localePath('zh-CN', '/cases')).toBe('/zh-hans/cases');
		expect(localePath('zh-CN', '/')).toBe('/zh-hans');
		expect(localePath('zh-CN', '/?shelf=x')).toBe('/zh-hans?shelf=x');
		expect(localePath('zh-CN', '/inspect#r=abc')).toBe('/zh-hans/inspect#r=abc');
		expect(localePath('zh-CN', '/cases/bybit-2025?view=full')).toBe(
			'/zh-hans/cases/bybit-2025?view=full'
		);
		expect(localePath('ja', '/privacy')).toBe('/ja/privacy');
	});
	it('a server render’s relative paths are made root paths before a prefix goes on', () => {
		expect(rooted('./cases')).toBe('/cases');
		expect(rooted('../../cases/bybit-2025#x')).toBe('/cases/bybit-2025#x');
		expect(rooted('.')).toBe('/');
		expect(rooted('./')).toBe('/');
		expect(rooted('/privacy')).toBe('/privacy');
		expect(localePath('zh-CN', rooted('../inspect'))).toBe('/zh-hans/inspect');
	});
	it('?lang= redirects permanently to the locale’s URL, the rest of the query kept', () => {
		expect(langRedirect(at('/?lang=zh'))).toEqual({ status: 301, location: '/zh-hans' });
		expect(langRedirect(at('/cases?lang=zh&shelf=incident'))).toEqual({
			status: 301,
			location: '/zh-hans/cases?shelf=incident'
		});
		expect(langRedirect(at('/inspect?view=full&lang=zh-CN&mode=pro'))).toEqual({
			status: 301,
			location: '/zh-hans/inspect?view=full&mode=pro'
		});
		expect(langRedirect(at('/zh-hans/cases?lang=en'))).toEqual({ status: 301, location: '/cases' });
		expect(langRedirect(at('/privacy?lang=en'))).toEqual({ status: 301, location: '/privacy' });
	});
	it('the fragment is never touched: the server never has it, the Location never carries one', () => {
		// A browser sends no fragment; the Location names none, so the browser keeps its own.
		const r = langRedirect(at('/inspect?lang=zh#r=eyJyZXF1ZXN0IjoiMHgifQ'));
		expect(r).toEqual({ status: 301, location: '/zh-hans/inspect' });
		expect(r!.location).not.toContain('#');
	});
	it('a locale not served, or no locale: a temporary redirect to the English page', () => {
		// Codes the registry does not have (Polish, Swedish).
		expect(langRedirect(at('/cases?lang=pl'))).toEqual({ status: 307, location: '/cases' });
		expect(langRedirect(at('/cases?lang=sv&x=1'))).toEqual({ status: 307, location: '/cases?x=1' });
		// A registry locale that is not served.
		whilePlanned('it', () =>
			expect(langRedirect(at('/cases?lang=it'))).toEqual({ status: 307, location: '/cases' })
		);
		expect(langRedirect(at('/cases?lang=it'))).toEqual({ status: 301, location: '/it/cases' });
		expect(langRedirect(at('/cases?lang=xx'))).toEqual({ status: 307, location: '/cases' });
		expect(langRedirect(at('/cases?lang='))).toEqual({ status: 307, location: '/cases' });
	});
	it('/embed keeps its own lang; machine paths are left alone; no lang, no redirect', () => {
		expect(langRedirect(at('/embed?lang=zh'))).toBeNull();
		expect(langRedirect(at('/api/v1/config?lang=zh'))).toBeNull();
		expect(langRedirect(at('/cases'))).toBeNull();
	});
	it('a planned locale’s prefix: a temporary redirect to the English page, query kept', () => {
		whilePlanned('tr', () => {
			expect(prefixRedirect(at('/tr/cases?x=1'))).toEqual({ status: 307, location: '/cases?x=1' });
			expect(prefixRedirect(at('/tr'))).toEqual({ status: 307, location: '/' });
		});
		expect(prefixRedirect(at('/tr/cases?x=1'))).toBeNull();
		// A prefix the registry does not have is no locale: the page path is a 404, not a redirect.
		expect(prefixRedirect(at('/pl/cases'))).toBeNull();
		// A preview locale's prefix is served, not redirected.
		expect(prefixRedirect(at('/zh-tw'))).toBeNull();
		expect(prefixRedirect(at('/zh-hans/cases'))).toBeNull();
		expect(prefixRedirect(at('/cases'))).toBeNull();
		expect(prefixRedirect(at('/ja/api/v1/config'))).toBeNull();
	});
});

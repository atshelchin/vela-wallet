/**
 * A `preview` locale (registry.ts): served when its URL asks for it, and nowhere else. Not in the
 * language menu (LIVE_LOCALES), not in hreflang or the sitemap, `noindex`, never offered by the
 * banner and never chosen from a visitor's languages.
 */
import { describe, expect, it } from 'vitest';
import {
	LIVE_LOCALES,
	REGISTRY,
	SERVED_LOCALES,
	isLive,
	keyOf,
	type ServedLocale
} from './registry.ts';
import { requestLocale } from './request.ts';
import { localePath, prefixRedirect } from './url.ts';
import { offerFor } from './negotiate.ts';
import { alternates, indexable } from '#lib/seo/site.ts';
import { negotiate as interfaceLanguage } from '#lib/ui/i18n/locales.ts';

const PREVIEW = SERVED_LOCALES.filter((c) => !isLive(c)) as ServedLocale[];

describe('preview locales', () => {
	it('zh-TW, zh-HK, ja, ko, vi, id, tr, es-MX, pt-BR, fr, de, ru and it are in preview', () => {
		expect(PREVIEW).toEqual([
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
	});
	for (const code of PREVIEW) {
		const row = REGISTRY[code];
		const home = localePath(code, '/');
		describe(code, () => {
			it('is served by its URL, not redirected away', () => {
				expect(home).toBe(`/${row.prefix}`);
				expect(requestLocale({ pathname: home })).toBe(code);
				expect(requestLocale({ pathname: `/${row.prefix}/cases` })).toBe(code);
				expect(prefixRedirect(new URL(`https://elume.dev${home}`))).toBeNull();
				expect(prefixRedirect(new URL(`https://elume.dev/${row.prefix}/cases`))).toBeNull();
			});
			it('is noindex', () => {
				expect(indexable({ pathname: home, search: '' })).toBe(false);
				expect(indexable({ pathname: `/${row.prefix}/cases`, search: '' })).toBe(false);
			});
			it('is not in the menu, hreflang or the sitemap (they list live locales only)', () => {
				expect(LIVE_LOCALES).not.toContain(code);
				const hrefs = alternates('/cases');
				for (const h of row.hreflang) expect(hrefs.map((a) => a.hreflang)).not.toContain(h);
				expect(hrefs.some((a) => new URL(a.href).pathname.startsWith(`/${row.prefix}`))).toBe(
					false
				);
			});
			it('is never offered, and never chosen from a visitor’s languages', () => {
				for (const tag of [row.code, row.htmlLang, row.intl]) {
					expect(offerFor([tag], 'en')).toBeNull();
					expect(interfaceLanguage([tag])).toBe('en');
				}
				expect(keyOf(code)).toBe(row.key);
			});
		});
	}
});

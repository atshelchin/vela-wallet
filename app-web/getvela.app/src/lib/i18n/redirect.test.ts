import { describe, expect, it } from 'vitest';
import { REMOVED_LOCALES } from './locales';
import { aliasRedirect } from './redirect';

const to = (path: string) => aliasRedirect(new URL(path, 'https://getvela.app'));

/**
 * Spec 111 D7/B12: a link to a locale the site no longer serves lands on the
 * same page in the language it resolves to — never a 404.
 */
describe('old locale URLs redirect (spec 111 D7)', () => {
	it('sends every removed locale somewhere, keeping the rest of the path', () => {
		for (const tag of REMOVED_LOCALES) {
			const want = tag.startsWith('zh') ? '/zh/docs/faq' : '/docs/faq';
			expect(to(`/${tag}/docs/faq`), tag).toBe(want);
		}
	});

	it('sends a removed locale’s home to the right home', () => {
		expect(to('/ja')).toBe('/');
		expect(to('/ja/')).toBe('/');
		expect(to('/zh-TW')).toBe('/zh');
		expect(to('/zh-HK/')).toBe('/zh/');
	});

	it('keeps the query string', () => {
		expect(to('/pt-BR/get-started?utm_source=x&ref=y')).toBe('/get-started?utm_source=x&ref=y');
		expect(to('/zh-Hant/about?ref=y')).toBe('/zh/about?ref=y');
	});

	it('fixes the case of the shipped prefix', () => {
		expect(to('/ZH/docs')).toBe('/zh/docs');
	});

	it('leaves real pages, /zh/ and /en/ alone', () => {
		for (const path of [
			'/',
			'/docs/faq',
			'/zh',
			'/zh/docs/faq',
			'/en',
			'/en/docs',
			'/delete',
			'/pay'
		]) {
			expect(to(path), path).toBeNull();
		}
	});
});

/**
 * In a browser, with app.css: each locale's `<html lang>` (the registry's) gets its own regional
 * CJK fonts and its line-breaking rules, for the planned locales too (the live ones are checked
 * on real pages by the e2e suite); an island in another language gets its own glyphs; a
 * component's own font (code) is untouched.
 */
import '../../app.css';
import { afterEach, describe, expect, it } from 'vitest';
import { FONT_STACKS, LOCALE_CODES, REGISTRY } from './registry.ts';

const root = document.documentElement;
const first = (variant: keyof typeof FONT_STACKS) => FONT_STACKS[variant][0].replace(/'/g, '');
/** A computed `font-family` as its family names. */
const families = (value: string) => value.split(',').map((f) => f.trim().replace(/["']/g, ''));

function page(lang: string) {
	root.lang = lang;
	document.body.innerHTML = '<p id="p">词 word 단어</p><code id="c">0x1234</code>';
	return {
		body: getComputedStyle(document.body),
		p: getComputedStyle(document.getElementById('p')!),
		code: getComputedStyle(document.getElementById('c')!),
		html: getComputedStyle(root)
	};
}

afterEach(() => {
	root.lang = 'en';
	document.body.innerHTML = '';
});

describe('fonts and line breaking follow <html lang>', () => {
	for (const c of LOCALE_CODES) {
		const { htmlLang, glyphs, breaking } = REGISTRY[c];
		it(`${c} (${htmlLang}): ${glyphs} glyphs, its line breaking`, () => {
			const s = page(htmlLang);
			// Its own region's CJK family, and no other region's first family.
			const names = families(s.body.fontFamily);
			expect(names).toContain(first(glyphs));
			for (const other of Object.keys(FONT_STACKS) as (keyof typeof FONT_STACKS)[]) {
				if (other !== glyphs && !FONT_STACKS[glyphs].includes(FONT_STACKS[other][0]))
					expect(names).not.toContain(first(other));
			}
			expect(s.body.wordBreak).toBe(breaking.wordBreak);
			if (breaking.lineBreak === 'strict') expect(s.html.lineBreak).toBe('strict');
			expect(s.p.hyphens).toBe(breaking.hyphens ? 'auto' : 'manual');
			// Code keeps its monospace font in every locale.
			expect(s.code.fontFamily).toMatch(/monospace/);
		});
	}
	it('an island in another language gets that language’s glyphs', () => {
		root.lang = 'en';
		document.body.innerHTML =
			'<span id="tw" lang="zh-Hant-TW">繁體中文（台灣）</span><span id="hk" lang="zh-Hant-HK">繁體中文（香港）</span><span id="ja" lang="ja">日本語</span>';
		const font = (id: string) =>
			families(getComputedStyle(document.getElementById(id)!).fontFamily);
		expect(font('tw')).toContain('PingFang TC');
		expect(font('tw')).not.toContain('PingFang SC');
		expect(font('hk')).toContain('PingFang HK');
		expect(font('ja')).toContain('Hiragino Sans');
		expect(families(getComputedStyle(document.body).fontFamily)).toContain('PingFang SC');
	});
});

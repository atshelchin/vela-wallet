/**
 * app.css carries the registry's typography (it cannot import it): each glyph set's font stack,
 * the stack chosen by each locale's `<html lang>`, and each locale's line breaking. The rendered
 * result is checked in a browser by fonts.svelte.spec.ts.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { FONT_STACKS, LOCALE_CODES, REGISTRY } from './registry.ts';

const css = readFileSync('src/app.css', 'utf8').replace(/\s+/g, ' ');

describe('app.css and the registry agree', () => {
	it('each glyph set’s stack is the registry’s, in order', () => {
		for (const [variant, stack] of Object.entries(FONT_STACKS)) {
			expect(css, variant).toContain(`--font-cjk-${variant}: ${stack.join(', ')};`);
		}
	});
	it('each CJK locale’s <html lang> selects its glyph set', () => {
		for (const c of LOCALE_CODES) {
			const { glyphs, htmlLang } = REGISTRY[c];
			if (glyphs === 'sc') continue; // the default stack
			const rule = new RegExp(
				`:root(?::is\\([^)]*:lang\\(${htmlLang}\\)[^{]*\\)|:lang\\(${htmlLang}\\)) \\{ --font-sans: var\\(--font-latin\\), var\\(--font-cjk-${glyphs}\\), sans-serif; \\}`
			);
			expect(css, c).toMatch(rule);
		}
	});
	it('line breaking: keep-all for Korean, auto-phrase for Japanese, strict for Chinese and Japanese, hyphens where the registry says', () => {
		expect(css).toContain(':root:lang(ko) { word-break: keep-all; }');
		expect(css).toContain(':root:lang(ja) { word-break: auto-phrase; }');
		expect(css).toContain(':root:is(:lang(zh), :lang(ja)) { line-break: strict; }');
		for (const c of LOCALE_CODES) {
			const { breaking, intl } = REGISTRY[c];
			const lang = new Intl.Locale(intl).language;
			const hyphenated = new RegExp(
				`:root:is\\([^{]*:lang\\(${lang}\\)[^{]*\\) :where\\(p, li, dd, td, blockquote\\) \\{ hyphens: auto;`
			);
			if (breaking.hyphens) expect(css, c).toMatch(hyphenated);
			else expect(css, c).not.toMatch(hyphenated);
			expect(breaking.wordBreak === 'keep-all', c).toBe(c === 'ko');
			expect(breaking.wordBreak === 'auto-phrase', c).toBe(c === 'ja');
		}
	});
});

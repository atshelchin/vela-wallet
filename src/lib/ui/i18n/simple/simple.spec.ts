/**
 * Simple mode's words around the brief: every locale has the same shape;
 * the glossary underlines each term once, never the basics in a headline.
 */
import { describe, expect, it } from 'vitest';
import { glossed, PLAIN_IN_HEADLINE } from '../glossary/index.ts';
import { GLOSSARIES } from '../glossary/index.ts';
import { SIMPLE } from './index.ts';

function leaves(value: unknown, prefix = ''): string[] {
	if (value && typeof value === 'object' && !Array.isArray(value)) {
		return Object.entries(value).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
	}
	return [prefix];
}

describe('simple mode words', () => {
	const keys = leaves(SIMPLE.en).sort();
	for (const code of Object.keys(SIMPLE)) {
		it(`${code} has exactly the keys of en`, () => {
			expect(leaves(SIMPLE[code]).sort()).toEqual(keys);
		});
	}
});

describe('glossary', () => {
	it('has the same terms in every locale, two lines at most each', () => {
		const keys = Object.keys(GLOSSARIES.en).sort();
		expect(keys.length).toBeGreaterThanOrEqual(25);
		for (const [code, g] of Object.entries(GLOSSARIES)) {
			expect(Object.keys(g).sort(), code).toEqual(keys);
			for (const [k, term] of Object.entries(g)) {
				expect(term.forms.length, `${code} ${k}`).toBeGreaterThan(0);
				expect(term.say.length, `${code} ${k}`).toBeLessThan(code === 'zh' ? 90 : 190);
			}
		}
	});

	it('marks each term once, where it first appears', () => {
		const s = glossed(
			'你要允许 X 无限期、无上限地动用你的 USDC，通过 Permit2。Permit2 再次出现。',
			'zh'
		);
		expect(s.filter((x) => x.term).map((x) => x.term)).toEqual(['unlimited', 'permit2']);
		expect(s.map((x) => x.text).join('')).toContain('Permit2 再次出现');
		// A name matches only as written; a lowercase word also capitalised.
		expect(glossed('a safe place', 'en').some((x) => x.term)).toBe(false);
		expect(glossed('Simulation shows it', 'en')[0].term).toBe('simulation');
		// Capitalised the locale's way: Turkish "imza" opens a sentence as "İmza" (never "Imza").
		expect(glossed('İmza zincire gitmez.', 'tr')[0]).toEqual({ text: 'İmza', term: 'signature' });
		expect(glossed('Imza', 'tr').some((x) => x.term)).toBe(false);
	});
});

describe('round 11: glossary underlines', () => {
	it('never underlines signature, simulation or nonce in a headline', () => {
		const keep = (key: string) => !PLAIN_IN_HEADLINE.has(key);
		const text = '你要签一个签名；模拟显示序号已用过。';
		expect(glossed(text, 'zh').some((s) => s.term)).toBe(true);
		expect(glossed(text, 'zh', 3, keep).some((s) => s.term)).toBe(false);
	});

	it('underlines a term once per screen: where it first appears', () => {
		// The claim logic alone (the component asks it in render order).
		const held = new Map<string, string>();
		const claim = (term: string, owner: string) => {
			const by = held.get(term);
			if (by === undefined) return (held.set(term, owner), true);
			return by === owner;
		};
		const first = glossed('授权给合约', 'zh', 3, (k) => claim(k, 'a'));
		const second = glossed('这个授权', 'zh', 3, (k) => claim(k, 'b'));
		expect(first.some((s) => s.term === 'allowance')).toBe(true);
		expect(second.some((s) => s.term === 'allowance')).toBe(false);
		// The first owner re-rendering keeps its underline.
		expect(glossed('授权给合约', 'zh', 3, (k) => claim(k, 'a')).some((s) => s.term)).toBe(true);
	});
});

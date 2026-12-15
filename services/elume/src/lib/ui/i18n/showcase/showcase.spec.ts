// The showcase's words: every locale has exactly the keys of en.ts, every
// case has its words in every locale, and an incident's translated facts
// (what happened, the loss, the name) are present wherever the locale is not
// English (English shows the fixture's own text).
import { describe, expect, it } from 'vitest';
import { CASES } from '../../showcase/cases.ts';
import { showcaseEn } from './en.ts';
import { SHOWCASE_LOCALES } from './index.ts';

function leaves(value: unknown, prefix = ''): string[] {
	if (value && typeof value === 'object' && !Array.isArray(value)) {
		return Object.entries(value).flatMap(([k, v]) => leaves(v, prefix ? `${prefix}.${k}` : k));
	}
	return [prefix];
}

describe('showcase messages', () => {
	const keys = leaves(showcaseEn).sort();
	for (const [code, messages] of Object.entries(SHOWCASE_LOCALES)) {
		it(`${code} has exactly the keys of en`, () => {
			expect(leaves(messages).sort()).toEqual(keys);
		});
		it(`${code} has words for every case`, () => {
			for (const c of CASES) {
				const w = messages.items[c.id];
				expect(w, c.id).toBeTruthy();
				for (const k of ['title', 'verb', 'asset', 'line'] as const)
					expect(w[k], `${c.id}.${k}`).toBeTruthy();
				if (c.shelf === 'everyday') expect(w.usedFor, `${c.id}.usedFor`).toBeTruthy();
				if (c.shelf === 'incident' && code !== 'en') {
					expect(w.happened, `${c.id}.happened`).toBeTruthy();
					expect(w.loss, `${c.id}.loss`).toBeTruthy();
					expect(w.name, `${c.id}.name`).toBeTruthy();
				}
			}
		});
	}
	it('English shows the fixtures’ own facts, never a rewrite', () => {
		for (const c of CASES.filter((x) => x.shelf === 'incident')) {
			const w = showcaseEn.items[c.id];
			expect([w.happened, w.loss, w.name]).toEqual([null, null, null]);
		}
	});
});

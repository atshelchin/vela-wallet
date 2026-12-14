// What every recorded case shows, checked against the recording itself:
// - the state header says exactly what the report's own evidence says;
// - every Simple-mode sentence, rendered in en and zh, has no empty slot
//   ("发给 ，", "to ,", doubled spaces);
// - every gist item of a kind that names another party has one.
import { render } from 'svelte/server';
import { afterAll, describe, expect, it } from 'vitest';
import { i18n } from '../i18n/index.svelte.ts';
import { sc } from '../i18n/showcase/index.ts';
import Reading from './Reading.svelte';
import Recorded from './Recorded.svelte';
import { CASES } from './cases.ts';
import { positionWhy, stateEvidence, stateUsed } from './reading.ts';
import { loadSnapshot } from './snapshots.ts';

/** The page's text, as a reader sees it (tags and comments removed, spaces kept). */
const visible = (html: string) =>
	html
		.replace(/<!--[\s\S]*?-->/g, '')
		.replace(/<style[\s\S]*?<\/style>/g, '')
		.replace(/<[^>]+>/g, '')
		.replace(/&nbsp;/g, ' ')
		.replace(/&amp;/g, '&');

/** The intent sentence(s) of a rendered Simple reading. */
const intents = (html: string) =>
	[...html.matchAll(/class="intent[^"]*"[^>]*>([\s\S]*?)<\/(?:h2|p|span)>/g)].map((m) =>
		visible(m[1]).replace(/\s*\n\s*/g, ' ')
	);

const EMPTY_SLOT = [
	/ {2,}/, // a value left out between two words
	/\s[,.;:，。；：]/, // a space before punctuation: "to ," / "发给 ，"
	/(给|向|从|由|把|让|发给|交给)\s*[，。、；]/,
	/\b(to|from|by|of|for|at|with|via)\s*[,.;]/i
];

/** Kinds whose sentence names the other side: an item of one of these must carry its party. */
const NEEDS_PARTY = new Set([
	'Send',
	'Allow',
	'AllowOnce',
	'AllowAll',
	'Delegate',
	'Control',
	'Execute',
	'SignIn',
	'Swap'
]);

describe('recorded cases, as shown', () => {
	afterAll(() => i18n.apply('en'));

	for (const c of CASES) {
		it(`${c.id}: the state header says what the report's evidence says`, async () => {
			const s = await loadSnapshot(c.id);
			const evidence = stateEvidence(s);
			const used = stateUsed(s);
			i18n.apply('en');
			const html = (await render(Recorded, { props: { snapshot: s } })).body;
			const header = visible(
				/data-testid="recorded-state"[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? ''
			);
			if (!evidence) {
				expect(used.kind).toBe('none');
				// Without a date the line starts its sentence: the first letter is capitalised.
				expect(header.toLowerCase()).toContain(sc.t.case.stateNone.toLowerCase());
				return;
			}
			expect(used.kind, evidence).not.toBe('none');
			if (used.kind === 'none') return;
			// The one block the header names is the evidence's own block.
			const blocks = [...header.matchAll(/block ([\d,]+)/g)].map((m) => m[1].replace(/,/g, ''));
			expect(blocks).toEqual([String(used.block)]);
			// The block the state belongs to, as the evidence names it (the start of block N is the
			// state after block N - 1).
			expect(
				evidence.includes(String(used.block)) || evidence.includes(String(used.block - 1))
			).toBe(true);
			if (used.kind === 'before-tx') expect(evidence).toMatch(/^just before transaction/);
			if (used.kind === 'block-start') {
				expect(evidence).toMatch(/^(the start of block|the state after block)/);
				expect(header).toContain('start of block');
				if (used.missing) expect(header).toContain(`${used.missing} transactions`);
			}
			if (used.kind === 'after-block') expect(header).toContain('after block');
		});

		it(`${c.id}: every gist item that names another side has one`, async () => {
			const s = await loadSnapshot(c.id);
			if (s.report.kind !== 'Classified') return;
			const missing = s.report.value.gist.items
				.filter((item) => NEEDS_PARTY.has(item.kind.kind))
				.filter((item) => !item.party?.address && !item.party?.name)
				.map((item) => `${item.kind.kind} (${item.source.title})`);
			expect(missing).toEqual([]);
		});

		for (const code of ['en', 'zh'] as const) {
			it(`${c.id}: the Simple sentence in ${code} has no empty slot`, async () => {
				const s = await loadSnapshot(c.id);
				i18n.apply(code);
				const html = (await render(Reading, { props: { snapshot: s } })).body;
				const sentences = intents(html);
				expect(sentences.length).toBeGreaterThan(0);
				for (const sentence of sentences) {
					for (const re of EMPTY_SLOT) expect(sentence, `${re}`).not.toMatch(re);
				}
			});
		}
	}
});

describe('why a recording is not at the incident’s own position', () => {
	for (const c of CASES) {
		it(`${c.id}: the note says only what the core's own text says`, async () => {
			const s = await loadSnapshot(c.id);
			const why = positionWhy(s);
			expect(why === null).toBe(!s.at.note);
			if (!why) return;
			const note = s.at.note ?? '';
			for (const code of ['en', 'zh'] as const) {
				i18n.apply(code);
				const html = (await render(Recorded, { props: { snapshot: s } })).body;
				const line = visible(
					/data-testid="recorded-why-text"[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? ''
				);
				expect(line, code).not.toBe('');
				// No claim the core did not make (which nodes exist, what they "no longer" hold).
				expect(line).not.toMatch(/no longer|public nodes|不再|已经查不到/i);
				if (why.kind === 'no-tx') {
					expect(note).toContain(`${why.method} answered null`);
					expect(line).toContain(why.method);
				}
				if (why.kind === 'partial') {
					expect(note).toContain('did not trace');
					expect(why.hosts.length).toBeGreaterThan(0);
					for (const host of why.hosts) {
						expect(note).toContain(host);
						expect(line).toContain(host);
					}
				}
			}
		});
	}
});

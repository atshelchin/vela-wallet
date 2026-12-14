/**
 * The pseudo-locale (tests only, never served): every Chinese file is replaced, for this spec, by
 * its English one with each template's own words accented and bracketed ("⟦Ýóú áĺĺóŵ {who}…⟧"),
 * and every page-level surface the unit tests can reach is rendered on the Chinese page: the
 * card, the brief's lines and captions, the steps' rows. Any run of plain English words left on
 * that page did not come from a locale's table: it is hard-coded in code (a gap for every
 * locale), and it fails here. The core's own English prose (rows marked `original`, the stage-2
 * work) and third parties' words (quotes, names, symbols, addresses, code) are not the shell's.
 */
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import {
	bareName,
	ENGLISH_IS_THE_SOURCE,
	KEYED_BY_CORE_TEXT,
	localeFiles
} from './locale-files.ts';
import { parse, print, type Node } from './text/template.ts';
import { CORE_LANGUAGE, LANG_KEYS, REGISTRY, intlOfKey, localeOfKey } from './registry.ts';

const UPPER = 'ÁƁÇĎÉƑĜĤÍĴĶĹṀÑÓÞǪŔŠŢÚṼŴẊÝŽ';
const LOWER = 'áƀçďéƒĝĥíĵķĺɱñóþǫŕšţúṽŵẋýž';
/** Latin letters accented (no ASCII letter survives), everything else as it is. */
export const accent = (t: string) =>
	t.replace(/[A-Za-z]/g, (c) =>
		c <= 'Z' ? UPPER[c.charCodeAt(0) - 65] : LOWER[c.charCodeAt(0) - 97]
	);

function pseudoNodes(nodes: Node[]): Node[] {
	return nodes.map((n) =>
		'text' in n
			? { text: accent(n.text) }
			: 'cases' in n
				? { ...n, cases: n.cases.map((c) => ({ ...c, body: pseudoNodes(c.body) })) }
				: n
	);
}
/** A template's own words accented and bracketed; its slots and selectors as they are. */
export const pseudoTemplate = (t: string) =>
	t ? print([{ text: '⟦' }, ...pseudoNodes(parse(t)), { text: '⟧' }]) : t;

function pseudoValue(v: unknown, asTemplate: boolean): unknown {
	if (typeof v === 'string') return asTemplate ? pseudoTemplate(v) : `⟦${accent(v)}⟧`;
	if (typeof v === 'function')
		return (...args: unknown[]) => pseudoValue((v as (...a: unknown[]) => unknown)(...args), false);
	if (Array.isArray(v)) return v.map((x) => pseudoValue(x, asTemplate));
	if (v instanceof RegExp || v == null || typeof v !== 'object') return v;
	return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, pseudoValue(x, asTemplate)]));
}

/** Keys of a table keyed by the core's English (a title): the pseudo-translation of each key. */
const pseudoKeyed = (v: unknown): unknown =>
	v && typeof v === 'object'
		? Object.fromEntries(Object.keys(v).map((k) => [k, `⟦${accent(k)}⟧`]))
		: v;

const FILES = localeFiles();
/** Every locale's files but English's: each is the pseudo-locale for this spec. */
const OTHERS = FILES.filter((f) => f.key !== 'en');
const enOf = (table: string) =>
	FILES.find((f) => f.table === table && f.key === 'en')?.file ?? null;

for (const f of OTHERS) {
	const en = enOf(f.table);
	const plain = f.table.startsWith('ui/i18n/') || f.table.startsWith('brief/plain/');
	vi.doMock(path.resolve(f.file), async () => {
		const zh = (await vi.importActual(path.resolve(f.file))) as Record<string, unknown>;
		if (KEYED_BY_CORE_TEXT.some((s) => f.table.startsWith(s)))
			return Object.fromEntries(Object.entries(zh).map(([n, v]) => [n, pseudoKeyed(v)]));
		if (!en || ENGLISH_IS_THE_SOURCE.some((s) => f.table.startsWith(s)))
			return Object.fromEntries(Object.entries(zh).map(([n, v]) => [n, pseudoValue(v, false)]));
		const english = (await vi.importActual(path.resolve(en))) as Record<string, unknown>;
		const byBare = new Map(Object.entries(english).map(([n, v]) => [bareName(n, 'en'), v]));
		return Object.fromEntries(
			Object.keys(zh).map((n) => [n, pseudoValue(byBare.get(bareName(n, f.key)), !plain)])
		);
	});
}

/** Own English left in a text: four plain-English words in a row outside third parties' words. */
function leftover(text: string): string | null {
	const own = text
		.replace(/⟦[^⟧]*⟧/g, ' ')
		.replace(/[“"「«„][^”"」»“]*[”"」»“]/g, ' ')
		.replace(/`[^`]*`/g, ' ')
		.replace(/https?:\/\/\S+/g, ' ')
		.replace(/0x[0-9a-fA-F…]+/g, ' ');
	const m = /(?:\b[A-Za-z][a-z'’-]*\b[ ,;:]+){3,}\b[A-Za-z][a-z'’-]*\b/.exec(own);
	return m ? m[0] : null;
}

describe('the pseudo-locale: no un-bracketed English reaches a non-English page', () => {
	it('the pseudo text has no ASCII letter of its own', () => {
		expect(pseudoTemplate('You allow {who} to spend {n|one:{n} token|other:{n} tokens}.')).toBe(
			'⟦Ýóú áĺĺóŵ {who} ţó šþéñď {n|one:{n} ţóķéñ|other:{n} ţóķéñš}.⟧'
		);
	});

	for (const key of LANG_KEYS.filter((k) => k !== CORE_LANGUAGE))
		it(`${key}: card, brief and rows of every recorded case and mined transaction (pseudo)`, async () => {
			const intl = intlOfKey(key);
			const han = REGISTRY[localeOfKey(key)!].script !== 'Latn' && /^zh/.test(key);
			const { SNAPSHOTS, cardFor, cardText, formatOf, rowsFor } =
				await import('#lib/ui/result/fixtures.ts');
			const { briefOf, renderLine } = await import('#lib/brief/index.ts');
			const { pageRow } = await import('#lib/ui/msg/page.ts');
			const hits: string[] = [];
			const chinese: string[] = [];
			let seen = 0;
			let pseudo = 0;
			const check = (where: string, text: string | null | undefined) => {
				if (!text) return;
				seen++;
				if (text.includes('⟦')) pseudo++;
				// Chinese left on a Chinese page: a table this spec did not replace (a file outside the
				// layout, or words written in code). (A date is `Intl`'s: "2026年11月23日".)
				const left = !han
					? null
					: /[\u3400-\u9fff]+/.exec(
							text.replace(/⟦[^⟧]*⟧/g, ' ').replace(/\d{4}年\d{1,2}月\d{1,2}日/g, ' ')
						);
				if (left && chinese.length < 40)
					chinese.push(`${where}: ${left[0]} (${text.slice(0, 60)})`);
				const hit = leftover(text);
				if (hit && hits.length < 40) hits.push(`${where}: ${hit}`);
			};
			const mined = await Promise.all(
				['worked-before', 'worked-now', 'okx-before', 'utb-before'].map(async (id) => ({
					id: `mined ${id}`,
					report: (
						(await import(`#lib/ui/result/mined/${id}.json`)).default as {
							result: { value: (typeof SNAPSHOTS)[0]['report'] };
						}
					).result.value
				}))
			);
			for (const { id, report } of [...SNAPSHOTS, ...mined]) {
				const card = cardFor(structuredClone(report), key);
				if (card) for (const line of cardText(card)) check(`${id} card`, line);
				const brief = briefOf(report);
				for (const perspective of ['signer', 'observer'] as const)
					for (const line of brief
						? [...(brief.lead ? [brief.lead] : []), ...brief.also, ...brief.watch, ...brief.unknown]
						: []) {
						const r = renderLine(line, { ...formatOf(report, key), perspective });
						check(`${id} brief`, r.text);
						for (const n of r.notes) check(`${id} brief note`, n);
					}
				for (const s of rowsFor(report, key)) {
					const w = pageRow(s.row, key, intl, report);
					if (!w.label.original) check(`${id} row label`, w.label.text);
					if (w.value && !w.value.original && w.value.lang !== 'en')
						check(`${id} row value`, w.value.text);
				}
			}
			expect(seen).toBeGreaterThan(1000);
			// The replacement took: most texts are the pseudo-locale's.
			expect(pseudo / seen).toBeGreaterThan(0.5);
			expect(chinese).toEqual([]);
			expect(hits).toEqual([]);
		}, 120_000);
});

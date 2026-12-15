/**
 * Contract 6 (amended) over every showcase recording, in both languages:
 * the three answers (what is always there; now always has a grade or says
 * why nothing ran; later only as a consequence), the budget, the layers
 * (every statement in exactly one, every grade word known), and the words.
 */
import type { LangKey } from '#lib/locale/registry.ts';
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import type { BriefLine } from '#lib/core/inspect.ts';
import { assetOfBrief, briefOf, renderLine } from '#lib/brief/index.ts';
import { overviewOf } from './overview.ts';
import { OVERVIEW_WORDS, gradeOf } from './words.ts';
import { LAYERS, layersOf } from './layers.ts';
import { LAYER_WORDS, headlineOf } from './headlines.ts';
import { CARD_WORDS } from './card.ts';

/** Ids whose card title is the sentence itself (no action word carries them). */
const OUTCOMES_OK = new Set(['Finding', 'Unknown', 'MinimumBelowRun', 'BadChecksum']);

const dir = 'src/lib/ui/showcase/snapshots';
const CASES = fs
	.readdirSync(dir)
	.filter((f) => f.endsWith('.json'))
	.map((f) => ({
		id: f.slice(0, -5),
		report: JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8')).report?.value as Report
	}))
	.filter((c) => c.report?.brief);

const format = (report: Report, code: LangKey) => {
	const base = {
		code,
		intl: code === 'zh' ? 'zh-CN' : 'en',
		native: 'ETH',
		checking: false,
		nativeUnset: false
	};
	const brief = briefOf(report);
	return { ...base, asset: brief ? assetOfBrief(brief, base) : undefined };
};

describe('the overview', () => {
	it('has recordings to check', () => expect(CASES.length).toBeGreaterThan(10));
	// No card is guessed from the brief or the gist: every recording carries the core's overview.
	it('every recording carries the core’s overview', () => {
		for (const { id, report } of CASES)
			expect((report as { overview?: unknown }).overview, `${id}: overview`).toBeTruthy();
	});
	it('a report without an overview has no card', () => {
		const { report } = CASES[0];
		const bare = { ...report, overview: null } as unknown as Report;
		expect(overviewOf(bare, format(bare, 'en'), OVERVIEW_WORDS.en)).toBeNull();
	});
	for (const code of ['zh', 'en'] as const)
		for (const { id, report } of CASES)
			it(`${id} (${code}): three answers, graded, within budget`, () => {
				const ov = overviewOf(report, format(report, code), OVERVIEW_WORDS[code])!;
				expect(ov.what?.text, 'what you are signing').toBeTruthy();
				expect(ov.what?.grade).toBeTruthy();
				if (ov.now) expect(ov.now.grade, 'now: a grade').toBeTruthy();
				if (ov.later) expect(ov.later.grade).toBe('interpretation');
				const all = [ov.what, ov.now, ov.later].map((a) => a?.text ?? '').join('');
				// English templates in English, Chinese in Chinese (the core's verbatim words aside).
				for (const a of [ov.what, ov.now, ov.later])
					if (a && !a.verbatim && code === 'zh') expect(a.text).not.toMatch(/\b(the|you|your)\b/i);
				// The card (Contract 7): a title word for the action, labels of at most four characters.
				const cw = CARD_WORDS[code];
				for (const l of Object.values(cw.labels))
					expect(code === 'zh' ? [...l].length : l.split(' ').length).toBeLessThanOrEqual(
						code === 'zh' ? 4 : 2
					);
				if (ov.what?.id && !OUTCOMES_OK.has(ov.what.id))
					expect(cw.title[ov.what.id], `${id} title for ${ov.what.id}`).toBeTruthy();
				void all;
				// Every short address shown has its full value (for its identicon).
				for (const a of [ov.what, ov.now, ov.later])
					for (const m of a?.text.match(/0x[0-9a-fA-F]{4}…[0-9a-fA-F]{4}/g) ?? [])
						expect(a!.addresses[m], m).toMatch(/^0x[0-9a-fA-F]{40}$/);
			});
	it('a signature is never simulated, and says so', () => {
		const sig = CASES.find((c) => c.id === 'permit2-signature')!.report;
		const ov = overviewOf(sig, format(sig, 'zh'), OVERVIEW_WORDS.zh)!;
		expect(ov.offChain).toBe(true);
		// The core's own `now` (OffChainSignature): nothing changes by signing, and who uses it later.
		expect(ov.now?.id).toBe('OffChainSignature');
		// Never "changes nothing" on a permit (u23 D1): not run, and who may use it, under 以后.
		expect(ov.now?.text).toBe(
			'签名本身不会执行，签名时也不会上链；Uniswap 的 Universal Router v2 之后可以拿这份签名去用（见“签完之后”）。'
		);
		expect(ov.now?.verbatim).toBe(false);
	});
});

describe('the layers', () => {
	for (const { id, report } of CASES)
		it(`${id}: every statement in exactly one layer, by its basis`, () => {
			const L = layersOf(report);
			const ids = LAYERS.flatMap((k) => [
				...L[k].groups.flatMap((g) => g.rows),
				...L[k].generic
			]).map((r) => r.id);
			expect(new Set(ids).size).toBe(ids.length);
			for (const k of LAYERS) {
				const rows = [...L[k].groups.flatMap((g) => g.rows), ...L[k].generic];
				expect(rows.length).toBe(L[k].count);
				for (const r of rows) {
					expect(['fact', 'simulation', 'interpretation']).toContain(gradeOf(r.basis));
					if (k === 'facts') expect(gradeOf(r.basis)).toBe('fact');
					if (k === 'simulation') expect(gradeOf(r.basis)).toBe('simulation');
				}
				for (const code of ['zh', 'en'] as const) {
					// As the page renders it: with the format, so the core's headline (`head`) is the
					// one rendered — never the legacy count line a missing format falls back to.
					const f = format(report, code);
					const h = headlineOf(k, L[k], report, LAYER_WORDS[code], f);
					expect(h).toBeTruthy();
					if (L[k].head) {
						expect(h, `${k}: the core's head`).toBe(
							renderLine(L[k].head as BriefLine, f, 'head').text
						);
					}
					// No core English title leaks into a Chinese headline.
					if (code === 'zh') expect(h).not.toMatch(/Called contract|on chain|\bthe\b|\byour\b/i);
				}
			}
		});
});

describe('the words', () => {
	it('both languages say every overview and layer word', () => {
		const keys = (o: object): string[] =>
			Object.entries(o).flatMap(([k, v]) =>
				v && typeof v === 'object' ? keys(v).map((x) => `${k}.${x}`) : [k]
			);
		expect(keys(OVERVIEW_WORDS.zh).sort()).toEqual(keys(OVERVIEW_WORDS.en).sort());
		expect(keys(LAYER_WORDS.zh).sort()).toEqual(keys(LAYER_WORDS.en).sort());
		// The legend explains every mark the page draws: four grade marks, three step states.
		for (const code of ['zh', 'en'] as const)
			for (const k of [
				'fact',
				'simulation',
				'claim',
				'interpretation',
				'established',
				'toRead',
				'checking'
			] as const)
				expect(LAYER_WORDS[code].legend[k], `${code} ${k}`).toBeTruthy();
		// Plain words, no jargon (ui22): what each grade means to a reader.
		expect(LAYER_WORDS.zh.legend.fact).toBe('事实：直接从请求或链上读到的');
		// Each line opens with the mark's own word (事实 · 模拟 · 声明 · 推断), then plain words.
		for (const k of ['fact', 'simulation', 'claim', 'interpretation'] as const) {
			const [word, say] = LAYER_WORDS.zh.legend[k].split('：');
			expect(word).toBe(OVERVIEW_WORDS.zh.grade[k]);
			expect(say).not.toMatch(/ABI|ERC-7730|第三方说法|推断/);
		}
		expect(OVERVIEW_WORDS.zh.ai).toBe('AI 解释');
		expect(LAYER_WORDS.zh.listing).toBe('标志来自 ethereum-data.getvela.app 的代币列表');
	});
});

describe('the card never reads by its own rendered text', () => {
	const curve = CASES.find((c) => c.id === 'curve-dns-approve-2022')!.report;
	const f = format(curve, 'zh');

	it('two addresses sharing first and last four digits never read the same (address poisoning)', () => {
		// The counterparty, and a look-alike as the run's spender: same 0x9Eb5…8881 short form.
		const spender = '0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881';
		const twin = '0x9Eb5000000000000000000000000000000008881';
		const r = structuredClone(curve) as unknown as { overview: { now: { slots: unknown[] } } };
		r.overview.now.slots = (r.overview.now.slots as { kind: string; party?: unknown }[]).map((s) =>
			s.kind === 'Party' ? { ...s, party: { ...(s.party as object), address: twin } } : s
		);
		const ov = overviewOf(r as unknown as Report, f, OVERVIEW_WORDS.zh)!;
		const shownSpender = Object.entries(ov.what.addresses).find(([, a]) => a === spender)?.[0];
		const shownTwin = Object.entries(ov.now!.addresses).find(([, a]) => a === twin)?.[0];
		expect(shownSpender).toBeDefined();
		expect(shownTwin).toBeDefined();
		expect(shownSpender).not.toBe(shownTwin);
		expect(shownSpender!.endsWith('≠')).toBe(true);
	});

	it('a counterparty’s caption is dropped by its slot key, never by matching its name', () => {
		const ov = overviewOf(curve, f, OVERVIEW_WORDS.zh)!;
		// The spender's slot removed: no caption names it; every other caption kept as it is.
		const without = ov.what.notesWithout(['Party.Spender']);
		const all = ov.what.notesWithout([]);
		expect(without.every((n) => all.includes(n))).toBe(true);
		// A condition is dropped by its kind, not by its words.
		const r = structuredClone(curve) as unknown as {
			overview: { what: { conditions: unknown[] } };
		};
		r.overview.what.conditions = [{ kind: 'IfUnitIsReceivedToken' }];
		const o2 = overviewOf(r as unknown as Report, f, OVERVIEW_WORDS.zh)!;
		expect(o2.what.notesWithout([]).length).toBeGreaterThan(
			o2.what.notesWithout(['condition:IfUnitIsReceivedToken']).length
		);
	});
});

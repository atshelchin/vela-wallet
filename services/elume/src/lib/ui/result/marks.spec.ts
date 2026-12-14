/**
 * The marks a value shows: the grade, with the third grade split by what it rests on: 声明 / Claim
 * when only third parties' claims, 推断 / Inference when any of it is Elume's or the AI's reading.
 * On recorded snapshots, and the words of all four in both languages.
 */
import { describe, expect, it } from 'vitest';
import type { Basis } from '#lib/core/inspect.ts';
import { SNAPSHOTS, cardFor, ctxOf, digestFor, snapshot, stepsFor } from './fixtures.ts';
import { partiesOf } from './digest.ts';
import {
	basesOf,
	markOf,
	markOfBasis,
	markOfCardRow,
	markOfPoint,
	markOfProfileLine,
	markOfRow,
	markWorded,
	MARKS,
	undetermined
} from './marks.ts';
import { tag } from '#lib/brief/index.ts';
import { OVERVIEW_WORDS, gradeOf } from './words.ts';
import { LAYER_WORDS } from './headlines.ts';

const B = (kind: string) => ({ kind }) as unknown as Basis;

describe('markOf', () => {
	it('keeps fact and simulation as they are', () => {
		expect(markOf('fact', [B('Claim')])).toBe('fact');
		expect(markOf('simulation', [B('Inference')])).toBe('simulation');
	});
	it('the third grade on claims only is a claim; facts and runs beside them do not count', () => {
		expect(markOf('interpretation', [B('Claim')])).toBe('claim');
		expect(markOf('interpretation', [B('Verified'), B('Rpc'), B('Simulated'), B('Claim')])).toBe(
			'claim'
		);
	});
	it('one inference, inconclusive or unknown source makes it an inference (the weaker reading)', () => {
		expect(markOf('interpretation', [B('Claim'), B('Inference')])).toBe('interpretation');
		expect(markOf('interpretation', [B('Claim'), B('Inconclusive')])).toBe('interpretation');
		expect(markOf('interpretation', [B('Claim'), undefined])).toBe('interpretation');
		expect(markOf('interpretation', [])).toBe('interpretation');
	});
	it('a statement by its own basis', () => {
		expect(markOfBasis('interpretation', B('Claim'))).toBe('claim');
		expect(markOfBasis('interpretation', B('Inference'))).toBe('interpretation');
	});
});

describe('markWorded', () => {
	it('a fact on an amber line is its word; any other mark, or a fact off it, its pictogram', () => {
		expect(markWorded('fact', true)).toBe(true);
		expect(markWorded('fact', false)).toBe(false);
		for (const m of MARKS.filter((m) => m !== 'fact')) {
			expect(markWorded(m, true)).toBe(false);
			expect(markWorded(m, false)).toBe(false);
		}
	});
});

describe('conclusions, inferred values, lookups', () => {
	const row = (id: string, key: string) => {
		const r = snapshot(id);
		return markOfCardRow(
			cardFor(r, 'zh')!.rows.find((x) => x.key === key)!,
			basesOf(r)
		);
	};
	it('a conclusion is never a claim: 以后 on curve-dns-approve-2022 and safe-revoke', () => {
		// "0x9Eb5…8881 以后随时可以转走你全部的 USDC" cites a run, a read and a claim: Elume's sentence.
		expect(row('curve-dns-approve-2022', 'later')).toBe('interpretation');
		expect(row('safe-revoke', 'later')).toBe('interpretation');
		const r = snapshot('curve-dns-approve-2022');
		const pt = cardFor(r, 'zh')!.points[0];
		// Core round 31 (F16): the point is now the unnamed counterparty (a provider flags it), as
		// graded as its statement; never a claim.
		expect(markOfPoint(pt, basesOf(r))).not.toBe('claim');
		expect(markOf('interpretation', [B('Claim')], { conclusion: true })).toBe('interpretation');
	});
	it('a row with an inferred value inside is an inference (okx-swap-fails 内容); its party stays a claim', () => {
		const c = cardFor(snapshot('okx-swap-fails'), 'zh')!;
		expect(c.rows.find((x) => x.key === 'what')!.things).toContainEqual(
			expect.objectContaining({ kind: 'arg', inferred: true })
		);
		expect(row('okx-swap-fails', 'what')).toBe('interpretation');
		expect(row('okx-swap-fails', 'party')).toBe('claim');
	});
	it('bybit-2025: "on none of the enabled lists" and "source not found" are the lists’ and the channels’ claims', () => {
		const r = snapshot('bybit-2025');
		const lists = partiesOf(r, ctxOf(r)).flatMap((p) => (p.lists ? [p.lists] : []));
		expect(lists.length).toBeGreaterThan(0);
		for (const l of lists) expect(markOfProfileLine(l)).toBe('claim');
		const source = digestFor(r)
			.interpretation.flatMap((g) => g.rows)
			.find((x) => x.id.toLowerCase() === '0x96221423681a6d52e184d440a8efcebb105c7242:source')!;
		expect(tag(source.basis)).toBe('Claim');
		expect(markOfRow(source, false)).toBe('claim');
	});
	it('a statement not determined is shown as such, never as an inference', () => {
		const rows = Object.values(stepsFor(snapshot('bybit-2025'))).flatMap((L) => [
			...L.groups.flatMap((g) => g.rows),
			...L.generic
		]);
		const unsure = rows.filter((x) => tag(x.basis) === 'Inconclusive');
		expect(unsure.length).toBeGreaterThan(0);
		for (const x of unsure) expect(undetermined(x.grade, x.basis)).toBe(true);
		expect(undetermined('interpretation', B('Inconclusive'))).toBe(false);
		expect(undetermined(null, B('Inference'))).toBe(false);
	});
});

describe('marks on recorded snapshots', () => {
	it('bybit-2025: the explorer name "Sweeper" and "GoPlus 称" are claims', () => {
		const r = snapshot('bybit-2025');
		const lines = partiesOf(r, ctxOf(r)).flatMap((p) => p.profile?.lines ?? []);
		const sweeper = lines.find(
			(l) => l.key === 'name' && l.values.some((v) => v.kind === 'core' && v.text === 'Sweeper')
		)!;
		const goplus = lines.filter((l) => l.key === 'goplus');
		expect(sweeper.claimBy).toBeTruthy();
		expect(markOfRow({ grade: sweeper.grade, claim: !!sweeper.claimBy }, false)).toBe('claim');
		expect(goplus.length).toBeGreaterThan(0);
		for (const l of goplus)
			expect(markOfRow({ grade: l.grade, claim: !!l.claimBy }, false)).toBe('claim');
		// Step ③'s rows (GoPlus, the explorer's profiles, Sourcify) are all claims.
		for (const g of digestFor(r).declarations)
			for (const row of g.rows)
				expect(markOfRow(row, g.kind === 'claims')).not.toBe('interpretation');
	});
	it('bybit-2025: a function named from a 4-byte selector database is an inference', () => {
		const fn = digestFor(snapshot('bybit-2025'))
			.interpretation.flatMap((g) => g.rows)
			.find((x) => x.id.endsWith(':function'))!;
		expect(fn.values).toContainEqual(expect.objectContaining({ word: 'byDatabase' }));
		expect(markOfRow(fn, false)).toBe('interpretation');
	});
	it('okx-swap-fails: a name and an ABI only a source registry gives are claims', () => {
		const r = snapshot('okx-swap-fails');
		const rows = digestFor(r).interpretation.flatMap((g) => g.rows);
		expect(
			markOfRow(
				rows.find((x) => x.id.endsWith(':name'))!,
				false
			)
		).toBe('claim');
		expect(
			markOfRow(
				rows.find((x) => x.id.endsWith(':function'))!,
				false
			)
		).toBe('claim');
		// The card's counterparty, named by Sourcify only: 声明.
		const party = cardFor(r, 'zh')!.rows.find((x) => x.key === 'party')!.answer;
		expect(markOf(party.grade!, basesOf(r)(party.sources))).toBe('claim');
	});
	it('kevin-rose-seaport-2023: the order read from the signed message stays an inference', () => {
		const r = snapshot('kevin-rose-seaport-2023');
		const what = cardFor(r, 'zh')!.rows.find((x) => x.key === 'what')!.answer;
		expect(markOf(what.grade!, basesOf(r)(what.sources))).toBe('interpretation');
	});
});

describe('the marks’ words', () => {
	it('zh: 事实 · 模拟 · 声明 · 推断; en: Fact · Simulation · Claim · Inference', () => {
		expect(MARKS.map((m) => OVERVIEW_WORDS.zh.grade[m])).toEqual(['事实', '模拟', '声明', '推断']);
		expect(MARKS.map((m) => OVERVIEW_WORDS.en.grade[m])).toEqual([
			'Fact',
			'Simulation',
			'Claim',
			'Inference'
		]);
	});
	it('step ④ and the legend never say 解释 / Interpretation; step ③ is never "Declarations"', () => {
		for (const code of ['zh', 'en'] as const) {
			const w = LAYER_WORDS[code];
			const said = [
				...Object.values(w.steps),
				...Object.values(w.name),
				...Object.values(w.legend)
			];
			for (const s of said) expect(s).not.toMatch(/解释|Interpretation|Declarations/);
		}
		expect(LAYER_WORDS.en.steps.declarations).toBe('Claims');
		expect(LAYER_WORDS.zh.steps.declarations).toBe('声明');
		expect(LAYER_WORDS.zh.steps.interpretation).toBe('推断');
		expect(LAYER_WORDS.en.steps.interpretation).toBe('Inference');
	});
	it('no grade chip on any recording says 解释 / Interpretation', () => {
		for (const { report } of SNAPSHOTS) {
			const steps = stepsFor(report);
			const rows = Object.values(steps).flatMap((L) => [
				...L.groups.flatMap((g) => g.rows),
				...L.generic
			]);
			const digest = digestFor(report);
			const marks = [
				...rows.map((x) => markOfBasis(x.grade ?? gradeOf(x.basis), x.basis)),
				...Object.values(digest).flatMap((gs) =>
					gs.flatMap((g) => g.rows.map((x) => markOfRow(x, g.kind === 'claims')))
				)
			].filter((m) => m !== null);
			for (const code of ['zh', 'en'] as const)
				for (const m of marks)
					expect(OVERVIEW_WORDS[code].grade[m]).not.toMatch(/解释|Interpretation/);
		}
	});
});

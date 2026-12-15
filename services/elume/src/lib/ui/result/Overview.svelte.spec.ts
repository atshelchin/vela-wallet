/**
 * The card's grade marks, rendered from a recording: on an amber attention line (a point line, the
 * 以后 row with a standing power) a fact's mark is its word (a tick after a warning would read as
 * "this is fine"), still the same button; a fact elsewhere, and any other grade, keeps its
 * pictogram.
 */
import { tick } from 'svelte';
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Overview from './Overview.svelte';
import { gather } from '../report/gather.ts';
import { i18n } from '../i18n/index.svelte.ts';
import type { Report } from '#lib/core/inspect.ts';
import kevin from '../showcase/snapshots/kevin-rose-seaport-2023.json';
import curve from '../showcase/snapshots/curve-dns-approve-2022.json';

const report = (from: unknown = kevin) =>
	structuredClone((from as { report: { value: unknown } }).report.value) as Report;

async function card(lang: 'en' | 'zh', r: Report = report()) {
	i18n.apply(lang);
	const onlayer = vi.fn();
	const { container } = await render(Overview, { report: r, g: gather(r), onlayer });
	return { container, onlayer };
}

describe('Overview grade marks', () => {
	for (const lang of ['en', 'zh'] as const)
		it(`an attention line graded fact shows the word, no tick (${lang})`, async () => {
			const { container, onlayer } = await card(lang);
			const point = container.querySelector('[data-testid=card-point]');
			expect(point?.classList.contains('attn')).toBe(true);
			const mark = point!.querySelector<HTMLButtonElement>('button.mark')!;
			const word = lang === 'zh' ? '事实' : 'Fact';
			expect(mark.dataset.grade).toBe('fact');
			expect(mark.querySelector('svg')).toBeNull();
			expect(mark.textContent).toBe(word);
			expect(mark.getAttribute('aria-label')).toBe(word);
			expect(mark.title).toBe(word);
			// A tap says what the grade means, in place (u24); its step opens from there.
			mark.click();
			await tick();
			const note = point!.querySelector('[data-testid=mark-note]');
			expect(note?.textContent).toContain(
				lang === 'zh' ? '直接从请求或链上读到的' : 'read directly from'
			);
			expect(mark.getAttribute('aria-expanded')).toBe('true');
			expect(onlayer).not.toHaveBeenCalled();
			point!.querySelector<HTMLButtonElement>('[data-testid=mark-step]')!.click();
			expect(onlayer).toHaveBeenCalledOnce();
			await tick();
			expect(point!.querySelector('[data-testid=mark-note]')).toBeNull();
		});

	for (const lang of ['en', 'zh'] as const)
		it(`no mark or legend key says 解释 / Interpretation (${lang})`, async () => {
			const { container } = await card(lang);
			const marks = [...container.querySelectorAll('button.mark, .lg-key')];
			expect(marks.length).toBeGreaterThan(0);
			for (const b of marks) {
				expect(b.getAttribute('aria-label') ?? '').not.toMatch(/解释|Interpretation/);
				expect(b.textContent ?? '').not.toMatch(/解释|Interpretation/);
			}
		});

	// The 以后 row of an unlimited approval takes the amber line. The core grades it an inference;
	// made a fact here (synthetic), its mark must be the word, through the same rule as a point's.
	const amberFact = () => {
		const r = report(curve);
		(r as unknown as { overview: { later: { grade: unknown } } }).overview.later.grade = {
			kind: 'Fact'
		};
		return r;
	};

	for (const lang of ['en', 'zh'] as const)
		it(`an amber row graded fact shows the word, no tick (${lang})`, async () => {
			const { container, onlayer } = await card(lang, amberFact());
			const row = container.querySelector('[data-testid=answer-later]');
			expect(row?.classList.contains('attn')).toBe(true);
			const mark = row!.querySelector<HTMLButtonElement>('button.mark')!;
			const word = lang === 'zh' ? '事实' : 'Fact';
			expect(mark.dataset.mark).toBe('fact');
			expect(mark.classList.contains('worded')).toBe(true);
			expect(mark.querySelector('svg')).toBeNull();
			expect(mark.textContent).toBe(word);
			expect(mark.getAttribute('aria-label')).toBe(word);
			mark.click();
			await tick();
			expect(onlayer).not.toHaveBeenCalled();
			row!.querySelector<HTMLButtonElement>('[data-testid=mark-step]')!.click();
			expect(onlayer).toHaveBeenCalledOnce();
			// A fact on a row that is not amber keeps its tick.
			const plain = [...container.querySelectorAll('.row:not(.attn) button.mark[data-mark=fact]')];
			for (const b of plain) expect(b.querySelector('svg.grade-mark')).not.toBeNull();
		});

	it('the amber row as the core grades it (an inference) keeps its pictogram', async () => {
		const { container } = await card('en', report(curve));
		const mark = container.querySelector<HTMLButtonElement>(
			'[data-testid=answer-later].attn button.mark'
		)!;
		expect(mark.dataset.mark).toBe('interpretation');
		expect(mark.querySelector('svg.grade-mark')).not.toBeNull();
		expect(mark.textContent).toBe('');
	});

	it('every other mark on the card is a pictogram', async () => {
		const { container } = await card('en');
		const others = [...container.querySelectorAll('button.mark[data-grade]')].filter(
			(b) => !b.closest('[data-testid=card-point]')
		);
		expect(others.length).toBeGreaterThan(0);
		for (const b of others) {
			expect(b.querySelector('svg.grade-mark')).not.toBeNull();
			expect(b.textContent).toBe('');
		}
	});
});

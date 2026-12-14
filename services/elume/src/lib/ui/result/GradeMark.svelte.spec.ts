/**
 * The grade mark: one pictogram per mark (observed, simulated, claimed, inferred), each drawn
 * differently, in the text's own ink, with no text in it (the word is its parent's).
 */
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import GradeMark from './GradeMark.svelte';
import type { Mark } from './words.ts';

const GRADES: Mark[] = ['fact', 'simulation', 'claim', 'interpretation'];

/** The drawing alone. */
async function drawn(grade: Mark) {
	const { container } = await render(GradeMark, { grade });
	const svg = container.querySelector('svg');
	expect(svg).not.toBeNull();
	return svg!;
}

/** Each path's outline, fill and stroke. */
const paths = async (g: Mark) =>
	[...(await drawn(g)).querySelectorAll('path')].map((p) => ({
		d: p.getAttribute('d'),
		fill: p.getAttribute('fill'),
		stroke: p.getAttribute('stroke')
	}));

describe('GradeMark', () => {
	it('draws each grade differently', async () => {
		const shapes = await Promise.all(GRADES.map(async (g) => JSON.stringify(await paths(g))));
		expect(new Set(shapes).size).toBe(GRADES.length);
	});

	it('observed, simulated, claimed (a speech bubble) and inferred', async () => {
		const icons = await Promise.all(GRADES.map(async (g) => (await drawn(g)).dataset.icon));
		expect(icons).toEqual(['observed', 'simulated', 'claimed', 'inferred']);
	});

	it('inferred, compact: one base line under the bulb instead of two', async () => {
		const { container } = await render(GradeMark, { grade: 'interpretation', compact: true });
		const svg = container.querySelector('svg')!;
		const base = [...svg.querySelectorAll('path')].at(-1)!.getAttribute('d')!;
		expect(svg.dataset.icon).toBe('inferred');
		expect(base.match(/M/g)).toHaveLength(1);
		const full = [...(await drawn('interpretation')).querySelectorAll('path')].at(-1)!;
		expect(full.getAttribute('d')!.match(/M/g)).toHaveLength(2);
	});

	it('holds no text and is hidden from a screen reader', async () => {
		for (const g of GRADES) {
			const svg = await drawn(g);
			expect(svg.textContent).toBe('');
			expect(svg.querySelector('text, title, desc')).toBeNull();
			expect(svg.getAttribute('aria-hidden')).toBe('true');
		}
	});

	it('is drawn in the text colour, never one per grade', async () => {
		for (const g of GRADES) {
			const svg = await drawn(g);
			expect(svg.getAttribute('stroke')).toBe('currentColor');
			for (const p of await paths(g))
				for (const v of [p.fill, p.stroke]) expect(['currentColor', null]).toContain(v);
		}
	});
});

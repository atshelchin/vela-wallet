// The labelled regression set of the plain paragraph's checks (`fixtures/plain-regression.json`):
// every wrong accept and wrong reject seen, beside correct paragraphs. Offline: the code checks
// decide the items labelled `code`, and pass every item the support check is to decide (`check`
// items reach it). The support check model's own accuracy on the `check` items is measured live.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { BATCH_DISPERSE, BATCH_DISPERSE_FAILS } from '#lib/explain/fixtures/recorded.ts';
import { plainProblems } from '#lib/explain/plain-facts.ts';
import type { ExplainKey } from '#lib/explain/lang.ts';
import {
	cardFormOf,
	inventedNouns,
	kindNounProblems,
	plainInputOf,
	pullProblems,
	shapeProblems
} from './plain.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

interface Item {
	case: string;
	locale: ExplainKey;
	by: 'code' | 'check';
	expected: 'accept' | 'reject';
	from: string;
	text: string;
}
const SET = JSON.parse(
	readFileSync(new URL('./fixtures/plain-regression.json', import.meta.url), 'utf8')
) as { items: Item[] };

export const viewOf = (id: string): unknown =>
	// Reports the engine made after the core's typed relations (public requests).
	id === 'batch-typed' || id === 'radiant-typed' || id === 'batch-left'
		? JSON.parse(
				readFileSync(
					new URL(
						`./fixtures/${{ 'batch-typed': 'batch-disperse-typed', 'radiant-typed': 'radiant-typed', 'batch-left': 'batch-disperse-left' }[id]}.json`,
						import.meta.url
					),
					'utf8'
				)
			)
		: id === 'batch'
			? BATCH_DISPERSE
			: id === 'batch-fails'
				? BATCH_DISPERSE_FAILS
				: {
						result: JSON.parse(
							readFileSync(
								new URL(`../../ui/showcase/snapshots/${id}.json`, import.meta.url),
								'utf8'
							)
						).report
					};

describe('the plain paragraph regression set', () => {
	it.each(
		SET.items.map((i) => [`${i.case} ${i.locale} (${i.by}, ${i.expected}): ${i.from}`, i] as const)
	)('%s', (_name, item) => {
		const input = plainInputOf(viewOf(item.case), item.locale)!;
		// As the writer's draft is checked: its addresses first put in the card's form (round 11;
		// the items written before it name them six and six).
		const text = cardFormOf(viewOf(item.case))(item.text);
		const problems = [
			...plainProblems(text, input.sheet, input.card, item.locale),
			...inventedNouns(text, input.text, item.locale),
			...pullProblems(text, input.sheet, item.locale),
			...kindNounProblems(text, input.text, item.locale),
			...shapeProblems(text, input, item.locale)
		];
		if (item.by === 'code' && item.expected === 'reject') expect(problems).not.toEqual([]);
		// Accepted by code: a correct paragraph, or one the support check is to judge.
		else expect(problems.map((p) => `${p.rule}: ${p.message}`)).toEqual([]);
	});
});

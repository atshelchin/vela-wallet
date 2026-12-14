// The Basis view's simulation row names whose assets changed as the card does (round 11, expert
// blind test F11: a Safe's ETH was said as "your ETH"): the Safe's, another owner's, yours, or the
// sender's, in every explaining language, for every recorded showcase case.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { answersOf } from './basis.ts';
import { ownerOf } from '../result/card.ts';
import { overviewOf } from '../result/overview.ts';
import { overviewWordsOf } from '../result/words.ts';
import { perspectiveOf } from '../result/perspective.ts';
import { EXPLAIN_KEYS } from '#lib/explain/lang.ts';
import { intlOfKey } from '#lib/locale/registry.ts';
import { tag } from '#lib/brief/index.ts';
import type { Report } from '#lib/core/inspect.ts';

const DIR = new URL('../showcase/snapshots/', import.meta.url);
const CASES = readdirSync(DIR)
	.filter((f) => f.endsWith('.json'))
	.map(
		(f) =>
			[
				f.replace('.json', ''),
				JSON.parse(readFileSync(new URL(f, DIR), 'utf8')).report.value
			] as const
	);

const YOURS: Record<string, RegExp> = { en: /\byour\b/i, zh: /你的/, 'zh-TW': /你的/ };
const SAFE: Record<string, RegExp> = { en: /^the Safe’s /, zh: /^Safe 的/, 'zh-TW': /^Safe 的/ };

describe('the Basis simulation row: whose assets, as the card says', () => {
	it.each(CASES)('%s', (_id, report: Report) => {
		const ov = overviewOf(
			report,
			{ code: 'en', intl: 'en-US', native: 'ETH', checking: false } as never,
			overviewWordsOf('en', perspectiveOf(report))
		);
		const owner = ov ? (ownerOf(ov.now) ?? ownerOf(ov.what)) : null;
		const other = !!owner?.address && !owner.is_signer;
		for (const key of EXPLAIN_KEYS) {
			const run = answersOf(report, key, intlOfKey(key))?.('run') ?? null;
			// No run row (no balance moved, or no card): nothing to name.
			expect(run === null || typeof run === 'string').toBe(true);
			if (!run) continue;
			for (const part of run.split(/；|，|; /)) {
				if (other) expect(part, `${key}: ${run}`).not.toMatch(YOURS[key]);
				if (other && tag(owner!.kind) === 'Safe') expect(part, `${key}: ${run}`).toMatch(SAFE[key]);
			}
		}
	});

	it('safe-multisend: the Safe’s ETH, never yours', () => {
		const report = CASES.find(([id]) => id === 'safe-multisend')![1];
		expect(answersOf(report, 'en', 'en-US')?.('run')).toMatch(/^the Safe’s ETH goes down by /);
		expect(answersOf(report, 'zh', 'zh-CN')?.('run')).toMatch(/^Safe 的 ETH 减少 /);
	});
});

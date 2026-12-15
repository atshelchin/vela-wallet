// What a recorded showcase explanation must be to ship (the recorder's rule, round 10): per
// language, its sentence; nothing in another language; every figure the card's.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { recordedProblems } from './recorded-checks.ts';

const report = JSON.parse(
	readFileSync(new URL('../../ui/showcase/snapshots/send-eth.json', import.meta.url), 'utf8')
).report;
const said = (locale: string, text: string, lines: string[] = []) => ({
	explanation: { locale, plain: { text }, lines: lines.map((t) => ({ text: t })) }
});

describe('recordedProblems', () => {
	it('ships a sentence in its language with the card’s figures', () => {
		expect(
			recordedProblems(report, 'en', said('en', 'You send ≈0.0670312 ETH to 0xEdb3…a7B5.'))
		).toEqual([]);
		expect(
			recordedProblems(report, 'zh', said('zh', '你把 ≈0.0670312 ETH 转给 0xEdb3…a7B5。'))
		).toEqual([]);
	});
	it('refuses an address not in the card’s form (the card says 0xEdb3…a7B5)', () => {
		expect(
			recordedProblems(report, 'en', said('en', 'You send ≈0.0670312 ETH to 0xEdb32E…1Da7B5.'))
		).toEqual(["en: addresses not in the card's form (0xEdb32E…1Da7B5)"]);
	});
	it('never ships without a sentence ("explained by none") or with an error', () => {
		expect(recordedProblems(report, 'zh', { explanation: { locale: 'zh', lines: [] } })).toEqual([
			'zh: no sentence (explained by none)'
		]);
		expect(recordedProblems(report, 'zh', { error: 'upstream' })).toEqual([
			'zh: no sentence (upstream)'
		]);
		expect(recordedProblems(report, 'en', undefined)).toEqual(['en: no explanation']);
	});
	it('refuses another language and a figure the card does not show', () => {
		expect(
			recordedProblems(report, 'zh', said('zh', 'You send ≈0.0670312 ETH to 0xEdb3…a7B5.'))[0]
		).toMatch(/not zh/);
		expect(recordedProblems(report, 'en', said('en', 'You send 0.5 ETH to 0xEdb3…a7B5.'))).toEqual([
			'en: figures not on the card (0.5)'
		]);
	});
});

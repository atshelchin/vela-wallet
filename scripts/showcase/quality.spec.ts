// The recorder's guards, without the network: one claim set for both locales,
// RPC-caused losses against the previous recording, nothing secret written.
//   npx vitest --run -c scripts/showcase/vitest.unit.config.ts
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RecordedExplanation, Snapshot } from '#lib/ui/showcase/snapshot.ts';
import { costOf, degradations, leaks, localeMismatch } from './quality.ts';

const line = (cites: string[], text = 'a line') => ({ text, cites, basis: 'Inference' });
const explained = (lines: ReturnType<typeof line>[], costUsd = 0.01) =>
	({
		recordedAt: '2026-11-22T00:00:00Z',
		costUsd,
		explanation: { lines, verified: true, degraded: false, model: 'm' }
	}) as unknown as RecordedExplanation;
const refused = (error: string) =>
	({ recordedAt: '2026-11-22T00:00:00Z', error }) as RecordedExplanation;

describe('localeMismatch', () => {
	it('accepts one claim set rendered twice', () => {
		const en = explained([line(['S1', 'E2'], 'The source shows…'), line(['S10'])]);
		const zh = explained([line(['S1', 'E2'], '按合约源码…'), line(['S10'])]);
		expect(localeMismatch({ en, zh })).toBeNull();
		expect(localeMismatch({ en: explained([]), zh: explained([]) })).toBeNull();
	});

	it('refuses different line counts (en 0, zh 1: the recorded userop)', () => {
		expect(localeMismatch({ en: explained([]), zh: explained([line(['S1'])]) })).toMatch(
			/en has 0 lines, zh 1/
		);
	});

	it('refuses different cites on a line (the recorded utb-swap-fails)', () => {
		const en = explained([line(['S2', 'S6', 'S17'])]);
		const zh = explained([line(['S2', 'S4', 'S6', 'S17'])]);
		expect(localeMismatch({ en, zh })).toMatch(/line 1 cites S2,S6,S17 in en, S2,S4,S6,S17 in zh/);
	});

	it('refuses one locale refused beside one explained, and a missing locale', () => {
		expect(localeMismatch({ en: explained([line(['S1'])]), zh: refused('upstream') })).toMatch(
			/one locale was refused/
		);
		expect(localeMismatch({ en: explained([]) })).toMatch(/missing \(zh\)/);
		expect(localeMismatch(undefined)).toMatch(/missing/);
	});

	it('accepts both refused alike (kept as their error codes)', () => {
		expect(localeMismatch({ en: refused('upstream'), zh: refused('upstream') })).toBeNull();
	});
});

const at = (position: 'tx' | 'block' | 'latest', note: string | null = null) => ({
	position,
	value: position === 'latest' ? null : '0xabc',
	block: position === 'latest' ? null : 1,
	wanted: null,
	note
});
const report = (...statements: string[]) =>
	({
		kind: 'Classified',
		value: { layers: { simulation: { groups: [{ essential: statements.map((t) => ({ t })) }] } } }
	}) as unknown as Snapshot['report'];
const snap = (a: ReturnType<typeof at>, r = report()) =>
	({ at: a, report: r }) as Pick<Snapshot, 'at' | 'report'>;

const UNTRACED =
	'not applied: the 310 transactions before it in block 26456553 are missing from this state (the node did not trace the block (…))';

describe('degradations', () => {
	it('nothing to compare with: no relative loss', () => {
		expect(degradations(null, snap(at('tx', UNTRACED)))).toEqual([]);
	});

	it('the earlier transactions untraced where the previous recording had them (approve-permit2)', () => {
		const lost = degradations(snap(at('tx')), snap(at('tx', UNTRACED)));
		expect(lost).toHaveLength(1);
		expect(lost[0]).toMatch(/earlier transactions were not applied/);
	});

	it('the same untraced note as before is not a new loss (venus on BNB Chain)', () => {
		expect(degradations(snap(at('tx', UNTRACED)), snap(at('tx', UNTRACED)))).toEqual([]);
	});

	it('a position it could not stand at', () => {
		expect(degradations(snap(at('tx')), snap(at('block', 'header not found')))[0]).toMatch(
			/moved from tx to block/
		);
		expect(degradations(snap(at('block')), snap(at('block')))).toEqual([]);
	});

	it("a provider's limit quoted in a statement, even when the previous recording had it (venus)", () => {
		const limited = report(
			"public RPC (bsc-rpc.example): You've reached the usage limit for your current plan. please upgrade here",
			'the method debug_traceBlockByHash does not exist'
		);
		const lost = degradations(snap(at('tx')), snap(at('tx'), limited));
		expect(lost.length).toBeGreaterThan(0);
		expect(lost.join(' ')).toMatch(/usage limit/);
		// Already in the previous recording: still flagged, and said so.
		const again = degradations(snap(at('tx'), limited), snap(at('tx'), limited));
		expect(again.length).toBeGreaterThan(0);
		expect(again.join(' ')).toMatch(/the previous recording had it too/);
		// With nothing to compare with too.
		expect(degradations(null, snap(at('tx'), limited)).length).toBeGreaterThan(0);
		// HTTP 429 and "too many requests" count; a method a node lacks does not.
		expect(
			degradations(snap(at('tx')), snap(at('tx'), report('HTTP 429 from rpc.x')))
		).toHaveLength(1);
		expect(
			degradations(snap(at('tx')), snap(at('tx'), report('error -32601: method does not exist')))
		).toEqual([]);
	});

	it('a profile not answered where the previous recording had an answer (okx-swap-fails)', () => {
		const card = (kind: string) =>
			({
				kind: 'Classified',
				value: {
					contracts: [
						{
							card: {
								address: '0x8feAB81D36E7576107D5dE0758c1b839Be31B4F6',
								profile: { status: { kind, why: 'no answer in time' } }
							}
						}
					]
				}
			}) as unknown as Snapshot['report'];
		const lost = degradations(
			snap(at('tx'), card('Answered')),
			snap(at('tx'), card('NotAnswered'))
		);
		expect(lost).toEqual([
			'the profile of 0x8feab81d36e7576107d5de0758c1b839be31b4f6 was not answered (the previous recording had it)'
		]);
		// Not answered before either, or answered now: nothing lost.
		expect(
			degradations(snap(at('tx'), card('NotAnswered')), snap(at('tx'), card('NotAnswered')))
		).toEqual([]);
		expect(
			degradations(snap(at('tx'), card('Answered')), snap(at('tx'), card('Answered')))
		).toEqual([]);
	});

	it('the recorded snapshots compare with themselves: only limit text can be flagged', () => {
		const dir = path.resolve(import.meta.dirname, '../../src/lib/ui/showcase/snapshots');
		for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.json'))) {
			const s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as Snapshot;
			for (const l of degradations(s, s)) expect(l, f).toMatch(/^a provider's limit is quoted/);
		}
	});
});

describe('leaks', () => {
	it('names what it found, never the value', () => {
		const secret = 'k3y-value-123456';
		const found = leaks(`{"x":"${secret}"}`, { alchemy_key: secret, openrouter_key: undefined });
		expect(found).toEqual(['alchemy_key']);
		expect(found.join()).not.toContain(secret);
	});

	it('refuses a private RPC URL, not a public explorer path', () => {
		expect(leaks('https://eth-mainnet.g.alchemy.com/v2/abc', {})).toEqual(['an Alchemy RPC URL']);
		expect(leaks('https://eth.blockscout.com/api/v2/addresses/0x00', {})).toEqual([]);
		// A short or empty value is never matched (it would match anything).
		expect(leaks('abc', { alchemy_key: 'abc', openrouter_key: '' })).toEqual([]);
	});
});

describe('costOf', () => {
	it('sums the priced locales, refusals cost nothing here', () => {
		const c = costOf({ en: explained([], 0.0151), zh: refused('upstream') });
		expect(c.perLocale).toEqual({ en: 0.0151, zh: null });
		expect(c.total).toBeCloseTo(0.0151);
		expect(costOf(undefined)).toEqual({ perLocale: {}, total: 0 });
	});
});

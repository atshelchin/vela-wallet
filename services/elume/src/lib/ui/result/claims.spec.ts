/**
 * The own-claim mark by one rule (review 6, finding 7; blind test 5): from the source of the
 * symbol shown, and never for an address a consulted list names anywhere in the report. And
 * third-party text cannot reorder or flood the page (finding 15), through the holdings digest too.
 */
import { describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { listedAddresses, ownClaim, thirdParty } from './claims.ts';
import { partiesOf, type DigestValue, type ProfileValue } from './digest.ts';
import type { Thing } from './card.ts';
import { SNAPSHOTS, cardFor, ctxOf, digestFor, snapshot } from './fixtures.ts';

/** Every (token, marked) pair a card shows. */
function cardMarks(things: Thing[]): { token: string | null; claim: boolean }[] {
	const out: { token: string | null; claim: boolean }[] = [];
	for (const x of things)
		switch (x.kind) {
			case 'asset':
				out.push({ token: x.address, claim: !!x.claim });
				break;
			case 'payments':
				for (const p of x.items) out.push({ token: p.token, claim: !!p.claim });
				break;
			case 'gives':
				for (const g of x.groups) out.push({ token: g.address, claim: !!g.claim });
				break;
			case 'allowances':
				for (const m of x.members) out.push({ token: m.asset.address, claim: !!m.asset.claim });
				break;
			case 'arg':
				out.push({ token: x.claimToken ?? x.address, claim: !!x.symbolClaim });
				break;
			default:
		}
	return out;
}
const digestMarks = (report: Report) =>
	Object.values(digestFor(report))
		.flatMap((g) => g.flatMap((x) => x.rows.flatMap((r) => r.values)))
		.filter(
			(v): v is Extract<DigestValue, { kind: 'amount' | 'eventDiff' }> =>
				v.kind === 'amount' || v.kind === 'eventDiff'
		)
		.map((v) => ({ token: v.token, claim: !!v.claim, symbol: v.symbol }));

describe('the own-claim mark', () => {
	it('never beside a token a consulted list names anywhere in the report (card and steps)', () => {
		for (const { id, report } of SNAPSHOTS) {
			const listed = listedAddresses(report);
			const c = cardFor(report, 'zh');
			const marks = [
				...(c?.rows.flatMap((r) => cardMarks([...(r.things ?? []), ...r.extra])) ?? []),
				...digestMarks(report)
			];
			for (const m of marks)
				if (m.claim && m.token)
					expect(listed.has(m.token.toLowerCase()), `${id} ${m.token}`).toBe(false);
		}
	});
	it('aave-borrow: USDT (listed elsewhere in the report) is unmarked; the debt token is marked', () => {
		const r = snapshot('aave-borrow');
		const now = cardFor(r, 'zh')!.rows.find((x) => x.key === 'now')!;
		const by = Object.fromEntries(
			(now.things ?? []).flatMap((x) => (x.kind === 'asset' ? [[x.symbol, !!x.claim]] : []))
		);
		expect(by).toEqual({ variableDebtEthUSDT: true, USDT: false });
		const steps = digestMarks(r).filter((m) => m.symbol === 'USDT');
		expect(steps.length).toBeGreaterThan(0);
		expect(steps.every((m) => !m.claim)).toBe(true);
	});
	it('okx: the token the run reads itself is marked in step ② as on the card (by the symbol’s source)', () => {
		const r = snapshot('okx-swap-fails');
		const attempted = Object.values(digestFor(r))
			.flatMap((g) => g.flatMap((x) => x.rows))
			.filter((x) => x.id.startsWith('attempted:'));
		expect(attempted.length).toBeGreaterThan(0);
		for (const a of attempted) {
			const v = a.values[0] as Extract<DigestValue, { kind: 'amount' }>;
			expect(v.claim, v.symbol ?? '').toBe(v.symbol === 'NAORIS');
		}
		// The card's argument chip in NAORIS is marked, and only it.
		const what = cardFor(r, 'zh')!.rows.find((x) => x.key === 'what')!;
		const marked = cardMarks(what.things ?? []).filter((m) => m.claim);
		expect(marked.map((m) => m.token?.toLowerCase())).toEqual([
			'0x1b379a79c91a540b2bcd612b4d713f31de1b80cc'
		]);
	});
	it('the rule itself: no symbol from the token, no mark; a listed address, no mark', () => {
		const r = snapshot('aave-borrow');
		expect(ownClaim(r, '0xdAC17F958D2ee523a2206206994597C13D831ec7', true)).toBe(false);
		expect(ownClaim(r, '0x6df1C1E379bC5a00a7b4C6e67A203333772f45A8', true)).toBe(true);
		expect(ownClaim(r, '0x6df1C1E379bC5a00a7b4C6e67A203333772f45A8', false)).toBe(false);
	});
});

describe('third-party text', () => {
	const RLO = '\u202e';
	const ZW = '\u200b';
	const HOSTILE = [`${RLO}DSU`, `US${ZW}DT`, 'X'.repeat(10_000), `ETH${'\u2066'}`];
	it('bidi overrides and zero-width characters show as escapes, a flood is cut with its whole kept', () => {
		const [rlo, zw, flood, iso] = HOSTILE.map((h) => thirdParty(h));
		expect(rlo.shown).toBe('\\u202eDSU');
		expect(rlo.cleaned).toBe(true);
		expect(zw.shown).toBe('US\\u200bDT');
		expect(iso.shown).toBe('ETH\\u2066');
		expect([...flood.shown].length).toBeLessThanOrEqual(64);
		expect(flood.cut).toBe(true);
		expect(flood.full.length).toBe(10_000);
		expect(thirdParty('USDT')).toEqual({
			shown: 'USDT',
			full: 'USDT',
			cut: false,
			cleaned: false,
			collapsed: false
		});
	});
	it('a profile’s holdings carry the symbols as they are, to be shown through the same rule', () => {
		const r = snapshot('send-eth');
		const profile = r.accounts![0].context!.profile! as { tokens: { symbol: string | null }[] };
		profile.tokens.forEach((t, i) => (t.symbol = HOSTILE[i % HOSTILE.length]));
		const p = partiesOf(r, ctxOf(r)).find((x) => x.profile);
		const values = (p?.profile?.lines ?? []).flatMap((l) => l.values);
		const symbols = values
			.flatMap((v: ProfileValue) => (v.kind === 'unlisted' ? v.tokens : [v]))
			.flatMap((v) => (v.kind === 'amount' && v.symbol ? [v.symbol] : []));
		expect(symbols.length).toBeGreaterThan(0);
		for (const s of symbols) {
			expect([...HOSTILE, 'ETH']).toContain(s);
			const t = thirdParty(s);
			expect(t.shown).not.toMatch(/[\u202a-\u202e\u2066-\u2069\u200b]/);
			expect([...t.shown].length).toBeLessThanOrEqual(64);
		}
	});
});

// What a line may say is set by the evidence: T1 what an unread call does, T2 why the run
// fails, T3 what the new holder's code can do. Nothing else; at most one line each.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { OverviewView } from '#lib/explain/evidence.ts';
import type { SourceContext } from './source/context.ts';
import { topicsOf } from './topics.ts';

const answer = (id: string) => ({
	id,
	slots: [],
	conditions: [],
	generic: false,
	restatesLead: false,
	sources: [],
	grade: '',
	happens: true,
	point: null
});
const overview = (what: string, now: string): OverviewView => ({
	what: answer(what),
	now: answer(now),
	later: null,
	complete: true,
	rows: []
});
/** Recorded (mainnet, block 26463423): MerkleDistributor.claim reverting with NothingToClaim(). */
const CLAIM = JSON.parse(
	readFileSync(new URL('./fixtures/claim-nothing-to-claim.json', import.meta.url), 'utf8')
) as { chain: string; result: unknown; source: SourceContext };
const { source: RECORDED, ...claimView } = CLAIM;
/** Its source context; without the revert (no site in the slice) when `withRevert` is false. */
const source = (withRevert: boolean): SourceContext => {
	const ctx = structuredClone(RECORDED);
	if (!withRevert) {
		for (const sec of ctx.sections) {
			if (sec.slice) delete (sec.slice as { revertError?: unknown }).revertError;
			sec.pieces = sec.pieces
				.filter((p) => !/\(declared\)$/.test(p.what))
				.map((p) => ({ ...p, what: p.what.replace(/; reverts with .*$/, '') }));
		}
	}
	return ctx;
};
/** The recorded source items (S-ids), for what a topic reads from them. */
const SOURCE_ITEMS = RECORDED.items;

describe('topicsOf', () => {
	it('a claim with nothing left: T1 (what claim does) and T2 (where NothingToClaim is raised), in that order', () => {
		const t = topicsOf(claimView, overview('CallFunction', 'Reverts'), source(true), SOURCE_ITEMS);
		expect(t.map((x) => x.id)).toEqual(['T1', 'T2']);
		// The site is in the called function itself (line 140), not the error's declaration.
		const called = RECORDED.sections[0].pieces.find((p) => p.rank === 0)!;
		expect(called.what).toBe('function claim (the called function); reverts with NothingToClaim');
		expect(t[1].cites).toContain(called.id);
		expect(t[1].ask).toMatch(
			new RegExp(`NothingToClaim.*${called.id} src/MerkleDistributor\\.sol:131-151`)
		);
		// Its condition is about this request's own data (the amount already claimed for the
		// account): the implication it may draw is that this was probably claimed before.
		expect(t[1].ask).toMatch(
			/already claimed for this account ⇒ "this was probably claimed before"/
		);
		// Nothing was attempted and nothing changes: the line ends saying so.
		expect(t[1].ending).toBe('so nothing is moved');
	});
	it('a failing run that attempted no transfer and changes nothing: T2 ends saying nothing is moved', () => {
		const view = (attempted: unknown[]) => ({
			kind: 'Classified',
			value: { method: 'eth_sendTransaction', simulation: { attempted }, overview: { changes: [] } }
		});
		const balances = {
			id: 'E9',
			group: 'effect' as const,
			section: 'Simulation',
			label: 'Balances',
			text: 'unchanged for your account',
			basis: 'Simulated' as const,
			basisDetail: ''
		};
		const t2 = (v: unknown) =>
			topicsOf(v, overview('CallFunction', 'Reverts'), source(true), [balances]).find(
				(t) => t.id === 'T2'
			)!;
		expect(t2(view([])).ending).toBe('so nothing is moved apart from the network fee');
		expect(t2(view([])).cites).toContain('E9');
		// A transfer was attempted (and undone): what moved is the card's to say, not "nothing".
		expect(t2(view([{ call: 1 }])).ending).toBeUndefined();
	});
	it('Unclear, a successful call the core has no reading for, gets T1 too', () => {
		expect(
			topicsOf({}, overview('Unclear', 'RunSucceeds'), source(false), []).map((x) => x.id)
		).toEqual(['T1']);
	});

	it('Aave borrow: the debt token the card shows is asked to be named; argument names are references', () => {
		const o = overview('CallFunction', 'RunSucceeds');
		const change = (symbol: string, address: string, amount: string) => ({
			is_signer: true,
			asset: { symbol, address, native: false },
			sign: { kind: 'In' },
			amount: { text: amount }
		});
		const view = {
			kind: 'Classified',
			value: {
				overview: {
					what: {
						slots: [
							{
								kind: 'Args',
								args: [
									{ name: 'asset', value: '0xdAC17F958D2ee523a2206206994597C13D831ec7' },
									{ name: 'onBehalfOf', value: '0x7C70bA4A818520409ef935C96042f9Fb60073eFe' }
								]
							}
						]
					},
					changes: [
						change(
							'variableDebtEthUSDT',
							'0x6df1C1E379bC5a00a7b4C6e67A203333772f45A8',
							'50.000002'
						),
						change('USDT', '0xdAC17F958D2ee523a2206206994597C13D831ec7', '50')
					]
				}
			}
		};
		const [t1] = topicsOf(view, o, source(false), SOURCE_ITEMS);
		expect(t1.ask).toMatch(/\+50\.000002 variableDebtEthUSDT, which the user may not recognise/);
		expect(t1.ask).not.toMatch(/\+50 USDT/);
		// From the card's arguments and the called function's declaration in the source.
		expect(t1.args).toEqual(['onBehalfOf', 'treeId', 'cumulativeAmount']);
		expect(t1.unfamiliar).toEqual(['variableDebtEthUSDT']);
	});

	it('no revert site in the slice: no T2; a call the card reads: no T1; nothing: no topic', () => {
		expect(
			topicsOf({}, overview('CallFunction', 'Reverts'), source(false), []).map((x) => x.id)
		).toEqual(['T1']);
		expect(topicsOf({}, overview('AllowUnlimited', 'RunGrants'), source(false), [])).toEqual([]);
		expect(topicsOf({}, overview('CallFunction', 'Reverts'), null, [])).toEqual([]);
	});
});

describe('worthReading: only topics whose line can add to the card (round 10)', () => {
	it('a failing call keeps why it fails (T2), not what it would have done (T1 of that call)', async () => {
		const { worthReading } = await import('./topics.ts');
		const t = topicsOf(claimView, overview('CallFunction', 'Reverts'), source(true), SOURCE_ITEMS);
		expect(worthReading(t).map((x) => x.id)).toEqual(['T2']);
		// A swap the card reads in full: its source's routine guards are not asked.
		expect(
			worthReading([{ id: 'T1', known: true, reads: 'Swap', ask: '', cites: [] } as never])
		).toEqual([]);
		expect(
			worthReading([{ id: 'T1', known: true, reads: 'DescribedCall', ask: '', cites: [] } as never])
		).toHaveLength(1);
	});
});

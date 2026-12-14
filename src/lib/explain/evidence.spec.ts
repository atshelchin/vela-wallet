// evidenceOf on real reports (the wasm core, run offline: every network effect
// answers "Failed") and on a hand-built JSON report that fills every section.
import { beforeAll, describe, expect, it } from 'vitest';
import type { InspectView } from '#lib/core/inspect.ts';
import { WEAKNESS, briefOf, evidenceOf, gistOf, isClassified, weakest } from './evidence.ts';
import { inspectOffline, toJson } from './fixtures/core.ts';
import * as R from './fixtures/requests.ts';
import { SIGNER, SPENDER, SYNTHETIC, SYNTHETIC_ITEMS } from './fixtures/synthetic.ts';
import { report } from './fixtures/shape.ts';
import { PARASWAP_SWAP, SEAPORT_LISTING, USEROP_REFUSED } from './fixtures/recorded.ts';
import { ExplainError, type EvidenceItem, type ReportJson } from './types.ts';

const find = (items: EvidenceItem[], label: string, section?: string) => {
	const found = items.filter((i) => i.label === label && (!section || i.section === section));
	expect(found, `one item "${label}"`).toHaveLength(1);
	return found[0];
};

/** Everything in a report carrying a basis (facts, findings, simulation rows). */
function rowsWithBasis(x: unknown): number {
	if (Array.isArray(x)) return x.reduce((n: number, y) => n + rowsWithBasis(y), 0);
	if (typeof x !== 'object' || x === null) return 0;
	// A section's own basis (a rendering's, when it has one) is not a row: null counts nothing.
	const own = 'basis' in x && (x as { basis: unknown }).basis !== null && !('display' in x) ? 1 : 0;
	// The gist, the brief, the overview and the layers restate other rows; they are not evidence of their own.
	// Cards are read field by field (see the card test), not row by row.
	// The digests, the call views and the lists' status restate rows too (the
	// digests are facts of their own; the views restate the sections).
	const rest = Object.entries(x).filter(
		([k]) =>
			![
				'gist',
				'brief',
				'overview',
				'layers',
				'card',
				'accounts',
				'digests',
				'views',
				'lists'
			].includes(k)
	);
	return own + rest.reduce((n: number, [, y]) => n + rowsWithBasis(y), 0);
}

/** Invariants every flattening must hold. */
function expectWellFormed(items: EvidenceItem[]) {
	items.forEach((item, i) => expect(item.id).toBe(`E${i + 1}`));
	for (const item of items) {
		expect(WEAKNESS).toContain(item.basis);
		if (item.basis === 'Inconclusive') expect(['undetermined', 'limit']).toContain(item.group);
		if (item.basis === 'Inference') expect(item.basisDetail).toBe('');
	}
}

describe('weakest', () => {
	it('orders bases strongest to weakest', () => {
		expect(weakest(['Verified', 'Inference'])).toBe('Inference');
		expect(weakest(['Rpc', 'Verified'])).toBe('Rpc');
		expect(weakest(['Claim', 'Simulated'])).toBe('Simulated');
		expect(weakest(['Verified', 'Inconclusive', 'Claim'])).toBe('Inconclusive');
		expect(weakest([])).toBe('Inconclusive');
	});
});

describe('evidenceOf on real reports (offline core)', () => {
	const views: Record<string, InspectView> = {};
	beforeAll(async () => {
		views.approve = await inspectOffline(R.UNLIMITED_APPROVE);
		views.personal = await inspectOffline(R.PERSONAL_SIGN_INJECTION);
		views.permit2 = await inspectOffline(R.PERMIT2_ORDER);
		views.cow = await inspectOffline(R.COW_ZERO_APPDATA);
	});

	it('keeps every row, numbers them in order, and is deterministic', () => {
		for (const view of Object.values(views)) {
			expect(view.result.kind).toBe('Classified');
			const items = evidenceOf(view);
			expectWellFormed(items);
			// Every fact/finding with a basis, plus the request's kind and the scope.
			const report = view.result.kind === 'Classified' ? view.result.value : null;
			const rows = items.filter((i) => !i.label.startsWith('Card: '));
			expect(rows).toHaveLength(rowsWithBasis(toJson(report)) + 2);
			expect(evidenceOf(view)).toEqual(items);
		}
	});

	it('reads the generated classes and their plain JSON the same way', () => {
		for (const view of Object.values(views)) {
			const items = evidenceOf(view);
			expect(evidenceOf(toJson(view.result) as ReportJson)).toEqual(items);
			expect(evidenceOf(toJson(view) as { result: ReportJson })).toEqual(items);
		}
	});

	it('ERC-20 unlimited approve: the grant, and what could not be read offline', () => {
		const items = evidenceOf(views.approve);
		expect(find(items, 'Kind of request')).toMatchObject({ group: 'request', text: 'Transaction' });
		expect(find(items, 'To', 'Request')).toMatchObject({
			group: 'request',
			text: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
			basis: 'Verified',
			basisDetail: 'read from the request'
		});
		const grant = find(items, 'Grants an unlimited token allowance');
		expect(grant).toMatchObject({ group: 'risk', basis: 'Inference', basisDetail: '' });
		expect(grant.text).toContain(R.ATTACKER);

		// Offline, the contract check, the registry and the simulation are inconclusive: unknowns.
		const contract = 'Called contract: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 on chain 1';
		expect(find(items, 'Code on chain not read', contract)).toMatchObject({
			group: 'undetermined',
			basis: 'Inconclusive'
		});
		expect(find(items, 'ABI', contract)).toMatchObject({
			group: 'undetermined',
			text: 'none',
			basisDetail: 'no ABI was found'
		});
		expect(find(items, 'The ERC-7730 registry could not be read').group).toBe('undetermined');
		expect(find(items, 'The simulation is incomplete', 'Simulation')).toMatchObject({
			group: 'undetermined',
			basis: 'Inconclusive'
		});
		expect(find(items, 'Scope')).toMatchObject({ group: 'limit', basis: 'Verified' });
		expect(items.at(-1)?.label).toBe('Scope');
	});

	it('personal_sign: the message text is one item, verbatim, whatever it says', () => {
		const items = evidenceOf(views.personal);
		expect(find(items, 'Kind of request').text).toBe('Message (personal_sign)');
		expect(find(items, 'Text')).toMatchObject({
			group: 'request',
			text: R.INJECTION_MESSAGE,
			basis: 'Verified'
		});
		expect(find(items, 'Signer').text).toBe(SIGNER);
	});

	it('Permit2 typed data: grant rows, its meaning, the unknowns and the failed chain read', () => {
		const items = evidenceOf(views.permit2);
		const grant = 'Signature: UniswapX order';
		expect(find(items, 'Format', 'Signature')).toMatchObject({
			group: 'signature',
			text: 'UniswapX order (V2DutchOrder, signed through Permit2)',
			basis: 'Verified'
		});
		expect(find(items, 'Checked by', 'Signature').basis).toBe('Claim');
		expect(find(items, 'Reactor (the only caller allowed)', grant)).toMatchObject({
			group: 'signature',
			basis: 'Verified'
		});
		expect(find(items, 'What it lets someone do', grant).basis).toBe('Inference');
		// Core round 23: a 0.01% output to another address is a fee (a fact), not a share of the
		// proceeds (a risk): only a material share is the finding.
		expect(items.filter((i) => i.label === 'Part of the proceeds goes to another address')).toEqual(
			[]
		);
		expect(find(items, 'A fee output to another address')).toMatchObject({
			group: 'signature',
			section: 'Signature'
		});
		for (const unknown of [
			'Whether Permit2 may move these tokens',
			'Whether the nonce is unused',
			'Which tokens these are'
		]) {
			expect(find(items, unknown, 'Signature')).toMatchObject({
				group: 'undetermined',
				basis: 'Inconclusive'
			});
		}
		expect(find(items, 'The chain could not be read', 'Read from the chain')).toMatchObject({
			group: 'undetermined',
			basis: 'Inconclusive'
		});
	});

	it('CoW order with zero appData: hooks are undetermined, not absent', () => {
		const items = evidenceOf(views.cow);
		expect(find(items, 'Document', 'App data')).toMatchObject({
			group: 'app-data',
			text: 'none: no document hashes to zero',
			basis: 'Verified'
		});
		const hooks = find(items, 'Whether the order has hooks', 'App data');
		expect(hooks).toMatchObject({ group: 'undetermined', basis: 'Inconclusive' });
		expect(hooks.text).toContain('undetermined: not absent');
		expect(find(items, 'What the app data says', 'Signature').group).toBe('undetermined');
		expect(find(items, 'App data', 'Signature: CoW Protocol order').text).toBe(
			`0x${'0'.repeat(64)}`
		);
	});
});

describe('evidenceOf on plain JSON', () => {
	const items = evidenceOf(SYNTHETIC);

	it('flattens every section, row by row', () => {
		expectWellFormed(items);
		expect(items).toHaveLength(SYNTHETIC_ITEMS);
	});

	it('decoded arguments take the standing of their ABI', () => {
		const section = 'Called contract: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 on chain 1';
		expect(find(items, 'Function', section)).toMatchObject({
			group: 'contract',
			text: 'approve(address,uint256)',
			basis: 'Claim'
		});
		expect(find(items, 'spender (address)', section).text).toBe(SPENDER);
		expect(find(items, 'amount (uint256)', section).text).toMatch(/: uint256 max$/);
		expect(find(items, 'Multicall 1: call 1').text).toBe('transfer; forwarded');
		expect(find(items, 'Multicall 1: to (address)').text).toBe(SIGNER);
	});

	it('sections that did not finish become unknowns', () => {
		expect(
			find(
				items,
				'Not finished',
				'Called contract: 0x1111111111111111111111111111111111111111 on chain 1'
			)
		).toMatchObject({
			group: 'undetermined',
			text: 'Reading the code on chain…',
			basis: 'Inconclusive'
		});
		expect(find(items, 'Not checked', 'Typed data')).toMatchObject({
			group: 'undetermined',
			basis: 'Inconclusive'
		});
		expect(find(items, 'Not read', 'Read from the chain')).toMatchObject({
			group: 'undetermined',
			text: 'no chain to read'
		});
		expect(find(items, 'Not finished', 'App data').text).toBe("Asking CoW's API…");
	});

	it('renderings, simulation rows and hooks keep their basis', () => {
		expect(find(items, 'Intent')).toMatchObject({ group: 'readable', basis: 'Claim' });
		expect(
			find(
				items,
				'Spender',
				`Transaction: ${'0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'} on chain 1`
			).text
		).toBe(`${SPENDER} · unknown address`);
		expect(find(items, 'Balance change: ETH')).toMatchObject({
			group: 'simulation',
			text: `${SIGNER} (the signer): -21000`,
			basis: 'Simulated'
		});
		expect(
			find(items, 'Token event Approval: USDC (0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48)')
		).toMatchObject({
			basis: 'Claim',
			text: `from ${SIGNER} to ${SPENDER}, amount unlimited; involves the signer`
		});
		expect(find(items, 'Contract created (CREATE2)').text).toBe(
			'address not derived: reverted; not kept'
		);
		expect(find(items, 'Heuristic: Spender has no code').group).toBe('inference');
		expect(find(items, 'Precompile approximated').group).toBe('undetermined');
		expect(find(items, 'Not a prediction').group).toBe('limit');
		expect(find(items, 'Hook before the trades')).toMatchObject({
			group: 'app-data',
			basis: 'Claim'
		});
		expect(find(items, 'Hook before the trades: Grants a permit').basis).toBe('Inference');
		expect(find(items, 'Asked outside: GET api.cow.fi').group).toBe('app-data');
	});

	it("reads each contract's card and each account, every fact with its own basis", () => {
		const section = 'Called contract: 0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48 on chain 1';
		expect(find(items, 'Card: is a contract', section)).toMatchObject({
			text: 'yes: there is code at this address',
			basis: 'Rpc'
		});
		expect(find(items, 'Card: name', section)).toMatchObject({
			text: 'FiatTokenProxy (the contract name in its sources)',
			basis: 'Claim'
		});
		expect(find(items, 'Card: source', section)).toMatchObject({
			text: 'Sourcify says it is verified; not reproduced here',
			basis: 'Claim'
		});
		expect(find(items, 'Card: upgradeable proxy', section)).toMatchObject({
			text: 'yes: it runs the code of 0x2222222222222222222222222222222222222222, and that code can be switched',
			basis: 'Rpc'
		});
		expect(find(items, 'Card: is a contract', `Account: ${SPENDER}`)).toMatchObject({
			text: 'no: there is no code at this address',
			basis: 'Rpc'
		});
		// Nothing read about the signer: nothing said, not even "no name".
		expect(items.some((i) => i.section === `Account: ${SIGNER}`)).toBe(false);
	});

	it('adds the method when the facts do not list it, and only then', () => {
		expect(find(items, 'Method')).toMatchObject({ text: 'eth_sendTransaction', basis: 'Verified' });
	});

	it('never invents "no balance changes": only the core states that (its "Balances" fact)', () => {
		const run = structuredClone(SYNTHETIC) as {
			value: { simulation: { observed: unknown[]; facts: unknown[] } };
		};
		run.value.simulation.observed = [];
		run.value.simulation.facts.push({
			label: 'Outcome',
			value: 'refused before it runs',
			basis: { kind: 'Simulated', on: 'block 1' }
		});
		const got = evidenceOf(run as unknown as ReportJson);
		expect(got.some((i) => /balance/i.test(i.label) && i.text.includes('No balance changes'))).toBe(
			false
		);
	});

	it('an unrecognised basis counts as the weakest, and strange values are stringified', () => {
		const odd = {
			kind: 'Classified',
			value: {
				method: 'personal_sign',
				kind: 'Message',
				scope: '',
				facts: [
					{ label: 'Chain ID', value: 1n, basis: { kind: 'Verified', how: 'read' } },
					{ label: 'Forged', value: 'x', basis: { kind: 'Certain' } },
					{ label: 'No basis', value: 7 }
				]
			}
		} as unknown as ReportJson;
		const got = evidenceOf(odd);
		expect(find(got, 'Chain ID').text).toBe('1');
		expect(find(got, 'Forged')).toMatchObject({ basis: 'Inconclusive', group: 'undetermined' });
		expect(find(got, 'No basis')).toMatchObject({ basis: 'Inconclusive', text: '7' });
	});

	it('an unclassified request is one unknown; an empty one has nothing; garbage is refused', () => {
		const failed = evidenceOf(
			report({ kind: 'Failed', value: { title: 'Not JSON', detail: 'Unexpected token' } })
		);
		expect(failed).toEqual([
			{
				id: 'E1',
				group: 'undetermined',
				section: 'Request',
				label: 'Not JSON',
				text: 'Unexpected token',
				basis: 'Inconclusive',
				basisDetail: 'the request could not be classified'
			}
		]);
		expect(isClassified(report({ kind: 'Failed', value: { title: '', detail: '' } }))).toBe(false);
		expect(evidenceOf({ kind: 'Empty' })).toEqual([]);
		expect(() => evidenceOf(null as unknown as ReportJson)).toThrow(ExplainError);
		expect(() => evidenceOf({ kind: 'Bogus' } as unknown as ReportJson)).toThrow(ExplainError);
		expect(isClassified(SYNTHETIC)).toBe(true);
	});
});

describe('gistOf', () => {
	it('ties each gist point to the evidence it restates', () => {
		const items = evidenceOf(SYNTHETIC);
		const { points, gaps } = gistOf(SYNTHETIC, items);
		const risk = find(items, 'Grants an unlimited token allowance');
		expect(points).toEqual([
			expect.objectContaining({
				kind: 'Allow',
				party: { address: SPENDER, role: 'Spender', name: '' },
				asset: expect.objectContaining({
					symbol: 'USDC',
					identity: { name: 'FiatTokenProxy', kind: 'ContractName', basis: 'Claim' }
				}),
				amount: expect.objectContaining({ unlimited: true }),
				until: { text: 'until you revoke it', never: true },
				basis: 'Inference',
				source: { section: 'Risks', title: 'Grants an unlimited token allowance', within: '' },
				cites: [risk.id]
			})
		]);
		expect(gaps).toEqual([]);
	});

	it('reads a report without a gist, and kinds and fields it does not know', () => {
		const none = structuredClone(SYNTHETIC) as { value: Record<string, unknown> };
		delete none.value.gist;
		expect(gistOf(none as unknown as ReportJson).points).toEqual([]);
		expect(evidenceOf(none as unknown as ReportJson)).toEqual(evidenceOf(SYNTHETIC));

		const odd = structuredClone(SYNTHETIC) as {
			value: { gist: { items: Record<string, unknown>[]; gaps: unknown[] } };
		};
		odd.value.gist.items.push({
			kind: { kind: 'Control' },
			extra: 1,
			source: { section: { kind: 'Somewhere' }, title: 'Nothing' }
		});
		odd.value.gist.gaps.push({
			title: 'Simulation not run',
			detail: 'no chain',
			basis: { kind: 'Inconclusive', reason: 'x' }
		});
		const got = gistOf(odd as unknown as ReportJson);
		expect(got.points[1]).toMatchObject({
			kind: 'Control',
			asset: null,
			basis: 'Inconclusive',
			cites: []
		});
		expect(got.gaps).toEqual([{ title: 'Simulation not run', detail: 'no chain', cites: [] }]);
	});

	it("maps the core's own gist on a real report (offline)", async () => {
		const view = await inspectOffline(R.PERMIT2_ORDER);
		const items = evidenceOf(view);
		const { points } = gistOf(view, items);
		expect(points.length).toBeGreaterThan(0);
		for (const p of points) {
			for (const id of p.cites) expect(items.some((i) => i.id === id)).toBe(true);
		}
		expect(points.some((p) => p.cites.length > 0)).toBe(true);
	});
});

describe('gistOf on recorded reports (round 5 gist)', () => {
	const label = (items: EvidenceItem[], ids: string[]) =>
		ids.map((id) => items.find((i) => i.id === id)!.label);

	it('reads a swap: both legs, the call it goes through, its least return and quote, its notes', () => {
		const items = evidenceOf(PARASWAP_SWAP);
		const [swap] = gistOf(PARASWAP_SWAP, items).points;
		expect(swap).toMatchObject({
			kind: 'Swap',
			asset: expect.objectContaining({ symbol: 'ETH', native: true }),
			counter: expect.objectContaining({
				amount: expect.objectContaining({ value: '183.366931', simulated: true })
			}),
			party: expect.objectContaining({
				role: 'Via',
				identity: { name: 'AugustusV6', kind: 'ContractName', basis: 'Claim' }
			}),
			counterMin: expect.objectContaining({
				name: 'toAmount',
				unitAssumed: true,
				basis: 'Inference',
				amount: expect.objectContaining({ value: '0.000001' })
			}),
			counterQuoted: expect.objectContaining({ name: 'quotedAmount', unitAssumed: true }),
			count: 1
		});
		// The signer's own rows, never a hop's.
		for (const id of [...swap.cites, ...swap.counterCites!]) {
			expect(items.find((i) => i.id === id)!.text).toContain('(the signer)');
		}
		expect(label(items, swap.counterMin!.cites)[0]).toMatch(/^Minimum the call accepts/);
		expect(label(items, swap.counterQuoted!.cites)[0]).toMatch(/^Quoted in the call/);
		expect(swap.notes!.map((n) => [n.title, n.about, label(items, n.cites)])).toEqual([
			['Proxy readings disagree', 'contract', ['Proxy readings disagree']],
			[
				'Accepts less than this run returned',
				'item',
				['Heuristic: Accepts less than this run returned']
			]
		]);
	});

	it('reads grouped items: their count and members, the grant rows of their own asset', () => {
		const items = evidenceOf(SEAPORT_LISTING);
		const { points, gaps } = gistOf(SEAPORT_LISTING, items);
		const grouped = points.find((p) => p.count! > 1)!;
		expect(grouped).toMatchObject({ kind: 'Order', count: 25 });
		expect(grouped.members).toHaveLength(25);
		expect(grouped.cites.length).toBeLessThanOrEqual(4);
		expect(label(items, grouped.cites)).toContain('What it lets someone do');
		expect(grouped.notes!.map((n) => n.about)).toEqual(['item', 'item', 'item']);
		expect(gaps.map((g) => g.title)).toEqual(['What comes back for each item given']);
	});

	it('ties a gap to the item stating it', () => {
		const items = evidenceOf(USEROP_REFUSED);
		const { gaps } = gistOf(USEROP_REFUSED, items);
		expect(gaps.map((g) => [g.title, label(items, g.cites)])).toEqual([
			['Validation', ['Validation']]
		]);
	});
});

describe('briefOf tolerates what the core adds later', () => {
	it('keeps unknown condition, slot and id kinds by name, and never throws', () => {
		const view = report({
			kind: 'Classified',
			value: {
				brief: {
					lead: {
						id: { kind: 'SomethingNew' },
						slots: [{ kind: 'Position', role: { kind: 'Lender' }, text: 'x' }],
						conditions: [{ kind: 'OnlyIfItBecomesEffective' }],
						sources: [],
						generic: false,
						restates_lead: false
					},
					also: [],
					watch: [],
					unknown: [],
					when: { kind: 'OnInclusion' },
					conditions: [{ kind: 'BrandNew', near: true }]
				}
			}
		} as never);
		const b = briefOf(view)!;
		expect(b.lead?.id).toBe('SomethingNew');
		expect(b.lead?.conditions).toEqual(['OnlyIfItBecomesEffective']);
		expect(b.lead?.slots[0]).toMatchObject({ kind: 'Position', role: 'Lender', value: 'x' });
		expect(b.conditions).toEqual(['BrandNew']);
	});
});

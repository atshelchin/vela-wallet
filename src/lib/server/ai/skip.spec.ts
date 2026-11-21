// The overview as what the screen already says: the deterministic skip, the review's
// consistency with what/now/later, and each cite's layer. On the offline core's reports.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { cardItemIds, evidenceOf, layerOfItem, overviewOf } from '#lib/explain/evidence.ts';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import * as R from '#lib/explain/fixtures/requests.ts';
import { review } from '#lib/explain/validate.ts';
import { explainWith } from './index.ts';
import { briefFromOverview, reviewContextOf } from './prompt.ts';
import type { ChatProvider } from './provider.ts';
import { skipOf } from './skip.ts';

/** The recorded claim's report, without its recorded source context. */
const claimView = () => {
	const { source: _source, ...view } = JSON.parse(
		readFileSync(new URL('./fixtures/claim-nothing-to-claim.json', import.meta.url), 'utf8')
	);
	void _source;
	return view;
};

const never: ChatProvider = {
	name: 'never',
	chat: () => Promise.reject(new Error('no model may be asked'))
};

describe('the deterministic skip', () => {
	it('asks no model for a sign-in the overview says in full: nothing_to_add, zero cost', async () => {
		const view = await inspectOffline(R.SIWE);
		expect(skipOf(view, evidenceOf(view), overviewOf(view))).not.toBeNull();
		const { explanation, usage } = await explainWith(never, view, 'en', {
			writerModel: 'w',
			verifierModel: 'v'
		});
		expect(explanation.lines).toEqual([]);
		expect(explanation.skipped).toBeTruthy();
		expect(usage).toMatchObject({ outcome: 'nothing_to_add', calls: [], costUsd: 0 });
	});

	it('asks the model about a failing call to a function the core has no reading for, though the overview is complete', () => {
		// Recorded (mainnet, block 26463423): MerkleDistributor.claim reverting with NothingToClaim.
		const view = claimView();
		const recorded = overviewOf(view)!;
		expect(recorded).toMatchObject({ what: { id: 'CallFunction' }, now: { id: 'Reverts' } });
		// Asked even when the overview is complete.
		const o = { ...recorded, complete: true };
		const items = evidenceOf(view);
		expect(skipOf(view, items, o)).toBeNull();
		// And so is handing power over (code run as the account), complete or not.
		expect(
			skipOf(view, items, {
				...o,
				what: { ...o.what!, id: 'RunCodeAs' },
				now: { ...o.now!, id: 'WhenExecuted' }
			})
		).toBeNull();
		// A complete overview of a plain call that succeeds is skipped.
		expect(
			skipOf(view, items, {
				...o,
				what: { ...o.what!, id: 'SendAsset' },
				now: { ...o.now!, id: 'RunSucceeds' }
			})
		).not.toBeNull();
	});

	it('asks the model for a grant: it has a consequence later', async () => {
		const view = await inspectOffline(R.UNLIMITED_APPROVE);
		expect(skipOf(view, evidenceOf(view), overviewOf(view))).toBeNull();
	});
});

describe('the overview as what the screen already says', () => {
	it('holds the lines to now: an off-chain signature does not happen at once', async () => {
		const view = await inspectOffline(R.PERMIT2_ORDER);
		const o = overviewOf(view)!;
		expect(o.what).not.toBeNull();
		const brief = briefFromOverview(o)!;
		const items = evidenceOf(view);
		const context = reviewContextOf([], [], items, brief);
		if (o.now?.id === 'OffChainSignature') {
			const rules = review(
				{ lines: [{ text: 'It takes effect immediately.', cites: [items[0].id] }] },
				items,
				'en',
				context
			).violations.map((v) => v.rule);
			expect(rules).toContain('brief_contradicted');
		}
	});

	it('puts each cited item in its layer, by the layer rows where one matches', async () => {
		const view = await inspectOffline(R.UNLIMITED_APPROVE);
		const o = overviewOf(view)!;
		expect(o.rows.length).toBeGreaterThan(5);
		const items = evidenceOf(view);
		const to = items.find((i) => i.section === 'Request' && i.label === 'To')!;
		expect(layerOfItem(to, o.rows).layer).toBe('facts');
		const sim = items.find((i) => i.basis === 'Simulated');
		if (sim) expect(layerOfItem(sim, o.rows).layer).toBe('simulation');
	});
});

describe('novelty by cites', () => {
	it("knows what the card rests on: the call, its arguments, the run's outcome", () => {
		const view = claimView();
		const items = evidenceOf(view);
		const card = cardItemIds(view, items);
		const label = (id: string) => items.find((i) => i.id === id)?.label;
		const on = [...card].map(label);
		expect(on).toEqual(expect.arrayContaining(['To', 'Outcome', 'Function', 'account (address)']));
		// What the card does not rest on stays citable as new: the profile, the source's ranges.
		expect(items.filter((i) => i.label === 'Card: age').every((i) => !card.has(i.id))).toBe(true);
	});
});

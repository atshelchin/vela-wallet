// The overview as what the screen already says: the deterministic skip, the review's
// consistency with what/now/later, and each cite's layer. On the offline core's reports.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { cardItemIds, evidenceOf, layerOfItem, overviewOf } from '#lib/explain/evidence.ts';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import * as R from '#lib/explain/fixtures/requests.ts';
import { review } from '#lib/explain/validate.ts';
import { explainWith } from './index.ts';
import { briefFromOverview, reviewContextOf } from './prompt.ts';
import type { ChatProvider } from './provider.ts';
import { certainSkipOf, SIGN_IN_NO_CODE, SIGN_IN_SAID, skipKindOf, skipOf } from './skip.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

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
	it('asks no model for a sign-in: nothing_to_add, zero cost', async () => {
		const view = await inspectOffline(R.SIWE);
		// However the core reads it (SignIn, or a message to sign), nothing for the AI to read.
		expect(certainSkipOf(view)).not.toBeNull();
		const { explanation, usage } = await explainWith(never, view, 'en', {
			writerModel: 'w',
			verifierModel: 'v'
		});
		expect(explanation.lines).toEqual([]);
		expect(explanation.skipped).toBeTruthy();
		expect(usage).toMatchObject({ outcome: 'nothing_to_add', calls: [], costUsd: 0 });
	});

	it('says a sign-in has no contract code to read, whatever findings the overview carries', async () => {
		const view = await inspectOffline(R.SIWE);
		const items = evidenceOf(view);
		const o = overviewOf(view)!;
		const clean = items.filter((i) => i.group !== 'risk');
		const risky = [
			...clean,
			{
				id: 'E999',
				group: 'risk' as const,
				section: 'Message',
				label: 'URI on another host',
				text: 'The message names https://evil.example, not the requesting site.',
				basis: 'Verified' as const,
				basisDetail: ''
			}
		];
		// The sign-in answers set here: the rule under test, not the core's reading of the fixture.
		const quiet = {
			...o,
			what: { ...o.what!, id: 'SignIn', point: null },
			now: { ...(o.now ?? o.what!), id: 'OffChainSignature', point: null },
			later: null,
			rows: o.rows.map((r) => ({ ...r, notable: false }))
		};
		// No contract code: that is the reason, said so, findings or not (never a list of kinds).
		expect(skipOf(view, clean, quiet)).toBe(SIGN_IN_NO_CODE);
		expect(skipOf(view, risky, quiet)).toBe(SIGN_IN_NO_CODE);
		expect(
			skipOf(view, clean, { ...quiet, rows: [...quiet.rows, { ...quiet.rows[0], notable: true }] })
		).toBe(SIGN_IN_NO_CODE);
		expect(skipKindOf(SIGN_IN_NO_CODE)).toBe('no_code');
		// A recording's older reason still reads.
		expect(skipKindOf(SIGN_IN_SAID)).toBe('said');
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
		// A complete overview of a call the card reads (SendAsset) is still asked when the called
		// function's source can be read and it is no token's standard function (widened: claim()).
		const sendLike = {
			...o,
			what: { ...o.what!, id: 'SendAsset' },
			now: { ...o.now!, id: 'RunSucceeds' }
		};
		expect(skipOf(view, items, sendLike)).toBeNull();
		// Without that source (no channel has it), it is skipped: the card says it all.
		const unread = structuredClone(view);
		for (const c of unread.result.value.contracts) if (c.card) c.card.source = { kind: 'NotFound' };
		expect(skipOf(unread, items, sendLike)).toBe('the core marks the overview complete');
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

describe('the skip decided from the report alone (the browser asks no server for it)', () => {
	const DIR = new URL('../../ui/showcase/snapshots/', import.meta.url);
	const snapshots = readdirSync(DIR)
		.filter((f) => f.endsWith('.json'))
		.map((f) => JSON.parse(readFileSync(new URL(f, DIR), 'utf8')) as { id: string; report: never });

	it("says nothing to add for Kevin Rose's order, and asks for Lido, Aave and the OKX swap", () => {
		const of = (id: string) => certainSkipOf(snapshots.find((s) => s.id === id)!.report);
		// A descriptor's title is its publisher's claim: the source may say more (T1), so asked.
		expect(of('lido-stake')).toBeNull();
		expect(of('aave-borrow')).toBeNull();
		// An order the core models: the card says it (no list of kinds the AI explains).
		expect(of('kevin-rose-seaport-2023')).toMatchObject({ kind: 'said' });
		// The showcase's sign-in: skipped for want of code to read.
		expect(of('siwe')).toMatchObject({ why: SIGN_IN_NO_CODE, reason: 'no_topic', kind: 'no_code' });
		expect(of('okx-swap-fails')).toBeNull();
		expect(of('utb-swap-fails')).toBeNull();
	});

	it('is exactly what the server answers, for every showcase snapshot: no model, no fetch', async () => {
		expect(snapshots.length).toBeGreaterThanOrEqual(22);
		const fetches: string[] = [];
		const sourceFetch = (async (url: string | URL | Request) => {
			fetches.push(String(url));
			throw new Error('no source may be fetched for a certain skip');
		}) as typeof fetch;
		for (const snap of snapshots) {
			const certain = certainSkipOf(snap.report);
			if (!certain) continue;
			const { explanation, usage } = await explainWith(never, snap.report, 'zh', {
				writerModel: 'w',
				verifierModel: 'v',
				sourceFetch
			});
			expect(explanation, snap.id).toMatchObject({ lines: [], skipped: certain.why });
			expect(usage, snap.id).toMatchObject({
				outcome: 'nothing_to_add',
				reason: certain.reason,
				calls: [],
				costUsd: 0
			});
		}
		expect(fetches).toEqual([]);
	});

	it('is never certain for a report it cannot read', () => {
		expect(certainSkipOf({ result: { kind: 'Failed', value: {} } } as never)).toBeNull();
		expect(certainSkipOf(null as never)).toBeNull();
	});
});

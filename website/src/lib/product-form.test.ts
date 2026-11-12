import { expect, test } from 'vitest';
import { draftIssues, draftPlans, newPlan, type ProductDraft } from './product-form';
import type { ChainInfo } from './api';
const chains = [{ chainId: 'eip155:31337', memberships: true, creditPacks: true }] as ChainInfo[];
const form = (): ProductDraft => ({
	name: 'My app',
	payTo: `0x${'11'.repeat(20)}`,
	chains: ['eip155:31337'],
	plans: [
		{ ...newPlan(), name: 'Basic', price: '5' },
		{ ...newPlan(2), name: 'Pro', price: '10' },
		{ ...newPlan(), name: 'Credits', type: 'credits', price: '1', credits: '1000' }
	]
});
test('subscription levels and pack amounts build distinct contract fields', () => {
	const draft = form();
	expect(draftIssues(draft, chains)).toEqual([]);
	expect(draftPlans(draft).map((p) => [p.tier, p.credits, p.period])).toEqual([
		[1, 0n, 2592000],
		[2, 0n, 2592000],
		[0, 1000n, 0]
	]);
});
test('custom keys resolve ambiguous names without changing display names', () => {
	const draft = form();
	draft.plans[0].name = '入门';
	draft.plans[1].name = '高级';
	expect(draftIssues(draft, chains).some((e) => e.startsWith('Plan keys'))).toBe(true);
	draft.plans[0].key = 'basic';
	draft.plans[1].key = 'pro';
	expect(draftIssues(draft, chains)).toEqual([]);
});
test('lifetime mixing and invalid credit values are rejected before the wallet', () => {
	const draft = form();
	draft.plans[1].type = 'lifetime';
	draft.plans[2].credits = '-1';
	expect(draftIssues(draft, chains)).toEqual(
		expect.arrayContaining([
			expect.stringContaining('Lifetime access'),
			expect.stringContaining('positive whole number')
		])
	);
});

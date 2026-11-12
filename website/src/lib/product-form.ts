import { planIdOf, parseUsd } from './format';
import { planKey } from './dashboard';
import type { ChainInfo } from './api';

export interface DraftPlan {
	name: string;
	key: string;
	price: string;
	type: 'subscription' | 'credits' | 'lifetime';
	period: number;
	tier: number;
	credits: string;
}
export interface ProductDraft {
	name: string;
	payTo: string;
	plans: DraftPlan[];
	chains: string[];
}
export function newPlan(tier = 1): DraftPlan {
	return {
		name: '',
		key: '',
		price: '',
		type: 'subscription',
		period: 30 * 86400,
		tier,
		credits: '1000'
	};
}
export const draftKey = (plan: DraftPlan) => plan.key.trim() || planKey(plan.name);
export const membershipDraft = (form: ProductDraft, chains: ChainInfo[]) =>
	form.plans.some((p) => p.type === 'subscription') &&
	form.chains.length > 0 &&
	form.chains.every((id) => chains.find((c) => c.chainId === id)?.memberships);
export function draftPlans(form: ProductDraft) {
	return form.plans.map((p) => ({
		key: draftKey(p),
		name: p.name.trim(),
		price: parseUsd(p.price),
		period: p.type === 'subscription' ? Number(p.period) : 0,
		credits: p.type === 'credits' && /^\d{1,29}$/.test(p.credits) ? BigInt(p.credits) : 0n,
		tier: p.type === 'subscription' ? Number(p.tier) : 0
	}));
}
export function draftIssues(form: ProductDraft, chains: ChainInfo[]): string[] {
	const errors: string[] = [];
	const bytes = (s: string) => new TextEncoder().encode(s).length;
	const plans = draftPlans(form);
	if (!form.name.trim() || bytes(form.name.trim()) > 64)
		errors.push('Enter a product name of 1–64 bytes.');
	if (!/^0x[0-9a-fA-F]{40}$/.test(form.payTo) || /^0x0{40}$/.test(form.payTo))
		errors.push('Enter a valid payout address.');
	if (!plans.length || plans.length > 32) errors.push('Add between 1 and 32 plans.');
	for (const [i, p] of plans.entries()) {
		const label = p.name || `Plan ${i + 1}`;
		if (!p.name || bytes(p.name) > 64) errors.push(`${label}: enter a name of 1–64 bytes.`);
		if (!/^[a-zA-Z0-9_-]{1,64}$/.test(p.key))
			errors.push(`${label}: use letters, numbers, hyphens or underscores for the plan key.`);
		if (p.price === null || p.price < 100_000n || p.price >= 2n ** 96n)
			errors.push(`${label}: enter a price of at least $0.10, within the supported range.`);
		if (form.plans[i].type === 'credits' && (p.credits <= 0n || p.credits >= 2n ** 96n))
			errors.push(`${label}: enter a positive whole number of credits.`);
		if (
			form.plans[i].type === 'subscription' &&
			(!Number.isInteger(p.period) || p.period <= 0 || p.period > 4294967295)
		)
			errors.push(`${label}: choose a billing period.`);
		if (
			membershipDraft(form, chains) &&
			form.plans[i].type === 'subscription' &&
			(!Number.isInteger(p.tier) || p.tier < 1 || p.tier > 4294967295)
		)
			errors.push(`${label}: upgrade level must be a positive whole number.`);
	}
	if (new Set(plans.map((p) => planIdOf(p.key).toLowerCase())).size !== plans.length)
		errors.push(
			'Plan keys must be unique. Change a name or set a custom key in Developer settings.'
		);
	if (!form.chains.length) errors.push('Select a network before creating your product.');
	if (form.chains.some((id) => !chains.some((c) => c.chainId === id)))
		errors.push('The selected network is unavailable. Reload networks.');
	if (
		plans.some((p) => p.credits > 0n) &&
		form.chains.some((id) => !chains.find((c) => c.chainId === id)?.creditPacks)
	)
		errors.push(
			'This deployment does not support credit packs. Choose a deployment with the updated contract.'
		);
	if (membershipDraft(form, chains) && form.plans.some((p) => p.type === 'lifetime'))
		errors.push('Lifetime access needs a separate product from recurring membership plans.');
	return errors;
}

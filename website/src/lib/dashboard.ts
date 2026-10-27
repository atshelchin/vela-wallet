// The developer dashboard's data, read straight from Sub3Checkout on every chain the developer enabled.

import { encodeFunctionData, keccak256, toBytes, type Address, type Hex } from 'viem';
import { liveChains, type ChainInfo } from './api';
import { reader, sub3Abi } from './contract';

export interface Stats {
	revenue: bigint;
	fees: bigint;
	payments: number;
	subscribers: number;
}

export interface PlanOnChain {
	planId: Hex;
	price: bigint;
	period: number;
	active: boolean;
	name: string;
	stats: Stats;
}

export interface ChainProduct {
	chain: ChainInfo;
	owner: Address;
	payTo: Address;
	name: string;
	creator: Address;
	salt: Hex;
	plans: PlanOnChain[];
	stats: Stats;
}

export interface ProductSummary {
	productId: Hex;
	name: string;
	chains: ChainProduct[];
	totals: Stats;
}

export interface PaymentRow {
	chain: ChainInfo;
	planId: Hex;
	payer: Address;
	beneficiary: Address;
	amount: bigint;
	fee: bigint;
	periods: number;
	paidAt: number;
}

const ZERO: Stats = { revenue: 0n, fees: 0n, payments: 0, subscribers: 0 };

function stats(raw: { revenue: bigint; fees: bigint; payments: number; subscribers: number }): Stats {
	return { revenue: raw.revenue, fees: raw.fees, payments: Number(raw.payments), subscribers: Number(raw.subscribers) };
}

function add(a: Stats, b: Stats): Stats {
	return {
		revenue: a.revenue + b.revenue,
		fees: a.fees + b.fees,
		payments: a.payments + b.payments,
		subscribers: a.subscribers + b.subscribers
	};
}

async function productOn(chain: ChainInfo, productId: Hex): Promise<ChainProduct | null> {
	const client = reader(chain);
	const address = chain.contract!;
	const [product, ids, productStats] = await Promise.all([
		client.readContract({ address, abi: sub3Abi, functionName: 'getProduct', args: [productId] }),
		client.readContract({ address, abi: sub3Abi, functionName: 'planIdsOf', args: [productId] }),
		client.readContract({ address, abi: sub3Abi, functionName: 'productStats', args: [productId] })
	]);
	const [owner, , payTo, name, creator, salt] = product;
	if (owner === '0x0000000000000000000000000000000000000000') return null;
	const plans = await Promise.all(
		ids.map(async (planId) => {
			const [plan, planStats] = await Promise.all([
				client.readContract({ address, abi: sub3Abi, functionName: 'getPlan', args: [productId, planId] }),
				client.readContract({ address, abi: sub3Abi, functionName: 'planStats', args: [productId, planId] })
			]);
			const [price, period, active, planName] = plan;
			return { planId, price, period: Number(period), active, name: planName, stats: stats(planStats) };
		})
	);
	return { chain, owner, payTo, name, creator, salt, plans, stats: stats(productStats) };
}

/** Every product `owner` owns, on every chain, with its statistics. */
export async function loadProducts(owner: Address): Promise<ProductSummary[]> {
	const chains = await liveChains();
	const ids = new Set<Hex>();
	await Promise.all(
		chains.map(async (chain) => {
			const [page] = await reader(chain)
				.readContract({ address: chain.contract!, abi: sub3Abi, functionName: 'productsOf', args: [owner, 0n, 200n] })
				.catch(() => [[] as readonly Hex[], 0n] as const);
			for (const id of page) ids.add(id);
		})
	);
	// A product owned here may be registered (by its creator) on chains where `owner` does not own it yet: read all.
	const summaries = await Promise.all(
		[...ids].map(async (productId) => {
			const found = (await Promise.all(chains.map((c) => productOn(c, productId).catch(() => null)))).filter(
				(p): p is ChainProduct => p !== null
			);
			const totals = found.reduce((sum, p) => add(sum, p.stats), ZERO);
			return { productId, name: found[0]?.name ?? '', chains: found, totals };
		})
	);
	return summaries.filter((s) => s.chains.length > 0);
}

/** The latest payments of a product on all its chains, newest first. */
export async function loadPayments(product: ProductSummary, perChain = 25): Promise<PaymentRow[]> {
	const rows = await Promise.all(
		product.chains.map(async (cp) => {
			const client = reader(cp.chain);
			const address = cp.chain.contract!;
			const [, total] = await client.readContract({
				address,
				abi: sub3Abi,
				functionName: 'payments',
				args: [product.productId, 0n, 0n]
			});
			const offset = total > BigInt(perChain) ? total - BigInt(perChain) : 0n;
			const [page] = await client.readContract({
				address,
				abi: sub3Abi,
				functionName: 'payments',
				args: [product.productId, offset, BigInt(perChain)]
			});
			return page.map((p) => ({
				chain: cp.chain,
				planId: p.planId,
				payer: p.payer,
				beneficiary: p.beneficiary,
				amount: p.amount,
				fee: p.fee,
				periods: Number(p.periods),
				paidAt: Number(p.paidAt)
			}));
		})
	);
	return rows.flat().sort((a, b) => b.paidAt - a.paidAt);
}

/** A plan's key in links and prompts: its name as a slug. Its id is keccak256 of the key. */
export function planKey(name: string): string {
	return (
		name
			.toLowerCase()
			.normalize('NFKD')
			.replace(/[^a-z0-9]+/g, '-')
			.replace(/^-+|-+$/g, '')
			.slice(0, 32) || 'plan'
	);
}

/** The key that a plan id was made from, if it was made from its name; otherwise the id itself. */
export function keyOf(plan: { planId: Hex; name: string }): string {
	const key = planKey(plan.name);
	return keccak256(toBytes(key)) === plan.planId ? key : plan.planId;
}

export function createProductData(salt: Hex, payTo: Address, name: string, plans: { key: string; price: bigint; period: number; name: string }[]): Hex {
	return encodeFunctionData({
		abi: sub3Abi,
		functionName: 'createProduct',
		args: [
			salt,
			payTo,
			name,
			plans.map((p) => ({ planId: keccak256(toBytes(p.key)), price: p.price, period: p.period, name: p.name }))
		]
	});
}

export function setPlanData(productId: Hex, plan: { planId: Hex; price: bigint; period: number; active: boolean; name: string }): Hex {
	return encodeFunctionData({
		abi: sub3Abi,
		functionName: 'setPlan',
		args: [productId, plan.planId, plan.price, plan.period, plan.active, plan.name]
	});
}

export function setProductData(productId: Hex, payTo: Address, name: string): Hex {
	return encodeFunctionData({ abi: sub3Abi, functionName: 'setProduct', args: [productId, payTo, name] });
}

/** The prompt a developer gives their agent. */
export function promptFor(product: ProductSummary, describe: (plan: PlanOnChain) => string): string {
	const plans = product.chains[0]?.plans.filter((p) => p.active) ?? [];
	return [
		'Add sub3 wallet login and paid subscriptions to this project.',
		`Read and follow ${location.origin}/llms.txt.`,
		`Product: ${product.productId}`,
		`Plans: ${plans.map((p) => `${keyOf(p)} (${describe(p)})`).join(', ')}`,
		`Lock behind "${plans[0] ? keyOf(plans[0]) : 'pro'}": <describe what only paying users get>`
	].join('\n');
}

const DAY = 86_400;

/** The periods the dashboard offers. */
export const PERIOD_CHOICES: [number, string][] = [
	[7 * DAY, 'Weekly'],
	[30 * DAY, 'Monthly (30 days)'],
	[90 * DAY, 'Every 3 months'],
	[365 * DAY, 'Yearly (365 days)'],
	[0, 'One-time (lifetime)']
];

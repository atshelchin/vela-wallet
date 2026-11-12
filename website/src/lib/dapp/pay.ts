// Paying for a plan from the hosted checkout: which chains offer it, the payer's balances there, and the payment.
//
// The price and payee always come from the chain, never from the link that opened the checkout. subscribe() is
// sent with the terms shown to the user (expectedPrice, expectedPeriod), so it fails if the owner changed them.
// Approvals are for the exact amount. A retry reuses the order id, which can succeed only once on chain.

import { encodeFunctionData, toHex, type Address, type Hex } from 'viem';
import { liveChains, product, type ChainInfo, type PlanInfo, type ProductOnChain } from '../api';
import { erc20Abi, planIdOf, quote, reader, sub3Abi } from '../contract';
import { chainIdOf } from '../walletpair/networks/evm';
import { OUTCOME_UNKNOWN } from '../walletpair/wallet';
import { WalletRequestError, type WalletLink } from './link';

export interface Offer {
	chain: ChainInfo;
	product: ProductOnChain;
	plan: PlanInfo;
}

/** Every chain where the product is registered and the plan is on sale. */
export async function offers(productId: string, plan: string): Promise<Offer[]> {
	const planId = planIdOf(plan).toLowerCase();
	const [all, found] = await Promise.all([liveChains(), product(productId)]);
	const list: Offer[] = [];
	for (const chain of all) {
		const entry = found.chains[chain.chainId];
		if (!entry || 'error' in entry) continue;
		const p = entry.plans.find((x) => x.planId.toLowerCase() === planId);
		if (p) list.push({ chain, product: entry, plan: p });
	}
	return list;
}

export async function balanceOn(offer: Offer, user: Address): Promise<bigint> {
	return reader(offer.chain).readContract({
		address: offer.chain.token,
		abi: erc20Abi,
		functionName: 'balanceOf',
		args: [user]
	});
}

export type Step = 'switching' | 'approving' | 'paying' | 'confirming';

export interface PayOptions {
	productId: Hex;
	periods: number;
	beneficiary: Address;
	notBefore: bigint;
	orderId: Hex;
	upgradeRevision?: bigint;
	onstep(step: Step): void;
}

const ATOMIC_STATES = new Set(['supported', 'ready']);

/** Moves the wallet to `chain`, adding the chain to the wallet first if it does not know it (EIP-3085). */
export async function ensureChain(link: WalletLink, chain: ChainInfo): Promise<void> {
	if (link.chain === chain.chainId) return;
	const urls = chain.addEthereumChain?.rpcUrls;
	if (
		link.kind === 'phone' &&
		Array.isArray(urls) &&
		urls.some((value) => {
			try {
				const u = new URL(String(value));
				return ['localhost', '127.0.0.1', '[::1]'].includes(u.hostname);
			} catch {
				return false;
			}
		})
	)
		throw new Error(
			'Local Anvil runs on this computer and cannot be reached from your phone. Choose “Local test wallet” on this page to test without a phone.'
		);

	const chainId = chainIdOf(chain.chainId);
	try {
		await link.request('wallet_switchEthereumChain', [{ chainId }]);
	} catch (error) {
		if (!(error instanceof WalletRequestError) || error.code !== 4902 || !chain.addEthereumChain)
			throw error;
		await link.request('wallet_addEthereumChain', [chain.addEthereumChain]);
		if (link.chain !== chain.chainId)
			await link.request('wallet_switchEthereumChain', [{ chainId }]);
	}
	if (link.chain !== chain.chainId)
		throw new Error(`Switch your wallet to ${chain.name} and try again.`);
}

export async function waitForReceipt(chain: ChainInfo, hash: Hex): Promise<void> {
	const receipt = await reader(chain).waitForTransactionReceipt({
		hash,
		pollingInterval: 1_500,
		timeout: 180_000
	});
	if (receipt.status !== 'success') throw new Error('The transaction failed on chain.');
}

/** Sends one transaction to `to` on `chain` from the wallet, after simulating it, and waits for it. */
export async function send(
	link: WalletLink,
	chain: ChainInfo,
	to: Address,
	data: Hex
): Promise<Hex> {
	await ensureChain(link, chain);
	const from = link.accounts[0] as Address;
	await reader(chain).call({ account: from, to, data });
	const hash = (await link.request('eth_sendTransaction', [
		{ from, to, data, chainId: chainIdOf(chain.chainId) }
	])) as Hex;
	await waitForReceipt(chain, hash);
	return hash;
}

/** Pays and returns the transaction hash of the subscription. */
export async function pay(link: WalletLink, offer: Offer, options: PayOptions): Promise<Hex> {
	const { chain, plan } = offer;
	const user = link.accounts[0] as Address;
	const contract = chain.contract!;
	const price = BigInt(plan.priceUnits);
	const { total } = quote(price, options.periods);
	// A receipt/status read may have failed after a successful payment. Recover the same order before paying again.
	if (
		await reader(chain).readContract({
			address: contract,
			abi: sub3Abi,
			functionName: 'orderUsed',
			args: [user, options.orderId]
		})
	) {
		throw new PaidElsewhere();
	}

	// The product page may be a few seconds old (cached): read the terms from the chain before asking the wallet, so
	// that a price changed meanwhile is shown, not paid.
	const [livePrice, livePeriod, liveActive] = await reader(chain).readContract({
		address: chain.contract!,
		abi: sub3Abi,
		functionName: 'getPlan',
		args: [options.productId, plan.planId]
	});
	if (!liveActive) throw new Error('PlanInactive');
	if (livePrice !== price || livePeriod !== plan.period) throw new Error('TermsChanged');
	const credits = BigInt(plan.creditsPerPack ?? '0');
	if (credits > 0n) {
		const liveCredits = await reader(chain).readContract({
			address: contract,
			abi: sub3Abi,
			functionName: 'creditsPerPack',
			args: [options.productId, plan.planId]
		});
		if (liveCredits !== credits) throw new Error('TermsChanged');
	}

	options.onstep('switching');
	await ensureChain(link, chain);

	const approveData = encodeFunctionData({
		abi: erc20Abi,
		functionName: 'approve',
		args: [contract, total]
	});
	const subscribeArgs = [
		options.productId,
		plan.planId,
		options.periods,
		options.beneficiary,
		price,
		plan.period,
		options.notBefore,
		options.orderId
	] as const;
	const subscribeData =
		credits > 0n
			? encodeFunctionData({
					abi: sub3Abi,
					functionName: 'buyCredits',
					args: [
						options.productId,
						plan.planId,
						options.periods,
						options.beneficiary,
						price,
						credits,
						options.orderId
					]
				})
			: options.upgradeRevision !== undefined
				? encodeFunctionData({
						abi: sub3Abi,
						functionName: 'upgrade',
						args: [
							options.productId,
							plan.planId,
							options.upgradeRevision,
							price,
							plan.period,
							plan.tier ?? 0,
							options.orderId
						]
					})
				: encodeFunctionData({ abi: sub3Abi, functionName: 'subscribe', args: subscribeArgs });
	const hexChain = chainIdOf(chain.chainId);

	try {
		// One confirmation for both calls, when the wallet can do it atomically (EIP-5792).
		if (await canBatch(link, user, hexChain)) {
			options.onstep('paying');
			const { id } = (await link.request('wallet_sendCalls', [
				{
					version: '2.0.0',
					chainId: hexChain,
					from: user,
					atomicRequired: true,
					calls: [
						{ to: chain.token, data: approveData },
						{ to: contract, data: subscribeData }
					]
				}
			])) as { id: string };
			options.onstep('confirming');
			return await waitForCalls(link, id);
		}

		const allowance = await reader(chain).readContract({
			address: chain.token,
			abi: erc20Abi,
			functionName: 'allowance',
			args: [user, contract]
		});
		if (allowance < total) {
			options.onstep('approving');
			const hash = (await link.request('eth_sendTransaction', [
				{ from: user, to: chain.token, data: approveData, chainId: hexChain }
			])) as Hex;
			await waitForReceipt(chain, hash);
		}

		// Fails here, before the wallet asks, if anything is wrong (terms changed, balance, inactive plan).
		await reader(chain).call({ account: user, to: contract, data: subscribeData });
		options.onstep('paying');
		const hash = (await link.request('eth_sendTransaction', [
			{ from: user, to: contract, data: subscribeData, chainId: hexChain }
		])) as Hex;
		options.onstep('confirming');
		await waitForReceipt(chain, hash);
		return hash;
	} catch (error) {
		// The wallet may have acted before its answer was lost (wallet.ts, beginEffect): the order id tells.
		if (error instanceof WalletRequestError && error.message === OUTCOME_UNKNOWN) {
			const used = await reader(chain).readContract({
				address: contract,
				abi: sub3Abi,
				functionName: 'orderUsed',
				args: [user, options.orderId]
			});
			if (used) throw new PaidElsewhere();
		}
		throw error;
	}
}

/** The payment went through, but its transaction hash was lost on the way back. */
export class PaidElsewhere extends Error {
	constructor() {
		super('The payment went through.');
	}
}

async function canBatch(link: WalletLink, user: Address, hexChain: string): Promise<boolean> {
	try {
		const capabilities = (await link.request('wallet_getCapabilities', [
			user,
			[hexChain]
		])) as Record<string, { atomic?: { status?: string } }>;
		return ATOMIC_STATES.has(capabilities?.[hexChain]?.atomic?.status ?? '');
	} catch {
		return false;
	}
}

async function waitForCalls(link: WalletLink, id: string): Promise<Hex> {
	for (let i = 0; i < 120; i++) {
		const status = (await link.request('wallet_getCallsStatus', [id])) as {
			status: number;
			receipts?: { transactionHash: Hex; status: string }[];
		};
		if (status.status === 200) {
			const receipts = status.receipts ?? [];
			const last = receipts[receipts.length - 1];
			if (!last) throw new Error('The wallet did not report the transaction.');
			return last.transactionHash;
		}
		if (status.status >= 400) throw new Error('The payment failed.');
		await new Promise((r) => setTimeout(r, 1_500));
	}
	throw new Error('Timed out waiting for the payment.');
}

/** A pending order in this tab, including after reload. */
export function existingOrderId(key: string): Hex | undefined {
	try {
		const existing = sessionStorage.getItem(`sub3.order.${key}`);
		if (existing && /^0x[0-9a-fA-F]{64}$/.test(existing)) return existing as Hex;
	} catch {
		// no session storage
	}
	return undefined;
}

/** The order id of a payment, kept for retries of the same checkout in this tab. */
export function orderIdFor(key: string): Hex {
	const existing = existingOrderId(key);
	if (existing) return existing;
	const bytes = crypto.getRandomValues(new Uint8Array(32));
	const id = toHex(bytes);
	try {
		sessionStorage.setItem(`sub3.order.${key}`, id);
	} catch {
		// no session storage
	}
	return id;
}

export function forgetOrderId(key: string): void {
	try {
		sessionStorage.removeItem(`sub3.order.${key}`);
	} catch {
		// no session storage
	}
}

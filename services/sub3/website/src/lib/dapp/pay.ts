// Sending transactions from the user's wallet: moving it to the network, approving the exact amount, and paying.
//
// A payment carries a payer-chosen order id that can succeed only once on chain, so a retry reuses it (kept in
// sessionStorage under sub3.order.v2.<key>, INTERFACES.md §7) and cannot charge twice.

import type { Address, Hex } from 'viem';
import { caip2, type Network } from '../api';
import { allowance, approveData, orderOf, reader } from '../contract';
import { t } from '../i18n/index';
import { chainIdOf } from '../walletpair/networks/evm';
import { OUTCOME_UNKNOWN } from '../walletpair/wallet';
import { WalletRequestError, type WalletLink } from './link';

export type Step = 'switching' | 'approving' | 'paying' | 'confirming';

const ATOMIC_STATES = new Set(['supported', 'ready']);

/** Moves the wallet to the network, adding it to the wallet first if it does not know it (EIP-3085). */
export async function ensureChain(
	link: WalletLink,
	network: Pick<Network, 'chainId' | 'name'> & {
		addEthereumChain?: Record<string, unknown> | null;
	}
): Promise<void> {
	const target = caip2(network);
	if (link.chain === target) return;
	const urls = network.addEthereumChain?.rpcUrls;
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

	const chainId = chainIdOf(target);
	const add = network.addEthereumChain;
	try {
		await link.request('wallet_switchEthereumChain', [{ chainId }]);
	} catch (error) {
		// Wallets say "I do not know this network" in many ways: 4902 (EIP-3326), MetaMask Mobile's -32603 with the
		// 4902 inside, 4200, -32000 or a message alone. So every failed switch that is not the person's "no" adds the
		// network (EIP-3085), then switches; a wallet that knew it already just switches.
		if (!add || !mayAddAfter(error)) throw error;
		try {
			await link.request('wallet_addEthereumChain', [add]);
			if (!(await arrived(link, target)))
				await link.request('wallet_switchEthereumChain', [{ chainId }]);
		} catch (failed) {
			if (!mayAddAfter(failed)) throw failed;
			// Some wallets cannot add networks, or answer the add without adding it: what to enter by hand.
			const rpc = Array.isArray(add.rpcUrls) ? String(add.rpcUrls[0] ?? '') : '';
			throw new WalletRequestError(
				failed instanceof WalletRequestError ? failed.code : -32603,
				rpc
					? t('errors.addNetworkByHandRpc', {
							network: network.name,
							chainId: String(network.chainId),
							rpc
						})
					: t('errors.addNetworkByHand', {
							network: network.name,
							chainId: String(network.chainId)
						}),
				failed instanceof WalletRequestError ? failed.method : undefined,
				true
			);
		}
	}
	if (!(await arrived(link, target)))
		throw new Error(t('errors.switchNetwork', { network: network.name }));
}

/** Whether a failed wallet request may be followed by adding the network: not when the person said no (4001), a
 *  request is already waiting in the wallet (-32002), the wallet is not connected or authorized (4100, 4900), or
 *  sub3 already wrote what happened (e.g. "Vela was closed.", or the phone left before answering). */
function mayAddAfter(error: unknown): boolean {
	return (
		error instanceof WalletRequestError &&
		!error.forPerson &&
		error.message !== OUTCOME_UNKNOWN &&
		![4001, -32002, 4100, 4900].includes(error.code)
	);
}

/** Whether the wallet is on `target`, waiting a moment for wallets that report the new network after answering. */
async function arrived(link: WalletLink, target: string): Promise<boolean> {
	for (let i = 0; i < 10 && link.chain !== target; i++)
		await new Promise((resolve) => setTimeout(resolve, 100));
	return link.chain === target;
}

export async function waitForReceipt(network: Network, hash: Hex): Promise<void> {
	const receipt = await reader(network).waitForTransactionReceipt({
		hash,
		pollingInterval: 1_500,
		timeout: 180_000
	});
	if (receipt.status !== 'success') throw new Error(t('errors.transactionFailed'));
}

/** Sends one transaction to `to` from the wallet, after simulating it, and waits for it. */
export async function send(
	link: WalletLink,
	network: Network,
	to: Address,
	data: Hex
): Promise<Hex> {
	await ensureChain(link, network);
	const from = link.accounts[0] as Address;
	await reader(network).call({ account: from, to, data });
	const hash = (await link.request('eth_sendTransaction', [
		{ from, to, data, chainId: chainIdOf(caip2(network)) }
	])) as Hex;
	await waitForReceipt(network, hash);
	return hash;
}

/** Approves `amount` for the contract if the allowance is short, then sends `data` to the contract. */
export async function approveAndSend(
	link: WalletLink,
	network: Network,
	amount: bigint,
	data: Hex,
	onstep: (step: Step) => void = () => {}
): Promise<Hex> {
	onstep('switching');
	await ensureChain(link, network);
	const user = link.accounts[0] as Address;
	const hexChain = chainIdOf(caip2(network));
	const approve = approveData(network.contract, amount);

	// One confirmation for both calls, when the wallet can do it atomically (EIP-5792).
	if (await canBatch(link, user, hexChain)) {
		onstep('paying');
		const { id } = (await link.request('wallet_sendCalls', [
			{
				version: '2.0.0',
				chainId: hexChain,
				from: user,
				atomicRequired: true,
				calls: [
					{ to: network.token, data: approve },
					{ to: network.contract, data }
				]
			}
		])) as { id: string };
		onstep('confirming');
		return await waitForCalls(link, id);
	}

	if ((await allowance(network, user)) < amount) {
		onstep('approving');
		const hash = (await link.request('eth_sendTransaction', [
			{ from: user, to: network.token, data: approve, chainId: hexChain }
		])) as Hex;
		await waitForReceipt(network, hash);
	}

	// Fails here, before the wallet asks, if anything is wrong (terms changed, balance, inactive item).
	await reader(network).call({ account: user, to: network.contract, data });
	onstep('paying');
	const hash = (await link.request('eth_sendTransaction', [
		{ from: user, to: network.contract, data, chainId: hexChain }
	])) as Hex;
	onstep('confirming');
	await waitForReceipt(network, hash);
	return hash;
}

export interface PayOptions {
	/** The encoded subscribe / upgrade / buyLifetime / buyPack call. */
	data: Hex;
	total: bigint;
	orderId: Hex;
	onstep(step: Step): void;
}

/** Whether `payer` already paid order `orderId` (Sub3Checkout.orderOf: paidAt ≠ 0). */
export async function orderPaid(network: Network, payer: Address, orderId: Hex): Promise<boolean> {
	return (await orderOf(network, payer, orderId)).paidAt !== 0;
}

/** Pays and returns the transaction hash. Throws PaidElsewhere if the order already went through. */
export async function pay(link: WalletLink, network: Network, options: PayOptions): Promise<Hex> {
	const payer = link.accounts[0] as Address;
	// A receipt read may have failed after a successful payment. Recover the same order before paying again.
	if (await orderPaid(network, payer, options.orderId)) throw new PaidElsewhere();
	try {
		return await approveAndSend(link, network, options.total, options.data, options.onstep);
	} catch (error) {
		// The wallet may have acted before its answer was lost (wallet.ts, beginEffect): the order id tells.
		if (error instanceof WalletRequestError && error.message === OUTCOME_UNKNOWN) {
			if (await orderPaid(network, payer, options.orderId)) throw new PaidElsewhere();
		}
		throw error;
	}
}

/** The payment went through, but its transaction hash was lost on the way back. */
export class PaidElsewhere extends Error {
	constructor() {
		super(t('errors.paymentWentThrough'));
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
			if (!last) throw new Error(t('errors.noTransactionReported'));
			return last.transactionHash;
		}
		if (status.status >= 400) throw new Error(t('errors.paymentFailed'));
		await new Promise((r) => setTimeout(r, 1_500));
	}
	throw new Error(t('errors.paymentTimedOut'));
}

const ORDER_PREFIX = 'sub3.order.v2.';

/** A pending order in this tab, including after reload. */
export function existingOrderId(key: string): Hex | undefined {
	try {
		const existing = sessionStorage.getItem(ORDER_PREFIX + key);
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
	const id = `0x${Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')}` as Hex;
	try {
		sessionStorage.setItem(ORDER_PREFIX + key, id);
	} catch {
		// no session storage
	}
	return id;
}

export function forgetOrderId(key: string): void {
	try {
		sessionStorage.removeItem(ORDER_PREFIX + key);
	} catch {
		// no session storage
	}
}

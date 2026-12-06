/**
 * Spec 111 "Activate": what the home's card stands on — the activation read,
 * then (only while not active) the activation's live quote — and the core's
 * card over them. A wallet the device knows as active is not read; a newer
 * follow wins over an older one; the quote is asked as the send asks it (the
 * coin left to the machine, the person's speed), and the card follows the
 * quote as it is priced again.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it, vi } from 'vitest';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { FeeView } from '#lib/core/generated/FeeView.ts';
import { IDLE_FEE_VIEW } from '#lib/flows/core/fee-quote.svelte.ts';
import { ActivationWatch, type ActivationReads } from './activation-watch.svelte';

const ADDRESS = '0x88cCA0EeDbF2C4426110bbFc998F048689266894';
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const RECIPIENT = '0x3e59292e18417f814112f731e7163534c6d2fe3c';
const ETH_FEE = '567610990932010';
const USDC_FEE = '826812';

/** A settled activation quote: ETH's leg measured, `eth` / `usdc` held. */
function quoted(eth: string, usdc: string, ethFee = ETH_FEE): FeeView {
	const option = (
		symbol: string,
		contract: string | null,
		decimals: number,
		balance: string,
		amount: string
	) => ({
		symbol,
		contract,
		decimals,
		balance,
		recipient: RECIPIENT,
		usd_balance: '0',
		usd_price: '1',
		amount,
		insufficient: false,
		selected: contract === null,
		spent_by_operation: false,
		short: null,
		short_with_amount: false
	});
	return {
		...IDLE_FEE_VIEW,
		confirm_fee_ready: true,
		fee: {
			chain_id: 1,
			total_wei: ETH_FEE,
			max_fee_per_gas: '0',
			network_fee_per_gas: '523000000',
			relayer_fee_per_gas: '238000000',
			bundler_gas_price: '523000000',
			in_band_gas_basis: '837311709',
			effective_gas_price: null,
			max_gas_price: null,
			total_gas: '602575',
			deployed: false,
			tier: 'standard',
			quoted: true,
			fee_asset: { type: 'native' },
			fee_recipient: RECIPIENT
		},
		options: [option('ETH', null, 18, eth, ethFee), option('USDC', USDC, 6, usdc, USDC_FEE)]
	};
}

function reads(activation: Activation, view: FeeView | null) {
	const state = { view };
	return {
		state,
		activation: vi.fn(async (_address: string, known: boolean) =>
			known ? ('active' as const) : activation
		),
		quote: vi.fn(async () => {}),
		feeView: () => state.view
	} satisfies ActivationReads & { state: { view: FeeView | null } };
}

describe('ActivationWatch', () => {
	it('not active, ETH covers the quote: Activate shown, asked as the send asks', async () => {
		const r = reads('not_active', quoted(ETH_FEE, '0'));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, '04ab', false, 'fast');
		expect(watch.card).toMatchObject({ address: ADDRESS, chain_id: 1, enabled: true });
		expect(r.quote).toHaveBeenCalledWith(ADDRESS, '04ab', 'fast');
	});

	it('not active, nothing covers it: a card without Activate', async () => {
		const watch = new ActivationWatch(reads('not_active', quoted('1', '0')));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card).toMatchObject({ enabled: false });
	});

	it('a stablecoin the relay takes covers it: Activate shown with no ETH at all', async () => {
		// USDC's leg was not the measured one: its figure carries the token
		// leg's allowance, 826,812 × 652,575 / 602,575 → 895,419.
		const watch = new ActivationWatch(reads('not_active', quoted('0', '895419')));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card?.enabled).toBe(true);
		const short = new ActivationWatch(reads('not_active', quoted('0', USDC_FEE)));
		await short.follow(ADDRESS, undefined, false);
		expect(short.card?.enabled).toBe(false);
	});

	it('the card follows the quote as it is priced again', async () => {
		const r = reads('not_active', quoted(ETH_FEE, '0'));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card?.enabled).toBe(true);
		// A block later the price rose past the balance: Activate goes away.
		r.state.view = quoted(ETH_FEE, '0', (BigInt(ETH_FEE) + 1n).toString());
		expect(watch.card?.enabled).toBe(false);
	});

	it('the fee could not be quoted: a card without Activate', async () => {
		const watch = new ActivationWatch(
			reads('not_active', { ...IDLE_FEE_VIEW, failed: 'estimate_failed' })
		);
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card).toMatchObject({ enabled: false, coins: [] });
	});

	it('active: no card, and nothing is priced', async () => {
		const r = reads('active', quoted(ETH_FEE, '0'));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.card).toBeNull();
		expect(r.quote).not.toHaveBeenCalled();
	});

	it('unknown (Ethereum did not answer): no card — never drawn as either', async () => {
		const watch = new ActivationWatch(reads('unknown', quoted(ETH_FEE, '0')));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.activation).toBe('unknown');
		expect(watch.card).toBeNull();
	});

	it('known as active on this device: answered without a read of the chain', async () => {
		const r = reads('not_active', quoted(ETH_FEE, '0'));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, undefined, true);
		expect(r.activation).toHaveBeenCalledWith(ADDRESS, true);
		expect(watch.card).toBeNull();
	});
});

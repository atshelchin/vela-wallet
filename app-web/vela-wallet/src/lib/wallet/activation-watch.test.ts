/**
 * Spec 111 "Activate": what the home's card stands on — the activation read,
 * then (only while not active) the activation's live quote — and the core's
 * card over them. A wallet the device knows as active is not read; a newer
 * follow wins over an older one; the quote is asked as the send asks it (the
 * coin left to the machine, the person's speed), and the card follows the
 * quote as it is priced again. While the wallet's own Save is on its way
 * (`deployment_pending`) the card is confirming, nothing is priced, and the
 * watch reads again once a block until the pool proves it or it lapses.
 */
import '#lib/i18n/wasm-init.server.ts';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { ActivationReading } from '#lib/core/generated/ActivationReading.ts';
import type { FeeView } from '#lib/core/generated/FeeView.ts';
import { IDLE_FEE_VIEW } from '#lib/flows/core/fee-quote.svelte.ts';
import {
	ActivationWatch,
	CONFIRMING_READ_MS,
	type ActivationReads
} from './activation-watch.svelte';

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

const ruling = (activation: Activation, basis: ActivationReading['basis'] = 'corroborated') => ({
	activation,
	basis,
	deployment_lapsed: false
});

function reads(activation: Activation | ActivationReading, view: FeeView | null) {
	const state = {
		view,
		reading: typeof activation === 'string' ? ruling(activation) : activation
	};
	return {
		state,
		reading: vi.fn(async (_address: string, known: boolean) =>
			known ? ruling('active') : state.reading
		),
		quote: vi.fn(async () => {}),
		feeView: () => state.view
	} satisfies ActivationReads & { state: { view: FeeView | null; reading: ActivationReading } };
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
		const watch = new ActivationWatch(reads(ruling('unknown', 'single'), quoted(ETH_FEE, '0')));
		await watch.follow(ADDRESS, undefined, false);
		expect(watch.activation).toBe('unknown');
		expect(watch.card).toBeNull();
	});

	it('known as active on this device: answered without a read of the chain', async () => {
		const r = reads('not_active', quoted(ETH_FEE, '0'));
		const watch = new ActivationWatch(r);
		await watch.follow(ADDRESS, undefined, true);
		expect(r.reading).toHaveBeenCalledWith(ADDRESS, true);
		expect(watch.card).toBeNull();
	});

	describe("the wallet's own Save on its way", () => {
		afterEach(() => {
			vi.useRealTimers();
		});

		it('confirming, no Save, nothing priced — then read again a block later until it lands', async () => {
			vi.useFakeTimers();
			const r = reads(ruling('unknown', 'deployment_pending'), quoted(ETH_FEE, '0'));
			const watch = new ActivationWatch(r);
			await watch.follow(ADDRESS, undefined, false);
			expect(watch.activation).toBe('unknown');
			expect(watch.card).toMatchObject({ confirming: true, enabled: false, coins: [] });
			expect(r.quote).not.toHaveBeenCalled();
			// Still on its way a block later.
			await vi.advanceTimersByTimeAsync(CONFIRMING_READ_MS);
			expect(r.reading).toHaveBeenCalledTimes(2);
			expect(watch.card?.confirming).toBe(true);
			// The pool proves it: no card, and the reading stops.
			r.state.reading = ruling('active', 'own_deployment');
			await vi.advanceTimersByTimeAsync(CONFIRMING_READ_MS);
			expect(watch.card).toBeNull();
			await vi.advanceTimersByTimeAsync(CONFIRMING_READ_MS * 5);
			expect(r.reading).toHaveBeenCalledTimes(3);
		});

		it('it lapses: Save to Ethereum again, with the line, priced as before', async () => {
			vi.useFakeTimers();
			const r = reads(ruling('unknown', 'deployment_pending'), quoted(ETH_FEE, '0'));
			const watch = new ActivationWatch(r);
			await watch.follow(ADDRESS, undefined, false);
			r.state.reading = { ...ruling('not_active'), deployment_lapsed: true };
			await vi.advanceTimersByTimeAsync(CONFIRMING_READ_MS);
			expect(watch.card).toMatchObject({ confirming: false, lapsed: true, enabled: true });
			expect(r.quote).toHaveBeenCalledOnce();
		});

		it('another account, or dispose, stops the reading again', async () => {
			vi.useFakeTimers();
			const r = reads(ruling('unknown', 'deployment_pending'), quoted(ETH_FEE, '0'));
			const watch = new ActivationWatch(r);
			await watch.follow(ADDRESS, undefined, false);
			r.state.reading = ruling('not_active');
			await watch.follow('0x0000000000000000000000000000000000000001', undefined, false);
			await vi.advanceTimersByTimeAsync(CONFIRMING_READ_MS * 3);
			expect(r.reading).toHaveBeenCalledTimes(2);
			r.state.reading = ruling('unknown', 'deployment_pending');
			await watch.follow(ADDRESS, undefined, false);
			watch.dispose();
			await vi.advanceTimersByTimeAsync(CONFIRMING_READ_MS * 3);
			expect(r.reading).toHaveBeenCalledTimes(3);
		});
	});
});

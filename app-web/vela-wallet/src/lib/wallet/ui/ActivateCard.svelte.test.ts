/**
 * Spec 111 "Activate" — in the copy, "Save this wallet to Ethereum" — the
 * home's card while the wallet is not active on Ethereum, through the core's
 * own `activateCard` and `preActivation`. B14 (owner, 2026-12-07): a title,
 * one body for every wallet, the browser line only when the browser refused
 * to keep this site's data, no address and no amounts, and the button only
 * once some coin the relay takes on Ethereum already covers the activation's
 * live quote (ETH or a supported stablecoin). Active or unknown: no card.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import { loadCore } from '#lib/core/client.ts';
import { activateCard, preActivation } from '#lib/core/kernels.ts';
import type { FeeView } from '#lib/core/generated/FeeView.ts';
import type { PreActivation } from '#lib/core/generated/PreActivation.ts';
import { IDLE_FEE_VIEW } from '#lib/flows/core/fee-quote.svelte.ts';
import type { WalletMessages } from '../messages';
import ActivateCard from './ActivateCard.svelte';

beforeAll(() => loadCore());

const ADDRESS = '0x88cCA0EeDbF2C4426110bbFc998F048689266894';
const COPY: WalletMessages['activation'] = {
	title: 'Save this wallet to Ethereum',
	body: "This wallet's address setup is stored only in this browser.",
	storageAtRisk: 'This browser may clear its data on its own.',
	action: 'Save to Ethereum'
};
const FEE = '567610990932010';

/** A settled activation quote, ETH measured, `eth` held. */
function quoted(eth: string): FeeView {
	return {
		...IDLE_FEE_VIEW,
		confirm_fee_ready: true,
		fee: {
			chain_id: 1,
			total_wei: FEE,
			max_fee_per_gas: '0',
			network_fee_per_gas: '1',
			relayer_fee_per_gas: '0',
			bundler_gas_price: '1',
			in_band_gas_basis: '1',
			effective_gas_price: null,
			max_gas_price: null,
			total_gas: '602575',
			deployed: false,
			tier: 'standard',
			quoted: true,
			fee_asset: { type: 'native' },
			fee_recipient: ADDRESS
		},
		options: [
			{
				symbol: 'ETH',
				contract: null,
				decimals: 18,
				balance: eth,
				recipient: ADDRESS,
				usd_balance: '0',
				usd_price: '1456.66',
				amount: FEE,
				insufficient: false,
				selected: true,
				spent_by_operation: false,
				short: null,
				short_with_amount: false
			}
		]
	};
}

function drawn(view: FeeView | null, pre: PreActivation | null = null) {
	const card = activateCard('not_active', ADDRESS, view);
	if (card === null) throw new Error('the core drew no card for a wallet not active');
	const onactivate = vi.fn();
	const screen = render(ActivateCard, { props: { card, pre, copy: COPY, onactivate } });
	const q = (id: string) => screen.container.querySelector(`[data-testid="${id}"]`);
	return { card, onactivate, q, text: () => screen.container.textContent ?? '' };
}

describe('the save-to-Ethereum card (spec 111 B14)', () => {
	it('the title and the one body; no address, no amount', () => {
		const { q, text } = drawn(quoted('1'));
		expect(q('activate-card')?.textContent).toContain(COPY.title);
		expect(q('activate-body')?.textContent).toBe(COPY.body);
		expect(text().replace(/\s/g, '')).not.toContain(ADDRESS);
		expect(text()).not.toMatch(/ETH|0\.000567/);
	});

	it('no coin covers the quote, or no quote yet: no button', () => {
		expect(drawn(quoted('1')).q('activate-button')).toBeNull();
		document.body.innerHTML = '';
		expect(drawn(null).q('activate-button')).toBeNull();
	});

	it('a balance that covers it: Save to Ethereum, and it opens the send', () => {
		const { q, onactivate } = drawn(quoted(FEE));
		const button = q('activate-button') as HTMLButtonElement;
		expect(button.textContent?.trim()).toBe(COPY.action);
		expect(button.disabled).toBe(false);
		button.click();
		expect(onactivate).toHaveBeenCalledOnce();
	});

	it('the browser line only when the browser refused to keep this site’s data', () => {
		expect(drawn(null, preActivation('not_active', null)).q('activate-storage')).toBeNull();
		document.body.innerHTML = '';
		expect(drawn(null, preActivation('not_active', true)).q('activate-storage')).toBeNull();
		document.body.innerHTML = '';
		expect(drawn(null, preActivation('not_active', false)).q('activate-storage')?.textContent).toBe(
			COPY.storageAtRisk
		);
	});

	it('active, or not known: the core draws no card', () => {
		expect(activateCard('active', ADDRESS, quoted(FEE))).toBeNull();
		expect(activateCard('unknown', ADDRESS, quoted(FEE))).toBeNull();
	});
});

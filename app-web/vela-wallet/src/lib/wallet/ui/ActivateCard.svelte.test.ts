/**
 * Spec 111 "Activate" — in the copy, "Save this wallet to Ethereum" — the
 * home's card while the wallet is not active on Ethereum, through the core's
 * own `activateCard` and `preActivation`. B14 (owner, 2026-12-07): a title,
 * one body for every wallet, the browser line only when the browser refused
 * to keep this site's data, no address and no amounts, and the button only
 * once the balance already covers the fee. Active or unknown: no card.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import { loadCore } from '#lib/core/client.ts';
import { activateCard, preActivation } from '#lib/core/kernels.ts';
import type { PreActivation } from '#lib/core/generated/PreActivation.ts';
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
const ETH = (n: number) => (BigInt(Math.round(n * 1e6)) * 10n ** 12n).toString();

function drawn(fee: string | null, balance: string | null, pre: PreActivation | null = null) {
	const card = activateCard('not_active', ADDRESS, fee, balance);
	if (card === null) throw new Error('the core drew no card for a wallet not active');
	const onactivate = vi.fn();
	const screen = render(ActivateCard, { props: { card, pre, copy: COPY, onactivate } });
	const q = (id: string) => screen.container.querySelector(`[data-testid="${id}"]`);
	return { card, onactivate, q, text: () => screen.container.textContent ?? '' };
}

describe('the save-to-Ethereum card (spec 111 B14)', () => {
	it('the title and the one body; no address, no amount', () => {
		const { q, text } = drawn(ETH(0.002), ETH(0.0005));
		expect(q('activate-card')?.textContent).toContain(COPY.title);
		expect(q('activate-body')?.textContent).toBe(COPY.body);
		expect(text()).not.toContain(ADDRESS);
		expect(text()).not.toMatch(/ETH|0\.00/);
	});

	it('the balance short of the fee, or the fee not quoted: no button', () => {
		expect(drawn(ETH(0.002), ETH(0.0005)).q('activate-button')).toBeNull();
		document.body.innerHTML = '';
		expect(drawn(null, ETH(1)).q('activate-button')).toBeNull();
	});

	it('a balance that covers it: Save to Ethereum, and it opens the send', () => {
		const { q, onactivate } = drawn(ETH(0.002), ETH(0.01));
		const button = q('activate-button') as HTMLButtonElement;
		expect(button.textContent?.trim()).toBe(COPY.action);
		button.click();
		expect(onactivate).toHaveBeenCalledOnce();
	});

	it('the browser line only when the browser refused to keep this site’s data', () => {
		expect(drawn(null, null, preActivation('not_active', null)).q('activate-storage')).toBeNull();
		document.body.innerHTML = '';
		expect(drawn(null, null, preActivation('not_active', true)).q('activate-storage')).toBeNull();
		document.body.innerHTML = '';
		expect(
			drawn(null, null, preActivation('not_active', false)).q('activate-storage')?.textContent
		).toBe(COPY.storageAtRisk);
	});

	it('active, or not known: the core draws no card', () => {
		expect(activateCard('active', ADDRESS, ETH(0.002), ETH(1))).toBeNull();
		expect(activateCard('unknown', ADDRESS, ETH(0.002), ETH(1))).toBeNull();
	});
});

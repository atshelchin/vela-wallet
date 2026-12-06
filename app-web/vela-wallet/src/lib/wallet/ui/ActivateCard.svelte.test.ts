/**
 * Spec 111 "Activate" — the home's card while the wallet is not active on
 * Ethereum, through the core's own `activateCard`: its states as drawn.
 * Fee not quoted yet: the pending line, Activate shut. Balance short: what is
 * missing, Activate shut. Covered: Activate live, and it opens the send.
 * Active or unknown: no card at all.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import { loadCore } from '#lib/core/client.ts';
import { activateCard } from '#lib/core/kernels.ts';
import type { WalletMessages } from '../messages';
import ActivateCard from './ActivateCard.svelte';

beforeAll(() => loadCore());

const ADDRESS = '0x88cCA0EeDbF2C4426110bbFc998F048689266894';
const COPY: WalletMessages['activation'] = {
	title: 'Activate on Ethereum',
	body: 'Your wallet is set up on Ethereum by its first transaction.',
	addressLabel: 'Your Ethereum address',
	fee: 'Network fee: {{amount}} ETH',
	feePending: 'Working out the network fee…',
	needEth: 'Receive {{amount}} more ETH on Ethereum to activate.',
	action: 'Activate'
};
const ETH = (n: number) => (BigInt(Math.round(n * 1e6)) * 10n ** 12n).toString();

function drawn(fee: string | null, balance: string | null) {
	const card = activateCard('not_active', ADDRESS, fee, balance);
	if (card === null) throw new Error('the core drew no card for a wallet not active');
	const onactivate = vi.fn();
	const screen = render(ActivateCard, { props: { card, copy: COPY, onactivate } });
	const q = (id: string) => screen.container.querySelector(`[data-testid="${id}"]`);
	return { card, onactivate, q, button: q('activate-button') as HTMLButtonElement };
}

describe('the activate card (spec 111)', () => {
	it('the fee not quoted yet: the pending line, and Activate shut', () => {
		const { q, button } = drawn(null, ETH(1));
		expect(q('activate-card')?.textContent).toContain(COPY.title);
		expect(q('activate-fee')?.textContent).toBe(COPY.feePending);
		expect(q('activate-need')).toBeNull();
		expect(button.disabled).toBe(true);
	});

	it('a balance short of the fee: what is missing, and Activate shut', () => {
		const { q, button, card } = drawn(ETH(0.002), ETH(0.0005));
		expect(card.shortfall_wei).not.toBeNull();
		expect(q('activate-fee')?.textContent).toBe('Network fee: 0.0020 ETH');
		expect(q('activate-need')?.textContent).toBe(
			'Receive 0.0015 more ETH on Ethereum to activate.'
		);
		expect(button.disabled).toBe(true);
	});

	it('a balance that covers it: Activate live, and it opens the send', () => {
		const { q, button, onactivate } = drawn(ETH(0.002), ETH(0.01));
		expect(q('activate-need')).toBeNull();
		expect(q('activate-address')?.textContent?.replace(/\s/g, '')).toBe(ADDRESS);
		expect(button.disabled).toBe(false);
		button.click();
		expect(onactivate).toHaveBeenCalledOnce();
	});

	it('active, or not known: the core draws no card', () => {
		expect(activateCard('active', ADDRESS, ETH(0.002), ETH(1))).toBeNull();
		expect(activateCard('unknown', ADDRESS, ETH(0.002), ETH(1))).toBeNull();
	});
});

/**
 * Spec 111 D6: a passkey whose key founded several wallets made before spec
 * 111 (`LoginView.choosing_wallet`). The sheet says so, lists each wallet by
 * its recorded name and short address, and a tap picks one by its full
 * address — nothing is typed. Cancel leaves.
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import WalletPicker from './WalletPicker.svelte';

const strings = (key: string) => key;
const WALLETS = [
	{
		name: 'Pair',
		address: '0x306bCEfC18cAC6d2EcFB9d18D0b0A495a6C89aD8',
		short_address: '0x306bCE…C89aD8'
	},
	{
		name: 'Family',
		address: '0x88cCA0EeDbF2C4426110bbFc998F048689266894',
		short_address: '0x88cCA0…266894'
	}
];

function drawn() {
	const onPick = vi.fn();
	const onCancel = vi.fn();
	const screen = render(WalletPicker, { props: { strings, wallets: WALLETS, onPick, onCancel } });
	const rows = () =>
		[
			...screen.container.querySelectorAll('[data-testid="signin-choose-wallet-row"]')
		] as HTMLButtonElement[];
	return { screen, onPick, onCancel, rows };
}

describe('the wallet picker (spec 111 D6)', () => {
	it('says why, and lists each wallet by name and short address', () => {
		const { screen, rows } = drawn();
		const text = screen.container.textContent ?? '';
		expect(text).toContain('onboarding.login.chooseWallet.title');
		expect(text).toContain('onboarding.login.chooseWallet.body');
		expect(rows().map((row) => row.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
			'Pair 0x306bCE…C89aD8',
			'Family 0x88cCA0…266894'
		]);
		expect(screen.container.querySelector('input')).toBeNull();
	});

	it('a tap picks that wallet by its full address; Cancel leaves', () => {
		const { screen, onPick, onCancel, rows } = drawn();
		rows()[1].click();
		expect(onPick).toHaveBeenCalledWith(WALLETS[1].address);
		(
			screen.container.querySelector(
				'[data-testid="signin-choose-wallet-cancel"]'
			) as HTMLButtonElement
		).click();
		expect(onCancel).toHaveBeenCalledOnce();
	});
});

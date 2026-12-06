/**
 * Spec 111: signing out of a device that holds a multi-key wallet not known
 * to be active on Ethereum — no other device can add it until it is
 * activated. The sheet carries the core's warning (`unrecoverable_warning`),
 * names WHICH wallets (`unrecoverable`), and its button says "anyway".
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import type { WalletMessages } from '#lib/wallet/messages.ts';
import SignOutSheet from './SignOutSheet.svelte';

const COPY = {
	title: 'Sign Out',
	descMany: 'All {{count}} wallets on this device sign out.',
	keeps: 'Choose “I already have a wallet” to sign back in.',
	warning: 'A wallet here is not activated yet.',
	button: 'Sign Out',
	anyway: 'Sign Out Anyway',
	cancel: 'Cancel'
} as WalletMessages['signOut'];

function drawn(props: {
	unrecoverableWarning: boolean;
	unrecoverable?: { name: string; address: string }[];
}) {
	const onConfirm = vi.fn();
	const screen = render(SignOutSheet, {
		props: { copy: COPY, onConfirm, onDismiss: vi.fn(), ...props }
	});
	return {
		root: document.body,
		warning: () => document.body.querySelector('[data-testid="signout-unrecoverable"]'),
		screen
	};
}

describe('the sign-out sheet (spec 111)', () => {
	it('names the wallets only this device can open, and says "anyway"', () => {
		const { warning, root, screen } = drawn({
			unrecoverableWarning: true,
			unrecoverable: [
				{ name: 'Savings', address: '0x1111111111111111111111111111111111111111' },
				{ name: '', address: '0x2222222222222222222222222222222222222222' }
			]
		});
		expect(warning()?.textContent).toContain(COPY.warning);
		const names = [...(warning()?.querySelectorAll('li') ?? [])].map((li) => li.textContent);
		expect(names).toEqual(['Savings', '0x2222…2222']);
		expect(root.textContent).toContain(COPY.anyway);
		screen.unmount();
	});

	it('without the warning: no list, and the plain button', () => {
		const { warning, root, screen } = drawn({ unrecoverableWarning: false });
		expect(warning()).toBeNull();
		expect(root.textContent).not.toContain(COPY.anyway);
		screen.unmount();
	});
});

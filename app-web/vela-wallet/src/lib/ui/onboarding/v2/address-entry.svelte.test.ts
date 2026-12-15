/**
 * Spec 111 (D5): the address a new device asks for when the passkey that
 * signed has no account here (`LoginView.needs_address`). What is typed goes
 * to the core as typed — the core judges it (`invalid_address` is its
 * refusal); the button waits for something typed and spins while the chain
 * is read; Cancel ends the sign-in.
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import { userEvent } from 'vitest/browser';
import '#lib/tokens/tokens.css';
import AddressEntry from './AddressEntry.svelte';

const strings = (key: string) => key;

function drawn(reading = false, door?: 'add' | 'fallback') {
	const onSubmit = vi.fn();
	const onCancel = vi.fn();
	const screen = render(AddressEntry, { props: { strings, reading, door, onSubmit, onCancel } });
	const continueButton = () =>
		screen.container.querySelector('[data-testid="signin-address-continue"]') as HTMLButtonElement;
	const input = () => screen.container.querySelector('input') as HTMLInputElement;
	return { screen, onSubmit, onCancel, continueButton, input };
}

describe('the sign-in address (spec 111)', () => {
	it('says why it asks, and waits for something typed', () => {
		const { screen, continueButton } = drawn();
		expect(screen.container.textContent).toContain('onboarding.login.addressTitle');
		expect(screen.container.textContent).toContain('onboarding.login.addressBody');
		expect(screen.container.textContent).not.toContain('onboarding.login.addAddressBody');
		expect(continueButton().disabled).toBe(true);
	});

	it('at Add a wallet, says the passkey comes after the address (B13)', () => {
		const { screen } = drawn(false, 'add');
		expect(screen.container.textContent).toContain('onboarding.login.addressTitle');
		expect(screen.container.textContent).toContain('onboarding.login.addAddressBody');
		expect(screen.container.textContent).not.toContain('onboarding.login.addressBody');
	});

	it('hands the core what was typed, trimmed — no judgement of its own', async () => {
		const { input, continueButton, onSubmit } = drawn();
		await userEvent.type(input(), '  0xnot-an-address ');
		expect(continueButton().disabled).toBe(false);
		continueButton().click();
		expect(onSubmit).toHaveBeenCalledWith('0xnot-an-address');
	});

	it('spins while the chain is read, and takes no second press', async () => {
		const { screen, input, continueButton, onSubmit } = drawn(true);
		await userEvent.type(input(), '0x88cCA0EeDbF2C4426110bbFc998F048689266894');
		expect(continueButton().getAttribute('aria-busy')).toBe('true');
		expect(
			screen.container.querySelector('[data-testid="signin-address-reading"]')?.textContent
		).toContain('onboarding.login.statusReadingChain');
		continueButton().click();
		expect(onSubmit).not.toHaveBeenCalled();
	});

	it('Cancel ends the sign-in', () => {
		const { screen, onCancel } = drawn();
		const cancel = [...screen.container.querySelectorAll('button')].find(
			(button) => button.textContent?.trim() === 'common.cancel'
		) as HTMLButtonElement;
		cancel.click();
		expect(onCancel).toHaveBeenCalledOnce();
	});
});

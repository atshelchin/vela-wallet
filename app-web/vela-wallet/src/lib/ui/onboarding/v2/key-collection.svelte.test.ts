/**
 * Spec 111 B14: adding a not-yet-active wallet from each of its passkeys
 * (`LoginView.collecting_keys`). The sheet says why, how many have been used
 * of at most seven, names each from its passkey (numbered when it carries no
 * name), offers the three places for the next one, and Stop; a prompt up
 * holds both.
 */
import { describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import KeyCollection from './KeyCollection.svelte';

const strings = (key: string, params?: Record<string, string | number>) =>
	params ? `${key} ${JSON.stringify(params)}` : key;

function drawn(busy = false) {
	const onNext = vi.fn();
	const onStop = vi.fn();
	const screen = render(KeyCollection, {
		props: {
			strings,
			collection: { used: 2, max: 7, names: ['Family', ''] },
			busy,
			onNext,
			onStop
		}
	});
	const stop = () =>
		screen.container.querySelector('[data-testid="signin-collect-stop"]') as HTMLButtonElement;
	const places = () =>
		[...screen.container.querySelectorAll('ul.methods button')] as HTMLButtonElement[];
	return { screen, onNext, onStop, stop, places };
}

describe('the passkey collection (spec 111 B14)', () => {
	it('says why, how many of how many, and each passkey used', () => {
		const { screen } = drawn();
		const text = screen.container.textContent ?? '';
		expect(text).toContain('onboarding.login.collect.title');
		expect(text).toContain('onboarding.login.collect.body');
		expect(text).toContain('onboarding.login.collect.count {"used":2,"max":7}');
		expect(text).toContain('Family');
		expect(text).toContain('onboarding.login.collect.unnamed {"n":2}');
	});

	it('the next passkey from the place picked; Stop stops', () => {
		const { onNext, onStop, stop, places } = drawn();
		expect(places().length).toBeGreaterThan(0);
		places()[0]?.click();
		expect(onNext).toHaveBeenCalledWith('platform');
		stop().click();
		expect(onStop).toHaveBeenCalledOnce();
	});

	it('while a passkey prompt is up, Stop waits', () => {
		const { stop } = drawn(true);
		expect(stop().disabled).toBe(true);
	});
});

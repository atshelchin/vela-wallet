/**
 * The relay stops explain what happened and offer no report (spec 111 D18:
 * the wallet files none). On a network Vela ships the treasury sheet folds
 * funding behind a disclosure; on one the person added, funding is open.
 */
import { tick } from 'svelte';
import { describe, expect, it } from 'vitest';
import { render } from 'vitest-browser-svelte';
import '#lib/tokens/tokens.css';
import type { RelayerModel, RelayUnreachableModel } from '../model';
import RelayerBody from './RelayerBody.svelte';
import RelayUnreachableBody from './RelayUnreachableBody.svelte';

const MARK = { letter: 'E', color: 'var(--color-fg-subtle)' };

const RELAYER: RelayerModel = {
	title: 'Relayer out of gas',
	lead: 'Vela’s operator runs this network’s relayer, and it is out of gas.',
	mark: MARK,
	name: 'Ethereum',
	amountHint: 'About 0.0001 ETH',
	qrCaption: 'Treasury',
	addressDisplay: '0x3e59…fe3c',
	copyLabel: 'Copy',
	callout: { tone: 'warning', text: 'Non-refundable.' },
	primary: 'Retry',
	selfFundLabel: 'Can’t wait? Start it yourself'
};

const UNREACHABLE: RelayUnreachableModel = {
	title: 'Relay can’t reach this network',
	lead: 'Vela’s relay can’t reach this network right now.',
	mark: MARK,
	name: 'Ethereum',
	primary: 'Retry'
};

describe('a relay stop', () => {
	it('on a network Vela ships folds funding behind the disclosure, and offers no report', async () => {
		const screen = render(RelayerBody, { props: { panel: RELAYER } });
		expect(screen.container.querySelector('[data-testid="relay-report"]')).toBeNull();
		expect(screen.container.querySelector('.address')).toBeNull();
		const disclosure = screen.container.querySelector<HTMLButtonElement>('button.disclosure')!;
		expect(disclosure.getAttribute('aria-expanded')).toBe('false');
		disclosure.click();
		await tick();
		expect(disclosure.getAttribute('aria-expanded')).toBe('true');
		expect(screen.container.querySelector('.address')).not.toBeNull();
	});

	it('on a network the person added shows the funding path at once', () => {
		const screen = render(RelayerBody, {
			props: { panel: { ...RELAYER, selfFundLabel: undefined } }
		});
		expect(screen.container.querySelector('button.disclosure')).toBeNull();
		expect(screen.container.querySelector('.address')).not.toBeNull();
	});

	it('that cannot reach the network says so, and offers no report', () => {
		const screen = render(RelayUnreachableBody, { props: { panel: UNREACHABLE } });
		expect(screen.container.textContent).toContain(UNREACHABLE.lead);
		expect(screen.container.querySelector('[data-testid="relay-report"]')).toBeNull();
		expect(screen.container.querySelector('a[href*="github.com"]')).toBeNull();
	});
});

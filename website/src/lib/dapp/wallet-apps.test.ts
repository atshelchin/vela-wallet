import { describe, expect, it } from 'vitest';
import { WALLET_APPS } from './wallet-apps';

const INVITE = 'https://sub3.dev/connect#wss%3A%2F%2Frelay.example%2Fr%2Fabc%23' + 'k'.repeat(86);

describe('wallet app links', () => {
	it('MetaMask: the page under /dapp/, its fragment kept', () => {
		expect(WALLET_APPS[0].link(INVITE)).toBe(
			'https://metamask.app.link/dapp/sub3.dev/connect#wss%3A%2F%2Frelay.example%2Fr%2Fabc%23' +
				'k'.repeat(86)
		);
	});
	it('Coinbase Wallet: the whole URL as cb_url, fragment included', () => {
		const link = new URL(WALLET_APPS[1].link(INVITE));
		expect(link.origin + link.pathname).toBe('https://go.cb-w.com/dapp');
		expect(link.searchParams.get('cb_url')).toBe(INVITE);
	});
	it('a query survives too', () => {
		expect(WALLET_APPS[0].link('https://sub3.dev/checkout?product=demo/app&item=pro')).toBe(
			'https://metamask.app.link/dapp/sub3.dev/checkout?product=demo/app&item=pro'
		);
	});
});

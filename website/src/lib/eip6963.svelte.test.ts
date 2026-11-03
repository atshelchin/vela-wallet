import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ConnectWallet from './components/ConnectWallet.svelte';
import { browserLink } from './dapp/link';
import { chainParams } from './wallet-state.fixture.svelte';

const account = '0x14fb1fb21751e29f7ec48dc450017552e3d1ea5c';

function wallet() {
	return {
		transport: { channel: 'wallet' },
		async request(args: { method: string; params?: unknown }): Promise<unknown> {
			// Real extensions post messages from provider internals and RPC arguments.
			window.postMessage(this.transport, '*');
			window.postMessage(args, '*');
			if (args.method === 'eth_requestAccounts') return [account];
			if (args.method === 'eth_chainId') return '0x4cef52';
			return null;
		}
	};
}

afterEach(() => vi.unstubAllGlobals());

test('connecting a legacy browser wallet keeps its provider out of Svelte proxies', async () => {
	vi.stubGlobal('ethereum', wallet());
	const onlinked = vi.fn();
	const screen = await render(ConnectWallet, {
		origin: 'https://example.com',
		purpose: 'pay',
		onlinked
	});
	await screen.getByRole('button', { name: 'Browser wallet' }).click();
	await expect.poll(() => onlinked.mock.calls[0]?.[0].accounts).toEqual([account]);
});

test('network requests pass cloneable RPC data to the browser wallet', async () => {
	const provider = wallet();
	const link = await browserLink({
		info: { uuid: 'test', name: 'Test Wallet', icon: '', rdns: 'dev.sub3.test' },
		provider
	});
	const params = chainParams();
	await expect(link.request('wallet_addEthereumChain', params)).resolves.toBeNull();
	expect(link.chain).toBe('eip155:5042002');
});

import { afterEach, expect, test, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import ConnectWallet from './components/ConnectWallet.svelte';
import { browserLink } from './dapp/link';
import { ensureChain } from './dapp/pay';
import type { Network } from './api';
import { chainParams, reactiveLink } from './wallet-state.fixture.svelte';

const account = '0x14fb1fb21751e29f7ec48dc450017552e3d1ea5c';
const arc = {
	environment: 'sandbox',
	chainId: 5042002,
	name: 'Arc Testnet',
	symbol: 'USDC',
	token: '0x3600000000000000000000000000000000000000',
	contract: '0x0000000000000000000000000000000000000001',
	testnet: true
} as unknown as Network;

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

test('checkout sees a successful network switch through its reactive wallet link', async () => {
	let chain = '0x1';
	const provider = {
		async request({ method }: { method: string }) {
			if (method === 'eth_requestAccounts') return [account];
			if (method === 'eth_chainId') return chain;
			if (method === 'wallet_switchEthereumChain') chain = '0x4cef52';
			return null;
		}
	};
	const link = reactiveLink(
		await browserLink({
			info: { uuid: 'switch-test', name: 'Test Wallet', icon: '', rdns: 'dev.sub3.test' },
			provider
		})
	);
	expect(link.chain).toBe('eip155:1');
	await expect(ensureChain(link, arc)).resolves.toBeUndefined();
	expect(link.chain).toBe('eip155:5042002');
});

test('wallet network and account events update the reactive link already read by checkout', async () => {
	const listeners = new Map<string, (...args: unknown[]) => void>();
	const link = reactiveLink(
		await browserLink({
			info: { uuid: 'event-test', name: 'Test Wallet', icon: '', rdns: 'dev.sub3.test' },
			provider: {
				...wallet(),
				on(event, listener) {
					listeners.set(event, listener);
				}
			}
		})
	);
	expect(link.chain).toBe('eip155:5042002');
	expect(link.accounts).toEqual([account]);
	listeners.get('chainChanged')!('0x1');
	listeners.get('accountsChanged')!(['0xAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA']);
	expect(link.chain).toBe('eip155:1');
	expect(link.accounts).toEqual(['0xaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa']);
});

test('checkout still rejects a wallet that reports success without switching networks', async () => {
	const link = reactiveLink(
		await browserLink({
			info: { uuid: 'unchanged-test', name: 'Test Wallet', icon: '', rdns: 'dev.sub3.test' },
			provider: {
				async request({ method }) {
					if (method === 'eth_requestAccounts') return [account];
					if (method === 'eth_chainId') return '0x1';
					return null;
				}
			}
		})
	);
	await expect(ensureChain(link, arc)).rejects.toThrow(
		'Switch your wallet to Arc Testnet and try again.'
	);
});

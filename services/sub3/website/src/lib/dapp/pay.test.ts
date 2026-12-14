import { describe, expect, it } from 'vitest';
import { providerErrorCode } from '../eip6963';
import { ensureChain } from './pay';
import { WalletRequestError, type WalletLink } from './link';

const ARC_TESTNET = {
	chainId: 5042002,
	name: 'Arc Testnet',
	addEthereumChain: {
		chainId: '0x4cef52',
		chainName: 'Arc Testnet',
		rpcUrls: ['https://rpc.testnet.arc.io']
	}
};

/** A wallet on Base Sepolia that does not know Arc Testnet until it is added, and fails the switch with `unknown`. */
function wallet(
	unknown: () => WalletRequestError,
	{ addsNothing = false, declinesAdd = false } = {}
) {
	const calls: string[] = [];
	let chain = 'eip155:84532';
	let known = false;
	const link = {
		kind: 'browser',
		accounts: ['0xe66a3464d54353582fa323215ce3e88bb209d623'],
		get chain() {
			return chain;
		},
		async request(method: string) {
			calls.push(method);
			if (method === 'wallet_addEthereumChain') {
				if (declinesAdd) throw new WalletRequestError(4001, 'User rejected the request.');
				known = !addsNothing;
			}
			if (method === 'wallet_switchEthereumChain') {
				if (!known) throw unknown();
				chain = 'eip155:5042002';
			}
			return null;
		}
	} as unknown as WalletLink;
	return { link, calls };
}

describe('moving the wallet to the network', () => {
	it.each([
		['4902', () => new WalletRequestError(4902, 'Unrecognized chain ID "0x4cef52".')],
		[
			'-32603 with the message only (MetaMask Mobile)',
			() =>
				new WalletRequestError(
					-32603,
					'Unrecognized chain ID "0x4cef52". Try adding the chain using wallet_addEthereumChain first.'
				)
		],
		['4200 (unsupported)', () => new WalletRequestError(4200, 'Unsupported chain id 0x4cef52')],
		['-32000 (a message only)', () => new WalletRequestError(-32000, 'Chain not found')]
	])('adds a network the wallet does not know: %s', async (_, unknown) => {
		const { link, calls } = wallet(unknown);
		await ensureChain(link, ARC_TESTNET);
		expect(calls).toEqual([
			'wallet_switchEthereumChain',
			'wallet_addEthereumChain',
			'wallet_switchEthereumChain'
		]);
		expect(link.chain).toBe('eip155:5042002');
	});

	it('says how to add the network by hand when the wallet answers the add without adding it', async () => {
		const { link, calls } = wallet(
			() => new WalletRequestError(4902, 'Unrecognized chain ID "0x4cef52".'),
			{ addsNothing: true }
		);
		await expect(ensureChain(link, ARC_TESTNET)).rejects.toThrow(
			'Add it in your wallet by hand (network Arc Testnet, chain ID 5042002, RPC https://rpc.testnet.arc.io)'
		);
		expect(calls).toEqual([
			'wallet_switchEthereumChain',
			'wallet_addEthereumChain',
			'wallet_switchEthereumChain'
		]);
	});

	it.each([
		[4001, 'User rejected the request.'],
		[-32002, 'Request of type wallet_switchEthereumChain already pending'],
		[4100, 'Unauthorized']
	])('does not add the network after %s', async (code, message) => {
		const { link, calls } = wallet(() => new WalletRequestError(code, message));
		await expect(ensureChain(link, ARC_TESTNET)).rejects.toThrow(message);
		expect(calls).toEqual(['wallet_switchEthereumChain']);
	});

	it('does not ask again when the person declines adding the network', async () => {
		const { link, calls } = wallet(() => new WalletRequestError(4902, 'Unrecognized chain ID'), {
			declinesAdd: true
		});
		await expect(ensureChain(link, ARC_TESTNET)).rejects.toThrow('User rejected');
		expect(calls).toEqual(['wallet_switchEthereumChain', 'wallet_addEthereumChain']);
	});
});

describe('provider error codes', () => {
	it('finds 4902 however the wallet reports it', () => {
		expect(providerErrorCode({ code: 4902, message: 'x' })).toBe(4902);
		expect(
			providerErrorCode({
				code: -32603,
				message: 'Internal JSON-RPC error.',
				data: { originalError: { code: 4902 } }
			})
		).toBe(4902);
		expect(
			providerErrorCode({
				code: -32603,
				message:
					'Unrecognized chain ID "0x4cef52". Try adding the chain using wallet_switchEthereumChain first.'
			})
		).toBe(4902);
	});

	it('keeps every other code', () => {
		expect(providerErrorCode({ code: 4001, message: 'User rejected the request.' })).toBe(4001);
		expect(providerErrorCode({ code: -32602, message: 'Invalid params' })).toBe(-32602);
		expect(providerErrorCode(new Error('boom'))).toBe(-32603);
		expect(providerErrorCode(undefined)).toBe(-32603);
	});
});

describe('a browser wallet that reports the unknown network as -32603 (MetaMask Mobile)', () => {
	it('is asked to add the network, and the payment goes on on it', async () => {
		const { browserLink } = await import('./link');
		const calls: string[] = [];
		let chain = '0x14a34';
		let known = false;
		const provider = {
			async request({ method, params }: { method: string; params?: unknown[] }) {
				calls.push(method);
				if (method === 'eth_requestAccounts') return ['0xE66a3464D54353582fa323215CE3E88bB209D623'];
				if (method === 'eth_chainId') return chain;
				if (method === 'wallet_addEthereumChain') {
					known = (params?.[0] as { chainId: string }).chainId === '0x4cef52';
					return null;
				}
				if (method === 'wallet_switchEthereumChain') {
					if (!known)
						throw {
							code: -32603,
							message: 'Internal JSON-RPC error.',
							data: { originalError: { code: 4902 } }
						};
					chain = (params?.[0] as { chainId: string }).chainId;
					return null;
				}
				throw { code: 4200, message: 'Unsupported' };
			}
		};
		const link = await browserLink({
			info: { uuid: 'x', name: 'Test', icon: '', rdns: '' },
			provider
		});
		await ensureChain(link, ARC_TESTNET);
		expect(link.chain).toBe('eip155:5042002');
		expect(calls.filter((m) => m.startsWith('wallet_'))).toEqual([
			'wallet_switchEthereumChain',
			'wallet_addEthereumChain',
			'wallet_switchEthereumChain'
		]);
	});
});

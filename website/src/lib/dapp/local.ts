// The unlocked account belongs only to this repository's isolated local Anvil chain.
import { LOCAL_ANVIL } from '../config';
import { browserLink, WalletRequestError } from './link';

export async function localWallet() {
	if (!import.meta.env.DEV || !LOCAL_ANVIL)
		throw new Error(
			'The local test wallet exists only on the Anvil stack (npm run dev -- --anvil).'
		);
	let id = 0;
	const request = async ({ method, params }: { method: string; params?: unknown }) => {
		if (method === 'wallet_getCapabilities')
			throw new WalletRequestError(4200, 'Batch calls are not supported by the local test wallet.');
		if (method === 'wallet_switchEthereumChain') {
			const target = (params as { chainId: string }[])?.[0]?.chainId;
			if (target !== '0x7a69')
				throw new WalletRequestError(
					4902,
					'The local test wallet only supports Local Anvil (31337).'
				);
			return null;
		}
		const response = await fetch('/__local/rpc', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({
				jsonrpc: '2.0',
				id: ++id,
				method: method === 'eth_requestAccounts' ? 'eth_accounts' : method,
				params: params ?? []
			})
		});
		if (!response.ok)
			throw new Error('Start the local stack with npm run dev before using the local test wallet.');
		const body = (await response.json()) as {
			result?: unknown;
			error?: { code: number; message: string };
		};
		if (body.error) throw new WalletRequestError(body.error.code, body.error.message, method);
		return body.result;
	};
	if ((await request({ method: 'eth_chainId' })) !== '0x7a69')
		throw new Error('The local RPC is not the expected Anvil chain (31337).');
	const link = await browserLink({
		info: { uuid: 'local-anvil', name: 'Local test wallet', icon: '', rdns: 'local.sub3' },
		provider: { request }
	});
	link.kind = 'local';
	return link;
}

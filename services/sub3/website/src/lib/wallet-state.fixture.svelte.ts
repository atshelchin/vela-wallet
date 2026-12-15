import type { WalletLink } from './dapp/link';

// Match the wallet link held by checkout and the dashboard.
export function reactiveLink(value: WalletLink): WalletLink {
	const link = $state(value);
	return link;
}

// Match the reactive network metadata held by checkout and the dashboard.
export function chainParams() {
	const params = $state([
		{
			chainId: '0x4cef52',
			chainName: 'Arc Testnet',
			nativeCurrency: { name: 'USDC', symbol: 'USDC', decimals: 18 },
			rpcUrls: ['https://rpc.testnet.arc.network']
		}
	]);
	return params;
}

import { expect, test, vi } from 'vitest';
import { ensureChain } from './dapp/pay';
import { evm } from './walletpair/networks/evm';
import type { WalletLink } from './dapp/link';
import type { Network } from './api';
const metadata = {
	chainId: '0x7a69',
	chainName: 'Local Anvil',
	nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
	rpcUrls: ['http://127.0.0.1:8547']
};
test('phone requests retain HTTPS validation and explain a computer-local network before sending', async () => {
	const state = { chain: 'eip155:5042002', accounts: [`0x${'11'.repeat(20)}`] };
	expect(evm.functions.wallet_addEthereumChain.check([metadata], state)?.code).toBe(-32602);
	const request = vi.fn();
	const link = {
		kind: 'phone',
		chain: state.chain,
		accounts: state.accounts,
		request
	} as WalletLink;
	const chain = {
		environment: 'local',
		chainId: 31337,
		name: 'Local Anvil',
		symbol: 'mUSDC',
		token: '0x0000000000000000000000000000000000000001',
		contract: '0x0000000000000000000000000000000000000002',
		addEthereumChain: metadata
	} as unknown as Network;
	await expect(ensureChain(link, chain)).rejects.toThrow('Local test wallet');
	expect(request).not.toHaveBeenCalled();
});

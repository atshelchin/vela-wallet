// The bridge's signer: the Wallet side of WalletPair forwarding each eip155 function to the wallet app's injected
// provider (EIP-1193). Keys, confirmation, signing and broadcasting all stay in the wallet app; it also shows the
// user what is signed, decoded from the bytes (WalletPair core §8).

import { providerErrorCode, type Eip1193Provider } from '../eip6963';
import { chainOf, evm } from '../walletpair/networks/evm';
import { ErrorCode, type Json } from '../walletpair/protocol';
import { WalletError, type Signer } from '../walletpair/wallet';

/** Functions forwarded unchanged. Those with an effect are marked before they are handed over (wallet.ts). */
const FORWARDED = new Set([
	'personal_sign',
	'eth_signTypedData_v4',
	'eth_sendTransaction',
	'wallet_sendCalls',
	'wallet_getCallsStatus',
	'wallet_getCapabilities'
]);
const EFFECTS = new Set(['eth_sendTransaction', 'wallet_sendCalls']);

export interface InjectedSigner extends Signer {
	provider: Eip1193Provider;
}

function asWalletError(error: unknown): WalletError {
	// A network the wallet does not know stays 4902 on its way to the DApp side, which then adds it.
	const message = (error as { message?: unknown })?.message;
	return new WalletError(
		providerErrorCode(error),
		typeof message === 'string' ? message : 'The wallet failed'
	);
}

export async function currentChain(provider: Eip1193Provider): Promise<string> {
	return chainOf((await provider.request({ method: 'eth_chainId' })) as string);
}

export function injectedSigner(
	provider: Eip1193Provider,
	accounts: string[],
	chain: string
): InjectedSigner {
	const forward = async (method: string, params: unknown): Promise<Json> => {
		try {
			return ((await provider.request({ method, params })) ?? null) as Json;
		} catch (error) {
			throw asWalletError(error);
		}
	};

	return {
		network: evm,
		provider,
		chain,
		accounts,
		async perform(method, params, context) {
			if (method === 'wallet_switchEthereumChain') {
				await forward(method, params);
				context.setChain(await currentChain(provider));
				return null;
			}
			if (method === 'wallet_addEthereumChain') {
				await forward(method, params);
				context.setChain(await currentChain(provider));
				return null;
			}
			if (!FORWARDED.has(method))
				throw new WalletError(ErrorCode.Unsupported, `Unsupported: ${method}`);
			if (
				method === 'personal_sign' ||
				method === 'eth_signTypedData_v4' ||
				method === 'eth_sendTransaction'
			) {
				// The wallet app must act on the chain the DApp side saw (core §8, evm.md §2).
				if ((await currentChain(provider)) !== context.state.chain) {
					throw new WalletError(ErrorCode.ChainMismatch, 'The wallet is on another chain');
				}
			}
			if (EFFECTS.has(method)) context.beginEffect();
			return forward(method, params);
		}
	};
}

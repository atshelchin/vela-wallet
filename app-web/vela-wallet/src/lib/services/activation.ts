/**
 * Spec 111: is this wallet active on Ethereum? — the one read behind the
 * activation gate (B8), the home's "Activate on Ethereum" card and the
 * machines' `ReadActivation`.
 *
 * `eth_getCode(address)` on chain 1 through the RPC pool; what the answer
 * MEANS is the core's (`activationFromCode`): code is `active`, none is
 * `not_active`, no node answering is `unknown` — which never counts as
 * active. `active` is permanent (a Safe cannot be undeployed), so an account
 * the device already knows as activated is not read again.
 */
import { activationFromCode } from '#lib/core/kernels.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { rpcCall } from './rpc-adapter';

/** Ethereum mainnet — where every wallet's configuration lives (D3). */
export const ACTIVATION_CHAIN_ID = 1;

/** What a read learned, for the session to cache (`ActivationKnown`). */
type Listener = (address: string, activation: Activation) => void;
const listeners = new Set<Listener>();

/**
 * Hear every activation a read learns — the session subscribes, so whatever
 * screen asked (the home, a send, a dApp request), an `active` wallet is
 * cached on its record once.
 */
export function onActivationLearned(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/**
 * Does this device already know `address` as active (`Account.activated`,
 * the core's cache)? Read from storage, so any document of the origin sees
 * what another learned. Never throws.
 */
export function knownActive(address: string): boolean {
	try {
		const lower = address.toLowerCase();
		return loadAccounts().some(
			(account) => account.address.toLowerCase() === lower && account.activated === true
		);
	} catch {
		return false;
	}
}

/**
 * Read `address`'s activation on Ethereum. `known` is the account record's
 * cached `activated` — `true` answers at once. Never throws: a read no node
 * answered is `unknown`.
 */
export async function readActivation(
	address: string,
	known = knownActive(address)
): Promise<Activation> {
	if (known) return 'active';
	let code: string | null;
	try {
		const response = await rpcCall('eth_getCode', [address, 'latest'], ACTIVATION_CHAIN_ID);
		code = !response.error && typeof response.result === 'string' ? response.result : null;
	} catch {
		code = null;
	}
	const activation = activationFromCode(code);
	for (const listener of listeners) {
		try {
			listener(address, activation);
		} catch {
			// A listener's trouble is its own.
		}
	}
	return activation;
}

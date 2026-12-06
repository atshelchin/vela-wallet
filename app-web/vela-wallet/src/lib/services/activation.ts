/**
 * Spec 111: is this wallet active on Ethereum? — the one read behind the
 * activation gate (B8), the home's "Activate on Ethereum" card and the
 * machines' `ReadActivation`.
 *
 * One `eth_getCode(address, "latest")` on chain 1 through the RPC pool — the
 * pool's one endpoint that answers (it fails over on a transport failure; it
 * does not ask a second node to agree). The answer goes to the core as the
 * node gave it (`readChain`: the result verbatim, a JSON-RPC error as an
 * error, nothing as `unreachable`), and what it MEANS is the core's
 * (`activationFromAnswer`): code is `active`; no code is `not_active`; a
 * node's error, a result that is not hex, or no node answering is `unknown`,
 * which never counts as active. `active` is permanent (a Safe cannot be
 * undeployed), so an account the device already knows as activated is not
 * read again.
 *
 * Activation is a gate, not a key source: on another network the wallet's
 * keys are read from Ethereum and must derive its address before anything is
 * built from them (spec 111 B10), so a node that claims code it does not
 * have opens the gate onto a refusal, not onto someone else's keys.
 */
import { activationFromAnswer } from '#lib/core/kernels.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import { readChain } from '#lib/onboarding/core/chain-read.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';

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
	let activation: Activation;
	try {
		activation = activationFromAnswer(
			await readChain(ACTIVATION_CHAIN_ID, { type: 'get_code', address })
		);
	} catch {
		// `readChain` answers `unreachable` rather than throw; anything else
		// here read nothing.
		activation = 'unknown';
	}
	for (const listener of listeners) {
		try {
			listener(address, activation);
		} catch {
			// A listener's trouble is its own.
		}
	}
	return activation;
}

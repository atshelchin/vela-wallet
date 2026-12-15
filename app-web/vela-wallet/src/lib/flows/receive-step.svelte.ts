/**
 * Spec 112 (K7): is the network Receive shows in step with Ethereum's
 * record? A network that is not still answers, where the account is not
 * deployed, to the founding keys (a removed one included) — or, where it
 * is, to keys Ethereum no longer lists. Receive warns there.
 *
 * Only an account whose keys or m changed is asked (the stored `current`):
 * every other account is the founding set everywhere, in step by
 * construction, and reads nothing. The judgement is the core's
 * (`networkUpdatePlan` against the record as this device last read it).
 */
import { networkUpdatePlan, type AccountRecord } from '#lib/core/keys.ts';
import type { Account } from '#lib/core/generated/Account.ts';
import type { NetworkReading } from '#lib/core/generated/NetworkReading.ts';
import type { NetworkPlan } from '#lib/core/generated/NetworkPlan.ts';
import { readNetworkOwners, storedAccount } from '#lib/services/signers.ts';

/** The record as the stored account knows it; `null` when it holds no change. */
export function storedRecord(account: Account): AccountRecord | null {
	if (account.current == null) return null;
	const founding = account.founding ?? null;
	const key0 = founding?.keys[0] ?? account.keys[0]?.public_key_hex ?? account.public_key_hex;
	return {
		address: account.address.toLowerCase(),
		key0,
		current: account.current,
		founding: founding && { keys: founding.keys, threshold: founding.threshold, source: 'derived' }
	};
}

/**
 * Whether a network read as `reading` is out of step with `account`'s record:
 * it needs an update, or it is not deployed and the founding set (the keys
 * that would control it) is not the current set. `false` when nothing can be
 * said (unread) or nothing changed.
 */
export function outOfStep(account: Account, chainId: number, reading: NetworkReading): boolean {
	const record = storedRecord(account);
	if (record === null || chainId === 1) return false;
	const out = networkUpdatePlan(record, [{ chain_id: chainId, reading }]);
	if (out.type !== 'plans') return false;
	const plan: NetworkPlan | undefined = out.plans[0];
	if (plan === undefined) return false;
	if (plan.type === 'needs_update' || plan.type === 'needs_deploy_and_update') return true;
	// Not deployed and the founding set unread: the record changed (it has a
	// current set), so the founding keys there are not the current ones.
	return (
		plan.type === 'unknown' && plan.reason === 'founding_unread' && reading.type === 'not_deployed'
	);
}

class ReceiveStep {
	#out = $state<Record<string, boolean>>({});
	#asked = new Set<string>();

	/** Out of step, as last read (`false` until read); asks once per address and network. */
	notInStep(address: string | undefined, chainId: number | undefined): boolean {
		if (!address || chainId === undefined) return false;
		const key = `${address.toLowerCase()}:${chainId}`;
		if (!this.#asked.has(key)) {
			this.#asked.add(key);
			void this.#check(address, chainId, key);
		}
		return this.#out[key] === true;
	}

	async #check(address: string, chainId: number, key: string): Promise<void> {
		const account = storedAccount(address);
		if (account === undefined || storedRecord(account) === null || chainId === 1) return;
		try {
			const reading = await readNetworkOwners(address, chainId);
			this.#out = { ...this.#out, [key]: outOfStep(account, chainId, reading) };
		} catch {
			// Unread: nothing said, and asked again next time Receive opens.
			this.#asked.delete(key);
		}
	}

	/** After an update: read again. */
	forget(address?: string): void {
		this.#asked.clear();
		if (address === undefined) this.#out = {};
	}
}

export const receiveStep = new ReceiveStep();

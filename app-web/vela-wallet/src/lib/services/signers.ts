/**
 * Spec 112 (K6, K9): who signs for an account on a network — read, not
 * assumed, for any account that does not sign plainly.
 *
 * An account that signs plainly (m = 1 and its keys never changed, as every
 * account before m-of-n) reads NOTHING here: every function returns `null`
 * for it at once, and the signing paths stay byte for byte what they were.
 *
 * For any other account the network's owners and threshold are read
 * (`networkOwnersStep`: `eth_getCode`, `getOwners()`, `getThreshold()`) and
 * resolved by the core to the account's keys (`accountSigners`) — or, where
 * the account is not deployed, to its founding set (K6: validation then runs
 * against the owners its deployment writes). The answer is kept briefly so
 * an estimate, its dummy signature, the validity window and the signature
 * that follow agree on one owner set.
 */
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import type { Account } from '#lib/core/generated/Account.ts';
import {
	accountSigners,
	networkOwnersStep,
	signsPlainly,
	type NetworkReading,
	type OwnerSet,
	type OwnersDone
} from '#lib/core/keys.ts';
import { runWalk } from './core-walk';

/** How long a read owner set is used without asking again. */
const FRESH_MS = 60_000;

interface Kept {
	signers: OwnerSet;
	reading: NetworkReading;
	atMs: number;
}

const kept = new Map<string, Kept>();
const keyOf = (account: string, chainId: number) => `${account.toLowerCase()}:${chainId}`;

/** The owners of a network could not be read: nothing is signed against a guess. */
export class SignersUnreadableError extends Error {
	constructor(readonly chainId: number) {
		super(`This wallet's keys on chain ${chainId} could not be read`);
		this.name = 'SignersUnreadableError';
	}
}

/** The stored record of `account`, when this device holds one. */
export function storedAccount(account: string): Account | undefined {
	const wanted = account.toLowerCase();
	try {
		return loadAccounts().find((a) => a.address.toLowerCase() === wanted);
	} catch {
		// No storage here (a worker, a test): no record, and so nothing read.
		return undefined;
	}
}

/** Does this account sign as before m-of-n (nothing read first)? Unknown accounts do. */
export function accountSignsPlainly(account: string): boolean {
	const stored = storedAccount(account);
	return stored === undefined || signsPlainly(stored);
}

/** Read `chainId`'s owners for `account` (one walk). */
export async function readNetworkOwners(account: string, chainId: number): Promise<NetworkReading> {
	const done = await runWalk<OwnersDone>((answers) => networkOwnersStep(account, chainId, answers));
	return done?.reading ?? { type: 'unreadable' };
}

/**
 * The owners that check a signature by `account` on `chainId`: `null` for an
 * account that signs plainly; otherwise read (or kept from a read under a
 * minute old). Throws {@link SignersUnreadableError} when they cannot be said.
 */
export async function ensureSigners(account: string, chainId: number): Promise<OwnerSet | null> {
	const stored = storedAccount(account);
	if (stored === undefined || signsPlainly(stored)) return null;
	const key = keyOf(account, chainId);
	const hit = kept.get(key);
	if (hit && Date.now() - hit.atMs < FRESH_MS) return hit.signers;
	const reading = await readNetworkOwners(account, chainId);
	const signers = accountSigners(stored, reading);
	if (signers === null) throw new SignersUnreadableError(chainId);
	kept.set(key, { signers, reading, atMs: Date.now() });
	return signers;
}

/** What {@link ensureSigners} last read for `account` on `chainId`, without asking. */
export function signersKept(account: string, chainId: number): OwnerSet | null {
	if (accountSignsPlainly(account)) return null;
	return kept.get(keyOf(account, chainId))?.signers ?? null;
}

/** The reading behind it (deployed or not), without asking. */
export function readingKept(account: string, chainId: number): NetworkReading | null {
	return kept.get(keyOf(account, chainId))?.reading ?? null;
}

/** Forget what was read: after a key change, or for tests. */
export function forgetSigners(account?: string): void {
	if (account === undefined) {
		kept.clear();
		return;
	}
	const prefix = `${account.toLowerCase()}:`;
	for (const key of [...kept.keys()]) if (key.startsWith(prefix)) kept.delete(key);
}

/**
 * Spec 112: the collection a signature by `account` on `chainId` needs —
 * `null` for an account that signs plainly (or whose owners were not read
 * for this operation), which then signs exactly as before.
 */
export function collectionFor(
	account: string,
	chainId: number,
	operation: { userOp: Record<string, string> } | null
): {
	use:
		{ type: 'user_operation'; valid_after: number; valid_until: number } | { type: 'safe_message' };
	signers: OwnerSet;
	foundingSigns: boolean;
} | null {
	const signers = signersKept(account, chainId);
	if (signers === null) return null;
	const stored = storedAccount(account);
	const changed = stored?.current != null;
	const foundingSigns = changed && readingKept(account, chainId)?.type === 'not_deployed';
	if (operation === null) return { use: { type: 'safe_message' }, signers, foundingSigns };
	return {
		use: {
			type: 'user_operation',
			valid_after: Number(operation.userOp.validAfter ?? '0'),
			valid_until: Number(operation.userOp.validUntil ?? '0')
		},
		signers,
		foundingSigns
	};
}

/**
 * Spec 112: the browser's services behind the Keys screen's changes
 * ({@link KeyChangeController}), and the one controller Settings uses.
 */
import type { Account } from '#lib/core/generated/Account.ts';
import {
	accountAfterMigration,
	accountAnnotateRecord,
	accountThreshold,
	accountWithCurrent,
	accountWithRecord,
	keyChangeBuild,
	networkUpdatePlan
} from '#lib/core/keys.ts';
import { forgetSigners } from '#lib/services/signers.ts';
import { PasskeyError } from '#lib/onboarding/core/passkey.ts';
import { networkSpace } from '#lib/network-space/network-space.svelte.ts';
import { readAccountRecord } from '#lib/services/account-record.ts';
import { submitAccountUpdate, UpdateFeeUnpayableError } from '#lib/services/account-update.ts';
import { readActivation } from '#lib/services/activation.ts';
import { chainName, DEFAULT_NETWORKS, getCustomChainIdsSync } from '#lib/services/networks.ts';
import { readNetworkOwners, storedAccount } from '#lib/services/signers.ts';
import { session } from '#lib/session/core/session.svelte.ts';
import { PageHandoffError } from '#lib/signing/page-handoff.svelte.ts';
import {
	openSignThisInPress,
	signThisDoor,
	signThisWindowHeld,
	releaseSignThisWindow
} from '#lib/signing/signthis-handoff.svelte.ts';
import { prepareSignThisFor, signsOnSignThis } from '#lib/signing/signthis-route.ts';
import {
	KeyChangeController,
	type KeyChangeDeps,
	type StepFailure,
	type UsedNetwork
} from './key-change.svelte';
import { createAccountKey } from './new-key';
import { receiveStep } from '#lib/flows/receive-step.svelte.ts';

/**
 * The networks the account is used on (K7): Ethereum and the other built-in
 * mainnets, the built-in testnets while the person is in the testnet space,
 * and every network the person added.
 */
export function usedNetworks(): UsedNetwork[] {
	const testnets = networkSpace.current === 'testnet';
	const builtin = DEFAULT_NETWORKS.filter((n) => !n.isTestnet || testnets).map((n) => n.chainId);
	const ids = [...new Set([...builtin, ...getCustomChainIdsSync()])];
	return ids.map((chainId) => ({ chainId, name: chainName(chainId) }));
}

/** What a step that did not land says; `null` for the person's own no. */
export function failureOf(error: unknown): StepFailure | null {
	if (error instanceof PasskeyError && error.kind === 'cancelled') return null;
	if (error instanceof PageHandoffError && error.byPerson) return null;
	if (error instanceof UpdateFeeUnpayableError) return 'unpayable';
	return 'failed';
}

export const browserKeyChangeDeps: KeyChangeDeps = {
	activation: (address) => readActivation(address),
	readRecord: (address) => readAccountRecord(address),
	annotate: (address, record) => {
		const stored = storedAccount(address);
		return stored === undefined ? record : accountAnnotateRecord(stored, record);
	},
	storeFounding: (address, record) => {
		const stored = storedAccount(address);
		if (stored === undefined || record.founding == null) return;
		const next = accountWithRecord(stored, record);
		if (next !== null) session.accountKeysKnown(address, next);
	},
	learnMigration: (address, resulting, added, rpId) => {
		const stored = storedAccount(address);
		if (stored === undefined) return;
		const next = accountAfterMigration(stored, resulting, added, rpId);
		if (next !== null) session.accountKeysKnown(address, next);
		// Every network's owners are read again, for the new keys' rpId.
		forgetSigners(address);
	},
	readOwners: (address, chainId) => readNetworkOwners(address, chainId),
	build: (record, change) => keyChangeBuild(record, change),
	plan: (record, networks) => networkUpdatePlan(record, networks),
	networks: usedNetworks,
	threshold: (account: Account) => {
		try {
			return accountThreshold(account);
		} catch {
			// The core is not loaded yet: the device knows no m but 1.
			return 1;
		}
	},
	signsOnSignThis: (address) => signsOnSignThis(address, ''),
	prepareDoor: (address, again = false) => void prepareSignThisFor(address, '', again),
	openInPress: (requests = 1) => openSignThisInPress(undefined, requests),
	createKey: async (input) => {
		try {
			return await createAccountKey(input);
		} finally {
			// A window the press held for a key that was never asked for —
			// unless more keys follow in it (a move to new passkeys).
			if (!input.keepWindow && signThisWindowHeld()) releaseSignThisWindow();
		}
	},
	submit: async (address, chainId, calls) => {
		const sent = await submitAccountUpdate(address, chainId, calls);
		// Receive's not-in-step warning reads again (K7).
		receiveStep.forget(address);
		return sent;
	},
	learn: (address, resulting, added) => {
		const stored = storedAccount(address);
		if (stored === undefined) return;
		const next = accountWithCurrent(stored, resulting, added);
		if (next !== null) session.accountKeysKnown(address, next);
	},
	failureOf
};

/** The Keys screen's changes, for the account Settings shows. */
export const keyChange = new KeyChangeController(browserKeyChangeDeps);

/** The SignThis page's check, as the screen draws a button that opens it. */
export function keyChangeDoor(address: string | null): 'none' | 'checking' | 'ready' | 'failed' {
	if (address === null || !signsOnSignThis(address, '')) return 'none';
	return signThisDoor.phase === 'idle' ? 'checking' : signThisDoor.phase;
}

/**
 * The session machine's only contact with the outside world.
 *
 * Seven operations, all storage. The machine is app-resident — constructed
 * once per page load and outliving every screen — because "which wallet is
 * this browser signed into" is not a property of any one screen.
 *
 * Spec 111: there is no registry publish any more, so no outbox and no
 * landing watch. What the session learns from the chain — that a wallet is
 * active on Ethereum — arrives as an event (`activation_known`), and the
 * machine answers it with an ordinary `save_account`.
 */

import * as Storage from '#lib/onboarding/core/storage.ts';
import type { SessionOperation } from '../generated/SessionOperation';
import type { SessionShellResult } from '../generated/SessionShellResult';

export type SessionEffect = { id: number; operation: SessionOperation };

export async function executeSession(effect: SessionEffect): Promise<SessionShellResult> {
	const operation = effect.operation;
	switch (operation.type) {
		// The restore reads strictly (settings set-21): a list that cannot be
		// read throws, and answers `accounts_unavailable` — never "no accounts".
		case 'load_accounts':
			return { type: 'accounts_loaded', accounts: Storage.loadAccountsForRestore() };

		case 'load_active_index':
			return { type: 'active_index_loaded', index: Storage.loadActiveIndex() };

		case 'save_account':
			Storage.saveAccount(operation.account);
			return { type: 'account_saved' };

		case 'save_active_index':
			Storage.saveActiveIndex(operation.index);
			return { type: 'active_index_saved' };

		case 'remove_account':
			Storage.removeAccount(operation.address);
			return { type: 'account_removed' };

		case 'clear_signed_in_wallet':
			Storage.clearSignedInWallet();
			return { type: 'signed_in_wallet_cleared' };

		case 'clear_extension_cache':
			// No browser extension shares this origin's storage, so there is no
			// snapshot to drop. Answering rather than skipping keeps the core's
			// sequence intact — a shell that silently ignored an operation would
			// leave it waiting.
			return { type: 'extension_cache_cleared' };

		default: {
			const never: never = operation;
			throw new Error(`unhandled session operation: ${JSON.stringify(never)}`);
		}
	}
}

/**
 * What each operation answers with when it threw.
 *
 * Every write here is best effort by the core's own design: a storage failure
 * leaves the session correct in memory, and the next launch reads whatever
 * actually landed. Only the account read has a failure variant, because a
 * failed read is a fact the core has to reason about.
 */
export function sessionFailure(effect: SessionEffect): SessionShellResult {
	const operation = effect.operation;
	switch (operation.type) {
		case 'load_accounts':
			return { type: 'accounts_unavailable' };
		case 'load_active_index':
			// No failure variant: the shell's read already maps missing, garbage
			// and errors to 0.
			return { type: 'active_index_loaded', index: 0 };
		case 'save_account':
			return { type: 'account_saved' };
		case 'save_active_index':
			return { type: 'active_index_saved' };
		case 'remove_account':
			// The list is unchanged, and the core's own state already dropped
			// the row: answering keeps the sequence going, and the next write
			// re-states the truth.
			return { type: 'account_removed' };
		case 'clear_signed_in_wallet':
			return { type: 'signed_in_wallet_cleared' };
		case 'clear_extension_cache':
			return { type: 'extension_cache_cleared' };
		default: {
			const never: never = operation;
			throw new Error(`no failure variant for session operation: ${JSON.stringify(never)}`);
		}
	}
}

/**
 * "Approve with AirKeys" (spec 110 I4), from the proposal's sheet to the
 * proposals machine and back. The press goes the way "Sign with another
 * wallet" goes — the review's gate, the machine's `approve_outside` — and
 * says first which member it is for ({@link AirKeysSigning.expect}). The
 * machine's request for an outside approval (`outside_sign`) is then
 * answered by camera instead of PeerConnect when it names that member
 * ({@link AirKeysSigning.claim}): the screens (`AirKeysApprove`, mounted by
 * the multisig host) show the request and film the answer, and the approval
 * goes back as the outside session's (`outside_answered`), which the machine
 * checks again and puts in the mailbox. Nothing in the machine changes.
 *
 * Also the accounts this device learned (B41), as state the screens follow.
 */
import type { OutsideSessionOutcome } from '../generated/OutsideSessionOutcome';
import type { OutsideSessionRequest } from '../generated/OutsideSessionRequest';
import { keep, keptFor, type AirKeysAccount } from './core';

const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/** An approval asked of an AirKeys phone: shown by `AirKeysApprove`. */
export interface AirKeysRequest {
	chainId: number;
	safe: string;
	tx: unknown;
	safeTxHash: string;
	/** The member asked, as this device learned it. */
	account: AirKeysAccount;
	/** How it ended: the approval, or `cancelled`. */
	settle(outcome: OutsideSessionOutcome): void;
}

class AirKeysSigning {
	/** The request on screen, or `null`. */
	request = $state.raw<AirKeysRequest | null>(null);
	/** Bumped when an account is learned: who is an AirKeys member is read again. */
	#learned = $state(0);
	/** The press waiting for the machine's request: which proposal, which member. */
	#expected: { chainId: number; safeTxHash: string; owner: string } | null = null;

	/** The account this device learned for `address`, or `null` (B42). */
	accountOf(address: string): AirKeysAccount | null {
		void this.#learned;
		try {
			return keptFor(address);
		} catch {
			// the core is not loaded yet: nothing is offered on a guess
			return null;
		}
	}

	/** Keep what a filmed `accounts` code named (B41). */
	learn(accounts: AirKeysAccount[]): void {
		keep(accounts);
		this.#learned++;
	}

	/** "Approve with AirKeys" was pressed for `owner` on this proposal. */
	expect(chainId: number, safeTxHash: string, owner: string): void {
		this.#expected = { chainId, safeTxHash, owner };
	}

	/** The press is over (the machine answered, or refused before asking). */
	forget(safeTxHash: string): void {
		if (this.#expected && same(this.#expected.safeTxHash, safeTxHash)) this.#expected = null;
	}

	/**
	 * The machine's request for an outside approval: answered here when it is
	 * the one the press was for and it names that member; `null` otherwise
	 * (the outside wallet's sheet answers it, as before).
	 */
	claim(request: OutsideSessionRequest): Promise<OutsideSessionOutcome> | null {
		const expected = this.#expected;
		if (
			!expected ||
			request.send !== null ||
			expected.chainId !== request.chainId ||
			!same(expected.safeTxHash, request.safeTxHash)
		)
			return null;
		this.#expected = null;
		const account = this.accountOf(expected.owner);
		if (!account || !request.owners.some((o) => same(o, expected.owner)))
			return Promise.resolve({ kind: 'cancelled' });
		this.request?.settle({ kind: 'cancelled' });
		return new Promise<OutsideSessionOutcome>((resolve) => {
			const mine: AirKeysRequest = {
				chainId: request.chainId,
				safe: request.safe,
				tx: request.tx,
				safeTxHash: request.safeTxHash,
				account,
				settle: (outcome) => {
					if (this.request === mine) this.request = null;
					resolve(outcome);
				}
			};
			this.request = mine;
		});
	}
}

export const airkeysSigning = new AirKeysSigning();

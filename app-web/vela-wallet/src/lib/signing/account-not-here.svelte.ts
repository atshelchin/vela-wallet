/**
 * Spec 110 D1, stage 3: the account a signature was asked for has no record
 * on this device that this build can read — another tab removed it, or a
 * newer build wrote it — so nothing was signed (`AccountNotHereError` in
 * `sign-challenge.ts`). The sheet that asked says so in its own sentence;
 * this is which account it was, for the sheet on screen.
 */
class AccountNotHere {
	/** The account whose last signature was refused for that, lowercase; `null` for none. */
	address = $state<string | null>(null);
}

export const accountNotHere = new AccountNotHere();

/** The signature for `address` was refused: its record is not here. */
export function markAccountNotHere(address: string): void {
	accountNotHere.address = address.toLowerCase();
}

/** A new attempt, or a new sheet: nothing to say. */
export function clearAccountNotHere(): void {
	accountNotHere.address = null;
}

/** Whether the last signature for `address` was refused because its record is not here. */
export function notHere(address: string | null | undefined): boolean {
	return !!address && accountNotHere.address === address.toLowerCase();
}

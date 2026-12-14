/**
 * Every statement the SignThis panel makes about a request, with its evidence grade, decided here
 * (pure, tested) and only worded by the panel. Elume's rule holds: a statement is never shown
 * with more certainty than it has, and the panel never gives a verdict.
 *
 * - Verified: computed here from the request bytes by the vendored SignThis code (the challenge,
 *   its comparison with `expect`, the calls the signed callData encodes, the highest fee, an
 *   account creation's owners, threshold and setup as the signed initCode encodes them).
 * - Claim: the requester's word (`claims`, the rpId it expects, names SignThis cannot check).
 * - Inference: what a contract does with what is signed, by its published code or a standard
 *   (Safe4337Module executes the calls; a Safe counts a SafeMessage as its ERC-1271 signature; an
 *   account's execute function makes its calls; the sender and chain of a user operation hash are
 *   the values at those positions of EntryPoint's getUserOpHash).
 * - Inconclusive: what the report below does not establish (the 4337 path is not run; the
 *   deployment, the validity window and the fee are not applied in the run; whether a creation's
 *   factory deploys the account at the SafeOp's address; what its setup's delegatecall does), and
 *   calls found inside a hash that nothing attributes to an account.
 * - Simulated: only ever the engine's own, in the report below; never stated here.
 */
import type { BasisKind } from '#lib/explain/types.ts';
import type { Derivation } from './derive.ts';
import type { SignThisRead } from './read.ts';

export type StatementId =
	| 'challenge'
	| 'challenge-equal'
	| 'challenge-differs'
	| 'stopped'
	| 'rp'
	| 'claims'
	| 'fee'
	| 'derivation-checks'
	| 'derivation-failed'
	| 'executes'
	| 'atomic'
	| 'erc1271'
	| 'approves'
	| 'signer-assumed'
	| 'run-not-4337'
	| 'gas'
	| 'gas-paymaster'
	| 'window'
	| 'undeployed'
	| 'creation'
	| 'creation-address'
	| 'creation-setup'
	| 'userop-attributed'
	| 'executes-account'
	| 'atomic-account'
	| 'run-account'
	| 'none-text'
	| 'none-create'
	| 'none-unattributed'
	| 'none-other';

export interface Statement {
	id: StatementId;
	basis: BasisKind;
}

const s = (id: StatementId, basis: BasisKind): Statement => ({ id, basis });

/**
 * The statements, in the order the panel shows them. `mode`: which engine request is explained
 * for a SafeOp, its calls (default) or the SafeOp as a user operation (the engine then states its
 * own limits of a user operation's run, so the calls' limits are not repeated).
 */
export function statementsOf(
	read: SignThisRead,
	d: Derivation,
	mode: 'calls' | 'userOp' = 'calls'
): Statement[] {
	const out: Statement[] = [];
	if (read.stopped) return [s('stopped', 'Verified')];
	out.push(s('challenge', 'Verified'));
	out.push(read.matches ? s('challenge-equal', 'Verified') : s('challenge-differs', 'Verified'));
	if (read.rpId !== null) out.push(s('rp', 'Claim'));
	if ((read.prepared?.claims.length ?? 0) > 0) out.push(s('claims', 'Claim'));
	// A SafeOp that creates the account: what the signed bytes encode, and what is not known of it.
	const creation = read.reading?.creation ?? null;
	if (creation) {
		out.push(s('creation', 'Verified'));
		out.push(s('creation-address', 'Inconclusive'));
		if (creation.setup) out.push(s('creation-setup', 'Inconclusive'));
	}
	if (d.kind === 'none') {
		const none: Record<string, StatementId> = {
			text: 'none-text',
			create: 'none-create',
			unattributed: 'none-unattributed'
		};
		out.push(s(none[d.why] ?? 'none-other', 'Inconclusive'));
		return out;
	}
	if (d.safeOp?.maxFeeWei || d.userOp) out.push(s('fee', 'Verified'));
	if ((d.shape === 'safe-op' || d.shape === 'user-op') && (mode === 'userOp' || !d.execution)) {
		out.push(
			s(
				d.asUserOpChecks ? 'derivation-checks' : 'derivation-failed',
				d.asUserOpChecks ? 'Verified' : 'Inconclusive'
			)
		);
		if (d.userOp && d.asUserOpChecks) out.push(s('userop-attributed', 'Inference'));
		return out;
	}
	if (!d.checks) {
		out.push(s('derivation-failed', 'Inconclusive'));
		return out;
	}
	out.push(s('derivation-checks', 'Verified'));
	switch (d.shape) {
		case 'safe-op':
			if (d.execution) {
				out.push(s('executes', 'Inference'));
				if (d.execution.calls.length > 1) out.push(s('atomic', 'Inference'));
				out.push(s('run-not-4337', 'Inconclusive'));
			}
			if (d.safeOp) {
				out.push(d.safeOp.paymaster ? s('gas-paymaster', 'Inconclusive') : s('gas', 'Inference'));
				out.push(s('window', 'Inconclusive'));
				if (d.safeOp.deploys) out.push(s('undeployed', 'Inconclusive'));
			}
			break;
		case 'user-op':
			out.push(s('userop-attributed', 'Inference'));
			out.push(s('executes-account', 'Inference'));
			if ((d.execution?.calls.length ?? 0) > 1) out.push(s('atomic-account', 'Inference'));
			out.push(s('run-account', 'Inconclusive'));
			if (d.userOp) {
				out.push(d.userOp.paymaster ? s('gas-paymaster', 'Inconclusive') : s('gas', 'Inference'));
				if (d.userOp.initCodeBytes > 0) out.push(s('undeployed', 'Inconclusive'));
			}
			break;
		case 'safe-tx':
			out.push(s('signer-assumed', 'Inference'));
			break;
		case 'message':
		case 'typed-data':
			out.push(s('erc1271', 'Inference'));
			break;
		case 'approval':
			out.push(s('approves', 'Inference'));
			break;
	}
	return out;
}

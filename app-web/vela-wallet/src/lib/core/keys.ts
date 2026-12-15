/**
 * Spec 112 (keys and threshold): the core's m-of-n, record and key-change
 * rules, behind typed functions. Every decision is the core's
 * (`vela_core::safe_keys`, `safe_config`, `app::Account`); this module only
 * carries JSON across the boundary. Callable once `loadCore()` resolved.
 */
import * as wasm from '../../../../../rust/pkg-web/vela_core.js';
import type { Account } from '#lib/core/generated/Account.ts';
import type { AccountKey } from '#lib/core/generated/AccountKey.ts';
import type { AccountKeysState } from '#lib/core/generated/AccountKeysState.ts';
import type { AccountRecord } from '#lib/core/generated/AccountRecord.ts';
import type { KeyChange } from '#lib/core/generated/KeyChange.ts';
import type { KeyChangePlan } from '#lib/core/generated/KeyChangePlan.ts';
import type { KeyChangeRefusal } from '#lib/core/generated/KeyChangeRefusal.ts';
import type { NetworkInput } from '#lib/core/generated/NetworkInput.ts';
import type { NetworkPlan } from '#lib/core/generated/NetworkPlan.ts';
import type { NetworkReading } from '#lib/core/generated/NetworkReading.ts';
import type { OwnerSet } from '#lib/core/generated/OwnerSet.ts';
import type { RecordOutcome } from '#lib/core/generated/RecordOutcome.ts';
import type { SelfCall } from '#lib/core/generated/SelfCall.ts';
import type { SignatureProgress } from '#lib/core/generated/SignatureProgress.ts';
import type { SignatureRequest } from '#lib/core/generated/SignatureRequest.ts';

export type {
	AccountKeysState,
	AccountRecord,
	KeyChange,
	KeyChangePlan,
	NetworkPlan,
	NetworkReading,
	OwnerSet,
	SelfCall,
	SignatureProgress,
	SignatureRequest
};

/** What the stored account knows about its keys; `null` for a record this build cannot read. */
export function accountKeysState(account: Account | object): AccountKeysState | null {
	const out = wasm.accountKeysState(JSON.stringify(account));
	return out === undefined ? null : (JSON.parse(out) as AccountKeysState);
}

/** m as this device knows it (1 for anything unreadable). */
export function accountThreshold(account: Account | object): number {
	return accountKeysState(account)?.threshold ?? 1;
}

/**
 * The account signs exactly as before m-of-n: m = 1, keys never changed —
 * nothing about its owners is read before it signs.
 */
export function signsPlainly(account: Account | object): boolean {
	return accountKeysState(account)?.signs_plainly ?? true;
}

/** The owners that check a signature on a network read as `reading`; `null` when that cannot be said. */
export function accountSigners(
	account: Account | object,
	reading: NetworkReading
): OwnerSet | null {
	const out = wasm.accountSigners(JSON.stringify(account), JSON.stringify(reading));
	return out === undefined ? null : (JSON.parse(out) as OwnerSet);
}

export function accountWithRecord(account: Account, record: AccountRecord): Account | null {
	const out = wasm.accountWithRecord(JSON.stringify(account), JSON.stringify(record));
	return out === undefined ? null : (JSON.parse(out) as Account);
}

export function accountWithCurrent(
	account: Account,
	resulting: OwnerSet,
	added: AccountKey | null
): Account | null {
	const out = wasm.accountWithCurrent(
		JSON.stringify(account),
		JSON.stringify(resulting),
		added === null ? undefined : JSON.stringify(added)
	);
	return out === undefined ? null : (JSON.parse(out) as Account);
}

/**
 * Spec 114 (C3): the stored account once its migration to keys of `rpId`
 * confirmed on Ethereum — the founding set keeps its rpId, the first new key
 * signs from now on.
 */
export function accountAfterMigration(
	account: Account,
	resulting: OwnerSet,
	added: AccountKey[],
	rpId: string
): Account | null {
	const out = wasm.accountAfterMigration(
		JSON.stringify(account),
		JSON.stringify(resulting),
		JSON.stringify(added),
		rpId
	);
	return out === undefined ? null : (JSON.parse(out) as Account);
}

/** Spec 114 (C2): the rpId a request to `signers` names for this account. */
export function accountRpIdOfSigners(account: Account | object, signers: OwnerSet): string | null {
	return wasm.accountRpIdOfSigners(JSON.stringify(account), JSON.stringify(signers)) ?? null;
}

/**
 * Spec 114 (C2, C3): Ethereum's record with what this device knows — both
 * sets' rpIds, and the stored founding set when the record could not read one
 * (it must make the address). What a key change and a network plan are built
 * from.
 */
export function accountAnnotateRecord(
	account: Account | object,
	record: AccountRecord
): AccountRecord {
	const out = wasm.accountAnnotateRecord(JSON.stringify(account), JSON.stringify(record));
	return out === undefined ? record : (JSON.parse(out) as AccountRecord);
}

export function accountWithDeploymentBlock(account: Account, block: number): Account | null {
	const out = wasm.accountWithDeploymentBlock(JSON.stringify(account), block);
	return out === undefined ? null : (JSON.parse(out) as Account);
}

export function accountWithCredential(
	account: Account,
	publicKeyHex: string,
	credentialId: string
): Account | null {
	const out = wasm.accountWithCredential(JSON.stringify(account), publicKeyHex, credentialId);
	return out === undefined ? null : (JSON.parse(out) as Account);
}

/** One step of the record walk on Ethereum (`safe_config::record_step`). */
export function accountRecordStep(
	address: string,
	deploymentBlock: number | null,
	answersJson: string
): string {
	return wasm.accountRecordStep(address, deploymentBlock ?? undefined, answersJson);
}

export type RecordDone = { type: 'done'; outcome: RecordOutcome };

/** One step of another network's owners read (`safe_config::network_step`). */
export function networkOwnersStep(address: string, chainId: number, answersJson: string): string {
	return wasm.networkOwnersStep(address, chainId, answersJson);
}

export type OwnersDone = { type: 'done'; reading: NetworkReading };

/** One step of the deployment-block search (`safe_config::deployment_block_step`, B13). */
export function deploymentBlockStep(address: string, answersJson: string): string {
	return wasm.deploymentBlockStep(address, answersJson);
}

export type BlockDone = { type: 'done'; block?: number };

/** The m-of-n account of `keys` (key 0 first). */
export function mOfNAccount(
	keys: string[],
	m: number
): { address: string; saltNonce: string; setupData: string; initCode: string } {
	return JSON.parse(wasm.mOfNAccount(JSON.stringify(keys), m)) as ReturnType<typeof mOfNAccount>;
}

/** k of m: what is collected, what is missing, and the signature once m are in. */
export function signatureProgress(request: SignatureRequest): SignatureProgress {
	const out = JSON.parse(wasm.signatureProgress(JSON.stringify(request))) as
		{ type: 'progress'; progress: SignatureProgress } | { type: 'error'; message: string };
	if (out.type === 'error') throw new Error(out.message);
	return out.progress;
}

/** The gas-estimation dummy for m signatures (`0x` hex). */
export function dummySignature(input: {
	signers: OwnerSet;
	rpId: string;
	clientDataFields: string;
	forOperation: boolean;
}): string {
	return wasm.dummySignature(JSON.stringify(input));
}

export type KeyChangeOutcome =
	| { type: 'plan'; plan: KeyChangePlan }
	| { type: 'refused'; reason: KeyChangeRefusal; reason_key: string };

export function keyChangeBuild(record: AccountRecord | null, change: KeyChange): KeyChangeOutcome {
	const out = JSON.parse(wasm.keyChangeBuild(JSON.stringify({ record, change }))) as
		KeyChangeOutcome | { type: 'error'; message: string };
	if (out.type === 'error') throw new Error(out.message);
	return out;
}

/** Are `calls` exactly a key change of `account` (the wallet's own, K11)? */
export function ownKeyChange(account: string, calls: SelfCall[]): boolean {
	return wasm.ownKeyChange(account, JSON.stringify(calls));
}

export type UpdatePlanOutcome =
	{ type: 'plans'; plans: NetworkPlan[] } | { type: 'refused'; reason: 'not_saved_on_ethereum' };

export function networkUpdatePlan(
	record: AccountRecord | null,
	networks: NetworkInput[]
): UpdatePlanOutcome {
	const out = JSON.parse(wasm.networkUpdatePlan(JSON.stringify({ record, networks }))) as
		UpdatePlanOutcome | { type: 'error'; message: string };
	if (out.type === 'error') throw new Error(out.message);
	return out;
}

/** `[validAfter, validUntil]` for an account of threshold `m` (K10). */
export function userOpValidityWindowFor(
	nowMs: number,
	m: number,
	lifetimeSecs?: number
): { validAfter: bigint; validUntil: bigint } {
	const [after, until] = Array.from(wasm.userOpValidityWindowFor(nowMs, m, lifetimeSecs));
	return { validAfter: BigInt(after), validUntil: BigInt(until) };
}

/**
 * Does `assertion` (`{credential_id, signature_der_hex,
 * authenticator_data_hex, client_data_json_hex}`) verify under
 * `publicKeyHex`, in a form Safe's verifier accepts — a new key's proof (B18).
 */
export function assertionSignedBy(assertion: object, publicKeyHex: string): boolean {
	return wasm.assertionSignedBy(JSON.stringify(assertion), publicKeyHex);
}

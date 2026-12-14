/**
 * From a SignThis request to a request Elume's engine already reads, for the shapes the signing
 * page recognises (SPEC §4 "The first screen"; the walk is the vendored `readingOf`):
 *
 * | Recipe (what the passkey signs)                    | Engine request                                   |
 * | -------------------------------------------------- | ------------------------------------------------ |
 * | `SafeOp`, callData `executeUserOp`… one call       | `eth_sendTransaction` from the Safe              |
 * | `SafeOp`, callData a delegatecall to MultiSend     | `wallet_sendCalls` from the Safe, atomic         |
 * | `SafeOp`, any other callData                       | `eth_signTypedData_v4` [safe, the SafeOp]        |
 * | `SafeTx`                                           | `eth_signTypedData_v4` [the Safe, the SafeTx]    |
 * | `SafeMessage` over `eip191`                        | `personal_sign` [message, account]               |
 * | `SafeMessage` over `eip712` (hash)                 | `eth_signTypedData_v4` [account, its typed data] |
 * | `SafeMessage` over a `SafeTx` preimage             | `eth_signTypedData_v4` [member, the SafeTx]      |
 *
 * Every value is the recipe's own: a step is replaced by its result (hex, or decimal in a uint256
 * slot), nothing else changes. Then the derivation is checked, not trusted: the challenge is built
 * again from the engine request alone (plus the wrapper as the recipe writes it) with the same
 * vendored evaluator, and must equal the challenge built from the recipe (`rebuilt`). For a SafeOp
 * the calls are encoded back into `executeUserOp` (and `multiSend`) in the recipe language itself.
 *
 * Why calls for a SafeOp: Safe4337Module's `executeUserOp(to, value, data, operation)` has the Safe
 * execute that call (or, by delegatecall to MultiSend, each entry as a call), so its effect is the
 * Safe's calls. Given the SafeOp itself, the engine sees a call to the account it cannot read
 * without the account's descriptor, and runs it from the EntryPoint against the account's code;
 * that reading is offered too (`asUserOp`). A SafeTx keeps its typed form: the engine runs it
 * through the Safe's own `execTransaction` (nonce, threshold, guard, refund), which is stronger.
 *
 * A `text` challenge, a `create`, or a recipe of any other shape is not derived (`none`).
 */
import { evaluate } from '#lib/vendor/signthis/core/evaluate.ts';
import { bytesToHex, hexToBytes } from '#lib/vendor/signthis/core/bytes.ts';
import { abiDecodeStrict } from '#lib/vendor/signthis/core/abi-decode.ts';
import { functionSelector } from '#lib/vendor/signthis/core/abi-encode.ts';
import {
	parseFunctionSignature,
	type ElementaryType
} from '#lib/vendor/signthis/core/abi-types.ts';
import { decodeBatch, DELEGATECALL_TARGETS } from '#lib/vendor/signthis/core/calldata.ts';
import { isPlainObject, type JsonObject } from '#lib/vendor/signthis/core/shape.ts';
import {
	addressOf,
	chainOf,
	flatElementary,
	isEip712,
	quantity,
	stepOf,
	typedDocOf,
	type Results
} from './typed.ts';
import type { SignThisRead } from './read.ts';
import { deriveUserOp, type UserOpFacts } from './user-op.ts';

export type Shape = 'safe-op' | 'safe-tx' | 'message' | 'typed-data' | 'approval' | 'user-op';

/** Why a request gets no engine explanation. */
export type NotDerived =
	/** The signing page will not show it (malformed, unsupported, refused). */
	| 'stopped'
	/** A new passkey: its challenge authorises nothing (SPEC §2). */
	| 'create'
	/** A `text` challenge: a sign-in or proof nonce, not a hash of anything. */
	| 'text'
	/** A SafeMessage over something other than a message or typed data (a hash, a literal). */
	| 'opaque-message'
	/** Typed data signed by no account the request names. */
	| 'no-account'
	/**
	 * Calls SignThis found inside the values hashed, with nothing that says whose they are: no
	 * wrapper, or a user operation hash naming no chain (0) or missing a preimage.
	 */
	| 'unattributed'
	/** Any other recipe (a registry proof, a hash over packed values…). */
	| 'unrecognised';

export interface SafeOpFacts {
	/** The Safe4337Module the SafeOp is signed for (the domain's verifyingContract). */
	module: string | null;
	entryPoint: string | null;
	/** `initCode` is not empty: the operation deploys the account first. */
	deploys: boolean;
	initCodeBytes: number;
	/** `paymasterAndData` is not empty: a paymaster is named. */
	paymaster: boolean;
	/** The most the operation can cost in network fees, wei (reading.ts `maxFee`). */
	maxFeeWei: string | null;
	validAfter: string | null;
	validUntil: string | null;
}

/** A SafeOp's (or another account's user operation's) execution, read from its callData. */
export interface Execution {
	/** The account call in callData, e.g. `executeUserOp(address,uint256,bytes,uint8)`, `execute(address,uint256,bytes)`. */
	via: string;
	/** 1: a delegatecall to `multisend`, whose entries are the calls. */
	operation: 0 | 1;
	/** The MultiSend contract delegatecalled (one of SPEC §5's two), and its name. */
	multisend: { address: string; name: string } | null;
	/** The calls the account makes, in order: `value` in wei, decimal. */
	calls: { to: string; value: string; data: string }[];
}

export interface Derived {
	kind: 'derived';
	shape: Shape;
	/** The engine request, as JSON text (what `/inspect` is given). */
	request: string;
	/** The chain the request is for (the signed domain's chainId), decimal; null if none is signed. */
	chain: string | null;
	/** The account the signature is for: the Safe, or the member account of an approval. */
	account: string;
	/** For an approval: the multisig whose transaction is approved. */
	multisig: string | null;
	/** The challenge built again from `request` (and the wrapper), lowercase hex. */
	rebuilt: string;
	/** `rebuilt` equals the challenge built from the recipe. */
	checks: boolean;
	safeOp: SafeOpFacts | null;
	/** For a SafeOp whose callData is an account call: the calls (`request` is them). */
	execution: Execution | null;
	/** For a SafeOp: the SafeOp itself as typed data, the engine's user-operation reading. */
	asUserOp: string | null;
	/** `asUserOp`, built back into a recipe, gives the challenge too. */
	asUserOpChecks: boolean;
	/** For another account's user operation (user-op.ts): its sender, chain, EntryPoint, fee. */
	userOp: UserOpFacts | null;
}

export type Derivation = Derived | { kind: 'none'; why: NotDerived };

// ---- the walk (as reading.ts readingOf, on the recipe's JSON) ----

/** SafeMessage by structure: that primary type with exactly one field, `message: bytes`. */
function isSafeMessage(step: JsonObject): boolean {
	const types = step.types as Record<string, unknown>;
	const fields = types?.SafeMessage as { name?: string; type?: string }[] | undefined;
	return (
		step.primaryType === 'SafeMessage' &&
		Array.isArray(fields) &&
		fields.length === 1 &&
		fields[0].name === 'message' &&
		fields[0].type === 'bytes'
	);
}

/** `abi.encode(x)` with one bytes32 item is x itself: the value inside, else the value as is. */
function unwrapAbi(v: unknown): unknown {
	if (!isPlainObject(v) || v.op !== 'abi') return v;
	const items = v.items as JsonObject[];
	return items.length === 1 && items[0].type === 'bytes32' ? items[0].value : v;
}

/** `SafeMessage { message }` with these message bytes, the wrapper as the recipe writes it. */
function safeMessageWith(outer: JsonObject, results: Results, message: unknown): JsonObject {
	const doc = typedDocOf({ ...outer, message: { message: '0x' } }, results);
	return { ...stepOf(doc), message: { message } };
}

// ---- a SafeOp's callData: the calls the account makes ----

/** Safe4337Module's account calls (SPEC §5 "Account call"): the Safe executes (to, value, data, op). */
const MODULE_CALLS = [
	'executeUserOp(address,uint256,bytes,uint8)',
	'executeUserOpWithErrorString(address,uint256,bytes,uint8)',
	'execTransactionFromModule(address,uint256,bytes,uint8)'
];
const MULTI_SEND = 'multiSend(bytes)';

function decodeCall(signature: string, data: Uint8Array) {
	if (
		data.length < 4 ||
		bytesToHex(data.subarray(0, 4)) !== bytesToHex(functionSelector(signature))
	)
		return null;
	const types = parseFunctionSignature(signature).params as ElementaryType[];
	return abiDecodeStrict(types, data.subarray(4));
}

/** The execution in a SafeOp's callData, or null when it is not one of the module's account calls. */
function executionOf(callData: string): Execution | null {
	const bytes = hexToBytes(callData);
	for (const via of MODULE_CALLS) {
		const v = decodeCall(via, bytes);
		if (!v) continue;
		const to = bytesToHex(v[0] as Uint8Array);
		const value = (v[1] as bigint).toString();
		const data = v[2] as Uint8Array;
		const operation = v[3] as bigint;
		if (operation === 0n)
			return { via, operation: 0, multisend: null, calls: [{ to, value, data: bytesToHex(data) }] };
		// A delegatecall reached here only to a listed MultiSend with readable entries, each a call
		// (SPEC §5; analyse() refused anything else before this is asked).
		const name = DELEGATECALL_TARGETS.get(to);
		const payload = decodeCall(MULTI_SEND, data);
		const entries = payload ? decodeBatch(payload[0] as Uint8Array) : null;
		if (operation !== 1n || !name || !entries || entries.some((e) => e.operation !== 0))
			return null;
		return {
			via,
			operation: 1,
			multisend: { address: to, name },
			calls: entries.map((e) => ({
				to: bytesToHex(e.to),
				value: e.value.toString(),
				data: bytesToHex(e.data)
			}))
		};
	}
	return null;
}

/** The execution as recipe steps: what the callData must be, written in the recipe language. */
function callDataStep(x: Execution, value: string): JsonObject {
	const c0 = x.calls[0];
	if (x.operation === 0)
		return { op: 'call', function: x.via, args: [c0.to, c0.value, c0.data, '0'] };
	const items = x.calls.flatMap((c) => [
		{ type: 'uint8', value: '0' },
		{ type: 'address', value: c.to },
		{ type: 'uint256', value: c.value },
		{ type: 'uint256', value: String((c.data.length - 2) / 2) },
		{ type: 'bytes', value: c.data }
	]);
	const payload = items.length ? { op: 'packed', items } : '0x';
	const multiSend = { op: 'call', function: MULTI_SEND, args: [payload] };
	return { op: 'call', function: x.via, args: [x.multisend!.address, value, multiSend, '1'] };
}

/** The calls as the engine reads them: one transaction, or an atomic EIP-5792 batch. */
function callsRequest(x: Execution, from: string, chain: string | null): unknown {
	const chainId = chain ? { chainId: quantity(chain) } : {};
	const call = (c: Execution['calls'][number]) => ({
		to: c.to,
		value: quantity(c.value),
		data: c.data
	});
	if (x.calls.length === 1)
		return { method: 'eth_sendTransaction', params: [{ from, ...call(x.calls[0]), ...chainId }] };
	return {
		method: 'wallet_sendCalls',
		params: [{ version: '2.0.0', ...chainId, from, atomicRequired: true, calls: x.calls.map(call) }]
	};
}

export function derive(read: SignThisRead): Derivation {
	if (read.stopped || !read.reading || !read.challenge) return { kind: 'none', why: 'stopped' };
	if (read.method === 'create') return { kind: 'none', why: 'create' };
	const recipe = read.recipe as JsonObject;
	const results: Results = new Map();
	evaluate(recipe, (step, result) => results.set(step, result));
	const challenge = read.challenge;
	const reading = read.reading;
	const kinds = reading.wrappers.map((w) => w.kind).join('/');
	const done = (
		shape: Shape,
		request: unknown,
		chain: string | null,
		account: string,
		rebuild: JsonObject,
		extra: Partial<Derived> = {}
	): Derived => {
		const rebuilt = bytesToHex(evaluate(rebuild));
		return {
			kind: 'derived',
			shape,
			request: JSON.stringify(request, null, 2),
			chain,
			account,
			multisig: null,
			rebuilt,
			checks: rebuilt === challenge,
			safeOp: null,
			execution: null,
			asUserOp: null,
			asUserOpChecks: false,
			userOp: null,
			...extra
		};
	};

	if (reading.substance.kind === 'text') return { kind: 'none', why: 'text' };
	const found = reading.substance.kind === 'actions' && reading.substance.found === true;

	// Another account's user operation: only with its sender and chain among the values hashed.
	const op = deriveUserOp(recipe, results, challenge);
	if (op === 'no-chain' || op === 'not-recoverable') return { kind: 'none', why: 'unattributed' };
	if (op) {
		const calls = op.calls !== null && op.callsCheck;
		return {
			kind: 'derived',
			shape: 'user-op',
			request: JSON.stringify(calls ? op.callsRequest : op.userOpRequest, null, 2),
			chain: op.facts.chain,
			account: op.facts.sender,
			multisig: null,
			rebuilt: op.rebuilt,
			checks: calls ? op.callsCheck : op.userOpCheck,
			safeOp: null,
			execution: calls
				? { via: op.calls!.via, operation: 0, multisend: null, calls: op.calls!.calls }
				: null,
			asUserOp: JSON.stringify(op.userOpRequest, null, 2),
			asUserOpChecks: op.userOpCheck,
			userOp: op.facts
		};
	}

	// A SafeOp or a SafeTx signed directly.
	if ((kinds === 'SafeOp' || kinds === 'SafeTx') && isEip712(recipe)) {
		const doc = typedDocOf(recipe, results);
		const account = addressOf(kinds === 'SafeOp' ? doc.message.safe : doc.domain.verifyingContract);
		if (!account) return { kind: 'none', why: 'no-account' };
		const typed = { method: 'eth_signTypedData_v4', params: [account, doc] };
		const chain = chainOf(doc);
		if (kinds === 'SafeTx') return done('safe-tx', typed, chain, account, stepOf(doc));
		const m = doc.message;
		const len = (v: unknown) => (typeof v === 'string' ? (v.length - 2) / 2 : 0);
		const safeOp: SafeOpFacts = {
			module: addressOf(doc.domain.verifyingContract),
			entryPoint: addressOf(m.entryPoint),
			deploys: len(m.initCode) > 0,
			initCodeBytes: len(m.initCode),
			paymaster: len(m.paymasterAndData) > 0,
			maxFeeWei: reading.fee?.wei ?? null,
			validAfter: typeof m.validAfter === 'string' ? m.validAfter : null,
			validUntil: typeof m.validUntil === 'string' ? m.validUntil : null
		};
		const asUserOp = JSON.stringify(typed, null, 2);
		const asUserOpChecks = bytesToHex(evaluate(stepOf(doc))) === challenge;
		const execution = typeof m.callData === 'string' ? executionOf(m.callData) : null;
		// Not an account call, or an empty batch (nothing executed): the SafeOp as a user operation.
		if (!execution || execution.calls.length === 0)
			return done('safe-op', typed, chain, account, stepOf(doc), {
				safeOp,
				asUserOp,
				asUserOpChecks
			});
		// The calls, encoded back into callData in the recipe language: the SafeOp must hash the same.
		const value = (
			decodeCall(execution.via, hexToBytes(m.callData as string))![1] as bigint
		).toString();
		const rebuild = stepOf({ ...doc, message: { ...m, callData: callDataStep(execution, value) } });
		return done('safe-op', callsRequest(execution, account, chain), chain, account, rebuild, {
			safeOp,
			execution,
			asUserOp,
			asUserOpChecks
		});
	}

	if (reading.wrappers[0]?.kind !== 'SafeMessage' || !isEip712(recipe) || !isSafeMessage(recipe))
		return { kind: 'none', why: found ? 'unattributed' : 'unrecognised' };
	const outer = typedDocOf(recipe, results);
	const account = addressOf(outer.domain.verifyingContract);
	if (!account) return { kind: 'none', why: 'no-account' };
	const chain = chainOf(outer);
	const inner = unwrapAbi((recipe.message as JsonObject).message);

	// SafeMessage over a SafeTx: a member account approves a multisig transaction. Safe 1.4.1 asks
	// its owner for the SafeTx preimage (66 bytes), Safe 1.5.0 for its hash, `abi.encode(bytes32)`.
	if (kinds === 'SafeMessage/SafeTx' && isEip712(inner)) {
		const doc = typedDocOf(inner, results);
		const multisig = addressOf(doc.domain.verifyingContract);
		if (!multisig) return { kind: 'none', why: 'no-account' };
		const request = { method: 'eth_signTypedData_v4', params: [account, doc] };
		const rebuild = safeMessageWith(
			recipe,
			results,
			inner.output === 'preimage'
				? stepOf(doc, 'preimage')
				: { op: 'abi', items: [{ type: 'bytes32', value: stepOf(doc) }] }
		);
		return done('approval', request, chain ?? chainOf(doc), account, rebuild, { multisig });
	}
	if (kinds !== 'SafeMessage') return { kind: 'none', why: 'unrecognised' };

	// SafeMessage over a personal message.
	if (isPlainObject(inner) && inner.op === 'eip191' && reading.substance.kind === 'message') {
		const message = flatElementary({ kind: 'bytes' }, inner.message, results) as string;
		const request = { method: 'personal_sign', params: [message, account] };
		const rebuild = safeMessageWith(recipe, results, {
			op: 'abi',
			items: [{ type: 'bytes32', value: { op: 'eip191', message } }]
		});
		return done('message', request, chain, account, rebuild);
	}

	// SafeMessage over typed data (Permit, Permit2, an order…).
	if (isEip712(inner) && inner.output !== 'preimage' && reading.substance.kind === 'typed') {
		const doc = typedDocOf(inner, results);
		const request = { method: 'eth_signTypedData_v4', params: [account, doc] };
		const rebuild = safeMessageWith(recipe, results, {
			op: 'abi',
			items: [{ type: 'bytes32', value: stepOf(doc) }]
		});
		return done('typed-data', request, chain, account, rebuild);
	}
	return { kind: 'none', why: found ? 'unattributed' : 'opaque-message' };
}

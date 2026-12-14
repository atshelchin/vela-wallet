/**
 * An ERC-4337 user operation of an account that is not a Safe (Coinbase Smart Wallet, Kernel and
 * other ERC-7579 accounts, SimpleAccount…), signed with no wrapper that names the sender or chain:
 *
 * - EntryPoint v0.6 / v0.7: the challenge is `getUserOpHash` = keccak256(abi.encode(
 *   keccak256(abi.encode(sender, nonce, keccak256(initCode), keccak256(callData), …)), entryPoint,
 *   chainId)), recognised by the steps' structure and the ABI types of every position, never by
 *   the requester's `name`s (claims). The sender and the chain are values hashed at fixed positions.
 * - EntryPoint v0.8+: the challenge is EIP-712 `PackedUserOperation` in the domain "ERC4337";
 *   there the field names are signed.
 *
 * Derived only when the sender is an address, the chain is not 0 (a "replayable" hash names no
 * chain) and every hashed byte string's preimage is in the recipe; and then only if the challenge
 * builds again from the engine request alone. Otherwise the calls the page found stay unattributed.
 *
 * The engine is given the calls the account makes (its execute function's), when the callData is
 * one SignThis reads as plain calls; and the user operation itself (`eth_sendUserOperation`, or the
 * typed data), which the engine reads as one. Pure.
 */
import { evaluate } from '#lib/vendor/signthis/core/evaluate.ts';
import { bytesToBigint, bytesToHex, hexToBytes } from '#lib/vendor/signthis/core/bytes.ts';
import { readCalldata } from '#lib/vendor/signthis/core/calldata.ts';
import { parseEip712Types } from '#lib/vendor/signthis/core/eip712.ts';
import { isPlainObject, type JsonObject } from '#lib/vendor/signthis/core/shape.ts';
import type {
	CallView,
	FieldView,
	ListView,
	ValueView
} from '#lib/vendor/signthis/core/view-types.ts';
import {
	addressOf,
	chainOf,
	isEip712,
	quantity,
	stepOf,
	typedDocOf,
	type Results,
	type TypedDoc
} from './typed.ts';

export interface UserOpFacts {
	/** `hash`: a raw getUserOpHash (v0.6, v0.7); `typed`: PackedUserOperation (v0.8+). */
	form: 'hash' | 'typed';
	version: '0.6' | '0.7' | '0.8+';
	entryPoint: string;
	sender: string;
	chain: string;
	initCodeBytes: number;
	paymaster: boolean;
	/** (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas, wei. */
	maxFeeWei: string;
}

/** The calls the account makes, read from callData by SignThis's code. */
export interface AccountCalls {
	/** The account function, e.g. `execute(address,uint256,bytes)`. */
	via: string;
	calls: { to: string; value: string; data: string }[];
}

export interface UserOpDerivation {
	facts: UserOpFacts;
	/** The calls, when callData is one SignThis reads as plain calls; else null. */
	calls: AccountCalls | null;
	/** The engine request for the calls (`eth_sendTransaction` / `wallet_sendCalls`), or null. */
	callsRequest: unknown;
	/** The calls encoded back into callData give the challenge. */
	callsCheck: boolean;
	/** The user operation itself, as the engine reads one. */
	userOpRequest: unknown;
	/** The user operation request built back into a recipe gives the challenge. */
	userOpCheck: boolean;
	rebuilt: string;
}

/** Why a user-operation-shaped recipe is not derived. */
export type UserOpRefusal = 'no-chain' | 'not-recoverable';

// ---- reading values of the recipe ----

const hexOf = (v: unknown, results: Results): string | null =>
	typeof v === 'string'
		? v
		: isPlainObject(v) && results.has(v)
			? bytesToHex(results.get(v)!)
			: null;

const uintOf = (v: unknown, results: Results): bigint | null => {
	if (typeof v === 'string' && /^\d+$/.test(v)) return BigInt(v);
	if (typeof v === 'number' && Number.isSafeInteger(v)) return BigInt(v);
	return isPlainObject(v) && results.has(v) ? bytesToBigint(results.get(v)!) : null;
};

/** A hashed byte string's preimage: the value is a keccak256 step, and its data is in the recipe. */
const preimageOf = (v: unknown, results: Results): string | null =>
	isPlainObject(v) && v.op === 'keccak256' ? hexOf(v.data, results) : null;

/** The items of an `abi` step, when they have exactly these types. */
function abiItems(step: unknown, types: readonly string[]): JsonObject[] | null {
	if (!isPlainObject(step) || step.op !== 'abi' || !Array.isArray(step.items)) return null;
	const items = step.items as JsonObject[];
	return items.length === types.length && items.every((it, i) => it.type === types[i])
		? items
		: null;
}

/** A bytes32 of two uint128: (high, low). */
function split128(hex: string): [bigint, bigint] {
	const b = hexToBytes(hex);
	return [bytesToBigint(b.subarray(0, 16)), bytesToBigint(b.subarray(16, 32))];
}

const OUTER = ['bytes32', 'address', 'uint256'] as const;
const V06 = [
	'address',
	'uint256',
	'bytes32',
	'bytes32',
	'uint256',
	'uint256',
	'uint256',
	'uint256',
	'uint256',
	'bytes32'
];
const V07 = [
	'address',
	'uint256',
	'bytes32',
	'bytes32',
	'bytes32',
	'uint256',
	'bytes32',
	'bytes32'
];
const PACKED_USER_OP = [
	['sender', 'address'],
	['nonce', 'uint256'],
	['initCode', 'bytes'],
	['callData', 'bytes'],
	['accountGasLimits', 'bytes32'],
	['preVerificationGas', 'uint256'],
	['gasFees', 'bytes32'],
	['paymasterAndData', 'bytes']
];

/** A user operation's values, as EntryPoint v0.7+ packs them. */
interface Op {
	sender: string;
	nonce: bigint;
	initCode: string;
	callData: string;
	verificationGasLimit: bigint;
	callGasLimit: bigint;
	preVerificationGas: bigint;
	maxPriorityFeePerGas: bigint;
	maxFeePerGas: bigint;
	paymasterAndData: string;
}

const len = (hex: string) => (hex.length - 2) / 2;
const word128 = (high: bigint, low: bigint) => ({
	op: 'packed',
	items: [
		{ type: 'uint128', value: high.toString() },
		{ type: 'uint128', value: low.toString() }
	]
});

// ---- the hash forms ----

interface HashForm {
	version: '0.6' | '0.7';
	op: Op;
	entryPoint: string;
	chain: bigint;
}

/** EntryPoint v0.6 / v0.7 getUserOpHash, by structure; null when the recipe is not one. */
function hashForm(recipe: JsonObject, results: Results): HashForm | 'not-recoverable' | null {
	if (recipe.op !== 'keccak256') return null;
	const outer = abiItems(recipe.data, OUTER);
	if (!outer || !isPlainObject(outer[0].value) || outer[0].value.op !== 'keccak256') return null;
	const inner = outer[0].value.data;
	const v06 = abiItems(inner, V06);
	const v07 = v06 ? null : abiItems(inner, V07);
	const items = v06 ?? v07;
	if (!items) return null;
	const entryPoint = addressOf(outer[1].value);
	const chain = uintOf(outer[2].value, results);
	const sender = addressOf(items[0].value);
	const nonce = uintOf(items[1].value, results);
	const initCode = preimageOf(items[2].value, results);
	const callData = preimageOf(items[3].value, results);
	const pmd = preimageOf(items[v06 ? 9 : 7].value, results);
	if (!entryPoint || chain === null || !sender || nonce === null) return 'not-recoverable';
	if (initCode === null || callData === null || pmd === null) return 'not-recoverable';
	let gas: [bigint, bigint, bigint, bigint, bigint] | null;
	if (v06) {
		const g = [4, 5, 6, 7, 8].map((i) => uintOf(items[i].value, results));
		// callGasLimit, verificationGasLimit, preVerificationGas, maxFeePerGas, maxPriorityFeePerGas
		gas = g.some((x) => x === null) ? null : [g[1]!, g[0]!, g[2]!, g[4]!, g[3]!];
	} else {
		const limits = hexOf(items[4].value, results);
		const pvg = uintOf(items[5].value, results);
		const fees = hexOf(items[6].value, results);
		gas = limits && fees && pvg !== null ? [...split128(limits), pvg, ...split128(fees)] : null;
	}
	if (!gas) return 'not-recoverable';
	const [
		verificationGasLimit,
		callGasLimit,
		preVerificationGas,
		maxPriorityFeePerGas,
		maxFeePerGas
	] = gas;
	return {
		version: v06 ? '0.6' : '0.7',
		entryPoint,
		chain,
		op: {
			sender,
			nonce,
			initCode,
			callData,
			verificationGasLimit,
			callGasLimit,
			preVerificationGas,
			maxPriorityFeePerGas,
			maxFeePerGas,
			paymasterAndData: pmd
		}
	};
}

/** The bundler request the engine reads (eth_sendUserOperation), per EntryPoint version. */
function userOpRequestOf(f: HashForm): unknown | null {
	const o = f.op;
	const q = (n: bigint) => `0x${n.toString(16)}`;
	const gas = {
		callGasLimit: q(o.callGasLimit),
		verificationGasLimit: q(o.verificationGasLimit),
		preVerificationGas: q(o.preVerificationGas),
		maxFeePerGas: q(o.maxFeePerGas),
		maxPriorityFeePerGas: q(o.maxPriorityFeePerGas)
	};
	if (f.version === '0.6') {
		const op = {
			sender: o.sender,
			nonce: q(o.nonce),
			initCode: o.initCode,
			callData: o.callData,
			...gas,
			paymasterAndData: o.paymasterAndData,
			signature: '0x'
		};
		return { method: 'eth_sendUserOperation', params: [op, f.entryPoint] };
	}
	const init =
		len(o.initCode) === 0
			? {}
			: len(o.initCode) < 20
				? null
				: {
						factory: o.initCode.slice(0, 42),
						factoryData: `0x${o.initCode.slice(42)}`
					};
	const p = o.paymasterAndData;
	const pm =
		len(p) === 0
			? {}
			: len(p) < 52
				? null
				: {
						paymaster: p.slice(0, 42),
						paymasterVerificationGasLimit: `0x${BigInt(`0x${p.slice(42, 74)}`).toString(16)}`,
						paymasterPostOpGasLimit: `0x${BigInt(`0x${p.slice(74, 106)}`).toString(16)}`,
						paymasterData: `0x${p.slice(106)}`
					};
	if (init === null || pm === null) return null;
	const op = {
		sender: o.sender,
		nonce: q(o.nonce),
		...init,
		callData: o.callData,
		...gas,
		...pm,
		signature: '0x'
	};
	return { method: 'eth_sendUserOperation', params: [op, f.entryPoint] };
}

/** getUserOpHash as a recipe of literals, from the bundler request alone; `callData` may be a step. */
function hashRecipeOf(
	req: unknown,
	version: '0.6' | '0.7',
	chain: bigint,
	callData?: unknown
): JsonObject {
	const [op, entryPoint] = (req as { params: [Record<string, string>, string] }).params;
	const n = (k: string) => BigInt(op[k] ?? '0x0').toString();
	const kec = (data: unknown) => ({ op: 'keccak256', data });
	const initCode =
		version === '0.6' ? op.initCode : op.factory ? `${op.factory}${op.factoryData.slice(2)}` : '0x';
	const pmd =
		version === '0.6'
			? op.paymasterAndData
			: op.paymaster
				? `${op.paymaster}${BigInt(op.paymasterVerificationGasLimit).toString(16).padStart(32, '0')}${BigInt(op.paymasterPostOpGasLimit).toString(16).padStart(32, '0')}${op.paymasterData.slice(2)}`
				: '0x';
	const head = [
		{ type: 'address', value: op.sender },
		{ type: 'uint256', value: n('nonce') },
		{ type: 'bytes32', value: kec(initCode) },
		{ type: 'bytes32', value: kec(callData ?? op.callData) }
	];
	const tail =
		version === '0.6'
			? [
					{ type: 'uint256', value: n('callGasLimit') },
					{ type: 'uint256', value: n('verificationGasLimit') },
					{ type: 'uint256', value: n('preVerificationGas') },
					{ type: 'uint256', value: n('maxFeePerGas') },
					{ type: 'uint256', value: n('maxPriorityFeePerGas') },
					{ type: 'bytes32', value: kec(pmd) }
				]
			: [
					{
						type: 'bytes32',
						value: word128(BigInt(n('verificationGasLimit')), BigInt(n('callGasLimit')))
					},
					{ type: 'uint256', value: n('preVerificationGas') },
					{
						type: 'bytes32',
						value: word128(BigInt(n('maxPriorityFeePerGas')), BigInt(n('maxFeePerGas')))
					},
					{ type: 'bytes32', value: kec(pmd) }
				];
	return kec({
		op: 'abi',
		items: [
			{ type: 'bytes32', value: kec({ op: 'abi', items: [...head, ...tail] }) },
			{ type: 'address', value: entryPoint },
			{ type: 'uint256', value: chain.toString() }
		]
	});
}

// ---- the calls the account makes ----

const field = (items: readonly FieldView[], name: string): ValueView | null =>
	items.find((i) => i.name?.text === name)?.value ?? null;
const shown = (v: ValueView | null): string | null =>
	v === null || v.kind === 'list' ? null : v.display;

/** One call read from (to, value?, data) values; value absent is 0. */
function callOf(items: readonly FieldView[]): { to: string; value: string; data: string } | null {
	const to = shown(field(items, 'to'));
	const data = shown(field(items, 'data'));
	if (!to || !data) return null;
	return { to, value: shown(field(items, 'value')) ?? '0', data };
}

/**
 * callData as plain calls, read by SignThis's own code: `execute(address,uint256,bytes)`, the
 * three `executeBatch` forms, and ERC-7579 `execute(bytes32,bytes)` with call type single or batch
 * and the default exec type (revert on failure). A delegatecall, a try exec type or anything else:
 * null (the user operation is still explained as one).
 */
export function accountCalls(callData: string): { calls: AccountCalls; step: JsonObject } | null {
	let view: CallView | null;
	try {
		view = readCalldata(hexToBytes(callData), { depth: 0, target: null, markOpaque: false });
	} catch {
		return null;
	}
	if (!view || view.function.source !== 'page') return null;
	const via = view.function.text;
	const fromEntries = (entries: ListView[] | undefined) => {
		const calls = (entries ?? []).map((e) => callOf(e.items));
		return calls.length > 0 && calls.every((c) => c !== null)
			? (calls as AccountCalls['calls'])
			: null;
	};
	let calls: AccountCalls['calls'] | null = null;
	let step: JsonObject | null = null;
	const tuples = (cs: AccountCalls['calls']) => cs.map((c) => [c.to, c.value, c.data]);
	switch (via) {
		case 'execute(address,uint256,bytes)': {
			const c = callOf(view.args);
			if (c) [calls, step] = [[c], { op: 'call', function: via, args: [c.to, c.value, c.data] }];
			break;
		}
		case 'executeBatch((address,uint256,bytes)[])':
			calls = fromEntries(view.entries);
			if (calls) step = { op: 'call', function: via, args: [tuples(calls)] };
			break;
		case 'executeBatch(address[],bytes[])':
			calls = fromEntries(view.entries);
			if (calls)
				step = {
					op: 'call',
					function: via,
					args: [calls.map((c) => c.to), calls.map((c) => c.data)]
				};
			break;
		case 'executeBatch(address[],uint256[],bytes[])':
			calls = fromEntries(view.entries);
			if (calls)
				step = {
					op: 'call',
					function: via,
					args: [calls.map((c) => c.to), calls.map((c) => c.value), calls.map((c) => c.data)]
				};
			break;
		case 'execute(bytes32,bytes)': {
			const mode = shown(field(view.args, 'mode'));
			if (!mode || view.mode?.execType !== '0x00') break;
			if (view.mode.callType === '0x00') {
				const c = callOf(view.args);
				if (c && shown(field(view.args, 'operation')) === '0') {
					calls = [c];
					step = {
						op: 'call',
						function: via,
						args: [
							mode,
							{
								op: 'packed',
								items: [
									{ type: 'address', value: c.to },
									{ type: 'uint256', value: c.value },
									{ type: 'bytes', value: c.data }
								]
							}
						]
					};
				}
			} else if (view.mode.callType === '0x01') {
				calls = fromEntries(view.entries);
				if (calls)
					step = {
						op: 'call',
						function: via,
						args: [
							mode,
							{ op: 'abi', items: [{ type: '(address,uint256,bytes)[]', value: tuples(calls) }] }
						]
					};
			}
			break;
		}
	}
	return calls && step ? { calls: { via, calls }, step } : null;
}

/** The calls as the engine reads them: one transaction, or an atomic EIP-5792 batch. */
export function callsRequestOf(calls: AccountCalls['calls'], from: string, chain: string): unknown {
	const call = (c: AccountCalls['calls'][number]) => ({
		to: c.to,
		value: quantity(c.value),
		data: c.data
	});
	if (calls.length === 1)
		return {
			method: 'eth_sendTransaction',
			params: [{ from, ...call(calls[0]), chainId: quantity(chain) }]
		};
	return {
		method: 'wallet_sendCalls',
		params: [
			{
				version: '2.0.0',
				chainId: quantity(chain),
				from,
				atomicRequired: true,
				calls: calls.map(call)
			}
		]
	};
}

const maxFee = (o: Op) =>
	((o.verificationGasLimit + o.callGasLimit + o.preVerificationGas) * o.maxFeePerGas).toString();

/**
 * The user operation in the recipe, or null when the recipe is not one; a refusal when it is one
 * that cannot be attributed (no chain, a preimage missing).
 */
export function deriveUserOp(
	recipe: JsonObject,
	results: Results,
	challenge: string
): UserOpDerivation | UserOpRefusal | null {
	const typed = isEip712(recipe) ? typedForm(recipe, results) : null;
	if (typed)
		return typed === 'no-chain' || typed === 'not-recoverable' ? typed : finish(typed, challenge);
	const form = hashForm(recipe, results);
	if (form === null || form === 'not-recoverable') return form;
	if (form.chain === 0n) return 'no-chain';
	const userOpRequest = userOpRequestOf(form);
	if (!userOpRequest) return 'not-recoverable';
	const chain = form.chain.toString();
	const userOpRebuilt = bytesToHex(evaluate(hashRecipeOf(userOpRequest, form.version, form.chain)));
	const calls = accountCalls(form.op.callData);
	const callsRebuilt = calls
		? bytesToHex(evaluate(hashRecipeOf(userOpRequest, form.version, form.chain, calls.step)))
		: null;
	return {
		facts: {
			form: 'hash',
			version: form.version,
			entryPoint: form.entryPoint,
			sender: form.op.sender,
			chain,
			initCodeBytes: len(form.op.initCode),
			paymaster: len(form.op.paymasterAndData) > 0,
			maxFeeWei: maxFee(form.op)
		},
		calls: calls?.calls ?? null,
		callsRequest: calls ? callsRequestOf(calls.calls.calls, form.op.sender, chain) : null,
		callsCheck: callsRebuilt === challenge,
		userOpRequest,
		userOpCheck: userOpRebuilt === challenge,
		rebuilt: callsRebuilt ?? userOpRebuilt
	};
}

// ---- EntryPoint v0.8+: PackedUserOperation typed data ----

interface TypedForm {
	doc: TypedDoc;
	op: Op;
	entryPoint: string;
	chain: string;
}

function typedForm(recipe: JsonObject, results: Results): TypedForm | UserOpRefusal | null {
	if (recipe.primaryType !== 'PackedUserOperation') return null;
	const fields = parseEip712Types(recipe.types, 'PackedUserOperation').structs.get(
		'PackedUserOperation'
	)!;
	const exact =
		fields.length === PACKED_USER_OP.length &&
		fields.every(
			(f, i) => f.name === PACKED_USER_OP[i][0] && f.typeString === PACKED_USER_OP[i][1]
		);
	const doc = typedDocOf(recipe, results);
	if (!exact || doc.domain.name !== 'ERC4337') return null;
	const entryPoint = addressOf(doc.domain.verifyingContract);
	const chain = chainOf(doc);
	const m = doc.message as Record<string, string>;
	const sender = addressOf(m.sender);
	if (!entryPoint || !sender) return 'not-recoverable';
	if (chain === null || chain === '0') return 'no-chain';
	const [verificationGasLimit, callGasLimit] = split128(m.accountGasLimits);
	const [maxPriorityFeePerGas, maxFeePerGas] = split128(m.gasFees);
	return {
		doc,
		entryPoint,
		chain,
		op: {
			sender,
			nonce: BigInt(m.nonce),
			initCode: m.initCode,
			callData: m.callData,
			verificationGasLimit,
			callGasLimit,
			preVerificationGas: BigInt(m.preVerificationGas),
			maxPriorityFeePerGas,
			maxFeePerGas,
			paymasterAndData: m.paymasterAndData
		}
	};
}

function finish(t: TypedForm, challenge: string): UserOpDerivation {
	const userOpRequest = { method: 'eth_signTypedData_v4', params: [t.op.sender, t.doc] };
	const userOpRebuilt = bytesToHex(evaluate(stepOf(t.doc)));
	const calls = accountCalls(t.op.callData);
	const callsRebuilt = calls
		? bytesToHex(
				evaluate(stepOf({ ...t.doc, message: { ...t.doc.message, callData: calls.step } }))
			)
		: null;
	return {
		facts: {
			form: 'typed',
			version: '0.8+',
			entryPoint: t.entryPoint,
			sender: t.op.sender,
			chain: t.chain,
			initCodeBytes: len(t.op.initCode),
			paymaster: len(t.op.paymasterAndData) > 0,
			maxFeeWei: maxFee(t.op)
		},
		calls: calls?.calls ?? null,
		callsRequest: calls ? callsRequestOf(calls.calls.calls, t.op.sender, t.chain) : null,
		callsCheck: callsRebuilt === challenge,
		userOpRequest,
		userOpCheck: userOpRebuilt === challenge,
		rebuilt: callsRebuilt ?? userOpRebuilt
	};
}

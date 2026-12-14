/**
 * SignThis policy test vectors (SPEC §4 dangerous/opaque marks, SPEC §5 refusals) — generator.
 *
 * RUN THIS FROM A SEPARATE DIRECTORY THAT HAS viem INSTALLED, never inside the
 * signthis.dev repo (the repo stays zero-dependency):
 *
 *   mkdir /tmp/signthis-policy && cd /tmp/signthis-policy
 *   bun init -y && bun add viem@2.58.6
 *   cp <signthis.dev>/vectors/generate-policy.ts .
 *   bun generate-policy.ts > policy.json     # then diff against <signthis.dev>/vectors/policy.json
 *
 * Written independently of src/core (not read). Every byte payload and every
 * `expect` is built by viem (encodeFunctionData, encodeAbiParameters,
 * encodePacked, hashTypedData, keccak256, sha256, hashMessage). Every Safe
 * challenge is cross-checked a second way from the published Safe formulas
 * (SafeTx / SafeOp / SafeMessage typehashes) with viem primitives.
 *
 * Each vector's expected outcome (accepted + dangerous list, or the refusal
 * reason) is written by hand from the rules below, then checked against a
 * small reference reading of those rules (`judge`, using viem's
 * decodeFunctionData) so that a slip in building a vector (a second rule
 * firing, a payload that is accidentally well-formed, ...) aborts generation.
 * The judge is a consistency check of this file, not an implementation.
 *
 * Rules used (agreed for this round; SPEC §5 is terse):
 * - Rules look at evaluated bytes: calldata is recognised by selector however
 *   the recipe wrote it (call step, hex literal, abi/packed pieces).
 * - Execution = (to, data, operation) from: a SafeTx eip712 step (also with
 *   output "preimage"); a SafeOp eip712 step's callData when it is an account
 *   call; account-call calldata anywhere; each multiSend(bytes) entry.
 *   operation 0: data analysed recursively. 1: `to` in the §5 list else
 *   delegatecall_target; data a well-formed multiSend(bytes) whose packed
 *   entries consume the payload exactly else delegatecall_data; a batch entry
 *   with operation 1 (after those two checks) delegatecall_in_batch. Other
 *   operation: bad_operation. Order for one execution: bad_operation,
 *   delegatecall_target, delegatecall_data, delegatecall_in_batch. No vector
 *   here has two different rules firing in different places.
 * - no_expiry: SafeOp step with validUntil 0.
 * - hash_of_signed_message: keccak256 step whose evaluated data starts 0x19,
 *   unless data is a hash step (keccak256, sha256, eip191, eip712 hash output)
 *   or a packed or abi step whose first item's value is such a hash step.
 * - Dangerous: recognised calldata at any depth of the eight Safe owner/module
 *   functions. Opaque: bytes literal > 4 bytes or bytes32 literal, unless it
 *   decodes as recognised calldata or is a printable-UTF-8 eip191 message.
 */
import {
  type AbiParameter,
  type Hex,
  concat,
  decodeFunctionData,
  encodeAbiParameters,
  encodeFunctionData,
  encodePacked,
  getTypesForEIP712Domain,
  hashDomain,
  hashMessage,
  hashStruct,
  hashTypedData,
  hexToBigInt,
  hexToNumber,
  isHex,
  keccak256,
  parseAbiItem,
  parseAbiParameter,
  sha256,
  size,
  slice,
  stringToHex,
  toFunctionSelector,
  toHex,
} from 'viem';

// ---------------------------------------------------------------------------
// Nodes: a step's recipe JSON together with its value, computed by viem.
// ---------------------------------------------------------------------------

/** Value of every step object that ends up in a recipe (for the judge). */
const VAL = new WeakMap<object, Hex>();

class N {
  constructor(
    readonly r: Record<string, unknown>,
    readonly v: Hex,
  ) {
    VAL.set(r, v);
  }
}

function R(x: unknown): unknown {
  if (x instanceof N) return x.r;
  if (Array.isArray(x)) return x.map(R);
  if (x !== null && typeof x === 'object') {
    return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k, v]) => [k, R(v)]));
  }
  return x;
}

const V = (x: Hex | N): Hex => (x instanceof N ? x.v : x);

const kec = (data: Hex | N) => new N({ op: 'keccak256', data: R(data) }, keccak256(V(data)));
const sha = (data: Hex | N) => new N({ op: 'sha256', data: R(data) }, sha256(V(data)));
const e191 = (message: Hex | N) => new N({ op: 'eip191', message: R(message) }, hashMessage({ raw: V(message) }));

function conv(p: AbiParameter, x: unknown): unknown {
  if (x instanceof N) {
    if (p.type === 'uint256') {
      if (size(x.v) !== 32) throw new Error('uint256 step must be 32 bytes');
      return hexToBigInt(x.v);
    }
    const bm = p.type.match(/^bytes(\d+)$/);
    if (bm && size(x.v) !== Number(bm[1])) throw new Error(`${p.type} step has ${size(x.v)} bytes`);
    if (p.type !== 'bytes' && !bm) throw new Error(`step not allowed in ${p.type}`);
    return x.v;
  }
  const am = p.type.match(/^(.*)\[(\d*)\]$/);
  if (am) return (x as unknown[]).map((e) => conv({ ...p, type: am[1] } as AbiParameter, e));
  if (/^u?int\d*$/.test(p.type)) {
    if (typeof x !== 'string') throw new Error('integer literal must be a decimal string');
    return BigInt(x);
  }
  return x;
}

type Item = { type: string; value: unknown; name?: string; lengthPrefix?: 'uint256' };

function itemsJson(items: Item[]) {
  return items.map((it) => {
    const o: Record<string, unknown> = { type: it.type, value: R(it.value) };
    if (it.name !== undefined) o.name = it.name;
    if (it.lengthPrefix !== undefined) o.lengthPrefix = it.lengthPrefix;
    return o;
  });
}

const abi = (items: Item[]) => {
  const params = items.map((it) => parseAbiParameter(it.type) as AbiParameter);
  const out = encodeAbiParameters(params, items.map((it, i) => conv(params[i], it.value)));
  return new N({ op: 'abi', items: itemsJson(items) }, out);
};

const packed = (items: Item[]) => {
  const types: string[] = [];
  const values: unknown[] = [];
  for (const it of items) {
    const p = parseAbiParameter(it.type) as AbiParameter;
    const v = conv(p, it.value);
    if (it.lengthPrefix) {
      if (it.type !== 'bytes') throw new Error('lengthPrefix on non-bytes');
      types.push('uint256');
      values.push(BigInt(size(v as Hex)));
    }
    types.push(it.type);
    values.push(v);
  }
  return new N({ op: 'packed', items: itemsJson(items) }, encodePacked(types, values));
};

const call = (fn: string, args: unknown[], names?: string[]) => {
  const item = parseAbiItem(`function ${fn}`) as { type: 'function'; name: string; inputs: readonly AbiParameter[] };
  if (item.inputs.length !== args.length) throw new Error('arity');
  const data = encodeFunctionData({ abi: [item], functionName: item.name, args: item.inputs.map((p, i) => conv(p, args[i])) } as never);
  if (slice(data, 0, 4) !== toFunctionSelector(fn)) throw new Error('selector');
  const r: Record<string, unknown> = { op: 'call', function: fn, args: R(args) };
  if (names) r.names = names;
  return new N(r, data);
};

type Field = { name: string; type: string };
type Types = Record<string, Field[]>;
type Domain = { name?: string; version?: string; chainId?: number | string; verifyingContract?: string };

function conv712(types: Types, type: string, x: unknown): unknown {
  if (x instanceof N) {
    if (type === 'uint256') {
      if (size(x.v) !== 32) throw new Error('uint256 step size');
      return hexToBigInt(x.v);
    }
    const bm = type.match(/^bytes(\d+)$/);
    if (bm && size(x.v) !== Number(bm[1])) throw new Error('bytesN step size');
    if (type !== 'bytes' && !bm) throw new Error(`step not allowed in ${type}`);
    return x.v;
  }
  const am = type.match(/^(.*)\[(\d*)\]$/);
  if (am) return (x as unknown[]).map((e) => conv712(types, am[1], e));
  if (types[type]) {
    const obj = x as Record<string, unknown>;
    if (Object.keys(obj).sort().join(',') !== types[type].map((f) => f.name).sort().join(',')) throw new Error(`message keys of ${type}`);
    return Object.fromEntries(types[type].map((f) => [f.name, conv712(types, f.type, obj[f.name])]));
  }
  if (/^u?int\d*$/.test(type)) {
    if (typeof x !== 'string') throw new Error('integer literal must be a decimal string');
    return BigInt(x);
  }
  return x;
}

function viemDomain(d: Domain) {
  const out: Record<string, unknown> = { ...d };
  if (d.chainId !== undefined) out.chainId = BigInt(d.chainId);
  return out as never;
}

function e712(spec: { domain: Domain; types: Types; primaryType: string; message: Record<string, unknown>; output?: 'hash' | 'preimage' }) {
  const domain = viemDomain(spec.domain);
  const message = conv712(spec.types, spec.primaryType, spec.message) as Record<string, unknown>;
  const digest = hashTypedData({ domain, types: spec.types, primaryType: spec.primaryType, message } as never);
  const domainSep = hashDomain({ domain, types: { EIP712Domain: getTypesForEIP712Domain({ domain }), ...spec.types } } as never);
  const structHash = hashStruct({ data: message, primaryType: spec.primaryType, types: spec.types } as never);
  const preimage = concat(['0x1901', domainSep, structHash]);
  if (keccak256(preimage) !== digest) throw new Error('preimage does not hash to the digest');
  const r: Record<string, unknown> = { op: 'eip712' };
  if (spec.output) r.output = spec.output;
  Object.assign(r, { domain: spec.domain, types: spec.types, primaryType: spec.primaryType, message: R(spec.message) });
  return new N(r, spec.output === 'preimage' ? preimage : digest);
}

// ---------------------------------------------------------------------------
// Addresses, Safe constants and the published Safe formulas
// ---------------------------------------------------------------------------

const A = {
  alice: '0x1111111111111111111111111111111111111111',
  bob: '0x2222222222222222222222222222222222222222',
  carol: '0x3333333333333333333333333333333333333333',
  member: '0x4444444444444444444444444444444444444444',
  multisig: '0x5555555555555555555555555555555555555555',
  vault: '0x8888888888888888888888888888888888888888',
  random: '0x1234567890abcdef1234567890abcdef12345678',
  zero: '0x0000000000000000000000000000000000000000',
  sentinel: '0x0000000000000000000000000000000000000001', // Safe's SENTINEL_OWNERS / SENTINEL_MODULES
  usdc: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48',
  account: '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe',
  entryPoint: '0x0000000071727de22e5e9d8baf0edac6f37da032',
  safe4337Module: '0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226',
  multiSend: '0x38869bf66a61cf6bdb996a6ae40d5853fd43b526',
  multiSendCallOnly: '0x9641d764fc13c8b624c04430c7356c1c7c8102e2',
  multiSendOneNibbleOff: '0x38869bf66a61cf6bdb996a6ae40d5853fd43b527', // last nibble 6 -> 7
} as const;
if ([...A.multiSend].filter((c, i) => c !== A.multiSendOneNibbleOff[i]).length !== 1) throw new Error('nibble');

const SAFE_DOMAIN_SEPARATOR_TYPEHASH = '0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';
const SAFE_MSG_TYPEHASH = '0x60b3cbf8b4a223d68d641b3b6ddf9a298e7f33710cf3d3a9d1146b5a6150fbca';
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';
const SAFE_OP_TYPEHASH = '0xc03dfc11d8b10bf9cf703d558958c8c42777f785d998c62060d85a4f0ef6ea7f';

const safeDomain = (chainId: bigint, contract: string) =>
  keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }], [SAFE_DOMAIN_SEPARATOR_TYPEHASH, chainId, contract as Hex]));
const safeMessageHash = (chainId: bigint, safe: string, message: Hex) =>
  keccak256(encodePacked(['bytes1', 'bytes1', 'bytes32', 'bytes32'], ['0x19', '0x01', safeDomain(chainId, safe), keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }], [SAFE_MSG_TYPEHASH, keccak256(message)]))]));

const SAFE_TX_TYPES: Types = {
  SafeTx: [
    { name: 'to', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'data', type: 'bytes' }, { name: 'operation', type: 'uint8' },
    { name: 'safeTxGas', type: 'uint256' }, { name: 'baseGas', type: 'uint256' }, { name: 'gasPrice', type: 'uint256' },
    { name: 'gasToken', type: 'address' }, { name: 'refundReceiver', type: 'address' }, { name: 'nonce', type: 'uint256' },
  ],
};
const SAFE_OP_TYPES: Types = {
  SafeOp: [
    { name: 'safe', type: 'address' }, { name: 'nonce', type: 'uint256' }, { name: 'initCode', type: 'bytes' }, { name: 'callData', type: 'bytes' },
    { name: 'verificationGasLimit', type: 'uint128' }, { name: 'callGasLimit', type: 'uint128' }, { name: 'preVerificationGas', type: 'uint256' },
    { name: 'maxPriorityFeePerGas', type: 'uint128' }, { name: 'maxFeePerGas', type: 'uint128' }, { name: 'paymasterAndData', type: 'bytes' },
    { name: 'validAfter', type: 'uint48' }, { name: 'validUntil', type: 'uint48' }, { name: 'entryPoint', type: 'address' },
  ],
};
const SAFE_MESSAGE_TYPES: Types = { SafeMessage: [{ name: 'message', type: 'bytes' }] };

if (keccak256(stringToHex('SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)')) !== SAFE_TX_TYPEHASH) throw new Error('SAFE_TX_TYPEHASH');
if (keccak256(stringToHex('SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)')) !== SAFE_OP_TYPEHASH) throw new Error('SAFE_OP_TYPEHASH');
if (keccak256(stringToHex('SafeMessage(bytes message)')) !== SAFE_MSG_TYPEHASH) throw new Error('SAFE_MSG_TYPEHASH');

type SafeOpMsg = {
  safe: string; nonce: string; initCode: Hex | N; callData: Hex | N;
  verificationGasLimit: string; callGasLimit: string; preVerificationGas: string;
  maxPriorityFeePerGas: string; maxFeePerGas: string; paymasterAndData: Hex | N;
  validAfter: string; validUntil: string; entryPoint: string;
};
function safeOpHashByFormula(chainId: bigint, module: string, m: SafeOpMsg) {
  const struct = keccak256(encodeAbiParameters(
    ['bytes32', 'address', 'uint256', 'bytes32', 'bytes32', 'uint128', 'uint128', 'uint256', 'uint128', 'uint128', 'bytes32', 'uint48', 'uint48', 'address'].map((type) => ({ type })),
    [SAFE_OP_TYPEHASH, m.safe, BigInt(m.nonce), keccak256(V(m.initCode)), keccak256(V(m.callData)), BigInt(m.verificationGasLimit), BigInt(m.callGasLimit), BigInt(m.preVerificationGas), BigInt(m.maxPriorityFeePerGas), BigInt(m.maxFeePerGas), keccak256(V(m.paymasterAndData)), Number(m.validAfter), Number(m.validUntil), m.entryPoint] as never,
  ));
  const preimage = concat(['0x1901', safeDomain(chainId, module), struct]);
  return { preimage, hash: keccak256(preimage) };
}
type SafeTxMsg = { to: string; value: string; data: Hex | N; operation: string; safeTxGas: string; baseGas: string; gasPrice: string; gasToken: string; refundReceiver: string; nonce: string };
function safeTxHashByFormula(chainId: bigint, safe: string, t: SafeTxMsg) {
  const struct = keccak256(encodeAbiParameters(
    ['bytes32', 'address', 'uint256', 'bytes32', 'uint8', 'uint256', 'uint256', 'uint256', 'address', 'address', 'uint256'].map((type) => ({ type })),
    [SAFE_TX_TYPEHASH, t.to, BigInt(t.value), keccak256(V(t.data)), Number(t.operation), BigInt(t.safeTxGas), BigInt(t.baseGas), BigInt(t.gasPrice), t.gasToken, t.refundReceiver, BigInt(t.nonce)] as never,
  ));
  const preimage = concat(['0x1901', safeDomain(chainId, safe), struct]);
  return { preimage, hash: keccak256(preimage) };
}
const check = (what: string, a: Hex, b: Hex) => {
  if (a.toLowerCase() !== b.toLowerCase()) throw new Error(`${what}: ${a} != ${b}`);
};

// --- Safe step builders, each cross-checked against the published formula ----

const CROSS = {
  op: 'cross-checked with the Safe4337Module v0.3.0 formula (SAFE_OP_TYPEHASH, abi.encode with keccak256 of bytes fields) via viem primitives: equal',
  tx: 'cross-checked with Safe.getTransactionHash (SAFE_TX_TYPEHASH, DOMAIN_SEPARATOR_TYPEHASH) via viem primitives: equal',
  msg: 'cross-checked with getMessageHashForSafe (SAFE_MSG_TYPEHASH, DOMAIN_SEPARATOR_TYPEHASH) via viem primitives: equal',
};

function safeOp(callData: Hex | N, o: { validUntil?: string; output?: 'preimage' } = {}) {
  const m: SafeOpMsg = {
    safe: A.account, nonce: '7', initCode: '0x', callData,
    verificationGasLimit: '300000', callGasLimit: '200000', preVerificationGas: '100000',
    maxPriorityFeePerGas: '1000000000', maxFeePerGas: '30000000000', paymasterAndData: '0x',
    validAfter: '0', validUntil: o.validUntil ?? '1800001800', entryPoint: A.entryPoint,
  };
  const n = e712({ domain: { chainId: 1, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m, output: o.output });
  const f = safeOpHashByFormula(1n, A.safe4337Module, m);
  check('SafeOp formula', n.v, o.output === 'preimage' ? f.preimage : f.hash);
  return n;
}
const txMsg = (to: string, data: Hex | N, operation: string, value = '0'): SafeTxMsg => ({
  to, value, data, operation, safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: A.zero, refundReceiver: A.zero, nonce: '3',
});
function safeTx(t: SafeTxMsg, output?: 'preimage') {
  const n = e712({ domain: { chainId: 1, verifyingContract: A.multisig }, types: SAFE_TX_TYPES, primaryType: 'SafeTx', message: t, output });
  const f = safeTxHashByFormula(1n, A.multisig, t);
  check('SafeTx formula', n.v, output === 'preimage' ? f.preimage : f.hash);
  return n;
}
function safeMsg(message: Hex | N, owner: string = A.member) {
  const n = e712({ domain: { chainId: 1, verifyingContract: owner }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message } });
  check('SafeMessage formula', n.v, safeMessageHash(1n, owner, V(message)));
  return n;
}

// --- calldata builders (all viem encodeFunctionData) -------------------------

const SIG = {
  eUO: 'executeUserOp(address,uint256,bytes,uint8)',
  eUOE: 'executeUserOpWithErrorString(address,uint256,bytes,uint8)',
  eTFM: 'execTransactionFromModule(address,uint256,bytes,uint8)',
  eTx: 'execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)',
  multiSend: 'multiSend(bytes)',
};
const eUO = (to: string, value: string, data: Hex | N, op: string) => call(SIG.eUO, [to, value, data, op]);
const eUOE = (to: string, value: string, data: Hex | N, op: string) => call(SIG.eUOE, [to, value, data, op]);
const eTFM = (to: string, value: string, data: Hex | N, op: string) => call(SIG.eTFM, [to, value, data, op]);
const eTx = (to: string, value: string, data: Hex | N, op: string, sigs: Hex = '0x') => call(SIG.eTx, [to, value, data, op, '0', '0', '0', A.zero, A.zero, sigs]);

const transferUsdc = () => call('transfer(address,uint256)', [A.bob, '1000000000']);
const approveUsdc = () => call('approve(address,uint256)', [A.vault, '5000000']);
const transferFromUsdc = () => call('transferFrom(address,address,uint256)', [A.alice, A.bob, '7']);
const deposit = () => call('deposit(uint256,address)', ['5000000', A.account]); // not recognised by the page

type Entry = { op: string; to: string; value?: string; data: Hex | N };
const entryItems = (e: Entry): Item[] => [
  { type: 'uint8', value: e.op }, { type: 'address', value: e.to }, { type: 'uint256', value: e.value ?? '0' }, { type: 'bytes', value: e.data, lengthPrefix: 'uint256' },
];
const msPayload = (es: Entry[]) => packed(es.flatMap(entryItems));
const ms = (es: Entry[]) => call(SIG.multiSend, [msPayload(es)]);
const okEntry = (): Entry => ({ op: '0', to: A.usdc, data: transferUsdc() });
const okBatch = () => ms([okEntry()]);

/** abi/packed split of a call: packed(bytes4 selector ‖ bytes abi(args)) — the same bytes as the call step. */
function splitCall(fn: string, args: unknown[]) {
  const item = parseAbiItem(`function ${fn}`) as { inputs: readonly AbiParameter[] };
  const n = packed([{ type: 'bytes4', value: toFunctionSelector(fn) }, { type: 'bytes', value: abi(item.inputs.map((p, i) => ({ type: p.type, value: args[i] }))) }]);
  check(`split ${fn}`, n.v, call(fn, args).v);
  return n;
}

// ---------------------------------------------------------------------------
// Judge: a reference reading of the rules above, used only to catch slips.
// ---------------------------------------------------------------------------

const LIST = new Set<string>([A.multiSend, A.multiSendCallOnly]);
const ACCOUNT_ABI = [SIG.eUO, SIG.eUOE, SIG.eTFM, SIG.eTx].map((s) => parseAbiItem(`function ${s}`));
const ACCOUNT_SEL = new Set([SIG.eUO, SIG.eUOE, SIG.eTFM, SIG.eTx].map((s) => toFunctionSelector(s)));
const MS_ABI = [parseAbiItem(`function ${SIG.multiSend}`)];
const MS_SEL = toFunctionSelector(SIG.multiSend);
const DANGEROUS_SIGS = [
  'addOwnerWithThreshold(address,uint256)', 'removeOwner(address,address,uint256)', 'swapOwner(address,address,address)', 'changeThreshold(uint256)',
  'enableModule(address)', 'disableModule(address,address)', 'setGuard(address)', 'setFallbackHandler(address)',
];
const DANGER = new Map(DANGEROUS_SIGS.map((s) => [toFunctionSelector(s), s]));
const ERC20_SIGS = ['transfer(address,uint256)', 'approve(address,uint256)', 'transferFrom(address,address,uint256)'];
const ERC20 = new Map(ERC20_SIGS.map((s) => [toFunctionSelector(s), s]));

type Verdict = { reasons: Set<string>; dangerous: Set<string> };

function decodeMultiSendEntries(data: Hex): { op: number; to: string; data: Hex }[] | null {
  if (size(data) < 4 || slice(data, 0, 4) !== MS_SEL) return null;
  let payload: Hex;
  try {
    payload = (decodeFunctionData({ abi: MS_ABI, data }).args as [Hex])[0];
  } catch {
    return null;
  }
  // viem may tolerate bytes past the ABI encoding; require the canonical length exactly.
  if (encodeFunctionData({ abi: MS_ABI, functionName: 'multiSend', args: [payload] } as never) !== data) return null;
  const out: { op: number; to: string; data: Hex }[] = [];
  const n = size(payload);
  let i = 0;
  while (i < n) {
    if (n - i < 85) return null;
    const op = hexToNumber(slice(payload, i, i + 1));
    const to = slice(payload, i + 1, i + 21);
    const len = hexToBigInt(slice(payload, i + 53, i + 85));
    i += 85;
    if (BigInt(n - i) < len) return null;
    out.push({ op, to, data: len === 0n ? '0x' : slice(payload, i, i + Number(len)) });
    i += Number(len);
  }
  return out;
}

function execution(to: string, data: Hex, op: number, isEntry: boolean, res: Verdict) {
  if (op !== 0 && op !== 1) return void res.reasons.add('bad_operation');
  if (op === 1) {
    if (!LIST.has(to.toLowerCase())) return void res.reasons.add('delegatecall_target');
    if (!decodeMultiSendEntries(data)) return void res.reasons.add('delegatecall_data');
    if (isEntry) return void res.reasons.add('delegatecall_in_batch');
  }
  calldata(data, res);
}

function calldata(data: Hex, res: Verdict) {
  if (size(data) < 4) return;
  const sel = slice(data, 0, 4);
  if (ACCOUNT_SEL.has(sel)) {
    let args: readonly unknown[];
    try {
      args = decodeFunctionData({ abi: ACCOUNT_ABI, data }).args as readonly unknown[];
    } catch {
      return;
    }
    return execution(args[0] as string, args[2] as Hex, Number(args[3]), false, res);
  }
  if (sel === MS_SEL) {
    for (const e of decodeMultiSendEntries(data) ?? []) execution(e.to, e.data, e.op, true, res);
    return;
  }
  const d = DANGER.get(sel);
  if (d) {
    try {
      decodeFunctionData({ abi: [parseAbiItem(`function ${d}`)], data }); // a bare 4-byte selector (bytes4 piece) is not calldata
    } catch {
      return;
    }
    res.dangerous.add(d.slice(0, d.indexOf('(')));
  }
}

const isStep = (x: unknown): x is Record<string, any> => x !== null && typeof x === 'object' && !Array.isArray(x) && 'op' in (x as object);
const valueOf = (x: unknown): Hex => (isStep(x) ? VAL.get(x)! : (x as Hex));
const isHashStep = (x: unknown) => isStep(x) && (['keccak256', 'sha256', 'eip191'].includes(x.op) || (x.op === 'eip712' && x.output !== 'preimage'));

function judge(recipe: unknown): Verdict {
  const res: Verdict = { reasons: new Set(), dangerous: new Set() };
  const walk = (x: unknown) => {
    if (typeof x === 'string' && isHex(x) && size(x) >= 4) calldata(x as Hex, res); // literal anywhere
    if (Array.isArray(x)) return x.forEach(walk);
    if (x === null || typeof x !== 'object') return;
    if (isStep(x)) {
      if (!VAL.has(x)) throw new Error('step without value');
      if (['call', 'abi', 'packed'].includes(x.op)) calldata(VAL.get(x)!, res);
      if (x.op === 'eip712') {
        const fields: Field[] = x.types[x.primaryType];
        const has = (n: string, t: string) => fields.some((f) => f.name === n && f.type === t);
        if (x.primaryType === 'SafeTx' && has('to', 'address') && has('data', 'bytes') && has('operation', 'uint8'))
          execution(x.message.to, valueOf(x.message.data), Number(x.message.operation), false, res);
        if (x.primaryType === 'SafeOp' && has('callData', 'bytes') && has('validUntil', 'uint48')) {
          if (x.message.validUntil === '0') res.reasons.add('no_expiry');
          const cd = valueOf(x.message.callData);
          if (size(cd) >= 4 && ACCOUNT_SEL.has(slice(cd, 0, 4))) calldata(cd, res);
        }
      }
      if (x.op === 'keccak256' && valueOf(x.data).startsWith('0x19')) {
        const d = x.data;
        const ok = isHashStep(d) || (isStep(d) && (d.op === 'packed' || d.op === 'abi') && d.items.length > 0 && isHashStep(d.items[0].value));
        if (!ok) res.reasons.add('hash_of_signed_message');
      }
    }
    for (const v of Object.values(x)) walk(v);
  };
  walk(recipe);
  return res;
}

// --- opaque count (null when the rule leaves the count unclear) --------------

function isPrintableAscii(h: Hex) {
  for (let i = 2; i < h.length; i += 2) {
    const b = parseInt(h.slice(i, i + 2), 16);
    if (b < 0x20 || b > 0x7e) return false;
  }
  return true;
}
function isUtf8(h: Hex) {
  try {
    new TextDecoder('utf-8', { fatal: true }).decode(Buffer.from(h.slice(2), 'hex'));
    return true;
  } catch {
    return false;
  }
}

function opaqueCount(recipe: unknown): number | null {
  let count = 0;
  let unclear = false;
  const lit = (type: AbiParameter, x: unknown) => {
    if (isStep(x)) return step(x);
    const am = type.type.match(/^(.*)\[(\d*)\]$/);
    if (am) return (x as unknown[]).forEach((e) => lit({ ...type, type: am[1] } as AbiParameter, e));
    if (type.type === 'tuple') return (x as unknown[]).forEach((e, i) => lit((type as any).components[i], e));
    if (type.type === 'bytes32') count++;
    else if (/^bytes\d+$/.test(type.type) && type.type !== 'bytes4' && type.type !== 'bytes1') unclear = true; // not used here
    else if (type.type === 'bytes' && size(x as Hex) > 4) {
      const sel = slice(x as Hex, 0, 4);
      if (ERC20.has(sel) || DANGER.has(sel)) {
        decodeFunctionData({ abi: [parseAbiItem(`function ${ERC20.get(sel) ?? DANGER.get(sel)}`)], data: x as Hex });
      } else if (ACCOUNT_SEL.has(sel) || sel === MS_SEL) unclear = true; // decoded literal with bytes inside: count left open
      else count++;
    }
  };
  const e712walk = (types: Types, type: string, x: unknown) => {
    if (isStep(x)) return step(x);
    const am = type.match(/^(.*)\[(\d*)\]$/);
    if (am) return (x as unknown[]).forEach((e) => e712walk(types, am[1], e));
    if (types[type]) return types[type].forEach((f) => e712walk(types, f.type, (x as Record<string, unknown>)[f.name]));
    lit({ type } as AbiParameter, x);
  };
  const step = (s: Record<string, any>) => {
    switch (s.op) {
      case 'call': {
        const item = parseAbiItem(`function ${s.function}`) as { inputs: readonly AbiParameter[] };
        return item.inputs.forEach((p, i) => lit(p, s.args[i]));
      }
      case 'abi':
      case 'packed':
        return s.items.forEach((it: Item) => lit(parseAbiParameter(it.type) as AbiParameter, it.value));
      case 'keccak256':
      case 'sha256':
        return lit({ type: 'bytes' } as AbiParameter, s.data);
      case 'eip191': {
        if (isStep(s.message)) return step(s.message);
        const m = s.message as Hex;
        if (size(m) <= 4 || isPrintableAscii(m)) return;
        if (!isUtf8(m)) count++;
        else unclear = true;
        return;
      }
      case 'eip712':
        if ('salt' in s.domain) unclear = true;
        return e712walk(s.types, s.primaryType, s.message);
      default:
        throw new Error(`op ${s.op}`);
    }
  };
  step(recipe as Record<string, any>);
  return unclear ? null : count;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

type Accepted = { name: string; recipe: unknown; expect: Hex; dangerous: string[]; opaque?: number; source: string };
type Rejected = { name: string; recipe: unknown; error: 'refused' | 'malformed' | 'unsupported'; reason?: string };
const out: (Accepted | Rejected)[] = [];
const names = new Set<string>();
const counts: Record<string, number> = {};
let category = '';
const section = (c: string) => (category = c);
function addName(n: string) {
  if (names.has(n)) throw new Error(`duplicate name ${n}`);
  names.add(n);
  counts[category] = (counts[category] ?? 0) + 1;
}
function topOk(node: N) {
  if (!['eip712', 'eip191', 'keccak256', 'sha256', 'text'].includes(node.r.op as string)) throw new Error('top step');
  if (node.r.op === 'eip712' && node.r.output === 'preimage') throw new Error('top preimage');
}
const sameSet = (a: Set<string>, b: string[]) => a.size === b.length && b.every((x) => a.has(x));

function accept(name: string, node: N, source: string, dangerous: string[] = [], o: { opaque?: number | 'omit' } = {}) {
  name = `policy/${name}`;
  addName(name);
  topOk(node);
  const j = judge(node.r);
  if (j.reasons.size) throw new Error(`${name}: judge refuses (${[...j.reasons]})`);
  if (!sameSet(j.dangerous, dangerous)) throw new Error(`${name}: dangerous ${[...j.dangerous]} != ${dangerous}`);
  const v: Accepted = { name, recipe: node.r, expect: node.v, dangerous };
  const oc = opaqueCount(node.r);
  if (o.opaque !== undefined && o.opaque !== 'omit' && o.opaque !== oc) throw new Error(`${name}: opaque ${oc} != ${o.opaque}`);
  if (oc !== null && o.opaque !== 'omit') v.opaque = oc;
  v.source = source;
  out.push(v);
}
function refuse(name: string, node: N, reason: string) {
  name = `policy/${name}`;
  addName(name);
  topOk(node);
  const j = judge(node.r);
  if (!sameSet(j.reasons, [reason])) throw new Error(`${name}: judge gives {${[...j.reasons]}}, want ${reason}`);
  out.push({ name, recipe: node.r, error: 'refused', reason });
}

// ===========================================================================
// 1. Accepted baselines
// ===========================================================================
section('1 accepted baselines');

accept('accept/safeop-executeUserOp-erc20-transfer', safeOp(eUO(A.usdc, '0', transferUsdc(), '0')), `viem hashTypedData(SafeOp{callData: executeUserOp(usdc, 0, transfer(bob, 1e9), 0)}); ${CROSS.op}`);
accept('accept/safeop-executeUserOp-native-send-empty-data', safeOp(eUO(A.bob, '1000000000000000000', '0x', '0')), `viem hashTypedData; executeUserOp(bob, 1 ether, 0x, 0); ${CROSS.op}`);
accept('accept/safeop-executeUserOp-unrecognised-calldata', safeOp(eUO(A.vault, '0', deposit(), '0')), `viem hashTypedData; inner call deposit(uint256,address) is not recognised: shown, no rule; ${CROSS.op}`);
accept('accept/safeop-executeUserOpWithErrorString-erc20-transfer', safeOp(eUOE(A.usdc, '0', transferUsdc(), '0')), `viem hashTypedData; ${CROSS.op}`);
accept('accept/safeop-execTransactionFromModule-erc20-transfer', safeOp(eTFM(A.usdc, '0', transferUsdc(), '0')), `viem hashTypedData; ${CROSS.op}`);

accept('accept/safeop-delegatecall-multisend-1-entry', safeOp(eUO(A.multiSend, '0', ms([okEntry()]), '1')), `viem hashTypedData; executeUserOp(MultiSend, 0, multiSend([call usdc.transfer]), 1); ${CROSS.op}`);
accept('accept/safeop-delegatecall-multisend-2-entries', safeOp(eUO(A.multiSend, '0', ms([{ op: '0', to: A.usdc, data: approveUsdc() }, { op: '0', to: A.vault, data: deposit() }]), '1')), `viem hashTypedData; entries: usdc.approve (recognised), vault.deposit (not recognised); ${CROSS.op}`);
accept('accept/safeop-delegatecall-multisend-5-entries', safeOp(eUO(A.multiSend, '0', ms([
  { op: '0', to: A.bob, value: '1000000000000000', data: '0x' },
  { op: '0', to: A.usdc, data: transferUsdc() },
  { op: '0', to: A.usdc, data: approveUsdc() },
  { op: '0', to: A.usdc, data: transferFromUsdc() },
  { op: '0', to: A.vault, value: '5', data: deposit() },
]), '1')), `viem hashTypedData; entries: native send with empty data, transfer, approve, transferFrom, unrecognised deposit with value 5; ${CROSS.op}`);
accept('accept/safeop-delegatecall-multisendcallonly-1-entry', safeOp(eUO(A.multiSendCallOnly, '0', ms([{ op: '0', to: A.bob, value: '1', data: '0x' }]), '1')), `viem hashTypedData; MultiSendCallOnly, one native send with empty data; ${CROSS.op}`);
accept('accept/safeop-delegatecall-multisendcallonly-2-entries', safeOp(eUO(A.multiSendCallOnly, '0', ms([okEntry(), { op: '0', to: A.vault, data: deposit() }]), '1')), `viem hashTypedData; ${CROSS.op}`);
accept('accept/safeop-delegatecall-multisendcallonly-4-entries', safeOp(eUO(A.multiSendCallOnly, '0', ms([
  { op: '0', to: A.usdc, data: approveUsdc() }, { op: '0', to: A.vault, data: deposit() }, { op: '0', to: A.carol, data: '0x' }, { op: '0', to: A.usdc, data: transferFromUsdc() },
]), '1')), `viem hashTypedData; ${CROSS.op}`);
accept('accept/safeop-delegatecall-multisend-empty-payload', safeOp(eUO(A.multiSend, '0', call(SIG.multiSend, ['0x']), '1')), `viem hashTypedData; multiSend(0x): zero entries consume the empty payload exactly, so it is well-formed (decision of this round: accepted); ${CROSS.op}`);

accept('accept/safetx-call-erc20-transfer', safeTx(txMsg(A.usdc, transferUsdc(), '0')), `viem hashTypedData(SafeTx); ${CROSS.tx}`);
accept('accept/safetx-delegatecall-multisend', safeTx(txMsg(A.multiSend, ms([okEntry(), { op: '0', to: A.vault, data: deposit() }]), '1')), `viem hashTypedData(SafeTx{to: MultiSend, operation: 1}); ${CROSS.tx}`);
{
  const pre = safeTx(txMsg(A.usdc, transferUsdc(), '0'), 'preimage');
  accept('accept/safetx-preimage-in-safemessage-call', safeMsg(pre), `viem hashTypedData(SafeMessage{message: SafeTx preimage}); preimage checked equal to 0x1901‖domainSeparator‖structHash from SAFE_TX_TYPEHASH, and the result ${CROSS.msg}`);
  const pre2 = safeTx(txMsg(A.multiSendCallOnly, ms([okEntry(), { op: '0', to: A.bob, value: '1', data: '0x' }]), '1'), 'preimage');
  accept('accept/safetx-preimage-in-safemessage-delegatecall-multisendcallonly', safeMsg(pre2), `viem; SafeTx preimage (delegatecall MultiSendCallOnly, 2 call entries) inside SafeMessage; preimage checked against SAFE_TX_TYPEHASH formula, result ${CROSS.msg}`);
}
{
  const sigs = concat([encodeAbiParameters([{ type: 'uint256' }, { type: 'uint256' }], [hexToBigInt(A.member), 65n]), '0x00', toHex(new Uint8Array(32).fill(0x30))]);
  accept('accept/safeop-multisig-execution', safeOp(eUO(A.multisig, '0', eTx(A.usdc, '0', transferUsdc(), '0', sigs), '0')), `viem hashTypedData; executeUserOp(multisig, 0, execTransaction(usdc, 0, transfer, 0, …, signatures), 0); the 97-byte signatures literal is the one opaque value; ${CROSS.op}`, [], { opaque: 1 });
}
accept('accept/safeop-callData-not-account-call', safeOp(call('execute(address,uint256,bytes)', [A.usdc, '0', transferUsdc()])), `viem hashTypedData; callData execute(address,uint256,bytes) is not an account call the page recognises: accepted, no rule; ${CROSS.op}`);
accept('accept/safeop-callData-lookalike-with-operation-1', safeOp(call('execute(address,uint256,bytes,uint8)', [A.carol, '0', transferUsdc(), '1'])), `viem hashTypedData; execute(address,uint256,bytes,uint8) has the shape of an account call but a selector the page does not recognise, so its "operation 1" to an unlisted address is not an execution: accepted, no rule; ${CROSS.op}`);
accept('accept/nested-batch-call-entry-to-account-that-delegatecalls-multisend', safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op: '0', to: A.account, data: eTFM(A.multiSend, '0', okBatch(), '1') }]), '1')), `viem hashTypedData; a batch entry with operation 0 whose data is execTransactionFromModule(MultiSend, …, multiSend([call]), 1): that delegatecall is an account call, not a batch entry, and is to a listed target with well-formed data; ${CROSS.op}`);
{
  const types: Types = { SafeTx: SAFE_TX_TYPES.SafeTx.map((f) => (f.name === 'operation' ? { name: 'operation', type: 'uint256' } : f)) };
  const n = e712({ domain: { chainId: 1, verifyingContract: A.multisig }, types, primaryType: 'SafeTx', message: { ...txMsg(A.carol, transferUsdc(), '1') } });
  accept('accept/safetx-lookalike-operation-uint256', n, 'viem hashTypedData; primary type SafeTx but operation is uint256, not uint8, so by SPEC §5 it is not a Safe transaction (a Safe would also reject the signature: different typehash); its operation 1 to an unlisted address triggers no rule');
}

// ===========================================================================
// 2. Each refusal from each execution source
// ===========================================================================
section('2 refusals by source');

type Src = (to: string, data: Hex | N, op: string) => N;
const SRC: Record<string, Src> = {
  'safetx': (to, d, op) => safeTx(txMsg(to, d, op)),
  'safetx-preimage-in-safemessage': (to, d, op) => safeMsg(safeTx(txMsg(to, d, op), 'preimage')),
  'safeop-executeUserOp': (to, d, op) => safeOp(eUO(to, '0', d, op)),
  'safeop-executeUserOpWithErrorString': (to, d, op) => safeOp(eUOE(to, '0', d, op)),
  'safeop-execTransactionFromModule': (to, d, op) => safeOp(eTFM(to, '0', d, op)),
  'safeop-execTransaction-in-executeUserOp': (to, d, op) => safeOp(eUO(A.multisig, '0', eTx(to, '0', d, op), '0')),
  'multisend-entry': (to, d, op) => safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op, to, data: d }]), '1')),
};
const ALL = Object.keys(SRC);

for (const s of ALL) refuse(`refuse/delegatecall_target/random-address/${s}`, SRC[s](A.random, okBatch(), '1'), 'delegatecall_target');
for (const s of ['safetx', 'safeop-executeUserOp', 'multisend-entry']) refuse(`refuse/delegatecall_target/multisend-one-nibble-off/${s}`, SRC[s](A.multiSendOneNibbleOff, okBatch(), '1'), 'delegatecall_target');
for (const s of ALL) refuse(`refuse/bad_operation/2/${s}`, SRC[s](A.usdc, transferUsdc(), '2'), 'bad_operation');
for (const s of ['safetx', 'safeop-executeUserOp', 'multisend-entry']) refuse(`refuse/bad_operation/255/${s}`, SRC[s](A.usdc, transferUsdc(), '255'), 'bad_operation');

// delegatecall_data: the delegatecall's data is not a well-formed multiSend(bytes).
for (const s of ALL) refuse(`refuse/delegatecall_data/empty-data/${s}`, SRC[s](A.multiSend, '0x', '1'), 'delegatecall_data');
{
  const t = transferUsdc();
  const okE = entryItems(okEntry());
  const bad: Record<string, Hex | N> = {
    'wrong-selector': call('execute(bytes)', [msPayload([okEntry()])]),
    'erc20-transfer-instead-of-multisend': t,
    'payload-truncated-inside-entry-header': call(SIG.multiSend, [packed([...okE, { type: 'uint8', value: '0' }, { type: 'address', value: A.bob }])]),
    'abi-calldata-truncated': slice(okBatch().v, 0, size(okBatch().v) - 32),
    'entry-length-past-end': call(SIG.multiSend, [packed([{ type: 'uint8', value: '0' }, { type: 'address', value: A.usdc }, { type: 'uint256', value: '0' }, { type: 'uint256', value: '100' }, { type: 'bytes', value: t }])]),
    'entry-length-short-leaves-trailing-bytes': call(SIG.multiSend, [packed([{ type: 'uint8', value: '0' }, { type: 'address', value: A.usdc }, { type: 'uint256', value: '0' }, { type: 'uint256', value: '60' }, { type: 'bytes', value: t }])]),
    'trailing-byte-after-last-entry': call(SIG.multiSend, [packed([...okE, { type: 'bytes1', value: '0x00' }])]),
  };
  for (const [k, d] of Object.entries(bad)) refuse(`refuse/delegatecall_data/${k}/safeop-executeUserOp`, SRC['safeop-executeUserOp'](A.multiSend, d, '1'), 'delegatecall_data');
  refuse('refuse/delegatecall_data/trailing-byte-after-last-entry/safetx', SRC.safetx(A.multiSendCallOnly, bad['trailing-byte-after-last-entry'], '1'), 'delegatecall_data');
  refuse('refuse/delegatecall_data/entry-length-past-end/multisend-entry', SRC['multisend-entry'](A.multiSend, bad['entry-length-past-end'], '1'), 'delegatecall_data');
}

// delegatecall_in_batch: a batch entry with operation 1, to a listed target, with well-formed data.
{
  const inner = (target: string = A.multiSend): Entry => ({ op: '1', to: target, data: okBatch() });
  refuse('refuse/delegatecall_in_batch/first-entry', safeOp(eUO(A.multiSend, '0', ms([inner(), okEntry()]), '1')), 'delegatecall_in_batch');
  refuse('refuse/delegatecall_in_batch/last-entry', safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op: '0', to: A.vault, data: deposit() }, inner()]), '1')), 'delegatecall_in_batch');
  refuse('refuse/delegatecall_in_batch/only-entry-to-multisendcallonly', safeOp(eUO(A.multiSendCallOnly, '0', ms([inner(A.multiSendCallOnly)]), '1')), 'delegatecall_in_batch');
  refuse('refuse/delegatecall_in_batch/safetx', safeTx(txMsg(A.multiSend, ms([okEntry(), inner(A.multiSendCallOnly)]), '1')), 'delegatecall_in_batch');
  refuse('refuse/delegatecall_in_batch/deep-in-execTransaction', safeOp(eUO(A.multisig, '0', eTx(A.multiSend, '0', ms([okEntry(), inner()]), '1'), '0')), 'delegatecall_in_batch');
  refuse('refuse/delegatecall_in_batch/safeop-executeUserOpWithErrorString', safeOp(eUOE(A.multiSend, '0', ms([inner(), okEntry()]), '1')), 'delegatecall_in_batch');
}

// Nested batch: a call entry (operation 0) whose data is an account call.
refuse('refuse/nested-batch/call-entry-account-call-delegatecall-unlisted', safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op: '0', to: A.account, data: eTFM(A.random, '0', okBatch(), '1') }]), '1')), 'delegatecall_target');
refuse('refuse/nested-batch/call-entry-account-call-delegatecall-empty-data', safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op: '0', to: A.account, data: eTFM(A.multiSend, '0', '0x', '1') }]), '1')), 'delegatecall_data');
refuse('refuse/nested-batch/call-entry-account-call-bad-operation', safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op: '0', to: A.account, data: eTFM(A.usdc, '0', transferUsdc(), '3') }]), '1')), 'bad_operation');

// Account calldata anywhere (not under a SafeTx/SafeOp).
refuse('refuse/anywhere/keccak256-over-account-call-delegatecall-unlisted', kec(eUO(A.random, '0', okBatch(), '1')), 'delegatecall_target');
refuse('refuse/anywhere/safemessage-bytes-account-call-delegatecall-unlisted', safeMsg(eTFM(A.random, '0', okBatch(), '1')), 'delegatecall_target');

// ===========================================================================
// 3. One payload, three ways (call steps / one hex literal / abi+packed pieces)
// ===========================================================================
section('3 three ways');

function threeWays(label: string, steps: N, split: N, then: (way: string, callData: Hex | N) => void) {
  check(`${label} split`, split.v, steps.v);
  then('call-steps', steps);
  then('hex-literal', steps.v);
  then('abi-packed-pieces', split);
}
{
  // Accepted: executeUserOp(usdc, 0, transfer(bob, 1e9), 0).
  const steps = eUO(A.usdc, '0', transferUsdc(), '0');
  const split = splitCall(SIG.eUO, [A.usdc, '0', splitCall('transfer(address,uint256)', [A.bob, '1000000000']), '0']);
  const expect = safeOp(steps).v;
  threeWays('accept', steps, split, (way, cd) => {
    const n = safeOp(cd);
    check('three ways same expect', n.v, expect);
    accept(`three-ways/accept-erc20-transfer/${way}`, n, `viem hashTypedData; callData written as ${way}; the bytes are identical in all three (checked), so expect is identical; ${CROSS.op}`, [], { opaque: way === 'hex-literal' ? 'omit' : undefined });
  });
}
{
  // Accepted, dangerous: executeUserOp(account, 0, addOwnerWithThreshold(bob, 2), 0).
  const steps = eUO(A.account, '0', call('addOwnerWithThreshold(address,uint256)', [A.bob, '2']), '0');
  const split = splitCall(SIG.eUO, [A.account, '0', splitCall('addOwnerWithThreshold(address,uint256)', [A.bob, '2']), '0']);
  const expect = safeOp(steps).v;
  threeWays('dangerous', steps, split, (way, cd) => {
    const n = safeOp(cd);
    check('three ways same expect', n.v, expect);
    accept(`three-ways/dangerous-addOwnerWithThreshold/${way}`, n, `viem hashTypedData; callData written as ${way}; identical bytes, identical expect; flagged however written; ${CROSS.op}`, ['addOwnerWithThreshold'], { opaque: way === 'hex-literal' ? 'omit' : undefined });
  });
}
{
  // Refused delegatecall_target: executeUserOp(random, 0, multiSend([transfer]), 1).
  const steps = eUO(A.random, '0', okBatch(), '1');
  const split = splitCall(SIG.eUO, [A.random, '0', splitCall(SIG.multiSend, [msPayload([okEntry()])]), '1']);
  threeWays('target', steps, split, (way, cd) => refuse(`three-ways/delegatecall_target/${way}`, safeOp(cd), 'delegatecall_target'));
}
{
  // Refused delegatecall_in_batch: the inner delegatecall is only visible by decoding the multiSend payload.
  const inner: Entry = { op: '1', to: A.multiSendCallOnly, data: okBatch() };
  const steps = eUO(A.multiSend, '0', ms([okEntry(), inner]), '1');
  const split = splitCall(SIG.eUO, [A.multiSend, '0', splitCall(SIG.multiSend, [msPayload([okEntry(), inner])]), '1']);
  threeWays('in_batch', steps, split, (way, cd) => refuse(`three-ways/delegatecall_in_batch/${way}`, safeOp(cd), 'delegatecall_in_batch'));
}

// ===========================================================================
// 4. no_expiry
// ===========================================================================
section('4 no_expiry');

refuse('refuse/no_expiry/safeop-validUntil-0', safeOp(eUO(A.usdc, '0', transferUsdc(), '0'), { validUntil: '0' }), 'no_expiry');
refuse('refuse/no_expiry/safeop-validUntil-0-callData-not-account-call', safeOp(call('execute(address,uint256,bytes)', [A.usdc, '0', transferUsdc()]), { validUntil: '0' }), 'no_expiry');
refuse('refuse/no_expiry/safeop-preimage-in-safemessage', safeMsg(safeOp(eUO(A.usdc, '0', transferUsdc(), '0'), { validUntil: '0', output: 'preimage' })), 'no_expiry');
accept('accept/no_expiry/safeop-validUntil-1', safeOp(eUO(A.usdc, '0', transferUsdc(), '0'), { validUntil: '1' }), `viem hashTypedData; validUntil 1 is an expiry (long past, but not "forever"); ${CROSS.op}`);
accept('accept/no_expiry/safeop-validUntil-max-uint48', safeOp(eUO(A.usdc, '0', transferUsdc(), '0'), { validUntil: '281474976710655' }), `viem hashTypedData; validUntil 2^48-1; ${CROSS.op}`);

// ===========================================================================
// 5. hash_of_signed_message
// ===========================================================================
section('5 hash_of_signed_message');

function find(label: string, f: (i: number) => boolean) {
  for (let i = 0; i < 100000; i++) if (f(i)) return i;
  throw new Error(`no ${label}`);
}
const iK = find('keccak', (i) => keccak256(stringToHex(`k${i}`)).startsWith('0x19'));
const iS = find('sha256', (i) => sha256(stringToHex(`s${i}`)).startsWith('0x19'));
const iE = find('eip191', (i) => hashMessage({ raw: stringToHex(`m${i}`) }).startsWith('0x19'));
const ping = (n: number) => e712({ domain: { name: 'Ping', chainId: 1 }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: String(n) } });
const iP = find('eip712', (i) => ping(i).v.startsWith('0x19'));
const iF = find('selector', (i) => toFunctionSelector(`f${i}()`).startsWith('0x19'));
const k19 = () => kec(stringToHex(`k${iK}`));
const s19 = () => sha(stringToHex(`s${iS}`));
const bf = `found by counting i upward until viem's output starts with 0x19`;
{
  const mailDomain = { name: 'Ether Mail', version: '1', chainId: 1, verifyingContract: '0xcccccccccccccccccccccccccccccccccccccccc' };
  const mailTypes: Types = { Person: [{ name: 'name', type: 'string' }, { name: 'wallet', type: 'address' }], Mail: [{ name: 'from', type: 'Person' }, { name: 'to', type: 'Person' }, { name: 'contents', type: 'string' }] };
  const mailMsg = { from: { name: 'Cow', wallet: '0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826' }, to: { name: 'Bob', wallet: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' }, contents: 'Hello, Bob!' };
  const pre = e712({ domain: mailDomain, types: mailTypes, primaryType: 'Mail', message: mailMsg, output: 'preimage' });
  check('mail digest', keccak256(pre.v), '0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2');
  refuse('refuse/hash_of_signed_message/literal-0x19', kec(concat(['0x19', stringToHex('Ethereum Signed Message:\n5Hello')])), 'hash_of_signed_message');
  refuse('refuse/hash_of_signed_message/packed-bytes1-0x19-hand-built-eip712', kec(packed([{ type: 'bytes1', value: '0x19' }, { type: 'bytes1', value: '0x01' }, { type: 'bytes32', value: slice(pre.v, 2, 34) }, { type: 'bytes32', value: slice(pre.v, 34, 66) }])), 'hash_of_signed_message');
  refuse('refuse/hash_of_signed_message/eip712-preimage-step', kec(pre), 'hash_of_signed_message');
}
refuse('refuse/hash_of_signed_message/safetx-preimage-step', kec(safeTx(txMsg(A.usdc, transferUsdc(), '0'), 'preimage')), 'hash_of_signed_message');
refuse('refuse/hash_of_signed_message/near-miss-packed-first-item-bytes32-literal', kec(packed([{ type: 'bytes32', value: k19().v }, { type: 'uint256', value: '1' }])), 'hash_of_signed_message');
accept('accept/hash_of_signed_message/abi-first-item-hash-step', kec(abi([{ type: 'bytes32', value: k19() }, { type: 'uint256', value: '1' }])), `viem keccak256(encodeAbiParameters(bytes32 keccak256("k${iK}"), uint256 1)); the first item is a hash step whose output starts with 0x19 (${bf})`);
refuse('refuse/hash_of_signed_message/call-step-selector-0x19', kec(call(`f${iF}()`, [])), 'hash_of_signed_message');
refuse('refuse/hash_of_signed_message/nested-in-safemessage', safeMsg(abi([{ type: 'bytes32', value: kec(concat(['0x1901', keccak256('0x01'), keccak256('0x02')])) }])), 'hash_of_signed_message');

accept('accept/hash_of_signed_message/keccak256-of-keccak256-step-0x19', kec(k19()), `viem keccak256(keccak256("k${iK}")); the inner hash starts with 0x19 (${bf}) but data is a hash step`);
accept('accept/hash_of_signed_message/keccak256-of-sha256-step-0x19', kec(s19()), `viem keccak256(sha256("s${iS}")); inner starts with 0x19 (${bf})`);
accept('accept/hash_of_signed_message/keccak256-of-eip191-step-0x19', kec(e191(stringToHex(`m${iE}`))), `viem keccak256(hashMessage("m${iE}")); inner starts with 0x19 (${bf})`);
accept('accept/hash_of_signed_message/keccak256-of-eip712-step-0x19', kec(ping(iP)), `viem keccak256(hashTypedData(Ping{n: ${iP}})); inner starts with 0x19 (${bf})`);
accept('accept/hash_of_signed_message/packed-first-item-keccak256-step-0x19', kec(packed([{ type: 'bytes32', value: k19() }, { type: 'uint256', value: '1' }])), `viem keccak256(encodePacked(bytes32 keccak256("k${iK}"), uint256 1)); the first item is a hash step`);
accept('accept/hash_of_signed_message/packed-first-item-uint256-sha256-step-0x19', kec(packed([{ type: 'uint256', value: s19() }, { type: 'address', value: A.bob }])), `viem keccak256(encodePacked(uint256 sha256("s${iS}"), address)); the first item's value is a hash step (in a uint256 slot)`);
accept('accept/hash_of_signed_message/sha256-over-0x19-literal', sha(concat(['0x19', stringToHex('Ethereum Signed Message:\n5Hello')])), 'viem sha256; the rule is about keccak256 only');

// ===========================================================================
// 6. Dangerous flags
// ===========================================================================
section('6 dangerous');

const DANGEROUS_CALLS: [string, unknown[]][] = [
  ['addOwnerWithThreshold(address,uint256)', [A.bob, '2']],
  ['removeOwner(address,address,uint256)', [A.sentinel, A.bob, '1']],
  ['swapOwner(address,address,address)', [A.sentinel, A.bob, A.carol]],
  ['changeThreshold(uint256)', ['2']],
  ['enableModule(address)', [A.carol]],
  ['disableModule(address,address)', [A.sentinel, A.carol]],
  ['setGuard(address)', [A.carol]],
  ['setFallbackHandler(address)', [A.carol]],
];
for (const [fn, args] of DANGEROUS_CALLS) {
  const name = fn.slice(0, fn.indexOf('('));
  accept(`dangerous/${name}`, safeOp(eUO(A.account, '0', call(fn, args), '0')), `viem hashTypedData; executeUserOp(account itself, 0, ${fn}, 0); ${CROSS.op}`, [name]);
}
accept('dangerous/two-in-multisend-batch', safeOp(eUO(A.multiSend, '0', ms([okEntry(), { op: '0', to: A.account, data: call('enableModule(address)', [A.carol]) }, { op: '0', to: A.account, data: call('setGuard(address)', [A.carol]) }]), '1')), `viem hashTypedData; batch entries 2 and 3 are dangerous; ${CROSS.op}`, ['enableModule', 'setGuard']);
accept('dangerous/deep-in-execTransaction', safeOp(eUO(A.multisig, '0', eTx(A.multisig, '0', call('changeThreshold(uint256)', ['1']), '0'), '0')), `viem hashTypedData; executeUserOp(multisig) → execTransaction(multisig itself, changeThreshold(1)); ${CROSS.op}`, ['changeThreshold']);
accept('dangerous/safetx-swapOwner', safeTx(txMsg(A.multisig, call('swapOwner(address,address,address)', [A.sentinel, A.bob, A.carol]), '0')), `viem hashTypedData(SafeTx); ${CROSS.tx}`, ['swapOwner']);
accept('dangerous/to-another-address', safeOp(eUO(A.carol, '0', call('removeOwner(address,address,uint256)', [A.sentinel, A.bob, '1']), '0')), `viem hashTypedData; flagged by selector, never by address: the call is to 0x3333…3333, not to the account; ${CROSS.op}`, ['removeOwner']);
accept('dangerous/lookalike-addOwnerWithThreshold-address', safeOp(eUO(A.account, '0', call('addOwnerWithThreshold(address)', [A.bob]), '0')), `viem hashTypedData; addOwnerWithThreshold(address) has a different selector (${toFunctionSelector('addOwnerWithThreshold(address)')} vs ${toFunctionSelector('addOwnerWithThreshold(address,uint256)')}): not recognised, not flagged; its name is a claim; ${CROSS.op}`, []);
accept('dangerous/lookalike-changeThreshold-uint8', safeOp(eUO(A.account, '0', call('changeThreshold(uint8)', ['2']), '0')), `viem hashTypedData; changeThreshold(uint8) is not changeThreshold(uint256): not flagged; ${CROSS.op}`, []);

// ===========================================================================
// 7. Opaque counts
// ===========================================================================
section('7 opaque');

{
  const inner = e191(stringToHex('Hello world'));
  accept('opaque/safemessage-eip191-ascii', safeMsg(abi([{ type: 'bytes32', value: inner }])), `viem; SafeMessage over eip191 of printable ASCII "Hello world": shown as text, nothing opaque; ${CROSS.msg}`, [], { opaque: 0 });
  accept('opaque/safemessage-abi-bytes32-literal', safeMsg(abi([{ type: 'bytes32', value: keccak256(stringToHex('raw hash')) }])), `viem; SafeMessage over a bytes32 literal (the eth_sign case): 1 opaque; ${CROSS.msg}`, [], { opaque: 1 });
  accept('opaque/safemessage-bytes-literal-4-bytes', safeMsg('0xdeadbeef'), `viem; a 4-byte bytes literal is not "over 4 bytes": 0 opaque; ${CROSS.msg}`, [], { opaque: 0 });
  accept('opaque/safemessage-bytes-literal-5-bytes', safeMsg('0xdeadbeef01'), `viem; a 5-byte unrecognised bytes literal: 1 opaque; ${CROSS.msg}`, [], { opaque: 1 });
}
{
  const withdraw = call('withdraw(uint256)', ['5']).v;
  if (size(withdraw) !== 36) throw new Error('36');
  accept('opaque/safeop-unrecognised-calldata-literal-36-bytes', safeOp(eUO(A.vault, '0', withdraw, '0')), `viem hashTypedData; inner data is the literal ${withdraw} (withdraw(uint256), not recognised): 1 opaque; ${CROSS.op}`, [], { opaque: 1 });
  accept('opaque/safeop-erc20-transfer-literal', safeOp(eUO(A.usdc, '0', transferUsdc().v, '0')), `viem hashTypedData; inner data is a literal ERC-20 transfer, decoded by the page: 0 opaque; ${CROSS.op}`, [], { opaque: 0 });
}
accept('opaque/eip191-non-utf8-literal', e191('0xfffe80c328a0'), 'viem hashMessage({raw}); the message is not UTF-8: 1 opaque', [], { opaque: 1 });
accept('opaque/keccak256-over-ascii-literal', kec(stringToHex('abcdef')), 'viem keccak256; a 6-byte keccak256 data literal is a bytes literal over 4 bytes (only an eip191 message is shown as text): 1 opaque', [], { opaque: 1 });

// ---------------------------------------------------------------------------
// Lint: lowercase hex, no JSON numbers outside domain.chainId, top-level keys.
// ---------------------------------------------------------------------------
for (const v of out) {
  const walk = (x: unknown, key: string) => {
    if (typeof x === 'string' && /^0x/.test(x) && /[A-F]/.test(x)) throw new Error(`uppercase hex in ${v.name}`);
    if (typeof x === 'number' && key !== 'chainId') throw new Error(`JSON number in ${v.name}`);
    if (x && typeof x === 'object') for (const [k, c] of Object.entries(x)) walk(c, Array.isArray(x) ? key : k);
  };
  walk(v.recipe, '');
}

process.stdout.write('[\n' + out.map((v) => JSON.stringify(v)).join(',\n') + '\n]\n');
process.stderr.write(`${out.length} vectors: ${out.filter((v) => 'expect' in v).length} accepted, ${out.filter((v) => 'error' in v).length} refused\n`);
for (const [c, n] of Object.entries(counts)) process.stderr.write(`  ${c}: ${n}\n`);
process.stderr.write(`brute force: k${iK} s${iS} m${iE} Ping{n:${iP}} f${iF}()\n`);

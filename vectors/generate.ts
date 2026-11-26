/**
 * SignThis recipe test vectors — generator.
 *
 * RUN THIS FROM A SEPARATE DIRECTORY THAT HAS viem INSTALLED, never inside the
 * signthis.dev repo (the repo stays zero-dependency):
 *
 *   mkdir /tmp/signthis-vectors && cd /tmp/signthis-vectors
 *   bun init -y && bun add viem@2.58.6
 *   cp <signthis.dev>/vectors/generate.ts .
 *   bun generate.ts > recipes.json          # then diff against <signthis.dev>/vectors/recipes.json
 *
 * Optional: SIGNTHIS_VELA_REPO=/path/to/vela-wallet bun generate.ts > recipes.json
 *   also executes Vela Wallet's own code (its committed web-core wasm build and
 *   its trusted-signer page JS, both only read) on the same inputs and asserts
 *   that it gives the same value. Without SIGNTHIS_VELA_REPO those checks are skipped and
 *   the `source` texts say so; the expected values are identical either way.
 *
 * Every `expect` is computed by viem from the same inputs the recipe holds,
 * composed the way the recipe nests. Nothing here re-implements hashing or ABI
 * encoding; the small walkers below only turn recipe literals into viem's
 * argument types (decimal string -> bigint) and recipes into JSON.
 */
import {
  type AbiParameter,
  type Hex,
  concat,
  encodeAbiParameters,
  encodeFunctionData,
  encodePacked,
  getContractAddress,
  getTypesForEIP712Domain,
  hashDomain,
  hashMessage,
  hashStruct,
  hashTypedData,
  hexToBigInt,
  keccak256,
  numberToHex,
  parseAbiItem,
  parseAbiParameter,
  sha256,
  size,
  slice,
  stringToHex,
  toFunctionSelector,
  toHex,
} from 'viem';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';

// ---------------------------------------------------------------------------
// Nodes: a step's recipe JSON together with its value, computed by viem.
// ---------------------------------------------------------------------------

class N {
  constructor(
    readonly r: Record<string, unknown>,
    readonly v: Hex,
  ) {}
}

/** Recipe JSON of any value position: a node becomes its step object. */
function R(x: unknown): unknown {
  if (x instanceof N) return x.r;
  if (Array.isArray(x)) return x.map(R);
  if (x !== null && typeof x === 'object') {
    return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k, v]) => [k, R(v)]));
  }
  return x;
}

const V = (x: Hex | N): Hex => (x instanceof N ? x.v : x);

/** Shapes the page refuses when they are hashed or written as abi/packed (SPEC §5). */
const RECOGNISED_SELECTORS = new Set(
  [
    'executeUserOp(address,uint256,bytes,uint8)',
    'executeUserOpWithErrorString(address,uint256,bytes,uint8)',
    'execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)',
    'execTransactionFromModule(address,uint256,bytes,uint8)',
    'multiSend(bytes)',
    'transfer(address,uint256)',
    'approve(address,uint256)',
    'transferFrom(address,address,uint256)',
  ].map((s) => toFunctionSelector(s)),
);

let allow0x19 = false;
function guardHashInput(data: Hex) {
  if (!allow0x19 && data.startsWith('0x19')) throw new Error(`keccak256 input starts with 0x19: ${data.slice(0, 20)}`);
}
function guardCalldataShape(op: string, out: Hex) {
  if (size(out) >= 4 && RECOGNISED_SELECTORS.has(slice(out, 0, 4))) throw new Error(`${op} output looks like recognised calldata`);
}

const kec = (data: Hex | N) => {
  guardHashInput(V(data));
  return new N({ op: 'keccak256', data: R(data) }, keccak256(V(data)));
};
const sha = (data: Hex | N) => new N({ op: 'sha256', data: R(data) }, sha256(V(data)));
const e191 = (message: Hex | N) => new N({ op: 'eip191', message: R(message) }, hashMessage({ raw: V(message) }));

// --- literal -> viem argument, directed by the ABI type -----------------------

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
  if (p.type === 'tuple') {
    const comps = (p as { components: readonly AbiParameter[] }).components;
    const xs = x as unknown[];
    if (xs.length !== comps.length) throw new Error('tuple arity');
    return xs.map((e, i) => conv(comps[i], e));
  }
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
  const out = encodeAbiParameters(
    params,
    items.map((it, i) => conv(params[i], it.value)),
  );
  guardCalldataShape('abi', out);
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
  const out = encodePacked(types, values);
  guardCalldataShape('packed', out);
  return new N({ op: 'packed', items: itemsJson(items) }, out);
};

const call = (fn: string, args: unknown[], names?: string[]) => {
  const item = parseAbiItem(`function ${fn}`) as { type: 'function'; name: string; inputs: readonly AbiParameter[] };
  if (item.inputs.length !== args.length) throw new Error('arity');
  const data = encodeFunctionData({
    abi: [item],
    functionName: item.name,
    args: item.inputs.map((p, i) => conv(p, args[i])),
  } as never);
  if (slice(data, 0, 4) !== toFunctionSelector(fn)) throw new Error('selector');
  const r: Record<string, unknown> = { op: 'call', function: fn, args: R(args) };
  if (names) r.names = names;
  return new N(r, data);
};

// --- EIP-712 -----------------------------------------------------------------

type Field = { name: string; type: string };
type Types = Record<string, Field[]>;
type Domain = { name?: string; version?: string; chainId?: number | string; verifyingContract?: string; salt?: string };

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
    const want = types[type].map((f) => f.name).sort().join(',');
    if (Object.keys(obj).sort().join(',') !== want) throw new Error(`message keys of ${type}`);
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
// Output
// ---------------------------------------------------------------------------

type Vector =
  | { name: string; recipe: unknown; expect: Hex; source: string }
  | { name: string; recipe: unknown; error: 'malformed' | 'unsupported' | 'refused' };
const out: Vector[] = [];
const names = new Set<string>();
function addName(n: string) {
  if (names.has(n)) throw new Error(`duplicate name ${n}`);
  names.add(n);
}
function pass(name: string, node: N, source = 'viem') {
  addName(name);
  if (!['eip712', 'eip191', 'keccak256', 'sha256', 'text'].includes(node.r.op as string)) throw new Error('top step');
  if (node.r.op === 'eip712' && node.r.output === 'preimage') throw new Error('top preimage');
  const { depth, steps } = measure(node.r);
  if (depth > 32 || steps > 4096) throw new Error(`limits ${name}`);
  out.push({ name, recipe: node.r, expect: node.v, source });
}
function fail(name: string, recipe: unknown, error: 'malformed' | 'unsupported' | 'refused') {
  // The rules of SPEC §5 are covered by policy.json (generate-policy.ts); they are no longer emitted here.
  if (name.startsWith('refused/')) return;
  addName(name);
  out.push({ name, recipe, error });
}
function measure(x: unknown, d = 0): { depth: number; steps: number } {
  let depth = d;
  let steps = 0;
  const isStep = x !== null && typeof x === 'object' && !Array.isArray(x) && 'op' in (x as object);
  const here = isStep ? d + 1 : d;
  if (isStep) {
    steps = 1;
    depth = here;
  }
  if (x !== null && typeof x === 'object') {
    for (const v of Object.values(x as object)) {
      const m = measure(v, here);
      depth = Math.max(depth, m.depth);
      steps += m.steps;
    }
  }
  return { depth, steps };
}

// ---------------------------------------------------------------------------
// Sample data
// ---------------------------------------------------------------------------

const bytesOf = (n: number, start = 0) => toHex(Uint8Array.from({ length: n }, (_, i) => (start + i) & 0xff));
const ascii = (s: string) => stringToHex(s);
const A = {
  alice: '0x1111111111111111111111111111111111111111',
  bob: '0x2222222222222222222222222222222222222222',
  carol: '0x3333333333333333333333333333333333333333',
  zero: '0x0000000000000000000000000000000000000000',
  usdc: '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48', // USDC, Ethereum
  usdcBase: '0x833589fcd6edb6e08f4c7c32d4f71b54bda02913', // USDC, Base
  account: '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe',
  member: '0x4444444444444444444444444444444444444444',
  multisig: '0x5555555555555555555555555555555555555555',
  registry: '0x6666666666666666666666666666666666666666',
  feeRecipient: '0x7777777777777777777777777777777777777777',
  // Safe / ERC-4337 deployments, lowercase (the same values Vela pins in rust/crates/vela-core/src/safe.rs)
  entryPoint: '0x0000000071727de22e5e9d8baf0edac6f37da032',
  safe4337Module: '0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226',
  multiSend: '0x38869bf66a61cf6bdb996a6ae40d5853fd43b526',
  multiSendCallOnly: '0x9641d764fc13c8b624c04430c7356c1c7c8102e2',
  proxyFactory: '0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67',
  safeSingleton: '0x29fcb43b46531bca003ddc8fcb67ffe91900c762',
} as const;
const UINT256_MAX = ((1n << 256n) - 1n).toString();
const INT256_MIN = (-(1n << 255n)).toString();
const INT256_MAX = ((1n << 255n) - 1n).toString();

// Published Safe constants (safe-smart-account v1.4.1 / Safe4337Module v0.3.0).
const SAFE_DOMAIN_SEPARATOR_TYPEHASH = '0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';
const SAFE_MSG_TYPEHASH = '0x60b3cbf8b4a223d68d641b3b6ddf9a298e7f33710cf3d3a9d1146b5a6150fbca';
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';
const SAFE_OP_TYPEHASH = '0xc03dfc11d8b10bf9cf703d558958c8c42777f785d998c62060d85a4f0ef6ea7f';

/** Safe's domainSeparator(): keccak256(abi.encode(DOMAIN_SEPARATOR_TYPEHASH, chainId, this)). */
const safeDomain = (chainId: bigint, contract: string) =>
  keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }], [SAFE_DOMAIN_SEPARATOR_TYPEHASH, chainId, contract as Hex]));
/** CompatibilityFallbackHandler.getMessageHashForSafe(safe, message). */
const safeMessageHash = (chainId: bigint, safe: string, message: Hex) =>
  keccak256(
    encodePacked(
      ['bytes1', 'bytes1', 'bytes32', 'bytes32'],
      ['0x19', '0x01', safeDomain(chainId, safe), keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }], [SAFE_MSG_TYPEHASH, keccak256(message)]))],
    ),
  );

const SAFE_TX_TYPES: Types = {
  SafeTx: [
    { name: 'to', type: 'address' },
    { name: 'value', type: 'uint256' },
    { name: 'data', type: 'bytes' },
    { name: 'operation', type: 'uint8' },
    { name: 'safeTxGas', type: 'uint256' },
    { name: 'baseGas', type: 'uint256' },
    { name: 'gasPrice', type: 'uint256' },
    { name: 'gasToken', type: 'address' },
    { name: 'refundReceiver', type: 'address' },
    { name: 'nonce', type: 'uint256' },
  ],
};
const SAFE_OP_TYPES: Types = {
  SafeOp: [
    { name: 'safe', type: 'address' },
    { name: 'nonce', type: 'uint256' },
    { name: 'initCode', type: 'bytes' },
    { name: 'callData', type: 'bytes' },
    { name: 'verificationGasLimit', type: 'uint128' },
    { name: 'callGasLimit', type: 'uint128' },
    { name: 'preVerificationGas', type: 'uint256' },
    { name: 'maxPriorityFeePerGas', type: 'uint128' },
    { name: 'maxFeePerGas', type: 'uint128' },
    { name: 'paymasterAndData', type: 'bytes' },
    { name: 'validAfter', type: 'uint48' },
    { name: 'validUntil', type: 'uint48' },
    { name: 'entryPoint', type: 'address' },
  ],
};
const SAFE_MESSAGE_TYPES: Types = { SafeMessage: [{ name: 'message', type: 'bytes' }] };

if (keccak256(stringToHex('SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)')) !== SAFE_OP_TYPEHASH)
  throw new Error('SAFE_OP_TYPEHASH');

type SafeOpMsg = {
  safe: string; nonce: string; initCode: Hex | N; callData: Hex | N;
  verificationGasLimit: string; callGasLimit: string; preVerificationGas: string;
  maxPriorityFeePerGas: string; maxFeePerGas: string; paymasterAndData: Hex | N;
  validAfter: string; validUntil: string; entryPoint: string;
};
/** Safe4337Module._getSafeOp's hash, computed from its published formula with viem primitives. */
function safeOpHashByFormula(chainId: bigint, module: string, m: SafeOpMsg) {
  const struct = keccak256(
    encodeAbiParameters(
      ['bytes32', 'address', 'uint256', 'bytes32', 'bytes32', 'uint128', 'uint128', 'uint256', 'uint128', 'uint128', 'bytes32', 'uint48', 'uint48', 'address'].map((type) => ({ type })),
      [SAFE_OP_TYPEHASH, m.safe, BigInt(m.nonce), keccak256(V(m.initCode)), keccak256(V(m.callData)), BigInt(m.verificationGasLimit), BigInt(m.callGasLimit), BigInt(m.preVerificationGas), BigInt(m.maxPriorityFeePerGas), BigInt(m.maxFeePerGas), keccak256(V(m.paymasterAndData)), Number(m.validAfter), Number(m.validUntil), m.entryPoint] as never,
    ),
  );
  return keccak256(concat(['0x1901', safeDomain(chainId, module), struct]));
}

type SafeTxMsg = { to: string; value: string; data: Hex | N; operation: string; safeTxGas: string; baseGas: string; gasPrice: string; gasToken: string; refundReceiver: string; nonce: string };
/** Safe.getTransactionHash, from its published formula with viem primitives. */
function safeTxHashByFormula(chainId: bigint, safe: string, t: SafeTxMsg) {
  const struct = keccak256(
    encodeAbiParameters(
      ['bytes32', 'address', 'uint256', 'bytes32', 'uint8', 'uint256', 'uint256', 'uint256', 'address', 'address', 'uint256'].map((type) => ({ type })),
      [SAFE_TX_TYPEHASH, t.to, BigInt(t.value), keccak256(V(t.data)), Number(t.operation), BigInt(t.safeTxGas), BigInt(t.baseGas), BigInt(t.gasPrice), t.gasToken, t.refundReceiver, BigInt(t.nonce)] as never,
    ),
  );
  return { preimage: concat(['0x1901', safeDomain(chainId, safe), struct]), hash: keccak256(concat(['0x1901', safeDomain(chainId, safe), struct])) };
}

const check = (what: string, a: Hex, b: Hex) => {
  if (a.toLowerCase() !== b.toLowerCase()) throw new Error(`${what}: ${a} != ${b}`);
};

// ---------------------------------------------------------------------------
// Vela Wallet's own code (optional, read-only)
// ---------------------------------------------------------------------------

const VELA = process.env.SIGNTHIS_VELA_REPO;
type VelaCore = Record<string, (...args: unknown[]) => unknown>;
let vela: VelaCore | null = null;
let velaPage: { ceremony: { memberChallengeFor: (inputs: unknown, rpId: string) => { challenge: Uint8Array } } } | null = null;
let velaWasmName = '';
if (VELA) {
  const pkg = path.join(VELA, 'rust/pkg-web');
  const url = fs.readFileSync(path.join(pkg, 'vela_core_wasm_url.js'), 'utf8').match(/'\/(vela_core_bg\.[0-9a-f]+\.wasm)'/);
  if (!url) throw new Error('wasm url');
  velaWasmName = url[1];
  const core = (await import(path.join(pkg, 'vela_core.js'))) as VelaCore & { initSync: (m: unknown) => void };
  core.initSync({ module: fs.readFileSync(path.join(VELA, 'assets/wasm', url[1])) });
  vela = core;
  const ctx: Record<string, unknown> = { TextEncoder, BigInt };
  ctx.window = ctx;
  vm.createContext(ctx);
  const lib = path.join(VELA, 'app-web/trusted-signer/src/lib');
  for (const f of ['keccak.js', 'abi.js', 'encode.js', 'ceremony.js']) vm.runInContext(fs.readFileSync(path.join(lib, f), 'utf8'), ctx, { filename: f });
  velaPage = ctx.VelaCS as never;
}
const velaHex = (u: unknown) => toHex(u as Uint8Array);
/** Run `f` against Vela's code when available; returns the `source` suffix. */
function velaCheck(label: string, expected: Hex, f: () => Hex): string {
  if (!vela) return ` Vela check (${label}) not run: SIGNTHIS_VELA_REPO unset.`;
  check(`Vela ${label}`, f(), expected);
  return ` Executed Vela's ${label}: equal.`;
}

// ===========================================================================
// 1. Each step alone
// ===========================================================================

pass('keccak256/empty', kec('0x'));
pass('keccak256/abc', kec(ascii('abc')));
for (const n of [135, 136, 137, 300]) pass(`keccak256/${n}-bytes`, kec(bytesOf(n)), `viem keccak256 over bytes 0x00,0x01,... (${n} bytes; rate is 136)`);
pass('sha256/empty', sha('0x'));
pass('sha256/abc', sha(ascii('abc')));
for (const n of [55, 56, 64, 65, 200]) pass(`sha256/${n}-bytes`, sha(bytesOf(n)), `viem sha256 over bytes 0x00,0x01,... (${n} bytes; block is 64)`);
pass('eip191/empty', e191('0x'), 'viem hashMessage({raw:"0x"}) = keccak256("\\x19Ethereum Signed Message:\\n0")');
pass('eip191/hello', e191(ascii('Hello')), 'viem hashMessage({raw}) over UTF-8 "Hello"');
pass('eip191/9-bytes', e191(ascii('123456789')), 'viem hashMessage; length "9"');
pass('eip191/10-bytes', e191(ascii('1234567890')), 'viem hashMessage; length "10"');
pass('eip191/99-bytes', e191(bytesOf(99, 0x20)), 'viem hashMessage; length "99"');
pass('eip191/100-bytes', e191(bytesOf(100, 0x20)), 'viem hashMessage; length "100"');
pass('eip191/non-utf8', e191('0xfffe80c328a0a1f0288cbc'), 'viem hashMessage({raw}) over bytes that are not UTF-8');
pass('eip191/32-bytes-hashlike', e191(keccak256(ascii('x'))), 'viem hashMessage({raw}) over 32 raw bytes (length "32", not hex text)');
pass('sha256/of-keccak256', sha(kec(ascii('abc'))), 'viem sha256(keccak256("abc"))');
pass('keccak256/of-sha256', kec(sha(ascii('abc'))), 'viem keccak256(sha256("abc"))');
pass('keccak256/of-eip191', kec(e191(ascii('Hello'))), 'viem keccak256(hashMessage("Hello"))');

// ===========================================================================
// 2. ABI encoding (wrapped in keccak256: the top step must be a hash)
// ===========================================================================

const kAbi = (name: string, items: Item[], note = '') => pass(`abi/${name}`, kec(abi(items)), `viem keccak256(encodeAbiParameters(...))${note}`);

kAbi('uint8-extremes', [{ type: 'uint8', value: '0' }, { type: 'uint8', value: '255' }]);
kAbi('uint256-extremes', [{ type: 'uint256', value: '0' }, { type: 'uint256', value: '1' }, { type: 'uint256', value: UINT256_MAX }]);
kAbi('odd-widths', [{ type: 'uint24', value: '16777215' }, { type: 'uint48', value: '1800001800' }, { type: 'uint128', value: ((1n << 128n) - 1n).toString() }, { type: 'uint160', value: '1' }, { type: 'int24', value: '-8388608' }]);
kAbi('int256-negatives-extremes', [{ type: 'int256', value: '-1' }, { type: 'int256', value: INT256_MIN }, { type: 'int256', value: INT256_MAX }, { type: 'int256', value: '0' }]);
kAbi('int8-extremes', [{ type: 'int8', value: '-128' }, { type: 'int8', value: '127' }, { type: 'int8', value: '-1' }]);
kAbi('address', [{ type: 'address', value: A.zero }, { type: 'address', value: A.usdc }]);
kAbi('bool', [{ type: 'bool', value: true }, { type: 'bool', value: false }]);
kAbi('bytesN', [{ type: 'bytes1', value: '0xab' }, { type: 'bytes4', value: '0xdeadbeef' }, { type: 'bytes32', value: keccak256(ascii('b32')) }, { type: 'bytes20', value: A.alice }]);
kAbi('bytes-lengths', [{ type: 'bytes', value: '0x' }, { type: 'bytes', value: bytesOf(31, 1) }, { type: 'bytes', value: bytesOf(32, 1) }, { type: 'bytes', value: bytesOf(33, 1) }]);
kAbi('string-lengths', [{ type: 'string', value: '' }, { type: 'string', value: 'a'.repeat(31) }, { type: 'string', value: 'b'.repeat(32) }, { type: 'string', value: 'c'.repeat(33) }]);
kAbi('string-utf8', [{ type: 'string', value: 'héllo 世界 🙂' }], '; string is UTF-8 encoded (18 bytes for 10 characters)');
kAbi('fixed-arrays', [{ type: 'uint256[3]', value: ['1', '2', '3'] }, { type: 'address[2]', value: [A.alice, A.bob] }, { type: 'bool[1]', value: [true] }]);
kAbi('dynamic-arrays', [{ type: 'uint256[]', value: [] }, { type: 'uint8[]', value: ['7', '8'] }, { type: 'string[]', value: ['', 'x', 'y'.repeat(40)] }, { type: 'bytes[]', value: ['0x01', '0x'] }]);
kAbi('fixed-array-of-dynamic', [{ type: 'string[2]', value: ['one', 'two'] }, { type: 'bytes[2]', value: ['0x', bytesOf(33)] }]);
kAbi('nested-arrays', [{ type: 'uint256[][]', value: [['1'], [], ['2', '3']] }, { type: 'uint8[2][]', value: [['1', '2'], ['3', '4']] }]);
kAbi('tuple-static', [{ type: '(address,uint256)', value: [A.bob, '1000000'] }]);
kAbi('tuple-nested-dynamic', [{ type: '((uint256,bytes),string,(bool,bytes32))', value: [['5', '0xc0ffee'], 'nested', [true, keccak256(ascii('t'))]] }]);
kAbi('array-of-tuples-with-dynamic-members', [{ type: '(address,bytes,string[])[]', value: [[A.alice, '0x01', ['a']], [A.bob, '0x', []], [A.carol, bytesOf(40), ['b', 'c']]] }]);
kAbi('mixed-head-tail', [
  { type: 'uint256', value: '42' },
  { type: 'bytes', value: bytesOf(65, 0x40) },
  { type: 'address', value: A.alice },
  { type: 'string[]', value: ['α', 'βγ'] },
  { type: '(bool,bytes32)', value: [false, keccak256('0x')] },
  { type: 'uint8', value: '9' },
  { type: '(uint256,string)[2]', value: [['1', 'x'], ['2', '']] },
]);
kAbi('names-do-not-change-encoding', [{ type: 'uint256', value: '42', name: 'answer' }, { type: 'string', value: 'q', name: 'question' }], '; names are not encoded (same bytes as without them)');
kAbi('no-items', [], '; abi.encode() is empty, so this is keccak256 of nothing');

// ===========================================================================
// 2b. Packed encoding
// ===========================================================================

const kPacked = (name: string, items: Item[], note = '') => pass(`packed/${name}`, kec(packed(items)), `viem keccak256(encodePacked(...))${note}`);

kPacked('integers', [{ type: 'uint8', value: '255' }, { type: 'uint16', value: '258' }, { type: 'uint48', value: '1800001800' }, { type: 'uint256', value: '1' }]);
kPacked('signed-integers', [{ type: 'int8', value: '-1' }, { type: 'int16', value: '-2' }, { type: 'int256', value: INT256_MIN }]);
kPacked('address-bool-bytesN', [{ type: 'address', value: A.alice }, { type: 'bool', value: true }, { type: 'bool', value: false }, { type: 'bytes1', value: '0x7f' }, { type: 'bytes4', value: '0x01020304' }, { type: 'bytes32', value: keccak256(ascii('p')) }]);
kPacked('bytes-and-string', [{ type: 'string', value: 'label:' }, { type: 'bytes', value: '0xc0ffee' }, { type: 'string', value: '' }, { type: 'bytes', value: '0x' }, { type: 'string', value: 'é' }]);
kPacked('arrays-elements-padded', [{ type: 'uint8[]', value: ['1', '2'] }, { type: 'address[]', value: [A.alice, A.bob] }, { type: 'bool[2]', value: [true, false] }, { type: 'bytes4[]', value: ['0xaabbccdd'] }, { type: 'int16[]', value: ['-1'] }], '; array elements are padded to 32 bytes (bytesN right, integers sign-extended)');
kPacked('empty-array', [{ type: 'uint8', value: '1' }, { type: 'uint256[]', value: [] }]);
kPacked('lengthPrefix', [{ type: 'uint8', value: '0' }, { type: 'address', value: A.bob }, { type: 'uint256', value: '0' }, { type: 'bytes', value: '0xdeadbeef', lengthPrefix: 'uint256' }], '; lengthPrefix emits uint256 length (viem encodePacked uint256) before the bytes');
kPacked('lengthPrefix-empty', [{ type: 'uint8', value: '0' }, { type: 'address', value: A.bob }, { type: 'uint256', value: '1000' }, { type: 'bytes', value: '0x', lengthPrefix: 'uint256' }], '; empty bytes: 32 zero bytes of length, no data');
kPacked('no-items', [], '; empty');

// ===========================================================================
// 3. call
// ===========================================================================

const kCall = (name: string, n: N, note = '') => pass(`call/${name}`, kec(n), `viem keccak256(encodeFunctionData(...))${note}`);

kCall('no-args', call('claim()', []), '; calldata is the 4-byte selector alone');
kCall('transfer', call('transfer(address,uint256)', [A.bob, '1000000000']));
kCall('transfer-with-names', call('transfer(address,uint256)', [A.bob, '1000000000'], ['to', 'amount']), '; names are not encoded');
kCall('tuple-and-dynamic', call('submit((address,uint256,bytes)[],string,bytes32,uint8[2])', [[[A.alice, '1', '0x'], [A.bob, '2', bytesOf(33)]], 'memo', keccak256(ascii('s')), ['3', '4']]));
kCall('nested-call-as-bytes', call('executeUserOp(address,uint256,bytes,uint8)', [A.usdc, '0', call('transfer(address,uint256)', [A.bob, '5']), '0']), '; inner calldata is the bytes argument');
kCall('calls-in-bytes-array', call('multicall(bytes[])', [[call('transfer(address,uint256)', [A.bob, '1']), call('approve(address,uint256)', [A.carol, UINT256_MAX])]]), '; a step as each element of bytes[]');

// ===========================================================================
// 4. EIP-712
// ===========================================================================

const mailSpec = {
  domain: { name: 'Ether Mail', version: '1', chainId: 1, verifyingContract: '0xcccccccccccccccccccccccccccccccccccccccc' },
  types: {
    Person: [{ name: 'name', type: 'string' }, { name: 'wallet', type: 'address' }],
    Mail: [{ name: 'from', type: 'Person' }, { name: 'to', type: 'Person' }, { name: 'contents', type: 'string' }],
  } as Types,
  primaryType: 'Mail',
  message: {
    from: { name: 'Cow', wallet: '0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826' },
    to: { name: 'Bob', wallet: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' },
    contents: 'Hello, Bob!',
  },
};
const mail = e712(mailSpec);
check('EIP-712 Mail example', mail.v, '0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2');
pass('eip712/spec-mail-example', mail, 'viem hashTypedData; equals the digest published in EIP-712 (0xbe609aee…7bd2)');

const mailV4 = e712({
  domain: { name: 'Ether Mail', version: '1', chainId: 1, verifyingContract: '0xcccccccccccccccccccccccccccccccccccccccc' },
  types: {
    Person: [{ name: 'name', type: 'string' }, { name: 'wallets', type: 'address[]' }],
    Mail: [{ name: 'from', type: 'Person' }, { name: 'to', type: 'Person[]' }, { name: 'contents', type: 'string' }],
  },
  primaryType: 'Mail',
  message: {
    from: { name: 'Cow', wallets: ['0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826', '0xdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef'] },
    to: [{ name: 'Bob', wallets: ['0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb', '0xb0bdabea57b0bdabea57b0bdabea57b0bdabea57', '0xb0b0b0b0b0b0b000000000000000000000000000'] }],
    contents: 'Hello, Bob!',
  },
});
const MAIL_V4_KNOWN = '0xa85c2e2b118698e88db68a8105b794a8cc7cec074e89ef991cb4f5f533819cc2';
pass('eip712/arrays-of-structs-v4-mail', mailV4, `viem hashTypedData${mailV4.v === MAIL_V4_KNOWN ? '; equals the eth-sig-util v4 test digest 0xa85c2e2b…9cc2 (its unused Group type left out)' : ''}`);

const orderTypes: Types = {
  Fee: [{ name: 'recipient', type: 'address' }, { name: 'bps', type: 'uint16' }],
  Order: [
    { name: 'maker', type: 'address' },
    { name: 'fee', type: 'Fee' },
    { name: 'assets', type: 'Asset[]' },
    { name: 'memo', type: 'string' },
    { name: 'salt', type: 'bytes32' },
    { name: 'data', type: 'bytes' },
    { name: 'delta', type: 'int256' },
    { name: 'ok', type: 'bool' },
    { name: 'ids', type: 'uint256[2]' },
    { name: 'tags', type: 'bytes4[]' },
    { name: 'notes', type: 'string[]' },
  ],
  Asset: [{ name: 'token', type: 'address' }, { name: 'amount', type: 'uint256' }, { name: 'tag', type: 'bytes4' }],
};
const orderMsg = {
  maker: A.alice,
  fee: { recipient: A.feeRecipient, bps: '30' },
  assets: [{ token: A.usdc, amount: '1000000', tag: '0x01020304' }, { token: A.zero, amount: '0', tag: '0x00000000' }],
  memo: 'naïve ☃',
  salt: keccak256(ascii('salt')),
  data: bytesOf(70),
  delta: '-12345',
  ok: true,
  ids: ['1', UINT256_MAX],
  tags: [],
  notes: ['', 'two'],
};
pass('eip712/nested-structs-all-field-kinds', e712({ domain: { name: 'Orders', chainId: 10 }, types: orderTypes, primaryType: 'Order', message: orderMsg }), 'viem hashTypedData; dependent types encoded in alphabetical order (Order then Asset then Fee), empty array, fixed array, bytes/string/bytes32/int256/bool fields');

pass('eip712/recursive-type', e712({
  domain: { name: 'Tree' },
  types: { Node: [{ name: 'value', type: 'uint256' }, { name: 'children', type: 'Node[]' }] },
  primaryType: 'Node',
  message: { value: '1', children: [{ value: '2', children: [] }, { value: '3', children: [{ value: '4', children: [] }] }] },
}), 'viem hashTypedData; a struct that contains an array of itself');

pass('eip712/domain-chainId-verifyingContract', e712({ domain: { chainId: 1, verifyingContract: A.account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: '0xc0ffee' } }), 'viem hashTypedData; EIP712Domain(uint256 chainId,address verifyingContract)');
pass('eip712/domain-all-five', e712({ domain: { name: 'All', version: '2', chainId: 137, verifyingContract: A.carol, salt: keccak256(ascii('domain salt')) }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: '18446744073709551615' } }), 'viem hashTypedData; EIP712Domain(string name,string version,uint256 chainId,address verifyingContract,bytes32 salt)');
pass('eip712/domain-name-only', e712({ domain: { name: 'Only a name' }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: '0' } }), 'viem hashTypedData; EIP712Domain(string name)');
pass('eip712/domain-chainId-as-decimal-string', e712({ domain: { name: 'Str', version: '1', chainId: '8453' }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: '7' } }), 'viem hashTypedData with chainId 8453; the recipe writes it as the string "8453"');
pass('eip712/domain-salt-only', e712({ domain: { salt: '0x0000000000000000000000000000000000000000000000000000000000000001' }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: '1' } }), 'viem hashTypedData; EIP712Domain(bytes32 salt)');

const permit = (chainId: number, token: string, owner: string) =>
  e712({
    domain: { name: 'USD Coin', version: '2', chainId, verifyingContract: token },
    types: { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] },
    primaryType: 'Permit',
    message: { owner, spender: A.bob, value: '1000000', nonce: '0', deadline: '1800000000' },
  });
pass('eip712/erc2612-permit', permit(1, A.usdc, A.alice), 'viem hashTypedData');

pass('eip712/preimage-under-sha256', sha(e712({ ...mailSpec, output: 'preimage' })), 'viem sha256(0x1901 ‖ hashDomain ‖ hashStruct) of the EIP-712 Mail example; the 66-byte preimage is checked to keccak to 0xbe609aee…7bd2');

// ===========================================================================
// 5. Step substitution
// ===========================================================================

pass('substitution/step-in-bytes', kec(abi([{ type: 'bytes', value: call('transfer(address,uint256)', [A.bob, '1']) }, { type: 'uint256', value: '2' }])), 'viem: keccak256(encodeAbiParameters([bytes,uint256],[encodeFunctionData(transfer), 2]))');
pass('substitution/step-in-bytes32', kec(abi([{ type: 'bytes32', value: kec(ascii('inner')) }])), 'viem: keccak256(encodeAbiParameters([bytes32],[keccak256("inner")]))');
pass('substitution/step-in-uint256', kec(abi([{ type: 'uint256', value: sha(ascii('n')) }])), 'viem: keccak256(encodeAbiParameters([uint256],[hexToBigInt(sha256("n"))]))');
pass('substitution/eip191-in-bytes32', kec(abi([{ type: 'bytes32', value: e191(ascii('m')) }, { type: 'address', value: A.alice }])), 'viem');
pass('substitution/eip712-in-bytes32', kec(abi([{ type: 'bytes32', value: permit(1, A.usdc, A.alice) }])), 'viem');
pass('substitution/steps-in-array-elements', kec(abi([{ type: 'bytes32[]', value: [kec('0x01'), sha('0x02'), keccak256('0x03')] }, { type: 'bytes[]', value: [packed([{ type: 'string', value: 'p' }]), '0x'] }])), 'viem; steps as elements of bytes32[] and bytes[] beside literals');
pass('substitution/step-in-tuple-component', kec(abi([{ type: '(uint256,bytes,bytes32)', value: [sha('0x'), call('claim()', []), kec('0xaa')] }])), 'viem; steps in uint256, bytes and bytes32 components of a tuple');
pass('substitution/step-in-packed-bytes32-and-uint256', kec(packed([{ type: 'bytes32', value: kec('0x01') }, { type: 'uint256', value: sha('0x02') }, { type: 'bytes', value: abi([{ type: 'uint8', value: '1' }]) }])), 'viem keccak256(encodePacked(...)) with step values');
pass('substitution/step-in-lengthPrefix-bytes', kec(packed([{ type: 'uint8', value: '0' }, { type: 'address', value: A.usdc }, { type: 'uint256', value: '0' }, { type: 'bytes', value: call('transfer(address,uint256)', [A.bob, '7']), lengthPrefix: 'uint256' }])), 'viem; lengthPrefix of a step value is the length of its result (68)');
pass('substitution/eip712-bytes-and-bytes32-and-uint256-fields', e712({
  domain: { chainId: 1, verifyingContract: A.account },
  types: { Bundle: [{ name: 'payload', type: 'bytes' }, { name: 'digest', type: 'bytes32' }, { name: 'nonce', type: 'uint256' }, { name: 'sub', type: 'Sub' }], Sub: [{ name: 'blob', type: 'bytes' }] },
  primaryType: 'Bundle',
  message: { payload: call('transfer(address,uint256)', [A.bob, '9']), digest: kec(ascii('d')), nonce: sha(ascii('n')), sub: { blob: packed([{ type: 'string', value: 'sub' }]) } },
}), 'viem hashTypedData with step values computed by viem (calldata, keccak256, sha256 as uint256, packed in a nested struct)');
pass('substitution/eip712-preimage-in-bytes', e712({
  domain: { chainId: 1, verifyingContract: A.account },
  types: SAFE_MESSAGE_TYPES,
  primaryType: 'SafeMessage',
  message: { message: e712({ ...mailSpec, output: 'preimage' }) },
}), 'viem hashTypedData(SafeMessage{message: 66-byte preimage of the EIP-712 Mail example})');

{
  let d: N = sha('0x');
  for (let i = 1; i < 32; i++) d = sha(d);
  pass('limits/depth-32', d, 'viem sha256 applied 32 times, starting from sha256("0x"); 32 nested steps');
  fail('limits/depth-33', sha(d).r, 'malformed');
}
{
  const many = (n: number) => sha(packed(Array.from({ length: n }, () => ({ type: 'bytes32', value: sha('0x') }))));
  pass('limits/4096-steps', many(4094), 'viem sha256(encodePacked(bytes32 x 4094, each sha256("0x"))); 1 + 1 + 4094 = 4096 steps');
  fail('limits/4097-steps', many(4095).r, 'malformed');
}
{
  // Depth across kinds of step.
  const deep = e712({
    domain: { chainId: 1, verifyingContract: A.account },
    types: SAFE_MESSAGE_TYPES,
    primaryType: 'SafeMessage',
    message: { message: abi([{ type: 'bytes32', value: kec(packed([{ type: 'bytes', value: call('f(bytes)', [abi([{ type: 'bytes32', value: sha(e191(ascii('deep'))) }])]) }])) }]) },
  });
  pass('substitution/deep-mixed-nesting', deep, 'viem, composed: eip712 > abi > keccak256 > packed > call > abi > sha256 > eip191');
}

// ===========================================================================
// 6. Worked examples of EXAMPLES.md, expanded
// ===========================================================================

{
  // 1. A Safe account signs "Hello".
  const inner = e191(ascii('Hello'));
  const ex1 = e712({ domain: { chainId: 1, verifyingContract: A.account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: abi([{ type: 'bytes32', value: inner }]) } });
  check('ex1 Safe formula', ex1.v, safeMessageHash(1n, A.account, inner.v));
  pass('examples/1-safe-message', ex1, 'viem hashTypedData; cross-checked with getMessageHashForSafe from the published Safe constants (SAFE_MSG_TYPEHASH, DOMAIN_SEPARATOR_TYPEHASH) via viem primitives: equal');
}
{
  // 2. A Safe 4337 account sends 1,000 USDC.
  const callData = call('executeUserOp(address,uint256,bytes,uint8)', [A.usdc, '0', call('transfer(address,uint256)', [A.bob, '1000000000']), '0']);
  const m: SafeOpMsg = {
    safe: A.account, nonce: '7', initCode: '0x', callData,
    verificationGasLimit: '300000', callGasLimit: '200000', preVerificationGas: '100000',
    maxPriorityFeePerGas: '1000000000', maxFeePerGas: '30000000000', paymasterAndData: '0x',
    validAfter: '0', validUntil: '1800001800', entryPoint: A.entryPoint,
  };
  const ex2 = e712({ domain: { chainId: 1, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
  check('ex2 SafeOp formula', ex2.v, safeOpHashByFormula(1n, A.safe4337Module, m));
  pass('examples/2-safe4337-usdc-transfer', ex2, 'viem hashTypedData (Safe4337Module v0.3.0 SafeOp); cross-checked with the module\'s published formula (SAFE_OP_TYPEHASH 0xc03dfc11…a7f, abi.encode of the fields with keccak256 of the bytes fields) via viem primitives: equal');
}
{
  // 3. A member account approves a multisig transaction (SafeTx preimage inside SafeMessage).
  const t: SafeTxMsg = { to: A.usdc, value: '0', data: call('transfer(address,uint256)', [A.bob, '250000000']), operation: '0', safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: A.zero, refundReceiver: A.zero, nonce: '3' };
  const pre = e712({ domain: { chainId: 1, verifyingContract: A.multisig }, types: SAFE_TX_TYPES, primaryType: 'SafeTx', message: t, output: 'preimage' });
  const ex3 = e712({ domain: { chainId: 1, verifyingContract: A.member }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: pre } });
  const f = safeTxHashByFormula(1n, A.multisig, t);
  check('ex3 SafeTx preimage', pre.v, f.preimage);
  check('ex3 formula', ex3.v, safeMessageHash(1n, A.member, f.preimage));
  pass('examples/3-multisig-member-approval', ex3, 'viem hashTypedData(SafeMessage{message: SafeTx preimage}); cross-checked: the preimage equals 0x1901‖domainSeparator‖keccak256(abi.encode(SAFE_TX_TYPEHASH,…)) and the result equals getMessageHashForSafe(member, preimage), both from published Safe constants via viem primitives');
}
{
  // 4. A registry proof.
  const ex4 = kec(abi([
    { name: 'chainId', type: 'uint256', value: '1' },
    { name: 'registry', type: 'address', value: A.registry },
    { name: 'rpId', type: 'string', value: 'example.com' },
    { name: 'publicKey', type: 'bytes', value: '0x04' + bytesOf(64, 0x80).slice(2) },
    { name: 'binding', type: 'bytes32', value: kec(abi([{ name: 'groupPublicKey', type: 'bytes', value: '0x04' + bytesOf(64, 0x10).slice(2) }, { name: 'attestation', type: 'bytes', value: bytesOf(37, 0xa0) }])) },
  ]));
  pass('examples/4-registry-proof', ex4, 'viem keccak256(encodeAbiParameters(uint256,address,string,bytes,bytes32)) with binding = keccak256(encodeAbiParameters(bytes,bytes))');
}

// ===========================================================================
// 7. Vela Wallet's operations, with fixed sample inputs
// ===========================================================================

{
  // 7a. Wallet send: one ERC-20 transfer, deployed Safe (user_op::calculate_safe_op_hash via attestSafeOpHash).
  const chainId = 8453;
  const transfer = call('transfer(address,uint256)', [A.bob, '25000000']);
  const callData = call('executeUserOp(address,uint256,bytes,uint8)', [A.usdcBase, '0', transfer, '0']);
  const m: SafeOpMsg = {
    safe: A.account, nonce: '12', initCode: '0x', callData,
    verificationGasLimit: '412195', callGasLimit: '96000', preVerificationGas: '61234',
    maxPriorityFeePerGas: '1000000', maxFeePerGas: '12000000', paymasterAndData: '0x',
    validAfter: '0', validUntil: '1800001800', entryPoint: A.entryPoint,
  };
  const n = e712({ domain: { chainId, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
  check('vela 7a formula', n.v, safeOpHashByFormula(BigInt(chainId), A.safe4337Module, m));
  const suffix = velaCheck('wasm attestSafeOpHash (calldata checked against Vela\'s own build_native_call_data for the same call)', n.v, () =>
    velaHex(vela!.attestSafeOpHash(JSON.stringify({
      sender: m.safe, nonce: '0x' + BigInt(m.nonce).toString(16), init_code_hex: '0x', call_data_hex: V(callData),
      verification_gas_limit: m.verificationGasLimit, call_gas_limit: m.callGasLimit, pre_verification_gas: m.preVerificationGas,
      max_fee_per_gas: m.maxFeePerGas, max_priority_fee_per_gas: m.maxPriorityFeePerGas, paymaster_and_data_hex: '0x',
      valid_after: Number(m.validAfter), valid_until: Number(m.validUntil),
    }), JSON.stringify({ inner: [{ to: A.usdcBase, value_hex: '0', data_hex: V(transfer) }], fee: null, always_multi_send: false }), BigInt(chainId))));
  pass('vela/safeop-erc20-send', n, 'viem hashTypedData; cross-checked with the Safe4337Module formula via viem primitives.' + suffix);
}
{
  // 7b. dApp batch (wallet_sendCalls) + in-band USDC fee leg: executeUserOp(MultiSend, 0, multiSend(packed), DELEGATECALL).
  const chainId = 8453;
  const legs = [
    { to: A.usdcBase, value: '0', data: call('approve(address,uint256)', [A.carol, '5000000']) },
    { to: A.carol, value: '0', data: call('deposit(uint256,address)', ['5000000', A.account]) },
    { to: A.bob, value: '1000000000000000', data: '0x' as Hex },
  ];
  const fee = { to: A.usdcBase, value: '0', data: call('transfer(address,uint256)', [A.feeRecipient, '21000']) };
  const entries = [...legs, fee].flatMap((l): Item[] => [
    { type: 'uint8', value: '0' }, { type: 'address', value: l.to }, { type: 'uint256', value: l.value }, { type: 'bytes', value: l.data, lengthPrefix: 'uint256' },
  ]);
  const callData = call('executeUserOp(address,uint256,bytes,uint8)', [A.multiSend, '0', call('multiSend(bytes)', [packed(entries)]), '1']);
  const m: SafeOpMsg = {
    safe: A.account, nonce: '13', initCode: '0x', callData,
    verificationGasLimit: '412195', callGasLimit: '350000', preVerificationGas: '70000',
    maxPriorityFeePerGas: '1000000', maxFeePerGas: '12000000', paymasterAndData: '0x',
    validAfter: '0', validUntil: '1800001800', entryPoint: A.entryPoint,
  };
  const n = e712({ domain: { chainId, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
  check('vela 7b formula', n.v, safeOpHashByFormula(BigInt(chainId), A.safe4337Module, m));
  const suffix = velaCheck('wasm attestSafeOpHash (MultiSend calldata checked against Vela\'s build_multi_send_execute_call_data with the fee leg built by build_in_band_fee_leg)', n.v, () =>
    velaHex(vela!.attestSafeOpHash(JSON.stringify({
      sender: m.safe, nonce: '0x' + BigInt(m.nonce).toString(16), init_code_hex: '0x', call_data_hex: V(callData),
      verification_gas_limit: m.verificationGasLimit, call_gas_limit: m.callGasLimit, pre_verification_gas: m.preVerificationGas,
      max_fee_per_gas: m.maxFeePerGas, max_priority_fee_per_gas: m.maxPriorityFeePerGas, paymaster_and_data_hex: '0x',
      valid_after: 0, valid_until: Number(m.validUntil),
    }), JSON.stringify({
      inner: legs.map((l) => ({ to: l.to, value_hex: '0x' + BigInt(l.value).toString(16), data_hex: V(l.data) })),
      fee: { gas_fee_token: A.usdcBase, recipient: A.feeRecipient, amount_hex: '0x' + (21000).toString(16) },
      always_multi_send: false,
    }), BigInt(chainId))));
  pass('vela/safeop-batch-multisend-with-fee-leg', n, 'viem hashTypedData; cross-checked with the Safe4337Module formula via viem primitives.' + suffix);
}
{
  // 7c. First operation of an undeployed Safe: initCode = factory ‖ createProxyWithNonce(singleton, setupData, saltNonce).
  const chainId = 100;
  const ecdh = crypto.createECDH('prime256v1');
  ecdh.setPrivateKey(Buffer.from('0101010101010101010101010101010101010101010101010101010101010101', 'hex'));
  const pub = ecdh.getPublicKey(); // 04 ‖ x ‖ y
  const x = pub.subarray(1, 33);
  const y = pub.subarray(33, 65);
  // Vela's wasm computeSafeAddress(x, y) for this key, recorded here so the vector does not need Vela to regenerate.
  const SETUP_DATA = '0xb63e800d0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000100000000000000000000000038869bf66a61cf6bdb996a6ae40d5853fd43b526000000000000000000000000000000000000000000000000000000000000014000000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c226000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000100000000000000000000000094a4f6affbd8975951142c3999aeab7ecee555c200000000000000000000000000000000000000000000000000000000000001c48d80ff0a00000000000000000000000000000000000000000000000000000000000000200000000000000000000000000000000000000000000000000000000000000172012dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000648d0dc49f0000000000000000000000000000000000000000000000000000000000000020000000000000000000000000000000000000000000000000000000000000000100000000000000000000000075cf11467937ce3f2f357ce24ffc3dbf8fd5c2260194a4f6affbd8975951142c3999aeab7ecee555c2000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000640dd9692f6ff03b949241ce1dadd43519e6960e0a85b41a69a05c328103aa2bce1594ca163c4f753a55bf01dc53f6c0b0c7eee78b40c6ff7d25a96e2282b989cef71c144a0000000000000000000000000000000000000000000000000000000000000100000000000000000000000000000000000000000000000000000000000000000000000000000000000000' as Hex;
  const SALT_NONCE = '0x34da18f8be8504eaf62a2abda0e0162b1a12ed06d63dd1bf0cd5b0d1e6614b3c' as Hex;
  const INIT_CODE_HASH = '0xe298282cefe913ab5d282047161268a8222e4bd4ed106300c547894bbefd31ee' as Hex;
  const sender = '0x15a6b5ccd56f8e8d6fe988186679c475390d14d0';
  if (toHex(pub) !== '0x046ff03b949241ce1dadd43519e6960e0a85b41a69a05c328103aa2bce1594ca163c4f753a55bf01dc53f6c0b0c7eee78b40c6ff7d25a96e2282b989cef71c144a') throw new Error('P-256 sample key');
  // The Safe address is CREATE2(factory, keccak256(keccak256(setupData) ‖ saltNonce), initCodeHash).
  check('vela 7c address', getContractAddress({ opcode: 'CREATE2', from: A.proxyFactory, salt: keccak256(concat([keccak256(SETUP_DATA), SALT_NONCE])), bytecodeHash: INIT_CODE_HASH }), sender);
  if (vela) {
    const info = vela.computeSafeAddress(new Uint8Array(x), new Uint8Array(y)) as { address: string; setup_data: string; salt_nonce: string; init_code_hash: string };
    const h = (s: string) => (s.startsWith('0x') ? s : '0x' + s) as Hex;
    check('vela computeSafeAddress setup', h(info.setup_data), SETUP_DATA);
    check('vela computeSafeAddress salt', h(info.salt_nonce), SALT_NONCE);
    check('vela computeSafeAddress address', h(info.address), sender as Hex);
  }
  const setupData = SETUP_DATA;
  const saltNonce = SALT_NONCE;
  {
    const initCode = packed([
      { type: 'address', value: A.proxyFactory },
      { type: 'bytes', value: call('createProxyWithNonce(address,bytes,uint256)', [A.safeSingleton, setupData, hexToBigInt(saltNonce).toString()]) },
    ]);
    const callData = call('executeUserOp(address,uint256,bytes,uint8)', [A.bob, '50000000000000000', '0x', '0']);
    const m: SafeOpMsg = {
      safe: sender, nonce: '0', initCode, callData,
      verificationGasLimit: '2000000', callGasLimit: '60000', preVerificationGas: '90000',
      maxPriorityFeePerGas: '1000000000', maxFeePerGas: '2000000000', paymasterAndData: '0x',
      validAfter: '0', validUntil: '1800001800', entryPoint: A.entryPoint,
    };
    const n = e712({ domain: { chainId, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
    check('vela 7c formula', n.v, safeOpHashByFormula(BigInt(chainId), A.safe4337Module, m));
    const suffix = velaCheck('wasm attestSafeOpHash (native-send calldata checked against Vela\'s build_native_call_data)', n.v, () =>
      velaHex(vela!.attestSafeOpHash(JSON.stringify({
        sender, nonce: '0x0', init_code_hex: V(initCode), call_data_hex: V(callData),
        verification_gas_limit: m.verificationGasLimit, call_gas_limit: m.callGasLimit, pre_verification_gas: m.preVerificationGas,
        max_fee_per_gas: m.maxFeePerGas, max_priority_fee_per_gas: m.maxPriorityFeePerGas, paymaster_and_data_hex: '0x',
        valid_after: 0, valid_until: Number(m.validUntil),
      }), JSON.stringify({ inner: [{ to: A.bob, value_hex: '0xb1a2bc2ec50000', data_hex: '0x' }], fee: null, always_multi_send: false }), BigInt(chainId))));
    pass('vela/safeop-undeployed-with-initcode', n, 'viem hashTypedData; setupData, saltNonce and the Safe address are Vela\'s wasm computeSafeAddress output for the P-256 key with private scalar 0x01…01 (address re-derived with viem getContractAddress CREATE2: equal); initCode laid out as Vela\'s assemble_init_code (factory ‖ createProxyWithNonce calldata), derived from its source, not executed; cross-checked with the Safe4337Module formula via viem primitives.' + suffix);
  }
}
{
  // 7d. Multisig execution by a member account: SafeOp whose call is execTransaction on the multisig.
  const chainId = 100;
  const sigs = concat([encodeAbiParameters([{ type: 'uint256' }, { type: 'uint256' }], [hexToBigInt(A.member), 65n]), '0x00', bytesOf(32, 0x30)]);
  const exec = call('execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)', [A.usdc, '0', call('transfer(address,uint256)', [A.bob, '250000000']), '0', '0', '0', '0', A.zero, A.zero, sigs]);
  const callData = call('executeUserOp(address,uint256,bytes,uint8)', [A.multisig, '0', exec, '0']);
  const m: SafeOpMsg = {
    safe: A.member, nonce: '4', initCode: '0x', callData,
    verificationGasLimit: '412195', callGasLimit: '180000', preVerificationGas: '65000',
    maxPriorityFeePerGas: '1000000000', maxFeePerGas: '2000000000', paymasterAndData: '0x',
    validAfter: '0', validUntil: '1800001800', entryPoint: A.entryPoint,
  };
  const n = e712({ domain: { chainId, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
  check('vela 7d formula', n.v, safeOpHashByFormula(BigInt(chainId), A.safe4337Module, m));
  const suffix = velaCheck('wasm attestSafeOpHash (executeUserOp wrapper checked against Vela\'s build_native_call_data)', n.v, () =>
    velaHex(vela!.attestSafeOpHash(JSON.stringify({
      sender: m.safe, nonce: '0x4', init_code_hex: '0x', call_data_hex: V(callData),
      verification_gas_limit: m.verificationGasLimit, call_gas_limit: m.callGasLimit, pre_verification_gas: m.preVerificationGas,
      max_fee_per_gas: m.maxFeePerGas, max_priority_fee_per_gas: m.maxPriorityFeePerGas, paymaster_and_data_hex: '0x',
      valid_after: 0, valid_until: Number(m.validUntil),
    }), JSON.stringify({ inner: [{ to: A.multisig, value_hex: '0', data_hex: V(exec) }], fee: null, always_multi_send: false }), BigInt(chainId))));
  pass('vela/safeop-multisig-execute', n, 'viem hashTypedData; the execTransaction arguments (one contract signature) are sample values, not Vela-built; cross-checked with the Safe4337Module formula via viem primitives.' + suffix);
}
{
  // 7e. personal_sign "Hello" → SafeMessage under the account's domain.
  const chainId = 8453;
  const inner = e191(ascii('Hello'));
  const n = e712({ domain: { chainId, verifyingContract: A.account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: abi([{ type: 'bytes32', value: inner }]) } });
  check('vela 7e formula', n.v, safeMessageHash(BigInt(chainId), A.account, inner.v));
  const suffix = velaCheck('wasm signMessageHash("personal_sign") then attestSafeMessageHash (user_op::compute_safe_message_hash)', n.v, () => {
    const orig = vela!.signMessageHash('personal_sign', JSON.stringify(['0x48656c6c6f', A.account])) as Uint8Array;
    check('vela personal_sign original hash', velaHex(orig), inner.v);
    return velaHex(vela!.attestSafeMessageHash(orig, BigInt(chainId), A.account));
  });
  pass('vela/safemessage-personal-sign', n, 'viem; cross-checked with getMessageHashForSafe from published Safe constants.' + suffix);
}
{
  // 7f. SIWE (personal_sign of UTF-8 text).
  const chainId = 1;
  const siwe = 'app.example wants you to sign in with your Ethereum account:\n' + '0x5AFE5afe5AFE5aFE5aFE5afE5AfE5aFe5aFE5afe' + '\n\nSign in to app.example\n\nURI: https://app.example\nVersion: 1\nChain ID: 1\nNonce: 32891756\nIssued At: 2026-11-26T10:00:00Z';
  const inner = e191(ascii(siwe));
  const n = e712({ domain: { chainId, verifyingContract: A.account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: abi([{ type: 'bytes32', value: inner }]) } });
  check('vela 7f formula', n.v, safeMessageHash(BigInt(chainId), A.account, inner.v));
  const suffix = velaCheck('wasm signMessageHash("personal_sign", text) then attestSafeMessageHash', n.v, () => {
    const orig = vela!.signMessageHash('personal_sign', JSON.stringify([siwe, A.account])) as Uint8Array;
    check('vela siwe original hash', velaHex(orig), inner.v);
    return velaHex(vela!.attestSafeMessageHash(orig, BigInt(chainId), A.account));
  });
  pass('vela/safemessage-siwe', n, 'viem; the SIWE text is carried as its UTF-8 bytes; cross-checked with getMessageHashForSafe from published Safe constants.' + suffix);
}
for (const method of ['eth_signTypedData_v4', 'eth_signTypedData_v1'] as const) {
  // 7g. Typed data (Permit) → SafeMessage over the EIP-712 digest.
  const chainId = 8453;
  const inner = permit(chainId, A.usdcBase, A.account);
  const n = e712({ domain: { chainId, verifyingContract: A.account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: abi([{ type: 'bytes32', value: inner }]) } });
  check('vela 7g formula', n.v, safeMessageHash(BigInt(chainId), A.account, inner.v));
  const doc = {
    types: {
      EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }],
      ...(inner.r as { types: Types }).types,
    },
    primaryType: 'Permit',
    domain: { name: 'USD Coin', version: '2', chainId, verifyingContract: A.usdcBase },
    message: (inner.r as { message: unknown }).message,
  };
  const params = method === 'eth_signTypedData_v4' ? [A.account, JSON.stringify(doc)] : [JSON.stringify(doc), A.account];
  const suffix = velaCheck(`wasm signMessageHash("${method}") then attestSafeMessageHash`, n.v, () => {
    const orig = vela!.signMessageHash(method, JSON.stringify(params)) as Uint8Array;
    check(`vela ${method} original hash`, velaHex(orig), inner.v);
    return velaHex(vela!.attestSafeMessageHash(orig, BigInt(chainId), A.account));
  });
  const note = method === 'eth_signTypedData_v1' ? ' Vela reads eth_signTypedData_v1 as an EIP-712 document ([typedData, address] order), so this equals the v4 vector; it is not the legacy v1 array-of-{type,name,value} hash.' : '';
  pass(`vela/safemessage-${method}-permit`, n, 'viem; cross-checked with getMessageHashForSafe from published Safe constants.' + note + suffix);
}
{
  // 7h. Multisig member approval: SafeMessage(safeTx preimage) under the member's domain (multisig::approval_challenge).
  const chainId = 100;
  const t: SafeTxMsg = { to: A.usdc, value: '0', data: call('transfer(address,uint256)', [A.bob, '250000000']), operation: '0', safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: A.zero, refundReceiver: A.zero, nonce: '5' };
  const pre = e712({ domain: { chainId, verifyingContract: A.multisig }, types: SAFE_TX_TYPES, primaryType: 'SafeTx', message: t, output: 'preimage' });
  const n = e712({ domain: { chainId, verifyingContract: A.member }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: pre } });
  const f = safeTxHashByFormula(BigInt(chainId), A.multisig, t);
  check('vela 7h formula', n.v, safeMessageHash(BigInt(chainId), A.member, f.preimage));
  const suffix = velaCheck('wasm multisigCall("safeTxHash") then multisigCall("approvalChallenge") (multisig::approval_challenge)', n.v, () => {
    const tx = { to: t.to, value: '0x0', data: V(t.data), operation: 0, safeTxGas: '0x0', baseGas: '0x0', gasPrice: '0x0', gasToken: A.zero, refundReceiver: A.zero, nonce: '0x5' };
    const safeTxHash = JSON.parse(vela!.multisigCall('safeTxHash', JSON.stringify({ chainId, safe: A.multisig, tx })) as string) as Hex;
    check('vela safeTxHash', safeTxHash, f.hash);
    return JSON.parse(vela!.multisigCall('approvalChallenge', JSON.stringify({ chainId, owner: A.member, safeTxHash })) as string) as Hex;
  });
  pass('vela/multisig-member-approval', n, 'viem hashTypedData(SafeMessage{message: SafeTx preimage}); cross-checked with getMessageHashForSafe(member, encodeTransactionData) from published Safe constants.' + suffix);
}
{
  // 7i. Member proof for the key registry.
  const chainId = 100;
  const rpId = 'wallet.example';
  const publicKey = ('0x04' + bytesOf(64, 0x90).slice(2)) as Hex;
  const groupPublicKey = ('0x04' + bytesOf(64, 0x11).slice(2)) as Hex;
  const attestation = bytesOf(120, 0x33);
  const binding = kec(abi([{ name: 'groupPublicKey', type: 'bytes', value: groupPublicKey }, { name: 'attestation', type: 'bytes', value: attestation }]));
  const n = kec(abi([
    { name: 'chainId', type: 'uint256', value: String(chainId) },
    { name: 'registry', type: 'address', value: A.registry },
    { name: 'rpId', type: 'string', value: rpId },
    { name: 'publicKey', type: 'bytes', value: publicKey },
    { name: 'binding', type: 'bytes32', value: binding },
  ]));
  const suffix = velaCheck('trusted-signer page ceremony.memberChallengeFor (app-web/trusted-signer/src/lib/ceremony.js, run in a vm sandbox)', n.v, () =>
    velaHex(velaPage!.ceremony.memberChallengeFor({ chainId, registryContract: A.registry, publicKey, groupPublicKey, attestation }, rpId).challenge));
  pass('vela/registry-member-proof', n, 'viem keccak256(encodeAbiParameters(uint256 chainId,address registry,string rpId,bytes publicKey,bytes32 binding)), binding = keccak256(encodeAbiParameters(bytes groupPublicKey,bytes attestation)).' + suffix);
}
{
  // 7j. Multisig owner proof ("sponsor challenge"): keccak256("safe-genesis-registry/sponsor/v1" ‖ multisig).
  const n = kec(packed([{ name: 'label', type: 'string', value: 'safe-genesis-registry/sponsor/v1' }, { name: 'multisig', type: 'address', value: A.multisig }]));
  const suffix = velaCheck('wasm multisigCall("sponsorChallenge") (multisig::sponsor_challenge)', n.v, () =>
    JSON.parse(vela!.multisigCall('sponsorChallenge', JSON.stringify({ multisig: A.multisig })) as string) as Hex);
  pass('vela/multisig-owner-sponsor-proof', n, 'viem keccak256(encodePacked(string,address)).' + suffix);
}

// ===========================================================================
// 8. Failing cases
// ===========================================================================

const kAbiR = (items: unknown[]) => ({ op: 'keccak256', data: { op: 'abi', items } });
const kPackedR = (items: unknown[]) => ({ op: 'keccak256', data: { op: 'packed', items } });
const safeMsgR = (message: unknown) => ({ op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message } });

fail('error/unknown-op-top', { op: 'blake2b', data: '0x' }, 'unsupported');
fail('error/unknown-op-nested', { op: 'keccak256', data: { op: 'ripemd160', data: '0x' } }, 'unsupported');
fail('error/unknown-field-in-step', { op: 'keccak256', data: '0x00', note: 'x' }, 'malformed');
fail('error/unknown-field-in-item', kAbiR([{ type: 'uint256', value: '1', comment: 'x' }]), 'malformed');
fail('error/missing-field-in-step', { op: 'keccak256' }, 'malformed');
fail('error/uppercase-hex', { op: 'keccak256', data: '0xABCD' }, 'malformed');
fail('error/checksummed-address', kAbiR([{ type: 'address', value: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' }]), 'malformed');
fail('error/uppercase-0X-prefix', { op: 'keccak256', data: '0Xabcd' }, 'malformed');
fail('error/odd-length-hex', { op: 'keccak256', data: '0xabc' }, 'malformed');
fail('error/missing-0x', { op: 'keccak256', data: 'abcd' }, 'malformed');
fail('error/non-hex-eip191-message', { op: 'eip191', message: 'Hello' }, 'malformed');
fail('error/uint8-out-of-range', kAbiR([{ type: 'uint8', value: '256' }]), 'malformed');
fail('error/uint256-out-of-range', kAbiR([{ type: 'uint256', value: (1n << 256n).toString() }]), 'malformed');
fail('error/int8-below-range', kAbiR([{ type: 'int8', value: '-129' }]), 'malformed');
fail('error/int8-above-range', kAbiR([{ type: 'int8', value: '128' }]), 'malformed');
fail('error/negative-uint', kAbiR([{ type: 'uint256', value: '-1' }]), 'malformed');
fail('error/json-number-for-integer', kAbiR([{ type: 'uint256', value: 1 }]), 'malformed');
fail('error/json-number-for-integer-in-call', { op: 'keccak256', data: { op: 'call', function: 'executeUserOp(address,uint256,bytes,uint8)', args: [A.usdc, '0', '0x', 0] } }, 'malformed');
fail('error/json-number-for-integer-in-eip712', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: 1 } }, 'malformed');
fail('error/decimal-leading-zero', kAbiR([{ type: 'uint256', value: '01' }]), 'malformed');
fail('error/decimal-not-a-number', kAbiR([{ type: 'uint256', value: '0x01' }]), 'malformed');
fail('error/bool-as-string', kAbiR([{ type: 'bool', value: 'true' }]), 'malformed');
fail('error/bytes4-too-short', kAbiR([{ type: 'bytes4', value: '0xaabbcc' }]), 'malformed');
fail('error/bytes4-too-long', kAbiR([{ type: 'bytes4', value: '0xaabbccddee' }]), 'malformed');
fail('error/address-too-short', kAbiR([{ type: 'address', value: '0x11111111111111111111111111111111111111' }]), 'malformed');
fail('error/address-too-long', kAbiR([{ type: 'address', value: '0x111111111111111111111111111111111111111111' }]), 'malformed');
fail('error/step-wrong-size-in-bytes32', kAbiR([{ type: 'bytes32', value: { op: 'packed', items: [{ type: 'bytes4', value: '0x01020304' }] } }]), 'malformed');
fail('error/step-wrong-size-in-bytes4', kAbiR([{ type: 'bytes4', value: { op: 'keccak256', data: '0x01' } }]), 'malformed');
fail('error/step-wrong-size-in-uint256', kAbiR([{ type: 'uint256', value: { op: 'abi', items: [{ type: 'uint256', value: '1' }, { type: 'uint256', value: '2' }] } }]), 'malformed');
fail('error/step-wrong-size-in-eip712-bytes32', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: { D: [{ name: 'd', type: 'bytes32' }] }, primaryType: 'D', message: { d: { op: 'call', function: 'claim()', args: [] } } }, 'malformed');
fail('error/step-in-address-slot', kAbiR([{ type: 'address', value: { op: 'keccak256', data: '0x01' } }]), 'malformed');
fail('error/step-in-bool-slot', kAbiR([{ type: 'bool', value: { op: 'keccak256', data: '0x01' } }]), 'malformed');
fail('error/step-in-uint8-slot', kAbiR([{ type: 'uint8', value: { op: 'keccak256', data: '0x01' } }]), 'malformed');
fail('error/step-in-string-slot', kAbiR([{ type: 'string', value: { op: 'keccak256', data: '0x01' } }]), 'malformed');
fail('error/top-step-abi', { op: 'abi', items: [{ type: 'uint256', value: '1' }] }, 'malformed');
fail('error/top-step-packed', { op: 'packed', items: [{ type: 'uint256', value: '1' }] }, 'malformed');
fail('error/top-step-call', { op: 'call', function: 'claim()', args: [] }, 'malformed');

// `text`: the challenge is the UTF-8 text itself. Only at the top, 1 to 1024 bytes, never 32 bytes.
const textR = (text: string): N => ({ r: { op: 'text', text }, v: stringToHex(text) } as N);
pass('text/vela-recover', textR('vela-recover-1700000000000'), 'viem stringToHex');
pass('text/vela-signin', textR('vela-signin-1700000000000-0123456789abcdef'), 'viem stringToHex');
pass('text/one-byte', textR('a'), 'viem stringToHex');
pass('text/31-bytes', textR('a'.repeat(31)), 'viem stringToHex');
pass('text/33-bytes', textR('a'.repeat(33)), 'viem stringToHex');
pass('text/multi-byte-utf8', textR('签名 ✓ 🙂'), 'viem stringToHex');
pass('text/1024-bytes', textR('a'.repeat(1024)), 'viem stringToHex');
fail('error/text-empty', { op: 'text', text: '' }, 'malformed');
fail('error/text-32-bytes', { op: 'text', text: 'a'.repeat(32) }, 'malformed');
fail('error/text-32-bytes-multi-byte', { op: 'text', text: '签'.repeat(10) + 'ab' }, 'malformed');
fail('error/text-1025-bytes', { op: 'text', text: 'a'.repeat(1025) }, 'malformed');
fail('error/text-not-a-string', { op: 'text', text: '0x'.length }, 'malformed');
fail('error/text-nested', { op: 'keccak256', data: { op: 'text', text: 'abc' } }, 'malformed');
fail('error/text-unknown-field', { op: 'text', text: 'abc', data: '0x' }, 'malformed');
fail('error/top-eip712-preimage', { op: 'eip712', output: 'preimage', domain: { chainId: 1 }, types: { T: [{ name: 'a', type: 'uint256' }] }, primaryType: 'T', message: { a: '1' } }, 'malformed');
fail('error/eip712-message-missing-key', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: { P: [{ name: 'a', type: 'uint256' }, { name: 'b', type: 'uint256' }] }, primaryType: 'P', message: { a: '1' } }, 'malformed');
fail('error/eip712-message-extra-key', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: { P: [{ name: 'a', type: 'uint256' }] }, primaryType: 'P', message: { a: '1', b: '2' } }, 'malformed');
fail('error/eip712-nested-struct-extra-key', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: { P: [{ name: 'q', type: 'Q' }], Q: [{ name: 'a', type: 'uint256' }] }, primaryType: 'P', message: { q: { a: '1', z: '0' } } }, 'malformed');
fail('error/eip712-types-contain-EIP712Domain', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account }, types: { EIP712Domain: [{ name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }], ...SAFE_MESSAGE_TYPES }, primaryType: 'SafeMessage', message: { message: '0x' } }, 'malformed');
fail('error/eip712-unknown-domain-field', { op: 'eip712', domain: { chainId: 1, verifyingContract: A.account, chain: 'x' }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message: '0x' } }, 'malformed');
fail('error/eip712-primaryType-not-in-types', { op: 'eip712', domain: { chainId: 1 }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeTx', message: { message: '0x' } }, 'malformed');
fail('error/eip712-undefined-field-type', { op: 'eip712', domain: { chainId: 1 }, types: { P: [{ name: 'q', type: 'Missing' }] }, primaryType: 'P', message: { q: {} } }, 'malformed');
fail('error/eip712-unknown-output', { ...safeMsgR('0x'), output: 'digest' }, 'malformed');
fail('error/lengthPrefix-on-non-bytes', kPackedR([{ type: 'uint256', value: '1', lengthPrefix: 'uint256' }]), 'malformed');
fail('error/lengthPrefix-other-value', kPackedR([{ type: 'bytes', value: '0x01', lengthPrefix: 'uint32' }]), 'malformed');
fail('error/lengthPrefix-in-abi-item', kAbiR([{ type: 'bytes', value: '0x01', lengthPrefix: 'uint256' }]), 'malformed');
fail('error/names-wrong-length', { op: 'keccak256', data: { op: 'call', function: 'transfer(address,uint256)', args: [A.bob, '1'], names: ['to'] } }, 'malformed');
fail('error/names-not-strings', { op: 'keccak256', data: { op: 'call', function: 'transfer(address,uint256)', args: [A.bob, '1'], names: ['to', 1] } }, 'malformed');
fail('error/call-args-count', { op: 'keccak256', data: { op: 'call', function: 'transfer(address,uint256)', args: [A.bob] } }, 'malformed');
fail('error/call-function-not-canonical', { op: 'keccak256', data: { op: 'call', function: 'transfer(address, uint256)', args: [A.bob, '1'] } }, 'malformed');
fail('error/tuple-arity', kAbiR([{ type: '(address,uint256)', value: [A.bob] }]), 'malformed');
fail('error/fixed-array-length', kAbiR([{ type: 'uint256[2]', value: ['1'] }]), 'malformed');
fail('error/unknown-type', kAbiR([{ type: 'uint7', value: '1' }]), 'malformed');

// SPEC §5 refusals (the evaluation itself succeeds; the page must refuse).
fail('refused/keccak256-over-eip712-preimage', { op: 'keccak256', data: { ...safeMsgR('0x'), output: 'preimage' } }, 'refused');
fail('refused/keccak256-over-0x19-literal', { op: 'keccak256', data: '0x1945746865' }, 'refused');
fail('refused/keccak256-over-packed-starting-0x19', kPackedR([{ type: 'bytes1', value: '0x19' }, { type: 'string', value: 'Ethereum Signed Message:\n5Hello' }]), 'refused');
{
  const opR = (callData: unknown, validUntil = '1800001800') => ({
    op: 'eip712', domain: { chainId: 1, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp',
    message: { safe: A.account, nonce: '7', initCode: '0x', callData, verificationGasLimit: '300000', callGasLimit: '200000', preVerificationGas: '100000', maxPriorityFeePerGas: '1000000000', maxFeePerGas: '30000000000', paymasterAndData: '0x', validAfter: '0', validUntil, entryPoint: A.entryPoint },
  });
  const transferR = { op: 'call', function: 'transfer(address,uint256)', args: [A.bob, '1000000000'] };
  fail('refused/safeop-validUntil-zero', opR({ op: 'call', function: 'executeUserOp(address,uint256,bytes,uint8)', args: [A.usdc, '0', transferR, '0'] }, '0'), 'refused');
  fail('refused/safeop-delegatecall-to-unlisted-target', opR({ op: 'call', function: 'executeUserOp(address,uint256,bytes,uint8)', args: [A.carol, '0', transferR, '1'] }), 'refused');
  fail('refused/multisend-with-inner-delegatecall', opR({ op: 'call', function: 'executeUserOp(address,uint256,bytes,uint8)', args: [A.multiSend, '0', { op: 'call', function: 'multiSend(bytes)', args: [{ op: 'packed', items: [
    { type: 'uint8', value: '0' }, { type: 'address', value: A.usdc }, { type: 'uint256', value: '0' }, { type: 'bytes', value: transferR, lengthPrefix: 'uint256' },
    { type: 'uint8', value: '1' }, { type: 'address', value: A.carol }, { type: 'uint256', value: '0' }, { type: 'bytes', value: '0x', lengthPrefix: 'uint256' },
  ] }] }, '1'] }), 'refused');
  fail('refused/account-execution-written-as-packed', opR({ op: 'packed', items: [
    { type: 'bytes4', value: toFunctionSelector('executeUserOp(address,uint256,bytes,uint8)') },
    { type: 'bytes', value: { op: 'abi', items: [{ type: 'address', value: A.usdc }, { type: 'uint256', value: '0' }, { type: 'bytes', value: transferR }, { type: 'uint8', value: '0' }] } },
  ] }), 'refused');
  fail('refused/safetx-delegatecall-to-unlisted-target', safeMsgR({ op: 'eip712', output: 'preimage', domain: { chainId: 1, verifyingContract: A.multisig }, types: SAFE_TX_TYPES, primaryType: 'SafeTx',
    message: { to: A.carol, value: '0', data: '0x', operation: '1', safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: A.zero, refundReceiver: A.zero, nonce: '0' } }), 'refused');
}

// ---------------------------------------------------------------------------
// Lint the passing recipes: only lowercase hex, no JSON numbers outside domain.chainId.
// ---------------------------------------------------------------------------
for (const v of out) {
  if (!('expect' in v)) continue;
  const walk = (x: unknown, key: string) => {
    if (typeof x === 'string' && /^0x/.test(x) && /[A-F]/.test(x)) throw new Error(`uppercase hex in ${v.name}`);
    if (typeof x === 'number' && key !== 'chainId') throw new Error(`JSON number in ${v.name}`);
    if (x && typeof x === 'object') for (const [k, c] of Object.entries(x)) walk(c, Array.isArray(x) ? key : k);
  };
  walk(v.recipe, '');
}

// One vector per line.
process.stdout.write('[\n' + out.map((v) => JSON.stringify(v)).join(',\n') + '\n]\n');
if (VELA) process.stderr.write(`Vela checks ran against ${velaWasmName} and app-web/trusted-signer/src/lib\n`);
process.stderr.write(`${out.length} vectors\n`);

/**
 * SignThis account vectors (vectors/accounts.json) — generator.
 *
 * Recipes for accounts, modules and wallet request kinds beyond the Vela/Safe 1.4.1 set of
 * recipes.json: ERC-4337 userOpHash for EntryPoint v0.6 / v0.7 / v0.8 / v0.9, Coinbase Smart
 * Wallet, ZeroDev Kernel v3.3, Daimo, Safe 1.5.0, and the wallet request kinds
 * eth_signTypedData (legacy v1), _v3, _v4, eth_sign, personal_sign of binary data,
 * wallet_sendCalls. Some vectors record where the recipe language or the rules of SPEC §5 stop
 * (an `error` vector whose `source` says why).
 *
 * Updated for the rules of vectors/policy2.json (see generate-policy2.ts, rules L1–L4): a top-level
 * `packed` (L1) makes Daimo's challenges expressible; the Safe 1.5.0 MultiSend and MultiSendCallOnly are
 * listed (L2); a Safe creation in a SafeOp's initCode is recognised (L3); Coinbase / ERC-7579 executions
 * and their owner and module calls are read (L4). Every `expect` that was here before is unchanged; the
 * vectors whose outcome changed say so in `source`.
 *
 * RUN THIS FROM A SEPARATE DIRECTORY, never inside the signthis.dev repo (the repo stays zero-dependency):
 *
 *   mkdir /tmp/signthis-accounts && cd /tmp/signthis-accounts
 *   bun init -y && bun add viem@2.58.6 @metamask/eth-sig-util@10.0.1
 *   cp <signthis.dev>/vectors/generate-accounts.ts .
 *   bun generate-accounts.ts > accounts.json      # then diff against <signthis.dev>/vectors/accounts.json
 *
 * Optional: SIGNTHIS_RPC=<a Gnosis (chain 100) JSON-RPC endpoint or an anvil fork of it> also asks
 * the deployed contracts for the same value with eth_call (EntryPoint.getUserOpHash of v0.6–v0.9,
 * Coinbase Smart Wallet replaySafeHash / getUserOpHashWithoutChainId and Safe 1.5.0
 * getTransactionHash / getMessageHashForSafe, the last two with the implementation's code placed at
 * the sample account address by a state override; Safe4337Module v0.3.0 getOperationHash for the SafeOp
 * vectors; SafeProxyFactory 1.4.1 createProxyWithNonce for the Safe initCode, whose returned address must
 * be the SafeOp's `safe`) and asserts equality. Without it those checks
 * are skipped and the `source` texts say so; the expected values are identical either way.
 *
 * Written independently of src/core (not imported). Every `expect` is computed by viem from the
 * inputs the recipe holds, and checked a second way: by the account's own published formula
 * (quoted below with the tag it was read at) and, for typed data, by @metamask/eth-sig-util.
 *
 * Format of each vector, as recipes.json / policy.json:
 *   { name, recipe, expect, source, opaque?, shapes?, dangerous?, creation? }
 *        evaluate() and analyse() give `expect`; analyse() counts `opaque` values and finds the recognised
 *        `shapes` in display order. `dangerous`, where present, lists the function names of the dangerous
 *        findings (as policy.json); `creation`, where present, says whether the page finds a Safe account
 *        creation (a finding of kind `creation`, as policy2.json). `opaque` is left out where the rules of
 *        this round leave it open (the ERC-7579 mode word written as a bytes32 literal; a literal Safe
 *        initCode with undecoded calldata inside), and `shapes` where a creation might add one.
 *   { name, recipe, error, reason?, source }            analyse() throws this code (and reason)
 */
import {
  type AbiParameter,
  type Hex,
  concat,
  createPublicClient,
  encodeAbiParameters,
  encodeFunctionData,
  encodePacked,
  getTypesForEIP712Domain,
  hashDomain,
  hashMessage,
  hashStruct,
  hashTypedData,
  hexToBigInt,
  http,
  keccak256,
  pad,
  parseAbi,
  parseAbiItem,
  parseAbiParameter,
  size,
  stringToHex,
  toHex,
} from 'viem';
import { getUserOperationHash } from 'viem/account-abstraction';
import { SignTypedDataVersion, TypedDataUtils, typedSignatureHash } from '@metamask/eth-sig-util';

// ---------------------------------------------------------------------------
// Nodes: a step's recipe JSON together with its value, computed by viem (as generate.ts).
// ---------------------------------------------------------------------------

class N {
  constructor(
    readonly r: Record<string, unknown>,
    readonly v: Hex,
  ) {}
}
function R(x: unknown): unknown {
  if (x instanceof N) return x.r;
  if (Array.isArray(x)) return x.map(R);
  if (x !== null && typeof x === 'object') return Object.fromEntries(Object.entries(x as Record<string, unknown>).map(([k, v]) => [k, R(v)]));
  return x;
}
const V = (x: Hex | N): Hex => (x instanceof N ? x.v : x);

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
    return (x as unknown[]).map((e, i) => conv(comps[i]!, e));
  }
  if (/^u?int\d*$/.test(p.type)) {
    if (typeof x !== 'string') throw new Error('integer literal must be a decimal string');
    return BigInt(x);
  }
  return x;
}
type Item = { type: string; value: unknown; name?: string; lengthPrefix?: 'uint256' };
const itemsJson = (items: Item[]) =>
  items.map((it) => {
    const o: Record<string, unknown> = { type: it.type, value: R(it.value) };
    if (it.name !== undefined) o.name = it.name;
    if (it.lengthPrefix !== undefined) o.lengthPrefix = it.lengthPrefix;
    return o;
  });
const kec = (data: Hex | N) => new N({ op: 'keccak256', data: R(data) }, keccak256(V(data)));
const e191 = (message: Hex | N) => new N({ op: 'eip191', message: R(message) }, hashMessage({ raw: V(message) }));
const abi = (items: Item[]) => {
  const params = items.map((it) => parseAbiParameter(it.type) as AbiParameter);
  return new N({ op: 'abi', items: itemsJson(items) }, encodeAbiParameters(params, items.map((it, i) => conv(params[i]!, it.value))));
};
const packed = (items: Item[]) => {
  const types: string[] = [];
  const values: unknown[] = [];
  for (const it of items) {
    const p = parseAbiParameter(it.type) as AbiParameter;
    const v = conv(p, it.value);
    if (it.lengthPrefix) {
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
  const r: Record<string, unknown> = { op: 'call', function: fn, args: R(args) };
  if (names) r.names = names;
  return new N(r, data);
};
type Types = Record<string, { name: string; type: string }[]>;
type Domain = { name?: string; version?: string; chainId?: number; verifyingContract?: string; salt?: string };
function conv712(types: Types, type: string, x: unknown): unknown {
  if (x instanceof N) return conv({ type } as AbiParameter, x);
  const am = type.match(/^(.*)\[(\d*)\]$/);
  if (am) return (x as unknown[]).map((e) => conv712(types, am[1]!, e));
  if (types[type]) {
    const obj = x as Record<string, unknown>;
    if (Object.keys(obj).sort().join(',') !== types[type]!.map((f) => f.name).sort().join(',')) throw new Error(`message keys of ${type}`);
    return Object.fromEntries(types[type]!.map((f) => [f.name, conv712(types, f.type, obj[f.name])]));
  }
  if (/^u?int\d*$/.test(type)) {
    if (typeof x !== 'string') throw new Error('integer literal must be a decimal string');
    return BigInt(x);
  }
  return x;
}
function e712(spec: { domain: Domain; types: Types; primaryType: string; message: Record<string, unknown>; output?: 'preimage' }) {
  const domain = { ...spec.domain, ...(spec.domain.chainId !== undefined ? { chainId: BigInt(spec.domain.chainId) } : {}) } as never;
  const message = conv712(spec.types, spec.primaryType, spec.message) as never;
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
  | { name: string; recipe: unknown; expect: Hex; source: string; opaque?: number; shapes?: string[]; dangerous?: string[]; creation?: boolean }
  | { name: string; recipe: unknown; error: 'malformed' | 'unsupported' | 'refused'; reason?: string; source: string };
const out: Vector[] = [];
const names = new Set<string>();
function addName(n: string) {
  if (names.has(n)) throw new Error(`duplicate name ${n}`);
  names.add(n);
}
function pass(name: string, node: N, source: string, view: { opaque?: number; shapes?: string[]; dangerous?: string[]; creation?: boolean }) {
  addName(name);
  if (!['eip712', 'eip191', 'keccak256', 'sha256', 'text', 'packed'].includes(node.r.op as string)) throw new Error('top step');
  if (node.r.op === 'packed' && (size(node.v) < 1 || size(node.v) > 1024 || size(node.v) === 32)) throw new Error('top packed length');
  out.push({
    name, recipe: node.r, expect: node.v, source,
    ...(view.opaque !== undefined ? { opaque: view.opaque } : {}), ...(view.shapes ? { shapes: view.shapes } : {}),
    ...(view.dangerous ? { dangerous: view.dangerous } : {}), ...(view.creation !== undefined ? { creation: view.creation } : {}),
  });
}
function fail(name: string, recipe: unknown, error: 'malformed' | 'refused', reason: string | undefined, source: string) {
  addName(name);
  out.push({ name, recipe, error, ...(reason !== undefined ? { reason } : {}), source });
}
const check = (what: string, a: Hex, b: Hex) => {
  if (a.toLowerCase() !== b.toLowerCase()) throw new Error(`${what}: ${a} != ${b}`);
};

// ---------------------------------------------------------------------------
// Optional: the deployed contracts, by eth_call
// ---------------------------------------------------------------------------

const RPC = process.env.SIGNTHIS_RPC;
const client = RPC ? createPublicClient({ transport: http(RPC) }) : null;
let rpcBlock = 0n;
if (client) {
  if ((await client.getChainId()) !== 100) throw new Error('SIGNTHIS_RPC must be Gnosis (chain 100)');
  rpcBlock = await client.getBlockNumber();
}
/** Run `f` against the chain when available; returns the `source` suffix. */
async function chainCheck(label: string, expected: Hex, f: (c: NonNullable<typeof client>) => Promise<Hex>): Promise<string> {
  if (!client) return ` On-chain check (${label}) not run: SIGNTHIS_RPC unset.`;
  check(`chain ${label}`, await f(client), expected);
  return ` Executed ${label} by eth_call on Gnosis (block ${rpcBlock}): equal.`;
}

// ---------------------------------------------------------------------------
// Sample data (chain 100, Gnosis, where every contract below is deployed)
// ---------------------------------------------------------------------------

const CHAIN = 100;
const A = {
  ep06: '0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789',
  ep07: '0x0000000071727de22e5e9d8baf0edac6f37da032',
  ep08: '0x4337084d9e255ff0702461cf8895ce9e3b5ff108',
  ep09: '0x433709009b8330fda32311df1c2afa402ed8d009',
  cbFactory: '0x0ba5ed0c6aa8c49038f819e587e2633c4a9f428a',
  cbImplementation: '0x000100abaad02f1cfc8bbe32bd5a564817339e72',
  kernelFactory: '0x2577507b78c2008ff367261cb6285d44ba5ef2e9',
  kernelWebAuthnValidator: '0x7ab16ff354acb328452f1d445b3ddee9a91e9e69',
  safe4337Module: '0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226',
  safeModuleSetup: '0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47',
  webAuthnSharedSigner: '0x94a4f6affbd8975951142c3999aeab7ecee555c2',
  proxyFactory141: '0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67',
  singleton141: '0x29fcb43b46531bca003ddc8fcb67ffe91900c762',
  multiSend141: '0x38869bf66a61cf6bdb996a6ae40d5853fd43b526',
  singleton150: '0xff51a5898e281db6dfc7855790607438df2ca44b',
  multiSend150: '0x218543288004cd07832472d464648173c77d7eb7',
  multiSendCallOnly150: '0xa83c336b20401af773b6219ba5027174338d1836',
  cfh150: '0x3efcbb83a4a7afcb4f68d501e2c2203a38be77f4',
  wxdai: '0xe91d153e0b41518a2ce8dd3d7944fa863463a97d',
  account: '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe',
  member: '0x4444444444444444444444444444444444444444',
  multisig: '0x5555555555555555555555555555555555555555',
  delegate: '0xe6cae83bde06e4c305530e199d7217f42808555b', // a 7702 delegate address (sample)
  paymaster: '0x8888888888888888888888888888888888888888',
  bob: '0x2222222222222222222222222222222222222222',
  carol: '0x3333333333333333333333333333333333333333',
  zero: '0x0000000000000000000000000000000000000000',
} as const;
// A P-256 public key (the one of recipes.json 7c, private scalar 0x01…01).
const KEY = { x: '0x6ff03b949241ce1dadd43519e6960e0a85b41a69a05c328103aa2bce1594ca16', y: '0x3c4f753a55bf01dc53f6c0b0c7eee78b40c6ff7d25a96e2282b989cef71c144a' } as const;
const dec = (h: string) => BigInt(h).toString();
const VALID_UNTIL = '1800001800';

type UserOp = {
  sender: string; nonce: string; initCode: Hex | N; callData: Hex | N;
  verificationGasLimit: string; callGasLimit: string; preVerificationGas: string; maxPriorityFeePerGas: string; maxFeePerGas: string;
  paymasterAndData: Hex | N;
};
const GAS = { verificationGasLimit: '400000', callGasLimit: '120000', preVerificationGas: '60000', maxPriorityFeePerGas: '1000000000', maxFeePerGas: '3000000000' };
const w128 = (hi: string, lo: string) => packed([{ type: 'uint128', value: hi }, { type: 'uint128', value: lo }]);

/** EntryPoint v0.6 (account-abstraction v0.6.0 EntryPoint.getUserOpHash): keccak256(abi.encode(keccak256(pack(userOp)), entryPoint, chainId)). */
const inner06 = (o: UserOp) =>
  kec(abi([
    { name: 'sender', type: 'address', value: o.sender }, { name: 'nonce', type: 'uint256', value: o.nonce },
    { name: 'initCode', type: 'bytes32', value: kec(o.initCode) }, { name: 'callData', type: 'bytes32', value: kec(o.callData) },
    { name: 'callGasLimit', type: 'uint256', value: o.callGasLimit }, { name: 'verificationGasLimit', type: 'uint256', value: o.verificationGasLimit },
    { name: 'preVerificationGas', type: 'uint256', value: o.preVerificationGas }, { name: 'maxFeePerGas', type: 'uint256', value: o.maxFeePerGas },
    { name: 'maxPriorityFeePerGas', type: 'uint256', value: o.maxPriorityFeePerGas }, { name: 'paymasterAndData', type: 'bytes32', value: kec(o.paymasterAndData) },
  ]));
const userOpHash06 = (o: UserOp) => kec(abi([{ name: 'userOp', type: 'bytes32', value: inner06(o) }, { name: 'entryPoint', type: 'address', value: A.ep06 }, { name: 'chainId', type: 'uint256', value: String(CHAIN) }]));
/** EntryPoint v0.7 (v0.7.0): the same outer formula over the packed fields. */
const userOpHash07 = (o: UserOp, chainId = CHAIN) =>
  kec(abi([
    { name: 'userOp', type: 'bytes32', value: kec(abi([
      { name: 'sender', type: 'address', value: o.sender }, { name: 'nonce', type: 'uint256', value: o.nonce },
      { name: 'initCode', type: 'bytes32', value: kec(o.initCode) }, { name: 'callData', type: 'bytes32', value: kec(o.callData) },
      { name: 'accountGasLimits', type: 'bytes32', value: w128(o.verificationGasLimit, o.callGasLimit) }, { name: 'preVerificationGas', type: 'uint256', value: o.preVerificationGas },
      { name: 'gasFees', type: 'bytes32', value: w128(o.maxPriorityFeePerGas, o.maxFeePerGas) }, { name: 'paymasterAndData', type: 'bytes32', value: kec(o.paymasterAndData) },
    ])) },
    { name: 'entryPoint', type: 'address', value: A.ep07 }, { name: 'chainId', type: 'uint256', value: String(chainId) },
  ]));
/** EntryPoint v0.8 / v0.9 (v0.8.0, v0.9.0): EIP-712, domain ("ERC4337", "1", chainId, entryPoint). */
const PACKED_USEROP_TYPES: Types = {
  PackedUserOperation: [
    { name: 'sender', type: 'address' }, { name: 'nonce', type: 'uint256' }, { name: 'initCode', type: 'bytes' }, { name: 'callData', type: 'bytes' },
    { name: 'accountGasLimits', type: 'bytes32' }, { name: 'preVerificationGas', type: 'uint256' }, { name: 'gasFees', type: 'bytes32' }, { name: 'paymasterAndData', type: 'bytes' },
  ],
};
if (keccak256(stringToHex('PackedUserOperation(address sender,uint256 nonce,bytes initCode,bytes callData,bytes32 accountGasLimits,uint256 preVerificationGas,bytes32 gasFees,bytes paymasterAndData)')) !== '0x29a0bca4af4be3421398da00295e58e6d7de38cb492214754cb6a47507dd6f8e')
  throw new Error('PACKED_USEROP_TYPEHASH');
const userOpHash08 = (o: UserOp, ep: string) =>
  e712({
    domain: { name: 'ERC4337', version: '1', chainId: CHAIN, verifyingContract: ep },
    types: PACKED_USEROP_TYPES,
    primaryType: 'PackedUserOperation',
    message: {
      sender: o.sender, nonce: o.nonce, initCode: o.initCode, callData: o.callData,
      accountGasLimits: w128(o.verificationGasLimit, o.callGasLimit), preVerificationGas: o.preVerificationGas,
      gasFees: w128(o.maxPriorityFeePerGas, o.maxFeePerGas), paymasterAndData: o.paymasterAndData,
    },
  });
/** The viem form of a userOp (for getUserOperationHash), from the recipe values. */
const viemOp = (o: UserOp, extra: Record<string, unknown> = {}) => {
  const ic = V(o.initCode);
  return {
    sender: o.sender, nonce: BigInt(o.nonce), callData: V(o.callData), signature: '0x',
    callGasLimit: BigInt(o.callGasLimit), verificationGasLimit: BigInt(o.verificationGasLimit), preVerificationGas: BigInt(o.preVerificationGas),
    maxFeePerGas: BigInt(o.maxFeePerGas), maxPriorityFeePerGas: BigInt(o.maxPriorityFeePerGas),
    initCode: ic, paymasterAndData: V(o.paymasterAndData),
    ...(ic === '0x' ? {} : { factory: ic.slice(0, 42), factoryData: '0x' + ic.slice(42) }),
    ...extra,
  } as never;
};
const EP06_ABI = parseAbi([
  'struct UserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; uint256 callGasLimit; uint256 verificationGasLimit; uint256 preVerificationGas; uint256 maxFeePerGas; uint256 maxPriorityFeePerGas; bytes paymasterAndData; bytes signature; }',
  'function getUserOpHash(UserOperation userOp) view returns (bytes32)',
]);
const EP07_ABI = parseAbi([
  'struct PackedUserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; bytes32 accountGasLimits; uint256 preVerificationGas; bytes32 gasFees; bytes paymasterAndData; bytes signature; }',
  'function getUserOpHash(PackedUserOperation userOp) view returns (bytes32)',
]);
const struct06 = (o: UserOp) => ({
  sender: o.sender as Hex, nonce: BigInt(o.nonce), initCode: V(o.initCode), callData: V(o.callData), callGasLimit: BigInt(o.callGasLimit),
  verificationGasLimit: BigInt(o.verificationGasLimit), preVerificationGas: BigInt(o.preVerificationGas), maxFeePerGas: BigInt(o.maxFeePerGas),
  maxPriorityFeePerGas: BigInt(o.maxPriorityFeePerGas), paymasterAndData: V(o.paymasterAndData), signature: '0x' as Hex,
});
const struct07 = (o: UserOp, initCode: Hex = V(o.initCode), paymasterAndData: Hex = V(o.paymasterAndData)) => ({
  sender: o.sender as Hex, nonce: BigInt(o.nonce), initCode, callData: V(o.callData),
  accountGasLimits: V(w128(o.verificationGasLimit, o.callGasLimit)), preVerificationGas: BigInt(o.preVerificationGas),
  gasFees: V(w128(o.maxPriorityFeePerGas, o.maxFeePerGas)), paymasterAndData, signature: '0x' as Hex,
});

const transfer = (to: string, amount: string) => call('transfer(address,uint256)', [to, amount]);
const SAFE_MESSAGE_TYPES: Types = { SafeMessage: [{ name: 'message', type: 'bytes' }] };
const safeMessage = (account: string, message: Hex | N) => e712({ domain: { chainId: CHAIN, verifyingContract: account }, types: SAFE_MESSAGE_TYPES, primaryType: 'SafeMessage', message: { message } });
/** CompatibilityFallbackHandler.getMessageHashForSafe from the published Safe constants (v1.4.1 and v1.5.0 are equal). */
const SAFE_DOMAIN_SEPARATOR_TYPEHASH = '0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';
const SAFE_MSG_TYPEHASH = '0x60b3cbf8b4a223d68d641b3b6ddf9a298e7f33710cf3d3a9d1146b5a6150fbca';
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';
const SAFE_OP_TYPEHASH = '0xc03dfc11d8b10bf9cf703d558958c8c42777f785d998c62060d85a4f0ef6ea7f';
const safeDomain = (contract: string) => keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }], [SAFE_DOMAIN_SEPARATOR_TYPEHASH, BigInt(CHAIN), contract as Hex]));
const safeMessageHash = (safe: string, message: Hex) =>
  keccak256(concat(['0x1901', safeDomain(safe), keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }], [SAFE_MSG_TYPEHASH, keccak256(message)]))]));
const STATE_CODE = async (c: NonNullable<typeof client>, from: string) => (await c.getCode({ address: from as Hex }))!;

// ===========================================================================
// 1. ERC-4337 userOpHash, as the raw challenge (EntryPoint v0.6, v0.7, v0.8, v0.9)
// ===========================================================================

// --- v0.6: a Coinbase Smart Wallet v1 operation (CoinbaseSmartWallet.validateUserOp signs the v0.6 userOpHash as is) ---
{
  const o: UserOp = { sender: A.account, nonce: '1', initCode: '0x', callData: call('execute(address,uint256,bytes)', [A.wxdai, '0', transfer(A.bob, '700000000000000000')]), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash06(o);
  check('v0.6 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep06, entryPointVersion: '0.6', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.6 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep06, abi: EP06_ABI, functionName: 'getUserOpHash', args: [struct06(o)] }));
  pass('account/erc4337-v0.6/coinbase-smart-wallet-execute-erc20', n, 'viem getUserOperationHash (entryPointVersion 0.6); the recipe is account-abstraction v0.6.0 EntryPoint.getUserOpHash = keccak256(abi.encode(keccak256(abi.encode(sender, nonce, keccak256(initCode), keccak256(callData), callGasLimit, verificationGasLimit, preVerificationGas, maxFeePerGas, maxPriorityFeePerGas, keccak256(paymasterAndData))), entryPoint, chainId)); Coinbase Smart Wallet v1.0.0/v1.1.0 validateUserOp verifies the passkey over abi.encode(userOpHash).' + s, { opaque: 0, shapes: [] });
}
{
  // Deployment: initCode = factory ‖ createAccount([abi.encode(x, y)], 0); the owner key written as two visible integers.
  const initCode = packed([{ name: 'factory', type: 'address', value: A.cbFactory }, { type: 'bytes', value: call('createAccount(bytes[],uint256)', [[abi([{ name: 'x', type: 'uint256', value: dec(KEY.x) }, { name: 'y', type: 'uint256', value: dec(KEY.y) }])], '0']) }]);
  const o: UserOp = { sender: A.account, nonce: '0', initCode, callData: call('execute(address,uint256,bytes)', [A.bob, '30000000000000000', '0x']), ...GAS, verificationGasLimit: '1500000', paymasterAndData: '0x' };
  const n = userOpHash06(o);
  check('v0.6 deploy viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep06, entryPointVersion: '0.6', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.6 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep06, abi: EP06_ABI, functionName: 'getUserOpHash', args: [struct06(o)] }));
  pass('account/coinbase-smart-wallet-v1/userop-deploy-with-initcode', n, 'viem getUserOperationHash (0.6); initCode = CoinbaseSmartWalletFactory ‖ createAccount(bytes[] owners, uint256 nonce), the passkey owner written as abi.encode(x, y).' + s, { opaque: 0, shapes: [] });
}
{
  // wallet_sendCalls on Coinbase Smart Wallet: executeBatch((address,uint256,bytes)[]).
  const o: UserOp = { sender: A.account, nonce: '2', initCode: '0x', callData: call('executeBatch((address,uint256,bytes)[])', [[[A.wxdai, '0', transfer(A.bob, '100000000000000000')], [A.carol, '1000000000000000', '0x']]]), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash06(o);
  check('v0.6 batch viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep06, entryPointVersion: '0.6', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.6 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep06, abi: EP06_ABI, functionName: 'getUserOpHash', args: [struct06(o)] }));
  pass('wallet/wallet_sendCalls/coinbase-smart-wallet-executeBatch', n, 'viem getUserOperationHash (0.6) of an executeBatch call (an ERC-20 transfer and a native transfer).' + s, { opaque: 0, shapes: [] });
}
{
  // Coinbase executeWithoutChainIdValidation (nonce key 8453): keccak256(abi.encode(UserOperationLib.hash(userOp), entryPoint())), no chainId.
  const o: UserOp = { sender: A.account, nonce: ((8453n << 64n) | 0n).toString(), initCode: '0x', callData: call('executeWithoutChainIdValidation(bytes[])', [[call('addOwnerPublicKey(bytes32,bytes32)', [keccak256(stringToHex('x2')), keccak256(stringToHex('y2'))])]]), ...GAS, paymasterAndData: '0x' };
  const n = kec(abi([{ name: 'userOp', type: 'bytes32', value: inner06(o) }, { name: 'entryPoint', type: 'address', value: A.ep06 }]));
  check('cb without chainId formula', keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'address' }], [keccak256(encodeAbiParameters(
    ['address', 'uint256', 'bytes32', 'bytes32', 'uint256', 'uint256', 'uint256', 'uint256', 'uint256', 'bytes32'].map((type) => ({ type })),
    [o.sender, BigInt(o.nonce), keccak256('0x'), keccak256(V(o.callData)), BigInt(o.callGasLimit), BigInt(o.verificationGasLimit), BigInt(o.preVerificationGas), BigInt(o.maxFeePerGas), BigInt(o.maxPriorityFeePerGas), keccak256('0x')] as never,
  )), A.ep06])), n.v);
  const s = await chainCheck('CoinbaseSmartWallet v1 getUserOpHashWithoutChainId (implementation code at the sample address)', n.v, async (c) => {
    const code = await STATE_CODE(c, A.cbImplementation);
    const data = encodeFunctionData({ abi: parseAbi(['struct UserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; uint256 callGasLimit; uint256 verificationGasLimit; uint256 preVerificationGas; uint256 maxFeePerGas; uint256 maxPriorityFeePerGas; bytes paymasterAndData; bytes signature; }', 'function getUserOpHashWithoutChainId(UserOperation userOp) view returns (bytes32)']), functionName: 'getUserOpHashWithoutChainId', args: [struct06(o)] });
    return (await c.call({ to: A.account, data, stateOverride: [{ address: A.account, code }] })).data!;
  });
  pass('account/coinbase-smart-wallet-v1/userop-without-chainid-add-owner', n, 'Coinbase Smart Wallet v1.1.0 getUserOpHashWithoutChainId = keccak256(abi.encode(UserOperationLib.hash(userOp), entryPoint())), computed with viem primitives. The call adds an owner key: addOwnerPublicKey(bytes32,bytes32) is marked dangerous (changed in the policy2 round: before it, it was not a call the page recognised, so it was a requester claim and not marked); the two key words are bytes32 literals the page cannot decode, so still 2 opaque.' + s, { opaque: 2, shapes: [], dangerous: ['addOwnerPublicKey'] });
}

// --- v0.7: a ZeroDev Kernel v3.3 operation (Kernel passes the v0.7 userOpHash to the WebAuthn validator, which signs abi.encodePacked(hash)) ---
const kernelExecute = (mode: Hex, exec: N) => call('execute(bytes32,bytes)', [mode, exec]);
const SINGLE = '0x0000000000000000000000000000000000000000000000000000000000000000' as Hex;
/** Safe MultiSend payload: uint8 operation ‖ address to ‖ uint256 value ‖ uint256 length ‖ bytes data, per leg. */
const msEntries = (legs: { op: string; to: string; value: string; data: Hex | N }[]) =>
  packed(legs.flatMap((l): Item[] => [{ type: 'uint8', value: l.op }, { type: 'address', value: l.to }, { type: 'uint256', value: l.value }, { type: 'bytes', value: l.data, lengthPrefix: 'uint256' }]));
{
  const o: UserOp = { sender: A.account, nonce: '1', initCode: '0x', callData: kernelExecute(SINGLE, packed([{ name: 'target', type: 'address', value: A.wxdai }, { name: 'value', type: 'uint256', value: '0' }, { name: 'callData', type: 'bytes', value: transfer(A.bob, '400000000000000000') }])), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash07(o);
  check('v0.7 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep07, entryPointVersion: '0.7', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.7 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep07, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o)] }));
  pass('account/erc4337-v0.7/kernel-v3.3-execute-erc20', n, 'viem getUserOperationHash (0.7); the recipe is v0.7.0 EntryPoint.getUserOpHash with accountGasLimits and gasFees written as packed (uint128, uint128) steps. Kernel v3.3 ValidationManager passes this hash to the ZeroDev WebAuthnValidator, which verifies over abi.encodePacked(hash). ERC-7579 execute(bytes32 mode, bytes) is now read as an execution (call type 0x00, single: target ‖ value ‖ calldata). Before the policy2 round the mode word, a bytes32 literal, was counted opaque (1); now that the page reads its call type, whether the literal still counts is left open, so no opaque count is written.' + s, { shapes: [] });
}
{
  // Kernel v3.3 "replayable" userOp: the v0.7 hash with chainId 0 (ValidationManager.replayableUserOpHash).
  const o: UserOp = { sender: A.account, nonce: '2', initCode: '0x', callData: kernelExecute(SINGLE, packed([{ name: 'target', type: 'address', value: A.bob }, { name: 'value', type: 'uint256', value: '1000' }, { name: 'callData', type: 'bytes', value: '0x' }])), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash07(o, 0);
  check('v0.7 chainId 0 viem', getUserOperationHash({ chainId: 0, entryPointAddress: A.ep07, entryPointVersion: '0.7', userOperation: viemOp(o) }), n.v);
  pass('account/kernel-v3.3/replayable-userop-chainid-0', n, 'viem getUserOperationHash (0.7) with chainId 0, as Kernel v3.3 ValidationManager.replayableUserOpHash (keccak256(abi.encode(inner, entryPoint, uint256(0)))). The mode word is a bytes32 literal: no opaque count written (it was 1 before the policy2 round; see account/erc4337-v0.7/kernel-v3.3-execute-erc20).', { shapes: [] });
}
{
  // Kernel delegatecall (callType 0xff): the page has no rule for it.
  const o: UserOp = { sender: A.account, nonce: '3', initCode: '0x', callData: kernelExecute('0xff00000000000000000000000000000000000000000000000000000000000000', packed([{ name: 'target', type: 'address', value: A.carol }, { name: 'callData', type: 'bytes', value: call('takeOver(address)', [A.bob]) }])), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash07(o);
  check('v0.7 delegatecall viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep07, entryPointVersion: '0.7', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.7 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep07, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o)] }));
  fail('account/kernel-v3.3/delegatecall-is-not-an-execution-the-page-reads', n.r, 'refused', 'delegatecall_target', `Changed in the policy2 round (it was accepted: SPEC §5 then recognised only Safe executions). Kernel execute with callType 0xff (CALLTYPE_DELEGATECALL, Kernel v3.3 Constants.sol) delegatecalls target ‖ calldata; the page now reads it as a delegatecall, and ${A.carol} is not a listed target. The challenge is unchanged: ${n.v} (viem getUserOperationHash 0.7).${s}`);
}
{
  // Kernel delegatecall (callType 0xff) to a listed MultiSend with a well-formed batch: accepted.
  const legs = [{ op: '0', to: A.wxdai, value: '0', data: transfer(A.bob, '20000000000000000') }, { op: '0', to: A.carol, value: '1000000000000000', data: '0x' as Hex }];
  const o: UserOp = { sender: A.account, nonce: '4', initCode: '0x', callData: kernelExecute('0xff00000000000000000000000000000000000000000000000000000000000000', packed([{ name: 'target', type: 'address', value: A.multiSend141 }, { name: 'callData', type: 'bytes', value: call('multiSend(bytes)', [msEntries(legs)]) }])), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash07(o);
  check('v0.7 delegatecall multisend viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep07, entryPointVersion: '0.7', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.7 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep07, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o)] }));
  pass('account/kernel-v3.3/delegatecall-multisend-batch', n, `viem getUserOperationHash (0.7). Kernel execute with callType 0xff delegatecalls MultiSend 1.4.1 (${A.multiSend141}, a listed target) with multiSend([WXDAI transfer, native send]): a well-formed batch of calls, so accepted (policy2 round). The mode word is a bytes32 literal: no opaque count written.` + s, { shapes: [] });
}
{
  // ZeroDev Kernel v3.3 ERC-1271: EIP-712 Kernel(bytes32 hash) under ("Kernel", "0.3.3", chainId, account).
  if (keccak256(stringToHex('Kernel(bytes32 hash)')) !== '0x1547321c374afde8a591d972a084b071c594c275e36724931ff96c25f2999c83') throw new Error('KERNEL_WRAPPER_TYPE_HASH');
  const inner = e191(stringToHex('Hello'));
  const n = e712({ domain: { name: 'Kernel', version: '0.3.3', chainId: CHAIN, verifyingContract: A.account }, types: { Kernel: [{ name: 'hash', type: 'bytes32' }] }, primaryType: 'Kernel', message: { hash: inner } });
  const domainSep = keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }, { type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }], [keccak256(stringToHex('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)')), keccak256(stringToHex('Kernel')), keccak256(stringToHex('0.3.3')), BigInt(CHAIN), A.account]));
  check('kernel formula', keccak256(concat(['0x1901', domainSep, keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'bytes32' }], ['0x1547321c374afde8a591d972a084b071c594c275e36724931ff96c25f2999c83', inner.v]))])), n.v);
  pass('account/kernel-v3.3/erc1271-personal-sign', n, 'viem hashTypedData; cross-checked with Kernel v3.3 _toWrappedHash (Solady EIP712 domain name "Kernel", version "0.3.3"; KERNEL_WRAPPER_TYPE_HASH = keccak256("Kernel(bytes32 hash)")) via viem primitives.', { opaque: 0, shapes: [] });
}

// --- v0.8: EIP-712 PackedUserOperation ---
{
  const o: UserOp = { sender: A.account, nonce: '5', initCode: '0x', callData: call('execute(address,uint256,bytes)', [A.wxdai, '0', transfer(A.bob, '5000000')]), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash08(o, A.ep08);
  check('v0.8 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep08, entryPointVersion: '0.8', userOperation: viemOp(o) }), n.v);
  const s = await chainCheck('EntryPoint v0.8 getUserOpHash', n.v, (c) => c.readContract({ address: A.ep08, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o)] }));
  pass('account/erc4337-v0.8/userop', n, 'viem getUserOperationHash (0.8) = hashTypedData of PackedUserOperation (typehash 0x29a0bca4…6f8e) under EIP712Domain("ERC4337", "1", chainId, entryPoint), v0.8.0 EntryPoint.getUserOpHash. PackedUserOperation is not a shape the page recognises: no fee or expiry fact is added.' + s, { opaque: 0, shapes: [] });
}
{
  // v0.8 with an EIP-7702 account: initCode starts with the 0x7702 marker, and the hash uses keccak256(delegate ‖ initCode[20:]).
  const o: UserOp = { sender: A.account, nonce: '6', initCode: packed([{ name: 'delegate', type: 'address', value: A.delegate }]), callData: call('execute(address,uint256,bytes)', [A.bob, '1000', '0x']), ...GAS, paymasterAndData: '0x' };
  const n = userOpHash08(o, A.ep08);
  check('v0.8 7702 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep08, entryPointVersion: '0.8', userOperation: viemOp(o, { factory: '0x7702', factoryData: '0x', initCode: undefined, authorization: { address: A.delegate, chainId: CHAIN, nonce: 0, r: '0x', s: '0x', yParity: 0 } }) }), n.v);
  const s = await chainCheck('EntryPoint v0.8 getUserOpHash with initCode 0x7702… and the sender delegated (state override 0xef0100 ‖ delegate)', n.v, (c) =>
    c.readContract({ address: A.ep08, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o, pad('0x7702', { dir: 'right', size: 20 }))], stateOverride: [{ address: A.account as Hex, code: concat(['0xef0100', A.delegate]) }] }));
  pass('account/erc4337-v0.8/userop-eip7702-initcode', n, 'viem getUserOperationHash (0.8) with factory 0x7702 and an authorization: the signed initCode field is the delegate address, not the 0x7702 marker the operation carries (Eip7702Support._getEip7702InitCodeHashOverride, v0.8.0). The recipe writes it as a packed address; the page shows the delegate, but cannot know it is the sender\'s.' + s, { opaque: 0, shapes: [] });
}
{
  // v0.9: the paymaster signature is excluded from the hash; paymasterAndData is hashed up to it, with the 8-byte magic appended.
  const pmFields: Item[] = [
    { name: 'paymaster', type: 'address', value: A.paymaster }, { name: 'paymasterVerificationGasLimit', type: 'uint128', value: '100000' },
    { name: 'paymasterPostOpGasLimit', type: 'uint128', value: '50000' }, { name: 'paymasterData', type: 'bytes', value: '0xc0ffee' },
  ];
  const pmSig = keccak256(stringToHex('a paymaster signature')); // 32 sample bytes
  const signed = packed([...pmFields, { name: 'PAYMASTER_SIG_MAGIC', type: 'bytes8', value: '0x22e325a297439656' }]);
  const full = concat([V(packed(pmFields)), pmSig, pad(toHex(32), { size: 2 }), '0x22e325a297439656']);
  const o: UserOp = { sender: A.account, nonce: '7', initCode: '0x', callData: call('execute(address,uint256,bytes)', [A.bob, '1000', '0x']), ...GAS, paymasterAndData: signed };
  const n = userOpHash08(o, A.ep09);
  check('v0.9 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep09, entryPointVersion: '0.9', userOperation: viemOp(o, { paymasterAndData: undefined, paymaster: A.paymaster, paymasterVerificationGasLimit: 100000n, paymasterPostOpGasLimit: 50000n, paymasterData: '0xc0ffee', paymasterSignature: pmSig }) }), n.v);
  const s = await chainCheck('EntryPoint v0.9 getUserOpHash of the operation carrying the full paymasterAndData (signature ‖ uint16 length ‖ magic)', n.v, (c) => c.readContract({ address: A.ep09, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o, '0x', full)] }));
  pass('account/erc4337-v0.9/userop-paymaster-signature-excluded', n, 'viem getUserOperationHash (0.9) with a paymasterSignature: v0.9.0 Helpers.paymasterDataKeccak hashes paymasterAndData up to the paymaster signature and appends PAYMASTER_SIG_MAGIC 0x22e325a297439656. The recipe writes that signed form; the paymaster signature is not part of it.' + s, { opaque: 0, shapes: [] });
}

// ===========================================================================
// 2. Coinbase Smart Wallet ERC-1271: replaySafeHash
// ===========================================================================

const CB_MESSAGE_TYPES: Types = { CoinbaseSmartWalletMessage: [{ name: 'hash', type: 'bytes32' }] };
const permit = e712({
  domain: { name: 'USD Coin', version: '2', chainId: CHAIN, verifyingContract: '0x2a22f9c3b484c3629090feed35f17ff8f88f76f0' },
  types: { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] },
  primaryType: 'Permit',
  message: { owner: A.account, spender: A.bob, value: '1000000', nonce: '0', deadline: '1900000000' },
});
for (const [label, inner] of [['personal-sign', e191(stringToHex('Hello'))], ['typed-data-permit', permit]] as const) {
  const n = e712({ domain: { name: 'Coinbase Smart Wallet', version: '1', chainId: CHAIN, verifyingContract: A.account }, types: CB_MESSAGE_TYPES, primaryType: 'CoinbaseSmartWalletMessage', message: { hash: inner } });
  const s = await chainCheck('CoinbaseSmartWallet v1 replaySafeHash (implementation code at the sample address)', n.v, async (c) => {
    const code = await STATE_CODE(c, A.cbImplementation);
    const data = encodeFunctionData({ abi: parseAbi(['function replaySafeHash(bytes32) view returns (bytes32)']), functionName: 'replaySafeHash', args: [inner.v] });
    return (await c.call({ to: A.account, data, stateOverride: [{ address: A.account, code }] })).data!;
  });
  pass(`account/coinbase-smart-wallet-v1/erc1271-replay-safe-hash-${label}`, n, 'viem hashTypedData of CoinbaseSmartWalletMessage(bytes32 hash) under EIP712Domain("Coinbase Smart Wallet", "1", chainId, account) (Coinbase smart-wallet v1.1.0 ERC1271.replaySafeHash).' + s, { opaque: 0, shapes: [] });
}

// ===========================================================================
// 3. Daimo: the challenge is not a hash
// ===========================================================================
{
  // DaimoAccountV2._validateUserOpSignature: challenge = abi.encodePacked(uint48 validUntil, bytes32 userOpHash), 38 bytes.
  const o: UserOp = { sender: A.account, nonce: '1', initCode: '0x', callData: call('executeBatch((address,uint256,bytes)[])', [[[A.wxdai, '0', transfer(A.bob, '1000000')]]]), ...GAS, paymasterAndData: '0x' };
  const hash = userOpHash07(o);
  check('daimo v0.7 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep07, entryPointVersion: '0.7', userOperation: viemOp(o) }), hash.v);
  const challenge = packed([{ name: 'validUntil', type: 'uint48', value: VALID_UNTIL }, { name: 'userOpHash', type: 'bytes32', value: hash }]);
  check('daimo challenge', challenge.v, encodePacked(['uint48', 'bytes32'], [Number(VALID_UNTIL), hash.v]));
  const s = await chainCheck('EntryPoint v0.7 getUserOpHash (the inner userOpHash)', hash.v, (c) => c.readContract({ address: A.ep07, abi: EP07_ABI, functionName: 'getUserOpHash', args: [struct07(o)] }));
  pass('account/daimo-v2/userop-challenge-is-38-packed-bytes', challenge, `DaimoAccountV2 (daimo-eth/daimo ec5b41d3, src/DaimoAccountV2.sol) passes WebAuthn the challenge abi.encodePacked(uint48 validUntil, bytes32 userOpHash) itself, unhashed: 38 bytes, viem encodePacked over the viem v0.7 userOpHash. Changed in the policy2 round: before it, a top-level packed was malformed (bad_top_op) and this was not expressible; the same recipe is now accepted (rule L1: a top packed of 1–1024 bytes, never 32), and expect is the 38 bytes themselves.` + s, { opaque: 0, shapes: [] });
  // A top-level packed of exactly 32 bytes stays malformed: here the userOpHash alone.
  fail('account/daimo-v2/packed-top-of-32-bytes-is-malformed', packed([{ name: 'userOpHash', type: 'bytes32', value: hash }]).r, 'malformed', undefined, 'A top-level packed whose result is 32 bytes (the userOpHash alone, as encodePacked(bytes32)) is malformed (rule L1): a challenge the length of a hash is written as the hash step itself, so that it is shown as what it is. SPEC names no reason code for it.');
}
{
  // DaimoAccountV2.isValidSignature: challenge = abi.encodePacked(address(this), bytes32 message), 52 bytes.
  const challenge = packed([{ name: 'account', type: 'address', value: A.account }, { name: 'message', type: 'bytes32', value: e191(stringToHex('Hello')) }]);
  check('daimo 1271 challenge', challenge.v, encodePacked(['address', 'bytes32'], [A.account, hashMessage('Hello')]));
  pass('account/daimo-v2/erc1271-challenge-is-52-packed-bytes', challenge, 'DaimoAccountV2.isValidSignature passes WebAuthn abi.encodePacked(address(this), bytes32 message), unhashed: 52 bytes, viem encodePacked. Changed in the policy2 round: it was malformed (bad_top_op), the same recipe is now accepted as a top-level packed.', { opaque: 0, shapes: [] });
}

// ===========================================================================
// 4. Safe 1.5.0, and the Safe initCode written visibly
// ===========================================================================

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
if (keccak256(stringToHex('SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)')) !== SAFE_OP_TYPEHASH) throw new Error('SAFE_OP_TYPEHASH');
type SafeOpMsg = Record<string, string | N> & { safe: string; nonce: string; initCode: Hex | N; callData: N };
const safeOpMessage = (safe: string, nonce: string, initCode: Hex | N, callData: N): SafeOpMsg => ({ safe, nonce, initCode, callData, ...GAS, paymasterAndData: '0x', validAfter: '0', validUntil: VALID_UNTIL, entryPoint: A.ep07 });
/** The SafeOp step, cross-checked with the Safe4337Module v0.3.0 formula (SAFE_OP_TYPEHASH) via viem primitives. */
function safeOpOf(m: SafeOpMsg) {
  const n = e712({ domain: { chainId: CHAIN, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
  const struct = keccak256(encodeAbiParameters(
    ['bytes32', 'address', 'uint256', 'bytes32', 'bytes32', 'uint128', 'uint128', 'uint256', 'uint128', 'uint128', 'bytes32', 'uint48', 'uint48', 'address'].map((type) => ({ type })),
    [SAFE_OP_TYPEHASH, m.safe, BigInt(m.nonce), keccak256(V(m.initCode)), keccak256(V(m.callData)), BigInt(GAS.verificationGasLimit), BigInt(GAS.callGasLimit), BigInt(GAS.preVerificationGas), BigInt(GAS.maxPriorityFeePerGas), BigInt(GAS.maxFeePerGas), keccak256('0x'), 0, Number(VALID_UNTIL), A.ep07] as never,
  ));
  check('SafeOp formula', n.v, keccak256(concat(['0x1901', safeDomain(A.safe4337Module), struct])));
  return n;
}
const MODULE_ABI = parseAbi([
  'struct PackedUserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; bytes32 accountGasLimits; uint256 preVerificationGas; bytes32 gasFees; bytes paymasterAndData; bytes signature; }',
  'function getOperationHash(PackedUserOperation userOp) view returns (bytes32)',
]);
const moduleOpHash = (c: NonNullable<typeof client>, m: SafeOpMsg) =>
  c.readContract({
    address: A.safe4337Module, abi: MODULE_ABI, functionName: 'getOperationHash',
    args: [{ sender: m.safe as Hex, nonce: BigInt(m.nonce), initCode: V(m.initCode), callData: V(m.callData), accountGasLimits: V(w128(GAS.verificationGasLimit, GAS.callGasLimit)), preVerificationGas: BigInt(GAS.preVerificationGas), gasFees: V(w128(GAS.maxPriorityFeePerGas, GAS.maxFeePerGas)), paymasterAndData: '0x', signature: encodePacked(['uint48', 'uint48'], [0, Number(VALID_UNTIL)]) }],
  });
{
  // Safe 1.5.0 multisig: Safe 1.5.0 checkNSignatures calls a contract owner's isValidSignature(bytes32 dataHash, …), so the
  // member approves SafeMessage{ message: abi.encode(safeTxHash) }, not the SafeTx preimage of Safe 1.4.1.
  const t = { to: A.wxdai, value: '0', data: transfer(A.bob, '300000000000000000'), operation: '0', safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: A.zero, refundReceiver: A.zero, nonce: '0' };
  const safeTxHash = e712({ domain: { chainId: CHAIN, verifyingContract: A.multisig }, types: SAFE_TX_TYPES, primaryType: 'SafeTx', message: t });
  check('safeTx formula', safeTxHash.v, keccak256(concat(['0x1901', safeDomain(A.multisig), keccak256(encodeAbiParameters(
    ['bytes32', 'address', 'uint256', 'bytes32', 'uint8', 'uint256', 'uint256', 'uint256', 'address', 'address', 'uint256'].map((type) => ({ type })),
    [SAFE_TX_TYPEHASH, t.to, 0n, keccak256(V(t.data)), 0, 0n, 0n, 0n, A.zero, A.zero, 0n] as never))])));
  const n = safeMessage(A.member, abi([{ type: 'bytes32', value: safeTxHash }]));
  check('approval formula', n.v, safeMessageHash(A.member, safeTxHash.v));
  let s = await chainCheck('Safe 1.5.0 getTransactionHash (singleton code at the sample multisig address)', safeTxHash.v, async (c) => {
    const code = await STATE_CODE(c, A.singleton150);
    const data = encodeFunctionData({ abi: parseAbi(['function getTransactionHash(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,uint256) view returns (bytes32)']), functionName: 'getTransactionHash', args: [A.wxdai, 0n, V(t.data), 0, 0n, 0n, 0n, A.zero, A.zero, 0n] });
    return (await c.call({ to: A.multisig, data, stateOverride: [{ address: A.multisig, code }] })).data!;
  });
  s += await chainCheck('Safe 1.5.0 CompatibilityFallbackHandler getMessageHashForSafe (singleton code at the sample member address)', n.v, async (c) => {
    const code = await STATE_CODE(c, A.singleton150);
    const data = encodeFunctionData({ abi: parseAbi(['function getMessageHashForSafe(address,bytes) view returns (bytes32)']), functionName: 'getMessageHashForSafe', args: [A.member, encodeAbiParameters([{ type: 'bytes32' }], [safeTxHash.v])] });
    return (await c.call({ to: A.cfh150, data, stateOverride: [{ address: A.member, code }] })).data!;
  });
  pass('account/safe-1.5.0/multisig-member-approval', n, 'viem hashTypedData(SafeMessage{message: abi.encode(SafeTx hash)}) under the member\'s domain; cross-checked with the published Safe formulas (SAFE_TX_TYPEHASH, SAFE_MSG_TYPEHASH and the domain separator are unchanged in v1.5.0) via viem primitives. The Safe 1.4.1 form (the SafeTx preimage, recipes.json vela/multisig-member-approval) is not what a 1.5.0 multisig asks its owner.' + s, { opaque: 0, shapes: ['SafeTx'] });
}
for (const [label, target, nonce] of [['multisend-1.5.0', A.multiSend150, '1'], ['multisendcallonly-1.5.0', A.multiSendCallOnly150, '2']] as const) {
  const legs = [{ op: '0', to: A.wxdai, value: '0', data: transfer(A.bob, '10000000000000000') }, { op: '0', to: A.carol, value: '1000000000000000', data: '0x' as Hex }];
  const m = safeOpMessage(A.account, nonce, '0x', call('executeUserOp(address,uint256,bytes,uint8)', [target, '0', call('multiSend(bytes)', [msEntries(legs)]), '1']));
  const n = safeOpOf(m);
  const s = await chainCheck('Safe4337Module v0.3.0 getOperationHash', n.v, (c) => moduleOpHash(c, m));
  const was = label === 'multisend-1.5.0'
    ? `Changed in the policy2 round: it was refused (delegatecall_target), with the same challenge ${n.v}, because SPEC §5 listed only the 1.4.1 MultiSend and MultiSendCallOnly; the 1.5.0 pair is now listed.`
    : 'New in the policy2 round, beside the MultiSend 1.5.0 vector (which was refused before it).';
  pass(`account/safe-1.5.0/batch-through-${label}`, n, `viem hashTypedData(SafeOp{callData: executeUserOp(${target} (safe-deployments v1.5.0 canonical), 0, multiSend([WXDAI transfer, native send]), 1)}). ${was} An end-to-end run in the earlier round (a passkey Safe 1.5.0 with Safe4337Module v0.3.0 on an anvil fork of Gnosis) executed a batch of this shape through both 1.5.0 contracts: the EntryPoint accepted the passkey signature and the legs were paid.` + s, { opaque: 0, shapes: ['SafeOp'], dangerous: [], creation: false });
}
{
  // The Safe initCode of a passkey account, written as steps: setup delegatecalls SafeModuleSetup and the WebAuthn shared signer.
  const setup = call('setup(address[],uint256,address,bytes,address,address,uint256,address)', [[A.webAuthnSharedSigner], '1', A.multiSend141, call('multiSend(bytes)', [msEntries([
    { op: '1', to: A.safeModuleSetup, value: '0', data: call('enableModules(address[])', [[A.safe4337Module]]) },
    { op: '1', to: A.webAuthnSharedSigner, value: '0', data: call('configure((uint256,uint256,uint176))', [[dec(KEY.x), dec(KEY.y), '256']]) },
  ])]), A.safe4337Module, A.zero, '0', A.zero]);
  // The same bytes as the setup data Vela computes for this key (recipes.json vela/safeop-undeployed-with-initcode).
  check('setup bytes are recipes.json SETUP_DATA (keccak256)', keccak256(V(setup)), '0xed554f42c8fca783d85d4e44f27095330d88c4a73de3c0873e091319f602414b');
  const initCode = packed([{ name: 'factory', type: 'address', value: A.proxyFactory141 }, { type: 'bytes', value: call('createProxyWithNonce(address,bytes,uint256)', [A.singleton141, setup, dec('0x34da18f8be8504eaf62a2abda0e0162b1a12ed06d63dd1bf0cd5b0d1e6614b3c')]) }]);
  const SAFE = '0x15a6b5ccd56f8e8d6fe988186679c475390d14d0';
  const execute = () => call('executeUserOp(address,uint256,bytes,uint8)', [A.bob, '50000000000000000', '0x', '0']);
  const m = safeOpMessage(SAFE, '0', initCode, execute());
  const n = safeOpOf(m);
  const lit = safeOpOf(safeOpMessage(SAFE, '0', initCode.v, execute()));
  check('literal initCode, same challenge', lit.v, n.v);
  let s = await chainCheck('Safe4337Module v0.3.0 getOperationHash', n.v, (c) => moduleOpHash(c, m));
  s += await chainCheck('SafeProxyFactory 1.4.1 createProxyWithNonce (the factory calldata of initCode; it must return the SafeOp\'s safe)', pad(SAFE as Hex), async (c) => (await c.call({ to: A.proxyFactory141, data: ('0x' + initCode.v.slice(42)) as Hex })).data!);
  pass('account/safe-1.4.1/initcode-written-as-steps', n, `viem hashTypedData. The passkey Safe's initCode written as steps: SafeProxyFactory 1.4.1 ‖ createProxyWithNonce(singleton, setup([shared signer], 1, MultiSend, multiSend(delegatecall SafeModuleSetup.enableModules, delegatecall SafeWebAuthnSharedSigner.configure(x, y, verifiers)), Safe4337Module, …), saltNonce). Changed in the policy2 round: it was refused (delegatecall_target, the multiSend inside setup read as a batch of delegatecalls to unlisted addresses), with the same challenge; now it is an account creation (rule L3): decoded, not refused for the delegatecalls inside setup, and a \`creation\` finding. Nothing in it is an undecoded literal: 0 opaque.` + s, { opaque: 0, dangerous: [], creation: true });
  pass('account/safe-1.4.1/initcode-as-one-literal', lit, 'The same SafeOp with initCode written as one hex literal of the same bytes (as recipes.json vela/safeop-undeployed-with-initcode): the same expect and, by rule L3, the same creation. The opaque count of a decoded literal with undecoded calldata inside (enableModules, configure) is left open, so none is written.' + s, { dangerous: [], creation: true });
}

// ===========================================================================
// 5. Wallet request kinds not covered by recipes.json
// ===========================================================================
{
  // eth_signTypedData_v3: the EIP-712 Mail example; eth-sig-util V3.
  const doc = {
    types: { EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }], Person: [{ name: 'name', type: 'string' }, { name: 'wallet', type: 'address' }], Mail: [{ name: 'from', type: 'Person' }, { name: 'to', type: 'Person' }, { name: 'contents', type: 'string' }] },
    primaryType: 'Mail' as const,
    domain: { name: 'Ether Mail', version: '1', chainId: 1, verifyingContract: '0xcccccccccccccccccccccccccccccccccccccccc' },
    message: { from: { name: 'Cow', wallet: '0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826' }, to: { name: 'Bob', wallet: '0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb' }, contents: 'Hello, Bob!' },
  };
  const { EIP712Domain: _, ...types } = doc.types;
  const inner = e712({ domain: doc.domain, types, primaryType: 'Mail', message: doc.message });
  check('eth-sig-util V3', toHex(TypedDataUtils.eip712Hash(doc as never, SignTypedDataVersion.V3)), inner.v);
  const n = safeMessage(A.account, abi([{ type: 'bytes32', value: inner }]));
  check('v3 safe formula', n.v, safeMessageHash(A.account, inner.v));
  pass('wallet/eth_signTypedData_v3/mail-in-safemessage', n, 'viem hashTypedData; the inner digest equals @metamask/eth-sig-util TypedDataUtils.eip712Hash(…, V3) and the EIP-712 published digest 0xbe609aee…7bd2; the SafeMessage wrapping cross-checked with getMessageHashForSafe from published Safe constants.', { opaque: 0, shapes: [] });
}
{
  // eth_signTypedData_v4: arrays of structs; eth-sig-util V4.
  const doc = {
    types: { EIP712Domain: [{ name: 'name', type: 'string' }, { name: 'version', type: 'string' }, { name: 'chainId', type: 'uint256' }, { name: 'verifyingContract', type: 'address' }], Person: [{ name: 'name', type: 'string' }, { name: 'wallets', type: 'address[]' }], Mail: [{ name: 'from', type: 'Person' }, { name: 'to', type: 'Person[]' }, { name: 'contents', type: 'string' }] },
    primaryType: 'Mail' as const,
    domain: { name: 'Ether Mail', version: '1', chainId: CHAIN, verifyingContract: '0xcccccccccccccccccccccccccccccccccccccccc' },
    message: { from: { name: 'Cow', wallets: ['0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826'] }, to: [{ name: 'Bob', wallets: ['0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb'] }], contents: 'Hello, Bob!' },
  };
  const { EIP712Domain: _, ...types } = doc.types;
  const inner = e712({ domain: doc.domain, types, primaryType: 'Mail', message: doc.message });
  check('eth-sig-util V4', toHex(TypedDataUtils.eip712Hash(doc as never, SignTypedDataVersion.V4)), inner.v);
  const n = safeMessage(A.account, abi([{ type: 'bytes32', value: inner }]));
  check('v4 safe formula', n.v, safeMessageHash(A.account, inner.v));
  pass('wallet/eth_signTypedData_v4/mail-with-arrays-in-safemessage', n, 'viem hashTypedData; the inner digest equals @metamask/eth-sig-util TypedDataUtils.eip712Hash(…, V4); the SafeMessage wrapping cross-checked with getMessageHashForSafe from published Safe constants.', { opaque: 0, shapes: [] });
}
{
  // Legacy eth_signTypedData (v1): an array of {type, name, value}; hash = keccak256(abi.encodePacked(
  //   keccak256(abi.encodePacked("type name" strings…)), keccak256(abi.encodePacked(values with their types…)))).
  const data = [{ type: 'string', name: 'Message', value: 'Hi, Alice!' }, { type: 'uint32', name: 'A number', value: '1337' }];
  const inner = kec(packed([
    { name: 'schema', type: 'bytes32', value: kec(packed(data.map((d) => ({ type: 'string', value: `${d.type} ${d.name}` })))) },
    { name: 'values', type: 'bytes32', value: kec(packed(data.map((d) => ({ name: d.name, type: d.type, value: d.value })))) },
  ]));
  check('eth-sig-util typedSignatureHash', typedSignatureHash(data as never) as Hex, inner.v);
  const n = safeMessage(A.account, abi([{ type: 'bytes32', value: inner }]));
  check('v1 safe formula', n.v, safeMessageHash(A.account, inner.v));
  pass('wallet/eth_signTypedData-legacy-v1/in-safemessage', n, 'viem keccak256/encodePacked; the inner hash equals @metamask/eth-sig-util typedSignatureHash (the legacy v1 algorithm) for MetaMask\'s documented sample [{string Message "Hi, Alice!"}, {uint32 "A number" 1337}]. The page shows the "type name" strings and the values; nothing is opaque. (Vela reads a v1 request as an EIP-712 document instead: recipes.json vela/safemessage-eth_signTypedData_v1-permit.)', { opaque: 0, shapes: [] });
}
{
  const raw = keccak256(stringToHex('a hash the dapp asks eth_sign for'));
  const n = safeMessage(A.account, abi([{ type: 'bytes32', value: raw }]));
  check('eth_sign safe formula', n.v, safeMessageHash(A.account, raw));
  pass('wallet/eth_sign/raw-hash-in-safemessage', n, 'viem hashTypedData; cross-checked with getMessageHashForSafe from published Safe constants. The 32-byte hash has no readable form: a bytes32 literal, marked opaque.', { opaque: 1, shapes: [] });
}
{
  const n = safeMessage(A.account, abi([{ type: 'bytes32', value: e191('0x00ff10e0c0ffee') }]));
  check('binary personal_sign', n.v, safeMessageHash(A.account, hashMessage({ raw: '0x00ff10e0c0ffee' })));
  pass('wallet/personal_sign/binary-message-in-safemessage', n, 'viem hashMessage({raw}) inside SafeMessage; cross-checked with getMessageHashForSafe. A message that is not printable UTF-8 is shown as bytes: over 4 bytes, so opaque.', { opaque: 1, shapes: [] });
}

// ---------------------------------------------------------------------------
// Lint: lowercase hex only, no JSON numbers outside domain.chainId.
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
process.stderr.write(`${out.length} vectors${client ? ` (on-chain checks at block ${rpcBlock})` : ''}\n`);

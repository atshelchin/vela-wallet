/**
 * SignThis policy test vectors, round 2 (vectors/policy2.json) — generator.
 *
 * The rules added in this round (L1–L4 below) on top of SPEC §3.1, §4 and §5, and the rules of
 * vectors/policy.json that they leave unchanged.
 *
 * RUN THIS FROM A SEPARATE DIRECTORY THAT HAS viem INSTALLED, never inside the
 * signthis.dev repo (the repo stays zero-dependency):
 *
 *   mkdir /tmp/signthis-policy2 && cd /tmp/signthis-policy2
 *   bun init -y && bun add viem@2.58.6
 *   cp <signthis.dev>/vectors/generate-policy2.ts .
 *   bun generate-policy2.ts > policy2.json     # then diff against <signthis.dev>/vectors/policy2.json
 *
 * Optional: SIGNTHIS_RPC=<a Gnosis (chain 100) JSON-RPC endpoint or an anvil fork of it> also asks
 * the deployed contracts, by eth_call, for every challenge they can compute (Safe4337Module v0.3.0
 * getOperationHash for each SafeOp, Safe 1.4.1 getTransactionHash for each SafeTx with the singleton's
 * code at the sample multisig address, EntryPoint v0.6 / v0.7 getUserOpHash for each userOpHash) and
 * asserts equality. When SIGNTHIS_RPC is an anvil fork, it also places each account's own code at the
 * sample account address (anvil_setCode) and traces the execution with debug_traceCall: the calls and
 * delegatecalls the account itself makes are compared with the executions the rules below read from
 * the same bytes (Coinbase Smart Wallet v1.1.0 execute / executeBatch, ZeroDev Kernel v3.3
 * execute(bytes32,bytes), Safe 1.4.1 / 1.5.0 MultiSend and MultiSendCallOnly, Safe 1.4.1 / 1.5.0
 * SafeProxyFactory.createProxyWithNonce). Without it the checks are skipped and the `source` texts
 * say so; the expected values are identical either way. Refused and malformed vectors carry no
 * `source` (the policy.json format); what the chain did with them is printed to stderr.
 *
 * Written independently of src/core and src/page (not read). Every byte payload and every
 * `expect` is built by viem (encodeFunctionData, encodeAbiParameters, encodePacked, hashTypedData,
 * keccak256, sha256, hashMessage, getUserOperationHash), and re-evaluated from the recipe JSON alone
 * by a second small viem walker (`ev`), which must agree. Every Safe challenge is cross-checked a third
 * way from the published Safe formulas (SafeTx / SafeOp typehashes), every userOpHash with viem's
 * getUserOperationHash.
 *
 * Each vector's expected outcome is written by hand from the rules below and then re-derived by a
 * small reference reading of those rules (`judge`, on the recipe JSON, with viem's decoders); any
 * disagreement aborts generation. The judge is a consistency check of this file, not an
 * implementation. It runs twice, with the older executeBatch(address[],bytes[]) /
 * executeBatch(address[],uint256[],bytes[]) recognised and not, and every vector must come out the
 * same both ways (so the page may recognise those two forms or not).
 *
 * Format (as policy.json):
 *   accepted { name, recipe, expect, dangerous, opaque?, creation?, source }
 *            `dangerous`: function names of the dangerous findings (the runner checks each is among
 *            the findings); `opaque`: the count, written only where the rules settle it;
 *            `creation`: present on every vector that holds a SafeOp — true when the page must find
 *            an account creation (a finding of kind `creation`, which needs the extra acknowledgement).
 *   rejected { name, recipe, error, reason? }   `reason` omitted for `malformed` (SPEC names none).
 *
 * Rules (this round):
 * L1. The top step may also be `packed`; its result must be 1–1024 bytes and never 32 bytes
 *     (`malformed` otherwise). `packed` elsewhere is unchanged; an `eip712` preimage at the top stays
 *     `malformed`.
 * L2. Delegatecall targets: Safe 1.4.1 MultiSend 0x38869bf6…b526, MultiSendCallOnly 0x9641d764…02e2,
 *     Safe 1.5.0 MultiSend 0x21854328…7eb7, MultiSendCallOnly 0xa83c336b…1836.
 * L3. For a recognised SafeOp, the evaluated initCode is factory(20) ‖ calldata. When the calldata is
 *     exactly createProxyWithNonce(address,bytes,uint256) whose initializer is exactly
 *     setup(address[],uint256,address,bytes,address,address,uint256,address), it is an account creation:
 *     decoded and shown, never refused for the delegatecalls inside setup (its to/data, including a
 *     multiSend whose entries are delegatecalls), and it adds a `creation` finding. The same whether
 *     initCode is one literal or steps. Any other initCode is shown as before (a literal is opaque;
 *     visible steps are read as everywhere else).
 * L4. Executions also in execute(address,uint256,bytes); executeBatch((address,uint256,bytes)[]);
 *     (maybe) executeBatch(address[],bytes[]), executeBatch(address[],uint256[],bytes[]); ERC-7579
 *     execute(bytes32 mode, bytes payload): mode byte 0 = 0x00 single target(20) ‖ value(32) ‖ calldata,
 *     0x01 batch abi.encode((address,uint256,bytes)[]) exactly, 0xff delegatecall target(20) ‖ calldata;
 *     anything else, or a payload that does not parse exactly, is not recognised. All of these are calls
 *     (operation 0) except 0xff (operation 1, the delegatecall rules apply). Dangerous now also
 *     addOwnerPublicKey(bytes32,bytes32), addOwnerAddress(address), removeOwnerAtIndex(uint256,bytes),
 *     removeLastOwner(uint256,bytes), upgradeToAndCall(address,bytes), upgradeTo(address),
 *     installModule(uint256,address,bytes), uninstallModule(uint256,address,bytes).
 * Unchanged: rules look at evaluated bytes (calldata is recognised by selector however the recipe
 * wrote it); per execution bad_operation, delegatecall_target, delegatecall_data,
 * delegatecall_in_batch, in that order; no_expiry only for a SafeOp; opaque = a bytes literal over
 * 4 bytes or a bytes32 literal that the page cannot decode.
 *
 * Assumptions where the rules are silent (each vector avoids depending on anything else):
 * - A1 The 7579 mode word as a bytes32 literal may or may not count as opaque once the page reads its
 *   call type. Vectors that write it as a literal carry no `opaque`; the others write it as
 *   packed(bytes1 callType, bytes1 execType, bytes4 unused, bytes4 modeSelector, uint176 modePayload).
 * - A2 Creation is recognised only in a SafeOp's initCode, from the initCode bytes as a whole: a Safe
 *   initCode hashed in some other recipe is read as before; createProxyWithNonce calldata followed by
 *   extra bytes is not a creation, and its visible steps are read as before (so a multiSend of
 *   delegatecalls inside is refused).
 * - A3 What is inside a creation's setup other than delegatecalls (dangerous calls, bad operations)
 *   is left open: no vector puts anything else there (the judge aborts if one does).
 * - A4 A literal creation initCode is not opaque; its opaque count is written only when setup's
 *   `data` is empty (nothing undecoded inside). A literal with recognised calldata that has `bytes`
 *   inside it otherwise carries no `opaque` (as policy.json).
 * - A5 bytes32 literals that are arguments of a recognised dangerous call (addOwnerPublicKey's x, y)
 *   stay opaque: the page cannot decode a key coordinate.
 * - A6 The depth limit (8) is not exercised here.
 */
import {
  type AbiParameter,
  type Hex,
  concat,
  createPublicClient,
  decodeAbiParameters,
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
  http,
  isHex,
  keccak256,
  parseAbi,
  parseAbiItem,
  parseAbiParameter,
  sha256,
  size,
  stringToHex,
  toFunctionSelector,
  toHex,
} from 'viem';
import { getUserOperationHash } from 'viem/account-abstraction';

// ---------------------------------------------------------------------------
// Nodes: a step's recipe JSON together with its value, computed by viem.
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
/** Byte range [a, b) of a hex string (viem's slice refuses an empty tail). */
const sub = (h: Hex, a: number, b?: number): Hex => `0x${h.slice(2 + 2 * a, b === undefined ? undefined : 2 + 2 * b)}`;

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
const sha = (data: Hex | N) => new N({ op: 'sha256', data: R(data) }, sha256(V(data)));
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
  if (sub(data, 0, 4) !== toFunctionSelector(fn)) throw new Error('selector');
  const r: Record<string, unknown> = { op: 'call', function: fn, args: R(args) };
  if (names) r.names = names;
  return new N(r, data);
};
type Types = Record<string, { name: string; type: string }[]>;
type Domain = { name?: string; version?: string; chainId?: number; verifyingContract?: string };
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
const check = (what: string, a: Hex, b: Hex) => {
  if (a.toLowerCase() !== b.toLowerCase()) throw new Error(`${what}: ${a} != ${b}`);
};

// ---------------------------------------------------------------------------
// A second evaluation, from the recipe JSON alone (viem; used by the judge).
// ---------------------------------------------------------------------------

type J = Record<string, any>;
const isStep = (x: unknown): x is J => x !== null && typeof x === 'object' && !Array.isArray(x) && 'op' in (x as object);
const EV = new WeakMap<object, Hex>();
function jconv(p: AbiParameter, x: unknown): unknown {
  if (isStep(x)) {
    const v = ev(x);
    if (p.type === 'uint256') return hexToBigInt(v);
    return v;
  }
  const am = p.type.match(/^(.*)\[(\d*)\]$/);
  if (am) return (x as unknown[]).map((e) => jconv({ ...p, type: am[1] } as AbiParameter, e));
  if (p.type === 'tuple') return (x as unknown[]).map((e, i) => jconv((p as any).components[i], e));
  if (/^u?int\d*$/.test(p.type)) return BigInt(x as string);
  return x;
}
function jconv712(types: Types, type: string, x: unknown): unknown {
  if (isStep(x)) return jconv({ type } as AbiParameter, x);
  const am = type.match(/^(.*)\[(\d*)\]$/);
  if (am) return (x as unknown[]).map((e) => jconv712(types, am[1]!, e));
  if (types[type]) return Object.fromEntries(types[type]!.map((f) => [f.name, jconv712(types, f.type, (x as J)[f.name])]));
  if (/^u?int\d*$/.test(type)) return BigInt(x as string);
  return x;
}
const bytesOf = (x: unknown): Hex => (isStep(x) ? ev(x) : (x as Hex));
function ev(s: J): Hex {
  const c = EV.get(s);
  if (c) return c;
  let v: Hex;
  switch (s.op) {
    case 'keccak256': v = keccak256(bytesOf(s.data)); break;
    case 'sha256': v = sha256(bytesOf(s.data)); break;
    case 'eip191': v = hashMessage({ raw: bytesOf(s.message) }); break;
    case 'text': v = stringToHex(s.text); break;
    case 'abi': {
      const ps = s.items.map((it: J) => parseAbiParameter(it.type) as AbiParameter);
      v = encodeAbiParameters(ps, s.items.map((it: J, i: number) => jconv(ps[i], it.value)));
      break;
    }
    case 'packed': {
      const types: string[] = [];
      const values: unknown[] = [];
      for (const it of s.items) {
        const val = jconv(parseAbiParameter(it.type) as AbiParameter, it.value);
        if (it.lengthPrefix) {
          types.push('uint256');
          values.push(BigInt(size(val as Hex)));
        }
        types.push(it.type);
        values.push(val);
      }
      v = encodePacked(types, values);
      break;
    }
    case 'call': {
      const item = parseAbiItem(`function ${s.function}`) as any;
      v = encodeFunctionData({ abi: [item], functionName: item.name, args: item.inputs.map((p: AbiParameter, i: number) => jconv(p, s.args[i])) } as never);
      break;
    }
    case 'eip712': {
      const domain = { ...s.domain, ...(s.domain.chainId !== undefined ? { chainId: BigInt(s.domain.chainId) } : {}) };
      const message = jconv712(s.types, s.primaryType, s.message);
      if (s.output === 'preimage') {
        const ds = hashDomain({ domain, types: { EIP712Domain: getTypesForEIP712Domain({ domain } as never), ...s.types } } as never);
        v = concat(['0x1901', ds, hashStruct({ data: message, primaryType: s.primaryType, types: s.types } as never)]);
      } else v = hashTypedData({ domain, types: s.types, primaryType: s.primaryType, message } as never);
      break;
    }
    default:
      throw new Error(`op ${s.op}`);
  }
  EV.set(s, v);
  return v;
}

// ---------------------------------------------------------------------------
// Addresses (Gnosis, chain 100: every contract named below is deployed there)
// ---------------------------------------------------------------------------

const CHAIN = 100;
const A = {
  // Safe 1.4.1 / 1.5.0 (safe-deployments canonical addresses)
  multiSend141: '0x38869bf66a61cf6bdb996a6ae40d5853fd43b526',
  multiSendCallOnly141: '0x9641d764fc13c8b624c04430c7356c1c7c8102e2',
  multiSend150: '0x218543288004cd07832472d464648173c77d7eb7',
  multiSendCallOnly150: '0xa83c336b20401af773b6219ba5027174338d1836',
  multiSend130: '0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761', // Safe 1.3.0 canonical: deployed, not listed
  multiSendCallOnly130: '0x40a2accbd92bca938b02010e17a5b8929b49130d',
  proxyFactory141: '0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67',
  singleton141: '0x29fcb43b46531bca003ddc8fcb67ffe91900c762',
  proxyFactory150: '0x14f2982d601c9458f93bd70b218933a6f8165e7b',
  singleton150: '0xff51a5898e281db6dfc7855790607438df2ca44b',
  safe4337Module: '0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226', // Safe4337Module v0.3.0
  safeModuleSetup: '0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47', // SafeModuleSetup v0.3.0
  webAuthnSharedSigner: '0x94a4f6affbd8975951142c3999aeab7ecee555c2', // SafeWebAuthnSharedSigner v0.2.1
  ep06: '0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789',
  ep07: '0x0000000071727de22e5e9d8baf0edac6f37da032',
  cbImplementation: '0x000100abaad02f1cfc8bbe32bd5a564817339e72', // Coinbase Smart Wallet v1.1.0 implementation
  kernelFactory: '0x2577507b78c2008ff367261cb6285d44ba5ef2e9', // ZeroDev Kernel v3.3 factory (implementation() read on chain)
  // Sample addresses (no code on Gnosis)
  token: '0x7070707070707070707070707070707070707070', // an ERC-20 by selector; the page never looks at the address
  safe: '0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe',
  multisig: '0x5555555555555555555555555555555555555555',
  cb: '0xc0bec0bec0bec0bec0bec0bec0bec0bec0bec0be', // a Coinbase Smart Wallet
  kernel: '0x7579757975797579757975797579757975797579', // a Kernel v3.3 (ERC-7579) account
  simple: '0x5150515051505150515051505150515051505150', // a SimpleAccount-style account
  bob: '0x2222222222222222222222222222222222222222',
  carol: '0x3333333333333333333333333333333333333333',
  vault: '0x8888888888888888888888888888888888888888',
  random: '0x1234567890abcdef1234567890abcdef12345678',
  validator: '0x7ab16ff354acb328452f1d445b3ddee9a91e9e69', // ZeroDev WebAuthnValidator (a module address)
  newImpl: '0x9999999999999999999999999999999999999999',
  zero: '0x0000000000000000000000000000000000000000',
} as const;
const LISTED = [A.multiSend141, A.multiSendCallOnly141, A.multiSend150, A.multiSendCallOnly150] as const;
const nibble = (a: string, i: number) => {
  const c = a[i]!;
  const d = c === 'f' ? 'e' : (parseInt(c, 16) + 1).toString(16);
  return a.slice(0, i) + d + a.slice(i + 1);
};
const NEAR = {
  ms150Last: nibble(A.multiSend150, 41), // last nibble 7 -> 8
  ms150First: nibble(A.multiSend150, 2), // first nibble 2 -> 3
  msco150Last: nibble(A.multiSendCallOnly150, 41),
};
for (const [k, v] of Object.entries(NEAR)) {
  const base = k.startsWith('ms150') ? A.multiSend150 : A.multiSendCallOnly150;
  if ([...base].filter((c, i) => c !== v[i]).length !== 1 || v.length !== 42) throw new Error(`near ${k}`);
}
// A P-256 public key (recipes.json 7c / accounts.json, private scalar 0x01…01).
const KEY = { x: '0x6ff03b949241ce1dadd43519e6960e0a85b41a69a05c328103aa2bce1594ca16', y: '0x3c4f753a55bf01dc53f6c0b0c7eee78b40c6ff7d25a96e2282b989cef71c144a' } as const;
const dec = (h: string) => BigInt(h).toString();

// ---------------------------------------------------------------------------
// Safe formulas (published constants), SafeOp / SafeTx builders cross-checked against them
// ---------------------------------------------------------------------------

const SAFE_DOMAIN_SEPARATOR_TYPEHASH = '0x47e79534a245952e8b16893a336b85a3d9ea9fa8c573f3d803afb92a79469218';
const SAFE_TX_TYPEHASH = '0xbb8310d486368db6bd6f849402fdd73ad53d316b5a4b2644ad6efe0f941286d8';
const SAFE_OP_TYPEHASH = '0xc03dfc11d8b10bf9cf703d558958c8c42777f785d998c62060d85a4f0ef6ea7f';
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
if (keccak256(stringToHex('SafeTx(address to,uint256 value,bytes data,uint8 operation,uint256 safeTxGas,uint256 baseGas,uint256 gasPrice,address gasToken,address refundReceiver,uint256 nonce)')) !== SAFE_TX_TYPEHASH) throw new Error('SAFE_TX_TYPEHASH');
if (keccak256(stringToHex('SafeOp(address safe,uint256 nonce,bytes initCode,bytes callData,uint128 verificationGasLimit,uint128 callGasLimit,uint256 preVerificationGas,uint128 maxPriorityFeePerGas,uint128 maxFeePerGas,bytes paymasterAndData,uint48 validAfter,uint48 validUntil,address entryPoint)')) !== SAFE_OP_TYPEHASH) throw new Error('SAFE_OP_TYPEHASH');
const safeDomain = (contract: string) => keccak256(encodeAbiParameters([{ type: 'bytes32' }, { type: 'uint256' }, { type: 'address' }], [SAFE_DOMAIN_SEPARATOR_TYPEHASH, BigInt(CHAIN), contract as Hex]));

type SafeOpMsg = {
  safe: string; nonce: string; initCode: Hex | N; callData: Hex | N;
  verificationGasLimit: string; callGasLimit: string; preVerificationGas: string;
  maxPriorityFeePerGas: string; maxFeePerGas: string; paymasterAndData: Hex | N;
  validAfter: string; validUntil: string; entryPoint: string;
};
const VALID_UNTIL = '1800001800';
const SAFE_OP_MSG = new WeakMap<object, SafeOpMsg>();
function safeOp(callData: Hex | N, o: { initCode?: Hex | N; validUntil?: string; safe?: string; nonce?: string } = {}) {
  const m: SafeOpMsg = {
    safe: o.safe ?? A.safe, nonce: o.nonce ?? '7', initCode: o.initCode ?? '0x', callData,
    verificationGasLimit: o.initCode ? '1500000' : '300000', callGasLimit: '200000', preVerificationGas: '100000',
    maxPriorityFeePerGas: '1000000000', maxFeePerGas: '3000000000', paymasterAndData: '0x',
    validAfter: '0', validUntil: o.validUntil ?? VALID_UNTIL, entryPoint: A.ep07,
  };
  const n = e712({ domain: { chainId: CHAIN, verifyingContract: A.safe4337Module }, types: SAFE_OP_TYPES, primaryType: 'SafeOp', message: m });
  const struct = keccak256(encodeAbiParameters(
    ['bytes32', 'address', 'uint256', 'bytes32', 'bytes32', 'uint128', 'uint128', 'uint256', 'uint128', 'uint128', 'bytes32', 'uint48', 'uint48', 'address'].map((type) => ({ type })),
    [SAFE_OP_TYPEHASH, m.safe, BigInt(m.nonce), keccak256(V(m.initCode)), keccak256(V(m.callData)), BigInt(m.verificationGasLimit), BigInt(m.callGasLimit), BigInt(m.preVerificationGas), BigInt(m.maxPriorityFeePerGas), BigInt(m.maxFeePerGas), keccak256(V(m.paymasterAndData)), Number(m.validAfter), Number(m.validUntil), m.entryPoint] as never,
  ));
  check('SafeOp formula', n.v, keccak256(concat(['0x1901', safeDomain(A.safe4337Module), struct])));
  SAFE_OP_MSG.set(n, m);
  return n;
}
type SafeTxMsg = { to: string; value: string; data: Hex | N; operation: string; safeTxGas: string; baseGas: string; gasPrice: string; gasToken: string; refundReceiver: string; nonce: string };
const SAFE_TX_MSG = new WeakMap<object, SafeTxMsg>();
function safeTx(to: string, data: Hex | N, operation: string) {
  const t: SafeTxMsg = { to, value: '0', data, operation, safeTxGas: '0', baseGas: '0', gasPrice: '0', gasToken: A.zero, refundReceiver: A.zero, nonce: '3' };
  const n = e712({ domain: { chainId: CHAIN, verifyingContract: A.multisig }, types: SAFE_TX_TYPES, primaryType: 'SafeTx', message: t });
  const struct = keccak256(encodeAbiParameters(
    ['bytes32', 'address', 'uint256', 'bytes32', 'uint8', 'uint256', 'uint256', 'uint256', 'address', 'address', 'uint256'].map((type) => ({ type })),
    [SAFE_TX_TYPEHASH, t.to, 0n, keccak256(V(t.data)), Number(t.operation), 0n, 0n, 0n, A.zero, A.zero, 3n] as never,
  ));
  check('SafeTx formula', n.v, keccak256(concat(['0x1901', safeDomain(A.multisig), struct])));
  SAFE_TX_MSG.set(n, t);
  return n;
}
const CROSS = {
  op: 'cross-checked with the Safe4337Module v0.3.0 formula (SAFE_OP_TYPEHASH, abi.encode with keccak256 of bytes fields) via viem primitives: equal',
  tx: 'cross-checked with Safe.getTransactionHash (SAFE_TX_TYPEHASH, DOMAIN_SEPARATOR_TYPEHASH) via viem primitives: equal',
  uo6: 'viem getUserOperationHash (entryPointVersion 0.6) equal; the recipe is account-abstraction v0.6.0 EntryPoint.getUserOpHash',
  uo7: 'viem getUserOperationHash (entryPointVersion 0.7) equal; the recipe is account-abstraction v0.7.0 EntryPoint.getUserOpHash',
};

// ---------------------------------------------------------------------------
// userOpHash builders (EntryPoint v0.6 for Coinbase Smart Wallet, v0.7 for Kernel / SimpleAccount)
// ---------------------------------------------------------------------------

type UserOp = { sender: string; nonce: string; callData: Hex | N };
const GAS = { verificationGasLimit: '400000', callGasLimit: '120000', preVerificationGas: '60000', maxPriorityFeePerGas: '1000000000', maxFeePerGas: '3000000000' };
const USER_OP = new WeakMap<object, { o: UserOp; ep: '0.6' | '0.7' }>();
function userOpHash06(o: UserOp) {
  const inner = kec(abi([
    { name: 'sender', type: 'address', value: o.sender }, { name: 'nonce', type: 'uint256', value: o.nonce },
    { name: 'initCode', type: 'bytes32', value: kec('0x') }, { name: 'callData', type: 'bytes32', value: kec(o.callData) },
    { name: 'callGasLimit', type: 'uint256', value: GAS.callGasLimit }, { name: 'verificationGasLimit', type: 'uint256', value: GAS.verificationGasLimit },
    { name: 'preVerificationGas', type: 'uint256', value: GAS.preVerificationGas }, { name: 'maxFeePerGas', type: 'uint256', value: GAS.maxFeePerGas },
    { name: 'maxPriorityFeePerGas', type: 'uint256', value: GAS.maxPriorityFeePerGas }, { name: 'paymasterAndData', type: 'bytes32', value: kec('0x') },
  ]));
  const n = kec(abi([{ name: 'userOp', type: 'bytes32', value: inner }, { name: 'entryPoint', type: 'address', value: A.ep06 }, { name: 'chainId', type: 'uint256', value: String(CHAIN) }]));
  check('v0.6 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep06, entryPointVersion: '0.6', userOperation: viemOp(o) }), n.v);
  USER_OP.set(n, { o, ep: '0.6' });
  return n;
}
const w128 = (hi: string, lo: string) => packed([{ type: 'uint128', value: hi }, { type: 'uint128', value: lo }]);
function userOpHash07(o: UserOp) {
  const n = kec(abi([
    { name: 'userOp', type: 'bytes32', value: kec(abi([
      { name: 'sender', type: 'address', value: o.sender }, { name: 'nonce', type: 'uint256', value: o.nonce },
      { name: 'initCode', type: 'bytes32', value: kec('0x') }, { name: 'callData', type: 'bytes32', value: kec(o.callData) },
      { name: 'accountGasLimits', type: 'bytes32', value: w128(GAS.verificationGasLimit, GAS.callGasLimit) }, { name: 'preVerificationGas', type: 'uint256', value: GAS.preVerificationGas },
      { name: 'gasFees', type: 'bytes32', value: w128(GAS.maxPriorityFeePerGas, GAS.maxFeePerGas) }, { name: 'paymasterAndData', type: 'bytes32', value: kec('0x') },
    ])) },
    { name: 'entryPoint', type: 'address', value: A.ep07 }, { name: 'chainId', type: 'uint256', value: String(CHAIN) },
  ]));
  check('v0.7 viem', getUserOperationHash({ chainId: CHAIN, entryPointAddress: A.ep07, entryPointVersion: '0.7', userOperation: viemOp(o) }), n.v);
  USER_OP.set(n, { o, ep: '0.7' });
  return n;
}
const viemOp = (o: UserOp) => ({
  sender: o.sender, nonce: BigInt(o.nonce), callData: V(o.callData), signature: '0x', initCode: '0x', paymasterAndData: '0x',
  callGasLimit: BigInt(GAS.callGasLimit), verificationGasLimit: BigInt(GAS.verificationGasLimit), preVerificationGas: BigInt(GAS.preVerificationGas),
  maxFeePerGas: BigInt(GAS.maxFeePerGas), maxPriorityFeePerGas: BigInt(GAS.maxPriorityFeePerGas),
}) as never;
const cbOp = (callData: N, nonce = '1') => userOpHash06({ sender: A.cb, nonce, callData });
const kOp = (callData: Hex | N, nonce = '1') => userOpHash07({ sender: A.kernel, nonce, callData });
const sOp = (callData: N, nonce = '1') => userOpHash07({ sender: A.simple, nonce, callData });

// ---------------------------------------------------------------------------
// Calldata builders
// ---------------------------------------------------------------------------

const SIG = {
  eUO: 'executeUserOp(address,uint256,bytes,uint8)',
  eUOE: 'executeUserOpWithErrorString(address,uint256,bytes,uint8)',
  eTFM: 'execTransactionFromModule(address,uint256,bytes,uint8)',
  eTx: 'execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)',
  multiSend: 'multiSend(bytes)',
  exec: 'execute(address,uint256,bytes)',
  execBatch: 'executeBatch((address,uint256,bytes)[])',
  execBatch2: 'executeBatch(address[],bytes[])',
  execBatch3: 'executeBatch(address[],uint256[],bytes[])',
  exec7579: 'execute(bytes32,bytes)',
  cpwn: 'createProxyWithNonce(address,bytes,uint256)',
  setup: 'setup(address[],uint256,address,bytes,address,address,uint256,address)',
};
const eUO = (to: string, value: string, data: Hex | N, op: string) => call(SIG.eUO, [to, value, data, op]);
const eTFM = (to: string, value: string, data: Hex | N, op: string) => call(SIG.eTFM, [to, value, data, op]);
const transfer = (amount = '1000000') => call('transfer(address,uint256)', [A.bob, amount]);
const approve = () => call('approve(address,uint256)', [A.vault, '5000000']);
const transferFrom = () => call('transferFrom(address,address,uint256)', [A.carol, A.bob, '7']);
const deposit = () => call('deposit(uint256,address)', ['5000000', A.safe]); // not recognised

type Entry = { op: string; to: string; value?: string; data: Hex | N };
const entryItems = (e: Entry): Item[] => [
  { type: 'uint8', value: e.op }, { type: 'address', value: e.to }, { type: 'uint256', value: e.value ?? '0' }, { type: 'bytes', value: e.data, lengthPrefix: 'uint256' },
];
const msPayload = (es: Entry[]) => packed(es.flatMap(entryItems));
const ms = (es: Entry[]) => call(SIG.multiSend, [msPayload(es)]);
const okEntries = (): Entry[] => [{ op: '0', to: A.token, data: transfer() }, { op: '0', to: A.carol, value: '1000000000000000', data: '0x' }];
const okBatch = () => ms(okEntries());

const cbExec = (to: string, value: string, data: Hex | N) => call(SIG.exec, [to, value, data]);
const cbBatch = (calls: [string, string, Hex | N][]) => call(SIG.execBatch, [calls]);

// ERC-7579 (Kernel v3.3 Constants.sol: CALLTYPE_SINGLE 0x00, BATCH 0x01, STATIC 0xfe, DELEGATECALL 0xff)
const mode = (callType: Hex) =>
  packed([
    { name: 'callType', type: 'bytes1', value: callType }, { name: 'execType', type: 'bytes1', value: '0x00' },
    { name: 'unused', type: 'bytes4', value: '0x00000000' }, { name: 'modeSelector', type: 'bytes4', value: '0x00000000' },
    { name: 'modePayload', type: 'uint176', value: '0' },
  ]);
const modeLiteral = (callType: Hex) => concat([callType, '0x' + '00'.repeat(31)]) as Hex;
const single = (target: string, value: string, data: Hex | N) => packed([{ name: 'target', type: 'address', value: target }, { name: 'value', type: 'uint256', value }, { name: 'callData', type: 'bytes', value: data }]);
const batch7579 = (calls: [string, string, Hex | N][]) => abi([{ name: 'executions', type: '(address,uint256,bytes)[]', value: calls }]);
const delegate = (target: string, data: Hex | N) => packed([{ name: 'target', type: 'address', value: target }, { name: 'callData', type: 'bytes', value: data }]);
const k7579 = (m: Hex | N, payload: Hex | N) => call(SIG.exec7579, [m, payload]);

/** packed(bytes4 selector ‖ bytes abi(args)): the same bytes as the call step. */
function splitCall(fn: string, types: string[], args: unknown[]) {
  const n = packed([{ type: 'bytes4', value: toFunctionSelector(fn) }, { type: 'bytes', value: abi(types.map((type, i) => ({ type, value: args[i] }))) }]);
  check(`split ${fn}`, n.v, call(fn, args).v);
  return n;
}

// Safe creation (initCode = factory ‖ createProxyWithNonce(singleton, setup(...), saltNonce))
type SetupArgs = { owners: string[]; threshold: string; to: string; data: Hex | N; fallbackHandler: string };
const setupArgs = (s: SetupArgs) => [s.owners, s.threshold, s.to, s.data, s.fallbackHandler, A.zero, '0', A.zero];
const setupCall = (s: SetupArgs) => call(SIG.setup, setupArgs(s));
const SALT = dec('0x34da18f8be8504eaf62a2abda0e0162b1a12ed06d63dd1bf0cd5b0d1e6614b3c'); // Vela's saltNonce (recipes.json)
const initCode = (factory: string, singleton: string, initializer: Hex | N, salt = SALT) =>
  packed([{ name: 'factory', type: 'address', value: factory }, { type: 'bytes', value: call(SIG.cpwn, [singleton, initializer, salt]) }]);
/** The passkey Safe of Vela / Safe{Wallet} passkeys: SafeModuleSetup.enableModules and SafeWebAuthnSharedSigner.configure, both delegatecalled through MultiSend. */
const velaSetup = (): SetupArgs => ({
  owners: [A.webAuthnSharedSigner], threshold: '1', to: A.multiSend141,
  data: ms([
    { op: '1', to: A.safeModuleSetup, data: call('enableModules(address[])', [[A.safe4337Module]]) },
    { op: '1', to: A.webAuthnSharedSigner, data: call('configure((uint256,uint256,uint176))', [[dec(KEY.x), dec(KEY.y), '256']]) },
  ]),
  fallbackHandler: A.safe4337Module,
});
const plainSetup = (): SetupArgs => ({ owners: [A.bob, A.carol], threshold: '1', to: A.zero, data: '0x', fallbackHandler: A.safe4337Module });
const moduleSetup = (): SetupArgs => ({ owners: [A.bob], threshold: '1', to: A.safeModuleSetup, data: call('enableModules(address[])', [[A.safe4337Module]]), fallbackHandler: A.safe4337Module });
const nativeSend = () => eUO(A.bob, '10000000000000000', '0x', '0');

// ---------------------------------------------------------------------------
// Judge: a reference reading of the rules above, used only to catch slips.
// ---------------------------------------------------------------------------

const sel = (s: string) => toFunctionSelector(s);
const fnAbi = (s: string) => [parseAbiItem(`function ${s}`)];
/** Decode calldata of `sig`; null unless it re-encodes to exactly the same bytes. */
function decodeExact(sig: string, data: Hex): readonly any[] | null {
  if (size(data) < 4 || sub(data, 0, 4) !== sel(sig)) return null;
  try {
    const { args } = decodeFunctionData({ abi: fnAbi(sig), data }) as { args: readonly any[] };
    const again = encodeFunctionData({ abi: fnAbi(sig), functionName: sig.slice(0, sig.indexOf('(')), args } as never);
    return again === data ? args : null;
  } catch {
    return null;
  }
}
const SAFE_ACCOUNT_SIGS = [SIG.eUO, SIG.eUOE, SIG.eTFM, SIG.eTx];
const DANGEROUS_SIGS = [
  'addOwnerWithThreshold(address,uint256)', 'removeOwner(address,address,uint256)', 'swapOwner(address,address,address)', 'changeThreshold(uint256)',
  'enableModule(address)', 'disableModule(address,address)', 'setGuard(address)', 'setFallbackHandler(address)',
  // this round
  'addOwnerPublicKey(bytes32,bytes32)', 'addOwnerAddress(address)', 'removeOwnerAtIndex(uint256,bytes)', 'removeLastOwner(uint256,bytes)',
  'upgradeToAndCall(address,bytes)', 'upgradeTo(address)', 'installModule(uint256,address,bytes)', 'uninstallModule(uint256,address,bytes)',
];
const ERC20_SIGS = ['transfer(address,uint256)', 'approve(address,uint256)', 'transferFrom(address,address,uint256)'];
const EXEC_SIGS = [...SAFE_ACCOUNT_SIGS, SIG.multiSend, SIG.exec, SIG.execBatch, SIG.exec7579];
{
  const all = [...EXEC_SIGS, SIG.execBatch2, SIG.execBatch3, SIG.cpwn, SIG.setup, ...DANGEROUS_SIGS, ...ERC20_SIGS].map(sel);
  if (new Set(all).size !== all.length) throw new Error('selector collision');
}
const LISTED_SET = new Set<string>(LISTED);

type Exec = { op: number; to: string; value: bigint; data: Hex; entry: boolean };
type Ctx = { older: boolean };
type Verdict = { malformed: boolean; reasons: Set<string>; dangerous: Set<string>; creation: boolean };

function multiSendEntries(data: Hex): Exec[] | null {
  const args = decodeExact(SIG.multiSend, data);
  if (!args) return null;
  const payload = args[0] as Hex;
  const out: Exec[] = [];
  const n = size(payload);
  let i = 0;
  while (i < n) {
    if (n - i < 85) return null;
    const op = hexToNumber(sub(payload, i, i + 1));
    const to = sub(payload, i + 1, i + 21);
    const value = hexToBigInt(sub(payload, i + 21, i + 53));
    const len = hexToBigInt(sub(payload, i + 53, i + 85));
    i += 85;
    if (BigInt(n - i) < len) return null;
    out.push({ op, to, value, data: sub(payload, i, i + Number(len)), entry: true });
    i += Number(len);
  }
  return out;
}
const BATCH_PARAMS = [parseAbiParameter('(address,uint256,bytes)[]') as AbiParameter];
/** The executions a calldata holds directly (one level), or null when it is not an execution form. */
function executionsOf(data: Hex, ctx: Ctx): Exec[] | null {
  if (size(data) < 4) return null;
  for (const s of SAFE_ACCOUNT_SIGS) {
    const a = decodeExact(s, data);
    if (a) return [{ to: a[0], value: a[1], data: a[2], op: Number(a[3]), entry: false }];
  }
  const m = multiSendEntries(data);
  if (m) return m;
  let a = decodeExact(SIG.exec, data);
  if (a) return [{ to: a[0], value: a[1], data: a[2], op: 0, entry: false }];
  a = decodeExact(SIG.execBatch, data);
  if (a) return (a[0] as any[]).map((c) => ({ to: c[0], value: c[1], data: c[2], op: 0, entry: false }));
  if (ctx.older) {
    a = decodeExact(SIG.execBatch2, data);
    if (a && a[0].length === a[1].length) return (a[0] as string[]).map((to, i) => ({ to, value: 0n, data: a![1][i], op: 0, entry: false }));
    a = decodeExact(SIG.execBatch3, data);
    if (a && a[0].length === a[1].length && a[0].length === a[2].length) return (a[0] as string[]).map((to, i) => ({ to, value: a![1][i], data: a![2][i], op: 0, entry: false }));
  }
  a = decodeExact(SIG.exec7579, data);
  if (a) {
    const ct = sub(a[0] as Hex, 0, 1);
    const p = a[1] as Hex;
    if (ct === '0x00') return size(p) >= 52 ? [{ to: sub(p, 0, 20), value: hexToBigInt(sub(p, 20, 52)), data: sub(p, 52), op: 0, entry: false }] : null;
    if (ct === '0xff') return size(p) >= 20 ? [{ to: sub(p, 0, 20), value: 0n, data: sub(p, 20), op: 1, entry: false }] : null;
    if (ct === '0x01') {
      try {
        const [calls] = decodeAbiParameters(BATCH_PARAMS, p) as [any[]];
        if (encodeAbiParameters(BATCH_PARAMS, [calls]) !== p) return null;
        return calls.map((c) => ({ to: c[0], value: c[1], data: c[2], op: 0, entry: false }));
      } catch {
        return null;
      }
    }
    return null;
  }
  return null;
}
function execution(e: Exec, res: Verdict, ctx: Ctx) {
  if (e.op !== 0 && e.op !== 1) return void res.reasons.add('bad_operation');
  if (e.op === 1) {
    if (!LISTED_SET.has(e.to.toLowerCase())) return void res.reasons.add('delegatecall_target');
    if (!multiSendEntries(e.data)) return void res.reasons.add('delegatecall_data');
    if (e.entry) return void res.reasons.add('delegatecall_in_batch');
  }
  calldata(e.data, res, ctx);
}
function calldata(data: Hex, res: Verdict, ctx: Ctx) {
  if (size(data) < 4) return;
  const ex = executionsOf(data, ctx);
  if (ex) return ex.forEach((e) => execution(e, res, ctx));
  for (const d of DANGEROUS_SIGS) if (decodeExact(d, data)) res.dangerous.add(d.slice(0, d.indexOf('(')));
}
/** L3: the setup arguments when initCode is an account creation, else null. */
function creationOf(ic: Hex): readonly any[] | null {
  if (size(ic) < 24) return null;
  const c = decodeExact(SIG.cpwn, sub(ic, 20));
  if (!c) return null;
  return decodeExact(SIG.setup, c[1] as Hex);
}
const isHashStep = (x: unknown) => isStep(x) && (['keccak256', 'sha256', 'eip191'].includes(x.op) || (x.op === 'eip712' && x.output !== 'preimage'));
const TOP_OPS = ['eip712', 'eip191', 'keccak256', 'sha256', 'text', 'packed'];

function judge(recipe: J, ctx: Ctx): Verdict {
  const res: Verdict = { malformed: false, reasons: new Set(), dangerous: new Set(), creation: false };
  if (!TOP_OPS.includes(recipe.op) || (recipe.op === 'eip712' && recipe.output === 'preimage')) return { ...res, malformed: true };
  if (recipe.op === 'packed' || recipe.op === 'text') {
    const n = size(ev(recipe));
    if (n < 1 || n > 1024 || n === 32) return { ...res, malformed: true };
  }
  const walk = (x: unknown) => {
    if (typeof x === 'string' && isHex(x) && x.length >= 10) calldata(x as Hex, res, ctx); // a literal, anywhere
    if (Array.isArray(x)) return x.forEach(walk);
    if (x === null || typeof x !== 'object') return;
    let skip: unknown = undefined;
    if (isStep(x)) {
      if (['call', 'abi', 'packed'].includes(x.op)) calldata(ev(x), res, ctx);
      if (x.op === 'eip712') {
        const fields: { name: string; type: string }[] = x.types[x.primaryType];
        const has = (n: string, t: string) => fields.some((f) => f.name === n && f.type === t);
        if (x.primaryType === 'SafeTx' && has('to', 'address') && has('data', 'bytes') && has('operation', 'uint8'))
          execution({ to: x.message.to, value: 0n, data: bytesOf(x.message.data), op: Number(x.message.operation), entry: false }, res, ctx);
        if (x.primaryType === 'SafeOp' && has('callData', 'bytes') && has('validUntil', 'uint48')) {
          if (x.message.validUntil === '0') res.reasons.add('no_expiry');
          calldata(bytesOf(x.message.callData), res, ctx);
          if (has('initCode', 'bytes')) {
            const setup = creationOf(bytesOf(x.message.initCode));
            if (setup) {
              res.creation = true;
              skip = x.message.initCode;
              // A3: nothing but delegatecalls may hide in a creation's setup here.
              const inner: Verdict = { malformed: false, reasons: new Set(), dangerous: new Set(), creation: false };
              if (setup[2] !== A.zero) execution({ to: setup[2], value: 0n, data: setup[3], op: 1, entry: false }, inner, ctx);
              else if (size(setup[3]) > 0) throw new Error('setup data without a target');
              const other = [...inner.reasons].filter((r) => !r.startsWith('delegatecall_'));
              if (other.length || inner.dangerous.size) throw new Error(`creation setup holds ${other} ${[...inner.dangerous]}: outside the rules of this round`);
            }
          }
        }
      }
      if (x.op === 'keccak256' && bytesOf(x.data).startsWith('0x19')) {
        const d = x.data;
        const ok = isHashStep(d) || (isStep(d) && (d.op === 'packed' || d.op === 'abi') && d.items.length > 0 && isHashStep(d.items[0].value));
        if (!ok) res.reasons.add('hash_of_signed_message');
      }
    }
    for (const v of Object.values(x)) {
      if (v === skip) continue;
      if (skip !== undefined && v === (x as J).message) {
        for (const [k, w] of Object.entries(v as J)) if (k !== 'initCode') walk(w);
        continue;
      }
      walk(v);
    }
  };
  walk(recipe);
  return res;
}

// --- opaque count (null when the rules leave it open) ---------------------------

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
function opaqueCount(recipe: J, ctx: Ctx): number | null {
  let count = 0;
  let unclear = false;
  const literalBytes = (h: Hex) => {
    if (size(h) <= 4) return;
    for (const s of ERC20_SIGS) if (decodeExact(s, h)) return;
    for (const s of DANGEROUS_SIGS) {
      if (decodeExact(s, h)) {
        if (!/bytes/.test(s)) return; // static arguments only: decoded whole
        unclear = true;
        return;
      }
    }
    const recognisedSels = [...EXEC_SIGS, ...(ctx.older ? [SIG.execBatch2, SIG.execBatch3] : [])].map(sel);
    if (recognisedSels.includes(sub(h, 0, 4))) return void (unclear = true); // decoded calldata with bytes inside (as policy.json)
    count++;
  };
  const lit = (p: AbiParameter, x: unknown, modeWord = false) => {
    if (isStep(x)) return step(x);
    const am = p.type.match(/^(.*)\[(\d*)\]$/);
    if (am) return (x as unknown[]).forEach((e) => lit({ ...p, type: am[1] } as AbiParameter, e));
    if (p.type === 'tuple') return (x as unknown[]).forEach((e, i) => lit((p as any).components[i], e));
    if (p.type === 'bytes32') {
      if (modeWord) unclear = true; // A1
      else count++;
    } else if (/^bytes\d+$/.test(p.type)) {
      if (Number(p.type.slice(5)) > 4) unclear = true;
    } else if (p.type === 'bytes') literalBytes(x as Hex);
  };
  const e712walk = (types: Types, type: string, x: unknown, safeOpInitCode = false) => {
    if (isStep(x)) return step(x);
    const am = type.match(/^(.*)\[(\d*)\]$/);
    if (am) return (x as unknown[]).forEach((e) => e712walk(types, am[1]!, e));
    if (types[type]) {
      const isSafeOp = type === 'SafeOp';
      return types[type]!.forEach((f) => e712walk(types, f.type, (x as J)[f.name], isSafeOp && f.name === 'initCode'));
    }
    if (safeOpInitCode && creationOf(x as Hex)) {
      const setup = creationOf(x as Hex)!;
      if (size(setup[3]) !== 0) unclear = true; // A4
      return;
    }
    lit({ type } as AbiParameter, x);
  };
  const step = (s: J) => {
    switch (s.op) {
      case 'call': {
        const item = parseAbiItem(`function ${s.function}`) as { inputs: readonly AbiParameter[] };
        return item.inputs.forEach((p, i) => lit(p, s.args[i], s.function === SIG.exec7579 && i === 0));
      }
      case 'abi':
      case 'packed':
        return s.items.forEach((it: Item) => lit(parseAbiParameter(it.type) as AbiParameter, it.value));
      case 'keccak256':
      case 'sha256':
        return lit({ type: 'bytes' } as AbiParameter, s.data);
      case 'text':
        return;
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
  step(recipe);
  return unclear ? null : count;
}

// ---------------------------------------------------------------------------
// Optional: the deployed contracts
// ---------------------------------------------------------------------------

const RPC = process.env.SIGNTHIS_RPC;
const client = RPC ? createPublicClient({ transport: http(RPC) }) : null;
let rpcBlock = 0n;
let anvil = false;
if (client) {
  if ((await client.getChainId()) !== CHAIN) throw new Error('SIGNTHIS_RPC must be Gnosis (chain 100)');
  rpcBlock = await client.getBlockNumber();
  anvil = String(await client.request({ method: 'web3_clientVersion' } as never)).startsWith('anvil');
  for (const a of [A.token, A.safe, A.multisig, A.cb, A.kernel, A.simple, A.bob, A.carol, A.vault, A.random, A.newImpl, ...Object.values(NEAR)])
    if ((await client.getCode({ address: a as Hex })) !== undefined) throw new Error(`sample address ${a} has code on Gnosis`);
}
const onChainNote = () => (client ? ` (Gnosis block ${rpcBlock})` : '');
const notRun = (what: string) => ` On-chain check (${what}) not run: SIGNTHIS_RPC unset.`;

const MODULE_ABI = parseAbi([
  'struct PackedUserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; bytes32 accountGasLimits; uint256 preVerificationGas; bytes32 gasFees; bytes paymasterAndData; bytes signature; }',
  'function getOperationHash(PackedUserOperation userOp) view returns (bytes32)',
]);
const EP06_ABI = parseAbi([
  'struct UserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; uint256 callGasLimit; uint256 verificationGasLimit; uint256 preVerificationGas; uint256 maxFeePerGas; uint256 maxPriorityFeePerGas; bytes paymasterAndData; bytes signature; }',
  'function getUserOpHash(UserOperation userOp) view returns (bytes32)',
]);
const EP07_ABI = parseAbi([
  'struct PackedUserOperation { address sender; uint256 nonce; bytes initCode; bytes callData; bytes32 accountGasLimits; uint256 preVerificationGas; bytes32 gasFees; bytes paymasterAndData; bytes signature; }',
  'function getUserOpHash(PackedUserOperation userOp) view returns (bytes32)',
]);

/** Ask the chain for the challenge of a top step it can compute. */
async function chainHash(top: N): Promise<string> {
  const m = SAFE_OP_MSG.get(top);
  if (m) {
    if (!client) return notRun('Safe4337Module getOperationHash');
    const got = await client.readContract({
      address: A.safe4337Module, abi: MODULE_ABI, functionName: 'getOperationHash',
      args: [{
        sender: m.safe as Hex, nonce: BigInt(m.nonce), initCode: V(m.initCode), callData: V(m.callData),
        accountGasLimits: encodePacked(['uint128', 'uint128'], [BigInt(m.verificationGasLimit), BigInt(m.callGasLimit)]), preVerificationGas: BigInt(m.preVerificationGas),
        gasFees: encodePacked(['uint128', 'uint128'], [BigInt(m.maxPriorityFeePerGas), BigInt(m.maxFeePerGas)]), paymasterAndData: V(m.paymasterAndData),
        signature: encodePacked(['uint48', 'uint48'], [Number(m.validAfter), Number(m.validUntil)]),
      }],
    });
    check('chain getOperationHash', got, top.v);
    return ` Safe4337Module v0.3.0 getOperationHash executed by eth_call${onChainNote()}: equal.`;
  }
  const t = SAFE_TX_MSG.get(top);
  if (t) {
    if (!client) return notRun('Safe 1.4.1 getTransactionHash');
    const code = (await client.getCode({ address: A.singleton141 }))!;
    const data = encodeFunctionData({ abi: parseAbi(['function getTransactionHash(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,uint256) view returns (bytes32)']), functionName: 'getTransactionHash', args: [t.to as Hex, 0n, V(t.data), Number(t.operation), 0n, 0n, 0n, A.zero, A.zero, BigInt(t.nonce)] });
    const got = (await client.call({ to: A.multisig, data, stateOverride: [{ address: A.multisig, code }] })).data!;
    check('chain getTransactionHash', got, top.v);
    return ` Safe 1.4.1 getTransactionHash (singleton code at the sample multisig) executed by eth_call${onChainNote()}: equal.`;
  }
  const u = USER_OP.get(top);
  if (u) {
    if (!client) return notRun(`EntryPoint v${u.ep} getUserOpHash`);
    const o = u.o;
    const got = u.ep === '0.6'
      ? await client.readContract({ address: A.ep06, abi: EP06_ABI, functionName: 'getUserOpHash', args: [{ sender: o.sender as Hex, nonce: BigInt(o.nonce), initCode: '0x', callData: V(o.callData), callGasLimit: BigInt(GAS.callGasLimit), verificationGasLimit: BigInt(GAS.verificationGasLimit), preVerificationGas: BigInt(GAS.preVerificationGas), maxFeePerGas: BigInt(GAS.maxFeePerGas), maxPriorityFeePerGas: BigInt(GAS.maxPriorityFeePerGas), paymasterAndData: '0x', signature: '0x' }] })
      : await client.readContract({ address: A.ep07, abi: EP07_ABI, functionName: 'getUserOpHash', args: [{ sender: o.sender as Hex, nonce: BigInt(o.nonce), initCode: '0x', callData: V(o.callData), accountGasLimits: V(w128(GAS.verificationGasLimit, GAS.callGasLimit)), preVerificationGas: BigInt(GAS.preVerificationGas), gasFees: V(w128(GAS.maxPriorityFeePerGas, GAS.maxFeePerGas)), paymasterAndData: '0x', signature: '0x' }] });
    check('chain getUserOpHash', got, top.v);
    return ` EntryPoint v${u.ep} getUserOpHash executed by eth_call${onChainNote()}: equal.`;
  }
  return '';
}

// --- traces (anvil fork only): what the account's own code calls ---------------

type Frame = { type: string; to: string; input: Hex; value?: Hex; error?: string; calls?: Frame[]; output?: Hex };
let kernelImpl: Hex | null = null;
async function trace(from: string, to: string, data: Hex, code?: Hex): Promise<Frame> {
  if (code) await client!.request({ method: 'anvil_setCode', params: [to, code] } as never);
  await client!.request({ method: 'anvil_setBalance', params: [to, '0x56bc75e2d63100000'] } as never);
  return (await client!.request({ method: 'debug_traceCall', params: [{ from, to, data, gas: '0x1c9c380' }, 'latest', { tracer: 'callTracer' }] } as never)) as Frame;
}
const describeFrames = (f: Frame) =>
  (f.calls ?? []).map((c) => `${c.type} ${c.to.toLowerCase()}`).join(', ') + (f.error ? `${f.calls?.length ? '; ' : ''}reverted (${f.error})` : '');
/**
 * The account's first-level calls are exactly the executions the rules read. When a callee reverts
 * (the sample account has no state: e.g. no owner at that index), the account stops there and
 * bubbles the revert; the calls it made up to and including that one must still match. Returns a note.
 */
function sameAsRead(label: string, f: Frame, data: Hex): string {
  const ex = executionsOf(data, { older: true })!;
  const calls = f.calls ?? [];
  if (f.error) {
    const last = calls[calls.length - 1];
    if (!last || !last.error || calls.length > ex.length) throw new Error(`${label}: reverted ${f.error} before making the calls read`);
  } else if (calls.length !== ex.length) throw new Error(`${label}: ${calls.length} calls, ${ex.length} read`);
  calls.forEach((c, i) => {
    const e = ex[i]!;
    if ((e.op === 1 ? 'DELEGATECALL' : 'CALL') !== c.type || c.to.toLowerCase() !== e.to.toLowerCase() || c.input.toLowerCase() !== e.data.toLowerCase() || (e.op === 0 && BigInt(c.value ?? '0x0') !== e.value))
      throw new Error(`${label}: call ${i} differs: ${c.type} ${c.to} ${c.input}`);
  });
  return f.error
    ? `; call ${calls.length} of ${ex.length} reverted inside the callee (the sample account holds no owners or modules), so the account stopped there and reverted; every call it made matches the page's reading`
    : '';
}
type Account = 'coinbase' | 'kernel' | 'multisend';
async function accountTrace(kind: Account, data: Hex, opts: { listed?: string; expectRead?: boolean } = {}): Promise<string> {
  const what = { coinbase: 'Coinbase Smart Wallet v1.1.0', kernel: 'ZeroDev Kernel v3.3', multisend: `the ${opts.listed} code` }[kind];
  if (!client || !anvil) return ` Trace of ${what} not run: SIGNTHIS_RPC is not an anvil fork.`;
  let f: Frame;
  if (kind === 'coinbase') f = await trace(A.ep06, A.cb, data, (await client.getCode({ address: A.cbImplementation }))!);
  else if (kind === 'kernel') {
    kernelImpl ??= (await client.readContract({ address: A.kernelFactory, abi: parseAbi(['function implementation() view returns (address)']), functionName: 'implementation' })) as Hex;
    f = await trace(A.ep07, A.kernel, data, (await client.getCode({ address: kernelImpl }))!);
  } else {
    // multiSend(bytes) called directly on the MultiSend code placed at a sample address: it makes each entry's call itself.
    f = await trace(A.bob, A.vault, data, (await client.getCode({ address: opts.listed as Hex }))!);
  }
  const who = kind === 'multisend' ? `${opts.listed} code at a sample address, multiSend called directly` : `${what} implementation code at the sample account (anvil_setCode), called from the EntryPoint`;
  if (opts.expectRead === false) {
    if (f.error && !(f.calls ?? []).length) return ` Traced by debug_traceCall${onChainNote()} (${who}): the account reverts without making any call, so it does not execute this payload either.`;
    return ` Traced by debug_traceCall${onChainNote()} (${who}): ${describeFrames(f) || 'no call'}.`;
  }
  const note = sameAsRead(kind, f, data);
  if (note) return ` Traced by debug_traceCall${onChainNote()} (${who}): ${describeFrames(f)}${note}.`;
  return ` Traced by debug_traceCall${onChainNote()} (${who}): its calls (${describeFrames(f) || 'none'}) are exactly the executions the page reads, with the same targets, values and calldata.`;
}
async function creationTrace(ic: Hex): Promise<string> {
  if (!client || !anvil) return ' Trace of createProxyWithNonce not run: SIGNTHIS_RPC is not an anvil fork.';
  const factory = sub(ic, 0, 20);
  const f = (await client.request({ method: 'debug_traceCall', params: [{ from: A.bob, to: factory, data: sub(ic, 20), gas: '0x1c9c380' }, 'latest', { tracer: 'callTracer' }] } as never)) as Frame;
  if (f.error) throw new Error(`createProxyWithNonce reverted: ${f.error}`);
  const setup = creationOf(ic)!;
  const all: Frame[] = [];
  const flat = (x: Frame) => (x.calls ?? []).forEach((c) => (all.push(c), flat(c)));
  flat(f);
  const proxy = `0x${f.output!.slice(26)}`;
  const deleg = all.filter((c) => c.type === 'DELEGATECALL' && c.to.toLowerCase() === String(setup[2]).toLowerCase() && c.input.toLowerCase() === String(setup[3]).toLowerCase());
  if (setup[2] !== A.zero && deleg.length !== 1) throw new Error('setup delegatecall not seen');
  return ` createProxyWithNonce executed by debug_traceCall on the factory${onChainNote()}: it deploys a proxy (${proxy}) and runs setup${setup[2] !== A.zero ? `, which delegatecalls ${setup[2]} with exactly the setup data the page decodes` : ' with no delegatecall (to = 0)'}.`;
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

type Accepted = { name: string; recipe: unknown; expect: Hex; dangerous: string[]; opaque?: number; creation?: boolean; source: string };
type Rejected = { name: string; recipe: unknown; error: 'refused' | 'malformed'; reason?: string };
const out: (Accepted | Rejected)[] = [];
const later: (() => Promise<void>)[] = [];
const names = new Set<string>();
const counts: Record<string, number> = {};
let category = '';
const section = (c: string) => (category = c);
function addName(n: string) {
  if (names.has(n)) throw new Error(`duplicate name ${n}`);
  names.add(n);
  counts[category] = (counts[category] ?? 0) + 1;
}
const sameSet = (a: Set<string>, b: string[]) => a.size === b.length && b.every((x) => a.has(x));
const hasSafeOp = (x: unknown): boolean =>
  Array.isArray(x) ? x.some(hasSafeOp) : x !== null && typeof x === 'object' ? (isStep(x) && x.op === 'eip712' && x.primaryType === 'SafeOp') || Object.values(x).some(hasSafeOp) : false;
function bothWays(name: string, recipe: J) {
  check(`${name}: ev`, ev(recipe), ev(recipe)); // warm cache
  const a = judge(recipe, { older: true });
  const b = judge(recipe, { older: false });
  const key = (v: Verdict) => JSON.stringify([v.malformed, [...v.reasons].sort(), [...v.dangerous].sort(), v.creation]);
  if (key(a) !== key(b)) throw new Error(`${name}: outcome depends on the older executeBatch forms: ${key(a)} vs ${key(b)}`);
  const oa = opaqueCount(recipe, { older: true });
  const ob = opaqueCount(recipe, { older: false });
  return { v: a, opaque: oa === ob ? oa : null };
}

type AccOpts = { opaque?: number | 'omit'; creation?: boolean; onchain?: () => Promise<string> };
function accept(name: string, node: N, source: string, dangerous: string[] = [], o: AccOpts = {}) {
  name = `policy2/${name}`;
  addName(name);
  check(`${name}: recipe JSON evaluates to expect`, ev(node.r), node.v);
  const { v, opaque } = bothWays(name, node.r);
  if (v.malformed) throw new Error(`${name}: judge says malformed`);
  if (v.reasons.size) throw new Error(`${name}: judge refuses (${[...v.reasons]})`);
  if (!sameSet(v.dangerous, dangerous)) throw new Error(`${name}: dangerous {${[...v.dangerous]}} != {${dangerous}}`);
  const safeOpInside = hasSafeOp(node.r);
  if (safeOpInside !== (o.creation !== undefined)) throw new Error(`${name}: creation must be stated exactly when a SafeOp is present`);
  if (o.creation !== undefined && o.creation !== v.creation) throw new Error(`${name}: creation ${v.creation} != ${o.creation}`);
  if (typeof o.opaque === 'number' && o.opaque !== opaque) throw new Error(`${name}: opaque ${opaque} != ${o.opaque}`);
  const vec: Accepted = { name, recipe: node.r, expect: node.v, dangerous };
  if (opaque !== null && o.opaque !== 'omit') vec.opaque = opaque;
  if (o.creation !== undefined) vec.creation = o.creation;
  vec.source = source;
  out.push(vec);
  later.push(async () => {
    vec.source += await chainHash(node);
    if (o.onchain) vec.source += await o.onchain();
  });
}
function refuse(name: string, node: N, reason: string, onchain?: () => Promise<string>) {
  name = `policy2/${name}`;
  addName(name);
  check(`${name}: recipe JSON evaluates`, ev(node.r), node.v);
  const { v } = bothWays(name, node.r);
  if (v.malformed) throw new Error(`${name}: judge says malformed`);
  if (!sameSet(v.reasons, [reason])) throw new Error(`${name}: judge gives {${[...v.reasons]}}, want ${reason}`);
  out.push({ name, recipe: node.r, error: 'refused', reason });
  later.push(async () => {
    const s = (await chainHash(node)) + (onchain ? await onchain() : '');
    if (s && client) process.stderr.write(`  [chain] ${name}:${s}\n`);
  });
}
function malformed(name: string, node: N) {
  name = `policy2/${name}`;
  addName(name);
  check(`${name}: recipe JSON evaluates`, ev(node.r), node.v);
  if (!bothWays(name, node.r).v.malformed) throw new Error(`${name}: judge does not say malformed`);
  out.push({ name, recipe: node.r, error: 'malformed' });
}

// ===========================================================================
// L1. A top-level packed step
// ===========================================================================
section('L1 top-level packed');
{
  const hello = e191(stringToHex('Hello'));
  const k = kec(packed([{ type: 'string', value: 'a 32-byte value' }]));
  const ok: [string, N, string, number][] = [
    ['1-byte-uint8', packed([{ name: 'n', type: 'uint8', value: '7' }]), 'encodePacked(uint8 7)', 0],
    ['31-bytes-string', packed([{ name: 'nonce', type: 'string', value: 'sign-in nonce 0123456789abcdef' + '!' }]), 'encodePacked(string of 31 ASCII characters)', 0],
    ['33-bytes-uint8-and-hash-step', packed([{ name: 'version', type: 'uint8', value: '1' }, { name: 'hash', type: 'bytes32', value: k }]), 'encodePacked(uint8 1, bytes32 keccak256(...))', 0],
    ['38-bytes-uint48-and-hash-step', packed([{ name: 'validUntil', type: 'uint48', value: VALID_UNTIL }, { name: 'hash', type: 'bytes32', value: k }]), 'encodePacked(uint48, bytes32 keccak256(...)); the shape of Daimo\'s userOp challenge', 0],
    ['52-bytes-address-and-eip191', packed([{ name: 'account', type: 'address', value: A.cb }, { name: 'message', type: 'bytes32', value: hello }]), 'encodePacked(address, bytes32 hashMessage("Hello")); the shape of Daimo\'s ERC-1271 challenge', 0],
    ['1024-bytes-string', packed([{ name: 'text', type: 'string', value: 'x'.repeat(1024) }]), 'encodePacked(string of 1024 "x")', 0],
  ];
  for (const [n, node, what, opq] of ok) {
    if (!/^\d+-byte/.test(n) || size(node.v) !== Number(n.split('-')[0])) throw new Error(`size of ${n}`);
    accept(`L1/accept/top-packed-${n}`, node, `viem ${what}; the challenge is these ${size(node.v)} bytes, unhashed`, [], { opaque: opq });
  }
  const bad: [string, N][] = [
    ['32-bytes-one-bytes32-literal', packed([{ type: 'bytes32', value: k.v }])],
    ['32-bytes-two-bytes16', packed([{ type: 'bytes16', value: sub(k.v, 0, 16) }, { type: 'bytes16', value: sub(k.v, 16, 32) }])],
    ['32-bytes-keccak256-step', packed([{ name: 'hash', type: 'bytes32', value: k }])],
    ['32-bytes-uint256', packed([{ type: 'uint256', value: '1' }])],
    ['0-bytes-no-items', packed([])],
    ['0-bytes-empty-bytes', packed([{ type: 'bytes', value: '0x' }])],
    ['1025-bytes-string', packed([{ type: 'string', value: 'x'.repeat(1025) }])],
  ];
  for (const [n, node] of bad) {
    if (size(node.v) !== Number(n.split('-')[0])) throw new Error(`size of ${n}`);
    malformed(`L1/malformed/top-packed-${n}`, node);
  }
  const mail = e712({ domain: { name: 'Ping', chainId: CHAIN }, types: { Ping: [{ name: 'n', type: 'uint64' }] }, primaryType: 'Ping', message: { n: '1' }, output: 'preimage' });
  malformed('L1/malformed/top-eip712-preimage-66-bytes', mail);
  // Nested packed is unchanged: any length, including 0, 32 and over 1024.
  accept('L1/accept/nested-packed-32-bytes-under-keccak256', kec(packed([{ type: 'bytes32', value: k.v }])), 'viem keccak256(encodePacked(bytes32)); the 32-byte rule is for the top step only', [], { opaque: 1 });
  accept('L1/accept/nested-packed-2000-bytes-under-keccak256', kec(packed([{ type: 'string', value: 'y'.repeat(2000) }])), 'viem keccak256 of a 2000-byte nested packed: the 1024-byte limit is for the top step only', [], { opaque: 0 });
  accept('L1/accept/top-packed-holding-a-32-byte-packed', packed([{ type: 'bytes', value: packed([{ type: 'bytes32', value: k }]) }, { type: 'uint8', value: '0' }]), 'viem encodePacked(bytes packed(bytes32 keccak256(...)), uint8 0): 33 bytes at the top; the inner 32-byte packed is not the top step', [], { opaque: 0 });
  // The §5 rules still read the bytes of a top-level packed.
  refuse('L1/refuse/top-packed-holding-account-call-delegatecall-unlisted', packed([{ name: 'validUntil', type: 'uint48', value: VALID_UNTIL }, { name: 'call', type: 'bytes', value: eUO(A.random, '0', okBatch(), '1') }]), 'delegatecall_target');
}

// ===========================================================================
// L2. The Safe 1.5.0 MultiSend and MultiSendCallOnly
// ===========================================================================
section('L2 delegatecall targets');
{
  const label: Record<string, string> = {
    [A.multiSend141]: 'multisend-1.4.1', [A.multiSendCallOnly141]: 'multisendcallonly-1.4.1',
    [A.multiSend150]: 'multisend-1.5.0', [A.multiSendCallOnly150]: 'multisendcallonly-1.5.0',
  };
  for (const t of LISTED) {
    const batch = okBatch();
    const tr = () => accountTrace('multisend', batch.v, { listed: t });
    accept(`L2/accept/safetx-delegatecall-${label[t]}`, safeTx(t, batch, '1'), `viem hashTypedData(SafeTx{to: ${t}, operation 1, multiSend([token.transfer, native send])}); ${CROSS.tx}`, [], { opaque: 0, onchain: tr });
    accept(`L2/accept/safeop-delegatecall-${label[t]}`, safeOp(eUO(t, '0', batch, '1')), `viem hashTypedData(SafeOp{callData: executeUserOp(${t}, 0, multiSend([token.transfer, native send]), 1)}); ${CROSS.op}`, [], { opaque: 0, creation: false, onchain: tr });
  }
  refuse('L2/refuse/safeop-multisend-1.5.0-last-nibble-off', safeOp(eUO(NEAR.ms150Last, '0', okBatch(), '1')), 'delegatecall_target');
  refuse('L2/refuse/safetx-multisend-1.5.0-last-nibble-off', safeTx(NEAR.ms150Last, okBatch(), '1'), 'delegatecall_target');
  refuse('L2/refuse/safeop-multisend-1.5.0-first-nibble-off', safeOp(eUO(NEAR.ms150First, '0', okBatch(), '1')), 'delegatecall_target');
  refuse('L2/refuse/safetx-multisendcallonly-1.5.0-last-nibble-off', safeTx(NEAR.msco150Last, okBatch(), '1'), 'delegatecall_target');
  refuse('L2/refuse/safeop-multisend-1.3.0-deployed-but-not-listed', safeOp(eUO(A.multiSend130, '0', okBatch(), '1')), 'delegatecall_target');
  refuse('L2/refuse/safetx-multisendcallonly-1.3.0-deployed-but-not-listed', safeTx(A.multiSendCallOnly130, okBatch(), '1'), 'delegatecall_target');
  refuse('L2/refuse/safeop-multisend-1.5.0-data-not-multisend', safeOp(eUO(A.multiSend150, '0', transfer(), '1')), 'delegatecall_data');
  refuse('L2/refuse/safeop-multisend-1.5.0-entry-delegatecalls-multisendcallonly-1.5.0', safeOp(eUO(A.multiSend150, '0', ms([okEntries()[0]!, { op: '1', to: A.multiSendCallOnly150, data: okBatch() }]), '1')), 'delegatecall_in_batch');
}

// ===========================================================================
// L3. Safe account creation in a SafeOp's initCode
// ===========================================================================
section('L3 creation');
{
  const creationSrc = (what: string) => `viem hashTypedData(SafeOp{initCode: ${what}, callData: executeUserOp(bob, 0.01 xDAI, 0x, 0)}); ${CROSS.op}`;
  // One creation, three ways (also the three-ways property for L3).
  const setup = velaSetup();
  const steps = initCode(A.proxyFactory141, A.singleton141, setupCall(setup));
  const literal = steps.v;
  const pieces = packed([
    { name: 'factory', type: 'address', value: A.proxyFactory141 },
    { type: 'bytes', value: splitCall(SIG.cpwn, ['address', 'bytes', 'uint256'], [A.singleton141, splitCall(SIG.setup, ['address[]', 'uint256', 'address', 'bytes', 'address', 'address', 'uint256', 'address'], [setup.owners, setup.threshold, setup.to, splitCall(SIG.multiSend, ['bytes'], [msPayload([
      { op: '1', to: A.safeModuleSetup, data: call('enableModules(address[])', [[A.safe4337Module]]) },
      { op: '1', to: A.webAuthnSharedSigner, data: call('configure((uint256,uint256,uint176))', [[dec(KEY.x), dec(KEY.y), '256']]) },
    ])]), setup.fallbackHandler, A.zero, '0', A.zero]), SALT]) },
  ]);
  check('three ways: pieces', pieces.v, literal);
  const expect = safeOp(nativeSend(), { initCode: steps }).v;
  const what = 'Safe 1.4.1 SafeProxyFactory ‖ createProxyWithNonce(singleton 1.4.1, setup([WebAuthn shared signer], 1, MultiSend 1.4.1, multiSend(delegatecall SafeModuleSetup.enableModules([Safe4337Module]), delegatecall SafeWebAuthnSharedSigner.configure(x, y, 256)), Safe4337Module, 0, 0, 0), Vela saltNonce)';
  for (const [way, ic, opq] of [['call-steps', steps, 0], ['hex-literal', literal, 'omit'], ['abi-packed-pieces', pieces, 0]] as const) {
    const n = safeOp(nativeSend(), { initCode: ic });
    check('three ways same expect', n.v, expect);
    accept(`L3/three-ways/creation-passkey-safe/${way}`, n, `${creationSrc(what)}; initCode written as ${way}: identical bytes (checked), identical expect, the same creation`, [], { creation: true, opaque: opq, onchain: () => creationTrace(V(ic)) });
  }
  // The same bytes as recipes.json vela/safeop-undeployed-with-initcode.
  check('Vela setup bytes', keccak256(V(setupCall(setup))), '0xed554f42c8fca783d85d4e44f27095330d88c4a73de3c0873e091319f602414b');

  const plain = initCode(A.proxyFactory141, A.singleton141, setupCall(plainSetup()));
  accept('L3/accept/creation-setup-to-zero-empty-data/steps', safeOp(nativeSend(), { initCode: plain }), creationSrc('1.4.1 factory ‖ createProxyWithNonce(singleton, setup([bob, carol], 1, to = 0, data = 0x, …), salt)'), [], { creation: true, opaque: 0, onchain: () => creationTrace(plain.v) });
  accept('L3/accept/creation-setup-to-zero-empty-data/hex-literal', safeOp(nativeSend(), { initCode: plain.v }), `${creationSrc('the same bytes as one hex literal')}; the literal is decoded, nothing inside it is left undecoded (setup data is empty), so 0 opaque`, [], { creation: true, opaque: 0 });
  const direct = initCode(A.proxyFactory150, A.singleton150, setupCall(moduleSetup()));
  accept('L3/accept/creation-1.5.0-setup-delegatecalls-safemodulesetup-directly', safeOp(nativeSend(), { initCode: direct }), creationSrc('Safe 1.5.0 SafeProxyFactory ‖ createProxyWithNonce(singleton 1.5.0, setup([bob], 1, SafeModuleSetup, enableModules([Safe4337Module]), Safe4337Module, …), salt): setup delegatecalls an unlisted address directly'), [], { creation: true, opaque: 0, onchain: () => creationTrace(direct.v) });
  const velaOn150 = initCode(A.proxyFactory150, A.singleton150, setupCall({ ...velaSetup(), to: A.multiSend150 }));
  accept('L3/accept/creation-1.5.0-multisend-of-delegatecalls', safeOp(nativeSend(), { initCode: velaOn150 }), creationSrc('the passkey setup on Safe 1.5.0: MultiSend 1.5.0 whose two entries are delegatecalls'), [], { creation: true, opaque: 0, onchain: () => creationTrace(velaOn150.v) });
  refuse('L3/refuse/creation-plus-calldata-delegatecall-unlisted', safeOp(eUO(A.random, '0', okBatch(), '1'), { initCode: steps }), 'delegatecall_target');
  refuse('L3/refuse/creation-validUntil-0', safeOp(nativeSend(), { initCode: steps, validUntil: '0' }), 'no_expiry');

  // Not a creation: shown as before.
  const chainSpecific = packed([{ name: 'factory', type: 'address', value: A.proxyFactory141 }, { type: 'bytes', value: call('createChainSpecificProxyWithNonce(address,bytes,uint256)', [A.singleton141, setupCall(plainSetup()), SALT]) }]);
  accept('L3/not-creation/createChainSpecificProxyWithNonce/steps', safeOp(nativeSend(), { initCode: chainSpecific }), creationSrc('1.4.1 factory ‖ createChainSpecificProxyWithNonce(...) (a real SafeProxyFactory 1.4.1 function, but not createProxyWithNonce): not a creation; the visible steps are read as everywhere else and hold nothing a rule applies to'), [], { creation: false, opaque: 0 });
  accept('L3/not-creation/createChainSpecificProxyWithNonce/hex-literal', safeOp(nativeSend(), { initCode: chainSpecific.v }), creationSrc('the same bytes as one hex literal: not a creation, so an unreadable literal over 4 bytes: 1 opaque'), [], { creation: false, opaque: 1 });
  const notSetup = initCode(A.proxyFactory141, A.singleton141, call('initialize(address)', [A.bob]));
  accept('L3/not-creation/initializer-not-setup', safeOp(nativeSend(), { initCode: notSetup }), creationSrc('1.4.1 factory ‖ createProxyWithNonce(singleton, initialize(bob), salt): the initializer is not setup'), [], { creation: false, opaque: 0 });
  const lookSetup = initCode(A.proxyFactory141, A.singleton141, call('setup(address[],uint256,address,bytes,address)', [[A.bob], '1', A.zero, '0x', A.safe4337Module]));
  accept('L3/not-creation/initializer-setup-lookalike-5-args', safeOp(nativeSend(), { initCode: lookSetup }), creationSrc('createProxyWithNonce whose initializer is setup(address[],uint256,address,bytes,address), a different selector from Safe setup'), [], { creation: false, opaque: 0 });
  const trailing = packed([{ name: 'factory', type: 'address', value: A.proxyFactory141 }, { type: 'bytes', value: call(SIG.cpwn, [A.singleton141, setupCall(plainSetup()), SALT]) }, { type: 'bytes1', value: '0x00' }]);
  accept('L3/not-creation/createProxyWithNonce-trailing-byte', safeOp(nativeSend(), { initCode: trailing }), creationSrc('factory ‖ createProxyWithNonce(...) ‖ 0x00: the calldata is not exactly createProxyWithNonce (assumption A2)'), [], { creation: false, opaque: 0 });
  const trailingSetup = initCode(A.proxyFactory141, A.singleton141, packed([{ type: 'bytes', value: setupCall(plainSetup()) }, { type: 'bytes1', value: '0x00' }]));
  accept('L3/not-creation/setup-trailing-byte', safeOp(nativeSend(), { initCode: trailingSetup }), creationSrc('createProxyWithNonce(singleton, setup(...) ‖ 0x00, salt): the initializer is not exactly setup'), [], { creation: false, opaque: 0 });
  const trailingVela = packed([{ name: 'factory', type: 'address', value: A.proxyFactory141 }, { type: 'bytes', value: call(SIG.cpwn, [A.singleton141, setupCall(velaSetup()), SALT]) }, { type: 'bytes1', value: '0x00' }]);
  refuse('L3/refuse/not-creation-trailing-byte-visible-multisend-of-delegatecalls', safeOp(nativeSend(), { initCode: trailingVela }), 'delegatecall_target');
  accept('L3/not-creation/initcode-19-bytes', safeOp(nativeSend(), { initCode: sub(A.proxyFactory141, 0, 19) }), creationSrc('a 19-byte literal (shorter than a factory address)'), [], { creation: false, opaque: 1 });
  accept('L3/not-creation/initcode-factory-only', safeOp(nativeSend(), { initCode: packed([{ name: 'factory', type: 'address', value: A.proxyFactory141 }]) }), creationSrc('packed(address factory), 20 bytes, no calldata'), [], { creation: false, opaque: 0 });
  // Creation is a SafeOp reading: the same initCode hashed in another recipe is read as before (assumption A2).
  refuse('L3/refuse/not-in-safeop-keccak256-of-visible-initcode', kec(steps), 'delegatecall_target');
}

// ===========================================================================
// L4. Executions in other accounts, and the new dangerous calls
// ===========================================================================
section('L4 executions');
{
  // Coinbase Smart Wallet v1.1.0 (EntryPoint v0.6)
  let cd = cbExec(A.token, '0', transfer());
  accept('L4/accept/coinbase-execute-erc20-transfer', cbOp(cd), `viem; callData execute(token, 0, transfer(bob, 1000000)); ${CROSS.uo6}`, [], { opaque: 0, onchain: () => accountTrace('coinbase', cd.v) });
  const cd2 = cbBatch([[A.token, '0', transfer()], [A.token, '0', approve()], [A.carol, '1000000000000000', '0x'], [A.token, '0', transferFrom()]]);
  accept('L4/accept/coinbase-executeBatch-erc20-calls', cbOp(cd2), `viem; callData executeBatch([transfer, approve, native send, transferFrom]); ${CROSS.uo6}`, [], { opaque: 0, onchain: () => accountTrace('coinbase', cd2.v) });
  const cd4 = cbExec(A.multiSendCallOnly150, '0', ms([okEntries()[0]!, { op: '1', to: A.multiSend150, data: okBatch() }]));
  refuse('L4/refuse/coinbase-execute-plain-call-to-multisend-with-delegatecall-entry', cbOp(cd4), 'delegatecall_in_batch');

  // Older executeBatch forms (SimpleAccount); entries are steps, so the outcome is the same whether the page recognises them or not.
  const older = '; the entries are steps, read wherever they are, so the outcome is the same whether or not the page recognises this older form';
  accept('L4/accept/executeBatch-address-bytes-erc20', sOp(call(SIG.execBatch2, [[A.token, A.token], [transfer(), approve()]])), `viem; callData executeBatch(address[],bytes[]) (account-abstraction v0.6 SimpleAccount) of [transfer, approve]${older}; ${CROSS.uo7}`, [], { opaque: 0 });
  accept('L4/accept/executeBatch-address-uint256-bytes-erc20', sOp(call(SIG.execBatch3, [[A.token, A.carol], ['0', '1000'], [transfer(), '0x']])), `viem; callData executeBatch(address[],uint256[],bytes[]) (account-abstraction v0.7 SimpleAccount) of [transfer, native send]${older}; ${CROSS.uo7}`, [], { opaque: 0 });
  accept('L4/dangerous/executeBatch-address-bytes-addOwnerAddress', sOp(call(SIG.execBatch2, [[A.token, A.simple], [transfer(), call('addOwnerAddress(address)', [A.bob])]])), `viem; executeBatch(address[],bytes[]) whose second entry is addOwnerAddress(bob)${older}; ${CROSS.uo7}`, ['addOwnerAddress'], { opaque: 0 });

  // ERC-7579 execute(bytes32,bytes) on Kernel v3.3 (EntryPoint v0.7)
  const k = (lbl: string, m: Hex | N, payload: Hex | N, src: string, o: { opaque?: number | 'omit'; read?: boolean; dangerous?: string[] } = {}) => {
    const c = k7579(m, payload);
    accept(`L4/${o.dangerous ? 'dangerous' : 'accept'}/7579-${lbl}`, kOp(c), `viem; callData execute(mode, payload): ${src}; ${CROSS.uo7}`, o.dangerous ?? [], { opaque: o.opaque, onchain: () => accountTrace('kernel', c.v, { expectRead: o.read }) });
  };
  k('single-erc20-transfer', mode('0x00'), single(A.token, '0', transfer()), 'call type 0x00, single: token ‖ 0 ‖ transfer(bob, 1000000)', { opaque: 0 });
  k('single-mode-as-bytes32-literal', modeLiteral('0x00'), single(A.token, '0', approve()), 'the same with the mode word written as a bytes32 literal (no opaque count: assumption A1)', { opaque: 'omit' });
  k('single-native-send-52-byte-payload', mode('0x00'), single(A.carol, '1000000000000000', '0x'), 'single with empty calldata: the payload is exactly 52 bytes', { opaque: 0 });
  k('batch-erc20-calls', mode('0x01'), batch7579([[A.token, '0', transfer()], [A.token, '0', transferFrom()], [A.carol, '5', '0x']]), 'call type 0x01, batch abi.encode([transfer, transferFrom, native send]); a 7579 batch holds calls only (Execution has no operation field), so there is no delegatecall-in-batch case to build', { opaque: 0 });
  k('delegatecall-multisend-1.4.1', mode('0xff'), delegate(A.multiSend141, okBatch()), 'call type 0xff, delegatecall MultiSend 1.4.1 ‖ multiSend([transfer, native send]): a listed target, well-formed data', { opaque: 0 });
  k('delegatecall-multisendcallonly-1.5.0', mode('0xff'), delegate(A.multiSendCallOnly150, okBatch()), 'delegatecall MultiSendCallOnly 1.5.0 ‖ multiSend([transfer, native send])', { opaque: 0 });
  // Not recognised: accepted, not read (a call the page cannot read).
  k('unknown-call-type-0xfe', mode('0xfe'), single(A.token, '0', transfer()), 'call type 0xfe (Kernel: CALLTYPE_STATIC) is not one the page reads: not recognised, accepted; the transfer step inside is still shown decoded', { opaque: 0, read: false });
  const p = single(A.token, '0', transfer()).v;
  k('single-payload-51-bytes', mode('0x00'), sub(p, 0, 51), 'single whose payload literal is 51 bytes (no room for target ‖ value): does not parse, not recognised; the literal is opaque', { opaque: 1, read: false });
  k('single-payload-19-bytes-short-target', mode('0x00'), sub(p, 0, 19), 'single whose payload is 19 bytes, shorter than a target: not recognised; opaque literal', { opaque: 1, read: false });
  const bp = batch7579([[A.token, '0', transfer()], [A.carol, '5', '0x']]).v;
  k('batch-payload-truncated', mode('0x01'), sub(bp, 0, size(bp) - 32), 'batch whose abi.encode payload literal lacks its last 32 bytes: does not parse exactly, not recognised; opaque literal', { opaque: 1, read: false });
  k('delegatecall-payload-19-bytes', mode('0xff'), sub(A.random, 0, 19), 'call type 0xff with a 19-byte payload, shorter than a target: not recognised, so not a delegatecall the rules see', { opaque: 1, read: false });

  refuse('L4/refuse/7579-delegatecall-unlisted', kOp(k7579(mode('0xff'), delegate(A.random, okBatch()))), 'delegatecall_target');
  refuse('L4/refuse/7579-delegatecall-unlisted-and-bad-data', kOp(k7579(mode('0xff'), delegate(A.carol, call('takeOver(address)', [A.bob])))), 'delegatecall_target');
  refuse('L4/refuse/7579-delegatecall-listed-data-not-multisend', kOp(k7579(mode('0xff'), delegate(A.multiSend150, transfer()))), 'delegatecall_data');
  refuse('L4/refuse/7579-delegatecall-multisend-with-delegatecall-entry', kOp(k7579(mode('0xff'), delegate(A.multiSend141, ms([okEntries()[0]!, { op: '1', to: A.multiSendCallOnly141, data: okBatch() }])))), 'delegatecall_in_batch');
  refuse('L4/refuse/7579-delegatecall-multisend-entry-bad-operation', kOp(k7579(mode('0xff'), delegate(A.multiSend150, ms([{ op: '2', to: A.token, data: transfer() }])))), 'bad_operation');
  refuse('L4/refuse/7579-single-to-safe-account-call-delegatecall-unlisted', kOp(k7579(mode('0x00'), single(A.safe, '0', eTFM(A.random, '0', okBatch(), '1')))), 'delegatecall_target');

  // Nesting across accounts
  accept('L4/accept/nested-safe-executeUserOp-coinbase-execute-transfer', safeOp(eUO(A.cb, '0', cbExec(A.token, '0', transfer()), '0')), `viem; SafeOp callData executeUserOp(coinbase wallet, 0, execute(token, 0, transfer(bob, 1000000)), 0): the Safe calls another account, which calls the token; ${CROSS.op}`, [], { opaque: 0, creation: false });
  accept('L4/accept/nested-safe-multisend-entry-7579-batch', safeOp(eUO(A.multiSendCallOnly150, '0', ms([{ op: '0', to: A.kernel, data: k7579(mode('0x01'), batch7579([[A.token, '0', transfer()], [A.cb, '0', cbExec(A.token, '0', approve())]])) }]), '1')), `viem; SafeOp → MultiSendCallOnly 1.5.0 → call Kernel execute(batch [transfer, call coinbase execute(approve)]); ${CROSS.op}`, [], { opaque: 0, creation: false });
  refuse('L4/refuse/nested-safe-coinbase-execute-kernel-delegatecall-unlisted', safeOp(eUO(A.cb, '0', cbExec(A.kernel, '0', k7579(mode('0xff'), delegate(A.random, okBatch()))), '0')), 'delegatecall_target');

  // The new dangerous calls: at depth 1 (the account's own call) and inside a batch.
  const ownerBytes = abi([{ name: 'x', type: 'uint256', value: dec(KEY.x) }, { name: 'y', type: 'uint256', value: dec(KEY.y) }]);
  const D: Record<string, () => N> = {
    addOwnerPublicKey: () => call('addOwnerPublicKey(bytes32,bytes32)', [KEY.x, KEY.y]),
    addOwnerAddress: () => call('addOwnerAddress(address)', [A.bob]),
    removeOwnerAtIndex: () => call('removeOwnerAtIndex(uint256,bytes)', ['1', ownerBytes]),
    removeLastOwner: () => call('removeLastOwner(uint256,bytes)', ['0', ownerBytes]),
    upgradeToAndCall: () => call('upgradeToAndCall(address,bytes)', [A.newImpl, '0x']),
    upgradeTo: () => call('upgradeTo(address)', [A.newImpl]),
    installModule: () => call('installModule(uint256,address,bytes)', ['1', A.validator, packed([{ name: 'x', type: 'uint256', value: dec(KEY.x) }, { name: 'y', type: 'uint256', value: dec(KEY.y) }])]),
    uninstallModule: () => call('uninstallModule(uint256,address,bytes)', ['1', A.validator, '0x']),
  };
  const opq = (n: string) => (n === 'addOwnerPublicKey' ? 2 : 0); // assumption A5: the two bytes32 key words
  for (const n of ['addOwnerPublicKey', 'addOwnerAddress', 'removeOwnerAtIndex', 'removeLastOwner', 'upgradeToAndCall']) {
    const c = cbExec(A.cb, '0', D[n]!());
    accept(`L4/dangerous/coinbase-execute-self-${n}`, cbOp(c), `viem; Coinbase execute(the wallet itself, 0, ${parseAbiItem(`function ${(D[n]!().r as J).function}`).name}(...)); ${CROSS.uo6}`, [n], { opaque: opq(n), onchain: () => accountTrace('coinbase', c.v) });
  }
  for (const n of ['installModule', 'uninstallModule', 'upgradeTo']) {
    accept(`L4/dangerous/kernel-callData-${n}`, kOp(D[n]!()), `viem; the userOp callData is ${(D[n]!().r as J).function} on the account itself (Kernel v3.3 has it onlyEntryPointOrSelfOrRoot); ${CROSS.uo7}`, [n], { opaque: 0 });
  }
  const cbAll = cbBatch([[A.token, '0', transfer()], ...['addOwnerPublicKey', 'addOwnerAddress', 'removeOwnerAtIndex', 'removeLastOwner', 'upgradeToAndCall'].map((n): [string, string, N] => [A.cb, '0', D[n]!()])]);
  accept('L4/dangerous/coinbase-executeBatch-five-owner-and-upgrade-calls', cbOp(cbAll), `viem; Coinbase executeBatch([transfer, addOwnerPublicKey, addOwnerAddress, removeOwnerAtIndex, removeLastOwner, upgradeToAndCall]); ${CROSS.uo6}`, ['addOwnerPublicKey', 'addOwnerAddress', 'removeOwnerAtIndex', 'removeLastOwner', 'upgradeToAndCall'], { opaque: 2, onchain: () => accountTrace('coinbase', cbAll.v) });
  k('batch-installModule-uninstallModule-upgradeTo', mode('0x01'), batch7579([[A.token, '0', transfer()], [A.kernel, '0', D.installModule!()], [A.kernel, '0', D.uninstallModule!()], [A.kernel, '0', D.upgradeTo!()]]), 'batch [transfer, installModule, uninstallModule, upgradeTo] on the account itself', { opaque: 0, dangerous: ['installModule', 'uninstallModule', 'upgradeTo'] });
  accept('L4/dangerous/safe-multisend-all-eight-new', safeOp(eUO(A.multiSendCallOnly150, '0', ms(Object.keys(D).map((n) => ({ op: '0', to: A.safe, data: D[n]!() }))), '1')), `viem; SafeOp → MultiSendCallOnly 1.5.0 → eight call entries, one of each new dangerous function (flagged by selector, never by address); ${CROSS.op}`, Object.keys(D), { opaque: 2, creation: false });
  // Look-alikes: a different signature, a different selector, not flagged.
  for (const [fn, args] of [
    ['addOwnerPublicKey(uint256,uint256)', [dec(KEY.x), dec(KEY.y)]],
    ['removeOwnerAtIndex(uint256)', ['1']],
    ['upgradeTo(address,bytes)', [A.newImpl, '0x']],
    ['installModule(uint8,address,bytes)', ['1', A.validator, '0x']],
  ] as [string, unknown[]][]) {
    const name = fn.slice(0, fn.indexOf('('));
    accept(`L4/lookalike/${fn.replace(/[(),]/g, (c) => (c === ',' ? '-' : c === '(' ? '-' : ''))}`, cbOp(cbExec(A.cb, '0', call(fn, args))), `viem; ${fn} has selector ${toFunctionSelector(fn)}, not that of the dangerous ${name}: not recognised, not flagged; its name is a claim; ${CROSS.uo6}`, [], { opaque: 0 });
  }

  // Three ways (L4): one payload as call steps, one hex literal, abi/packed pieces.
  {
    const steps = k7579(mode('0xff'), delegate(A.random, okBatch()));
    const pieces = splitCall(SIG.exec7579, ['bytes32', 'bytes'], [mode('0xff'), packed([{ name: 'target', type: 'address', value: A.random }, { name: 'callData', type: 'bytes', value: splitCall(SIG.multiSend, ['bytes'], [msPayload(okEntries())]) }])]);
    check('three ways 7579', pieces.v, steps.v);
    for (const [way, c] of [['call-steps', steps], ['hex-literal', steps.v], ['abi-packed-pieces', pieces]] as const) refuse(`L4/three-ways/7579-delegatecall-unlisted/${way}`, kOp(c), 'delegatecall_target');
  }
  {
    const calls: [string, string, N][] = [[A.token, '0', transfer()], [A.cb, '0', call('addOwnerAddress(address)', [A.bob])]];
    const steps = cbBatch(calls);
    const pieces = splitCall(SIG.execBatch, ['(address,uint256,bytes)[]'], [[[A.token, '0', splitCall('transfer(address,uint256)', ['address', 'uint256'], [A.bob, '1000000'])], [A.cb, '0', splitCall('addOwnerAddress(address)', ['address'], [A.bob])]]]);
    check('three ways executeBatch', pieces.v, steps.v);
    const expect = cbOp(steps).v;
    for (const [way, c] of [['call-steps', steps], ['hex-literal', steps.v], ['abi-packed-pieces', pieces]] as const) {
      const n = cbOp(c as N | Hex as N);
      check('three ways same expect', n.v, expect);
      accept(`L4/three-ways/coinbase-executeBatch-addOwnerAddress/${way}`, n, `viem; callData executeBatch([transfer, addOwnerAddress(bob)]) written as ${way}: identical bytes (checked), identical expect, flagged however written; ${CROSS.uo6}`, ['addOwnerAddress'], { opaque: way === 'hex-literal' ? 'omit' : 0 });
    }
  }
}

// ---------------------------------------------------------------------------
// On-chain checks, lint, print
// ---------------------------------------------------------------------------
for (const f of later) await f();
if (client && anvil) for (const a of [A.vault, A.cb, A.kernel]) await client.request({ method: 'anvil_setCode', params: [a, '0x'] } as never); // leave the fork as found
for (const v of out) {
  const walk = (x: unknown, key: string) => {
    if (typeof x === 'string' && /^0x/.test(x) && /[A-F]/.test(x)) throw new Error(`uppercase hex in ${v.name}`);
    if (typeof x === 'number' && key !== 'chainId') throw new Error(`JSON number in ${v.name}`);
    if (x && typeof x === 'object') for (const [k, c] of Object.entries(x)) walk(c, Array.isArray(x) ? key : k);
  };
  walk(v.recipe, '');
}
process.stdout.write('[\n' + out.map((v) => JSON.stringify(v)).join(',\n') + '\n]\n');
process.stderr.write(`${out.length} vectors: ${out.filter((v) => 'expect' in v).length} accepted, ${out.filter((v) => 'error' in v && v.error === 'refused').length} refused, ${out.filter((v) => 'error' in v && v.error === 'malformed').length} malformed${client ? ` (on-chain checks at Gnosis block ${rpcBlock}${anvil ? ', anvil fork with traces' : ''})` : ''}\n`);
for (const [c, n] of Object.entries(counts)) process.stderr.write(`  ${c}: ${n}\n`);

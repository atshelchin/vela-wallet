// Calldata the page recognises (SPEC §4, §5), read from bytes by selector and decoded strictly,
// whatever produced the bytes. Reading an execution applies the execution rules of SPEC §5:
// it throws RecipeError("refused", reason) for bad_operation, delegatecall_target,
// delegatecall_data and delegatecall_in_batch.
//
// Account creation (readCreation) is read only from a SafeOp's initCode: there the Safe's `setup`
// runs a batch whose entries may be delegatecalls, and the delegatecall rules do not apply to them.
// Three of those entries are read only there, at their published addresses: SafeModuleSetup's
// enableModules and SafeWebAuthnSharedSigner's configure (delegatecalls), and
// SafeWebAuthnSignerFactory's createSigner (a call) (readSetupCall).

import { abiDecodeStrict } from "./abi-decode.ts";
import { type AbiValue, functionSelector } from "./abi-encode.ts";
import { type AbiType, type ElementaryType, formatAbiType, parseAbiType, parseFunctionSignature } from "./abi-types.ts";
import { bytesToBigint, bytesToHex } from "./bytes.ts";
import { leafView, nameView } from "./display.ts";
import { refused } from "./errors.ts";
import { knownToken } from "./known.ts";
import type { CallView, FieldView, LeafView, ListView, ValueView } from "./view-types.ts";

/** SPEC §5: executions nest at most 8 deep. */
export const MAX_EXECUTION_DEPTH = 8;

/** SPEC §5: the only delegatecall targets the page accepts (lowercase), with the names it shows. */
export const DELEGATECALL_TARGETS: ReadonlyMap<string, string> = new Map([
  ["0x38869bf66a61cf6bdb996a6ae40d5853fd43b526", "MultiSend 1.4.1"],
  ["0x9641d764fc13c8b624c04430c7356c1c7c8102e2", "MultiSendCallOnly 1.4.1"],
  ["0x218543288004cd07832472d464648173c77d7eb7", "MultiSend 1.5.0"],
  ["0xa83c336b20401af773b6219ba5027174338d1836", "MultiSendCallOnly 1.5.0"],
]);

export const MULTI_SEND = "multiSend(bytes)";
const MULTI_SEND_SELECTOR = bytesToHex(functionSelector(MULTI_SEND));

/**
 * What a recognised function is to the page:
 *   erc20         a token call, described in words
 *   dangerous     changes who controls the account (SPEC §5)
 *   account       an account's execution (to, value, data, operation, …), Safe style
 *   execute       an account's execution (to, value, data), always a call
 *   executeBatch  an account's calls as (to, value, data)[]
 *   executeArrays an account's calls as parallel arrays (to[], data[]) or (to[], value[], data[])
 *   erc7579       ERC-7579 execute(mode, executionCalldata)
 *   batch         multiSend
 */
export type Role = "erc20" | "dangerous" | "account" | "execute" | "executeBatch" | "executeArrays" | "erc7579" | "batch";

/** The functions the page recognises anywhere, with the parameter names it shows. */
const FUNCTIONS: readonly { signature: string; role: Role; params: readonly string[] }[] = [
  { signature: "transfer(address,uint256)", role: "erc20", params: ["to", "amount"] },
  { signature: "approve(address,uint256)", role: "erc20", params: ["spender", "amount"] },
  { signature: "transferFrom(address,address,uint256)", role: "erc20", params: ["from", "to", "amount"] },
  // Safe (OwnerManager, ModuleManager, GuardManager, FallbackManager; setModuleGuard is Safe 1.5.0).
  { signature: "addOwnerWithThreshold(address,uint256)", role: "dangerous", params: ["owner", "threshold"] },
  { signature: "removeOwner(address,address,uint256)", role: "dangerous", params: ["prevOwner", "owner", "threshold"] },
  { signature: "swapOwner(address,address,address)", role: "dangerous", params: ["prevOwner", "oldOwner", "newOwner"] },
  { signature: "changeThreshold(uint256)", role: "dangerous", params: ["threshold"] },
  { signature: "enableModule(address)", role: "dangerous", params: ["module"] },
  { signature: "disableModule(address,address)", role: "dangerous", params: ["prevModule", "module"] },
  { signature: "setGuard(address)", role: "dangerous", params: ["guard"] },
  { signature: "setFallbackHandler(address)", role: "dangerous", params: ["handler"] },
  { signature: "setModuleGuard(address)", role: "dangerous", params: ["moduleGuard"] },
  // Coinbase Smart Wallet (MultiOwnable).
  { signature: "addOwnerPublicKey(bytes32,bytes32)", role: "dangerous", params: ["x", "y"] },
  { signature: "addOwnerAddress(address)", role: "dangerous", params: ["owner"] },
  { signature: "removeOwnerAtIndex(uint256,bytes)", role: "dangerous", params: ["index", "owner"] },
  { signature: "removeLastOwner(uint256,bytes)", role: "dangerous", params: ["index", "owner"] },
  // UUPS (ERC-1822 proxies: OpenZeppelin, Solady).
  { signature: "upgradeToAndCall(address,bytes)", role: "dangerous", params: ["newImplementation", "data"] },
  { signature: "upgradeTo(address)", role: "dangerous", params: ["newImplementation"] },
  // ERC-7579 module configuration.
  { signature: "installModule(uint256,address,bytes)", role: "dangerous", params: ["moduleTypeId", "module", "initData"] },
  { signature: "uninstallModule(uint256,address,bytes)", role: "dangerous", params: ["moduleTypeId", "module", "deInitData"] },
  { signature: MULTI_SEND, role: "batch", params: ["transactions"] },
  // Safe account calls: the first four parameters are always (to, value, data, operation).
  { signature: "executeUserOp(address,uint256,bytes,uint8)", role: "account", params: ["to", "value", "data", "operation"] },
  {
    signature: "executeUserOpWithErrorString(address,uint256,bytes,uint8)",
    role: "account",
    params: ["to", "value", "data", "operation"],
  },
  {
    signature: "execTransactionFromModule(address,uint256,bytes,uint8)",
    role: "account",
    params: ["to", "value", "data", "operation"],
  },
  {
    signature: "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)",
    role: "account",
    params: ["to", "value", "data", "operation", "safeTxGas", "baseGas", "gasPrice", "gasToken", "refundReceiver", "signatures"],
  },
  // Other account interfaces (Coinbase Smart Wallet, SimpleAccount, Kernel and other ERC-7579 accounts).
  { signature: "execute(address,uint256,bytes)", role: "execute", params: ["to", "value", "data"] },
  { signature: "executeBatch((address,uint256,bytes)[])", role: "executeBatch", params: ["calls"] },
  { signature: "executeBatch(address[],bytes[])", role: "executeArrays", params: ["to", "data"] },
  { signature: "executeBatch(address[],uint256[],bytes[])", role: "executeArrays", params: ["to", "value", "data"] },
  { signature: "execute(bytes32,bytes)", role: "erc7579", params: ["mode", "executionCalldata"] },
];

/** Account creation (SPEC §5): recognised only in a SafeOp's initCode, never as a call anywhere. */
export const CREATE_PROXY = "createProxyWithNonce(address,bytes,uint256)";
export const SAFE_SETUP = "setup(address[],uint256,address,bytes,address,address,uint256,address)";
const CREATE_PROXY_PARAMS = ["singleton", "initializer", "saltNonce"] as const;
const SETUP_PARAMS = ["owners", "threshold", "to", "data", "fallbackHandler", "paymentToken", "payment", "paymentReceiver"] as const;

interface KnownFunction {
  signature: string;
  /** The 4-byte selector, lowercase hex. */
  selector: string;
  role: Role;
  params: readonly string[];
  types: AbiType[];
}

const known = (signature: string, role: Role, params: readonly string[]): KnownFunction => ({
  signature,
  selector: bytesToHex(functionSelector(signature)),
  role,
  params,
  types: parseFunctionSignature(signature).params,
});

const BY_SELECTOR: ReadonlyMap<string, KnownFunction> = new Map(
  FUNCTIONS.map((entry) => known(entry.signature, entry.role, entry.params)).map((fn) => [fn.selector, fn]),
);

const CREATE_PROXY_FUNCTION = known(CREATE_PROXY, "account", CREATE_PROXY_PARAMS);
const SETUP_FUNCTION = known(SAFE_SETUP, "account", SETUP_PARAMS);

/**
 * The setup calls of an account creation (SPEC §5): read only as an entry of the batch a new Safe's
 * `setup` runs, each only with its operation and at its published address (lowercase), never
 * anywhere else. Addresses as in safe-global/safe-modules-deployments, and in Vela Wallet's core (safe.rs).
 */
export const SAFE_MODULE_SETUP = "0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47"; // SafeModuleSetup 0.3.0
export const WEBAUTHN_SHARED_SIGNER = "0x94a4f6affbd8975951142c3999aeab7ecee555c2"; // SafeWebAuthnSharedSigner 0.2.1
export const WEBAUTHN_SIGNER_FACTORY = "0x1d31f259ee307358a26dfb23eb365939e8641195"; // SafeWebAuthnSignerFactory 0.2.1
/** The one module an ordinary enableModules turns on: Safe4337Module 0.3.0. */
export const SAFE_4337_MODULE = "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226";
/**
 * The verifiers an ordinary configure or createSigner sets. P256.Verifiers is uint16(precompile) << 160 | uint160(fallback):
 * 0x100 is no precompile, and the verifier at address 0x…0100 (the RIP-7212 P-256 precompile).
 */
export const WEBAUTHN_VERIFIERS = 0x100n;
export const ENABLE_MODULES = "enableModules(address[])";
export const CONFIGURE_SIGNER = "configure((uint256,uint256,uint176))";
export const CREATE_SIGNER = "createSigner(uint256,uint256,uint176)";

/** By address: the one call read there, and the one operation it is read with (both contracts delegatecalled, the factory called). */
const SETUP_CALLS: ReadonlyMap<string, { fn: KnownFunction; operation: bigint }> = new Map([
  [SAFE_MODULE_SETUP, { fn: known(ENABLE_MODULES, "account", ["modules"]), operation: 1n }],
  [WEBAUTHN_SHARED_SIGNER, { fn: known(CONFIGURE_SIGNER, "account", ["signer"]), operation: 1n }],
  [WEBAUTHN_SIGNER_FACTORY, { fn: known(CREATE_SIGNER, "account", ["x", "y", "verifiers"]), operation: 0n }],
]);

/** The signatures the page reads only inside an account creation (as the parts it decodes there). */
export const CREATION_SIGNATURES: ReadonlySet<string> = new Set([CREATE_PROXY, SAFE_SETUP, ENABLE_MODULES, CONFIGURE_SIGNER, CREATE_SIGNER]);

/** Every signature the page recognises, with its selector and role ("creation" for those read only from initCode). */
export function recognisedFunctions(): { signature: string; selector: string; role: Role | "creation" }[] {
  return [
    ...FUNCTIONS.map((entry) => ({ signature: entry.signature, selector: bytesToHex(functionSelector(entry.signature)), role: entry.role })),
    ...[CREATE_PROXY_FUNCTION, SETUP_FUNCTION, ...[...SETUP_CALLS.values()].map((call) => call.fn)].map((fn) => ({ signature: fn.signature, selector: fn.selector, role: "creation" as const })),
  ];
}

const RECOGNISED = new Set(FUNCTIONS.map((entry) => entry.signature));

/** True if the page recognises this exact signature, which makes its name a page fact. */
export function isRecognisedSignature(signature: string): boolean {
  return RECOGNISED.has(signature);
}

const BYTES: ElementaryType = { kind: "bytes" };
const ADDRESS: ElementaryType = { kind: "address" };
const UINT8: ElementaryType = { kind: "uint", bits: 8 };
const UINT256: ElementaryType = { kind: "uint", bits: 256 };
const UINT176: ElementaryType = { kind: "uint", bits: 176 };
const BYTES32: ElementaryType = { kind: "fixedBytes", size: 32 };
const CALLS: AbiType = parseAbiType("(address,uint256,bytes)[]");

const CALL = 0n;
const DELEGATECALL = 1n;

/** ERC-7579 call types (first byte of the mode). Others (0xfe staticcall, anything new) are not read. */
const CALLTYPE_SINGLE = 0x00;
const CALLTYPE_BATCH = 0x01;
const CALLTYPE_DELEGATECALL = 0xff;

/** Where a piece of calldata sits. */
export interface Place {
  /** How many executions enclose the bytes (0 outside any). */
  depth: number;
  /** The address the calldata is sent to, when the page knows it. */
  target: string | null;
  /** Mark bytes inside that the page cannot read as opaque: true when the calldata is a literal. */
  markOpaque: boolean;
  /**
   * The chain the calldata runs on, as signed (decimal), when the page knows it from what is signed
   * (the domain of a SafeOp or SafeTx); with `target` it names a token the page knows (known.ts).
   */
  chain?: string | null;
}

/** An execution of SPEC §5. */
export interface Execution {
  to: string;
  operation: bigint;
  data: Uint8Array;
}

function field(name: string, value: ValueView): FieldView {
  return { name: nameView(name, "page"), value };
}

/** A bytes leaf inside decoded calldata: decoded, or opaque if unread, longer than 4 bytes and from a literal. */
function bytesLeaf(data: Uint8Array, decoded: CallView | null, markOpaque: boolean): LeafView {
  const leaf = leafView(BYTES, data);
  if (decoded !== null) {
    leaf.decoded = decoded;
  } else if (markOpaque && data.length > 4) {
    leaf.opaque = true;
  }
  return leaf;
}

/**
 * A decoded argument. `bytes` is read as calldata (as every bytes value is); a bytes32 may hide
 * content as a bytes32 literal does, so it is opaque when the calldata came from a literal.
 */
function argView(type: AbiType, value: AbiValue, place: Place): ValueView {
  switch (type.kind) {
    case "array":
    case "tuple":
      return {
        kind: "list",
        type: formatAbiType(type),
        items: (value as AbiValue[]).map((item, i) => ({ name: null, value: argView(type.kind === "array" ? type.element : type.components[i]!, item, place) })),
      };
    case "bytes":
      return bytesLeaf(value as Uint8Array, readCalldata(value as Uint8Array, { ...place, target: null }), place.markOpaque);
    default: {
      const leaf = leafView(type, value);
      if (type.kind === "fixedBytes" && type.size === 32 && place.markOpaque) {
        leaf.opaque = true;
      }
      return leaf;
    }
  }
}

function simpleArgs(fn: KnownFunction, values: AbiValue[], place: Place): FieldView[] {
  return fn.types.map((type, i) => field(fn.params[i]!, argView(type, values[i]!, place)));
}

/** True if `data` is a well-formed multiSend(bytes) whose entries the page can read at this depth. */
function isReadableMultiSend(data: Uint8Array, depth: number): boolean {
  return depth + 1 <= MAX_EXECUTION_DEPTH && multiSendPayload(data) !== null;
}

/** The entries of `data` when it is a well-formed multiSend(bytes), else null. */
function multiSendPayload(data: Uint8Array): { payload: Uint8Array; entries: BatchEntry[] } | null {
  if (data.length < 4 || bytesToHex(data.subarray(0, 4)) !== MULTI_SEND_SELECTOR) {
    return null;
  }
  const values = abiDecodeStrict([BYTES], data.subarray(4));
  if (values === null) {
    return null;
  }
  const payload = values[0] as Uint8Array;
  const entries = decodeBatch(payload);
  return entries === null ? null : { payload, entries };
}

/**
 * Applies the execution rules of SPEC §5 and returns the page's reading of the execution's data
 * (null if unrecognised). `depth` is the depth of this execution (1 for the outermost).
 * Order for one execution: bad_operation, delegatecall_target, delegatecall_data,
 * delegatecall_in_batch; only then is the data read, and the rules inside it applied.
 */
export function readExecution(execution: Execution, depth: number, markOpaque: boolean, inBatch = false, chain: string | null = null): CallView | null {
  const { to, operation, data } = execution;
  if (operation !== CALL && operation !== DELEGATECALL) {
    throw refused("bad_operation", operation.toString());
  }
  if (operation === DELEGATECALL) {
    if (!DELEGATECALL_TARGETS.has(to)) {
      throw refused("delegatecall_target", to);
    }
    // The page must be able to read every entry of a delegatecall.
    if (!isReadableMultiSend(data, depth)) {
      throw refused("delegatecall_data", to);
    }
    if (inBatch) {
      throw refused("delegatecall_in_batch", to);
    }
  }
  return readCalldata(data, { depth, target: to, markOpaque, chain });
}

function executionSummary(to: string, value: bigint | null, operation: bigint): string {
  const kind = operation === DELEGATECALL ? `delegatecall to ${DELEGATECALL_TARGETS.get(to) ?? "a contract not on the page's list"} ${to}` : `call to ${to}`;
  return `Account executes: ${kind}${value === null ? "" : `, value ${value} (base units)`}`;
}

function readAccountCall(fn: KnownFunction, values: AbiValue[], place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  const to = bytesToHex(values[0] as Uint8Array);
  const value = values[1] as bigint;
  const data = values[2] as Uint8Array;
  const operation = values[3] as bigint;
  const decodedData = readExecution({ to, operation, data }, depth, place.markOpaque, false, place.chain ?? null);
  const args = fn.types.map((type, i) => {
    if (i === 2) {
      return field(fn.params[i]!, bytesLeaf(data, decodedData, place.markOpaque));
    }
    // Any other bytes argument (execTransaction's signatures) is read as calldata too.
    return field(fn.params[i]!, argView(type, values[i]!, place));
  });
  return { function: nameView(fn.signature, "page"), summary: executionSummary(to, value, operation), args };
}

/** execute(address,uint256,bytes): one call. */
function readExecute(fn: KnownFunction, values: AbiValue[], place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  const to = bytesToHex(values[0] as Uint8Array);
  const data = values[2] as Uint8Array;
  const decoded = readExecution({ to, operation: CALL, data }, depth, place.markOpaque, false, place.chain ?? null);
  return {
    function: nameView(fn.signature, "page"),
    summary: executionSummary(to, values[1] as bigint, CALL),
    args: [field("to", leafView(ADDRESS, values[0]!)), field("value", leafView(UINT256, values[1]!)), field("data", bytesLeaf(data, decoded, place.markOpaque))],
  };
}

interface Call {
  to: Uint8Array;
  value: bigint | null;
  data: Uint8Array;
}

/** A batch of calls made by the account itself: each entry (to, value, data) is an execution. */
function callEntries(calls: readonly Call[], depth: number, markOpaque: boolean, chain: string | null): ListView[] {
  return calls.map((call) => {
    const decoded = readExecution({ to: bytesToHex(call.to), operation: CALL, data: call.data }, depth, markOpaque, false, chain);
    const items = [field("to", leafView(ADDRESS, call.to))];
    if (call.value !== null) items.push(field("value", leafView(UINT256, call.value)));
    items.push(field("data", bytesLeaf(call.data, decoded, markOpaque)));
    return { kind: "list", type: call.value === null ? "(address,bytes)" : "(address,uint256,bytes)", items };
  });
}

function batchSummary(n: number): string {
  return `Account executes a batch of ${n} call${n === 1 ? "" : "s"}`;
}

/** executeBatch((address,uint256,bytes)[]) and executeBatch(address[],[uint256[],]bytes[]): the calls are the entries. */
function readExecuteBatch(fn: KnownFunction, values: AbiValue[], place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  let calls: Call[];
  if (fn.role === "executeBatch") {
    calls = (values[0] as AbiValue[][]).map(([to, value, data]) => ({ to: to as Uint8Array, value: value as bigint, data: data as Uint8Array }));
  } else {
    const targets = values[0] as Uint8Array[];
    const amounts = values.length === 3 ? (values[1] as bigint[]) : null;
    const datas = values[values.length - 1] as Uint8Array[];
    // Strict: every array has one element per call, or the batch is not read.
    if (datas.length !== targets.length || (amounts !== null && amounts.length !== targets.length)) {
      return null;
    }
    calls = targets.map((to, i) => ({ to, value: amounts === null ? null : amounts[i]!, data: datas[i]! }));
  }
  return { function: nameView(fn.signature, "page"), summary: batchSummary(calls.length), args: [], entries: callEntries(calls, depth, place.markOpaque, place.chain ?? null) };
}

/**
 * ERC-7579 execute(bytes32 mode, bytes executionCalldata). The mode's first byte is the call type:
 * 0x00 one call (target ‖ value ‖ calldata, packed), 0x01 a batch (abi.encode of (address,uint256,bytes)[]),
 * 0xff a delegatecall (target ‖ calldata, packed). Any other call type, or a payload that does not
 * parse exactly, is not read. The second byte, the exec type, is shown and not interpreted.
 */
function readErc7579(fn: KnownFunction, values: AbiValue[], place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  const modeWord = values[0] as Uint8Array;
  const payload = values[1] as Uint8Array;
  const callType = modeWord[0]!;
  const mode = { callType: bytesToHex(modeWord.subarray(0, 1)), execType: bytesToHex(modeWord.subarray(1, 2)) };
  const base = { function: nameView(fn.signature, "page"), mode };
  // The page reads the call type and exec type; the mode hides nothing when the rest is zero.
  const modeField = field("mode", argView({ kind: "fixedBytes", size: 32 }, modeWord, { ...place, markOpaque: place.markOpaque && !isReadMode(modeWord) }));
  if (callType === CALLTYPE_BATCH) {
    const decoded = abiDecodeStrict([CALLS], payload);
    if (decoded === null) {
      return null;
    }
    const calls = (decoded[0] as AbiValue[][]).map(([to, value, data]) => ({ to: to as Uint8Array, value: value as bigint, data: data as Uint8Array }));
    return { ...base, summary: batchSummary(calls.length), args: [modeField], entries: callEntries(calls, depth, place.markOpaque, place.chain ?? null) };
  }
  if (callType === CALLTYPE_SINGLE && payload.length >= 52) {
    const to = payload.slice(0, 20);
    const value = bytesToBigint(payload.subarray(20, 52));
    const data = payload.slice(52);
    const decoded = readExecution({ to: bytesToHex(to), operation: CALL, data }, depth, place.markOpaque, false, place.chain ?? null);
    return {
      ...base,
      summary: executionSummary(bytesToHex(to), value, CALL),
      args: [modeField, field("to", leafView(ADDRESS, to)), field("value", leafView(UINT256, value)), field("data", bytesLeaf(data, decoded, place.markOpaque)), field("operation", leafView(UINT8, CALL))],
    };
  }
  if (callType === CALLTYPE_DELEGATECALL && payload.length >= 20) {
    const to = payload.slice(0, 20);
    const data = payload.slice(20);
    // A delegatecall: the rules of SPEC §5 apply as to any other.
    const decoded = readExecution({ to: bytesToHex(to), operation: DELEGATECALL, data }, depth, place.markOpaque, false, place.chain ?? null);
    return {
      ...base,
      summary: executionSummary(bytesToHex(to), null, DELEGATECALL),
      args: [modeField, field("to", leafView(ADDRESS, to)), field("data", bytesLeaf(data, decoded, place.markOpaque)), field("operation", leafView(UINT8, DELEGATECALL))],
    };
  }
  return null;
}

/** An ERC-7579 mode word the page reads in full: call type and exec type, and zero in bytes 2–31. */
export function isReadMode(word: Uint8Array): boolean {
  return word.length === 32 && word.subarray(2).every((byte) => byte === 0);
}

/**
 * The bytes32 values inside a decoded view that the page reads in full (ERC-7579 mode words whose
 * bytes 2–31 are zero), lowercase hex. A bytes32 literal equal to one is not opaque there.
 */
export function readWords(view: unknown, out: Set<string> = new Set()): Set<string> {
  if (Array.isArray(view)) {
    for (const item of view) readWords(item, out);
  } else if (typeof view === "object" && view !== null) {
    const object = view as Record<string, unknown>;
    if (object.mode !== undefined && Array.isArray(object.args)) {
      const mode = (object.args as FieldView[])[0]?.value;
      if (mode?.kind === "leaf" && mode.type === "bytes32" && /^0x[0-9a-f]{4}0{60}$/.test(mode.display)) out.add(mode.display);
    }
    for (const member of Object.values(object)) readWords(member, out);
  }
  return out;
}

interface BatchEntry {
  operation: number;
  to: Uint8Array;
  value: bigint;
  data: Uint8Array;
}

// Each entry: uint8 operation ‖ address to ‖ uint256 value ‖ uint256 length ‖ data, packed.
const ENTRY_HEADER = 1 + 20 + 32 + 32;

/** The entries of a multiSend payload, or null unless they consume the payload exactly. */
export function decodeBatch(payload: Uint8Array): BatchEntry[] | null {
  const entries: BatchEntry[] = [];
  let at = 0;
  while (at < payload.length) {
    if (payload.length - at < ENTRY_HEADER) {
      return null;
    }
    const start = at + ENTRY_HEADER;
    const length = bytesToBigint(payload.subarray(at + 53, start));
    if (length > BigInt(payload.length - start)) {
      return null;
    }
    const end = start + Number(length);
    entries.push({
      operation: payload[at]!,
      to: payload.slice(at + 1, at + 21),
      value: bytesToBigint(payload.subarray(at + 21, at + 53)),
      data: payload.slice(start, end),
    });
    at = end;
  }
  return entries;
}

/**
 * A multiSend view. `setup`: the batch a new Safe runs from `setup` (account creation), where an
 * entry may be a delegatecall: only bad_operation applies to the entries themselves, and their
 * data is read as calldata as usual.
 */
function multiSendView(payload: Uint8Array, entries: readonly BatchEntry[], depth: number, markOpaque: boolean, setup: boolean, chain: string | null = null): CallView {
  const views: ListView[] = entries.map((entry) => {
    const to = bytesToHex(entry.to);
    const operation = BigInt(entry.operation);
    let decoded: CallView | null;
    if (setup) {
      if (operation !== CALL && operation !== DELEGATECALL) {
        throw refused("bad_operation", operation.toString());
      }
      decoded = readSetupCall(to, operation, entry.data) ?? readCalldata(entry.data, { depth, target: to, markOpaque, chain });
    } else {
      decoded = readExecution({ to, operation, data: entry.data }, depth, markOpaque, true, chain);
    }
    return {
      kind: "list",
      type: "(uint8,address,uint256,uint256,bytes)",
      items: [
        field("operation", leafView(UINT8, operation)),
        field("to", leafView(ADDRESS, entry.to)),
        field("value", leafView(UINT256, entry.value)),
        field("length", leafView(UINT256, BigInt(entry.data.length))),
        field("data", bytesLeaf(entry.data, decoded, markOpaque)),
      ],
    };
  });
  return {
    function: nameView(MULTI_SEND, "page"),
    summary: `Batch of ${entries.length} transaction${entries.length === 1 ? "" : "s"}`,
    // The payload is shown whole; it is read in `entries`, so it is not opaque.
    args: [field("transactions", leafView(BYTES, payload))],
    entries: views,
  };
}

function readMultiSend(payload: Uint8Array, place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  const entries = decodeBatch(payload);
  return entries === null ? null : multiSendView(payload, entries, depth, place.markOpaque, false, place.chain ?? null);
}

function erc20Summary(fn: KnownFunction, values: AbiValue[], target: string | null): string {
  const hex = (i: number) => bytesToHex(values[i] as Uint8Array);
  const name = fn.signature.slice(0, fn.signature.indexOf("("));
  const token = `token ${target ?? "not known to the page"}`;
  const amount = `amount ${values[values.length - 1]} (base units)`;
  switch (name) {
    case "transfer":
      return `ERC-20 transfer: ${token}, → ${hex(0)}, ${amount}`;
    case "approve":
      return `ERC-20 approve: ${token}, spender ${hex(0)}, ${amount}`;
    default:
      return `ERC-20 transferFrom: ${token}, ${hex(0)} → ${hex(1)}, ${amount}`;
  }
}

/** The arguments of `data` as a call to `fn`, strictly decoded, or null (other selector, not canonical). */
function decodeCall(data: Uint8Array, fn: KnownFunction | undefined): AbiValue[] | null {
  if (fn === undefined || data.length < 4 || bytesToHex(data.subarray(0, 4)) !== fn.selector) {
    return null;
  }
  return abiDecodeStrict(fn.types, data.subarray(4));
}

/**
 * The page's reading of `data` as calldata it recognises, or null if it does not recognise it:
 * unknown selector, encoding that is not exactly canonical, malformed batch, or executions deeper
 * than MAX_EXECUTION_DEPTH. Throws `refused` when a rule of SPEC §5 applies inside.
 */
export function readCalldata(data: Uint8Array, place: Place): CallView | null {
  if (data.length < 4) {
    return null;
  }
  const fn = BY_SELECTOR.get(bytesToHex(data.subarray(0, 4)));
  const values = decodeCall(data, fn);
  if (fn === undefined || values === null) {
    return null;
  }
  switch (fn.role) {
    case "account":
      return readAccountCall(fn, values, place);
    case "execute":
      return readExecute(fn, values, place);
    case "executeBatch":
    case "executeArrays":
      return readExecuteBatch(fn, values, place);
    case "erc7579":
      return readErc7579(fn, values, place);
    case "batch":
      return readMultiSend(values[0] as Uint8Array, place);
    case "erc20": {
      const view: CallView = {
        function: nameView(fn.signature, "page"),
        summary: erc20Summary(fn, values, place.target),
        args: simpleArgs(fn, values, place),
      };
      // The token, when the page knows it on the chain that is signed (never by address alone).
      const token = place.chain != null && place.target !== null ? knownToken(place.chain, place.target) : null;
      if (token !== null) view.token = { symbol: token.symbol, decimals: token.decimals };
      return view;
    }
    case "dangerous":
      return {
        function: nameView(fn.signature, "page"),
        dangerous: true,
        summary: "Changes who controls the account",
        args: simpleArgs(fn, values, place),
      };
  }
}

// ---- account creation ----

/**
 * A setup call (SPEC §5) in the batch of a new Safe's `setup`, or null: only with its operation, to
 * the published address of SafeModuleSetup, SafeWebAuthnSharedSigner or SafeWebAuthnSignerFactory,
 * with that contract's call, strictly decoded. Read with any values; marked dangerous unless they
 * are the ones the page knows (the ERC-4337 module alone; the RIP-7212 verifiers): a module can do
 * anything with the account, and a verifier that accepts any signature gives it away.
 */
function readSetupCall(to: string, operation: bigint, data: Uint8Array): CallView | null {
  const setup = SETUP_CALLS.get(to);
  const fn = setup !== undefined && setup.operation === operation ? setup.fn : undefined;
  const values = decodeCall(data, fn);
  if (fn === undefined || values === null) {
    return null;
  }
  const name = nameView(fn.signature, "page");
  if (fn.signature === ENABLE_MODULES) {
    const modules = values[0] as Uint8Array[];
    const ordinary = modules.length === 1 && bytesToHex(modules[0]!) === SAFE_4337_MODULE;
    const list: ListView = { kind: "list", type: "address[]", items: modules.map((module) => ({ name: null, value: leafView(ADDRESS, module) })) };
    return {
      function: name,
      ...(ordinary ? {} : { dangerous: true as const }),
      summary: ordinary ? `Turns on Safe4337Module 0.3.0 (${SAFE_4337_MODULE}) for the new account` : "Turns on modules the page does not know for the new account: a module can do anything with it",
      args: [field("modules", list)],
    };
  }
  // configure((x, y, verifiers)) and createSigner(x, y, verifiers): static, so x and y are the words right after the selector.
  const verifiers = (fn.signature === CREATE_SIGNER ? values[2] : (values[0] as AbiValue[])[2]) as bigint;
  const ordinary = verifiers === WEBAUTHN_VERIFIERS;
  const what = fn.signature === CREATE_SIGNER ? "Makes the signer of one more passkey for the new account (whether it is an owner is setup's owners' to say)" : "Sets the passkey that signs for the new account";
  return {
    function: name,
    ...(ordinary ? {} : { dangerous: true as const }),
    summary: ordinary
      ? `${what}: public key x, y, checked by the P-256 verifier at 0x…0100 (RIP-7212)`
      : `${what}, with verifiers the page does not know: a verifier that accepts any signature gives the account away`,
    // The page's reading: the key's coordinates as 32-byte hex, as a public key is written.
    args: [field("x", leafView(BYTES32, data.slice(4, 36))), field("y", leafView(BYTES32, data.slice(36, 68))), field("verifiers", leafView(UINT176, verifiers))],
  };
}

/** The parts of a Safe initCode the page reads: factory ‖ createProxyWithNonce(singleton, setup(…), saltNonce). */
interface CreationParts {
  factory: Uint8Array;
  /** createProxyWithNonce calldata (initCode after the factory). */
  factoryCall: Uint8Array;
  proxy: AbiValue[];
  /** setup calldata (the initializer). */
  initializer: Uint8Array;
  setup: AbiValue[];
  /** setup's `data`, and its entries when it is a well-formed multiSend. */
  setupData: Uint8Array;
  batch: { payload: Uint8Array; entries: BatchEntry[] } | null;
}

function creationParts(initCode: Uint8Array): CreationParts | null {
  if (initCode.length < 20 + 4) {
    return null;
  }
  const factoryCall = initCode.slice(20);
  const proxy = decodeCall(factoryCall, CREATE_PROXY_FUNCTION);
  if (proxy === null) {
    return null;
  }
  const initializer = proxy[1] as Uint8Array;
  const setup = decodeCall(initializer, SETUP_FUNCTION);
  if (setup === null) {
    return null;
  }
  const setupData = setup[3] as Uint8Array;
  return { factory: initCode.slice(0, 20), factoryCall, proxy, initializer, setup, setupData, batch: multiSendPayload(setupData) };
}

/**
 * The byte strings a creation decodes in full (lowercase hex): initCode, the factory call, setup,
 * and setup's data and its payload when that is a multiSend. Null if `initCode` is not a creation.
 * A literal of the request equal to one of them is read, not opaque.
 */
export function creationRegions(initCode: Uint8Array): Set<string> | null {
  const parts = creationParts(initCode);
  if (parts === null) {
    return null;
  }
  const regions = [initCode, parts.factoryCall, parts.initializer];
  if (parts.batch !== null) {
    regions.push(parts.setupData, parts.batch.payload);
    // The data of each setup call the page reads in the batch.
    for (const entry of parts.batch.entries) {
      if (readSetupCall(bytesToHex(entry.to), BigInt(entry.operation), entry.data) !== null) regions.push(entry.data);
    }
  }
  return new Set(regions.map(bytesToHex));
}

/**
 * A SafeOp's initCode read as account creation (SPEC §5), or null when it is not
 * factory ‖ createProxyWithNonce(address,bytes,uint256) whose initializer is Safe's setup.
 *
 * `literal(bytes)` says whether the request wrote these exact bytes as a literal. Bytes inside that
 * the page cannot read are opaque when an enclosing part came from a literal (as for any calldata).
 * setup's `to` is delegatecalled by the new account with `data`: no delegatecall rule applies to it,
 * nor to the entries of its batch; their data is read as calldata as usual, and bad_operation holds.
 */
export function readCreation(initCode: Uint8Array, literal: (bytes: Uint8Array) => boolean): CallView | null {
  const parts = creationParts(initCode);
  if (parts === null) {
    return null;
  }
  const { proxy, setup } = parts;
  const markProxy = literal(initCode) || literal(parts.factoryCall);
  const markSetup = markProxy || literal(parts.initializer);
  const setupPlace: Place = { depth: 1, target: null, markOpaque: markSetup };
  let dataView: LeafView;
  if (parts.batch !== null) {
    const markBatch = markSetup || literal(parts.setupData) || literal(parts.batch.payload);
    const batch = multiSendView(parts.batch.payload, parts.batch.entries, 2, markBatch, true);
    dataView = bytesLeaf(parts.setupData, batch, markSetup);
  } else {
    // Only a batch is read here: other data is shown as bytes.
    dataView = bytesLeaf(parts.setupData, null, markSetup);
  }
  const setupView: CallView = {
    function: nameView(SAFE_SETUP, "page"),
    summary: "Sets up the new account: owners, threshold, setup call (delegatecall to `to` with `data`), fallback handler, payment",
    args: SETUP_FUNCTION.types.map((type, i) => field(SETUP_PARAMS[i]!, i === 3 ? dataView : argView(type, setup[i]!, setupPlace))),
  };
  const factory = bytesToHex(parts.factory);
  return {
    function: nameView(CREATE_PROXY, "page"),
    summary: `Creates the account: factory ${factory}, singleton ${bytesToHex(proxy[0] as Uint8Array)}`,
    args: [
      field("singleton", leafView(ADDRESS, proxy[0]!)),
      field("initializer", bytesLeaf(parts.initializer, setupView, markProxy)),
      field("saltNonce", leafView(UINT256, proxy[2]!)),
    ],
    creation: { factory },
  };
}

// Calldata the page recognises (SPEC §4, §5), read from bytes by selector and decoded strictly,
// whatever produced the bytes. Reading an execution applies the execution rules of SPEC §5:
// it throws RecipeError("refused", reason) for bad_operation, delegatecall_target,
// delegatecall_data and delegatecall_in_batch.

import { abiDecodeStrict } from "./abi-decode.ts";
import { type AbiValue, functionSelector } from "./abi-encode.ts";
import { type ElementaryType, parseFunctionSignature } from "./abi-types.ts";
import { bytesToBigint, bytesToHex } from "./bytes.ts";
import { leafView, nameView } from "./display.ts";
import { refused } from "./errors.ts";
import type { CallView, FieldView, LeafView, ListView } from "./view-types.ts";

/** SPEC §5: executions nest at most 8 deep. */
export const MAX_EXECUTION_DEPTH = 8;

/** SPEC §5: the only delegatecall targets the page accepts (lowercase). */
export const DELEGATECALL_TARGETS: ReadonlyMap<string, string> = new Map([
  ["0x38869bf66a61cf6bdb996a6ae40d5853fd43b526", "MultiSend"],
  ["0x9641d764fc13c8b624c04430c7356c1c7c8102e2", "MultiSendCallOnly"],
]);

export const MULTI_SEND = "multiSend(bytes)";
const MULTI_SEND_SELECTOR = bytesToHex(functionSelector(MULTI_SEND));

type Role = "erc20" | "dangerous" | "account" | "batch";

/** The functions the page recognises, with the parameter names it shows. */
const FUNCTIONS: readonly { signature: string; role: Role; params: readonly string[] }[] = [
  { signature: "transfer(address,uint256)", role: "erc20", params: ["to", "amount"] },
  { signature: "approve(address,uint256)", role: "erc20", params: ["spender", "amount"] },
  { signature: "transferFrom(address,address,uint256)", role: "erc20", params: ["from", "to", "amount"] },
  { signature: "addOwnerWithThreshold(address,uint256)", role: "dangerous", params: ["owner", "threshold"] },
  { signature: "removeOwner(address,address,uint256)", role: "dangerous", params: ["prevOwner", "owner", "threshold"] },
  { signature: "swapOwner(address,address,address)", role: "dangerous", params: ["prevOwner", "oldOwner", "newOwner"] },
  { signature: "changeThreshold(uint256)", role: "dangerous", params: ["threshold"] },
  { signature: "enableModule(address)", role: "dangerous", params: ["module"] },
  { signature: "disableModule(address,address)", role: "dangerous", params: ["prevModule", "module"] },
  { signature: "setGuard(address)", role: "dangerous", params: ["guard"] },
  { signature: "setFallbackHandler(address)", role: "dangerous", params: ["handler"] },
  { signature: MULTI_SEND, role: "batch", params: ["transactions"] },
  // Account calls: the first four parameters are always (to, value, data, operation).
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
];

interface KnownFunction {
  signature: string;
  role: Role;
  params: readonly string[];
  types: ElementaryType[];
}

const BY_SELECTOR: ReadonlyMap<string, KnownFunction> = new Map(
  FUNCTIONS.map((entry) => [
    bytesToHex(functionSelector(entry.signature)),
    { ...entry, types: parseFunctionSignature(entry.signature).params as ElementaryType[] },
  ]),
);

const RECOGNISED = new Set(FUNCTIONS.map((entry) => entry.signature));

/** True if the page recognises this exact signature, which makes its name a page fact. */
export function isRecognisedSignature(signature: string): boolean {
  return RECOGNISED.has(signature);
}

const BYTES: ElementaryType = { kind: "bytes" };
const ADDRESS: ElementaryType = { kind: "address" };
const UINT8: ElementaryType = { kind: "uint", bits: 8 };
const UINT256: ElementaryType = { kind: "uint", bits: 256 };

const CALL = 0n;
const DELEGATECALL = 1n;

/** Where a piece of calldata sits. */
export interface Place {
  /** How many executions enclose the bytes (0 outside any). */
  depth: number;
  /** The address the calldata is sent to, when the page knows it. */
  target: string | null;
  /** Mark bytes inside that the page cannot read as opaque: true when the calldata is a literal. */
  markOpaque: boolean;
}

/** An execution of SPEC §5. */
export interface Execution {
  to: string;
  operation: bigint;
  data: Uint8Array;
}

function field(name: string, value: LeafView): FieldView {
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

/** True if `data` is a well-formed multiSend(bytes) whose entries the page can read at this depth. */
function isReadableMultiSend(data: Uint8Array, depth: number): boolean {
  if (depth + 1 > MAX_EXECUTION_DEPTH || data.length < 4 || bytesToHex(data.subarray(0, 4)) !== MULTI_SEND_SELECTOR) {
    return false;
  }
  const values = abiDecodeStrict([BYTES], data.subarray(4));
  return values !== null && decodeBatch(values[0] as Uint8Array) !== null;
}

/**
 * Applies the execution rules of SPEC §5 and returns the page's reading of the execution's data
 * (null if unrecognised). `depth` is the depth of this execution (1 for the outermost).
 * Order for one execution: bad_operation, delegatecall_target, delegatecall_data,
 * delegatecall_in_batch; only then is the data read, and the rules inside it applied.
 */
export function readExecution(execution: Execution, depth: number, markOpaque: boolean, inBatch = false): CallView | null {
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
  return readCalldata(data, { depth, target: to, markOpaque });
}

function executionSummary(to: string, value: bigint, operation: bigint): string {
  const kind = operation === DELEGATECALL ? `delegatecall to ${DELEGATECALL_TARGETS.get(to)} ${to}` : `call to ${to}`;
  return `Account executes: ${kind}, value ${value} (base units)`;
}

function readAccountCall(known: KnownFunction, values: AbiValue[], place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  const to = bytesToHex(values[0] as Uint8Array);
  const value = values[1] as bigint;
  const data = values[2] as Uint8Array;
  const operation = values[3] as bigint;
  const decodedData = readExecution({ to, operation, data }, depth, place.markOpaque);
  const args = known.types.map((type, i) => {
    const arg = values[i]!;
    if (i === 2) {
      return field(known.params[i]!, bytesLeaf(data, decodedData, place.markOpaque));
    }
    if (type.kind === "bytes") {
      // Any other bytes argument (execTransaction's signatures) is read as calldata too.
      const decoded = readCalldata(arg as Uint8Array, { ...place, target: null });
      return field(known.params[i]!, bytesLeaf(arg as Uint8Array, decoded, place.markOpaque));
    }
    return field(known.params[i]!, leafView(type, arg));
  });
  return { function: nameView(known.signature, "page"), summary: executionSummary(to, value, operation), args };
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

function readMultiSend(known: KnownFunction, payload: Uint8Array, place: Place): CallView | null {
  const depth = place.depth + 1;
  if (depth > MAX_EXECUTION_DEPTH) {
    return null;
  }
  const entries = decodeBatch(payload);
  if (entries === null) {
    return null;
  }
  const views: ListView[] = entries.map((entry) => {
    const to = bytesToHex(entry.to);
    const decoded = readExecution({ to, operation: BigInt(entry.operation), data: entry.data }, depth, place.markOpaque, true);
    return {
      kind: "list",
      type: "(uint8,address,uint256,uint256,bytes)",
      items: [
        field("operation", leafView(UINT8, BigInt(entry.operation))),
        field("to", leafView(ADDRESS, entry.to)),
        field("value", leafView(UINT256, entry.value)),
        field("length", leafView(UINT256, BigInt(entry.data.length))),
        field("data", bytesLeaf(entry.data, decoded, place.markOpaque)),
      ],
    };
  });
  return {
    function: nameView(known.signature, "page"),
    summary: `Batch of ${entries.length} transaction${entries.length === 1 ? "" : "s"}`,
    // The payload is shown whole; it is read in `entries`, so it is not opaque.
    args: [field(known.params[0]!, leafView(BYTES, payload))],
    entries: views,
  };
}

function erc20Summary(known: KnownFunction, values: AbiValue[], target: string | null): string {
  const hex = (i: number) => bytesToHex(values[i] as Uint8Array);
  const name = known.signature.slice(0, known.signature.indexOf("("));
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

function simpleArgs(known: KnownFunction, values: AbiValue[]): FieldView[] {
  return known.types.map((type, i) => field(known.params[i]!, leafView(type, values[i]!)));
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
  const known = BY_SELECTOR.get(bytesToHex(data.subarray(0, 4)));
  if (known === undefined) {
    return null;
  }
  const values = abiDecodeStrict(known.types, data.subarray(4));
  if (values === null) {
    return null;
  }
  switch (known.role) {
    case "account":
      return readAccountCall(known, values, place);
    case "batch":
      return readMultiSend(known, values[0] as Uint8Array, place);
    case "erc20":
      return {
        function: nameView(known.signature, "page"),
        summary: erc20Summary(known, values, place.target),
        args: simpleArgs(known, values),
      };
    case "dangerous":
      return {
        function: nameView(known.signature, "page"),
        dangerous: true,
        summary: "Changes who controls the account",
        args: simpleArgs(known, values),
      };
  }
}

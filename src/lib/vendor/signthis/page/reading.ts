// Vendored from signthis.dev src/page/reading.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// What the first screen says: the substance of a recipe, found by walking through the wrappers
// the page recognises by structure. Pure, no DOM. It only picks values out of the core's view
// model and computes from them; the full tree is always shown as well (SPEC §4: a description
// adds to the full display and never replaces it).
//
//   SafeMessage   → what is inside: a message, typed data, a SafeTx (multisig approval), …
//   SafeOp/SafeTx → the executions, one line per innermost call, batches as numbered entries;
//                   for a SafeOp that creates the account, the creation first
//   anything else → the executions and dangerous calls the page read inside it, if any (e.g. the
//                   calldata inside a userOpHash); otherwise its values are the substance (the tree, opened)

import { type CallView, type FieldView, formatUnits, type ListView, type NetworkView, type RecipeView, type SignedTokens, type StepView, type TokenAmount, type ValueView } from "../core/index.ts";

export type Eip712Step = Extract<StepView, { op: "eip712" }>;
export type CallStep = Extract<StepView, { op: "call" }>;

/** A wrapper the page walked through, outermost first. Its values are signed. */
export interface Wrapper {
  kind: "SafeMessage" | "SafeOp" | "SafeTx";
  /** The account: `safe` of a SafeOp, the domain's verifyingContract otherwise. */
  account: string | null;
  chainId: string | null;
  /** The network the chain id names, when the page knows it (the core's page fact). */
  network: NetworkView | null;
}

/** A chain's own coin, as the core names it for a network the page knows. */
export type Coin = NonNullable<NetworkView["coin"]>;

/**
 * One execution, read from signed bytes. `to` is the address called, `value` the native value
 * sent with it in wei (decimal), null where the page has no value for it.
 */
export type Line =
  /** A call the page recognised and decoded (ERC-20, a change of owners, …). `delegate`: made by delegatecall (only in an account's setup). */
  | { kind: "call"; to: string | null; value: string | null; call: CallView; delegate?: true }
  /** No data: only native value moves. */
  | { kind: "send"; to: string; value: string }
  /**
   * Data the page does not recognise. `opaque` is the core's mark (SPEC §4). `delegate`: made by
   * delegatecall (only in an account's setup). `written`: the data was written in the request as a
   * call step the page does not recognise; its function name and argument names are claims.
   */
  | { kind: "unread"; to: string | null; value: string | null; bytes: number; opaque: boolean; delegate?: true; written?: CallStep }
  /**
   * Each entry is one execution: multiSend (run by delegatecall when `delegate`, else sent
   * through `to`), or `own`: an account's own batch (executeBatch, an ERC-7579 batch).
   */
  | { kind: "batch"; to: string | null; value: string | null; delegate: boolean; own?: true; entries: Line[] }
  /** Another account's execute function: that account executes `inner`. */
  | { kind: "account"; to: string | null; value: string | null; call: CallView; inner: Line; extra: FieldView[] };

/** A SafeTx that pays a gas refund (gasPrice above 0): the signed values that decide it. */
export interface Refund {
  gasPrice: string;
  baseGas: string | null;
  safeTxGas: string | null;
  gasToken: string | null;
  refundReceiver: string | null;
}

export type Substance =
  /** `found`: no wrapper says whose these executions are; the page read them inside the values signed. */
  | { kind: "actions"; lines: Line[]; refund: Refund | null; found?: true }
  /** An eip191 message: text when printable, else its bytes. */
  | { kind: "message"; value: ValueView }
  /** EIP-712 typed data that is not a wrapper: its type, domain and every field. */
  | { kind: "typed"; step: Eip712Step }
  /** A `text` challenge, shown whole. */
  | { kind: "text"; text: string }
  /** Nothing recognised: these values are the substance. */
  | { kind: "values"; value: ValueView };

/** The most a SafeOp can cost in network fees, in wei: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas. */
export interface Fee {
  wei: string;
  /** paymasterAndData is not empty: a paymaster is named and may pay instead. */
  paymaster: boolean;
}

/** A SafeOp whose initCode creates the account (SPEC §5): who will control it, and what its setup runs. */
export interface Creation {
  factory: string;
  singleton: string | null;
  owners: string[];
  threshold: string | null;
  fallbackHandler: string | null;
  /** setup's delegatecall to `to` with `data`; null when `to` is the zero address (no call). */
  setup: Line | null;
  /** A payment for the creation; null when `payment` is 0. */
  payment: { token: string; amount: string; receiver: string } | null;
}

export interface Reading {
  wrappers: Wrapper[];
  substance: Substance;
  /** For a SafeOp. */
  fee: Fee | null;
  /** For a SafeOp: validUntil as UTC, and validAfter only when it is not 0. */
  expiry: { after: string | null; until: string | null } | null;
  /** For a SafeOp whose initCode creates the account. */
  creation: Creation | null;
  /** For a SafeOp with initCode the page does not read as a creation: it deploys the account first. */
  deploys: { bytes: number; opaque: boolean } | null;
  /**
   * The coin native values and the fee are paid in: the coin of the network a SafeOp's or SafeTx's
   * domain names, when the page knows it; null otherwise (values found inside a hash, an unknown chain).
   */
  coin: Coin | null;
}

// ---- small helpers ----

function field(items: readonly FieldView[], name: string): ValueView | null {
  return items.find((item) => item.name?.text === name)?.value ?? null;
}

/** The display string of a single value (a literal or a step's result), or null for a list. */
function display(value: ValueView | null): string | null {
  return value === null || value.kind === "list" ? null : value.display;
}

function decodedOf(value: ValueView): CallView | null {
  return value.kind === "list" ? null : (value.decoded ?? null);
}

function bytesOf(value: ValueView): number {
  return value.kind === "list" ? 0 : (value.bytes ?? 0);
}

/**
 * The account calls of SPEC §5: the account executes what is inside. The core names an
 * execution's parts (to, value, data, operation) in `args`, or lists a batch in `entries`.
 */
const ACCOUNT_CALLS = new Set([
  "executeUserOp(address,uint256,bytes,uint8)",
  "executeUserOpWithErrorString(address,uint256,bytes,uint8)",
  "execTransactionFromModule(address,uint256,bytes,uint8)",
  "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)",
  "execute(address,uint256,bytes)",
  "executeBatch((address,uint256,bytes)[])",
  "executeBatch(address[],bytes[])",
  "executeBatch(address[],uint256[],bytes[])",
  "execute(bytes32,bytes)",
]);

const MULTI_SEND = "multiSend(bytes)";

/** The arguments of an account call that are its execution, not further values signed with it. */
const EXECUTION_ARGS = new Set(["to", "value", "data", "operation", "mode"]);

function isAccountCall(call: CallView): boolean {
  return call.function.source === "page" && ACCOUNT_CALLS.has(call.function.text);
}

/** An execution the page reads (an account call or a multiSend), as opposed to a call it only names. */
function isExecution(call: CallView): boolean {
  return isAccountCall(call) || (call.function.source === "page" && call.function.text === MULTI_SEND);
}

// ---- executions ----

/**
 * Hex of every value the core marked opaque. Decoded calldata is read from bytes, so an unread
 * call inside it carries no mark of its own; the mark sits on the literal the request wrote. The
 * same bytes are the same unreadable content, so the line carries the mark too.
 */
export function opaqueHex(root: unknown): Set<string> {
  const found = new Set<string>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (typeof value === "object" && value !== null) {
      const object = value as Record<string, unknown>;
      if (object.opaque === true && typeof object.display === "string") found.add(object.display);
      Object.values(object).forEach(visit);
    }
  };
  visit(root);
  return found;
}

/**
 * Every call step the request wrote, by the hex of its result. Calldata the page decoded is read
 * from bytes, so a call it cannot read inside it has lost the request's own form; the same bytes
 * are that call, so a line can still name the function the request wrote (a claim).
 */
export function writtenCalls(root: unknown): Map<string, CallStep> {
  const found = new Map<string, CallStep>();
  const visit = (value: unknown): void => {
    if (Array.isArray(value)) {
      value.forEach(visit);
    } else if (typeof value === "object" && value !== null) {
      const object = value as Record<string, unknown>;
      if (object.kind === "step" && object.op === "call" && typeof object.display === "string" && !found.has(object.display)) found.set(object.display, object as unknown as CallStep);
      Object.values(object).forEach(visit);
    }
  };
  visit(root);
  return found;
}

/** What the lines are read with: the opaque marks (opaqueHex) and the calls as written (writtenCalls). */
interface Known {
  opaque: ReadonlySet<string>;
  written: ReadonlyMap<string, CallStep>;
}

/** One execution (to, value, operation, data) as a line. `opaque`: from opaqueHex(); `written`: from writtenCalls(). */
export function executionLine(
  to: string | null,
  value: string | null,
  operation: string | null,
  data: ValueView,
  opaque: ReadonlySet<string>,
  written: ReadonlyMap<string, CallStep> = new Map(),
): Line {
  const known: Known = { opaque, written };
  const decoded = decodedOf(data);
  const delegate = operation === "1";
  if (decoded === null) {
    if (bytesOf(data) === 0 && to !== null && !delegate) {
      return { kind: "send", to, value: value ?? "0" };
    }
    const marked = data.kind !== "list" && ((data.kind === "leaf" && data.opaque === true) || opaque.has(data.display));
    const line: Line = { kind: "unread", to, value, bytes: bytesOf(data), opaque: marked };
    if (delegate) line.delegate = true;
    const step = data.kind === "step" && data.op === "call" ? data : data.kind === "leaf" ? written.get(data.display) : undefined;
    if (step !== undefined) line.written = step;
    return line;
  }
  return callLine(to, value, delegate, decoded, known);
}

function callLine(to: string | null, value: string | null, delegate: boolean, call: CallView, known: Known): Line {
  const entries = (call.entries ?? []).map((entry) => entryLine(entry, known));
  if (call.entries !== undefined && !isAccountCall(call)) {
    return { kind: "batch", to, value, delegate, entries };
  }
  if (isAccountCall(call)) {
    const extra = call.args.filter((arg) => arg.name === null || !EXECUTION_ARGS.has(arg.name.text));
    if (call.entries !== undefined) {
      // The account's own batch: the account makes each call itself.
      return { kind: "account", to, value, call, inner: { kind: "batch", to: null, value: null, delegate: false, own: true, entries }, extra };
    }
    const data = field(call.args, "data");
    const inner =
      data === null
        ? ({ kind: "unread", to: null, value: null, bytes: 0, opaque: false } as const)
        : executionLine(display(field(call.args, "to")), display(field(call.args, "value")), display(field(call.args, "operation")), data, known.opaque, known.written);
    return { kind: "account", to, value, call, inner, extra };
  }
  return delegate ? { kind: "call", to, value, call, delegate: true } : { kind: "call", to, value, call };
}

function entryLine(entry: ListView, known: Known): Line {
  const data = field(entry.items, "data");
  const to = display(field(entry.items, "to"));
  const value = display(field(entry.items, "value"));
  const operation = display(field(entry.items, "operation"));
  return data === null ? { kind: "unread", to, value, bytes: 0, opaque: false } : executionLine(to, value, operation, data, known.opaque, known.written);
}

/**
 * A SafeOp's callData is called on the account itself. When it is the account's own execute
 * function, the account executes what is inside, so that is the line.
 */
function safeOpLines(step: Eip712Step, known: Known): Line[] {
  const safe = display(field(step.message.items, "safe"));
  const callData = field(step.message.items, "callData");
  if (callData === null) {
    return [];
  }
  const decoded = decodedOf(callData);
  if (decoded !== null && isAccountCall(decoded)) {
    const inner = callLine(safe, null, false, decoded, known);
    return inner.kind === "account" ? [inner.inner] : [inner];
  }
  return [executionLine(safe, null, "0", callData, known.opaque, known.written)];
}

function safeTxLines(step: Eip712Step, known: Known): Line[] {
  const items = step.message.items;
  const data = field(items, "data");
  return data === null ? [] : [executionLine(display(field(items, "to")), display(field(items, "value")), display(field(items, "operation")), data, known.opaque, known.written)];
}

/** A SafeOp whose initCode the core read as account creation: the values that decide who controls it. */
function creationOf(step: Eip712Step, known: Known): Creation | null {
  const initCode = field(step.message.items, "initCode");
  const call = initCode === null ? null : decodedOf(initCode);
  if (call === null || call.creation === undefined) {
    return null;
  }
  const initializer = field(call.args, "initializer");
  const setup = initializer === null ? null : decodedOf(initializer);
  const arg = (name: string) => (setup === null ? null : display(field(setup.args, name)));
  const owners = setup === null ? null : field(setup.args, "owners");
  const to = arg("to");
  const data = setup === null ? null : field(setup.args, "data");
  const payment = arg("payment");
  return {
    factory: call.creation.factory,
    singleton: display(field(call.args, "singleton")),
    owners: owners !== null && owners.kind === "list" ? owners.items.map((item) => display(item.value) ?? "") : [],
    threshold: arg("threshold"),
    fallbackHandler: arg("fallbackHandler"),
    // Safe's setup delegatecalls `to` with `data` unless `to` is the zero address.
    setup: to === null || data === null || /^0x0{40}$/.test(to) ? null : executionLine(to, null, "1", data, known.opaque, known.written),
    payment: payment === null || payment === "0" ? null : { token: arg("paymentToken") ?? "", amount: payment, receiver: arg("paymentReceiver") ?? "" },
  };
}

/** A SafeOp whose initCode is not empty, and not read as a creation, also deploys the account: its length, and whether it is opaque. */
function deploysOf(step: Eip712Step): { bytes: number; opaque: boolean } | null {
  const initCode = field(step.message.items, "initCode");
  if (initCode === null || bytesOf(initCode) === 0 || decodedOf(initCode)?.creation !== undefined) {
    return null;
  }
  // Opaque if any value it is built from is.
  return { bytes: bytesOf(initCode), opaque: opaqueHex(initCode).size > 0 };
}

function refundOf(step: Eip712Step): Refund | null {
  const items = step.message.items;
  const gasPrice = display(field(items, "gasPrice"));
  if (gasPrice === null || gasPrice === "0") {
    return null;
  }
  return {
    gasPrice,
    baseGas: display(field(items, "baseGas")),
    safeTxGas: display(field(items, "safeTxGas")),
    gasToken: display(field(items, "gasToken")),
    refundReceiver: display(field(items, "refundReceiver")),
  };
}

// ---- SafeOp facts ----

const DECIMAL = /^(0|[1-9][0-9]*)$/;

/** (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas, with bigint; null if a value is missing. */
export function maxFee(step: Eip712Step): Fee | null {
  const items = step.message.items;
  const parts = ["verificationGasLimit", "callGasLimit", "preVerificationGas", "maxFeePerGas"].map((name) => display(field(items, name)));
  if (parts.some((part) => part === null || !DECIMAL.test(part))) {
    return null;
  }
  const [verification, call, preVerification, feePerGas] = parts.map((part) => BigInt(part!)) as [bigint, bigint, bigint, bigint];
  const paymaster = field(items, "paymasterAndData");
  return {
    wei: ((verification + call + preVerification) * feePerGas).toString(),
    paymaster: paymaster !== null && bytesOf(paymaster) > 0,
  };
}

function expiryOf(step: Eip712Step): { after: string | null; until: string | null } {
  const time = (name: string): string | null => {
    const value = field(step.message.items, name);
    return value !== null && value.kind === "leaf" && value.time !== undefined && value.display !== "0" ? value.time : null;
  };
  return { after: time("validAfter"), until: time("validUntil") };
}

// ---- wrappers ----

function domainValue(step: Eip712Step, name: string): string | null {
  return display(field(step.domain, name));
}

/** SafeMessage by structure: that primary type with exactly one field, `message: bytes`. */
function isSafeMessage(step: Eip712Step): boolean {
  const items = step.message.items;
  return step.primaryType.text === "SafeMessage" && items.length === 1 && items[0]!.name?.text === "message" && items[0]!.value.type === "bytes";
}

/** A SafeMessage holds `abi.encode(hash)` for EIP-1271: one item, which is what was signed. */
function unwrapAbi(value: ValueView): ValueView {
  return value.kind === "step" && value.op === "abi" && value.items.length === 1 ? value.items[0]!.value : value;
}

const HASH_OPS = new Set(["keccak256", "sha256", "eip191", "eip712"]);

/**
 * The executions and dangerous calls the page decoded inside `value`, in display order, as lines;
 * and a recognised execution call written as a step that the page could not read (e.g. an
 * ERC-7579 call type it does not read), as an unread line. Bytes are decoded once, so a decoded
 * region is not searched again; below a hashing step decoding starts afresh, and so does this.
 */
function foundLines(value: ValueView, known: Known): Line[] {
  const lines: Line[] = [];
  const visit = (node: unknown, inDecoded: boolean): void => {
    if (Array.isArray(node)) {
      node.forEach((item) => visit(item, inDecoded));
      return;
    }
    if (typeof node !== "object" || node === null) return;
    const object = node as Record<string, unknown>;
    const decoded = object.decoded as CallView | undefined;
    if (decoded !== undefined && (isExecution(decoded) || decoded.dangerous === true)) {
      const line = callLine(null, null, false, decoded, known);
      lines.push(line.kind === "account" ? line.inner : line);
    }
    const step = object.kind === "step" ? (object as unknown as StepView) : null;
    if (step !== null && step.op === "call" && decoded === undefined && !inDecoded && ACCOUNT_CALLS.has(step.function.text) && step.function.source === "page") {
      lines.push({ kind: "unread", to: null, value: null, bytes: step.bytes, opaque: false, written: step });
    }
    const inner = step !== null && HASH_OPS.has(step.op) ? false : inDecoded || decoded !== undefined;
    for (const [key, member] of Object.entries(object)) {
      if (key !== "decoded") visit(member, inner);
    }
  };
  visit(value, false);
  return lines;
}

/** A value with nothing recognised around it: the calls found inside, or the values themselves. */
function valuesOrFound(value: ValueView, known: Known): Substance {
  const lines = foundLines(value, known);
  return lines.length > 0 ? { kind: "actions", lines, refund: null, found: true } : { kind: "values", value };
}

/** The substance of a recipe, and the wrappers walked through to reach it. */
export function readingOf(view: RecipeView): Reading {
  const reading: Reading = { wrappers: [], substance: { kind: "values", value: view.root }, fee: null, expiry: null, creation: null, deploys: null, coin: null };
  const known: Known = { opaque: opaqueHex(view.root), written: writtenCalls(view.root) };
  let value: ValueView = view.root;
  // Wrappers nest at most as deep as the recipe; the loop ends at the first value that is not one.
  for (;;) {
    if (value.kind !== "step") {
      reading.substance = valuesOrFound(value, known);
      return reading;
    }
    switch (value.op) {
      case "eip712": {
        const chainId = domainValue(value, "chainId");
        const network = value.network ?? null;
        if (isSafeMessage(value)) {
          reading.wrappers.push({ kind: "SafeMessage", account: domainValue(value, "verifyingContract"), chainId, network });
          value = unwrapAbi(value.message.items[0]!.value);
          continue;
        }
        if (value.shape === "SafeOp") {
          reading.wrappers.push({ kind: "SafeOp", account: display(field(value.message.items, "safe")), chainId, network });
          reading.coin = network?.coin ?? null;
          reading.substance = { kind: "actions", lines: safeOpLines(value, known), refund: null };
          reading.fee = maxFee(value);
          reading.expiry = expiryOf(value);
          reading.creation = creationOf(value, known);
          reading.deploys = deploysOf(value);
          return reading;
        }
        if (value.shape === "SafeTx") {
          reading.wrappers.push({ kind: "SafeTx", account: domainValue(value, "verifyingContract"), chainId, network });
          reading.coin = network?.coin ?? null;
          reading.substance = { kind: "actions", lines: safeTxLines(value, known), refund: refundOf(value) };
          return reading;
        }
        reading.substance = { kind: "typed", step: value };
        return reading;
      }
      case "eip191":
        reading.substance = { kind: "message", value: value.message };
        return reading;
      case "text":
        reading.substance = { kind: "text", text: value.text };
        return reading;
      default:
        reading.substance = valuesOrFound(value, known);
        return reading;
    }
  }
}

/** True when the page recognised nothing: the tree itself is the substance, so it opens. */
export function treeIsSubstance(view: RecipeView, reading: Reading): boolean {
  return reading.substance.kind === "values" && reading.substance.value === view.root;
}

/** Calls the page cannot read and that the core did not mark opaque (their parts are written in the request). */
export function unreadCalls(lines: readonly Line[]): number {
  let count = 0;
  for (const line of lines) {
    if (line.kind === "unread" && !line.opaque) count++;
    if (line.kind === "batch") count += unreadCalls(line.entries);
    if (line.kind === "account") count += unreadCalls([line.inner]);
  }
  return count;
}

/** Every execution the first screen shows, outermost: a creation's setup first (it runs first), then the actions. */
export function shownLines(reading: Reading): Line[] {
  const setup = reading.creation?.setup ?? null;
  return [...(setup === null ? [] : [setup]), ...(reading.substance.kind === "actions" ? reading.substance.lines : [])];
}

/** Every line, depth first: for checks over the whole list. */
export function allLines(lines: readonly Line[]): Line[] {
  return lines.flatMap((line) => [line, ...(line.kind === "batch" ? allLines(line.entries) : line.kind === "account" ? allLines([line.inner]) : [])]);
}

// ---- what the request moves, in the table's units (SPEC §4.3) ----

const TOKEN_CALLS = new Set(["transfer(address,uint256)", "approve(address,uint256)", "transferFrom(address,address,uint256)"]);
const MAX_UINT256 = ((1n << 256n) - 1n).toString();

/** A value sent with a container (a batch, another account's call) moves the chain's coin too: not read here. */
const nothing = (value: string | null) => value === null || value === "0";

/**
 * What the request moves in tokens and coins of the table (core SignedTokens), for comparing the
 * requester's claims with it; null unless every execution the first screen shows is a transfer,
 * approve or transferFrom of a token the page names, or a send of a coin it names, and nothing
 * else moves value: no account deployed by unread initCode, no creation payment, no gas refund.
 * Then the amounts are everything the request moves, and a claim that names something else is a
 * definite difference.
 */
export function signedTokens(reading: Reading): SignedTokens | null {
  if (reading.substance.kind !== "actions" || reading.substance.refund !== null || reading.deploys !== null || (reading.creation !== null && reading.creation.payment !== null)) return null;
  const coin = reading.coin;
  const amounts: TokenAmount[] = [];
  for (const line of allLines(shownLines(reading))) {
    switch (line.kind) {
      case "batch":
      case "account":
        if (!nothing(line.value)) return null;
        break;
      case "send":
        if (coin === null) return null;
        amounts.push({ symbol: coin.symbol, amount: formatUnits(line.value, coin.decimals) });
        break;
      case "call": {
        const call = line.call;
        const amount = display(field(call.args, "amount"));
        if (line.delegate === true || !nothing(line.value) || call.token === undefined || call.function.source !== "page" || !TOKEN_CALLS.has(call.function.text) || amount === null) return null;
        amounts.push({ symbol: call.token.symbol, amount: amount === MAX_UINT256 ? null : formatUnits(amount, call.token.decimals) });
        break;
      }
      case "unread":
        return null;
    }
  }
  if (amounts.length === 0) return null;
  const fee = reading.fee === null || coin === null ? null : formatUnits(reading.fee.wei, coin.decimals);
  return { amounts, coin: coin === null ? null : { symbol: coin.symbol, fee } };
}

// ---- plain words ----

/** The values a sentence about a recognised call can name: its decoded arguments, and the address called. */
export function callValues(line: { to: string | null; call: CallView }): Record<string, string> {
  const values: Record<string, string> = {};
  for (const arg of line.call.args) {
    const shown = display(arg.value);
    if (arg.name !== null && shown !== null) values[arg.name.text] = shown;
  }
  if (line.to !== null) {
    values.token = line.to;
    values.account = line.to;
  }
  return values;
}

/** The function name without its parameter list, e.g. "transfer". */
export function functionName(call: CallView): string {
  const text = call.function.text;
  const open = text.indexOf("(");
  return open < 0 ? text : text.slice(0, open);
}

/** A piece of a filled template: words of the language, or a value in a named slot. */
export type Part = { text: string } | { value: string; slot: string };

/**
 * Fills "{name}" slots with values, keeping each value apart from the words so that it can be
 * shown as a value. A slot with no value is an error: a sentence must never show a gap.
 */
export function fill(template: string, values: Record<string, string>): Part[] {
  const parts: Part[] = [];
  let at = 0;
  for (const match of template.matchAll(/\{([a-zA-Z]+)\}/g)) {
    const value = values[match[1]!];
    if (value === undefined) {
      throw new Error(`no value for {${match[1]}}`);
    }
    if (match.index > at) parts.push({ text: template.slice(at, match.index) });
    parts.push({ value, slot: match[1]! });
    at = match.index + match[0].length;
  }
  if (at < template.length) parts.push({ text: template.slice(at) });
  return parts;
}

/**
 * An address or other short hex value split for reading: "0x" and the first four digits, then
 * groups of four. The groups are shown with space between them and the line may break only
 * there; copying gives the value whole. Nothing is left out.
 */
export function hexGroups(hex: string): string[] {
  if (!/^0x[0-9a-f]+$/.test(hex) || hex.length < 14) return [hex];
  const digits = hex.slice(2);
  const groups = [`0x${digits.slice(0, 4)}`];
  for (let i = 4; i < digits.length; i += 4) groups.push(digits.slice(i, i + 4));
  return groups;
}

/** "2027-01-15T08:30:00Z" → "2027-01-15 08:30 UTC"; seconds are kept unless they are 00. */
export function plainTime(iso: string): string {
  return iso.replace("T", " ").replace(/(\d\d:\d\d):00Z$/, "$1Z").replace(/Z$/, " UTC");
}

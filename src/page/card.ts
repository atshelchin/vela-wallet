// The action card of the first screen (SPEC §4), a slip: a headline that names the action, the one
// value the eye should land on set large (slipOf), the others labelled; the context (account,
// chain, expiry, fee) in small print at its foot.
// Pure, no DOM: it only picks values out of the reading (reading.ts) and gives each one a label.
// Every value it shows is read from what is signed, or is the page's own (the passkey's site, a
// token or network the core names from the table built into the page: an amount in the token's
// units beside the signed integer, never instead of it); the one exception, the passkey's name, is
// marked as the requester's suggestion. Everything the card leaves out is under Details, in the full tree.

import { type CallView, type FieldView, formatUnits, type NetworkView, type Prepared, type ValueView } from "../core/index.ts";
import { CALL_NAMES, type CallWords } from "./i18n.ts";
import { type Coin, type Creation, functionName, type Line, type Reading, treeIsSubstance, type Wrapper } from "./reading.ts";
import { countValues } from "./view-model.ts";

/** The largest number in a uint256: an approval of this much has no limit. */
export const MAX_UINT256 = ((1n << 256n) - 1n).toString();

/** Fields of typed data, and values of a hash, shown in the card; the rest are under Details. */
export const CARD_ROWS = 6;

export type CallName = keyof CallWords;

/** What the headline says. */
export type Head =
  | { kind: "create" | "text" | "message" | "send" | "call" | "empty" | "createAccount" | "values" | "opaque" | "approveMax" }
  | { kind: "known"; name: CallName }
  | { kind: "typed"; type: string }
  | { kind: "actions"; n: number };

/** Row labels the page words in each language. */
export type LabelKey =
  | "to"
  | "from"
  | "amount"
  | "token"
  | "spender"
  | "contract"
  | "function"
  | "data"
  | "alsoSends"
  | "callType"
  | "sentThrough"
  | "executedBy"
  | "owner"
  | "owners"
  | "oldOwner"
  | "newOwner"
  | "threshold"
  | "module"
  | "modules"
  | "moduleType"
  | "guard"
  | "handler"
  | "moduleGuard"
  | "keyX"
  | "keyY"
  | "verifiers"
  | "index"
  | "newCode"
  | "pointer"
  | "account"
  | "via"
  | "chain"
  | "validFrom"
  | "validUntil"
  | "maxFee"
  | "deploys"
  | "site"
  | "name"
  | "alsoSigns"
  | "text"
  | "message"
  | "implementation"
  | "factory"
  | "fallbackHandler";

/** A label: the page's word, or a name from the recipe shown as written (`claim`: the requester's name, not signed). */
export type Label = LabelKey | { raw: string; claim: boolean };

export type OpName = "eip712" | "eip191" | "call" | "abi" | "packed" | "keccak256" | "sha256" | "text";

/** One value of a row. */
export type Cell =
  /** Hex as signed: an address, a hash, bytes (long ones fold). */
  | { kind: "hex"; hex: string; opaque: boolean }
  /**
   * An integer amount; `unit`: base units of a token, or wei of the chain's coin. `known`: the same
   * amount in the units of a token or coin the page knows (exact), with its symbol; absent for the
   * largest uint256, which keeps its own words.
   */
  | { kind: "amount"; digits: string; unit: "base" | "wei"; max: boolean; known?: { amount: string; symbol: string } }
  /** A token's contract; `symbol`: the token the page knows there. */
  | { kind: "token"; hex: string; symbol: string }
  /** A chain id; `name`: the network the page knows by it. */
  | { kind: "chain"; id: string; name: string | null }
  /** A number, a boolean, a short word: shown as it is. */
  | { kind: "plain"; text: string }
  /** Text shown whole, in monospace, wrapping. */
  | { kind: "text"; text: string }
  /** A UTC time (ISO 8601). */
  | { kind: "time"; iso: string }
  /** A function signature; `claim`: named by the requester, not recognised by the page. */
  | { kind: "fn"; text: string; claim: boolean }
  /** An address the page does not know (a call found inside a hash). */
  | { kind: "unknown" }
  /** Bytes this page cannot read. */
  | { kind: "unread"; bytes: number; opaque: boolean }
  /** A length in bytes (initCode). */
  | { kind: "size"; bytes: number; opaque: boolean }
  /** A step's result, with what it is. */
  | { kind: "step"; hex: string; op: OpName }
  /** Several values (the owners of a new account). */
  | { kind: "list"; cells: Cell[] }
  /** A struct or a list: rows inside the row. */
  | { kind: "rows"; rows: Row[] };

export interface Row {
  label: Label;
  cell: Cell;
  /** Suggested by the requester (the passkey's name): not checked, not signed. */
  suggested?: true;
  /** The value is the input of this hash. */
  op?: OpName;
  /** A paymaster named in the request may pay instead. */
  paymaster?: true;
}

/** One action, in the card's vocabulary: a headline and its rows; a batch lists its entries. */
export interface Action {
  head: Head;
  /** It changes who controls the account (SPEC §5). */
  danger: boolean;
  /** A few words under the headline: what the values are. */
  lead: "keccak256" | "sha256" | "plain" | null;
  rows: Row[];
  /** Rows left out of the card (they are under Details). */
  more: number;
  /** A batch: each entry, in order. */
  entries: Action[];
  /** Values of this action that matter less (gas values of another account's call). */
  quiet: Row[];
}

export interface Group {
  /** The small heading of the group. */
  title: "alsoSigns" | "setup" | "then";
  action: Action;
}

export interface Card {
  action: Action;
  /** After the main action: what a new passkey also signs, a new account's setup and what follows it. */
  groups: Group[];
  /** The context of what is signed, quieter: account, chain, expiry, fee. */
  context: Row[];
  /** Details opens: the page can put nothing of what is signed in the card (an opaque challenge). */
  open: boolean;
}

// ---- cells ----

function leafCell(value: ValueView): Cell {
  if (value.kind === "list") return { kind: "rows", rows: fieldRows(value.items) };
  if (value.kind === "step") return { kind: "step", hex: value.display, op: value.op };
  if (value.text === true || value.type === "string") return { kind: "text", text: value.display };
  if (value.time !== undefined && value.display !== "0") return { kind: "time", iso: value.time };
  if (value.display.startsWith("0x")) return { kind: "hex", hex: value.display, opaque: value.opaque === true };
  return { kind: "plain", text: value.display };
}

function rawLabel(field: FieldView, i: number): Label {
  return field.name === null ? { raw: `[${i}]`, claim: false } : { raw: field.name.text, claim: field.name.source === "requester" };
}

/** Named values as rows: typed data's fields, a call's arguments. */
function fieldRows(fields: readonly FieldView[]): Row[] {
  return fields.map((field, i) => ({ label: rawLabel(field, i), cell: leafCell(field.value) }));
}

function hex(value: string): Cell {
  return { kind: "hex", hex: value, opaque: false };
}

function addressCell(to: string | null): Cell {
  return to === null ? { kind: "unknown" } : hex(to);
}

/** Wei of the chain's coin; in the coin's units too when the page knows the coin. */
function wei(value: string, coin: Coin | null): Cell {
  const cell: Cell = { kind: "amount", digits: value, unit: "wei", max: false };
  if (coin !== null) cell.known = { amount: formatUnits(value, coin.decimals), symbol: coin.symbol };
  return cell;
}

/** A token amount (base units); in the token's units too when the core names the token, unless it is the maximum. */
function tokenAmount(digits: string, call: CallView): Cell {
  const max = digits === MAX_UINT256;
  const cell: Cell = { kind: "amount", digits, unit: "base", max };
  if (call.token !== undefined && !max) cell.known = { amount: formatUnits(digits, call.token.decimals), symbol: call.token.symbol };
  return cell;
}

function chainCell(id: string, network: NetworkView | null | undefined): Cell {
  return { kind: "chain", id, name: network?.name ?? null };
}

function action(head: Head, rows: Row[], extra: Partial<Action> = {}): Action {
  return { head, danger: false, lead: null, rows, more: 0, entries: [], quiet: [], ...extra };
}

// ---- the calls the page has words for ----

/** The label of each argument of the calls the page recognises, in the order the card shows them. */
const ARG_LABELS: [string, LabelKey][] = [
  ["from", "from"],
  ["to", "to"],
  ["spender", "spender"],
  ["amount", "amount"],
  ["owner", "owner"],
  ["oldOwner", "oldOwner"],
  ["newOwner", "newOwner"],
  ["threshold", "threshold"],
  ["module", "module"],
  ["modules", "modules"],
  ["moduleTypeId", "moduleType"],
  ["guard", "guard"],
  ["handler", "handler"],
  ["moduleGuard", "moduleGuard"],
  ["x", "keyX"],
  ["y", "keyY"],
  ["verifiers", "verifiers"],
  ["newImplementation", "newCode"],
  ["index", "index"],
  ["data", "data"],
  ["initData", "data"],
  ["deInitData", "data"],
  ["prevOwner", "pointer"],
  ["prevModule", "pointer"],
];
const ARG_ORDER = new Map(ARG_LABELS.map(([name], i) => [name, i]));
const ARG_LABEL = new Map(ARG_LABELS);
const ERC20 = new Set(["transfer", "approve", "transferFrom"]);
/** The setup calls of an account creation (SPEC §5): the address is the contract called or whose code runs, not an account. */
const SETUP_CALLS = new Set(["enableModules", "configure", "createSigner"]);
const KNOWN = new Set<string>(CALL_NAMES);

function isKnown(name: string): name is CallName {
  return KNOWN.has(name);
}

/** A call the page recognised: its headline and its arguments as rows. `self`: the account signing, not repeated. */
function callAction(call: CallView, to: string | null, self: string | null): Action {
  const name = functionName(call);
  if (!isKnown(name) || call.function.source !== "page") {
    // Recognised, but the page has no words for it: the function and its arguments.
    return action({ kind: "call" }, [{ label: "contract", cell: addressCell(to) }, { label: "function", cell: { kind: "fn", text: call.function.text, claim: false } }, ...fieldRows(call.args)], {
      danger: call.dangerous === true,
    });
  }
  const erc20 = ERC20.has(name);
  const args = call.args
    .map((arg, i) => ({ arg, i, order: arg.name === null ? Number.MAX_SAFE_INTEGER : (ARG_ORDER.get(arg.name.text) ?? Number.MAX_SAFE_INTEGER - 1) }))
    .sort((a, b) => a.order - b.order || a.i - b.i);
  const rows: Row[] = args.map(({ arg, i }) => {
    const label = arg.name === null ? undefined : ARG_LABEL.get(arg.name.text);
    const value = arg.value;
    if (erc20 && arg.name?.text === "amount" && value.kind === "leaf") {
      return { label: "amount", cell: tokenAmount(value.display, call) };
    }
    // The modules a new account turns on: each address whole, one a line.
    if (arg.name?.text === "modules" && value.kind === "list") {
      return { label: "modules", cell: { kind: "list", cells: value.items.map((item) => leafCell(item.value)) } };
    }
    return { label: label ?? rawLabel(arg, i), cell: leafCell(value) };
  });
  if (SETUP_CALLS.has(name)) {
    rows.push({ label: "contract", cell: addressCell(to) });
  } else if (erc20) {
    rows.push({ label: "token", cell: to !== null && call.token !== undefined ? { kind: "token", hex: to, symbol: call.token.symbol } : addressCell(to) });
  } else if (to === null || to !== self) {
    rows.push({ label: "account", cell: addressCell(to) });
  }
  const max = name === "approve" && rows.some((row) => row.cell.kind === "amount" && row.cell.max);
  return action(max ? { kind: "approveMax" } : { kind: "known", name }, rows, { danger: call.dangerous === true });
}

/** The native value sent with a call, when there is one. */
function valueRow(value: string | null, coin: Coin | null): Row[] {
  return value !== null && value !== "0" ? [{ label: "alsoSends", cell: wei(value, coin) }] : [];
}

/**
 * One execution as an action. `self`: the account that signs, if the page knows it; `coin`: the
 * coin of the chain it runs on, when the page knows it (Reading.coin).
 */
export function lineAction(line: Line, self: string | null, coin: Coin | null = null): Action {
  switch (line.kind) {
    case "call": {
      const a = callAction(line.call, line.to, self);
      a.rows.push(...valueRow(line.value, coin));
      if (line.delegate === true) a.rows.push({ label: "callType", cell: { kind: "plain", text: "delegatecall" } });
      return a;
    }
    case "send":
      return action({ kind: "send" }, [
        { label: "to", cell: hex(line.to) },
        { label: "amount", cell: wei(line.value, coin) },
      ]);
    case "unread": {
      const rows: Row[] = [{ label: "contract", cell: addressCell(line.to) }];
      if (line.written !== undefined) {
        // The request named the function and its arguments; the page cannot check that name (a claim).
        rows.push({ label: "function", cell: { kind: "fn", text: line.written.function.text, claim: line.written.function.source === "requester" } });
        rows.push(...fieldRows(line.written.args).slice(0, CARD_ROWS));
      } else {
        rows.push({ label: "data", cell: { kind: "unread", bytes: line.bytes, opaque: line.opaque } });
      }
      rows.push(...valueRow(line.value, coin));
      if (line.delegate === true) rows.push({ label: "callType", cell: { kind: "plain", text: "delegatecall" } });
      return action({ kind: "call" }, rows);
    }
    case "batch": {
      const entries = line.entries.map((entry) => lineAction(entry, self, coin));
      const rows: Row[] = [];
      // A batch run by delegatecall is run by a MultiSend contract SPEC §5 accepts; its address is under Details.
      if (!line.delegate && line.own !== true) rows.push({ label: "sentThrough", cell: addressCell(line.to) });
      rows.push(...valueRow(line.value, coin));
      // A batch of one is that one action.
      if (entries.length === 1 && rows.length === 0) return entries[0]!;
      return action(entries.length === 0 ? { kind: "empty" } : { kind: "actions", n: entries.length }, rows, { entries, danger: entries.some((e) => e.danger) });
    }
    case "account": {
      // Another account executes the inner call: the inner call is the action; who executes it is a row.
      const inner = lineAction(line.inner, line.to, coin);
      inner.rows.push({ label: "executedBy", cell: addressCell(line.to) }, ...valueRow(line.value, coin));
      // Its other values, unless they are zero or empty (they are under Details either way).
      inner.quiet.push(...fieldRows(line.extra).filter((row) => !isNothing(row.cell)));
      return inner;
    }
  }
}

/** Zero, the zero address or no bytes: a value that does nothing. */
function isNothing(cell: Cell): boolean {
  if (cell.kind === "plain") return cell.text === "0";
  if (cell.kind === "hex") return /^0x0*$/.test(cell.hex);
  return false;
}

function linesAction(lines: Line[], self: string | null, coin: Coin | null): Action {
  if (lines.length === 1) return lineAction(lines[0]!, self, coin);
  const entries = lines.map((line) => lineAction(line, self, coin));
  return action(entries.length === 0 ? { kind: "empty" } : { kind: "actions", n: entries.length }, [], { entries, danger: entries.some((e) => e.danger) });
}

// ---- values the page does not read as anything ----

/** The inputs of a value: a hash's data, an encoding's items. */
function inputRows(value: ValueView): Row[] {
  if (value.kind === "step" && (value.op === "keccak256" || value.op === "sha256")) return inputRows(value.data);
  if (value.kind === "step" && (value.op === "abi" || value.op === "packed")) return fieldRows(value.items);
  if (value.kind === "list") return fieldRows(value.items);
  return [{ label: "data", cell: leafCell(value) }];
}

function valuesAction(value: ValueView): Action {
  const rows = inputRows(value);
  const lead = value.kind === "step" && (value.op === "keccak256" || value.op === "sha256") ? value.op : "plain";
  const opaque = countValues(value).opaque > 0;
  return action({ kind: opaque ? "opaque" : "values" }, rows.slice(0, CARD_ROWS), { lead, more: Math.max(0, rows.length - CARD_ROWS) });
}

// ---- an account created by the operation ----

function creationAction(creation: Creation): Action {
  const rows: Row[] = [{ label: "owners", cell: { kind: "list", cells: creation.owners.map(hex) } }];
  if (creation.threshold !== null) rows.push({ label: "threshold", cell: { kind: "plain", text: creation.threshold } });
  const quiet: Row[] = [];
  if (creation.singleton !== null) quiet.push({ label: "implementation", cell: hex(creation.singleton) });
  quiet.push({ label: "factory", cell: hex(creation.factory) });
  if (creation.fallbackHandler !== null) quiet.push({ label: "fallbackHandler", cell: hex(creation.fallbackHandler) });
  if (creation.payment !== null) {
    quiet.push(
      { label: { raw: "payment", claim: false }, cell: { kind: "amount", digits: creation.payment.amount, unit: "base", max: false } },
      { label: { raw: "paymentToken", claim: false }, cell: hex(creation.payment.token) },
      { label: { raw: "paymentReceiver", claim: false }, cell: hex(creation.payment.receiver) },
    );
  }
  return action({ kind: "createAccount" }, rows, { danger: true, quiet });
}

// ---- the context ----

function domainRows(domain: readonly FieldView[], network: NetworkView | undefined): Row[] {
  return domain.map((field, i) => {
    const name = field.name?.text;
    if (name === "chainId" && field.value.kind === "leaf") return { label: "chain", cell: chainCell(field.value.display, network) };
    if (name === "verifyingContract") return { label: "contract", cell: leafCell(field.value) };
    return { label: rawLabel(field, i), cell: leafCell(field.value) };
  });
}

function wrapperRows(wrappers: readonly Wrapper[]): Row[] {
  const rows: Row[] = [];
  // The innermost wrapper is the account that acts; one around it signs for it (a multisig member's account).
  const inner = [...wrappers].reverse();
  inner.forEach((wrapper, i) => {
    if (wrapper.account !== null) rows.push({ label: i === 0 ? "account" : "via", cell: hex(wrapper.account) });
  });
  for (const wrapper of inner) {
    if (wrapper.chainId !== null) rows.push({ label: "chain", cell: chainCell(wrapper.chainId, wrapper.network) });
  }
  return rows;
}

function sameRow(a: Row, b: Row): boolean {
  return JSON.stringify([a.label, a.cell]) === JSON.stringify([b.label, b.cell]);
}

function contextRows(reading: Reading): Row[] {
  const rows: Row[] = [];
  if (reading.substance.kind === "typed") rows.push(...domainRows(reading.substance.step.domain, reading.substance.step.network));
  rows.push(...wrapperRows(reading.wrappers));
  if (reading.expiry?.after != null) rows.push({ label: "validFrom", cell: { kind: "time", iso: reading.expiry.after } });
  if (reading.expiry?.until != null) rows.push({ label: "validUntil", cell: { kind: "time", iso: reading.expiry.until } });
  if (reading.fee !== null) rows.push({ label: "maxFee", cell: wei(reading.fee.wei, reading.coin), ...(reading.fee.paymaster ? { paymaster: true as const } : {}) });
  if (reading.deploys !== null) rows.push({ label: "deploys", cell: { kind: "size", bytes: reading.deploys.bytes, opaque: reading.deploys.opaque } });
  if (reading.substance.kind === "actions" && reading.substance.refund !== null) {
    const refund = reading.substance.refund;
    const raw = (name: string, value: string | null): Row[] => (value === null ? [] : [{ label: { raw: name, claim: false }, cell: value.startsWith("0x") ? hex(value) : { kind: "plain", text: value } }]);
    rows.push(...raw("gasPrice", refund.gasPrice), ...raw("baseGas", refund.baseGas), ...raw("safeTxGas", refund.safeTxGas), ...raw("gasToken", refund.gasToken), ...raw("refundReceiver", refund.refundReceiver));
  }
  // A chain named by both the domain and a wrapper, or by two wrappers, is said once.
  return rows.filter((row, i) => rows.findIndex((other) => sameRow(row, other)) === i);
}

// ---- the card ----

/** What is signed, as an action and the groups that follow it. */
function signedAction(reading: Reading): { action: Action; groups: Group[] } {
  const self = reading.wrappers.at(-1)?.account ?? null;
  const substance = reading.substance;
  let main: Action;
  switch (substance.kind) {
    case "actions":
      main = linesAction(substance.lines, self, reading.coin);
      break;
    case "message":
      main = action({ kind: "message" }, [{ label: "message", cell: leafCell(substance.value) }]);
      break;
    case "typed": {
      const rows = fieldRows(substance.step.message.items);
      main = action({ kind: "typed", type: substance.step.primaryType.text }, rows.slice(0, CARD_ROWS), { more: Math.max(0, rows.length - CARD_ROWS) });
      break;
    }
    case "text":
      main = action({ kind: "text" }, [{ label: "text", cell: { kind: "text", text: substance.text } }]);
      break;
    case "values":
      main = valuesAction(substance.value);
      break;
  }
  if (reading.creation === null) return { action: main, groups: [] };
  // The account is created first, and its setup runs before the operation's calls.
  const groups: Group[] = [];
  if (reading.creation.setup !== null) groups.push({ title: "setup", action: lineAction(reading.creation.setup, self, reading.coin) });
  groups.push({ title: "then", action: main });
  return { action: creationAction(reading.creation), groups };
}

/**
 * A token or a coin sent straight from the account: the account is where it comes from, so it is
 * shown as "From" in the action rather than in the context. Not when another account executes the
 * call, the call is a delegatecall, or the context names more than one account.
 */
function liftAccount(action: Action, context: Row[]): Row[] {
  const sends = (action.head.kind === "known" && action.head.name === "transfer") || action.head.kind === "send";
  if (!sends || action.rows.some((row) => row.label === "executedBy" || row.label === "callType" || row.label === "from")) return context;
  const accounts = context.filter((row) => row.label === "account");
  if (accounts.length !== 1 || accounts[0]!.cell.kind !== "hex") return context;
  action.rows.unshift({ label: "from", cell: accounts[0]!.cell });
  return context.filter((row) => row !== accounts[0]);
}

/** The card for a request: the passkey to create, or what is signed. */
export function cardOf(p: Pick<Prepared, "method" | "rpId" | "nameDisplay" | "view">, reading: Reading): Card {
  const context = contextRows(reading);
  const signed = signedAction(reading);
  if (p.method === "create") {
    const rows: Row[] = [
      { label: "site", cell: { kind: "plain", text: p.rpId } },
      { label: "name", cell: { kind: "text", text: p.nameDisplay ?? "" }, suggested: true },
    ];
    const substance = reading.substance;
    const simple = signed.groups.length === 0 && signed.action.entries.length === 0;
    if (substance.kind === "text") {
      rows.push({ label: "alsoSigns", cell: { kind: "text", text: substance.text } });
      return { action: action({ kind: "create" }, rows), groups: [], context, open: false };
    }
    // A hash of one value (a nonce): one row, the value and what is made of it.
    if (simple && substance.kind === "values" && signed.action.rows.length === 1 && signed.action.more === 0 && signed.action.lead !== "plain") {
      const op = signed.action.lead === "keccak256" || signed.action.lead === "sha256" ? signed.action.lead : undefined;
      rows.push({ label: "alsoSigns", cell: signed.action.rows[0]!.cell, ...(op !== undefined ? { op } : {}) });
      return { action: action({ kind: "create" }, rows), groups: [], context, open: false };
    }
    return { action: action({ kind: "create" }, rows), groups: [{ title: "alsoSigns", action: signed.action }, ...signed.groups], context, open: false };
  }
  // Details opens only when the page recognised nothing and what is signed may hide anything.
  const open = treeIsSubstance(p.view, reading) && p.view.opaque > 0;
  return { action: signed.action, groups: signed.groups, context: signed.groups.length === 0 ? liftAccount(signed.action, context) : context, open };
}

// ---- the slip: what each kind of action leads with ----

/** How an action is set on the slip: one value large, the rest by what they are. */
export interface Slip {
  /** The value the eye should land on, set large; null when the action is its rows. */
  figure: Row | null;
  /** Small print right under the figure: the token of an amount, the amount of an allowance, a passkey's name. */
  under: Row[];
  /** Where it goes: from and to, one whole address a line, in that order. */
  flow: Row[];
  /** The other values, labelled. */
  rows: Row[];
  /** Small print at the foot of the action: what a new passkey also signs. */
  foot: Row[];
}

const isAddress = (row: Row | null): row is Row => row !== null && (row.cell.kind === "hex" || row.cell.kind === "unknown");

/**
 * Picks what an action leads with, by kind: a sum sent leads with the amount (then from and to);
 * an allowance with who may spend; a new passkey with its site; a text or a message with the text
 * itself. Every row of the action is in exactly one place; the order of the rest is kept.
 */
export function slipOf(action: Action): Slip {
  const rest = [...action.rows];
  const take = (label: LabelKey, ok: (row: Row) => boolean = () => true): Row | null => {
    const i = rest.findIndex((row) => row.label === label && ok(row));
    return i < 0 ? null : rest.splice(i, 1)[0]!;
  };
  const slip: Slip = { figure: null, under: [], flow: [], rows: rest, foot: [] };
  const head = action.head;
  const name = head.kind === "known" ? head.name : null;
  if (name === "transfer" || name === "transferFrom" || head.kind === "send") {
    slip.figure = take("amount", (row) => row.cell.kind === "amount");
    slip.under = [take("token")].filter((row) => row !== null);
    slip.flow = [take("from", isAddress), take("to", isAddress)].filter((row) => row !== null);
  } else if (name === "approve" || head.kind === "approveMax") {
    slip.figure = take("spender", isAddress);
    slip.under = [take("amount"), take("token")].filter((row) => row !== null);
  } else if (head.kind === "create") {
    slip.figure = take("site");
    slip.under = [take("name")].filter((row) => row !== null);
    slip.foot = [take("alsoSigns")].filter((row) => row !== null);
  } else if (head.kind === "text" || head.kind === "message") {
    slip.figure = take(head.kind, (row) => row.cell.kind === "text");
  }
  return slip;
}

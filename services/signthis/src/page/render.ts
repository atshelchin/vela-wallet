// What the page shows (SPEC §4), built from the core's view model with dom.ts only.
//
// The request screen holds what signing needs, and nothing else, in this order:
//   1. who asked, and whether the browser verified it (one small line); for `get`, whose passkeys
//      sign when that is not the page's host name (for `create` the slip says it);
//   2. warnings, when there are any: first, a line when the page saw that something changed it
//      (changed.ts), then a line about who asks when the request does not come from a site of the
//      rpId or comes by a link (asker.ts); both statements, nothing to acknowledge;
//   3. the slip (card.ts): a serif headline that names the action, the one value the eye should
//      land on set large behind a marker stroke (an amount, who may spend, a passkey's site, a
//      text), from and to one whole address a line, other values in rows with dotted leaders, and
//      the context (account, chain, expiry, fee) in small print at the foot. Every value in it is
//      read from what is signed, or is the page's own; the passkey name the requester suggests is
//      marked so. An amount of a token or coin the page knows (TOKENS.md) is set in its units with
//      its symbol, and the signed integer stays beside it in small print;
//   4. what the requester says, in one small line under the slip's torn edge, apart from it,
//      marked "not checked";
//   5. "Details", closed: All values (the complete recipe tree, every name with its source tag:
//      "signed", "page" or "claim") and the request's own facts (where the answer goes, the
//      passkey's site, the page version, the other parameters). It opens by itself only when the
//      page can put nothing of what is signed in the card (card.ts: Card.open). When the page saw
//      changes made to it, Details lists them first;
//   6. in the sticky action bar: the acknowledgement when one is needed, then the fingerprint (set
//      as a stamp), the way to an explainer (SPEC §4.1), and the buttons.
// On the first screen the structure carries the fact-or-claim distinction: the slip holds what
// the page read from what is signed; the requester's line stands under it, apart.
// Three voices, used consistently: a serif for headlines, monospace for everything signed, a
// small sans for labels and small print.
//
// Addresses are never shortened (address poisoning relies on it): one unbroken string, the first
// six and the last four characters strong and the middle dimmed. Hex over 32 bytes is folded into
// a <details> that shows every byte when opened, and counted.

/// <reference lib="dom" />

import { type CallView, claimMismatches, type ClaimMismatch, type FieldView, type LeafView, type ListView, type NameSource, type NameView, type NetworkView, type Prepared, type RecipeView, type StepView, type TokenAmount, type ValueView } from "../core/index.ts";
import { type Action, type Card, type Cell, cardOf, type Head, type Row, slipOf } from "./card.ts";
import type { Delivery, Destination, Requester } from "./channel.ts";
import { type Child, h, replace } from "./dom.ts";
import { EXPLAINER, explainerHost, explainerName, inspectUrl, REQUEST_FILE } from "./explainer.ts";
import { type LocaleCode, LOCALE_CODES, LOCALES, type Strings } from "./i18n.ts";
import { type CodeView, codeView } from "./lumen-code.ts";
import { ANSWER_FILE } from "./channel-camera.ts";
import { plainTime, readingOf, shownLines, signedTokens, unreadCalls } from "./reading.ts";
import { answerElsewhere, COSE_NAMES, countValues, foldHex, needsAcknowledgement } from "./view-model.ts";
import { type AskerNote, askerCaution, askerNote, askerText } from "./asker.ts";
import { passkeysLine } from "./rp-id.ts";
import { changeWords, type PageChange } from "./changed.ts";

// ---- values ----

/**
 * Hex of up to 32 bytes (an address, a hash) whole, as one string: the first six and the last
 * four characters strong, the middle dimmed. Dimming is not shortening: every digit is there, and
 * copying gives the value as it is. It wraps only when the line is narrower than the value.
 */
function hexValue(hex: string): HTMLElement {
  if (!/^0x[0-9a-f]+$/.test(hex) || hex.length < 14) return h("code", { class: "v" }, hex);
  return h("code", { class: "v hex" }, h("b", {}, hex.slice(0, 6)), h("span", { class: "dim" }, hex.slice(6, -4)), h("b", {}, hex.slice(-4)));
}

function foldedNode(s: Strings, display: string): HTMLElement {
  const folded = foldHex(display)!;
  return h(
    "details",
    { class: "hex" },
    h("summary", {}, h("code", { class: "value" }, `${folded.head}…${folded.tail}`), h("span", { class: "muted" }, ` ${s.count(s.t.bytes, folded.bytes)} · ${s.t.showAll}`)),
    h("code", { class: "value full" }, display),
  );
}

/** Hex as signed: whole when short, folded (every byte one tap away) when over 32 bytes. */
function hexNode(s: Strings, hex: string): HTMLElement {
  return foldHex(hex) === null ? hexValue(hex) : foldedNode(s, hex);
}

/** A template whose slots hold elements (a value with its badge, a name). */
function sentence(template: string, nodes: Record<string, Child>): Child[] {
  const out: Child[] = [];
  let at = 0;
  for (const match of template.matchAll(/\{([a-zA-Z]+)\}/g)) {
    const node = nodes[match[1]!];
    if (node === undefined) throw new Error(`no value for {${match[1]}}`);
    if (match.index > at) out.push(template.slice(at, match.index));
    out.push(node);
    at = match.index + match[0].length;
  }
  if (at < template.length) out.push(template.slice(at));
  return out;
}

function muted(text: string): HTMLElement {
  return h("span", { class: "muted" }, text);
}

function opaqueBadge(s: Strings): HTMLElement {
  return h("span", { class: "badge badge-opaque", title: s.t.opaqueTitle }, `⚠ ${s.t.opaque}`);
}

function dangerBadge(s: Strings): HTMLElement {
  return h("span", { class: "badge badge-danger", title: s.t.dangerousTitle }, `⚠ ${s.t.dangerous}`);
}

// ---- "All values": the recipe tree, every name with its source ----

function tag(s: Strings, source: NameSource): HTMLElement {
  return h("span", { class: `tag tag-${source}`, title: s.t.tagTitle[source] }, s.t.tag[source]);
}

function nameNode(s: Strings, name: NameView): HTMLElement {
  return h("span", { class: "named" }, h("span", { class: `name name-${name.source}` }, name.text), tag(s, name.source));
}

function typeNode(type: string): HTMLElement {
  return h("span", { class: "type" }, type);
}

/** A value string in the tree; long hex is folded and expandable. */
function valueText(s: Strings, display: string, multiline = false): HTMLElement {
  return foldHex(display) === null ? h("code", { class: multiline ? "value text" : "value" }, display) : foldedNode(s, display);
}

function leafNodes(s: Strings, leaf: LeafView): Child[] {
  return [
    valueText(s, leaf.display, leaf.text === true || leaf.type === "string"),
    leaf.type === "bytes" && leaf.bytes !== undefined && foldHex(leaf.display) === null ? h("span", { class: "muted" }, s.count(s.t.bytes, leaf.bytes)) : null,
    leaf.opaque === true ? opaqueBadge(s) : null,
    leaf.text === true ? h("span", { class: "muted" }, s.t.asText) : null,
    // 0 is "no time": validAfter 0 means valid at once, so no date is shown for it.
    leaf.time !== undefined && leaf.display !== "0" ? h("span", { class: "time" }, `= ${plainTime(leaf.time)} `, tag(s, "page")) : null,
  ];
}

function labelNodes(s: Strings, name: NameView | null, index: number | null, extra: Child[]): Child[] {
  return [name !== null ? nameNode(s, name) : index !== null ? h("span", { class: "index" }, `[${index}]`) : null, ...extra];
}

function fieldNode(s: Strings, field: FieldView, index: number | null): HTMLElement {
  const extra: Child[] = field.lengthPrefix === true ? [h("span", { class: "muted" }, s.t.lengthPrefix)] : [];
  return treeValue(s, field.value, labelNodes(s, field.name, index, extra));
}

function treeValue(s: Strings, value: ValueView, label: Child[]): HTMLElement {
  if (value.kind === "leaf") {
    return h(
      "div",
      { class: "field" },
      h("div", { class: "row" }, ...label, typeNode(value.type), ...leafNodes(s, value)),
      value.decoded !== undefined ? callNode(s, value.decoded) : null,
    );
  }
  if (value.kind === "list") {
    return h("details", { class: "node", open: true }, h("summary", {}, ...label, typeNode(value.type)), listBody(s, value));
  }
  return stepNode(s, value, label);
}

function listBody(s: Strings, list: ListView): HTMLElement {
  return h("div", { class: "body" }, ...list.items.map((item, i) => fieldNode(s, item, i)));
}

function fieldsBody(s: Strings, fields: FieldView[]): HTMLElement {
  return h("div", { class: "body" }, ...fields.map((field, i) => fieldNode(s, field, i)));
}

function opLabel(s: Strings, step: StepView): string {
  if (step.op === "eip712") {
    return step.output === "preimage" ? s.t.op.eip712preimage : s.t.op.eip712;
  }
  return s.t.op[step.op];
}

/** `note`: words added after the step's result (for the challenge: what its fingerprint is). */
function stepNode(s: Strings, step: StepView, label: Child[], note: Child = null): HTMLElement {
  const inputs = stepInputs(s, step);
  const body = h(
    "div",
    { class: "body" },
    h(
      "div",
      { class: "row step-result" },
      h("span", { class: "key" }, s.t.result),
      tag(s, "page"),
      valueText(s, step.display),
      // A folded value already says its length.
      foldHex(step.display) === null ? h("span", { class: "muted" }, s.count(s.t.bytes, step.bytes)) : null,
      note,
    ),
    // Bytes the page decoded are shown once, as decoded. How the request wrote them stays one tap away.
    ...(step.decoded !== undefined ? [callNode(s, step.decoded), writtenNode(s, step, inputs)] : inputs),
  );
  return h("details", { class: "node step", open: true }, h("summary", {}, ...label, typeNode(step.type), h("span", { class: "op" }, opLabel(s, step))), body);
}

function countNotes(s: Strings, folded: number, opaque: number): string[] {
  return [folded > 0 ? s.count(s.t.foldedCount, folded) : null, opaque > 0 ? s.count(s.t.opaqueCount, opaque) : null].filter((n) => n !== null);
}

/** The recipe's own form of bytes the page decoded, closed; its summary says what it holds. */
function writtenNode(s: Strings, step: StepView, inputs: Child[]): HTMLElement {
  const counts = countValues({ ...step, decoded: undefined });
  const notes = countNotes(s, counts.folded, counts.opaque);
  return h(
    "details",
    { class: "written" },
    h("summary", {}, s.t.asWritten, " ", h("span", { class: "op" }, opLabel(s, step)), notes.length > 0 ? ` · ${notes.join(" · ")}` : null, counts.opaque > 0 ? opaqueBadge(s) : null),
    ...inputs,
  );
}

function keyRow(key: string, ...rest: Child[]): HTMLElement {
  return h("div", { class: "row" }, h("span", { class: "key" }, key), ...rest);
}

/** The domain; the network its chainId names, when the page knows it, beside that value (a page fact). */
function domainNode(s: Strings, domain: FieldView[], network: NetworkView | undefined): HTMLElement {
  const body = fieldsBody(s, domain);
  const at = domain.findIndex((field) => field.name?.text === "chainId");
  if (network !== undefined && at >= 0) {
    body.children[at]?.querySelector(".row")?.append(h("span", { class: "time" }, `= ${network.name} `, tag(s, "page")));
  }
  return h("details", { class: "node", open: true }, h("summary", {}, h("span", { class: "key" }, s.t.domain), typeNode("EIP712Domain")), body);
}

function stepInputs(s: Strings, step: StepView): Child[] {
  switch (step.op) {
    case "eip712":
      return [
        keyRow(s.t.primaryType, nameNode(s, step.primaryType), step.shape !== undefined ? h("span", { class: "muted" }, s.text(s.t.shape, { shape: step.shape }), " ", tag(s, "page")) : null),
        domainNode(s, step.domain, step.network),
        treeValue(s, step.message, [h("span", { class: "key" }, s.t.message)]),
      ];
    case "eip191":
      return [treeValue(s, step.message, [h("span", { class: "key" }, s.t.message)])];
    case "call":
      return [keyRow(s.t.function, nameNode(s, step.function)), fieldsBody(s, step.args)];
    case "abi":
    case "packed":
      return [fieldsBody(s, step.items)];
    case "keccak256":
    case "sha256":
      return [treeValue(s, step.data, [])];
    case "text":
      return [h("pre", { class: "value text whole" }, step.text)];
  }
}

function callNode(s: Strings, call: CallView): HTMLElement {
  return h(
    "div",
    { class: call.dangerous === true ? "decoded dangerous" : "decoded" },
    h("div", { class: "row" }, h("span", { class: "muted" }, s.t.decoded, " "), nameNode(s, call.function), call.dangerous === true ? dangerBadge(s) : null),
    // Account creation: the factory is the first 20 bytes of initCode, before this calldata.
    call.creation !== undefined ? keyRow(s.t.factory, tag(s, "page"), valueText(s, call.creation.factory)) : null,
    // ERC-7579: the two bytes of the mode the page reads.
    call.mode !== undefined ? h("div", { class: "row" }, tag(s, "page"), h("span", { class: "muted" }, s.text(s.t.execMode, call.mode))) : null,
    // A token the page knows at this address on the chain that is signed (TOKENS.md).
    call.token !== undefined ? h("div", { class: "row" }, tag(s, "page"), h("span", { class: "muted" }, s.text(s.t.tokenFact, { symbol: call.token.symbol, decimals: call.token.decimals }))) : null,
    fieldsBody(s, call.args),
    call.entries !== undefined
      ? h(
          "details",
          { class: "node", open: true },
          h("summary", {}, h("span", { class: "key" }, s.t.batch), h("span", { class: "muted" }, String(call.entries.length))),
          h("div", { class: "body" }, ...call.entries.map((entry, i) => treeValue(s, entry, [h("span", { class: "key" }, s.text(s.t.batchEntry, { i: i + 1 }))]))),
        )
      : null,
  );
}

/** "All values (N)": the complete recipe tree, with what each tag means. */
function allValuesNode(s: Strings, p: Prepared): HTMLElement {
  const counts = countValues(p.view.root);
  return h(
    "section",
    { class: "all-values" },
    h("h2", {}, s.text(s.t.allValues, { n: counts.values })),
    h("p", { class: "muted" }, s.t.allValuesNote),
    h("p", { class: "legend muted" }, tag(s, "signed"), ` ${s.t.legendSigned} · `, tag(s, "page"), ` ${s.t.legendPage} · `, tag(s, "requester"), ` ${s.t.legendClaim}`),
    // The challenge is the root's result; when the fingerprint is not its start, say what it is.
    h("div", { class: "tree" }, stepNode(s, p.view.root, [], p.view.fingerprintOf === "sha256" ? h("span", { class: "muted" }, s.t.fingerprintSha256) : null)),
  );
}

// ---- who asked ----

function verifiedBadge(s: Strings): HTMLElement {
  return h("span", { class: "badge badge-verified", title: s.t.verifiedTitle }, `✓ ${s.t.verified}`);
}

function unverifiedBadge(s: Strings, title?: string): HTMLElement {
  return h("span", { class: "badge badge-claim", title }, s.t.unverified);
}

function requesterNodes(s: Strings, requester: Requester): Child[] {
  switch (requester.kind) {
    case "origin":
      return [h("code", { class: "value origin" }, requester.origin), " ", verifiedBadge(s)];
    case "app":
      return requester.app === null ? [s.t.appUnnamed] : [s.text(s.t.app, { app: requester.app }), " ", unverifiedBadge(s)];
    // Nobody the page can name: the line about who asks says so (asker.ts).
    case "camera":
      return [s.t.fromCamera];
    case "paste":
      return [s.t.fromPaste];
    case "native":
      return [s.text(s.t.fromNative, { host: requester.host }), " ", unverifiedBadge(s)];
    case "unknown":
      return [s.t.appUnnamed];
  }
}

function destinationNodes(s: Strings, destination: Destination): Child[] {
  switch (destination.kind) {
    case "origin":
      return [h("code", { class: "value origin" }, destination.origin), " ", verifiedBadge(s)];
    case "scheme":
      return [s.text(s.t.schemeDest, { scheme: destination.scheme }), " ", unverifiedBadge(s, s.t.schemeNote)];
    case "code":
      return [s.t.destCode];
    case "native":
      return [s.text(s.t.destNative, { host: destination.host }), " ", unverifiedBadge(s)];
    case "text":
    case "manual":
      return [s.t.manualDest];
  }
}

/**
 * Who asked: one line. Where the answer goes is said only when it is not simply back to who
 * asked (answerElsewhere); it is always under Details. `passkeysOf`: an rpId to name under it,
 * whose passkeys sign (SPEC §4: for `get`, when it is not the page's host name).
 */
export function whoNode(s: Strings, requester: Requester, destination: Destination, passkeysOf: string | null = null): HTMLElement {
  return h(
    "div",
    { class: "who" },
    h("p", {}, ...sentence(s.t.from, { who: h("span", { class: "keep" }, ...requesterNodes(s, requester)) })),
    answerElsewhere(requester, destination)
      ? h("p", {}, ...sentence(s.t.answerTo, { dest: h("span", { class: "keep" }, ...destinationNodes(s, destination)) }))
      : null,
    passkeysOf !== null ? h("p", { class: "passkeys-of" }, ...sentence(s.t.passkeysOf, { rpId: h("code", { class: "value" }, passkeysOf) })) : null,
  );
}


// ---- what is signed: the slip (card.ts) ----

type Amount = Extract<Cell, { kind: "amount" }>;

/** The words after an amount: its unit, or that it is the largest uint256 (said loud). */
function unitNode(s: Strings, cell: Amount): HTMLElement {
  return h("span", { class: cell.max ? "unit max" : "unit" }, cell.max ? s.t.unitMax : cell.unit === "wei" ? "wei" : s.t.unitBase);
}

/** The signed integer with its unit, as it is signed; the unit never goes to a line of its own (U+00A0). */
function signedAmount(s: Strings, cell: Amount): Child[] {
  return [h("code", { class: "v num" }, cell.digits), "\u00a0", unitNode(s, cell)];
}

/** An amount the page knows the units of: the amount and its symbol, then the signed integer in small print. */
function knownAmount(s: Strings, cell: Amount, known: NonNullable<Amount["known"]>): Child[] {
  return [h("code", { class: "v num" }, known.amount), "\u00a0", h("span", { class: "symbol" }, known.symbol), h("span", { class: "base" }, " · ", ...signedAmount(s, cell))];
}

/** One value of a row. */
function cellNode(s: Strings, cell: Cell): Child[] {
  switch (cell.kind) {
    case "hex":
      return [hexNode(s, cell.hex), cell.opaque ? opaqueBadge(s) : null];
    case "amount":
      return cell.known === undefined ? signedAmount(s, cell) : knownAmount(s, cell, cell.known);
    case "token":
      return [h("span", { class: "symbol" }, cell.symbol), " ", hexValue(cell.hex)];
    case "chain":
      return cell.name === null ? [h("code", { class: "v" }, cell.id)] : [h("span", { class: "network" }, cell.name), " ", h("code", { class: "v" }, `(${cell.id})`)];
    case "plain":
      return [h("code", { class: "v" }, cell.text)];
    case "text":
      return [h("span", { class: "v text" }, cell.text)];
    case "time":
      return [h("code", { class: "v num" }, plainTime(cell.iso))];
    case "fn":
      return [h("code", { class: "v fn" }, cell.text), cell.claim ? tag(s, "requester") : null];
    case "unknown":
      return [muted(s.t.unknownTarget)];
    case "unread":
      return [h("span", { class: "unread" }, s.count(s.t.unreadBytes, cell.bytes)), cell.opaque ? opaqueBadge(s) : null];
    case "size":
      return [h("span", {}, s.count(s.t.bytes, cell.bytes)), cell.opaque ? opaqueBadge(s) : null];
    case "step":
      return [hexNode(s, cell.hex), " ", muted(s.t.op[cell.op])];
    case "list":
      return cell.cells.map((inner) => h("div", { class: "item" }, ...cellNode(s, inner)));
    case "rows":
      return [rowsNode(s, cell.rows, "nested")];
  }
}

/** What is said about a row's value: the hash it goes into, the requester's suggestion, a paymaster. */
function rowNotes(s: Strings, row: Row): Child[] {
  return [
    row.op !== undefined ? muted(` ${s.t.op[row.op]}`) : null,
    row.suggested === true ? h("span", { class: "badge badge-claim" }, s.t.suggested) : null,
    row.paymaster === true ? h("span", { class: "muted paymaster" }, ` ${s.t.paymaster}`) : null,
  ];
}

function valueNodes(s: Strings, row: Row): Child[] {
  return [...cellNode(s, row.cell), ...rowNotes(s, row)];
}

function labelText(s: Strings, row: Row): string {
  return typeof row.label === "string" ? s.t.label[row.label] : row.label.raw;
}

function labelNode(s: Strings, row: Row): HTMLElement {
  if (typeof row.label === "string") return h("dt", {}, s.t.label[row.label]);
  // A name from the recipe, as written: monospace; a name the requester gave is marked as a claim.
  return h("dt", { class: row.label.claim ? "raw claimed" : "raw" }, row.label.raw);
}

/** A value that takes lines of its own (a struct, a list, a long text): under its label, not beside it. */
function isBlock(cell: Cell): boolean {
  return cell.kind === "rows" || cell.kind === "list" || (cell.kind === "text" && (cell.text.length > 40 || cell.text.includes("\n")));
}

/** Labelled rows, read like a slip: the label, dotted leaders, the value. */
function rowsNode(s: Strings, rows: Row[], cls: string): HTMLElement {
  return h(
    "dl",
    { class: `kv ${cls}` },
    ...rows.map((row) =>
      h(
        "div",
        { class: ["kv-row", typeof row.label === "string" ? `row-${row.label}` : null, isBlock(row.cell) ? "block" : null].filter((c) => c !== null).join(" ") },
        labelNode(s, row),
        h("dd", {}, ...valueNodes(s, row)),
      ),
    ),
  );
}

/** Small print: label and value on one line each, set small (a token, a passkey's name). */
function smallRowsNode(s: Strings, rows: Row[]): HTMLElement {
  return h("dl", { class: "small-print" }, ...rows.map((row) => h("div", { class: "sp-row" }, labelNode(s, row), h("dd", {}, ...valueNodes(s, row)))));
}

/**
 * The value the eye should land on, large, behind a marker stroke: an amount with its unit beside
 * it, a text whole, an address or a site under a small label.
 */
function figureNode(s: Strings, row: Row): HTMLElement {
  const cell = row.cell;
  if (cell.kind === "amount" && cell.known !== undefined) {
    // The amount in the token's or coin's units is what the eye lands on; the signed integer is right under it.
    return h(
      "div",
      { class: "figure figure-amount figure-known" },
      h("p", { class: "figure-value" }, h("code", { class: "v num mark" }, cell.known.amount), "\u00a0", h("span", { class: "symbol" }, cell.known.symbol)),
      h("p", { class: "figure-base" }, ...signedAmount(s, cell)),
    );
  }
  if (cell.kind === "amount") {
    return h("p", { class: "figure figure-amount" }, h("code", { class: "v num mark" }, cell.digits), " ", unitNode(s, cell));
  }
  if (cell.kind === "text") {
    return h("p", { class: "figure figure-text" }, h("span", { class: "v text" }, cell.text));
  }
  return h(
    "div",
    { class: `figure figure-${cell.kind}` },
    h("p", { class: "eyebrow" }, labelText(s, row)),
    h("p", { class: "figure-value" }, h("span", { class: "mark" }, ...cellNode(s, cell)), ...rowNotes(s, row)),
  );
}

/** From and to, one whole address a line, an arrow between them. */
function flowNode(s: Strings, rows: Row[]): HTMLElement {
  return h("dl", { class: "flow" }, ...rows.map((row) => h("div", { class: "flow-row" }, labelNode(s, row), h("dd", {}, ...valueNodes(s, row)))));
}

/** The foot of the slip, small print in one run: account, chain, expiry, fee; what a new passkey also signs. */
function footNode(s: Strings, rows: Row[]): HTMLElement {
  return h("dl", { class: "foot" }, ...rows.map((row) => h("div", { class: "foot-item" }, labelNode(s, row), " ", h("dd", {}, ...valueNodes(s, row)))));
}

function headText(s: Strings, head: Head): Child[] {
  switch (head.kind) {
    case "known":
      return [s.t.head.calls[head.name]];
    case "typed":
      return sentence(s.t.head.typed, { type: h("code", { class: "type-name" }, head.type) });
    case "actions":
      return [s.count(s.t.head.actions, head.n)];
    default:
      return [s.t.head[head.kind]];
  }
}

/** A batch's entries are listed in full up to this many; above it, each is one tap away. */
const ENTRIES_IN_FULL = 4;

/**
 * One action on the slip: its headline, the value it leads with (slipOf), from and to, the other
 * rows; a batch, its numbered entries in the same vocabulary. `level`: the headline's element.
 * Returns the action and its own foot (small print that belongs at the foot of the slip).
 */
function actionNode(s: Strings, action: Action, level: "h1" | "h3"): { node: HTMLElement; foot: Row[] } {
  const slip = slipOf(action);
  const headline = h(level, { class: action.danger ? "headline danger" : "headline" }, action.danger ? "⚠ " : null, ...headText(s, action.head));
  const lead = action.lead === null ? null : h("p", { class: "lead muted" }, s.t.valuesOf[action.lead]);
  const full = action.entries.length <= ENTRIES_IN_FULL;
  const entryNode = (entry: Action): HTMLElement => {
    const inner = actionNode(s, entry, "h3");
    const body = inner.foot.length > 0 ? [inner.node, footNode(s, inner.foot)] : [inner.node];
    return h("li", { class: entry.danger ? "entry danger" : "entry" }, ...(full ? body : [h("details", {}, h("summary", {}, ...headText(s, entry.head)), ...body)]));
  };
  const node = h(
    "div",
    { class: `action action-${action.head.kind}` },
    headline,
    lead,
    slip.figure !== null ? figureNode(s, slip.figure) : null,
    slip.under.length > 0 ? smallRowsNode(s, slip.under) : null,
    slip.flow.length > 0 ? flowNode(s, slip.flow) : null,
    slip.rows.length > 0 ? rowsNode(s, slip.rows, "primary") : null,
    action.entries.length > 0 ? h("ol", { class: "entries" }, ...action.entries.map(entryNode)) : null,
    action.more > 0 ? h("p", { class: "muted more-rows" }, s.count(s.t.more, action.more)) : null,
    action.quiet.length > 0 ? rowsNode(s, action.quiet, "quiet") : null,
  );
  return { node, foot: slip.foot };
}

/** The slip: what is signed, with its small print at the foot. Torn along its edges; red-edged when it is dangerous. */
function cardNode(s: Strings, card: Card): HTMLElement {
  const main = actionNode(s, card.action, "h1");
  const groups = card.groups.map((group) => ({ title: group.title, ...actionNode(s, group.action, "h3"), danger: group.action.danger }));
  const foot = [...main.foot, ...groups.flatMap((group) => group.foot), ...card.context];
  const danger = card.action.danger || groups.some((group) => group.danger);
  return h(
    "section",
    { class: danger ? "slip action-card danger" : "slip action-card" },
    main.node,
    ...groups.map((group) => h("div", { class: "group" }, h("h2", { class: "group-title" }, s.t.group[group.title]), group.node)),
    foot.length > 0 ? footNode(s, foot) : null,
  );
}

/**
 * The line that something changed the page (changed.ts): a caution, like who asks, and a statement.
 * `details`: it also says that the list is under Details (the request screen; the AirKeys screen
 * has no Details).
 */
export function changedNode(s: Strings, details: boolean): HTMLElement {
  return h("p", { class: "alert alert-opaque alert-changed", role: "note" }, `⚠ ${details ? s.text(s.t.changedLineDetails, { line: s.t.changedLine }) : s.t.changedLine}`);
}

/** Under Details: what the page saw, each item with its tag, attribute or function as code. */
function changesNode(s: Strings, changes: readonly PageChange[]): HTMLElement | null {
  if (changes.length === 0) return null;
  const item = (change: PageChange) => {
    const words = changeWords(s, change);
    const values = Object.fromEntries(Object.entries(words.values).map(([key, value]) => [key, h("code", { class: "value" }, value)]));
    return h("li", {}, ...sentence(words.template, values));
  };
  return h("section", { class: "page-changes" }, h("h2", {}, s.t.changedTitle), h("p", { class: "muted" }, s.t.changedNote), h("ul", {}, ...changes.map(item)));
}

/**
 * Warnings, directly above the card: they are never folded away. First, who asks when the page has
 * something to say about it: a postMessage origin as a plain line (a fact the browser verified),
 * anything else as a caution (the opaque value's), not as a danger, because it is a statement about
 * where the request comes from, not a finding about what is signed. The line
 * about changes to the page comes before them; requestScreen draws it (it can change on a press).
 */
function bannersNode(s: Strings, p: Prepared, unread: number, asker: AskerNote | null): HTMLElement[] {
  const view = p.view;
  const dangerous = view.findings.filter((f) => f.kind === "dangerous").length;
  return [
    asker === null
      ? null
      : askerCaution(asker)
        ? h("p", { class: "alert alert-opaque alert-asker", role: "note" }, `⚠ ${askerText(s, asker)}`)
        : h("p", { class: "asker-line", role: "note" }, askerText(s, asker)),
    dangerous > 0 ? h("p", { class: "alert alert-danger", role: "alert" }, `⚠ ${s.count(s.t.dangerBanner, dangerous)}`) : null,
    view.findings.some((f) => f.kind === "creation") ? h("p", { class: "alert alert-creation", role: "alert" }, `⚠ ${s.t.creationBanner}`) : null,
    view.opaque > 0 ? h("p", { class: "alert alert-opaque", role: "note" }, `⚠ ${s.count(s.t.opaqueBanner, view.opaque)}`) : null,
    unread > 0 ? h("p", { class: "alert alert-opaque", role: "note" }, `⚠ ${s.count(s.t.unreadBanner, unread)}`) : null,
  ].filter((banner) => banner !== null);
}

/** An amount the page knows, as the slip writes it: "25 USDC", or the token with no limit. */
function tokenAmountText(s: Strings, fact: TokenAmount): string {
  return fact.amount === null ? `${fact.symbol} ${s.t.unitMax}` : `${fact.amount}\u00a0${fact.symbol}`;
}

/**
 * Where the requester's words plainly contradict what is signed (core claimMismatches, SPEC §4.3):
 * one line under the claims, "The requester says USDT. What is signed is 25 USDC." It states the
 * two and never says which is right, or that a claim is true.
 */
function mismatchNode(s: Strings, mismatches: readonly ClaimMismatch[]): HTMLElement | null {
  if (mismatches.length === 0) return null;
  // A token named in place of another is said by its symbol; an amount, as written.
  const said = [...new Set(mismatches.map((m) => (m.kind === "symbol" ? m.symbol : m.words)))];
  const facts: TokenAmount[] = [];
  for (const m of mismatches) for (const fact of m.signed) if (!facts.includes(fact)) facts.push(fact);
  const value = (text: string) => h("b", { class: "mismatch-value" }, text);
  return h(
    "p",
    { class: "mismatch", role: "alert" },
    "⚠ ",
    ...sentence(s.t.claimDiffers, { said: value(s.list(said)), signed: value(s.list(facts.map((fact) => tokenAmountText(s, fact)))) }),
  );
}

/** What the requester says: one small line under the card, apart from it, marked "not checked"; words that contradict what is signed marked, and said. */
function claimsNode(s: Strings, p: Prepared, mismatches: readonly ClaimMismatch[]): HTMLElement | null {
  if (p.claims.length === 0) return null;
  const differs = new Set(mismatches.map((m) => m.index));
  const line = h(
    "p",
    { class: "claims" },
    h("span", { class: "claims-title" }, s.t.claims),
    " ",
    ...p.claims.flatMap((claim, i) => [
      i > 0 ? h("span", { class: "sep" }, " · ") : null,
      h("span", { class: "claim" }, h("span", { class: "claim-key" }, claim.key), " ", differs.has(i) ? h("mark", { class: "claim-differs", title: s.t.claimDiffersTitle }, claim.display) : claim.display),
    ]),
    " ",
    h("span", { class: "badge badge-claim" }, s.t.claimsNote),
  );
  return mismatches.length === 0 ? line : h("div", { class: "claims-block" }, line, mismatchNode(s, mismatches));
}

// ---- Details: All values, and the request ----

/** Where the answer goes, whose passkey, the page version and the request's other parameters. */
function requestFactsNode(s: Strings, p: Prepared, requester: Requester, destination: Destination, version: string | null): HTMLElement {
  const rows: Child[] = [];
  const row = (label: string, ...value: Child[]) => rows.push(h("dt", {}, label), h("dd", {}, ...value));
  row(s.t.askedBy, ...requesterNodes(s, requester));
  row(s.t.answerGoesTo, ...destinationNodes(s, destination));
  row(s.t.passkeyFor, h("code", { class: "value" }, p.rpId));
  if (p.method === "create") {
    row(s.t.algorithms, (p.algs ?? []).map((alg) => (COSE_NAMES[alg] === undefined ? String(alg) : `${alg} (${COSE_NAMES[alg]})`)).join(", "));
    if ((p.exclude ?? []).length > 0) {
      row(s.t.exclude, ...(p.exclude ?? []).map((id) => h("div", {}, valueText(s, id))));
    }
  } else if (p.credentials === undefined) {
    row(s.t.credentials, s.t.anyPasskey);
  } else {
    row(s.t.credentials, ...p.credentials.map((c) => h("div", {}, valueText(s, c.id), c.transports !== undefined ? h("span", { class: "muted" }, ` ${c.transports.join(", ")}`) : null)));
  }
  const route = [...(p.route.hints ?? []), ...(p.route.attachment !== undefined ? [p.route.attachment] : [])];
  if (route.length > 0) {
    row(s.t.route, route.join(", "), " ", unverifiedBadge(s));
  }
  row(s.t.pageVersion, version === null ? s.t.versionUnknown : h("code", { class: "value" }, version));
  return h("section", { class: "request-facts" }, h("h2", {}, s.t.requestFacts), h("dl", { class: "facts-list" }, ...rows));
}

/** "Details": one disclosure; its summary says how many values it holds and how many are folded or opaque. */
function detailsNode(s: Strings, p: Prepared, open: boolean, changes: HTMLElement, facts: HTMLElement): HTMLElement {
  const counts = countValues(p.view.root);
  const notes = [s.count(s.t.valueCount, counts.values), ...countNotes(s, counts.folded, p.view.opaque)];
  return h(
    "details",
    { class: "more", open },
    h("summary", {}, h("span", { class: "summary-title" }, s.t.details), h("span", { class: "muted" }, ` · ${notes.join(" · ")}`)),
    changes,
    allValuesNode(s, p),
    facts,
  );
}

// ---- the fingerprint and the explainer (SPEC §4.1) ----

/** The fingerprint the core worked out (RecipeView.fingerprint), as a value to compare. */
function fingerprintValue(view: RecipeView, cls?: string): HTMLElement {
  return h("code", cls === undefined ? {} : { class: cls }, "0x", h("strong", {}, view.fingerprint));
}

/** The fingerprint as a stamp: the thing people compare, set as an object; its label small inside it. */
function fingerprintNode(s: Strings, view: RecipeView, name: string): HTMLElement {
  const title = view.fingerprintOf === "sha256" ? s.t.fingerprintSha256 : s.text(s.t.fingerprintTitle, { name });
  return h("span", { class: "stamp", title }, h("span", { class: "stamp-label" }, s.t.fingerprint), " ", fingerprintValue(view, "stamp-value"));
}

/**
 * "Understand with Elume": a link-style button that opens a small sheet. The sheet says what
 * using an explainer means first, then offers the link and the code. Nothing is sent unless the
 * person opens the link or films the code.
 */
function explainerSheet(s: Strings, p: Prepared, requestBytes: Uint8Array): { button: HTMLElement; sheet: HTMLDialogElement; stop(): void } {
  const host = explainerHost(EXPLAINER);
  const name = explainerName(EXPLAINER);
  const link = h("a", { class: "button primary", href: inspectUrl(EXPLAINER, requestBytes), target: "_blank", rel: "noopener noreferrer" }, `${s.text(s.t.explainerOpen, { host })} ↗`);
  const toggle = h("button", { type: "button" }, s.t.explainerShowCode);
  const close = h("button", { type: "button", class: "close" }, s.t.close);
  // The code over the whole window (lumen-code.ts), above this sheet; closing it comes back here.
  const holder = h("div", { class: "explainer-code" });
  let code: ReturnType<typeof codeView> | null = null;
  const hideCode = () => code?.close();
  toggle.addEventListener("click", () => {
    // Built on the first click only: nothing is compressed or drawn unless the person asks.
    if (code === null) {
      const hide = h("button", { type: "button" }, s.t.explainerHideCode);
      hide.addEventListener("click", hideCode);
      code = codeView(s, REQUEST_FILE, requestBytes, {
        top: [h("p", { class: "code-view-title" }, s.text(s.t.explainerCodeNote, { name }), " ", h("code", {}, REQUEST_FILE))],
        actions: [hide],
      });
      holder.append(code.element);
    }
    code.open();
  });
  const sheet = h(
    "dialog",
    { class: "sheet", "aria-labelledby": "sheet-title" },
    h("h2", { id: "sheet-title" }, s.text(s.t.understand, { name })),
    h("p", {}, s.text(s.t.explainerNote, { name, host })),
    h("p", {}, ...sentence(s.t.explainerCheck, { fingerprint: fingerprintValue(p.view, "value num") })),
    h("div", { class: "buttons start" }, link, toggle),
    holder,
    h("div", { class: "buttons" }, close),
  );
  const shut = () => {
    hideCode();
    if (sheet.open) sheet.close();
  };
  close.addEventListener("click", shut);
  sheet.addEventListener("close", hideCode);
  const button = h("button", { type: "button", class: "link explain-link" }, s.text(s.t.understand, { name }));
  button.addEventListener("click", () => {
    if (typeof sheet.showModal === "function") sheet.showModal();
    else sheet.setAttribute("open", "");
  });
  return { button, sheet, stop: shut };
}

// ---- the request screen ----

export type Decision = "confirm" | "airkeys" | "reject";

export interface SignOptions {
  /** The browser can use a passkey (WebAuthn). */
  passkey: boolean;
  /** AirKeys can answer; `first`: it is the main button (the request's first route hint). */
  airkeys: { first: boolean } | null;
  /** The request bytes exactly as received, for an explainer. */
  requestBytes: Uint8Array;
  /** The page's version hash, for Details. */
  version: string | null;
  /** The page's host name (location.hostname): when the rpId is another, the first screen says whose passkeys sign. */
  host: string;
  /** What the page has seen so far that changed it (changed.ts); read each time the screen is drawn. */
  changes: () => readonly PageChange[];
}

export interface RequestScreen {
  element: HTMLElement;
  /** Enables the buttons; called once the screen is in the document. */
  ready(): void;
  /** Resolves with the person's one decision. */
  decision: Promise<Decision>;
  /** Shows that the passkey prompt is open. */
  busy(): void;
  /** Stops what the screen runs (the explainer's code) when it is replaced before a decision. */
  dispose(): void;
  /** Draws the line about changes to the page, and its list under Details, again (after a check on a press). */
  showChanges(changes: readonly PageChange[]): void;
}

/** The request screen: what signing needs on the first screen, the rest one step away, the sticky action bar. */
export function requestScreen(s: Strings, p: Prepared, requester: Requester, destination: Destination, options: SignOptions): RequestScreen {
  const airkeysFirst = options.airkeys !== null && (options.airkeys.first || !options.passkey);
  const confirm = options.passkey
    ? h("button", { type: "button", class: airkeysFirst ? undefined : "primary", disabled: true }, p.method === "create" ? s.t.confirmCreate : s.t.confirmGet)
    : null;
  const airkeys =
    options.airkeys !== null
      ? h("button", { type: "button", class: airkeysFirst ? "primary airkeys-button" : "airkeys-button", disabled: true }, p.method === "create" ? s.t.createAirKeys : s.t.signAirKeys)
      : null;
  const reject = h("button", { type: "button", disabled: true }, s.t.reject);
  const explainer = explainerSheet(s, p, options.requestBytes);
  const status = h("p", { class: "status muted", role: "status" });
  const reading = readingOf(p.view);
  // SPEC §4: a dangerous call, an account creation, an opaque value, a call the page cannot read or
  // a claim that contradicts what is signed needs one extra acknowledgement.
  const unread = unreadCalls(shownLines(reading));
  // SPEC §4.3: the requester's words plainly contradict what is signed; that needs the acknowledgement too.
  const signed = signedTokens(reading);
  const mismatches = signed === null ? [] : claimMismatches(p.claims, signed);
  const ackNeeded = needsAcknowledgement(p.view) || unread > 0 || mismatches.length > 0;
  const ackBox = h("input", { type: "checkbox", id: "ack", disabled: true });
  const dangerous = p.view.findings.filter((f) => f.kind === "dangerous").length;
  const ackItems = [
    dangerous > 0 ? s.count(s.t.ackDangerous, dangerous) : null,
    p.view.findings.some((f) => f.kind === "creation") ? s.t.ackCreation : null,
    p.view.opaque > 0 ? s.count(s.t.ackOpaque, p.view.opaque) : null,
    unread > 0 ? s.count(s.t.ackUnread, unread) : null,
    mismatches.length > 0 ? s.t.ackClaimDiffers : null,
  ].filter((item) => item !== null);
  const ack = ackNeeded ? h("label", { class: "ack", for: "ack" }, ackBox, h("span", {}, s.text(s.t.ack, { items: s.list(ackItems) }))) : null;

  let rendered = false;
  let decided = false;
  const update = () => {
    for (const sign of [confirm, airkeys]) {
      if (sign !== null) sign.disabled = !rendered || decided || (ackNeeded && !ackBox.checked);
    }
    reject.disabled = !rendered || decided;
    ackBox.disabled = !rendered || decided;
  };
  ackBox.addEventListener("change", update);

  const decision = new Promise<Decision>((resolve) => {
    const decide = (choice: Decision) => {
      if (decided) return;
      decided = true;
      explainer.stop();
      update();
      resolve(choice);
    };
    confirm?.addEventListener("click", () => decide("confirm"));
    airkeys?.addEventListener("click", () => decide("airkeys"));
    reject.addEventListener("click", () => decide("reject"));
  });

  const card = cardOf(p, reading);

  // The warnings, with the line about changes to the page first; it and its list under Details are
  // drawn again when a check on a press finds more (showChanges).
  const banners = bannersNode(s, p, unread, askerNote(requester, p.rpId));
  const warnings = h("div", { class: "warnings" });
  const changesHolder = h("div", { class: "page-changes-holder" });
  const drawChanges = (changes: readonly PageChange[]) => {
    replace(warnings, changes.length > 0 ? changedNode(s, true) : null, ...banners);
    warnings.hidden = warnings.childElementCount === 0;
    replace(changesHolder, changesNode(s, changes));
  };
  drawChanges(options.changes());

  const element = h(
    "article",
    { class: "request asking" },
    whoNode(s, requester, destination, passkeysLine(p.method, p.rpId, options.host)),
    warnings,
    cardNode(s, card),
    claimsNode(s, p, mismatches),
    detailsNode(s, p, card.open, changesHolder, requestFactsNode(s, p, requester, destination, options.version)),
    explainer.sheet,
    h(
      "div",
      { class: "actionbar" },
      ack,
      h(
        "div",
        { class: "bar-row" },
        h("div", { class: "checkrow" }, fingerprintNode(s, p.view, explainerName(EXPLAINER)), explainer.button),
        // The main button is last (rightmost).
        h("div", { class: "buttons main" }, reject, ...(airkeysFirst ? [confirm, airkeys] : [airkeys, confirm])),
      ),
      status,
    ),
  );

  return {
    element,
    ready() {
      rendered = true;
      update();
    },
    decision,
    busy() {
      status.textContent = s.t.inProgress;
    },
    dispose() {
      explainer.stop();
    },
    showChanges: drawChanges,
  };
}

// ---- after the decision ----

export interface Outcome {
  /** Signed / created, or nothing signed. */
  ok: boolean;
  method: "create" | "get" | null;
  /** The error code and reason, when not ok. */
  code?: string;
  reason?: string;
  /** Plain words for the person. */
  explanation: string[];
}

function copyButton(s: Strings, area: HTMLTextAreaElement): HTMLElement {
  const button = h("button", { type: "button" }, s.t.copy);
  button.addEventListener("click", () => {
    area.focus();
    area.select();
    const done = () => (button.textContent = s.t.copied);
    navigator.clipboard?.writeText(area.value).then(done, () => {
      if (document.execCommand("copy")) done();
    });
  });
  return button;
}

/** What the result screen offers besides the answer box (camera channel: the code again, the next request). */
export interface ResultActions {
  /** Opens the answer's code over the window again. */
  showCode?: () => void;
  /** Scans the next request. */
  next?: () => void;
}

/** The result: what happened, and the one next step (nothing, a button, or copying the answer). */
export function resultScreen(s: Strings, outcome: Outcome, answerText: string, destination: Destination, delivery: Delivery, actions: ResultActions = {}): HTMLElement {
  const area = h("textarea", { class: "value answer", readonly: true, rows: "8", spellcheck: "false" });
  // The paste channel gives the answer's text form (CHANNELS.md §4); every other, its JSON.
  area.value = delivery.copy ?? answerText;
  const handed = delivery.sent && (destination.kind === "origin" || destination.kind === "native" || destination.kind === "code");
  const manual = !handed;
  let where: Child;
  if (delivery.sent && destination.kind === "origin") {
    where = h("p", {}, ...sentence(s.t.sentOrigin, { origin: h("code", { class: "value origin" }, destination.origin) }));
  } else if (delivery.sent && destination.kind === "native") {
    where = h("p", {}, ...sentence(s.t.sentOrigin, { origin: h("code", { class: "value origin" }, destination.host) }));
  } else if (delivery.sent && destination.kind === "code") {
    where = h("p", {}, s.t.answerCodeLine);
  } else if (delivery.sent && destination.kind === "text") {
    where = h("p", {}, s.t.copyAnswerLine);
  } else if (delivery.sent && destination.kind === "scheme") {
    where = h("p", {}, s.text(s.t.sentScheme, { scheme: destination.scheme }));
  } else if (delivery.link !== undefined && destination.kind === "scheme") {
    where = h("p", {}, s.text(s.t.pressToSend, { scheme: destination.scheme }));
  } else {
    where = h("p", { class: "alert alert-opaque" }, s.t.notSent);
  }
  const buttons: HTMLElement[] = [];
  if (actions.showCode !== undefined) {
    const again = h("button", { type: "button", class: "primary" }, s.t.showAnswerCode);
    again.addEventListener("click", actions.showCode);
    buttons.push(again);
  }
  if (actions.next !== undefined) {
    const next = h("button", { type: "button" }, s.t.scanNext);
    next.addEventListener("click", actions.next);
    buttons.push(next);
  }
  // Pasted in, copied out: Copy is the main button (CHANNELS.md §4).
  const copy = copyButton(s, area);
  if (destination.kind === "text" && delivery.sent) copy.classList.add("primary");
  return h(
    "section",
    { class: outcome.ok ? "slip result ok" : "slip result failed", role: "status" },
    h("h1", {}, outcome.ok ? (outcome.method === "create" ? s.t.doneCreate : s.t.doneGet) : s.t.notSigned),
    ...outcome.explanation.map((line) => h("p", {}, line)),
    where,
    delivery.link !== undefined ? h("p", {}, h("a", { class: "button primary", href: delivery.link }, s.t.openApp)) : null,
    buttons.length > 0 ? h("div", { class: "buttons start result-actions" }, ...buttons) : null,
    h(
      "details",
      { class: "answer-box", open: manual },
      h("summary", {}, s.t.answer, outcome.code !== undefined ? h("span", { class: "muted" }, ` · ${outcome.code}${outcome.reason ? ` (${outcome.reason})` : ""}`) : null),
      area,
      h("div", { class: "buttons start" }, copy),
    ),
  );
}

/** The answer as a code over the whole window (CHANNELS.md §3.3): what to do above it, Close below. */
export function answerCodeView(s: Strings, answer: Uint8Array): CodeView {
  const done = h("button", { type: "button", class: "primary" }, s.t.close);
  const view = codeView(s, ANSWER_FILE, answer, {
    top: [h("p", { class: "code-view-title" }, s.t.answerCodeTitle), h("p", { class: "code-view-note" }, h("code", {}, ANSWER_FILE))],
    actions: [done],
  });
  done.addEventListener("click", () => view.close());
  return view;
}

/** A plain message screen (loading, waiting, no request, session ended). */
export function messageScreen(text: string, extra: Child = null): HTMLElement {
  return h("section", { class: "card message" }, h("p", {}, text), extra);
}

/** The bar at the top: the name, and the language menu. */
export function headerNode(s: Strings, onLocale: (code: LocaleCode) => void): HTMLElement {
  const select = h(
    "select",
    { class: "lang", "aria-label": s.t.language, title: s.t.language },
    ...LOCALE_CODES.map((code) => h("option", { value: code, lang: LOCALES[code].htmlLang, selected: code === s.code }, LOCALES[code].name)),
  );
  select.addEventListener("change", () => {
    const code = LOCALE_CODES.find((c) => c === select.value);
    if (code !== undefined) onLocale(code);
  });
  return h("header", { class: "bar" }, h("span", { class: "brand" }, s.t.appName), select);
}

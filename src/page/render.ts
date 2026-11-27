// What the page shows (SPEC §4), built from the core's view model with dom.ts only.
//
// The request screen holds what signing needs, and nothing else:
//   1. who asked, and whether the browser verified it (one line);
//   2. what is signed, read by the page from the signed bytes (reading.ts), in one solid card,
//      with one quiet context line (account · chain · expiry) and the network fee under it;
//   3. warnings, when there are any;
//   4. the requester's claims, apart, in a dashed box;
//   5–7. in the sticky action bar: the fingerprint (the challenge's first 8 hex digits), the way
//      to an explainer (SPEC §4.1), the acknowledgement when one is needed, and the buttons.
// One step away: "All values", the complete recipe tree where every name carries its source tag
// ("signed", "page" or "claim"), and "Details" (where the answer goes, the passkey's site, the
// page version, the request's other parameters). On the first screen the structure carries the
// fact-or-claim distinction: the solid card is read from what is signed, the dashed box is not.
//
// Addresses are never shortened (address poisoning relies on it): they are set in groups of four
// digits that wrap only between groups, the first and last groups in bold. Hex over 32 bytes is
// folded into a <details> that shows every byte when opened, and counted.

/// <reference lib="dom" />

import type { CallView, FieldView, LeafView, ListView, NameSource, NameView, Prepared, RecipeView, StepView, ValueView } from "../core/index.ts";
import type { Delivery, Destination, Requester } from "./channel.ts";
import { type Child, h } from "./dom.ts";
import { EXPLAINER, explainerHost, explainerName, inspectUrl, REQUEST_FILE } from "./explainer.ts";
import { type LocaleCode, LOCALE_CODES, LOCALES, type Strings } from "./i18n.ts";
import { codeDisplay } from "./lumen-code.ts";
import {
  callValues,
  type Creation,
  fill,
  functionName,
  hexGroups,
  type Line,
  type Part,
  plainTime,
  type Reading,
  readingOf,
  shownLines,
  treeIsSubstance,
  unreadCalls,
  type Wrapper,
} from "./reading.ts";
import { answerElsewhere, COSE_NAMES, countValues, foldHex, needsAcknowledgement } from "./view-model.ts";

// ---- values ----

/**
 * A hex value of up to 32 bytes in groups of four digits, the first and last in bold. It breaks
 * only between halves (an address: five groups and five), or between groups when a half is still
 * too wide; copying it gives the value without spaces.
 */
function hexNode(hex: string): HTMLElement {
  const groups = hexGroups(hex);
  if (groups.length === 1) return h("code", { class: "value" }, hex);
  const last = groups.length - 1;
  const group = (text: string, i: number) => (i === 0 || i === last ? h("b", {}, text) : h("span", {}, text));
  const middle = Math.ceil(groups.length / 2);
  const half = (from: number, to: number) => h("span", { class: "half" }, ...groups.slice(from, to).flatMap((text, j) => [j > 0 ? h("wbr") : null, group(text, from + j)]));
  return h("code", { class: "value hex-groups" }, half(0, middle), h("wbr"), half(middle, groups.length));
}

/** A value in a sentence or a row: grouped hex, a folded long hex, or a number or word that never breaks. */
function valueNode(s: Strings, value: string, multiline = false): HTMLElement {
  if (value.startsWith("0x")) {
    return foldHex(value) === null ? hexNode(value) : foldedNode(s, value);
  }
  return h("code", { class: multiline ? "value text" : value.length > 30 ? "value" : "value num" }, value);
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

/** Slots that hold a count the page made, not a value read from the request: shown as words. */
const COUNT_SLOTS = new Set(["n", "bytes"]);

/**
 * A filled template: the language's words as text, the values as values. `words`: slots that
 * hold words of the page here, not a value (the address called, when the page does not know it).
 */
function partNodes(s: Strings, parts: Part[], words: ReadonlySet<string> = COUNT_SLOTS): Child[] {
  return parts.map((part) => ("text" in part ? part.text : COUNT_SLOTS.has(part.slot) || words.has(part.slot) ? part.value : valueNode(s, part.value)));
}

/** When a line's target is not known, the slots that name it hold words. */
const UNKNOWN_TARGET_SLOTS: ReadonlySet<string> = new Set(["account", "token"]);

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

function domainNode(s: Strings, domain: FieldView[]): HTMLElement {
  return h("details", { class: "node", open: true }, h("summary", {}, h("span", { class: "key" }, s.t.domain), typeNode("EIP712Domain")), fieldsBody(s, domain));
}

function stepInputs(s: Strings, step: StepView): Child[] {
  switch (step.op) {
    case "eip712":
      return [
        keyRow(s.t.primaryType, nameNode(s, step.primaryType), step.shape !== undefined ? h("span", { class: "muted" }, s.text(s.t.shape, { shape: step.shape }), " ", tag(s, "page")) : null),
        domainNode(s, step.domain),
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

/** "All values (N)": the complete recipe tree, with how many values it holds, folds and marks opaque. */
function allValuesNode(s: Strings, p: Prepared, open: boolean): HTMLElement {
  const counts = countValues(p.view.root);
  const notes = countNotes(s, counts.folded, p.view.opaque);
  return h(
    "details",
    { class: "all-values", open },
    h("summary", {}, h("span", { class: "summary-title" }, s.text(s.t.allValues, { n: counts.values })), notes.length > 0 ? h("span", { class: "muted" }, ` · ${notes.join(" · ")}`) : null),
    // Where the tree is what is signed, the lead-in above it already says what it is.
    open ? null : h("p", { class: "muted" }, s.t.allValuesNote),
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
    case "manual":
      return [s.t.manualDest];
  }
}

/**
 * Who asked: one line. Where the answer goes is said only when it is not simply back to who
 * asked (answerElsewhere); it is always under Details.
 */
export function whoNode(s: Strings, requester: Requester, destination: Destination): HTMLElement {
  return h(
    "div",
    { class: "who" },
    h("p", {}, ...sentence(s.t.from, { who: h("span", { class: "keep" }, ...requesterNodes(s, requester)) })),
    answerElsewhere(requester, destination)
      ? h("p", { class: "muted" }, ...sentence(s.t.answerTo, { dest: h("span", { class: "keep" }, ...destinationNodes(s, destination)) }))
      : null,
  );
}

// ---- what is signed ----

/** One execution in plain words, read from signed bytes. */
function lineNode(s: Strings, line: Line): HTMLElement {
  const to = line.to ?? s.t.unknownTarget;
  const also = (value: string | null): Child =>
    value !== null && value !== "0" ? h("span", { class: "also-value" }, ...partNodes(s, fill(s.t.withValue, { value }))) : null;
  switch (line.kind) {
    case "call": {
      const name = functionName(line.call) as keyof Strings["t"]["calls"];
      const template = line.call.function.source === "page" ? s.t.calls[name] : undefined;
      const dangerous = line.call.dangerous === true;
      const head: Child[] =
        template !== undefined
          ? partNodes(s, fill(template, { token: to, account: to, ...callValues(line) }), line.to === null ? UNKNOWN_TARGET_SLOTS : COUNT_SLOTS)
          : sentence(s.t.otherCall, { to: line.to === null ? to : valueNode(s, to), function: h("code", { class: "value fn" }, line.call.function.text) });
      return h(
        "li",
        { class: dangerous ? "line dangerous" : "line" },
        h(
          "div",
          { class: "say" },
          dangerous ? dangerBadge(s) : null,
          dangerous ? " " : null,
          ...head,
          line.delegate === true ? h("span", { class: "also-value" }, s.t.byDelegatecall) : null,
          also(line.value),
        ),
        template === undefined ? rowsNode(s, line.call.args) : null,
      );
    }
    case "send":
      return h("li", { class: "line" }, h("div", { class: "say" }, ...partNodes(s, fill(s.t.send, { to: line.to, value: line.value }))));
    case "unread":
      return h(
        "li",
        { class: line.opaque ? "line unread opaque" : "line unread" },
        h(
          "div",
          { class: "say" },
          ...partNodes(
            s,
            fill(s.form(line.delegate === true ? s.t.unreadDelegate : line.to === null ? s.t.unreadNoTarget : s.t.unread, line.bytes), { to, bytes: String(line.bytes) }),
            line.to === null ? new Set(["to"]) : COUNT_SLOTS,
          ),
          also(line.value),
          line.opaque ? " " : null,
          line.opaque ? opaqueBadge(s) : null,
        ),
      );
    case "batch": {
      const n = line.entries.length;
      // A batch run by delegatecall is run by one of the MultiSend contracts SPEC §5 accepts (any
      // other is refused; in an account's setup, the setup line already names it), so its address
      // says nothing more; it is under All values. An account's own batch is sent through nothing.
      const head =
        n === 0
          ? [s.t.batchEmpty]
          : line.delegate || line.own === true
            ? partNodes(s, fill(s.form(s.t.batchDelegate, n), { n: String(n) }))
            : partNodes(s, fill(s.form(s.t.batchCall, n), { n: String(n), to }), line.to === null ? new Set(["to"]) : COUNT_SLOTS);
      return h(
        "li",
        { class: "line batch" },
        h("div", { class: "say batch-head" }, ...head, also(line.value)),
        n === 0 ? null : h("ol", { class: "lines" }, ...line.entries.map((entry) => lineNode(s, entry))),
      );
    }
    case "account":
      return h(
        "li",
        { class: "line account" },
        h("div", { class: "say" }, ...partNodes(s, fill(s.t.accountExecutes, { to }), line.to === null ? new Set(["to"]) : COUNT_SLOTS), also(line.value)),
        h("ul", { class: "lines" }, lineNode(s, line.inner)),
        line.extra.length > 0 ? h("div", { class: "also" }, h("p", { class: "muted" }, s.t.alsoSigned), rowsNode(s, line.extra)) : null,
      );
  }
}

function linesNode(s: Strings, lines: Line[]): HTMLElement {
  // One execution reads as a sentence; several as a numbered list.
  return h(lines.length > 1 ? "ol" : "ul", { class: lines.length > 1 ? "lines top" : "lines top single" }, ...lines.map((line) => lineNode(s, line)));
}

/**
 * Named values as rows, without source tags: typed data, the arguments of a call the page has
 * no words for. Nested structures are rows inside rows; a step shows its result and what it is.
 */
function rowsNode(s: Strings, fields: FieldView[]): HTMLElement {
  return h(
    "dl",
    { class: "rows" },
    ...fields.flatMap((field, i) => [h("dt", {}, field.name?.text ?? `[${i}]`), h("dd", {}, ...rowValue(s, field.value))]),
  );
}

function rowValue(s: Strings, value: ValueView): Child[] {
  if (value.kind === "list") return [rowsNode(s, value.items)];
  if (value.kind === "leaf") {
    return [
      valueNode(s, value.display, value.text === true || value.type === "string"),
      value.opaque === true ? opaqueBadge(s) : null,
      value.time !== undefined && value.display !== "0" ? h("span", { class: "muted" }, ` = ${plainTime(value.time)}`) : null,
      value.decoded !== undefined ? callRows(s, value.decoded) : null,
    ];
  }
  return [valueNode(s, value.display), h("span", { class: "muted" }, ` ${opLabel(s, value)}`), value.decoded !== undefined ? callRows(s, value.decoded) : null];
}

function callRows(s: Strings, call: CallView): HTMLElement {
  return h("div", { class: "call-rows" }, h("code", { class: "value fn" }, call.function.text), call.dangerous === true ? dangerBadge(s) : null, rowsNode(s, call.args));
}

/** The substance itself. `allValues` is placed here when the tree is the substance. */
function substanceBody(s: Strings, p: Prepared, reading: Reading, allValues: HTMLElement): Child[] {
  const substance = reading.substance;
  switch (substance.kind) {
    case "actions":
      return [
        substance.found === true ? h("p", { class: "lead-in" }, s.t.callsInside) : null,
        linesNode(s, substance.lines),
        substance.refund !== null
          ? h(
              "p",
              { class: "quiet" },
              ...partNodes(
                s,
                fill(s.t.refund, {
                  gasPrice: substance.refund.gasPrice,
                  baseGas: substance.refund.baseGas ?? "?",
                  safeTxGas: substance.refund.safeTxGas ?? "?",
                  gasToken: substance.refund.gasToken ?? "?",
                  refundReceiver: substance.refund.refundReceiver ?? "?",
                }),
              ),
            )
          : null,
      ];
    case "message": {
      const value = substance.value;
      if (value.kind === "leaf" && value.text === true) {
        return [h("p", { class: "lead-in" }, s.t.messageText), h("pre", { class: "value text whole big" }, value.display)];
      }
      return [h("p", { class: "lead-in" }, s.t.messageBytes), h("div", {}, ...rowValue(s, value))];
    }
    case "typed":
      return [
        h("p", { class: "lead-in" }, ...partNodes(s, fill(s.t.typed, { type: substance.step.primaryType.text }))),
        rowsNode(s, substance.step.message.items),
      ];
    case "text":
      return [h("p", { class: "lead-in" }, s.t.textChallenge), h("pre", { class: "value text whole big" }, substance.text)];
    case "values": {
      const value = substance.value;
      const head = value.kind === "step" && (value.op === "keccak256" || value.op === "sha256") ? s.t.valuesOf[value.op] : s.t.valuesOf.plain;
      if (treeIsSubstance(p.view, reading)) {
        return [h("p", { class: "lead-in" }, head), allValues];
      }
      return [h("p", { class: "lead-in" }, head), h("div", {}, ...rowValue(s, value))];
    }
  }
}

/** One quiet line: items joined by " · ". */
function contextLine(items: Child[][]): HTMLElement {
  return h("p", { class: "quiet context" }, ...items.flatMap((item, j) => [j > 0 ? " · " : null, h("span", { class: "item" }, ...item)]));
}

/**
 * The context of what is signed, one quiet line each: the EIP-712 domain of typed data (signed
 * names and values), the wrappers' account and chain, when it expires; then the network fee.
 */
function contextNodes(s: Strings, reading: Reading): HTMLElement[] {
  const lines: HTMLElement[] = [];
  if (reading.substance.kind === "typed" && reading.substance.step.domain.length > 0) {
    lines.push(
      contextLine([
        [h("strong", {}, s.t.domain)],
        ...reading.substance.step.domain.map((field) => [h("span", { class: "fname" }, field.name?.text ?? ""), " ", ...rowValue(s, field.value)]),
      ]),
    );
  }
  const wrappers = reading.wrappers.map((wrapper: Wrapper, i) => {
    const items: Child[][] = [[h("strong", {}, s.t.wrapper[wrapper.kind])]];
    if (wrapper.account !== null) items.push(partNodes(s, fill(s.t.account, { account: wrapper.account })));
    if (wrapper.chainId !== null) items.push(partNodes(s, fill(s.t.chain, { chain: wrapper.chainId })));
    // The expiry belongs to the innermost wrapper (a SafeOp).
    if (i === reading.wrappers.length - 1) {
      if (reading.expiry?.after != null) items.push(partNodes(s, fill(s.t.notBefore, { time: plainTime(reading.expiry.after) })));
      if (reading.expiry?.until != null) items.push(partNodes(s, fill(s.t.expires, { time: plainTime(reading.expiry.until) })));
    }
    return contextLine(items);
  });
  lines.push(...wrappers);
  if (reading.fee !== null) {
    lines.push(h("p", { class: "quiet" }, ...partNodes(s, fill(s.t.maxFee, { fee: reading.fee.wei })), reading.fee.paymaster ? ` ${s.t.paymaster}` : null));
  }
  if (reading.deploys !== null) {
    lines.push(h("p", { class: "quiet" }, s.count(s.t.deploys, reading.deploys.bytes), reading.deploys.opaque ? " " : null, reading.deploys.opaque ? opaqueBadge(s) : null));
  }
  return lines;
}

/**
 * An account creation (SPEC §5): who will control the new account, then what its setup runs.
 * It runs before the operation's calls, so it comes first.
 */
function creationNode(s: Strings, creation: Creation): HTMLElement {
  const quiet = (template: string, values: Record<string, string>) => h("p", { class: "quiet" }, ...partNodes(s, fill(template, values)));
  return h(
    "div",
    { class: "creation" },
    h("p", { class: "say" }, s.count(s.t.creationOwners, creation.owners.length)),
    h("ul", { class: "owners" }, ...creation.owners.map((owner) => h("li", {}, valueNode(s, owner)))),
    creation.threshold !== null ? h("p", { class: "say" }, ...partNodes(s, fill(s.t.creationThreshold, { threshold: creation.threshold }))) : null,
    creation.singleton !== null ? quiet(s.t.creationContracts, { singleton: creation.singleton, factory: creation.factory }) : null,
    creation.fallbackHandler !== null ? quiet(s.t.creationFallback, { handler: creation.fallbackHandler }) : null,
    creation.payment !== null ? quiet(s.t.creationPayment, { amount: creation.payment.amount, token: creation.payment.token, receiver: creation.payment.receiver }) : null,
    creation.setup !== null ? h("p", { class: "quiet" }, s.t.creationSetup) : null,
    creation.setup !== null ? h("ul", { class: "lines single" }, lineNode(s, creation.setup)) : null,
  );
}

function bannersNode(s: Strings, p: Prepared, unread: number): Child[] {
  const view = p.view;
  const dangerous = view.findings.filter((f) => f.kind === "dangerous").length;
  return [
    dangerous > 0 ? h("p", { class: "alert alert-danger", role: "alert" }, `⚠ ${s.count(s.t.dangerBanner, dangerous)}`) : null,
    view.findings.some((f) => f.kind === "creation") ? h("p", { class: "alert alert-creation", role: "alert" }, `⚠ ${s.t.creationBanner}`) : null,
    view.opaque > 0 ? h("p", { class: "alert alert-opaque", role: "note" }, `⚠ ${s.count(s.t.opaqueBanner, view.opaque)}`) : null,
    unread > 0 ? h("p", { class: "alert alert-opaque", role: "note" }, `⚠ ${s.count(s.t.unreadBanner, unread)}`) : null,
  ];
}

function factsNode(s: Strings, p: Prepared, reading: Reading, unread: number, allValues: HTMLElement): HTMLElement {
  const context = contextNodes(s, reading);
  return h(
    "section",
    { class: "card facts" },
    h("h1", {}, p.method === "create" ? s.t.factsCreate : s.t.factsGet),
    ...bannersNode(s, p, unread),
    p.method === "create" ? h("p", { class: "lead-in" }, s.t.createBound) : null,
    reading.creation !== null ? creationNode(s, reading.creation) : null,
    ...substanceBody(s, p, reading, allValues),
    context.length > 0 ? h("div", { class: "context" }, ...context) : null,
  );
}

/** The requester's claims and, for create, the name it asks for: compact, apart, marked unverified. */
function claimsNode(s: Strings, p: Prepared): HTMLElement | null {
  const items = [...(p.method === "create" ? [{ key: s.t.passkeyName, display: p.nameDisplay ?? "" }] : []), ...p.claims];
  if (items.length === 0) return null;
  return h(
    "section",
    { class: "claims" },
    h("h2", {}, s.t.claims, " ", h("span", { class: "muted" }, `· ${s.t.claimsNote}`)),
    h(
      "dl",
      {},
      ...items.map((item) => h("div", { class: "claim" }, h("dt", {}, item.key), h("dd", {}, item.display))),
    ),
  );
}

/** Where the answer goes, whose passkey, the page version and the request's other parameters. */
function detailsNode(s: Strings, p: Prepared, requester: Requester, destination: Destination, version: string | null): HTMLElement {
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
  return h("details", { class: "more" }, h("summary", {}, h("span", { class: "summary-title" }, s.t.details)), h("dl", { class: "facts-list" }, ...rows));
}

// ---- the fingerprint and the explainer (SPEC §4.1) ----

/** The fingerprint the core worked out (RecipeView.fingerprint), as a value to compare. */
function fingerprintValue(view: RecipeView, cls?: string): HTMLElement {
  return h("code", cls === undefined ? {} : { class: cls }, "0x", h("strong", {}, view.fingerprint));
}

function fingerprintNode(s: Strings, view: RecipeView, name: string): HTMLElement {
  const title = view.fingerprintOf === "sha256" ? s.t.fingerprintSha256 : s.text(s.t.fingerprintTitle, { name });
  return h("span", { class: "fingerprint", title }, h("span", { class: "label" }, s.t.fingerprint), " ", fingerprintValue(view));
}

/**
 * "Understand with Elume": a button that opens a small sheet. The sheet says what using an
 * explainer means first, then offers the link and the code. Nothing is sent unless the person
 * opens the link or films the code.
 */
function explainerSheet(s: Strings, p: Prepared, requestBytes: Uint8Array): { button: HTMLElement; sheet: HTMLDialogElement; stop(): void } {
  const host = explainerHost(EXPLAINER);
  const name = explainerName(EXPLAINER);
  const link = h("a", { class: "button primary", href: inspectUrl(EXPLAINER, requestBytes), target: "_blank", rel: "noopener noreferrer" }, `${s.text(s.t.explainerOpen, { host })} ↗`);
  const toggle = h("button", { type: "button" }, s.t.explainerShowCode);
  const close = h("button", { type: "button", class: "close" }, s.t.close);
  const holder = h("div", { class: "explainer-code", hidden: true });
  let code: ReturnType<typeof codeDisplay> | null = null;
  const hideCode = () => {
    code?.stop();
    holder.hidden = true;
    toggle.textContent = s.t.explainerShowCode;
  };
  toggle.addEventListener("click", () => {
    if (!holder.hidden) {
      hideCode();
      return;
    }
    // Built on the first click only: nothing is compressed or drawn unless the person asks.
    if (code === null) {
      code = codeDisplay(s, REQUEST_FILE, requestBytes);
      holder.append(code.element, h("p", { class: "muted" }, s.text(s.t.explainerCodeNote, { name }), " ", h("code", {}, REQUEST_FILE)));
    }
    holder.hidden = false;
    toggle.textContent = s.t.explainerHideCode;
    code.start();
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
  const button = h("button", { type: "button", class: "explain-button" }, s.text(s.t.understand, { name }));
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
  // SPEC §4: a dangerous call, an account creation, an opaque value or a call the page cannot read needs one extra acknowledgement.
  const unread = unreadCalls(shownLines(reading));
  const ackNeeded = needsAcknowledgement(p.view) || unread > 0;
  const ackBox = h("input", { type: "checkbox", id: "ack", disabled: true });
  const dangerous = p.view.findings.filter((f) => f.kind === "dangerous").length;
  const ackItems = [
    dangerous > 0 ? s.count(s.t.ackDangerous, dangerous) : null,
    p.view.findings.some((f) => f.kind === "creation") ? s.t.ackCreation : null,
    p.view.opaque > 0 ? s.count(s.t.ackOpaque, p.view.opaque) : null,
    unread > 0 ? s.count(s.t.ackUnread, unread) : null,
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

  const inSubstance = treeIsSubstance(p.view, reading);
  // Open when the page recognised nothing: then the tree is what is signed, and it sits in that section.
  const allValues = allValuesNode(s, p, inSubstance);

  const element = h(
    "article",
    { class: "request asking" },
    whoNode(s, requester, destination),
    factsNode(s, p, reading, unread, allValues),
    claimsNode(s, p),
    h("div", { class: "one-step" }, inSubstance ? null : allValues, detailsNode(s, p, requester, destination, options.version)),
    explainer.sheet,
    h(
      "div",
      { class: "actionbar" },
      h("div", { class: "checkrow" }, fingerprintNode(s, p.view, explainerName(EXPLAINER)), explainer.button),
      ack,
      // The main button is last (rightmost).
      h("div", { class: "buttons main" }, reject, ...(airkeysFirst ? [confirm, airkeys] : [airkeys, confirm])),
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

/** The result: what happened, and the one next step (nothing, a button, or copying the answer). */
export function resultScreen(s: Strings, outcome: Outcome, answerText: string, destination: Destination, delivery: Delivery): HTMLElement {
  const area = h("textarea", { class: "value answer", readonly: true, rows: "8", spellcheck: "false" });
  area.value = answerText;
  const manual = !delivery.sent || destination.kind !== "origin";
  let where: Child;
  if (delivery.sent && destination.kind === "origin") {
    where = h("p", {}, ...sentence(s.t.sentOrigin, { origin: h("code", { class: "value origin" }, destination.origin) }));
  } else if (delivery.sent && destination.kind === "scheme") {
    where = h("p", {}, s.text(s.t.sentScheme, { scheme: destination.scheme }));
  } else if (delivery.link !== undefined && destination.kind === "scheme") {
    where = h("p", {}, s.text(s.t.pressToSend, { scheme: destination.scheme }));
  } else {
    where = h("p", { class: "alert alert-opaque" }, s.t.notSent);
  }
  return h(
    "section",
    { class: outcome.ok ? "card result ok" : "card result failed", role: "status" },
    h("h1", {}, outcome.ok ? (outcome.method === "create" ? s.t.doneCreate : s.t.doneGet) : s.t.notSigned),
    ...outcome.explanation.map((line) => h("p", {}, line)),
    where,
    delivery.link !== undefined ? h("p", {}, h("a", { class: "button primary", href: delivery.link }, s.t.openApp)) : null,
    h(
      "details",
      { class: "answer-box", open: manual },
      h("summary", {}, s.t.answer, outcome.code !== undefined ? h("span", { class: "muted" }, ` · ${outcome.code}${outcome.reason ? ` (${outcome.reason})` : ""}`) : null),
      area,
      h("div", { class: "buttons start" }, copyButton(s, area)),
    ),
  );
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

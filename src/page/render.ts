// What the page shows (SPEC §4), built from the core's view model with dom.ts only.
//
// The request screen has three layers:
//   1. the first screen: who asked, what is signed (reading.ts), money and time facts, warnings, claims;
//   2. "All values": the complete recipe tree, closed unless the page recognised nothing;
//   3. a sticky action bar: the challenge's first digits, the acknowledgement, the two buttons.
//
// Every name carries a text tag for its source — "signed", "page" or "claim" — so facts and
// claims differ in words and in border style, not only in colour. Hex over 32 bytes is folded
// into a <details> that shows every byte when opened. A region of bytes the page decoded is shown
// once as decoded; the recipe's own form of it stays one tap away ("as written in the request").

/// <reference lib="dom" />

import type { CallView, FieldView, LeafView, ListView, NameSource, NameView, Prepared, StepView, ValueView } from "../core/index.ts";
import type { Delivery, Destination, Requester } from "./channel.ts";
import { type Child, h } from "./dom.ts";
import { EXPLAINER, explainerHost, inspectUrl, REQUEST_FILE } from "./explainer.ts";
import type { Strings } from "./i18n.ts";
import { codeDisplay } from "./lumen-code.ts";
import { callValues, fill, functionName, type Line, type Part, plainTime, type Reading, readingOf, treeIsSubstance, unreadCalls, type Wrapper } from "./reading.ts";
import { challengeParts, COSE_NAMES, countValues, foldHex, needsAcknowledgement } from "./view-model.ts";

// ---- small pieces ----

function tag(s: Strings, source: NameSource): HTMLElement {
  return h("span", { class: `tag tag-${source}`, title: s.tagTitle[source] }, s.tag[source]);
}

function nameNode(s: Strings, name: NameView): HTMLElement {
  return h("span", { class: "named" }, h("span", { class: `name name-${name.source}` }, name.text), tag(s, name.source));
}

function typeNode(type: string): HTMLElement {
  return h("span", { class: "type" }, type);
}

function opaqueBadge(s: Strings): HTMLElement {
  return h("span", { class: "badge badge-opaque", title: s.opaqueTitle }, `⚠ ${s.opaque}`);
}

function dangerBadge(s: Strings): HTMLElement {
  return h("span", { class: "badge badge-danger", title: s.dangerousNote }, `⚠ ${s.dangerous}`);
}

/** A value string; long hex is folded and expandable. */
function valueText(s: Strings, display: string, multiline = false): HTMLElement {
  const folded = foldHex(display);
  if (folded === null) {
    return h("code", { class: multiline ? "value text" : "value" }, display);
  }
  return h(
    "details",
    { class: "hex" },
    h(
      "summary",
      {},
      h("code", { class: "value" }, `${folded.head}…${folded.tail}`),
      h("span", { class: "muted" }, ` ${s.bytes(folded.bytes)} · ${s.showAll}`),
    ),
    h("code", { class: "value full" }, display),
  );
}

/** A filled template: text as text, values in monospace. */
function partNodes(parts: Part[]): Child[] {
  return parts.map((part) => ("text" in part ? part.text : valueCode(part.value)));
}

/** A value in a sentence. Hex may break anywhere; a short number or time never breaks. */
function valueCode(value: string): HTMLElement {
  return h("code", { class: value.startsWith("0x") || value.length > 30 ? "value" : "value num" }, value);
}

// ---- the recipe tree ----

function leafNodes(s: Strings, leaf: LeafView): Child[] {
  return [
    valueText(s, leaf.display, leaf.text === true || leaf.type === "string"),
    leaf.type === "bytes" && leaf.bytes !== undefined && foldHex(leaf.display) === null ? h("span", { class: "muted" }, s.bytes(leaf.bytes)) : null,
    leaf.opaque === true ? opaqueBadge(s) : null,
    leaf.text === true ? h("span", { class: "muted" }, s.asText) : null,
    // 0 is "no time": validAfter 0 means valid at once, so no date is shown for it.
    leaf.time !== undefined && leaf.display !== "0" ? h("span", { class: "time" }, `= ${plainTime(leaf.time)} `, tag(s, "page")) : null,
  ];
}

function labelNodes(s: Strings, name: NameView | null, index: number | null, extra: Child[]): Child[] {
  return [
    name !== null ? nameNode(s, name) : index !== null ? h("span", { class: "index" }, `[${index}]`) : null,
    ...extra,
  ];
}

/** A slot and its value: one row for a literal, a collapsible node for a list or a step. */
function fieldNode(s: Strings, field: FieldView, index: number | null): HTMLElement {
  const extra: Child[] = field.lengthPrefix === true ? [h("span", { class: "muted" }, s.lengthPrefix)] : [];
  return valueNode(s, field.value, labelNodes(s, field.name, index, extra));
}

function valueNode(s: Strings, value: ValueView, label: Child[]): HTMLElement {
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
    return step.output === "preimage" ? s.op.eip712preimage : s.op.eip712;
  }
  return s.op[step.op];
}

function stepNode(s: Strings, step: StepView, label: Child[]): HTMLElement {
  const inputs = stepInputs(s, step);
  const body = h(
    "div",
    { class: "body" },
    h(
      "div",
      { class: "row step-result" },
      h("span", { class: "key" }, s.result),
      tag(s, "page"),
      valueText(s, step.display),
      // A folded value already says its length.
      foldHex(step.display) === null ? h("span", { class: "muted" }, s.bytes(step.bytes)) : null,
    ),
    // Bytes the page decoded are shown once, as decoded. How the request wrote them stays one tap away.
    ...(step.decoded !== undefined
      ? [callNode(s, step.decoded), writtenNode(s, step, inputs)]
      : inputs),
  );
  return h(
    "details",
    { class: "node step", open: true },
    h("summary", {}, ...label, typeNode(step.type), h("span", { class: "op" }, opLabel(s, step))),
    body,
  );
}

/** The recipe's own form of bytes the page decoded, closed; its summary says what it holds. */
function writtenNode(s: Strings, step: StepView, inputs: Child[]): HTMLElement {
  const counts = countValues({ ...step, decoded: undefined });
  const notes = [counts.folded > 0 ? s.foldedCount(counts.folded) : null, counts.opaque > 0 ? s.opaqueCount(counts.opaque) : null].filter((n) => n !== null);
  return h(
    "details",
    { class: "written" },
    h("summary", {}, s.asWritten, " ", h("span", { class: "op" }, opLabel(s, step)), notes.length > 0 ? ` · ${notes.join(" · ")}` : null, counts.opaque > 0 ? opaqueBadge(s) : null),
    ...inputs,
  );
}

function keyRow(key: string, ...rest: Child[]): HTMLElement {
  return h("div", { class: "row" }, h("span", { class: "key" }, key), ...rest);
}

function domainNode(s: Strings, domain: FieldView[]): HTMLElement {
  return h("details", { class: "node", open: true }, h("summary", {}, h("span", { class: "key" }, s.domain), typeNode("EIP712Domain")), fieldsBody(s, domain));
}

function stepInputs(s: Strings, step: StepView): Child[] {
  switch (step.op) {
    case "eip712":
      return [
        keyRow(s.primaryType, nameNode(s, step.primaryType), step.shape !== undefined ? h("span", { class: "muted" }, s.shape(step.shape), " ", tag(s, "page")) : null),
        domainNode(s, step.domain),
        valueNode(s, step.message, [h("span", { class: "key" }, s.message)]),
      ];
    case "eip191":
      return [valueNode(s, step.message, [h("span", { class: "key" }, s.message)])];
    case "call":
      return [keyRow(s.function, nameNode(s, step.function)), fieldsBody(s, step.args)];
    case "abi":
    case "packed":
      return [fieldsBody(s, step.items)];
    case "keccak256":
    case "sha256":
      return [valueNode(s, step.data, [])];
    case "text":
      return [h("pre", { class: "value text whole" }, step.text)];
  }
}

function callNode(s: Strings, call: CallView): HTMLElement {
  return h(
    "div",
    { class: call.dangerous === true ? "decoded dangerous" : "decoded" },
    h("div", { class: "row" }, h("span", { class: "muted" }, s.decoded, " "), nameNode(s, call.function), call.dangerous === true ? dangerBadge(s) : null),
    call.summary !== undefined ? h("p", { class: "summary-line" }, call.summary, " ", tag(s, "page")) : null,
    fieldsBody(s, call.args),
    call.entries !== undefined
      ? h(
          "details",
          { class: "node", open: true },
          h("summary", {}, h("span", { class: "key" }, s.batch), h("span", { class: "muted" }, String(call.entries.length))),
          h("div", { class: "body" }, ...call.entries.map((entry, i) => valueNode(s, entry, [h("span", { class: "key" }, s.batchEntry(i))]))),
        )
      : null,
  );
}

// ---- who asked ----

function verifiedTag(s: Strings): HTMLElement {
  return h("span", { class: "tag tag-signed tag-verified", title: s.verifiedTitle }, `✓ ${s.verified}`);
}

function requesterNodes(s: Strings, requester: Requester): Child[] {
  switch (requester.kind) {
    case "origin":
      return [h("code", { class: "value" }, requester.origin), verifiedTag(s)];
    case "app":
      return [requester.app === null ? s.appUnnamed : s.appClaim(requester.app), " ", tag(s, "requester")];
    case "unknown":
      return [s.appUnnamed];
  }
}

function destinationNodes(s: Strings, destination: Destination): Child[] {
  switch (destination.kind) {
    case "origin":
      return [h("code", { class: "value" }, destination.origin), verifiedTag(s)];
    case "scheme":
      return [s.schemeDest(destination.scheme), " ", h("span", { class: "tag tag-requester", title: s.schemeNote }, s.notChecked)];
    case "manual":
      return [s.manualDest];
  }
}

/** Who asked, where the answer goes and whose passkey: two or three short lines. */
export function partiesNode(s: Strings, requester: Requester, destination: Destination, rpId: string): HTMLElement {
  const sameOrigin = requester.kind === "origin" && destination.kind === "origin" && requester.origin === destination.origin;
  return h(
    "div",
    { class: "parties" },
    h("p", {}, h("span", { class: "label" }, s.askedBy), " ", ...requesterNodes(s, requester), sameOrigin ? h("span", { class: "muted" }, ` · ${s.answerBack}`) : null),
    sameOrigin ? null : h("p", {}, h("span", { class: "label" }, s.answerTo), " ", ...destinationNodes(s, destination)),
    h("p", {}, h("span", { class: "label" }, s.passkeyFor), " ", h("code", { class: "value" }, rpId), tag(s, "page")),
  );
}

// ---- what is signed ----

function wrapperNode(s: Strings, wrapper: Wrapper): HTMLElement {
  return h(
    "p",
    { class: "wrapper" },
    h("strong", {}, s.wrapper[wrapper.kind]),
    ...(wrapper.account !== null ? [" · ", s.account, " ", valueCode(wrapper.account)] : []),
    ...(wrapper.chainId !== null ? [" · ", s.chain, " ", valueCode(wrapper.chainId)] : []),
    " ",
    tag(s, "signed"),
  );
}

function withValue(s: Strings, value: string | null): Child[] {
  return value !== null && value !== "0" ? partNodes(fill(s.withValue, { value })) : [];
}

/** One execution in plain words. The words are the page's reading of signed bytes. */
function lineNode(s: Strings, line: Line): HTMLElement {
  const to = line.to ?? s.unknownTarget;
  switch (line.kind) {
    case "call": {
      const template = line.call.function.source === "page" ? s.calls[functionName(line.call)] : undefined;
      const dangerous = line.call.dangerous === true;
      const head: Child[] =
        template !== undefined
          ? partNodes(fill(template, { token: to, account: to, ...callValues(line) }))
          : [...partNodes(fill(s.otherCall, { to })), " ", nameNode(s, line.call.function)];
      return h(
        "li",
        { class: dangerous ? "line dangerous" : "line" },
        h("div", {}, dangerous ? dangerBadge(s) : null, dangerous ? " " : null, ...head, ...withValue(s, line.value), " ", tag(s, "page")),
        template === undefined ? fieldsBody(s, line.call.args) : null,
      );
    }
    case "send":
      return h("li", { class: "line" }, h("div", {}, ...partNodes(fill(s.send, { to: line.to, value: line.value })), " ", tag(s, "page")));
    case "unread":
      return h(
        "li",
        { class: line.opaque ? "line unread opaque" : "line unread" },
        h(
          "div",
          {},
          ...partNodes(fill(line.to === null ? s.unreadNoTarget : s.unread, { to, bytes: String(line.bytes) })),
          ...withValue(s, line.value),
          " ",
          line.opaque ? opaqueBadge(s) : null,
          tag(s, "page"),
        ),
      );
    case "batch": {
      const head =
        line.entries.length === 0 ? [s.batchEmpty] : partNodes(fill(line.delegate ? s.batchDelegate : s.batchCall, { n: String(line.entries.length), to }));
      return h(
        "li",
        { class: "line batch" },
        h("div", {}, ...head, ...withValue(s, line.value), " ", tag(s, "page")),
        line.entries.length === 0 ? null : h("ol", { class: "lines" }, ...line.entries.map((entry) => lineNode(s, entry))),
      );
    }
    case "account":
      return h(
        "li",
        { class: "line account" },
        h("div", {}, ...partNodes(fill(s.accountExecutes, { to })), ...withValue(s, line.value), " ", tag(s, "page")),
        h("ul", { class: "lines" }, lineNode(s, line.inner)),
        line.extra.length > 0 ? h("div", { class: "also" }, h("span", { class: "muted" }, s.alsoSigned), fieldsBody(s, line.extra)) : null,
      );
  }
}

function linesNode(s: Strings, lines: Line[]): HTMLElement {
  // One execution reads as a sentence; several as a numbered list.
  return h(lines.length > 1 ? "ol" : "ul", { class: lines.length > 1 ? "lines top" : "lines top single" }, ...lines.map((line) => lineNode(s, line)));
}

function valuesHeadline(s: Strings, value: ValueView): string {
  return value.kind === "step" && (value.op === "keccak256" || value.op === "sha256") ? s.valuesOf[value.op] : s.valuesOf.other;
}

/** The substance itself. `allValues` is placed here when the tree is the substance. */
function substanceBody(s: Strings, p: Prepared, reading: Reading, allValues: HTMLElement): Child[] {
  const substance = reading.substance;
  switch (substance.kind) {
    case "actions":
      return [
        linesNode(s, substance.lines),
        substance.refund !== null
          ? h(
              "p",
              { class: "refund" },
              ...partNodes(
                fill(s.refund, {
                  gasPrice: substance.refund.gasPrice,
                  baseGas: substance.refund.baseGas ?? "?",
                  safeTxGas: substance.refund.safeTxGas ?? "?",
                  gasToken: substance.refund.gasToken ?? "?",
                  refundReceiver: substance.refund.refundReceiver ?? "?",
                }),
              ),
              " ",
              tag(s, "signed"),
            )
          : null,
      ];
    case "message": {
      const value = substance.value;
      if (value.kind === "leaf" && value.text === true) {
        return [h("p", { class: "lead-in" }, s.messageText, " ", tag(s, "signed")), h("pre", { class: "value text whole big" }, value.display)];
      }
      return [h("p", { class: "lead-in" }, s.messageBytes), h("div", { class: "tree" }, valueNode(s, value, []))];
    }
    case "typed":
      return [
        h("p", { class: "lead-in" }, s.typed, " ", nameNode(s, substance.step.primaryType)),
        h("div", { class: "tree" }, domainNode(s, substance.step.domain), fieldsBody(s, substance.step.message.items)),
      ];
    case "text":
      return [h("p", { class: "lead-in" }, s.textChallenge), h("pre", { class: "value text whole big" }, substance.text)];
    case "values":
      if (treeIsSubstance(p.view, reading)) {
        return [h("p", { class: "lead-in" }, valuesHeadline(s, substance.value)), allValues];
      }
      return [h("p", { class: "lead-in" }, valuesHeadline(s, substance.value)), h("div", { class: "tree" }, valueNode(s, substance.value, []))];
  }
}

/** Money and time facts of a SafeOp, one short line each. */
function factsNode(s: Strings, reading: Reading): HTMLElement | null {
  const rows: HTMLElement[] = [];
  // The value and its tag wrap together, never apart.
  const row = (label: string, ...value: Child[]) => rows.push(h("p", {}, h("span", { class: "label" }, label), " ", h("span", { class: "keep" }, ...value)));
  if (reading.fee !== null) {
    row(s.maxFee, valueCode(s.feeWei(reading.fee.wei)), tag(s, "page"));
    if (reading.fee.paymaster) rows.push(h("p", { class: "muted" }, s.paymaster));
  }
  if (reading.deploys !== null) {
    row(s.deploys, valueCode(s.deploysValue(reading.deploys.bytes)), reading.deploys.opaque ? opaqueBadge(s) : null, tag(s, "signed"));
  }
  if (reading.expiry?.until != null) {
    row(s.validUntil, valueCode(plainTime(reading.expiry.until)), tag(s, "page"));
  }
  if (reading.expiry?.after != null) {
    row(s.validAfter, valueCode(plainTime(reading.expiry.after)), tag(s, "page"));
  }
  return rows.length === 0 ? null : h("div", { class: "money" }, ...rows);
}

function bannersNode(s: Strings, p: Prepared, reading: Reading): Child[] {
  const view = p.view;
  const unread = reading.substance.kind === "actions" ? unreadCalls(reading.substance.lines) : 0;
  return [
    view.findings.length > 0
      ? h(
          "div",
          { class: "alert alert-danger", role: "alert" },
          h("strong", {}, `⚠ ${s.dangerous.toUpperCase()}: `, s.dangerBanner(view.findings.length)),
          " ",
          s.dangerNote,
          h("ul", {}, ...view.findings.map((finding) => h("li", {}, h("code", { class: "value" }, finding.function)))),
        )
      : null,
    view.opaque > 0 ? h("div", { class: "alert alert-opaque", role: "note" }, h("strong", {}, `⚠ ${s.opaqueBanner(view.opaque)}`), " ", s.opaqueNote(view.opaque)) : null,
    unread > 0 ? h("div", { class: "alert alert-opaque", role: "note" }, h("strong", {}, `⚠ ${s.unreadBanner(unread)}`), " ", s.unreadNote(unread)) : null,
  ];
}

function substanceNode(s: Strings, p: Prepared, reading: Reading, allValues: HTMLElement): HTMLElement {
  return h(
    "section",
    { class: "card substance" },
    h("h2", {}, s.summary),
    ...bannersNode(s, p, reading),
    p.method === "create"
      ? h("p", { class: "lead-in create" }, s.createName, " ", nameNode(s, { text: p.nameDisplay ?? "", source: "requester" }), h("br", {}), s.createChallenge)
      : null,
    ...reading.wrappers.map((wrapper) => wrapperNode(s, wrapper)),
    ...substanceBody(s, p, reading, allValues),
    factsNode(s, reading),
  );
}

function claimsNode(s: Strings, p: Prepared): HTMLElement | null {
  if (p.claims.length === 0) {
    return null;
  }
  return h(
    "section",
    { class: "claims" },
    h("h2", {}, s.claims, " ", h("span", { class: "muted" }, s.claimsNote)),
    h(
      "ul",
      {},
      ...p.claims.map((claim) => h("li", {}, h("span", { class: "name name-requester" }, claim.key), tag(s, "requester"), " ", h("span", { class: "text" }, claim.display))),
    ),
  );
}

function legendNode(s: Strings): HTMLElement {
  return h(
    "p",
    { class: "legend muted" },
    s.legend,
    " ",
    tag(s, "signed"),
    ` ${s.legendSigned} · `,
    tag(s, "page"),
    ` ${s.legendPage} · `,
    tag(s, "requester"),
    ` ${s.legendClaim}`,
  );
}

/** "All values (N)": the complete recipe tree, with how many values it holds, folds and marks opaque. */
function allValuesNode(s: Strings, p: Prepared, open: boolean): HTMLElement {
  const counts = countValues(p.view.root);
  const notes = [counts.folded > 0 ? s.foldedCount(counts.folded) : null, p.view.opaque > 0 ? s.opaqueCount(p.view.opaque) : null].filter((n) => n !== null);
  return h(
    "details",
    { class: "all-values", open },
    h("summary", {}, h("strong", {}, s.allValues(counts.values)), notes.length > 0 ? h("span", { class: "muted" }, ` · ${notes.join(" · ")}`) : null),
    h("p", { class: "muted" }, s.allValuesNote),
    legendNode(s),
    h("div", { class: "tree" }, stepNode(s, p.view.root, [])),
  );
}

function detailsNode(s: Strings, p: Prepared): HTMLElement {
  const rows: Child[] = [];
  const row = (label: string, ...value: Child[]) => rows.push(h("dt", {}, label), h("dd", {}, ...value));
  if (p.method === "create") {
    row(s.passkeyName, h("span", { class: "name name-requester" }, p.nameDisplay ?? ""), tag(s, "requester"));
    row(s.algorithms, (p.algs ?? []).map((alg) => (COSE_NAMES[alg] === undefined ? String(alg) : `${alg} (${COSE_NAMES[alg]})`)).join(", "));
    if ((p.exclude ?? []).length > 0) {
      row(s.exclude, ...(p.exclude ?? []).map((id) => h("div", {}, valueText(s, id))));
    }
  } else if (p.credentials === undefined) {
    row(s.credentials, s.anyPasskey);
  } else {
    row(s.credentials, ...p.credentials.map((c) => h("div", {}, valueText(s, c.id), c.transports !== undefined ? h("span", { class: "muted" }, ` ${c.transports.join(", ")}`) : null)));
  }
  const route = [...(p.route.hints ?? []), ...(p.route.attachment !== undefined ? [p.route.attachment] : [])];
  if (route.length > 0) {
    row(s.route, route.join(", "), " ", tag(s, "requester"));
  }
  return h("details", { class: "more" }, h("summary", {}, s.details), h("dl", { class: "facts" }, ...rows));
}

/** "Understand this request" (SPEC §4.1): first what it means to use an explainer, then the two ways. */
function explainerNode(s: Strings, p: Prepared, requestBytes: Uint8Array): { element: HTMLElement; stop(): void } {
  const host = explainerHost(EXPLAINER);
  const parts = challengeParts(p.view.challenge);
  const link = h("a", { class: "button", href: inspectUrl(EXPLAINER, requestBytes), target: "_blank", rel: "noopener noreferrer" }, `${s.explainerOpen(host)} ↗`);
  const toggle = h("button", { type: "button" }, s.explainerShowCode);
  const holder = h("div", { class: "explainer-code", hidden: true });
  let code: ReturnType<typeof codeDisplay> | null = null;
  const hide = () => {
    code?.stop();
    holder.hidden = true;
    toggle.textContent = s.explainerShowCode;
  };
  toggle.addEventListener("click", () => {
    if (!holder.hidden) {
      hide();
      return;
    }
    // Built on the first click only: nothing is compressed or drawn unless the person asks.
    if (code === null) {
      code = codeDisplay(s, REQUEST_FILE, requestBytes);
      holder.append(code.element, h("p", { class: "muted" }, s.explainerCodeNote, " ", h("code", {}, REQUEST_FILE)));
    }
    holder.hidden = false;
    toggle.textContent = s.explainerHideCode;
    code.start();
  });
  const element = h(
    "details",
    { class: "more explainer" },
    h("summary", {}, s.explainer),
    h("p", {}, s.explainerNote(host)),
    h("p", { class: "muted" }, s.explainerCheck, " ", h("code", { class: "value" }, parts.prefix, h("strong", {}, parts.lead), "…")),
    h("div", { class: "buttons start" }, link, toggle),
    holder,
  );
  element.addEventListener("toggle", () => {
    if (!(element as HTMLDetailsElement).open) hide();
  });
  return { element, stop: hide };
}

export type Decision = "confirm" | "airkeys" | "reject";

export interface SignOptions {
  /** The browser can use a passkey (WebAuthn). */
  passkey: boolean;
  /** AirKeys can answer; `first`: it is the main button (the request's first route hint). */
  airkeys: { first: boolean } | null;
  /** The request bytes exactly as received, for an explainer. */
  requestBytes: Uint8Array;
}

export interface RequestScreen {
  element: HTMLElement;
  /** Enables the buttons; called once the screen is in the document. */
  ready(): void;
  /** Resolves with the person's one decision. */
  decision: Promise<Decision>;
  /** Shows that the passkey prompt is open. */
  busy(): void;
}

/** The whole request screen: the first screen, All values, request details, and the sticky action bar. */
export function requestScreen(s: Strings, p: Prepared, requester: Requester, destination: Destination, options: SignOptions): RequestScreen {
  const airkeysFirst = options.airkeys !== null && (options.airkeys.first || !options.passkey);
  const confirm = options.passkey
    ? h("button", { type: "button", class: airkeysFirst ? undefined : "primary", disabled: true }, p.method === "create" ? s.confirmCreate : s.confirmGet)
    : null;
  const airkeys =
    options.airkeys !== null
      ? h("button", { type: "button", class: airkeysFirst ? "primary airkeys-button" : "airkeys-button", disabled: true }, p.method === "create" ? s.createAirKeys : s.signAirKeys)
      : null;
  const reject = h("button", { type: "button", disabled: true }, s.reject);
  const explainer = explainerNode(s, p, options.requestBytes);
  const status = h("p", { class: "status muted", role: "status" });
  const reading = readingOf(p.view);
  // SPEC §4: a dangerous call, an opaque value or a call the page cannot read needs one extra acknowledgement.
  const unread = reading.substance.kind === "actions" ? unreadCalls(reading.substance.lines) : 0;
  const ackNeeded = needsAcknowledgement(p.view) || unread > 0;
  const ackBox = h("input", { type: "checkbox", id: "ack", disabled: true });
  const ack = ackNeeded ? h("label", { class: "ack", for: "ack" }, ackBox, " ", s.ack(p.view.findings.length, p.view.opaque, unread)) : null;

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
  const parts = challengeParts(p.view.challenge);

  const element = h(
    "article",
    { class: "request asking" },
    h("h1", {}, p.method === "create" ? s.titleCreate : s.titleGet),
    partiesNode(s, requester, destination, p.rpId),
    substanceNode(s, p, reading, allValues),
    claimsNode(s, p),
    inSubstance ? null : h("section", { class: "card values" }, allValues),
    detailsNode(s, p),
    explainer.element,
    h(
      "div",
      { class: "actionbar" },
      ack,
      h(
        "div",
        { class: "actionrow" },
        h("span", { class: "check", title: s.challengeTitle }, s.challenge, " ", h("code", { class: "value" }, parts.prefix, h("strong", {}, parts.lead), "…")),
        // The main button is last (rightmost; first on a narrow screen when the row wraps).
        h("div", { class: "buttons" }, reject, ...(airkeysFirst ? [confirm, airkeys] : [airkeys, confirm])),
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
      status.textContent = s.inProgress;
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
  const button = h("button", { type: "button" }, s.copy);
  button.addEventListener("click", () => {
    area.focus();
    area.select();
    const done = () => (button.textContent = s.copied);
    navigator.clipboard?.writeText(area.value).then(done, () => {
      if (document.execCommand("copy")) done();
    });
  });
  return button;
}

/** The result: what happened, where the answer went, and the answer itself for manual copy. */
export function resultScreen(s: Strings, outcome: Outcome, answerText: string, destination: Destination, delivery: Delivery): HTMLElement {
  const area = h("textarea", { class: "value answer", readonly: true, rows: "8", spellcheck: "false" });
  area.value = answerText;
  const manual = !delivery.sent || destination.kind !== "origin";
  let where: Child = null;
  if (delivery.sent && destination.kind === "origin") {
    where = h("p", {}, s.sentOrigin(destination.origin));
  } else if (delivery.sent && destination.kind === "scheme") {
    where = h("p", {}, s.sentScheme(destination.scheme));
  } else if (delivery.link !== undefined && destination.kind === "scheme") {
    where = h("p", {}, s.pressToSend(destination.scheme));
  } else {
    where = h("p", { class: "alert alert-opaque" }, s.notSent);
  }
  return h(
    "section",
    { class: outcome.ok ? "card result ok" : "card result failed", role: "status" },
    h("h2", {}, outcome.ok ? (outcome.method === "create" ? s.doneCreate : s.doneGet) : s.notSigned),
    ...outcome.explanation.map((line) => h("p", {}, line)),
    outcome.code !== undefined ? h("p", { class: "muted" }, s.answerCode(outcome.code, outcome.reason ?? "")) : null,
    where,
    delivery.link !== undefined ? h("p", {}, h("a", { class: "button primary", href: delivery.link }, s.openApp)) : null,
    h("details", { class: "answer-box", open: manual }, h("summary", {}, s.answer), area, h("div", { class: "buttons" }, copyButton(s, area))),
  );
}

/** A plain message screen (loading, waiting, no request, session ended). */
export function messageScreen(text: string, extra: Child = null): HTMLElement {
  return h("section", { class: "card message" }, h("p", {}, text), extra);
}

export function headerNode(s: Strings, version: string | null): HTMLElement {
  return h(
    "header",
    { class: "bar" },
    h("span", { class: "brand" }, s.appName),
    h("span", { class: "muted version", title: version ?? "" }, `${s.version}: `, version === null ? s.versionUnknown : h("code", {}, `${version.slice(0, 10)}…`)),
  );
}

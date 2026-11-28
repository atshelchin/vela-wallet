// What the page can see of changes made to it (SPEC §4, DEPLOY.md §3), as pure rules: no DOM here.
// The page hands in its document and its credentials container; sign.ts reads them.
//
// On a web deployment, a browser extension the person gave access to the site can change what the
// page shows and replace the function it calls to ask the passkey. It runs before the page's own
// script, in the same world, so nothing the page checks can be trusted against an extension that
// means harm. The page only says what it saw: one line above the slip, a statement, and the list
// under Details. It adds nothing to the acknowledgement and blocks nothing. It sees some changes and
// not others: seeing none says nothing about whether the page was changed.
//
// What it looks at:
//   - the elements directly under <html>, <head> and <body>: exactly those of sign.html (html.ts).
//     The page adds none there itself: it draws inside <main id="app">, and its dialogs stay where
//     they are drawn. Any other element is foreign, and its tag is named;
//   - the attributes of <html> and <body>: sign.html sets only `lang` on <html>, which the page
//     changes itself to the person's language. Any other is foreign;
//   - navigator.credentials.get and navigator.credentials.create, the two functions the page asks
//     the passkey with (webauthn.ts): each must still be the browser's own.
//
// In the Chrome extension the same code runs; other extensions cannot reach that page.

import { CSP } from "./html.ts";
import type { Strings } from "./i18n.ts";

/** One thing the page saw that it did not make. */
export type PageChange =
  /** An element directly under <html>, <head> or <body> that sign.html does not have. */
  | { kind: "element"; tag: string; parent: "html" | "head" | "body" }
  /** An attribute on <html> or <body> that the page did not set. */
  | { kind: "attribute"; name: string; element: "html" | "body" }
  /** A function the page asks the passkey with that is not the browser's own. */
  | { kind: "function"; name: CredentialFunction };

export type CredentialFunction = "navigator.credentials.get" | "navigator.credentials.create";

/** The parts of a DOM element the rules read. */
export interface ElementLike {
  readonly localName: string;
  readonly children: ArrayLike<ElementLike>;
  getAttributeNames(): string[];
  getAttribute(name: string): string | null;
}

/** The parts of the document the rules read. */
export interface DocumentLike {
  readonly documentElement: ElementLike;
  readonly head: ElementLike | null;
  readonly body: ElementLike | null;
}

/** An element sign.html has: its tag and, when not null, exactly its attributes (a value or a pattern). */
interface Expected {
  tag: string;
  attributes: Readonly<Record<string, string | RegExp>> | null;
}

const SRI = /^sha256-[A-Za-z0-9+/]{43}=$/;

/** The children of each element, as html.ts writes them (changed.test.ts checks them against signHtml()). */
const EXPECTED: Readonly<Record<"html" | "head" | "body", readonly Expected[]>> = {
  // Their attributes are looked at below (<html>, <body>) or not at all (<head>).
  html: [
    { tag: "head", attributes: null },
    { tag: "body", attributes: null },
  ],
  head: [
    { tag: "meta", attributes: { charset: "utf-8" } },
    { tag: "meta", attributes: { "http-equiv": "Content-Security-Policy", content: CSP } },
    { tag: "meta", attributes: { name: "referrer", content: "no-referrer" } },
    { tag: "meta", attributes: { name: "viewport", content: "width=device-width, initial-scale=1" } },
    { tag: "meta", attributes: { name: "color-scheme", content: "light dark" } },
    { tag: "title", attributes: {} },
    { tag: "link", attributes: { rel: "stylesheet", href: /^sign\.[0-9a-f]{64}\.css$/, integrity: SRI } },
    { tag: "script", attributes: { src: /^sign\.[0-9a-f]{64}\.js$/, integrity: SRI, defer: "" } },
  ],
  body: [{ tag: "main", attributes: { id: "app" } }],
};

/** The attributes sign.html and the page set on <html> and <body>. */
const OWN_ATTRIBUTES: Readonly<Record<"html" | "body", readonly string[]>> = {
  html: ["lang"],
  body: [],
};

function matches(expected: Expected, element: ElementLike): boolean {
  if (element.localName !== expected.tag) return false;
  if (expected.attributes === null) return true;
  const names = element.getAttributeNames();
  const wanted = Object.keys(expected.attributes);
  if (names.length !== wanted.length) return false;
  return wanted.every((name) => {
    const value = element.getAttribute(name);
    const want = expected.attributes![name]!;
    return value !== null && (typeof want === "string" ? value === want : want.test(value));
  });
}

/** The children of `parent` that sign.html does not have there; each expected element counts once. */
function foreignChildren(element: ElementLike, parent: "html" | "head" | "body"): PageChange[] {
  const unused = [...EXPECTED[parent]];
  const out: PageChange[] = [];
  for (const child of Array.from(element.children)) {
    const at = unused.findIndex((expected) => matches(expected, child));
    if (at >= 0) unused.splice(at, 1);
    else out.push({ kind: "element", tag: child.localName, parent });
  }
  return out;
}

function foreignAttributes(element: ElementLike, name: "html" | "body"): PageChange[] {
  return element
    .getAttributeNames()
    .filter((attribute) => !OWN_ATTRIBUTES[name].includes(attribute))
    .map((attribute) => ({ kind: "attribute", name: attribute, element: name }));
}

/** What the page sees in its own document that it did not make. A clean document gives nothing. */
export function documentChanges(doc: DocumentLike): PageChange[] {
  const html = doc.documentElement;
  return [
    ...foreignChildren(html, "html"),
    ...foreignAttributes(html, "html"),
    ...(doc.head === null ? [] : foreignChildren(doc.head, "head")),
    ...(doc.body === null ? [] : [...foreignChildren(doc.body, "body"), ...foreignAttributes(doc.body, "body")]),
  ];
}

/**
 * True when `fn` is the browser's own function `name`: a function of that name whose source, as
 * `source` (Function.prototype.toString) gives it, is native code of that name. A replacement
 * written in JavaScript, a bound function and, in Chrome and Safari, a Proxy each fail. A
 * replacement made to pass this test passes it: the test finds extensions that do not hide.
 */
export function isBrowserOwn(fn: unknown, name: string, source: (fn: Function) => string): boolean {
  if (typeof fn !== "function" || fn.name !== name) return false;
  let text: string;
  try {
    text = source(fn);
  } catch {
    return false;
  }
  return new RegExp(`^function ${name}\\(\\) \\{\\s*\\[native code\\]\\s*\\}$`).test(text);
}

/**
 * navigator.credentials.get and .create, when they are not the browser's own. `container` is
 * navigator.credentials; a browser without one (no WebAuthn, not a secure context) gives nothing.
 */
export function credentialChanges(container: unknown, source: (fn: Function) => string): PageChange[] {
  if (container === undefined || container === null) return [];
  const out: PageChange[] = [];
  for (const name of ["get", "create"] as const) {
    let fn: unknown;
    try {
      fn = (container as Record<string, unknown>)[name];
    } catch {
      fn = undefined;
    }
    if (!isBrowserOwn(fn, name, source)) out.push({ kind: "function", name: `navigator.credentials.${name}` });
  }
  return out;
}

function keyOf(change: PageChange): string {
  switch (change.kind) {
    case "element":
      return `element ${change.parent} ${change.tag}`;
    case "attribute":
      return `attribute ${change.element} ${change.name}`;
    case "function":
      return `function ${change.name}`;
  }
}

/**
 * Everything seen so far and what a new check saw, each once, in the order first seen. What was
 * seen once stays: an element that is gone again still changed the page.
 */
export function mergeChanges(seen: readonly PageChange[], more: readonly PageChange[]): PageChange[] {
  const keys = new Set(seen.map(keyOf));
  const out = [...seen];
  for (const change of more) {
    const key = keyOf(change);
    if (keys.has(key)) continue;
    keys.add(key);
    out.push(change);
  }
  return out;
}

/** The words of one item under Details: a template and its values (shown as code). */
export function changeWords(s: Strings, change: PageChange): { template: string; values: Record<string, string> } {
  switch (change.kind) {
    case "element":
      return { template: s.t.changedElement, values: { element: `<${change.tag}>`, parent: `<${change.parent}>` } };
    case "attribute":
      return { template: s.t.changedAttribute, values: { attribute: change.name, element: `<${change.element}>` } };
    case "function":
      return { template: s.t.changedFunction, values: { function: change.name } };
  }
}

/** The same, as plain text. */
export function changeText(s: Strings, change: PageChange): string {
  const words = changeWords(s, change);
  return s.text(words.template, words.values);
}

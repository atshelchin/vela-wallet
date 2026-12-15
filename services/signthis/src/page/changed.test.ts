import { describe, expect, test } from "bun:test";
import { LOCALE_CODES } from "../locale/locales.ts";
import { changeText, credentialChanges, type DocumentLike, documentChanges, type ElementLike, isBrowserOwn, mergeChanges, type PageChange } from "./changed.ts";
import { signHtml } from "./html.ts";
import { stringsFor } from "./i18n.ts";

// SPEC §4, DEPLOY.md §3: what the page can see of changes made to it. A notice, never a refusal.

/** A DOM element as far as the rules read one. */
class Element implements ElementLike {
  readonly children: Element[] = [];
  private readonly attributes = new Map<string, string>();
  constructor(readonly localName: string) {}
  getAttributeNames(): string[] {
    return [...this.attributes.keys()];
  }
  getAttribute(name: string): string | null {
    return this.attributes.get(name) ?? null;
  }
  set(name: string, value = ""): this {
    this.attributes.set(name, value);
    return this;
  }
  append(...children: Element[]): this {
    this.children.push(...children);
    return this;
  }
  replaceChildren(...children: Element[]): this {
    this.children.length = 0;
    return this.append(...children);
  }
}

const VOID = new Set(["meta", "link"]);

/** The elements of sign.html as a browser parses them: enough for the document html.ts writes. */
function parse(html: string): DocumentLike & { documentElement: Element; head: Element; body: Element } {
  const root = new Element("#document");
  const stack: Element[] = [root];
  for (const match of html.matchAll(/<(\/?)([a-z]+)((?:\s+[a-z-]+(?:="[^"]*")?)*)\s*>/g)) {
    const [, closing, tag, attributes] = match;
    if (closing === "/") {
      while (stack.pop()!.localName !== tag);
      continue;
    }
    const element = new Element(tag!);
    for (const a of attributes!.matchAll(/([a-z-]+)(?:="([^"]*)")?/g)) element.set(a[1]!, a[2] ?? "");
    stack.at(-1)!.append(element);
    if (!VOID.has(tag!)) stack.push(element);
  }
  const html_ = root.children[0]!;
  return { documentElement: html_, head: html_.children[0]!, body: html_.children[1]! };
}

const ASSETS = {
  js: `sign.${"0123456789abcdef".repeat(4)}.js`,
  jsIntegrity: `sha256-${"A".repeat(43)}=`,
  css: `sign.${"fedcba9876543210".repeat(4)}.css`,
  cssIntegrity: `sha256-${"b".repeat(42)}+=`,
};

/** A fresh sign.html, as served. */
const clean = () => parse(signHtml(ASSETS));

/** What the page itself does to its document: the language, and everything it draws inside <main id="app">. */
function asThePageLeavesIt() {
  const doc = clean();
  doc.documentElement.set("lang", "zh-CN");
  const main = doc.body.children[0]!;
  main.replaceChildren(new Element("div").append(new Element("header")), new Element("div").set("class", "notice"), new Element("div").set("class", "screen").append(new Element("article").append(new Element("dialog"))));
  return doc;
}

describe("the page's own document", () => {
  test("the parse of sign.html is the document html.ts writes", () => {
    const doc = clean();
    expect(doc.documentElement.children.map((e) => e.localName)).toEqual(["head", "body"]);
    expect(doc.head.children.map((e) => e.localName)).toEqual(["meta", "meta", "meta", "meta", "meta", "title", "link", "script"]);
    expect(doc.body.children.map((e) => e.localName)).toEqual(["main"]);
    expect(doc.documentElement.getAttributeNames()).toEqual(["lang"]);
  });

  test("a clean document gives nothing", () => {
    expect(documentChanges(clean())).toEqual([]);
  });

  test("what the page does itself gives nothing: the language, and all it draws inside <main>", () => {
    expect(documentChanges(asThePageLeavesIt())).toEqual([]);
  });

  test("a second copy of any element of sign.html’s <head> is named: each counts once", () => {
    for (let i = 0; i < clean().head.children.length; i++) {
      const doc = clean();
      const extra = parse(signHtml(ASSETS)).head.children[i]!;
      doc.head.append(extra);
      expect(documentChanges(doc)).toEqual([{ kind: "element", tag: extra.localName, parent: "head" }]);
    }
  });
});

describe("what is named", () => {
  test("a <script> appended to <body> (a CDN once added one to the served page)", () => {
    const doc = asThePageLeavesIt();
    doc.body.append(new Element("script").set("defer").set("src", "https://static.cloudflareinsights.com/beacon.min.js").set("data-cf-beacon", "{}"));
    expect(documentChanges(doc)).toEqual([{ kind: "element", tag: "script", parent: "body" }]);
  });

  test("an extension's element at the end of <body>", () => {
    const doc = asThePageLeavesIt();
    doc.body.append(new Element("grammarly-desktop-integration").set("data-grammarly-shadow-root", "true"));
    expect(documentChanges(doc)).toEqual([{ kind: "element", tag: "grammarly-desktop-integration", parent: "body" }]);
  });

  test("a <style> in <head>", () => {
    const doc = asThePageLeavesIt();
    doc.head.append(new Element("style").set("class", "darkreader"));
    expect(documentChanges(doc)).toEqual([{ kind: "element", tag: "style", parent: "head" }]);
  });

  test("an element under <html>, outside <head> and <body>", () => {
    const doc = asThePageLeavesIt();
    doc.documentElement.append(new Element("div"));
    expect(documentChanges(doc)).toEqual([{ kind: "element", tag: "div", parent: "html" }]);
  });

  test("an element of sign.html's shape whose attributes differ: a changed policy, another script", () => {
    const doc = asThePageLeavesIt();
    doc.head.children[1]!.set("content", "default-src *");
    doc.head.append(new Element("script").set("src", "https://cdn.example/x.js"));
    expect(documentChanges(doc)).toEqual([
      { kind: "element", tag: "meta", parent: "head" },
      { kind: "element", tag: "script", parent: "head" },
    ]);
  });

  test("a foreign attribute on <html> or <body>", () => {
    const doc = asThePageLeavesIt();
    doc.documentElement.set("data-darkreader-mode", "dynamic");
    doc.body.set("data-new-gr-c-s-check-loaded", "14.1");
    expect(documentChanges(doc)).toEqual([
      { kind: "attribute", name: "data-darkreader-mode", element: "html" },
      { kind: "attribute", name: "data-new-gr-c-s-check-loaded", element: "body" },
    ]);
  });
});

describe("the functions the page asks the passkey with", () => {
  const source = (fn: Function) => Function.prototype.toString.call(fn);
  // Native functions of the right names, as a browser's CredentialsContainer has them.
  const own = { get: Map.prototype.get, create: Object.create };

  test("the browser's own give nothing", () => {
    expect(isBrowserOwn(own.get, "get", source)).toBe(true);
    expect(credentialChanges(own, source)).toEqual([]);
  });

  test("no credentials container (no WebAuthn, not a secure context) gives nothing", () => {
    expect(credentialChanges(undefined, source)).toEqual([]);
    expect(credentialChanges(null, source)).toEqual([]);
  });

  test("a replaced get is named: a password manager that keeps passkeys does this", () => {
    const replaced = { ...own, get: async function get(options: unknown) { return options; } };
    expect(credentialChanges(replaced, source)).toEqual([{ kind: "function", name: "navigator.credentials.get" }]);
  });

  test("a bound function, a Proxy, another native function, a missing one, a getter that throws", () => {
    expect(isBrowserOwn(Map.prototype.get.bind(new Map()), "get", source)).toBe(false);
    expect(isBrowserOwn(new Proxy(Map.prototype.get, {}), "get", source)).toBe(false);
    expect(isBrowserOwn(Map.prototype.has, "get", source)).toBe(false);
    expect(isBrowserOwn(undefined, "get", source)).toBe(false);
    const throwing = Object.defineProperty({ get: own.get }, "create", { get: () => { throw new Error("no"); } });
    expect(credentialChanges(throwing, source)).toEqual([{ kind: "function", name: "navigator.credentials.create" }]);
    expect(isBrowserOwn(own.get, "get", () => { throw new Error("no"); })).toBe(false);
  });
});

describe("what was seen stays", () => {
  test("each change once, in the order first seen; one that is gone again is kept", () => {
    const a: PageChange = { kind: "element", tag: "script", parent: "body" };
    const b: PageChange = { kind: "attribute", name: "data-x", element: "html" };
    const c: PageChange = { kind: "function", name: "navigator.credentials.get" };
    expect(mergeChanges([], [])).toEqual([]);
    expect(mergeChanges([a], [b, a, c, b])).toEqual([a, b, c]);
    expect(mergeChanges([a, b], [])).toEqual([a, b]);
  });
});

describe("the words", () => {
  const en = stringsFor("en");
  const zh = stringsFor("zh-CN");
  const changes: PageChange[] = [
    { kind: "element", tag: "script", parent: "body" },
    { kind: "attribute", name: "data-gr-ext-installed", element: "html" },
    { kind: "function", name: "navigator.credentials.get" },
  ];

  test("English: a statement; it promises nothing", () => {
    expect(en.t.changedLine).toBe("Something in this browser, or on the way here, changed this page. The page cannot tell what else it changed.");
    expect(en.text(en.t.changedLineDetails, { line: en.t.changedLine })).toBe("Something in this browser, or on the way here, changed this page. The page cannot tell what else it changed. What it found is under Details.");
    expect(changes.map((c) => changeText(en, c))).toEqual([
      "An element this page did not make: <script> in <body>.",
      "An attribute this page did not set: data-gr-ext-installed on <html>.",
      "navigator.credentials.get is not the browser's own. A password manager that keeps passkeys replaces it, and then it is that extension that signs.",
    ]);
  });

  test("Chinese", () => {
    expect(zh.text(zh.t.changedLineDetails, { line: zh.t.changedLine })).toBe("这个浏览器里的某个东西，或者传输途中的某个环节，改动了本页。本页无法知道它还改了什么。本页看到的改动见“详情”。");
    expect(changeText(zh, changes[0]!)).toBe("不是本页创建的元素：<body> 里的 <script>。");
  });

  test("every language fills every line, with the values in it", () => {
    for (const code of LOCALE_CODES) {
      const s = stringsFor(code);
      const line = s.text(s.t.changedLineDetails, { line: s.t.changedLine });
      expect(`${code}: ${line.includes(s.t.changedLine) && line.length > s.t.changedLine.length}`).toBe(`${code}: true`);
      const [element, attribute, fn] = changes.map((c) => changeText(s, c));
      expect(`${code}: ${element!.includes("<script>") && element!.includes("<body>")}`).toBe(`${code}: true`);
      expect(`${code}: ${attribute!.includes("data-gr-ext-installed") && attribute!.includes("<html>")}`).toBe(`${code}: true`);
      expect(`${code}: ${fn!.includes("navigator.credentials.get")}`).toBe(`${code}: true`);
    }
  });
});

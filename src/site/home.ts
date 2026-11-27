// The homepage, as a tree of plain data (vnode.ts). The build writes it in English as HTML; the
// browser makes it again in the visitor's language, with the demo, the version list and the
// language switch, which need JavaScript.

import { LOCALE_CODES, LOCALES, type LocaleCode } from "../locale/locales.ts";
import { exampleRequest } from "../requester/requests.ts";
import { fill, type Key, type Strings } from "./i18n/index.ts";
import { inline } from "./inline.ts";
import { el, type VChild, type VNode } from "./vnode.ts";

export const DOCS = ["spec", "channels", "deploy", "examples", "airkeys"] as const;
export type DocName = (typeof DOCS)[number];

/** Each document's name in the site's text. */
export const DOC_NAMES: Record<DocName, Key> = {
  spec: "docSpecName",
  channels: "docChannelsName",
  deploy: "docDeployName",
  examples: "docExamplesName",
  airkeys: "docAirkeysName",
};

export interface PageContext {
  t: Strings;
  locale: LocaleCode;
  /** The path from the page to the site's root: "" for the homepage, "../" for a document. */
  root: string;
  /** The wordmark's file name under s/. */
  mark: string;
}

/** A document's page: the Chinese text for Simplified Chinese, the English one for every other locale. */
export function docHref(ctx: Pick<PageContext, "root" | "locale">, doc: DocName): string {
  return `${ctx.root}docs/${doc}${ctx.locale === "zh-CN" ? ".zh" : ""}.html`;
}

/** Resolves a link of the site's text: #section of the homepage, or doc:<name>. */
function linkOf(ctx: PageContext): (target: string) => Record<string, string> {
  return (target) => {
    if (/^#[a-z]+$/.test(target)) return { href: ctx.root === "" ? target : `${ctx.root}index.html${target}` };
    const doc = /^doc:([a-z]+)$/.exec(target)?.[1];
    if (doc !== undefined && (DOCS as readonly string[]).includes(doc)) return { href: docHref(ctx, doc as DocName) };
    throw new Error(`unknown link target in the site's text: ${target}`);
  };
}

/** A string of the site's text, with its markup, its {slots} filled. */
export function tx(ctx: PageContext, key: Key, values: Record<string, string> = {}): VNode[] {
  return inline(fill(ctx.t[key], values), linkOf(ctx));
}

export function tag(ctx: PageContext, kind: "signed" | "page" | "claim"): VNode {
  const text = { signed: ctx.t.tagSigned, page: ctx.t.tagPage, claim: ctx.t.tagClaim }[kind];
  return el("span", { class: `tag tag-${kind === "claim" ? "requester" : kind}` }, text);
}

function wordmark(ctx: PageContext): VNode {
  return el(
    "a",
    { class: "wordmark", href: ctx.root === "" ? "./" : ctx.root },
    el("img", { src: `${ctx.root}s/${ctx.mark}`, alt: "", width: "28", height: "28" }),
    el("span", {}, "SignThis"),
  );
}

/** The bar at the top of every page. `switcher`: the language menu (the homepage, with JavaScript). */
export function topBar(ctx: PageContext, extra: VChild = null, switcher = false): VNode {
  const home = ctx.root === "" ? "" : `${ctx.root}index.html`;
  return el(
    "header",
    { class: "top" },
    el(
      "div",
      { class: "wrap bar" },
      wordmark(ctx),
      el(
        "nav",
        { "aria-label": "SignThis" },
        el("a", { href: `${home}#demo` }, ctx.t.navDemo),
        el("a", { href: `${home}#versions` }, ctx.t.navVersions),
        el("a", { href: `${home}#developers` }, ctx.t.navDevelopers),
        el("a", { href: docHref(ctx, "spec") }, ctx.t.navDocs),
      ),
      switcher
        ? el(
            "label",
            { class: "language" },
            el("span", { class: "visually-hidden" }, ctx.t.language),
            el(
              "select",
              { id: "locale", "aria-label": ctx.t.language },
              ...LOCALE_CODES.map((code) => el("option", { value: code, lang: LOCALES[code].htmlLang, selected: code === ctx.locale }, LOCALES[code].name)),
            ),
          )
        : null,
      extra,
    ),
  );
}

function section(id: string, title: VNode[], ...children: VChild[]): VNode {
  return el("section", { id, "aria-labelledby": `${id}-title` }, el("div", { class: "wrap" }, el("h2", { id: `${id}-title` }, ...title), ...children));
}

function code(text: string, language?: string): VNode {
  return el("pre", {}, el("code", language === undefined ? {} : { class: `language-${language}` }, text));
}

function hero(ctx: PageContext): VNode {
  const glance = (title: Key, body: Key, kind: string) => el("div", { class: `glance-item ${kind}` }, el("dt", {}, ctx.t[title]), el("dd", {}, ...tx(ctx, body)));
  return el(
    "section",
    { class: "hero", id: "top" },
    el(
      "div",
      { class: "wrap" },
      el("h1", {}, ...tx(ctx, "heroTitle")),
      el("p", { class: "lead" }, ...tx(ctx, "heroLead")),
      el("figure", { class: "rule" }, el("figcaption", {}, ...tx(ctx, "ruleLabel")), el("blockquote", {}, el("p", {}, ...tx(ctx, "rule")))),
      el("dl", { class: "glance" }, glance("heroForTitle", "heroFor", "for"), glance("heroAgainstTitle", "heroAgainst", "against"), glance("heroRemainsTitle", "heroRemains", "remains")),
      el("p", { class: "actions" }, el("a", { class: "button primary", href: "#demo" }, ctx.t.heroTry), el("a", { class: "button", href: docHref(ctx, "spec") }, ctx.t.heroRead)),
    ),
  );
}

function facts(ctx: PageContext): VNode {
  const kind = (k: "signed" | "page" | "claim", title: Key, example: VNode[], body: Key) =>
    el("li", { class: `kind kind-${k}` }, el("h3", {}, tag(ctx, k), el("span", {}, ...tx(ctx, title))), el("p", { class: "example" }, ...example), el("p", {}, ...tx(ctx, body)));
  return section(
    "facts",
    tx(ctx, "factTitle"),
    el("p", { class: "lead" }, ...tx(ctx, "factLead")),
    el(
      "ul",
      { class: "kinds" },
      kind("signed", "factSignedTitle", [el("code", {}, "SafeOp(address safe, uint256 nonce, bytes callData, …, uint48 validUntil) · chainId 8453")], "factSigned"),
      kind("page", "factPageTitle", tx(ctx, "factPageExample", { amount: "`25000000`", token: "`0x8335…2913`", to: "`0x2222…2222`" }), "factPage"),
      kind("claim", "factClaimTitle", [el("code", {}, 'token: "USDC" · amount: "25 USDC" · requester: "SignThis demo"')], "factClaim"),
    ),
    el("p", { class: "note opaque" }, ...tx(ctx, "factOpaque")),
  );
}

function threats(ctx: PageContext): VNode {
  const rows: [Key, Key | null, Key | null][] = [
    ["t1", "d1", "r1"],
    ["t2", "d2", "r2"],
    ["t3", null, "r3"],
    ["t4", "d4", null],
    ["t5", "d5", "r5"],
    ["t6", "d6", "r6"],
    ["t7", "d7", "r7"],
    ["t8", "d8", null],
    ["t9", "d9", "r9"],
  ];
  const cell = (label: Key, key: Key | null, fallback: string) => el("td", { "data-label": ctx.t[label] }, ...(key === null ? [fallback] : tx(ctx, key)));
  return section(
    "threats",
    tx(ctx, "threatsTitle"),
    el("p", { class: "lead" }, ...tx(ctx, "threatsLead")),
    el(
      "table",
      { class: "threats" },
      el("thead", {}, el("tr", {}, el("th", { scope: "col" }, ctx.t.thThreat), el("th", { scope: "col" }, ctx.t.thDefence), el("th", { scope: "col" }, ctx.t.thRemains))),
      el(
        "tbody",
        {},
        ...rows.map(([threat, defence, remains]) =>
          el("tr", {}, el("th", { scope: "row" }, ...tx(ctx, threat)), cell("thDefence", defence, ctx.t.none), cell("thRemains", remains, "—")),
        ),
      ),
    ),
  );
}

function demo(ctx: PageContext): VNode {
  return section("demo", tx(ctx, "demoTitle"), el("p", { class: "lead" }, ...tx(ctx, "demoLead")), el("div", { id: "demo-app", class: "demo" }, el("noscript", {}, ctx.t.noscript)));
}

function step(title: VNode[], ...children: VChild[]): VNode {
  return el("li", {}, el("h3", {}, ...title), ...children);
}

function versions(ctx: PageContext, bun: string): VNode {
  return section(
    "versions",
    tx(ctx, "versionsTitle"),
    el("p", { class: "lead" }, ...tx(ctx, "versionsLead")),
    el("div", { id: "versions-app" }, el("noscript", {}, el("a", { href: "releases.json" }, "releases.json"))),
    el("h3", { class: "sub" }, ...tx(ctx, "verifyTitle")),
    el("p", {}, ...tx(ctx, "verifyLead")),
    el(
      "ol",
      { class: "steps" },
      step(tx(ctx, "verify1Title"), el("p", {}, ...tx(ctx, "verify1")), code("curl -s https://signthis.dev/b/<H>/sign.html | shasum -a 256")),
      step(tx(ctx, "verify2Title"), el("p", {}, ...tx(ctx, "verify2")), code('<script src="sign.<sha256>.js" integrity="sha256-…" defer></script>', "html")),
      step(tx(ctx, "verify3Title"), el("p", {}, ...tx(ctx, "verify3", { bun })), code("git checkout <commit>\nbun run build.ts --outdir out\nshasum -a 256 out/sign.html")),
    ),
    el("p", { class: "note" }, ...tx(ctx, "verifyHere")),
  );
}

const SEND = `const page = window.open("https://signthis.dev/b/<H>/sign.html#ch=post");

addEventListener("message", (event) => {
  if (event.source !== page || event.origin !== "https://signthis.dev") return;
  if (event.data.signthis === "ready") {
    page.postMessage({ signthis: "request", request: JSON.stringify(request) }, event.origin);
  }
  if (event.data.signthis === "response") {
    verify(JSON.parse(event.data.response)); // then: { signthis: "bye" }
  }
});`;

const ANSWER = `{
  "v": 1,
  "id": "0x5c1f0e2a9b7d4c3e8f6a1b2c3d4e5f60",
  "requestHash": "0x…",
  "signer": { "version": "0x<H>", "rpId": "signthis.dev" },
  "result": {
    "challenge": "0x6578616d706c652d7369676e696e2d3563316630653261",
    "assertion": {
      "credentialId": "0x…", "authenticatorData": "0x…", "clientDataJSON": "0x…",
      "signature": "0x…", "userHandle": "0x…", "attachment": "platform"
    }
  }
}`;

function developers(ctx: PageContext): VNode {
  const doc = (name: DocName, title: Key, body: Key) => el("li", {}, el("a", { href: docHref(ctx, name) }, ctx.t[title]), el("span", {}, ...tx(ctx, body)));
  return section(
    "developers",
    tx(ctx, "devTitle"),
    el("p", { class: "lead" }, ...tx(ctx, "devLead")),
    el(
      "ol",
      { class: "steps" },
      step(tx(ctx, "dev1Title"), el("p", {}, ...tx(ctx, "dev1")), code(exampleRequest(), "json")),
      step(tx(ctx, "dev2Title"), el("p", {}, ...tx(ctx, "dev2")), code(SEND, "js")),
      step(tx(ctx, "dev3Title"), el("p", {}, ...tx(ctx, "dev3")), code(ANSWER, "json")),
      step(
        tx(ctx, "dev4Title"),
        el("p", {}, ...tx(ctx, "dev4")),
        el("ol", { class: "checklist" }, ...(["devCheck1", "devCheck2", "devCheck3", "devCheck4", "devCheck5"] as const).map((k) => el("li", {}, ...tx(ctx, k)))),
      ),
    ),
    el("h3", { class: "sub", id: "docs" }, ...tx(ctx, "docsTitle")),
    el(
      "ul",
      { class: "docs" },
      doc("spec", "docSpecName", "docSpec"),
      doc("channels", "docChannelsName", "docChannels"),
      doc("deploy", "docDeployName", "docDeploy"),
      doc("examples", "docExamplesName", "docExamples"),
      doc("airkeys", "docAirkeysName", "docAirkeys"),
    ),
    el("p", { class: "note" }, ...tx(ctx, "docsLanguages")),
  );
}

function airkeys(ctx: PageContext): VNode {
  return section(
    "airkeys",
    tx(ctx, "airTitle"),
    el("p", { class: "lead" }, ...tx(ctx, "airLead")),
    el("ol", { class: "air" }, ...(["air1", "air2", "air3"] as const).map((k) => el("li", {}, ...tx(ctx, k)))),
    el("p", { class: "note trust" }, ...tx(ctx, "airTrust")),
    el("p", {}, el("a", { class: "button", href: docHref(ctx, "airkeys") }, ctx.t.airRead)),
  );
}

export function footer(ctx: PageContext): VNode {
  return el(
    "footer",
    {},
    el(
      "div",
      { class: "wrap" },
      el("p", {}, ctx.t.footerDraft, " ", ctx.t.footerNoThirdParty),
      el(
        "p",
        { class: "links" },
        ...DOCS.map((name) => el("a", { href: docHref(ctx, name) }, ctx.t[DOC_NAMES[name]])),
        el("a", { href: `${ctx.root}releases.json` }, "releases.json"),
      ),
    ),
  );
}

/** The children of the homepage's <body>. `interactive`: built in the browser, with the language menu. */
export function homeBody(ctx: PageContext, bun: string, interactive: boolean): VNode[] {
  return [
    el("a", { class: "skip", href: "#main" }, ctx.t.skip),
    topBar(ctx, null, interactive),
    el("main", { id: "main" }, hero(ctx), facts(ctx), threats(ctx), demo(ctx), versions(ctx, bun), developers(ctx), airkeys(ctx)),
    footer(ctx),
  ];
}

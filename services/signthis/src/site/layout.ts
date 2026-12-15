// What every page of the site shares: the context a page is drawn with, links between pages, the
// site's text with its markup, the bar at the top and the footer. Pages are trees of plain data
// (vnode.ts): the build writes them in English as HTML; the browser draws the homepage, the
// developers page and the security page again in the visitor's language.

import { LOCALE_CODES, LOCALES, type LocaleCode } from "../locale/locales.ts";
import { fill, type Key, type Strings } from "./i18n/index.ts";
import { inline } from "./inline.ts";
import { el, type VChild, type VNode } from "./vnode.ts";

export const DOCS = ["spec", "channels", "deploy", "examples", "tokens"] as const;
export type DocName = (typeof DOCS)[number];

/** The official site's host. A copy of the site on any other host is that host's own deployment. */
export const OFFICIAL_HOST = "signthis.dev";

/**
 * Whose own deployment the site is: the host it is served from. Null on the official site.
 * Every deployment serves the same files (DEPLOY.md §1.6), so only the browser can tell: the
 * pages are written as the official site and the script draws them again where they are served.
 */
export function ownerOf(host: string): string | null {
  return host === OFFICIAL_HOST ? null : host;
}

/** AirKeys' page about its passkeys, for people (AirKeys documents them itself; this site does not). */
export const AIRKEYS_SITE = "https://airkeys.app/passkey/";

/** Each document's name in the site's text. */
export const DOC_NAMES: Record<DocName, Key> = {
  spec: "docSpecName",
  channels: "docChannelsName",
  deploy: "docDeployName",
  examples: "docExamplesName",
  tokens: "docTokensName",
};

/** The pages drawn from the site's text (in every locale), by their file at the site's root. */
export const SITE_PAGES = { home: "index.html", developers: "developers.html", security: "security.html" } as const;
export type SitePage = keyof typeof SITE_PAGES;

export function isSitePage(name: string | undefined): name is SitePage {
  return name !== undefined && Object.hasOwn(SITE_PAGES, name);
}

export interface PageContext {
  t: Strings;
  locale: LocaleCode;
  /** The path from the page to the site's root: "" for a page of the site, "../" for a document. */
  root: string;
  /** The wordmark's file name under s/. */
  mark: string;
  /** The page being drawn, for the bar's "you are here"; a document page has none. */
  page?: SitePage;
  /** H of the signing page this site opens, as far as it is known (the homepage shows it). */
  version?: string | null;
  /**
   * The host this site is served from, when it is someone's own deployment and not the official
   * site (ownerOf): the bar says so on every page the script draws, and the homepage's demo and
   * its section about domains speak of this host.
   */
  own?: string | null;
}

/** A document's page: the Chinese text for Simplified Chinese, the English one for every other locale. */
export function docHref(ctx: Pick<PageContext, "root" | "locale">, doc: DocName): string {
  return `${ctx.root}docs/${doc}${ctx.locale === "zh-CN" ? ".zh" : ""}.html`;
}

/** A page of the site, with an optional #section. On the same page, the section alone. */
export function pageHref(ctx: Pick<PageContext, "root" | "page">, page: SitePage, section = ""): string {
  if (ctx.page === page && section !== "") return section;
  return `${ctx.root}${SITE_PAGES[page]}${section}`;
}

/** Resolves a link of the site's text: #section of the same page, or doc:<name>. */
function linkOf(ctx: PageContext): (target: string) => Record<string, string> {
  return (target) => {
    if (/^#[a-z]+$/.test(target)) return { href: target };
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

/** On someone's own deployment: whose it is, that it is not the official site, and where that is. */
function ownNotice(ctx: PageContext): VNode | null {
  if (ctx.own === undefined || ctx.own === null) return null;
  return el(
    "p",
    { class: "own-site" },
    el("span", { class: "wrap" }, ...tx(ctx, "ownSite", { host: `\`${ctx.own}\`` }), " ", el("a", { href: `https://${OFFICIAL_HOST}/`, translate: "no" }, OFFICIAL_HOST)),
  );
}

/** The bar at the top of every page. `switcher`: the language menu (a page drawn with JavaScript). */
export function topBar(ctx: PageContext, extra: VChild = null, switcher = false): VNode {
  const here = (page: SitePage) => (ctx.page === page ? "page" : undefined);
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
        el("a", { href: pageHref(ctx, "home", "#demo") }, ctx.t.navDemo),
        el("a", { href: pageHref(ctx, "security"), "aria-current": here("security") }, ctx.t.navSecurity),
        el("a", { href: pageHref(ctx, "developers"), "aria-current": here("developers") }, ctx.t.navDevelopers),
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
    ownNotice(ctx),
  );
}

/** A section of a page, with its h2. */
export function section(id: string, title: VNode[], ...children: VChild[]): VNode {
  return el("section", { id, "aria-labelledby": `${id}-title` }, el("div", { class: "wrap" }, el("h2", { id: `${id}-title` }, ...title), ...children));
}

/** The first section of a secondary page: its h1 and one line under it. */
export function pageHead(title: VNode[], lead: VNode[]): VNode {
  return el("section", { class: "page-head" }, el("div", { class: "wrap" }, el("h1", {}, ...title), el("p", { class: "lead" }, ...lead)));
}

export function code(text: string, language?: string): VNode {
  return el("pre", {}, el("code", language === undefined ? {} : { class: `language-${language}` }, text));
}

export function step(title: VNode[], ...children: VChild[]): VNode {
  return el("li", {}, el("h3", {}, ...title), ...children);
}

/** A row of link cards: a title and a few words each. */
export function cards(items: { href: string; title: string; text: string }[]): VNode {
  return el("ul", { class: "cards" }, ...items.map((item) => el("li", {}, el("a", { href: item.href }, el("strong", {}, item.title), el("span", {}, item.text)))));
}

/** The documents and the version list, as cards. */
export function docCards(ctx: PageContext): VNode {
  const doc = (name: DocName, text: Key) => ({ href: docHref(ctx, name), title: ctx.t[DOC_NAMES[name]], text: ctx.t[text] });
  return cards([
    doc("spec", "cardSpec"),
    doc("channels", "cardChannels"),
    doc("deploy", "cardDeploy"),
    doc("examples", "cardExamples"),
    doc("tokens", "cardTokens"),
    { href: pageHref(ctx, "security", "#versions"), title: ctx.t.navVersions, text: ctx.t.cardVersions },
  ]);
}

export function footer(ctx: PageContext): VNode {
  return el(
    "footer",
    {},
    el(
      "div",
      { class: "wrap" },
      el("p", { class: "links" }, el("span", {}, ctx.t.footerStatus), el("a", { href: `${ctx.root}releases.json` }, "releases.json")),
    ),
  );
}

/** What every page of the site starts and ends with, around its sections. */
export function pageBody(ctx: PageContext, interactive: boolean, ...sections: VChild[]): VNode[] {
  return [el("a", { class: "skip", href: "#main" }, ctx.t.skip), topBar(ctx, null, interactive), el("main", { id: "main" }, ...sections), footer(ctx)];
}

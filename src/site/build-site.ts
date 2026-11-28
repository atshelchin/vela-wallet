// Builds the site that sits beside the signing page (DEPLOY.md §1.2: "<base>/ is only an index"):
//
//   index.html                  the homepage, English without JavaScript; the visitor's language with it
//   developers.html             the integration in four steps and the documents, the same way
//   security.html               the threat table, the version list and how to check a version, the same way
//   docs/<name>.html            SPEC, CHANNELS, DEPLOY, EXAMPLES, TOKENS, from the Markdown in the repository
//                               (AirKeys is documented by the AirKeys project: the documents link there)
//   docs/<name>.zh.html         their Simplified Chinese translations
//   s/site.<sha256>.js          src/site/site.ts bundled, not minified, loaded with SRI
//   s/site.<sha256>.css         src/site/site.css, byte for byte, loaded with SRI
//   s/mark.<sha256>.svg         the wordmark
//
// Nothing here reads or changes the signing page's files: the site is built from its own sources
// and the repository's documents, after the page, into other names.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { bytesToHex, sha256 } from "../core/index.ts";
import { base64Encode } from "../page/base64url.ts";
import { textOf as stringsOf } from "./i18n/index.ts";
import { DOC_NAMES, DOCS, docHref, footer, SITE_PAGES, topBar, type DocName, type PageContext, type SitePage } from "./layout.ts";
import { markdown } from "./markdown.ts";
import { PAGES } from "./pages.ts";
import { el, toHtml, type VNode } from "./vnode.ts";

const encoder = new TextEncoder();

export interface SiteOptions {
  /** The repository's root directory. */
  root: string;
  /** The Bun version the build pins, shown in "rebuild from source". */
  bun: string;
  /** Where the demo finds the signing page: "" for this site's own origin (the deployment), or an http(s) origin. */
  pageOrigin?: string;
  /** H of the signing page built with the site: the homepage shows it before releases.json is read. */
  H?: string;
  /** The rpId the page's build fixed (DEPLOY.md §1.6): the site is then that domain's own deployment. */
  rpId?: string;
}

/** The homepage's policy: its own files only, and fetch only from itself (releases.json, the page it checks). */
export function homeCsp(pageOrigin = ""): string {
  return `default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'${pageOrigin === "" ? "" : ` ${pageOrigin}`}; base-uri 'none'; form-action 'none'`;
}

/** The security page's policy: its own files, and fetch from itself only (releases.json, the versions it hashes). */
export const SECURITY_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";

/** The developers page's policy: its own files, and no fetch at all. */
export const DEVELOPERS_CSP = "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";

/** Each page of the site, its policy. */
export function siteCsp(page: SitePage, pageOrigin = ""): string {
  return page === "home" ? homeCsp(pageOrigin) : page === "security" ? SECURITY_CSP : DEVELOPERS_CSP;
}

/** A document page runs no script at all. */
export const DOC_CSP = "default-src 'none'; style-src 'self'; img-src 'self'; base-uri 'none'; form-action 'none'";

export function isPageOrigin(origin: string): boolean {
  if (origin === "") return true;
  try {
    const url = new URL(origin);
    return (url.protocol === "https:" || url.protocol === "http:") && url.origin === origin;
  } catch {
    return false;
  }
}

const hex = (bytes: Uint8Array) => bytesToHex(sha256(bytes)).slice(2);
const sri = (bytes: Uint8Array) => `sha256-${base64Encode(sha256(bytes))}`;

interface Assets {
  js: string;
  jsIntegrity: string;
  css: string;
  cssIntegrity: string;
  mark: string;
}

function documentHtml(page: {
  lang: string;
  title: string;
  description?: string;
  csp: string;
  root: string;
  assets: Assets;
  /** A page of the site (drawn again by its script), or null for a document page (no script). */
  site: SitePage | null;
  body: VNode[];
}): string {
  const { root, assets } = page;
  return [
    "<!DOCTYPE html>",
    `<html lang="${page.lang}" dir="ltr">`,
    "<head>",
    '<meta charset="utf-8">',
    `<meta http-equiv="Content-Security-Policy" content="${page.csp}">`,
    '<meta name="referrer" content="no-referrer">',
    '<meta name="viewport" content="width=device-width, initial-scale=1">',
    '<meta name="color-scheme" content="light dark">',
    toHtml(el("title", {}, page.title)),
    page.description === undefined ? null : toHtml(el("meta", { name: "description", content: page.description })),
    `<link rel="icon" href="${root}s/${assets.mark}" type="image/svg+xml">`,
    `<link rel="stylesheet" href="${root}s/${assets.css}" integrity="${assets.cssIntegrity}">`,
    page.site !== null ? `<script src="${root}s/${assets.js}" integrity="${assets.jsIntegrity}" defer></script>` : null,
    "</head>",
    page.site !== null ? `<body data-page="${page.site}">` : "<body>",
    ...page.body.map(toHtml),
    "</body>",
    "</html>",
    "",
  ]
    .filter((line) => line !== null)
    .join("\n");
}

/** The file a document is read from. */
const sourceOf = (doc: DocName, zh: boolean) => `${doc.toUpperCase()}${zh ? ".zh" : ""}.md`;

/** Link targets inside the documents: another document, a section, or an https address. */
function docLink(target: string): Record<string, string> {
  const match = /^(SPEC|CHANNELS|DEPLOY|EXAMPLES|TOKENS)(\.zh)?\.md(#[\p{L}\p{N}-]+)?$/u.exec(target);
  if (match !== null) {
    return { href: `${match[1]!.toLowerCase()}${match[2] ?? ""}.html${match[3] ?? ""}` };
  }
  if (/^#[\p{L}\p{N}-]+$/u.test(target)) {
    return { href: target };
  }
  if (/^https:\/\/[a-z0-9.-]+(\/[^\s]*)?$/.test(target)) {
    return { href: target, rel: "noopener noreferrer" };
  }
  throw new Error(`a link in the documents does not resolve: ${target}`);
}

/** One document page. */
export function docPage(source: string, doc: DocName, zh: boolean, assets: Assets, own: string | null = null): string {
  const ctx: PageContext = { t: stringsOf(zh ? "zh-CN" : "en"), locale: zh ? "zh-CN" : "en", root: "../", mark: assets.mark, own };
  const converted = markdown(source, docLink);
  const other = zh
    ? el("a", { class: "other-language", href: `${doc}.html`, hreflang: "en", lang: "en" }, "English")
    : el("a", { class: "other-language", href: `${doc}.zh.html`, hreflang: "zh-Hans", lang: "zh-Hans-CN" }, "简体中文");
  const toc = el(
    "nav",
    { class: "toc", "aria-labelledby": "toc-title" },
    el("h2", { id: "toc-title" }, ctx.t.docContents),
    el("ol", {}, ...converted.sections.map((s) => el("li", {}, el("a", { href: `#${s.id}` }, s.text)))),
    el(
      "ul",
      { class: "doc-list" },
      ...DOCS.map((name) =>
        el("li", {}, el("a", { href: docHref({ root: "", locale: ctx.locale }, name).replace(/^docs\//, ""), "aria-current": name === doc ? "page" : undefined }, ctx.t[DOC_NAMES[name]])),
      ),
    ),
  );
  const body = [
    el("a", { class: "skip", href: "#main" }, ctx.t.skip),
    topBar(ctx, other),
    el("main", { id: "main", class: "doc" }, el("div", { class: "wrap doc-wrap" }, toc, el("article", { class: "prose" }, ...converted.blocks))),
    footer(ctx),
  ];
  return documentHtml({ lang: zh ? "zh-Hans-CN" : "en", title: `${converted.title} · SignThis`, csp: DOC_CSP, root: "../", assets, site: null, body });
}

async function bundle(options: SiteOptions): Promise<Uint8Array> {
  const result = await Bun.build({
    entrypoints: [join(options.root, "src/site/site.ts")],
    root: options.root,
    target: "browser",
    format: "iife",
    minify: false,
    sourcemap: "none",
    splitting: false,
    define: { SIGNTHIS_PAGE_ORIGIN: JSON.stringify(options.pageOrigin ?? ""), SIGNTHIS_BUN: JSON.stringify(options.bun), SIGNTHIS_RP_ID: JSON.stringify(options.rpId ?? "") },
  });
  if (!result.success || result.outputs.length !== 1) {
    throw new AggregateError(result.logs, "bundling src/site/site.ts failed");
  }
  return new Uint8Array(await result.outputs[0]!.arrayBuffer());
}

/** Every file of the site, path → bytes. */
export async function buildSite(options: SiteOptions): Promise<Map<string, Uint8Array>> {
  const pageOrigin = options.pageOrigin ?? "";
  if (!isPageOrigin(pageOrigin)) {
    throw new Error(`the page origin must be an http(s) origin with no path: ${pageOrigin}`);
  }
  const read = (path: string) => new Uint8Array(readFileSync(join(options.root, path)));
  const jsBytes = await bundle(options);
  const cssBytes = read("src/site/site.css");
  const markBytes = read("src/site/mark.svg");
  const assets: Assets = {
    js: `site.${hex(jsBytes)}.js`,
    jsIntegrity: sri(jsBytes),
    css: `site.${hex(cssBytes)}.css`,
    cssIntegrity: sri(cssBytes),
    mark: `mark.${hex(markBytes)}.svg`,
  };
  const files = new Map<string, Uint8Array>();
  files.set(`s/${assets.js}`, jsBytes);
  files.set(`s/${assets.css}`, cssBytes);
  files.set(`s/${assets.mark}`, markBytes);

  const t = stringsOf("en");
  for (const page of Object.keys(SITE_PAGES) as SitePage[]) {
    // Written as the official site unless the build fixed an rpId; on another host the script
    // draws the page again as that host's own deployment (layout.ts ownerOf).
    const ctx: PageContext = { t, locale: "en", root: "", mark: assets.mark, page, version: options.H ?? null, own: options.rpId ?? null };
    const spec = PAGES[page];
    files.set(
      SITE_PAGES[page],
      encoder.encode(
        documentHtml({ lang: "en", title: spec.title(t), description: t.description, csp: siteCsp(page, pageOrigin), root: "", assets, site: page, body: spec.body(ctx, options.bun, false) }),
      ),
    );
  }
  for (const doc of DOCS) {
    for (const zh of [false, true]) {
      const source = readFileSync(join(options.root, sourceOf(doc, zh)), "utf8");
      files.set(`docs/${doc}${zh ? ".zh" : ""}.html`, encoder.encode(docPage(source, doc, zh, assets, options.rpId ?? null)));
    }
  }
  return files;
}

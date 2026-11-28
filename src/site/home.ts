// The homepage. It shows SignThis with its own material rather than describing it, and no two
// sections have the same form. The first four carry the three things SignThis is for:
//
//   what it shows is what it signs: the headline beside a slip the visitor can tamper with
//   (specimen.ts: its fingerprint is the one the signing page would show), then that sentence, set
//   large;
//   anyone can check it: four counts (no dependency, no request once loaded, three files, one
//   hash) above the hash of the signing page this site opens, set as an inscription;
//   it runs on a domain of your own: the domain the keys answer to, corrected from this demo's to
//   the visitor's own.
//
//   Then a small real Lumen Code, moving, on an ink band; the demo; one line of links for
//   developers.

import { AIRKEYS_SITE, DOC_NAMES, docHref, OFFICIAL_HOST, pageBody, pageHref, tx, type DocName, type PageContext } from "./layout.ts";
import { slipView, SPECIMEN } from "./specimen.ts";
import { el, type VNode } from "./vnode.ts";

/** The text the homepage's Lumen Code carries (lumen-figure.ts). */
export const LUMEN_TEXT = "hello from signthis";

function hero(ctx: PageContext, interactive: boolean): VNode {
  return el(
    "section",
    { class: "hero", id: "top" },
    el(
      "div",
      { class: "wrap hero-grid" },
      el(
        "div",
        { class: "hero-text" },
        el("h1", {}, ...tx(ctx, "heroTitle")),
        el("p", { class: "hero-hint" }, ...tx(ctx, "heroHint")),
        el("p", { class: "actions" }, el("a", { class: "button primary", href: "#demo" }, ctx.t.heroTry)),
      ),
      slipView(ctx, { amount: SPECIMEN.amount, to: SPECIMEN.to }, interactive),
    ),
  );
}

function statement(ctx: PageContext): VNode {
  return el("section", { class: "statement" }, el("div", { class: "wrap" }, el("p", {}, ...tx(ctx, "statement"))));
}

/** The 64 hex digits of H in eight groups of eight; dots while it is not known. */
export function hashGrid(H: string | null | undefined): VNode {
  const known = typeof H === "string";
  const digits = known ? H : "·".repeat(64);
  const groups = Array.from({ length: 8 }, (_, i) => el("span", {}, digits.slice(i * 8, i * 8 + 8)));
  return el("p", { class: known ? "hash-grid" : "hash-grid unknown", id: "version-hash", "data-h": known ? H : undefined, translate: "no" }, ...groups);
}

function inscription(ctx: PageContext): VNode {
  return el(
    "section",
    { class: "inscription", id: "version", "aria-labelledby": "version-label" },
    el(
      "div",
      { class: "wrap" },
      // Each count is a fact the build's tests hold: package.json names no dependency, the page's
      // policy is default-src 'none', a version is three files (home.test.ts).
      el("ul", { class: "counts" }, ...(["countDeps", "countRequests", "countFiles", "countHash"] as const).map((key) => el("li", {}, ...tx(ctx, key)))),
      el("p", { class: "inscription-label", id: "version-label" }, el("code", {}, "b/<H>/sign.html"), " · SHA-256"),
      hashGrid(ctx.version),
      el("p", { class: "inscription-note" }, ...tx(ctx, "hashLine"), " ", el("a", { href: pageHref(ctx, "security", "#verify") }, ctx.t.hashHow)),
    ),
  );
}

function band(ctx: PageContext): VNode {
  return el(
    "section",
    { class: "band", id: "airkeys" },
    el(
      "div",
      { class: "wrap band-inner" },
      el("figure", { class: "code-figure" }, el("span", { class: "lumen lumen-slot", id: "lumen-slot" }), el("figcaption", {}, el("code", {}, `“${LUMEN_TEXT}”`))),
      el("p", { class: "band-line" }, ...tx(ctx, "airLine"), " ", el("a", { href: AIRKEYS_SITE, rel: "noopener noreferrer" }, "airkeys.app")),
    ),
  );
}

function demo(ctx: PageContext): VNode {
  return el(
    "section",
    { id: "demo", "aria-labelledby": "demo-title" },
    el("div", { class: "wrap" }, el("h2", { id: "demo-title" }, ...tx(ctx, "demoTitle")), el("div", { id: "demo-app", class: "demo" }, el("noscript", {}, ctx.t.noscript))),
  );
}

/** Whose keys: the domain a passkey answers to, corrected from this demo's to the visitor's own. */
function ownership(ctx: PageContext): VNode {
  const own = ctx.own ?? null;
  return el(
    "section",
    { class: "own", id: "own", "aria-labelledby": "own-title" },
    el(
      "div",
      { class: "wrap" },
      el("h2", { id: "own-title" }, ...tx(ctx, "ownTitle")),
      own === null
        ? el(
            "p",
            { class: "own-correction", translate: "no" },
            el("span", { class: "own-key" }, "rpId"),
            " ",
            el("s", {}, OFFICIAL_HOST),
            el("span", { class: "own-demo" }, ctx.t.ownDemo),
            " ",
            el("span", { class: "own-arrow", "aria-hidden": "true" }, "→"),
            " ",
            el("mark", {}, "yours.example"),
          )
        : // Someone's own deployment: its rpId, with nothing to correct.
          el("p", { class: "own-correction", translate: "no" }, el("span", { class: "own-key" }, "rpId"), " ", el("mark", {}, own), el("span", { class: "own-demo" }, ctx.t.ownHere)),
      el("p", { class: "own-line", id: "own-line" }, ...(own === null ? tx(ctx, "ownLine") : tx(ctx, "ownHereLine", { host: `\`${own}\`` }))),
      el(
        "ul",
        { class: "own-ways" },
        el("li", {}, el("a", { href: docHref(ctx, "deploy") }, ctx.t.ownDeploy), ...tx(ctx, "ownDeployNote")),
        el("li", {}, el("a", { href: pageHref(ctx, "developers") }, ctx.t.ownExtension), ...tx(ctx, "ownExtensionNote")),
      ),
    ),
  );
}

/** For developers: one line of links. */
function developers(ctx: PageContext): VNode {
  const doc = (name: DocName) => el("a", { href: docHref(ctx, name) }, ctx.t[DOC_NAMES[name]]);
  const links = [
    doc("spec"),
    doc("channels"),
    doc("deploy"),
    doc("examples"),
    el("a", { href: pageHref(ctx, "security", "#versions") }, ctx.t.navVersions),
    el("a", { href: pageHref(ctx, "security") }, ctx.t.navSecurity),
  ];
  return el(
    "nav",
    { class: "devline", "aria-labelledby": "devline-title" },
    el(
      "p",
      { class: "wrap" },
      el("a", { class: "devline-title", id: "devline-title", href: pageHref(ctx, "developers") }, ctx.t.heroDevelopers),
      " ",
      ...links.flatMap((link, i) => (i === 0 ? [link] : [el("span", { class: "dot", "aria-hidden": "true" }, " · "), link])),
    ),
  );
}

/** The children of the homepage's <body>. `interactive`: drawn in the browser, with the language menu and working controls. */
export function homeBody(context: PageContext, interactive: boolean): VNode[] {
  const ctx: PageContext = { ...context, page: "home" };
  return pageBody(ctx, interactive, hero(ctx, interactive), statement(ctx), inscription(ctx), ownership(ctx), band(ctx), demo(ctx), developers(ctx));
}

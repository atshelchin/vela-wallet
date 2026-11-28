// The security page: what the signing page shows and where each name comes from, the threat table
// of DEPLOY.md §3, and every version by its hash and how to check one yourself.

import type { Key } from "./i18n/index.ts";
import { code, pageBody, pageHead, section, step, tag, tx, type PageContext } from "./layout.ts";
import { el, type VNode } from "./vnode.ts";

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
      kind("page", "factPageTitle", tx(ctx, "factPageExample", { amount: "`25 USDC`", base: "`25000000`", token: "`0x8335…2913`", to: "`0x2222…2222`" }), "factPage"),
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
    ["t10", "d10", "r10"],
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

function versions(ctx: PageContext, bun: string): VNode {
  return section(
    "versions",
    tx(ctx, "versionsTitle"),
    el("p", { class: "lead" }, ...tx(ctx, "versionsLead")),
    el("div", { id: "versions-app" }, el("noscript", {}, el("a", { href: "releases.json" }, "releases.json"))),
    el("h3", { class: "sub", id: "verify" }, ...tx(ctx, "verifyTitle")),
    el("p", {}, ...tx(ctx, "verifyLead")),
    el(
      "ol",
      { class: "steps" },
      step(tx(ctx, "verify1Title"), el("p", {}, ...tx(ctx, "verify1")), code("curl -s https://signthis.dev/b/<H>/sign.html | shasum -a 256")),
      step(tx(ctx, "verify2Title"), el("p", {}, ...tx(ctx, "verify2")), code('<script src="sign.<sha256>.js" integrity="sha256-…" defer></script>', "html")),
      step(tx(ctx, "verify3Title"), el("p", {}, ...tx(ctx, "verify3", { bun })), code("git checkout <commit>\nbun run build.ts --outdir out\nshasum -a 256 out/sign.html")),
    ),
    el("p", { class: "note" }, ...tx(ctx, "verifyHere"), " ", ...tx(ctx, "siteNoThirdParty")),
  );
}

/** The children of the security page's <body>. `bun`: the pinned Bun version, for "rebuild from source". */
export function securityBody(context: PageContext, bun: string, interactive: boolean): VNode[] {
  const ctx: PageContext = { ...context, page: "security" };
  return pageBody(ctx, interactive, pageHead([ctx.t.navSecurity], tx(ctx, "securityLead")), facts(ctx), threats(ctx), versions(ctx, bun));
}

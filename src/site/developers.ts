// The developers page: the one rule, the integration in four steps, and the documents.

import { exampleRequest } from "../requester/requests.ts";
import { code, docCards, pageBody, pageHead, section, step, tx, type PageContext } from "./layout.ts";
import { el, type VNode } from "./vnode.ts";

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

function integration(ctx: PageContext): VNode {
  return el(
    "section",
    { id: "integrate", "aria-label": ctx.t.devTitle },
    el(
      "div",
      { class: "wrap" },
      el("p", { class: "own-note" }, ...tx(ctx, "devOwn")),
      el("figure", { class: "rule" }, el("figcaption", {}, ...tx(ctx, "ruleLabel")), el("blockquote", {}, el("p", {}, ...tx(ctx, "rule")))),
      el("p", { class: "for" }, el("strong", {}, ctx.t.devForTitle), " ", ...tx(ctx, "devFor")),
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
    ),
  );
}

function documents(ctx: PageContext): VNode {
  return section("docs", tx(ctx, "docsTitle"), docCards(ctx), el("p", { class: "note" }, ...tx(ctx, "docsLanguages")));
}

/** The children of the developers page's <body>. */
export function developersBody(context: PageContext, interactive: boolean): VNode[] {
  const ctx: PageContext = { ...context, page: "developers" };
  return pageBody(ctx, interactive, pageHead(tx(ctx, "devTitle"), tx(ctx, "devLead")), integration(ctx), documents(ctx));
}

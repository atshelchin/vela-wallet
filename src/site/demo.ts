// The demo: this site acting as a wallet. It takes the newest version from releases.json, fetches
// that version's sign.html and checks its SHA-256 (DEPLOY.md §1.5), builds a request and computes
// its challenge, opens the real signing page over the postMessage channel (CHANNELS.md §2), and
// runs the requester's checks on the answer (SPEC §6).

/// <reference lib="dom" />

import { utf8Encode } from "../core/index.ts";
import { checkAnswer, type Check, type KeyStore, type Pending } from "../requester/checks.ts";
import { sendOverPost } from "../requester/post.ts";
import { type Built, createRequest, signinRequest, transferRequest } from "../requester/requests.ts";
import type { Key } from "./i18n/index.ts";
import { pageHref, tx, type PageContext } from "./layout.ts";
import { hashPage, newest, type Releases } from "./versions.ts";
import { el, toDom, type VNode } from "./vnode.ts";

declare const SIGNTHIS_PAGE_ORIGIN: string;
declare const SIGNTHIS_RP_ID: string;

const KEYS = "signthis-demo-keys";

type Kind = "transfer" | "signin" | "create";

type PageCheck = { state: "none" } | { state: "checking" } | { state: "ok" } | { state: "bad"; got: string } | { state: "error"; error: string };

interface Run {
  kind: Kind;
  built: Built;
  text: string;
  status: "waiting" | "blocked" | "closed" | "answered";
  answer?: string;
  checks?: Check[];
}

function loadKeys(): KeyStore {
  try {
    const stored = JSON.parse(localStorage.getItem(KEYS) ?? "{}") as Record<string, unknown>;
    return new Map(Object.entries(stored).filter((e): e is [string, string] => typeof e[1] === "string"));
  } catch {
    return new Map();
  }
}

function saveKeys(keys: KeyStore): void {
  try {
    localStorage.setItem(KEYS, JSON.stringify(Object.fromEntries(keys)));
  } catch {
    // Without storage the key is known for this visit only.
  }
}

const plain = (text: string) => text.replace(/[`*[\]]/g, "");

const CHECK_TEXT: Record<Check["id"], Key> = {
  version: "chkVersion",
  id: "chkId",
  requestHash: "chkRequestHash",
  challenge: "chkChallenge",
  type: "chkType",
  origin: "chkOrigin",
  rpId: "chkRpId",
  uv: "chkUv",
  signature: "chkSignature",
  key: "chkKey",
  shape: "chkShape",
};

export class Demo {
  private root: HTMLElement | null = null;
  private ctx: PageContext | null = null;
  private H: string | null = null;
  private releasesState: Releases["state"] = "loading";
  private page: PageCheck = { state: "none" };
  private run: Run | null = null;
  private keys = loadKeys();

  mount(root: HTMLElement, ctx: PageContext, releases: Releases): void {
    this.root = root;
    this.ctx = ctx;
    this.update(releases);
  }

  update(releases: Releases): void {
    this.releasesState = releases.state;
    const H = releases.state === "ready" ? (newest(releases.list)?.H ?? null) : null;
    if (H !== this.H) {
      this.H = H;
      this.page = { state: "none" };
      if (H !== null) void this.checkPage();
    }
    this.render();
  }

  /** The signing page of version H: on this site's origin, unless the build named another. */
  /** The rpId the page signs for: the one its build fixed (DEPLOY.md §1.6), else its host name. */
  private rpId(): string {
    return SIGNTHIS_RP_ID !== "" ? SIGNTHIS_RP_ID : new URL(this.pageUrl()).hostname;
  }

  private pageUrl(): string {
    return new URL(`b/${this.H}/sign.html`, SIGNTHIS_PAGE_ORIGIN === "" ? location.href : `${SIGNTHIS_PAGE_ORIGIN}/`).href;
  }

  private async checkPage(): Promise<void> {
    const H = this.H!;
    this.page = { state: "checking" };
    this.render();
    try {
      const got = await hashPage(this.pageUrl());
      this.page = got === H ? { state: "ok" } : { state: "bad", got };
    } catch (error) {
      this.page = { state: "error", error: error instanceof Error ? error.message : String(error) };
    }
    this.render();
  }

  private async start(kind: Kind): Promise<void> {
    const url = this.pageUrl();
    const rpId = this.rpId();
    const known = [...this.keys.keys()];
    const built = kind === "transfer" ? transferRequest(rpId, known) : kind === "signin" ? signinRequest(rpId) : createRequest(rpId, known);
    const text = JSON.stringify(built.request);
    const id = built.request.id as string;
    const run: Run = { kind, built, text, status: "waiting" };
    this.run = run;
    // window.open runs now, inside the click; the answer arrives later.
    const sent = sendOverPost(url, text, id);
    this.render();
    const outcome = await sent;
    if (this.run !== run) return;
    if (outcome.kind !== "answer") {
      run.status = outcome.kind;
    } else {
      const pending: Pending = { id, method: built.method, requestBytes: utf8Encode(text), expect: built.expect, rpId, pageOrigin: new URL(url).origin };
      run.checks = await checkAnswer(outcome.text, pending, this.keys);
      saveKeys(this.keys);
      run.answer = outcome.text;
      run.status = "answered";
    }
    this.render();
    document.getElementById("demo-answer")?.scrollIntoView({ block: "nearest" });
  }

  private render(): void {
    const { root, ctx } = this;
    if (root === null || ctx === null) return;
    while (root.firstChild !== null) root.removeChild(root.firstChild);
    root.appendChild(toDom(this.view(ctx)));
    for (const button of root.querySelectorAll<HTMLButtonElement>("button[data-run]")) {
      button.addEventListener("click", () => void this.start(button.dataset.run as Kind));
    }
  }

  private pageView(ctx: PageContext): VNode {
    if (this.H === null) {
      return el("p", { class: "muted" }, ...tx(ctx, this.releasesState === "loading" ? "versionsLoading" : "demoNoVersion"));
    }
    const p = this.page;
    if (p.state === "ok") {
      // Passing is one quiet line; the hash stays one click away (its start here, all of it in the title and the version list).
      return el(
        "div",
        { class: "demo-page demo-page-ok" },
        el(
          "p",
          { class: "check-result pass" },
          el("span", { class: "tick", "aria-hidden": "true" }, "✓"),
          " ",
          ...tx(ctx, "demoHashOk"),
          " ",
          el("a", { class: "hash-short", href: pageHref(ctx, "security", "#versions"), title: this.H }, el("code", {}, this.H.slice(0, 8))),
        ),
      );
    }
    const status =
      p.state === "ok"
        ? el("p", { class: "check-result pass" }, ...tx(ctx, "demoHashOk"))
        : p.state === "bad"
          ? el("p", { class: "check-result fail" }, ...tx(ctx, "demoHashBad", { got: `\`${p.got}\`` }))
          : p.state === "error"
            ? el("p", { class: "check-result fail" }, ...tx(ctx, "demoHashError", { error: plain(p.error) }))
            : el("p", { class: "muted" }, ...tx(ctx, "demoChecking", { url: `\`${this.pageUrl()}\`` }));
    return el(
      "div",
      { class: "demo-page" },
      el("p", { class: "release-h" }, el("span", { class: "label" }, ctx.t.demoVersionLabel), el("code", { class: "hash" }, this.H)),
      status,
    );
  }

  private view(ctx: PageContext): VNode {
    const ready = this.page.state === "ok";
    const busy = this.run?.status === "waiting";
    const button = (kind: Kind, label: Key, kindClass: string) =>
      el("button", { type: "button", class: kindClass, "data-run": kind, disabled: !ready || busy }, ctx.t[label]);
    const rpId = this.H === null ? "…" : `\`${this.rpId()}\``;
    // On someone's own deployment the passkeys are that domain's real ones, and the note says so.
    const note = ctx.own === undefined || ctx.own === null ? tx(ctx, "demoNote") : tx(ctx, "demoNoteOwn", { rpId: `\`${ctx.own}\`` });
    return el(
      "div",
      {},
      this.pageView(ctx),
      el("p", { class: "demo-actions" }, button("transfer", "demoTransfer", "primary"), button("signin", "demoSignin", "secondary")),
      el("p", { class: "demo-note" }, ...note, " ", ...tx(ctx, "demoCreateNote", { rpId }), " ", button("create", "demoCreate", "link")),
      this.run === null ? null : this.runView(ctx, this.run),
    );
  }

  private runView(ctx: PageContext, run: Run): VNode {
    const pretty = (text: string) => {
      try {
        return JSON.stringify(JSON.parse(text), null, 2);
      } catch {
        return text;
      }
    };
    const pageStep =
      run.status === "blocked" ? "demoBlocked" : run.status === "closed" ? "demoClosed" : run.status === "answered" ? "demoAnswered" : "demoWaiting";
    return el(
      "ol",
      { class: "run" },
      el(
        "li",
        {},
        el("h3", {}, ctx.t.demoStepRequest),
        el("p", {}, ...tx(ctx, "demoExpect")),
        el("p", {}, el("code", { class: "hash" }, run.built.expect)),
        el("details", {}, el("summary", {}, ctx.t.demoRequestJson), el("pre", {}, el("code", { class: "language-json" }, pretty(run.text)))),
      ),
      el("li", {}, el("h3", {}, ctx.t.demoStepPage), el("p", { class: run.status === "blocked" || run.status === "closed" ? "check-result fail" : undefined }, ...tx(ctx, pageStep))),
      run.status === "answered" ? this.answerView(ctx, run, pretty) : null,
    );
  }

  private answerView(ctx: PageContext, run: Run, pretty: (text: string) => string): VNode {
    const answer = JSON.parse(run.answer!) as { error?: { code?: unknown }; result?: { credential?: { id?: unknown } } };
    const checks = run.checks ?? [];
    const failed = checks.some((c) => c.ok === false);
    const outcome =
      answer.error !== undefined
        ? tx(ctx, "demoError", { code: plain(String(answer.error.code)) })
        : run.built.method === "create"
          ? tx(ctx, "demoCreated", { id: `\`${plain(String(answer.result?.credential?.id))}\`` })
          : tx(ctx, "demoSigned");
    const item = (check: Check) => {
      const unknownKey = check.id === "signature" && check.ok === null && run.built.method === "get";
      const text = unknownKey ? tx(ctx, "chkSignatureUnknown") : tx(ctx, CHECK_TEXT[check.id], { type: `\`webauthn.${run.built.method}\`` });
      const mark = check.ok === null ? ["skip", ctx.t.skipped] : check.ok ? ["pass", ctx.t.pass] : ["fail", ctx.t.fail];
      return el("li", { class: `check ${mark[0]}` }, el("span", { class: `mark mark-${mark[0]}` }, mark[1]!), el("span", { class: "what" }, ...text, el("code", { class: "detail" }, check.detail)));
    };
    return el(
      "li",
      { id: "demo-answer", "data-result": failed ? "fail" : "pass" },
      el("h3", {}, ctx.t.demoStepAnswer),
      el("p", { class: "outcome" }, ...outcome),
      el("ul", { class: "checks" }, ...checks.map(item)),
      el("p", { class: failed ? "check-result fail" : "check-result pass" }, ...tx(ctx, failed ? "demoSomeFail" : "demoAllPass")),
      el("details", {}, el("summary", {}, ctx.t.demoAnswerJson), el("pre", {}, el("code", { class: "language-json" }, pretty(run.answer!)))),
    );
  }
}

// The version index of DEPLOY.md §1.2: every version in releases.json (fetched from this site),
// with its H, date, source commit and revoked flag, a link to b/<H>/sign.html, and a button that
// hashes the page in the browser.

/// <reference lib="dom" />

import { bytesToHex, sha256 } from "../core/index.ts";
import { tx, type PageContext } from "./layout.ts";
import { el, toDom, type VNode } from "./vnode.ts";

export interface Release {
  H: string;
  files: string[];
  commit: string | null;
  dirty?: boolean;
  date: string | null;
  revoked: boolean;
}

export type Releases = { state: "loading" } | { state: "error"; error: string } | { state: "ready"; list: Release[] };

const H = /^[0-9a-f]{64}$/;

/** releases.json from this site, read strictly enough that nothing but a 64-digit H ends up in a link. */
export async function readReleases(): Promise<Releases> {
  try {
    const response = await fetch("releases.json", { cache: "no-cache" });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const body = (await response.json()) as { releases?: unknown };
    if (!Array.isArray(body.releases)) throw new Error("no releases list");
    const list = (body.releases as Release[]).filter((r) => typeof r?.H === "string" && H.test(r.H));
    return { state: "ready", list };
  } catch (error) {
    return { state: "error", error: error instanceof Error ? error.message : String(error) };
  }
}

/** The SHA-256 of a version's sign.html as fetched now, as lowercase hex without 0x. */
export async function hashPage(url: string): Promise<string> {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return bytesToHex(sha256(new Uint8Array(await response.arrayBuffer()))).slice(2);
}

/** The newest version that is not revoked. */
export function newest(list: Release[]): Release | null {
  return list.filter((r) => r.revoked !== true).at(-1) ?? null;
}

function plain(text: string): string {
  return text.replace(/[`*[\]]/g, "");
}

export class Versions {
  private root: HTMLElement | null = null;
  private ctx: PageContext | null = null;
  private releases: Releases = { state: "loading" };
  private hashes = new Map<string, { got: string } | { error: string } | "pending">();

  mount(root: HTMLElement, ctx: PageContext, releases: Releases): void {
    this.root = root;
    this.ctx = ctx;
    this.releases = releases;
    this.render();
  }

  update(releases: Releases): void {
    this.releases = releases;
    this.render();
  }

  private render(): void {
    const { root, ctx } = this;
    if (root === null || ctx === null) return;
    while (root.firstChild !== null) root.removeChild(root.firstChild);
    root.appendChild(toDom(this.view(ctx)));
    for (const button of root.querySelectorAll<HTMLButtonElement>("button[data-hash]")) {
      button.addEventListener("click", () => void this.check(button.dataset.hash!));
    }
  }

  private async check(h: string): Promise<void> {
    this.hashes.set(h, "pending");
    this.render();
    try {
      this.hashes.set(h, { got: await hashPage(`b/${h}/sign.html`) });
    } catch (error) {
      this.hashes.set(h, { error: error instanceof Error ? error.message : String(error) });
    }
    this.render();
  }

  private view(ctx: PageContext): VNode {
    const r = this.releases;
    if (r.state === "loading") return el("p", { class: "muted" }, ...tx(ctx, "versionsLoading"));
    if (r.state === "error") return el("p", { class: "muted" }, ...tx(ctx, "versionsError", { error: plain(r.error) }));
    if (r.list.length === 0) return el("p", { class: "muted" }, ...tx(ctx, "versionsEmpty"));
    const date = new Intl.DateTimeFormat(document.documentElement.lang, { dateStyle: "medium" });
    const row = (release: Release): VNode => {
      const when = release.date === null || Number.isNaN(Date.parse(release.date)) ? ctx.t.unknown : date.format(new Date(release.date));
      const commit = typeof release.commit === "string" && /^[0-9a-f]{40}$/.test(release.commit) ? release.commit : null;
      const hash = this.hashes.get(release.H);
      const result =
        hash === undefined || hash === "pending"
          ? null
          : "error" in hash
            ? el("span", { class: "check-result fail" }, plain(hash.error))
            : hash.got === release.H
              ? el("span", { class: "check-result pass" }, ...tx(ctx, "hashHereOk"))
              : el("span", { class: "check-result fail" }, ...tx(ctx, "hashHereBad", { got: `\`${hash.got}\`` }));
      return el(
        "li",
        { class: `release${release.revoked ? " revoked" : ""}` },
        el("p", { class: "release-h" }, el("span", { class: "label" }, ...tx(ctx, "colVersion")), el("code", { class: "hash" }, release.H)),
        el(
          "dl",
          { class: "release-facts" },
          el("div", {}, el("dt", {}, ctx.t.colDate), el("dd", {}, when)),
          el("div", {}, el("dt", {}, ctx.t.colSource), el("dd", {}, commit === null ? ctx.t.unknown : el("code", { title: commit }, commit.slice(0, 12)), release.dirty === true ? el("span", { class: "muted" }, ` (${ctx.t.dirty})`) : null)),
          el("div", {}, el("dt", {}, ctx.t.colStatus), el("dd", {}, el("span", { class: release.revoked ? "status revoked" : "status valid" }, release.revoked ? ctx.t.statusRevoked : ctx.t.statusValid))),
        ),
        el(
          "p",
          { class: "release-actions" },
          el("a", { class: "button", href: `b/${release.H}/sign.html`, target: "_blank", rel: "noopener" }, ctx.t.openVersion),
          el("button", { type: "button", "data-hash": release.H, disabled: hash === "pending" }, ctx.t.hashHere),
          result,
        ),
      );
    };
    return el("ol", { class: "releases", reversed: true }, ...[...r.list].reverse().map(row));
  }
}

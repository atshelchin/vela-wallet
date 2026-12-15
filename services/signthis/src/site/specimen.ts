// The homepage's specimen: the demo's token transfer drawn as the slip a person signs, which the
// visitor may tamper with. Its recipe is the demo's own (src/requester/requests.ts) with the amount
// and the recipient the visitor chose; its fingerprint, and the amount in the token's units with
// its symbol (USDC on Base, from the table built into the page, TOKENS.md), are computed by
// src/core's analyse(), exactly as the signing page computes what it shows (SPEC §4). The visitor
// changes the signed integer; the figure follows. It signs nothing.
//
// The view is plain data (vnode.ts), the same with and without JavaScript; the browser part keeps
// the visitor's values across a change of language and updates the slip in place, so the amount
// field keeps its focus while the visitor types.

/// <reference lib="dom" />

import { analyse, type CallView, claimMismatches, formatUnits } from "../core/index.ts";
import { transferRecipe } from "../requester/requests.ts";
import { fill } from "./i18n/index.ts";
import { tx, type PageContext } from "./layout.ts";
import { el, toDom, type VNode } from "./vnode.ts";

interface Transfer {
  op: "call";
  function: string;
  args: [string, string];
}

/** The parts of the demo's recipe the slip shows: the token contract and the inner transfer(to, amount). */
function parts(recipe: Record<string, unknown>): { token: string; transfer: Transfer } {
  const callData = (recipe.message as { callData: { args: unknown[] } }).callData;
  return { token: callData.args[0] as string, transfer: callData.args[2] as Transfer };
}

const DEMO = parts(transferRecipe());

/** The slip as the demo sends it: what "put it back" returns to. */
export const SPECIMEN = {
  to: DEMO.transfer.args[0],
  amount: DEMO.transfer.args[1],
  token: DEMO.token,
  /** What the demo's requester says in its claims (never checked, never signed). */
  claim: "25 USDC",
} as const;

const UINT256 = 1n << 256n;
const ADDRESS = /^0x[0-9a-f]{40}$/;

/** A uint256 in decimal, without leading zeros, or null. */
export function normaliseAmount(text: string): string | null {
  const digits = text.trim();
  if (!/^[0-9]{1,78}$/.test(digits)) return null;
  const value = BigInt(digits);
  return value < UINT256 ? value.toString() : null;
}

/** The demo's transfer recipe with another amount and recipient. */
export function specimenRecipe(amount: string, to: string): Record<string, unknown> {
  const recipe = transferRecipe();
  parts(recipe).transfer.args = [to, amount];
  return recipe;
}

/** The fingerprint the signing page would show for the slip, or null when the slip is not a valid transfer. */
export function specimenFingerprint(amount: string, to: string): string | null {
  const value = normaliseAmount(amount);
  if (value === null || !ADDRESS.test(to)) return null;
  try {
    return analyse(specimenRecipe(value, to)).view.fingerprint;
  } catch {
    return null;
  }
}

/** The transfer the core decoded in a view, with the token it names. */
function knownTransfer(value: unknown): CallView | null {
  if (Array.isArray(value)) {
    for (const item of value) {
      const found = knownTransfer(item);
      if (found !== null) return found;
    }
    return null;
  }
  if (typeof value !== "object" || value === null) return null;
  const object = value as Record<string, unknown>;
  const decoded = object.decoded as CallView | undefined;
  if (decoded?.token !== undefined && decoded.function.text === "transfer(address,uint256)") return decoded;
  for (const member of Object.values(object)) {
    const found = knownTransfer(member);
    if (found !== null) return found;
  }
  return null;
}

/** The figure the signing page sets large: the amount in the token's units and its symbol, or null when the slip is not a valid transfer. */
export function specimenFigure(amount: string, to: string): { amount: string; symbol: string } | null {
  const value = normaliseAmount(amount);
  if (value === null || !ADDRESS.test(to)) return null;
  try {
    const call = knownTransfer(analyse(specimenRecipe(value, to)).view.root);
    return call === null ? null : { amount: formatUnits(value, call.token!.decimals), symbol: call.token!.symbol };
  } catch {
    return null;
  }
}

/** The token's symbol, as the core names it for the untouched slip. */
export const SPECIMEN_SYMBOL = specimenFigure(SPECIMEN.amount, SPECIMEN.to)!.symbol;

/** The fingerprint of the untouched slip, computed once. */
export const SPECIMEN_FINGERPRINT = specimenFingerprint(SPECIMEN.amount, SPECIMEN.to)!;

const HEX = "0123456789abcdef";

/** The address with one more character changed, at a position not changed yet (any, once all are). */
export function flipOne(to: string, random: (n: number) => number = (n) => crypto.getRandomValues(new Uint32Array(1))[0]! % n): string {
  const untouched: number[] = [];
  for (let i = 2; i < to.length; i++) if (to[i] === SPECIMEN.to[i]) untouched.push(i);
  const positions = untouched.length > 0 ? untouched : Array.from({ length: to.length - 2 }, (_, i) => i + 2);
  const at = positions[random(positions.length)]!;
  const others = HEX.replace(to[at]!, "");
  return to.slice(0, at) + others[random(others.length)]! + to.slice(at + 1);
}

export interface SlipState {
  /** The amount field as typed. */
  amount: string;
  to: string;
}

/** An address on one line, every character changed from the original marked. */
function address(value: string, original: string, id?: string): VNode {
  const out: VNode[] = [];
  let run = "";
  let marked = false;
  const flush = () => {
    if (run !== "") out.push(marked ? el("mark", {}, run) : run);
    run = "";
  };
  for (let i = 0; i < value.length; i++) {
    const changed = value[i] !== original[i];
    if (changed !== marked) {
      flush();
      marked = changed;
    }
    run += value[i];
  }
  flush();
  return el("code", { class: "slip-address", id }, ...out);
}

/** The stamp: the eight hex digits a person compares with their authenticator's screen. */
function stamp(ctx: PageContext, fingerprint: string | null): VNode {
  return el(
    "p",
    { class: fingerprint === null ? "stamp stamp-void" : "stamp", id: "slip-stamp" },
    el("span", { class: "stamp-label" }, ctx.t.slipFingerprint),
    el("code", { class: "stamp-digits" }, fingerprint ?? "········"),
  );
}

/** What changed, under the stamp: the original fingerprint struck out, and the way back. */
function was(ctx: PageContext, state: SlipState, interactive: boolean): VNode {
  const changed = state.amount !== SPECIMEN.amount || state.to !== SPECIMEN.to;
  return el(
    "p",
    { class: "slip-was", id: "slip-was", hidden: !changed },
    el("s", {}, ...tx(ctx, "slipWas", { fingerprint: `\`${SPECIMEN_FINGERPRINT}\`` })),
    " ",
    el("button", { type: "button", class: "link", "data-slip": "reset", disabled: !interactive }, ctx.t.slipReset),
  );
}

/** The amount in the token's units, set large: what the eye lands on, as on the signing page. */
function figure(state: SlipState): VNode {
  const known = specimenFigure(state.amount, state.to);
  return el(
    "output",
    { class: known === null ? "slip-figure slip-figure-void" : "slip-figure", id: "slip-figure", for: "slip-amount" },
    el("span", { class: "figure-num" }, known?.amount ?? "—"),
    // The space is set in the symbol's sans voice: a monospace space at this size is a wide gap.
    el("span", { class: "figure-symbol" }, ` ${known?.symbol ?? SPECIMEN_SYMBOL}`),
  );
}

/**
 * Whether what the demo's requester says plainly contradicts the slip, by the signing page's own
 * rule (core claimMismatches, SPEC §4.3): the visitor changed the amount. Never that it matches.
 */
export function specimenDiffers(state: SlipState): boolean {
  const known = specimenFigure(state.amount, state.to);
  if (known === null) return false;
  return claimMismatches([{ key: "amount", display: SPECIMEN.claim }], { amounts: [known], coin: null }).length > 0;
}

/** What the requester says, not checked; marked when it contradicts the slip. */
function claimLine(ctx: PageContext, state: SlipState): VNode {
  const differs = specimenDiffers(state);
  return el(
    "p",
    { class: differs ? "slip-claim differs" : "slip-claim", id: "slip-claim" },
    ...tx(ctx, "slipClaim", { claim: SPECIMEN.claim }),
    " ",
    el("span", { class: "unchecked" }, ctx.t.slipUnchecked),
    differs ? el("span", { class: "differs-tag" }, ctx.t.slipDiffers) : null,
  );
}

/** The slip. `interactive`: the controls work (drawn in the browser). */
export function slipView(ctx: PageContext, state: SlipState, interactive: boolean): VNode {
  const fingerprint = specimenFingerprint(state.amount, state.to);
  return el(
    "figure",
    { class: "slip", "aria-labelledby": "slip-label" },
    el("figcaption", { class: "slip-stub", id: "slip-label" }, ctx.t.slipLabel),
    el("p", { class: "slip-action" }, ctx.t.slipAction),
    el(
      "div",
      { class: "slip-amount" },
      el("label", { class: "slip-key", for: "slip-amount" }, ctx.t.slipAmount),
      figure(state),
      el(
        "div",
        { class: "amount-row" },
        el("button", { type: "button", class: "step", "data-slip": "less", "aria-label": ctx.t.slipLess, disabled: !interactive }, "−"),
        el("input", {
          id: "slip-amount",
          class: "amount-figure",
          type: "text",
          inputmode: "numeric",
          autocomplete: "off",
          spellcheck: "false",
          value: state.amount,
          "aria-describedby": "slip-unit",
          readonly: !interactive,
        }),
        el("button", { type: "button", class: "step", "data-slip": "more", "aria-label": ctx.t.slipMore, disabled: !interactive }, "+"),
      ),
      el("p", { class: "slip-unit", id: "slip-unit" }, ctx.t.slipUnit),
    ),
    el(
      "dl",
      { class: "slip-rows" },
      el(
        "div",
        {},
        el("dt", {}, ctx.t.slipTo),
        el("dd", {}, address(state.to, SPECIMEN.to, "slip-to"), el("button", { type: "button", class: "link", "data-slip": "flip", disabled: !interactive }, ctx.t.slipFlip)),
      ),
      el("div", {}, el("dt", {}, ctx.t.slipToken), el("dd", {}, el("span", { class: "slip-symbol" }, SPECIMEN_SYMBOL), address(SPECIMEN.token, SPECIMEN.token))),
    ),
    claimLine(ctx, state),
    el("div", { class: "slip-foot" }, stamp(ctx, fingerprint), was(ctx, state, interactive)),
    el("p", { class: "visually-hidden", id: "slip-live", "aria-live": "polite" }),
  );
}

/** The slip in the browser: keeps the visitor's values, recomputes the fingerprint on every change. */
export class Specimen {
  private state: SlipState = { amount: SPECIMEN.amount, to: SPECIMEN.to };
  private ctx: PageContext | null = null;
  private root: HTMLElement | null = null;
  private announceTimer: ReturnType<typeof setTimeout> | null = null;
  private lastFingerprint: string | null = SPECIMEN_FINGERPRINT;

  /** Draws the slip again with the visitor's values in place of `slip` (the one the page was drawn with), and wires it. */
  mount(slip: HTMLElement, ctx: PageContext): void {
    this.ctx = ctx;
    const fresh = toDom(slipView(ctx, this.state, true)) as HTMLElement;
    slip.replaceWith(fresh);
    this.root = fresh;
    const input = fresh.querySelector<HTMLInputElement>("#slip-amount")!;
    input.addEventListener("input", () => {
      this.state.amount = input.value;
      this.refresh(false);
    });
    for (const button of fresh.querySelectorAll<HTMLButtonElement>("button[data-slip]")) {
      button.addEventListener("click", () => this.act(button.dataset.slip!));
    }
  }

  private act(action: string): void {
    const amount = normaliseAmount(this.state.amount);
    if (action === "less" || action === "more") {
      const now = amount === null ? BigInt(SPECIMEN.amount) : BigInt(amount);
      const next = action === "more" ? now + 1n : now - 1n;
      if (next < 0n || next >= UINT256) return;
      this.state.amount = next.toString();
    } else if (action === "flip") {
      this.state.to = flipOne(this.state.to);
    } else if (action === "reset") {
      this.state = { amount: SPECIMEN.amount, to: SPECIMEN.to };
    }
    this.refresh(true);
    // "Put it back" hides itself: keep the focus on the slip.
    if (action === "reset") this.root?.querySelector<HTMLInputElement>("#slip-amount")?.focus();
  }

  /** Updates the slip in place. `setInput`: the amount field is rewritten (not while the visitor types in it). */
  private refresh(setInput: boolean): void {
    const { root, ctx } = this;
    if (root === null || ctx === null) return;
    if (setInput) root.querySelector<HTMLInputElement>("#slip-amount")!.value = this.state.amount;
    root.querySelector("#slip-to")!.replaceWith(toDom(address(this.state.to, SPECIMEN.to, "slip-to")));
    root.querySelector("#slip-figure")!.replaceWith(toDom(figure(this.state)));
    root.querySelector("#slip-claim")!.replaceWith(toDom(claimLine(ctx, this.state)));
    const fingerprint = specimenFingerprint(this.state.amount, this.state.to);
    const oldStamp = root.querySelector("#slip-stamp")!;
    const newStamp = toDom(stamp(ctx, fingerprint)) as HTMLElement;
    if (fingerprint !== this.lastFingerprint) newStamp.classList.add("stamp-new");
    oldStamp.replaceWith(newStamp);
    const changed = this.state.amount !== SPECIMEN.amount || this.state.to !== SPECIMEN.to;
    root.querySelector<HTMLElement>("#slip-was")!.hidden = !changed;
    if (fingerprint !== this.lastFingerprint) {
      this.lastFingerprint = fingerprint;
      this.announce(fingerprint === null ? ctx.t.slipInvalid : fill(ctx.t.slipAnnounce, { fingerprint: fingerprint.split("").join(" ") }));
    }
  }

  /** Tells a screen reader the new fingerprint, once the visitor pauses. */
  private announce(text: string): void {
    if (this.announceTimer !== null) clearTimeout(this.announceTimer);
    this.announceTimer = setTimeout(() => {
      const live = this.root?.querySelector("#slip-live");
      if (live) live.textContent = text;
    }, 500);
  }
}

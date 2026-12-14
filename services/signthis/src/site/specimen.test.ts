import { describe, expect, test } from "bun:test";
import { analyse } from "../core/index.ts";
import { transferRecipe } from "../requester/requests.ts";
import { TEXT } from "./i18n/index.ts";
import type { PageContext } from "./layout.ts";
import { flipOne, normaliseAmount, SPECIMEN, SPECIMEN_FINGERPRINT, specimenDiffers, specimenFigure, specimenFingerprint, specimenRecipe } from "./specimen.ts";
import { homeBody } from "./home.ts";
import { textOf, type VNode } from "./vnode.ts";

/** The first element with this id. */
function byId(node: VNode, id: string): VNode | null {
  if (typeof node === "string") return null;
  if (node.attrs.id === id) return node;
  for (const child of node.children) {
    const found = byId(child, id);
    if (found !== null) return found;
  }
  return null;
}

describe("the homepage's specimen", () => {
  test("its untouched recipe is the demo's transfer, byte for byte, and its fingerprint is analyse()'s", () => {
    expect(specimenRecipe(SPECIMEN.amount, SPECIMEN.to)).toEqual(transferRecipe());
    expect(SPECIMEN_FINGERPRINT).toBe(analyse(transferRecipe()).view.fingerprint);
    expect(SPECIMEN_FINGERPRINT).toMatch(/^[0-9a-f]{8}$/);
  });

  test("the slip shows the recipe's values and the fingerprint the signing page would show, in every language", () => {
    for (const [code, { strings }] of Object.entries(TEXT)) {
      const ctx = { t: strings, locale: code, root: "", mark: "mark.svg" } as PageContext;
      const body = homeBody(ctx, false);
      const find = (id: string) => body.map((n) => byId(n, id)).find((n) => n !== null)!;
      expect(textOf(find("slip-stamp"))).toEndWith(SPECIMEN_FINGERPRINT);
      expect(textOf(find("slip-to"))).toBe(SPECIMEN.to);
      expect((find("slip-amount") as { attrs: Record<string, string> }).attrs.value).toBe(SPECIMEN.amount);
      // The figure is the page's own fact: the signed integer in USDC's units (TOKENS.md), not the requester's claim.
      expect(textOf(find("slip-figure"))).toBe("25 USDC");
    }
  });

  test("a tampered slip's fingerprint is analyse()'s for the tampered recipe, and differs", () => {
    const cases: [string, string][] = [
      ["25000001", SPECIMEN.to],
      ["24999999", SPECIMEN.to],
      ["0", SPECIMEN.to],
      [SPECIMEN.amount, "0x2222222222222222222222222222222222222223"],
      ["1", flipOne(SPECIMEN.to, () => 0)],
    ];
    const seen = new Set([SPECIMEN_FINGERPRINT]);
    for (const [amount, to] of cases) {
      const fingerprint = specimenFingerprint(amount, to);
      expect(fingerprint).toBe(analyse(specimenRecipe(amount, to)).view.fingerprint);
      expect(seen.has(fingerprint!)).toBe(false);
      seen.add(fingerprint!);
    }
  });

  test("the figure follows the signed integer in the token's units, exactly", () => {
    expect(specimenFigure(SPECIMEN.amount, SPECIMEN.to)).toEqual({ amount: "25", symbol: "USDC" });
    expect(specimenFigure("25000001", SPECIMEN.to)).toEqual({ amount: "25.000001", symbol: "USDC" });
    expect(specimenFigure("0", SPECIMEN.to)).toEqual({ amount: "0", symbol: "USDC" });
    expect(specimenFigure("1", flipOne(SPECIMEN.to, () => 0))).toEqual({ amount: "0.000001", symbol: "USDC" });
    expect(specimenFigure(((1n << 256n) - 1n).toString(), SPECIMEN.to)?.amount).toBe("115792089237316195423570985008687907853269984665640564039457584007913129.639935");
    expect(specimenFigure("1.5", SPECIMEN.to)).toBeNull();
  });

  test("the requester's claim is said to differ, by the signing page's rule, only when the amount no longer is 25 USDC", () => {
    expect(specimenDiffers({ amount: SPECIMEN.amount, to: SPECIMEN.to })).toBe(false);
    expect(specimenDiffers({ amount: "25000000", to: flipOne(SPECIMEN.to, () => 0) })).toBe(false);
    for (const amount of ["25000001", "24999999", "2500000", "0", "250000000"]) expect(`${amount}: ${specimenDiffers({ amount, to: SPECIMEN.to })}`).toBe(`${amount}: true`);
    // No slip, no comparison.
    expect(specimenDiffers({ amount: "1.5", to: SPECIMEN.to })).toBe(false);
  });

  test("an amount that is not a uint256, or a bad address, has no fingerprint", () => {
    for (const amount of ["", "-1", "1.5", "25 USDC", "0x10", (1n << 256n).toString()]) expect(specimenFingerprint(amount, SPECIMEN.to)).toBeNull();
    expect(specimenFingerprint(SPECIMEN.amount, "0x2222")).toBeNull();
    expect(normaliseAmount("00025")).toBe("25");
    expect(normaliseAmount(((1n << 256n) - 1n).toString())).toBe(((1n << 256n) - 1n).toString());
  });

  test("flipOne changes exactly one character not changed yet, to another hex digit", () => {
    let to: string = SPECIMEN.to;
    for (let n = 1; n <= 45; n++) {
      const next = flipOne(to, (k) => (n * 7) % k);
      const diff = [...next].filter((c, i) => c !== to[i]).length;
      expect(diff).toBe(1);
      expect(next).toMatch(/^0x[0-9a-f]{40}$/);
      to = next;
    }
  });
});

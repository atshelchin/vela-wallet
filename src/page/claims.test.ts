// What the page compares the requester's claims with (reading.ts signedTokens), and what it then
// finds (core claimMismatches), on real requests: SPEC §4.3.

import { describe, expect, test } from "bun:test";
import { analyse, claimMismatches, prepare, type RecipeView, utf8Encode } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { samples } from "../../dev/samples.ts";
import { DICTS } from "./i18n.ts";
import { readingOf, signedTokens } from "./reading.ts";

const vectors = [...(recipes as { name: string; recipe: unknown }[]), ...(policy as { name: string; recipe: unknown }[])];
const view = (name: string): RecipeView => analyse(vectors.find((v) => v.name === name)!.recipe).view;
const signed = (v: RecipeView) => signedTokens(readingOf(v));

const USDC = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
const BOB = "0x2222222222222222222222222222222222222222";
const CAROL = "0x3333333333333333333333333333333333333333";
const MULTISEND = "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526";
const MAX_UINT256 = ((1n << 256n) - 1n).toString();
const call = (fn: string, args: unknown[]) => ({ op: "call", function: fn, args });
const exec = (to: string, value: string, data: unknown, operation = "0") => call("executeUserOp(address,uint256,bytes,uint8)", [to, value, data, operation]);
const entry = (to: string, value: string, data: unknown) => [
  { type: "uint8", value: "0" },
  { type: "address", value: to },
  { type: "uint256", value },
  { type: "bytes", value: data, lengthPrefix: "uint256" },
];
const batch = (...entries: unknown[][]) => exec(MULTISEND, "0", call("multiSend(bytes)", [{ op: "packed", items: entries.flat() }]), "1");
/** The Vela SafeOp of vela/safeop-erc20-send (Base) with another callData. */
const safeOp = (callData: unknown, chainId?: number): RecipeView => {
  const r = structuredClone(vectors.find((v) => v.name === "vela/safeop-erc20-send")!.recipe) as { domain: Record<string, unknown>; message: Record<string, unknown> };
  r.message.callData = callData;
  if (chainId !== undefined) r.domain.chainId = chainId;
  return analyse(r).view;
};
const FEE = "0.000006833148";

describe("what the request moves, in the table's units", () => {
  test("a transfer of 25 USDC on Base: the amount, the coin and its highest fee", () => {
    expect(signed(view("vela/safeop-erc20-send"))).toEqual({ amounts: [{ symbol: "USDC", amount: "25" }], coin: { symbol: "ETH", fee: FEE } });
  });

  test("a batch of an approve, a transfer and a coin sent, in order", () => {
    const v = safeOp(batch(entry(USDC, "0", call("approve(address,uint256)", [CAROL, "50000000"])), entry(USDC, "0", call("transfer(address,uint256)", [BOB, "25000000"])), entry(CAROL, "1000000000000000", "0x")));
    expect(signed(v)).toEqual({
      amounts: [
        { symbol: "USDC", amount: "50" },
        { symbol: "USDC", amount: "25" },
        { symbol: "ETH", amount: "0.001" },
      ],
      coin: { symbol: "ETH", fee: FEE },
    });
  });

  test("an unlimited approval: no amount", () => {
    expect(signed(safeOp(exec(USDC, "0", call("approve(address,uint256)", [CAROL, MAX_UINT256]))))?.amounts).toEqual([{ symbol: "USDC", amount: null }]);
  });

  test("transferFrom, and the coin sent alone", () => {
    expect(signed(safeOp(exec(USDC, "0", call("transferFrom(address,address,uint256)", [CAROL, BOB, "12000000"]))))?.amounts).toEqual([{ symbol: "USDC", amount: "12" }]);
    expect(signed(safeOp(exec(BOB, "1000000000000000", "0x")))?.amounts).toEqual([{ symbol: "ETH", amount: "0.001" }]);
  });

  test("USD₮0 on Arbitrum", () => {
    expect(signed(safeOp(exec("0xfd086bc7cd5c481dcc9c85ebe478a1c0b69fcbb9", "0", call("transfer(address,uint256)", [BOB, "12500000"])), 42161))).toEqual({
      amounts: [{ symbol: "USD₮0", amount: "12.5" }],
      coin: { symbol: "ETH", fee: FEE },
    });
  });

  test.each<[string, RecipeView]>([
    ["a token the page does not know", safeOp(exec("0x4444444444444444444444444444444444444444", "0", call("transfer(address,uint256)", [BOB, "1"])))],
    ["a known token's address on a chain where the page does not know it", safeOp(exec(USDC, "0", call("transfer(address,uint256)", [BOB, "1"])), 1)],
    ["a function the page does not know", safeOp(exec(CAROL, "0", call("deposit(address,uint256)", [BOB, "1000"])))],
    ["a token call with a coin sent too", safeOp(exec(USDC, "1", call("transfer(address,uint256)", [BOB, "1"])))],
    ["a batch with a call the page cannot read beside a transfer", view("vela/safeop-batch-multisend-with-fee-leg")],
    ["a dangerous call", view("policy/three-ways/dangerous-addOwnerWithThreshold/call-steps")],
    ["an account created first, with its setup", view("vela/safeop-undeployed-with-initcode")],
    ["a transfer of a token the page does not know on Gnosis, executed by another account", view("vela/safeop-multisig-execute")],
    ["a message", view("vela/safemessage-personal-sign")],
    ["typed data", view("eip712/spec-mail-example")],
    ["a text", view("text/vela-signin")],
  ])("nothing, when the request does more than move known tokens: %s", (_, v) => {
    expect(signed(v)).toBeNull();
  });

  test("every vector the core accepts can be compared, and none throws", () => {
    for (const v of vectors) {
      let analysis;
      try {
        analysis = analyse(v.recipe);
      } catch {
        continue;
      }
      expect(() => signed(analysis.view)).not.toThrow();
    }
  });
});

describe("the harness samples", () => {
  const all = samples({ rpId: "localhost", credentials: [], random16: () => new Uint8Array(16) });
  const found = (key: string) => {
    const sample = all.find((s) => s.key === key)!;
    const p = prepare(utf8Encode(JSON.stringify(sample.request)), "localhost");
    const tokens = signedTokens(readingOf(p.view));
    return tokens === null ? null : claimMismatches(p.claims, tokens).map((m) => `${m.kind} ${m.key}=${m.words}`);
  };

  test("the transfer as the demo sends it: no difference", () => {
    expect(found("transfer")).toEqual([]);
  });

  test("claims that name another token", () => {
    expect(found("claims-token")).toEqual(["symbol token=USDT", "symbol amount=25 USDT"]);
  });

  test("claims that give another amount", () => {
    expect(found("claims-amount")).toEqual(["amount amount=2.5 USDC"]);
  });

  test("claims in a variant spelling: no difference", () => {
    expect(found("claims-variant")).toEqual([]);
  });

  test("samples that move other things are not compared", () => {
    for (const key of ["batch", "unknown-token", "unknown-function", "dangerous", "personal-sign", "signin", "coinbase-transfer"]) expect(`${key}: ${found(key)}`).toBe(`${key}: null`);
  });
});

describe("the words", () => {
  test("every language states both, and asks for the acknowledgement", () => {
    for (const [code, t] of Object.entries(DICTS)) {
      expect(`${code}: ${t.claimDiffers.includes("{said}") && t.claimDiffers.includes("{signed}")}`).toBe(`${code}: true`);
      expect(`${code}: ${t.claimDiffersTitle.length > 0 && t.ackClaimDiffers.length > 0}`).toBe(`${code}: true`);
      // It never says that a claim is true: only that two things differ.
      expect(t.claimDiffers.indexOf("{said}")).toBeLessThan(t.claimDiffers.indexOf("{signed}"));
    }
  });
});

import { describe, expect, test } from "bun:test";
import { analyse, type RecipeView } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { pickStrings } from "./i18n.ts";
import { allLines, callValues, type Eip712Step, fill, functionName, type Line, maxFee, plainTime, readingOf, treeIsSubstance, unreadCalls } from "./reading.ts";
import { countValues } from "./view-model.ts";

const vectors = [...(recipes as { name: string; recipe: unknown }[]), ...(policy as { name: string; recipe: unknown }[])];
const view = (name: string): RecipeView => analyse(vectors.find((v) => v.name === name)!.recipe).view;
const accepted = vectors.flatMap((v) => {
  try {
    return [{ name: v.name, view: analyse(v.recipe).view }];
  } catch {
    return [];
  }
});

const kinds = (lines: Line[]) => lines.map((line) => (line.kind === "call" ? `call ${functionName(line.call)}` : line.kind));

describe("the substance behind the wrappers", () => {
  test("an ERC-20 transfer in a SafeOp: one line, the fee, the expiry", () => {
    const r = readingOf(view("vela/safeop-erc20-send"));
    expect(r.wrappers).toEqual([{ kind: "SafeOp", account: "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", chainId: "8453" }]);
    expect(r.substance.kind).toBe("actions");
    if (r.substance.kind !== "actions") return;
    expect(r.substance.lines).toHaveLength(1);
    const line = r.substance.lines[0]!;
    expect(line.kind).toBe("call");
    if (line.kind !== "call") return;
    expect(line.to).toBe("0x833589fcd6edb6e08f4c7c32d4f71b54bda02913");
    expect(callValues(line)).toMatchObject({ to: "0x2222222222222222222222222222222222222222", amount: "25000000", token: "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913" });
    // (412195 + 96000 + 61234) × 12000000
    expect(r.fee).toEqual({ wei: "6833148000000", paymaster: false });
    // validAfter is 0: not shown.
    expect(r.expiry).toEqual({ after: null, until: "2027-01-15T08:30:00Z" });
    expect(r.deploys).toBeNull();
  });

  test("a batch: numbered entries, each its innermost call; a call the page cannot read is counted", () => {
    const r = readingOf(view("vela/safeop-batch-multisend-with-fee-leg"));
    if (r.substance.kind !== "actions") throw new Error("not actions");
    const batch = r.substance.lines[0]!;
    expect(batch.kind).toBe("batch");
    if (batch.kind !== "batch") return;
    expect(batch.delegate).toBe(true);
    expect(batch.to).toBe("0x38869bf66a61cf6bdb996a6ae40d5853fd43b526");
    expect(kinds(batch.entries)).toEqual(["call approve", "unread", "send", "call transfer"]);
    expect(batch.entries[1]).toMatchObject({ kind: "unread", to: "0x3333333333333333333333333333333333333333", bytes: 68, opaque: false });
    expect(batch.entries[2]).toEqual({ kind: "send", to: "0x2222222222222222222222222222222222222222", value: "1000000000000000" });
    expect(unreadCalls(r.substance.lines)).toBe(1);
  });

  test("unreadable calldata written as a literal carries the core's opaque mark, and is not counted twice", () => {
    const v = view("policy/opaque/safeop-unrecognised-calldata-literal-36-bytes");
    const r = readingOf(v);
    if (r.substance.kind !== "actions") throw new Error("not actions");
    expect(r.substance.lines[0]).toMatchObject({ kind: "unread", bytes: 36, opaque: true });
    expect(unreadCalls(r.substance.lines)).toBe(0);
    expect(v.opaque).toBe(1);
  });

  test("a dangerous call is a dangerous line", () => {
    const r = readingOf(view("policy/three-ways/dangerous-addOwnerWithThreshold/call-steps"));
    if (r.substance.kind !== "actions") throw new Error("not actions");
    const line = r.substance.lines[0]!;
    expect(line.kind === "call" && line.call.dangerous === true).toBe(true);
  });

  test("another account's execTransaction: that account executes the inner call", () => {
    const r = readingOf(view("vela/safeop-multisig-execute"));
    if (r.substance.kind !== "actions") throw new Error("not actions");
    const line = r.substance.lines[0]!;
    expect(line.kind).toBe("account");
    if (line.kind !== "account") return;
    expect(line.to).toBe("0x5555555555555555555555555555555555555555");
    expect(kinds([line.inner])).toEqual(["call transfer"]);
    expect(line.extra.map((f) => f.name?.text)).toEqual(["safeTxGas", "baseGas", "gasPrice", "gasToken", "refundReceiver", "signatures"]);
  });

  test("an undeployed account: the SafeOp also deploys it", () => {
    expect(readingOf(view("vela/safeop-undeployed-with-initcode")).deploys).toMatchObject({ opaque: true });
  });

  test("a multisig approval: SafeMessage, then the SafeTx inside, then its execution", () => {
    const r = readingOf(view("vela/multisig-member-approval"));
    expect(r.wrappers.map((w) => `${w.kind} ${w.account}`)).toEqual([
      "SafeMessage 0x4444444444444444444444444444444444444444",
      "SafeTx 0x5555555555555555555555555555555555555555",
    ]);
    if (r.substance.kind !== "actions") throw new Error("not actions");
    expect(kinds(r.substance.lines)).toEqual(["call transfer"]);
    expect(r.substance.refund).toBeNull();
    expect(r.fee).toBeNull();
  });

  test("a SafeMessage over personal_sign: the text", () => {
    const r = readingOf(view("vela/safemessage-personal-sign"));
    expect(r.wrappers.map((w) => w.kind)).toEqual(["SafeMessage"]);
    expect(r.substance.kind).toBe("message");
    if (r.substance.kind !== "message") return;
    expect(r.substance.value).toMatchObject({ kind: "leaf", text: true, display: "Hello" });
  });

  test("a SafeMessage over typed data: the typed data", () => {
    const r = readingOf(view("vela/safemessage-eth_signTypedData_v4-permit"));
    expect(r.substance.kind).toBe("typed");
    if (r.substance.kind !== "typed") return;
    expect(r.substance.step.primaryType).toEqual({ text: "Permit", source: "signed" });
  });

  test("a SafeMessage over a literal: that value; the tree is not the substance", () => {
    const v = view("policy/opaque/safemessage-abi-bytes32-literal");
    const r = readingOf(v);
    expect(r.substance).toMatchObject({ kind: "values", value: { kind: "leaf", opaque: true } });
    expect(treeIsSubstance(v, r)).toBe(false);
  });

  test("nothing recognised: the tree is the substance", () => {
    const v = view("vela/registry-member-proof");
    const r = readingOf(v);
    expect(r.wrappers).toEqual([]);
    expect(treeIsSubstance(v, r)).toBe(true);
  });

  test("a text challenge and plain typed data", () => {
    expect(readingOf(view("text/vela-signin")).substance).toEqual({ kind: "text", text: "vela-signin-1700000000000-0123456789abcdef" });
    expect(readingOf(view("eip712/spec-mail-example")).substance.kind).toBe("typed");
  });

  test("every accepted vector can be read; every recognised call has words in both languages", () => {
    const en = pickStrings("en");
    const zh = pickStrings("zh");
    for (const { name, view: v } of accepted) {
      const r = readingOf(v);
      if (r.substance.kind !== "actions") continue;
      const lines = allLines(r.substance.lines);
      // Every dangerous finding shows as a dangerous line on the first screen.
      expect(`${name}: ${lines.filter((l) => l.kind === "call" && l.call.dangerous === true).length}`).toBe(`${name}: ${v.findings.length}`);
      for (const line of lines) {
        if (line.kind !== "call" || line.call.function.source !== "page") continue;
        for (const s of [en, zh]) {
          const template = s.calls[functionName(line.call)];
          expect(`${name}: ${functionName(line.call)} ${template === undefined ? "no words" : "ok"}`).toBe(`${name}: ${functionName(line.call)} ok`);
          expect(() => fill(template!, { token: "x", account: "x", ...callValues(line) })).not.toThrow();
        }
      }
    }
  });

  test("the opaque count of All values is the core's", () => {
    for (const { view: v } of accepted) {
      expect(countValues(v.root).opaque).toBe(v.opaque);
    }
  });
});

describe("the SafeOp fee", () => {
  const base = view("vela/safeop-erc20-send");
  const withValues = (values: Record<string, string>, paymasterBytes = 0): Eip712Step => {
    const root = structuredClone(base.root) as Eip712Step;
    for (const item of root.message.items) {
      const name = item.name!.text;
      if (item.value.kind !== "leaf") continue;
      if (values[name] !== undefined) item.value.display = values[name]!;
      if (name === "paymasterAndData") {
        item.value.bytes = paymasterBytes;
        item.value.display = `0x${"ab".repeat(paymasterBytes)}`;
      }
    }
    return root;
  };

  test("exact with bigint at the top of uint128", () => {
    const max = (2n ** 128n - 1n).toString();
    const fee = maxFee(withValues({ verificationGasLimit: max, callGasLimit: max, preVerificationGas: "1", maxFeePerGas: max }));
    expect(fee?.wei).toBe(((2n ** 128n - 1n) * 2n + 1n) * (2n ** 128n - 1n) + "");
  });

  test("a named paymaster is said, nothing more", () => {
    expect(maxFee(withValues({}, 52))).toEqual({ wei: "6833148000000", paymaster: true });
  });

  test("a missing gas value gives no fee", () => {
    const root = withValues({});
    root.message.items = root.message.items.filter((item) => item.name?.text !== "callGasLimit");
    expect(maxFee(root)).toBeNull();
  });
});

describe("plain words", () => {
  test("fill puts values in their places and refuses a gap", () => {
    expect(fill("Send {value} wei to {to}", { value: "5", to: "0xab" })).toEqual([{ text: "Send " }, { value: "5" }, { text: " wei to " }, { value: "0xab" }]);
    expect(fill("{a}{b}", { a: "1", b: "2" })).toEqual([{ value: "1" }, { value: "2" }]);
    expect(() => fill("to {to}", {})).toThrow();
  });

  test("every template of both languages has the same placeholders", () => {
    const en = pickStrings("en");
    const zh = pickStrings("zh");
    const holes = (t: string) => [...t.matchAll(/\{([a-zA-Z]+)\}/g)].map((m) => m[1]).sort();
    for (const key of Object.keys(en.calls)) {
      expect(`${key} ${holes(zh.calls[key]!)}`).toBe(`${key} ${holes(en.calls[key]!)}`);
    }
    for (const key of ["otherCall", "send", "unread", "unreadNoTarget", "withValue", "batchDelegate", "batchCall", "accountExecutes", "refund"] as const) {
      expect(`${key} ${holes(zh[key])}`).toBe(`${key} ${holes(en[key])}`);
    }
  });

  test("UTC times read plainly", () => {
    expect(plainTime("2027-01-15T08:30:00Z")).toBe("2027-01-15 08:30 UTC");
    expect(plainTime("1970-01-01T00:00:01Z")).toBe("1970-01-01 00:00:01 UTC");
    expect(plainTime("8921556-12-07T10:44:15Z")).toBe("8921556-12-07 10:44:15 UTC");
  });
});

import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse, type RecipeView } from "../core/index.ts";
import policy from "../../vectors/policy.json" with { type: "json" };
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { allLines, callValues, type Eip712Step, fill, functionName, hexGroups, type Line, maxFee, plainTime, readingOf, shownLines, treeIsSubstance, unreadCalls } from "./reading.ts";
import { countValues, needsAcknowledgement } from "./view-model.ts";

/** The round-2 vectors, when present (vectors/ is written apart from this code). */
const optional = (file: string): { name: string; recipe: unknown }[] => {
  const path = join(import.meta.dir, "..", "..", "vectors", file);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : [];
};
const vectors = [...(recipes as { name: string; recipe: unknown }[]), ...(policy as { name: string; recipe: unknown }[]), ...optional("policy2.json"), ...optional("accounts.json")];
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
    expect(r.wrappers).toEqual([
      { kind: "SafeOp", account: "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe", chainId: "8453", network: { name: "Base", coin: { symbol: "ETH", decimals: 18 } } },
    ]);
    expect(r.coin).toEqual({ symbol: "ETH", decimals: 18 });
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

  test("an undeployed account: the SafeOp creates it first, and the page reads who controls it", () => {
    const v = view("vela/safeop-undeployed-with-initcode");
    const r = readingOf(v);
    expect(r.deploys).toBeNull();
    expect(r.creation).toMatchObject({
      factory: "0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67",
      singleton: "0x29fcb43b46531bca003ddc8fcb67ffe91900c762",
      owners: ["0x94a4f6affbd8975951142c3999aeab7ecee555c2"],
      threshold: "1",
      fallbackHandler: "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226",
      payment: null,
    });
    // setup delegatecalls MultiSend, whose two entries are the setup calls the page reads (SPEC §5):
    // delegatecalls to SafeModuleSetup and SafeWebAuthnSharedSigner, with the values it knows.
    const setup = r.creation!.setup!;
    expect(setup).toMatchObject({ kind: "batch", delegate: true, to: "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526" });
    if (setup.kind !== "batch") return;
    expect(setup.entries.map((e) => (e.kind === "call" ? [e.to, functionName(e.call), e.delegate, e.call.dangerous] : [e.kind]))).toEqual([
      ["0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47", "enableModules", true, undefined],
      ["0x94a4f6affbd8975951142c3999aeab7ecee555c2", "configure", true, undefined],
    ]);
    expect(v.findings.map((f) => f.kind)).toEqual(["creation"]);
    expect(v.opaque).toBe(0);
    expect(unreadCalls(shownLines(r))).toBe(0);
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

  test("every accepted vector can be read; every dangerous finding is a dangerous line", () => {
    for (const { name, view: v } of accepted) {
      const r = readingOf(v);
      if (r.substance.kind !== "actions") continue;
      const lines = allLines(shownLines(r));
      const dangerous = v.findings.filter((f) => f.kind === "dangerous").length;
      expect(`${name}: ${lines.filter((l) => l.kind === "call" && l.call.dangerous === true).length}`).toBe(`${name}: ${dangerous}`);
      expect(`${name}: ${r.creation !== null}`).toBe(`${name}: ${v.findings.some((f) => f.kind === "creation")}`);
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
    expect(fill("Send {value} wei to {to}", { value: "5", to: "0xab" })).toEqual([
      { text: "Send " },
      { value: "5", slot: "value" },
      { text: " wei to " },
      { value: "0xab", slot: "to" },
    ]);
    expect(fill("{a}{b}", { a: "1", b: "2" })).toEqual([{ value: "1", slot: "a" }, { value: "2", slot: "b" }]);
    expect(() => fill("to {to}", {})).toThrow();
  });

  test("an address is set in groups of four, nothing left out", () => {
    const address = "0x833589fcd6edb6e08f4c7c32d4f71b54bda02913";
    const groups = hexGroups(address);
    expect(groups).toEqual(["0x8335", "89fc", "d6ed", "b6e0", "8f4c", "7c32", "d4f7", "1b54", "bda0", "2913"]);
    expect(groups.join("")).toBe(address);
    const hash = `0x${"ab".repeat(32)}`;
    expect(hexGroups(hash).join("")).toBe(hash);
    expect(hexGroups(hash)).toHaveLength(16);
    // Short hex, decimals and odd lengths are left as they are; an odd tail is its own short group.
    expect(hexGroups("0xabcd")).toEqual(["0xabcd"]);
    expect(hexGroups("25000000")).toEqual(["25000000"]);
    expect(hexGroups("0x1234567890abc").join("")).toBe("0x1234567890abc");
  });

  test("UTC times read plainly", () => {
    expect(plainTime("2027-01-15T08:30:00Z")).toBe("2027-01-15 08:30 UTC");
    expect(plainTime("1970-01-01T00:00:01Z")).toBe("1970-01-01 00:00:01 UTC");
    expect(plainTime("8921556-12-07T10:44:15Z")).toBe("8921556-12-07 10:44:15 UTC");
  });
});

describe("other accounts, and calls found inside a hash", () => {
  const ACCOUNT = "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe";
  const TOKEN = "0xe91d153e0b41518a2ce8dd3d7944fa863463a97d";
  const BOB = "0x2222222222222222222222222222222222222222";
  const CAROL = "0x3333333333333333333333333333333333333333";
  const MULTI_SEND = "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526";
  const transfer = (amount: string) => ({ op: "call", function: "transfer(address,uint256)", args: [BOB, amount] });
  const keccak = (data: unknown) => ({ op: "keccak256", data });
  /** A v0.6 userOpHash around `callData`, as the account vectors write it. */
  const userOp = (callData: unknown) =>
    keccak({
      op: "abi",
      items: [
        { type: "bytes32", value: keccak({ op: "abi", items: [{ type: "address", value: ACCOUNT, name: "sender" }, { type: "uint256", value: "1", name: "nonce" }, { type: "bytes32", value: keccak(callData), name: "callData" }] }), name: "userOp" },
        { type: "address", value: "0x5ff137d4b0fdcd49dca30c7cf57e578a026d2789", name: "entryPoint" },
        { type: "uint256", value: "100", name: "chainId" },
      ],
    });
  const kernel = (mode: string, items: unknown[]) => ({ op: "call", function: "execute(bytes32,bytes)", args: [mode, { op: "packed", items }] });
  const read = (recipe: unknown) => {
    const v = analyse(recipe).view;
    return { v, r: readingOf(v) };
  };

  test("a Coinbase Smart Wallet execute inside a userOpHash: the inner call is the line", () => {
    const { v, r } = read(userOp({ op: "call", function: "execute(address,uint256,bytes)", args: [TOKEN, "0", transfer("7")] }));
    expect(r.substance).toMatchObject({ kind: "actions", found: true });
    if (r.substance.kind !== "actions") return;
    expect(kinds(r.substance.lines)).toEqual(["call transfer"]);
    expect(r.substance.lines[0]).toMatchObject({ to: TOKEN });
    expect(treeIsSubstance(v, r)).toBe(false);
    expect(r.fee).toBeNull();
    expect(r.expiry).toBeNull();
  });

  test("executeBatch: the account's own batch, each call a line", () => {
    const { r } = read(userOp({ op: "call", function: "executeBatch((address,uint256,bytes)[])", args: [[[TOKEN, "0", transfer("1")], [CAROL, "5", "0x"]]] }));
    if (r.substance.kind !== "actions") throw new Error("not actions");
    const batch = r.substance.lines[0]!;
    expect(batch).toMatchObject({ kind: "batch", own: true, delegate: false });
    if (batch.kind !== "batch") return;
    expect(kinds(batch.entries)).toEqual(["call transfer", "send"]);
  });

  test("Kernel: a single call, and a delegatecall to MultiSend shown as the Safe batch is", () => {
    const kernelSingle = read(userOp(kernel(`0x${"00".repeat(32)}`, [{ type: "address", value: TOKEN }, { type: "uint256", value: "0" }, { type: "bytes", value: transfer("3") }])));
    const single = kernelSingle.r;
    if (single.substance.kind !== "actions") throw new Error("not actions");
    expect(kinds(single.substance.lines)).toEqual(["call transfer"]);
    // Its mode word is read in full: nothing to acknowledge.
    expect(needsAcknowledgement(kernelSingle.v) || unreadCalls(shownLines(single)) > 0).toBe(false);
    const ms = { op: "call", function: "multiSend(bytes)", args: [{ op: "packed", items: [{ type: "uint8", value: "0" }, { type: "address", value: TOKEN }, { type: "uint256", value: "0" }, { type: "bytes", value: transfer("4"), lengthPrefix: "uint256" }] }] };
    const delegated = read(userOp(kernel(`0xff${"00".repeat(31)}`, [{ type: "address", value: MULTI_SEND }, { type: "bytes", value: ms }]))).r;
    if (delegated.substance.kind !== "actions") throw new Error("not actions");
    expect(delegated.substance.lines[0]).toMatchObject({ kind: "batch", delegate: true, to: MULTI_SEND });
  });

  test("an ERC-7579 call type the page does not read is a call it cannot read, and is counted", () => {
    const { r } = read(userOp(kernel(`0xfe${"00".repeat(31)}`, [{ type: "address", value: TOKEN }, { type: "bytes", value: transfer("3") }])));
    if (r.substance.kind !== "actions") throw new Error("not actions");
    expect(r.substance.lines).toMatchObject([{ kind: "unread", to: null, value: null, bytes: 196, opaque: false }]);
    // The call as the request wrote it, so the first screen can name its function.
    const line = r.substance.lines[0]!;
    expect(line.kind === "unread" && line.written?.function).toEqual({ text: "execute(bytes32,bytes)", source: "page" });
    expect(unreadCalls(r.substance.lines)).toBe(1);
  });

  test("a dangerous call inside a hash is a line too", () => {
    const addOwner = { op: "call", function: "addOwnerAddress(address)", args: [CAROL] };
    const { v, r } = read(userOp({ op: "call", function: "executeWithoutChainIdValidation(bytes[])", args: [[addOwner]] }));
    if (r.substance.kind !== "actions") throw new Error("not actions");
    expect(r.substance.lines.map((l) => l.kind === "call" && l.call.dangerous)).toEqual([true]);
    expect(v.findings.map((f) => f.kind)).toEqual(["dangerous"]);
  });

  test("a Daimo-style packed challenge: the calls inside the userOpHash it holds", () => {
    const { v, r } = read({ op: "packed", items: [{ type: "uint48", value: "1800001800", name: "validUntil" }, { type: "bytes32", value: userOp({ op: "call", function: "executeBatch((address,uint256,bytes)[])", args: [[[TOKEN, "0", transfer("1")]]] }), name: "userOpHash" }] });
    expect(v.root.bytes).toBe(38);
    if (r.substance.kind !== "actions") throw new Error("not actions");
    expect(r.substance.lines[0]).toMatchObject({ kind: "batch", own: true });
  });

  test("nothing found: the tree is still the substance", () => {
    const { v, r } = read(userOp({ op: "call", function: "deposit(uint256)", args: ["1"] }));
    expect(r.substance.kind).toBe("values");
    expect(treeIsSubstance(v, r)).toBe(true);
  });
});

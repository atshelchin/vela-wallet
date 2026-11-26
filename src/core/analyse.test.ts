import { describe, expect, test } from "bun:test";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { analyse } from "./analyse.ts";
import { bytesToHex } from "./bytes.ts";
import { RecipeError } from "./errors.ts";
import { evaluate } from "./evaluate.ts";
import type { CallView, FieldView, LeafView, ListView, StepView, ValueView } from "./view-types.ts";

const MULTI_SEND = "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526";
const TOKEN = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const ACCOUNT = "0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe";
const BOB = "0x2222222222222222222222222222222222222222";
const CAROL = "0x3333333333333333333333333333333333333333";
const ZERO = "0x0000000000000000000000000000000000000000";
const TRANSFER_HEX =
  "0xa9059cbb0000000000000000000000002222222222222222222222222222222222222222000000000000000000000000000000000000000000000000000000003b9aca00";

function refusal(recipe: unknown): string {
  try {
    analyse(recipe);
  } catch (error) {
    expect(error).toBeInstanceOf(RecipeError);
    expect((error as RecipeError).code).toBe("refused");
    return (error as RecipeError).reason;
  }
  throw new Error("expected a refusal");
}

const transfer = (to = BOB, amount = "1000000000") => ({ op: "call", function: "transfer(address,uint256)", args: [to, amount] });
const executeUserOp = (to: string, data: unknown, operation: string) => ({
  op: "call",
  function: "executeUserOp(address,uint256,bytes,uint8)",
  args: [to, "0", data, operation],
});
const multiSend = (entries: { op: string; to: string; data: unknown }[]) => ({
  op: "call",
  function: "multiSend(bytes)",
  args: [
    {
      op: "packed",
      items: entries.flatMap((e) => [
        { type: "uint8", value: e.op },
        { type: "address", value: e.to },
        { type: "uint256", value: "0" },
        { type: "bytes", value: e.data, lengthPrefix: "uint256" },
      ]),
    },
  ],
});

const SAFE_OP_FIELDS = [
  ["safe", "address"], ["nonce", "uint256"], ["initCode", "bytes"], ["callData", "bytes"],
  ["verificationGasLimit", "uint128"], ["callGasLimit", "uint128"], ["preVerificationGas", "uint256"],
  ["maxPriorityFeePerGas", "uint128"], ["maxFeePerGas", "uint128"], ["paymasterAndData", "bytes"],
  ["validAfter", "uint48"], ["validUntil", "uint48"], ["entryPoint", "address"],
].map(([name, type]) => ({ name, type }));

function safeOp(callData: unknown, validUntil = "1800001800", fields = SAFE_OP_FIELDS) {
  const values: Record<string, unknown> = {
    safe: ACCOUNT, nonce: "7", initCode: "0x", callData, verificationGasLimit: "1", callGasLimit: "1",
    preVerificationGas: "1", maxPriorityFeePerGas: "1", maxFeePerGas: "1", paymasterAndData: "0x",
    validAfter: "0", validUntil, entryPoint: "0x0000000071727de22e5e9d8baf0edac6f37da032",
  };
  const message = Object.fromEntries(fields.map((f) => [f.name, values[f.name as string] ?? "0"]));
  return {
    op: "eip712",
    domain: { chainId: 1, verifyingContract: "0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226" },
    types: { SafeOp: fields },
    primaryType: "SafeOp",
    message,
  };
}

const SAFE_TX_FIELDS = [
  ["to", "address"], ["value", "uint256"], ["data", "bytes"], ["operation", "uint8"], ["safeTxGas", "uint256"],
  ["baseGas", "uint256"], ["gasPrice", "uint256"], ["gasToken", "address"], ["refundReceiver", "address"], ["nonce", "uint256"],
].map(([name, type]) => ({ name, type }));

function safeTx(to: string, data: unknown, operation: string, output?: "preimage") {
  return {
    op: "eip712",
    ...(output ? { output } : {}),
    domain: { chainId: 1, verifyingContract: ACCOUNT },
    types: { SafeTx: SAFE_TX_FIELDS },
    primaryType: "SafeTx",
    message: { to, value: "0", data, operation, safeTxGas: "0", baseGas: "0", gasPrice: "0", gasToken: ZERO, refundReceiver: ZERO, nonce: "0" },
  };
}

const safeMessage = (message: unknown) => ({
  op: "eip712",
  domain: { chainId: 1, verifyingContract: ACCOUNT },
  types: { SafeMessage: [{ name: "message", type: "bytes" }] },
  primaryType: "SafeMessage",
  message: { message },
});

const keccakOf = (data: unknown) => ({ op: "keccak256", data });
const view = (recipe: unknown) => analyse(recipe).view;

/** The variant of StepView for one op. */
type Step<O extends StepView["op"]> = StepView & { op: O };

/** Field `name` of a struct, call, or decoded call. */
function fieldOf(fields: FieldView[], name: string): ValueView {
  const found = fields.find((f) => f.name?.text === name);
  if (found === undefined) throw new Error(`no field ${name}`);
  return found.value;
}
const messageOf = (root: StepView) => (root as Step<"eip712">).message;

describe("analyse returns the evaluator's challenge", () => {
  test("same bytes as evaluate()", () => {
    const recipe = safeOp(executeUserOp(TOKEN, transfer(), "0"));
    expect(bytesToHex(analyse(recipe).challenge)).toBe(bytesToHex(evaluate(recipe)));
    expect(view(recipe).challenge).toBe(bytesToHex(evaluate(recipe)));
  });

  test("malformed and unsupported pass through unchanged", () => {
    const codeOf = (recipe: unknown) => {
      try {
        analyse(recipe);
      } catch (error) {
        return (error as RecipeError).code;
      }
      return "accepted";
    };
    expect(codeOf({ op: "nope" })).toBe("unsupported");
    expect(codeOf({ op: "keccak256", data: "0xAB" })).toBe("malformed");
  });
});

describe("hash_of_signed_message", () => {
  test("refused: keccak256 over 0x19 data written as a literal, a preimage, or packed pieces", () => {
    expect(refusal(keccakOf("0x1945746865"))).toBe("hash_of_signed_message");
    expect(refusal(keccakOf({ ...safeMessage("0x"), output: "preimage" }))).toBe("hash_of_signed_message");
    expect(refusal(keccakOf({ op: "packed", items: [{ type: "bytes1", value: "0x19" }, { type: "string", value: "x" }] }))).toBe(
      "hash_of_signed_message",
    );
    expect(refusal(keccakOf({ op: "abi", items: [{ type: "bytes1", value: "0x19" }] }))).toBe("hash_of_signed_message");
  });

  test("refused at any depth, not only at the top", () => {
    expect(refusal(safeMessage({ op: "abi", items: [{ type: "bytes32", value: keccakOf("0x19") }] }))).toBe(
      "hash_of_signed_message",
    );
  });

  test("not refused: other first bytes, empty data, sha256", () => {
    expect(() => analyse(keccakOf("0x18ff"))).not.toThrow();
    expect(() => analyse(keccakOf("0x"))).not.toThrow();
    expect(() => analyse({ op: "sha256", data: "0x1945746865" })).not.toThrow();
  });

  test("not refused: data that is a hash step, or packed/abi whose first item is one (even when it starts 0x19)", () => {
    // Find a hash step whose result starts with 0x19 by trying nonces.
    let hashStep: unknown;
    for (let n = 0; hashStep === undefined; n++) {
      const candidate = keccakOf(`0x${n.toString(16).padStart(8, "0")}`);
      if (evaluate(candidate)[0] === 0x19) hashStep = candidate;
    }
    expect(() => analyse(keccakOf(hashStep))).not.toThrow();
    expect(() => analyse(keccakOf({ op: "packed", items: [{ type: "bytes32", value: hashStep }, { type: "uint8", value: "1" }] }))).not.toThrow();
    // An abi step with a hash step first is exempt too: its first byte is the hash's first byte.
    expect(() => analyse(keccakOf({ op: "abi", items: [{ type: "bytes32", value: hashStep }] }))).not.toThrow();
    // A packed step whose first item is not a step is not exempt.
    expect(refusal(keccakOf({ op: "packed", items: [{ type: "bytes", value: "0x19" }, { type: "bytes32", value: hashStep }] }))).toBe(
      "hash_of_signed_message",
    );
  });
});

describe("no_expiry", () => {
  test("refused: a SafeOp with validUntil 0", () => {
    expect(refusal(safeOp(executeUserOp(TOKEN, transfer(), "0"), "0"))).toBe("no_expiry");
  });

  test("not refused: any other validUntil, or a struct that is not the SafeOp shape", () => {
    expect(() => analyse(safeOp(executeUserOp(TOKEN, transfer(), "0"), "1"))).not.toThrow();
    const wrongType = SAFE_OP_FIELDS.map((f) => (f.name === "validUntil" ? { name: "validUntil", type: "uint256" } : f));
    expect(() => analyse(safeOp(executeUserOp(TOKEN, transfer(), "0"), "0", wrongType))).not.toThrow();
    expect(() => analyse(safeOp(executeUserOp(TOKEN, transfer(), "0"), "0", SAFE_OP_FIELDS.filter((f) => f.name !== "callData")))).not.toThrow();
  });

  test("validAfter and validUntil carry their UTC time", () => {
    const message = messageOf(view(safeOp(executeUserOp(TOKEN, transfer(), "0"))).root);
    expect((fieldOf(message.items, "validUntil") as LeafView).time).toBe("2027-01-15T08:30:00Z");
    expect((fieldOf(message.items, "validAfter") as LeafView).time).toBe("1970-01-01T00:00:00Z");
    expect((fieldOf(message.items, "nonce") as LeafView).time).toBeUndefined();
  });
});

describe("executions from every source", () => {
  const badTarget = (wrap: (data: unknown, op: string, to: string) => unknown) =>
    refusal(wrap(transfer(), "1", CAROL));

  test("SafeTx (hash or preimage, nested in a SafeMessage)", () => {
    expect(refusal(safeTx(CAROL, "0x", "1"))).toBe("delegatecall_target");
    expect(refusal(safeMessage(safeTx(CAROL, "0x", "1", "preimage")))).toBe("delegatecall_target");
    expect(refusal(safeTx(TOKEN, "0x", "2"))).toBe("bad_operation");
    expect(refusal(safeTx(MULTI_SEND, transfer(), "1"))).toBe("delegatecall_data");
    expect(refusal(safeTx(MULTI_SEND, multiSend([{ op: "1", to: MULTI_SEND, data: multiSend([]) }]), "1"))).toBe(
      "delegatecall_in_batch",
    );
    expect(() => analyse(safeTx(MULTI_SEND, multiSend([{ op: "0", to: TOKEN, data: transfer() }]), "1"))).not.toThrow();
    expect(() => analyse(safeTx(CAROL, transfer(), "0"))).not.toThrow();
  });

  test("SafeTx data is read in the execution's context: the token is its `to`", () => {
    const data = fieldOf(messageOf(view(safeTx(TOKEN, TRANSFER_HEX, "0")).root).items, "data") as LeafView;
    expect(data.decoded!.summary).toBe(`ERC-20 transfer: token ${TOKEN}, → ${BOB}, amount 1000000000 (base units)`);
  });

  test("SafeOp callData and account calls", () => {
    expect(badTarget((d, op, to) => safeOp(executeUserOp(to, d, op)))).toBe("delegatecall_target");
    expect(refusal(safeOp(executeUserOp(TOKEN, transfer(), "3")))).toBe("bad_operation");
  });

  test("account-call calldata anywhere, e.g. inside a SafeMessage", () => {
    expect(badTarget((d, op, to) => safeMessage(executeUserOp(to, d, op)))).toBe("delegatecall_target");
    expect(badTarget((d, op, to) => keccakOf({ op: "abi", items: [{ type: "bytes", value: executeUserOp(to, d, op) }] }))).toBe(
      "delegatecall_target",
    );
  });

  test("a SafeOp whose callData is not an account call: shown, no execution rule", () => {
    const root = view(safeOp(transfer())).root;
    const callData = fieldOf(messageOf(root).items, "callData") as StepView;
    expect(callData.decoded!.function.text).toBe("transfer(address,uint256)");
    expect(() => analyse(safeOp("0xdeadbeefdeadbeef"))).not.toThrow();
  });

  test("the rules read bytes, however they were written", () => {
    const asCall = safeOp(executeUserOp(CAROL, transfer(), "1"));
    // The same calldata as a hex literal, and as packed pieces.
    const results = new Map<object, Uint8Array>();
    const inner = executeUserOp(CAROL, transfer(), "1");
    evaluate(keccakOf(inner), (step, result) => results.set(step, result));
    const hex = bytesToHex(results.get(inner)!);
    const asPacked = safeOp({
      op: "packed",
      items: [
        { type: "bytes4", value: hex.slice(0, 10) },
        { type: "bytes", value: `0x${hex.slice(10)}` },
      ],
    });
    for (const recipe of [asCall, safeOp(hex), asPacked]) {
      expect(refusal(recipe)).toBe("delegatecall_target");
    }
  });
});

describe("refusal order", () => {
  test("a step's own rule applies before the rules of its inputs", () => {
    // no_expiry on the SafeOp wins over the refused call inside its callData.
    expect(refusal(safeOp(executeUserOp(CAROL, transfer(), "1"), "0"))).toBe("no_expiry");
    // The SafeTx execution is checked before its fields are visited.
    expect(refusal(safeTx(CAROL, keccakOf("0x19"), "1"))).toBe("delegatecall_target");
  });

  test("otherwise recipe order", () => {
    const recipe = keccakOf({
      op: "abi",
      items: [
        { type: "bytes32", value: keccakOf("0x19") },
        { type: "bytes", value: executeUserOp(CAROL, transfer(), "1") },
      ],
    });
    expect(refusal(recipe)).toBe("hash_of_signed_message");
  });
});

describe("dangerous findings", () => {
  test("at any depth, each listed once with a JSON pointer to its decoded view", () => {
    const addOwner = { op: "call", function: "addOwnerWithThreshold(address,uint256)", args: [BOB, "2"] };
    const recipe = safeOp(
      executeUserOp(MULTI_SEND, multiSend([{ op: "0", to: ACCOUNT, data: addOwner }, { op: "0", to: TOKEN, data: transfer() }]), "1"),
    );
    const { root, findings } = view(recipe);
    expect(findings.map((f) => f.function)).toEqual(["addOwnerWithThreshold(address,uint256)"]);
    // Resolve the pointer.
    let node: unknown = root;
    for (const key of findings[0]!.path.split("/").slice(1)) {
      node = (node as Record<string, unknown>)[key];
    }
    expect((node as CallView).dangerous).toBe(true);
    expect((node as CallView).function.text).toBe("addOwnerWithThreshold(address,uint256)");
  });

  test("a dangerous call written as a literal is found too, and is not opaque", () => {
    const literal = "0x694e80c30000000000000000000000000000000000000000000000000000000000000002"; // changeThreshold(2)
    const result = view(safeMessage(literal));
    expect(result.findings.map((f) => f.function)).toEqual(["changeThreshold(uint256)"]);
    expect(result.opaque).toBe(0);
  });

  test("no finding for ordinary calls", () => {
    expect(view(safeOp(executeUserOp(TOKEN, transfer(), "0"))).findings).toEqual([]);
  });
});

describe("name sources (SPEC §4.2)", () => {
  test("EIP-712 type names, field names and domain field names are signed", () => {
    const root = view(safeOp(executeUserOp(TOKEN, transfer(), "0"))).root as Step<"eip712">;
    expect(root.primaryType).toEqual({ text: "SafeOp", source: "signed" });
    expect(root.domain.map((f) => f.name)).toEqual([
      { text: "chainId", source: "signed" },
      { text: "verifyingContract", source: "signed" },
    ]);
    expect(root.message.items.every((f) => f.name!.source === "signed")).toBe(true);
    expect(root.shape).toBe("SafeOp");
  });

  test("a call's function name is page if recognised, else requester; names are requester", () => {
    const recipe = keccakOf({
      op: "abi",
      items: [
        { type: "bytes", value: { op: "call", function: "transfer(address,uint256)", args: [BOB, "1"], names: ["to", "amount"] }, name: "payment" },
        { type: "bytes", value: { op: "call", function: "deposit(uint256,address)", args: ["1", BOB], names: ["assets", "receiver"] } },
      ],
    });
    const abi = (view(recipe).root as Step<"keccak256">).data as Step<"abi">;
    expect(abi.items[0]!.name).toEqual({ text: "payment", source: "requester" });
    expect(abi.items[1]!.name).toBeNull();
    const [known, unknown] = abi.items.map((i) => i.value as Step<"call">);
    expect(known!.function).toEqual({ text: "transfer(address,uint256)", source: "page" });
    expect(unknown!.function).toEqual({ text: "deposit(uint256,address)", source: "requester" });
    expect(known!.args.map((a) => a.name)).toEqual([
      { text: "to", source: "requester" },
      { text: "amount", source: "requester" },
    ]);
    // Without names, arguments are unnamed; the decoded view names them (page).
    const plain = view(safeMessage(transfer())).root as Step<"eip712">;
    const call = fieldOf(plain.message.items, "message") as Step<"call">;
    expect(call.args.map((a) => a.name)).toEqual([null, null]);
    expect(call.decoded!.args.map((a) => a.name)).toEqual([
      { text: "to", source: "page" },
      { text: "amount", source: "page" },
    ]);
  });

  test("a function name is a claim when only its selector matches", () => {
    // An unrecognised signature can share a selector only by collision; simulate with a literal:
    // the page decodes by selector, and the decoded name is the page's.
    const leaf = fieldOf(messageOf(view(safeMessage(TRANSFER_HEX)).root).items, "message") as LeafView;
    expect(leaf.decoded!.function).toEqual({ text: "transfer(address,uint256)", source: "page" });
  });

  test("names are shown with invisible characters as code points", () => {
    const recipe = keccakOf({ op: "abi", items: [{ type: "uint256", value: "1", name: "amo‮unt\n" }] });
    const abi = (view(recipe).root as Step<"keccak256">).data as Step<"abi">;
    expect(abi.items[0]!.name!.text).toBe("amo[U+202E]unt[U+000A]");
  });
});

describe("opaque values (SPEC §4.3)", () => {
  const leafAt = (recipe: unknown) => fieldOf(messageOf(view(recipe).root).items, "message") as LeafView;

  test("a bytes literal over 4 bytes is opaque; 4 bytes or fewer is not", () => {
    expect(leafAt(safeMessage("0x0102030405")).opaque).toBe(true);
    expect(leafAt(safeMessage("0x01020304")).opaque).toBeUndefined();
    expect(leafAt(safeMessage("0x")).opaque).toBeUndefined();
  });

  test("a bytes32 literal is opaque; other bytesN are not", () => {
    const items = (type: string, value: string) => keccakOf({ op: "abi", items: [{ type, value }] });
    expect(view(items("bytes32", `0x${"11".repeat(32)}`)).opaque).toBe(1);
    expect(view(items("bytes31", `0x${"11".repeat(31)}`)).opaque).toBe(0);
    expect(view(items("bytes32[]", [`0x${"11".repeat(32)}`, `0x${"22".repeat(32)}`] as unknown as string)).opaque).toBe(2);
  });

  test("recognised calldata literals are not opaque, but unread bytes inside them are", () => {
    expect(view(safeMessage(TRANSFER_HEX)).opaque).toBe(0);
    const results = new Map<object, Uint8Array>();
    const exec = executeUserOp(TOKEN, "0xdeadbeefcafe", "0");
    evaluate(keccakOf(exec), (s, r) => results.set(s, r));
    const result = view(safeMessage(bytesToHex(results.get(exec)!)));
    expect(result.opaque).toBe(1);
    const decoded = (fieldOf(messageOf(result.root).items, "message") as LeafView).decoded!;
    expect((fieldOf(decoded.args, "data") as LeafView).opaque).toBe(true);
  });

  test("results of steps are never opaque; their literal inputs are counted once", () => {
    const result = view(safeOp(executeUserOp(TOKEN, "0xdeadbeefcafe", "0")));
    expect(result.opaque).toBe(1);
    const callData = fieldOf(messageOf(result.root).items, "callData") as StepView;
    expect(callData.decoded).toBeDefined();
    expect((fieldOf(callData.decoded!.args, "data") as LeafView).opaque).toBeUndefined();
  });

  test("a printable eip191 message is shown as text and not opaque; other messages are opaque", () => {
    const eip191 = (message: string) => safeMessage({ op: "abi", items: [{ type: "bytes32", value: { op: "eip191", message } }] });
    const text = view(eip191("0x48656c6c6f2c20776f726c640a")); // "Hello, world\n"
    expect(text.opaque).toBe(0);
    expect(JSON.stringify(text.root)).toContain('"display":"Hello, world\\n","bytes":13,"text":true');
    expect(view(eip191("0x48656c6c6fe280ae21")).opaque).toBe(1); // contains U+202E
    expect(view(eip191("0x00000000000000")).opaque).toBe(1);
    expect(view({ op: "eip191", message: "0x48656c6c6f" }).opaque).toBe(0);
  });

  test("a text challenge is shown whole, with invisible characters as code points", () => {
    const root = view({ op: "text", text: "sign-in ‮nonce" }).root as Step<"text">;
    expect(root.text).toBe("sign-in [U+202E]nonce");
  });
});

describe("the view model", () => {
  test("is plain JSON", () => {
    const result = view(safeOp(executeUserOp(MULTI_SEND, multiSend([{ op: "0", to: TOKEN, data: transfer() }]), "1")));
    expect(JSON.parse(JSON.stringify(result))).toEqual(result);
  });

  test("each region of bytes is decoded once", () => {
    const result = view(safeOp(executeUserOp(TOKEN, transfer(), "0")));
    const callData = fieldOf(messageOf(result.root).items, "callData") as Step<"call">;
    expect(callData.decoded!.function.text).toBe("executeUserOp(address,uint256,bytes,uint8)");
    // The inner transfer step is inside the decoded bytes: shown as a step, not decoded again.
    const inner = callData.args[2]!.value as StepView;
    expect(inner.kind).toBe("step");
    expect(inner.decoded).toBeUndefined();
    // Below a hashing step, decoding starts again.
    const nested = view(safeMessage(keccakOf(transfer()))).root;
    const step = fieldOf(messageOf(nested).items, "message") as Step<"keccak256">;
    expect((step.data as StepView).decoded!.function.text).toBe("transfer(address,uint256)");
  });

  test("values carry type and display; uint256 slots show steps in decimal", () => {
    const recipe = keccakOf({
      op: "abi",
      items: [
        { type: "int8", value: "-5" },
        { type: "bool", value: true },
        { type: "string", value: "a​b" },
        { type: "(address,uint256[])", value: [BOB, ["1", "2"]] },
        { type: "uint256", value: { op: "sha256", data: "0x" } },
      ],
    });
    const abi = (view(recipe).root as Step<"keccak256">).data as Step<"abi">;
    const values = abi.items.map((i) => i.value);
    expect(values[0]).toEqual({ kind: "leaf", type: "int8", display: "-5" });
    expect(values[1]).toEqual({ kind: "leaf", type: "bool", display: "true" });
    expect(values[2]).toEqual({ kind: "leaf", type: "string", display: "a[U+200B]b" });
    const tuple = values[3] as ListView;
    expect(tuple.type).toBe("(address,uint256[])");
    expect((tuple.items[1]!.value as ListView).items.map((i) => (i.value as LeafView).display)).toEqual(["1", "2"]);
    const sha = values[4] as StepView;
    expect(sha.type).toBe("uint256");
    expect(sha.display).toBe(BigInt("0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855").toString());
  });
});

// The SPEC §5 entries of vectors/recipes.json (not in vectors.test.ts, which leaves them as todo).
const RECIPES = join(import.meta.dir, "..", "..", "vectors", "recipes.json");


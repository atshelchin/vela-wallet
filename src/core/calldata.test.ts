import { describe, expect, test } from "bun:test";
import { abiDecodeStrict } from "./abi-decode.ts";
import { abiEncode, functionSelector } from "./abi-encode.ts";
import { type ElementaryType, parseFunctionSignature } from "./abi-types.ts";
import { bigintToBytes, bytesToHex, concatBytes, hexToBytes } from "./bytes.ts";
import { decodeBatch, isRecognisedSignature, MAX_EXECUTION_DEPTH, readCalldata, readExecution } from "./calldata.ts";
import { RecipeError } from "./errors.ts";
import type { CallView } from "./view-types.ts";

const MULTI_SEND = "0x38869bf66a61cf6bdb996a6ae40d5853fd43b526";
const MULTI_SEND_CALL_ONLY = "0x9641d764fc13c8b624c04430c7356c1c7c8102e2";
const TOKEN = "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48";
const BOB = "0x2222222222222222222222222222222222222222";
const CAROL = "0x3333333333333333333333333333333333333333";

/** selector ‖ abi.encode(args), args given as hex strings, decimal strings or bytes. */
function calldata(signature: string, args: (string | Uint8Array)[]): Uint8Array {
  const types = parseFunctionSignature(signature).params;
  const values = types.map((type, i) => {
    const arg = args[i]!;
    if (arg instanceof Uint8Array) return arg;
    return type.kind === "uint" ? BigInt(arg) : hexToBytes(arg);
  });
  return concatBytes([functionSelector(signature), abiEncode(types, values)]);
}

const transfer = (to = BOB, amount = "1000") => calldata("transfer(address,uint256)", [to, amount]);
const execute = (to: string, data: Uint8Array, operation: string, value = "0") =>
  calldata("executeUserOp(address,uint256,bytes,uint8)", [to, value, data, operation]);

interface Entry {
  op: number;
  to: string;
  value?: bigint;
  data: Uint8Array;
}
const packEntries = (entries: Entry[]) =>
  concatBytes(
    entries.flatMap((e) => [
      Uint8Array.of(e.op),
      hexToBytes(e.to),
      bigintToBytes(e.value ?? 0n, 32),
      bigintToBytes(BigInt(e.data.length), 32),
      e.data,
    ]),
  );
const multiSend = (entries: Entry[]) => calldata("multiSend(bytes)", [packEntries(entries)]);

const top = { depth: 0, target: null, markOpaque: true };
const read = (data: Uint8Array) => readCalldata(data, top);

function refusal(fn: () => unknown): string {
  try {
    fn();
  } catch (error) {
    expect(error).toBeInstanceOf(RecipeError);
    expect((error as RecipeError).code).toBe("refused");
    return (error as RecipeError).reason;
  }
  throw new Error("expected a refusal");
}

/** `n` executions nested inside each other, the innermost carrying `inner`. */
function nested(n: number, inner: Uint8Array): Uint8Array {
  let data = inner;
  for (let i = 0; i < n; i++) {
    data = execute(TOKEN, data, "0");
  }
  return data;
}

describe("strict ABI decoder", () => {
  const types = parseFunctionSignature("f(address,uint256,bytes,uint8)").params as ElementaryType[];
  const good = abiEncode(types, [hexToBytes(BOB), 5n, Uint8Array.of(1, 2, 3), 1n]);

  test("decodes the canonical encoding", () => {
    const values = abiDecodeStrict(types, good)!;
    expect(bytesToHex(values[0] as Uint8Array)).toBe(BOB);
    expect(values[1]).toBe(5n);
    expect(bytesToHex(values[2] as Uint8Array)).toBe("0x010203");
    expect(values[3]).toBe(1n);
  });

  const mutate = (at: number, byte: number) => {
    const copy = good.slice();
    copy[at] = byte;
    return copy;
  };

  test("rejects trailing bytes and truncation", () => {
    expect(abiDecodeStrict(types, concatBytes([good, new Uint8Array(32)]))).toBeNull();
    expect(abiDecodeStrict(types, concatBytes([good, Uint8Array.of(0)]))).toBeNull();
    expect(abiDecodeStrict(types, good.subarray(0, good.length - 1))).toBeNull();
    expect(abiDecodeStrict(types, good.subarray(0, 100))).toBeNull();
    expect(abiDecodeStrict(types, new Uint8Array())).toBeNull();
  });

  test("rejects dirty high bits of address and uint8", () => {
    expect(abiDecodeStrict(types, mutate(0, 1))).toBeNull(); // address word, byte 0
    expect(abiDecodeStrict(types, mutate(96 + 30, 1))).toBeNull(); // uint8 word, byte 30
  });

  test("rejects dirty padding after bytes", () => {
    expect(abiDecodeStrict(types, mutate(good.length - 1, 1))).toBeNull();
  });

  test("rejects offsets that are out of bounds, huge, or not canonical", () => {
    const offsetAt = 64 + 31; // last byte of the bytes offset word (0x80)
    expect(abiDecodeStrict(types, mutate(offsetAt, 0xff))).toBeNull();
    expect(abiDecodeStrict(types, mutate(64, 0xff))).toBeNull(); // 2^255-ish
    // Offset 0xa0 with the tail moved one word later: decodes, but is not canonical.
    const shifted = concatBytes([good.subarray(0, 128), new Uint8Array(32), good.subarray(128)]);
    shifted[offsetAt] = 0xa0;
    expect(abiDecodeStrict(types, shifted)).toBeNull();
  });

  test("rejects a length past the end", () => {
    expect(abiDecodeStrict(types, mutate(128 + 31, 0x40))).toBeNull();
    expect(abiDecodeStrict(types, mutate(128, 0xff))).toBeNull();
  });

  test("bool must be 0 or 1; string must be UTF-8", () => {
    const boolType: ElementaryType[] = [{ kind: "bool" }];
    expect(abiDecodeStrict(boolType, bigintToBytes(1n, 32))).toEqual([true]);
    expect(abiDecodeStrict(boolType, bigintToBytes(2n, 32))).toBeNull();
    const stringType: ElementaryType[] = [{ kind: "string" }];
    const bad = concatBytes([bigintToBytes(32n, 32), bigintToBytes(1n, 32), Uint8Array.of(0xff), new Uint8Array(31)]);
    expect(abiDecodeStrict(stringType, bad)).toBeNull();
  });
});

describe("recognised calldata", () => {
  test("ERC-20 calls are described in base units, with the token when known", () => {
    const view = readCalldata(transfer(BOB, "1000000000"), { depth: 0, target: TOKEN, markOpaque: true })!;
    expect(view.function).toEqual({ text: "transfer(address,uint256)", source: "page" });
    expect(view.summary).toBe(`ERC-20 transfer: token ${TOKEN}, → ${BOB}, amount 1000000000 (base units)`);
    expect(view.args.map((a) => [a.name?.text, a.name?.source, a.value.kind === "leaf" && a.value.display])).toEqual([
      ["to", "page", BOB],
      ["amount", "page", "1000000000"],
    ]);
    expect(read(calldata("approve(address,uint256)", [CAROL, "7"]))!.summary).toBe(
      `ERC-20 approve: token not known to the page, spender ${CAROL}, amount 7 (base units)`,
    );
    expect(read(calldata("transferFrom(address,address,uint256)", [BOB, CAROL, "7"]))!.summary).toContain(
      `${BOB} → ${CAROL}, amount 7`,
    );
  });

  test("unknown selector, short data, or non-canonical encoding is not recognised", () => {
    expect(read(new Uint8Array())).toBeNull();
    expect(read(hexToBytes("0xa9059cbb"))).toBeNull();
    expect(read(calldata("deposit(uint256,address)", ["1", BOB]))).toBeNull();
    expect(read(concatBytes([transfer(), Uint8Array.of(0)]))).toBeNull();
    const dirty = transfer();
    dirty[4] = 1;
    expect(read(dirty)).toBeNull();
  });

  test("the eight Safe owner/module calls are dangerous", () => {
    const calls: [string, string[]][] = [
      ["addOwnerWithThreshold(address,uint256)", [BOB, "1"]],
      ["removeOwner(address,address,uint256)", [BOB, CAROL, "1"]],
      ["swapOwner(address,address,address)", [BOB, CAROL, TOKEN]],
      ["changeThreshold(uint256)", ["2"]],
      ["enableModule(address)", [BOB]],
      ["disableModule(address,address)", [BOB, CAROL]],
      ["setGuard(address)", [BOB]],
      ["setFallbackHandler(address)", [BOB]],
    ];
    for (const [signature, args] of calls) {
      const view = read(calldata(signature, args))!;
      expect(view.dangerous).toBe(true);
      expect(view.function.text).toBe(signature);
    }
    expect(read(transfer())!.dangerous).toBeUndefined();
  });

  test("recognised signatures", () => {
    expect(isRecognisedSignature("multiSend(bytes)")).toBe(true);
    expect(isRecognisedSignature("execTransactionFromModule(address,uint256,bytes,uint8)")).toBe(true);
    expect(isRecognisedSignature("transfer(address,uint256)")).toBe(true);
    expect(isRecognisedSignature("transfer(address,uint)")).toBe(false);
    expect(isRecognisedSignature("deposit(uint256,address)")).toBe(false);
  });
});

describe("executions (SPEC §5)", () => {
  test("a call is read recursively, with its `to` as the target", () => {
    const view = read(execute(TOKEN, transfer(), "0"))!;
    expect(view.summary).toBe(`Account executes: call to ${TOKEN}, value 0 (base units)`);
    const data = view.args[2]!.value;
    expect(data.kind === "leaf" && data.decoded?.summary).toContain(`token ${TOKEN}`);
  });

  test("every account-call function is an execution", () => {
    const bad = "2";
    for (const signature of [
      "executeUserOp(address,uint256,bytes,uint8)",
      "executeUserOpWithErrorString(address,uint256,bytes,uint8)",
      "execTransactionFromModule(address,uint256,bytes,uint8)",
    ]) {
      expect(refusal(() => read(calldata(signature, [TOKEN, "0", transfer(), bad])))).toBe("bad_operation");
      expect(read(calldata(signature, [TOKEN, "0", transfer(), "0"]))).not.toBeNull();
    }
    const execTx = "execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)";
    const args = (op: string) => [TOKEN, "0", transfer(), op, "0", "0", "0", BOB, BOB, new Uint8Array(65)];
    expect(refusal(() => read(calldata(execTx, args("255"))))).toBe("bad_operation");
    const view = read(calldata(execTx, args("0")))!;
    expect(view.args.map((a) => a.name!.text)).toEqual([
      "to", "value", "data", "operation", "safeTxGas", "baseGas", "gasPrice", "gasToken", "refundReceiver", "signatures",
    ]);
    const signatures = view.args[9]!.value;
    expect(signatures.kind === "leaf" && signatures.opaque).toBe(true);
  });

  test("bad_operation: anything but 0 or 1", () => {
    expect(refusal(() => readExecution({ to: TOKEN, operation: 2n, data: transfer() }, 1, false))).toBe("bad_operation");
    expect(readExecution({ to: TOKEN, operation: 0n, data: transfer() }, 1, false)).not.toBeNull();
  });

  test("delegatecall_target: only the two listed addresses", () => {
    const batch = multiSend([{ op: 0, to: TOKEN, data: transfer() }]);
    expect(refusal(() => read(execute(CAROL, batch, "1")))).toBe("delegatecall_target");
    expect(refusal(() => read(execute(MULTI_SEND.replace(/6$/, "7"), batch, "1")))).toBe("delegatecall_target");
    expect(read(execute(MULTI_SEND, batch, "1"))).not.toBeNull();
    expect(read(execute(MULTI_SEND_CALL_ONLY, batch, "1"))).not.toBeNull();
    // A call (not a delegatecall) may go anywhere.
    expect(read(execute(CAROL, batch, "0"))).not.toBeNull();
  });

  test("delegatecall_data: must be a well-formed multiSend that the entries consume exactly", () => {
    const payload = packEntries([{ op: 0, to: TOKEN, data: transfer() }]);
    const cases = [
      new Uint8Array(),
      transfer(),
      calldata("multiSend(bytes)", [payload.subarray(0, payload.length - 1)]), // last entry short
      calldata("multiSend(bytes)", [concatBytes([payload, Uint8Array.of(0)])]), // trailing byte
      concatBytes([calldata("multiSend(bytes)", [payload]), Uint8Array.of(0)]), // trailing ABI bytes
    ];
    for (const data of cases) {
      expect(refusal(() => read(execute(MULTI_SEND, data, "1")))).toBe("delegatecall_data");
      // The same bytes behind a call are just unrecognised (or a transfer).
      expect(() => read(execute(MULTI_SEND, data, "0"))).not.toThrow();
    }
  });

  test("delegatecall_in_batch: an entry with operation 1, after the entry's own checks", () => {
    const okEntry = { op: 0, to: TOKEN, data: transfer() };
    const innerBatch = multiSend([okEntry]);
    const outer = (entry: Entry) => execute(MULTI_SEND, multiSend([okEntry, entry]), "1");
    expect(refusal(() => read(outer({ op: 1, to: MULTI_SEND, data: innerBatch })))).toBe("delegatecall_in_batch");
    expect(refusal(() => read(outer({ op: 1, to: CAROL, data: innerBatch })))).toBe("delegatecall_target");
    expect(refusal(() => read(outer({ op: 1, to: MULTI_SEND, data: new Uint8Array() })))).toBe("delegatecall_data");
    expect(refusal(() => read(outer({ op: 2, to: TOKEN, data: transfer() })))).toBe("bad_operation");
    // Batch rules hold however the multiSend is reached, even behind a plain call.
    expect(refusal(() => read(multiSend([{ op: 1, to: MULTI_SEND, data: innerBatch }])))).toBe("delegatecall_in_batch");
  });

  test("batch entries are shown in full and read recursively", () => {
    const view = read(execute(MULTI_SEND, multiSend([{ op: 0, to: TOKEN, data: transfer() }, { op: 0, to: BOB, value: 5n, data: new Uint8Array() }]), "1"))!;
    const batch = (view.args[2]!.value as { decoded: CallView }).decoded;
    expect(batch.summary).toBe("Batch of 2 transactions");
    expect(batch.entries!.length).toBe(2);
    const second = batch.entries![1]!.items.map((f) => [f.name!.text, (f.value as { display: string }).display]);
    expect(second).toEqual([["operation", "0"], ["to", BOB], ["value", "5"], ["length", "0"], ["data", "0x"]]);
    const first = batch.entries![0]!.items[4]!.value;
    expect(first.kind === "leaf" && first.decoded?.summary).toContain(`token ${TOKEN}`);
  });

  test("an empty batch is well-formed", () => {
    expect(decodeBatch(new Uint8Array())).toEqual([]);
    expect(read(execute(MULTI_SEND, multiSend([]), "1"))!.args[2]).toBeDefined();
  });

  test("a length word near 2^256 is rejected, not allocated", () => {
    const entry = packEntries([{ op: 0, to: TOKEN, data: new Uint8Array() }]);
    entry.fill(0xff, 53, 85);
    expect(decodeBatch(entry)).toBeNull();
  });

  test(`executions nest at most ${MAX_EXECUTION_DEPTH} deep; deeper is unrecognised`, () => {
    // The innermost of 8 executions still carries a refused call: refused.
    expect(refusal(() => read(nested(MAX_EXECUTION_DEPTH - 1, execute(TOKEN, transfer(), "2"))))).toBe("bad_operation");
    // A 9th execution is not read: no rule, and its bytes are opaque.
    const deep = nested(MAX_EXECUTION_DEPTH, execute(TOKEN, transfer(), "2"));
    let view: CallView = read(deep)!;
    for (let i = 1; i < MAX_EXECUTION_DEPTH; i++) {
      view = (view.args[2]!.value as { decoded: CallView }).decoded;
    }
    const innermost = view.args[2]!.value;
    expect(innermost.kind === "leaf" && innermost.decoded).toBeUndefined();
    expect(innermost.kind === "leaf" && innermost.opaque).toBe(true);
  });

  test("a delegatecall at the depth limit cannot be read, so it is refused", () => {
    const batch = multiSend([{ op: 0, to: TOKEN, data: transfer() }]);
    expect(read(nested(MAX_EXECUTION_DEPTH - 2, execute(MULTI_SEND, batch, "1")))).not.toBeNull();
    expect(refusal(() => read(nested(MAX_EXECUTION_DEPTH - 1, execute(MULTI_SEND, batch, "1"))))).toBe("delegatecall_data");
  });

  test("opaque marks inside decoded calldata only when it came from a literal", () => {
    const unknown = calldata("deposit(uint256,address)", ["1", BOB]);
    const fromLiteral = read(execute(TOKEN, unknown, "0"))!.args[2]!.value;
    expect(fromLiteral.kind === "leaf" && fromLiteral.opaque).toBe(true);
    const fromStep = readCalldata(execute(TOKEN, unknown, "0"), { ...top, markOpaque: false })!.args[2]!.value;
    expect(fromStep.kind === "leaf" && fromStep.opaque).toBeUndefined();
    const short = read(execute(TOKEN, hexToBytes("0xd0e30db0"), "0"))!.args[2]!.value;
    expect(short.kind === "leaf" && short.opaque).toBeUndefined();
  });
});

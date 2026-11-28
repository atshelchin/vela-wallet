import { describe, expect, test } from "bun:test";
import { abiDecodeStrict } from "./abi-decode.ts";
import { abiEncode, type AbiValue, functionSelector } from "./abi-encode.ts";
import { type ElementaryType, parseAbiType, parseFunctionSignature } from "./abi-types.ts";
import { bigintToBytes, bytesToHex, concatBytes, hexToBytes } from "./bytes.ts";
import {
  CREATE_PROXY,
  creationRegions,
  decodeBatch,
  isRecognisedSignature,
  MAX_EXECUTION_DEPTH,
  readCalldata,
  readCreation,
  readExecution,
  recognisedFunctions,
  SAFE_SETUP,
} from "./calldata.ts";
import { RecipeError } from "./errors.ts";
import type { CallView, LeafView, ListView } from "./view-types.ts";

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

// ---- arrays and tuples, other account interfaces, Safe 1.5.0, account creation ----

/** selector ‖ abi.encode(values) for any parameter types. */
function encodeCall(signature: string, values: AbiValue[]): Uint8Array {
  return concatBytes([functionSelector(signature), abiEncode(parseFunctionSignature(signature).params, values)]);
}
const addr = (hex: string) => hexToBytes(hex);
const MULTI_SEND_150 = "0x218543288004cd07832472d464648173c77d7eb7";
const MULTI_SEND_CALL_ONLY_150 = "0xa83c336b20401af773b6219ba5027174338d1836";

describe("strict ABI decoder: arrays and tuples", () => {
  const types = [parseAbiType("(address,uint256,bytes)[]"), parseAbiType("address[]"), parseAbiType("bytes[2]")];
  const values: AbiValue[] = [
    [[addr(BOB), 1n, Uint8Array.of(1, 2)], [addr(CAROL), 2n, new Uint8Array()]],
    [addr(BOB)],
    [Uint8Array.of(9), new Uint8Array(40)],
  ];
  const good = abiEncode(types, values);

  test("decodes the canonical encoding", () => {
    expect(abiDecodeStrict(types, good)).toEqual(values);
    expect(abiDecodeStrict([parseAbiType("uint256[]")], abiEncode([parseAbiType("uint256[]")], [[]]))).toEqual([[]]);
  });

  test("rejects an offset that is in bounds but not where the canonical encoding puts the part", () => {
    // Point the second argument's offset at the first argument's tail: same bytes read twice.
    const copy = good.slice();
    copy.set(copy.subarray(0, 32), 32);
    expect(abiDecodeStrict(types, copy)).toBeNull();
  });

  test("rejects array lengths past the data before allocating, and trailing bytes", () => {
    const array = abiEncode([parseAbiType("uint256[]")], [[1n, 2n]]);
    const huge = array.slice();
    huge.fill(0xff, 32, 64);
    expect(abiDecodeStrict([parseAbiType("uint256[]")], huge)).toBeNull();
    const long = array.slice();
    long[63] = 3;
    expect(abiDecodeStrict([parseAbiType("uint256[]")], long)).toBeNull();
    expect(abiDecodeStrict([parseAbiType("uint256[]")], concatBytes([array, new Uint8Array(32)]))).toBeNull();
    expect(abiDecodeStrict([parseAbiType("uint256[1000000000]")], array)).toBeNull();
  });

  test("rejects dirty padding inside a tuple", () => {
    const copy = good.slice();
    copy[copy.length - 1] = 1;
    expect(abiDecodeStrict(types, copy)).toBeNull();
  });
});

describe("selectors", () => {
  test("every selector the page recognises is distinct", () => {
    const all = recognisedFunctions();
    expect(new Set(all.map((f) => f.selector)).size).toBe(all.length);
    expect(new Set(all.map((f) => f.signature)).size).toBe(all.length);
  });

  test("the two execute functions are told apart by selector alone", () => {
    const single = read(encodeCall("execute(address,uint256,bytes)", [addr(TOKEN), 0n, transfer()]))!;
    expect(single.function.text).toBe("execute(address,uint256,bytes)");
    const mode = new Uint8Array(32);
    const erc7579 = read(encodeCall("execute(bytes32,bytes)", [mode, concatBytes([addr(TOKEN), new Uint8Array(32), transfer()])]))!;
    expect(erc7579.function.text).toBe("execute(bytes32,bytes)");
    expect(bytesToHex(functionSelector("execute(address,uint256,bytes)"))).toBe("0xb61d27f6");
    expect(bytesToHex(functionSelector("execute(bytes32,bytes)"))).toBe("0xe9ae5c53");
  });

  test("createProxyWithNonce and setup are not recognised as calls anywhere", () => {
    expect(isRecognisedSignature(CREATE_PROXY)).toBe(false);
    expect(isRecognisedSignature(SAFE_SETUP)).toBe(false);
    expect(read(encodeCall(SAFE_SETUP, [[addr(BOB)], 1n, addr(ZERO_ADDRESS), new Uint8Array(), addr(ZERO_ADDRESS), addr(ZERO_ADDRESS), 0n, addr(ZERO_ADDRESS)]))).toBeNull();
  });
});

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

describe("Safe 1.5.0 MultiSend and MultiSendCallOnly (SPEC §5 list)", () => {
  test("accepted as delegatecall targets, named with their version", () => {
    const batch = multiSend([{ op: 0, to: TOKEN, data: transfer() }]);
    for (const [target, name] of [
      [MULTI_SEND, "MultiSend 1.4.1"],
      [MULTI_SEND_CALL_ONLY, "MultiSendCallOnly 1.4.1"],
      [MULTI_SEND_150, "MultiSend 1.5.0"],
      [MULTI_SEND_CALL_ONLY_150, "MultiSendCallOnly 1.5.0"],
    ] as const) {
      expect(read(execute(target, batch, "1"))!.summary).toBe(`Account executes: delegatecall to ${name} ${target}, value 0 (base units)`);
    }
    // The 1.3.0 MultiSend is not on the list.
    expect(refusal(() => read(execute("0xa238cbeb142c10ef7ad8442c6d1f9e89e07e7761", batch, "1")))).toBe("delegatecall_target");
  });
});

describe("other account interfaces (SPEC §5)", () => {
  test("execute(address,uint256,bytes): one call, read recursively, the rules inside apply", () => {
    const view = read(encodeCall("execute(address,uint256,bytes)", [addr(TOKEN), 5n, transfer()]))!;
    expect(view.summary).toBe(`Account executes: call to ${TOKEN}, value 5 (base units)`);
    expect(view.args.map((a) => a.name!.text)).toEqual(["to", "value", "data"]);
    expect((view.args[2]!.value as LeafView).decoded!.summary).toContain(`token ${TOKEN}`);
    expect(refusal(() => read(encodeCall("execute(address,uint256,bytes)", [addr(CAROL), 0n, execute(CAROL, transfer(), "1")])))).toBe("delegatecall_target");
  });

  test("executeBatch((address,uint256,bytes)[]): the calls in order", () => {
    const view = read(encodeCall("executeBatch((address,uint256,bytes)[])", [[[addr(TOKEN), 0n, transfer()], [addr(BOB), 7n, new Uint8Array()]]]))!;
    expect(view.args).toEqual([]);
    expect(view.summary).toBe("Account executes a batch of 2 calls");
    const rows = view.entries!.map((e) => e.items.map((f) => `${f.name!.text}=${(f.value as LeafView).display}`).join(" "));
    expect(rows[1]).toBe(`to=${BOB} value=7 data=0x`);
    expect((view.entries![0]!.items[2]!.value as LeafView).decoded!.function.text).toBe("transfer(address,uint256)");
  });

  test("executeBatch with arrays: read only when the lengths match", () => {
    const two = read(encodeCall("executeBatch(address[],bytes[])", [[addr(TOKEN), addr(BOB)], [transfer(), new Uint8Array()]]))!;
    expect(two.entries!.map((e) => e.items.map((f) => f.name!.text).join(","))).toEqual(["to,data", "to,data"]);
    expect(read(encodeCall("executeBatch(address[],bytes[])", [[addr(TOKEN)], [transfer(), transfer()]]))).toBeNull();
    const three = read(encodeCall("executeBatch(address[],uint256[],bytes[])", [[addr(TOKEN)], [3n], [transfer()]]))!;
    expect(three.entries![0]!.items.map((f) => (f.value as LeafView).display)[1]).toBe("3");
    // SimpleAccount v0.7 also accepts an empty value array; the page does not read that form.
    expect(read(encodeCall("executeBatch(address[],uint256[],bytes[])", [[addr(TOKEN)], [], [transfer()]]))).toBeNull();
    expect(read(encodeCall("executeBatch(address[],uint256[],bytes[])", [[addr(TOKEN)], [1n, 2n], [transfer()]]))).toBeNull();
  });

  const mode = (callType: number, execType = 0) => {
    const word = new Uint8Array(32);
    word[0] = callType;
    word[1] = execType;
    return word;
  };
  const erc7579 = (callType: number, payload: Uint8Array, execType = 0) => encodeCall("execute(bytes32,bytes)", [mode(callType, execType), payload]);

  test("ERC-7579 single: target ‖ value ‖ calldata", () => {
    const view = read(erc7579(0x00, concatBytes([addr(TOKEN), bigintToBytes(9n, 32), transfer()]), 0x01))!;
    expect(view.mode).toEqual({ callType: "0x00", execType: "0x01" });
    expect(view.args.map((a) => `${a.name!.text}=${(a.value as LeafView).display}`).slice(1, 3)).toEqual([`to=${TOKEN}`, "value=9"]);
    expect((view.args[3]!.value as LeafView).decoded!.function.text).toBe("transfer(address,uint256)");
    expect((view.args[4]!.value as LeafView).display).toBe("0");
    // The page reads all of this mode word (bytes 2–31 are zero): not opaque, even from a literal.
    expect((view.args[0]!.value as LeafView).opaque).toBeUndefined();
    // Anything in bytes 2–31 (a mode selector, a payload) is not read: opaque from a literal.
    const selector = mode(0x00);
    selector[6] = 0xab;
    const other = read(encodeCall("execute(bytes32,bytes)", [selector, concatBytes([addr(TOKEN), bigintToBytes(9n, 32), transfer()])]))!;
    expect((other.args[0]!.value as LeafView).opaque).toBe(true);
    expect(readCalldata(encodeCall("execute(bytes32,bytes)", [selector, concatBytes([addr(TOKEN), bigintToBytes(9n, 32)])]), { ...top, markOpaque: false })!.args[0]!.value).not.toHaveProperty("opaque");
    // An empty calldata is a plain value transfer; shorter than 52 bytes is not read.
    expect(read(erc7579(0x00, concatBytes([addr(BOB), bigintToBytes(1n, 32)])))).not.toBeNull();
    expect(read(erc7579(0x00, concatBytes([addr(BOB), bigintToBytes(1n, 31)])))).toBeNull();
  });

  test("ERC-7579 batch: abi.encode((address,uint256,bytes)[]), exactly", () => {
    const payload = abiEncode([parseAbiType("(address,uint256,bytes)[]")], [[[addr(TOKEN), 0n, transfer()], [addr(BOB), 1n, new Uint8Array()]]]);
    const view = read(erc7579(0x01, payload))!;
    expect(view.entries!.length).toBe(2);
    expect(view.args.map((a) => a.name!.text)).toEqual(["mode"]);
    expect(read(erc7579(0x01, concatBytes([payload, Uint8Array.of(0)])))).toBeNull();
    expect(read(erc7579(0x01, transfer()))).toBeNull();
  });

  test("ERC-7579 delegatecall: target ‖ calldata, under the delegatecall rules", () => {
    const batch = multiSend([{ op: 0, to: TOKEN, data: transfer() }]);
    const view = read(erc7579(0xff, concatBytes([addr(MULTI_SEND), batch])))!;
    expect(view.summary).toBe(`Account executes: delegatecall to MultiSend 1.4.1 ${MULTI_SEND}`);
    expect((view.args[2]!.value as LeafView).decoded!.entries!.length).toBe(1);
    expect((view.args[3]!.value as LeafView).display).toBe("1");
    expect(refusal(() => read(erc7579(0xff, concatBytes([addr(CAROL), batch]))))).toBe("delegatecall_target");
    expect(refusal(() => read(erc7579(0xff, concatBytes([addr(MULTI_SEND), transfer()]))))).toBe("delegatecall_data");
    expect(refusal(() => read(erc7579(0xff, addr(MULTI_SEND))))).toBe("delegatecall_data");
    expect(read(erc7579(0xff, hexToBytes("0x1234")))).toBeNull();
  });

  test("ERC-7579: any other call type is not read", () => {
    for (const callType of [0x02, 0xfe]) {
      expect(read(erc7579(callType, concatBytes([addr(TOKEN), new Uint8Array(32), transfer()])))).toBeNull();
    }
  });

  test("the depth limit holds for every account interface", () => {
    let data = transfer();
    for (let i = 0; i < MAX_EXECUTION_DEPTH; i++) data = encodeCall("execute(address,uint256,bytes)", [addr(TOKEN), 0n, data]);
    expect(read(data)).not.toBeNull();
    expect(read(encodeCall("execute(address,uint256,bytes)", [addr(TOKEN), 0n, data]))).not.toBeNull(); // the 9th is shown, unread
    // The batch is depth 1, so of the 8 executions in its entry the last is depth 9: not read.
    let view: CallView = read(encodeCall("executeBatch((address,uint256,bytes)[])", [[[addr(TOKEN), 0n, data]]]))!;
    view = (view.entries![0]!.items[2]!.value as LeafView).decoded!;
    for (let i = 2; i < MAX_EXECUTION_DEPTH; i++) view = (view.args[2]!.value as LeafView).decoded!;
    const last = view.args[2]!.value as LeafView;
    expect(last.decoded).toBeUndefined();
    expect(last.opaque).toBe(true);
  });
});

describe("the dangerous list", () => {
  test("Coinbase Smart Wallet, UUPS, ERC-7579 and Safe 1.5.0 calls that change who controls the account", () => {
    const calls: [string, AbiValue[]][] = [
      ["addOwnerPublicKey(bytes32,bytes32)", [new Uint8Array(32).fill(1), new Uint8Array(32).fill(2)]],
      ["addOwnerAddress(address)", [addr(BOB)]],
      ["removeOwnerAtIndex(uint256,bytes)", [1n, abiEncode([{ kind: "address" }], [addr(BOB)])]],
      ["removeLastOwner(uint256,bytes)", [0n, abiEncode([{ kind: "address" }], [addr(BOB)])]],
      ["upgradeToAndCall(address,bytes)", [addr(CAROL), new Uint8Array()]],
      ["upgradeTo(address)", [addr(CAROL)]],
      ["installModule(uint256,address,bytes)", [1n, addr(CAROL), new Uint8Array()]],
      ["uninstallModule(uint256,address,bytes)", [1n, addr(CAROL), new Uint8Array()]],
      ["setModuleGuard(address)", [addr(CAROL)]],
    ];
    for (const [signature, args] of calls) {
      const view = read(encodeCall(signature, args))!;
      expect(`${signature} ${view.dangerous}`).toBe(`${signature} true`);
      expect(view.function).toEqual({ text: signature, source: "page" });
    }
    // Found at any depth, e.g. inside a Kernel single call.
    const inner = encodeCall("upgradeTo(address)", [addr(CAROL)]);
    const view = read(encodeCall("execute(bytes32,bytes)", [new Uint8Array(32), concatBytes([addr(TOKEN), new Uint8Array(32), inner])]))!;
    expect((view.args[3]!.value as LeafView).decoded!.dangerous).toBe(true);
  });

  test("key words of addOwnerPublicKey are opaque when the calldata is a literal", () => {
    const data = encodeCall("addOwnerPublicKey(bytes32,bytes32)", [new Uint8Array(32).fill(1), new Uint8Array(32).fill(2)]);
    expect(read(data)!.args.map((a) => (a.value as LeafView).opaque)).toEqual([true, true]);
    expect(readCalldata(data, { ...top, markOpaque: false })!.args.map((a) => (a.value as LeafView).opaque)).toEqual([undefined, undefined]);
  });
});

describe("account creation (SPEC §5)", () => {
  const FACTORY = "0x4e1dcf7ad4e460cfd30791ccc4f9c8a4f820ec67";
  const SINGLETON = "0x29fcb43b46531bca003ddc8fcb67ffe91900c762";
  const MODULE_SETUP = "0x2dd68b007b46fbe91b9a7c3eda5a7a1063cb5b47";
  const SIGNER = "0x94a4f6affbd8975951142c3999aeab7ecee555c2";
  const enableModules = encodeCall("enableModules(address[])", [[addr(CAROL)]]);
  const setup = (to: string, data: Uint8Array, payment = 0n) =>
    encodeCall(SAFE_SETUP, [[addr(SIGNER)], 1n, addr(to), data, addr(CAROL), addr(ZERO_ADDRESS), payment, addr(ZERO_ADDRESS)]);
  const initCode = (initializer: Uint8Array) => concatBytes([addr(FACTORY), encodeCall(CREATE_PROXY, [addr(SINGLETON), initializer, 42n])]);
  const delegateBatch = multiSend([
    { op: 1, to: MODULE_SETUP, data: enableModules },
    { op: 1, to: SIGNER, data: hexToBytes("0x0dd9692f") },
  ]);
  const fromLiteral = () => true;

  test("read whole: factory, singleton, owners, threshold, setup call, fallback handler, payment", () => {
    const view = readCreation(initCode(setup(MULTI_SEND, delegateBatch)), fromLiteral)!;
    expect(view.creation).toEqual({ factory: FACTORY });
    expect(view.function).toEqual({ text: CREATE_PROXY, source: "page" });
    const initializer = view.args[1]!.value as LeafView;
    expect(initializer.opaque).toBeUndefined();
    const s = initializer.decoded!;
    expect(s.args.map((a) => a.name!.text)).toEqual(["owners", "threshold", "to", "data", "fallbackHandler", "paymentToken", "payment", "paymentReceiver"]);
    expect((s.args[0]!.value as ListView).items.map((i) => (i.value as LeafView).display)).toEqual([SIGNER]);
    const batch = (s.args[3]!.value as LeafView).decoded!;
    // Delegatecall entries are shown with their operation and not refused.
    expect(batch.entries!.map((e) => (e.items[0]!.value as LeafView).display)).toEqual(["1", "1"]);
    // enableModules at SafeModuleSetup is read (SPEC §5): CAROL is not the ERC-4337 module, so dangerous.
    // The second entry is a bare selector: not read, and 4 bytes or fewer is not opaque.
    expect(batch.entries!.map((e) => (e.items[4]!.value as LeafView).decoded?.dangerous)).toEqual([true, undefined]);
    expect(batch.entries!.map((e) => (e.items[4]!.value as LeafView).opaque)).toEqual([undefined, undefined]);
  });

  test("the setup target need not be on the delegatecall list; any setup data is accepted", () => {
    expect(readCreation(initCode(setup(CAROL, delegateBatch)), fromLiteral)).not.toBeNull();
    const plain = readCreation(initCode(setup(CAROL, enableModules)), fromLiteral)!;
    const data = (plain.args[1]!.value as LeafView).decoded!.args[3]!.value as LeafView;
    expect(data.decoded).toBeUndefined();
    expect(data.opaque).toBe(true);
    expect(readCreation(initCode(setup(ZERO_ADDRESS, new Uint8Array())), fromLiteral)).not.toBeNull();
  });

  test("bad_operation still holds for setup entries, and rules inside their data apply as usual", () => {
    expect(refusal(() => readCreation(initCode(setup(MULTI_SEND, multiSend([{ op: 2, to: CAROL, data: new Uint8Array() }]))), fromLiteral))).toBe("bad_operation");
    const inner = multiSend([{ op: 0, to: BOB, data: execute(CAROL, multiSend([]), "1") }]);
    expect(refusal(() => readCreation(initCode(setup(MULTI_SEND, inner)), fromLiteral))).toBe("delegatecall_target");
  });

  test("anything else is not a creation", () => {
    expect(readCreation(new Uint8Array(), fromLiteral)).toBeNull();
    expect(readCreation(addr(FACTORY), fromLiteral)).toBeNull();
    // Another factory call (Coinbase createAccount), a non-setup initializer, trailing bytes.
    const coinbase = concatBytes([addr(FACTORY), encodeCall("createAccount(bytes[],uint256)", [[new Uint8Array(64)], 0n])]);
    expect(readCreation(coinbase, fromLiteral)).toBeNull();
    expect(readCreation(initCode(transfer()), fromLiteral)).toBeNull();
    expect(readCreation(concatBytes([initCode(setup(MULTI_SEND, delegateBatch)), Uint8Array.of(0)]), fromLiteral)).toBeNull();
    expect(creationRegions(coinbase)).toBeNull();
  });

  test("the same setup batch outside a creation is an execution, and refused", () => {
    expect(refusal(() => read(execute(MULTI_SEND, delegateBatch, "1")))).toBe("delegatecall_target");
    expect(refusal(() => read(delegateBatch))).toBe("delegatecall_target");
    const listed = multiSend([{ op: 1, to: MULTI_SEND, data: multiSend([]) }]);
    expect(refusal(() => read(execute(MULTI_SEND, listed, "1")))).toBe("delegatecall_in_batch");
    expect(readCreation(initCode(setup(MULTI_SEND, listed)), fromLiteral)).not.toBeNull();
  });
});

import { describe, expect, test } from "bun:test";
import { bytesToHex, concatBytes, hexToBytes, utf8Encode } from "./bytes.ts";
import { RecipeError } from "./errors.ts";
import { evaluate, MAX_LEVELS, MAX_STEPS } from "./evaluate.ts";
import { keccak256 } from "./keccak256.ts";
import { sha256 } from "./sha256.ts";

const hex = (bytes: Uint8Array) => bytesToHex(bytes);
const run = (recipe: unknown) => hex(evaluate(recipe));

function expectCode(recipe: unknown, code: string, reason?: string): void {
  try {
    evaluate(recipe);
  } catch (error) {
    expect(error).toBeInstanceOf(RecipeError);
    expect((error as RecipeError).code).toBe(code as RecipeError["code"]);
    if (reason !== undefined) {
      expect((error as RecipeError).reason).toBe(reason);
    }
    return;
  }
  throw new Error(`expected a RecipeError for ${JSON.stringify(recipe).slice(0, 200)}`);
}

const ADDRESS_A = "0x1000000000000000000000000000000000000001";
const ADDRESS_B = "0x2000000000000000000000000000000000000002";

// A step that may not be at the top (call, abi, packed) is checked through keccak256 of its result.
const raw = (step: unknown) => run({ op: "keccak256", data: step });
const keccakHex = (h: string) => hex(keccak256(hexToBytes(h)));

describe("each step alone", () => {
  test("keccak256 and sha256 of hex data", () => {
    expect(run({ op: "keccak256", data: "0x" })).toBe("0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
    expect(run({ op: "keccak256", data: "0x616263" })).toBe(
      "0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45",
    );
    expect(run({ op: "sha256", data: "0x616263" })).toBe("0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  // ethers.js documentation, hashMessage("Hello World"); also `cast hash-message "Hello World"`.
  test('eip191 of "Hello World"', () => {
    expect(run({ op: "eip191", message: "0x48656c6c6f20576f726c64" })).toBe(
      "0xa1de988600a42c4b4ab089b619297c17d53cffae5d5120d82d8a92d0bb3b78f2",
    );
  });

  test("eip191 uses the decimal byte length", () => {
    const message = new Uint8Array(100).fill(7);
    const expected = keccak256(concatBytes([utf8Encode("\x19Ethereum Signed Message:\n100"), message]));
    expect(run({ op: "eip191", message: hex(message) })).toBe(hex(expected));
  });

  test("call: selector ‖ abi.encode(args)", () => {
    const calldata =
      "0xa9059cbb" +
      "000000000000000000000000" + ADDRESS_B.slice(2) +
      "000000000000000000000000000000000000000000000000000000003b9aca00";
    expect(raw({ op: "call", function: "transfer(address,uint256)", args: [ADDRESS_B, "1000000000"] })).toBe(
      keccakHex(calldata),
    );
    expect(
      raw({ op: "call", function: "transfer(address,uint256)", args: [ADDRESS_B, "1000000000"], names: ["to", "amount"] }),
    ).toBe(keccakHex(calldata));
  });

  test("call with no parameters is the selector alone", () => {
    expect(raw({ op: "call", function: "totalSupply()", args: [] })).toBe(keccakHex("0x18160ddd"));
  });

  test("call with a tuple argument", () => {
    const expected =
      "0x" +
      hex(keccak256(utf8Encode("f((address,uint256))"))).slice(2, 10) +
      "000000000000000000000000" + ADDRESS_A.slice(2) +
      "0000000000000000000000000000000000000000000000000000000000000002";
    expect(raw({ op: "call", function: "f((address,uint256))", args: [[ADDRESS_A, "2"]] })).toBe(keccakHex(expected));
  });

  test("abi", () => {
    expect(raw({ op: "abi", items: [{ type: "uint8", value: "1" }, { type: "bool", value: false, name: "flag" }] })).toBe(
      keccakHex(
        "0x0000000000000000000000000000000000000000000000000000000000000001" +
          "0000000000000000000000000000000000000000000000000000000000000000",
      ),
    );
    expect(raw({ op: "abi", items: [] })).toBe(keccakHex("0x"));
  });

  test("packed, with and without a length prefix", () => {
    expect(
      raw({
        op: "packed",
        items: [
          { type: "uint16", value: "258" },
          { type: "bytes", value: "0xaabb", lengthPrefix: "uint256" },
          { type: "bytes", value: "0xcc", name: "tail" },
        ],
      }),
    ).toBe(keccakHex("0x0102" + "0000000000000000000000000000000000000000000000000000000000000002" + "aabb" + "cc"));
  });
});

// Recipes shaped like EXAMPLES.md, with concrete values. Digests cross-checked against
// viem 2.52 (hashTypedData, hashMessage, encodeFunctionData, encodeAbiParameters,
// encodePacked), run outside this repository.
describe("nested recipes (EXAMPLES.md shapes)", () => {
  test('1. Safe account signs "Hello" (SPEC §3.1 example)', () => {
    const recipe = {
      op: "eip712",
      domain: { chainId: 1, verifyingContract: ADDRESS_A },
      types: { SafeMessage: [{ name: "message", type: "bytes" }] },
      primaryType: "SafeMessage",
      message: {
        message: { op: "abi", items: [{ type: "bytes32", value: { op: "eip191", message: "0x48656c6c6f" } }] },
      },
    };
    expect(run(recipe)).toBe("0xbb8725f2da8d5c040a615dfde4a67b9e01d9c4c6c0d40a36eb163e642b3887bf");
  });

  test("2. Safe 4337 account sends 1,000 USDC", () => {
    const recipe = {
      op: "eip712",
      domain: { chainId: 1, verifyingContract: ADDRESS_B },
      types: {
        SafeOp: [
          { name: "safe", type: "address" },
          { name: "nonce", type: "uint256" },
          { name: "initCode", type: "bytes" },
          { name: "callData", type: "bytes" },
          { name: "verificationGasLimit", type: "uint128" },
          { name: "callGasLimit", type: "uint128" },
          { name: "preVerificationGas", type: "uint256" },
          { name: "maxPriorityFeePerGas", type: "uint128" },
          { name: "maxFeePerGas", type: "uint128" },
          { name: "paymasterAndData", type: "bytes" },
          { name: "validAfter", type: "uint48" },
          { name: "validUntil", type: "uint48" },
          { name: "entryPoint", type: "address" },
        ],
      },
      primaryType: "SafeOp",
      message: {
        safe: ADDRESS_A,
        nonce: "7",
        initCode: "0x",
        callData: {
          op: "call",
          function: "executeUserOp(address,uint256,bytes,uint8)",
          args: [
            "0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48",
            "0",
            {
              op: "call",
              function: "transfer(address,uint256)",
              args: ["0x3000000000000000000000000000000000000003", "1000000000"],
            },
            "0",
          ],
        },
        verificationGasLimit: "100000",
        callGasLimit: "200000",
        preVerificationGas: "50000",
        maxPriorityFeePerGas: "1000000000",
        maxFeePerGas: "30000000000",
        paymasterAndData: "0x",
        validAfter: "0",
        validUntil: "1800001800",
        entryPoint: "0x0000000071727de22e5e9d8baf0edac6f37da032",
      },
    };
    expect(run(recipe)).toBe("0x1929baa45af0dbbcca205fc7e0d64181be3e19b29d4d043d677b6be1c0971a53");
  });

  test("3. eip712 preimage nested as bytes inside SafeMessage", () => {
    const inner = {
      op: "eip712",
      output: "preimage",
      domain: { chainId: 1, verifyingContract: ADDRESS_B },
      types: { T: [{ name: "x", type: "uint256" }] },
      primaryType: "T",
      message: { x: "1" },
    };
    // The evaluator applies no §5 rule, so keccak256 over the preimage shows it hashes to the digest.
    const { output: _output, ...asHash } = inner;
    expect(run({ op: "keccak256", data: inner })).toBe(run(asHash));
    const outer = (message: unknown) => ({
      op: "eip712",
      domain: { chainId: 1, verifyingContract: ADDRESS_A },
      types: { SafeMessage: [{ name: "message", type: "bytes" }] },
      primaryType: "SafeMessage",
      message: { message },
    });
    expect(run(outer(inner))).not.toBe(run(outer(asHash)));
    expect(run(outer(inner)).length).toBe(66);
  });

  test("4. registry proof: keccak256 over abi, with a nested bytes32 step", () => {
    const recipe = {
      op: "keccak256",
      data: {
        op: "abi",
        items: [
          { name: "chainId", type: "uint256", value: "1" },
          { name: "registry", type: "address", value: ADDRESS_B },
          { name: "rpId", type: "string", value: "example.com" },
          { name: "publicKey", type: "bytes", value: "0x04aabb" },
          {
            name: "binding",
            type: "bytes32",
            value: {
              op: "keccak256",
              data: {
                op: "abi",
                items: [
                  { name: "groupPublicKey", type: "bytes", value: "0x0a0b" },
                  { name: "attestation", type: "bytes", value: "0x0c" },
                ],
              },
            },
          },
        ],
      },
    };
    expect(run(recipe)).toBe("0xe7a7d9d0e83b26241d1718825a568cdf6fa4fbf8b5f6eeb845524f01d7b3c953");
  });

  test("sign-in: keccak256 over packed label and nonce", () => {
    const recipe = {
      op: "keccak256",
      data: {
        op: "packed",
        items: [
          { name: "label", type: "string", value: "Sign in to Vela" },
          { name: "nonce", type: "bytes32", value: "0x" + "42".repeat(32) },
        ],
      },
    };
    expect(run(recipe)).toBe("0xd49283f4ba1194cb301ba04595d44787086117b979c63011b39461baf73c5240");
  });
});

describe("a step in a value position", () => {
  const step32 = { op: "sha256", data: "0x" };
  const sha256Empty = sha256(new Uint8Array(0));
  const abiOf = (type: string, value: unknown) => ({ op: "keccak256", data: { op: "abi", items: [{ type, value }] } });

  test("stands for bytes, bytes32 and uint256 when it yields 32 bytes", () => {
    expect(run(abiOf("bytes32", step32))).toBe(run(abiOf("bytes32", hex(sha256Empty))));
    expect(run(abiOf("bytes", step32))).toBe(run(abiOf("bytes", hex(sha256Empty))));
    const asInteger = BigInt(hex(sha256Empty)).toString(10);
    expect(run(abiOf("uint256", step32))).toBe(run(abiOf("uint256", asInteger)));
  });

  test("stands for bytesN only when it yields exactly N bytes", () => {
    const fourBytes = { op: "call", function: "totalSupply()", args: [] };
    expect(run(abiOf("bytes4", fourBytes))).toBe(run(abiOf("bytes4", "0x18160ddd")));
    expectCode(abiOf("bytes31", step32), "malformed", "step_length");
    expectCode(abiOf("bytes32", fourBytes), "malformed", "step_length");
    expectCode(abiOf("uint256", fourBytes), "malformed", "step_length");
  });

  test("may not stand for any other type", () => {
    for (const type of ["address", "bool", "string", "uint128", "int256", "uint8"]) {
      expectCode(abiOf(type, step32), "malformed", "step_not_allowed");
    }
  });

  test("an array of steps", () => {
    expect(run(abiOf("bytes32[]", [step32, step32]))).toBe(run(abiOf("bytes32[]", [hex(sha256Empty), hex(sha256Empty)])));
  });

  test("an EIP-712 domain salt may be a step", () => {
    const recipe = (salt: unknown) => ({ op: "eip712", domain: { salt }, types: { E: [] }, primaryType: "E", message: {} });
    expect(run(recipe(step32))).toBe(run(recipe(hex(sha256Empty))));
  });
});

describe("literals are strict", () => {
  const abiOf = (type: string, value: unknown) => ({ op: "keccak256", data: { op: "abi", items: [{ type, value }] } });

  test("hex must be lowercase 0x with an even number of digits", () => {
    for (const value of ["0X01", "0xAB", "0xaB", "01", "0x1", "0x0g", "", "x01", " 0x01", "0x01 "]) {
      expectCode({ op: "keccak256", data: value }, "malformed", "bad_hex");
      expectCode(abiOf("bytes", value), "malformed", "bad_hex");
    }
    expectCode(abiOf("address", "0x" + "AB".repeat(20)), "malformed", "bad_hex");
  });

  test("addresses and bytesN must have their exact length", () => {
    expectCode(abiOf("address", "0x" + "ab".repeat(19)), "malformed", "wrong_length");
    expectCode(abiOf("address", "0x" + "ab".repeat(21)), "malformed", "wrong_length");
    expectCode(abiOf("bytes32", "0x" + "ab".repeat(31)), "malformed", "wrong_length");
    expectCode(abiOf("bytes1", "0x"), "malformed", "wrong_length");
  });

  test("integers are canonical decimal strings", () => {
    for (const value of ["01", "+1", "-0", "1.0", "1e3", "0x10", " 1", "1 ", "", "١"]) {
      expectCode(abiOf("int256", value), "malformed", "bad_decimal");
    }
    expectCode(abiOf("uint256", "-1"), "malformed", "bad_decimal");
    expect(() => evaluate(abiOf("int8", "-128"))).not.toThrow();
    expect(() => evaluate(abiOf("uint256", "0"))).not.toThrow();
  });

  test("a JSON number is not an integer value", () => {
    expectCode(abiOf("uint256", 1), "malformed", "type_mismatch");
    expectCode(abiOf("uint8", 0), "malformed", "type_mismatch");
    expectCode(
      { op: "keccak256", data: { op: "call", function: "f(uint8)", args: [0] } },
      "malformed",
      "type_mismatch",
    );
  });

  test("integers out of range are refused", () => {
    expectCode(abiOf("uint8", "256"), "malformed", "out_of_range");
    expectCode(abiOf("int8", "128"), "malformed", "out_of_range");
    expectCode(abiOf("int8", "-129"), "malformed", "out_of_range");
    expectCode(abiOf("uint256", (1n << 256n).toString()), "malformed", "out_of_range");
    expectCode(abiOf("uint256", "9".repeat(5000)), "malformed", "out_of_range");
    expect(() => evaluate(abiOf("uint256", ((1n << 256n) - 1n).toString()))).not.toThrow();
  });

  test("bool, string and arrays must have the right JSON kind", () => {
    expectCode(abiOf("bool", "true"), "malformed", "type_mismatch");
    expectCode(abiOf("bool", 1), "malformed", "type_mismatch");
    expectCode(abiOf("string", 5), "malformed", "type_mismatch");
    expectCode(abiOf("bytes", 5), "malformed", "type_mismatch");
    expectCode(abiOf("address", null), "malformed", "type_mismatch");
    expectCode(abiOf("uint8[]", "1"), "malformed", "type_mismatch");
    expectCode(abiOf("uint8[2]", ["1"]), "malformed", "wrong_length");
    expectCode(abiOf("(uint8,bool)", { a: "1" }), "malformed", "type_mismatch");
    expectCode(abiOf("(uint8,bool)", ["1"]), "malformed", "tuple_arity");
  });

  test("strings must be valid Unicode", () => {
    expectCode(abiOf("string", "\ud800"), "malformed", "lone_surrogate");
  });
});

describe("step fields are strict", () => {
  test("unknown fields are malformed in every step", () => {
    const steps = [
      { op: "keccak256", data: "0x" },
      { op: "sha256", data: "0x" },
      { op: "eip191", message: "0x" },
      { op: "eip712", domain: {}, types: { E: [] }, primaryType: "E", message: {} },
    ];
    for (const step of steps) {
      expectCode({ ...step, extra: 1 }, "malformed", "unknown_field");
    }
    const nested = [
      { op: "call", function: "f()", args: [] },
      { op: "abi", items: [] },
      { op: "packed", items: [] },
    ];
    for (const step of nested) {
      expect(() => evaluate({ op: "keccak256", data: step })).not.toThrow();
      expectCode({ op: "keccak256", data: { ...step, extra: 1 } }, "malformed", "unknown_field");
    }
    expectCode({ op: "keccak256", data: "0x", __proto__x: 1 }, "malformed", "unknown_field");
    expectCode(JSON.parse('{"op":"keccak256","data":"0x","__proto__":{}}'), "malformed", "unknown_field");
  });

  test("missing fields are malformed", () => {
    expectCode({ op: "keccak256" }, "malformed", "missing_field");
    expectCode({ data: "0x" }, "malformed", "missing_field");
    expectCode({ op: "eip712", domain: {}, types: { E: [] }, primaryType: "E" }, "malformed", "missing_field");
    expectCode({ op: "keccak256", data: { op: "call", function: "f()" } }, "malformed", "missing_field");
  });

  test("unknown fields in items are malformed", () => {
    expectCode({ op: "keccak256", data: { op: "abi", items: [{ type: "uint8", value: "1", note: "x" }] } }, "malformed", "unknown_field");
    expectCode(
      { op: "keccak256", data: { op: "abi", items: [{ type: "bytes", value: "0x", lengthPrefix: "uint256" }] } },
      "malformed",
      "unknown_field",
    );
    expectCode({ op: "keccak256", data: { op: "abi", items: [{ type: "uint8" }] } }, "malformed", "missing_field");
    expectCode({ op: "keccak256", data: { op: "abi", items: [{ type: "uint8", value: "1", name: 3 }] } }, "malformed", "bad_name");
    expectCode({ op: "keccak256", data: { op: "abi", items: [{ type: 8, value: "1" }] } }, "malformed", "bad_type");
    expectCode({ op: "keccak256", data: { op: "abi", items: {} } }, "malformed", "bad_items");
    expectCode({ op: "keccak256", data: { op: "abi", items: ["0x"] } }, "malformed", "bad_item");
  });

  test("lengthPrefix is only uint256, only on bytes, only in packed", () => {
    const packed = (item: unknown) => ({ op: "keccak256", data: { op: "packed", items: [item] } });
    expectCode(packed({ type: "bytes", value: "0x", lengthPrefix: "uint32" }), "malformed", "bad_length_prefix");
    expectCode(packed({ type: "bytes", value: "0x", lengthPrefix: true }), "malformed", "bad_length_prefix");
    expectCode(packed({ type: "string", value: "", lengthPrefix: "uint256" }), "malformed", "bad_length_prefix");
    expectCode(packed({ type: "bytes32", value: "0x" + "00".repeat(32), lengthPrefix: "uint256" }), "malformed", "bad_length_prefix");
  });

  test("packed rejects tuples and nested arrays as unsupported", () => {
    const packed = (type: string, value: unknown) => ({ op: "keccak256", data: { op: "packed", items: [{ type, value }] } });
    expectCode(packed("(uint8,uint8)", ["1", "2"]), "unsupported", "packed_type");
    expectCode(packed("uint8[][]", [["1"]]), "unsupported", "packed_type");
    expectCode(packed("string[]", ["a"]), "unsupported", "packed_type");
  });

  test("call: function, args, names", () => {
    const call = (fields: object) => ({ op: "keccak256", data: { op: "call", ...fields } });
    expectCode(call({ function: "transfer(address, uint256)", args: [ADDRESS_A, "1"] }), "malformed", "bad_type");
    expectCode(call({ function: "transfer(address to,uint256 amount)", args: [ADDRESS_A, "1"] }), "malformed");
    expectCode(call({ function: 1, args: [] }), "malformed", "bad_function");
    expectCode(call({ function: "f(uint8)", args: "1" }), "malformed", "bad_args");
    expectCode(call({ function: "f(uint8)", args: [] }), "malformed", "arg_count");
    expectCode(call({ function: "f(uint8)", args: ["1", "2"] }), "malformed", "arg_count");
    expectCode(call({ function: "f(uint8)", args: ["1"], names: [] }), "malformed", "bad_names");
    expectCode(call({ function: "f(uint8)", args: ["1"], names: [1] }), "malformed", "bad_names");
    expectCode(call({ function: "f(uint8)", args: ["1"], names: "x" }), "malformed", "bad_names");
    expectCode(call({ function: "f(fixed128x18)", args: ["1"] }), "unsupported", "unsupported_type");
  });

  test("a step must be an object with a string op", () => {
    expectCode(null, "malformed", "not_a_step");
    expectCode([], "malformed", "not_a_step");
    expectCode("0x", "malformed", "not_a_step");
    expectCode({ op: 1, data: "0x" }, "malformed", "bad_op");
    expectCode({ op: "keccak256", data: { data: "0x" } }, "malformed", "missing_field");
  });
});

describe("op", () => {
  test("an unknown op is unsupported, at the top and nested", () => {
    expectCode({ op: "sha3", data: "0x" }, "unsupported", "unknown_op");
    expectCode({ op: "keccak256", data: { op: "blake2", data: "0x" } }, "unsupported", "unknown_op");
    expectCode({ op: "toString", data: "0x" }, "unsupported", "unknown_op");
    expectCode({ op: "__proto__", data: "0x" }, "unsupported", "unknown_op");
  });

  test("text is the challenge itself, only at the top, and never 32 bytes", () => {
    expect(bytesToHex(evaluate({ op: "text", text: "vela-recover-1700000000000" }))).toBe(
      "0x76656c612d7265636f7665722d31373030303030303030303030",
    );
    expectCode({ op: "text", text: "" }, "malformed", "bad_text_length");
    expectCode({ op: "text", text: "a".repeat(32) }, "malformed", "bad_text_length");
    expectCode({ op: "text", text: "a".repeat(1025) }, "malformed", "bad_text_length");
    expect(evaluate({ op: "text", text: "a".repeat(1024) }).length).toBe(1024);
    expectCode({ op: "text", text: 1 }, "malformed", "bad_text");
    expectCode({ op: "text", text: "a", extra: 1 }, "malformed", "unknown_field");
    expectCode({ op: "keccak256", data: { op: "text", text: "abc" } }, "malformed", "text_not_at_top");
  });

  test("an eip712 preimage may not be the challenge", () => {
    const step = { op: "eip712", domain: { chainId: 1 }, types: { T: [{ name: "a", type: "uint256" }] }, primaryType: "T", message: { a: "1" } };
    expect(evaluate(step).length).toBe(32);
    expectCode({ ...step, output: "preimage" }, "malformed", "top_preimage");
  });

  test("the top step must be eip712, eip191, keccak256, sha256, text or packed", () => {
    expectCode({ op: "call", function: "f()", args: [] }, "malformed", "bad_top_op");
    expectCode({ op: "abi", items: [] }, "malformed", "bad_top_op");
  });

  test("packed at the top is the challenge itself: 1 to 1024 bytes, never 32", () => {
    // Daimo: abi.encodePacked(uint48 validUntil, bytes32 userOpHash), 38 bytes.
    const daimo = { op: "packed", items: [{ type: "uint48", value: "1800001800" }, { type: "bytes32", value: { op: "keccak256", data: "0x" } }] };
    expect(bytesToHex(evaluate(daimo))).toBe("0x00006b49d908c5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
    expectCode({ op: "packed", items: [] }, "malformed", "bad_packed_length");
    expectCode({ op: "packed", items: [{ type: "bytes32", value: `0x${"11".repeat(32)}` }] }, "malformed", "bad_packed_length");
    expectCode({ op: "packed", items: [{ type: "uint128", value: "1" }, { type: "uint128", value: "2" }] }, "malformed", "bad_packed_length");
    expectCode({ op: "packed", items: [{ type: "bytes", value: `0x${"00".repeat(1025)}` }] }, "malformed", "bad_packed_length");
    expect(evaluate({ op: "packed", items: [{ type: "bytes", value: `0x${"00".repeat(1024)}` }] }).length).toBe(1024);
    expect(evaluate({ op: "packed", items: [{ type: "bytes31", value: `0x${"00".repeat(31)}` }] }).length).toBe(31);
    expect(evaluate({ op: "packed", items: [{ type: "bytes1", value: "0x01" }] }).length).toBe(1);
    // Nested, packed is unchanged: 32 bytes and empty results are fine there.
    expect(evaluate({ op: "keccak256", data: { op: "packed", items: [] } }).length).toBe(32);
    expect(() => evaluate({ op: "keccak256", data: { op: "packed", items: [{ type: "bytes32", value: `0x${"11".repeat(32)}` }] } })).not.toThrow();
  });
});

describe("eip712 step", () => {
  const base = {
    op: "eip712",
    domain: { chainId: 1 },
    types: { P: [{ name: "a", type: "uint8" }, { name: "q", type: "Q" }], Q: [{ name: "b", type: "bool" }] },
    primaryType: "P",
    message: { a: "1", q: { b: true } },
  };

  test("valid base case", () => {
    expect(() => evaluate(base)).not.toThrow();
  });

  test("message objects must have exactly the struct's keys", () => {
    expectCode({ ...base, message: { a: "1" } }, "malformed", "struct_keys");
    expectCode({ ...base, message: { a: "1", q: { b: true }, c: "2" } }, "malformed", "struct_keys");
    expectCode({ ...base, message: { a: "1", q: {} } }, "malformed", "struct_keys");
    expectCode({ ...base, message: { a: "1", q: { b: true, x: 1 } } }, "malformed", "struct_keys");
  });

  test("struct values must be objects", () => {
    expectCode({ ...base, message: { a: "1", q: [true] } }, "malformed", "type_mismatch");
    expectCode({ ...base, message: [] }, "malformed", "type_mismatch");
  });

  test("domain: only the five EIP712Domain fields", () => {
    expectCode({ ...base, domain: { chainId: 1, chain: 1 } }, "malformed", "unknown_field");
    expectCode({ ...base, domain: [] }, "malformed", "bad_domain");
    expectCode({ ...base, domain: { verifyingContract: "0x" + "AB".repeat(20) } }, "malformed", "bad_hex");
    expectCode({ ...base, domain: { name: 1 } }, "malformed", "type_mismatch");
  });

  test("domain.chainId: a non-negative safe integer number or a decimal string", () => {
    expect(run({ ...base, domain: { chainId: 137 } })).toBe(run({ ...base, domain: { chainId: "137" } }));
    expectCode({ ...base, domain: { chainId: -1 } }, "malformed", "out_of_range");
    expectCode({ ...base, domain: { chainId: 1.5 } }, "malformed", "out_of_range");
    expectCode({ ...base, domain: { chainId: 2 ** 53 } }, "malformed", "out_of_range");
    expectCode({ ...base, domain: { chainId: "01" } }, "malformed", "bad_decimal");
    expectCode({ ...base, domain: { chainId: true } }, "malformed", "type_mismatch");
  });

  test("output must be hash or preimage", () => {
    expectCode({ ...base, output: "digest" }, "malformed", "bad_output");
    expectCode({ ...base, output: null }, "malformed", "bad_output");
  });

  test("primaryType and types", () => {
    expectCode({ ...base, primaryType: 1 }, "malformed", "bad_primary_type");
    expectCode({ ...base, primaryType: "Q", message: { b: true } }, "malformed", "unused_type");
    expectCode({ ...base, types: { ...base.types, EIP712Domain: [] } }, "malformed", "domain_in_types");
  });

  test("a fixed-length array field must have its length", () => {
    const recipe = (values: unknown) => ({
      op: "eip712",
      domain: {},
      types: { A: [{ name: "xs", type: "uint8[2]" }] },
      primaryType: "A",
      message: { xs: values },
    });
    expect(() => evaluate(recipe(["1", "2"]))).not.toThrow();
    expectCode(recipe(["1"]), "malformed", "wrong_length");
    expectCode(recipe("12"), "malformed", "type_mismatch");
  });

  test("a struct with a field named op is still a struct", () => {
    const recipe = {
      op: "eip712",
      domain: {},
      types: { A: [{ name: "op", type: "string" }] },
      primaryType: "A",
      message: { op: "keccak256" },
    };
    expect(() => evaluate(recipe)).not.toThrow();
  });

  test("value nesting deeper than 32 levels is malformed", () => {
    const types = { N: [{ name: "kids", type: "N[]" }] };
    const nest = (depth: number): unknown => (depth === 1 ? { kids: [] } : { kids: [nest(depth - 1)] });
    // The message is level 1; each N[] array and each N inside adds one level.
    expect(() => evaluate({ op: "eip712", domain: {}, types, primaryType: "N", message: nest(16) })).not.toThrow();
    expectCode({ op: "eip712", domain: {}, types, primaryType: "N", message: nest(17) }, "malformed", "value_too_deep");
    expectCode({ op: "eip712", domain: {}, types, primaryType: "N", message: nest(5000) }, "malformed", "value_too_deep");
  });
});

describe("limits", () => {
  const chain = (levels: number): unknown => {
    let step: unknown = { op: "sha256", data: "0x" };
    for (let i = 1; i < levels; i++) {
      step = { op: "keccak256", data: step };
    }
    return step;
  };

  test(`at most ${MAX_LEVELS} levels`, () => {
    expect(() => evaluate(chain(MAX_LEVELS))).not.toThrow();
    expectCode(chain(MAX_LEVELS + 1), "malformed", "too_many_levels");
    expectCode(chain(100000), "malformed", "too_many_levels");
  });

  test(`at most ${MAX_STEPS} steps`, () => {
    // keccak256 → packed → n × sha256: n + 2 steps.
    const wide = (n: number) => ({
      op: "keccak256",
      data: { op: "packed", items: Array.from({ length: n }, () => ({ type: "bytes32", value: { op: "sha256", data: "0x" } })) },
    });
    expect(() => evaluate(wide(MAX_STEPS - 2))).not.toThrow();
    expectCode(wide(MAX_STEPS - 1), "malformed", "too_many_steps");
  });

  test("steps are counted across the whole tree", () => {
    // keccak256 → abi → two packed branches of a and b sha256 steps: 4 + a + b steps.
    const branch = (n: number) => ({
      type: "bytes",
      value: { op: "packed", items: Array.from({ length: n }, () => ({ type: "bytes32", value: { op: "sha256", data: "0x" } })) },
    });
    const recipe = (a: number, b: number) => ({ op: "keccak256", data: { op: "abi", items: [branch(a), branch(b)] } });
    expect(() => evaluate(recipe(2046, 2046))).not.toThrow();
    expectCode(recipe(2047, 2046), "malformed", "too_many_steps");
  });
});

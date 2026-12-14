import { describe, expect, test } from "bun:test";
import { abiEncode, abiEncodePacked, type AbiValue, functionSelector } from "./abi-encode.ts";
import { formatAbiType, parseAbiType, parseFunctionSignature } from "./abi-types.ts";
import { bytesToHex, hexToBytes, utf8Encode } from "./bytes.ts";
import { RecipeError } from "./errors.ts";

const hex = (bytes: Uint8Array) => bytesToHex(bytes);
const b = (h: string) => hexToBytes(h);
const words = (...parts: string[]) => "0x" + parts.join("");

function expectCode(run: () => unknown, code: string, reason?: string): void {
  try {
    run();
  } catch (error) {
    expect(error).toBeInstanceOf(RecipeError);
    expect((error as RecipeError).code).toBe(code as RecipeError["code"]);
    if (reason !== undefined) {
      expect((error as RecipeError).reason).toBe(reason);
    }
    return;
  }
  throw new Error("expected a RecipeError");
}

function encodeCall(signature: string, values: AbiValue[]): string {
  const { params } = parseFunctionSignature(signature);
  return hex(functionSelector(signature)) + hex(abiEncode(params, values)).slice(2);
}

describe("type strings", () => {
  test("canonical types round-trip", () => {
    for (const text of [
      "uint8", "uint256", "int8", "int256", "address", "bool", "string", "bytes", "bytes1", "bytes32",
      "uint256[]", "uint256[3]", "bytes32[2][]", "(address,uint256)", "(address,(bool,bytes)[])[2]",
    ]) {
      expect(formatAbiType(parseAbiType(text))).toBe(text);
    }
  });

  test("non-canonical or invalid types are malformed", () => {
    for (const text of [
      "uint", "int", "byte", "uint7", "uint0", "uint264", "uint08", "bytes0", "bytes33", "bytes01",
      "Uint256", "uint256 ", " uint256", "uint256[0]", "uint256[01]", "uint256[", "uint256]", "()",
      "(uint256,)", "(,uint256)", "(uint256", "address payable", "", "string[-1]", "tuple",
    ]) {
      expectCode(() => parseAbiType(text), "malformed");
    }
  });

  test("fixed point and function types are unsupported", () => {
    for (const text of ["fixed", "ufixed", "fixed128x18", "ufixed8x1", "function"]) {
      expectCode(() => parseAbiType(text), "unsupported", "unsupported_type");
    }
  });

  test("nesting deeper than 32 levels is malformed", () => {
    expect(() => parseAbiType("uint8" + "[]".repeat(31))).not.toThrow();
    expectCode(() => parseAbiType("uint8" + "[]".repeat(32)), "malformed", "type_too_deep");
    expect(() => parseAbiType("(".repeat(31) + "uint8" + ")".repeat(31))).not.toThrow();
    expectCode(() => parseAbiType("(".repeat(40) + "uint8" + ")".repeat(40)), "malformed", "type_too_deep");
    expectCode(() => parseAbiType("(".repeat(100000)), "malformed", "type_too_deep");
  });

  test("function signatures", () => {
    expect(parseFunctionSignature("transfer(address,uint256)").params.map(formatAbiType)).toEqual(["address", "uint256"]);
    expect(parseFunctionSignature("noArgs()").params).toEqual([]);
    for (const text of [
      "transfer(address, uint256)", "transfer (address,uint256)", "transfer(address to,uint256 amount)",
      "transfer(address,uint)", "1transfer(address)", "transfer", "transfer(address)x", "(address)", "f(())",
    ]) {
      expectCode(() => parseFunctionSignature(text), "malformed");
    }
  });
});

describe("function selectors", () => {
  // ERC-20 (EIP-20) selectors.
  test("ERC-20", () => {
    expect(hex(functionSelector("transfer(address,uint256)"))).toBe("0xa9059cbb");
    expect(hex(functionSelector("approve(address,uint256)"))).toBe("0x095ea7b3");
    expect(hex(functionSelector("balanceOf(address)"))).toBe("0x70a08231");
  });
});

// Examples from the Solidity documentation, "Contract ABI Specification" → "Examples"
// and "Use of Dynamic Types". Also reproduced with Foundry `cast calldata`.
describe("abi.encode: Solidity documentation examples", () => {
  test("baz(uint32,bool) with 69, true", () => {
    expect(encodeCall("baz(uint32,bool)", [69n, true])).toBe(
      words(
        "cdcd77c0",
        "0000000000000000000000000000000000000000000000000000000000000045",
        "0000000000000000000000000000000000000000000000000000000000000001",
      ),
    );
  });

  test('bar(bytes3[2]) with ["abc", "def"]', () => {
    expect(encodeCall("bar(bytes3[2])", [[b("0x616263"), b("0x646566")]])).toBe(
      words(
        "fce353f6",
        "6162630000000000000000000000000000000000000000000000000000000000",
        "6465660000000000000000000000000000000000000000000000000000000000",
      ),
    );
  });

  test('sam(bytes,bool,uint256[]) with "dave", true, [1,2,3]', () => {
    expect(encodeCall("sam(bytes,bool,uint256[])", [utf8Encode("dave"), true, [1n, 2n, 3n]])).toBe(
      words(
        "a5643bf2",
        "0000000000000000000000000000000000000000000000000000000000000060",
        "0000000000000000000000000000000000000000000000000000000000000001",
        "00000000000000000000000000000000000000000000000000000000000000a0",
        "0000000000000000000000000000000000000000000000000000000000000004",
        "6461766500000000000000000000000000000000000000000000000000000000",
        "0000000000000000000000000000000000000000000000000000000000000003",
        "0000000000000000000000000000000000000000000000000000000000000001",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "0000000000000000000000000000000000000000000000000000000000000003",
      ),
    );
  });

  test('f(uint256,uint32[],bytes10,bytes) with 0x123, [0x456, 0x789], "1234567890", "Hello, world!"', () => {
    expect(
      encodeCall("f(uint256,uint32[],bytes10,bytes)", [
        0x123n,
        [0x456n, 0x789n],
        utf8Encode("1234567890"),
        utf8Encode("Hello, world!"),
      ]),
    ).toBe(
      words(
        "8be65246",
        "0000000000000000000000000000000000000000000000000000000000000123",
        "0000000000000000000000000000000000000000000000000000000000000080",
        "3132333435363738393000000000000000000000000000000000000000000000",
        "00000000000000000000000000000000000000000000000000000000000000e0",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "0000000000000000000000000000000000000000000000000000000000000456",
        "0000000000000000000000000000000000000000000000000000000000000789",
        "000000000000000000000000000000000000000000000000000000000000000d",
        "48656c6c6f2c20776f726c642100000000000000000000000000000000000000",
      ),
    );
  });

  test('g(uint256[][],string[]) with [[1, 2], [3]], ["one", "two", "three"]', () => {
    expect(encodeCall("g(uint256[][],string[])", [[[1n, 2n], [3n]], ["one", "two", "three"]])).toBe(
      words(
        "2289b18c",
        "0000000000000000000000000000000000000000000000000000000000000040",
        "0000000000000000000000000000000000000000000000000000000000000140",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "0000000000000000000000000000000000000000000000000000000000000040",
        "00000000000000000000000000000000000000000000000000000000000000a0",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "0000000000000000000000000000000000000000000000000000000000000001",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "0000000000000000000000000000000000000000000000000000000000000001",
        "0000000000000000000000000000000000000000000000000000000000000003",
        "0000000000000000000000000000000000000000000000000000000000000003",
        "0000000000000000000000000000000000000000000000000000000000000060",
        "00000000000000000000000000000000000000000000000000000000000000a0",
        "00000000000000000000000000000000000000000000000000000000000000e0",
        "0000000000000000000000000000000000000000000000000000000000000003",
        "6f6e650000000000000000000000000000000000000000000000000000000000",
        "0000000000000000000000000000000000000000000000000000000000000003",
        "74776f0000000000000000000000000000000000000000000000000000000000",
        "0000000000000000000000000000000000000000000000000000000000000005",
        "7468726565000000000000000000000000000000000000000000000000000000",
      ),
    );
  });
});

// These follow from the ABI specification's rules; each was also reproduced with
// Foundry `cast abi-encode`.
describe("abi.encode: tuples, negative integers", () => {
  test("a dynamic tuple is referenced by offset", () => {
    expect(hex(abiEncode([parseAbiType("(uint256,bytes)")], [[5n, b("0x0102")]]))).toBe(
      words(
        "0000000000000000000000000000000000000000000000000000000000000020",
        "0000000000000000000000000000000000000000000000000000000000000005",
        "0000000000000000000000000000000000000000000000000000000000000040",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "0102000000000000000000000000000000000000000000000000000000000000",
      ),
    );
  });

  test("int8 -128 is sign-extended; string[2] is dynamic", () => {
    expect(hex(abiEncode([parseAbiType("int8"), parseAbiType("string[2]")], [-128n, ["x", ""]]))).toBe(
      words(
        "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff80",
        "0000000000000000000000000000000000000000000000000000000000000040",
        "0000000000000000000000000000000000000000000000000000000000000040",
        "0000000000000000000000000000000000000000000000000000000000000080",
        "0000000000000000000000000000000000000000000000000000000000000001",
        "7800000000000000000000000000000000000000000000000000000000000000",
        "0000000000000000000000000000000000000000000000000000000000000000",
      ),
    );
  });

  test("empty bytes is a zero length word only", () => {
    expect(hex(abiEncode([parseAbiType("bytes")], [new Uint8Array(0)]))).toBe(
      words(
        "0000000000000000000000000000000000000000000000000000000000000020",
        "0000000000000000000000000000000000000000000000000000000000000000",
      ),
    );
  });

  test("values that do not fit are refused", () => {
    expectCode(() => abiEncode([parseAbiType("uint8")], [256n]), "malformed", "out_of_range");
    expectCode(() => abiEncode([parseAbiType("int8")], [-129n]), "malformed", "out_of_range");
    expectCode(() => abiEncode([parseAbiType("address")], [new Uint8Array(19)]), "malformed", "wrong_length");
    expectCode(() => abiEncode([parseAbiType("uint256[2]")], [[1n]]), "malformed", "wrong_length");
    expectCode(() => abiEncode([parseAbiType("bool")], [1n]), "malformed", "type_mismatch");
    expectCode(() => abiEncode([parseAbiType("uint8")], []), "malformed", "arg_count");
  });
});

describe("abi.encodePacked", () => {
  // Solidity documentation, "Non-standard Packed Mode":
  // abi.encodePacked(int16(-1), bytes1(0x42), uint16(0x03), string("Hello, world!"))
  test("Solidity documentation example", () => {
    const packed = abiEncodePacked([
      { type: parseAbiType("int16"), value: -1n },
      { type: parseAbiType("bytes1"), value: b("0x42") },
      { type: parseAbiType("uint16"), value: 3n },
      { type: parseAbiType("string"), value: "Hello, world!" },
    ]);
    expect(hex(packed)).toBe("0xffff42000348656c6c6f2c20776f726c6421");
  });

  test("array elements are padded to 32 bytes, with no length", () => {
    const packed = abiEncodePacked([
      { type: parseAbiType("uint8[]"), value: [1n, 2n] },
      { type: parseAbiType("address"), value: b("0x" + "cd".repeat(20)) },
      { type: parseAbiType("bool"), value: true },
    ]);
    expect(hex(packed)).toBe(
      words(
        "0000000000000000000000000000000000000000000000000000000000000001",
        "0000000000000000000000000000000000000000000000000000000000000002",
        "cd".repeat(20),
        "01",
      ),
    );
  });

  test("bytes with a uint256 length prefix", () => {
    const packed = abiEncodePacked([{ type: parseAbiType("bytes"), value: b("0xbeef"), lengthPrefix: true }]);
    expect(hex(packed)).toBe(words("0000000000000000000000000000000000000000000000000000000000000002", "beef"));
  });

  test("tuples and nested or dynamic arrays are unsupported", () => {
    for (const type of ["(uint8,bool)", "uint8[][]", "uint8[2][2]", "bytes[]", "string[1]", "(uint8)[]"]) {
      expectCode(() => abiEncodePacked([{ type: parseAbiType(type), value: [] }]), "unsupported", "packed_type");
    }
  });

  test("a length prefix on anything but bytes is malformed", () => {
    expectCode(
      () => abiEncodePacked([{ type: parseAbiType("string"), value: "x", lengthPrefix: true }]),
      "malformed",
      "bad_length_prefix",
    );
  });
});

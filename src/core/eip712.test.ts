import { describe, expect, test } from "bun:test";
import { bytesToHex } from "./bytes.ts";
import { DOMAIN_FIELDS, DOMAIN_TYPE_NAME, encodeType, hashStruct, makeSchema, parseEip712Types, typeHash } from "./eip712.ts";
import { RecipeError } from "./errors.ts";
import { evaluate } from "./evaluate.ts";
import { resolveDomain, resolveStructValue } from "./values.ts";

const hex = (bytes: Uint8Array) => bytesToHex(bytes);
const noSteps = () => {
  throw new Error("no steps expected");
};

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

// The example of EIP-712 ("Example" section, Example.js), with addresses lowercased
// as SPEC §1 requires. EIP712Domain is not listed in `types`: it is derived from `domain`.
const MAIL_TYPES = {
  Person: [
    { name: "name", type: "string" },
    { name: "wallet", type: "address" },
  ],
  Mail: [
    { name: "from", type: "Person" },
    { name: "to", type: "Person" },
    { name: "contents", type: "string" },
  ],
};
const MAIL_DOMAIN = {
  name: "Ether Mail",
  version: "1",
  chainId: 1,
  verifyingContract: "0xcccccccccccccccccccccccccccccccccccccccc",
};
const MAIL_MESSAGE = {
  from: { name: "Cow", wallet: "0xcd2a3d9f938e13cd947ec05abc7fe734df8dd826" },
  to: { name: "Bob", wallet: "0xbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb" },
  contents: "Hello, Bob!",
};
const MAIL = { op: "eip712", domain: MAIL_DOMAIN, types: MAIL_TYPES, primaryType: "Mail", message: MAIL_MESSAGE };

describe("EIP-712 Mail example", () => {
  const schema = parseEip712Types(MAIL_TYPES, "Mail");

  test("encodeType", () => {
    expect(encodeType(schema, "Mail")).toBe("Mail(Person from,Person to,string contents)Person(string name,address wallet)");
  });

  test("typeHash(Mail)", () => {
    expect(hex(typeHash(schema, "Mail"))).toBe("0xa0cedeb2dc280ba39b857546d74f5549c3a1d7bdc2dd96bf881f76108e23dac2");
  });

  test("domainSeparator", () => {
    const domain = resolveDomain(MAIL_DOMAIN, noSteps);
    const domainSchema = makeSchema(new Map([[DOMAIN_TYPE_NAME, domain.fields]]));
    expect(encodeType(domainSchema, DOMAIN_TYPE_NAME)).toBe(
      "EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)",
    );
    expect(hex(hashStruct(domainSchema, DOMAIN_TYPE_NAME, domain.values))).toBe(
      "0xf2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f",
    );
  });

  test("hashStruct(message)", () => {
    const message = resolveStructValue(schema, "Mail", MAIL_MESSAGE, noSteps);
    expect(hex(hashStruct(schema, "Mail", message))).toBe(
      "0xc52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e",
    );
  });

  test("digest", () => {
    expect(hex(evaluate(MAIL))).toBe("0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2");
  });

  test('output "hash" is the default', () => {
    expect(hex(evaluate({ ...MAIL, output: "hash" }))).toBe(
      "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2",
    );
  });

  test('output "preimage" is 0x1901 ‖ domainSeparator ‖ hashStruct(message)', () => {
    // A preimage may not be the challenge itself, so it is observed through sha256.
    const literal =
      "0x1901" +
      "f2cee375fa42b42143804025fc449deafd50cc031ca257e0b194a650a912090f" +
      "c52c0ee5d84264471806290a3f2c4cecfc5490626bf912d01f240d7a274b371e";
    expect(hex(evaluate({ op: "sha256", data: { ...MAIL, output: "preimage" } }))).toBe(
      hex(evaluate({ op: "sha256", data: literal })),
    );
  });

  test("domain fields go in canonical order whatever the JSON order", () => {
    const reordered = { verifyingContract: MAIL_DOMAIN.verifyingContract, chainId: 1, version: "1", name: "Ether Mail" };
    expect(hex(evaluate({ ...MAIL, domain: reordered }))).toBe(
      "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2",
    );
  });

  test("chainId as a decimal string is the same as the number", () => {
    expect(hex(evaluate({ ...MAIL, domain: { ...MAIL_DOMAIN, chainId: "1" } }))).toBe(
      "0xbe609aee343fb3c4b28e1df9e632fca64fcfaede20f02e86244efddf30957bd2",
    );
  });
});

// Digests cross-checked against viem 2.52 `hashTypedData` (an independent implementation,
// run outside this repository). They exercise recursion, arrays, signed integers, an
// empty struct, the salt field and the code-unit order of type names.
describe("EIP-712 beyond the Mail example", () => {
  test("recursive struct with arrays, int64 and bytes; domain with salt", () => {
    const recipe = {
      op: "eip712",
      domain: { name: "X", chainId: 5, salt: "0x" + "ab".repeat(32) },
      types: {
        Node: [
          { name: "v", type: "int64" },
          { name: "kids", type: "Node[]" },
          { name: "tag", type: "bytes" },
        ],
      },
      primaryType: "Node",
      message: {
        v: "-5",
        kids: [
          { v: "7", kids: [], tag: "0x01" },
          { v: "-9223372036854775808", kids: [{ v: "0", kids: [], tag: "0x" }], tag: "0xdeadbeef" },
        ],
        tag: "0x",
      },
    };
    expect(hex(evaluate(recipe))).toBe("0xd53ecfaf7b3a8eac49a9c79f98bb1589687ea71c93d9bda85ed5d0e9d6ec1374");
  });

  test("empty domain and empty struct", () => {
    const recipe = { op: "eip712", domain: {}, types: { E: [] }, primaryType: "E", message: {} };
    expect(hex(evaluate(recipe))).toBe("0xce21c79f66bb3c7be5d3b2eafb6c2e3c939528a008e412d8afe27ba55727eb07");
  });

  test("all five domain fields; type names sorted by code unit (Alpha before beta)", () => {
    const recipe = {
      op: "eip712",
      domain: {
        name: "n",
        version: "2",
        chainId: "137",
        verifyingContract: "0x4444444444444444444444444444444444444444",
        salt: "0x" + "00".repeat(31) + "01",
      },
      types: {
        Zeta: [
          { name: "a", type: "Alpha" },
          { name: "b", type: "beta" },
        ],
        Alpha: [{ name: "x", type: "uint256" }],
        beta: [{ name: "y", type: "int256" }],
      },
      primaryType: "Zeta",
      message: {
        a: { x: "115792089237316195423570985008687907853269984665640564039457584007913129639935" },
        b: { y: "-1" },
      },
    };
    const schema = parseEip712Types(recipe.types, "Zeta");
    expect(encodeType(schema, "Zeta")).toBe("Zeta(Alpha a,beta b)Alpha(uint256 x)beta(int256 y)");
    expect(hex(evaluate(recipe))).toBe("0xd4139143a1241b2f2d5224a89b7a632c4881c1be6f48367c46ba6421216f92ae");
  });

  test("domain field list is the EIP-712 order", () => {
    expect(DOMAIN_FIELDS.map((field) => `${field.typeString} ${field.name}`)).toEqual([
      "string name",
      "string version",
      "uint256 chainId",
      "address verifyingContract",
      "bytes32 salt",
    ]);
  });
});

describe("EIP-712 types are checked strictly", () => {
  const field = (name: string, type: string) => ({ name, type });

  test("EIP712Domain may not appear in types", () => {
    expectCode(
      () => parseEip712Types({ EIP712Domain: [field("name", "string")], A: [field("x", "uint8")] }, "A"),
      "malformed",
      "domain_in_types",
    );
  });

  test("primaryType must be defined", () => {
    expectCode(() => parseEip712Types({ A: [field("x", "uint8")] }, "B"), "malformed", "unknown_primary_type");
  });

  test("every type must be reachable from primaryType", () => {
    expectCode(
      () => parseEip712Types({ A: [field("x", "uint8")], B: [field("y", "uint8")] }, "A"),
      "malformed",
      "unused_type",
    );
  });

  test("unknown field types", () => {
    expectCode(() => parseEip712Types({ A: [field("x", "Missing")] }, "A"), "malformed", "unknown_type");
    expectCode(() => parseEip712Types({ A: [field("x", "uint")] }, "A"), "malformed", "unknown_type");
    expectCode(() => parseEip712Types({ A: [field("x", "(uint8,bool)")] }, "A"), "malformed");
    expectCode(() => parseEip712Types({ A: [field("x", "uint8[0]")] }, "A"), "malformed", "bad_type");
    expectCode(() => parseEip712Types({ A: [field("x", "uint8 ")] }, "A"), "malformed", "bad_type");
    expectCode(() => parseEip712Types({ A: [field("x", "fixed128x18")] }, "A"), "unsupported");
  });

  test("bad struct and field names", () => {
    expectCode(() => parseEip712Types({ uint8: [field("x", "bool")] }, "uint8"), "malformed", "bad_struct_name");
    expectCode(() => parseEip712Types({ "A B": [field("x", "bool")] }, "A B"), "malformed", "bad_struct_name");
    expectCode(() => parseEip712Types({ A: [field("x y", "bool")] }, "A"), "malformed", "bad_field_name");
    expectCode(() => parseEip712Types({ A: [field("x", "bool"), field("x", "bool")] }, "A"), "malformed", "duplicate_field");
  });

  test("field entries have exactly name and type", () => {
    expectCode(
      () => parseEip712Types({ A: [{ name: "x", type: "bool", extra: 1 }] }, "A"),
      "malformed",
      "unknown_field",
    );
    expectCode(() => parseEip712Types({ A: [{ name: "x" }] }, "A"), "malformed", "missing_field");
    expectCode(() => parseEip712Types({ A: [{ name: "x", type: 1 }] }, "A"), "malformed", "bad_type");
    expectCode(() => parseEip712Types({ A: {} }, "A"), "malformed", "bad_types");
    expectCode(() => parseEip712Types([], "A"), "malformed", "bad_types");
  });
});

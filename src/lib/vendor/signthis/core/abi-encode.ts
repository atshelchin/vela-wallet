// Vendored from signthis.dev src/core/abi-encode.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Solidity ABI encoding: abi.encode (head/tail), abi.encodePacked and function selectors.
// Reference: Solidity documentation, "Contract ABI Specification" (formal specification
// of the encoding, and "Non-standard Packed Mode").

import { type AbiType, type ElementaryType, isDynamicType } from "./abi-types.ts";
import { bigintToBytes, concatBytes, utf8Encode } from "./bytes.ts";
import { malformed, unsupported } from "./errors.ts";
import { keccak256 } from "./keccak256.ts";

/**
 * A value ready to encode:
 *   uintN / intN → bigint, bool → boolean, string → string,
 *   address (20 bytes), bytesN (N bytes), bytes → Uint8Array,
 *   arrays and tuples → AbiValue[].
 */
export type AbiValue = bigint | boolean | string | Uint8Array | AbiValue[];

const TWO_256 = 1n << 256n;

/** Throws `refused` unless `value` fits the elementary `type`. */
export function checkElementaryValue(type: ElementaryType, value: AbiValue): void {
  switch (type.kind) {
    case "uint":
      if (typeof value !== "bigint") {
        throw malformed("type_mismatch", "uint");
      }
      if (value < 0n || value >= 1n << BigInt(type.bits)) {
        throw malformed("out_of_range", `uint${type.bits}`);
      }
      return;
    case "int": {
      if (typeof value !== "bigint") {
        throw malformed("type_mismatch", "int");
      }
      const half = 1n << BigInt(type.bits - 1);
      if (value < -half || value >= half) {
        throw malformed("out_of_range", `int${type.bits}`);
      }
      return;
    }
    case "bool":
      if (typeof value !== "boolean") {
        throw malformed("type_mismatch", "bool");
      }
      return;
    case "string":
      if (typeof value !== "string") {
        throw malformed("type_mismatch", "string");
      }
      return;
    case "bytes":
      if (!(value instanceof Uint8Array)) {
        throw malformed("type_mismatch", "bytes");
      }
      return;
    case "address":
      if (!(value instanceof Uint8Array)) {
        throw malformed("type_mismatch", "address");
      }
      if (value.length !== 20) {
        throw malformed("wrong_length", "address");
      }
      return;
    case "fixedBytes":
      if (!(value instanceof Uint8Array)) {
        throw malformed("type_mismatch", `bytes${type.size}`);
      }
      if (value.length !== type.size) {
        throw malformed("wrong_length", `bytes${type.size}`);
      }
      return;
  }
}

function expectArray(value: AbiValue, length: number | null): AbiValue[] {
  if (!Array.isArray(value)) {
    throw malformed("type_mismatch", "array");
  }
  if (length !== null && value.length !== length) {
    throw malformed("wrong_length", "array");
  }
  return value;
}

function expectBytes(type: ElementaryType, value: AbiValue): Uint8Array {
  checkElementaryValue(type, value);
  return typeof value === "string" ? utf8Encode(value) : (value as Uint8Array);
}

/** A 32-byte big-endian unsigned word. */
export function uint256Word(value: bigint): Uint8Array {
  return bigintToBytes(value, 32);
}

function padRightTo32(data: Uint8Array): Uint8Array {
  const padded = new Uint8Array(Math.ceil(data.length / 32) * 32);
  padded.set(data);
  return padded;
}

/**
 * The 32-byte word of a static elementary value: integers big-endian (negative
 * ones in two's complement), address and bool left-padded, bytesN right-padded.
 */
export function encodeWord(type: ElementaryType, value: AbiValue): Uint8Array {
  checkElementaryValue(type, value);
  switch (type.kind) {
    case "uint":
      return uint256Word(value as bigint);
    case "int": {
      const integer = value as bigint;
      return uint256Word(integer < 0n ? integer + TWO_256 : integer);
    }
    case "bool":
      return uint256Word(value ? 1n : 0n);
    case "address": {
      const word = new Uint8Array(32);
      word.set(value as Uint8Array, 12);
      return word;
    }
    case "fixedBytes":
      return padRightTo32(value as Uint8Array);
    default:
      throw new TypeError(`${type.kind} has no single-word encoding`);
  }
}

/** Head/tail encoding of a tuple: static parts in place, dynamic parts by offset. */
function encodeTuple(types: readonly AbiType[], values: readonly AbiValue[]): Uint8Array {
  const encoded = types.map((type, i) => encodeValue(type, values[i]!));

  let headLength = 0;
  types.forEach((type, i) => {
    headLength += isDynamicType(type) ? 32 : encoded[i]!.length;
  });

  const heads: Uint8Array[] = [];
  const tails: Uint8Array[] = [];
  let offset = headLength;
  types.forEach((type, i) => {
    if (isDynamicType(type)) {
      heads.push(uint256Word(BigInt(offset)));
      tails.push(encoded[i]!);
      offset += encoded[i]!.length;
    } else {
      heads.push(encoded[i]!);
    }
  });
  return concatBytes([...heads, ...tails]);
}

function encodeValue(type: AbiType, value: AbiValue): Uint8Array {
  switch (type.kind) {
    case "array": {
      const items = expectArray(value, type.length);
      const body = encodeTuple(items.map(() => type.element), items);
      // T[k] is encoded as a k-tuple; T[] is prefixed with its element count.
      return type.length === null ? concatBytes([uint256Word(BigInt(items.length)), body]) : body;
    }
    case "tuple": {
      const items = expectArray(value, null);
      if (items.length !== type.components.length) {
        throw malformed("tuple_arity");
      }
      return encodeTuple(type.components, items);
    }
    case "bytes":
    case "string": {
      const data = expectBytes(type, value);
      return concatBytes([uint256Word(BigInt(data.length)), padRightTo32(data)]);
    }
    default:
      return encodeWord(type, value);
  }
}

/** abi.encode(v1, …, vn): the values encoded as one tuple of arguments. */
export function abiEncode(types: readonly AbiType[], values: readonly AbiValue[]): Uint8Array {
  if (types.length !== values.length) {
    throw malformed("arg_count");
  }
  return encodeTuple(types, values);
}

/** The first 4 bytes of keccak256 of a canonical function signature. */
export function functionSelector(signature: string): Uint8Array {
  return keccak256(utf8Encode(signature)).slice(0, 4);
}

// ---- abi.encodePacked ----

export interface PackedItem {
  type: AbiType;
  value: AbiValue;
  /** Emit the byte length as a 32-byte word before a `bytes` value. */
  lengthPrefix?: boolean;
}

function isStaticElementary(type: AbiType): type is ElementaryType {
  return type.kind !== "array" && type.kind !== "tuple" && type.kind !== "bytes" && type.kind !== "string";
}

/**
 * Packed mode supports elementary types and arrays of static elementary types.
 * Tuples and arrays of dynamic or nested types are rejected as `unsupported`.
 */
export function checkPackedType(type: AbiType): void {
  if (type.kind === "tuple") {
    throw unsupported("packed_type", "tuple");
  }
  if (type.kind === "array" && !isStaticElementary(type.element)) {
    throw unsupported("packed_type", "nested or dynamic array element");
  }
}

/** A static elementary value in packed mode: its natural width, no padding. */
function encodePackedElementary(type: ElementaryType, value: AbiValue): Uint8Array {
  checkElementaryValue(type, value);
  switch (type.kind) {
    case "uint":
      return bigintToBytes(value as bigint, type.bits / 8);
    case "int": {
      const integer = value as bigint;
      const modulus = 1n << BigInt(type.bits);
      return bigintToBytes(integer < 0n ? integer + modulus : integer, type.bits / 8);
    }
    case "bool":
      return Uint8Array.of(value ? 1 : 0);
    case "address":
    case "fixedBytes":
      return value as Uint8Array;
    default:
      throw new TypeError(`${type.kind} is not a static elementary type`);
  }
}

/** Solidity abi.encodePacked(v1, …, vn). */
export function abiEncodePacked(items: readonly PackedItem[]): Uint8Array {
  const parts: Uint8Array[] = [];
  for (const item of items) {
    const { type, value } = item;
    checkPackedType(type);
    if (item.lengthPrefix === true && type.kind !== "bytes") {
      throw malformed("bad_length_prefix");
    }
    switch (type.kind) {
      case "bytes":
      case "string": {
        // Dynamic types are written in place, without length or padding.
        const data = expectBytes(type, value);
        if (item.lengthPrefix === true) {
          parts.push(uint256Word(BigInt(data.length)));
        }
        parts.push(data);
        break;
      }
      case "array": {
        // Array elements are padded to 32 bytes; there is no length.
        const element = type.element as ElementaryType;
        for (const entry of expectArray(value, type.length)) {
          parts.push(encodeWord(element, entry));
        }
        break;
      }
      case "tuple":
        throw unsupported("packed_type", "tuple");
      default:
        parts.push(encodePackedElementary(type, value));
    }
  }
  return concatBytes(parts);
}

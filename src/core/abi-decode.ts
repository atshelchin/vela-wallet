// Strict ABI decoding of a flat list of elementary parameters (all the page needs, SPEC §5).
// "Strict" means: every offset and length is in bounds, and the input is exactly the canonical
// encoding of the decoded values — re-encoding them gives the same bytes. So no dirty padding, no
// unusual offsets, no overlapping tails and no trailing bytes: one byte string per value.

import { abiEncode, type AbiValue } from "./abi-encode.ts";
import type { ElementaryType } from "./abi-types.ts";
import { bytesEqual, bytesToBigint } from "./bytes.ts";
import { utf8Decode } from "./text.ts";

const WORD = 32;

/** One 32-byte word as a static elementary value, or null if no value of `type` encodes to it. */
function decodeWord(type: ElementaryType, word: Uint8Array): AbiValue | null {
  const integer = bytesToBigint(word);
  switch (type.kind) {
    case "uint":
      return integer < 1n << BigInt(type.bits) ? integer : null;
    case "int": {
      const signed = integer >= 1n << 255n ? integer - (1n << 256n) : integer;
      const half = 1n << BigInt(type.bits - 1);
      return signed >= -half && signed < half ? signed : null;
    }
    case "bool":
      return integer === 0n ? false : integer === 1n ? true : null;
    case "address":
      return integer < 1n << 160n ? word.slice(12) : null;
    case "fixedBytes":
      return word.slice(0, type.size); // the padding is checked by re-encoding
    default:
      return null;
  }
}

/** Reads a word as a non-negative integer that can index `data`; null if it cannot. */
function readIndex(data: Uint8Array, at: number): number | null {
  if (at + WORD > data.length) {
    return null;
  }
  const value = bytesToBigint(data.subarray(at, at + WORD));
  return value <= BigInt(data.length) ? Number(value) : null;
}

/** The contents of a `bytes` or `string` tail at `offset`, or null if out of bounds. */
function decodeTail(type: ElementaryType, data: Uint8Array, offset: number): AbiValue | null {
  const length = readIndex(data, offset);
  if (length === null || offset + WORD + length > data.length) {
    return null;
  }
  const contents = data.slice(offset + WORD, offset + WORD + length);
  return type.kind === "string" ? utf8Decode(contents) : contents;
}

/**
 * Decodes `abi.encode(values)` for these parameter types. Returns null unless `data` is exactly
 * the canonical encoding. Only elementary types are supported.
 */
export function abiDecodeStrict(types: readonly ElementaryType[], data: Uint8Array): AbiValue[] | null {
  if (data.length < types.length * WORD) {
    return null;
  }
  const values: AbiValue[] = [];
  for (const [i, type] of types.entries()) {
    const head = i * WORD;
    let value: AbiValue | null;
    if (type.kind === "bytes" || type.kind === "string") {
      const offset = readIndex(data, head);
      value = offset === null ? null : decodeTail(type, data, offset);
    } else {
      value = decodeWord(type, data.subarray(head, head + WORD));
    }
    if (value === null) {
      return null;
    }
    values.push(value);
  }
  return bytesEqual(abiEncode(types, values), data) ? values : null;
}

// Vendored from signthis.dev src/core/abi-decode.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Strict ABI decoding (all the page needs, SPEC §5): elementary types, arrays and tuples.
// "Strict" means: every offset and length is in bounds, and the input is exactly the canonical
// encoding of the decoded values — re-encoding them gives the same bytes. So no dirty padding, no
// unusual offsets, no overlapping tails and no trailing bytes: one byte string per value.
//
// Every dynamic part must start exactly where the canonical encoding puts it (the next free byte
// of its enclosing tail), so decoding never revisits bytes: the work is linear in the input, and
// an array length is bounded by the bytes that remain before anything is allocated.

import { abiEncode, type AbiValue } from "./abi-encode.ts";
import { type AbiType, type ElementaryType, isDynamicType } from "./abi-types.ts";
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

/** Reads a word as a non-negative integer no larger than `data.length`; null if it is larger or out of bounds. */
function readIndex(data: Uint8Array, at: number): number | null {
  if (at + WORD > data.length) {
    return null;
  }
  const value = bytesToBigint(data.subarray(at, at + WORD));
  return value <= BigInt(data.length) ? Number(value) : null;
}

/** Bytes the static encoding of `type` takes in a head (dynamic types: one offset word). */
function headSize(type: AbiType): number {
  if (isDynamicType(type)) {
    return WORD;
  }
  switch (type.kind) {
    case "array":
      return type.length! * headSize(type.element);
    case "tuple":
      return type.components.reduce((sum, component) => sum + headSize(component), 0);
    default:
      return WORD;
  }
}

interface Decoded {
  value: AbiValue;
  /** Where the value's encoding ends (its last tail included). */
  end: number;
}

/**
 * The tuple of `types` encoded at `start`: heads in order, then each dynamic part exactly at the
 * next free byte. Returns the values and where the encoding ends, or null.
 */
function decodeTuple(types: readonly AbiType[], data: Uint8Array, start: number): { values: AbiValue[]; end: number } | null {
  let head = start;
  let total = 0;
  for (const type of types) {
    total += headSize(type);
    if (total > data.length - start) {
      return null;
    }
  }
  let tail = start + total;
  const values: AbiValue[] = [];
  for (const type of types) {
    let decoded: Decoded | null;
    if (isDynamicType(type)) {
      const offset = readIndex(data, head);
      // The canonical encoding puts each dynamic part right after the previous one.
      decoded = offset === null || start + offset !== tail ? null : decodeAt(type, data, tail);
      if (decoded !== null) tail = decoded.end;
      head += WORD;
    } else {
      decoded = decodeAt(type, data, head);
      if (decoded !== null) head = decoded.end;
    }
    if (decoded === null) {
      return null;
    }
    values.push(decoded.value);
  }
  return { values, end: tail };
}

/** A value of `type` whose encoding starts at `at`. */
function decodeAt(type: AbiType, data: Uint8Array, at: number): Decoded | null {
  switch (type.kind) {
    case "array": {
      let start = at;
      let length = type.length;
      if (length === null) {
        length = readIndex(data, at);
        start = at + WORD;
      }
      // Every element takes at least one word: a length past the remaining bytes is rejected here.
      if (length === null || length * WORD > data.length - start) {
        return null;
      }
      const decoded = decodeTuple(new Array<AbiType>(length).fill(type.element), data, start);
      return decoded === null ? null : { value: decoded.values, end: decoded.end };
    }
    case "tuple": {
      const decoded = decodeTuple(type.components, data, at);
      return decoded === null ? null : { value: decoded.values, end: decoded.end };
    }
    case "bytes":
    case "string": {
      const length = readIndex(data, at);
      if (length === null || at + WORD + length > data.length) {
        return null;
      }
      const contents = data.slice(at + WORD, at + WORD + length);
      const value = type.kind === "string" ? utf8Decode(contents) : contents;
      if (value === null) {
        return null;
      }
      return { value, end: at + WORD + Math.ceil(length / WORD) * WORD };
    }
    default: {
      if (at + WORD > data.length) {
        return null;
      }
      const value = decodeWord(type, data.subarray(at, at + WORD));
      return value === null ? null : { value, end: at + WORD };
    }
  }
}

/**
 * Decodes `abi.encode(values)` for these parameter types. Returns null unless `data` is exactly
 * the canonical encoding.
 */
export function abiDecodeStrict(types: readonly AbiType[], data: Uint8Array): AbiValue[] | null {
  const decoded = decodeTuple(types, data, 0);
  if (decoded === null || decoded.end > data.length) {
    return null;
  }
  // Re-encoding checks every padding byte and that nothing trails.
  return bytesEqual(abiEncode(types, decoded.values), data) ? decoded.values : null;
}

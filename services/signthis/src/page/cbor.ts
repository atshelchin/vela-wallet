// A CBOR encoder (RFC 8949) for the few values WebAuthn needs: unsigned and negative integers,
// byte strings, text strings, arrays and maps. Nothing else, and only definite lengths.
//
// The output is canonical in the sense of CTAP2 (and of RFC 8949 §4.2.1 for these values):
// every head is as short as possible, and the keys of a map are sorted by the length of their
// encoding first, then by its bytes. So one value has exactly one encoding.
//
// Used for the `packed` attestationObject of an AirKeys `create` (airkeys.ts).

import { concatBytes, utf8Encode } from "../core/index.ts";

export type CborValue = number | string | Uint8Array | readonly CborValue[] | ReadonlyMap<string | number, CborValue>;

/** The head of a data item: major type and argument, in the shortest form. */
function head(major: number, value: number): Uint8Array {
  if (!Number.isSafeInteger(value) || value < 0) {
    throw new RangeError("a CBOR argument is a non-negative safe integer");
  }
  const m = major << 5;
  if (value < 24) return Uint8Array.of(m | value);
  if (value < 0x100) return Uint8Array.of(m | 24, value);
  if (value < 0x10000) return Uint8Array.of(m | 25, value >> 8, value & 0xff);
  if (value < 0x100000000) return Uint8Array.of(m | 26, value >>> 24, (value >>> 16) & 0xff, (value >>> 8) & 0xff, value & 0xff);
  const high = Math.floor(value / 0x100000000);
  const low = value % 0x100000000;
  return Uint8Array.of(m | 27, 0, (high >>> 16) & 0xff, (high >>> 8) & 0xff, high & 0xff, low >>> 24, (low >>> 16) & 0xff, (low >>> 8) & 0xff, low & 0xff);
}

/** -1 - n is encoded as major type 1 with argument n. */
function integer(value: number): Uint8Array {
  if (!Number.isSafeInteger(value)) {
    throw new RangeError("only safe integers are encoded");
  }
  return value >= 0 ? head(0, value) : head(1, -1 - value);
}

/** CTAP2 canonical order: shorter encoded key first, then bytewise. */
function compareKeys(a: Uint8Array, b: Uint8Array): number {
  if (a.length !== b.length) return a.length - b.length;
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) return a[i]! - b[i]!;
  }
  return 0;
}

export function encodeCbor(value: CborValue): Uint8Array {
  if (typeof value === "number") {
    return integer(value);
  }
  if (typeof value === "string") {
    const bytes = utf8Encode(value);
    return concatBytes([head(3, bytes.length), bytes]);
  }
  if (value instanceof Uint8Array) {
    return concatBytes([head(2, value.length), value]);
  }
  if (Array.isArray(value)) {
    const items = value as readonly CborValue[];
    return concatBytes([head(4, items.length), ...items.map(encodeCbor)]);
  }
  const map = value as ReadonlyMap<string | number, CborValue>;
  const entries = [...map].map(([key, item]) => ({ key: encodeCbor(key), item: encodeCbor(item) }));
  entries.sort((a, b) => compareKeys(a.key, b.key));
  for (let i = 1; i < entries.length; i++) {
    if (compareKeys(entries[i - 1]!.key, entries[i]!.key) === 0) {
      throw new RangeError("a CBOR map has two equal keys");
    }
  }
  return concatBytes([head(5, entries.length), ...entries.flatMap((e) => [e.key, e.item])]);
}

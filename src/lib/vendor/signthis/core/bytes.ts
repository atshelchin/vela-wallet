// Vendored from signthis.dev src/core/bytes.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Byte helpers: strict hex, UTF-8, big-endian integers, concatenation.

import { malformed } from "./errors.ts";

// SPEC §1: bytes are lowercase `0x` hex. An even number of digits, no uppercase.
const HEX_PATTERN = /^0x(?:[0-9a-f]{2})*$/;

export function isHex(text: string): boolean {
  return HEX_PATTERN.test(text);
}

/** Parses lowercase `0x` hex with an even number of digits. Anything else is `malformed`. */
export function hexToBytes(text: string): Uint8Array {
  if (!isHex(text)) {
    throw malformed("bad_hex");
  }
  const bytes = new Uint8Array((text.length - 2) / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = parseInt(text.slice(2 + 2 * i, 4 + 2 * i), 16);
  }
  return bytes;
}

export function bytesToHex(bytes: Uint8Array): string {
  let text = "0x";
  for (const byte of bytes) {
    text += byte.toString(16).padStart(2, "0");
  }
  return text;
}

export function concatBytes(parts: readonly Uint8Array[]): Uint8Array {
  let length = 0;
  for (const part of parts) {
    length += part.length;
  }
  const out = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] !== b[i]) {
      return false;
    }
  }
  return true;
}

/**
 * UTF-8 encoding of a JavaScript string (RFC 3629).
 * A lone surrogate has no UTF-8 encoding; it is rejected instead of being
 * replaced with U+FFFD as TextEncoder would do.
 */
export function utf8Encode(text: string): Uint8Array {
  const out: number[] = [];
  for (let i = 0; i < text.length; i++) {
    let code = text.charCodeAt(i);
    if (code >= 0xd800 && code <= 0xdbff) {
      const low = i + 1 < text.length ? text.charCodeAt(i + 1) : 0;
      if (low < 0xdc00 || low > 0xdfff) {
        throw malformed("lone_surrogate");
      }
      code = 0x10000 + ((code - 0xd800) << 10) + (low - 0xdc00);
      i++;
    } else if (code >= 0xdc00 && code <= 0xdfff) {
      throw malformed("lone_surrogate");
    }

    if (code < 0x80) {
      out.push(code);
    } else if (code < 0x800) {
      out.push(0xc0 | (code >> 6), 0x80 | (code & 0x3f));
    } else if (code < 0x10000) {
      out.push(0xe0 | (code >> 12), 0x80 | ((code >> 6) & 0x3f), 0x80 | (code & 0x3f));
    } else {
      out.push(
        0xf0 | (code >> 18),
        0x80 | ((code >> 12) & 0x3f),
        0x80 | ((code >> 6) & 0x3f),
        0x80 | (code & 0x3f),
      );
    }
  }
  return Uint8Array.from(out);
}

/** Big-endian encoding of a non-negative integer into exactly `size` bytes. */
export function bigintToBytes(value: bigint, size: number): Uint8Array {
  if (value < 0n || value >= 1n << BigInt(8 * size)) {
    throw new RangeError("integer does not fit in the requested size");
  }
  const out = new Uint8Array(size);
  let rest = value;
  for (let i = size - 1; i >= 0; i--) {
    out[i] = Number(rest & 0xffn);
    rest >>= 8n;
  }
  return out;
}

/** Reads bytes as an unsigned big-endian integer. */
export function bytesToBigint(bytes: Uint8Array): bigint {
  let value = 0n;
  for (const byte of bytes) {
    value = (value << 8n) | BigInt(byte);
  }
  return value;
}

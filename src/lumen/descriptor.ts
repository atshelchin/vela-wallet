// The file descriptor (PROTOCOL §8.4): the T payload bytes of metadata packet 0.
//
//   byte  0         descriptor version = 1
//   byte  1         flags; bit 0 = payload is raw DEFLATE; bits 1–7 = 0
//   bytes 2–5       payload length L (big-endian)
//   bytes 6–9       file size F
//   bytes 10–13     CRC-32 of the file
//   byte  14        name length N
//   bytes 15 …      file name, UTF-8, N bytes
//   after the name  TLV records (type, length ℓ, ℓ bytes); type 0 ends the list
//   remainder       0

import { MAX_BLOCKS, blockCount } from "./blocks.ts";
import { utf8Cut, utf8DecodeStrict, utf8Encode } from "./utf8.ts";

export const DESCRIPTOR_VERSION = 1;
export const FLAG_DEFLATE = 1;
/** Bytes before the name. */
export const DESCRIPTOR_FIXED_SIZE = 15;

export interface TlvRecord {
  type: number;
  value: Uint8Array;
}

export interface FileDescriptor {
  flags: number;
  /** L: payload length. */
  payloadLength: number;
  /** F: file size. */
  fileSize: number;
  /** CRC-32 of the file. */
  crc32: number;
  /** The file name. It comes from the sender and is not trusted (§13). */
  name: string;
  /** All TLV records, known or not. Version 1 defines no types. */
  records: TlvRecord[];
}

/** The validity rule that a descriptor fails (§8.4). The names are the ones of the test vectors. */
export type DescriptorDefect = "version" | "flags" | "name-length" | "name-utf8" | "tlv" | "length" | "blocks";

export type DescriptorResult = { ok: true; descriptor: FileDescriptor } | { ok: false; defect: DescriptorDefect };

export interface DescriptorFields {
  flags: number;
  payloadLength: number;
  fileSize: number;
  crc32: number;
  name: string;
}

/**
 * The T descriptor bytes for a sender. The name is cut at a UTF-8 character boundary to
 * min(255, T − 15) bytes. No TLV records; the rest is 0.
 */
export function encodeDescriptor(fields: DescriptorFields, T: number): Uint8Array {
  if (!Number.isInteger(T) || T < DESCRIPTOR_FIXED_SIZE) {
    throw new RangeError("a descriptor needs T ≥ 15");
  }
  if ((fields.flags & ~FLAG_DEFLATE) !== 0) {
    throw new RangeError("version 1 defines only flags bit 0");
  }
  const name = utf8Cut(utf8Encode(fields.name), Math.min(255, T - DESCRIPTOR_FIXED_SIZE));
  const bytes = new Uint8Array(T);
  bytes[0] = DESCRIPTOR_VERSION;
  bytes[1] = fields.flags;
  writeU32(bytes, 2, fields.payloadLength);
  writeU32(bytes, 6, fields.fileSize);
  writeU32(bytes, 10, fields.crc32);
  bytes[14] = name.length;
  bytes.set(name, DESCRIPTOR_FIXED_SIZE);
  return bytes;
}

function writeU32(bytes: Uint8Array, offset: number, value: number): void {
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) {
    throw new RangeError("descriptor field does not fit 32 bits");
  }
  bytes[offset] = value >>> 24;
  bytes[offset + 1] = (value >>> 16) & 0xff;
  bytes[offset + 2] = (value >>> 8) & 0xff;
  bytes[offset + 3] = value & 0xff;
}

function readU32(bytes: Uint8Array, offset: number): number {
  return ((bytes[offset]! << 24) | (bytes[offset + 1]! << 16) | (bytes[offset + 2]! << 8) | bytes[offset + 3]!) >>> 0;
}

/** Parses the T descriptor bytes and applies the validity rules of §8.4 (first failed rule). */
export function parseDescriptor(bytes: Uint8Array): DescriptorResult {
  const T = bytes.length;
  if (T < DESCRIPTOR_FIXED_SIZE || bytes[0] !== DESCRIPTOR_VERSION) {
    return { ok: false, defect: "version" };
  }
  const flags = bytes[1]!;
  if ((flags & ~FLAG_DEFLATE) !== 0) {
    return { ok: false, defect: "flags" };
  }
  const N = bytes[14]!;
  if (N > T - DESCRIPTOR_FIXED_SIZE) {
    return { ok: false, defect: "name-length" };
  }
  const name = utf8DecodeStrict(bytes.subarray(DESCRIPTOR_FIXED_SIZE, DESCRIPTOR_FIXED_SIZE + N));
  if (name === null) {
    return { ok: false, defect: "name-utf8" };
  }

  // The TLV list (§8.4).
  const records: TlvRecord[] = [];
  let p = DESCRIPTOR_FIXED_SIZE + N;
  while (p < T) {
    const type = bytes[p]!;
    if (type === 0) {
      break; // end of the list; the bytes after it are ignored
    }
    if (p + 2 > T) {
      return { ok: false, defect: "tlv" };
    }
    const length = bytes[p + 1]!;
    if (p + 2 + length > T) {
      return { ok: false, defect: "tlv" };
    }
    records.push({ type, value: bytes.slice(p + 2, p + 2 + length) });
    p += 2 + length;
  }

  const payloadLength = readU32(bytes, 2);
  const fileSize = readU32(bytes, 6);
  if ((flags & FLAG_DEFLATE) === 0 && payloadLength !== fileSize) {
    return { ok: false, defect: "length" };
  }
  if (blockCount(payloadLength, T) > MAX_BLOCKS) {
    return { ok: false, defect: "blocks" };
  }
  return { ok: true, descriptor: { flags, payloadLength, fileSize, crc32: readU32(bytes, 10), name, records } };
}

/**
 * The name for display (§13): without control characters (C0, DEL, C1) and without the
 * bidirectional formatting characters (U+061C, U+200E, U+200F, U+202A … U+202E, U+2066 … U+2069).
 * The name must never be used as a path.
 */
export function displayName(name: string): string {
  let out = "";
  for (const char of name) {
    const code = char.codePointAt(0)!;
    const isControl = code < 0x20 || (code >= 0x7f && code <= 0x9f);
    const isBidi =
      code === 0x061c || code === 0x200e || code === 0x200f || (code >= 0x202a && code <= 0x202e) || (code >= 0x2066 && code <= 0x2069);
    if (!isControl && !isBidi) {
      out += char;
    }
  }
  return out;
}

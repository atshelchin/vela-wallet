// The frame header (PROTOCOL §6): 70 bits, four masked copies, validity rules, derived values.
//
//   bits  field
//   4     version = 1
//   2     mode (0, 1, 2)
//   9     X
//   9     Y
//   8     n          codeword length in bytes
//   7     nsym / 2
//   8     seq        frame sequence number
//   7     reserved = 0 (a receiver ignores it)
//   16    CRC-16/CCITT-FALSE of the first 54 bits

import { crc16Bits } from "./checksum.ts";
import { HEADER_BITS, HEADER_COPIES, MIN_DIM, dataCellCount } from "./layout.ts";
import { mix32 } from "./mix.ts";
import { type ModeId, bitsPerCell, isModeId } from "./modes.ts";

export const VERSION = 1;
const CRC_BITS_FROM = 54;

/** T ≥ 16, so n − nsym ≥ 23 (§6.3). */
export const MIN_SYMBOL_SIZE = 16;
export const PACKET_OVERHEAD = 7;

export interface FrameHeader {
  mode: ModeId;
  X: number;
  Y: number;
  /** Codeword length in bytes. */
  n: number;
  /** Number of parity bytes (even). */
  nsym: number;
  /** Frame sequence number, 0 … 255. */
  seq: number;
}

/** The values that follow from the header fields (§6.1). */
export interface HeaderDerived {
  bitsPerCell: number;
  /** k = n − nsym: packet length. */
  k: number;
  /** T = k − 7: symbol length. */
  T: number;
  /** cpc = ceil(8 · n / bpc): cells per codeword. */
  cellsPerCodeword: number;
  /** D: data cells of the X × Y grid. */
  dataCells: number;
  /** m = floor(D / cpc): codewords per frame. */
  codewords: number;
}

/** The validity rule that a header fails (§6.3). The names are the ones of the test vectors. */
export type HeaderDefect = "crc" | "version" | "mode" | "size" | "nsym" | "T" | "m";

export type HeaderResult = { ok: true; header: FrameHeader } | { ok: false; defect: HeaderDefect };

/** Mask bit i of copy c: mix32(0x4C554D45 + i + 977 · c) AND 1 (§6.2). */
const MASKS: readonly Uint8Array[] = buildMasks();

function buildMasks(): Uint8Array[] {
  const masks: Uint8Array[] = [];
  for (let copy = 0; copy < HEADER_COPIES; copy++) {
    const mask = new Uint8Array(HEADER_BITS);
    for (let i = 0; i < HEADER_BITS; i++) {
      mask[i] = mix32(0x4c554d45 + i + 977 * copy) & 1;
    }
    masks.push(mask);
  }
  return masks;
}

export function cellsPerCodeword(n: number, bpc: number): number {
  return Math.ceil((8 * n) / bpc);
}

/** §6.1: k, T, cpc, D and m of a header. */
export function headerDerived(header: FrameHeader): HeaderDerived {
  const bpc = bitsPerCell(header.mode);
  const k = header.n - header.nsym;
  const cpc = cellsPerCodeword(header.n, bpc);
  const D = dataCellCount(header.X, header.Y);
  return { bitsPerCell: bpc, k, T: k - PACKET_OVERHEAD, cellsPerCodeword: cpc, dataCells: D, codewords: Math.floor(D / cpc) };
}

/** True if each field is an integer that its width in §6.1 can hold (nsym: even, ≤ 254). */
export function headerFieldsFit(header: FrameHeader): boolean {
  return (
    isFieldValue(header.mode, 3) &&
    isFieldValue(header.X, 511) &&
    isFieldValue(header.Y, 511) &&
    isFieldValue(header.n, 255) &&
    isFieldValue(header.nsym, 254) &&
    header.nsym % 2 === 0 &&
    isFieldValue(header.seq, 255)
  );
}

function isFieldValue(value: number, max: number): boolean {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

/**
 * The validity rules of §6.3 after the CRC and the version, for decoded fields (they must fit
 * their widths, see headerFieldsFit). Returns the first rule that fails, or null.
 */
export function headerFieldDefect(header: FrameHeader): HeaderDefect | null {
  if (!isModeId(header.mode)) {
    return "mode";
  }
  if (header.X < MIN_DIM || header.Y < MIN_DIM) {
    return "size";
  }
  if (header.nsym < 2) {
    return "nsym";
  }
  if (header.n - header.nsym < MIN_SYMBOL_SIZE + PACKET_OVERHEAD) {
    return "T";
  }
  if (headerDerived(header).codewords < 1) {
    return "m";
  }
  return null;
}

/** True if a sender may make this header (§6.3): the fields fit and all rules hold. */
export function isValidHeader(header: FrameHeader): boolean {
  return headerFieldsFit(header) && headerFieldDefect(header) === null;
}

/** The 70 header bits of copy `copy` (0 … 3), masked as they appear in the cells (§6.1, §6.2). */
export function encodeHeaderBits(header: FrameHeader, copy: number): Uint8Array {
  if (!isValidHeader(header)) {
    throw new RangeError("not a valid frame header (§6.3)");
  }
  const bits = new Uint8Array(HEADER_BITS);
  let position = 0;
  const put = (value: number, width: number): void => {
    for (let i = width - 1; i >= 0; i--) {
      bits[position++] = (value >>> i) & 1;
    }
  };
  put(VERSION, 4);
  put(header.mode, 2);
  put(header.X, 9);
  put(header.Y, 9);
  put(header.n, 8);
  put(header.nsym / 2, 7);
  put(header.seq, 8);
  put(0, 7); // reserved: a sender sets it to 0 (§6.3)
  put(crc16Bits(bits, CRC_BITS_FROM), 16);
  const mask = maskOf(copy);
  for (let i = 0; i < HEADER_BITS; i++) {
    bits[i]! ^= mask[i]!;
  }
  return bits;
}

/**
 * Decodes the 70 bits of copy `copy` as read from its cells (1 = paper), and applies the
 * validity rules of §6.3. The reserved bits are ignored.
 */
export function decodeHeaderBits(cellBits: Uint8Array, copy: number): HeaderResult {
  if (cellBits.length !== HEADER_BITS) {
    throw new RangeError(`a header copy has ${HEADER_BITS} bits`);
  }
  const mask = maskOf(copy);
  const bits = new Uint8Array(HEADER_BITS);
  for (let i = 0; i < HEADER_BITS; i++) {
    bits[i] = (cellBits[i]! & 1) ^ mask[i]!;
  }
  let position = 0;
  const get = (width: number): number => {
    let value = 0;
    for (let i = 0; i < width; i++) {
      value = (value << 1) | bits[position++]!;
    }
    return value;
  };
  const version = get(4);
  const mode = get(2);
  const X = get(9);
  const Y = get(9);
  const n = get(8);
  const nsym = 2 * get(7);
  const seq = get(8);
  get(7); // reserved
  const crc = get(16);
  if (crc !== crc16Bits(bits, CRC_BITS_FROM)) {
    return { ok: false, defect: "crc" };
  }
  if (version !== VERSION) {
    return { ok: false, defect: "version" };
  }
  if (!isModeId(mode)) {
    return { ok: false, defect: "mode" };
  }
  // Decoded fields always fit their widths.
  const header: FrameHeader = { mode, X, Y, n, nsym, seq };
  const defect = headerFieldDefect(header);
  return defect === null ? { ok: true, header } : { ok: false, defect };
}

/** The 70 mask bits of copy `copy` (0 … 3), §6.2 (a scanner combines copies without masks). Do not modify. */
export function headerMask(copy: number): Uint8Array {
  return maskOf(copy);
}

function maskOf(copy: number): Uint8Array {
  const mask = MASKS[copy];
  if (mask === undefined) {
    throw new RangeError("header copy is 0 … 3");
  }
  return mask;
}

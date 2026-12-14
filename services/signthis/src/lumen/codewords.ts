// Codewords in the data cells (PROTOCOL §7.2–7.4): codeword ↔ slot values with whitening,
// and the filler of the slots after the last codeword.

import { mix32 } from "./mix.ts";

/**
 * Writes codeword `j` into its cpc slots (§7.3): the bit sequence of the n bytes (§2.3), zero
 * bits appended to cpc · bpc bits, bpc bits per slot, each value XOR (w[s] AND (2^bpc − 1)).
 * `slotValues` has one entry per slot, in data order.
 */
export function writeCodeword(
  codeword: Uint8Array,
  j: number,
  bpc: number,
  cellsPerCodeword: number,
  whitening: Uint8Array,
  slotValues: Uint8Array,
): void {
  const mask = (1 << bpc) - 1;
  const totalBits = 8 * codeword.length;
  for (let t = 0; t < cellsPerCodeword; t++) {
    let value = 0;
    for (let b = 0; b < bpc; b++) {
      const bitIndex = t * bpc + b;
      const bit = bitIndex < totalBits ? (codeword[bitIndex >>> 3]! >>> (7 - (bitIndex & 7))) & 1 : 0;
      value = (value << 1) | bit;
    }
    const slot = j * cellsPerCodeword + t;
    slotValues[slot] = value ^ (whitening[slot]! & mask);
  }
}

/**
 * Reads codeword `j` (n bytes) back from slot values (the inverse of writeCodeword). If
 * `reliability` is given (one value per slot), `byteReliability[i]` gets the lowest reliability of
 * the slots that carry bits of byte i.
 */
export function readCodeword(
  slotValues: Uint8Array,
  j: number,
  n: number,
  bpc: number,
  cellsPerCodeword: number,
  whitening: Uint8Array,
  reliability?: Float32Array,
  byteReliability?: Float32Array,
): Uint8Array {
  const mask = (1 << bpc) - 1;
  const codeword = new Uint8Array(n);
  const totalBits = 8 * n;
  if (byteReliability !== undefined) {
    byteReliability.fill(Infinity);
  }
  for (let t = 0; t < cellsPerCodeword; t++) {
    const slot = j * cellsPerCodeword + t;
    const value = (slotValues[slot]! ^ whitening[slot]!) & mask;
    for (let b = 0; b < bpc; b++) {
      const bitIndex = t * bpc + b;
      if (bitIndex >= totalBits) {
        break; // the appended zero bits carry nothing
      }
      const byteIndex = bitIndex >>> 3;
      if ((value >>> (bpc - 1 - b)) & 1) {
        codeword[byteIndex]! |= 0x80 >>> (bitIndex & 7);
      }
      if (reliability !== undefined && byteReliability !== undefined) {
        const r = reliability[slot]!;
        if (r < byteReliability[byteIndex]!) {
          byteReliability[byteIndex] = r;
        }
      }
    }
  }
  return codeword;
}

/** Filler of the slots m · cpc … D − 1 (§7.4), in 32-bit arithmetic. */
export function writeFiller(seq: number, firstSlot: number, bpc: number, slotValues: Uint8Array): void {
  const mask = (1 << bpc) - 1;
  let r = mix32(seq + 0x01234567);
  for (let s = firstSlot; s < slotValues.length; s++) {
    r = mix32(r + s);
    slotValues[s] = r & mask;
  }
}

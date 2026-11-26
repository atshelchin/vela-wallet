// Source symbols, source blocks and the block seeds (PROTOCOL §9.2, §9.3).

import { mix32 } from "./mix.ts";

export const MAX_BLOCK_SYMBOLS = 16384;
export const MAX_BLOCKS = 128;

export interface BlockPlan {
  /** Kt = max(1, ceil(L / T)): total source symbols. */
  Kt: number;
  /** Z = ceil(Kt / 16384): number of source blocks, at most 128. */
  Z: number;
  /** K[b]: source symbols of block b. */
  sizes: number[];
  /** start[b]: index of the first global source symbol of block b. */
  starts: number[];
}

/** Kt of §9.2. */
export function totalSourceSymbols(payloadLength: number, T: number): number {
  return Math.max(1, Math.ceil(payloadLength / T));
}

/** Z of §9.2, without the block list. */
export function blockCount(payloadLength: number, T: number): number {
  return Math.ceil(totalSourceSymbols(payloadLength, T) / MAX_BLOCK_SYMBOLS);
}

/** The blocks of §9.2. Throws a RangeError if Z is more than 128. */
export function blockPlan(payloadLength: number, T: number): BlockPlan {
  const Kt = totalSourceSymbols(payloadLength, T);
  const Z = Math.ceil(Kt / MAX_BLOCK_SYMBOLS);
  if (Z > MAX_BLOCKS) {
    throw new RangeError("the payload needs more than 128 source blocks");
  }
  const KS = Math.floor(Kt / Z);
  const ZL = Kt - KS * Z;
  const sizes: number[] = [];
  const starts: number[] = [];
  let start = 0;
  for (let b = 0; b < Z; b++) {
    const K = b < ZL ? KS + 1 : KS;
    sizes.push(K);
    starts.push(start);
    start += K;
  }
  return { Kt, Z, sizes, starts };
}

/** seed[b] = mix32(TID · 65537 + 0x51ED + b · 0x9E3779B9), in 32-bit arithmetic (§9.3). */
export function blockSeed(tid: number, sbn: number): number {
  // Each product is below 2^53, so the sum is exact before the reduction modulo 2^32.
  return mix32((tid * 65537 + 0x51ed + sbn * 0x9e3779b9) % 0x100000000);
}

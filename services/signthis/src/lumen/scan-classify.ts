// Stage 8 of the scanner (PROTOCOL §11.6 step 5): normalised cell colours → palette indices and
// reliabilities.
//
// k-means seeded with the nominal palette (normalised between INK and PAPER) gives each cell an
// index and a reliability: how much nearer it is to its centre than to the next one. Then a
// local per-channel gain is estimated in blocks of 4 × 4 cells from the cells' own labels
// (sparse blocks pulled towards 1), applied bilinearly, and the cells are classified again
// (moiré, vignetting, uneven light). Two rounds of assign + gain, then a final assignment.
//
// Port of the classification part of Scanner._decode of the reference scanner (lumen-code scan.js).

import type { GridLayout } from "./layout.ts";
import { INK, MODES, type ModeId, PAPER } from "./modes.ts";

/** A centre moves to the mean of its cells only if it has at least this many. */
const MIN_CLUSTER_CELLS = 8;
/** Gain blocks are this many cells on each side. */
const GAIN_BLOCK = 4;
/** Regularisation of a block's gain towards 1 (in units of squared normalised colour). */
const GAIN_PRIOR = 0.6;
/** A gain is at least this (no blow-up of nearly black blocks). */
const MIN_GAIN = 0.25;

export interface Classification {
  /** Palette index per slot (slot order); 0 for slots not in `slots`. */
  symbols: Uint8Array;
  /** Distance to the second-nearest centre minus distance to the nearest, per slot. */
  reliability: Float32Array;
}

/** Classifies the slots `slots` of `norm` (3 normalised values per slot) for mode `mode`. */
export function classifyCells(norm: Float32Array, slots: Int32Array, layout: GridLayout, mode: ModeId): Classification {
  const { X, Y, dataOrder } = layout;
  const D = dataOrder.length;
  const palette = MODES[mode]!.palette;
  const NC = palette.length;
  const centres = new Float32Array(NC * 3);
  for (let k = 0; k < NC; k++) {
    for (let ch = 0; ch < 3; ch++) {
      centres[k * 3 + ch] = (palette[k]![ch]! - INK[ch]!) / (PAPER[ch]! - INK[ch]!);
    }
  }
  const symbols = new Uint8Array(D);
  const reliability = new Float32Array(D);
  const sums = new Float64Array(NC * 4);
  const work = new Float32Array(D * 3);
  work.set(norm);

  const assign = (updateCentres: boolean): void => {
    sums.fill(0);
    for (let si = 0; si < slots.length; si++) {
      const s = slots[si]!;
      const r = work[s * 3]!;
      const g = work[s * 3 + 1]!;
      const b = work[s * 3 + 2]!;
      let d1 = 1e9;
      let d2 = 1e9;
      let best = 0;
      for (let k = 0; k < NC; k++) {
        const dr = r - centres[k * 3]!;
        const dg = g - centres[k * 3 + 1]!;
        const db = b - centres[k * 3 + 2]!;
        const d = dr * dr + dg * dg + db * db;
        if (d < d1) {
          d2 = d1;
          d1 = d;
          best = k;
        } else if (d < d2) {
          d2 = d;
        }
      }
      symbols[s] = best;
      reliability[s] = Math.sqrt(d2) - Math.sqrt(d1);
      sums[best * 4]! += r;
      sums[best * 4 + 1]! += g;
      sums[best * 4 + 2]! += b;
      sums[best * 4 + 3]!++;
    }
    if (!updateCentres) {
      return;
    }
    for (let k = 0; k < NC; k++) {
      const count = sums[k * 4 + 3]!;
      if (count < MIN_CLUSTER_CELLS) {
        continue;
      }
      for (let ch = 0; ch < 3; ch++) {
        centres[k * 3 + ch] = sums[k * 4 + ch]! / count;
      }
    }
  };

  const gbw = Math.ceil(X / GAIN_BLOCK);
  const gbh = Math.ceil(Y / GAIN_BLOCK);
  const gainSums = new Float64Array(gbw * gbh * 6);
  const gain = new Float32Array(gbw * gbh * 3);
  const cellX = new Int32Array(D);
  const cellY = new Int32Array(D);
  for (let s = 0; s < D; s++) {
    cellX[s] = dataOrder[s]! % X;
    cellY[s] = (dataOrder[s]! / X) | 0;
  }
  const gainPass = (): void => {
    gainSums.fill(0);
    // Per block and channel: the least-squares scale from the centres to the cells.
    for (let si = 0; si < slots.length; si++) {
      const s = slots[si]!;
      const block = ((cellY[s]! / GAIN_BLOCK) | 0) * gbw + ((cellX[s]! / GAIN_BLOCK) | 0);
      const k = symbols[s]!;
      for (let ch = 0; ch < 3; ch++) {
        const c = centres[k * 3 + ch]!;
        gainSums[block * 6 + ch]! += norm[s * 3 + ch]! * c;
        gainSums[block * 6 + 3 + ch]! += c * c;
      }
    }
    for (let block = 0; block < gbw * gbh; block++) {
      for (let ch = 0; ch < 3; ch++) {
        gain[block * 3 + ch] = (gainSums[block * 6 + ch]! + GAIN_PRIOR) / (gainSums[block * 6 + 3 + ch]! + GAIN_PRIOR);
      }
    }
    // Apply, bilinear between block centres.
    for (let si = 0; si < slots.length; si++) {
      const s = slots[si]!;
      const fx = Math.min(gbw - 1.0001, Math.max(0, (cellX[s]! + 0.5) / GAIN_BLOCK - 0.5));
      const fy = Math.min(gbh - 1.0001, Math.max(0, (cellY[s]! + 0.5) / GAIN_BLOCK - 0.5));
      const ix = Math.min(gbw - 2, fx | 0);
      const iy = Math.min(gbh - 2, fy | 0);
      const ax = gbw > 1 ? fx - ix : 0;
      const ay = gbh > 1 ? fy - iy : 0;
      const b00 = iy * gbw + ix;
      const b10 = gbw > 1 ? b00 + 1 : b00;
      const b01 = gbh > 1 ? b00 + gbw : b00;
      const b11 = gbw > 1 ? b01 + 1 : b01;
      for (let ch = 0; ch < 3; ch++) {
        const g =
          gain[b00 * 3 + ch]! * (1 - ax) * (1 - ay) + gain[b10 * 3 + ch]! * ax * (1 - ay) + gain[b01 * 3 + ch]! * (1 - ax) * ay + gain[b11 * 3 + ch]! * ax * ay;
        work[s * 3 + ch] = norm[s * 3 + ch]! / Math.max(MIN_GAIN, g);
      }
    }
  };

  assign(true);
  gainPass();
  assign(true);
  gainPass();
  assign(false);
  return { symbols, reliability };
}

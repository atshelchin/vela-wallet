// Stage 7 of the scanner (PROTOCOL §11.6 step 4): the colour of each data cell, normalised by
// the local paper and ink.
//
// Every four neighbouring lattice points enclose a quad with its own homography; a cell is placed
// with the quad that contains it, and read at its centre (weight 2) and at four points 0.18 cell
// from it. Its colour is mapped to 0 … 1 per channel between the ink and the paper interpolated
// from the quad's four corners (vignetting, uneven light, most of the white balance).
//
// Port of the sampling part of Scanner._decode of the reference scanner (lumen-code scan.js).

import { type Homography, type Point, applyHomography, homographyFrom4 } from "./homography.ts";
import type { GridLayout } from "./layout.ts";
import type { Lattice } from "./scan-lattice.ts";
import { type ScanImage, addRgbAt } from "./scan-image.ts";

/** The four side samples of a cell are this far from its centre (cells). */
const CELL_SAMPLE_SPREAD = 0.18;
/** Paper − ink of a channel counts as at least this (luma levels): no division by noise. */
const MIN_REFERENCE_RANGE = 12;

/**
 * The normalised RGB (3 values per slot, slot order) of the data slots in `slots`; other slots
 * stay 0.
 */
export function sampleDataCells(img: ScanImage, layout: GridLayout, lattice: Lattice, slots: Int32Array): Float32Array {
  const { X, Y, latticeX: lx, latticeY: ly, dataOrder } = layout;
  const nx = lx.length;
  const ny = ly.length;
  const P = lattice.points;
  const refs = lattice.refs;

  // Per-quad homographies (the global one where a quad is degenerate).
  const qn = (nx - 1) * (ny - 1);
  const QH: Homography[] = new Array(qn);
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const k00 = j * nx + i;
      const k10 = k00 + 1;
      const k01 = k00 + nx;
      const k11 = k01 + 1;
      const src: Point[] = [
        [lx[i]! + 0.5, ly[j]! + 0.5],
        [lx[i + 1]! + 0.5, ly[j]! + 0.5],
        [lx[i + 1]! + 0.5, ly[j + 1]! + 0.5],
        [lx[i]! + 0.5, ly[j + 1]! + 0.5],
      ];
      const dst = [k00, k10, k11, k01].map((k): Point => [P[k * 2]!, P[k * 2 + 1]!]);
      QH[j * (nx - 1) + i] = homographyFrom4(src, dst) ?? lattice.global;
    }
  }
  // The quad column of each cell column, the quad row of each cell row.
  const qiOf = new Int32Array(X);
  for (let x = 0, i = 0; x < X; x++) {
    while (i < nx - 2 && x >= lx[i + 1]!) {
      i++;
    }
    qiOf[x] = i;
  }
  const qjOf = new Int32Array(Y);
  for (let y = 0, j = 0; y < Y; y++) {
    while (j < ny - 2 && y >= ly[j + 1]!) {
      j++;
    }
    qjOf[y] = j;
  }
  // Per-quad average cell vectors du (along X) and dv (along Y).
  const QDU = new Float64Array(qn * 4);
  for (let j = 0; j < ny - 1; j++) {
    for (let i = 0; i < nx - 1; i++) {
      const k00 = j * nx + i;
      const sx = lx[i + 1]! - lx[i]!;
      const sy = ly[j + 1]! - ly[j]!;
      const q = (j * (nx - 1) + i) * 4;
      QDU[q] = (P[(k00 + 1) * 2]! - P[k00 * 2]! + P[(k00 + nx + 1) * 2]! - P[(k00 + nx) * 2]!) / (2 * sx);
      QDU[q + 1] = (P[(k00 + 1) * 2 + 1]! - P[k00 * 2 + 1]! + P[(k00 + nx + 1) * 2 + 1]! - P[(k00 + nx) * 2 + 1]!) / (2 * sx);
      QDU[q + 2] = (P[(k00 + nx) * 2]! - P[k00 * 2]! + P[(k00 + nx + 1) * 2]! - P[(k00 + 1) * 2]!) / (2 * sy);
      QDU[q + 3] = (P[(k00 + nx) * 2 + 1]! - P[k00 * 2 + 1]! + P[(k00 + nx + 1) * 2 + 1]! - P[(k00 + 1) * 2 + 1]!) / (2 * sy);
    }
  }

  const norm = new Float32Array(layout.dataCells * 3);
  const p: [number, number] = [0, 0];
  const acc = new Float32Array(3);
  for (let si = 0; si < slots.length; si++) {
    const s = slots[si]!;
    const cell = dataOrder[s]!;
    const cx = cell % X;
    const cy = (cell / X) | 0;
    const qi = qiOf[cx]!;
    const qj = qjOf[cy]!;
    const q = qj * (nx - 1) + qi;
    applyHomography(QH[q]!, cx + 0.5, cy + 0.5, p);
    const dux = QDU[q * 4]! * CELL_SAMPLE_SPREAD;
    const duy = QDU[q * 4 + 1]! * CELL_SAMPLE_SPREAD;
    const dvx = QDU[q * 4 + 2]! * CELL_SAMPLE_SPREAD;
    const dvy = QDU[q * 4 + 3]! * CELL_SAMPLE_SPREAD;
    acc[0] = acc[1] = acc[2] = 0;
    addRgbAt(img, p[0], p[1], acc, 0);
    acc[0] *= 2;
    acc[1] *= 2;
    acc[2] *= 2;
    addRgbAt(img, p[0] + dux, p[1] + duy, acc, 0);
    addRgbAt(img, p[0] - dux, p[1] - duy, acc, 0);
    addRgbAt(img, p[0] + dvx, p[1] + dvy, acc, 0);
    addRgbAt(img, p[0] - dvx, p[1] - dvy, acc, 0);
    // Paper and ink at the cell: bilinear between the quad's four lattice points.
    const fx = Math.min(1, Math.max(0, (cx - lx[qi]!) / (lx[qi + 1]! - lx[qi]!)));
    const fy = Math.min(1, Math.max(0, (cy - ly[qj]!) / (ly[qj + 1]! - ly[qj]!)));
    const k00 = qj * nx + qi;
    const w00 = (1 - fx) * (1 - fy);
    const w10 = fx * (1 - fy);
    const w01 = (1 - fx) * fy;
    const w11 = fx * fy;
    for (let ch = 0; ch < 3; ch++) {
      const paper = refs[k00 * 6 + ch]! * w00 + refs[(k00 + 1) * 6 + ch]! * w10 + refs[(k00 + nx) * 6 + ch]! * w01 + refs[(k00 + nx + 1) * 6 + ch]! * w11;
      const ink =
        refs[k00 * 6 + 3 + ch]! * w00 +
        refs[(k00 + 1) * 6 + 3 + ch]! * w10 +
        refs[(k00 + nx) * 6 + 3 + ch]! * w01 +
        refs[(k00 + nx + 1) * 6 + 3 + ch]! * w11;
      norm[s * 3 + ch] = (acc[ch]! / 6 - ink) / Math.max(paper - ink, MIN_REFERENCE_RANGE);
    }
  }
  return norm;
}

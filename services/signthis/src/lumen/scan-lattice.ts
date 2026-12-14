// Stage 6 of the scanner (PROTOCOL §11.6 step 3): the alignment-marker lattice (§4.5).
//
// The lattice is grown outward from the located corners. Each point is predicted with the
// current least-squares homography of everything located so far (seeded with virtual points
// along the corner-to-corner lines whose directions are known) plus the inverse-distance
// weighted residuals of located neighbours (lens distortion), then searched for "light centre,
// all eight neighbours dark". The homography is refitted as points are found. If fewer than 60 %
// of the markers are found, a corner was false and the geometry is rejected. Each marker also
// gives the local paper (its centre) and ink (its ring) colour for normalising the cells.
//
// Port of the lattice part of Scanner._decode of the reference scanner (lumen-code scan.js).

import { type Homography, type Point, applyHomography, fitHomography, homographyFrom4 } from "./homography.ts";
import type { FrameHeader } from "./header.ts";
import type { GridLayout } from "./layout.ts";
import type { Corners } from "./scan-header.ts";
import { type ScanImage, addRgbAt, brightCentroid, lumaAt } from "./scan-image.ts";
import { type Vec2, cornerScore, markerScore, searchPattern } from "./scan-refine.ts";

/** Lattice point states. */
const UNKNOWN = 0;
const FOUND = 1;
const PREDICTED = 2;

export interface Lattice {
  /** nx · ny points (row-major over latticeY, latticeX): image x, y of each. */
  points: Float64Array;
  /** FOUND (1) or PREDICTED (2) per point. */
  state: Uint8Array;
  /** Per point: paper RGB, ink RGB (6 values), for the cells around it. */
  refs: Float32Array;
  /** Markers found, of nx · ny − 4. */
  markersFound: number;
  cornerPatternFound: boolean;
  /** The homography of the four corner centres (cell coordinates → image). */
  global: Homography;
}

export type LatticeResult = { ok: true; lattice: Lattice } | { ok: false; reason: "lattice" | "homography" };

/** The average cell vectors along X and Y, from the corner pairs that are known. */
export function cellVectors(header: FrameHeader, R: Corners): { du0: Vec2; dv0: Vec2; cellPx: number } {
  const { X, Y } = header;
  const pairU = R.TL && R.TR ? [R.TL, R.TR] : [R.BL!, R.BR!];
  const pairV = R.TL && R.BL ? [R.TL, R.BL] : [R.TR!, R.BR!];
  const du0: Vec2 = [(pairU[1]!.x - pairU[0]!.x) / (X - 7), (pairU[1]!.y - pairU[0]!.y) / (X - 7)];
  const dv0: Vec2 = [(pairV[1]!.x - pairV[0]!.x) / (Y - 7), (pairV[1]!.y - pairV[0]!.y) / (Y - 7)];
  const cellPx = (Math.hypot(du0[0], du0[1]) + Math.hypot(dv0[0], dv0[1])) / 2;
  return { du0, dv0, cellPx };
}

/** A finder's paper is sampled at its centre and this far (modules) along each axis. */
const FINDER_WHITE_SPREAD = 0.35;
/** A finder's ink: the 8 points of the ring at this radius (modules). */
const FINDER_INK_RADIUS = 2;
/** A marker's paper: centre and this far (cells); ink: the 8-ring at 1 cell. */
const MARKER_WHITE_SPREAD = 0.2;
const MARKER_INK_RADIUS = 1;
/** Corner pattern: paper on the outer ring at 3 modules, ink on the ring at 1.5 modules. */
const CORNER_WHITE_RADIUS = 3;
const CORNER_INK_RADIUS = 1.5;
/** Virtual seed points this many cells from each finder along its known axes … */
const SEED_OFFSET = 3;
/** … with this weight in the refits (located points weigh 1). */
const SEED_WEIGHT = 0.3;
/** Pick order: a located point among the 8 neighbours counts this, one in the 5 × 5 ring 1 more. */
const NEAR_NEIGHBOUR_SCORE = 4;
const FAR_NEIGHBOUR_SCORE = 1;
/** The corner pattern waits for more support: its pick score is lowered by this. */
const CORNER_PICK_PENALTY = 3;
/** Residuals are interpolated from located points within this many lattice steps. */
const RESIDUAL_REACH = 2;
/** Search radius in cells: markers, corner pattern; fine search. */
const MARKER_SEARCH = 0.95;
const CORNER_SEARCH = 1.6;
const FINE_SEARCH = 0.3;
/** A hit must score above this share of the corners' mean contrast. */
const MIN_HIT_SHARE = 0.3;
/** Centroid radius in cells: markers, corner pattern. */
const MARKER_CENTROID = 1.15;
const CORNER_CENTROID = 1.3;
/** Refit the homography after max(REFIT_MIN, fitted >> REFIT_SHIFT) new points (a quarter). */
const REFIT_MIN = 2;
const REFIT_SHIFT = 2;
/** At least this share of the nx · ny − 4 markers must be found (if there are at least 4). */
const MIN_MARKER_SHARE = 0.6;
const MIN_MARKERS_FOR_CHECK = 4;

/** Locates the lattice of an X × Y grid from its corners (stage 6). */
export function locateLattice(img: ScanImage, header: FrameHeader, layout: GridLayout, R: Corners): LatticeResult {
  const { X, Y } = header;
  const lx = layout.latticeX;
  const ly = layout.latticeY;
  const nx = lx.length;
  const ny = ly.length;
  const available = [R.TL, R.TR, R.BL, R.BR].filter((r) => r !== null);
  const contrast = available.reduce((a, r) => a + r.white - r.ink, 0) / available.length;

  const NL = nx * ny;
  const P = new Float64Array(NL * 2);
  const state = new Uint8Array(NL);
  const refs = new Float32Array(NL * 6);
  const LDU = new Float64Array(NL * 4); // local cell vectors du, dv at the finders
  const gxOf = (k: number): number => lx[k % nx]! + 0.5;
  const gyOf = (k: number): number => ly[(k / nx) | 0]! + 0.5;

  const rgb = new Float32Array(3);
  const sampleRgb = (x: number, y: number, du: Vec2, dv: Vec2, spread: number): Float32Array => {
    rgb[0] = rgb[1] = rgb[2] = 0;
    addRgbAt(img, x, y, rgb, 0);
    addRgbAt(img, x, y, rgb, 0);
    addRgbAt(img, x + spread * du[0], y + spread * du[1], rgb, 0);
    addRgbAt(img, x - spread * du[0], y - spread * du[1], rgb, 0);
    addRgbAt(img, x + spread * dv[0], y + spread * dv[1], rgb, 0);
    addRgbAt(img, x - spread * dv[0], y - spread * dv[1], rgb, 0);
    rgb[0] /= 6;
    rgb[1] /= 6;
    rgb[2] /= 6;
    return rgb;
  };
  const setRefs = (k: number, white: ArrayLike<number>, inkPoints: Vec2[]): void => {
    for (let c = 0; c < 3; c++) {
      refs[k * 6 + c] = white[c]!;
    }
    const acc = new Float32Array(3);
    for (const [x, y] of inkPoints) {
      addRgbAt(img, x, y, acc, 0);
    }
    for (let c = 0; c < 3; c++) {
      refs[k * 6 + 3 + c] = acc[c]! / inkPoints.length;
    }
  };
  const ring = (x: number, y: number, du: Vec2, dv: Vec2, r: number): Vec2[] => {
    const points: Vec2[] = [];
    for (let a = -1; a <= 1; a++) {
      for (let b = -1; b <= 1; b++) {
        if (a || b) {
          points.push([x + r * (a * du[0] + b * dv[0]), y + r * (a * du[1] + b * dv[1])]);
        }
      }
    }
    return points;
  };
  const setCornerRefs = (k: number, px: number, py: number, du: Vec2, dv: Vec2): void => {
    const points: Vec2[] = [];
    for (const s of [-CORNER_WHITE_RADIUS, CORNER_WHITE_RADIUS]) {
      points.push([px + s * du[0], py + s * du[1]]);
      points.push([px + s * dv[0], py + s * dv[1]]);
    }
    const white = new Float32Array(3);
    for (const [x, y] of points) {
      addRgbAt(img, x, y, white, 0);
    }
    setRefs(k, [white[0]! / 4, white[1]! / 4, white[2]! / 4], ring(px, py, du, dv, CORNER_INK_RADIUS));
  };

  const { du0, dv0 } = cellVectors(header, R);
  const lu = Math.hypot(du0[0], du0[1]);
  const lv = Math.hypot(dv0[0], dv0[1]);

  const kTL = 0;
  const kTR = nx - 1;
  const kBL = (ny - 1) * nx;
  const kBR = NL - 1;
  const KEY = { TL: kTL, TR: kTR, BL: kBL } as const;
  const missingFinder = new Set<number>();
  for (const key of ["TL", "TR", "BL"] as const) {
    const F = R[key];
    const k = KEY[key];
    if (!F) {
      missingFinder.add(k);
      continue;
    }
    P[k * 2] = F.x;
    P[k * 2 + 1] = F.y;
    state[k] = FOUND;
    const du: Vec2 = [(du0[0] / lu) * F.mu, (du0[1] / lu) * F.mu];
    const dv: Vec2 = [(dv0[0] / lv) * F.mv, (dv0[1] / lv) * F.mv];
    LDU.set([du[0], du[1], dv[0], dv[1]], k * 4);
    setRefs(k, Array.from(sampleRgb(F.x, F.y, du, dv, FINDER_WHITE_SPREAD)), ring(F.x, F.y, du, dv, FINDER_INK_RADIUS));
  }
  if (R.BR) {
    P[kBR * 2] = R.BR.x;
    P[kBR * 2 + 1] = R.BR.y;
    state[kBR] = FOUND;
    setCornerRefs(kBR, R.BR.x, R.BR.y, du0, dv0);
  }

  // Seed: the corners, plus virtual points along the lines whose directions are known.
  const seedSrc: Point[] = [];
  const seedDst: Point[] = [];
  const knownU = { TL: !!(R.TL && R.TR), TR: !!(R.TL && R.TR), BL: !!(R.BL && R.BR) };
  const knownV = { TL: !!(R.TL && R.BL), BL: !!(R.TL && R.BL), TR: !!(R.TR && R.BR) };
  for (const key of ["TL", "TR", "BL"] as const) {
    const F = R[key];
    if (!F) {
      continue;
    }
    const k = KEY[key];
    const dd = LDU.subarray(k * 4, k * 4 + 4);
    const gx = gxOf(k);
    const gy = gyOf(k);
    const offsets: Vec2[] = [[0, 0]];
    if (knownU[key]) {
      offsets.push([SEED_OFFSET, 0], [-SEED_OFFSET, 0]);
    }
    if (knownV[key]) {
      offsets.push([0, SEED_OFFSET], [0, -SEED_OFFSET]);
    }
    for (const [a, b] of offsets) {
      seedSrc.push([gx + a, gy + b]);
      seedDst.push([F.x + a * dd[0]! + b * dd[2]!, F.y + a * dd[1]! + b * dd[3]!]);
    }
  }
  if (R.BR) {
    seedSrc.push([gxOf(kBR), gyOf(kBR)]);
    seedDst.push([R.BR.x, R.BR.y]);
  }
  let Hcur = fitHomography(seedSrc, seedDst);
  if (Hcur === null) {
    return { ok: false, reason: "homography" };
  }
  let fitCount = available.length;
  const refit = (): void => {
    const src = seedSrc.slice();
    const dst = seedDst.slice();
    const weights: number[] = new Array(src.length).fill(SEED_WEIGHT);
    for (let k = 0; k < NL; k++) {
      if (state[k] !== FOUND) {
        continue;
      }
      src.push([gxOf(k), gyOf(k)]);
      dst.push([P[k * 2]!, P[k * 2 + 1]!]);
      weights.push(1);
    }
    const H = fitHomography(src, dst, weights);
    if (H !== null) {
      Hcur = H;
    }
  };
  const t2: [number, number] = [0, 0];
  const predict = (k: number): { p: Vec2; du: Vec2; dv: Vec2 } => {
    const H = Hcur!;
    const i = k % nx;
    const j = (k / nx) | 0;
    const gx = gxOf(k);
    const gy = gyOf(k);
    applyHomography(H, gx, gy, t2);
    const base: Vec2 = [t2[0], t2[1]];
    let sw = 0;
    let rx = 0;
    let ry = 0;
    for (let jj = Math.max(0, j - RESIDUAL_REACH); jj <= Math.min(ny - 1, j + RESIDUAL_REACH); jj++) {
      for (let ii = Math.max(0, i - RESIDUAL_REACH); ii <= Math.min(nx - 1, i + RESIDUAL_REACH); ii++) {
        const kk = jj * nx + ii;
        if (state[kk] !== FOUND) {
          continue;
        }
        applyHomography(H, gxOf(kk), gyOf(kk), t2);
        const w = 1 / ((ii - i) * (ii - i) + (jj - j) * (jj - j));
        sw += w;
        rx += w * (P[kk * 2]! - t2[0]);
        ry += w * (P[kk * 2 + 1]! - t2[1]);
      }
    }
    if (sw > 0) {
      base[0] += rx / sw;
      base[1] += ry / sw;
    }
    const a = applyHomography(H, gx + 1, gy, [0, 0]);
    const b = applyHomography(H, gx, gy + 1, [0, 0]);
    applyHomography(H, gx, gy, t2);
    return { p: base, du: [a[0] - t2[0], a[1] - t2[1]], dv: [b[0] - t2[0], b[1] - t2[1]] };
  };

  let foundCount = 0;
  let cornerPatternFound = !!R.BR;
  for (const k of missingFinder) {
    state[k] = PREDICTED; // no marker there; its position comes from the final fit
  }
  for (;;) {
    // Next: the unknown point with the most located neighbours.
    let pick = -1;
    let pickScore = -1;
    for (let k = 0; k < NL; k++) {
      if (state[k]) {
        continue;
      }
      const i = k % nx;
      const j = (k / nx) | 0;
      let sc = 0;
      for (let jj = Math.max(0, j - 1); jj <= Math.min(ny - 1, j + 1); jj++) {
        for (let ii = Math.max(0, i - 1); ii <= Math.min(nx - 1, i + 1); ii++) {
          if (state[jj * nx + ii] === FOUND) {
            sc += NEAR_NEIGHBOUR_SCORE;
          }
        }
      }
      for (let jj = Math.max(0, j - 2); jj <= Math.min(ny - 1, j + 2); jj++) {
        for (let ii = Math.max(0, i - 2); ii <= Math.min(nx - 1, i + 2); ii++) {
          if (state[jj * nx + ii] === FOUND) {
            sc += FAR_NEIGHBOUR_SCORE;
          }
        }
      }
      if (k === kBR) {
        sc -= CORNER_PICK_PENALTY;
      }
      if (sc > pickScore) {
        pickScore = sc;
        pick = k;
      }
    }
    if (pick < 0) {
      break;
    }
    const k = pick;
    const { p: pred, du, dv } = predict(k);
    const cell = (Math.hypot(du[0], du[1]) + Math.hypot(dv[0], dv[1])) / 2;
    const isBR = k === kBR;
    const score = isBR ? cornerScore : markerScore;
    const coarse = searchPattern(img, pred, du, dv, cell * (isBR ? CORNER_SEARCH : MARKER_SEARCH), score);
    if (coarse.score > MIN_HIT_SHARE * contrast) {
      const fine = searchPattern(img, [coarse.x, coarse.y], du, dv, cell * FINE_SEARCH, score);
      const thr = isBR
        ? (lumaAt(img, fine.x, fine.y) + lumaAt(img, fine.x + 1.5 * du[0], fine.y + 1.5 * du[1])) / 2
        : lumaAt(img, fine.x, fine.y) - fine.score / 2;
      const c = brightCentroid(img, fine.x, fine.y, (isBR ? CORNER_CENTROID : MARKER_CENTROID) * cell, thr);
      const px = c ? c[0] : fine.x;
      const py = c ? c[1] : fine.y;
      P[k * 2] = px;
      P[k * 2 + 1] = py;
      state[k] = FOUND;
      if (isBR) {
        cornerPatternFound = true;
        setCornerRefs(k, px, py, du, dv);
      } else {
        foundCount++;
        setRefs(k, Array.from(sampleRgb(px, py, du, dv, MARKER_WHITE_SPREAD)), ring(px, py, du, dv, MARKER_INK_RADIUS));
      }
      if (foundCount + available.length >= fitCount + Math.max(REFIT_MIN, fitCount >> REFIT_SHIFT)) {
        refit();
        fitCount = foundCount + available.length;
      }
    } else {
      P[k * 2] = pred[0];
      P[k * 2 + 1] = pred[1];
      state[k] = PREDICTED;
    }
  }
  // A wrong corner (a false finder) predicts the lattice in the wrong place: almost no markers.
  const markerRatio = foundCount / Math.max(1, NL - 4);
  if (NL - 4 >= MIN_MARKERS_FOR_CHECK && markerRatio < MIN_MARKER_SHARE) {
    return { ok: false, reason: "lattice" };
  }
  // Corners that were never located take their position from the final fit.
  for (const k of missingFinder) {
    applyHomography(Hcur, gxOf(k), gyOf(k), t2);
    P[k * 2] = t2[0];
    P[k * 2 + 1] = t2[1];
  }
  const global = homographyFrom4(
    [
      [3.5, 3.5],
      [X - 3.5, 3.5],
      [X - 3.5, Y - 3.5],
      [3.5, Y - 3.5],
    ],
    [kTL, kTR, kBR, kBL].map((k): Point => [P[k * 2]!, P[k * 2 + 1]!]),
  );
  if (global === null) {
    return { ok: false, reason: "homography" };
  }
  // Points not found take the mean references of the nearest ring of found points.
  for (let k = 0; k < NL; k++) {
    if (state[k] === FOUND) {
      continue;
    }
    const i = k % nx;
    const j = (k / nx) | 0;
    const acc = new Float32Array(6);
    let count = 0;
    for (let r = 1; r < Math.max(nx, ny) && !count; r++) {
      for (let jj = Math.max(0, j - r); jj <= Math.min(ny - 1, j + r); jj++) {
        for (let ii = Math.max(0, i - r); ii <= Math.min(nx - 1, i + r); ii++) {
          const kk = jj * nx + ii;
          if (state[kk] !== FOUND) {
            continue;
          }
          for (let c = 0; c < 6; c++) {
            acc[c]! += refs[kk * 6 + c]!;
          }
          count++;
        }
      }
    }
    if (count) {
      for (let c = 0; c < 6; c++) {
        refs[k * 6 + c] = acc[c]! / count;
      }
    }
  }
  return { ok: true, lattice: { points: P, state, refs, markersFound: foundCount, cornerPatternFound, global } };
}

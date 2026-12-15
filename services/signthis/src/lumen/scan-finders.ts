// Stage 2 of the scanner (PROTOCOL §11.6 step 1): candidates for the three finders
// (paper–ink–paper–ink–paper = 1:1:3:1:1) and the corner pattern (1:2:1:2:1) from a run-length
// scan of the binarised rows, each cross-checked vertically, then horizontally.
//
// Port of Scanner._ratioOK, _ratioCorner, _crossCheck, findFinders and _addCandidate of the
// reference scanner (lumen-code scan.js). The tolerances are deliberately loose (blur thins the
// dark rings, bloom fattens the light parts); later stages (module fit, header CRC, marker
// lattice) reject false candidates.

import { type ScanImage, isBright } from "./scan-image.ts";

export type CandidateType = "finder" | "corner";

export interface PatternCandidate {
  /** Centre in pixel coordinates. */
  x: number;
  y: number;
  /** Module (cell) size in pixels. */
  m: number;
  /** How many scan rows found it (merged hits). */
  count: number;
  type: CandidateType;
}

/** Rows scanned: about this many over the image height (every row for images ≤ this high). */
const SCAN_ROWS = 360;
/** Finder ratio: outer runs and ring runs within (LO, HI) modules, ring runs from 0.8 · LO. */
const FINDER_RUN_LO = 0.3;
const FINDER_RUN_HI = 1.9;
const FINDER_RING_LO_FACTOR = 0.8;
/** Finder ratio: the light centre (3 modules) within (CENTRE_LO, CENTRE_HI) modules. */
const FINDER_CENTRE_LO = 1.7;
const FINDER_CENTRE_HI = 4.6;
/** Corner ratio: outer light runs and the centre dot within (OUTER_LO, OUTER_HI) modules … */
const CORNER_OUTER_LO = 0.35;
const CORNER_OUTER_HI = 1.9;
const CORNER_DOT_LO = 0.3;
const CORNER_DOT_HI = 1.9;
/** … and the two dark rings (2 modules each) within (RING_LO, RING_HI) modules. */
const CORNER_RING_LO = 1.1;
const CORNER_RING_HI = 3.2;
/** The runs just outside the pattern must be at least this many modules long. */
const MIN_NEIGHBOUR_RUN = 0.5;
/** A cross-check run may be at most this times the centre run (finders) … */
const FINDER_MAX_RUN_FACTOR = 1.5;
/** … or this times the whole horizontal pattern (corners). */
const CORNER_MAX_RUN_FACTOR = 0.6;
/** Candidates with a smaller module (pixels) are dropped: too small to carry readable cells. */
const MIN_MODULE_PX = 2;
/** Hits within this many modules of a candidate, with a similar module, are merged into it. */
const MERGE_DISTANCE = 1.5;
const MERGE_MODULE_SHARE = 0.5;

type RatioTest = (c0: number, c1: number, c2: number, c3: number, c4: number) => boolean;

/** Five runs light, dark, light, dark, light in the ratio 1:1:3:1:1 (loosely). */
export function isFinderRatio(c0: number, c1: number, c2: number, c3: number, c4: number): boolean {
  const total = c0 + c1 + c2 + c3 + c4;
  if (total < 7) {
    return false;
  }
  const m = total / 7;
  const lo = FINDER_RUN_LO * m;
  const hi = FINDER_RUN_HI * m;
  return (
    c0 > lo &&
    c0 < hi &&
    c1 > lo * FINDER_RING_LO_FACTOR &&
    c1 < hi &&
    c3 > lo * FINDER_RING_LO_FACTOR &&
    c3 < hi &&
    c4 > lo &&
    c4 < hi &&
    c2 > FINDER_CENTRE_LO * m &&
    c2 < FINDER_CENTRE_HI * m
  );
}

/** Five runs light ring, 2-wide dark ring, light dot, … in the ratio 1:2:1:2:1 (loosely). */
export function isCornerRatio(c0: number, c1: number, c2: number, c3: number, c4: number): boolean {
  const total = c0 + c1 + c2 + c3 + c4;
  if (total < 7) {
    return false;
  }
  const m = total / 7;
  return (
    c0 > CORNER_OUTER_LO * m &&
    c0 < CORNER_OUTER_HI * m &&
    c4 > CORNER_OUTER_LO * m &&
    c4 < CORNER_OUTER_HI * m &&
    c1 > CORNER_RING_LO * m &&
    c1 < CORNER_RING_HI * m &&
    c3 > CORNER_RING_LO * m &&
    c3 < CORNER_RING_HI * m &&
    c2 > CORNER_DOT_LO * m &&
    c2 < CORNER_DOT_HI * m
  );
}

/**
 * Counts the five runs through (cx, cy) along (dx, dy) and checks their ratio. Returns the offset
 * of the pattern centre from (cx, cy) (in steps, minus one) and the total length, or null.
 */
function crossCheck(img: ScanImage, cx: number, cy: number, dx: number, dy: number, maxCount: number, origTotal: number, ratio: RatioTest): { off: number; total: number } | null {
  const { width: w, height: h } = img;
  const c = [0, 0, 0, 0, 0];
  const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < w && y < h;
  let x = cx;
  let y = cy;
  while (inside(x, y) && isBright(img, x, y)) {
    c[2]!++;
    x -= dx;
    y -= dy;
  }
  if (!inside(x, y)) {
    return null;
  }
  while (inside(x, y) && !isBright(img, x, y) && c[1]! <= maxCount) {
    c[1]!++;
    x -= dx;
    y -= dy;
  }
  if (!inside(x, y) || c[1]! > maxCount) {
    return null;
  }
  while (inside(x, y) && isBright(img, x, y) && c[0]! <= maxCount) {
    c[0]!++;
    x -= dx;
    y -= dy;
  }
  if (c[0]! > maxCount) {
    return null;
  }
  x = cx + dx;
  y = cy + dy;
  let f = 1;
  while (inside(x, y) && isBright(img, x, y)) {
    c[2]!++;
    x += dx;
    y += dy;
    f++;
  }
  if (!inside(x, y)) {
    return null;
  }
  while (inside(x, y) && !isBright(img, x, y) && c[3]! <= maxCount) {
    c[3]!++;
    x += dx;
    y += dy;
    f++;
  }
  if (!inside(x, y) || c[3]! > maxCount) {
    return null;
  }
  while (inside(x, y) && isBright(img, x, y) && c[4]! <= maxCount) {
    c[4]!++;
    x += dx;
    y += dy;
    f++;
  }
  if (c[4]! > maxCount) {
    return null;
  }
  const total = c[0]! + c[1]! + c[2]! + c[3]! + c[4]!;
  // The cross-check must be within 60 % of the length of the run that started it.
  if (5 * Math.abs(total - origTotal) >= 3 * origTotal) {
    return null;
  }
  if (!ratio(c[0]!, c[1]!, c[2]!, c[3]!, c[4]!)) {
    return null;
  }
  return { off: f - c[4]! - c[3]! - c[2]! / 2, total };
}

/** Merges a hit into a near candidate of the same type and similar module, or adds it. */
function addCandidate(candidates: PatternCandidate[], x: number, y: number, m: number, type: CandidateType): void {
  for (const c of candidates) {
    if (
      c.type === type &&
      Math.abs(c.x - x) <= c.m * MERGE_DISTANCE &&
      Math.abs(c.y - y) <= c.m * MERGE_DISTANCE &&
      Math.abs(c.m - m) <= Math.max(1, MERGE_MODULE_SHARE * c.m)
    ) {
      const n = c.count;
      c.x = (c.x * n + x) / (n + 1);
      c.y = (c.y * n + y) / (n + 1);
      c.m = (c.m * n + m) / (n + 1);
      c.count++;
      return;
    }
  }
  candidates.push({ x, y, m, count: 1, type });
}

/** All finder and corner-pattern candidates of the image (stage 2). */
export function findPatternCandidates(img: ScanImage): PatternCandidate[] {
  const { width: w, height: h } = img;
  const step = Math.max(1, Math.floor(h / SCAN_ROWS));
  const candidates: PatternCandidate[] = [];
  const runLength = new Int32Array(w + 1);
  const runStart = new Int32Array(w + 1);
  const runBright = new Uint8Array(w + 1);
  for (let y = step >> 1; y < h; y += step) {
    let n = 0;
    let previous = -1;
    for (let x = 0; x < w; x++) {
      const b = isBright(img, x, y) ? 1 : 0;
      if (b !== previous) {
        runStart[n] = x;
        runLength[n] = 1;
        runBright[n] = b;
        n++;
        previous = b;
      } else {
        runLength[n - 1]!++;
      }
    }
    for (let i = 0; i + 4 < n; i++) {
      if (!runBright[i]) {
        continue;
      }
      const c0 = runLength[i]!;
      const c1 = runLength[i + 1]!;
      const c2 = runLength[i + 2]!;
      const c3 = runLength[i + 3]!;
      const c4 = runLength[i + 4]!;
      const isFinder = isFinderRatio(c0, c1, c2, c3, c4);
      const isCorner = !isFinder && isCornerRatio(c0, c1, c2, c3, c4);
      if (!isFinder && !isCorner) {
        continue;
      }
      const ratio = isFinder ? isFinderRatio : isCornerRatio;
      const total = c0 + c1 + c2 + c3 + c4;
      const m = total / 7;
      if (i > 0 && runLength[i - 1]! < MIN_NEIGHBOUR_RUN * m) {
        continue;
      }
      if (i + 5 < n && runLength[i + 5]! < MIN_NEIGHBOUR_RUN * m) {
        continue;
      }
      const cx0 = Math.floor(runStart[i + 2]! + c2 / 2);
      const maxCount = isFinder ? c2 * FINDER_MAX_RUN_FACTOR : total * CORNER_MAX_RUN_FACTOR;
      const vertical = crossCheck(img, cx0, y, 0, 1, maxCount, total, ratio);
      if (vertical === null) {
        continue;
      }
      const cy = Math.round(y - 1 + vertical.off);
      if (cy < 0 || cy >= h) {
        continue;
      }
      const horizontal = crossCheck(img, cx0, cy, 1, 0, maxCount, total, ratio);
      if (horizontal === null) {
        continue;
      }
      const cx = cx0 - 1 + horizontal.off;
      const module = (vertical.total + horizontal.total) / 14;
      if (module < MIN_MODULE_PX) {
        continue;
      }
      addCandidate(candidates, cx + 0.5, cy + 0.5, module, isFinder ? "finder" : "corner");
    }
  }
  return candidates;
}

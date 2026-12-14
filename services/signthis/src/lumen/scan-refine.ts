// Stage 4 of the scanner (PROTOCOL §11.6 step 2): the exact centre and cell size of each corner,
// and the pattern scores used to locate the corner pattern and the alignment markers.
//
// At a finder, the six ring edges along each code axis are placed at the extremum of the luma
// gradient (blur moves threshold crossings, not gradient extrema), and t = c0 + m·k + δ·e is
// fitted to them: m is the module, δ absorbs symmetric bloom or thinning of the light parts.
//
// Port of Scanner._measureAxis, _refineFinder, _refineCorner, _markerScore, _cornerScore and
// _search of the reference scanner (lumen-code scan.js).

import { solve3 } from "./homography.ts";
import type { PatternCandidate } from "./scan-finders.ts";
import { type ScanImage, brightCentroid, lumaAt } from "./scan-image.ts";

export type Vec2 = [number, number];

/** A located corner: centre, module along the two code axes, luma of its paper and ink. */
export interface RefinedCorner {
  x: number;
  y: number;
  mu: number;
  mv: number;
  white: number;
  ink: number;
}

/** Profile step along an axis, in pixels, and its half length in modules. */
const PROFILE_STEP = 0.25;
const PROFILE_MODULES = 5;
/** Half width of the central difference, in pixels. */
const DERIVATIVE_HALF = 0.25;
/** Window around each predicted edge, in modules: first pass, second pass. */
const EDGE_WINDOW_FIRST = 0.5;
const EDGE_WINDOW_SECOND = 0.35;
/** At least this many of the six edges must be found. */
const MIN_EDGES = 5;
/** The fitted module must be within (MIN, MAX) times the candidate's, the centre within SHIFT. */
const MODULE_FIT_MIN = 0.55;
const MODULE_FIT_MAX = 1.7;
const CENTRE_FIT_SHIFT = 1.5;
/** A corner whose paper is not this much lighter than its ink (luma levels) is rejected. */
const MIN_CORNER_CONTRAST = 20;
/** Radius (modules) of the centroid of a finder's light centre and of the corner pattern's dot. */
const FINDER_CENTROID_RADIUS = 2.1;
const CORNER_CENTROID_RADIUS = 1.3;
/** Corner pattern: coarse and fine search radius in modules. */
const CORNER_SEARCH_COARSE = 0.9;
const CORNER_SEARCH_FINE = 0.3;
/** Corner pattern: the light dot and ring must exceed the dark rings by this share of the contrast. */
const CORNER_STRUCTURE_SHARE = 0.12;

/**
 * Finds the six ring edges of a finder along (ux, uy) through (cx, cy) and fits them. Returns
 * the centre offset c0 along the axis and the module m, or null.
 */
export function measureAxis(img: ScanImage, cx: number, cy: number, ux: number, uy: number, m0: number): { c0: number; m: number } | null {
  const step = PROFILE_STEP;
  const tmax = PROFILE_MODULES * m0;
  const ns = Math.ceil(tmax / step);
  const N = 2 * ns + 1;
  const profile = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    const t = (i - ns) * step;
    profile[i] = lumaAt(img, cx + ux * t, cy + uy * t);
  }
  const derivative = new Float32Array(N);
  const h = Math.max(1, Math.round(DERIVATIVE_HALF / step));
  for (let i = h; i < N - h; i++) {
    derivative[i] = profile[i + h]! - profile[i - h]!;
  }
  let m = m0;
  let c0 = 0;
  for (let pass = 0; pass < 2; pass++) {
    const ks: number[] = [];
    const ts: number[] = [];
    for (const k of [-3.5, -2.5, -1.5, 1.5, 2.5, 3.5]) {
      // The sign of d(luma)/dt at this edge: the edges at ±2.5 go from ink to paper outwards.
      const ak = Math.abs(k);
      const outwardDown = ak !== 2.5;
      const sign = k > 0 ? (outwardDown ? -1 : 1) : outwardDown ? 1 : -1;
      const tc = c0 + m * k;
      const window = (pass === 0 ? EDGE_WINDOW_FIRST : EDGE_WINDOW_SECOND) * m;
      const i0 = Math.max(h + 1, Math.round((tc - window) / step) + ns);
      const i1 = Math.min(N - h - 2, Math.round((tc + window) / step) + ns);
      let bi = -1;
      let bv = 0;
      for (let i = i0; i <= i1; i++) {
        const v = derivative[i]! * sign;
        if (v > bv) {
          bv = v;
          bi = i;
        }
      }
      if (bi < 0) {
        continue;
      }
      // Sub-sample position of the extremum: the vertex of the parabola through three samples.
      const a = derivative[bi - 1]! * sign;
      const b = derivative[bi]! * sign;
      const c = derivative[bi + 1]! * sign;
      const den = a - 2 * b + c;
      const off = den < 0 ? (0.5 * (a - c)) / den : 0;
      ks.push(k);
      ts.push((bi - ns + Math.max(-0.5, Math.min(0.5, off))) * step);
    }
    if (ks.length < MIN_EDGES) {
      return null;
    }
    // Least squares of t = c0 + m·k + δ·e, e = ±1 (outward for light edges, inward for ±2.5).
    let S11 = 0;
    let S1k = 0;
    let S1e = 0;
    let Skk = 0;
    let Ske = 0;
    let See = 0;
    let b1 = 0;
    let bk = 0;
    let be = 0;
    for (let i = 0; i < ks.length; i++) {
      const k = ks[i]!;
      const e = Math.sign(k) * (Math.abs(k) === 2.5 ? -1 : 1);
      const t = ts[i]!;
      S11 += 1;
      S1k += k;
      S1e += e;
      Skk += k * k;
      Ske += k * e;
      See += e * e;
      b1 += t;
      bk += k * t;
      be += e * t;
    }
    const solution = solve3([S11, S1k, S1e, S1k, Skk, Ske, S1e, Ske, See], [b1, bk, be]);
    if (solution === null) {
      return null;
    }
    c0 = solution[0];
    m = solution[1];
    if (!(m > MODULE_FIT_MIN * m0 && m < MODULE_FIT_MAX * m0) || Math.abs(c0) > CENTRE_FIT_SHIFT * m0) {
      return null;
    }
  }
  return { c0, m };
}

/** The exact centre and modules of a finder candidate along the code axes u and v, or null. */
export function refineFinder(img: ScanImage, F: PatternCandidate, u: Vec2, v: Vec2): RefinedCorner | null {
  let { x, y } = F;
  const m = F.m;
  const white = lumaAt(img, x, y);
  const ink =
    (lumaAt(img, x + 2 * m * u[0], y + 2 * m * u[1]) +
      lumaAt(img, x - 2 * m * u[0], y - 2 * m * u[1]) +
      lumaAt(img, x + 2 * m * v[0], y + 2 * m * v[1]) +
      lumaAt(img, x - 2 * m * v[0], y - 2 * m * v[1])) /
    4;
  if (white - ink < MIN_CORNER_CONTRAST) {
    return null;
  }
  const thr = (white + ink) / 2;
  const c = brightCentroid(img, x, y, FINDER_CENTROID_RADIUS * m, thr);
  if (c !== null) {
    x = c[0];
    y = c[1];
  }
  const au = measureAxis(img, x, y, u[0], u[1], m);
  const av = measureAxis(img, x, y, v[0], v[1], m);
  if (au === null || av === null) {
    return null;
  }
  x += au.c0 * u[0] + av.c0 * v[0];
  y += au.c0 * u[1] + av.c0 * v[1];
  return { x, y, mu: au.m, mv: av.m, white, ink };
}

/** Alignment marker score at (px, py): light centre against a uniformly dark 8-ring. */
export function markerScore(img: ScanImage, px: number, py: number, du: Vec2, dv: Vec2): number {
  const c = lumaAt(img, px, py);
  let ring = 0;
  let ringMax = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      if (!a && !b) {
        continue;
      }
      const v = lumaAt(img, px + a * du[0] + b * dv[0], py + a * du[1] + b * dv[1]);
      ring += v;
      if (v > ringMax) {
        ringMax = v;
      }
    }
  }
  // A data cell rarely has all eight neighbours dark: the brightest one counts half.
  return c - (ring / 8 + ringMax) / 2;
}

/** Corner pattern score at (px, py): light dot and outer ring against the dark ring between. */
export function cornerScore(img: ScanImage, px: number, py: number, du: Vec2, dv: Vec2): number {
  const c = lumaAt(img, px, py);
  let ink = 0;
  let outer = 0;
  for (let a = -1; a <= 1; a++) {
    for (let b = -1; b <= 1; b++) {
      if (!a && !b) {
        continue;
      }
      ink += lumaAt(img, px + 1.5 * (a * du[0] + b * dv[0]), py + 1.5 * (a * du[1] + b * dv[1]));
      outer += lumaAt(img, px + 3 * (a * du[0] + b * dv[0]), py + 3 * (a * du[1] + b * dv[1]));
    }
  }
  return (c + outer / 8) / 2 - ink / 8;
}

export type PatternScore = (img: ScanImage, px: number, py: number, du: Vec2, dv: Vec2) => number;

/** The best `score` on a grid of points within `radius` pixels of `pred` (step ≈ cell / 4). */
export function searchPattern(img: ScanImage, pred: Vec2, du: Vec2, dv: Vec2, radius: number, score: PatternScore): { x: number; y: number; score: number } {
  const cell = Math.max(Math.hypot(du[0], du[1]), Math.hypot(dv[0], dv[1]));
  const step = Math.max(0.5, Math.min(cell / 4, radius / 6));
  let best = -1e9;
  let bx = pred[0];
  let by = pred[1];
  for (let oy = -radius; oy <= radius; oy += step) {
    for (let ox = -radius; ox <= radius; ox += step) {
      if (ox * ox + oy * oy > radius * radius) {
        continue;
      }
      const s = score(img, pred[0] + ox, pred[1] + oy, du, dv);
      if (s > best) {
        best = s;
        bx = pred[0] + ox;
        by = pred[1] + oy;
      }
    }
  }
  return { x: bx, y: by, score: best };
}

/** The exact centre of a corner-pattern candidate along the code axes u and v, or null. */
export function refineCornerPattern(img: ScanImage, Cc: PatternCandidate, u: Vec2, v: Vec2): RefinedCorner | null {
  const m = Cc.m;
  const du: Vec2 = [u[0] * m, u[1] * m];
  const dv: Vec2 = [v[0] * m, v[1] * m];
  const coarse = searchPattern(img, [Cc.x, Cc.y], du, dv, CORNER_SEARCH_COARSE * m, cornerScore);
  const fine = searchPattern(img, [coarse.x, coarse.y], du, dv, CORNER_SEARCH_FINE * m, cornerScore);
  let white = 0;
  let ink = 0;
  for (const sg of [-1, 1]) {
    white += lumaAt(img, fine.x + 3 * sg * du[0], fine.y + 3 * sg * du[1]) + lumaAt(img, fine.x + 3 * sg * dv[0], fine.y + 3 * sg * dv[1]);
    ink += lumaAt(img, fine.x + 1.5 * sg * du[0], fine.y + 1.5 * sg * du[1]) + lumaAt(img, fine.x + 1.5 * sg * dv[0], fine.y + 1.5 * sg * dv[1]);
  }
  white /= 4;
  ink /= 4;
  if (white - ink < MIN_CORNER_CONTRAST) {
    return null;
  }
  // Strict structure check along the code axes: light dot and outer ring, uniformly dark rings.
  const at = (a: number, b: number): number => lumaAt(img, fine.x + a * du[0] + b * dv[0], fine.y + a * du[1] + b * dv[1]);
  let minLight = lumaAt(img, fine.x, fine.y);
  let maxDark = 0;
  const lightPoints: Vec2[] = [[3, 0], [-3, 0], [0, 3], [0, -3], [3, 1.5], [3, -1.5], [-3, 1.5], [-3, -1.5], [1.5, 3], [-1.5, 3], [1.5, -3], [-1.5, -3]];
  for (const [a, b] of lightPoints) {
    minLight = Math.min(minLight, at(a, b));
  }
  const darkDirections: Vec2[] = [[1, 0], [-1, 0], [0, 1], [0, -1], [0.75, 0.75], [-0.75, 0.75], [0.75, -0.75], [-0.75, -0.75]];
  for (const r of [1.1, 2]) {
    for (const [a, b] of darkDirections) {
      maxDark = Math.max(maxDark, at(a * r, b * r));
    }
  }
  if (minLight - maxDark < CORNER_STRUCTURE_SHARE * (white - ink)) {
    return null;
  }
  const c = brightCentroid(img, fine.x, fine.y, CORNER_CENTROID_RADIUS * m, (lumaAt(img, fine.x, fine.y) + ink) / 2);
  return { x: c ? c[0] : fine.x, y: c ? c[1] : fine.y, mu: m, mv: m, white, ink };
}

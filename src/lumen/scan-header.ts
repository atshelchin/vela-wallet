// Stage 5 of the scanner (PROTOCOL §11.6 step 2): refine a corner set and read its header.
//
// A header copy (§4.4) is sampled from the corner it is next to, with the module just measured.
// The module is never exact, so 17 scale hypotheses (± 10 %) are tried, each with a two-means
// threshold and with the corner's own threshold; a correct CRC (and the rules of §6.3) is
// success. If no copy reads, the soft values of each copy's best-aligned hypothesis are unmasked
// and summed (a soft majority vote): a bit wrong in one copy is usually right in the others.
//
// Port of Scanner._readHeader, _combineHeaders, _tryCorners and _fits of the reference scanner
// (lumen-code scan.js).

import { type FrameHeader, decodeHeaderBits, headerMask } from "./header.ts";
import { HEADER_BITS, HEADER_COPIES } from "./layout.ts";
import type { CornerSet } from "./scan-corners.ts";
import { type ScanImage, lumaAt } from "./scan-image.ts";
import { type RefinedCorner, type Vec2, refineCornerPattern, refineFinder } from "./scan-refine.ts";
import type { PatternCandidate } from "./scan-finders.ts";

export type CornerKey = "TL" | "TR" | "BL" | "BR";

/** The located corners of a grid (at least three). */
export interface Corners {
  TL: RefinedCorner | null;
  TR: RefinedCorner | null;
  BL: RefinedCorner | null;
  BR: RefinedCorner | null;
}

/** Scale hypotheses of a header read: 0, ±1.25 %, ±2.5 %, … ±10 % along the copy's long side. */
const HEADER_SCALE_STEP = 0.0125;
const HEADER_SCALE_STEPS = 8;
const HEADER_SCALES: readonly number[] = buildScales();
/** A header cell is read at its centre (twice) and at four points this far (cells) from it. */
const HEADER_SAMPLE_SPREAD = 0.2;
/** Iterations of the two-means threshold. */
const TWO_MEANS_ITERATIONS = 4;
/** A copy that agrees with the sum of the others on fewer than this share of bits is left out. */
const MIN_COPY_AGREEMENT = 0.75;
/** X and Y of a header must be within this share (+ HEADER_FIT_SLACK cells) of the corner spacing. */
const HEADER_FIT_SHARE = 0.2;
const HEADER_FIT_SLACK = 3;

function buildScales(): number[] {
  const scales = [0];
  for (let i = 1; i <= HEADER_SCALE_STEPS; i++) {
    scales.push(i * HEADER_SCALE_STEP, -i * HEADER_SCALE_STEP);
  }
  return scales;
}

/** Offsets in cells, from the centre of the copy's corner, of the 70 cells of copy `which` (§4.4). */
const HEADER_OFFSETS: readonly (readonly Vec2[])[] = buildHeaderOffsets();

function buildHeaderOffsets(): Vec2[][] {
  const all: Vec2[][] = [];
  for (let which = 0; which < HEADER_COPIES; which++) {
    const offsets: Vec2[] = [];
    for (let r = 0; r < 7; r++) {
      for (let c = 0; c < 10; c++) {
        if (which === 0) {
          offsets.push([c + 5, r - 3]); // A: (8 + c, r), right of TL
        } else if (which === 1) {
          offsets.push([r - 3, c + 5]); // B: (r, 8 + c), below TL
        } else if (which === 2) {
          offsets.push([c - 14, r - 3]); // C: (X − 18 + c, r), left of TR
        } else {
          offsets.push([r - 3, c - 14]); // D: (r, Y − 18 + c), above BL
        }
      }
    }
    all.push(offsets);
  }
  return all;
}

/**
 * Reads header copy `which` next to corner F (axes u, v). Returns the header if a hypothesis
 * decodes (§6.3), else the soft bits (−1 … +1, unmasked) of the best-aligned hypothesis.
 */
export function readHeaderCopy(img: ScanImage, F: RefinedCorner, u: Vec2, v: Vec2, which: number): { header: FrameHeader } | { soft: Float32Array | null } {
  const thr = (F.white + F.ink) / 2;
  const raw = new Uint8Array(HEADER_BITS);
  const vals = new Float32Array(HEADER_BITS);
  const offsets = HEADER_OFFSETS[which]!;
  const horizontal = which === 0 || which === 2;
  const mask = headerMask(which);
  let best: Float32Array | null = null;
  let bestQuality = -1;
  for (const ds of HEADER_SCALES) {
    const su = horizontal ? 1 + ds : 1;
    const sv = horizontal ? 1 : 1 + ds;
    const ux = u[0] * F.mu * su;
    const uy = u[1] * F.mu * su;
    const vx = v[0] * F.mv * sv;
    const vy = v[1] * F.mv * sv;
    const s = HEADER_SAMPLE_SPREAD;
    for (let b = 0; b < HEADER_BITS; b++) {
      const [dx, dy] = offsets[b]!;
      const px = F.x + dx * ux + dy * vx;
      const py = F.y + dx * uy + dy * vy;
      let acc = lumaAt(img, px, py) * 2;
      acc += lumaAt(img, px + s * ux, py + s * uy) + lumaAt(img, px - s * ux, py - s * uy);
      acc += lumaAt(img, px + s * vx, py + s * vy) + lumaAt(img, px - s * vx, py - s * vy);
      vals[b] = acc / 6;
    }
    // Two-means threshold (the bits are masked, so roughly balanced); blur lowers the contrast.
    let t = thr;
    let m0 = thr;
    let m1 = thr;
    for (let it = 0; it < TWO_MEANS_ITERATIONS; it++) {
      let s0 = 0;
      let n0 = 0;
      let s1 = 0;
      let n1 = 0;
      for (let b = 0; b < HEADER_BITS; b++) {
        if (vals[b]! > t) {
          s1 += vals[b]!;
          n1++;
        } else {
          s0 += vals[b]!;
          n0++;
        }
      }
      if (!n0 || !n1) {
        break;
      }
      m0 = s0 / n0;
      m1 = s1 / n1;
      t = (m0 + m1) / 2;
    }
    for (const tt of t === thr ? [thr] : [t, thr]) {
      for (let b = 0; b < HEADER_BITS; b++) {
        raw[b] = vals[b]! > tt ? 1 : 0;
      }
      const result = decodeHeaderBits(raw, which);
      if (result.ok) {
        return { header: result.header };
      }
    }
    // Alignment quality: well-aligned samples sit far from the threshold.
    const spread = Math.max(1, m1 - m0);
    let quality = 0;
    for (let b = 0; b < HEADER_BITS; b++) {
      quality += Math.min(1, Math.abs(vals[b]! - t) / (spread / 2));
    }
    if (quality > bestQuality) {
      bestQuality = quality;
      best = new Float32Array(HEADER_BITS);
      for (let b = 0; b < HEADER_BITS; b++) {
        const value = Math.max(-1, Math.min(1, (vals[b]! - t) / (spread / 2)));
        best[b] = mask[b] ? -value : value;
      }
    }
  }
  return { soft: best };
}

/**
 * Soft majority of two or more copies (unmasked soft bits). With three or more, a copy that
 * disagrees with the sum of the others on more than a quarter of the bits was misread and is
 * left out. Returns a header that passes §6.3, or null.
 */
export function combineHeaderCopies(softs: readonly Float32Array[]): FrameHeader | null {
  if (softs.length < 2) {
    return null;
  }
  let use = softs;
  if (softs.length >= 3) {
    use = softs.filter((sv, i) => {
      let agree = 0;
      for (let b = 0; b < HEADER_BITS; b++) {
        let others = 0;
        softs.forEach((o, j) => {
          if (j !== i) {
            others += o[b]!;
          }
        });
        if (sv[b]! > 0 === others > 0) {
          agree++;
        }
      }
      return agree >= MIN_COPY_AGREEMENT * HEADER_BITS;
    });
    if (use.length < 2) {
      return null;
    }
  }
  const mask = headerMask(0);
  const raw = new Uint8Array(HEADER_BITS);
  for (let b = 0; b < HEADER_BITS; b++) {
    let s = 0;
    for (const sv of use) {
      s += sv[b]!;
    }
    raw[b] = (s > 0 ? 1 : 0) ^ mask[b]!;
  }
  const result = decodeHeaderBits(raw, 0);
  return result.ok ? result.header : null;
}

/** True if X and Y of the header agree with the measured spacing of the corners. */
export function headerFitsCorners(header: FrameHeader, R: Corners): boolean {
  const dist = (a: RefinedCorner, b: RefinedCorner): number => Math.hypot(a.x - b.x, a.y - b.y);
  const Xest = R.TL && R.TR ? dist(R.TL, R.TR) / ((R.TL.mu + R.TR.mu) / 2) + 7 : R.BL && R.BR ? dist(R.BL, R.BR) / R.BL.mu + 7 : header.X;
  const Yest = R.TL && R.BL ? dist(R.TL, R.BL) / ((R.TL.mv + R.BL.mv) / 2) + 7 : R.TR && R.BR ? dist(R.TR, R.BR) / R.TR.mv + 7 : header.Y;
  return Math.abs(header.X - Xest) <= HEADER_FIT_SHARE * Xest + HEADER_FIT_SLACK && Math.abs(header.Y - Yest) <= HEADER_FIT_SHARE * Yest + HEADER_FIT_SLACK;
}

interface Located {
  x: number;
  y: number;
}

/** The unit code axes (u along X, v along Y) at each corner, from the corners that are known. */
export function cornerAxes(Q: { TL: Located | null; TR: Located | null; BL: Located | null; BR: Located | null }): Record<CornerKey, [Vec2, Vec2]> {
  const unit = (a: Located, b: Located): Vec2 => {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const l = Math.hypot(dx, dy);
    return [dx / l, dy / l];
  };
  const uTop = Q.TL && Q.TR ? unit(Q.TL, Q.TR) : null;
  const uBottom = Q.BL && Q.BR ? unit(Q.BL, Q.BR) : null;
  const vLeft = Q.TL && Q.BL ? unit(Q.TL, Q.BL) : null;
  const vRight = Q.TR && Q.BR ? unit(Q.TR, Q.BR) : null;
  // With three corners, each pair below has at least one axis.
  return {
    TL: [(uTop ?? uBottom)!, (vLeft ?? vRight)!],
    TR: [(uTop ?? uBottom)!, (vRight ?? vLeft)!],
    BL: [(uBottom ?? uTop)!, (vLeft ?? vRight)!],
    BR: [(uBottom ?? uTop)!, (vRight ?? vLeft)!],
  };
}

/**
 * Refines the corners of a set (mirrored: TR and BL swapped) and reads a header. Returns null if
 * fewer than three corners refine or a header read does not fit the corners; a result with
 * header null is a usable geometry without a header (for the receiver's header hint).
 */
export function tryCornerSet(img: ScanImage, set: CornerSet, mirrored: boolean): { header: FrameHeader | null; corners: Corners } | null {
  const K: Record<CornerKey, PatternCandidate | null> = {
    TL: set.TL,
    TR: mirrored ? set.BL : set.TR,
    BL: mirrored ? set.TR : set.BL,
    BR: set.BR,
  };
  let axes = cornerAxes(K);
  const R: Corners = { TL: null, TR: null, BL: null, BR: null };
  for (const key of ["TL", "TR", "BL"] as const) {
    const candidate = K[key];
    if (candidate) {
      R[key] = refineFinder(img, candidate, axes[key][0], axes[key][1]);
    }
  }
  if (K.BR) {
    R.BR = refineCornerPattern(img, K.BR, axes.BR[0], axes.BR[1]);
  }
  const located = [R.TL, R.TR, R.BL, R.BR].filter((r) => r !== null).length;
  if (located < 3) {
    return null;
  }
  axes = cornerAxes(R);
  let header: FrameHeader | null = null;
  const softs: Float32Array[] = [];
  const copies: [CornerKey, number][] = [
    ["TL", 0],
    ["TL", 1],
    ["TR", 2],
    ["BL", 3],
  ];
  for (const [key, which] of copies) {
    const corner = R[key];
    if (!corner) {
      continue;
    }
    const read = readHeaderCopy(img, corner, axes[key][0], axes[key][1], which);
    if ("header" in read) {
      header = read.header;
      break;
    }
    if (read.soft) {
      softs.push(read.soft);
    }
  }
  if (!header) {
    header = combineHeaderCopies(softs);
  }
  if (!header) {
    return { header: null, corners: R }; // geometry without a header: kept for the header hint
  }
  if (!headerFitsCorners(header, R)) {
    return null;
  }
  return { header, corners: R };
}

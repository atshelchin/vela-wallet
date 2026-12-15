// Stage 3 of the scanner (PROTOCOL §11.6 step 2): which candidates are three corners of a grid.
// Any three of the four corners suffice: three finders (TL, TR, BL), or two finders plus the
// corner pattern (BR), so one glared, blurred or cut-off corner is fine. Sets are ranked by how
// much they look like three corners of a rectangle seen in perspective; the caller tries them in
// order, each also mirrored.
//
// Port of Scanner.selectSets of the reference scanner (lumen-code scan.js).

import type { PatternCandidate } from "./scan-finders.ts";

export interface CornerSet {
  TL: PatternCandidate | null;
  TR: PatternCandidate | null;
  BL: PatternCandidate | null;
  BR: PatternCandidate | null;
  score: number;
  /** The candidate indices of the set, sorted: the same three candidates are tried once. */
  key: string;
}

/** The module sizes of a set may differ by at most this factor. */
const MAX_MODULE_RATIO = 3;
/** |cos| of the angle at the right-angle vertex: at most this (perspective skews it). */
const MAX_ABS_COS = 0.65;
/** Each side from the right-angle vertex is at least this many (smallest) modules long. */
const MIN_SIDE_MODULES = 18;
/** The two sides from the right-angle vertex differ by at most this factor. */
const MAX_SIDE_RATIO = 2.6;
/** Score: weight of log2(1 + hits) per candidate, hits capped at HIT_CAP. */
const SCORE_HITS = 4;
const HIT_CAP = 15;
/** Score: penalty per unit of |cos| and per unit of (module ratio − 1); soft for perspective. */
const SCORE_COS_PENALTY = 8;
const SCORE_MODULE_PENALTY = 2;
/** Corner-pattern candidates need at least this many hits; at most this many are used. */
const CORNER_MIN_HITS = 2;
const CORNER_LIMIT = 4;
/** "Strong" finders: at least this many hits, the first STRONG_LIMIT of them; "all": ALL_LIMIT. */
const STRONG_MIN_HITS = 2;
const STRONG_LIMIT = 14;
const ALL_LIMIT = 16;
/** Sets kept from each list, in this order: strong finders, strong + corner, all, all + corner. */
const KEEP_STRONG = 8;
const KEEP_STRONG_CORNER = 4;
const KEEP_ALL = 8;
const KEEP_ALL_CORNER = 3;

/** Candidate corner sets, best first (stage 3). */
export function selectCornerSets(candidates: readonly PatternCandidate[]): CornerSet[] {
  const byStrength = (a: PatternCandidate, b: PatternCandidate): number => b.count - a.count || b.m - a.m;
  const finders = candidates.filter((c) => c.type === "finder").sort(byStrength);
  const corners = candidates
    .filter((c) => c.type === "corner" && c.count >= CORNER_MIN_HITS)
    .sort(byStrength)
    .slice(0, CORNER_LIMIT);
  const distance = (p: PatternCandidate, q: PatternCandidate): number => Math.hypot(p.x - q.x, p.y - q.y);
  const cross = (o: PatternCandidate, a: PatternCandidate, b: PatternCandidate): number => (a.x - o.x) * (b.y - o.y) - (a.y - o.y) * (b.x - o.x);

  const build = (F: readonly PatternCandidate[], withCorners: boolean): CornerSet[] => {
    const out: CornerSet[] = [];
    const consider = (P: PatternCandidate[], withCorner: boolean): void => {
      const ms = P.map((p) => p.m);
      const mmax = Math.max(...ms);
      const mmin = Math.min(...ms);
      if (mmax / mmin > MAX_MODULE_RATIO) {
        return;
      }
      // The right-angle vertex is opposite the longest side.
      const sides = [distance(P[1]!, P[2]!), distance(P[0]!, P[2]!), distance(P[0]!, P[1]!)];
      let rv = 0;
      if (sides[1]! > sides[rv]!) {
        rv = 1;
      }
      if (sides[2]! > sides[rv]!) {
        rv = 2;
      }
      const V = P[rv]!;
      const A = P[(rv + 1) % 3]!;
      const B = P[(rv + 2) % 3]!;
      const la = distance(V, A);
      const lb = distance(V, B);
      const cos = ((A.x - V.x) * (B.x - V.x) + (A.y - V.y) * (B.y - V.y)) / (la * lb);
      if (Math.abs(cos) > MAX_ABS_COS) {
        return;
      }
      if (la < MIN_SIDE_MODULES * mmin || lb < MIN_SIDE_MODULES * mmin) {
        return;
      }
      if (la / lb > MAX_SIDE_RATIO || lb / la > MAX_SIDE_RATIO) {
        return;
      }
      const set: CornerSet = { TL: null, TR: null, BL: null, BR: null, score: 0, key: "" };
      if (!withCorner) {
        set.TL = V;
        const c = cross(V, A, B) > 0;
        set.TR = c ? A : B;
        set.BL = c ? B : A;
      } else {
        const corner = P.find((p) => p.type === "corner")!;
        if (V === corner) {
          // The right angle is at BR: the two finders are TR and BL.
          set.BR = V;
          const c = cross(V, A, B) < 0;
          set.TR = c ? A : B;
          set.BL = c ? B : A;
        } else {
          // The right angle is at TR or BL; the other finder is TL (diagonal to BR).
          const other = A === corner ? B : A;
          set.BR = corner;
          set.TL = other;
          if (cross(other, V, corner) > 0) {
            set.TR = V;
          } else {
            set.BL = V;
          }
        }
      }
      // Perspective legitimately skews angles and module sizes: these penalties are soft.
      set.score =
        P.reduce((acc, p) => acc + SCORE_HITS * Math.log2(1 + Math.min(p.count, HIT_CAP)), 0) -
        SCORE_COS_PENALTY * Math.abs(cos) -
        SCORE_MODULE_PENALTY * (mmax / mmin - 1);
      set.key = P.map((p) => candidates.indexOf(p))
        .sort((a, b) => a - b)
        .join(",");
      out.push(set);
    };
    for (let a = 0; a < F.length; a++) {
      for (let b = a + 1; b < F.length; b++) {
        if (!withCorners) {
          for (let c = b + 1; c < F.length; c++) {
            consider([F[a]!, F[b]!, F[c]!], false);
          }
        } else {
          for (const k of corners) {
            consider([F[a]!, F[b]!, k], true);
          }
        }
      }
    }
    return out.sort((a, b) => b.score - a.score);
  };

  // Order: confident finders, then corner-pattern fallbacks, then single-hit finders.
  const strong = finders.filter((c) => c.count >= STRONG_MIN_HITS).slice(0, STRONG_LIMIT);
  const all = finders.slice(0, ALL_LIMIT);
  const result: CornerSet[] = [];
  const seen = new Set<string>();
  const lists = [
    build(strong, false).slice(0, KEEP_STRONG),
    build(strong, true).slice(0, KEEP_STRONG_CORNER),
    build(all, false).slice(0, KEEP_ALL),
    build(all, true).slice(0, KEEP_ALL_CORNER),
  ];
  for (const list of lists) {
    for (const set of list) {
      if (seen.has(set.key)) {
        continue;
      }
      seen.add(set.key);
      result.push(set);
    }
  }
  return result;
}

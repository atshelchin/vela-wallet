// Plane projective maps for the scanner (PROTOCOL §11.6 step 3): the exact homography of four
// point pairs, the weighted least-squares homography of four or more, and a 3 × 3 solver.
//
// A homography is 9 numbers h0 … h8, row-major, with h8 = 1:
//   x' = (h0·x + h1·y + h2) / w,  y' = (h3·x + h4·y + h5) / w,  w = h6·x + h7·y + h8.
// Port of homography / fitHomography / solve3 of the reference scanner (lumen-code scan.js).

export type Point = readonly [number, number];
export type Homography = Float64Array;

/** A pivot smaller than this means the points are degenerate (three on a line, …). */
const SINGULAR = 1e-12;

/**
 * Solves the 8 × 9 augmented system `rows` in place (Gauss–Jordan with partial pivoting) and
 * returns the homography with h8 = 1, or null if it is singular.
 */
function solveAugmented8(rows: number[][]): Homography | null {
  for (let c = 0; c < 8; c++) {
    let p = c;
    for (let r = c + 1; r < 8; r++) {
      if (Math.abs(rows[r]![c]!) > Math.abs(rows[p]![c]!)) {
        p = r;
      }
    }
    if (Math.abs(rows[p]![c]!) < SINGULAR) {
      return null;
    }
    const swap = rows[c]!;
    rows[c] = rows[p]!;
    rows[p] = swap;
    const pivotRow = rows[c]!;
    for (let r = 0; r < 8; r++) {
      if (r === c) {
        continue;
      }
      const row = rows[r]!;
      const f = row[c]! / pivotRow[c]!;
      if (f === 0) {
        continue;
      }
      for (let k = c; k < 9; k++) {
        row[k]! -= f * pivotRow[k]!;
      }
    }
  }
  const h = new Float64Array(9);
  for (let i = 0; i < 8; i++) {
    h[i] = rows[i]![8]! / rows[i]![i]!;
  }
  h[8] = 1;
  return h;
}

/** The homography that maps the four points `src` exactly onto `dst`, or null if degenerate. */
export function homographyFrom4(src: readonly Point[], dst: readonly Point[]): Homography | null {
  const rows: number[][] = [];
  for (let i = 0; i < 4; i++) {
    const [x, y] = src[i]!;
    const [u, v] = dst[i]!;
    rows.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u]);
    rows.push([0, 0, 0, x, y, 1, -v * x, -v * y, v]);
  }
  return solveAugmented8(rows);
}

/** Maps (x, y) with H into out[0], out[1]; returns out. */
export function applyHomography(H: Homography, x: number, y: number, out: [number, number]): [number, number] {
  const w = H[6]! * x + H[7]! * y + H[8]!;
  out[0] = (H[0]! * x + H[1]! * y + H[2]!) / w;
  out[1] = (H[3]! * x + H[4]! * y + H[5]!) / w;
  return out;
}

/** P · Q of two row-major 3 × 3 matrices. */
function multiply3(P: ArrayLike<number>, Q: ArrayLike<number>): Float64Array {
  const R = new Float64Array(9);
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 3; j++) {
      R[i * 3 + j] = P[i * 3]! * Q[j]! + P[i * 3 + 1]! * Q[3 + j]! + P[i * 3 + 2]! * Q[6 + j]!;
    }
  }
  return R;
}

/**
 * The least-squares homography (DLT with h8 = 1) of n ≥ 4 point pairs, with optional weights.
 * Both point sets are first moved to their centroid and scaled to a mean distance of 1 (Hartley
 * normalisation), so that the normal equations are well conditioned. Returns null for n < 4 or a
 * singular system.
 */
export function fitHomography(src: readonly Point[], dst: readonly Point[], weights?: readonly number[]): Homography | null {
  const n = src.length;
  if (n < 4) {
    return null;
  }
  let sx = 0;
  let sy = 0;
  let dx = 0;
  let dy = 0;
  for (let i = 0; i < n; i++) {
    sx += src[i]![0];
    sy += src[i]![1];
    dx += dst[i]![0];
    dy += dst[i]![1];
  }
  sx /= n;
  sy /= n;
  dx /= n;
  dy /= n;
  let ss = 0;
  let ds = 0;
  for (let i = 0; i < n; i++) {
    ss += Math.hypot(src[i]![0] - sx, src[i]![1] - sy);
    ds += Math.hypot(dst[i]![0] - dx, dst[i]![1] - dy);
  }
  ss = ss / n || 1;
  ds = ds / n || 1;

  // Normal equations N · h = B of the 2n linear equations in h0 … h7.
  const N = new Float64Array(64);
  const B = new Float64Array(8);
  const row = new Float64Array(8);
  const accumulate = (rhs: number, w: number): void => {
    for (let a = 0; a < 8; a++) {
      if (!row[a]) {
        continue;
      }
      B[a]! += w * row[a]! * rhs;
      for (let b = 0; b < 8; b++) {
        N[a * 8 + b]! += w * row[a]! * row[b]!;
      }
    }
  };
  for (let i = 0; i < n; i++) {
    const x = (src[i]![0] - sx) / ss;
    const y = (src[i]![1] - sy) / ss;
    const u = (dst[i]![0] - dx) / ds;
    const v = (dst[i]![1] - dy) / ds;
    const w = weights ? weights[i]! : 1;
    row.set([x, y, 1, 0, 0, 0, -u * x, -u * y]);
    accumulate(u, w);
    row.set([0, 0, 0, x, y, 1, -v * x, -v * y]);
    accumulate(v, w);
  }
  const rows: number[][] = [];
  for (let a = 0; a < 8; a++) {
    rows.push([...N.subarray(a * 8, a * 8 + 8), B[a]!]);
  }
  const hn = solveAugmented8(rows);
  if (hn === null) {
    return null;
  }
  // Undo the normalisation: H = Td⁻¹ · Hn · Ts.
  const Ts = [1 / ss, 0, -sx / ss, 0, 1 / ss, -sy / ss, 0, 0, 1];
  const TdInverse = [ds, 0, dx, 0, ds, dy, 0, 0, 1];
  const H = multiply3(TdInverse, multiply3(hn, Ts));
  const scale = H[8]!;
  for (let i = 0; i < 9; i++) {
    H[i]! /= scale;
  }
  return H;
}

/** Solves the 3 × 3 system M · x = b (M row-major) by Cramer's rule, or null if singular. */
export function solve3(M: ArrayLike<number>, b: ArrayLike<number>): [number, number, number] | null {
  const [a, b1, c, d, e, f, g, h, i] = [M[0]!, M[1]!, M[2]!, M[3]!, M[4]!, M[5]!, M[6]!, M[7]!, M[8]!];
  const det = a * (e * i - f * h) - b1 * (d * i - f * g) + c * (d * h - e * g);
  if (Math.abs(det) < SINGULAR) {
    return null;
  }
  const x = (b[0]! * (e * i - f * h) - b1 * (b[1]! * i - f * b[2]!) + c * (b[1]! * h - e * b[2]!)) / det;
  const y = (a * (b[1]! * i - f * b[2]!) - b[0]! * (d * i - f * g) + c * (d * b[2]! - b[1]! * g)) / det;
  const z = (a * (e * b[2]! - b[1]! * h) - b1 * (d * b[2]! - b[1]! * g) + b[0]! * (d * h - e * g)) / det;
  return [x, y, z];
}

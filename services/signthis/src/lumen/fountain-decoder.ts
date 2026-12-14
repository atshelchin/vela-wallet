// The fountain decoder of one source block (PROTOCOL §9.7).
//
// Each received symbol ESI x is one equation over GF(2): ⊕ of C[j] for j in LT(x) and of
// C[W + p] for p in PI(x) = the received bytes. The S LDPC rows and the P PI rows of §9.5 are
// equations with the value zero. The block is decodable when these equations determine
// C[0 … K−1]; since C[K …] are functions of C[0 … K−1], this is the same as: they determine all
// L intermediate symbols. The decoder finds that out in two parts:
//
//   1. Peeling with inactivation, on the sparse equations (LDPC rows and received rows). An
//      equation with one unknown column left "solves" that column. When no such equation is left,
//      the decoder declares some columns "inactive" (unknowns for part 2). The P PI columns are
//      inactive from the start, and the P dense PI rows go to part 2 directly.
//   2. Each solved column is a known value ⊕ a combination of inactive columns. Substituted into
//      the equations that part 1 did not use, they give a small dense system over the inactive
//      columns. Gauss–Jordan elimination solves it if its rank is the number of inactive
//      columns; otherwise the block is not decodable yet.
//
// The steps on the T-byte values are recorded and done only after the symbolic steps show that
// the block is decodable. Whether a set of symbols is decodable depends only on the set (§9.7);
// the choices of part 1 only change the size of the dense system.

import { type FountainParams, encodingTuple, fountainParams, ldpcRows, piRow, xorInto } from "./fountain.ts";

const ACTIVE = 0;
const SOLVED = 1;
const INACTIVE = 2;

export class FountainDecoder {
  readonly params: FountainParams;
  readonly T: number;
  private readonly seed: number;
  private readonly esis: number[] = [];
  private readonly received: Uint8Array[] = [];
  private readonly seen = new Set<number>();

  constructor(K: number, T: number, seed: number) {
    if (!Number.isInteger(T) || T < 1) {
      throw new RangeError("T is at least 1");
    }
    this.params = fountainParams(K);
    this.T = T;
    this.seed = seed >>> 0;
  }

  get K(): number {
    return this.params.K;
  }

  /** The number of different symbols received. */
  get count(): number {
    return this.esis.length;
  }

  has(esi: number): boolean {
    return this.seen.has(esi);
  }

  /** Adds symbol `esi` (the first T bytes of `payload`). Returns false if this ESI was added before. */
  add(esi: number, payload: Uint8Array): boolean {
    if (this.seen.has(esi)) {
      return false;
    }
    if (payload.length < this.T) {
      throw new RangeError("a symbol has T bytes");
    }
    this.seen.add(esi);
    this.esis.push(esi);
    this.received.push(payload.slice(0, this.T));
    return true;
  }

  /** The K · T bytes of the block, or null if the received symbols do not determine it (yet). */
  decode(): Uint8Array | null {
    const { K, S, W, P, L } = this.params;
    const T = this.T;
    const N = this.esis.length;
    if (N < K) {
      return null;
    }

    // ---- the sparse equations: rows 0 … S−1 are LDPC rows, rows S … S+N−1 received symbols.
    // Columns 0 … W−1 are C[0 … W−1]; column W + p is C[W + p].
    const R = S + N;
    const rowColumns: number[][] = [];
    const ldpc = ldpcRows(K, S);
    for (let s = 0; s < S; s++) {
      rowColumns.push([...ldpc[s]!, K + s, W + (s % P), W + ((s + 1) % P)]);
    }
    for (let i = 0; i < N; i++) {
      const { lt, pi } = encodingTuple(this.params, this.seed, this.esis[i]!);
      const columns = lt.slice();
      for (const p of pi) {
        columns.push(W + p);
      }
      rowColumns.push(columns);
    }
    const rowValue = (r: number): Uint8Array | null => (r >= S ? this.received[r - S]! : null);

    // Rows of each column below W (the PI columns are never peeled).
    const columnStart = new Int32Array(W + 1);
    for (const columns of rowColumns) {
      for (const c of columns) {
        if (c < W) {
          columnStart[c + 1]!++;
        }
      }
    }
    for (let c = 0; c < W; c++) {
      columnStart[c + 1]! += columnStart[c]!;
    }
    const columnRows = new Int32Array(columnStart[W]!);
    const fill = columnStart.slice(0, W);
    for (let r = 0; r < R; r++) {
      for (const c of rowColumns[r]!) {
        if (c < W) {
          columnRows[fill[c]!++] = r;
        }
      }
    }

    // ---- part 1: peeling with inactivation
    const state = new Uint8Array(L);
    const inactiveIndex = new Int32Array(L).fill(-1);
    const inactiveColumns: number[] = [];
    const inactivate = (c: number): void => {
      state[c] = INACTIVE;
      inactiveIndex[c] = inactiveColumns.length;
      inactiveColumns.push(c);
    };
    for (let p = 0; p < P; p++) {
      inactivate(W + p);
    }

    const activeDegree = new Int32Array(R);
    const used = new Uint8Array(R);
    const degreeOne: number[] = [];
    for (let r = 0; r < R; r++) {
      for (const c of rowColumns[r]!) {
        if (c < W) {
          activeDegree[r]!++;
        }
      }
      if (activeDegree[r] === 1) {
        degreeOne.push(r);
      }
    }
    // Column c is no longer active: the other unused rows that have it lose one active column.
    const removeColumn = (c: number, exceptRow: number): void => {
      for (let k = columnStart[c]!; k < columnStart[c + 1]!; k++) {
        const r = columnRows[k]!;
        if (r === exceptRow || used[r] === 1) {
          continue;
        }
        activeDegree[r]!--;
        if (activeDegree[r] === 1) {
          degreeOne.push(r);
        }
      }
    };

    const pivotRow = new Int32Array(L).fill(-1);
    const solvedOrder: number[] = [];
    for (;;) {
      let r = -1;
      while (degreeOne.length > 0) {
        const candidate = degreeOne.pop()!;
        if (used[candidate] === 0 && activeDegree[candidate] === 1) {
          r = candidate;
          break;
        }
      }
      if (r < 0) {
        // No row with one active column: take a row with the fewest active columns.
        let best = Infinity;
        for (let candidate = 0; candidate < R; candidate++) {
          const d = activeDegree[candidate]!;
          if (used[candidate] === 0 && d >= 1 && d < best) {
            best = d;
            r = candidate;
          }
        }
        if (r < 0) {
          break;
        }
        // Keep the active column that is in the fewest rows; inactivate the others.
        let keep = -1;
        let keepRows = Infinity;
        for (const c of rowColumns[r]!) {
          if (c < W && state[c] === ACTIVE && columnStart[c + 1]! - columnStart[c]! < keepRows) {
            keep = c;
            keepRows = columnStart[c + 1]! - columnStart[c]!;
          }
        }
        for (const c of rowColumns[r]!) {
          if (c < W && state[c] === ACTIVE && c !== keep) {
            inactivate(c);
            removeColumn(c, -1);
          }
        }
      }
      // Row r has exactly one active column: it solves that column.
      let solved = -1;
      for (const c of rowColumns[r]!) {
        if (c < W && state[c] === ACTIVE) {
          solved = c;
        }
      }
      state[solved] = SOLVED;
      pivotRow[solved] = r;
      used[r] = 1;
      solvedOrder.push(solved);
      removeColumn(solved, r);
    }
    for (let c = 0; c < W; c++) {
      if (state[c] === ACTIVE) {
        inactivate(c); // in no unused row: only part 2 can determine it
      }
    }

    // ---- part 2, symbolic: each solved column as a bit set over the inactive columns
    const I = inactiveColumns.length;
    const words = (I + 31) >>> 5;
    const solvedPosition = new Int32Array(L).fill(-1);
    const dependency = new Uint32Array(solvedOrder.length * words);
    // bits ⊕= the dependency of column c (solved) or the bit of c (inactive)
    const addColumn = (bits: Uint32Array, offset: number, c: number): void => {
      if (state[c] === SOLVED) {
        const from = solvedPosition[c]! * words;
        for (let w = 0; w < words; w++) {
          bits[offset + w]! ^= dependency[from + w]!;
        }
      } else {
        const index = inactiveIndex[c]!;
        bits[offset + (index >>> 5)]! ^= 1 << (index & 31);
      }
    };
    for (let k = 0; k < solvedOrder.length; k++) {
      const c = solvedOrder[k]!;
      solvedPosition[c] = k;
      for (const other of rowColumns[pivotRow[c]!]!) {
        if (other !== c) {
          addColumn(dependency, k * words, other); // solved earlier, or inactive
        }
      }
    }

    // The equations that part 1 did not use: unused sparse rows, then the P PI rows (§9.5 step 2:
    // ⊕ of C[i] for i in PI(h), ⊕ C[W + h] = 0).
    const equationColumns: number[][] = [];
    const equationRow: number[] = [];
    for (let r = 0; r < R; r++) {
      if (used[r] === 0) {
        equationColumns.push(rowColumns[r]!);
        equationRow.push(r);
      }
    }
    for (let h = 0; h < P; h++) {
      const columns = piRow(K, h, this.seed);
      columns.push(W + h);
      equationColumns.push(columns);
      equationRow.push(-1);
    }
    const E = equationColumns.length;
    if (E < I) {
      return null;
    }
    const matrix = new Uint32Array(E * words);
    for (let e = 0; e < E; e++) {
      for (const c of equationColumns[e]!) {
        addColumn(matrix, e * words, c);
      }
    }

    // Gauss–Jordan elimination. `order[i]` is the equation at position i; the steps
    // "equation dst ⊕= equation src" are recorded for the values.
    const order = new Int32Array(E);
    for (let e = 0; e < E; e++) {
      order[e] = e;
    }
    const steps: number[] = [];
    for (let column = 0; column < I; column++) {
      const word = column >>> 5;
      const bit = 1 << (column & 31);
      let found = -1;
      for (let i = column; i < E; i++) {
        if (matrix[order[i]! * words + word]! & bit) {
          found = i;
          break;
        }
      }
      if (found < 0) {
        return null; // rank below I: not decodable with these symbols
      }
      const pivot = order[found]!;
      order[found] = order[column]!;
      order[column] = pivot;
      for (let i = 0; i < E; i++) {
        const target = order[i]!;
        if (i !== column && matrix[target * words + word]! & bit) {
          for (let w = word; w < words; w++) {
            matrix[target * words + w]! ^= matrix[pivot * words + w]!;
          }
          steps.push(target, pivot);
        }
      }
    }

    // ---- part 3, numeric
    const value = new Uint8Array(L * T);
    const symbol = (c: number): Uint8Array => value.subarray(c * T, (c + 1) * T);
    // Pass 1: each solved column with all inactive columns taken as zero.
    const solveInOrder = (): void => {
      for (const c of solvedOrder) {
        const r = pivotRow[c]!;
        const target = symbol(c);
        const known = rowValue(r);
        if (known === null) {
          target.fill(0);
        } else {
          target.set(known);
        }
        for (const other of rowColumns[r]!) {
          if (other !== c) {
            xorInto(target, symbol(other));
          }
        }
      }
    };
    solveInOrder(); // the inactive columns of `value` are still zero here
    const equationValue = new Uint8Array(E * T);
    for (let e = 0; e < E; e++) {
      const target = equationValue.subarray(e * T, (e + 1) * T);
      const r = equationRow[e]!;
      const known = r >= 0 ? rowValue(r) : null;
      if (known !== null) {
        target.set(known);
      }
      for (const c of equationColumns[e]!) {
        if (state[c] === SOLVED) {
          xorInto(target, symbol(c));
        }
      }
    }
    for (let i = 0; i < steps.length; i += 2) {
      const dst = steps[i]!;
      const src = steps[i + 1]!;
      xorInto(equationValue.subarray(dst * T, (dst + 1) * T), equationValue.subarray(src * T, (src + 1) * T));
    }
    for (let column = 0; column < I; column++) {
      const e = order[column]!;
      symbol(inactiveColumns[column]!).set(equationValue.subarray(e * T, (e + 1) * T));
    }
    // Pass 2: the solved columns again, now with the values of the inactive columns.
    solveInOrder();
    return value.slice(0, K * T);
  }
}

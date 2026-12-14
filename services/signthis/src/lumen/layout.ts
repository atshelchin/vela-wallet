// The grid (PROTOCOL §4): cell kinds, finders, corner pattern, separators, header copies,
// alignment markers, the data order along a Hilbert curve, and the whitening values.

import { hilbert } from "./hilbert.ts";
import { mix32 } from "./mix.ts";

/** X and Y are in 40 … 511 (§4.1). */
export const MIN_DIM = 40;
export const MAX_DIM = 511;

/** Cell kinds (§4.1). The numbers are the ones of the test vectors (`kindCrc32`). */
export const CELL_DATA = 0;
export const CELL_FIXED = 1;
export const CELL_MARKER = 2;
export const CELL_HEADER = 3;

/** Header copies (§4.4): 4 copies of 70 cells, each a block of 10 columns × 7 rows. */
export const HEADER_COPIES = 4;
export const HEADER_BITS = 70;
const HEADER_COLUMNS = 10;

export interface GridLayout {
  readonly X: number;
  readonly Y: number;
  /** Kind of cell i = y · X + x: CELL_DATA, CELL_FIXED, CELL_MARKER or CELL_HEADER. Do not modify. */
  readonly kind: Uint8Array;
  /** For fixed and marker cells: 1 = paper, 0 = ink. 0 for header and data cells. Do not modify. */
  readonly light: Uint8Array;
  /** For each copy (§4.4), the cell index of header bit b, b = 0 … 69. */
  readonly headerCells: readonly Int32Array[];
  /** Lattice positions LX and LY of the alignment markers (§4.5). */
  readonly latticeX: readonly number[];
  readonly latticeY: readonly number[];
  /** Cell index of each slot, in data order (§4.6). Its length is D. Do not modify. */
  readonly dataOrder: Int32Array;
  /** Whitening value w[s] of each slot, 0 … 7 (§4.7). Do not modify. */
  readonly whitening: Uint8Array;
  /** D, the number of data cells. */
  readonly dataCells: number;
}

/** Lattice positions along one axis of `size` cells (§4.5). */
export function latticeAxis(size: number): number[] {
  const span = size - 7;
  let segs = Math.max(1, Math.floor((span + 9) / 18));
  while (segs > 1 && span < 16 * segs) {
    segs--;
  }
  const positions: number[] = [];
  for (let i = 0; i <= segs; i++) {
    positions.push(3 + Math.floor((2 * i * span + segs) / (2 * segs)));
  }
  return positions;
}

/**
 * D, the number of data cells of an X × Y grid (§4.6), without building the layout. The kinds of
 * §4.2–4.5 do not overlap (§4.1), so D = X · Y − 4 · 49 pattern cells − 4 · 15 separator cells
 * − 4 · 70 header cells − 9 · (nx · ny − 4) marker cells = X · Y − 500 − 9 · nx · ny.
 * The vectors and a test check this against the layout.
 */
export function dataCellCount(X: number, Y: number): number {
  return X * Y - 500 - 9 * latticeAxis(X).length * latticeAxis(Y).length;
}

/** w[s] = mix32(0x9E3779B9 XOR ((s + 1) · 0x85EBCA6B)) AND 7, in 32-bit arithmetic (§4.7). */
export function whiteningValue(slot: number): number {
  return mix32(0x9e3779b9 ^ Math.imul(slot + 1, 0x85ebca6b)) & 7;
}

// Layouts are pure functions of (X, Y), and a large one costs a few milliseconds and up to 2 MB,
// so the last few are kept.
const CACHE_SIZE = 4;
const cache = new Map<number, GridLayout>();

/** The layout of an X × Y grid. Throws a RangeError if X or Y is not in 40 … 511. */
export function gridLayout(X: number, Y: number): GridLayout {
  if (!Number.isInteger(X) || !Number.isInteger(Y) || X < MIN_DIM || Y < MIN_DIM || X > MAX_DIM || Y > MAX_DIM) {
    throw new RangeError(`grid ${X} × ${Y} is not in ${MIN_DIM} … ${MAX_DIM}`);
  }
  const key = X * 1024 + Y;
  const cached = cache.get(key);
  if (cached !== undefined) {
    return cached;
  }
  const layout = buildLayout(X, Y);
  if (cache.size >= CACHE_SIZE) {
    const oldest = cache.keys().next().value;
    if (oldest !== undefined) {
      cache.delete(oldest);
    }
  }
  cache.set(key, layout);
  return layout;
}

function buildLayout(X: number, Y: number): GridLayout {
  const kind = new Uint8Array(X * Y); // all CELL_DATA until a rule below assigns a kind
  const light = new Uint8Array(X * Y);
  const set = (x: number, y: number, cellKind: number, isPaper: boolean): void => {
    kind[y * X + x] = cellKind;
    light[y * X + x] = isPaper ? 1 : 0;
  };

  // §4.2 Finders and the corner pattern: 7 × 7 fixed cells, d = max(|i − 3|, |j − 3|).
  const pattern = (ox: number, oy: number, isFinder: boolean): void => {
    for (let j = 0; j < 7; j++) {
      for (let i = 0; i < 7; i++) {
        const d = Math.max(Math.abs(i - 3), Math.abs(j - 3));
        const isPaper = isFinder ? d === 3 || d <= 1 : d === 3 || d === 0;
        set(ox + i, oy + j, CELL_FIXED, isPaper);
      }
    }
  };
  pattern(0, 0, true);
  pattern(X - 7, 0, true);
  pattern(0, Y - 7, true);
  pattern(X - 7, Y - 7, false);

  // §4.3 Separators: ink cells on the inner sides of each pattern.
  for (let i = 0; i <= 7; i++) {
    set(7, i, CELL_FIXED, false);
    set(i, 7, CELL_FIXED, false);
    set(X - 8, i, CELL_FIXED, false);
    set(X - 1 - i, 7, CELL_FIXED, false);
    set(7, Y - 1 - i, CELL_FIXED, false);
    set(i, Y - 8, CELL_FIXED, false);
    set(X - 8, Y - 1 - i, CELL_FIXED, false);
    set(X - 1 - i, Y - 8, CELL_FIXED, false);
  }

  // §4.4 Header copies: bit b is at r = floor(b / 10), c = b mod 10.
  const headerCells: Int32Array[] = [];
  for (let copy = 0; copy < HEADER_COPIES; copy++) {
    headerCells.push(new Int32Array(HEADER_BITS));
  }
  for (let b = 0; b < HEADER_BITS; b++) {
    const r = Math.floor(b / HEADER_COLUMNS);
    const c = b % HEADER_COLUMNS;
    headerCells[0]![b] = r * X + (8 + c); // A: (8 + c, r)
    headerCells[1]![b] = (8 + c) * X + r; // B: (r, 8 + c)
    headerCells[2]![b] = r * X + (X - 18 + c); // C: (X − 18 + c, r)
    headerCells[3]![b] = (Y - 18 + c) * X + r; // D: (r, Y − 18 + c)
  }
  for (const cells of headerCells) {
    for (const index of cells) {
      kind[index] = CELL_HEADER;
      light[index] = 0;
    }
  }

  // §4.5 Alignment markers: 3 × 3, paper centre, at every lattice point except the four corners.
  const latticeX = latticeAxis(X);
  const latticeY = latticeAxis(Y);
  for (let j = 0; j < latticeY.length; j++) {
    for (let i = 0; i < latticeX.length; i++) {
      const isCornerPoint = (i === 0 || i === latticeX.length - 1) && (j === 0 || j === latticeY.length - 1);
      if (isCornerPoint) {
        continue;
      }
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          set(latticeX[i]! + dx, latticeY[j]! + dy, CELL_MARKER, dx === 0 && dy === 0);
        }
      }
    }
  }

  // §4.6 Data order: the data cells in the order of the Hilbert curve over the N × N square.
  let N = 1;
  while (N < Math.max(X, Y)) {
    N *= 2;
  }
  const order: number[] = [];
  for (let d = 0; d < N * N; d++) {
    const [x, y] = hilbert(N, d);
    if (x < X && y < Y && kind[y * X + x] === CELL_DATA) {
      order.push(y * X + x);
    }
  }
  const dataOrder = Int32Array.from(order);

  // §4.7 Whitening.
  const whitening = new Uint8Array(dataOrder.length);
  for (let s = 0; s < whitening.length; s++) {
    whitening[s] = whiteningValue(s);
  }

  return { X, Y, kind, light, headerCells, latticeX, latticeY, dataOrder, whitening, dataCells: dataOrder.length };
}

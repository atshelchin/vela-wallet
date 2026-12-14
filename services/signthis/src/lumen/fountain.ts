// The fountain code (PROTOCOL §9.4–9.6): parameters, intermediate symbols and encoding symbols.
//
// Intermediate symbols C[0 … L−1] of T bytes:
//   C[0 … K−1]    the K source symbols of the block
//   C[K … W−1]    S LDPC symbols  (W = K + S is prime)
//   C[W … L−1]    P PI symbols    (L = W + P)
// Encoding symbol ESI x = ⊕ of C[j] for j in LT(x), and of C[W + p] for p in PI(x).
//
// In §9.4 to §9.7, X and L are local names; they are not the grid width or the payload length.

import { Rng, bitLength, isPrime, mix32, primeAfter } from "./mix.ts";

export interface FountainParams {
  K: number;
  S: number;
  W: number;
  P: number;
  P1: number;
  L: number;
}

/** §9.4. */
export function fountainParams(K: number): FountainParams {
  if (!Number.isInteger(K) || K < 1) {
    throw new RangeError("a source block has at least one symbol");
  }
  let X = 2;
  while (X * (X - 1) < 2 * K) {
    X++;
  }
  let S = Math.max(3, Math.ceil(K / 100) + X);
  while (!isPrime(K + S)) {
    S++;
  }
  const W = K + S;
  const P = 12 + bitLength(K);
  const P1 = primeAfter(P);
  return { K, S, W, P, P1, L: W + P };
}

/** PI(h): a pseudo-random half of the source symbols (§9.5). */
export function piRow(K: number, h: number, seed: number): number[] {
  const rng = new Rng(mix32(seed ^ Math.imul(h + 1, 0x5bd1e995)));
  const members: number[] = [];
  for (let i = 0; i < K; i += 32) {
    const bits = rng.next();
    const count = Math.min(32, K - i);
    for (let t = 0; t < count; t++) {
      if ((bits >>> t) & 1) {
        members.push(i + t);
      }
    }
  }
  return members;
}

/** LDPC(s) for s = 0 … S − 1: each source symbol goes to three rows (§9.5). */
export function ldpcRows(K: number, S: number): number[][] {
  const rows: number[][] = [];
  for (let s = 0; s < S; s++) {
    rows.push([]);
  }
  for (let i = 0; i < K; i++) {
    let a = 1 + (Math.floor(i / S) % (S - 1));
    if ((2 * a) % S === 0) {
      a = 1;
    }
    const b = i % S;
    rows[b]!.push(i);
    rows[(b + a) % S]!.push(i);
    rows[(b + 2 * a) % S]!.push(i);
  }
  return rows;
}

/** DEG (§9.6): cumulative degree distribution out of 2^20, index 0 … 30. */
const DEG: readonly number[] = [
  0, 5243, 529531, 704294, 791675, 844104, 879057, 904023, 922747, 937311, 948962, 958494, 966438, 973160, 978921, 983914,
  988283, 992138, 995565, 998631, 1001391, 1003887, 1006157, 1008229, 1010129, 1011876, 1013490, 1014983, 1016370, 1017662,
  1048576,
];

export interface EncodingTuple {
  /** Indexes j of C[j], 0 ≤ j < W. */
  lt: number[];
  /** Indexes p of C[W + p], 0 ≤ p < P. */
  pi: number[];
}

/** The lists LT and PI of encoding symbol ESI x (§9.6). The rng.next() calls are in the order of the spec. */
export function encodingTuple(params: FountainParams, seed: number, esi: number): EncodingTuple {
  const { W, P, P1 } = params;
  const rng = new Rng(mix32(seed ^ Math.imul(esi + 1, 0x9e3779b1)));
  const v = rng.next() & 0xfffff;
  let d = 1;
  while (v >= DEG[d]!) {
    d++;
  }
  d = Math.max(1, Math.min(d, W - 2));
  const a = 1 + (rng.next() % (W - 1));
  let b = rng.next() % W;
  const lt = [b];
  for (let i = 1; i < d; i++) {
    b = (b + a) % W;
    lt.push(b);
  }
  const d1 = d < 4 ? 2 + (rng.next() & 1) : 2;
  const a1 = 1 + (rng.next() % (P1 - 1));
  let b1 = rng.next() % P1;
  const pi: number[] = [];
  for (let i = 0; i < d1; i++) {
    while (b1 >= P) {
      b1 = (b1 + a1) % P1;
    }
    pi.push(b1);
    b1 = (b1 + a1) % P1;
  }
  return { lt, pi };
}

/** dst ⊕= src, T bytes. */
export function xorInto(dst: Uint8Array, src: Uint8Array): void {
  for (let i = 0; i < dst.length; i++) {
    dst[i]! ^= src[i]!;
  }
}

/** The encoder of one source block (§9.5, §9.6). */
export class FountainEncoder {
  readonly params: FountainParams;
  readonly T: number;
  private readonly seed: number;
  /** C[0 … L−1], symbol i at bytes i · T … i · T + T − 1. */
  private readonly intermediate: Uint8Array;

  /** `block` is the K · T bytes of the source symbols (§9.2: zero bytes after the payload). */
  constructor(block: Uint8Array, T: number, seed: number) {
    if (!Number.isInteger(T) || T < 1 || block.length === 0 || block.length % T !== 0) {
      throw new RangeError("a source block is K ≥ 1 symbols of T bytes");
    }
    const K = block.length / T;
    this.params = fountainParams(K);
    this.T = T;
    this.seed = seed >>> 0;
    const { S, W, P, L } = this.params;
    this.intermediate = new Uint8Array(L * T);
    // Step 1: C[i] = source symbol i.
    this.intermediate.set(block, 0);
    // Step 2: C[W + h] = ⊕ of C[i] for i in PI(h).
    for (let h = 0; h < P; h++) {
      const target = this.symbol(W + h);
      for (const i of piRow(K, h, this.seed)) {
        xorInto(target, this.symbol(i));
      }
    }
    // Step 3 (after step 2): C[K + s] = ⊕ of C[i] for i in LDPC(s), ⊕ two PI symbols.
    const ldpc = ldpcRows(K, S);
    for (let s = 0; s < S; s++) {
      const target = this.symbol(K + s);
      for (const i of ldpc[s]!) {
        xorInto(target, this.symbol(i));
      }
      xorInto(target, this.symbol(W + (s % P)));
      xorInto(target, this.symbol(W + ((s + 1) % P)));
    }
  }

  private symbol(index: number): Uint8Array {
    return this.intermediate.subarray(index * this.T, (index + 1) * this.T);
  }

  /** Encoding symbol ESI `esi` (T bytes), written into `out` if given. */
  encode(esi: number, out: Uint8Array = new Uint8Array(this.T)): Uint8Array {
    const { lt, pi } = encodingTuple(this.params, this.seed, esi);
    const result = out.subarray(0, this.T);
    result.fill(0);
    for (const j of lt) {
      xorInto(result, this.symbol(j));
    }
    for (const p of pi) {
      xorInto(result, this.symbol(this.params.W + p));
    }
    return result;
  }
}

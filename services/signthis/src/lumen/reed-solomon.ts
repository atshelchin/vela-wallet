// Reed–Solomon codewords (PROTOCOL §7.1).
//
//   field      GF(2^8), primitive polynomial x^8 + x^4 + x^3 + x^2 + 1 (0x11D), α = 2
//   generator  g(x) = (x − α^0)(x − α^1) … (x − α^(nsym−1))
//   codeword   systematic: message, then the remainder of message(x) · x^nsym divided by g(x)
//   byte i     the coefficient of x^(n−1−i)
//
// Decoding corrects e errors and f erasures (known positions) when 2e + f ≤ nsym:
// syndromes, erasure locator, Berlekamp–Massey on the Forney syndromes, Chien search and the
// Forney formula, then a check that the result is a codeword.
//
// Polynomials in this file are number arrays, lowest degree first: p[i] is the coefficient of x^i.

const EXP = new Uint8Array(512); // EXP[i] = α^i, doubled so that EXP[LOG[a] + LOG[b]] needs no mod
const LOG = new Uint8Array(256); // LOG[α^i] = i; LOG[0] is not used
buildTables();

function buildTables(): void {
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) {
      x ^= 0x11d;
    }
  }
  for (let i = 255; i < 512; i++) {
    EXP[i] = EXP[i - 255]!;
  }
}

function mul(a: number, b: number): number {
  return a === 0 || b === 0 ? 0 : EXP[LOG[a]! + LOG[b]!]!;
}

function div(a: number, b: number): number {
  if (b === 0) {
    throw new RangeError("division by zero in GF(256)");
  }
  return a === 0 ? 0 : EXP[LOG[a]! + 255 - LOG[b]!]!;
}

/** α^e for any integer e ≥ 0. */
function alphaPower(e: number): number {
  return EXP[e % 255]!;
}

/** Value of p(x) (lowest degree first). */
function evaluate(p: readonly number[], x: number): number {
  let y = 0;
  for (let i = p.length - 1; i >= 0; i--) {
    y = mul(y, x) ^ p[i]!;
  }
  return y;
}

function multiply(a: readonly number[], b: readonly number[]): number[] {
  const out = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      out[i + j]! ^= mul(a[i]!, b[j]!);
    }
  }
  return out;
}

function degree(p: readonly number[]): number {
  let d = p.length - 1;
  while (d > 0 && p[d] === 0) {
    d--;
  }
  return d;
}

// ---------------------------------------------------------------- encoding (§7.1)

/** Coefficients of g(x), highest degree first: g[0] = 1, g[nsym] is the constant term. */
const generators = new Map<number, Uint8Array>();

function generator(nsym: number): Uint8Array {
  const cached = generators.get(nsym);
  if (cached !== undefined) {
    return cached;
  }
  // Highest degree first here: multiply by (x + α^i) for i = 0 … nsym − 1.
  let g = [1];
  for (let i = 0; i < nsym; i++) {
    const next = new Array<number>(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) {
      next[j]! ^= g[j]!;
      next[j + 1]! ^= mul(g[j]!, alphaPower(i));
    }
    g = next;
  }
  const result = Uint8Array.from(g);
  generators.set(nsym, result);
  return result;
}

function checkSizes(n: number, nsym: number): void {
  if (!Number.isInteger(nsym) || nsym < 1 || !Number.isInteger(n) || n <= nsym || n > 255) {
    throw new RangeError(`no Reed–Solomon code with n = ${n}, nsym = ${nsym}`);
  }
}

/** The codeword of `message` with `nsym` parity bytes: n = message.length + nsym ≤ 255. */
export function rsEncode(message: Uint8Array, nsym: number): Uint8Array {
  checkSizes(message.length + nsym, nsym);
  const g = generator(nsym);
  // Long division of message(x) · x^nsym by g(x); `remainder` holds the running remainder,
  // highest degree first.
  const remainder = new Uint8Array(nsym);
  for (let i = 0; i < message.length; i++) {
    const factor = message[i]! ^ remainder[0]!;
    for (let j = 0; j < nsym - 1; j++) {
      remainder[j] = remainder[j + 1]! ^ mul(factor, g[j + 1]!);
    }
    remainder[nsym - 1] = mul(factor, g[nsym]!);
  }
  const codeword = new Uint8Array(message.length + nsym);
  codeword.set(message, 0);
  codeword.set(remainder, message.length);
  return codeword;
}

// ---------------------------------------------------------------- decoding

/** S[j] = r(α^j), j = 0 … nsym − 1. Returns null if all are 0 (r is a codeword). */
function syndromes(word: Uint8Array, nsym: number): number[] | null {
  const S = new Array<number>(nsym).fill(0);
  let allZero = true;
  for (let j = 0; j < nsym; j++) {
    const x = alphaPower(j);
    let s = 0;
    for (let i = 0; i < word.length; i++) {
      s = mul(s, x) ^ word[i]!;
    }
    S[j] = s;
    if (s !== 0) {
      allZero = false;
    }
  }
  return allZero ? null : S;
}

/**
 * Berlekamp–Massey: the shortest LFSR (connection polynomial C, C[0] = 1) that makes the
 * sequence s. Returns C and its length L.
 */
function berlekampMassey(s: readonly number[]): { C: number[]; L: number } {
  let C = [1];
  let B = [1];
  let L = 0;
  let shift = 1;
  let lastDiscrepancy = 1;
  for (let r = 0; r < s.length; r++) {
    let d = s[r]!;
    for (let i = 1; i <= L && i < C.length; i++) {
      d ^= mul(C[i]!, s[r - i]!);
    }
    if (d === 0) {
      shift++;
      continue;
    }
    // C(x) − (d / b) · x^shift · B(x)
    const factor = div(d, lastDiscrepancy);
    const next = C.slice();
    while (next.length < B.length + shift) {
      next.push(0);
    }
    for (let i = 0; i < B.length; i++) {
      next[i + shift]! ^= mul(factor, B[i]!);
    }
    if (2 * L <= r) {
      B = C;
      L = r + 1 - L;
      lastDiscrepancy = d;
      shift = 1;
    } else {
      shift++;
    }
    C = next;
  }
  return { C, L };
}

/**
 * Corrects `word` (a received codeword of n = word.length bytes with nsym parity bytes) in place.
 * `erasures` are distinct byte positions that are known to be unreliable. Returns true if the
 * result is a codeword (always so when 2 · errors + erasures ≤ nsym); otherwise returns false and
 * leaves `word` unchanged.
 */
export function rsCorrect(word: Uint8Array, nsym: number, erasures: readonly number[] = []): boolean {
  const n = word.length;
  checkSizes(n, nsym);
  const erased = new Set<number>();
  for (const position of erasures) {
    if (!Number.isInteger(position) || position < 0 || position >= n || erased.has(position)) {
      throw new RangeError("erasures must be distinct byte positions of the codeword");
    }
    erased.add(position);
  }

  const S = syndromes(word, nsym);
  if (S === null) {
    return true;
  }
  const f = erasures.length;
  if (f > nsym) {
    return false;
  }

  // Erasure locator Γ(x) = Π (1 + X_k x), with X_k = α^(n−1−position).
  let gamma = [1];
  for (const position of erasures) {
    gamma = multiply(gamma, [1, alphaPower(n - 1 - position)]);
  }

  // Forney syndromes: Ξ(x) = Γ(x) · S(x) mod x^nsym. Coefficients f … nsym − 1 obey the
  // recurrence of the error locator σ(x), so Berlekamp–Massey finds σ from them.
  const xi = multiply(gamma, S).slice(0, nsym);
  const { C: sigma, L: errorCount } = berlekampMassey(xi.slice(f));
  if (2 * errorCount + f > nsym) {
    return false;
  }

  // Locator of errors and erasures Λ(x) = σ(x) · Γ(x). Its roots are X^(−1) for each bad position.
  const lambda = multiply(sigma, gamma);
  const lambdaDegree = degree(lambda);
  const positions: number[] = [];
  for (let position = 0; position < n; position++) {
    const xInverse = alphaPower(255 - ((n - 1 - position) % 255));
    if (evaluate(lambda, xInverse) === 0) {
      positions.push(position);
    }
  }
  if (positions.length !== lambdaDegree) {
    return false; // some roots are not positions of this codeword: too many errors
  }

  // Forney: e = X · Ω(X^−1) / Λ'(X^−1), with Ω(x) = S(x) · Λ(x) mod x^nsym (first root α^0).
  const omega = multiply(S, lambda).slice(0, nsym);
  const lambdaDerivative = new Array<number>(Math.max(1, lambda.length - 1)).fill(0);
  for (let i = 1; i < lambda.length; i += 2) {
    lambdaDerivative[i - 1] = lambda[i]!; // in characteristic 2, only odd powers remain
  }
  const corrected = word.slice();
  for (const position of positions) {
    const X = alphaPower(n - 1 - position);
    const xInverse = div(1, X);
    const denominator = evaluate(lambdaDerivative, xInverse);
    if (denominator === 0) {
      return false;
    }
    corrected[position]! ^= mul(X, div(evaluate(omega, xInverse), denominator));
  }

  if (syndromes(corrected, nsym) !== null) {
    return false;
  }
  word.set(corrected);
  return true;
}

// The integer hash and generator of Lumen Code (PROTOCOL Appendix A.1, A.2), and the prime
// tests of the fountain parameters (§9.4). All arithmetic is 32-bit unsigned.

/** mix32 (Appendix A.1). Any integer input is first reduced modulo 2^32. */
export function mix32(input: number): number {
  let x = input >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

/** Rng (Appendix A.2): state = state + 0x9E3779B9, then output mix32(state). */
export class Rng {
  private state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    this.state = (this.state + 0x9e3779b9) >>> 0;
    return mix32(this.state);
  }
}

/** A prime is an integer ≥ 2 with no divisors other than 1 and itself (§2.2). */
export function isPrime(value: number): boolean {
  if (value < 2) {
    return false;
  }
  if (value % 2 === 0) {
    return value === 2;
  }
  for (let divisor = 3; divisor * divisor <= value; divisor += 2) {
    if (value % divisor === 0) {
      return false;
    }
  }
  return true;
}

/** The smallest prime strictly greater than `value` (P1 of §9.4). */
export function primeAfter(value: number): number {
  let candidate = value + 1;
  while (!isPrime(candidate)) {
    candidate++;
  }
  return candidate;
}

/** bitlen(k) of §2.2: the number of bits in k. bitlen(0) = 0. */
export function bitLength(value: number): number {
  return 32 - Math.clz32(value);
}

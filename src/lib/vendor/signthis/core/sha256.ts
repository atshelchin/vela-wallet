// Vendored from signthis.dev src/core/sha256.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// SHA-256, FIPS 180-4 §6.2. Synchronous, so the evaluator needs no browser API.

// K: the first 32 bits of the fractional parts of the cube roots of the first 64 primes (§4.2.2).
const K: readonly number[] = [
  0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
  0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
  0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
  0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
  0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2,
];

// Initial hash value H(0): fractional parts of the square roots of the first 8 primes (§5.3.3).
const INITIAL_HASH: readonly number[] = [
  0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19,
];

function rotateRight32(word: number, amount: number): number {
  return ((word >>> amount) | (word << (32 - amount))) >>> 0;
}

/** Padding (§5.1.1): a 1 bit, zeros, then the bit length as a 64-bit big-endian integer. */
function pad(data: Uint8Array): Uint8Array {
  const paddedLength = Math.ceil((data.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLength);
  padded.set(data);
  padded[data.length] = 0x80;
  let bitLength = BigInt(data.length) * 8n;
  for (let i = paddedLength - 1; i >= paddedLength - 8; i--) {
    padded[i] = Number(bitLength & 0xffn);
    bitLength >>= 8n;
  }
  return padded;
}

export function sha256(data: Uint8Array): Uint8Array {
  const padded = pad(data);
  const hash = [...INITIAL_HASH];
  const schedule = new Array<number>(64).fill(0);

  for (let block = 0; block < padded.length; block += 64) {
    // Message schedule W (§6.2.2 step 1).
    for (let t = 0; t < 16; t++) {
      const i = block + 4 * t;
      schedule[t] = ((padded[i]! << 24) | (padded[i + 1]! << 16) | (padded[i + 2]! << 8) | padded[i + 3]!) >>> 0;
    }
    for (let t = 16; t < 64; t++) {
      const w15 = schedule[t - 15]!;
      const w2 = schedule[t - 2]!;
      const sigma0 = rotateRight32(w15, 7) ^ rotateRight32(w15, 18) ^ (w15 >>> 3);
      const sigma1 = rotateRight32(w2, 17) ^ rotateRight32(w2, 19) ^ (w2 >>> 10);
      schedule[t] = (sigma1 + schedule[t - 7]! + sigma0 + schedule[t - 16]!) >>> 0;
    }

    // Compression (§6.2.2 steps 2–4).
    let [a, b, c, d, e, f, g, h] = hash as [number, number, number, number, number, number, number, number];
    for (let t = 0; t < 64; t++) {
      const bigSigma1 = rotateRight32(e, 6) ^ rotateRight32(e, 11) ^ rotateRight32(e, 25);
      const choose = (e & f) ^ (~e & g);
      const t1 = (h + bigSigma1 + choose + K[t]! + schedule[t]!) >>> 0;
      const bigSigma0 = rotateRight32(a, 2) ^ rotateRight32(a, 13) ^ rotateRight32(a, 22);
      const majority = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (bigSigma0 + majority) >>> 0;
      h = g;
      g = f;
      f = e;
      e = (d + t1) >>> 0;
      d = c;
      c = b;
      b = a;
      a = (t1 + t2) >>> 0;
    }

    const working = [a, b, c, d, e, f, g, h];
    for (let i = 0; i < 8; i++) {
      hash[i] = (hash[i]! + working[i]!) >>> 0;
    }
  }

  const out = new Uint8Array(32);
  for (let i = 0; i < 8; i++) {
    const word = hash[i]!;
    out[4 * i] = word >>> 24;
    out[4 * i + 1] = (word >>> 16) & 0xff;
    out[4 * i + 2] = (word >>> 8) & 0xff;
    out[4 * i + 3] = word & 0xff;
  }
  return out;
}

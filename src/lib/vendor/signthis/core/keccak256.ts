// Vendored from signthis.dev src/core/keccak256.ts at 0862372683775a08abb114dc94f5a4da86b1cb7d; unmodified below this line (../VENDORED.md).
// Keccak-256 as used by Ethereum: the Keccak[c=512] sponge with the original
// Keccak padding (pad10*1, domain byte 0x01), not the FIPS 202 SHA3-256 padding (0x06).
// Reference: FIPS 202 §3 (Keccak-p[1600, 24]) and the Keccak reference, version 3.
//
// Lanes are 64-bit words held as bigint. This favours readability over speed.

const RATE_BYTES = 136; // (1600 - 2 * 256) / 8
const MASK_64 = (1n << 64n) - 1n;

// Round constants RC[i] for the iota step (FIPS 202 §3.2.5).
const ROUND_CONSTANTS: readonly bigint[] = [
  0x0000000000000001n, 0x0000000000008082n, 0x800000000000808an, 0x8000000080008000n,
  0x000000000000808bn, 0x0000000080000001n, 0x8000000080008081n, 0x8000000000008009n,
  0x000000000000008an, 0x0000000000000088n, 0x0000000080008009n, 0x000000008000000an,
  0x000000008000808bn, 0x800000000000008bn, 0x8000000000008089n, 0x8000000000008003n,
  0x8000000000008002n, 0x8000000000000080n, 0x000000000000800an, 0x800000008000000an,
  0x8000000080008081n, 0x8000000000008080n, 0x0000000080000001n, 0x8000000080008008n,
];

// Rotation offsets for the rho step, indexed by x + 5 * y (FIPS 202 §3.2.2, Table 2).
const ROTATION_OFFSETS: readonly number[] = [
  0, 1, 62, 28, 27,
  36, 44, 6, 55, 20,
  3, 10, 43, 25, 39,
  41, 45, 15, 21, 8,
  18, 2, 61, 56, 14,
];

function rotateLeft64(lane: bigint, amount: number): bigint {
  if (amount === 0) {
    return lane;
  }
  const n = BigInt(amount);
  return ((lane << n) | (lane >> (64n - n))) & MASK_64;
}

function lane(state: bigint[], x: number, y: number): bigint {
  return state[(x % 5) + 5 * (y % 5)]!;
}

/** Keccak-f[1600]: 24 rounds of theta, rho, pi, chi, iota on 25 lanes, in place. */
function keccakF1600(state: bigint[]): void {
  for (let round = 0; round < 24; round++) {
    // theta: XOR each lane with the parities of two neighbouring columns.
    const parity: bigint[] = [];
    for (let x = 0; x < 5; x++) {
      parity.push(lane(state, x, 0) ^ lane(state, x, 1) ^ lane(state, x, 2) ^ lane(state, x, 3) ^ lane(state, x, 4));
    }
    for (let x = 0; x < 5; x++) {
      const d = parity[(x + 4) % 5]! ^ rotateLeft64(parity[(x + 1) % 5]!, 1);
      for (let y = 0; y < 5; y++) {
        state[x + 5 * y] = state[x + 5 * y]! ^ d;
      }
    }

    // rho and pi: rotate each lane, then move lane (x, y) to (y, 2x + 3y).
    const moved: bigint[] = new Array<bigint>(25).fill(0n);
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const target = y + 5 * ((2 * x + 3 * y) % 5);
        moved[target] = rotateLeft64(lane(state, x, y), ROTATION_OFFSETS[x + 5 * y]!);
      }
    }

    // chi: a[x] ^= (~a[x+1]) & a[x+2] along each row.
    for (let x = 0; x < 5; x++) {
      for (let y = 0; y < 5; y++) {
        const notNext = lane(moved, x + 1, y) ^ MASK_64;
        state[x + 5 * y] = lane(moved, x, y) ^ (notNext & lane(moved, x + 2, y));
      }
    }

    // iota
    state[0] = state[0]! ^ ROUND_CONSTANTS[round]!;
  }
}

function readLaneLittleEndian(bytes: Uint8Array, offset: number): bigint {
  let value = 0n;
  for (let i = 7; i >= 0; i--) {
    value = (value << 8n) | BigInt(bytes[offset + i]!);
  }
  return value;
}

/**
 * The Keccak sponge with rate 1088 bits and a 256-bit output.
 * `domainByte` is 0x01 for Keccak-256 and 0x06 for SHA3-256; it is exposed
 * only so tests can compare the shared permutation with a SHA3-256 reference.
 */
export function keccakSponge256(data: Uint8Array, domainByte: number): Uint8Array {
  // Padding: the domain byte right after the message, 0x80 in the last byte of the block.
  const paddedLength = data.length + (RATE_BYTES - (data.length % RATE_BYTES));
  const padded = new Uint8Array(paddedLength);
  padded.set(data);
  padded[data.length] = padded[data.length]! ^ domainByte;
  padded[paddedLength - 1] = padded[paddedLength - 1]! ^ 0x80;

  const state: bigint[] = new Array<bigint>(25).fill(0n);
  for (let block = 0; block < paddedLength; block += RATE_BYTES) {
    for (let i = 0; i < RATE_BYTES / 8; i++) {
      state[i] = state[i]! ^ readLaneLittleEndian(padded, block + 8 * i);
    }
    keccakF1600(state);
  }

  // Squeeze 32 bytes: lanes 0..3, each little-endian.
  const out = new Uint8Array(32);
  for (let i = 0; i < 4; i++) {
    let value = state[i]!;
    for (let j = 0; j < 8; j++) {
      out[8 * i + j] = Number(value & 0xffn);
      value >>= 8n;
    }
  }
  return out;
}

export function keccak256(data: Uint8Array): Uint8Array {
  return keccakSponge256(data, 0x01);
}

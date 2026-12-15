// Unit tests beyond the vectors: Reed–Solomon at and beyond its capacity, the inflater against
// zlib, the UTF-8 decoder against the platform's strict decoder, and the grid formulas.

import { describe, expect, test } from "bun:test";
import { deflateRawSync } from "node:zlib";
import { FountainDecoder } from "./fountain-decoder.ts";
import { FountainEncoder } from "./fountain.ts";
import { type FrameHeader, decodeHeaderBits, encodeHeaderBits } from "./header.ts";
import { inflate } from "./inflate.ts";
import { dataCellCount, gridLayout } from "./layout.ts";
import { Rng } from "./mix.ts";
import { rsCorrect, rsEncode } from "./reed-solomon.ts";
import { utf8Cut, utf8DecodeStrict, utf8Encode } from "./utf8.ts";

function randomBytes(length: number, rng: Rng): Uint8Array {
  const out = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    out[i] = rng.next() & 255;
  }
  return out;
}

/** `count` distinct positions in 0 … n − 1. */
function positions(n: number, count: number, rng: Rng): number[] {
  const all = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = rng.next() % (i + 1);
    [all[i], all[j]] = [all[j]!, all[i]!];
  }
  return all.slice(0, count);
}

describe("Reed–Solomon", () => {
  test("corrects every pattern with 2 · errors + erasures ≤ nsym (random trials)", () => {
    const rng = new Rng(1);
    for (let trial = 0; trial < 600; trial++) {
      const nsym = 2 * (1 + (rng.next() % 40));
      const k = 1 + (rng.next() % (255 - nsym));
      const codeword = rsEncode(randomBytes(k, rng), nsym);
      const n = codeword.length;
      const erasureCount = rng.next() % (Math.min(n, nsym) + 1);
      const errorCount = Math.floor((nsym - erasureCount) / 2) - (rng.next() % 2 === 0 ? 0 : Math.min(1, Math.floor((nsym - erasureCount) / 2)));
      const bad = positions(n, errorCount + erasureCount, rng);
      const received = codeword.slice();
      for (const p of bad.slice(0, errorCount)) {
        received[p]! ^= 1 + (rng.next() % 255);
      }
      const erasures = bad.slice(errorCount);
      for (const p of erasures) {
        received[p] = rng.next() & 255;
      }
      expect(rsCorrect(received, nsym, erasures)).toBe(true);
      expect(received).toEqual(codeword);
    }
  });

  test("beyond capacity it fails or returns a codeword, and never changes the input on failure", () => {
    const rng = new Rng(2);
    let failures = 0;
    for (let trial = 0; trial < 300; trial++) {
      const nsym = 2 * (2 + (rng.next() % 20));
      const codeword = rsEncode(randomBytes(30 + (rng.next() % 100), rng), nsym);
      const received = codeword.slice();
      for (const p of positions(codeword.length, nsym / 2 + 1 + (rng.next() % 10), rng)) {
        received[p]! ^= 1 + (rng.next() % 255);
      }
      const before = received.slice();
      if (rsCorrect(received, nsym)) {
        // A miscorrection is possible beyond capacity; then the result must be a codeword.
        expect(rsEncode(received.subarray(0, received.length - nsym), nsym)).toEqual(received);
      } else {
        failures++;
        expect(received).toEqual(before);
      }
    }
    expect(failures).toBeGreaterThan(250);
  });

  test("an unchanged codeword decodes with and without erasures", () => {
    const codeword = rsEncode(utf8Encode("Lumen Code"), 10);
    expect(rsCorrect(codeword.slice(), 10)).toBe(true);
    expect(rsCorrect(codeword.slice(), 10, [0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).toBe(true);
    expect(() => rsCorrect(codeword.slice(), 10, [1, 1])).toThrow(RangeError);
  });
});

describe("inflate", () => {
  const rng = new Rng(3);
  const samples: [string, Uint8Array][] = [
    ["empty", new Uint8Array(0)],
    ["random 10 KB", randomBytes(10000, rng)],
    ["text 100 KB", utf8Encode("The quick brown fox jumps over the lazy dog. ".repeat(2300))],
    ["runs", Uint8Array.from({ length: 70000 }, (_, i) => (i >> 9) & 3)],
  ];
  for (const [label, data] of samples) {
    for (const level of [0, 1, 6, 9]) {
      test(`${label}, zlib level ${level}`, () => {
        const deflated = new Uint8Array(deflateRawSync(data, { level }));
        expect(inflate(deflated, data.length)).toEqual(data);
        if (data.length > 0) {
          expect(inflate(deflated, data.length - 1)).toBeNull(); // §11.3: output longer than F
        }
        expect(inflate(Uint8Array.from([...deflated, 0]), data.length)).toBeNull(); // §9.1: a byte after the stream
        expect(inflate(deflated.subarray(0, deflated.length - 1), data.length)).toBeNull(); // cut
      });
    }
  }
  test("a decompression bomb stops at the limit", () => {
    const bomb = new Uint8Array(deflateRawSync(new Uint8Array(50 * 1024 * 1024), { level: 9 }));
    expect(bomb.length).toBeLessThan(60000);
    expect(inflate(bomb, 1024 * 1024)).toBeNull();
  });
});

describe("UTF-8", () => {
  const strict = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true });
  const platform = (bytes: Uint8Array): string | null => {
    try {
      return strict.decode(bytes);
    } catch {
      return null;
    }
  };
  test("the strict decoder agrees with the platform's fatal decoder on random byte strings", () => {
    const rng = new Rng(4);
    for (let trial = 0; trial < 20000; trial++) {
      const length = 1 + (rng.next() % 6);
      const bytes = new Uint8Array(length);
      for (let i = 0; i < length; i++) {
        // Mostly bytes near the interesting boundaries.
        const pick = rng.next() % 4;
        bytes[i] = pick === 0 ? rng.next() & 255 : pick === 1 ? 0x80 + (rng.next() % 64) : pick === 2 ? 0xc0 + (rng.next() % 64) : rng.next() % 128;
      }
      expect(utf8DecodeStrict(bytes)).toBe(platform(bytes));
    }
  });
  test("the encoder agrees with TextEncoder, lone surrogates included", () => {
    for (const text of ["", "a", "é", "测试 file.txt", "😀", "\ud800", "a\udc00b", "﻿x"]) {
      expect(utf8Encode(text)).toEqual(new TextEncoder().encode(text));
    }
  });
  test("cut at a character boundary", () => {
    expect(utf8DecodeStrict(utf8Cut(utf8Encode("ééééé"), 9))).toBe("éééé");
    expect(utf8DecodeStrict(utf8Cut(utf8Encode("😀😀"), 7))).toBe("😀");
  });
});

describe("grid and header", () => {
  test("dataCellCount matches the layout for a spread of sizes", () => {
    const rng = new Rng(5);
    const sizes: [number, number][] = [[40, 40], [511, 511], [41, 511], [57, 58], [88, 89]];
    for (let i = 0; i < 30; i++) {
      sizes.push([40 + (rng.next() % 472), 40 + (rng.next() % 472)]);
    }
    for (const [X, Y] of sizes) {
      const layout = gridLayout(X, Y);
      expect([X, Y, layout.dataCells]).toEqual([X, Y, dataCellCount(X, Y)]);
    }
  });
  test("header round trip on all four copies; a transposed read fails", () => {
    const header: FrameHeader = { mode: 2, X: 300, Y: 77, n: 200, nsym: 30, seq: 201 };
    for (let copy = 0; copy < 4; copy++) {
      expect(decodeHeaderBits(encodeHeaderBits(header, copy), copy)).toEqual({ ok: true, header });
    }
    expect(decodeHeaderBits(encodeHeaderBits(header, 0), 1).ok).toBe(false);
    expect(() => encodeHeaderBits({ ...header, n: 30 }, 0)).toThrow(RangeError);
  });
});

describe("fountain code", () => {
  test("a block decodes from about K symbols with random ESIs (K = 1 … 2000)", () => {
    const rng = new Rng(6);
    for (const K of [1, 2, 3, 17, 100, 600, 2000]) {
      const T = 16;
      const block = randomBytes(K * T, rng);
      const seed = rng.next();
      const encoder = new FountainEncoder(block, T, seed);
      const decoder = new FountainDecoder(K, T, seed);
      let out: Uint8Array | null = null;
      while (out === null) {
        const esi = rng.next() & 0xffff;
        if (decoder.add(esi, encoder.encode(esi)) && decoder.count >= K) {
          out = decoder.decode();
        }
      }
      expect(out).toEqual(block);
      expect(decoder.count - K).toBeLessThan(40);
    }
  });
});

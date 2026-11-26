import { describe, expect, test } from "bun:test";
import { createHash } from "node:crypto";
import { bytesToHex, utf8Encode } from "./bytes.ts";
import { keccak256, keccakSponge256 } from "./keccak256.ts";
import { sha256 } from "./sha256.ts";

const hex = (bytes: Uint8Array) => bytesToHex(bytes);
const text = (s: string) => utf8Encode(s);

function pattern(length: number): Uint8Array {
  return new Uint8Array(length).map((_, i) => (i * 31 + length) & 0xff);
}

describe("keccak256", () => {
  // Known answers published with Ethereum's Keccak-256 (e.g. the empty-code hash of the Yellow Paper).
  test("empty string", () => {
    expect(hex(keccak256(text("")))).toBe("0xc5d2460186f7233c927e7db2dcc703c0e500b653ca82273b7bfad8045d85a470");
  });

  test('"abc"', () => {
    expect(hex(keccak256(text("abc")))).toBe("0x4e03657aea45a94fc7d47ba826c8d667c0d1e6e33a64a036ec44f58fa12d6c45");
  });

  test('"The quick brown fox jumps over the lazy dog"', () => {
    expect(hex(keccak256(text("The quick brown fox jumps over the lazy dog")))).toBe(
      "0x4d741b6f1eb29cb2a9b9911c82f56fa8d73b04959d3d9d222895df6c0b28aa15",
    );
  });

  // The sponge and permutation are shared with SHA3-256 (FIPS 202), which differs only in
  // the domain byte. Compare against the platform's SHA3-256 across block boundaries.
  test("permutation matches FIPS 202 SHA3-256 for lengths 0..300", () => {
    for (let length = 0; length <= 300; length++) {
      const data = pattern(length);
      const reference = "0x" + createHash("sha3-256").update(data).digest("hex");
      expect(hex(keccakSponge256(data, 0x06))).toBe(reference);
    }
  });
});

describe("sha256", () => {
  // FIPS 180-2, Appendix B examples.
  test("empty string", () => {
    expect(hex(sha256(text("")))).toBe("0xe3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
  });

  test('"abc"', () => {
    expect(hex(sha256(text("abc")))).toBe("0xba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
  });

  test("two-block message", () => {
    expect(hex(sha256(text("abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq")))).toBe(
      "0x248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1",
    );
  });

  test("matches the platform SHA-256 for lengths 0..300", () => {
    for (let length = 0; length <= 300; length++) {
      const data = pattern(length);
      const reference = "0x" + createHash("sha256").update(data).digest("hex");
      expect(hex(sha256(data))).toBe(reference);
    }
  });
});

describe("utf8Encode", () => {
  test("encodes 1- to 4-byte sequences", () => {
    expect(hex(utf8Encode("aé€\u{1f642}"))).toBe("0x61c3a9e282acf09f9982");
  });

  test("rejects lone surrogates", () => {
    expect(() => utf8Encode("\ud800")).toThrow();
    expect(() => utf8Encode("\udc00x")).toThrow();
    expect(() => utf8Encode("x\ud83d")).toThrow();
  });
});

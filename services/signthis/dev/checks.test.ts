// DEV ONLY — tests of the harness's requester-side checks.

import { describe, expect, test } from "bun:test";
import { concatBytes } from "../src/core/bytes.ts";
import { bytesToHex, sha256, utf8Encode } from "../src/core/index.ts";
import { base64urlEncode } from "../src/page/base64url.ts";
import { authDataOf, checkAnswer, decodeCbor, type Pending } from "./checks.ts";
import { samples } from "./samples.ts";

const ORIGIN = "http://localhost:8787";
const expectHex = `0x${"5a".repeat(32)}`;
const requestBytes = utf8Encode('{"v":1}');

function pending(method: "create" | "get", expected = "result"): Pending {
  return { id: `0x${"01".repeat(16)}`, requestBytes, method, expect: expectHex, rpId: "localhost", pageOrigin: ORIGIN, expected };
}

function clientData(type: string): string {
  const challenge = base64urlEncode(Uint8Array.from(Buffer.from(expectHex.slice(2), "hex")));
  return bytesToHex(utf8Encode(JSON.stringify({ type, challenge, origin: ORIGIN, crossOrigin: false })));
}

const head = (p: Pending) => ({ v: 1, id: p.id, requestHash: bytesToHex(sha256(p.requestBytes)), signer: { version: "0x00", rpId: "localhost" } });

describe("requester checks", () => {
  test("CBOR", () => {
    expect(decodeCbor(Uint8Array.of(0x83, 0x01, 0x20, 0x61, 0x61))).toEqual([1, -1, "a"]);
    expect(decodeCbor(Uint8Array.of(0xa1, 0x01, 0x42, 0xaa, 0xbb))).toEqual(new Map([[1, Uint8Array.of(0xaa, 0xbb)]]));
    expect(() => decodeCbor(Uint8Array.of(0x01, 0x02))).toThrow("trailing");
  });

  test("a good get answer passes every check", () => {
    const p = pending("get");
    const authData = concatBytes([sha256(utf8Encode("localhost")), Uint8Array.of(0x05, 0, 0, 0, 1)]);
    const answer = {
      ...head(p),
      result: {
        challenge: expectHex,
        assertion: { credentialId: "0x01", authenticatorData: bytesToHex(authData), clientDataJSON: clientData("webauthn.get"), signature: "0x30", userHandle: null, attachment: "platform" },
      },
    };
    const checks = checkAnswer(JSON.stringify(answer), p);
    expect(checks.filter((c) => c.ok === false)).toEqual([]);
    expect(checks.filter((c) => c.ok === true).length).toBeGreaterThanOrEqual(8);
  });

  test("a good create answer passes; no UV fails", () => {
    const p = pending("create");
    const credentialId = Uint8Array.of(9, 8, 7);
    const make = (flags: number) => {
      const authData = concatBytes([sha256(utf8Encode("localhost")), Uint8Array.of(flags, 0, 0, 0, 0), new Uint8Array(16), Uint8Array.of(0, 3), credentialId]);
      const cbor = concatBytes([
        Uint8Array.of(0xa3, 0x63), utf8Encode("fmt"), Uint8Array.of(0x64), utf8Encode("none"),
        Uint8Array.of(0x67), utf8Encode("attStmt"), Uint8Array.of(0xa0),
        Uint8Array.of(0x68), utf8Encode("authData"), Uint8Array.of(0x58, authData.length), authData,
      ]);
      expect(authDataOf(cbor)).toEqual(authData);
      return {
        ...head(p),
        result: { credential: { id: bytesToHex(credentialId), alg: -7, publicKey: null, attestationObject: bytesToHex(cbor), clientDataJSON: clientData("webauthn.create"), transports: [], attachment: null, discoverable: true } },
      };
    };
    expect(checkAnswer(JSON.stringify(make(0x45)), p).filter((c) => c.ok === false)).toEqual([]);
    const noUv = checkAnswer(JSON.stringify(make(0x41)), p).filter((c) => c.ok === false);
    expect(noUv.map((c) => c.name)).toEqual(["UV flag (user verified) is set"]);
  });

  test("an answer for another request, a wrong requestHash, an unexpected error", () => {
    expect(checkAnswer(JSON.stringify({ v: 1, id: "0x99" }), null).at(-1)!.ok).toBe(false);
    const p = pending("get", "mismatch");
    const ok = checkAnswer(JSON.stringify({ ...head(p), error: { code: "mismatch", reason: "bytes_differ" } }), p);
    expect(ok.filter((c) => c.ok === false)).toEqual([]);
    const bad = checkAnswer(JSON.stringify({ ...head(p), requestHash: "0x00", error: { code: "refused", reason: "x" } }), p);
    expect(bad.filter((c) => c.ok === false).length).toBe(2);
  });

  test("every sample is a request the page reads as intended", async () => {
    const { prepare, RequestError } = await import("../src/core/index.ts");
    for (const sample of samples({ rpId: "localhost", credentials: ["0x0102"], random16: () => crypto.getRandomValues(new Uint8Array(16)) })) {
      let outcome = "result";
      try {
        prepare(utf8Encode(JSON.stringify(sample.request)), "localhost");
      } catch (error) {
        outcome = error instanceof RequestError ? error.code : "throw";
      }
      expect(`${sample.key}: ${outcome}`).toBe(`${sample.key}: ${sample.expected}`);
    }
  });
});

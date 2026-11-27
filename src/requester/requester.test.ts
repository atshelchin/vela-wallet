import { describe, expect, test } from "bun:test";
import { bytesToHex, concatBytes, hexToBytes, prepare, sha256, utf8Encode } from "../core/index.ts";
import { base64urlEncode } from "../page/base64url.ts";
import recipes from "../../vectors/recipes.json" with { type: "json" };
import { checkAnswer, derToRaw, type KeyStore, type Pending } from "./checks.ts";
import { createRequest, exampleRequest, signinRequest, transferRecipe, transferRequest } from "./requests.ts";

const vector = (name: string) => (recipes as { name: string; recipe: unknown; expect?: string }[]).find((v) => v.name === name)!;

describe("requests the demo sends", () => {
  test("the transfer is the conformance vector, and the requester computes the same challenge", () => {
    const v = vector("vela/safeop-erc20-send");
    expect(transferRecipe()).toEqual(v.recipe as Record<string, unknown>);
    expect(transferRequest("localhost", []).expect).toBe(v.expect!);
  });

  test("every request is accepted by the page's own parser, which builds the same challenge", () => {
    for (const built of [transferRequest("localhost", []), transferRequest("localhost", ["0x0102"]), signinRequest("localhost"), createRequest("localhost", []), createRequest("localhost", ["0x0102"])]) {
      const prepared = prepare(utf8Encode(JSON.stringify(built.request)), "localhost");
      expect(prepared.method).toBe(built.method);
      expect(bytesToHex(prepared.challenge)).toBe(built.expect);
    }
  });

  test("a text challenge is never 32 bytes; ids and nonces are fresh", () => {
    const a = signinRequest("localhost");
    const b = signinRequest("localhost");
    expect(a.request.id).not.toBe(b.request.id);
    expect(a.expect).not.toBe(b.expect);
    expect((a.expect.length - 2) / 2).not.toBe(32);
  });

  test("the developers' example request parses, for signthis.dev", () => {
    const prepared = prepare(utf8Encode(exampleRequest()), "signthis.dev");
    expect(prepared.method).toBe("get");
  });
});

/** WebCrypto's raw r ‖ s as DER, as an authenticator returns it. */
function rawToDer(raw: Uint8Array): Uint8Array {
  const int = (n: Uint8Array) => {
    let i = 0;
    while (i < n.length - 1 && n[i] === 0) i++;
    const v = n.slice(i);
    return (v[0]! & 0x80) !== 0 ? concatBytes([new Uint8Array([0]), v]) : v;
  };
  const r = int(raw.slice(0, 32));
  const s = int(raw.slice(32));
  return concatBytes([new Uint8Array([0x30, 4 + r.length + s.length, 0x02, r.length]), r, new Uint8Array([0x02, s.length]), s]);
}

describe("the requester's checks (SPEC §6)", () => {
  const origin = "https://signthis.dev";

  async function assertion(built = transferRequest("signthis.dev", [])) {
    const pair = (await crypto.subtle.generateKey({ name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"])) as CryptoKeyPair;
    const spki = bytesToHex(new Uint8Array(await crypto.subtle.exportKey("spki", pair.publicKey)));
    const client = utf8Encode(JSON.stringify({ type: "webauthn.get", challenge: base64urlEncode(hexToBytes(built.expect)), origin, crossOrigin: false }));
    const authData = concatBytes([sha256(utf8Encode("signthis.dev")), new Uint8Array([0x05, 0, 0, 0, 0])]);
    const raw = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, pair.privateKey, concatBytes([authData, sha256(client)]) as Uint8Array<ArrayBuffer>));
    const text = JSON.stringify(built.request);
    const pending: Pending = { id: built.request.id as string, method: "get", requestBytes: utf8Encode(text), expect: built.expect, rpId: "signthis.dev", pageOrigin: origin };
    const answer = {
      v: 1,
      id: built.request.id,
      requestHash: bytesToHex(sha256(utf8Encode(text))),
      signer: { version: "0x00", rpId: "signthis.dev" },
      result: {
        challenge: built.expect,
        assertion: { credentialId: "0xabcd", authenticatorData: bytesToHex(authData), clientDataJSON: bytesToHex(client), signature: bytesToHex(rawToDer(raw)), userHandle: null, attachment: "platform" },
      },
    };
    return { spki, pending, answer, raw };
  }

  test("DER to r ‖ s", async () => {
    const { answer, raw } = await assertion();
    expect(derToRaw(hexToBytes(answer.result.assertion.signature))).toEqual(raw);
  });

  test("a good answer passes every check, and the signature verifies when the key is known", async () => {
    const { spki, pending, answer } = await assertion();
    const keys: KeyStore = new Map([["0xabcd", spki]]);
    const checks = await checkAnswer(JSON.stringify(answer), pending, keys);
    expect(checks.map((c) => `${c.id}:${c.ok}`)).toEqual(["version:true", "id:true", "requestHash:true", "challenge:true", "type:true", "origin:true", "rpId:true", "uv:true", "signature:true"]);
    // Without the key the signature is not checked, not passed.
    expect((await checkAnswer(JSON.stringify(answer), pending, new Map())).at(-1)).toMatchObject({ id: "signature", ok: null });
  });

  test("each tampering is caught", async () => {
    const { spki, pending, answer } = await assertion();
    const keys: KeyStore = new Map([["0xabcd", spki]]);
    const failing = async (change: (a: any) => void) => {
      const copy = structuredClone(answer);
      change(copy);
      return (await checkAnswer(JSON.stringify(copy), pending, keys)).filter((c) => c.ok === false).map((c) => c.id);
    };
    expect(await failing((a) => (a.requestHash = `0x${"00".repeat(32)}`))).toEqual(["requestHash"]);
    expect(await failing((a) => (a.id = "0x00"))).toEqual(["id"]);
    expect(await failing((a) => (a.result.assertion.authenticatorData = a.result.assertion.authenticatorData.replace(/0500000000$/, "0100000000")))).toContain("uv");
    expect(await failing((a) => (a.result.assertion.signature = a.result.assertion.signature.replace(/.$/, (c: string) => (c === "0" ? "1" : "0"))))).toContain("signature");
    expect(await checkAnswer(JSON.stringify(answer), { ...pending, pageOrigin: "https://evil.example" }, keys)).toContainEqual({ id: "origin", ok: false, detail: origin });
    expect(await checkAnswer("not json", pending, keys)).toEqual([{ id: "shape", ok: false, detail: expect.any(String) }]);
  });

  test("an error answer is checked for id and requestHash only", async () => {
    const { pending, answer } = await assertion();
    const error = { v: 1, id: answer.id, requestHash: answer.requestHash, signer: answer.signer, error: { code: "user_rejected", reason: "" } };
    expect((await checkAnswer(JSON.stringify(error), pending, new Map())).map((c) => `${c.id}:${c.ok}`)).toEqual(["version:true", "id:true", "requestHash:true"]);
  });
});

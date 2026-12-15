import { describe, expect, test } from "bun:test";
import { bytesToHex, concatBytes, encodeAnswer, hexToBytes, prepare, type Prepared, sha256, utf8Encode } from "../core/index.ts";
import recipes from "../../vectors/recipes.json" with { type: "json" };
// AirKeys' own test vectors (AirKeys PROTOCOL §9), copied unchanged from the AirKeys repository
// (core/wallet/tests/data/signthis-airkeys-vectors.json, sha256 6ff3f871…d1813, see vectors/airkeys/check.py).
import airkeysVectors from "../../vectors/airkeys/test-vectors.json" with { type: "json" };
import {
  airkeysAnswer,
  airkeysFirst,
  airkeysMessage,
  airkeysOffer,
  isAirKeysRpId,
  isEs256Credential,
  ccdString,
  checkReply,
  clientDataJSON,
  hashDigits,
  MAX_REPLY_BYTES,
  packedAttestation,
  plainHex,
  readPlainHex,
  REPLY_FILE,
} from "./airkeys.ts";
import { encodeCbor } from "./cbor.ts";

const RP = "signthis.dev";
const ORIGIN = "https://signthis.dev";
const ID = `0x${"ab".repeat(16)}`;
const signer = { version: `0x${"11".repeat(32)}`, rpId: RP };
const signin = (recipes as { name: string; recipe: unknown; expect: string }[]).find((v) => v.name === "text/vela-signin")!;
const nonce = `0x${"42".repeat(32)}`;

const prepared = (request: object): Prepared => prepare(utf8Encode(JSON.stringify(request)), RP);
const get = (params: object = {}) => prepared({ v: 1, id: ID, method: "get", params: { challenge: signin.recipe, expect: signin.expect, ...params } });
const create = (params: object = {}) =>
  prepared({ v: 1, id: ID, method: "create", params: { name: "Alice", challenge: { op: "sha256", data: nonce }, expect: bytesToHex(sha256(hexToBytes(nonce))), ...params } });

// Ids of the AirKeys form, n = 7 (2 bytes) ‖ 16 bytes; made up, not the hash of any nickname.
const AK = `0x0007${"3fa9c1d2".padEnd(32, "e")}`;
const AK2 = `0x0007${"11".repeat(16)}`;
const OTHER = `0x${"cd".repeat(32)}`;

const hex = (text: string) => Uint8Array.from(text.match(/../g)!.map((b) => parseInt(b, 16)));

describe("CBOR (canonical, CTAP2 key order)", () => {
  test("integers in the shortest head", () => {
    const cases: [number, string][] = [
      [0, "00"],
      [23, "17"],
      [24, "1818"],
      [255, "18ff"],
      [256, "190100"],
      [65535, "19ffff"],
      [65536, "1a00010000"],
      [2 ** 32, "1b0000000100000000"],
      [-1, "20"],
      [-7, "26"],
      [-24, "37"],
      [-25, "3818"],
      [-257, "390100"],
    ];
    for (const [value, bytes] of cases) {
      expect(`${value}: ${plainHex(encodeCbor(value))}`).toBe(`${value}: ${bytes}`);
    }
    expect(() => encodeCbor(1.5)).toThrow(RangeError);
  });

  test("byte and text strings", () => {
    expect(plainHex(encodeCbor(new Uint8Array(0)))).toBe("40");
    expect(plainHex(encodeCbor(Uint8Array.of(1, 2)))).toBe("420102");
    expect(plainHex(encodeCbor(new Uint8Array(24)))).toBe(`5818${"00".repeat(24)}`);
    expect(plainHex(encodeCbor("a"))).toBe("6161");
    expect(plainHex(encodeCbor("ü"))).toBe("62c3bc");
    expect(plainHex(encodeCbor([1, "a"]))).toBe("82016161");
  });

  test("map keys sorted by encoded length, then bytes", () => {
    const map = new Map<string | number, number>([
      ["b", 1],
      ["a", 2],
      [10, 3],
      [-1, 4],
    ]);
    expect(plainHex(encodeCbor(map))).toBe("a4" + "0a03" + "2004" + "616102" + "616201");
  });

  test("an ES256 COSE key has the standard 77 bytes", () => {
    const x = new Uint8Array(32).fill(0x11);
    const y = new Uint8Array(32).fill(0x22);
    const key = new Map<number, number | Uint8Array>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, x],
      [-3, y],
    ]);
    const bytes = encodeCbor(key);
    expect(bytes.length).toBe(77);
    expect(plainHex(bytes)).toBe(`a5 0102 0326 2001 215820${"11".repeat(32)} 225820${"22".repeat(32)}`.replaceAll(" ", ""));
  });

  test("packed self attestation, byte for byte", () => {
    const att = packedAttestation(Uint8Array.of(1, 2), -7, Uint8Array.of(0x30, 0x06));
    const expected =
      "a3" +
      "63666d74" + // "fmt"
      "667061636b6564" + // "packed"
      "6761747453746d74" + // "attStmt"
      "a2" +
      "63616c67" + // "alg"
      "26" + // -7
      "63736967" + // "sig"
      "423006" +
      "686175746844617461" + // "authData"
      "420102";
    expect(plainHex(att)).toBe(expected);
  });
});

describe("clientDataJSON (WebAuthn L3 §5.8.1.1)", () => {
  test("byte for byte the browser's template", () => {
    const challenge = new Uint8Array(32).fill(0x5a);
    const text = new TextDecoder().decode(clientDataJSON("get", challenge, ORIGIN));
    expect(text).toBe(`{"type":"webauthn.get","challenge":"WlpaWlpaWlpaWlpaWlpaWlpaWlpaWlpaWlpaWlpaWlo","origin":"https://signthis.dev","crossOrigin":false}`);
    const created = new TextDecoder().decode(clientDataJSON("create", Uint8Array.of(0xfb, 0xff), "chrome-extension://abcdefghijklmnop"));
    expect(created).toBe(`{"type":"webauthn.create","challenge":"-_8","origin":"chrome-extension://abcdefghijklmnop","crossOrigin":false}`);
  });

  test("CCDToString escapes only quote, backslash and control characters, as \\u00xx", () => {
    expect(ccdString('a"b\\c\n\u0001é')).toBe('"a\\"b\\\\c\\u000a\\u0001é"');
    expect(ccdString("http://localhost:8787")).toBe(JSON.stringify("http://localhost:8787"));
  });
});

describe("which requests go to AirKeys", () => {
  test("create and a get without credentials: any passkey, no mark", () => {
    expect(airkeysOffer(create())).toEqual({ mark: null });
    expect(airkeysOffer(get())).toEqual({ mark: null });
  });

  test("one AirKeys credential: its mark is bytes 2 … 5 of the id", () => {
    expect(airkeysOffer(get({ credentials: [{ id: AK }] }))).toEqual({ credentials: [AK.slice(2)], mark: "3fa9c1d2" });
  });

  test("only ids of the AirKeys form are sent; with several there is no mark", () => {
    expect(airkeysOffer(get({ credentials: [{ id: OTHER }, { id: AK }] }))).toEqual({ credentials: [AK.slice(2)], mark: "3fa9c1d2" });
    expect(airkeysOffer(get({ credentials: [{ id: AK }, { id: AK2 }] }))).toEqual({ credentials: [AK.slice(2), AK2.slice(2)], mark: null });
  });

  test("a get naming only other credentials cannot be answered by AirKeys", () => {
    expect(airkeysOffer(get({ credentials: [{ id: OTHER }] }))).toBeNull();
  });

  test("a create whose algs lack −7 (ES256, AirKeys' only algorithm): not offered; the default [-7] is", () => {
    expect(airkeysOffer(create({ algs: [-257] }))).toBeNull();
    expect(airkeysOffer(create({ algs: [-8, -257] }))).toBeNull();
    expect(airkeysOffer(create({ algs: [-257, -7] }))).toEqual({ mark: null });
    expect(airkeysOffer(create())).toEqual({ mark: null });
  });

  test("a get whose 18-byte ids are all of another algorithm: not offered; one ES256 id among them is enough", () => {
    const EDDSA = `0x0008${"22".repeat(16)}`;
    const RS256 = `0x0101${"33".repeat(16)}`;
    expect(isEs256Credential(AK)).toBe(true);
    expect(isEs256Credential(EDDSA)).toBe(false);
    expect(isEs256Credential(`0x0007${"33".repeat(17)}`)).toBe(false);
    expect(airkeysOffer(get({ credentials: [{ id: EDDSA }] }))).toBeNull();
    expect(airkeysOffer(get({ credentials: [{ id: EDDSA }, { id: RS256 }, { id: OTHER }] }))).toBeNull();
    // The phone does not refuse an id of another algorithm, it cannot answer with it: sent as before.
    expect(airkeysOffer(get({ credentials: [{ id: EDDSA }, { id: AK }] }))).toEqual({ credentials: [EDDSA.slice(2), AK.slice(2)], mark: null });
  });

  test("the rpId must be a domain name by the phone's rule (AirKeys PROTOCOL §9.5 rule 2)", () => {
    for (const rpId of ["signthis.dev", "localhost", "a.b-c.example", "xn--bcher-kva.example", "1password.com", "a".repeat(63) + ".com", ["a".repeat(63), "b".repeat(63), "c".repeat(63), "d".repeat(61)].join(".")]) {
      expect(`${rpId} ${isAirKeysRpId(rpId)}`).toBe(`${rpId} true`);
    }
    for (const rpId of ["", "127.0.0.1", "10.0.0.255", "example.123", "[::1]", "Example.com", "-a.com", "a-.com", "a..b", "a.", ".a", "a_b.com", "a.b com", "bücher.example", "a".repeat(64) + ".com", ["a".repeat(63), "b".repeat(63), "c".repeat(63), "d".repeat(62)].join(".")]) {
      expect(`${rpId} ${isAirKeysRpId(rpId)}`).toBe(`${rpId} false`);
    }
    const onIp = (method: "get" | "create") =>
      prepare(utf8Encode(JSON.stringify(method === "get" ? { v: 1, id: ID, method, params: { challenge: signin.recipe, expect: signin.expect } } : { v: 1, id: ID, method, params: { name: "Alice", challenge: { op: "sha256", data: nonce }, expect: bytesToHex(sha256(hexToBytes(nonce))) } })), "127.0.0.1");
    expect(airkeysOffer(onIp("get"))).toBeNull();
    expect(airkeysOffer(onIp("create"))).toBeNull();
  });

  test("airkeys first in route.hints makes it the main button", () => {
    expect(airkeysFirst(get({ route: { hints: ["airkeys", "client-device"] } }))).toBe(true);
    expect(airkeysFirst(get({ route: { hints: ["client-device", "airkeys"] } }))).toBe(false);
    expect(airkeysFirst(get())).toBe(false);
  });
});

describe("page → AirKeys (AirKeys PROTOCOL §9.2, CHANNELS.md §3.2)", () => {
  test("get with one credential: exact bytes, hash of the page's clientDataJSON", () => {
    const p = get({ credentials: [{ id: AK }] });
    const m = airkeysMessage(p, airkeysOffer(p)!, ORIGIN);
    expect(m.clientDataJSON).toEqual(clientDataJSON("get", p.challenge, ORIGIN));
    expect(m.clientDataHash).toEqual(sha256(m.clientDataJSON));
    expect(new TextDecoder().decode(m.bytes)).toBe(
      `{"airkeys":1,"type":"passkey","id":"${"ab".repeat(16)}","method":"get","rpId":"signthis.dev","clientDataHash":"${plainHex(m.clientDataHash)}","credentials":["${AK.slice(2)}"]}`,
    );
    expect(hashDigits(m.clientDataHash)).toBe(plainHex(m.clientDataHash).slice(0, 8));
  });

  test("get without credentials has no credentials member", () => {
    const p = get();
    expect(Object.keys(airkeysMessage(p, airkeysOffer(p)!, ORIGIN).message)).toEqual(["airkeys", "type", "id", "method", "rpId", "clientDataHash"]);
  });

  test("create: name raw, algs unchanged, the create challenge in clientDataJSON", () => {
    const p = create({ name: "Al\nice", algs: [-8, -7] });
    const m = airkeysMessage(p, airkeysOffer(p)!, ORIGIN);
    expect(m.message).toEqual({ airkeys: 1, type: "passkey", id: "ab".repeat(16), method: "create", rpId: RP, clientDataHash: plainHex(m.clientDataHash), name: "Al\nice", algs: [-8, -7] });
    expect(JSON.parse(new TextDecoder().decode(m.clientDataJSON)).type).toBe("webauthn.create");
    expect(create().algs).toEqual([-7]);
  });
});

describe("AirKeys → page: the reply, read strictly", () => {
  const p = get({ credentials: [{ id: AK }] });
  const offer = airkeysOffer(p)!;
  const authData = concatBytes([sha256(utf8Encode(RP)), Uint8Array.of(0x05, 0, 0, 0, 0)]);
  const reply = (extra: Record<string, unknown> = {}) => ({
    airkeys: 1,
    type: "passkey-signed",
    id: "ab".repeat(16),
    credentialId: AK.slice(2),
    authenticatorData: plainHex(authData),
    signature: "3006020101020101",
    ...extra,
  });
  const file = (value: unknown) => utf8Encode(typeof value === "string" ? value : JSON.stringify(value));
  const check = (value: unknown, q = p, name = REPLY_FILE) => checkReply(q, airkeysOffer(q)!, name, file(value));

  test("a good get reply", () => {
    expect(check(reply())).toEqual({ kind: "reply", reply: { credentialId: hexToBytes(AK), authenticatorData: authData, signature: hex("3006020101020101") } });
  });

  test("not the reply to this request: dropped, the page keeps looking", () => {
    // The file name does not decide: a good reply under any name is the reply.
    expect(check(reply(), p, "signthis-request.json").kind).toBe("reply");
    expect(check("not json")).toEqual({ kind: "other", reason: "not_json" });
    expect(check([1])).toEqual({ kind: "other", reason: "not_object" });
    expect(check(reply({ airkeys: 2 }))).toEqual({ kind: "other", reason: "not_a_passkey_reply" });
    expect(check(reply({ type: "passkey" }))).toEqual({ kind: "other", reason: "not_a_passkey_reply" });
    expect(check(reply({ id: "cd".repeat(16) }))).toEqual({ kind: "other", reason: "other_id" });
    expect(check(reply({ id: `0x${"ab".repeat(16)}` }))).toEqual({ kind: "other", reason: "other_id" });
    expect(checkReply(p, offer, REPLY_FILE, new Uint8Array(MAX_REPLY_BYTES + 1))).toEqual({ kind: "other", reason: "too_large" });
    expect(checkReply(p, offer, REPLY_FILE, Uint8Array.of(0xff))).toEqual({ kind: "other", reason: "not_json" });
  });

  test("the reply to this request, but not well formed", () => {
    const bad = (value: unknown, q = p) => {
      const result = check(value, q);
      return result.kind === "bad" ? result.reason : `not bad: ${result.kind}`;
    };
    expect(bad(reply({ extra: 1 }))).toBe("unknown_field:extra");
    expect(bad(reply({ alg: -7 }))).toBe("unknown_field:alg");
    const { signature: _, ...noSignature } = reply();
    expect(bad(noSignature)).toBe("missing_field:signature");
    expect(bad(reply({ signature: "0x3006" }))).toBe("bad_hex:signature");
    expect(bad(reply({ signature: "3006AB" }))).toBe("bad_hex:signature");
    expect(bad(reply({ signature: "300" }))).toBe("bad_hex:signature");
    expect(bad(reply({ signature: "" }))).toBe("bad_length:signature");
    expect(bad(reply({ authenticatorData: plainHex(authData.slice(0, 36)) }))).toBe("bad_length:authenticatorData");
    expect(bad(reply({ credentialId: AK2.slice(2) }))).toBe("credential_not_allowed");
    expect(bad(reply({ credentialId: "00".repeat(1024) }))).toBe("bad_length:credentialId");
    const text = JSON.stringify(reply()).replace('"signature"', '"signature":"00","signature"');
    expect(bad(text)).toBe("duplicate_key");
  });

  test("a discoverable get accepts any credential id", () => {
    expect(check(reply({ credentialId: AK2.slice(2) }), get()).kind).toBe("reply");
  });

  test("create: alg and publicKey required; alg must be offered; an excluded id is not returned", () => {
    const c = create({ algs: [-7, -257], exclude: [AK2] });
    const ok = reply({ alg: -7, publicKey: "3059" });
    expect(check(ok, c)).toEqual({ kind: "reply", reply: { credentialId: hexToBytes(AK), authenticatorData: authData, signature: hex("3006020101020101"), alg: -7, publicKey: hex("3059") } });
    const bad = (value: unknown) => {
      const result = check(value, c);
      return result.kind === "bad" ? result.reason : result.kind;
    };
    expect(bad(reply({ publicKey: "3059" }))).toBe("missing_field:alg");
    expect(bad(reply({ alg: -8, publicKey: "3059" }))).toBe("alg_not_offered");
    expect(bad(reply({ alg: "-7", publicKey: "3059" }))).toBe("bad_alg");
    expect(bad(reply({ alg: -7, publicKey: "3059", credentialId: AK2.slice(2) }))).toBe("excluded_credential");
  });

  test("plain hex helpers", () => {
    expect(readPlainHex("00ff")).toEqual(Uint8Array.of(0, 255));
    expect(readPlainHex("0x00")).toBeNull();
    expect(readPlainHex(7)).toBeNull();
  });
});

describe("the answer (SPEC §6)", () => {
  test("get: the page's clientDataJSON, AirKeys' bytes unchanged, no user handle, cross-platform", () => {
    const p = get({ credentials: [{ id: AK }] });
    const m = airkeysMessage(p, airkeysOffer(p)!, ORIGIN);
    const r = { credentialId: hexToBytes(AK), authenticatorData: Uint8Array.of(9, 9), signature: Uint8Array.of(0x30) };
    expect(airkeysAnswer(p, signer, m.clientDataJSON, r)).toEqual({
      v: 1,
      id: ID,
      requestHash: p.requestHash,
      signer,
      result: {
        challenge: bytesToHex(p.challenge),
        assertion: {
          credentialId: AK,
          authenticatorData: "0x0909",
          clientDataJSON: bytesToHex(m.clientDataJSON),
          signature: "0x30",
          userHandle: null,
          attachment: "cross-platform",
        },
      },
    });
  });

  test("create: a packed self-attestation object around AirKeys' authenticatorData and signature", () => {
    const p = create();
    const m = airkeysMessage(p, airkeysOffer(p)!, ORIGIN);
    const r = { credentialId: hexToBytes(AK), authenticatorData: Uint8Array.of(1, 2), signature: Uint8Array.of(0x30, 0x06), alg: -7, publicKey: Uint8Array.of(0x30, 0x59) };
    const answer = airkeysAnswer(p, signer, m.clientDataJSON, r) as { result: { credential: Record<string, unknown> } };
    expect(answer.result.credential).toEqual({
      id: AK,
      alg: -7,
      publicKey: "0x3059",
      attestationObject: bytesToHex(packedAttestation(Uint8Array.of(1, 2), -7, Uint8Array.of(0x30, 0x06))),
      clientDataJSON: bytesToHex(m.clientDataJSON),
      transports: [],
      attachment: "cross-platform",
      discoverable: true,
    });
  });
});

interface Exchange {
  request: string;
  pageOrigin: string;
  pageRpId: string;
  clientDataJSON: string;
  clientDataHash: string;
  "airkeys-passkey.json": string;
  phoneShows: string;
  "airkeys-passkey-signed.json": string;
  answer: { signer: { version: string } };
}

describe("AirKeys' exchanges (vectors/airkeys/test-vectors.json): the page's side, CHANNELS.md §3.2", () => {
  const decode = (bytes: Uint8Array) => new TextDecoder().decode(bytes);
  for (const [name, e] of Object.entries(airkeysVectors.exchanges as Record<string, Exchange>)) {
    test(name, () => {
      const p = prepare(utf8Encode(e.request), e.pageRpId);
      const offer = airkeysOffer(p)!;
      const m = airkeysMessage(p, offer, e.pageOrigin);
      expect(decode(m.clientDataJSON)).toBe(e.clientDataJSON);
      expect(plainHex(m.clientDataHash)).toBe(e.clientDataHash);
      expect(decode(m.bytes)).toBe(e["airkeys-passkey.json"]);
      // The page's line is the phone's, without the mark unless the message names one passkey.
      const line = [p.rpId, ...(offer.mark === null ? [] : [offer.mark]), hashDigits(m.clientDataHash)].join(" · ");
      expect(offer.mark === null ? e.phoneShows.replace(/ · [0-9a-f]{8} · /, " · ") : e.phoneShows).toBe(line);
      const check = checkReply(p, offer, REPLY_FILE, utf8Encode(e["airkeys-passkey-signed.json"]));
      if (check.kind !== "reply") throw new Error(check.reason);
      const answer = airkeysAnswer(p, { version: e.answer.signer.version, rpId: e.pageRpId }, m.clientDataJSON, check.reply);
      expect(JSON.parse(decode(encodeAnswer(answer)))).toEqual(e.answer);
    });
  }
});

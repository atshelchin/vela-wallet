// DEV ONLY — the page (src/page/airkeys.ts) and the simulated AirKeys (airkeys-device.ts) end to
// end, without a camera: request → message → reply → answer → the requester's checks, with the
// signatures verified by WebCrypto.

import { describe, expect, test } from "bun:test";
import { bytesToHex, prepare, utf8Encode } from "../src/core/index.ts";
import { airkeysAnswer, airkeysMessage, airkeysOffer, checkReply, REPLY_FILE } from "../src/page/airkeys.ts";
import { bip39Seed, passkeyFromNickname } from "./airkeys-keys.ts";
import { AirKeysError, choosePasskey, readMessage, respond, suggestionNote, whatToAsk } from "./airkeys-device.ts";
import { checkAnswer, type Pending } from "./checks.ts";
import { airkeysSamples } from "./samples.ts";
import { type KeyStore, verifySignature } from "./verify.ts";

const ORIGIN = "http://localhost:8787";
const RP = "localhost";
const PHRASE = "abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about";
const signer = { version: `0x${"00".repeat(32)}`, rpId: RP };
let counter = 0;
const random16 = () => Uint8Array.from({ length: 16 }, () => counter++ & 255);

async function run(key: string, typed?: string, typedAgain?: string, keys: KeyStore = new Map()) {
  const sample = airkeysSamples({ rpId: RP, credentials: [], random16 }).find((s) => s.key === key)!;
  const text = JSON.stringify(sample.request);
  const p = prepare(utf8Encode(text), RP);
  const offer = airkeysOffer(p)!;
  const request = airkeysMessage(p, offer, ORIGIN);
  const message = readMessage(request.bytes);
  const response = await respond(message, await bip39Seed(PHRASE), typed, typedAgain);
  const check = checkReply(p, offer, REPLY_FILE, response.bytes);
  if (check.kind !== "reply") throw new Error(`reply not accepted: ${JSON.stringify(check)}`);
  const answer = JSON.stringify(airkeysAnswer(p, signer, request.clientDataJSON, check.reply));
  const pending: Pending = { id: p.id, requestBytes: utf8Encode(text), method: p.method, expect: sample.expect, rpId: RP, pageOrigin: ORIGIN, expected: "result" };
  const checks = [...checkAnswer(answer, pending).filter((c) => c.name !== "signature verifies for a key of the account"), ...(await verifySignature(answer, p.method, keys))];
  return { sample, message, response, answer: JSON.parse(answer), checks };
}

const failed = (checks: { ok: boolean | null; name: string }[]) => checks.filter((c) => c.ok === false).map((c) => c.name);
const passed = (checks: { ok: boolean | null; name: string }[]) => checks.filter((c) => c.ok === true).map((c) => c.name);

describe("page ↔ simulated AirKeys", () => {
  const keys: KeyStore = new Map();

  test("create: nickname typed twice; packed self attestation verifies; publicKey matches", async () => {
    const { message, answer, checks } = await run("airkeys-create", "alice", "alice", keys);
    expect(whatToAsk(message)).toEqual({ kind: "nickname-twice", suggested: "alice" });
    expect(failed(checks)).toEqual([]);
    expect(passed(checks)).toContain("self attestation verifies with the new key, over authData ‖ SHA-256(clientDataJSON) (covers the create challenge)");
    expect(answer.result.credential.id).toBe(bytesToHex(passkeyFromNickname("alice").credentialId));
    expect(answer.result.credential.discoverable).toBe(true);
    expect(keys.size).toBe(1);
  });

  test("create with a suggested name that is not a nickname: the person types another one", async () => {
    const { message, answer, checks } = await run("airkeys-create-name", "alice2", "alice2", keys);
    expect(whatToAsk(message)).toEqual({ kind: "nickname-twice", suggested: "Dev Alice" });
    expect(suggestionNote("Dev Alice", "alice2")).toEqual({ kind: "unusable" });
    expect(failed(checks)).toEqual([]);
    expect(answer.result.credential.id).toBe(bytesToHex(passkeyFromNickname("alice2").credentialId));
    expect(keys.size).toBe(2);
  });

  test("get with the one AirKeys credential: nothing typed; the assertion verifies with the created key", async () => {
    const { message, answer, checks } = await run("airkeys-get-one", undefined, undefined, keys);
    expect(whatToAsk(message).kind).toBe("confirm");
    expect(failed(checks)).toEqual([]);
    expect(passed(checks)).toContain("signature verifies for a key of the account (WebCrypto, ES256)");
    expect(answer.result.assertion.userHandle).toBeNull();
    expect(answer.result.assertion.attachment).toBe("cross-platform");
  });

  test("get naming no credential: the typed nickname picks the key", async () => {
    const { message, answer, checks } = await run("airkeys-get-any", "alice2", undefined, keys);
    expect(whatToAsk(message).kind).toBe("nickname");
    expect(failed(checks)).toEqual([]);
    expect(passed(checks)).toContain("signature verifies for a key of the account (WebCrypto, ES256)");
    expect(answer.result.assertion.credentialId).toBe(bytesToHex(passkeyFromNickname("alice2").credentialId));
    // A mistyped nickname gives another valid key, which the requester does not know.
    const wrong = await run("airkeys-get-any", "alice3", undefined, keys);
    expect(wrong.checks.find((c) => c.name.startsWith("signature verifies"))!.ok).toBeNull();
  });

  test("a changed signature or a changed client data does not verify", async () => {
    const { answer } = await run("airkeys-get-one", undefined, undefined, keys);
    const sig: string = answer.result.assertion.signature;
    const flipped = { ...answer, result: { ...answer.result, assertion: { ...answer.result.assertion, signature: sig.slice(0, -2) + (sig.endsWith("00") ? "01" : "00") } } };
    const tampered = { ...answer, result: { ...answer.result, assertion: { ...answer.result.assertion, clientDataJSON: answer.result.assertion.clientDataJSON.replace(/..$/, "20") } } };
    for (const bad of [flipped, tampered]) {
      const checks = await verifySignature(JSON.stringify(bad), "get", keys);
      expect(checks.find((c) => c.name.startsWith("signature verifies"))?.ok ?? checks[0]?.ok).toBe(false);
    }
  });

  test("the same reply bytes every time (deterministic signatures)", async () => {
    counter = 1000;
    const a = await run("airkeys-get-one");
    counter = 1000;
    const b = await run("airkeys-get-one");
    expect(a.response.bytes).toEqual(b.response.bytes);
  });

  test("what the phone says about the suggested name", () => {
    expect(suggestionNote("alice", "alice")).toEqual({ kind: "same" });
    expect(suggestionNote("Alice", "alice")).toEqual({ kind: "same" });
    expect(suggestionNote("Treasury", "alice")).toEqual({ kind: "differs", nickname: "treasury" });
    expect(suggestionNote("Dev Alice", "alice")).toEqual({ kind: "unusable" });
    expect(suggestionNote("Amélie", "amelie")).toEqual({ kind: "unusable" });
    // Only A–Z fold: the Kelvin sign is not "k".
    expect(suggestionNote("\u212a", "k")).toEqual({ kind: "unusable" });
  });

  test("the phone refuses what AirKeys PROTOCOL §9.2 and §9.5 say it refuses", async () => {
    const base = { airkeys: 1, type: "passkey", id: "ab".repeat(16), method: "get", rpId: RP, clientDataHash: "11".repeat(32) };
    const read = (m: object) => readMessage(utf8Encode(JSON.stringify(m)));
    const reason = (fn: () => unknown) => {
      try {
        fn();
        return "ok";
      } catch (error) {
        return error instanceof AirKeysError ? error.reason : String(error);
      }
    };
    expect(reason(() => read({ ...base, extra: 1 }))).toBe("unknown_field:extra");
    expect(reason(() => read({ ...base, name: "x" }))).toBe("unknown_field:name");
    expect(reason(() => read({ ...base, clientDataHash: `0x${"11".repeat(32)}` }))).toBe("bad_client_data_hash");
    expect(reason(() => read({ ...base, airkeys: 2 }))).toBe("bad_version");
    expect(reason(() => read({ ...base, rpId: "Example.com" }))).toBe("bad_rp_id");
    expect(reason(() => read({ ...base, rpId: "192.168.0.1" }))).toBe("bad_rp_id");
    expect(reason(() => read({ ...base, credentials: null }))).toBe("bad_credentials");
    const one = passkeyFromNickname("alice").credentialId;
    const two = passkeyFromNickname("bob").credentialId;
    const several = read({ ...base, credentials: [bytesToHex(one).slice(2), bytesToHex(two).slice(2)] });
    expect(whatToAsk(several).kind).toBe("nickname");
    expect(reason(() => choosePasskey(several, "carol"))).toBe("not_a_named_passkey");
    expect(choosePasskey(several, "bob").credentialId).toEqual(two);
    const create = read({ ...base, method: "create", name: "A", algs: [-257] });
    expect(whatToAsk(create)).toEqual({ kind: "cannot", reason: "no_supported_alg" });
    const create2 = read({ ...base, method: "create", name: "A", algs: [-7] });
    expect(reason(() => choosePasskey(create2, "alice", "alicia"))).toBe("nicknames_differ");
    // Nothing is normalised: what is not a nickname is refused, never mapped.
    for (const typed of ["Alice", " alice", "alice ", "ali ce", "ali-ce", "ali_ce", "alicé", "", "a".repeat(33), "ali\u0000ce"]) {
      expect(`${JSON.stringify(typed)}: ${reason(() => choosePasskey(create2, typed, typed))}`).toBe(`${JSON.stringify(typed)}: not_a_nickname`);
    }
    // AirKeys PROTOCOL §9.5: ids of 18 bytes only, none repeated; an 18-byte id of an unknown algorithm is not refused but cannot answer.
    expect(reason(() => read({ ...base, credentials: ["cd".repeat(32)] }))).toBe("bad_credentials");
    expect(reason(() => read({ ...base, credentials: [bytesToHex(one).slice(2), bytesToHex(one).slice(2)] }))).toBe("repeated_credential");
    expect(whatToAsk(read({ ...base, credentials: [`0008${"cd".repeat(16)}`] }))).toEqual({ kind: "cannot", reason: "no_airkeys_credential" });
  });
});

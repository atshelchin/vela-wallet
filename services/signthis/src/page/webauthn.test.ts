import { describe, expect, test } from "bun:test";
import { bytesToHex, hexToBytes, prepare, type Prepared, sha256, utf8Encode } from "../core/index.ts";
import recipes from "../../vectors/recipes.json" with { type: "json" };
import {
  type AssertionCredential,
  type AttestationCredential,
  browserHints,
  CEREMONY_TIMEOUT_MS,
  classifyError,
  creationOptions,
  requestOptions,
  runCeremony,
  toCreateResult,
  toGetResult,
  UnsupportedBrowser,
} from "./webauthn.ts";

const RP = "signthis.dev";
const ID = `0x${"ab".repeat(16)}`;
const signer = { version: `0x${"11".repeat(32)}`, rpId: RP };

function vector(name: string): { recipe: unknown; expect: string } {
  return (recipes as { name: string; recipe: unknown; expect: string }[]).find((v) => v.name === name)!;
}

function prepared(request: object): Prepared {
  return prepare(utf8Encode(JSON.stringify(request)), RP);
}

const nonce = `0x${"42".repeat(32)}`;
const createParams = { name: "Alice", challenge: { op: "sha256", data: nonce }, expect: bytesToHex(sha256(hexToBytes(nonce))) };
const create = (params: object = {}) => prepared({ v: 1, id: ID, method: "create", params: { ...createParams, ...params } });
const signin = vector("text/vela-signin");
const get = (params: object = {}) => prepared({ v: 1, id: ID, method: "get", params: { challenge: signin.recipe, expect: signin.expect, ...params } });

const random16 = Uint8Array.from({ length: 16 }, (_, i) => i);

describe("creation options (SPEC §2)", () => {
  test("discoverable, user verification, direct attestation, credProps, the page's challenge", () => {
    const p = create();
    const options = creationOptions(p, random16);
    expect(options.rp).toEqual({ id: RP, name: RP });
    expect(options.challenge).toEqual(p.challenge);
    expect(options.authenticatorSelection).toEqual({ residentKey: "required", requireResidentKey: true, userVerification: "required" });
    expect(options.attestation).toBe("direct");
    expect(options.extensions).toEqual({ credProps: true });
    expect(options.timeout).toBe(CEREMONY_TIMEOUT_MS);
    expect(options.pubKeyCredParams).toEqual([{ type: "public-key", alg: -7 }]);
    expect(options.excludeCredentials).toEqual([]);
    expect(options.hints).toBeUndefined();
  });

  test("user.id is UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4); the name is passed raw", () => {
    const options = creationOptions(create(), random16);
    const id = new TextDecoder().decode(options.user.id);
    expect(id).toMatch(/^Alice\u0000[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(options.user.name).toBe("Alice");
    expect(options.user.displayName).toBe("Alice");
  });

  test("a long name: user.id is the 16 random bytes", () => {
    const options = creationOptions(create({ name: "x".repeat(40) }), random16);
    expect(options.user.id).toEqual(random16);
  });

  test("algs in order, exclude as bytes, attachment and hints from route", () => {
    const options = creationOptions(
      create({ algs: [-8, -7, -257], exclude: ["0x0102", "0xff"], route: { hints: ["security-key", "airkeys", "hybrid"], attachment: "cross-platform" } }),
      random16,
    );
    expect(options.pubKeyCredParams.map((p) => p.alg)).toEqual([-8, -7, -257]);
    expect(options.excludeCredentials).toEqual([
      { type: "public-key", id: Uint8Array.of(1, 2) },
      { type: "public-key", id: Uint8Array.of(0xff) },
    ]);
    expect(options.authenticatorSelection.authenticatorAttachment).toBe("cross-platform");
    // "airkeys" is not a browser hint; it is left out.
    expect(options.hints).toEqual(["security-key", "hybrid"]);
  });

  test("only for create", () => {
    expect(() => creationOptions(get(), random16)).toThrow(TypeError);
    expect(() => requestOptions(create())).toThrow(TypeError);
  });
});

describe("request options (SPEC §3)", () => {
  test("no credentials: discoverable, no allowCredentials", () => {
    const p = get();
    const options = requestOptions(p);
    expect(options).toEqual({ rpId: RP, challenge: p.challenge, timeout: CEREMONY_TIMEOUT_MS, userVerification: "required" });
    expect("allowCredentials" in options).toBe(false);
  });

  test("credentials become allowCredentials with their transports", () => {
    const options = requestOptions(get({ credentials: [{ id: "0x0a0b", transports: ["internal", "hybrid"] }, { id: "0x0c" }], route: { hints: ["client-device"] } }));
    expect(options.allowCredentials).toEqual([
      { type: "public-key", id: Uint8Array.of(10, 11), transports: ["internal", "hybrid"] },
      { type: "public-key", id: Uint8Array.of(12) },
    ]);
    expect(options.hints).toEqual(["client-device"]);
  });

  test("only airkeys as a hint: no hints at all", () => {
    expect(browserHints({ hints: ["airkeys"] })).toBeUndefined();
    expect(browserHints({})).toBeUndefined();
  });

  test("the challenge is the one the page built from the recipe", () => {
    const transfer = vector("vela/safeop-erc20-send");
    const options = requestOptions(prepared({ v: 1, id: ID, method: "get", params: { challenge: transfer.recipe, expect: transfer.expect } }));
    expect(bytesToHex(options.challenge)).toBe(transfer.expect);
  });
});

const buffer = (...values: number[]) => Uint8Array.from(values).buffer;

function attestation(overrides: Partial<AttestationCredential> = {}, rk: boolean | "absent" = true): AttestationCredential {
  return {
    rawId: buffer(1, 2, 3),
    authenticatorAttachment: "platform",
    response: {
      clientDataJSON: buffer(0x7b, 0x7d),
      attestationObject: buffer(0xa0),
      getTransports: () => ["internal", "hybrid"],
      getPublicKey: () => buffer(0x30, 0x59),
      getPublicKeyAlgorithm: () => -7,
    },
    getClientExtensionResults: () => (rk === "absent" ? {} : { credProps: { rk } }),
    ...overrides,
  };
}

function assertion(userHandle: ArrayBuffer | null = buffer(9)): AssertionCredential {
  return {
    rawId: buffer(1, 2, 3),
    authenticatorAttachment: "cross-platform",
    response: { clientDataJSON: buffer(0x7b, 0x7d), authenticatorData: buffer(5, 5), signature: buffer(0x30, 0x44), userHandle },
  };
}

describe("result mapping (SPEC §6)", () => {
  test("create: every field, unchanged", () => {
    expect(toCreateResult(attestation())).toEqual({
      id: Uint8Array.of(1, 2, 3),
      alg: -7,
      publicKey: Uint8Array.of(0x30, 0x59),
      attestationObject: Uint8Array.of(0xa0),
      clientDataJSON: Uint8Array.of(0x7b, 0x7d),
      transports: ["internal", "hybrid"],
      attachment: "platform",
      discoverable: true,
    });
  });

  test("create: no SPKI export, no credProps, no getTransports, no attachment", () => {
    const credential = attestation({}, "absent");
    credential.response.getPublicKey = () => null;
    delete credential.response.getTransports;
    credential.authenticatorAttachment = null;
    const result = toCreateResult(credential);
    expect(result.publicKey).toBeNull();
    expect(result.discoverable).toBeNull();
    expect(result.transports).toEqual([]);
    expect(result.attachment).toBeNull();
  });

  test("create: a browser that cannot report the algorithm is unsupported", () => {
    const credential = attestation();
    delete credential.response.getPublicKeyAlgorithm;
    expect(() => toCreateResult(credential)).toThrow(UnsupportedBrowser);
  });

  test("get: every field, unchanged, with the page's challenge", () => {
    const challenge = Uint8Array.of(7, 7);
    expect(toGetResult(assertion(), challenge)).toEqual({
      challenge,
      credentialId: Uint8Array.of(1, 2, 3),
      authenticatorData: Uint8Array.of(5, 5),
      clientDataJSON: Uint8Array.of(0x7b, 0x7d),
      signature: Uint8Array.of(0x30, 0x44),
      userHandle: Uint8Array.of(9),
      attachment: "cross-platform",
    });
    expect(toGetResult(assertion(null), challenge).userHandle).toBeNull();
  });
});

describe("error classification (SPEC §6)", () => {
  const named = (name: string, message = "") => Object.assign(new Error(message), { name });

  test("cancel, abort and timeout are user_rejected", () => {
    expect(classifyError(named("NotAllowedError", "The operation either timed out or was not allowed."), false)).toEqual({ code: "user_rejected", reason: "cancelled" });
    expect(classifyError(named("AbortError"), false)).toEqual({ code: "user_rejected", reason: "cancelled" });
    expect(classifyError(named("NotAllowedError"), true)).toEqual({ code: "user_rejected", reason: "timeout" });
    expect(classifyError(named("AbortError"), true)).toEqual({ code: "user_rejected", reason: "timeout" });
  });

  test("no offered algorithm is unsupported; anything else is failed with the platform's text", () => {
    expect(classifyError(named("NotSupportedError", "No algorithm"), false)).toEqual({ code: "unsupported", reason: "NotSupportedError: No algorithm" });
    expect(classifyError(named("InvalidStateError", "excluded"), false)).toEqual({ code: "failed", reason: "InvalidStateError: excluded" });
    expect(classifyError(named("SecurityError"), false)).toEqual({ code: "failed", reason: "SecurityError" });
    expect(classifyError("weird", false)).toEqual({ code: "failed", reason: "Error: weird" });
    expect(classifyError(new UnsupportedBrowser("no_getPublicKeyAlgorithm"), false)).toEqual({ code: "unsupported", reason: "no_getPublicKeyAlgorithm" });
  });
});

describe("runCeremony", () => {
  const noTimer = () => () => {};
  const env = (credentials: object | null, timer = noTimer) => ({ credentials: credentials as never, random16: () => random16, timer });

  test("create: passes the options and returns the answer", async () => {
    const p = create();
    let seen: { publicKey: unknown; signal?: AbortSignal } | null = null;
    const answer = (await runCeremony(p, signer, env({ create: async (o: never) => ((seen = o), attestation()), get: async () => null }))) as any;
    expect((seen!.publicKey as { challenge: Uint8Array }).challenge).toEqual(p.challenge);
    expect(seen!.signal).toBeInstanceOf(AbortSignal);
    expect(answer).toEqual({
      v: 1,
      id: ID,
      requestHash: p.requestHash,
      signer,
      result: {
        credential: {
          id: "0x010203",
          alg: -7,
          publicKey: "0x3059",
          attestationObject: "0xa0",
          clientDataJSON: "0x7b7d",
          transports: ["internal", "hybrid"],
          attachment: "platform",
          discoverable: true,
        },
      },
    });
  });

  test("create: a credential that is not discoverable is not returned", async () => {
    const answer = (await runCeremony(create(), signer, env({ create: async () => attestation({}, false), get: async () => null }))) as any;
    expect(answer.error).toEqual({ code: "not_discoverable", reason: "credprops_rk_false" });
    expect(answer.result).toBeUndefined();
  });

  test("get: returns the assertion with the challenge", async () => {
    const p = get();
    const answer = (await runCeremony(p, signer, env({ create: async () => null, get: async () => assertion() }))) as any;
    expect(answer.result.challenge).toBe(signin.expect);
    expect(answer.result.assertion).toEqual({
      credentialId: "0x010203",
      authenticatorData: "0x0505",
      clientDataJSON: "0x7b7d",
      signature: "0x3044",
      userHandle: "0x09",
      attachment: "cross-platform",
    });
  });

  test("no WebAuthn: unsupported", async () => {
    const answer = (await runCeremony(get(), signer, env(null))) as any;
    expect(answer.error).toEqual({ code: "unsupported", reason: "no_webauthn" });
    expect(answer.id).toBe(ID);
  });

  test("the page's timer aborts the prompt and answers user_rejected / timeout", async () => {
    let fire: () => void = () => {};
    const credentials = {
      create: async () => null,
      get: (o: { signal: AbortSignal }) =>
        new Promise((_, reject) => o.signal.addEventListener("abort", () => reject(Object.assign(new Error("aborted"), { name: "AbortError" })))),
    };
    const running = runCeremony(get(), signer, env(credentials, (fn) => ((fire = fn), () => {})));
    fire();
    expect(((await running) as any).error).toEqual({ code: "user_rejected", reason: "timeout" });
  });

  test("an exception from the browser becomes an error answer, never a throw", async () => {
    const answer = (await runCeremony(create(), signer, env({ create: async () => Promise.reject(Object.assign(new Error("excluded"), { name: "InvalidStateError" })), get: async () => null }))) as any;
    expect(answer.error).toEqual({ code: "failed", reason: "InvalidStateError: excluded" });
  });
});

// DEV ONLY — not part of the signing page or dist/. Sample requests for the requester harness,
// built from the conformance vectors in vectors/.

import { bytesToHex, hexToBytes, sha256, utf8Encode } from "../src/core/index.ts";
import policy from "../vectors/policy.json" with { type: "json" };
import recipes from "../vectors/recipes.json" with { type: "json" };

interface Vector {
  name: string;
  recipe: unknown;
  expect?: string;
}

/** What the harness expects back: a result, or an error with this code. */
export type Expected = "result" | "user_rejected" | "mismatch" | "refused" | "malformed" | "unsupported" | "wrong_rp";

export interface Sample {
  key: string;
  label: string;
  method: "create" | "get";
  expected: Expected;
  /** The request object; serialised with JSON.stringify when sent. */
  request: Record<string, unknown>;
  /** The challenge the requester computed itself (the request's `expect`). */
  expect: string;
}

function vector(name: string): Vector {
  const found = [...(recipes as Vector[]), ...(policy as Vector[])].find((v) => v.name === name);
  if (found === undefined) {
    throw new Error(`no vector named ${name}`);
  }
  return found;
}

export interface SampleOptions {
  rpId: string;
  /** Credential ids (hex) of passkeys this harness created, newest last. */
  credentials: string[];
  /** 16 random bytes for a request id or a nonce. */
  random16(): Uint8Array;
}

/** Every sample, with fresh ids. */
export function samples(options: SampleOptions): Sample[] {
  const { rpId, credentials, random16 } = options;
  const id = () => bytesToHex(random16());
  const claims = { requester: "SignThis dev harness" };
  const allow = credentials.length === 0 ? {} : { credentials: credentials.map((c) => ({ id: c })) };

  const get = (key: string, label: string, name: string, expected: Expected = "result", extra: { claims?: object; credentials?: boolean } = {}): Sample => {
    const v = vector(name);
    const expect = v.expect ?? `0x${"00".repeat(32)}`;
    return {
      key,
      label,
      method: "get",
      expected,
      expect,
      request: {
        v: 1,
        id: id(),
        method: "get",
        rpId,
        params: { ...(extra.credentials === false ? {} : allow), challenge: v.recipe, expect },
        claims: extra.claims ?? claims,
      },
    };
  };

  const nonce = bytesToHex(random16());
  const createExpect = bytesToHex(sha256(hexToBytes(nonce)));
  const create: Sample = {
    key: "create",
    label: "create — a new passkey bound to a nonce (sha256)",
    method: "create",
    expected: "result",
    expect: createExpect,
    request: {
      v: 1,
      id: id(),
      method: "create",
      rpId,
      params: {
        name: "Dev Alice",
        algs: [-7, -257],
        ...(credentials.length === 0 ? {} : { exclude: credentials }),
        challenge: { op: "sha256", data: nonce },
        expect: createExpect,
      },
      claims: { requester: "SignThis dev harness", purpose: "First key of a new account" },
    },
  };

  const transfer = get("transfer", "get — Vela SafeOp: ERC-20 transfer", "vela/safeop-erc20-send", "result", {
    claims: { requester: "SignThis dev harness", token: "USDC", amount: "25 USDC" },
  });
  const mismatch = get("mismatch", "get — transfer with a wrong expect (must answer mismatch)", "vela/safeop-erc20-send", "mismatch");
  const wrong = mismatch.expect.slice(0, -1) + (mismatch.expect.endsWith("0") ? "1" : "0");
  mismatch.expect = wrong;
  (mismatch.request.params as Record<string, unknown>).expect = wrong;

  const wrongRp = get("wrong-rp", "get — personal_sign for rpId example.com (must answer wrong_rp)", "vela/safemessage-personal-sign", "wrong_rp");
  wrongRp.request.rpId = "example.com";

  const malformed = get("malformed", "get — unknown field in the request (must answer malformed)", "vela/safemessage-personal-sign", "malformed");
  malformed.request.extra = true;

  return [
    create,
    transfer,
    ...airkeysSamples(options),
    get("batch", "get — Vela SafeOp: batch (multiSend) with a fee leg", "vela/safeop-batch-multisend-with-fee-leg"),
    get("personal-sign", "get — personal_sign \"Hello\" (SafeMessage over eip191)", "vela/safemessage-personal-sign"),
    get("signin", "get — text sign-in, discoverable (no credentials)", "text/vela-signin", "result", { credentials: false }),
    get("dangerous", "get — SafeOp calling addOwnerWithThreshold (dangerous, needs acknowledgement)", "policy/three-ways/dangerous-addOwnerWithThreshold/call-steps"),
    get("registry", "get — registry member proof (keccak256 over abi; opaque values)", "vela/registry-member-proof"),
    get("refused", "get — delegatecall to an unlisted address (must answer refused)", "policy/refuse/delegatecall_target/random-address/safeop-executeUserOp", "refused"),
    mismatch,
    wrongRp,
    malformed,
  ];
}

/**
 * AirKeys nicknames the harness uses (AIRKEYS.md §6: 1–32 of a–z, 0–9). "alice" is created by the
 * first create sample and named by the get sample; "alice2" is created by the sample whose
 * suggested name is not a nickname, and typed on the phone for the sign-in.
 */
export const AIRKEYS_NICKNAME = "alice";
export const AIRKEYS_NICKNAME_2 = "alice2";
/** A requester's suggested name that is not a nickname: the phone says it cannot be used as typed. */
export const UNUSABLE_SUGGESTION = "Dev Alice";

/** n = 7 (ES256) ‖ the first 16 bytes of SHA-256(nickname): the id AirKeys computes for it. */
export function airkeysCredentialId(nickname: string): string {
  return `0x0007${bytesToHex(sha256(utf8Encode(nickname))).slice(2, 34)}`;
}

/** AirKeys samples (AIRKEYS.md): route.hints starts with "airkeys", so the page offers AirKeys first. */
export function airkeysSamples(options: SampleOptions): Sample[] {
  const { rpId, random16 } = options;
  const route = { hints: ["airkeys"] };
  const transfer = vector("vela/safeop-erc20-send");
  const signin = vector("text/vela-signin");
  const create = (key: string, label: string, name: string): Sample => {
    const nonce = bytesToHex(random16());
    const expect = bytesToHex(sha256(hexToBytes(nonce)));
    return {
      key,
      label,
      method: "create",
      expected: "result",
      expect,
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "create",
        rpId,
        params: { name, algs: [-7], route, challenge: { op: "sha256", data: nonce }, expect },
        claims: { requester: "SignThis dev harness" },
      },
    };
  };
  return [
    create("airkeys-create", `AirKeys create — suggested name "${AIRKEYS_NICKNAME}" (type ${AIRKEYS_NICKNAME} twice on the phone)`, AIRKEYS_NICKNAME),
    create(
      "airkeys-create-name",
      `AirKeys create — suggested name "${UNUSABLE_SUGGESTION}", not a nickname (type ${AIRKEYS_NICKNAME_2} twice on the phone)`,
      UNUSABLE_SUGGESTION,
    ),
    {
      key: "airkeys-get-one",
      label: `AirKeys get — Vela SafeOp transfer, signed by the AirKeys passkey "${AIRKEYS_NICKNAME}"`,
      method: "get",
      expected: "result",
      expect: transfer.expect!,
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "get",
        rpId,
        params: { credentials: [{ id: airkeysCredentialId(AIRKEYS_NICKNAME) }], route, challenge: transfer.recipe, expect: transfer.expect },
        claims: { requester: "SignThis dev harness", token: "USDC", amount: "25 USDC" },
      },
    },
    {
      key: "airkeys-get-any",
      label: `AirKeys get — text sign-in, no credential named (type ${AIRKEYS_NICKNAME_2} on the phone)`,
      method: "get",
      expected: "result",
      expect: signin.expect!,
      request: {
        v: 1,
        id: bytesToHex(random16()),
        method: "get",
        rpId,
        params: { route, challenge: signin.recipe, expect: signin.expect },
        claims: { requester: "SignThis dev harness" },
      },
    },
  ];
}

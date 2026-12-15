// DEV ONLY — not part of the signing page or dist/. The requester-side checks of SPEC §6 that
// need no key: what a real requester MUST do with every answer, minus the signature check.

import { bytesToHex, hexToBytes, sha256, utf8Encode } from "../src/core/index.ts";
import { base64urlDecode } from "../src/page/base64url.ts";

export interface Pending {
  id: string;
  /** The request bytes exactly as sent. */
  requestBytes: Uint8Array;
  method: "create" | "get";
  /** The challenge the requester computed itself. */
  expect: string;
  rpId: string;
  /** The signing page origin the requester accepts. */
  pageOrigin: string;
  /** "result" or the error code the sample is meant to produce. */
  expected: string;
}

export interface Check {
  name: string;
  /** null: informational, not a pass/fail check. */
  ok: boolean | null;
  detail: string;
}

// ---- a minimal CBOR reader (RFC 8949), enough for attestationObject ----

type Cbor = number | bigint | Uint8Array | string | Cbor[] | Map<Cbor, Cbor> | boolean | null | undefined;

export function decodeCbor(bytes: Uint8Array): Cbor {
  let at = 0;
  const byte = () => {
    if (at >= bytes.length) throw new Error("cbor: truncated");
    return bytes[at++]!;
  };
  const length = (info: number): number => {
    if (info < 24) return info;
    let n = 0;
    const size = info === 24 ? 1 : info === 25 ? 2 : info === 26 ? 4 : info === 27 ? 8 : -1;
    if (size < 0) throw new Error("cbor: indefinite lengths are not supported");
    for (let i = 0; i < size; i++) n = n * 256 + byte();
    return n;
  };
  const item = (): Cbor => {
    const first = byte();
    const major = first >> 5;
    const info = first & 0x1f;
    switch (major) {
      case 0:
        return length(info);
      case 1:
        return -1 - length(info);
      case 2: {
        const n = length(info);
        const out = bytes.slice(at, at + n);
        at += n;
        return out;
      }
      case 3: {
        const n = length(info);
        const out = new TextDecoder().decode(bytes.slice(at, at + n));
        at += n;
        return out;
      }
      case 4:
        return Array.from({ length: length(info) }, item);
      case 5: {
        const map = new Map<Cbor, Cbor>();
        const n = length(info);
        for (let i = 0; i < n; i++) {
          const key = item();
          map.set(key, item());
        }
        return map;
      }
      case 6:
        length(info);
        return item();
      default:
        if (info === 20) return false;
        if (info === 21) return true;
        if (info === 22) return null;
        if (info === 23) return undefined;
        throw new Error(`cbor: unsupported simple value ${info}`);
    }
  };
  const value = item();
  if (at !== bytes.length) throw new Error("cbor: trailing bytes");
  return value;
}

/** authData inside an attestationObject. */
export function authDataOf(attestationObject: Uint8Array): Uint8Array {
  const decoded = decodeCbor(attestationObject);
  if (!(decoded instanceof Map) || !(decoded.get("authData") instanceof Uint8Array)) {
    throw new Error("attestationObject has no authData");
  }
  return decoded.get("authData") as Uint8Array;
}

// ---- the checks ----

function equalHex(a: Uint8Array, b: Uint8Array): boolean {
  return bytesToHex(a) === bytesToHex(b);
}

function clientDataChecks(clientDataHex: string, type: string, p: Pending, out: Check[]): void {
  const client = JSON.parse(new TextDecoder().decode(hexToBytes(clientDataHex))) as { type: string; challenge: string; origin: string };
  const challenge = base64urlDecode(client.challenge);
  out.push({
    name: "clientDataJSON.challenge is the challenge the requester computed",
    ok: challenge !== null && bytesToHex(challenge) === p.expect,
    detail: challenge === null ? `not base64url: ${client.challenge}` : bytesToHex(challenge),
  });
  out.push({ name: `clientDataJSON.type is ${type}`, ok: client.type === type, detail: client.type });
  out.push({
    name: "clientDataJSON.origin is a signing page this requester accepts",
    ok: client.origin === p.pageOrigin,
    detail: client.origin,
  });
}

function authDataChecks(authData: Uint8Array, p: Pending, out: Check[]): void {
  const rpIdHash = sha256(utf8Encode(p.rpId));
  out.push({
    name: `authenticatorData starts with SHA-256("${p.rpId}")`,
    ok: authData.length >= 37 && equalHex(authData.slice(0, 32), rpIdHash),
    detail: bytesToHex(authData.slice(0, 32)),
  });
  const flags = authData[32] ?? 0;
  out.push({ name: "UV flag (user verified) is set", ok: (flags & 0x04) !== 0, detail: `flags 0x${flags.toString(16).padStart(2, "0")}` });
  out.push({ name: "UP flag (user present) is set", ok: (flags & 0x01) !== 0, detail: `flags 0x${flags.toString(16).padStart(2, "0")}` });
}

/**
 * Checks an answer against the request it claims to answer. `pending` is looked up by the
 * answer's `id`; null when no request with that id is pending (the answer must be dropped).
 */
export function checkAnswer(answerText: string, pending: Pending | null): Check[] {
  const out: Check[] = [];
  let answer: Record<string, any>;
  try {
    answer = JSON.parse(answerText);
  } catch {
    return [{ name: "answer is JSON", ok: false, detail: answerText.slice(0, 80) }];
  }
  out.push({ name: "answer v is 1", ok: answer.v === 1, detail: String(answer.v) });
  if (pending === null) {
    out.push({ name: "id is a pending request", ok: false, detail: `${answer.id} — not pending; a requester drops this answer` });
    return out;
  }
  out.push({ name: "id is the pending request's", ok: answer.id === pending.id, detail: String(answer.id) });
  const requestHash = bytesToHex(sha256(pending.requestBytes));
  out.push({ name: "requestHash matches the request bytes", ok: answer.requestHash === requestHash, detail: String(answer.requestHash) });
  out.push({ name: "signer", ok: null, detail: `version ${answer.signer?.version}, rpId ${answer.signer?.rpId}` });

  if (answer.error !== undefined) {
    out.push({
      name: `outcome is the expected "${pending.expected}"`,
      ok: answer.error.code === pending.expected,
      detail: `error ${answer.error.code} (${answer.error.reason})`,
    });
    return out;
  }
  out.push({ name: `outcome is the expected "${pending.expected}"`, ok: pending.expected === "result", detail: "result" });

  try {
    if (pending.method === "get") {
      const result = answer.result as { challenge: string; assertion: Record<string, string | null> };
      out.push({ name: "result.challenge is the challenge the requester computed", ok: result.challenge === pending.expect, detail: result.challenge });
      clientDataChecks(result.assertion.clientDataJSON!, "webauthn.get", pending, out);
      authDataChecks(hexToBytes(result.assertion.authenticatorData!), pending, out);
    } else {
      const credential = answer.result.credential as Record<string, unknown>;
      clientDataChecks(credential.clientDataJSON as string, "webauthn.create", pending, out);
      const authData = authDataOf(hexToBytes(credential.attestationObject as string));
      authDataChecks(authData, pending, out);
      out.push({ name: "AT flag (attested credential data) is set", ok: ((authData[32] ?? 0) & 0x40) !== 0, detail: "" });
      // Attested credential data: aaguid(16) ‖ idLength(2) ‖ id.
      const idLength = ((authData[53] ?? 0) << 8) | (authData[54] ?? 0);
      const id = bytesToHex(authData.slice(55, 55 + idLength));
      out.push({ name: "credential.id is the id in authData", ok: id === credential.id, detail: id });
      out.push({ name: "credential is discoverable", ok: credential.discoverable === true, detail: String(credential.discoverable) });
      out.push({ name: "alg / publicKey", ok: null, detail: `alg ${credential.alg}, publicKey ${credential.publicKey === null ? "null" : `${((credential.publicKey as string).length - 2) / 2} bytes`}` });
    }
  } catch (error) {
    out.push({ name: "answer has the shape of SPEC §6", ok: false, detail: String(error) });
  }
  out.push({ name: "signature verifies for a key of the account", ok: null, detail: "not checked here: needs the account's key" });
  return out;
}

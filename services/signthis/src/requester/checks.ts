// What a requester MUST do with every answer (SPEC §6), as data: each check has an id the caller
// words in its own language. Adapted from the dev harness (dev/checks.ts, dev/verify.ts), copied
// here so that nothing outside dev/ imports from it.
//
//   1. id is pending and requestHash matches its request
//   2. clientDataJSON.challenge is the challenge the requester computed; type is webauthn.*
//   3. authenticatorData starts with SHA-256(rpId) and has the UV flag
//   4. clientDataJSON.origin is a signing page the requester accepts
//   5. the signature verifies for a key of the account

import { bytesToHex, concatBytes, hexToBytes, sha256, utf8Encode } from "../core/index.ts";
import { base64urlDecode } from "../page/base64url.ts";
import type { Method } from "./requests.ts";

export type CheckId = "version" | "id" | "requestHash" | "challenge" | "type" | "origin" | "rpId" | "uv" | "signature" | "key" | "shape";

export interface Check {
  id: CheckId;
  /** null: not checked (see `detail`). */
  ok: boolean | null;
  /** The value that was looked at. */
  detail: string;
}

export interface Pending {
  id: string;
  method: Method;
  /** The request bytes exactly as sent. */
  requestBytes: Uint8Array;
  /** The challenge the requester computed itself. */
  expect: string;
  rpId: string;
  /** The origin of the signing page the requester accepts. */
  pageOrigin: string;
}

/** Public keys learnt from create answers: credential id (0x hex) → SubjectPublicKeyInfo (0x hex). */
export type KeyStore = Map<string, string>;

// ---- a minimal CBOR reader (RFC 8949), enough for an attestationObject ----

type Cbor = number | Uint8Array | string | Cbor[] | Map<Cbor, Cbor> | boolean | null | undefined;

/** Decodes one CBOR item and returns it with the number of bytes it took. */
export function decodeCbor(bytes: Uint8Array): { value: Cbor; length: number } {
  let at = 0;
  const byte = () => {
    if (at >= bytes.length) throw new Error("cbor: truncated");
    return bytes[at++]!;
  };
  const length = (info: number): number => {
    if (info < 24) return info;
    const size = info === 24 ? 1 : info === 25 ? 2 : info === 26 ? 4 : info === 27 ? 8 : -1;
    if (size < 0) throw new Error("cbor: indefinite lengths are not supported");
    let n = 0;
    for (let i = 0; i < size; i++) n = n * 256 + byte();
    return n;
  };
  const take = (n: number) => {
    if (at + n > bytes.length) throw new Error("cbor: truncated");
    at += n;
    return bytes.slice(at - n, at);
  };
  const item = (): Cbor => {
    const first = byte();
    const info = first & 0x1f;
    switch (first >> 5) {
      case 0:
        return length(info);
      case 1:
        return -1 - length(info);
      case 2:
        return take(length(info));
      case 3:
        return new TextDecoder().decode(take(length(info)));
      case 4:
        return Array.from({ length: length(info) }, item);
      case 5: {
        const map = new Map<Cbor, Cbor>();
        for (let n = length(info); n > 0; n--) {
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
  return { value, length: at };
}

// ---- ES256 ----

const SPKI_P256_PREFIX = "3059301306072a8648ce3d020106082a8648ce3d03010703420004";

/** The SPKI of an EC2 P-256 COSE key (RFC 9053), or null for any other key. */
function coseToSpki(cose: Cbor): string | null {
  if (!(cose instanceof Map)) return null;
  const x = cose.get(-2);
  const y = cose.get(-3);
  if (cose.get(1) !== 2 || cose.get(3) !== -7 || cose.get(-1) !== 1 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) {
    return null;
  }
  return `0x${SPKI_P256_PREFIX}${bytesToHex(x).slice(2)}${bytesToHex(y).slice(2)}`;
}

/** An ECDSA DER signature as the 64 bytes r ‖ s that WebCrypto verifies. */
export function derToRaw(der: Uint8Array): Uint8Array {
  if (der[0] !== 0x30 || der[2] !== 0x02) throw new Error("not a DER signature");
  const rLength = der[3]!;
  const r = der.slice(4, 4 + rLength);
  if (der[4 + rLength] !== 0x02) throw new Error("not a DER signature");
  const s = der.slice(6 + rLength, 6 + rLength + der[5 + rLength]!);
  const fixed = (n: Uint8Array) => {
    const trimmed = n.slice(n.findIndex((b) => b !== 0));
    if (trimmed.length > 32) throw new Error("not a P-256 signature");
    const out = new Uint8Array(32);
    out.set(trimmed, 32 - trimmed.length);
    return out;
  };
  return concatBytes([fixed(r), fixed(s)]);
}

async function verifyEs256(spkiHex: string, signed: Uint8Array, derHex: string): Promise<boolean> {
  const key = await crypto.subtle.importKey("spki", hexToBytes(spkiHex) as Uint8Array<ArrayBuffer>, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(hexToBytes(derHex)) as Uint8Array<ArrayBuffer>, signed as Uint8Array<ArrayBuffer>);
}

// ---- the checks ----

function clientData(hex: string, type: string, p: Pending, out: Check[]): void {
  const client = JSON.parse(new TextDecoder().decode(hexToBytes(hex))) as { type: string; challenge: string; origin: string };
  const challenge = base64urlDecode(client.challenge);
  out.push({ id: "challenge", ok: challenge !== null && bytesToHex(challenge) === p.expect, detail: challenge === null ? client.challenge : bytesToHex(challenge) });
  out.push({ id: "type", ok: client.type === type, detail: client.type });
  out.push({ id: "origin", ok: client.origin === p.pageOrigin, detail: client.origin });
}

function authData(bytes: Uint8Array, p: Pending, out: Check[]): void {
  const rpIdHash = bytesToHex(sha256(utf8Encode(p.rpId)));
  out.push({ id: "rpId", ok: bytes.length >= 37 && bytesToHex(bytes.slice(0, 32)) === rpIdHash, detail: bytesToHex(bytes.slice(0, 32)) });
  const flags = bytes[32] ?? 0;
  out.push({ id: "uv", ok: (flags & 0x04) !== 0, detail: `flags 0x${flags.toString(16).padStart(2, "0")}` });
}

/**
 * Checks an answer against the pending request it names. Learns the public key of a create
 * answer into `keys`, and verifies a get answer's signature when it knows the key. Never throws.
 */
export async function checkAnswer(answerText: string, p: Pending, keys: KeyStore): Promise<Check[]> {
  const out: Check[] = [];
  try {
    const answer = JSON.parse(answerText);
    out.push({ id: "version", ok: answer.v === 1, detail: String(answer.v) });
    out.push({ id: "id", ok: answer.id === p.id, detail: String(answer.id) });
    out.push({ id: "requestHash", ok: answer.requestHash === bytesToHex(sha256(p.requestBytes)), detail: String(answer.requestHash) });
    if (answer.error !== undefined) {
      return out;
    }
    if (p.method === "get") {
      const a = answer.result.assertion as Record<string, string>;
      if (answer.result.challenge !== p.expect) out.push({ id: "challenge", ok: false, detail: String(answer.result.challenge) });
      clientData(a.clientDataJSON!, "webauthn.get", p, out);
      authData(hexToBytes(a.authenticatorData!), p, out);
      const spki = keys.get(a.credentialId!);
      if (spki === undefined) {
        out.push({ id: "signature", ok: null, detail: a.credentialId! });
      } else {
        const signed = concatBytes([hexToBytes(a.authenticatorData!), sha256(hexToBytes(a.clientDataJSON!))]);
        out.push({ id: "signature", ok: await verifyEs256(spki, signed, a.signature!), detail: a.signature! });
      }
      return out;
    }
    const c = answer.result.credential as Record<string, unknown>;
    clientData(c.clientDataJSON as string, "webauthn.create", p, out);
    const att = decodeCbor(hexToBytes(c.attestationObject as string)).value as Map<Cbor, Cbor>;
    const data = att.get("authData") as Uint8Array;
    authData(data, p, out);
    // Attested credential data: aaguid (16) ‖ id length (2) ‖ id ‖ COSE key.
    const idLength = (data[53]! << 8) | data[54]!;
    const cose = decodeCbor(data.slice(55 + idLength)).value;
    if (!(cose instanceof Map) || cose.get(3) !== -7) {
      // Another algorithm: this requester checks ES256 keys only.
      out.push({ id: "key", ok: null, detail: `alg ${String(c.alg)}` });
      return out;
    }
    const spki = coseToSpki(cose);
    out.push({ id: "key", ok: spki !== null && spki === c.publicKey, detail: String(c.publicKey) });
    if (spki !== null && spki === c.publicKey) {
      keys.set(c.id as string, spki);
    }
    const statement = att.get("attStmt");
    if (att.get("fmt") === "packed" && statement instanceof Map && !statement.has("x5c") && spki !== null) {
      // Self attestation: signed by the new key itself, over authData ‖ SHA-256(clientDataJSON).
      const signed = concatBytes([data, sha256(hexToBytes(c.clientDataJSON as string))]);
      out.push({ id: "signature", ok: await verifyEs256(spki, signed, bytesToHex(statement.get("sig") as Uint8Array)), detail: "packed, self" });
    } else {
      out.push({ id: "signature", ok: null, detail: `attestation ${String(att.get("fmt"))}` });
    }
  } catch (error) {
    out.push({ id: "shape", ok: false, detail: String(error) });
  }
  return out;
}

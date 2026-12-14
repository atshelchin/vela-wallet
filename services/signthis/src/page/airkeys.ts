// AirKeys as an authenticator (CHANNELS.md §3.2; the phone and the messages: AirKeys PROTOCOL §9): the page is the WebAuthn client, AirKeys the
// authenticator, Lumen Code the transport. Pure functions of plain data; no DOM, no camera.
//
//   airkeysOffer       would the phone take this request, which credential ids go to it, the mark
//   clientDataJSON     the bytes a browser would build (WebAuthn L3 §5.8.1.1), origin = the page's
//   airkeysMessage     page → AirKeys, `airkeys-passkey.json` (AirKeys PROTOCOL §9.2)
//   checkReply         AirKeys → page, `airkeys-passkey-signed.json`, read strictly
//   airkeysAnswer      the answer of SPEC §6; for `create` a `packed` self-attestation object
//
// The page verifies no key and no signature: what AirKeys sends is returned unchanged, as a
// browser returns what a security key sends. The requester verifies (SPEC §6).

import {
  bytesToHex,
  type CreateResult,
  createAnswer,
  findDuplicateKey,
  type GetResult,
  getAnswer,
  hexToBytes,
  type Prepared,
  sha256,
  type Signer,
  utf8Encode,
} from "../core/index.ts";
import { base64urlEncode } from "./base64url.ts";
import { type CborValue, encodeCbor } from "./cbor.ts";

/** File names of the two messages (Lumen Code file names, CHANNELS.md §3). */
export const MESSAGE_FILE = "airkeys-passkey.json";
export const REPLY_FILE = "airkeys-passkey-signed.json";
/** CHANNELS.md §3: the page drops a received file over 64 KiB. */
export const MAX_REPLY_BYTES = 64 * 1024;
/** AirKeys PROTOCOL §9.1: n (2 bytes) ‖ the first 16 bytes of SHA-256(nickname). */
export const CREDENTIAL_ID_BYTES = 18;

// Sane upper bounds for the reply's byte strings. They leave room for a later, larger algorithm
// (a post-quantum signature is several KB) while the whole file stays under 64 KiB.
const MAX_FIELD_BYTES = 8192;
/** WebAuthn: a credential id is at most 1023 bytes. */
const MAX_CREDENTIAL_ID_BYTES = 1023;
/** SHA-256(rpId) ‖ flags ‖ counter. */
const MIN_AUTH_DATA_BYTES = 37;

const LOWER_HEX = /^(?:[0-9a-f]{2})*$/;

/** Lowercase hex without 0x, as AirKeys writes bytes. */
export function plainHex(bytes: Uint8Array): string {
  return bytesToHex(bytes).slice(2);
}

/** Parses AirKeys hex (lowercase, no 0x, even length); null for anything else. */
export function readPlainHex(text: unknown): Uint8Array | null {
  return typeof text === "string" && LOWER_HEX.test(text) ? hexToBytes(`0x${text}`) : null;
}

// ---- which requests AirKeys can answer ----

export interface AirKeysOffer {
  /**
   * `get` only: the credential ids sent to AirKeys, lowercase hex without 0x. Only ids of the
   * AirKeys form (18 bytes) are sent: AirKeys can compute no other key. Absent: any passkey.
   */
  credentials?: string[];
  /**
   * The mark AirKeys shows (bytes 2 … 5 of the id = the first 4 bytes of SHA-256(nickname)), when
   * exactly one credential id goes to AirKeys. Otherwise the person types a nickname on the phone
   * and the page cannot know the mark.
   */
  mark: string | null;
}

/** True for a credential id AirKeys could have made: 18 bytes (AirKeys PROTOCOL §9.1). */
export function isAirKeysCredential(idHex: string): boolean {
  return idHex.length === 2 + 2 * CREDENTIAL_ID_BYTES;
}

/** AirKeys version 1 has one algorithm, ES256 (COSE −7); an id names it in its first two bytes, `0007`. */
const ES256 = -7;
const ES256_ID_PREFIX = "0x0007";

/** True for an AirKeys credential id of an algorithm this phone has, ES256 (AirKeys PROTOCOL §9.1, §9.5 rule 4). */
export function isEs256Credential(idHex: string): boolean {
  return isAirKeysCredential(idHex) && idHex.startsWith(ES256_ID_PREFIX);
}

/** A label of a domain name: 1–63 lowercase ASCII letters, digits and hyphens, no hyphen at either end. */
const DOMAIN_LABEL = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/**
 * The phone's rule for the rpId (AirKeys PROTOCOL §9.2, §9.5 rule 2): 1–253 bytes, a domain
 * name of such labels whose last label is not all digits (so no IP address).
 */
export function isAirKeysRpId(rpId: string): boolean {
  if (rpId.length < 1 || rpId.length > 253) return false;
  const labels = rpId.split(".");
  return labels.every((label) => DOMAIN_LABEL.test(label)) && !/^[0-9]+$/.test(labels.at(-1)!);
}

/**
 * What goes to AirKeys for this request, or null when the phone would refuse it or could not
 * answer (AirKeys PROTOCOL §9.5): an rpId that is not a domain name by the phone's rule; a
 * `create` whose `algs` lacks −7 (ES256, the only algorithm of AirKeys version 1); a `get` that
 * names credentials, none of them of the AirKeys form, or all of those of another algorithm.
 */
export function airkeysOffer(p: Prepared): AirKeysOffer | null {
  if (!isAirKeysRpId(p.rpId)) {
    return null;
  }
  if (p.method === "create") {
    return (p.algs ?? [ES256]).includes(ES256) ? { mark: null } : null;
  }
  if (p.credentials === undefined) {
    return { mark: null };
  }
  const ids = p.credentials.map((c) => c.id).filter(isAirKeysCredential);
  if (!ids.some(isEs256Credential)) {
    return null;
  }
  const credentials = [...new Set(ids.map((id) => id.slice(2)))];
  return { credentials, mark: credentials.length === 1 ? credentials[0]!.slice(4, 12) : null };
}

/** AirKeys is the first route hint: the requester expects it, so it is the main button. */
export function airkeysFirst(p: Prepared): boolean {
  return p.route.hints?.[0] === "airkeys";
}

// ---- the client data ----

/**
 * CCDToString of WebAuthn L3 §5.8.1.2: a JSON string in which only `"` and `\` are escaped by a
 * backslash and every other code point below U+0020 is written \u00xx (lowercase hex). This is
 * not JSON.stringify, which writes \n, \t, … for some of them.
 */
export function ccdString(text: string): string {
  let out = '"';
  for (const char of text) {
    const code = char.codePointAt(0)!;
    if (char === '"') out += '\\"';
    else if (char === "\\") out += "\\\\";
    else if (code < 0x20) out += `\\u${code.toString(16).padStart(4, "0")}`;
    else out += char;
  }
  return `${out}"`;
}

/**
 * The clientDataJSON a browser builds for this ceremony (WebAuthn L3 §5.8.1.1, the limited
 * verification algorithm's template), byte for byte:
 *   {"type":"webauthn.get","challenge":"<base64url>","origin":"<origin>","crossOrigin":false}
 * No topOrigin (the page is never framed) and no other member.
 */
export function clientDataJSON(method: "create" | "get", challenge: Uint8Array, origin: string): Uint8Array {
  const type = method === "create" ? "webauthn.create" : "webauthn.get";
  const text = `{"type":${ccdString(type)},"challenge":${ccdString(base64urlEncode(challenge))},"origin":${ccdString(origin)},"crossOrigin":false}`;
  return utf8Encode(text);
}

// ---- page → AirKeys ----

export interface AirKeysRequest {
  clientDataJSON: Uint8Array;
  clientDataHash: Uint8Array;
  /** The message object, in the member order of AirKeys PROTOCOL §9.2. */
  message: Record<string, unknown>;
  /** UTF-8 of the message: the content of airkeys-passkey.json. */
  bytes: Uint8Array;
}

/**
 * The `passkey` message (AirKeys PROTOCOL §9.2) for a prepared request, filled as CHANNELS.md §3.2 step 2. `id` is the request's id without 0x, so
 * the reply names the request it answers.
 */
export function airkeysMessage(p: Prepared, offer: AirKeysOffer, origin: string): AirKeysRequest {
  const client = clientDataJSON(p.method, p.challenge, origin);
  const hash = sha256(client);
  const message: Record<string, unknown> = {
    airkeys: 1,
    type: "passkey",
    id: p.id.slice(2),
    method: p.method,
    rpId: p.rpId,
    clientDataHash: plainHex(hash),
  };
  if (p.method === "get") {
    if (offer.credentials !== undefined) {
      message.credentials = [...offer.credentials];
    }
  } else {
    message.name = p.name;
    message.algs = [...(p.algs ?? [-7])];
  }
  return { clientDataJSON: client, clientDataHash: hash, message, bytes: utf8Encode(JSON.stringify(message)) };
}

// ---- AirKeys → page ----

export interface AirKeysReply {
  credentialId: Uint8Array;
  authenticatorData: Uint8Array;
  signature: Uint8Array;
  /** create only. */
  alg?: number;
  /** create only: SubjectPublicKeyInfo. */
  publicKey?: Uint8Array;
}

/**
 * What a received file is:
 *   "reply": the reply to this request, well formed;
 *   "other": not the reply to this request (another name, not JSON, not a passkey reply, another
 *            id) — the page drops it and keeps looking (CHANNELS.md §3);
 *   "bad":   the reply to this request (its id), but not well formed — `reason` says why.
 */
export type ReplyCheck = { kind: "reply"; reply: AirKeysReply } | { kind: "other"; reason: string } | { kind: "bad"; reason: string };

const decoder = new TextDecoder("utf-8", { fatal: true });

/** Reads a received Lumen Code file as AirKeys' reply to `p` (AirKeys PROTOCOL §9.3), strictly (CHANNELS.md §3.2 step 4). */
export function checkReply(p: Prepared, offer: AirKeysOffer, name: string, bytes: Uint8Array): ReplyCheck {
  // AirKeys PROTOCOL §2: a receiver decides by the content, not by the file name.
  void name;
  if (bytes.length > MAX_REPLY_BYTES) return { kind: "other", reason: "too_large" };
  let text: string;
  let json: unknown;
  try {
    text = decoder.decode(bytes);
    json = JSON.parse(text);
  } catch {
    return { kind: "other", reason: "not_json" };
  }
  if (typeof json !== "object" || json === null || Array.isArray(json)) return { kind: "other", reason: "not_object" };
  const reply = json as Record<string, unknown>;
  if (reply.airkeys !== 1 || reply.type !== "passkey-signed") return { kind: "other", reason: "not_a_passkey_reply" };
  if (reply.id !== p.id.slice(2)) return { kind: "other", reason: "other_id" };

  // From here on the file is the reply to this request: a fault is answered, not skipped.
  const bad = (reason: string): ReplyCheck => ({ kind: "bad", reason });
  if (findDuplicateKey(text) !== null) return bad("duplicate_key");
  const fields = ["airkeys", "type", "id", "credentialId", "authenticatorData", "signature", ...(p.method === "create" ? ["alg", "publicKey"] : [])];
  for (const key of Object.keys(reply)) {
    if (!fields.includes(key)) return bad(`unknown_field:${key}`);
  }
  for (const key of fields) {
    if (!Object.hasOwn(reply, key)) return bad(`missing_field:${key}`);
  }
  const bytesOf = (key: string, min: number, max: number): Uint8Array | string => {
    const value = readPlainHex(reply[key]);
    if (value === null) return `bad_hex:${key}`;
    if (value.length < min || value.length > max) return `bad_length:${key}`;
    return value;
  };
  const credentialId = bytesOf("credentialId", 1, MAX_CREDENTIAL_ID_BYTES);
  if (typeof credentialId === "string") return bad(credentialId);
  const authenticatorData = bytesOf("authenticatorData", MIN_AUTH_DATA_BYTES, MAX_FIELD_BYTES);
  if (typeof authenticatorData === "string") return bad(authenticatorData);
  const signature = bytesOf("signature", 1, MAX_FIELD_BYTES);
  if (typeof signature === "string") return bad(signature);

  if (p.method === "get") {
    // As a browser does with allowCredentials: an assertion by a credential not asked for is not returned.
    if (offer.credentials !== undefined && !offer.credentials.includes(plainHex(credentialId))) return bad("credential_not_allowed");
    return { kind: "reply", reply: { credentialId, authenticatorData, signature } };
  }
  const alg = reply.alg;
  if (typeof alg !== "number" || !Number.isInteger(alg) || alg < -(2 ** 31) || alg > 2 ** 31 - 1) return bad("bad_alg");
  if (!(p.algs ?? [-7]).includes(alg)) return bad("alg_not_offered");
  const publicKey = bytesOf("publicKey", 1, MAX_FIELD_BYTES);
  if (typeof publicKey === "string") return bad(publicKey);
  // As a browser does with excludeCredentials: a passkey the requester already has is not made again.
  if ((p.exclude ?? []).includes(bytesToHex(credentialId))) return bad("excluded_credential");
  return { kind: "reply", reply: { credentialId, authenticatorData, signature, alg, publicKey } };
}

// ---- the answer ----

/**
 * The attestationObject of a `create`: format `packed`, self attestation (no x5c), the reply's
 * `alg` and signature (WebAuthn L3 §8.2). CBOR, canonical:
 *   {"fmt": "packed", "attStmt": {"alg": alg, "sig": signature}, "authData": authenticatorData}
 */
export function packedAttestation(authenticatorData: Uint8Array, alg: number, signature: Uint8Array): Uint8Array {
  const attStmt = new Map<string, CborValue>([
    ["alg", alg],
    ["sig", signature],
  ]);
  return encodeCbor(
    new Map<string, CborValue>([
      ["fmt", "packed"],
      ["attStmt", attStmt],
      ["authData", authenticatorData],
    ]),
  );
}

/** The answer of SPEC §6 for AirKeys' reply. `client` is the clientDataJSON the page built. */
export function airkeysAnswer(p: Prepared, signer: Signer, client: Uint8Array, reply: AirKeysReply): object {
  if (p.method === "get") {
    const result: GetResult = {
      challenge: p.challenge,
      credentialId: reply.credentialId,
      authenticatorData: reply.authenticatorData,
      clientDataJSON: client,
      signature: reply.signature,
      // AirKeys stores no user handle (AirKeys PROTOCOL §9.8).
      userHandle: null,
      attachment: "cross-platform",
    };
    return getAnswer(p, signer, result);
  }
  if (reply.alg === undefined || reply.publicKey === undefined) {
    throw new TypeError("a create reply has alg and publicKey");
  }
  const result: CreateResult = {
    id: reply.credentialId,
    alg: reply.alg,
    publicKey: reply.publicKey,
    attestationObject: packedAttestation(reply.authenticatorData, reply.alg, reply.signature),
    clientDataJSON: client,
    // No WebAuthn transport names a camera; an empty list means "unknown", which is true.
    transports: [],
    attachment: "cross-platform",
    // An AirKeys passkey is found by its nickname, without a credential id (AirKeys PROTOCOL §9.8).
    discoverable: true,
  };
  return createAnswer(p, signer, result);
}

/** The first 8 hex digits of clientDataHash, which the person compares with the phone. */
export function hashDigits(clientDataHash: Uint8Array): string {
  return plainHex(clientDataHash.slice(0, 4));
}

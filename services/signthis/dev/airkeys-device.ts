// DEV ONLY — not part of the signing page or dist/. The phone's side of AirKeys PROTOCOL §9.2–§9.5,
// as pure functions, for the simulator page (airkeys-sim.ts), the tests and the browser runs. AirKeys'
// document is the authority: where this simulator differs from it, the simulator is wrong.
//
//   readMessage(bytes)                  airkeys-passkey.json, read strictly
//   whatToAsk(message)                  confirm only, type the nickname, or type it twice
//   respond(message, seed, typed…)      airkeys-passkey-signed.json: authenticatorData, signature, …

import { concatBytes, findDuplicateKey, sha256, utf8Encode } from "../src/core/index.ts";
import { plainHex, readPlainHex } from "../src/page/airkeys.ts";
import { type CborValue, encodeCbor } from "../src/page/cbor.ts";
import { ES256, foldTyped, isNickname, type Passkey, passkeyFromCredentialId, passkeyFromNickname, passkeyKey } from "./airkeys-keys.ts";
import { sign, spki, toBytes } from "./p256.ts";

export const MESSAGE_FILE = "airkeys-passkey.json";
export const REPLY_FILE = "airkeys-passkey-signed.json";

/** COSE algorithms this AirKeys implements (v1: ES256 only). */
export const SUPPORTED_ALGS = [-7];

export interface Message {
  id: string;
  method: "create" | "get";
  rpId: string;
  clientDataHash: Uint8Array;
  /** get: hex ids, absent = any passkey. */
  credentials?: string[];
  /** create. */
  name?: string;
  algs?: number[];
}

export class AirKeysError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = "AirKeysError";
  }
}

const fail = (reason: string): never => {
  throw new AirKeysError(reason);
};

/** AirKeys PROTOCOL §9.2, page → AirKeys: `"airkeys": 1`, lowercase hex without 0x, unknown fields rejected. */
export function readMessage(bytes: Uint8Array): Message {
  let text = "";
  let json: unknown;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    json = JSON.parse(text);
  } catch {
    fail("not_json");
  }
  if (typeof json !== "object" || json === null || Array.isArray(json)) fail("not_object");
  if (findDuplicateKey(text) !== null) fail("duplicate_key");
  const m = json as Record<string, unknown>;
  if (m.airkeys !== 1) fail("bad_version");
  if (m.type !== "passkey") fail("bad_type");
  const method = m.method;
  if (method !== "create" && method !== "get") fail("bad_method");
  const allowed = ["airkeys", "type", "id", "method", "rpId", "clientDataHash", ...(method === "get" ? ["credentials"] : ["name", "algs"])];
  for (const key of Object.keys(m)) if (!allowed.includes(key)) fail(`unknown_field:${key}`);
  if (typeof m.id !== "string" || readPlainHex(m.id) === null || m.id.length === 0) fail("bad_id");
  // AirKeys PROTOCOL §9.5: a lowercase domain name, not an IP address.
  if (typeof m.rpId !== "string" || !/^(?=.{1,253}$)[a-z0-9-]+(\.[a-z0-9-]+)*$/.test(m.rpId) || /^[0-9.]+$/.test(m.rpId)) fail("bad_rp_id");
  const hash = readPlainHex(m.clientDataHash);
  if (hash === null || hash.length !== 32) fail("bad_client_data_hash");
  const message: Message = { id: m.id as string, method: method as "create" | "get", rpId: m.rpId as string, clientDataHash: hash! };
  if (method === "get") {
    if (Object.hasOwn(m, "credentials")) {
      const list = m.credentials;
      // AirKeys PROTOCOL §9.2, §9.5: 1–16 ids, each exactly 18 bytes, none repeated.
      if (!Array.isArray(list) || list.length < 1 || list.length > 16 || !list.every((id) => readPlainHex(id)?.length === 18)) fail("bad_credentials");
      if (new Set(list as string[]).size !== (list as string[]).length) fail("repeated_credential");
      message.credentials = [...(list as string[])];
    }
  } else {
    if (typeof m.name !== "string" || utf8Encode(m.name).length < 1 || utf8Encode(m.name).length > 64) fail("bad_name");
    const algs = m.algs;
    if (!Array.isArray(algs) || algs.length < 1 || algs.length > 16 || !algs.every((a) => Number.isInteger(a))) fail("bad_algs");
    message.name = m.name as string;
    message.algs = [...(algs as number[])];
  }
  return message;
}

export type Ask =
  /** One credential id named: the key comes from it; the person only confirms. */
  | { kind: "confirm"; passkey: Passkey }
  /** No id, or several: the person types the nickname. */
  | { kind: "nickname" }
  /** create: the nickname twice. `suggested` is the request's name, raw; it may not be a nickname. */
  | { kind: "nickname-twice"; suggested: string }
  /** AirKeys cannot answer (no supported algorithm, no id of its form). */
  | { kind: "cannot"; reason: string };

export function whatToAsk(m: Message): Ask {
  if (m.method === "create") {
    if (!m.algs!.some((a) => SUPPORTED_ALGS.includes(a))) return { kind: "cannot", reason: "no_supported_alg" };
    return { kind: "nickname-twice", suggested: m.name! };
  }
  if (m.credentials === undefined) return { kind: "nickname" };
  const own = m.credentials.map((id) => passkeyFromCredentialId(readPlainHex(id)!)).filter((pk) => pk !== null);
  if (own.length === 0) return { kind: "cannot", reason: "no_airkeys_credential" };
  return own.length === 1 && m.credentials.length === 1 ? { kind: "confirm", passkey: own[0]! } : { kind: "nickname" };
}

/** What the phone shows for the person to compare with the page (AirKeys PROTOCOL §9.4). */
export function compareLine(m: Message, pk: Passkey): string {
  return `${m.rpId} · ${pk.mark} · ${plainHex(m.clientDataHash.slice(0, 4))}`;
}

/**
 * What the phone says about the requester's suggested name (create), to inform the person only:
 *   "same":     the suggestion, with A–Z folded to a–z, is the typed nickname;
 *   "differs":  it folds to a valid nickname, another one (`nickname` is that one);
 *   "unusable": it is not a nickname even folded (a space, an accent, too long, …).
 */
export type SuggestionNote = { kind: "same" } | { kind: "differs"; nickname: string } | { kind: "unusable" };

export function suggestionNote(suggested: string, typed: string): SuggestionNote {
  const folded = foldTyped(suggested);
  if (!isNickname(folded)) return { kind: "unusable" };
  return folded === typed ? { kind: "same" } : { kind: "differs", nickname: folded };
}

/**
 * Which passkey answers, from the message and what the person typed (after the input field's
 * folding, if any). Throws AirKeysError. Nothing is normalised here: a text that is not a
 * nickname is refused.
 */
export function choosePasskey(m: Message, typed?: string, typedAgain?: string): Passkey {
  const ask = whatToAsk(m);
  if (ask.kind === "cannot") fail(ask.reason);
  if (ask.kind === "confirm") return ask.passkey;
  const nickname = typed ?? "";
  if (!isNickname(nickname)) fail("not_a_nickname");
  if (ask.kind === "nickname-twice" && typedAgain !== nickname) fail("nicknames_differ");
  const pk = passkeyFromNickname(nickname, ES256);
  if (m.method === "get" && m.credentials !== undefined && !m.credentials.includes(plainHex(pk.credentialId))) fail("not_a_named_passkey");
  return pk;
}

/** COSE_Key of an ES256 public key (RFC 9053): kty EC2, alg -7, crv P-256, x, y. */
export function coseKey(x: Uint8Array, y: Uint8Array): Uint8Array {
  return encodeCbor(
    new Map<number, CborValue>([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, x],
      [-3, y],
    ]),
  );
}

/** AirKeys' AAGUID, 64f0777a-f0b6-4091-890c-dfa2058e27b6 (AirKeys PROTOCOL §9.3). */
const AAGUID = Uint8Array.of(0x64, 0xf0, 0x77, 0x7a, 0xf0, 0xb6, 0x40, 0x91, 0x89, 0x0c, 0xdf, 0xa2, 0x05, 0x8e, 0x27, 0xb6);

/**
 * AirKeys PROTOCOL §9.3. Flags: `get` 1d (user present, user verified, backup eligible, backed up),
 * `create` 5d (the same, and attested credential data).
 */
export function authenticatorData(rpId: string, create: { credentialId: Uint8Array; coseKey: Uint8Array } | null): Uint8Array {
  const head = concatBytes([sha256(utf8Encode(rpId)), Uint8Array.of(create === null ? 0x1d : 0x5d, 0, 0, 0, 0)]);
  if (create === null) return head;
  const length = create.credentialId.length;
  return concatBytes([head, AAGUID, Uint8Array.of(length >> 8, length & 0xff), create.credentialId, create.coseKey]);
}

export interface Response {
  passkey: Passkey;
  privateKey: bigint;
  /** The reply object, in the member order of AirKeys PROTOCOL §9.3. */
  reply: Record<string, unknown>;
  bytes: Uint8Array;
}

/** AirKeys PROTOCOL §9.1, §9.3: the key, authenticatorData, the signature, the reply. */
export async function respond(m: Message, seed: Uint8Array, typed?: string, typedAgain?: string): Promise<Response> {
  const pk = choosePasskey(m, typed, typedAgain);
  const { privateKey, publicKey } = await passkeyKey(seed, pk);
  const create = m.method === "create" ? { credentialId: pk.credentialId, coseKey: coseKey(toBytes(publicKey.x), toBytes(publicKey.y)) } : null;
  const authData = authenticatorData(m.rpId, create);
  const signature = sign(privateKey, concatBytes([authData, m.clientDataHash]));
  const reply: Record<string, unknown> = { airkeys: 1, type: "passkey-signed", id: m.id, credentialId: plainHex(pk.credentialId) };
  if (create !== null) {
    reply.alg = pk.alg;
    reply.publicKey = plainHex(spki(publicKey));
  }
  reply.authenticatorData = plainHex(authData);
  reply.signature = plainHex(signature);
  return { passkey: pk, privateKey, reply, bytes: utf8Encode(JSON.stringify(reply)) };
}

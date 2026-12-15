// The request of SPEC §1–§3 and the answer of SPEC §6. Pure and synchronous: no DOM, no WebAuthn.
//
// prepare() turns the bytes of a request into what the page shows and what it passes to WebAuthn,
// or throws RequestError. createAnswer / getAnswer / errorAnswer build the answer of SPEC §6 from
// what WebAuthn returned. All hex strings are lowercase with a 0x prefix.
//
// Checks run in this order, so a request with several faults reports the first:
//   1. size            malformed too_large                      (no requestHash: the bytes are not hashed)
//   2. UTF-8 and JSON  malformed bad_utf8 / bad_json / duplicate_key / not_object
//   3. envelope        malformed (bad id, unknown or missing field, wrong JSON type)  — from here on `id` is known
//   4. version, method unsupported unknown_version / unknown_method
//   5. rpId            wrong_rp no_rp_id / rp_id_differs
//   6. params          malformed (unknown or missing field, a value of the wrong shape, a limit)
//   7. recipe          analyse(): malformed / unsupported / refused, code and reason unchanged
//   8. expect          mismatch length_differs / bytes_differ

import { analyse } from "./analyse.ts";
import { bytesEqual, bytesToHex, concatBytes, hexToBytes, isHex, utf8Encode } from "./bytes.ts";
import { malformed, RecipeError, unsupported } from "./errors.ts";
import { findDuplicateKey } from "./json-keys.ts";
import { sha256 } from "./sha256.ts";
import { checkFields, hasOwn, isPlainObject, type JsonObject } from "./shape.ts";
import { showName, showText, utf8Decode } from "./text.ts";
import type { RecipeView } from "./view-types.ts";

// ---- limits ----

/** SPEC §1: a request is at most 1 MiB. */
export const MAX_REQUEST_BYTES = 1024 * 1024;
/** SPEC §2: `name` is 1 to 64 bytes of UTF-8. */
export const MAX_NAME_BYTES = 64;
export const MAX_ALGS = 16;
export const MAX_EXCLUDE = 64;
/** SPEC §3: up to 16 credentials. */
export const MAX_CREDENTIALS = 16;
export const MAX_CLAIMS = 32;
/** SPEC §2: user.id is at most 64 bytes (the WebAuthn limit). */
export const MAX_USER_ID_BYTES = 64;

/** SPEC §1: 16 random bytes. */
const ID_PATTERN = /^0x[0-9a-f]{32}$/;

const HINTS = ["client-device", "hybrid", "security-key", "airkeys"] as const;
const ATTACHMENTS = ["platform", "cross-platform"] as const;

// WebIDL `long`: a COSE algorithm number outside it would be changed by the browser, not passed unchanged.
const MIN_ALG = -(2 ** 31);
const MAX_ALG = 2 ** 31 - 1;

// ---- types ----

export type Method = "create" | "get";

export type Hint = (typeof HINTS)[number];
export type Attachment = (typeof ATTACHMENTS)[number];

/** Where to look first (SPEC §2). `attachment` only for create. */
export interface Route {
  hints?: Hint[];
  attachment?: Attachment;
}

export interface CredentialRef {
  /** Credential id, hex. */
  id: string;
  transports?: string[];
}

/** A request that passed every check: what the page shows and signs. */
export interface Prepared {
  /** Request id, hex. */
  id: string;
  method: Method;
  /** SHA-256 of the request bytes exactly as received, hex. */
  requestHash: string;
  /** The rpId to sign for: the page's, or the one the request named and the page accepted (PageRpId). */
  rpId: string;
  /** The challenge the page built; already equal to `expect`. */
  challenge: Uint8Array;
  /** From analyse(). */
  view: RecipeView;
  /** The request's `claims` in the order JSON.parse gives them, invisible characters as code points. */
  claims: { key: string; display: string }[];
  route: Route;
  // create only:
  /** Raw, as passed to WebAuthn. */
  name?: string;
  /** For display: invisible characters (line feeds too) as code points. */
  nameDisplay?: string;
  /** COSE algorithm numbers, default [-7]. */
  algs?: number[];
  /** Credential ids, hex; [] when absent. */
  exclude?: string[];
  // get only:
  /** Absent: discoverable (the person picks one). */
  credentials?: CredentialRef[];
}

export type RequestErrorCode = "malformed" | "unsupported" | "refused" | "mismatch" | "wrong_rp";

/** What identifies a request in an answer, when it could be read. */
export interface RequestRef {
  id?: string;
  requestHash?: string;
}

/** Thrown by prepare(); `id`/`requestHash` are present when they could be read. */
export class RequestError extends Error {
  readonly code: RequestErrorCode;
  readonly reason: string;
  // `declare`: no class field is emitted, so a ref that could not be read is absent, not undefined.
  declare readonly id?: string;
  declare readonly requestHash?: string;

  constructor(code: RequestErrorCode, reason: string, ref: RequestRef = {}, message = `${code}: ${reason}`) {
    super(message);
    this.name = "RequestError";
    this.code = code;
    this.reason = reason;
    if (ref.id !== undefined) {
      this.id = ref.id;
    }
    if (ref.requestHash !== undefined) {
      this.requestHash = ref.requestHash;
    }
  }
}

// ---- prepare ----

/**
 * The rpId the page signs for, as prepare() takes it:
 *   - one rpId ("" when none is configured → wrong_rp / no_rp_id). A request that names another is
 *     wrong_rp / rp_id_differs. The Chrome extension: its setting (DEPLOY.md §2).
 *   - a rule, given the rpId the request names (undefined when it names none), that returns the
 *     rpId to sign for, or null to refuse it (wrong_rp / rp_id_differs). The web: the host name, or
 *     a domain the host is under (DEPLOY.md §2). It runs at step 5, after the envelope is read and
 *     before the params, so a request's first fault is reported as for one rpId.
 */
export type PageRpId = string | ((named: string | undefined) => string | null);

/**
 * Parses, validates, analyses and compares with `expect`. `pageRpId` is the rpId this page signs
 * for (PageRpId). Throws RequestError, nothing else for any request bytes.
 */
export function prepare(requestBytes: Uint8Array, pageRpId: PageRpId): Prepared {
  // Filled in as soon as each is known, so every later error carries it.
  const ref: RequestRef = {};
  try {
    return prepareRequest(requestBytes, pageRpId, ref);
  } catch (error) {
    // Shape errors here and every error of analyse() are RecipeErrors: same code, same reason.
    if (error instanceof RecipeError) {
      throw new RequestError(error.code, error.reason, ref, error.message);
    }
    throw error;
  }
}

function prepareRequest(requestBytes: Uint8Array, pageRpId: PageRpId, ref: RequestRef): Prepared {
  // 1. Size.
  if (requestBytes.length > MAX_REQUEST_BYTES) {
    throw malformed("too_large");
  }
  const requestHash = bytesToHex(sha256(requestBytes));
  ref.requestHash = requestHash;

  // 2. UTF-8 and JSON.
  const request = parseJson(requestBytes);

  // 3. Envelope.
  if (!isPlainObject(request)) {
    throw malformed("not_object");
  }
  const id = readId(request);
  ref.id = id;
  // The version is read before the other fields, so that a later version with
  // fields this one does not know is answered "unsupported", not "malformed".
  if (typeof request.v !== "number") {
    throw malformed("bad_version");
  }
  if (request.v !== 1) {
    throw unsupported("unknown_version", String(request.v));
  }
  checkFields(request, ["v", "id", "method", "params"], ["rpId", "claims"]);
  if (typeof request.method !== "string") {
    throw malformed("bad_method");
  }
  if (hasOwn(request, "rpId") && typeof request.rpId !== "string") {
    throw malformed("bad_rp_id");
  }
  if (!isPlainObject(request.params)) {
    throw malformed("bad_params");
  }
  const claims = hasOwn(request, "claims") ? readClaims(request.claims) : [];

  // 4. Method.
  const method = request.method;
  if (method !== "create" && method !== "get") {
    throw unsupported("unknown_method", method);
  }

  // 5. rpId.
  if (pageRpId === "") {
    throw new RequestError("wrong_rp", "no_rp_id", ref);
  }
  const named = hasOwn(request, "rpId") ? (request.rpId as string) : undefined;
  const rpId = typeof pageRpId === "string" ? (named === undefined || named === pageRpId ? pageRpId : null) : pageRpId(named);
  if (rpId === null) {
    throw new RequestError("wrong_rp", "rp_id_differs", ref);
  }

  // 6. Params.
  const params = request.params;
  const specific = method === "create" ? readCreateParams(params) : readGetParams(params);
  const expected = readExpect(params.expect);

  // 7. Recipe.
  const { challenge, view } = analyse(params.challenge);

  // 8. Compare with expect. The reason never carries the challenge the page built.
  if (!bytesEqual(challenge, expected)) {
    const reason = challenge.length !== expected.length ? "length_differs" : "bytes_differ";
    throw new RequestError("mismatch", reason, ref);
  }

  return {
    id,
    method,
    requestHash,
    rpId,
    challenge,
    view,
    claims,
    route: specific.route,
    ...specific.fields,
  };
}

/** Strict UTF-8, then JSON with no duplicate key. */
function parseJson(bytes: Uint8Array): unknown {
  const text = utf8Decode(bytes);
  if (text === null) {
    throw malformed("bad_utf8");
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw malformed("bad_json");
  }
  const duplicate = findDuplicateKey(text);
  if (duplicate !== null) {
    throw malformed("duplicate_key", duplicate);
  }
  return parsed;
}

function readId(request: JsonObject): string {
  if (!hasOwn(request, "id")) {
    throw malformed("missing_field", "id");
  }
  const id = request.id;
  if (typeof id !== "string" || !ID_PATTERN.test(id)) {
    throw malformed("bad_id");
  }
  return id;
}

/** Flattens `claims` for display: strings as themselves, anything else as compact JSON. */
function readClaims(json: unknown): { key: string; display: string }[] {
  if (!isPlainObject(json)) {
    throw malformed("bad_claims");
  }
  const entries = Object.entries(json);
  if (entries.length > MAX_CLAIMS) {
    throw malformed("too_many_claims");
  }
  return entries.map(([key, value]) => ({
    key: showName(key),
    display: showText(typeof value === "string" ? value : JSON.stringify(value)),
  }));
}

/** `expect`: lowercase hex, at least one byte. */
function readExpect(json: unknown): Uint8Array {
  if (typeof json !== "string" || !isHex(json) || json.length < 4) {
    throw malformed("bad_expect");
  }
  return hexToBytes(json);
}

interface MethodParams {
  route: Route;
  fields: Pick<Prepared, "name" | "nameDisplay" | "algs" | "exclude" | "credentials">;
}

/** SPEC §2. */
function readCreateParams(params: JsonObject): MethodParams {
  checkFields(params, ["name", "challenge", "expect"], ["algs", "exclude", "route"]);
  const name = readName(params.name);
  return {
    route: hasOwn(params, "route") ? readRoute(params.route, true) : {},
    fields: {
      name,
      nameDisplay: showName(name),
      algs: hasOwn(params, "algs") ? readAlgs(params.algs) : [-7],
      exclude: hasOwn(params, "exclude") ? readExclude(params.exclude) : [],
    },
  };
}

/** SPEC §3. */
function readGetParams(params: JsonObject): MethodParams {
  checkFields(params, ["challenge", "expect"], ["credentials", "route"]);
  return {
    route: hasOwn(params, "route") ? readRoute(params.route, false) : {},
    fields: hasOwn(params, "credentials") ? { credentials: readCredentials(params.credentials) } : {},
  };
}

function readName(json: unknown): string {
  if (typeof json !== "string") {
    throw malformed("bad_name");
  }
  // utf8Encode rejects a lone surrogate (written as a \ud800 escape): malformed lone_surrogate.
  const length = utf8Encode(json).length;
  if (length < 1 || length > MAX_NAME_BYTES) {
    throw malformed("bad_name_length");
  }
  // user.id is name ‖ 0x00 ‖ uuid: a NUL in the name would make the split ambiguous.
  if (json.includes("\u0000")) {
    throw malformed("bad_name");
  }
  return json;
}

/** Non-empty, at most 16, distinct integers that fit a WebIDL long. */
function readAlgs(json: unknown): number[] {
  if (!Array.isArray(json) || json.length < 1 || json.length > MAX_ALGS) {
    throw malformed("bad_algs");
  }
  for (const alg of json) {
    if (typeof alg !== "number" || !Number.isInteger(alg) || alg < MIN_ALG || alg > MAX_ALG) {
      throw malformed("bad_alg");
    }
  }
  if (new Set(json).size !== json.length) {
    throw malformed("duplicate_alg");
  }
  return [...(json as number[])];
}

/** A credential id: lowercase hex, 1 to 1023 bytes (the WebAuthn limit). */
function readCredentialId(json: unknown): string {
  if (typeof json !== "string" || !isHex(json) || json.length < 4 || json.length > 2 + 2 * 1023) {
    throw malformed("bad_credential_id");
  }
  return json;
}

function readExclude(json: unknown): string[] {
  if (!Array.isArray(json) || json.length > MAX_EXCLUDE) {
    throw malformed("bad_exclude");
  }
  return json.map(readCredentialId);
}

function readCredentials(json: unknown): CredentialRef[] {
  if (!Array.isArray(json) || json.length < 1 || json.length > MAX_CREDENTIALS) {
    throw malformed("bad_credentials");
  }
  return json.map((entry: unknown) => {
    if (!isPlainObject(entry)) {
      throw malformed("bad_credential");
    }
    checkFields(entry, ["id"], ["transports"]);
    const credential: CredentialRef = { id: readCredentialId(entry.id) };
    if (hasOwn(entry, "transports")) {
      const transports = entry.transports;
      if (!Array.isArray(transports) || !transports.every((t) => typeof t === "string")) {
        throw malformed("bad_transports");
      }
      credential.transports = [...(transports as string[])];
    }
    return credential;
  });
}

/** SPEC §2: `{hints, attachment}`; for get (SPEC §3) without `attachment`. */
function readRoute(json: unknown, withAttachment: boolean): Route {
  if (!isPlainObject(json)) {
    throw malformed("bad_route");
  }
  checkFields(json, [], withAttachment ? ["hints", "attachment"] : ["hints"]);
  const route: Route = {};
  if (hasOwn(json, "hints")) {
    const hints = json.hints;
    if (!Array.isArray(hints) || !hints.every((h) => (HINTS as readonly unknown[]).includes(h))) {
      throw malformed("bad_hints");
    }
    route.hints = [...(hints as Hint[])];
  }
  if (hasOwn(json, "attachment")) {
    if (!(ATTACHMENTS as readonly unknown[]).includes(json.attachment)) {
      throw malformed("bad_attachment");
    }
    route.attachment = json.attachment as Attachment;
  }
  return route;
}

// ---- answer (SPEC §6) ----

/** The answer codes of SPEC §6. */
export const ANSWER_CODES = [
  "user_rejected",
  "mismatch",
  "refused",
  "malformed",
  "unsupported",
  "wrong_rp",
  "not_discoverable",
  "failed",
] as const;

export type AnswerCode = (typeof ANSWER_CODES)[number];

/** `version` is the page's version hash, hex. */
export interface Signer {
  version: string;
  rpId: string;
}

/** What the page collected from WebAuthn for create, raw bytes. */
export interface CreateResult {
  id: Uint8Array;
  alg: number;
  publicKey: Uint8Array | null;
  attestationObject: Uint8Array;
  clientDataJSON: Uint8Array;
  transports: string[];
  attachment: string | null;
  discoverable: boolean | null;
}

/** What the page collected from WebAuthn for get, raw bytes. */
export interface GetResult {
  challenge: Uint8Array;
  credentialId: Uint8Array;
  authenticatorData: Uint8Array;
  clientDataJSON: Uint8Array;
  signature: Uint8Array;
  userHandle: Uint8Array | null;
  attachment: string | null;
}

/** The fields every answer starts with. An id or requestHash that could not be read is null. */
function answerHead(ref: RequestRef, signer: Signer) {
  return {
    v: 1,
    id: ref.id ?? null,
    requestHash: ref.requestHash ?? null,
    signer: { version: signer.version, rpId: signer.rpId },
  };
}

/** "platform" or "cross-platform"; anything else is reported as null. */
function attachmentOrNull(attachment: string | null): Attachment | null {
  return (ATTACHMENTS as readonly (string | null)[]).includes(attachment) ? (attachment as Attachment) : null;
}

function hexOrNull(bytes: Uint8Array | null): string | null {
  return bytes === null ? null : bytesToHex(bytes);
}

/** The answer to a create request, exactly in the shape of SPEC §6. */
export function createAnswer(p: Prepared, signer: Signer, r: CreateResult): object {
  if (p.method !== "create") {
    throw new TypeError("createAnswer needs a create request");
  }
  return {
    ...answerHead(p, signer),
    result: {
      credential: {
        id: bytesToHex(r.id),
        alg: r.alg,
        publicKey: hexOrNull(r.publicKey),
        attestationObject: bytesToHex(r.attestationObject),
        clientDataJSON: bytesToHex(r.clientDataJSON),
        transports: [...r.transports],
        attachment: attachmentOrNull(r.attachment),
        discoverable: r.discoverable,
      },
    },
  };
}

/** The answer to a get request, exactly in the shape of SPEC §6. `r.challenge` must be the prepared challenge. */
export function getAnswer(p: Prepared, signer: Signer, r: GetResult): object {
  if (p.method !== "get") {
    throw new TypeError("getAnswer needs a get request");
  }
  if (!bytesEqual(r.challenge, p.challenge)) {
    throw new Error("the challenge signed is not the challenge the page built");
  }
  return {
    ...answerHead(p, signer),
    result: {
      challenge: bytesToHex(r.challenge),
      assertion: {
        credentialId: bytesToHex(r.credentialId),
        authenticatorData: bytesToHex(r.authenticatorData),
        clientDataJSON: bytesToHex(r.clientDataJSON),
        signature: bytesToHex(r.signature),
        userHandle: hexOrNull(r.userHandle),
        attachment: attachmentOrNull(r.attachment),
      },
    },
  };
}

/** A failure answer (SPEC §6). `code` must be one of ANSWER_CODES. */
export function errorAnswer(ref: RequestRef, signer: Signer, code: string, reason: string): object {
  if (!(ANSWER_CODES as readonly string[]).includes(code)) {
    throw new TypeError(`not an answer code: ${code}`);
  }
  return { ...answerHead(ref, signer), error: { code, reason } };
}

/** Canonical bytes of an answer for a channel: UTF-8 of JSON.stringify(answer). */
export function encodeAnswer(answer: object): Uint8Array {
  // JSON.stringify escapes lone surrogates, so its output always has a UTF-8 encoding.
  return utf8Encode(JSON.stringify(answer));
}

// ---- user.id (SPEC §2) ----

/** A version 4 UUID string (RFC 9562) from 16 random bytes: version and variant bits set. */
function uuidV4(random16: Uint8Array): string {
  const bytes = random16.slice();
  bytes[6] = (bytes[6]! & 0x0f) | 0x40;
  bytes[8] = (bytes[8]! & 0x3f) | 0x80;
  const hex = bytesToHex(bytes).slice(2);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/**
 * user.id for create (SPEC §2): UTF8(name) ‖ 0x00 ‖ UTF8(uuid-v4 string), or the 16 random bytes
 * themselves if that exceeds 64 bytes (a name over 27 bytes). `random16` is supplied by the
 * caller: the core has no randomness.
 */
export function userId(name: string, random16: Uint8Array): Uint8Array {
  if (random16.length !== 16) {
    throw new RangeError("userId needs exactly 16 random bytes");
  }
  const id = concatBytes([utf8Encode(name), Uint8Array.of(0), utf8Encode(uuidV4(random16))]);
  return id.length <= MAX_USER_ID_BYTES ? id : random16.slice();
}

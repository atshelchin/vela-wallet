// The WebAuthn ceremony of SPEC §2 (create) and §3 (get), and the mapping of its outcome to the
// answer of SPEC §6. The page returns the authenticator's output unchanged and verifies nothing.
//
// Option building, result mapping and error classification are pure functions of plain data, so
// they are tested without a browser. runCeremony takes the credentials container as a parameter.

import {
  type CreateResult,
  createAnswer,
  errorAnswer,
  type GetResult,
  getAnswer,
  hexToBytes,
  type Prepared,
  type Route,
  type Signer,
  userId,
} from "../core/index.ts";

/** How long the browser prompt may stay open before the page answers user_rejected / timeout. */
export const CEREMONY_TIMEOUT_MS = 5 * 60 * 1000;

/** SPEC §2: P-256 when the request names no algorithm. */
const DEFAULT_ALGS = [-7];

// The option dictionaries, written out so that every member the page sets is visible here.
// (`hints` is WebAuthn Level 3 and not yet in every TypeScript DOM library.)

export interface CredentialDescriptor {
  type: "public-key";
  id: Uint8Array;
  transports?: string[];
}

export interface CreationOptions {
  rp: { id: string; name: string };
  user: { id: Uint8Array; name: string; displayName: string };
  challenge: Uint8Array;
  pubKeyCredParams: { type: "public-key"; alg: number }[];
  timeout: number;
  excludeCredentials: CredentialDescriptor[];
  authenticatorSelection: {
    residentKey: "required";
    requireResidentKey: true;
    userVerification: "required";
    authenticatorAttachment?: "platform" | "cross-platform";
  };
  attestation: "direct";
  extensions: { credProps: true };
  hints?: string[];
}

export interface RequestOptions {
  rpId: string;
  challenge: Uint8Array;
  timeout: number;
  userVerification: "required";
  allowCredentials?: CredentialDescriptor[];
  hints?: string[];
}

/**
 * The route's hints as the browser knows them. "airkeys" is a SignThis hint (CHANNELS.md §3.2) the
 * browser does not know; it is left out for now. Returns undefined when nothing is left.
 */
export function browserHints(route: Route): string[] | undefined {
  const hints = (route.hints ?? []).filter((hint) => hint !== "airkeys");
  return hints.length === 0 ? undefined : hints;
}

/** SPEC §2. `random16` makes user.id unique (userId in the core). */
export function creationOptions(p: Prepared, random16: Uint8Array): CreationOptions {
  if (p.method !== "create" || p.name === undefined) {
    throw new TypeError("creationOptions needs a create request");
  }
  const options: CreationOptions = {
    rp: { id: p.rpId, name: p.rpId },
    user: { id: userId(p.name, random16), name: p.name, displayName: p.name },
    challenge: p.challenge,
    pubKeyCredParams: (p.algs ?? DEFAULT_ALGS).map((alg) => ({ type: "public-key", alg })),
    timeout: CEREMONY_TIMEOUT_MS,
    excludeCredentials: (p.exclude ?? []).map((id) => ({ type: "public-key", id: hexToBytes(id) })),
    authenticatorSelection: { residentKey: "required", requireResidentKey: true, userVerification: "required" },
    attestation: "direct",
    extensions: { credProps: true },
  };
  if (p.route.attachment !== undefined) {
    options.authenticatorSelection.authenticatorAttachment = p.route.attachment;
  }
  const hints = browserHints(p.route);
  if (hints !== undefined) {
    options.hints = hints;
  }
  return options;
}

/** SPEC §3. No `credentials`: no allowCredentials, so the person picks a discoverable passkey. */
export function requestOptions(p: Prepared): RequestOptions {
  if (p.method !== "get") {
    throw new TypeError("requestOptions needs a get request");
  }
  const options: RequestOptions = {
    rpId: p.rpId,
    challenge: p.challenge,
    timeout: CEREMONY_TIMEOUT_MS,
    userVerification: "required",
  };
  if (p.credentials !== undefined) {
    options.allowCredentials = p.credentials.map((c) => {
      const descriptor: CredentialDescriptor = { type: "public-key", id: hexToBytes(c.id) };
      if (c.transports !== undefined) {
        descriptor.transports = [...c.transports];
      }
      return descriptor;
    });
  }
  const hints = browserHints(p.route);
  if (hints !== undefined) {
    options.hints = hints;
  }
  return options;
}

// ---- results ----

/** The parts of a PublicKeyCredential from create() the page reads. */
export interface AttestationCredential {
  rawId: ArrayBuffer;
  authenticatorAttachment?: string | null;
  response: {
    clientDataJSON: ArrayBuffer;
    attestationObject: ArrayBuffer;
    getTransports?: () => string[];
    getPublicKey?: () => ArrayBuffer | null;
    getPublicKeyAlgorithm?: () => number;
  };
  getClientExtensionResults(): { credProps?: { rk?: boolean } };
}

/** The parts of a PublicKeyCredential from get() the page reads. */
export interface AssertionCredential {
  rawId: ArrayBuffer;
  authenticatorAttachment?: string | null;
  response: {
    clientDataJSON: ArrayBuffer;
    authenticatorData: ArrayBuffer;
    signature: ArrayBuffer;
    userHandle: ArrayBuffer | null;
  };
}

function bytes(buffer: ArrayBuffer): Uint8Array {
  return new Uint8Array(buffer.slice(0));
}

/** What create() returned, as raw bytes. Throws when the browser cannot report the algorithm. */
export function toCreateResult(credential: AttestationCredential): CreateResult {
  const response = credential.response;
  if (typeof response.getPublicKeyAlgorithm !== "function") {
    throw new UnsupportedBrowser("no_getPublicKeyAlgorithm");
  }
  // getPublicKey() is null when the browser cannot export the algorithm as SubjectPublicKeyInfo.
  const publicKey = typeof response.getPublicKey === "function" ? response.getPublicKey() : null;
  const rk = credential.getClientExtensionResults().credProps?.rk;
  return {
    id: bytes(credential.rawId),
    alg: response.getPublicKeyAlgorithm(),
    publicKey: publicKey === null ? null : bytes(publicKey),
    attestationObject: bytes(response.attestationObject),
    clientDataJSON: bytes(response.clientDataJSON),
    transports: typeof response.getTransports === "function" ? [...response.getTransports()] : [],
    attachment: credential.authenticatorAttachment ?? null,
    discoverable: typeof rk === "boolean" ? rk : null,
  };
}

/** What get() returned, as raw bytes, with the challenge the page asked it to sign. */
export function toGetResult(credential: AssertionCredential, challenge: Uint8Array): GetResult {
  const response = credential.response;
  return {
    challenge,
    credentialId: bytes(credential.rawId),
    authenticatorData: bytes(response.authenticatorData),
    clientDataJSON: bytes(response.clientDataJSON),
    signature: bytes(response.signature),
    userHandle: response.userHandle === null ? null : bytes(response.userHandle),
    attachment: credential.authenticatorAttachment ?? null,
  };
}

// ---- errors ----

/** The browser lacks a WebAuthn feature the page needs. */
export class UnsupportedBrowser extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = "UnsupportedBrowser";
  }
}

export interface Failure {
  code: "user_rejected" | "unsupported" | "failed";
  reason: string;
}

/**
 * SPEC §6 for an exception from navigator.credentials. `timedOut` is true when the page's own
 * timer aborted the ceremony: browsers report a timeout and a cancel with the same
 * NotAllowedError, so only the page's timer can tell them apart.
 */
export function classifyError(error: unknown, timedOut: boolean): Failure {
  if (timedOut) {
    return { code: "user_rejected", reason: "timeout" };
  }
  if (error instanceof UnsupportedBrowser) {
    return { code: "unsupported", reason: error.reason };
  }
  const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "Error";
  const message = typeof error === "object" && error !== null && "message" in error ? String(error.message) : String(error);
  const text = message === "" ? name : `${name}: ${message}`;
  switch (name) {
    case "NotAllowedError":
    case "AbortError":
      return { code: "user_rejected", reason: "cancelled" };
    case "NotSupportedError":
      // e.g. none of the offered algorithms is available.
      return { code: "unsupported", reason: text };
    default:
      return { code: "failed", reason: text };
  }
}

// ---- the ceremony ----

/** The parts of navigator.credentials the page uses. */
export interface CredentialsLike {
  create(options: { publicKey: unknown; signal?: AbortSignal }): Promise<unknown>;
  get(options: { publicKey: unknown; signal?: AbortSignal }): Promise<unknown>;
}

export interface CeremonyEnv {
  /** navigator.credentials, or null when the browser has no WebAuthn. */
  credentials: CredentialsLike | null;
  /** 16 bytes from crypto.getRandomValues. */
  random16(): Uint8Array;
  /** setTimeout; returns a function that cancels it. */
  timer(fn: () => void, ms: number): () => void;
}

/** Runs the ceremony for a prepared request and returns the answer object of SPEC §6. Never throws. */
export async function runCeremony(p: Prepared, signer: Signer, env: CeremonyEnv): Promise<object> {
  if (env.credentials === null) {
    return errorAnswer(p, signer, "unsupported", "no_webauthn");
  }
  const abort = new AbortController();
  let timedOut = false;
  const cancelTimer = env.timer(() => {
    timedOut = true;
    abort.abort();
  }, CEREMONY_TIMEOUT_MS);
  try {
    if (p.method === "create") {
      const publicKey = creationOptions(p, env.random16());
      const credential = (await env.credentials.create({ publicKey, signal: abort.signal })) as AttestationCredential | null;
      if (credential === null) {
        return errorAnswer(p, signer, "failed", "no_credential");
      }
      const result = toCreateResult(credential);
      if (result.discoverable === false) {
        return errorAnswer(p, signer, "not_discoverable", "credprops_rk_false");
      }
      return createAnswer(p, signer, result);
    }
    const publicKey = requestOptions(p);
    const credential = (await env.credentials.get({ publicKey, signal: abort.signal })) as AssertionCredential | null;
    if (credential === null) {
      return errorAnswer(p, signer, "failed", "no_credential");
    }
    return getAnswer(p, signer, toGetResult(credential, p.challenge));
  } catch (error) {
    const failure = classifyError(error, timedOut);
    return errorAnswer(p, signer, failure.code, failure.reason);
  } finally {
    cancelTimer();
  }
}

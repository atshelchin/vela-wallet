// DEV ONLY — not part of the signing page or dist/. The AirKeys key (AirKeys PROTOCOL §9.1), computed:
//
//   recovery phrase ──BIP-39──▶ seed ──SLIP-10 nist256p1──▶ m/65738275'/8075'/n'/a'/b'/c'/d' ──▶ P-256 key
//   nickname (1–32 of a–z 0–9) ──▶ h = SHA-256 of its ASCII bytes ──▶ a b c d (first four 32-bit words, top bit cleared)
//   credential id = n (2 bytes) ‖ h[0 … 16)        mark = h[0 … 4) as hex
//
// HMAC-SHA512 and PBKDF2 come from WebCrypto (dev code may use it); P-256 is p256.ts.

import { concatBytes, sha256, utf8Encode } from "../src/core/index.ts";
import { compressed, multiply, N, type Point, toBigint, toBytes } from "./p256.ts";

/** AirKeys' own root "AIRK" (65 73 82 75) and "PK" (80 75), AirKeys PROTOCOL §9.1. */
export const ROOT_INDEX = 65738275;
export const PASSKEY_INDEX = 8075;
/** ES256 (COSE -7): n = 7. */
export const ES256 = 7;
const HARDENED = 0x80000000;

const subtle = globalThis.crypto.subtle;

async function hmacSha512(key: Uint8Array, data: Uint8Array): Promise<Uint8Array> {
  const k = await subtle.importKey("raw", key as Uint8Array<ArrayBuffer>, { name: "HMAC", hash: "SHA-512" }, false, ["sign"]);
  return new Uint8Array(await subtle.sign("HMAC", k, data as Uint8Array<ArrayBuffer>));
}

// ---- BIP-39 ----

/** The phrase as BIP-39 hashes it: words separated by one space, NFKD. (No word list or checksum check here.) */
export function normalisePhrase(phrase: string): string {
  return phrase.trim().split(/\s+/u).join(" ").normalize("NFKD");
}

/** BIP-39 seed: PBKDF2-HMAC-SHA512(NFKD(phrase), "mnemonic" ‖ NFKD(passphrase), 2048), 64 bytes. AirKeys uses no passphrase. */
export async function bip39Seed(phrase: string, passphrase = ""): Promise<Uint8Array> {
  const key = await subtle.importKey("raw", utf8Encode(normalisePhrase(phrase)) as Uint8Array<ArrayBuffer>, "PBKDF2", false, ["deriveBits"]);
  const salt = utf8Encode(`mnemonic${passphrase.normalize("NFKD")}`) as Uint8Array<ArrayBuffer>;
  return new Uint8Array(await subtle.deriveBits({ name: "PBKDF2", hash: "SHA-512", salt, iterations: 2048 }, key, 512));
}

// ---- SLIP-10, curve nist256p1 ----

export interface ExtendedKey {
  key: bigint;
  chainCode: Uint8Array;
}

const ser32 = (i: number) => Uint8Array.of(i >>> 24, (i >>> 16) & 0xff, (i >>> 8) & 0xff, i & 0xff);

/** SLIP-10 master key: HMAC-SHA512("Nist256p1 seed", S); retried with I as the seed while IL is 0 or ≥ n. */
export async function slip10Master(seed: Uint8Array): Promise<ExtendedKey> {
  let data = seed;
  for (;;) {
    const I = await hmacSha512(utf8Encode("Nist256p1 seed"), data);
    const IL = toBigint(I.slice(0, 32));
    if (IL !== 0n && IL < N) return { key: IL, chainCode: I.slice(32) };
    data = I;
  }
}

/** CKDpriv of SLIP-10 (hardened when i ≥ 2^31), with its retry rule for an invalid key. */
export async function slip10Child(parent: ExtendedKey, index: number): Promise<ExtendedKey> {
  const data =
    index >= HARDENED
      ? concatBytes([Uint8Array.of(0), toBytes(parent.key), ser32(index)])
      : concatBytes([compressed(multiply(parent.key)), ser32(index)]);
  let I = await hmacSha512(parent.chainCode, data);
  for (;;) {
    const IL = toBigint(I.slice(0, 32));
    const key = (IL + parent.key) % N;
    if (IL < N && key !== 0n) return { key, chainCode: I.slice(32) };
    I = await hmacSha512(parent.chainCode, concatBytes([Uint8Array.of(1), I.slice(32), ser32(index)]));
  }
}

export async function slip10Derive(seed: Uint8Array, path: readonly number[]): Promise<ExtendedKey> {
  let node = await slip10Master(seed);
  for (const index of path) node = await slip10Child(node, index);
  return node;
}

/** "m/0'/1/2'" → indexes. */
export function parsePath(text: string): number[] {
  const parts = text.split("/");
  if (parts[0] !== "m") throw new RangeError("a path starts with m");
  return parts.slice(1).map((part) => {
    const hardened = part.endsWith("'") || part.endsWith("H");
    const n = Number(hardened ? part.slice(0, -1) : part);
    if (!Number.isInteger(n) || n < 0 || n >= HARDENED) throw new RangeError(`bad path element ${part}`);
    return hardened ? n + HARDENED : n;
  });
}

export function formatPath(path: readonly number[]): string {
  return ["m", ...path.map((i) => (i >= HARDENED ? `${i - HARDENED}'` : String(i)))].join("/");
}

// ---- the AirKeys key ----

/**
 * AirKeys PROTOCOL §9.1: a nickname is 1 to 32 characters, each `a`–`z` or `0`–`9`. Nothing is normalised:
 * any other character (an upper-case letter, a space, a hyphen, a letter outside ASCII, a control
 * character) means the text is not a nickname.
 */
export const NICKNAME = /^[a-z0-9]{1,32}$/;

export function isNickname(text: string): boolean {
  return NICKNAME.test(text);
}

/**
 * What an input field may do while the person types, and nothing more: fold the ASCII capitals
 * `A`–`Z` to `a`–`z`. Every other character is left as it is, so that isNickname rejects it.
 * (Not String.toLowerCase: that would turn e.g. the Kelvin sign U+212A into "k".)
 */
export function foldTyped(text: string): string {
  return text.replace(/[A-Z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 32));
}

export interface Passkey {
  nickname: string | null;
  /** SHA-256 of the nickname; only its first 16 bytes when computed from a credential id. */
  h: Uint8Array;
  alg: number;
  path: number[];
  credentialId: Uint8Array;
  /** The first 8 hex digits of h. */
  mark: string;
}

/** The path m/65738275'/8075'/n'/a'/b'/c'/d' from n and the first 16 bytes of h. */
export function passkeyPath(n: number, h16: Uint8Array): number[] {
  const words = [0, 4, 8, 12].map((o) => ((h16[o]! << 24) | (h16[o + 1]! << 16) | (h16[o + 2]! << 8) | h16[o + 3]!) & 0x7fffffff);
  return [ROOT_INDEX, PASSKEY_INDEX, n, ...words].map((i) => i + HARDENED);
}

function passkey(nickname: string | null, h: Uint8Array, n: number): Passkey {
  const h16 = h.slice(0, 16);
  return {
    nickname,
    h,
    alg: -n,
    path: passkeyPath(n, h16),
    credentialId: concatBytes([Uint8Array.of(n >> 8, n & 0xff), h16]),
    mark: [...h16.slice(0, 4)].map((b) => b.toString(16).padStart(2, "0")).join(""),
  };
}

/** Throws RangeError for a text that is not a nickname. */
export function passkeyFromNickname(nickname: string, n = ES256): Passkey {
  if (!isNickname(nickname)) throw new RangeError(`not a nickname: ${JSON.stringify(nickname)}`);
  return passkey(nickname, sha256(utf8Encode(nickname)), n);
}

/** The credential id holds the whole path (AirKeys PROTOCOL §9.1). Null when it is not of the AirKeys form or n is not one AirKeys implements. */
export function passkeyFromCredentialId(id: Uint8Array): Passkey | null {
  if (id.length !== 18) return null;
  const n = (id[0]! << 8) | id[1]!;
  if (n !== ES256) return null;
  return passkey(null, id.slice(2), n);
}

export interface KeyPair {
  privateKey: bigint;
  publicKey: Point;
}

export async function passkeyKey(seed: Uint8Array, pk: Passkey): Promise<KeyPair> {
  const { key } = await slip10Derive(seed, pk.path);
  return { privateKey: key, publicKey: multiply(key) };
}

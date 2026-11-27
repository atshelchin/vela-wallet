// DEV ONLY — not part of the signing page or dist/. NIST P-256 by hand, for the AirKeys simulator:
// point arithmetic, deterministic ECDSA (RFC 6979) with SHA-256, low-S, DER, SEC1 and SPKI
// encodings. BigInt, not constant time: a test tool, never for real keys.

import { bytesToHex, concatBytes, sha256 } from "../src/core/index.ts";

export const P = 0xffffffff00000001000000000000000000000000ffffffffffffffffffffffffn;
export const N = 0xffffffff00000000ffffffffffffffffbce6faada7179e84f3b9cac2fc632551n;
const A = P - 3n;
const B = 0x5ac635d8aa3a93e7b3ebbd55769886bc651d06b0cc53b0f63bce3c3e27d2604bn;
const GX = 0x6b17d1f2e12c4247f8bce6e563a440f277037d812deb33a0f4a13945d898c296n;
const GY = 0x4fe342e2fe1a7f9b8ee7eb4a7c0f9e162bce33576b315ececbb6406837bf51f5n;

export interface Point {
  x: bigint;
  y: bigint;
}

const mod = (a: bigint, m: bigint) => ((a % m) + m) % m;

function inverse(a: bigint, m: bigint): bigint {
  let [r0, r1] = [mod(a, m), m];
  let [s0, s1] = [1n, 0n];
  while (r1 !== 0n) {
    const q = r0 / r1;
    [r0, r1] = [r1, r0 - q * r1];
    [s0, s1] = [s1, s0 - q * s1];
  }
  if (r0 !== 1n) throw new RangeError("not invertible");
  return mod(s0, m);
}

// Jacobian coordinates (X, Y, Z): x = X / Z², y = Y / Z³. Z = 0 is the point at infinity.
type Jacobian = [bigint, bigint, bigint];

function double([X, Y, Z]: Jacobian): Jacobian {
  if (Z === 0n || Y === 0n) return [0n, 1n, 0n];
  const YY = mod(Y * Y, P);
  const S = mod(4n * X * YY, P);
  const ZZ = mod(Z * Z, P);
  const M = mod(3n * X * X + A * ZZ * ZZ, P);
  const X3 = mod(M * M - 2n * S, P);
  const Y3 = mod(M * (S - X3) - 8n * YY * YY, P);
  const Z3 = mod(2n * Y * Z, P);
  return [X3, Y3, Z3];
}

function add(p: Jacobian, q: Jacobian): Jacobian {
  if (p[2] === 0n) return q;
  if (q[2] === 0n) return p;
  const [X1, Y1, Z1] = p;
  const [X2, Y2, Z2] = q;
  const Z1Z1 = mod(Z1 * Z1, P);
  const Z2Z2 = mod(Z2 * Z2, P);
  const U1 = mod(X1 * Z2Z2, P);
  const U2 = mod(X2 * Z1Z1, P);
  const S1 = mod(Y1 * Z2 * Z2Z2, P);
  const S2 = mod(Y2 * Z1 * Z1Z1, P);
  if (U1 === U2) return S1 === S2 ? double(p) : [0n, 1n, 0n];
  const H = mod(U2 - U1, P);
  const R = mod(S2 - S1, P);
  const HH = mod(H * H, P);
  const HHH = mod(H * HH, P);
  const V = mod(U1 * HH, P);
  const X3 = mod(R * R - HHH - 2n * V, P);
  const Y3 = mod(R * (V - X3) - S1 * HHH, P);
  const Z3 = mod(Z1 * Z2 * H, P);
  return [X3, Y3, Z3];
}

function affine([X, Y, Z]: Jacobian): Point {
  if (Z === 0n) throw new RangeError("the point at infinity");
  const zi = inverse(Z, P);
  const zi2 = mod(zi * zi, P);
  return { x: mod(X * zi2, P), y: mod(Y * zi2 * zi, P) };
}

export function multiply(k: bigint, point: Point = { x: GX, y: GY }): Point {
  let result: Jacobian = [0n, 1n, 0n];
  let addend: Jacobian = [point.x, point.y, 1n];
  for (let e = mod(k, N); e > 0n; e >>= 1n) {
    if (e & 1n) result = add(result, addend);
    addend = double(addend);
  }
  return affine(result);
}

export function onCurve({ x, y }: Point): boolean {
  return mod(y * y - (x * x * x + A * x + B), P) === 0n;
}

// ---- encodings ----

export function toBytes(value: bigint, size = 32): Uint8Array {
  const out = new Uint8Array(size);
  for (let i = size - 1; i >= 0; i--) {
    out[i] = Number(value & 0xffn);
    value >>= 8n;
  }
  if (value !== 0n) throw new RangeError("does not fit");
  return out;
}

export function toBigint(bytes: Uint8Array): bigint {
  return bytes.length === 0 ? 0n : BigInt(bytesToHex(bytes));
}

/** SEC1 compressed: 02/03 ‖ x. */
export function compressed(point: Point): Uint8Array {
  return concatBytes([Uint8Array.of(point.y & 1n ? 3 : 2), toBytes(point.x)]);
}

/** SEC1 uncompressed: 04 ‖ x ‖ y. */
export function uncompressed(point: Point): Uint8Array {
  return concatBytes([Uint8Array.of(4), toBytes(point.x), toBytes(point.y)]);
}

/** SubjectPublicKeyInfo of an id-ecPublicKey / prime256v1 key (RFC 5480): 91 bytes. */
export function spki(point: Point): Uint8Array {
  const prefix = Uint8Array.from([
    0x30, 0x59, 0x30, 0x13, 0x06, 0x07, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x02, 0x01, 0x06, 0x08, 0x2a, 0x86, 0x48, 0xce, 0x3d, 0x03, 0x01, 0x07, 0x03, 0x42, 0x00,
  ]);
  return concatBytes([prefix, uncompressed(point)]);
}

/** A DER INTEGER: big-endian, no leading zero bytes except one to keep it positive. */
function derInteger(value: bigint): Uint8Array {
  let bytes = toBytes(value, 33);
  let i = 0;
  while (i < bytes.length - 1 && bytes[i] === 0 && bytes[i + 1]! < 0x80) i++;
  bytes = bytes.slice(i);
  return concatBytes([Uint8Array.of(0x02, bytes.length), bytes]);
}

/** ECDSA-Sig-Value ::= SEQUENCE { r INTEGER, s INTEGER } (RFC 3279), the WebAuthn signature format. */
export function derSignature(r: bigint, s: bigint): Uint8Array {
  const body = concatBytes([derInteger(r), derInteger(s)]);
  return concatBytes([Uint8Array.of(0x30, body.length), body]);
}

/** r ‖ s, 32 bytes each, from DER (what WebCrypto's verify takes). Strict: minimal integers only. */
export function derToRaw(der: Uint8Array): Uint8Array {
  const fail = () => {
    throw new RangeError("not a DER ECDSA signature");
  };
  if (der[0] !== 0x30 || der[1] !== der.length - 2) fail();
  let at = 2;
  const parts: bigint[] = [];
  for (let i = 0; i < 2; i++) {
    if (der[at] !== 0x02) fail();
    const length = der[at + 1]!;
    const bytes = der.slice(at + 2, at + 2 + length);
    if (length === 0 || bytes.length !== length || bytes[0]! & 0x80 || (length > 1 && bytes[0] === 0 && !(bytes[1]! & 0x80))) fail();
    parts.push(toBigint(bytes));
    at += 2 + length;
  }
  if (at !== der.length) fail();
  return concatBytes([toBytes(parts[0]!), toBytes(parts[1]!)]);
}

// ---- deterministic ECDSA (RFC 6979 §3.2, SHA-256, qlen = hlen = 256) ----

export function hmacSha256(key: Uint8Array, data: Uint8Array): Uint8Array {
  const block = new Uint8Array(64);
  block.set(key.length > 64 ? sha256(key) : key);
  const inner = block.map((b) => b ^ 0x36);
  const outer = block.map((b) => b ^ 0x5c);
  return sha256(concatBytes([outer, sha256(concatBytes([inner, data]))]));
}

/** The nonces k of RFC 6979 §3.2 for private key x and h1 = SHA-256(message), in order. */
export function* rfc6979Nonces(x: bigint, h1: Uint8Array): Generator<bigint> {
  const xBytes = toBytes(x);
  const hBytes = toBytes(mod(toBigint(h1), N)); // bits2octets
  let V: Uint8Array = new Uint8Array(32).fill(1);
  let K: Uint8Array = new Uint8Array(32);
  K = hmacSha256(K, concatBytes([V, Uint8Array.of(0), xBytes, hBytes]));
  V = hmacSha256(K, V);
  K = hmacSha256(K, concatBytes([V, Uint8Array.of(1), xBytes, hBytes]));
  V = hmacSha256(K, V);
  for (;;) {
    V = hmacSha256(K, V);
    const k = toBigint(V);
    if (k >= 1n && k < N) yield k;
    K = hmacSha256(K, concatBytes([V, Uint8Array.of(0)]));
    V = hmacSha256(K, V);
  }
}

export interface Signature {
  r: bigint;
  /** As RFC 6979 computes it (may be high). */
  s: bigint;
  k: bigint;
}

/** ECDSA over SHA-256(message), the nonce from RFC 6979. */
export function signRaw(x: bigint, message: Uint8Array): Signature {
  const h1 = sha256(message);
  const e = mod(toBigint(h1), N);
  for (const k of rfc6979Nonces(x, h1)) {
    const r = mod(multiply(k).x, N);
    if (r === 0n) continue;
    const s = mod(inverse(k, N) * (e + r * x), N);
    if (s === 0n) continue;
    return { r, s, k };
  }
  throw new Error("unreachable");
}

/** Low-S (s ≤ n / 2): one of the two valid signatures, as AirKeys PROTOCOL §9.3 requires. */
export function lowS(s: bigint): bigint {
  return s > N / 2n ? N - s : s;
}

/** What AirKeys sends: deterministic, low-S, DER. */
export function sign(x: bigint, message: Uint8Array): Uint8Array {
  const { r, s } = signRaw(x, message);
  return derSignature(r, lowS(s));
}

/** Verification by hand (the tests also verify with WebCrypto). */
export function verify(point: Point, message: Uint8Array, r: bigint, s: bigint): boolean {
  if (r <= 0n || r >= N || s <= 0n || s >= N) return false;
  const e = mod(toBigint(sha256(message)), N);
  const w = inverse(s, N);
  const u1 = multiply(mod(e * w, N));
  const u2 = multiply(mod(r * w, N), point);
  const sum = add([u1.x, u1.y, 1n], [u2.x, u2.y, 1n]);
  if (sum[2] === 0n) return false;
  return mod(affine(sum).x, N) === r;
}

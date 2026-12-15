// DEV ONLY — not part of the signing page or dist/. The last requester check of SPEC §6, "the
// signature verifies for a key of the account", done for real with WebCrypto for ES256 keys:
//   create: a `packed` self attestation verifies with the new key itself, and that key is the
//           publicKey of the answer; the signed client data holds the requester's challenge;
//   get:    the assertion verifies with the public key a create answer returned before.

import { bytesToHex, concatBytes, hexToBytes, sha256 } from "../src/core/index.ts";
import { decodeCbor, type Check } from "./checks.ts";
import { derToRaw, N } from "./p256.ts";

/** Public keys the harness learnt from create answers: credential id (0x hex) → SPKI (0x hex). */
export type KeyStore = Map<string, string>;

const ES256 = -7;

async function verifyEs256(spkiHex: string, signedData: Uint8Array, derHex: string): Promise<boolean> {
  const key = await crypto.subtle.importKey("spki", hexToBytes(spkiHex) as Uint8Array<ArrayBuffer>, { name: "ECDSA", namedCurve: "P-256" }, false, ["verify"]);
  return crypto.subtle.verify({ name: "ECDSA", hash: "SHA-256" }, key, derToRaw(hexToBytes(derHex)) as Uint8Array<ArrayBuffer>, signedData as Uint8Array<ArrayBuffer>);
}

function lowSCheck(derHex: string): Check {
  const raw = derToRaw(hexToBytes(derHex));
  const s = BigInt(bytesToHex(raw.slice(32)));
  return { name: "signature is low-S (AirKeys PROTOCOL §9.3)", ok: null, detail: s <= N / 2n ? "yes" : "no (high S)" };
}

/** The SPKI of an EC2 P-256 COSE key (RFC 9053). */
function coseToSpki(cose: Map<unknown, unknown>): string | null {
  const x = cose.get(-2);
  const y = cose.get(-3);
  if (cose.get(1) !== 2 || cose.get(-1) !== 1 || !(x instanceof Uint8Array) || !(y instanceof Uint8Array) || x.length !== 32 || y.length !== 32) return null;
  const prefix = "0x3059301306072a8648ce3d020106082a8648ce3d03010703420004";
  return prefix + bytesToHex(x).slice(2) + bytesToHex(y).slice(2);
}

/**
 * The signature checks for one answer that passed checkAnswer. Learns the key of a create answer
 * into `keys`. Never throws.
 */
export async function verifySignature(answerText: string, method: "create" | "get", keys: KeyStore): Promise<Check[]> {
  const out: Check[] = [];
  try {
    const answer = JSON.parse(answerText);
    if (answer.error !== undefined) return out;
    if (method === "get") {
      const a = answer.result.assertion as Record<string, string>;
      const spki = keys.get(a.credentialId!);
      if (spki === undefined) {
        out.push({ name: "signature verifies for a key of the account", ok: null, detail: `no public key known for ${a.credentialId} (create it from this harness first)` });
        return out;
      }
      const signed = concatBytes([hexToBytes(a.authenticatorData!), sha256(hexToBytes(a.clientDataJSON!))]);
      const ok = await verifyEs256(spki, signed, a.signature!);
      out.push({ name: "signature verifies for a key of the account (WebCrypto, ES256)", ok, detail: `key ${spki.slice(0, 18)}… of ${a.credentialId}` });
      out.push(lowSCheck(a.signature!));
      return out;
    }
    const c = answer.result.credential as Record<string, unknown>;
    const att = decodeCbor(hexToBytes(c.attestationObject as string));
    if (!(att instanceof Map)) throw new Error("attestationObject is not a map");
    const fmt = att.get("fmt");
    const stmt = att.get("attStmt") as Map<unknown, unknown>;
    const authData = att.get("authData") as Uint8Array;
    out.push({ name: "attestation format", ok: null, detail: `${fmt}${stmt instanceof Map && stmt.has("x5c") ? " with x5c" : ""}` });
    const idLength = (authData[53]! << 8) | authData[54]!;
    const cose = decodeCbor(authData.slice(55 + idLength));
    const coseSpki = cose instanceof Map ? coseToSpki(cose) : null;
    if (c.alg !== ES256 || coseSpki === null) {
      out.push({ name: "signature verifies", ok: null, detail: `alg ${c.alg}: only ES256 is verified here` });
      return out;
    }
    out.push({ name: "the key in authData is the answer's publicKey", ok: coseSpki === c.publicKey, detail: String(c.publicKey).slice(0, 26) + "…" });
    keys.set(c.id as string, c.publicKey as string);
    if (fmt === "packed" && stmt instanceof Map && !stmt.has("x5c")) {
      out.push({ name: "self attestation: attStmt.alg is the credential's alg", ok: stmt.get("alg") === c.alg, detail: String(stmt.get("alg")) });
      const sig = bytesToHex(stmt.get("sig") as Uint8Array);
      const signed = concatBytes([authData, sha256(hexToBytes(c.clientDataJSON as string))]);
      const ok = await verifyEs256(c.publicKey as string, signed, sig);
      out.push({ name: "self attestation verifies with the new key, over authData ‖ SHA-256(clientDataJSON) (covers the create challenge)", ok, detail: "WebCrypto, ES256" });
      out.push(lowSCheck(sig));
    } else {
      out.push({ name: "attestation signature", ok: null, detail: `format ${fmt}: not verified here` });
    }
  } catch (error) {
    out.push({ name: "signature checks", ok: false, detail: String(error) });
  }
  return out;
}

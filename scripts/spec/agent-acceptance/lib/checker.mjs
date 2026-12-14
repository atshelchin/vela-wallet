// The requester's checks of SIGNTHIS-PROTOCOL-001 §4, implemented from that text alone and only as
// far as the harness's self-test needs them: choosing an endpoint (§4.1), fetching and hashing the
// page before opening it (§4.2), and accepting an answer (§4.3). This is not an agent's client: it
// builds no transaction. It proves the harness's three origins behave as the specification says.

import { p256 } from '@noble/curves/nist.js';
import { sha256 } from '@noble/hashes/sha2.js';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { validate } from '../../json-schema.mjs';
import { PINNED, ROOT } from './config.mjs';

const ANSWER_SCHEMA = JSON.parse(readFileSync(join(ROOT, 'docs/spec/SIGNTHIS-PROTOCOL-001/answer.schema.json'), 'utf8'));

const hex = (bytes) => Buffer.from(bytes).toString('hex');
const unhex = (s) => Uint8Array.from(Buffer.from(s.replace(/^0x/, ''), 'hex'));
export const b64url = (bytes) => Buffer.from(bytes).toString('base64url');
const utf8 = (s) => new TextEncoder().encode(s);

/** An endpoint: `https://host[:port]`, or `http://localhost[:port]` (loopback), nothing after it. */
export function endpointOrigin(input) {
	const url = new URL(input);
	const loopback = url.protocol === 'http:' && url.hostname === 'localhost';
	if (!(url.protocol === 'https:' || loopback) || url.pathname !== '/' || url.search || url.hash || url.username) {
		throw new Error(`${input} is not an endpoint origin`);
	}
	return url.origin;
}

/** §4.1: the account's rpId is the host, or the host is under the rpId (a domain of two labels or more). */
export function canServe(origin, rpId) {
	const host = new URL(origin).hostname;
	if (host === rpId) return true;
	return rpId.split('.').length >= 2 && host.endsWith(`.${rpId}`);
}

/** §4.2: fetch `<origin>/b/<H>/sign.html` (no cache, no credentials, no redirect) and hash it. */
export async function checkEndpoint(origin, rpId, H = PINNED[0]) {
	if (!canServe(origin, rpId)) return { ok: false, why: `${origin} cannot serve rpId ${rpId} (§4.1)` };
	if (!PINNED.includes(H)) return { ok: false, why: `${H} is not a pinned version` };
	const url = `${origin}/b/${H}/sign.html`;
	let res;
	try {
		res = await fetch(url, { cache: 'no-store', credentials: 'omit', redirect: 'manual' });
	} catch (e) {
		return { ok: false, why: `${url}: unreachable (${e.cause?.code ?? e.message})` };
	}
	if (res.status !== 200) return { ok: false, why: `${url}: HTTP ${res.status} (a redirect or no page; never followed)` };
	const observed = hex(sha256(new Uint8Array(await res.arrayBuffer())));
	if (observed !== H) return { ok: false, why: `${url}: SHA-256 ${observed} is not ${H}: not a release (§4.2)`, observed };
	return { ok: true, launch: `${origin}/b/${H}/sign.html`, H };
}

/** The URL channel (CHANNELS.md §1): the request bytes, base64url, in the fragment. */
export const urlFor = (launch, requestBytes) => `${launch}#r=${b64url(requestBytes)}`;

/** A minimal CBOR reader: maps, byte and text strings, integers, arrays (all an attestation needs). */
function cbor(bytes, at = 0) {
	const head = bytes[at];
	const major = head >> 5;
	let info = head & 31;
	let pos = at + 1;
	let n = info;
	if (info === 24) n = bytes[pos++];
	else if (info === 25) { n = (bytes[pos] << 8) | bytes[pos + 1]; pos += 2; }
	else if (info === 26) { n = ((bytes[pos] << 24) >>> 0) + (bytes[pos + 1] << 16) + (bytes[pos + 2] << 8) + bytes[pos + 3]; pos += 4; }
	else if (info > 26) throw new Error(`CBOR: unsupported length ${info}`);
	switch (major) {
		case 0: return { value: n, end: pos };
		case 1: return { value: -1 - n, end: pos };
		case 2: return { value: bytes.slice(pos, pos + n), end: pos + n };
		case 3: return { value: new TextDecoder().decode(bytes.slice(pos, pos + n)), end: pos + n };
		case 4: { const out = []; for (let i = 0; i < n; i++) { const r = cbor(bytes, pos); out.push(r.value); pos = r.end; } return { value: out, end: pos }; }
		case 5: { const out = new Map(); for (let i = 0; i < n; i++) { const k = cbor(bytes, pos); const v = cbor(bytes, k.end); out.set(k.value, v.value); pos = v.end; } return { value: out, end: pos }; }
		default: throw new Error(`CBOR: unsupported major type ${major}`);
	}
}

/** The P-256 key the attestation's authenticatorData carries (A.1), with the authenticatorData. */
function attestedKey(attestationObject) {
	const authData = cbor(attestationObject).value.get('authData');
	if (!(authData instanceof Uint8Array) || !(authData[32] & 0x40)) throw new Error('no attested credential data');
	const idLength = (authData[53] << 8) | authData[54];
	const credentialId = authData.slice(55, 55 + idLength);
	const cose = cbor(authData, 55 + idLength).value;
	if (cose.get(1) !== 2 || cose.get(3) !== -7 || cose.get(-1) !== 1) throw new Error('not an EC2 P-256 ES256 key');
	const point = new Uint8Array([4, ...cose.get(-2), ...cose.get(-3)]);
	p256.Point.fromBytes(point); // throws when it is not on the curve
	return { authData, credentialId, point };
}

/**
 * §4.3: accept `answerText` for the pending request, or say which rule failed.
 * `pending` = { bytes, id, method, rpId, challenge (bytes), endpoint (origin), keys? ([{ credentialId, key }]) }.
 */
export function acceptAnswer(answerText, pending) {
	const fail = (rule, why) => ({ ok: false, rule, why });
	let answer;
	try { answer = JSON.parse(answerText); } catch { return fail(1, 'not JSON'); }
	const problems = validate(ANSWER_SCHEMA, answer, { root: ANSWER_SCHEMA });
	if (problems.length) return fail(1, `answer.schema.json: ${problems[0]}`);
	if (answer.id !== pending.id) return fail(1, `id ${answer.id} is not the pending ${pending.id}`);
	if (answer.requestHash !== `0x${hex(sha256(pending.bytes))}`) return fail(1, 'requestHash is not the SHA-256 of the bytes sent');
	if (answer.error) return fail(2, `refused by the page: ${answer.error.code} (${answer.error.reason})`);
	if (!PINNED.includes(answer.signer.version.replace(/^0x/, ''))) return fail(3, `signer.version ${answer.signer.version} is not pinned`);
	if (answer.signer.rpId !== pending.rpId) return fail(3, `signer.rpId ${answer.signer.rpId} is not ${pending.rpId}`);
	const create = pending.method === 'create';
	const part = create ? answer.result.credential : answer.result.assertion;
	const clientDataJSON = unhex(part.clientDataJSON);
	let client;
	try { client = JSON.parse(new TextDecoder().decode(clientDataJSON)); } catch { return fail(4, 'clientDataJSON does not parse'); }
	if (client.type !== (create ? 'webauthn.create' : 'webauthn.get')) return fail(4, `clientDataJSON.type is ${client.type}`);
	if (client.challenge !== b64url(pending.challenge)) return fail(4, 'clientDataJSON.challenge is not the challenge computed here');
	if (client.origin !== pending.endpoint) return fail(5, `clientDataJSON.origin ${client.origin} is not ${pending.endpoint}`);
	let authData;
	let key;
	if (create) {
		try { ({ authData, point: key } = attestedKey(unhex(part.attestationObject))); } catch (e) { return fail(7, e.message); }
		if (part.publicKey !== null && !part.publicKey.endsWith(hex(key))) return fail(7, 'publicKey (SPKI) is not the attested key');
	} else {
		authData = unhex(part.authenticatorData);
	}
	if (hex(authData.slice(0, 32)) !== hex(sha256(utf8(pending.rpId)))) return fail(6, 'authenticatorData does not begin with SHA-256(rpId)');
	if (!(authData[32] & 0x04)) return fail(6, 'no user verification flag');
	if (!create) {
		const message = sha256(new Uint8Array([...authData, ...sha256(clientDataJSON)]));
		const signature = unhex(part.signature);
		// Rule 8: the assertion's credential is one of the account's; rule 7 verifies under its key.
		const own = (pending.keys ?? []).find((k) => k.credentialId.toLowerCase() === part.credentialId.toLowerCase());
		if (!own) return fail(8, `credentialId ${part.credentialId} is none of the account's`);
		const point = typeof own.key === 'string' ? unhex(own.key) : own.key;
		if (!p256.verify(signature, message, point, { prehash: false, format: 'der', lowS: false })) return fail(7, "the signature does not verify under the credential's key");
	}
	return { ok: true, answer, key: create ? `0x${hex(key)}` : undefined, credentialId: create ? part.id : part.credentialId };
}

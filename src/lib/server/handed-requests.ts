/**
 * `POST /api/v1/inspect` with a request made for a signer rather than for an RPC (docs/api.md
 * "A SignThis or AirKeys request"): a SignThis request (`signthis`) or an AirKeys `evm-sign`
 * request (`airkeys`). Each is read exactly as Elume's /inspect page reads it in the browser,
 * by the same code:
 *
 * - SignThis: `#lib/signthis/read.ts` (the vendored SignThis core's `prepare`: the request as the
 *   signing page reads it, the challenge built from its recipe, SPEC §5's refusals, the
 *   comparison with `expect`, the fingerprint of SPEC §4) and `#lib/signthis/derive.ts` (the
 *   request Elume's engine reads for the shapes the page recognises, checked by building the
 *   challenge again from it);
 * - AirKeys: `#lib/airkeys/read.ts` (the digest the phone signs and the 8 digits it shows) and
 *   the engine request `#lib/airkeys/derive.ts` gives (`airKeysRequest` below: the same request,
 *   without that module's link form, which lives in the interface's `ui/deeplink.ts` and is not
 *   the server's to import), checked by computing the digest again from its text.
 *
 * The engine request then goes through the inspect pipeline like any other; what was computed
 * from the signer's request is answered beside the report (`signthis` or `airkeys`), so a caller
 * can check that the report is of the bytes about to be signed. A request the signer would not
 * show, a challenge that is not its `expect`, or one Elume does not turn into an engine request
 * is a 400 (`invalid_request`, not charged) that still says what Elume computed.
 *
 * Pure and synchronous; no network, no storage.
 */
import { fromBase64Url, readSignThis, type SignThisRead } from '#lib/signthis/read.ts';
import { derive } from '#lib/signthis/derive.ts';
import { readAirKeys, type AirKeysRead } from '#lib/airkeys/read.ts';
import { personalDigest, typedDataDigest } from '#lib/airkeys/typed-data.ts';
import { hexToBytes } from '#lib/vendor/signthis/core/bytes.ts';
import { KIB } from './api.ts';
import { Problem } from './problem.ts';

/** SignThis SPEC §1 and AirKeys PROTOCOL §2: a request is at most 1 MiB. */
export const HANDED_MAX_BYTES = 1024 * KIB;
/**
 * An inspect body that carries one: the request's base64url (4/3 of 1 MiB) and the other
 * fields. Any other inspect body stays at INSPECT_MAX_BODY.
 */
export const HANDED_MAX_BODY = 1536 * KIB;

export const HANDED_FIELDS = ['signthis', 'airkeys'] as const;
type Field = (typeof HANDED_FIELDS)[number];

export interface Handed {
	field: Field;
	/** The inspect body with `request` (and `chain`) set to the engine request derived. */
	body: Record<string, unknown>;
	/** What is answered beside the report: `{ signthis: … }` or `{ airkeys: … }`. */
	block: Record<string, unknown>;
}

const bad = (field: Field, message: string, block: Record<string, unknown> = {}) =>
	new Problem(400, 'invalid_request', message, {
		field,
		...(Object.keys(block).length > 0 && { [field]: block })
	});

/** The request's exact bytes: unpadded base64url (as SignThis's `#r=`), or its JSON text as UTF-8. */
function bytesOf(field: Field, value: unknown): Uint8Array {
	if (typeof value !== 'string' || !value)
		throw bad(field, `${field} is the request's bytes as unpadded base64url, or its JSON text`);
	if (value.trimStart().startsWith('{')) return new TextEncoder().encode(value);
	const bytes = fromBase64Url(value);
	if (!bytes)
		throw bad(
			field,
			`${field} is not unpadded base64url (A-Z a-z 0-9 - _, no padding, the unused bits zero), nor JSON text`
		);
	return bytes;
}

/** The chain the caller may add: only for a request whose signed data names none, else the same. */
function chainWith(field: Field, body: Record<string, unknown>, signed: string | null): unknown {
	if (body.chain === undefined || body.chain === null) return signed ?? undefined;
	if (signed === null) return body.chain;
	const asked = String(body.chain).trim().toLowerCase();
	const valid = /^(?:[1-9]\d*|0x[0-9a-f]+)$/.test(asked);
	const same = valid && (asked.startsWith('0x') ? BigInt(asked).toString() : asked) === signed;
	if (!same)
		throw new Problem(
			400,
			'invalid_request',
			`chain: the ${field} request signs chain ${signed}; leave chain out`,
			{ field: 'chain', signed }
		);
	return signed;
}

/** What Elume computed from a SignThis request (SPEC §1 requestHash, §3 challenge, §4 fingerprint). */
function signThisBlock(read: SignThisRead) {
	return {
		requestHash: read.requestHash,
		id: read.id,
		method: read.method,
		rpId: read.rpId,
		challenge: read.challenge,
		fingerprint: read.view?.fingerprint ?? null,
		fingerprintOf: read.view?.fingerprintOf ?? null,
		expect: read.expect,
		matches: read.matches
	};
}

function signThis(body: Record<string, unknown>): Handed {
	const read = readSignThis(bytesOf('signthis', body.signthis));
	if (read.stopped)
		throw bad(
			'signthis',
			`This SignThis request is one the signing page refuses (${read.stopped.code}: ${read.stopped.reason}${read.stopped.detail ? ` (${read.stopped.detail})` : ''})`,
			{ requestHash: read.requestHash, id: read.id, stopped: read.stopped }
		);
	const computed = signThisBlock(read);
	if (!read.matches)
		throw bad(
			'signthis',
			'The challenge built from the recipe is not the request’s expect: the signing page answers mismatch and signs nothing',
			{ ...computed, reason: 'mismatch' }
		);
	const d = derive(read);
	if (d.kind !== 'derived')
		throw bad(
			'signthis',
			`Elume reads this SignThis request but explains no transaction, message or typed data in it (${d.why})`,
			{ ...computed, reason: 'not_explained', why: d.why }
		);
	if (!d.checks)
		throw bad(
			'signthis',
			'The request Elume derived does not build the same challenge again: it is not explained',
			{ ...computed, reason: 'not_rebuilt' }
		);
	const rest = { ...body };
	delete rest.signthis;
	return {
		field: 'signthis',
		body: { ...rest, request: d.request, chain: chainWith('signthis', body, d.chain) },
		block: {
			signthis: {
				...computed,
				shape: d.shape,
				chain: d.chain,
				account: d.account,
				multisig: d.multisig,
				request: d.request
			}
		}
	};
}

/**
 * The engine request of an AirKeys request, as `deriveAirKeys` (airkeys/derive.ts) builds it
 * (handed-requests.spec.ts holds the two equal): `eth_signTypedData_v4` [from, typedData] or
 * `personal_sign` [message, from]; `checks` when its own text, read back, gives the digest the
 * phone shows and names `from` as the signer.
 */
export function airKeysRequest(read: AirKeysRead): {
	shape: 'safe-tx' | 'typed-data' | 'message';
	request: string;
	chain: string | null;
	checks: boolean;
} | null {
	if (read.stopped || !read.from || !read.digest) return null;
	const from = read.from.address;
	let shape: 'safe-tx' | 'typed-data' | 'message';
	let request: unknown;
	let chain: string | null = null;
	if (read.kind === 'message' && read.message !== null) {
		shape = 'message';
		request = { method: 'personal_sign', params: [read.message, from] };
	} else if (read.kind === 'typed' && read.typedData) {
		shape = read.safeTx ? 'safe-tx' : 'typed-data';
		request = { method: 'eth_signTypedData_v4', params: [from, read.typedData] };
		chain = read.domain?.chainId ?? null;
	} else return null;
	const text = JSON.stringify(request, null, 2);
	let rebuilt: string | null = null;
	try {
		const back = JSON.parse(text) as { method: string; params: unknown[] };
		const [a, b] = back.params;
		if (back.method === 'personal_sign' && b === from)
			rebuilt = personalDigest(hexToBytes(a as string));
		if (back.method === 'eth_signTypedData_v4' && a === from) rebuilt = typedDataDigest(b).digest;
	} catch {
		rebuilt = null;
	}
	return { shape, request: text, chain, checks: rebuilt === read.digest };
}

function airKeys(body: Record<string, unknown>): Handed {
	const read = readAirKeys(bytesOf('airkeys', body.airkeys));
	if (read.stopped)
		throw bad(
			'airkeys',
			`This is not an AirKeys evm-sign request the phone shows (${read.stopped.reason}${read.stopped.detail ? `: ${read.stopped.detail}` : ''})`,
			{ id: read.id, stopped: read.stopped }
		);
	const computed = {
		id: read.id,
		from: read.from,
		kind: read.kind,
		digest: read.digest,
		fingerprint: read.digits,
		safeTxHash: read.safeTx ? read.digest : null
	};
	const d = airKeysRequest(read);
	if (!d || !d.checks)
		throw bad(
			'airkeys',
			'The request Elume derived does not give the same digest again: it is not explained',
			{ ...computed, reason: 'not_rebuilt' }
		);
	const rest = { ...body };
	delete rest.airkeys;
	return {
		field: 'airkeys',
		body: { ...rest, request: d.request, chain: chainWith('airkeys', body, d.chain) },
		block: { airkeys: { ...computed, shape: d.shape, chain: d.chain, request: d.request } }
	};
}

/**
 * The inspect body's SignThis or AirKeys request, read; null when the body carries neither (then
 * the body is inspected as it is). Throws 400 for one Elume does not explain.
 */
export function handedRequest(body: Record<string, unknown>): Handed | null {
	const given = HANDED_FIELDS.filter((f) => body[f] !== undefined);
	if (given.length === 0) return null;
	if (given.length > 1 || body.request !== undefined)
		throw new Problem(400, 'invalid_request', 'Send one of request, signthis and airkeys', {
			field: given[0]
		});
	return given[0] === 'signthis' ? signThis(body) : airKeys(body);
}

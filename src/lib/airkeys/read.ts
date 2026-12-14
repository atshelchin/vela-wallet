/**
 * An AirKeys `evm-sign` request: a wallet asks the AirKeys phone (an offline signer) to sign
 * EIP-712 typed data or an EIP-191 message with one of its Ethereum accounts. The phone signs it
 * blind: it computes the digest and shows its first 8 hex digits, and does not explain the data.
 * Elume reads the same request (the same Lumen Code, `airkeys-evm-sign.json`, or a link or a
 * paste), computes the same digest itself and shows the same digits, then explains the data.
 *
 * The message (AirKeys PROTOCOL §2 rules, the `evm-sign` envelope):
 *
 *   { "airkeys": 1, "type": "evm-sign", "id": "<1–64 of [A-Za-z0-9_-]>",
 *     "from": { "index": <0 … 2^31−1>, "address": "<EIP-55 checksummed>" },
 *     "typedData": { types, primaryType, domain, message }   ← eth_signTypedData_v4
 *     | "message": "0x<lowercase hex>" }                      ← personal_sign (EIP-191)
 *
 * Exactly one of `typedData` and `message` (a message of at least one byte); any other field, a
 * null, a wrong type or another version makes the whole message invalid (the phone never repairs
 * a request). At most 1 MiB of UTF-8 JSON, read as the phone's reader reads it (serde_json, with
 * a member twice in one object refused): every JSON number an exact integer (no fraction, no
 * exponent, no -0, at most 2^53 − 1 either way, so that JSON.parse here holds it exactly), no lone
 * surrogate in any string. The rules are AirKeys's (PROTOCOL §2, §10; its reader
 * core/wallet/src/evm_sign.rs and eip712.rs), applied here by Elume's own code; the account itself
 * (that `from` is this phone's account at that number) only the phone can check.
 * Decided by content, never by the file name. Pure and synchronous; no network, no storage.
 */
import { hexToBytes } from '#lib/vendor/signthis/core/bytes.ts';
import { RecipeError } from '#lib/vendor/signthis/core/errors.ts';
import { hasOwn, isPlainObject, type JsonObject } from '#lib/vendor/signthis/core/shape.ts';
import { knownNetwork } from '#lib/vendor/signthis/core/known.ts';
import { fromBase64Url, toBase64Url } from '#lib/signthis/read.ts';
import {
	checksummed,
	personalDigest,
	SAFE_DOMAIN_TYPE,
	SAFE_TX_TYPE,
	typedDataDigest
} from './typed-data.ts';

export { checksummed };

/** The file name AirKeys gives the request as a Lumen Code (by content, never by this name). */
export const AIRKEYS_FILE = 'airkeys-evm-sign.json';

/** AirKeys PROTOCOL §2: a message is at most 1 MiB. */
export const MAX_AIRKEYS_BYTES = 1024 * 1024;

/** Looked at as a possible AirKeys message up to twice the limit, so one just over it is refused as AirKeys's. */
const SHAPE_BYTES = 2 * MAX_AIRKEYS_BYTES;

const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true });

/**
 * Whether a parsed JSON value is shaped as an AirKeys message: an object with an `airkeys` member
 * and a string `type`. Loose on purpose (another version or type is still AirKeys's, read and
 * refused with its reason); never true of what else Elume reads: a JSON-RPC request, a deep
 * link's wrapper `{request}` or a SignThis request has no `airkeys` member.
 */
export function isAirKeysShape(value: unknown): boolean {
	return isPlainObject(value) && hasOwn(value, 'airkeys') && typeof value.type === 'string';
}

export function isAirKeysBytes(bytes: Uint8Array): boolean {
	if (bytes.length === 0 || bytes.length > SHAPE_BYTES) return false;
	try {
		return isAirKeysShape(JSON.parse(UTF8.decode(bytes)));
	} catch {
		return false;
	}
}

/** True when this text (the paste box) is an AirKeys message by shape. */
export function isAirKeysText(text: string): boolean {
	const t = text.trim();
	if (!t.startsWith('{')) return false;
	try {
		return isAirKeysShape(JSON.parse(t));
	} catch {
		return false;
	}
}

/** Why a message is not a valid `evm-sign` request (the token is shown as it is). */
export type Invalid =
	| 'too_large'
	| 'not_json'
	| 'member_twice'
	| 'bad_number'
	| 'lone_surrogate'
	| 'null_field'
	| 'version'
	| 'type'
	| 'unknown_field'
	| 'missing_field'
	| 'bad_id'
	| 'bad_from'
	| 'bad_index'
	| 'bad_address'
	| 'bad_checksum'
	| 'both_payloads'
	| 'no_payload'
	| 'bad_message'
	| 'bad_typed_data';

export interface Stopped {
	reason: Invalid;
	/** What the reason is about: a field, or the core's own reason for typed data it will not hash. */
	detail: string | null;
}

export interface SafeTxFacts {
	/** The Safe (the domain's verifyingContract), lowercase. */
	safe: string;
	/** The signed chain id, decimal; null when the domain signs none (Safe before v1.3.0). */
	chainId: string | null;
	to: string;
	/** wei, decimal. */
	value: string;
	operation: number;
	nonce: string;
	/** The data's length in bytes. */
	dataBytes: number;
}

export interface AirKeysRead {
	/** The bytes exactly as received. */
	bytes: Uint8Array;
	/** Set when the message is not a valid request: nothing to compare. */
	stopped: Stopped | null;
	id: string | null;
	/** The account the request names: `index` and its address as written (checksummed). */
	from: { index: number; address: string } | null;
	kind: 'typed' | 'message' | null;
	/** The digest the phone signs, lowercase `0x` hex (32 bytes); null when stopped. */
	digest: string | null;
	/** The first 4 bytes of the digest, 8 lowercase hex digits: what the phone shows. */
	digits: string | null;
	/** Typed data as received (the parsed JSON), for the engine. */
	typedData: JsonObject | null;
	primaryType: string | null;
	/** The signed domain, for what the panel says (lowercase verifyingContract, decimal chainId). */
	domain: { name: string | null; chainId: string | null; verifyingContract: string | null } | null;
	/** The signed chain's name in SignThis's own network table (#lib/vendor/signthis/core/known.ts). */
	network: string | null;
	/** Typed data that is exactly Safe's SafeTx with a Safe as verifyingContract: its digest is the safeTxHash. */
	safeTx: SafeTxFacts | null;
	/** The message, lowercase `0x` hex. */
	message: string | null;
	/**
	 * The message as the phone shows it (evm_sign.rs `readable`): its text when it is UTF-8 with no
	 * control character but a line break, tab or carriage return, each invisible character written
	 * out as ⟨U+XXXX⟩; null when it is shown as hex.
	 */
	messageText: string | null;
}

const TOP_FIELDS = ['airkeys', 'type', 'id', 'from', 'typedData', 'message'];
const ID = /^[A-Za-z0-9_-]{1,64}$/;
const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const MAX_INDEX = 2 ** 31 - 1;

/** Characters the phone writes out as ⟨U+XXXX⟩: invisible, or looking like a plain space (evm_sign.rs `invisible`). */
function invisible(c: number): boolean {
	return (
		c === 0x09 ||
		c === 0x0d ||
		c === 0xa0 ||
		c === 0xad ||
		c === 0x34f ||
		c === 0x61c ||
		c === 0x115f ||
		c === 0x1160 ||
		c === 0x1680 ||
		c === 0x17b4 ||
		c === 0x17b5 ||
		(c >= 0x180b && c <= 0x180f) ||
		(c >= 0x2000 && c <= 0x200f) ||
		(c >= 0x2028 && c <= 0x202f) ||
		(c >= 0x205f && c <= 0x206f) ||
		c === 0x3000 ||
		c === 0x3164 ||
		(c >= 0xe000 && c <= 0xf8ff) ||
		(c >= 0xfe00 && c <= 0xfe0f) ||
		c === 0xfeff ||
		c === 0xffa0 ||
		(c >= 0xfff0 && c <= 0xffff) ||
		(c >= 0x1d173 && c <= 0x1d17a) ||
		(c >= 0xe0000 && c <= 0xe0fff) ||
		c >= 0xf0000
	);
}

/** The message's text as the phone shows it, or null when it shows hex. */
export function messageText(bytes: Uint8Array): string | null {
	let text: string;
	try {
		text = UTF8.decode(bytes);
	} catch {
		return null;
	}
	let out = '';
	for (const ch of text) {
		const c = ch.codePointAt(0)!;
		// Rust's char::is_control: the C0 and C1 controls and DEL.
		if ((c < 0x20 || (c >= 0x7f && c <= 0x9f)) && c !== 0x0a && c !== 0x09 && c !== 0x0d)
			return null;
		out += invisible(c) ? `⟨U+${c.toString(16).toUpperCase().padStart(4, '0')}⟩` : ch;
	}
	return out;
}

/**
 * What serde_json and the phone's reader refuse but JSON.parse takes: a member twice in one
 * object, a number that is not an exact integer, a lone surrogate. JSON.parse has already
 * accepted the text, so only these are looked for. Null when there is none.
 */
export function strictJsonProblem(text: string): { reason: Invalid; detail: string } | null {
	const LONE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;
	const NUMBER = /-?(?:0|[1-9][0-9]*)(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?/y;
	const stack: ({ keys: Set<string>; key: boolean } | null)[] = [];
	let i = 0;
	while (i < text.length) {
		const c = text[i];
		const top = stack[stack.length - 1];
		if (c === '{') {
			stack.push({ keys: new Set(), key: true });
			i++;
		} else if (c === '[') {
			stack.push(null);
			i++;
		} else if (c === '}' || c === ']') {
			stack.pop();
			i++;
		} else if (c === ',') {
			if (top) top.key = true;
			i++;
		} else if (c === '"') {
			let j = i + 1;
			while (text[j] !== '"') j += text[j] === '\\' ? 2 : 1;
			const value = JSON.parse(text.slice(i, j + 1)) as string;
			if (LONE.test(value)) return { reason: 'lone_surrogate', detail: value.slice(0, 40) };
			if (top?.key) {
				if (top.keys.has(value)) return { reason: 'member_twice', detail: value.slice(0, 40) };
				top.keys.add(value);
				top.key = false;
			}
			i = j + 1;
		} else if (c === '-' || (c >= '0' && c <= '9')) {
			NUMBER.lastIndex = i;
			const token = NUMBER.exec(text)![0];
			const exact = /^-?(?:0|[1-9][0-9]*)$/.test(token) && token !== '-0';
			if (!exact || !Number.isSafeInteger(Number(token)))
				return { reason: 'bad_number', detail: token.slice(0, 40) };
			i += token.length;
		} else i++;
	}
	return null;
}

const stop = (out: AirKeysRead, reason: Invalid, detail: string | null = null): AirKeysRead => ({
	...out,
	stopped: { reason, detail }
});

function decimalOf(v: unknown): string | null {
	if (typeof v === 'number' && Number.isSafeInteger(v) && v >= 0) return String(v);
	if (typeof v === 'string' && /^[0-9]{1,78}$/.test(v)) return BigInt(v).toString();
	if (typeof v === 'string' && /^0x[0-9a-fA-F]{1,64}$/.test(v)) return BigInt(v).toString();
	return null;
}

const lower = (v: unknown): string | null =>
	typeof v === 'string' && ADDRESS.test(v) ? v.toLowerCase() : null;

/**
 * The SafeTx facts, when the typed data is exactly a Safe transaction as the phone says it is one:
 * the primary type is Safe's whole SafeTx type, under Safe's domain (chainId, verifyingContract).
 */
function safeTxOf(
	typedData: JsonObject,
	types: { encoded: string; domain: string }
): SafeTxFacts | null {
	if (types.encoded !== SAFE_TX_TYPE || types.domain !== SAFE_DOMAIN_TYPE) return null;
	const domain = typedData.domain as JsonObject;
	const m = typedData.message as JsonObject;
	const safe = lower(domain.verifyingContract);
	const to = lower(m.to);
	const value = decimalOf(m.value);
	const operation = decimalOf(m.operation);
	const nonce = decimalOf(m.nonce);
	if (!safe || !to || value === null || operation === null || nonce === null) return null;
	return {
		safe,
		chainId: hasOwn(domain, 'chainId') ? decimalOf(domain.chainId) : null,
		to,
		value,
		operation: Number(operation),
		nonce,
		dataBytes: typeof m.data === 'string' ? (m.data.length - 2) / 2 : 0
	};
}

/** Reads request bytes strictly. Never throws for any input: an invalid one has `stopped` set. */
export function readAirKeys(bytes: Uint8Array): AirKeysRead {
	const out: AirKeysRead = {
		bytes,
		stopped: null,
		id: null,
		from: null,
		kind: null,
		digest: null,
		digits: null,
		typedData: null,
		primaryType: null,
		domain: null,
		network: null,
		safeTx: null,
		message: null,
		messageText: null
	};
	if (bytes.length > MAX_AIRKEYS_BYTES) return stop(out, 'too_large');
	let o: JsonObject;
	let text: string;
	try {
		text = UTF8.decode(bytes);
		const parsed = JSON.parse(text) as unknown;
		if (!isPlainObject(parsed)) return stop(out, 'not_json');
		o = parsed;
	} catch {
		return stop(out, 'not_json');
	}
	const strict = strictJsonProblem(text);
	if (strict) return stop(out, strict.reason, strict.detail);
	if (o.airkeys !== 1) return stop(out, 'version', String(o.airkeys).slice(0, 20));
	if (o.type !== 'evm-sign') return stop(out, 'type', String(o.type).slice(0, 40));
	for (const key of Object.keys(o))
		if (!TOP_FIELDS.includes(key)) return stop(out, 'unknown_field', key.slice(0, 40));
	for (const key of Object.keys(o)) if (o[key] === null) return stop(out, 'null_field', key);
	for (const key of ['id', 'from']) if (!hasOwn(o, key)) return stop(out, 'missing_field', key);
	if (typeof o.id !== 'string' || !ID.test(o.id)) return stop(out, 'bad_id');
	out.id = o.id;

	const from = o.from;
	if (!isPlainObject(from)) return stop(out, 'bad_from');
	for (const key of Object.keys(from))
		if (key !== 'index' && key !== 'address')
			return stop(out, 'unknown_field', `from.${key.slice(0, 40)}`);
	if (!hasOwn(from, 'index')) return stop(out, 'missing_field', 'from.index');
	if (!hasOwn(from, 'address')) return stop(out, 'missing_field', 'from.address');
	const index = from.index;
	if (typeof index !== 'number' || !Number.isInteger(index) || index < 0 || index > MAX_INDEX)
		return stop(out, 'bad_index');
	const address = from.address;
	if (typeof address !== 'string' || !ADDRESS.test(address)) return stop(out, 'bad_address');
	if (checksummed(address) !== address) return stop(out, 'bad_checksum', address);
	out.from = { index, address };

	const typed = hasOwn(o, 'typedData');
	const message = hasOwn(o, 'message');
	if (typed && message) return stop(out, 'both_payloads');
	if (!typed && !message) return stop(out, 'no_payload');

	if (message) {
		out.kind = 'message';
		const m = o.message;
		let bytes: Uint8Array;
		try {
			if (typeof m !== 'string' || m === '0x') throw new Error();
			bytes = hexToBytes(m);
		} catch {
			return stop(out, 'bad_message');
		}
		out.message = m as string;
		out.messageText = messageText(bytes);
		out.digest = personalDigest(bytes);
		out.digits = out.digest.slice(2, 10);
		return out;
	}

	out.kind = 'typed';
	let types: { encoded: string; domain: string };
	let digest: string;
	try {
		const d = typedDataDigest(o.typedData);
		digest = d.digest;
		types = { encoded: d.encodedType, domain: d.domainType };
	} catch (error) {
		if (!(error instanceof RecipeError)) throw error;
		const detail = /^[a-z]+: ([a-z_0-9]+(?: \(.*\))?)$/s.exec(error.message)?.[1] ?? error.reason;
		return stop(out, 'bad_typed_data', detail.slice(0, 120));
	}
	const td = o.typedData as JsonObject;
	const domain = td.domain as JsonObject;
	out.typedData = td;
	out.primaryType = td.primaryType as string;
	out.digest = digest;
	out.digits = digest.slice(2, 10);
	out.domain = {
		name: typeof domain.name === 'string' ? domain.name : null,
		chainId: hasOwn(domain, 'chainId') ? decimalOf(domain.chainId) : null,
		verifyingContract: lower(domain.verifyingContract)
	};
	out.network = out.domain.chainId ? (knownNetwork(out.domain.chainId)?.name ?? null) : null;
	out.safeTx = safeTxOf(td, types);
	return out;
}

/** The AirKeys message in a URL fragment: `#r=<base64url(bytes)>`, as for a SignThis request. */
export function airKeysInFragment(hash: string): Uint8Array | null {
	const r = new URLSearchParams(hash.replace(/^#/, '')).get('r');
	if (!r) return null;
	const bytes = fromBase64Url(r);
	return bytes && isAirKeysBytes(bytes) ? bytes : null;
}

export function airKeysFragment(bytes: Uint8Array): string {
	return `r=${toBase64Url(bytes)}`;
}

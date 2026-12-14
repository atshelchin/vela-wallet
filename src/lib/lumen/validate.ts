/**
 * What a Lumen Code transfer may hand to the inspector: the bytes of one
 * JSON-RPC signing request, as UTF-8 text. Anything else is refused with a
 * reason the scan page shows. The file name the sender gave is only ever
 * displayed (escaped by the framework), never used as a path or a key.
 */

import { signThisReceived } from '#lib/signthis/received.ts';
import { airKeysReceived } from '#lib/airkeys/received.ts';

/** The most a received request may weigh. */
export const MAX_REQUEST_BYTES = 1024 * 1024;

/** The signing methods the core reads (elume_core::sign_request). */
export const SIGNING_METHODS: ReadonlySet<string> = new Set([
	'eth_sendTransaction',
	'eth_signTransaction',
	'eth_signTypedData',
	'eth_signTypedData_v1',
	'eth_signTypedData_v3',
	'eth_signTypedData_v4',
	'personal_sign',
	'eth_sign',
	'eth_sendUserOperation',
	'wallet_sendCalls'
]);

export type ReceivedProblem =
	| { code: 'empty' }
	| { code: 'too-large'; bytes: number }
	| { code: 'not-text' }
	| { code: 'not-json' }
	| { code: 'not-request' }
	| { code: 'method'; method: string }
	| { code: 'params' };

export interface ReceivedRequest {
	/** The request as received, exactly (it is what /inspect gets). */
	text: string;
	method: string;
	/** Optional settings sent with it, in the deep-link wrapper `{request, chain?, at?}`. */
	chain?: string;
	at?: string;
	appData?: string;
	/** A SignThis request (#lib/signthis/received.ts): its exact bytes, for /inspect's `#r=`. */
	signthis?: Uint8Array;
	/** An AirKeys message (#lib/airkeys/received.ts): its exact bytes, for /inspect's `#r=`. */
	airkeys?: Uint8Array;
}

export type Received =
	{ ok: true; value: ReceivedRequest } | { ok: false; problem: ReceivedProblem };

const fail = (problem: ReceivedProblem): Received => ({ ok: false, problem });

const UTF8 = new TextDecoder('utf-8', { fatal: true, ignoreBOM: false });

/** A string setting as given; a number setting by its own digits (never via a float). */
const setting = (value: unknown, raw: string | null): string | undefined =>
	typeof value === 'string' && value.trim() !== '' && value.length <= 200
		? value.trim()
		: typeof value === 'number' && raw !== null && /^\d{1,78}$/.test(raw)
			? raw
			: undefined;

/**
 * The exact text of a top-level member's value in a JSON object text, or
 * null. The text must already parse as JSON (this only finds spans: it
 * skips strings and nested brackets). A repeated key gives its last value,
 * as `JSON.parse` does, so what is checked is what is passed on.
 */
export function rawMember(text: string, key: string): string | null {
	let i = 0;
	const n = text.length;
	const ws = () => {
		while (i < n && /\s/.test(text[i])) i++;
	};
	const string = () => {
		const start = i++;
		while (i < n && text[i] !== '"') i += text[i] === '\\' ? 2 : 1;
		i++;
		return text.slice(start, i);
	};
	const value = () => {
		const start = i;
		if (text[i] === '"') {
			string();
			return text.slice(start, i);
		}
		let depth = 0;
		while (i < n) {
			const c = text[i];
			if (c === '"') {
				string();
				continue;
			}
			if (c === '{' || c === '[') depth++;
			else if (c === '}' || c === ']') {
				if (depth === 0) break;
				depth--;
				if (depth === 0) {
					i++;
					break;
				}
			} else if (c === ',' && depth === 0) break;
			i++;
		}
		return text.slice(start, i).trim();
	};
	let found: string | null = null;
	ws();
	if (text[i] !== '{') return null;
	i++;
	ws();
	if (text[i] === '}') return null;
	for (;;) {
		ws();
		if (text[i] !== '"') return null;
		const name = JSON.parse(string()) as string;
		ws();
		if (text[i] !== ':') return null;
		i++;
		ws();
		const v = value();
		if (name === key) found = v;
		ws();
		if (text[i] === '}') return found;
		if (text[i] !== ',') return null;
		i++;
	}
}

/** A JSON-RPC signing request: a known method and a params array. */
function requestProblem(value: unknown): ReceivedProblem | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return { code: 'not-request' };
	const o = value as Record<string, unknown>;
	if (typeof o.method !== 'string') return { code: 'not-request' };
	if (!SIGNING_METHODS.has(o.method)) return { code: 'method', method: o.method.slice(0, 80) };
	if (!Array.isArray(o.params) || o.params.length === 0) return { code: 'params' };
	return null;
}

/**
 * Reads received bytes as a signing request. Accepts the request itself
 * (`{"method": …, "params": […]}`) or the deep-link wrapper
 * (`{"request": <request or its text>, "chain"?, "at"?, "appData"?}`).
 */
export function readReceived(bytes: Uint8Array): Received {
	if (bytes.length === 0) return fail({ code: 'empty' });
	const signthis = signThisReceived(bytes);
	if (signthis) return signthis;
	const airkeys = airKeysReceived(bytes);
	if (airkeys) return airkeys;
	if (bytes.length > MAX_REQUEST_BYTES) return fail({ code: 'too-large', bytes: bytes.length });
	let text: string;
	try {
		text = UTF8.decode(bytes);
	} catch {
		return fail({ code: 'not-text' });
	}
	// A NUL or other control character (beyond whitespace) is not a JSON request's.
	// eslint-disable-next-line no-control-regex
	if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(text)) return fail({ code: 'not-text' });
	if (text.trim() === '') return fail({ code: 'empty' });
	let value: unknown;
	try {
		value = JSON.parse(text);
	} catch {
		return fail({ code: 'not-json' });
	}
	if (value && typeof value === 'object' && !Array.isArray(value) && 'request' in value) {
		const wrapper = value as Record<string, unknown>;
		let inner = wrapper.request;
		let innerText: string;
		if (typeof inner === 'string') {
			innerText = inner;
			try {
				inner = JSON.parse(inner);
			} catch {
				return fail({ code: 'not-json' });
			}
		} else {
			// The request as the sender wrote it, byte for byte: never parsed and
			// re-serialised (that would round integers above 2^53).
			const raw = rawMember(text, 'request');
			if (raw === null) return fail({ code: 'not-request' });
			innerText = raw;
		}
		const problem = requestProblem(inner);
		if (problem) return fail(problem);
		return {
			ok: true,
			value: {
				text: innerText,
				method: (inner as { method: string }).method,
				chain: setting(wrapper.chain, rawMember(text, 'chain')),
				at: setting(wrapper.at, rawMember(text, 'at')),
				appData: typeof wrapper.appData === 'string' ? wrapper.appData : undefined
			}
		};
	}
	const problem = requestProblem(value);
	if (problem) return fail(problem);
	return { ok: true, value: { text, method: (value as { method: string }).method } };
}

/** A sender's file name, for display only: printable, at most 80 characters. */
export function displayName(name: unknown): string {
	if (typeof name !== 'string') return '';
	// eslint-disable-next-line no-control-regex
	const clean = name.replace(/[\u0000-\u001f\u007f-\u009f‪-‮⁦-⁩]/g, '');
	return clean.length > 80 ? `${clean.slice(0, 79)}…` : clean;
}

/**
 * The deep-link format: `#r=<base64url of UTF-8 JSON>` with
 * `{ request, chain?, at?, appData? }`. A URL fragment is never sent to a
 * server, so the request stays in the browser.
 *
 * `request` is the JSON-RPC request, as its exact text (preferred: numbers
 * stay exact) or as an object. `chain` is a chain ID for a request that names
 * none, `at` a block number or a transaction hash (state just before it),
 * `appData` a CoW order's app data document, byte for byte.
 *
 * `request` may also be a transaction's hash or an explorer link to it: the link carries that
 * text only (never the request rebuilt from it), so opening it reads the chain again and cannot
 * be edited to say something about the chain that the chain does not; `moment: "now"` re-runs it
 * as if sent now (absent: just before it was mined).
 */
export interface Inspection {
	request: string;
	chain?: string;
	at?: string;
	appData?: string;
	/** A transaction entered by its hash: re-run as if sent now (absent: just before it was mined). */
	moment?: 'now';
}

function toBase64Url(text: string): string {
	const bytes = new TextEncoder().encode(text);
	let binary = '';
	for (let i = 0; i < bytes.length; i += 0x8000) {
		binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
	}
	return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(text: string): string {
	const b64 = text.replace(/-/g, '+').replace(/_/g, '/');
	const padded = b64 + '='.repeat((4 - (b64.length % 4)) % 4);
	const bytes = Uint8Array.from(atob(padded), (c) => c.charCodeAt(0));
	return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}

const optional = (value: unknown): string | undefined =>
	typeof value === 'string' && value !== ''
		? value
		: typeof value === 'number' && Number.isSafeInteger(value)
			? String(value)
			: undefined;

/** Reads `{request, chain?, at?, appData?}` from any object (a fragment, a postMessage). */
export function inspectionOf(value: unknown): Inspection | null {
	if (!value || typeof value !== 'object') return null;
	const o = value as Record<string, unknown>;
	const request =
		typeof o.request === 'string'
			? o.request
			: o.request && typeof o.request === 'object'
				? JSON.stringify(o.request, null, 2)
				: null;
	if (!request) return null;
	return {
		request,
		chain: optional(o.chain),
		at: optional(o.at),
		appData: optional(o.appData),
		...(o.moment === 'now' ? { moment: 'now' as const } : {})
	};
}

export function encodeInspection(i: Inspection): string {
	const payload: Record<string, string> = { request: i.request };
	if (i.chain) payload.chain = i.chain;
	if (i.at) payload.at = i.at;
	if (i.appData) payload.appData = i.appData;
	if (i.moment === 'now') payload.moment = 'now';
	return `r=${toBase64Url(JSON.stringify(payload))}`;
}

/**
 * The text of one member of a JSON object, exactly as written (a nested
 * object's bytes, its integers beyond 2^53 included), or null. Only the top
 * level is searched; the text must already be valid JSON.
 */
export function rawMember(json: string, key: string): string | null {
	let i = json.indexOf('{');
	if (i < 0) return null;
	i++;
	const ws = () => {
		while (i < json.length && /\s/.test(json[i])) i++;
	};
	const string = () => {
		const start = i++;
		while (i < json.length) {
			if (json[i] === '\\') i += 2;
			else if (json[i++] === '"') break;
		}
		return json.slice(start, i);
	};
	const value = () => {
		const start = i;
		let depth = 0;
		while (i < json.length) {
			const c = json[i];
			if (c === '"') {
				string();
				if (depth === 0) break;
				continue;
			}
			if (c === '{' || c === '[') depth++;
			else if (c === '}' || c === ']') {
				if (depth === 0) break;
				if (--depth === 0) {
					i++;
					break;
				}
			} else if (c === ',' && depth === 0) break;
			i++;
		}
		return json.slice(start, i).trim();
	};
	while (i < json.length) {
		ws();
		if (json[i] !== '"') return null;
		const name = JSON.parse(string()) as string;
		ws();
		if (json[i] !== ':') return null;
		i++;
		ws();
		const v = value();
		if (name === key) return v;
		ws();
		if (json[i] === ',') i++;
		else return null;
	}
	return null;
}

/** The inspection in a URL fragment (`#r=…`), or null if there is none or it does not decode. */
export function decodeFragment(hash: string): Inspection | null {
	const params = new URLSearchParams(hash.replace(/^#/, ''));
	const r = params.get('r');
	if (!r) return null;
	try {
		const text = fromBase64Url(r);
		const parsed = JSON.parse(text) as Record<string, unknown>;
		// A request given as an object: carried as its own text, byte for byte, so
		// integers beyond 2^53 are not rounded by a parse and re-serialise.
		if (parsed && typeof parsed.request === 'object' && parsed.request !== null) {
			const raw = rawMember(text, 'request');
			if (raw) return inspectionOf({ ...parsed, request: raw });
		}
		return inspectionOf(parsed);
	} catch {
		return null;
	}
}

export function linkTo(path: string, i: Inspection): string {
	return `${location.origin}${path}#${encodeInspection(i)}`;
}

/** A chain id as an EIP-1193 quantity ("1" or "0x1" → "0x1"); null when it is not one. */
function chainHex(chain: string): string | null {
	const c = chain.trim();
	if (/^0x[0-9a-fA-F]{1,16}$/.test(c)) return `0x${BigInt(c).toString(16)}`;
	if (/^\d{1,19}$/.test(c)) return `0x${BigInt(c).toString(16)}`;
	return null;
}

/**
 * The wallet's chain beside typed data (core round 20, `TypedData.wallet_chain`): a link or an
 * embedding page that names a chain is the wallet asking, so a typed-data request in an envelope
 * (`{ "method": "eth_signTypedData…", "params": … }`) that states no `chainId` of its own carries
 * that one as its envelope's `chainId` — what the core compares the domain's chain with. Every
 * other request, and one that already states a `chainId`, is returned byte for byte.
 */
export function withWalletChain(request: string, chain: string | undefined): string {
	if (!chain) return request;
	const hex = chainHex(chain);
	if (!hex) return request;
	const text = request.trim();
	if (!text.startsWith('{')) return request;
	try {
		JSON.parse(text);
	} catch {
		return request;
	}
	const method = rawMember(text, 'method');
	if (!method || !/^"eth_signTypedData(_v[34])?"$/.test(method)) return request;
	if (rawMember(text, 'chainId') !== null) return request;
	const at = request.indexOf('{') + 1;
	return `${request.slice(0, at)}"chainId":"${hex}",${request.slice(at)}`;
}

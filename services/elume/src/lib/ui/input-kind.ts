/**
 * What was pasted, when it is not a request (D3, round u23): read here, before the core is asked
 * and before anything is sent anywhere, so each is met as what it is.
 *
 * - `address`: a bare 20-byte address (with or without 0x): an address, not a request.
 * - `key`: 64 hex digits without 0x, the form a private key is shown in. It is never sent: the
 *   reader is told plainly, and may look it up as a transaction hash by choice.
 * - `oddHex`: hex with an odd number of digits: cut short.
 * - `signIn`: a Sign-In with Ethereum (EIP-4361) message: read as a `personal_sign` request at once,
 *   signed by the account the message names.
 * - `text`: plain text that is not JSON, hex, a hash or a link: offered as a message to sign.
 *
 * Anything else (JSON, call data, a transaction hash with 0x, an explorer link) goes to the core.
 */
export type InputKind =
	| { kind: 'address'; address: string }
	| { kind: 'key'; hex: string }
	| { kind: 'oddHex'; digits: number }
	| { kind: 'signIn'; request: string }
	| { kind: 'text'; text: string; names: string[] };

const HEX = /^(0x)?[0-9a-fA-F]+$/;
const ADDRESS_IN_TEXT = /0x[0-9a-fA-F]{40}(?![0-9a-fA-F])/g;
/** EIP-4361: the first line ends so, the second is the account. */
const SIGN_IN =
	/^[^\n]+ wants you to sign in with your Ethereum account:\r?\n(0x[0-9a-fA-F]{40})\s*(\r?\n|$)/;

/** UTF-8 bytes as 0x-hex: how a wallet passes a text message to `personal_sign`. */
export function textHex(text: string): string {
	return `0x${[...new TextEncoder().encode(text)].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

/** A `personal_sign` request for `text`, signed by `signer` (the core needs a signer: core request u23-3). */
export const personalSign = (text: string, signer: string): string =>
	JSON.stringify({ method: 'personal_sign', params: [textHex(text), signer] }, null, 2);

/** What the input is when it is not something the core reads; null when it is for the core. */
export function inputKind(input: string): InputKind | null {
	const s = input.trim();
	if (!s) return null;
	const first = s[0];
	// JSON, a quoted string, a link: the core's.
	if (first === '{' || first === '[' || first === '"' || /^https?:\/\//i.test(s)) return null;
	if (HEX.test(s)) {
		const digits = s.replace(/^0x/i, '').length;
		if (digits === 40) return { kind: 'address', address: s.startsWith('0x') ? s : `0x${s}` };
		if (digits === 64 && !/^0x/i.test(s)) return { kind: 'key', hex: s };
		if (digits % 2 === 1) return { kind: 'oddHex', digits };
		// Call data, a transaction hash (0x…): the core's.
		return null;
	}
	const signIn = SIGN_IN.exec(s.replace(/^\uFEFF/, ''));
	if (signIn) return { kind: 'signIn', request: personalSign(s, signIn[1]) };
	// Anything else that is not JSON: text. The addresses it names (a signer may be one of them).
	const seen = new Map<string, string>();
	for (const a of s.match(ADDRESS_IN_TEXT) ?? [])
		if (!seen.has(a.toLowerCase())) seen.set(a.toLowerCase(), a);
	const names = [...seen.values()];
	return { kind: 'text', text: s, names };
}

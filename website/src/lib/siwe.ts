// The sign-in message, exactly as server/src/api/auth.rs `message` writes it (EIP-4361). Its domain and URI are
// the hosted login page's, as /v1/auth/nonce reports them (sub3.dev in production).

import { getAddress, toHex } from 'viem';

// With `grant` (/login?key=…, INTERFACES.md §3.2) the statement says the key the site keeps may act for the user
// until `expiresAt`, the message expires then, and the key is its second resource: auth.rs `message_with_key`.
// With `grant.use` (/login?key=…&use=…) the key may be used outside the browser: the statement names the site's label
// for it, and the label is the third resource: auth.rs `message_with_key_use`.
export function signInMessage(
	login: { domain: string; uri: string },
	address: string,
	site: string,
	chainId: number,
	nonce: string,
	issuedAt: string,
	grant?: { key: string; expiresAt: string; use?: string }
): string {
	return [
		`${login.domain} wants you to sign in with your Ethereum account:`,
		getAddress(address),
		'',
		grant?.use
			? `Sign in to ${site} with sub3, and let its "${grant.use}" key, which may be used outside this browser, act for you there until ${grant.expiresAt}.`
			: grant
				? `Sign in to ${site} with sub3, and let the key it keeps in this browser act for you there until ${grant.expiresAt}.`
				: `Sign in to ${site} with sub3.`,
		'',
		`URI: ${login.uri}`,
		'Version: 1',
		`Chain ID: ${chainId}`,
		`Nonce: ${nonce}`,
		`Issued At: ${issuedAt}`,
		...(grant ? [`Expiration Time: ${grant.expiresAt}`] : []),
		'Resources:',
		`- ${site}`,
		...(grant ? [`- urn:sub3:key:${grant.key}`] : []),
		...(grant?.use ? [`- urn:sub3:key-use:${grant.use}`] : [])
	].join('\n');
}

/** How long a key may act for the user: auth.rs KEY_LIFETIME. */
export const KEY_LIFETIME = 30 * 24 * 60 * 60;

/** How many days a key with a use may act for the user: 30 unless the site asks (`days`), at most 366 (auth.rs
 * KEY_USE_LIFETIME). */
export const KEY_USE_DAYS = 30;
export const KEY_USE_MAX_DAYS = 366;

/** A key as `/login?key=` takes it: `ed25519:` and an unpadded base64url 32-byte public key (auth.rs `is_key`). */
export function isKey(key: string): boolean {
	return /^ed25519:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(key);
}

/** A use label as `/login?use=` takes it: 1 to 32 lowercase letters, digits and hyphens, a hyphen neither first nor
 * last (auth.rs `is_key_use`). */
export function isKeyUse(label: string): boolean {
	return /^[a-z0-9](?:[a-z0-9-]{0,30}[a-z0-9])?$/.test(label);
}

/** What `/login` is asked to let act for the user: a key, the site's label for it, and for how long (seconds). */
export type KeyRequest = { key: string; use?: string; lifetime: number };

/**
 * `/login`'s `key`, `use` and `days` (INTERFACES.md §3.2): nothing asked (`null`), a key to let act, or the message
 * that says why the page refuses before anything is signed. Without `use` it is the browser key, as before; `days`
 * only goes with `use`, `use` only with `key`, and `days` is written as a plain whole number.
 */
export function keyRequest(
	params: URLSearchParams
): KeyRequest | null | { refused: 'keyInvalid' | 'keyUseInvalid' } {
	const key = params.get('key');
	const use = params.get('use');
	const days = params.get('days');
	if (key !== null && !isKey(key)) return { refused: 'keyInvalid' };
	if (use === null) {
		if (days !== null) return { refused: 'keyUseInvalid' };
		return key === null ? null : { key, lifetime: KEY_LIFETIME };
	}
	if (key === null || !isKeyUse(use)) return { refused: 'keyUseInvalid' };
	const count = days === null ? KEY_USE_DAYS : /^[1-9][0-9]{0,2}$/.test(days) ? Number(days) : 0;
	if (count < 1 || count > KEY_USE_MAX_DAYS) return { refused: 'keyUseInvalid' };
	return { key, use, lifetime: count * 24 * 60 * 60 };
}

/** `seconds` after `issuedAt` (RFC 3339, whole seconds, UTC), as auth.rs `format_time` writes it. */
export function later(issuedAt: string, seconds: number): string {
	return new Date(Date.parse(issuedAt) + seconds * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** personal_sign takes the message as hex bytes (WalletPair evm.md §2). */
export function messageHex(message: string): `0x${string}` {
	return toHex(message);
}

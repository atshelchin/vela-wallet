// The sign-in message, exactly as server/src/api/auth.rs `message` writes it (EIP-4361). Its domain and URI are
// the hosted login page's, as /v1/auth/nonce reports them (sub3.dev in production).

import { getAddress, toHex } from 'viem';

// With `grant` (/login?key=…, INTERFACES.md §3.2) the statement says the key the site keeps may act for the user
// until `expiresAt`, the message expires then, and the key is its second resource: auth.rs `message_with_key`.
export function signInMessage(
	login: { domain: string; uri: string },
	address: string,
	site: string,
	chainId: number,
	nonce: string,
	issuedAt: string,
	grant?: { key: string; expiresAt: string }
): string {
	return [
		`${login.domain} wants you to sign in with your Ethereum account:`,
		getAddress(address),
		'',
		grant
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
		...(grant ? [`- urn:sub3:key:${grant.key}`] : [])
	].join('\n');
}

/** How long a key may act for the user: auth.rs KEY_LIFETIME. */
export const KEY_LIFETIME = 30 * 24 * 60 * 60;

/** A key as `/login?key=` takes it: `ed25519:` and an unpadded base64url 32-byte public key (auth.rs `is_key`). */
export function isKey(key: string): boolean {
	return /^ed25519:[A-Za-z0-9_-]{42}[AEIMQUYcgkosw048]$/.test(key);
}

/** `seconds` after `issuedAt` (RFC 3339, whole seconds, UTC), as auth.rs `format_time` writes it. */
export function later(issuedAt: string, seconds: number): string {
	return new Date(Date.parse(issuedAt) + seconds * 1000).toISOString().replace(/\.\d{3}Z$/, 'Z');
}

/** personal_sign takes the message as hex bytes (WalletPair evm.md §2). */
export function messageHex(message: string): `0x${string}` {
	return toHex(message);
}

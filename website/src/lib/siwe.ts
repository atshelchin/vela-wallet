// The sign-in message, exactly as server/src/api/auth.rs `message` writes it (EIP-4361). Its domain and URI are
// the hosted login page's, as /v1/auth/nonce reports them (sub3.dev in production).

import { getAddress, toHex } from 'viem';

export function signInMessage(
	login: { domain: string; uri: string },
	address: string,
	site: string,
	chainId: number,
	nonce: string,
	issuedAt: string
): string {
	return [
		`${login.domain} wants you to sign in with your Ethereum account:`,
		getAddress(address),
		'',
		`Sign in to ${site} with sub3.`,
		'',
		`URI: ${login.uri}`,
		'Version: 1',
		`Chain ID: ${chainId}`,
		`Nonce: ${nonce}`,
		`Issued At: ${issuedAt}`,
		'Resources:',
		`- ${site}`
	].join('\n');
}

/** personal_sign takes the message as hex bytes (WalletPair evm.md §2). */
export function messageHex(message: string): `0x${string}` {
	return toHex(message);
}

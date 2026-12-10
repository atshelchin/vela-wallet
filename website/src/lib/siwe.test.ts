import { describe, expect, it } from 'vitest';
import { getAddress } from 'viem';
import { isKey, KEY_LIFETIME, later, signInMessage } from './siwe.ts';

// The same message server/src/api/auth.rs `a_key_the_site_keeps` builds: the two must agree byte for byte.
const login = { domain: 'sub3.dev', uri: 'https://sub3.dev/login' };
const address = '0x1a642f0e3c3af545e7acbd38b07251b3990914f1';
const nonce = 'n'.repeat(64);
const key = `ed25519:${'A'.repeat(42)}E`;

describe('sign-in message', () => {
	it('is unchanged without a key', () => {
		expect(
			signInMessage(login, address, 'https://app.example', 5042, nonce, '2026-10-27T15:06:40Z')
		).toBe(
			[
				'sub3.dev wants you to sign in with your Ethereum account:',
				getAddress(address),
				'',
				'Sign in to https://app.example with sub3.',
				'',
				'URI: https://sub3.dev/login',
				'Version: 1',
				'Chain ID: 5042',
				`Nonce: ${nonce}`,
				'Issued At: 2026-10-27T15:06:40Z',
				'Resources:',
				'- https://app.example'
			].join('\n')
		);
	});

	it('says what a key may do, and until when', () => {
		const issuedAt = '2026-10-27T15:06:40Z';
		const expiresAt = later(issuedAt, KEY_LIFETIME);
		expect(expiresAt).toBe('2026-11-26T15:06:40Z');
		expect(
			signInMessage(login, address, 'https://app.example', 5042, nonce, issuedAt, {
				key,
				expiresAt
			})
		).toBe(
			[
				'sub3.dev wants you to sign in with your Ethereum account:',
				getAddress(address),
				'',
				'Sign in to https://app.example with sub3, and let the key it keeps in this browser act for you there until 2026-11-26T15:06:40Z.',
				'',
				'URI: https://sub3.dev/login',
				'Version: 1',
				'Chain ID: 5042',
				`Nonce: ${nonce}`,
				'Issued At: 2026-10-27T15:06:40Z',
				'Expiration Time: 2026-11-26T15:06:40Z',
				'Resources:',
				'- https://app.example',
				`- urn:sub3:key:${key}`
			].join('\n')
		);
	});

	it('takes only 32-byte Ed25519 keys', () => {
		expect(isKey(key)).toBe(true);
		expect(isKey(`ed25519:${'_'.repeat(42)}w`)).toBe(true);
		expect(isKey(`ed25519:${'A'.repeat(42)}B`)).toBe(false); // spare bits set
		expect(isKey(`ed25519:${'A'.repeat(43)}A`)).toBe(false);
		expect(isKey(`x25519:${'A'.repeat(43)}`)).toBe(false);
		expect(isKey(`ed25519:${'A'.repeat(42)}=`)).toBe(false);
	});
});

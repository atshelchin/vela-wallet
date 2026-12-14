import { describe, expect, it } from 'vitest';
import { getAddress } from 'viem';
import {
	isKey,
	isKeyUse,
	KEY_LIFETIME,
	keyRequest,
	later,
	signInMessage,
	type KeyRequest
} from './siwe.ts';

// server/src/api/auth.rs KEY_USE_EXAMPLE and BROWSER_KEY_EXAMPLE, the same text: the worked example of a key with a
// use (INTERFACES.md §2.8), and the browser-key message for the same inputs, which a use must not change.
const KEY_USE_EXAMPLE = `sub3.dev wants you to sign in with your Ethereum account:
0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A

Sign in to https://app.example with sub3, and let its "acp-agent" key, which may be used outside this browser, act for you there until 2027-10-27T15:06:40Z.

URI: https://sub3.dev/login
Version: 1
Chain ID: 5042
Nonce: 000000006ae0be00060606060606060606060606380064e553afa72878030c39
Issued At: 2026-10-27T15:06:40Z
Expiration Time: 2027-10-27T15:06:40Z
Resources:
- https://app.example
- urn:sub3:key:ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw
- urn:sub3:key-use:acp-agent`;

const BROWSER_KEY_EXAMPLE = `sub3.dev wants you to sign in with your Ethereum account:
0x19E7E376E7C213B7E7e7e46cc70A5dD086DAff2A

Sign in to https://app.example with sub3, and let the key it keeps in this browser act for you there until 2026-11-26T15:06:40Z.

URI: https://sub3.dev/login
Version: 1
Chain ID: 5042
Nonce: 000000006ae0be00060606060606060606060606380064e553afa72878030c39
Issued At: 2026-10-27T15:06:40Z
Expiration Time: 2026-11-26T15:06:40Z
Resources:
- https://app.example
- urn:sub3:key:ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw`;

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

	it('names the use of a key that may be used outside the browser, as the server writes it', () => {
		const example = {
			address: '0x19e7e376e7c213b7e7e7e46cc70a5dd086daff2a',
			nonce: '000000006ae0be00060606060606060606060606380064e553afa72878030c39',
			key: 'ed25519:6kpsY-KcUgq-9VB7Ey7F-ZVHdq6-vnuSQh7qaRRG0iw',
			issuedAt: '2026-10-27T15:06:40Z'
		};
		const write = (grant: { key: string; expiresAt: string; use?: string }) =>
			signInMessage(
				login,
				example.address,
				'https://app.example',
				5042,
				example.nonce,
				example.issuedAt,
				grant
			);
		const year = keyRequest(
			new URLSearchParams({ key: example.key, use: 'acp-agent', days: '365' })
		) as KeyRequest;
		expect(
			write({ key: year.key, use: year.use, expiresAt: later(example.issuedAt, year.lifetime) })
		).toBe(KEY_USE_EXAMPLE);
		// Without a use: the browser key's message, byte for byte as before.
		const browser = keyRequest(new URLSearchParams({ key: example.key })) as KeyRequest;
		expect(browser).toEqual({ key: example.key, lifetime: KEY_LIFETIME });
		expect(write({ key: browser.key, expiresAt: later(example.issuedAt, browser.lifetime) })).toBe(
			BROWSER_KEY_EXAMPLE
		);
		expect(write({ key: example.key, use: undefined, expiresAt: '2026-11-26T15:06:40Z' })).toBe(
			BROWSER_KEY_EXAMPLE
		);
	});

	it('takes key, use and days only together, and refuses the rest before anything is signed', () => {
		const ask = (query: string) => keyRequest(new URLSearchParams(query));
		expect(ask('')).toBe(null);
		expect(ask('merchant=acme&lang=ja')).toBe(null);
		expect(ask(`key=${key}`)).toEqual({ key, lifetime: KEY_LIFETIME });
		expect(ask(`key=${key}&use=acp-agent`)).toEqual({
			key,
			use: 'acp-agent',
			lifetime: 30 * 86_400
		});
		expect(ask(`key=${key}&use=a&days=1`)).toEqual({ key, use: 'a', lifetime: 86_400 });
		expect(ask(`key=${key}&use=a&days=366`)).toEqual({ key, use: 'a', lifetime: 366 * 86_400 });
		// a malformed key, as before
		expect(ask('key=ed25519:abc')).toEqual({ refused: 'keyInvalid' });
		expect(ask('key=ed25519:abc&use=a')).toEqual({ refused: 'keyInvalid' });
		expect(ask('key=')).toEqual({ refused: 'keyInvalid' });
		// days without use, use without key, a malformed use or days
		for (const query of [
			`key=${key}&days=30`,
			'days=30',
			'use=acp-agent',
			'use=acp-agent&days=30',
			`key=${key}&use=`,
			`key=${key}&use=-a`,
			`key=${key}&use=a-`,
			`key=${key}&use=Agent`,
			`key=${key}&use=acp_agent`,
			`key=${key}&use=${'a'.repeat(33)}`,
			`key=${key}&use=a&days=`,
			`key=${key}&use=a&days=0`,
			`key=${key}&use=a&days=367`,
			`key=${key}&use=a&days=030`,
			`key=${key}&use=a&days=1.5`,
			`key=${key}&use=a&days=-1`,
			`key=${key}&use=a&days=%2B30`,
			`key=${key}&use=a&days=%2030`,
			`key=${key}&use=a&days=1e2`
		])
			expect(ask(query), query).toEqual({ refused: 'keyUseInvalid' });
	});

	it('takes use labels of 1 to 32 lowercase letters, digits and inner hyphens', () => {
		for (const good of ['a', '0', 'acp-agent', 'a--b', 'z'.repeat(32)])
			expect(isKeyUse(good), good).toBe(true);
		for (const bad of ['', '-', '-a', 'a-', 'A', 'a_b', 'a.b', 'a b', 'é', 'z'.repeat(33)])
			expect(isKeyUse(bad), bad).toBe(false);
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

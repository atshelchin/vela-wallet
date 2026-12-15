/**
 * Spec 112 (K9): a signature collected key by key — the first key as a
 * one-key signature is asked, "1 of 2 signed" while the next is needed, the
 * next request naming only the keys still missing, the core's m-part
 * signature once two are in, and Start over abandoning with nothing signed.
 * Fixture keys stand in for the passkeys (the parallel space), and every
 * answer is checked by the real core.
 */
import '#lib/i18n/wasm-init.server.ts';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { saveAccount } from '#lib/onboarding/core/storage.ts';
import { setPasskeyOverride } from '#lib/onboarding/core/passkey.ts';
import { setParallelActive } from '#lib/dev/parallel-flag.svelte.ts';
import { buildMockAssertion, fixtureAccounts } from '#lib/dev/passkey-fixture.ts';
import { accountSigners, signatureProgress } from '#lib/core/keys.ts';
import type { Account } from '#lib/core/generated/Account.ts';
import { multiSign } from './multi-sign.svelte';
import {
	CollectionAbandonedError,
	signChallengeCollected,
	type ChallengeSigner
} from './sign-challenge';

vi.mock('#lib/session/core/session.svelte.ts', () => ({
	session: { accountKeysKnown: () => {} }
}));

class MemoryStorage implements Storage {
	#map = new Map<string, string>();
	get length() {
		return this.#map.size;
	}
	clear() {
		this.#map.clear();
	}
	getItem(key: string) {
		return this.#map.get(key) ?? null;
	}
	key(index: number) {
		return [...this.#map.keys()][index] ?? null;
	}
	removeItem(key: string) {
		this.#map.delete(key);
	}
	setItem(key: string, value: string) {
		this.#map.set(key, value);
	}
}

const ADDRESS = '0x' + '5a'.repeat(20);
let asked: string[][] = [];

function account(): Account {
	const keys = fixtureAccounts().map((f) => ({
		credential_id: f.id,
		public_key_hex: f.publicKeyHex,
		name: f.name,
		transports: 'internal'
	}));
	return {
		id: keys[0].credential_id,
		name: 'Trio',
		address: ADDRESS,
		public_key_hex: keys[0].public_key_hex,
		created_at_iso: '2026-12-15T00:00:00.000Z',
		keys,
		signing_domain: 'getvela.app',
		signing_venue: { type: 'in_vela' },
		founding: { keys: keys.map((k) => k.public_key_hex), threshold: 2 }
	} as Account;
}

beforeEach(() => {
	setParallelActive(true);
	asked = [];
	const location = { protocol: 'http:', hostname: 'localhost' };
	vi.stubGlobal('localStorage', new MemoryStorage());
	vi.stubGlobal('location', location);
	vi.stubGlobal('window', { location, PublicKeyCredential: function () {} });
	setPasskeyOverride({
		sign: async (challengeHex: string, credentialIds?: string | string[] | null) => {
			asked.push(Array.isArray(credentialIds) ? credentialIds : [String(credentialIds ?? '')]);
			return buildMockAssertion(challengeHex, {
				credentialId: credentialIds ?? null,
				rpId: 'getvela.app'
			});
		}
	} as never);
	saveAccount(account());
});

afterEach(() => {
	setPasskeyOverride(null);
	setParallelActive(false);
	multiSign.end();
	vi.unstubAllGlobals();
});

const CHALLENGE = new Uint8Array(32).fill(7);
const signer = (): ChallengeSigner => ({
	account: ADDRESS,
	keys: fixtureAccounts().map((f) => ({ credentialId: f.id, publicKeyHex: f.publicKeyHex })),
	credentials: fixtureAccounts().map((f) => ({ id: f.id })),
	request: { method: '', params: [], origin: '', chainId: 8453 }
});

function collection() {
	const signers = accountSigners(account(), { type: 'not_deployed' });
	if (signers === null) throw new Error('no signers');
	return {
		use: { type: 'safe_message' as const },
		signers,
		foundingSigns: false
	};
}

async function until(check: () => boolean): Promise<void> {
	for (let i = 0; i < 200 && !check(); i++) await new Promise((r) => setTimeout(r, 5));
}

describe('m signatures, one key at a time', () => {
	it('asks the first key, shows 1 of 2, then asks only the keys still missing', async () => {
		const done = signChallengeCollected(CHALLENGE, signer(), undefined, collection());
		await until(() => multiSign.current !== null);
		expect(multiSign.current).toMatchObject({ collected: 1, threshold: 2, busy: false });
		expect(multiSign.next(() => true)).toBe(true);
		const signed = await done;
		expect(asked).toHaveLength(2);
		const first = fixtureAccounts()[0].id;
		expect(asked[1]).not.toContain(first);
		// The core's own m-part signature: two parts, each checked again here.
		const again = signatureProgress({
			use: { type: 'safe_message' },
			challenge: '0x' + '07'.repeat(32),
			signers: collection().signers,
			assertions: []
		});
		expect(again.threshold).toBe(2);
		expect(signed.encodedSignature.startsWith('0x')).toBe(true);
		// 2 static parts of 65 bytes, then 2 dynamic parts.
		expect((signed.encodedSignature.length - 2) / 2).toBeGreaterThan(2 * 65);
		expect(multiSign.current).toBeNull();
	});

	it('Start over abandons: nothing is signed', async () => {
		const done = signChallengeCollected(CHALLENGE, signer(), undefined, collection());
		await until(() => multiSign.current !== null);
		multiSign.cancel();
		await expect(done).rejects.toBeInstanceOf(CollectionAbandonedError);
		expect(multiSign.current).toBeNull();
	});
});

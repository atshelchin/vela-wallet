/**
 * Spec 112 phase 2: the web's door to the core's m-of-n rules, held to
 * VELA-ACCOUNT-001's own vectors — the 2-of-3 address, the signature put
 * together key by key, the dummy, the window, and the stored account's
 * founding set and signers.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Account } from '#lib/core/generated/Account.ts';
import { computeWebauthnSignerAddress } from '#lib/core/kernels.ts';
import {
	accountKeysState,
	accountSigners,
	accountWithCurrent,
	dummySignature,
	mOfNAccount,
	signatureProgress,
	userOpValidityWindowFor,
	type OwnerSet
} from './keys';

const SPEC = join(import.meta.dirname, '../../../../../docs/spec/VELA-ACCOUNT-001');
const vectors = JSON.parse(readFileSync(join(SPEC, 'vectors.json'), 'utf8'));
const m = vectors.mOfN;
const strip = (hex: string) => hex.replace(/^0x/, '').toLowerCase();
const owners: OwnerSet = {
	threshold: m.threshold,
	owners: m.owners.owners.map((o: { address: string; key: string; kind: string }) => ({
		address: o.address,
		kind: o.kind,
		key: strip(o.key)
	}))
};

function account(over: Partial<Account> = {}): Account {
	const keys = m.foundingOrder.map((k: string, i: number) => ({
		credential_id: `c${i}`,
		public_key_hex: strip(k),
		name: `Key ${i + 1}`,
		transports: 'internal'
	}));
	return {
		id: 'c0',
		name: 'Duo',
		address: m.address,
		public_key_hex: keys[0].public_key_hex,
		created_at_iso: '2026-12-15T00:00:00.000Z',
		keys,
		signing_domain: 'getvela.app',
		signing_venue: { type: 'signthis', channel: 'web' },
		...over
	} as Account;
}

describe('the m-of-n account (K2)', () => {
	it('is the vector address, and m = 1 is the address every account had', () => {
		expect(mOfNAccount(m.keysAsGiven, 2).address).toBe(m.address);
		expect(mOfNAccount(m.keysAsGiven, 1).address).toBe(m.addressWithThreshold1);
	});
});

describe('a signature collected key by key (K8, K9)', () => {
	const op = m.userOperation;
	const assertions = op.assertions.map(
		(a: {
			label: string;
			authenticatorData: string;
			clientDataJSON: string;
			signatureDer: string;
		}) => ({
			public_key_hex: strip(
				vectors.testKeys.find((k: { label: string }) => k.label === a.label).publicKey
			),
			authenticator_data: a.authenticatorData,
			client_data_json: '0x' + Buffer.from(a.clientDataJSON).toString('hex'),
			signature_der: a.signatureDer
		})
	);
	const request = (n: number) => ({
		use: {
			type: 'user_operation' as const,
			valid_after: op.validAfter,
			valid_until: op.validUntil
		},
		challenge: op.safeOpHash,
		signers: owners,
		assertions: assertions.slice(0, n)
	});

	it('names what is missing after one key, and the vector signature after two', () => {
		const one = signatureProgress(request(1));
		expect([one.collected, one.threshold]).toEqual([1, 2]);
		expect(one.signature).toBeUndefined();
		expect(one.missing_keys).toHaveLength(2);
		const two = signatureProgress(request(2));
		expect(two.collected).toBe(2);
		expect(two.signature).toBe(op.signature);
	});

	it('refuses the same key twice', () => {
		const twice = signatureProgress({ ...request(1), assertions: [assertions[0], assertions[0]] });
		expect(twice.collected).toBe(1);
		expect(twice.refused).toEqual([{ index: 1, reason: 'duplicate' }]);
	});
});

describe('the estimate and the window (B6, K10)', () => {
	it('the dummy has m parts, as the vector', () => {
		const d = m.dummySignature;
		expect(
			dummySignature({
				signers: owners,
				rpId: d.rpId,
				clientDataFields: d.clientDataFields,
				forOperation: true
			})
		).toBe(d.signature);
	});

	it('m = 1 keeps 30 minutes; m > 1 a day', () => {
		const now = 1_800_000_000_000;
		expect(userOpValidityWindowFor(now, 1).validUntil).toBe(BigInt(now / 1000 + 1800));
		expect(userOpValidityWindowFor(now, 2).validUntil).toBe(BigInt(now / 1000 + 86_400));
	});
});

describe('the stored account (B14, B15)', () => {
	it('a record from before m-of-n signs plainly: its keys, m = 1', () => {
		const state = accountKeysState(account());
		expect(state?.signs_plainly).toBe(true);
		expect(state?.threshold).toBe(1);
		expect(state?.founding?.keys).toHaveLength(3);
	});

	it('a 2-of-3 founding set does not, and its undeployed signers are the founding set', () => {
		const founding = { keys: m.foundingOrder.map(strip), threshold: 2 };
		const stored = account({ founding });
		expect(accountKeysState(stored)?.signs_plainly).toBe(false);
		const signers = accountSigners(stored, { type: 'not_deployed' });
		expect(signers?.threshold).toBe(2);
		expect(signers?.owners.map((o) => o.address)).toEqual(
			expect.arrayContaining(owners.owners.map((o) => o.address))
		);
		expect(accountSigners(stored, { type: 'unreadable' })).toBeNull();
	});

	it('a confirmed change keeps the key it added, with its credential', () => {
		const founding = { keys: m.foundingOrder.map(strip), threshold: 2 };
		const four = strip(vectors.testKeys[3].publicKey);
		const after = accountWithCurrent(
			account({ founding }),
			{
				threshold: 3,
				owners: [
					{
						address: computeWebauthnSignerAddress(four).toLowerCase(),
						kind: 'signer_proxy',
						key: four
					},
					...owners.owners
				]
			},
			{ credential_id: 'c3', public_key_hex: four, name: 'Laptop', transports: 'internal' }
		);
		expect(after?.keys.map((k) => k.credential_id)).toContain('c3');
		expect(accountKeysState(after!)?.threshold).toBe(3);
	});
});

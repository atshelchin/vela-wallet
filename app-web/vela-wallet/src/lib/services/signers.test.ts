/**
 * Spec 112 (B15): an account that signs plainly reads nothing before it
 * signs; any other reads the network's owners once and keeps them briefly.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

const SPEC = join(import.meta.dirname, '../../../../../docs/spec/VELA-ACCOUNT-001');
const m = JSON.parse(readFileSync(join(SPEC, 'vectors.json'), 'utf8')).mOfN;
const strip = (hex: string) => hex.replace(/^0x/, '').toLowerCase();
const keys = m.foundingOrder.map(strip);

const stored = vi.hoisted(() => ({ accounts: [] as unknown[] }));
const walks = vi.hoisted(() => ({ count: 0 }));
vi.mock('#lib/onboarding/core/storage.ts', () => ({ loadAccounts: () => stored.accounts }));
vi.mock('./core-walk', () => ({
	runWalk: async () => {
		walks.count += 1;
		return { type: 'done', reading: { type: 'not_deployed' } };
	}
}));

const { collectionFor, ensureSigners, forgetSigners, signersKept } = await import('./signers');

function record(threshold: number) {
	return {
		id: 'c0',
		name: 'Duo',
		address: m.address,
		public_key_hex: keys[0],
		created_at_iso: '2026-12-15T00:00:00.000Z',
		keys: keys.map((k: string, i: number) => ({
			credential_id: `c${i}`,
			public_key_hex: k,
			name: `Key ${i + 1}`,
			transports: ''
		})),
		signing_domain: 'getvela.app',
		signing_venue: { type: 'signthis', channel: 'web' },
		founding: { keys, threshold }
	};
}

afterEach(() => {
	forgetSigners();
	walks.count = 0;
});

describe('who signs on a network', () => {
	it('an account that signs plainly reads nothing', async () => {
		stored.accounts = [record(1)];
		expect(await ensureSigners(m.address, 8453)).toBeNull();
		expect(walks.count).toBe(0);
		expect(collectionFor(m.address, 8453, null)).toBeNull();
	});

	it('a 2-of-3 reads once, then keeps what it read', async () => {
		stored.accounts = [record(2)];
		const signers = await ensureSigners(m.address, 8453);
		expect(signers?.threshold).toBe(2);
		await ensureSigners(m.address, 8453);
		expect(walks.count).toBe(1);
		expect(signersKept(m.address, 8453)?.threshold).toBe(2);
		const collection = collectionFor(m.address, 8453, {
			userOp: { validAfter: '0', validUntil: '1800000000' }
		});
		expect(collection?.use).toEqual({
			type: 'user_operation',
			valid_after: 0,
			valid_until: 1_800_000_000
		});
		expect(collection?.foundingSigns).toBe(false);
	});
});

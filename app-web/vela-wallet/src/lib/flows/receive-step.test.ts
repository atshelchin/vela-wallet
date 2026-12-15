/**
 * Spec 112 (K7): Receive warns on a network that still answers to keys
 * Ethereum no longer lists — judged by the core's plan against the record
 * the device stores, and never for an account whose keys never changed.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { Account } from '#lib/core/generated/Account.ts';
import type { OwnerSet } from '#lib/core/generated/OwnerSet.ts';
import { notInStepNoticeOf } from './live';
import { outOfStep, storedRecord } from './receive-step.svelte';

const SPEC = join(import.meta.dirname, '../../../../../docs/spec/VELA-ACCOUNT-001');
const m = JSON.parse(readFileSync(join(SPEC, 'vectors.json'), 'utf8')).mOfN;
const strip = (hex: string) => hex.replace(/^0x/, '').toLowerCase();
const founding = { keys: m.foundingOrder.map(strip), threshold: 2 };
const owners: OwnerSet['owners'] = m.owners.owners.map(
	(o: { address: string; key: string; kind: OwnerSet['owners'][number]['kind'] }) => ({
		address: o.address,
		kind: o.kind,
		key: strip(o.key)
	})
);

function account(current: OwnerSet | null): Account {
	return {
		id: 'c0',
		name: 'Duo',
		address: m.address,
		public_key_hex: founding.keys[0],
		created_at_iso: '2026-12-15T00:00:00.000Z',
		keys: founding.keys.map((k: string, i: number) => ({
			credential_id: `c${i}`,
			public_key_hex: k,
			name: `Key ${i + 1}`,
			transports: ''
		})),
		signing_domain: 'getvela.app',
		signing_venue: { type: 'signthis', channel: 'web' },
		founding,
		current
	} as Account;
}

// The founding key at index 1 removed on Ethereum, m now 1.
const changed: OwnerSet = { owners: [owners[0], owners[2]], threshold: 1 };

describe('Receive and a network out of step', () => {
	it('an account whose keys never changed has no record to be out of step with', () => {
		expect(storedRecord(account(null))).toBeNull();
		expect(outOfStep(account(null), 8453, { type: 'not_deployed' })).toBe(false);
	});

	it('an undeployed network still answers to the founding set: out of step', () => {
		expect(outOfStep(account(changed), 8453, { type: 'not_deployed' })).toBe(true);
	});

	it('a deployed network with the old owners is out of step; with the new, in step', () => {
		const old = { type: 'deployed' as const, owners: owners.map((o) => o.address), threshold: 2 };
		expect(outOfStep(account(changed), 8453, old)).toBe(true);
		const now = {
			type: 'deployed' as const,
			owners: changed.owners.map((o) => o.address),
			threshold: 1
		};
		expect(outOfStep(account(changed), 8453, now)).toBe(false);
	});

	it('nothing is said when nothing could be read, nor for Ethereum itself', () => {
		expect(outOfStep(account(changed), 8453, { type: 'unreadable' })).toBe(false);
		expect(outOfStep(account(changed), 1, { type: 'not_deployed' })).toBe(false);
	});

	it('the warning is the corpus sentence, only when asked for', () => {
		const fm = { 'receive.notInStep.title': 'T', 'receive.notInStep.body': 'B' } as never;
		expect(notInStepNoticeOf(8453, { fm, receiveNotInStep: () => true })).toEqual({
			title: 'T',
			lines: ['B']
		});
		expect(notInStepNoticeOf(8453, { fm, receiveNotInStep: () => false })).toBeUndefined();
	});
});

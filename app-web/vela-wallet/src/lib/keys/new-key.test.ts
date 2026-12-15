/**
 * Spec 112: a new key proves it signs before it is used — and the proof is
 * the core's to rule on, failing closed.
 */
import { describe, expect, it } from 'vitest';
import { keyNameFits, passkeyName, proofSignedBy } from './new-key';

describe('the new key’s proof', () => {
	it('is no proof when the core does not rule on it', () => {
		const proof = {
			credential_id: 'dd',
			signature_der_hex: '30',
			authenticator_data_hex: '00',
			client_data_json_hex: '7b7d'
		};
		expect(proofSignedBy(proof, `04${'d4'.repeat(64)}`)).toBe(false);
	});
});

describe('the new key’s name', () => {
	it('is "wallet · key" when that fits the passkey’s user name, else the key’s own', () => {
		expect(passkeyName('Savings', ' Tablet ')).toBe('Savings · Tablet');
		expect(passkeyName('A rather long wallet name', 'Tablet')).toBe('Tablet');
		expect(keyNameFits('Tablet')).toBe(true);
		expect(keyNameFits('   ')).toBe(false);
		expect(keyNameFits('x'.repeat(28))).toBe(false);
	});
});

/** The evidence grade of every statement the SignThis panel makes, per shape (statements.ts). */
import { describe, expect, it } from 'vitest';
import { derive } from './derive.ts';
import { readSignThis } from './read.ts';
import { statementsOf, type Statement } from './statements.ts';
import { ACCOUNT, requestBytes, VELA } from './fixtures.ts';

const of = (name: string, o = {}, mode?: 'calls' | 'userOp'): Record<string, string> => {
	const read = readSignThis(requestBytes(name, o));
	return Object.fromEntries(
		statementsOf(read, derive(read), mode).map((s: Statement) => [s.id, s.basis])
	);
};

describe('grades', () => {
	it('the challenge and its comparison are Verified; claims and the rpId are Claims', () => {
		const g = of(VELA.transfer, { rpId: 'example.com' });
		expect(g.challenge).toBe('Verified');
		expect(g['challenge-equal']).toBe('Verified');
		expect(g.rp).toBe('Claim');
		expect(g.claims).toBe('Claim');
	});

	it('a SafeOp: the calls Verified as encoded, Inference as executed, the 4337 path not established', () => {
		const g = of(VELA.transfer);
		expect(g['derivation-checks']).toBe('Verified');
		expect(g.fee).toBe('Verified');
		expect(g.executes).toBe('Inference');
		expect(g.gas).toBe('Inference');
		expect(g['run-not-4337']).toBe('Inconclusive');
		expect(g.window).toBe('Inconclusive');
		expect(g.undeployed).toBeUndefined();
		expect(g.atomic).toBeUndefined();
		const batch = of(VELA.batch);
		expect(batch.atomic).toBe('Inference');
		expect(of(VELA.undeployed).undeployed).toBe('Inconclusive');
	});

	it('a SafeOp read as a user operation: the engine states its own limits', () => {
		const g = of(VELA.transfer, {}, 'userOp');
		expect(g['derivation-checks']).toBe('Verified');
		expect(g.executes).toBeUndefined();
		expect(g['run-not-4337']).toBeUndefined();
	});

	it('messages, typed data, approvals: what the Safe accepts is an Inference', () => {
		expect(of(VELA.personalSign).erc1271).toBe('Inference');
		expect(of(VELA.typedV4).erc1271).toBe('Inference');
		expect(of(VELA.approval).approves).toBe('Inference');
		expect(of('policy/accept/safetx-call-erc20-transfer')['signer-assumed']).toBe('Inference');
	});

	it('nothing for the engine: Inconclusive, said plainly', () => {
		expect(of(VELA.signIn)['none-text']).toBe('Inconclusive');
		expect(of('sha256/abc', { method: 'create' })['none-create']).toBe('Inconclusive');
		expect(of(VELA.registry)['none-other']).toBe('Inconclusive');
	});

	it('a wrong expect: the difference is Verified; a stopped request has only its reason', () => {
		expect(of(VELA.transfer, { expect: `0x${'00'.repeat(32)}` })['challenge-differs']).toBe(
			'Verified'
		);
		expect(Object.keys(of(VELA.transfer, { extra: { x: 1 } }))).toEqual(['stopped']);
	});

	it('never states a simulation (only the engine’s report does)', () => {
		for (const name of Object.values(VELA))
			expect(Object.values(of(name))).not.toContain('Simulated');
	});

	it('an account creation: what initCode encodes is Verified; where and what setup does, not known', () => {
		const g = of(ACCOUNT.creation);
		expect(g.creation).toBe('Verified');
		expect(g['creation-address']).toBe('Inconclusive');
		expect(g.undeployed).toBe('Inconclusive');
		expect(of(VELA.transfer).creation).toBeUndefined();
		const withSetup = of('policy2/L3/accept/creation-1.5.0-multisend-of-delegatecalls');
		expect(withSetup['creation-setup']).toBe('Inconclusive');
	});

	it('another account’s user operation: the attribution and the execution are Inferences', () => {
		const g = of(ACCOUNT.coinbase);
		expect(g['derivation-checks']).toBe('Verified');
		expect(g.fee).toBe('Verified');
		expect(g['userop-attributed']).toBe('Inference');
		expect(g['executes-account']).toBe('Inference');
		expect(g['run-account']).toBe('Inconclusive');
		expect(g.gas).toBe('Inference');
		expect(g.executes).toBeUndefined();
		expect(of('wallet/wallet_sendCalls/coinbase-smart-wallet-executeBatch')['atomic-account']).toBe(
			'Inference'
		);
	});

	it('calls no request attributes: Inconclusive, and nothing for the engine', () => {
		const g = of(ACCOUNT.unattributed);
		expect(g['none-unattributed']).toBe('Inconclusive');
		expect(g['derivation-checks']).toBeUndefined();
	});
});

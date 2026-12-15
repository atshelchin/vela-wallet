/**
 * The derived requests through Elume's real engine (the wasm core, offline: every network read
 * answered "failed"): each reads as the kind of request it is, with the overview the engine gives
 * any such request. Online the engine adds the simulation and the contract facts; offline it says
 * it did not run them, which is what these reports must carry too.
 */
import { describe, expect, it } from 'vitest';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import { derive } from './derive.ts';
import { readSignThis } from './read.ts';
import { ACCOUNT, requestBytes, VELA } from './fixtures.ts';

async function engine(name: string, mode: 'calls' | 'userOp' = 'calls') {
	const d = derive(readSignThis(requestBytes(name)));
	if (d.kind !== 'derived') throw new Error(`${name}: not derived`);
	const request = mode === 'userOp' ? d.asUserOp! : d.request;
	const v = await inspectOffline(request, { chain: d.chain ?? undefined });
	const r = v.result as {
		kind: string;
		value?: {
			kind: string;
			overview?: {
				what?: { id: { kind: string } };
				now?: { id: { kind: string } };
				calls?: { id: { kind: string } }[];
			};
		};
	};
	expect(r.kind).toBe('Classified');
	const o = r.value?.overview;
	return {
		kind: r.value?.kind,
		what: o?.what?.id.kind,
		now: o?.now?.id.kind,
		calls: o?.calls?.map((c) => c.id.kind) ?? []
	};
}

describe('the engine’s reading of each derived request', () => {
	it('ERC-20 send from the Safe: a transaction sending an asset', async () => {
		expect(await engine(VELA.transfer)).toMatchObject({ kind: 'Transaction', what: 'SendAsset' });
	});
	it('the batch: an EIP-5792 batch of its 4 calls (an allowance, a call, two sends)', async () => {
		const e = await engine(VELA.batch);
		expect(e.kind).toBe('Batch of calls (EIP-5792)');
		expect(e.what).toBe('Batch');
		expect(e.calls).toEqual(['AllowUpTo', 'CallUnknown', 'SendAsset', 'SendAsset']);
	});
	it('the undeployed Safe’s send, and the multisig execution', async () => {
		expect((await engine(VELA.undeployed)).what).toBe('SendAsset');
		expect((await engine(VELA.multisigExecute)).kind).toBe('Transaction');
	});
	it('the SafeOp as a user operation', async () => {
		expect((await engine(VELA.transfer, 'userOp')).kind).toBe('ERC-4337 user operation');
	});
	it('personal_sign and SIWE: a message, a sign-in; signed off chain', async () => {
		expect(await engine(VELA.personalSign)).toMatchObject({
			kind: 'Message (personal_sign)',
			what: 'SignMessage',
			now: 'OffChainSignature'
		});
		expect((await engine(VELA.siwe)).what).toBe('SignIn');
	});
	it('the Permit: an allowance up to its amount', async () => {
		expect(await engine(VELA.typedV4)).toMatchObject({
			kind: 'Typed data (EIP-712)',
			what: 'AllowUpTo'
		});
	});
	it('the multisig approval: the SafeTx’s own call', async () => {
		expect(await engine(VELA.approval)).toMatchObject({
			kind: 'Typed data (EIP-712)',
			what: 'SendAsset'
		});
	});
	it('the engine alone does not read a SignThis request: the HTTP API would refuse one', async () => {
		const v = await inspectOffline(new TextDecoder().decode(requestBytes(VELA.transfer)));
		const r = v.result as { kind: string; value?: { title?: string } };
		expect(r.kind).toBe('Failed');
		expect(r.value?.title).toBe('Not a signature request');
	});
	it('a Coinbase Smart Wallet transfer: a send from the account; as a user operation, one', async () => {
		expect(await engine(ACCOUNT.coinbase)).toMatchObject({
			kind: 'Transaction',
			what: 'SendAsset'
		});
		expect((await engine(ACCOUNT.coinbase, 'userOp')).kind).toBe('ERC-4337 user operation');
	});
	it('a SafeOp that creates the account: its call, as before', async () => {
		expect((await engine(ACCOUNT.creation)).kind).toBe('Transaction');
	});
});

/**
 * From each recognised shape to the request Elume's engine reads, on the Vela-derived vectors
 * (signthis.dev vectors/recipes.json `vela/*`, each checked there against Vela's own code). Every
 * derivation is checked by building the challenge again from what the engine is given.
 */
import { describe, expect, it } from 'vitest';
import { derive, type Derived } from './derive.ts';
import { readSignThis } from './read.ts';
import { ACCOUNT, ALL, requestBytes, vector, VELA } from './fixtures.ts';
import { functionSelector } from '#lib/vendor/signthis/core/abi-encode.ts';
import { bytesToHex } from '#lib/vendor/signthis/core/bytes.ts';

const derived = (name: string): Derived => {
	const d = derive(readSignThis(requestBytes(name)));
	if (d.kind !== 'derived') throw new Error(`${name}: not derived (${d.why})`);
	return d;
};
const selector = (sig: string) => bytesToHex(functionSelector(sig));
const TRANSFER = selector('transfer(address,uint256)');

describe('a SafeOp: the calls the Safe makes, from the Safe', () => {
	it('ERC-20 send: one eth_sendTransaction from the Safe to the token, the signed transfer', () => {
		const d = derived(VELA.transfer);
		expect(d.shape).toBe('safe-op');
		expect(d.checks).toBe(true);
		expect(d.rebuilt).toBe(vector(VELA.transfer).expect);
		const req = JSON.parse(d.request);
		expect(req.method).toBe('eth_sendTransaction');
		const tx = req.params[0];
		expect(tx.from).toBe(d.account);
		expect(tx.from).toBe('0x5afe5afe5afe5afe5afe5afe5afe5afe5afe5afe');
		expect(tx.data.startsWith(TRANSFER)).toBe(true);
		expect(tx.value).toBe('0x0');
		expect(tx.chainId).toBe('0x2105');
		expect(d.chain).toBe('8453');
		expect(d.execution).toMatchObject({
			via: 'executeUserOp(address,uint256,bytes,uint8)',
			operation: 0
		});
		expect(d.safeOp).toMatchObject({
			module: '0x75cf11467937ce3f2f357ce24ffc3dbf8fd5c226',
			entryPoint: '0x0000000071727de22e5e9d8baf0edac6f37da032',
			deploys: false,
			paymaster: false,
			validUntil: '1800001800'
		});
		expect(d.safeOp?.maxFeeWei).toMatch(/^\d+$/);
		// The SafeOp itself, the engine's user-operation reading, hashes to the challenge too.
		expect(JSON.parse(d.asUserOp!).params[1].primaryType).toBe('SafeOp');
		expect(d.asUserOpChecks).toBe(true);
	});

	it('batch with a fee leg: MultiSend’s entries as one atomic wallet_sendCalls from the Safe', () => {
		const d = derived(VELA.batch);
		expect(d.checks).toBe(true);
		const req = JSON.parse(d.request);
		expect(req.method).toBe('wallet_sendCalls');
		const p = req.params[0];
		expect(p).toMatchObject({
			version: '2.0.0',
			from: d.account,
			atomicRequired: true,
			chainId: '0x2105'
		});
		expect(p.calls.length).toBe(4);
		expect(d.execution?.operation).toBe(1);
		expect(d.execution?.multisend?.name).toMatch(/^MultiSend/);
		// The fee leg is one of the entries (an ERC-20 transfer); none is a delegatecall.
		expect(
			p.calls.filter((c: { data: string }) => c.data.startsWith(TRANSFER)).length
		).toBeGreaterThan(0);
	});

	it('undeployed Safe with initCode: the calls from its counterfactual address; the deployment said', () => {
		const d = derived(VELA.undeployed);
		expect(d.checks).toBe(true);
		expect(d.safeOp?.deploys).toBe(true);
		expect(d.safeOp?.initCodeBytes).toBeGreaterThan(20);
		expect(JSON.parse(d.request).params[0].from).toBe(d.account);
		expect(d.chain).toBe('100');
	});

	it('multisig execution: the member account calls the multisig’s execTransaction', () => {
		const d = derived(VELA.multisigExecute);
		expect(d.checks).toBe(true);
		const tx = JSON.parse(d.request).params[0];
		expect(tx.from).toBe(d.account);
		expect(
			tx.data.startsWith(
				selector(
					'execTransaction(address,uint256,bytes,uint8,uint256,uint256,uint256,address,address,bytes)'
				)
			)
		).toBe(true);
	});

	it('a SafeOp whose callData is no account call: the SafeOp itself, as a user operation', () => {
		const d = derived('policy/accept/safeop-callData-not-account-call');
		expect(d.execution).toBeNull();
		expect(JSON.parse(d.request).method).toBe('eth_signTypedData_v4');
		expect(d.checks).toBe(true);
		const empty = derived('policy/accept/safeop-delegatecall-multisend-empty-payload');
		expect(empty.execution).toBeNull();
	});
});

describe('a SafeMessage: what the Safe signs, as the request its dapp made', () => {
	it('personal_sign: the message bytes, signer the Safe', () => {
		const d = derived(VELA.personalSign);
		expect(d.shape).toBe('message');
		expect(d.checks).toBe(true);
		expect(JSON.parse(d.request)).toEqual({
			method: 'personal_sign',
			params: ['0x48656c6c6f', d.account]
		});
	});

	it('SIWE: the sign-in text, byte for byte', () => {
		const d = derived(VELA.siwe);
		expect(d.checks).toBe(true);
		const [hex] = JSON.parse(d.request).params;
		expect(Buffer.from(hex.slice(2), 'hex').toString('utf8')).toContain(
			'wants you to sign in with your Ethereum account'
		);
	});

	it('typed data v4 (a Permit): the document with its EIP712Domain, signer the Safe', () => {
		const d = derived(VELA.typedV4);
		expect(d.shape).toBe('typed-data');
		expect(d.checks).toBe(true);
		const [signer, doc] = JSON.parse(d.request).params;
		expect(signer).toBe(d.account);
		expect(doc.primaryType).toBe('Permit');
		expect(doc.types.EIP712Domain.map((f: { name: string }) => f.name)).toEqual(
			Object.keys(doc.domain)
		);
	});

	it('multisig approval: the SafeTx the member approves, signer the member account', () => {
		const d = derived(VELA.approval);
		expect(d.shape).toBe('approval');
		expect(d.checks).toBe(true);
		const [signer, doc] = JSON.parse(d.request).params;
		expect(signer).toBe(d.account);
		expect(doc.primaryType).toBe('SafeTx');
		expect(doc.domain.verifyingContract).toBe(d.multisig);
		expect(d.multisig).not.toBe(d.account);
	});

	it('a SafeTx signed directly: the SafeTx itself (the engine runs execTransaction)', () => {
		const d = derived('policy/accept/safetx-call-erc20-transfer');
		expect(d.shape).toBe('safe-tx');
		expect(d.checks).toBe(true);
		expect(JSON.parse(d.request).params[1].primaryType).toBe('SafeTx');
	});
});

describe('what gets no engine explanation', () => {
	const why = (name: string, o = {}) => {
		const d = derive(readSignThis(requestBytes(name, o)));
		return d.kind === 'none' ? d.why : d.shape;
	};
	it('a text sign-in, a create, a registry proof, a refused or malformed request', () => {
		expect(why(VELA.signIn)).toBe('text');
		expect(why('sha256/abc', { method: 'create' })).toBe('create');
		expect(why(VELA.registry)).toBe('unrecognised');
		expect(why('policy/opaque/safemessage-abi-bytes32-literal')).toBe('opaque-message');
		expect(why('policy/refuse/no_expiry/safeop-validUntil-0')).toBe('stopped');
		expect(why(VELA.transfer, { extra: { extra: 1 } })).toBe('stopped');
	});
	it('a wrong expect still derives (what the recipe says), from the challenge built', () => {
		const v = vector(VELA.transfer);
		const d = derive(readSignThis(requestBytes(VELA.transfer, { expect: `0x${'00'.repeat(32)}` })));
		expect(d.kind === 'derived' && d.checks && d.rebuilt === v.expect).toBe(true);
	});
});

describe('every accepted policy and Vela vector that derives, checks', () => {
	it('rebuilt === challenge for all of them', async () => {
		const { POLICY, RECIPES } = await import('./fixtures.ts');
		let n = 0;
		for (const v of [...RECIPES, ...POLICY].filter((x) => x.expect)) {
			const d = derive(readSignThis(requestBytes(v.name)));
			if (d.kind !== 'derived') continue;
			n++;
			expect(`${v.name}: ${d.checks}`).toBe(`${v.name}: true`);
			if (d.asUserOp) expect(`${v.name}: ${d.asUserOpChecks}`).toBe(`${v.name}: true`);
		}
		expect(n).toBeGreaterThan(25);
	});
});

describe('round 2: account creation, Safe 1.5.0, other accounts (vectors/policy2.json, accounts.json)', () => {
	const why = (name: string) => {
		const d = derive(readSignThis(requestBytes(name)));
		return d.kind === 'none' ? d.why : d.shape;
	};

	it('a SafeOp that creates the account: the calls as before, and initCode still deploys first', () => {
		const read = readSignThis(requestBytes(ACCOUNT.creation));
		expect(read.reading?.creation?.owners.length).toBeGreaterThan(0);
		const d = derived(ACCOUNT.creation);
		expect(d.shape).toBe('safe-op');
		expect(d.checks).toBe(true);
		expect(d.safeOp?.deploys).toBe(true);
	});

	it('Safe 1.5.0: its MultiSend is a listed delegatecall target; its approval signs the SafeTx hash', () => {
		const batch = derived('account/safe-1.5.0/batch-through-multisend-1.5.0');
		expect(batch.execution?.multisend?.name).toBe('MultiSend 1.5.0');
		expect(JSON.parse(batch.request).method).toBe('wallet_sendCalls');
		const approval = derived('account/safe-1.5.0/multisig-member-approval');
		expect(approval.shape).toBe('approval');
		expect(approval.checks).toBe(true);
		expect(JSON.parse(approval.request).params[1].primaryType).toBe('SafeTx');
	});

	it('a Coinbase Smart Wallet transfer (EntryPoint v0.6 hash): the call from the sender on its chain', () => {
		const d = derived(ACCOUNT.coinbase);
		expect(d.shape).toBe('user-op');
		expect(d.checks).toBe(true);
		expect(d.userOp).toMatchObject({ form: 'hash', version: '0.6', chain: '100' });
		const tx = JSON.parse(d.request).params[0];
		expect(tx.from).toBe(d.userOp!.sender);
		expect(tx.data.startsWith(TRANSFER)).toBe(true);
		expect(tx.chainId).toBe('0x64');
		// The user operation itself, as the engine reads one, rebuilds the challenge too.
		const op = JSON.parse(d.asUserOp!);
		expect(op.method).toBe('eth_sendUserOperation');
		expect(op.params[0].sender).toBe(d.userOp!.sender);
		expect(d.asUserOpChecks).toBe(true);
	});

	it('a Kernel (ERC-7579, v0.7) transfer and a v0.8 PackedUserOperation', () => {
		const kernel = derived('account/erc4337-v0.7/kernel-v3.3-execute-erc20');
		expect(kernel.userOp?.version).toBe('0.7');
		expect(JSON.parse(kernel.request).method).toBe('eth_sendTransaction');
		expect(JSON.parse(kernel.asUserOp!).params[0].factory).toBeUndefined();
		const v08 = derived('account/erc4337-v0.8/userop');
		expect(v08.userOp).toMatchObject({ form: 'typed', version: '0.8+', chain: '100' });
		expect(JSON.parse(v08.asUserOp!).method).toBe('eth_signTypedData_v4');
	});

	it('batches become an atomic wallet_sendCalls; a delegatecall stays the user operation', () => {
		const batch = derived('wallet/wallet_sendCalls/coinbase-smart-wallet-executeBatch');
		expect(JSON.parse(batch.request).params[0].calls.length).toBe(2);
		const del = derived('account/kernel-v3.3/delegatecall-multisend-batch');
		expect(del.execution).toBeNull();
		expect(JSON.parse(del.request).method).toBe('eth_sendUserOperation');
		expect(del.checks).toBe(true);
	});

	it('no chain (0), no sender position, a packed challenge: calls found but not attributed', () => {
		expect(why('account/kernel-v3.3/replayable-userop-chainid-0')).toBe('unattributed');
		expect(why('account/coinbase-smart-wallet-v1/userop-without-chainid-add-owner')).toBe(
			'unattributed'
		);
		expect(why('account/daimo-v2/userop-challenge-is-38-packed-bytes')).toBe('unattributed');
		expect(why('account/coinbase-smart-wallet-v1/erc1271-replay-safe-hash-personal-sign')).toBe(
			'unrecognised'
		);
	});

	it('every derivation of all four vector files rebuilds the challenge', () => {
		let n = 0;
		for (const v of ALL.filter((x) => x.expect)) {
			const d = derive(readSignThis(requestBytes(v.name)));
			if (d.kind !== 'derived') continue;
			n++;
			expect(`${v.name}: ${d.checks}`).toBe(`${v.name}: true`);
			if (d.asUserOp) expect(`${v.name}: ${d.asUserOpChecks}`).toBe(`${v.name}: true`);
		}
		expect(n).toBeGreaterThan(60);
	});
});

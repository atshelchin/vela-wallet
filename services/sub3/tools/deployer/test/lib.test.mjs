import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getContractAddress, keccak256, toBytes } from 'viem';
import {
	CREATE2_FACTORY,
	approvalSignatures,
	compilerVersion,
	deployment,
	deploymentRecord,
	initializePlan,
	safeTxHash
} from '../src/lib.mjs';

const A = '0x14fB1fB21751E29F7Ec48dC450017552E3D1eA5c';
const B = '0x6007462A7A3409DD8E23EED2C81Cb439cD95F4d4';
const C = '0xA81E6d3a8c2D19D1DC60885557511789Ae932BB0';
const SAFE = '0xEf33771897CadcA768DE0e267dE4c328EBA0f7De';
const owners = [A, B, C];

test('deployment: factory calldata is salt then init code, and the address is CREATE2 of both', () => {
	const d = deployment({ bytecode: '0x6000', treasury: SAFE, saltLabel: 'sub3.checkout.v2' });
	assert.equal(d.salt, keccak256(toBytes('sub3.checkout.v2')));
	assert.equal(d.constructorArgs, `0x000000000000000000000000${SAFE.slice(2).toLowerCase()}`);
	assert.equal(d.initCode, `0x6000${d.constructorArgs.slice(2)}`);
	assert.equal(d.data, `${d.salt}${d.initCode.slice(2)}`);
	assert.equal(d.address, getContractAddress({ opcode: 'CREATE2', from: CREATE2_FACTORY, salt: d.salt, bytecode: d.initCode }));
});

test('initializePlan: the Safe itself calls directly', () => {
	assert.equal(initializePlan({ account: SAFE, safe: SAFE, owners, threshold: 2, approved: [] }).kind, 'direct');
});

test('initializePlan: the first owner approves, the second executes with both', () => {
	assert.deepEqual(initializePlan({ account: A, safe: SAFE, owners, threshold: 2, approved: [] }), { kind: 'approve', signers: [A] });
	const plan = initializePlan({ account: C, safe: SAFE, owners, threshold: 2, approved: [A] });
	assert.equal(plan.kind, 'execute');
	assert.deepEqual(plan.signers, [A, C]);
});

test('initializePlan: an owner that already approved waits; anyone executes once enough approved', () => {
	assert.equal(initializePlan({ account: A, safe: SAFE, owners, threshold: 2, approved: [A] }).kind, 'wait');
	const stranger = '0x0000000000000000000000000000000000000abc';
	assert.equal(initializePlan({ account: stranger, safe: SAFE, owners, threshold: 2, approved: [A] }).kind, 'wait');
	const plan = initializePlan({ account: stranger, safe: SAFE, owners, threshold: 2, approved: [C, A] });
	assert.deepEqual(plan, { kind: 'execute', signers: [A, C] });
	assert.equal(initializePlan({ account: null, safe: SAFE, owners, threshold: 2, approved: [] }).kind, 'wait');
});

test('approvalSignatures: ascending owners, r = owner, s = 0, v = 1', () => {
	const sig = approvalSignatures([C, A]);
	assert.equal(sig.length, 2 + 65 * 2 * 2);
	const first = sig.slice(2, 132);
	assert.equal(first.slice(24, 64), A.slice(2).toLowerCase());
	assert.equal(first.slice(64, 128), '0'.repeat(64));
	assert.equal(first.slice(128), '01');
	assert.equal(sig.slice(132 + 24, 132 + 64), C.slice(2).toLowerCase());
});

test('safeTxHash: depends on the chain and the nonce', () => {
	const tx = { to: SAFE, value: 0n, data: '0x', operation: 0, safeTxGas: 0n, baseGas: 0n, gasPrice: 0n, gasToken: A, refundReceiver: A, nonce: 0n };
	assert.notEqual(safeTxHash(SAFE, 5042, tx), safeTxHash(SAFE, 5042002, tx));
	assert.notEqual(safeTxHash(SAFE, 5042, tx), safeTxHash(SAFE, 5042, { ...tx, nonce: 1n }));
});

test('compilerVersion picks the commit build of the solc version', () => {
	const list = ['v0.8.31+commit.fd3a2265', 'v0.8.30+commit.73712a01', 'v0.8.30-nightly.2025.5.1+commit.1'];
	assert.equal(compilerVersion(list, '0.8.30'), 'v0.8.30+commit.73712a01');
	assert.throws(() => compilerVersion(list, '0.8.29'));
});

test('deploymentRecord keeps the fields it does not set', () => {
	const r = deploymentRecord(
		{ environment: 'sandbox', chainId: 5042002, address: '0xold', api: 'https://x' },
		{ address: '0xnew', token: '0x36', decimals: 6, treasury: SAFE, saltLabel: 'sub3.checkout.v2', initialized: true }
	);
	assert.equal(r.api, 'https://x');
	assert.equal(r.address, '0xnew');
	assert.equal(r.deployTx, undefined);
});

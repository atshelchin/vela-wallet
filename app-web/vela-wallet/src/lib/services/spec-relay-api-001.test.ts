/**
 * VELA-RELAY-API-001 held to the web wallet (spec 111 D16): every request the
 * wallet sends the relay — captured at the wallet's relay transport
 * (`rpcCall`, and `poolBundlerCall` for the fee quote) — validates against
 * the specification's OpenRPC document, `docs/spec/VELA-RELAY-API-001/openrpc.json`.
 *
 * The relay answers here with the document's own worked examples, so the
 * wallet is also shown to read what the specification says a relay answers.
 * The relay's side of the same document is checked in services/vela-relay
 * (`src/app/rpc/conformance_tests.rs`).
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, test, vi } from 'vitest';
import { validate } from '../../../../../scripts/spec/json-schema.mjs';

const SPEC = join(import.meta.dirname, '../../../../../docs/spec');
const openrpc = JSON.parse(readFileSync(join(SPEC, 'VELA-RELAY-API-001/openrpc.json'), 'utf8'));
const vectors = JSON.parse(readFileSync(join(SPEC, 'VELA-ACCOUNT-001/vectors.json'), 'utf8'));

type Method = {
	name: string;
	params: { name: string; required?: boolean; schema: Record<string, unknown> }[];
	result: { schema: Record<string, unknown> };
	examples: { result: { value: unknown } }[];
};
const methods = new Map<string, Method>(
	(openrpc.methods as Method[]).map((method) => [method.name, method])
);
/** The relay methods: what the wallet sends any of these must conform. */
const RELAY_METHODS = new Set(methods.keys());

/** Everything the wallet asked the relay, in order. */
const sent = vi.hoisted(() => [] as { method: string; params: unknown[] }[]);
/** The relay's answer: the document's first worked example of the method. */
const answer = vi.hoisted(() => ({ of: null as unknown as (method: string) => unknown }));

vi.mock('./rpc-adapter', () => ({
	USER_OP_STATUS_METHOD: 'pimlico_getUserOperationStatus',
	rpcCall: async (method: string, params: unknown[]) => {
		sent.push({ method, params });
		return { jsonrpc: '2.0', id: 1, result: answer.of(method) };
	}
}));
vi.mock('./rpc-pool', async (original) => ({
	...(await original<typeof import('./rpc-pool')>()),
	getActiveBundlerBaseUrl: async () => 'https://relay.example',
	getChainRpcUrl: async () => null,
	poolBundlerCall: async (method: string, params: unknown[]) => {
		sent.push({ method, params });
		return { jsonrpc: '2.0', id: 1, result: answer.of(method) };
	}
}));

answer.of = (method: string): unknown => {
	const documented = methods.get(method);
	if (documented) return structuredClone(documented.examples[0].result.value);
	// A read of the chain, not the relay's: an empty word or a block.
	if (method === 'eth_call') return '0x' + '0'.repeat(64);
	if (method === 'eth_getCode') return '0x';
	return '0x10';
};

const { submitSigned, simulateUserOpGas, fetchRawBundlerQuote } =
	await import('./safe-transaction');
const { fetchInBandGasQuotes } = await import('./bundler-service');
const { requestUserOpReceipt, pollUserOpStatus } = await import('./tx-reconciler');
const { computeSafeAddressMulti, fromHex } = await import('#lib/core/kernels.ts');

/** Every captured relay request so far validates; returns how many there were. */
function relayRequestsConform(): number {
	let checked = 0;
	for (const { method, params } of sent) {
		if (!RELAY_METHODS.has(method)) continue;
		const declared = methods.get(method)!.params;
		expect(params.length, `${method}: ${params.length} params`).toBeLessThanOrEqual(
			declared.length
		);
		declared.forEach((param, index) => {
			if (index >= params.length) {
				expect(param.required, `${method}: ${param.name} missing`).not.toBe(true);
				return;
			}
			const errors = validate(param.schema, params[index], {
				root: openrpc,
				path: `${method}.${param.name}`
			});
			expect(errors, errors.join('\n')).toEqual([]);
		});
		checked++;
	}
	return checked;
}

const methodsSent = () => new Set(sent.map((call) => call.method));

describe('every request the wallet sends the relay is one VELA-RELAY-API-001 allows', () => {
	const u = vectors.userOperation;
	const bytes = (h: string) => fromHex(h.replace(/^0x/, ''));

	test('eth_sendUserOperation: the vector operation, with its speed', async () => {
		sent.length = 0;
		const op = {
			sender: u.sender,
			nonce: u.nonce,
			initCode: bytes(u.initCode),
			callData: bytes(u.callData),
			verificationGasLimit: BigInt(u.verificationGasLimit),
			callGasLimit: BigInt(u.callGasLimit),
			preVerificationGas: BigInt(u.preVerificationGas),
			maxFeePerGas: 0n,
			maxPriorityFeePerGas: 0n,
			paymasterAndData: new Uint8Array(0),
			signature: bytes(u.signatures[0].userOpSignature)
		};
		const result = await submitSigned(op, 1, u.sender, undefined, 'standard');
		expect(result.userOpHash).toBe(u.userOpHash);
		expect(methodsSent().has('eth_sendUserOperation')).toBe(true);
		expect(relayRequestsConform()).toBeGreaterThan(0);
		const submit = sent.find((call) => call.method === 'eth_sendUserOperation')!;
		expect(submit.params[2]).toBe('standard');
	});

	test('eth_estimateUserOperationGas: an undeployed account, its initCode built from its key', async () => {
		sent.length = 0;
		const KEY = '04' + '11'.repeat(64);
		await simulateUserOpGas({
			chainId: 1,
			account: computeSafeAddressMulti([KEY]).address,
			deployed: false,
			calls: [{ to: '0x' + '76'.repeat(20), value: '0x0', data: '0xa9059cbb' }],
			publicKeyHex: KEY
		});
		expect(methodsSent().has('eth_estimateUserOperationGas')).toBe(true);
		expect(relayRequestsConform()).toBeGreaterThan(0);
	});

	test('pimlico_getUserOperationGasPrice, and the documented answer is read', async () => {
		sent.length = 0;
		const quote = await fetchRawBundlerQuote(1, 'standard');
		expect(methodsSent().has('pimlico_getUserOperationGasPrice')).toBe(true);
		expect(relayRequestsConform()).toBeGreaterThan(0);
		expect(quote).not.toBeNull();
	});

	test('vela_getInBandGasQuote, and the documented answer is read', async () => {
		sent.length = 0;
		const quotes = await fetchInBandGasQuotes(1, u.sender);
		expect(methodsSent().has('vela_getInBandGasQuote')).toBe(true);
		expect(relayRequestsConform()).toBe(1);
		expect(quotes?.[0]?.symbol).toBe('ETH');
	});

	test('eth_getUserOperationReceipt and pimlico_getUserOperationStatus', async () => {
		sent.length = 0;
		await requestUserOpReceipt(u.userOpHash, 1);
		const status = await pollUserOpStatus(u.userOpHash, 1);
		expect(methodsSent()).toEqual(
			new Set(['eth_getUserOperationReceipt', 'pimlico_getUserOperationStatus'])
		);
		expect(relayRequestsConform()).toBe(2);
		expect(status?.status).toBe('queued');
	});
});

/**
 * Spec 111 — is this wallet active on Ethereum? The web's one read behind the
 * activation gate, the home card and the session's cache, answered through the
 * REAL core (wasm): the node's answer goes across as the node gave it, and the
 * core's rule (`activation::activation_from_answer`) says what it means.
 *
 * - The shared vectors (`rust/crates/vela-core/tests/vectors/activation.json`)
 *   are answered here through the wasm exactly as the core answers them.
 * - `readActivation` over a stubbed RPC pool: code is `active`; no code is
 *   `not_active`; a node's JSON-RPC error, a result that is not hex, a result
 *   that is not a string, or no node answering is `unknown` — never
 *   `not_active`, never `active`.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { RPCResponse } from '#lib/services/rpc-pool-endpoints.ts';

const rpc = vi.hoisted(() => ({
	answer: null as (() => Promise<unknown>) | null,
	calls: [] as { method: string; params: unknown[]; chainId: number }[]
}));
vi.mock('#lib/services/rpc-adapter.ts', () => ({
	rpcCall: async (method: string, params: unknown[], chainId: number) => {
		rpc.calls.push({ method, params, chainId });
		if (!rpc.answer) throw new Error('no stub');
		return rpc.answer();
	}
}));

import {
	activateCard,
	activationCall,
	activationFromAnswer,
	activationGateView,
	activationSubmitGate
} from '#lib/core/kernels.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { ChainAnswer } from '#lib/onboarding/generated/ChainAnswer.ts';
import { onActivationLearned, readActivation } from './activation';

interface Case {
	name: string;
	fn: string;
	input: Record<string, unknown>;
	expect: unknown;
}

const VECTORS = JSON.parse(
	readFileSync(
		fileURLToPath(
			new URL('../../../../../rust/crates/vela-core/tests/vectors/activation.json', import.meta.url)
		),
		'utf8'
	)
) as { cases: Case[] };

const ADDRESS = '0x52908400098527886E0F7030069857D2E4169EE7';

describe('the activation vectors, through the wasm (spec 111 B8)', () => {
	it('answers every shared case as the core does', () => {
		let answered = 0;
		for (const c of VECTORS.cases) {
			const input = c.input;
			const activation = input.activation as Activation;
			const chainId = input.chain_id as number;
			let got: unknown;
			switch (c.fn) {
				case 'activation_from_answer':
					got = activationFromAnswer(input.answer as ChainAnswer);
					break;
				case 'activation_from_code':
					// The code-only door: as an answer the node gave, or none.
					got = activationFromAnswer(
						input.code === null
							? { type: 'unreachable' }
							: { type: 'ok', result: input.code as string }
					);
					break;
				case 'submit_gate':
					got = activationSubmitGate(chainId, activation);
					break;
				case 'gate_view':
					got = activationGateView(chainId, activation);
					break;
				case 'activate_card':
					got = activateCard(
						activation,
						input.address as string,
						(input.fee_wei as string | null) ?? null,
						(input.balance_wei as string | null) ?? null
					);
					break;
				case 'activation_call':
					got = activationCall(input.address as string);
					break;
				default:
					throw new Error(`${c.name}: no arm for ${c.fn}`);
			}
			expect(got, c.name).toEqual(c.expect);
			answered += 1;
		}
		expect(answered).toBeGreaterThanOrEqual(30);
		expect(VECTORS.cases.some((c) => c.fn === 'activation_from_answer')).toBe(true);
	});
});

describe('readActivation (spec 111)', () => {
	beforeEach(() => {
		rpc.answer = null;
		rpc.calls = [];
	});

	const reply = (body: Partial<RPCResponse> & Record<string, unknown>) => () =>
		Promise.resolve({ jsonrpc: '2.0', id: 1, ...body });

	it('reads eth_getCode on Ethereum once, and code is active', async () => {
		rpc.answer = reply({ result: '0x6080604052' });
		expect(await readActivation(ADDRESS, false)).toBe('active');
		expect(rpc.calls).toEqual([{ method: 'eth_getCode', params: [ADDRESS, 'latest'], chainId: 1 }]);
	});

	it('no code is not active', async () => {
		rpc.answer = reply({ result: '0x' });
		expect(await readActivation(ADDRESS, false)).toBe('not_active');
	});

	it("a node's JSON-RPC error is unknown — never not active", async () => {
		rpc.answer = reply({ error: { code: -32000, message: 'header not found' } });
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
	});

	it('no node answering is unknown', async () => {
		rpc.answer = () => Promise.reject(new Error('every endpoint failed'));
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
	});

	it('a garbage answer is unknown, whatever its shape', async () => {
		for (const result of ['<html>', 42, null, { code: '0x60' }, ['0x60']]) {
			rpc.answer = reply({ result } as Record<string, unknown>);
			expect(await readActivation(ADDRESS, false), JSON.stringify(result)).toBe('unknown');
		}
		rpc.answer = reply({});
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
	});

	it('an account already known active is not read again', async () => {
		rpc.answer = reply({ result: '0x' });
		expect(await readActivation(ADDRESS, true)).toBe('active');
		expect(rpc.calls).toEqual([]);
	});

	it('tells the session what every read learned', async () => {
		const heard: [string, Activation][] = [];
		const stop = onActivationLearned((address, activation) => heard.push([address, activation]));
		rpc.answer = reply({ error: { code: 3, message: 'execution reverted' } });
		await readActivation(ADDRESS, false);
		rpc.answer = reply({ result: '0x60' });
		await readActivation(ADDRESS, false);
		stop();
		expect(heard).toEqual([
			[ADDRESS, 'unknown'],
			[ADDRESS, 'active']
		]);
	});
});

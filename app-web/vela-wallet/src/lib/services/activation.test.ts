/**
 * Spec 111 — is this wallet active on Ethereum? The web's one read behind the
 * activation gate, the home card and the session's cache, answered through the
 * REAL core (wasm): each node's answer goes across as the node gave it, with
 * its host, and the core's rule (`activation::activation_from_answers`) says
 * what they mean.
 *
 * - The shared vectors (`rust/crates/vela-core/tests/vectors/activation.json`)
 *   are answered here through the wasm exactly as the core answers them.
 * - `readActivation` over a stubbed corroborated pool: code from two providers
 *   is `active`; code with no second answer, code against no code, the same
 *   provider twice, a node's error, garbage or silence is `unknown`; no code is
 *   `not_active`; the wallet's own deploying receipt on Ethereum is `active`
 *   with no node asked.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => ({
	answer: null as ((method: string) => Promise<unknown>) | null,
	corroborated: null as (() => Promise<unknown>) | null,
	calls: [] as { method: string; params: unknown[]; chainId: number }[]
}));
vi.mock('#lib/services/rpc-adapter.ts', () => ({
	rpcCall: async (method: string, params: unknown[], chainId: number) => {
		rpc.calls.push({ method, params, chainId });
		if (!rpc.answer) throw new Error('no stub');
		return rpc.answer(method);
	},
	rpcCorroboratedCall: async (method: string, params: unknown[], chainId: number) => {
		rpc.calls.push({ method, params, chainId });
		if (!rpc.corroborated) throw new Error('every endpoint failed');
		return rpc.corroborated();
	},
	USER_OP_STATUS_METHOD: 'pimlico_getUserOperationStatus'
}));

import {
	activateCard,
	activationCall,
	activationFromAnswer,
	activationFromAnswers,
	activationGateView,
	activationSubmitGate,
	preActivation
} from '#lib/core/kernels.ts';
import type { FeeView } from '#lib/core/generated/FeeView.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { ActivationAnswers } from '#lib/core/generated/ActivationAnswers.ts';
import type { ChainAnswer } from '#lib/onboarding/generated/ChainAnswer.ts';
import { onActivationLearned, readActivation } from './activation';
import { _resetChainOneReceipts, noteChainOneReceipt } from './activation-receipts';
import { _resetUserOpReceiptPollCache, requestUserOpReceipt } from './tx-reconciler';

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
				case 'activation_from_answers':
					got = activationFromAnswers(input.answers as ActivationAnswers);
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
						(input.fee_view as FeeView | null) ?? null
					);
					break;
				case 'activation_call':
					got = activationCall(input.address as string);
					break;
				case 'pre_activation':
					got = preActivation(activation, (input.storage_durable as boolean | null) ?? null);
					break;
				default:
					throw new Error(`${c.name}: no arm for ${c.fn}`);
			}
			expect(got, c.name).toEqual(c.expect);
			answered += 1;
		}
		expect(answered).toBeGreaterThanOrEqual(30);
		expect(VECTORS.cases.some((c) => c.fn === 'activation_from_answer')).toBe(true);
		expect(
			VECTORS.cases.filter((c) => c.fn === 'activation_from_answers').length
		).toBeGreaterThanOrEqual(6);
		expect(VECTORS.cases.filter((c) => c.fn === 'pre_activation').length).toBeGreaterThanOrEqual(6);
	});
});

describe("readActivation (spec 111): Active is never one node's word", () => {
	beforeEach(() => {
		rpc.answer = null;
		rpc.corroborated = null;
		rpc.calls = [];
		_resetChainOneReceipts();
		_resetUserOpReceiptPollCache();
	});

	const body = (b: Record<string, unknown>) => ({ jsonrpc: '2.0', id: 1, ...b });
	const CODE = body({ result: '0x6080604052' });
	const EMPTY = body({ result: '0x' });
	/** The pool's corroborated answer: two endpoints, or one (`witness` null). */
	const pool =
		(
			first: Record<string, unknown>,
			witness: Record<string, unknown> | null,
			urls: [string, string] = ['https://ethereum-rpc.publicnode.com/', 'https://eth.drpc.org/'],
			ownNode = false
		) =>
		() =>
			Promise.resolve({
				body: first,
				witnessBody: witness,
				ownNode,
				soleProvider: false,
				url: urls[0],
				witnessUrl: witness === null ? null : urls[1]
			});

	it('asks eth_getCode on Ethereum of two endpoints, and code from both providers is active', async () => {
		rpc.corroborated = pool(CODE, CODE);
		expect(await readActivation(ADDRESS, false)).toBe('active');
		expect(rpc.calls).toEqual([{ method: 'eth_getCode', params: [ADDRESS, 'latest'], chainId: 1 }]);
	});

	it('code from one provider with no second answer is unknown', async () => {
		rpc.corroborated = pool(CODE, null);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		rpc.corroborated = pool(CODE, body({ error: { code: -32000, message: 'header not found' } }));
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
	});

	it('the same provider twice counts once', async () => {
		rpc.corroborated = pool(CODE, CODE, [
			'https://ethereum-rpc.publicnode.com/',
			'https://ethereum-rpc.publicnode.com/'
		]);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		rpc.corroborated = pool(CODE, CODE, [
			'https://eth-mainnet.g.alchemy.com/v2/k',
			'https://mainnet.g.alchemy.com/v2/k'
		]);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		// Hosts the pool did not name are one provider, not two.
		rpc.corroborated = () =>
			Promise.resolve({ body: CODE, witnessBody: CODE, ownNode: false, soleProvider: false });
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
	});

	it('code against no code is unknown, and said — never a silent pick', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		rpc.corroborated = pool(CODE, EMPTY);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		rpc.corroborated = pool(EMPTY, CODE);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		expect(warn).toHaveBeenCalledTimes(2);
		expect(String(warn.mock.calls[0])).toMatch(
			/disagree.*ethereum-rpc\.publicnode\.com.*eth\.drpc\.org/s
		);
		warn.mockRestore();
	});

	it('no code is not active — from two providers, or from one', async () => {
		rpc.corroborated = pool(EMPTY, EMPTY);
		expect(await readActivation(ADDRESS, false)).toBe('not_active');
		rpc.corroborated = pool(EMPTY, null);
		expect(await readActivation(ADDRESS, false)).toBe('not_active');
	});

	it('"Only use my node": the person\'s node alone stands', async () => {
		rpc.corroborated = pool(CODE, null, ['http://127.0.0.1:8545/', ''], true);
		expect(await readActivation(ADDRESS, false)).toBe('active');
	});

	it("a node's JSON-RPC error, no node answering, or garbage is unknown", async () => {
		rpc.corroborated = pool(body({ error: { code: -32000, message: 'header not found' } }), null);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		rpc.corroborated = null;
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		for (const result of ['<html>', 42, null, { code: '0x60' }, ['0x60']]) {
			rpc.corroborated = pool(body({ result }), body({ result }));
			expect(await readActivation(ADDRESS, false), JSON.stringify(result)).toBe('unknown');
		}
	});

	const deployReceipt = (success = true) => ({
		userOpHash: `0x${'ab'.repeat(32)}`,
		sender: ADDRESS.toLowerCase(),
		success,
		logs: [
			{
				address: '0x0000000071727De22E5E9d8BAf0edAc6f37da032',
				topics: [
					'0xd51a9c61267aa6196961883ecf5ff2da6619c37dac0fa92122513fb32c032d2d',
					`0x${'ab'.repeat(32)}`,
					`0x${'0'.repeat(24)}${ADDRESS.slice(2).toLowerCase()}`
				],
				data: '0x'
			}
		],
		receipt: { transactionHash: `0x${'cd'.repeat(32)}`, logs: [] }
	});

	it("the wallet's own deploying receipt on Ethereum is active — no node asked", async () => {
		// Through the one receipt chokepoint, as the send's waiter gets it.
		rpc.answer = async () => body({ result: deployReceipt() });
		await requestUserOpReceipt(`0x${'ab'.repeat(32)}`, 1);
		rpc.calls = [];
		expect(await readActivation(ADDRESS, false)).toBe('active');
		expect(rpc.calls).toEqual([]);
	});

	it('a receipt that proves nothing is no proof: the nodes decide', async () => {
		noteChainOneReceipt(deployReceipt(false));
		rpc.corroborated = pool(CODE, null);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
		// Another network's receipt is never kept.
		_resetChainOneReceipts();
		rpc.answer = async () => body({ result: deployReceipt() });
		await requestUserOpReceipt(`0x${'ef'.repeat(32)}`, 8453);
		expect(await readActivation(ADDRESS, false)).toBe('unknown');
	});

	it('an account already known active is not read again', async () => {
		rpc.corroborated = pool(EMPTY, EMPTY);
		expect(await readActivation(ADDRESS, true)).toBe('active');
		expect(rpc.calls).toEqual([]);
	});

	it('tells the session what every read learned', async () => {
		const heard: [string, Activation][] = [];
		const stop = onActivationLearned((address, activation) => heard.push([address, activation]));
		rpc.corroborated = pool(CODE, null);
		await readActivation(ADDRESS, false);
		rpc.corroborated = pool(CODE, CODE);
		await readActivation(ADDRESS, false);
		stop();
		expect(heard).toEqual([
			[ADDRESS, 'unknown'],
			[ADDRESS, 'active']
		]);
	});
});

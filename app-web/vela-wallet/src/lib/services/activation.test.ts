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
 *   `not_active`; the wallet's own deploying operation, read back through the
 *   RPC pool (the transaction's logs and the account's code), is `active` with
 *   no second provider asked — and the relay's receipt is never proof: a relay
 *   that lies about inclusion moves nothing.
 * - The wallet's own Save on its way, with a lagging pool: `unknown`
 *   (`deployment_pending`), never `not_active`, from the submit until the
 *   pool proves it (`active`) or ten minutes pass / the pool shows it failed
 *   (`not_active`, `deployment_lapsed`) — and a relay that lies holds it back
 *   ten minutes at most, never makes it `active`.
 */
import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const rpc = vi.hoisted(() => ({
	answer: null as ((method: string, params: unknown[], chainId: number) => Promise<unknown>) | null,
	corroborated: null as (() => Promise<unknown>) | null,
	calls: [] as { method: string; params: unknown[]; chainId: number }[]
}));
vi.mock('#lib/services/rpc-adapter.ts', () => ({
	rpcCall: async (method: string, params: unknown[], chainId: number) => {
		rpc.calls.push({ method, params, chainId });
		if (!rpc.answer) throw new Error('no stub');
		return rpc.answer(method, params, chainId);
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
import type { ActivationReading } from '#lib/core/generated/ActivationReading.ts';
import type { ActivationBasis } from '#lib/core/generated/ActivationBasis.ts';
import type { ChainAnswer } from '#lib/onboarding/generated/ChainAnswer.ts';
import { onActivationLearned, readActivation, readActivationReading } from './activation';
import {
	_resetChainOneOperations,
	chainOneOperationsOf,
	noteChainOneInclusion,
	noteChainOneSubmission
} from './activation-receipts';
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
					got = activationSubmitGate(
						chainId,
						activation,
						input.basis as ActivationBasis | undefined
					);
					break;
				case 'gate_view':
					got = activationGateView(chainId, activation, input.basis as ActivationBasis | undefined);
					break;
				case 'activate_card':
					got = activateCard(
						input.reading as ActivationReading,
						input.address as string,
						(input.fee_view as FeeView | null) ?? null
					);
					break;
				case 'activation_call':
					got = activationCall(input.address as string);
					break;
				case 'pre_activation':
					got = preActivation(
						activation,
						(input.basis as ActivationBasis | undefined) ?? null,
						(input.storage_durable as boolean | null) ?? null
					);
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
		_resetChainOneOperations();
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

	// The vectors' own deploying operation: its two EntryPoint logs and the
	// SafeProxy's runtime code, as a pool endpoint returns them.
	const DEPLOYED = VECTORS.cases.find(
		(c) => c.name === 'answers-own-deployment-read-through-the-pool'
	)!.input.answers as {
		address: string;
		deployments: { user_op_hash: string; logs: unknown[]; code: { result: string } }[];
	};
	const OWNER = DEPLOYED.address;
	const OP = DEPLOYED.deployments[0].user_op_hash;
	const LOGS = DEPLOYED.deployments[0].logs;
	const PROXY_CODE = DEPLOYED.deployments[0].code.result;
	const TX = `0x${'cd'.repeat(32)}`;
	const BUNDLER = new Set(['eth_getUserOperationReceipt', 'pimlico_getUserOperationStatus']);

	/** What the relay says (bundler methods) and what the pool says (the rest). */
	const chain =
		(relay: { receipt: unknown }, pool: { tx: unknown; code: string | null }) =>
		async (method: string, params: unknown[]) => {
			if (method === 'eth_getUserOperationReceipt') return body({ result: relay.receipt });
			if (method === 'eth_getTransactionReceipt') {
				return body({ result: params[0] === TX ? pool.tx : null });
			}
			if (method === 'eth_getCode') {
				if (pool.code === null) throw new Error('every endpoint failed');
				return body({ result: pool.code });
			}
			throw new Error(`unexpected ${method}`);
		};
	/** The relay's receipt: it says included, in `TX`, and carries logs of its own. */
	const relayReceipt = (sender = OWNER) => ({
		userOpHash: OP,
		sender,
		success: true,
		logs: LOGS,
		receipt: { transactionHash: TX, blockNumber: '0x1', logs: LOGS }
	});
	/** The relay reports inclusion through the one receipt chokepoint. */
	const included = async () => {
		await requestUserOpReceipt(OP, 1);
		rpc.calls = [];
	};

	it("the wallet's own deploying operation, read back through the pool, is active — no second provider", async () => {
		rpc.answer = chain(
			{ receipt: relayReceipt() },
			{ tx: { status: '0x1', transactionHash: TX, logs: LOGS }, code: PROXY_CODE }
		);
		await included();
		expect(await readActivation(OWNER, false)).toBe('active');
		// Only the pool was asked — the transaction the relay named, and the
		// code — and never the relay, never a corroborated read.
		expect(rpc.calls).toEqual([
			{ method: 'eth_getCode', params: [OWNER, 'latest'], chainId: 1 },
			{ method: 'eth_getTransactionReceipt', params: [TX], chainId: 1 }
		]);
		expect(rpc.calls.some((c) => BUNDLER.has(c.method))).toBe(false);
	});

	it('a relay that lies about inclusion is no proof: the providers decide', async () => {
		// The relay says included and hands over a perfect-looking receipt;
		// the pool knows no such transaction and reads no code. Ten minutes
		// on (the pending window is the core's): the providers' word.
		vi.useFakeTimers({ toFake: ['Date'] });
		rpc.answer = chain({ receipt: relayReceipt() }, { tx: null, code: '0x' });
		await included();
		vi.setSystemTime(Date.now() + 10 * 60_000);
		rpc.corroborated = pool(EMPTY, EMPTY);
		expect(await readActivation(OWNER, false)).toBe('not_active');
		rpc.corroborated = pool(CODE, null);
		expect(await readActivation(OWNER, false)).toBe('unknown');
		// Never the relay's logs, whatever it put in them.
		expect(rpc.calls.some((c) => BUNDLER.has(c.method))).toBe(false);
		vi.useRealTimers();
	});

	it("a transaction that holds another operation's events is no proof", async () => {
		const otherOp = JSON.parse(JSON.stringify(LOGS).replaceAll(OP.slice(2), 'ef'.repeat(32)));
		rpc.answer = chain(
			{ receipt: relayReceipt() },
			{ tx: { status: '0x1', transactionHash: TX, logs: otherOp }, code: PROXY_CODE }
		);
		await included();
		rpc.corroborated = pool(CODE, null);
		expect(await readActivation(OWNER, false)).toBe('unknown');
	});

	it('the events without the code are unknown — never active, never "not active"', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		rpc.answer = chain(
			{ receipt: relayReceipt() },
			{ tx: { status: '0x1', transactionHash: TX, logs: LOGS }, code: '0x' }
		);
		await included();
		rpc.corroborated = pool(EMPTY, EMPTY);
		expect(await readActivation(OWNER, false)).toBe('unknown');
		expect(warn).toHaveBeenCalledTimes(1);
		// The code read failed: unknown too.
		rpc.answer = chain(
			{ receipt: relayReceipt() },
			{ tx: { status: '0x1', transactionHash: TX, logs: LOGS }, code: null }
		);
		rpc.corroborated = null;
		expect(await readActivation(OWNER, false)).toBe('unknown');
		warn.mockRestore();
	});

	it("another account's or another network's receipt is never read", async () => {
		rpc.answer = chain(
			{ receipt: relayReceipt('0x0000000000000000000000000000000000000001') },
			{ tx: { status: '0x1', transactionHash: TX, logs: LOGS }, code: PROXY_CODE }
		);
		await included();
		rpc.corroborated = pool(CODE, null);
		expect(await readActivation(OWNER, false)).toBe('unknown');
		expect(rpc.calls.map((c) => c.method)).toEqual(['eth_getCode']);
		_resetChainOneOperations();
		_resetUserOpReceiptPollCache();
		rpc.answer = chain(
			{ receipt: relayReceipt() },
			{ tx: { status: '0x1', transactionHash: TX, logs: LOGS }, code: PROXY_CODE }
		);
		await requestUserOpReceipt(OP, 8453);
		rpc.calls = [];
		expect(await readActivation(OWNER, false)).toBe('unknown');
		expect(rpc.calls.map((c) => c.method)).toEqual(['eth_getCode']);
	});

	describe("the wallet's own Save on its way (the pool lags)", () => {
		const T0 = Date.UTC(2026, 11, 14, 12);
		const PENDING = {
			activation: 'unknown',
			basis: 'deployment_pending',
			deployment_lapsed: false
		};
		beforeEach(() => {
			vi.useFakeTimers({ toFake: ['Date'] });
			vi.setSystemTime(T0);
			// This origin's storage, as a browser has it.
			const items = new Map<string, string>();
			vi.stubGlobal('localStorage', {
				getItem: (key: string) => items.get(key) ?? null,
				setItem: (key: string, value: string) => void items.set(key, String(value)),
				removeItem: (key: string) => void items.delete(key)
			});
		});
		afterEach(() => {
			vi.useRealTimers();
			vi.unstubAllGlobals();
		});

		it('submitted, no receipt yet, two providers read no code: pending — never "not active"', async () => {
			noteChainOneSubmission(OP, OWNER);
			rpc.answer = chain({ receipt: null }, { tx: null, code: '0x' });
			rpc.corroborated = pool(EMPTY, EMPTY);
			vi.setSystemTime(T0 + 20_000);
			expect(await readActivationReading(OWNER, false)).toEqual(PENDING);
			// Nothing was named, so nothing but the providers was asked.
			expect(rpc.calls.map((c) => c.method)).toEqual(['eth_getCode']);
			expect(rpc.calls[0].params).toEqual([OWNER, 'latest']);
		});

		it('the relay named the transaction, the pool has not seen it: pending; then the pool proves it', async () => {
			noteChainOneSubmission(OP, OWNER);
			vi.setSystemTime(T0 + 15_000);
			const seen = { tx: null as unknown, code: '0x' };
			rpc.answer = async (method, params) =>
				chain({ receipt: relayReceipt() }, { tx: seen.tx, code: seen.code })(method, params);
			await included();
			rpc.corroborated = pool(EMPTY, EMPTY);
			expect(await readActivationReading(OWNER, false)).toEqual(PENDING);
			// A block later the pool has it: active, through the pool alone.
			seen.tx = { status: '0x1', transactionHash: TX, logs: LOGS };
			seen.code = PROXY_CODE;
			vi.setSystemTime(T0 + 27_000);
			expect(await readActivationReading(OWNER, false)).toEqual({
				activation: 'active',
				basis: 'own_deployment',
				deployment_lapsed: false
			});
		});

		it('the window is the submit plus ten minutes — a later receipt does not move it', async () => {
			noteChainOneSubmission(OP, OWNER);
			rpc.answer = chain({ receipt: relayReceipt() }, { tx: null, code: '0x' });
			vi.setSystemTime(T0 + 9 * 60_000);
			await included();
			rpc.corroborated = pool(EMPTY, EMPTY);
			vi.setSystemTime(T0 + 10 * 60_000 - 1);
			expect((await readActivationReading(OWNER, false)).basis).toBe('deployment_pending');
			vi.setSystemTime(T0 + 10 * 60_000);
			expect(await readActivationReading(OWNER, false)).toEqual({
				activation: 'not_active',
				basis: 'corroborated',
				deployment_lapsed: true
			});
			expect(chainOneOperationsOf(OWNER)[0]).toMatchObject({ submittedAtMs: T0 });
		});

		it('the pool shows the transaction failed: lapsed at once, Save again', async () => {
			noteChainOneSubmission(OP, OWNER);
			const failed = JSON.parse(JSON.stringify(LOGS)) as { data: string }[];
			// UserOperationEvent's `success` word to zero.
			failed[1].data = failed[1].data.slice(0, 66 + 63) + '0' + failed[1].data.slice(66 + 64);
			rpc.answer = chain(
				{ receipt: relayReceipt() },
				{ tx: { status: '0x1', transactionHash: TX, logs: failed }, code: '0x' }
			);
			await included();
			rpc.corroborated = pool(EMPTY, EMPTY);
			vi.setSystemTime(T0 + 30_000);
			expect(await readActivationReading(OWNER, false)).toEqual({
				activation: 'not_active',
				basis: 'corroborated',
				deployment_lapsed: true
			});
		});

		it('a relay that lies — a transaction that does not exist — holds it pending ten minutes at most, never active', async () => {
			noteChainOneSubmission(OP, OWNER);
			// A perfect-looking receipt for a transaction the pool never sees.
			rpc.answer = chain({ receipt: relayReceipt() }, { tx: null, code: '0x' });
			await included();
			rpc.corroborated = pool(EMPTY, EMPTY);
			for (const at of [1_000, 120_000, 599_999]) {
				vi.setSystemTime(T0 + at);
				expect(await readActivationReading(OWNER, false), String(at)).toEqual(PENDING);
			}
			vi.setSystemTime(T0 + 600_000);
			expect(await readActivation(OWNER, false)).toBe('not_active');
			// And it receipts again with yet another transaction: the window
			// does not restart.
			noteChainOneInclusion(OP, {
				sender: OWNER,
				receipt: { transactionHash: `0x${'77'.repeat(32)}` }
			});
			expect(await readActivation(OWNER, false)).toBe('not_active');
			expect(rpc.calls.some((c) => BUNDLER.has(c.method))).toBe(false);
		});

		it('a relay that names a transaction holding another operation: lapsed at once', async () => {
			noteChainOneSubmission(OP, OWNER);
			const otherOp = JSON.parse(JSON.stringify(LOGS).replaceAll(OP.slice(2), 'ef'.repeat(32)));
			rpc.answer = chain(
				{ receipt: relayReceipt() },
				{ tx: { status: '0x1', transactionHash: TX, logs: otherOp }, code: '0x' }
			);
			await included();
			rpc.corroborated = pool(EMPTY, EMPTY);
			expect((await readActivationReading(OWNER, false)).deployment_lapsed).toBe(true);
		});

		it('pending is never active, and two providers reading code still are', async () => {
			noteChainOneSubmission(OP, OWNER);
			rpc.answer = chain({ receipt: null }, { tx: null, code: '0x' });
			rpc.corroborated = pool(CODE, null);
			expect(await readActivation(OWNER, false)).toBe('unknown');
			rpc.corroborated = pool(CODE, CODE);
			expect(await readActivation(OWNER, false)).toBe('active');
		});

		it("another account's submit is not this wallet's Save", async () => {
			noteChainOneSubmission(OP, '0x0000000000000000000000000000000000000001');
			rpc.corroborated = pool(EMPTY, EMPTY);
			expect(await readActivationReading(OWNER, false)).toEqual({
				activation: 'not_active',
				basis: 'corroborated',
				deployment_lapsed: false
			});
		});

		it("kept in this origin's storage, read back from it (a reload, another tab)", async () => {
			noteChainOneSubmission(OP, OWNER);
			const kept = localStorage.getItem('vela.chainOneOperations');
			expect(JSON.parse(kept ?? '[]')).toEqual([
				{
					sender: OWNER.toLowerCase(),
					userOpHash: OP.toLowerCase(),
					transactionHash: null,
					submittedAtMs: T0
				}
			]);
			// Garbage in storage is no operation.
			localStorage.setItem('vela.chainOneOperations', '[{"sender":"x"}, 3, null]');
			expect(chainOneOperationsOf(OWNER)).toEqual([]);
			localStorage.setItem('vela.chainOneOperations', 'nope');
			noteChainOneSubmission(OP, OWNER);
			expect(chainOneOperationsOf(OWNER)).toHaveLength(1);
		});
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

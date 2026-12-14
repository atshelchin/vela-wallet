/**
 * Spec 111 (B8) — the activation gate on a dApp's transaction, driven through
 * the REAL core (wasm) and the real executor: the one machine the extension's
 * request window, WalletPair and Vela Connect all hand their requests to.
 *
 * Until the wallet's Safe has code on Ethereum it sends only on Ethereum: an
 * `eth_sendTransaction` or `wallet_sendCalls` on another network opens the
 * sheet already refused (the reason and the way forward), and the page is
 * answered EIP-1193 4100 with the core's English reason — never "user
 * rejected", never a silent drop. "Can't confirm" (no node answered) offers
 * Try again, which reads Ethereum again. Message signing is not gated, and
 * nothing is submitted on a refusal.
 */
import '#lib/i18n/wasm-init.server.ts';
import { describe, expect, it, vi } from 'vitest';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { ActivationBasis } from '#lib/core/generated/ActivationBasis.ts';
import type { ActivationReading } from '#lib/core/generated/ActivationReading.ts';

const chain = vi.hoisted(() => ({
	activation: 'not_active' as Activation,
	basis: 'corroborated' as ActivationBasis,
	reads: 0
}));
vi.mock('#lib/services/activation.ts', () => ({
	readActivationReading: async (): Promise<ActivationReading> => {
		chain.reads += 1;
		return { activation: chain.activation, basis: chain.basis, deployment_lapsed: false };
	}
}));
const submit = vi.hoisted(() => ({ calls: 0 }));
vi.mock('#lib/services/dapp-submit.ts', async (importOriginal) => {
	const actual = await importOriginal<typeof import('#lib/services/dapp-submit.ts')>();
	return {
		...actual,
		handleDAppRequest: async () => {
			submit.calls += 1;
			return '0x' + '00'.repeat(32);
		}
	};
});

import type { SignEvent } from '#lib/core/generated/SignEvent.ts';
import type { SignView } from '#lib/core/generated/SignView.ts';
import { createSignRequestSession } from './sign-session';
import type { SignShellPorts } from './sign-types';

const ACCOUNT = '0x88cCA0EeDbF2C4426110bbFc998F048689266894';
const TO = '0x76875e38fc6Bc2dEDCaed807cE00782DB5C0D141';
const NOT_ACTIVE =
	'This wallet is not saved to Ethereum yet. Its first transaction on Ethereum mainnet saves it; until then it can send only on Ethereum.';
const UNKNOWN =
	"The wallet can't confirm it is saved to Ethereum right now, so it can't send on this network. Try again in a moment.";
const PENDING =
	"This wallet's save to Ethereum is still confirming, so it can't send on this network yet. Try again once it's confirmed on Ethereum.";

type Answer = {
	id: string;
	result?: unknown;
	error?: { code: number; message: string; kind?: string };
};

function ports(answers: Answer[]): SignShellPorts {
	return {
		transportFor: () => ({
			sendResponse: (id, result, error) => answers.push({ id, result, error })
		}),
		opSubmitted: () => {},
		opSigned: () => {},
		ceremony: () => {},
		askerLive: async () => true,
		approvedAtMs: () => null,
		requestOrigin: () => 'https://app.example',
		assetSim: () => null,
		switchActiveAccount: async () => {},
		recordsWritten: () => {}
	};
}

const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

/** One request, as `DappRequestHost` (and Connect, and WalletPair) hand it to the machine. */
async function arrive(method: string, params: unknown[], siteChain: number) {
	const answers: Answer[] = [];
	const state: { view: SignView | null } = { view: null };
	const faults: unknown[] = [];
	const session = createSignRequestSession({
		ports: ports(answers),
		onView: (next) => (state.view = next),
		onError: (error) => faults.push(error)
	});
	session.start({ type: 'networks_changed', chain_ids: [1, 100] });
	session.dispatch({
		type: 'accounts_changed',
		accounts: [{ address: ACCOUNT, credential_id: 'cred-1' }],
		active_index: 0
	});
	session.dispatch({
		type: 'request_arrived',
		id: 'rid-111',
		method,
		params_json: JSON.stringify(params),
		origin: 'https://app.example',
		transport_id: 'ext-111',
		dedicated_transport: true,
		per_request_chain: siteChain,
		dapp: null,
		granted_address: ACCOUNT,
		requested_address: null,
		request_ts_ms: null,
		now_ms: Date.now(),
		first_party: false
	});
	await settle();
	await settle();
	return {
		answers,
		state,
		faults,
		dispatch: async (event: SignEvent) => {
			session.dispatch(event);
			await settle();
			await settle();
		},
		dispose: () => session.dispose()
	};
}

const tx = [{ from: ACCOUNT, to: TO, value: '0x1' }];
const batch = (chainId: string) => [
	{ version: '2.0.0', from: ACCOUNT, chainId, calls: [{ to: TO, value: '0x1' }] }
];

describe('the activation gate on a dApp transaction (spec 111 B8)', () => {
	for (const [method, params] of [
		['eth_sendTransaction', tx],
		['wallet_sendCalls', batch('0x64')]
	] as const) {
		it(`${method} on Gnosis from a wallet not active on Ethereum: refused, 4100 with the reason`, async () => {
			chain.activation = 'not_active';
			submit.calls = 0;
			const run = await arrive(method, [...params], 100);
			expect(run.faults).toEqual([]);
			// The sheet opens already refused: the reason and the way forward.
			expect(run.state.view?.gate).toMatchObject({
				refusal: 'not_active',
				reason_key: 'activation.gate.notActiveReason',
				way_forward_key: 'activation.gate.notActiveWay',
				retry: false
			});
			// Closing it answers the page — the refusal, never "user rejected".
			if (run.answers.length === 0) await run.dispatch({ type: 'reject_tapped' });
			expect(run.answers).toEqual([
				{
					id: 'rid-111',
					result: undefined,
					error: { code: 4100, kind: 'not_activated', message: NOT_ACTIVE }
				}
			]);
			expect(submit.calls).toBe(0);
			run.dispose();
		});
	}

	it('Ethereum did not answer: refused with Try again, which reads it again', async () => {
		chain.activation = 'unknown';
		chain.reads = 0;
		const run = await arrive('eth_sendTransaction', tx, 100);
		expect(run.state.view?.gate).toMatchObject({ refusal: 'unknown', retry: true });
		const before = chain.reads;
		chain.activation = 'active';
		await run.dispatch({ type: 'retry_tapped' });
		expect(chain.reads).toBeGreaterThan(before);
		expect(run.state.view?.gate ?? null).toBeNull();
		run.dispose();
	});

	it('Ethereum unknown and the sheet closed: 4100 with the "can’t confirm" reason', async () => {
		chain.activation = 'unknown';
		const run = await arrive('eth_sendTransaction', tx, 100);
		if (run.answers.length === 0) await run.dispatch({ type: 'reject_tapped' });
		expect(run.answers[0]?.error).toEqual({
			code: 4100,
			kind: 'activation_unknown',
			message: UNKNOWN
		});
		run.dispose();
	});

	it('its own Save to Ethereum still confirming: said so, Try again, and 4100 with that reason', async () => {
		chain.activation = 'unknown';
		chain.basis = 'deployment_pending';
		const run = await arrive('eth_sendTransaction', tx, 100);
		// Not "Ethereum didn't answer" — it did, and the Save is on its way.
		expect(run.state.view?.gate).toEqual({
			refusal: 'deployment_pending',
			reason_key: 'activation.gate.deploymentPendingReason',
			way_forward_key: 'activation.gate.deploymentPendingWay',
			retry: true
		});
		const before = chain.reads;
		await run.dispatch({ type: 'retry_tapped' });
		expect(chain.reads).toBeGreaterThan(before);
		expect(run.state.view?.gate?.refusal).toBe('deployment_pending');
		if (run.answers.length === 0) await run.dispatch({ type: 'reject_tapped' });
		expect(run.answers[0]?.error).toEqual({
			code: 4100,
			kind: 'activation_pending',
			message: PENDING
		});
		expect(submit.calls).toBe(0);
		chain.basis = 'corroborated';
		run.dispose();
	});

	it('an active wallet is not gated', async () => {
		chain.activation = 'active';
		const run = await arrive('eth_sendTransaction', tx, 100);
		expect(run.state.view?.gate ?? null).toBeNull();
		expect(run.answers).toEqual([]);
		run.dispose();
	});

	it('on Ethereum itself nothing is gated — the first operation there is the activation', async () => {
		chain.activation = 'not_active';
		const run = await arrive('eth_sendTransaction', tx, 1);
		expect(run.state.view?.gate ?? null).toBeNull();
		expect(run.answers).toEqual([]);
		run.dispose();
	});

	it('a message signature is not a transaction and is not gated', async () => {
		chain.activation = 'not_active';
		const run = await arrive('personal_sign', ['0x68656c6c6f', ACCOUNT], 100);
		expect(run.state.view?.gate ?? null).toBeNull();
		expect(run.answers).toEqual([]);
		run.dispose();
	});
});

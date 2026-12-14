/**
 * Spec 111: is this wallet active on Ethereum? — the one read behind the
 * activation gate (B8), the home's "Activate on Ethereum" card and the
 * machines' `ReadActivation`.
 *
 * `eth_getCode(address, "latest")` on chain 1, asked of two INDEPENDENT
 * endpoints through the RPC pool's corroborated call (`rpcCorroboratedCall`:
 * a second provider, each asked its chain first; or, with "Only use my node",
 * the person's node alone, said as such). Each answer goes to the core as the
 * node gave it, with the endpoint's host, and what they MEAN is the core's
 * (`activationFromAnswers`): `active` needs code from two providers (the same
 * provider twice counts once), or the wallet's own deploying operation read
 * back through its own RPC pool (`deploymentsOf`: the transaction the relay's
 * receipt named, its logs from `eth_getTransactionReceipt` and the account's
 * `eth_getCode`, both asked of the pool — never the relay; the core wants
 * `UserOperationEvent` with success = 1, `AccountDeployed` for that
 * userOpHash and the account, and the SafeProxy's code — then no second
 * provider is asked), or the person's own node alone by their choice. The
 * relay's receipt itself is never handed over: it is the relay's word
 * (whitepaper A.6, A.13.9). Code from one provider with no
 * second answer is `unknown` (the gate refuses, retry); code against no code
 * is `unknown` and logged (`basis: 'disagreed'`), never a pick; no code is
 * `not_active`, which is never cached and only refuses. Only `active` is
 * cached on the account (a Safe cannot be undeployed), so an account the
 * device already knows as activated is not read again.
 *
 * Activation is a gate, not a key source: on another network the wallet's
 * keys are read from Ethereum and must derive its address before anything is
 * built from them (spec 111 B10), so even providers that claim code the
 * wallet does not have open the gate onto a refusal, not onto someone else's
 * keys.
 */
import { activationFromAnswers } from '#lib/core/kernels.ts';
import type { Activation } from '#lib/core/generated/Activation.ts';
import type { ActivationReading } from '#lib/core/generated/ActivationReading.ts';
import type { ChainAnswer } from '#lib/core/generated/ChainAnswer.ts';
import type { DeployingOperation } from '#lib/core/generated/DeployingOperation.ts';
import type { EndpointAnswer } from '#lib/core/generated/EndpointAnswer.ts';
import { loadAccounts } from '#lib/onboarding/core/storage.ts';
import { chainOneInclusionsOf } from './activation-receipts';
import { rpcCall, rpcCorroboratedCall } from './rpc-adapter';
import type { RPCResponse } from './rpc-pool-endpoints';

/** Ethereum mainnet — where every wallet's configuration lives (D3). */
export const ACTIVATION_CHAIN_ID = 1;

/** What a read learned, for the session to cache (`ActivationKnown`). */
type Listener = (address: string, activation: Activation) => void;
const listeners = new Set<Listener>();

/**
 * Hear every activation a read learns — the session subscribes, so whatever
 * screen asked (the home, a send, a dApp request), an `active` wallet is
 * cached on its record once.
 */
export function onActivationLearned(listener: Listener): () => void {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/**
 * Does this device already know `address` as active (`Account.activated`,
 * the core's cache)? Read from storage, so any document of the origin sees
 * what another learned. Never throws.
 */
export function knownActive(address: string): boolean {
	try {
		const lower = address.toLowerCase();
		return loadAccounts().some(
			(account) => account.address.toLowerCase() === lower && account.activated === true
		);
	} catch {
		return false;
	}
}

/** A node's body as the core's `ChainAnswer` — judged by nobody here. */
function chainAnswerOf(body: RPCResponse | null | undefined): ChainAnswer {
	if (body === null || body === undefined) return { type: 'unreachable' };
	if (body.error) return { type: 'error', message: String(body.error.message ?? '') };
	if (typeof body.result !== 'string') return { type: 'unreachable' };
	return { type: 'ok', result: body.result };
}

/**
 * The host of an endpoint URL (with its port: two local nodes are two). A
 * URL that does not parse is itself; none is `''` — which, for the core,
 * is one provider however often it appears.
 */
function hostOf(url: string | null | undefined): string {
	if (!url) return '';
	try {
		return new URL(url).host;
	} catch {
		return url;
	}
}

/**
 * Read `address`'s activation on Ethereum. `known` is the account record's
 * cached `activated` — `true` answers at once. Never throws: a read no node
 * answered is `unknown`.
 */
export async function readActivation(
	address: string,
	known = knownActive(address)
): Promise<Activation> {
	if (known) return 'active';
	const activation = (await judge(address)).activation;
	for (const listener of listeners) {
		try {
			listener(address, activation);
		} catch {
			// A listener's trouble is its own.
		}
	}
	return activation;
}

/**
 * The wallet's own operations on Ethereum, read back through its RPC pool:
 * for each transaction a relay's receipt named, that transaction's logs as a
 * pool endpoint returns them (`eth_getTransactionReceipt`), and the account's
 * code (`eth_getCode`, asked once). The relay is never asked: `rpcCall`
 * sends these methods to the RPC pool, not the bundler. A transaction the
 * pool does not know has no logs; a read that failed is unreachable.
 */
async function deploymentsOf(address: string): Promise<DeployingOperation[]> {
	const inclusions = chainOneInclusionsOf(address);
	if (inclusions.length === 0) return [];
	const read = async (method: string, params: unknown[]): Promise<RPCResponse | null> => {
		try {
			return (await rpcCall(method, params, ACTIVATION_CHAIN_ID)) as RPCResponse;
		} catch {
			return null;
		}
	};
	const [code, ...receipts] = await Promise.all([
		read('eth_getCode', [address, 'latest']),
		...inclusions.map((inclusion) => read('eth_getTransactionReceipt', [inclusion.transactionHash]))
	]);
	const codeAnswer = chainAnswerOf(code);
	return inclusions.map((inclusion, i) => {
		const result = receipts[i]?.result as { logs?: unknown } | null | undefined;
		return {
			user_op_hash: inclusion.userOpHash,
			logs: Array.isArray(result?.logs) ? result.logs : [],
			code: codeAnswer
		};
	});
}

async function judge(address: string): Promise<ActivationReading> {
	try {
		// The wallet's own deploying operation, when a receipt named its
		// transaction, read back through the pool: proof enough when its
		// events and the code say so — no second provider is asked.
		const deployments = await deploymentsOf(address);
		if (deployments.length > 0) {
			const reading = activationFromAnswers({
				address,
				answers: [],
				own_node_only: false,
				deployments
			});
			if (reading.activation === 'active') return reading;
		}
		const answers: EndpointAnswer[] = [];
		let ownNodeOnly = false;
		try {
			const answer = await rpcCorroboratedCall(
				'eth_getCode',
				[address, 'latest'],
				ACTIVATION_CHAIN_ID
			);
			answers.push({ host: hostOf(answer.url), answer: chainAnswerOf(answer.body) });
			if (answer.witnessBody !== null) {
				answers.push({
					host: hostOf(answer.witnessUrl),
					answer: chainAnswerOf(answer.witnessBody)
				});
			}
			ownNodeOnly = answer.ownNode;
		} catch {
			// No node answered: no answers, `unknown`.
		}
		const reading = activationFromAnswers({
			address,
			answers,
			own_node_only: ownNodeOnly,
			deployments
		});
		if (reading.basis === 'disagreed') {
			// Never a silent pick: the read is `unknown`, and why is said.
			console.warn(
				`[activation] Ethereum's answers disagree on code at ${address}:`,
				answers
					.map(
						(a) =>
							`${a.host || '?'}=${a.answer.type === 'ok' ? a.answer.result.slice(0, 10) : a.answer.type}`
					)
					.join(', '),
				deployments.length > 0
					? `; own operation ${deployments.map((d) => `${d.user_op_hash.slice(0, 10)} code=${d.code.type === 'ok' ? d.code.result.slice(0, 10) : d.code.type}`).join(', ')}`
					: ''
			);
		}
		return reading;
	} catch {
		// The core could not be asked: nothing was read.
		return { activation: 'unknown', basis: 'unanswered' };
	}
}

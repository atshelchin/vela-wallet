/**
 * The legacy Gnosis registry, read on the chain alone (spec 111 D6).
 *
 * Wallets created before spec 111 were recorded in the registry contract on
 * Gnosis. Nothing new is ever written there, and no index service is asked:
 * what is left is one read-only walk, `vela_core::registry_resolve::confirm_step`
 * (§37), which asks the chain whether an address is the wallet a key founds.
 * WHICH calls are made and what their answers mean are the core's; this file
 * carries the `eth_call`s.
 */

import { loadCore, registryResolveConfirmStep } from '#lib/core/client.ts';
import { publicRpcs } from '#lib/services/rpc-pool-endpoints.ts';
import type { Identity } from '../generated/Identity';

const READ_TIMEOUT_MS = 15_000;

/** Who vouched for an answer — the core's `VerifiedBy`, passed on untouched. */
export type VerifiedBy = 'gnosis' | 'ethereum' | 'none';

type ConfirmRequest = { type: 'eth_call'; id: string; chain_id: number; to: string; data: string };
type ConfirmAnswer = { id: string; outcome: 'ok' | 'not_found' | 'failed'; body: string | null };
type ConfirmStep =
	| { type: 'ask'; requests: ConfirmRequest[] }
	| { type: 'done'; identity: Identity; verified_by: VerifiedBy };

/** How many rounds a walk may take; it only stops a contract bug from spinning. */
const MAX_ROUNDS = 16;

/** One `eth_call` on one chain, through its public RPCs in order. `null` = the
 *  chain did not answer (every endpoint failed, or an RPC error). A bare `0x`
 *  IS an answer ("no such contract here") and is passed on as one. */
async function ethCall(chainId: number, to: string, data: string): Promise<string | null> {
	for (const url of publicRpcs(chainId)) {
		const controller = new AbortController();
		const timer = setTimeout(() => controller.abort(), READ_TIMEOUT_MS);
		try {
			const response = await fetch(url, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					jsonrpc: '2.0',
					id: 1,
					method: 'eth_call',
					params: [{ to, data }, 'latest']
				}),
				signal: controller.signal
			});
			const body = (await response.json()) as { result?: unknown };
			if (typeof body.result === 'string') return body.result;
		} catch {
			/* next endpoint */
		} finally {
			clearTimeout(timer);
		}
	}
	return null;
}

/**
 * §37 (review 1-7): ask the CHAIN alone whether `address` is the wallet the
 * key `publicKeyHex` founds — `vela_core::registry_resolve::confirm_step`,
 * driven to its end. What it found is the core's: `confirmed`, `refuted`, or
 * still `unconfirmed` (no chain answered, or none holds the group) — which
 * changes nothing.
 */
export async function confirmIdentity(
	publicKeyHex: string,
	address: string
): Promise<{ identity: Identity; verifiedBy: VerifiedBy }> {
	await loadCore();
	const answers: ConfirmAnswer[] = [];
	for (let round = 0; round < MAX_ROUNDS; round++) {
		const next = JSON.parse(
			registryResolveConfirmStep(publicKeyHex, address, JSON.stringify(answers))
		) as ConfirmStep;
		if (next.type === 'done') return { identity: next.identity, verifiedBy: next.verified_by };
		answers.push(
			...(await Promise.all(
				next.requests.map(async (request): Promise<ConfirmAnswer> => {
					if (request.type !== 'eth_call') return { id: request.id, outcome: 'failed', body: null };
					const result = await ethCall(request.chain_id, request.to, request.data);
					return result === null
						? { id: request.id, outcome: 'failed', body: null }
						: { id: request.id, outcome: 'ok', body: result };
				})
			))
		);
	}
	// A walk that never ended proved nothing.
	return { identity: 'unconfirmed', verifiedBy: 'none' };
}

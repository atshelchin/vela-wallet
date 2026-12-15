/**
 * The shell's half of a core "walk" — WEB.
 *
 * The core's walks (`wallet_keys`, `name_verify`, `record_step`) are pure
 * functions of a transcript: the core says what to read, the shell reads it,
 * appends the answer and asks again. They speak the same request/answer types
 * (`registry_chain::LookupRequest`), so they are carried by this one
 * transport. Every rule — what is asked, in what order, what an answer means
 * — is the core's; nothing here decides. Spec 111: chain reads only — the
 * passkey index (`index_get`) is gone.
 */
import { poolRpcCall } from './rpc-pool';

/** `registry_chain::LookupRequest`, as it crosses the boundary. */
export type WalkRequest =
	| { type: 'eth_call'; id: string; chain_id: number; to: string; data: string }
	| { type: 'get_code'; id: string; chain_id: number; address: string }
	| {
			type: 'get_logs';
			id: string;
			chain_id: number;
			address: string;
			topics: string[];
			from_block: number;
			to_block: number;
	  }
	| { type: 'block_number'; id: string; chain_id: number }
	| { type: 'get_code_at'; id: string; chain_id: number; address: string; block: number };

/** `registry_lookup::LookupAnswer`. `not_found` is the other side SAYING no;
 *  `failed` is nobody saying anything — the core's caching rule hangs on it. */
export interface WalkAnswer {
	id: string;
	outcome: 'ok' | 'not_found' | 'failed';
	body: string | null;
}

/** A walk is a handful of rounds; this only stops a contract bug from spinning. */
const MAX_ROUNDS = 16;

const failed = (id: string): WalkAnswer => ({ id, outcome: 'failed', body: null });

/** Perform one request. Never throws: every failure is `failed`. */
export async function performWalkRequest(request: WalkRequest): Promise<WalkAnswer> {
	const { id } = request;
	try {
		if (request.type === 'eth_call') {
			const response = await poolRpcCall(
				'eth_call',
				[{ to: request.to, data: request.data }, 'latest'],
				request.chain_id
			);
			// A bare `0x` is an ANSWER ("no such contract here") and is passed on as
			// one; only an RPC error or a missing result is a silence.
			return response.error == null && typeof response.result === 'string'
				? { id, outcome: 'ok', body: response.result }
				: failed(id);
		}
		if (request.type === 'get_logs') {
			// Spec 112: the account record's `SafeSetup`, at one block. The answer's
			// body is the logs array as JSON text.
			const response = await poolRpcCall(
				'eth_getLogs',
				[
					{
						address: request.address,
						topics: request.topics,
						fromBlock: `0x${request.from_block.toString(16)}`,
						toBlock: `0x${request.to_block.toString(16)}`
					}
				],
				request.chain_id
			);
			if (response.error != null) return { id, outcome: 'not_found', body: null };
			return Array.isArray(response.result)
				? { id, outcome: 'ok', body: JSON.stringify(response.result) }
				: failed(id);
		}
		if (request.type === 'block_number') {
			// Spec 112 (B13): the head, the deployment search's upper end.
			const response = await poolRpcCall('eth_blockNumber', [], request.chain_id);
			return response.error == null && typeof response.result === 'string'
				? { id, outcome: 'ok', body: response.result }
				: failed(id);
		}
		// `get_code_at` (spec 112 B13: the deployment search, an archive read —
		// a node without old state answers with an error, `not_found`) or
		// `get_code` at the head.
		const response = await poolRpcCall(
			'eth_getCode',
			[
				request.address,
				request.type === 'get_code_at' ? `0x${request.block.toString(16)}` : 'latest'
			],
			request.chain_id
		);
		// `0x` (no code) is an answer; a JSON-RPC error is the node saying no
		// (`not_found`, the core's word for it); no result is a silence.
		if (response.error != null) return { id, outcome: 'not_found', body: null };
		return typeof response.result === 'string'
			? { id, outcome: 'ok', body: response.result }
			: failed(id);
	} catch {
		return failed(id);
	}
}

/**
 * Drive a walk to its end. `step` is the core function closed over its fixed
 * arguments: transcript JSON in, step JSON out. Resolves with the `done` step,
 * or `null` if the core never finished (a contract bug, not a network state).
 */
export async function runWalk<Done extends { type: 'done' }>(
	step: (answersJson: string) => string,
	/** At most this many rounds (the deployment search bisects: up to 40). */
	maxRounds = MAX_ROUNDS
): Promise<Done | null> {
	const answers: WalkAnswer[] = [];
	for (let round = 0; round < maxRounds; round++) {
		const next = JSON.parse(step(JSON.stringify(answers))) as
			{ type: 'ask'; requests: WalkRequest[] } | Done;
		if (next.type === 'done') return next;
		// "Together, if the shell can."
		answers.push(...(await Promise.all(next.requests.map(performWalkRequest))));
	}
	return null;
}

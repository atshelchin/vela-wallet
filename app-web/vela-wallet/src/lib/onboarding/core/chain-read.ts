/**
 * Spec 111: the one chain read the onboarding machines ask for —
 * `ReadChain{chain_id, read}`, an `eth_getCode` or an `eth_call` on the chain
 * the core names (Ethereum for the wallet's key set, Gnosis for a legacy
 * wallet's registry contract), through the RPC pool like every other read.
 *
 * Nothing here judges the answer: the node's `result` goes back verbatim, its
 * JSON-RPC error as an error, and a read no node answered as `unreachable` —
 * the three facts the core tells apart (a refusal is never guessed from
 * silence).
 */
import { rpcCall } from '#lib/services/rpc-adapter.ts';
import type { ChainAnswer } from '../generated/ChainAnswer';
import type { ChainRead } from '../generated/ChainRead';

export async function readChain(chainId: number, read: ChainRead): Promise<ChainAnswer> {
	const [method, params] =
		read.type === 'get_code'
			? (['eth_getCode', [read.address, 'latest']] as const)
			: (['eth_call', [{ to: read.to, data: read.data }, 'latest']] as const);
	let response: Awaited<ReturnType<typeof rpcCall>>;
	try {
		// The person's own ask — they pressed Sign in, or Try again after
		// "Can't read the blockchain": every node is tried past its cooldown
		// (r17-10), so a Try again is never answered from the last failure.
		response = await rpcCall(method, [...params], chainId, { person: true });
	} catch {
		return { type: 'unreachable' };
	}
	if (response.error) return { type: 'error', message: response.error.message };
	if (typeof response.result !== 'string') return { type: 'unreachable' };
	return { type: 'ok', result: response.result };
}

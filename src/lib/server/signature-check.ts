/**
 * Whether an Ethereum account signed a hash, asked of the chain itself: ERC-6492's universal
 * validation, one `eth_call` that deploys nothing (a contract-creation call whose constructor
 * returns one byte). The validator, as ERC-6492 specifies it:
 *
 * - a signature ending in ERC-6492's magic suffix (`0x6492` × 16) is `abi.encode(factory,
 *   factoryCalldata, signature)`: the factory is called first (the account's own deployment, in
 *   this call only), then the account's ERC-1271 `isValidSignature(hash, signature)` is asked;
 * - an address with code: ERC-1271 `isValidSignature(hash, signature)` must answer `0x1626ba7e`;
 * - an address without code: a 65-byte `r ‖ s ‖ v` signature must recover to it (ecrecover).
 *
 * The validator's bytecode is the reference implementation's (ERC-6492 "UniversalSigValidator",
 * `ValidateSigOffchain`), as viem 2.54.6 ships it (MIT; `erc6492SignatureValidatorByteCode`):
 * constructor `(address signer, bytes32 hash, bytes signature)`, returning `0x01` or `0x00`.
 *
 * What an RPC answers decides only when it answers: `0x01` is valid; `0x00` or a revert is
 * not. Anything else (no answer, an HTTP or JSON-RPC failure that is not a revert, an answer of
 * another shape) is "could not check": the next RPC is asked, and when none answers the caller
 * refuses with 503 (never accepts what it could not check).
 */
import type { Fetch } from './transport.ts';

export const ERC6492_MAGIC = `0x${'6492'.repeat(16)}`;

/** ERC-6492's reference validator (ValidateSigOffchain), as viem 2.54.6 ships it. */
export const ERC6492_VALIDATOR =
	'0x608060405234801561001057600080fd5b5060405161069438038061069483398101604081905261002f9161051e565b600061003c848484610048565b9050806000526001601ff35b60007f64926492649264926492649264926492649264926492649264926492649264926100748361040c565b036101e7576000606080848060200190518101906100929190610577565b60405192955090935091506000906001600160a01b038516906100b69085906105dd565b6000604051808303816000865af19150503d80600081146100f3576040519150601f19603f3d011682016040523d82523d6000602084013e6100f8565b606091505b50509050876001600160a01b03163b60000361016057806101605760405162461bcd60e51b815260206004820152601e60248201527f5369676e617475726556616c696461746f723a206465706c6f796d656e74000060448201526064015b60405180910390fd5b604051630b135d3f60e11b808252906001600160a01b038a1690631626ba7e90610190908b9087906004016105f9565b602060405180830381865afa1580156101ad573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906101d19190610633565b6001600160e01b03191614945050505050610405565b6001600160a01b0384163b1561027a57604051630b135d3f60e11b808252906001600160a01b03861690631626ba7e9061022790879087906004016105f9565b602060405180830381865afa158015610244573d6000803e3d6000fd5b505050506040513d601f19601f820116820180604052508101906102689190610633565b6001600160e01b031916149050610405565b81516041146102df5760405162461bcd60e51b815260206004820152603a602482015260008051602061067483398151915260448201527f3a20696e76616c6964207369676e6174757265206c656e6774680000000000006064820152608401610157565b6102e7610425565b5060208201516040808401518451859392600091859190811061030c5761030c61065d565b016020015160f81c9050601b811480159061032b57508060ff16601c14155b1561038c5760405162461bcd60e51b815260206004820152603b602482015260008051602061067483398151915260448201527f3a20696e76616c6964207369676e617475726520762076616c756500000000006064820152608401610157565b60408051600081526020810180835289905260ff83169181019190915260608101849052608081018390526001600160a01b0389169060019060a0016020604051602081039080840390855afa1580156103ea573d6000803e3d6000fd5b505050602060405103516001600160a01b0316149450505050505b9392505050565b600060208251101561041d57600080fd5b508051015190565b60405180606001604052806003906020820280368337509192915050565b6001600160a01b038116811461045857600080fd5b50565b634e487b7160e01b600052604160045260246000fd5b60005b8381101561048c578181015183820152602001610474565b50506000910152565b600082601f8301126104a657600080fd5b81516001600160401b038111156104bf576104bf61045b565b604051601f8201601f19908116603f011681016001600160401b03811182821017156104ed576104ed61045b565b60405281815283820160200185101561050557600080fd5b610516826020830160208701610471565b949350505050565b60008060006060848603121561053357600080fd5b835161053e81610443565b6020850151604086015191945092506001600160401b0381111561056157600080fd5b61056d86828701610495565b9150509250925092565b60008060006060848603121561058c57600080fd5b835161059781610443565b60208501519093506001600160401b038111156105b357600080fd5b6105bf86828701610495565b604086015190935090506001600160401b0381111561056157600080fd5b600082516105ef818460208701610471565b9190910192915050565b828152604060208201526000825180604084015261061e816060850160208701610471565b601f01601f1916919091016060019392505050565b60006020828403121561064557600080fd5b81516001600160e01b03198116811461040557600080fd5b634e487b7160e01b600052603260045260246000fdfe5369676e617475726556616c696461746f72237265636f7665725369676e6572';

/** How the signature was shaped, for the record (the validator decides; this only reads it). */
export type SignatureKind = 'erc6492' | 'contract-or-eoa';

export type SignatureVerdict =
	| { kind: 'valid'; rpc: string }
	| { kind: 'invalid'; rpc: string; why: 'returned_false' | 'reverted' }
	/** No RPC gave an answer that decides: refuse, never accept. */
	| { kind: 'unchecked'; tried: { rpc: string; why: string }[] };

/** The deployless call's data: the validator's code and its constructor's arguments. */
export function validatorCallData(address: string, hash: string, signature: string): string {
	if (!/^0x[0-9a-fA-F]{40}$/.test(address) || !/^0x[0-9a-fA-F]{64}$/.test(hash))
		throw new Error('an address and a 32-byte hash');
	if (!/^0x(?:[0-9a-fA-F]{2})*$/.test(signature)) throw new Error('the signature in hex');
	// abi.encode(address, bytes32, bytes): two static words, the offset of the bytes (3 words),
	// then its length and its bytes padded to a whole word.
	const word = (hex: string) => hex.padStart(64, '0');
	const sig = signature.slice(2).toLowerCase();
	const padded = sig.padEnd(Math.ceil(sig.length / 64) * 64, '0');
	return (
		ERC6492_VALIDATOR +
		word(address.slice(2).toLowerCase()) +
		hash.slice(2).toLowerCase() +
		word((3 * 32).toString(16)) +
		word((sig.length / 2).toString(16)) +
		padded
	);
}

export const signatureKind = (signature: string): SignatureKind =>
	signature.toLowerCase().endsWith(ERC6492_MAGIC.slice(2)) ? 'erc6492' : 'contract-or-eoa';

/** The time one RPC is given to answer. */
export const RPC_TIMEOUT_MS = 10_000;

/** An RPC's host, for logs and answers (never its path: a path may hold a key). */
const hostOf = (url: string) => {
	try {
		return new URL(url).host;
	} catch {
		return 'rpc';
	}
};

/**
 * A JSON-RPC error that says the call itself reverted (EIP-1474 code 3, or "execution reverted").
 * Out of gas is not one: it can be the RPC's own gas cap, so it decides nothing.
 */
function isRevert(error: { code?: unknown; message?: unknown }): boolean {
	if (error.code === 3) return true;
	const message = typeof error.message === 'string' ? error.message.toLowerCase() : '';
	return /revert/.test(message) && !/out of gas|gas cap|gas limit/.test(message);
}

/**
 * Asks each RPC in turn until one answers in a way that decides. `rpcs` are tried in order;
 * none is trusted over another, the first that decides is the answer.
 */
export async function checkSignature(
	rpcs: readonly string[],
	call: { address: string; hash: string; signature: string },
	deps: { fetch?: Fetch; timeoutMs?: number } = {}
): Promise<SignatureVerdict> {
	const send = deps.fetch ?? ((input, init) => fetch(input, init));
	const data = validatorCallData(call.address, call.hash, call.signature);
	const tried: { rpc: string; why: string }[] = [];
	for (const rpc of rpcs) {
		const host = hostOf(rpc);
		let body: { result?: unknown; error?: { code?: unknown; message?: unknown } };
		try {
			const response = await send(rpc, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					jsonrpc: '2.0',
					id: 1,
					method: 'eth_call',
					params: [{ data }, 'latest']
				}),
				signal: AbortSignal.timeout(deps.timeoutMs ?? RPC_TIMEOUT_MS)
			});
			if (!response.ok) {
				await response.body?.cancel().catch(() => {});
				tried.push({ rpc: host, why: `HTTP ${response.status}` });
				continue;
			}
			const text = await response.text();
			if (text.length > 64 * 1024) {
				tried.push({ rpc: host, why: 'an answer too large' });
				continue;
			}
			body = JSON.parse(text);
		} catch (error) {
			tried.push({
				rpc: host,
				why:
					error instanceof Error && error.name === 'TimeoutError'
						? 'no answer in time'
						: 'not reached'
			});
			continue;
		}
		if (body && typeof body === 'object' && body.error && typeof body.error === 'object') {
			if (isRevert(body.error)) return { kind: 'invalid', rpc: host, why: 'reverted' };
			tried.push({ rpc: host, why: `JSON-RPC error ${String(body.error.code ?? '')}`.trim() });
			continue;
		}
		const result = typeof body?.result === 'string' ? body.result.toLowerCase() : null;
		// The validator returns one byte; an RPC that pads it to a word is read the same way.
		if (result === '0x01' || result === `0x${'0'.repeat(63)}1`) return { kind: 'valid', rpc: host };
		if (result === '0x00' || result === `0x${'0'.repeat(64)}`)
			return { kind: 'invalid', rpc: host, why: 'returned_false' };
		tried.push({ rpc: host, why: 'an answer of another shape' });
	}
	return { kind: 'unchecked', tried };
}

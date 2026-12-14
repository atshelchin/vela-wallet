// elume's private RPC (Alchemy), shared by the browser's proxy route
// (/api/rpc/[chain]) and the server engine, so both allow exactly the same
// calls. Only the read methods the core uses, one call or a batch of at most
// `MAX_BATCH` calls each checked alike: this is not an open proxy. The key is the `alchemy_key` secret; it never leaves the
// server and is never logged.

export const RPC_METHODS: ReadonlySet<string> = new Set([
	'eth_getCode',
	'eth_getStorageAt',
	'eth_call',
	'eth_chainId',
	'eth_getBlockByNumber',
	// Simulation reads (elume_core::simulate).
	'eth_getBalance',
	'eth_getTransactionCount',
	// Which state a simulation reads first (never a value it uses): asked
	// only of this RPC or the user's own, never a public one.
	'eth_createAccessList',
	// A block by its hash (a simulation's position, BLOCKHASH ancestors), the
	// chain's head, and a transaction by hash (a profile's creation): plain
	// reads the core makes. Refused here, each was asked of public RPCs instead.
	'eth_getBlockByHash',
	'eth_blockNumber',
	'eth_getTransactionByHash',
	// A transaction entered by its hash: its receipt (status, gas, fee).
	'eth_getTransactionReceipt'
	// Never a debug_* or trace_* method: those stay off this relay.
]);

/** Chain ID → Alchemy network (`https://<network>.g.alchemy.com/v2/<key>`). */
export const ALCHEMY_NETWORKS: Readonly<Record<string, string>> = {
	'1': 'eth-mainnet',
	'10': 'opt-mainnet',
	'56': 'bnb-mainnet',
	'100': 'gnosis-mainnet',
	'130': 'unichain-mainnet',
	'137': 'polygon-mainnet',
	'324': 'zksync-mainnet',
	'480': 'worldchain-mainnet',
	'1101': 'polygonzkevm-mainnet',
	'5000': 'mantle-mainnet',
	'8453': 'base-mainnet',
	'42161': 'arb-mainnet',
	'42220': 'celo-mainnet',
	'43114': 'avax-mainnet',
	'59144': 'linea-mainnet',
	'84532': 'base-sepolia',
	'421614': 'arb-sepolia',
	'534352': 'scroll-mainnet',
	'7777777': 'zora-mainnet',
	'11155111': 'eth-sepolia',
	'11155420': 'opt-sepolia'
};

/** The most an Alchemy answer may weigh before it is refused. */
export const ALCHEMY_MAX_BODY = 4 * 1024 * 1024;

/** Why a private call cannot be made, in the words the browser's proxy uses. */
export const PRIVATE_RPC_UNCONFIGURED = 'the private RPC is not configured on this server';
export const PRIVATE_RPC_NO_CHAIN = 'not configured for this chain';
export const PRIVATE_RPC_METHOD = 'method not allowed';

export const isAllowedMethod = (method: unknown): method is string =>
	typeof method === 'string' && RPC_METHODS.has(method);

/** The Alchemy URL for a chain, or null when the chain has none. Contains the key: never log it. */
export function alchemyUrl(chain: string, key: string): string | null {
	const network = Object.hasOwn(ALCHEMY_NETWORKS, chain) ? ALCHEMY_NETWORKS[chain] : undefined;
	return network ? `https://${network}.g.alchemy.com/v2/${key}` : null;
}

/** Calls one JSON-RPC batch may carry through the private RPC. */
export const MAX_BATCH = 100;
export const PRIVATE_RPC_BATCH = `a batch carries 1 to ${MAX_BATCH} calls`;

/** One call as it is forwarded: only its method and params, never the caller's other fields. */
export interface ForwardedCall {
	method: string;
	params: unknown[];
}

/**
 * Checks a batch body for the private RPC. Each element is checked as a single
 * call would be: an element that is not an allowed call is answered on its own
 * (`refused`, with the caller's id), and never forwarded.
 */
export function checkBatch(body: unknown[]):
	| { ok: false; error: string }
	| {
			ok: true;
			/** The caller's id for each forwarded call, in order. */
			forward: { id: unknown; call: ForwardedCall }[];
			refused: { id: unknown; error: string }[];
	  } {
	if (body.length === 0 || body.length > MAX_BATCH) return { ok: false, error: PRIVATE_RPC_BATCH };
	const forward: { id: unknown; call: ForwardedCall }[] = [];
	const refused: { id: unknown; error: string }[] = [];
	for (const element of body) {
		const call = (element && typeof element === 'object' ? element : {}) as {
			id?: unknown;
			method?: unknown;
			params?: unknown;
		};
		const id = typeof call.id === 'number' || typeof call.id === 'string' ? call.id : null;
		if (!isAllowedMethod(call.method) || !Array.isArray(call.params)) {
			refused.push({ id, error: PRIVATE_RPC_METHOD });
		} else {
			forward.push({ id, call: { method: call.method, params: call.params } });
		}
	}
	return { ok: true, forward, refused };
}

/**
 * Puts the caller's ids back on Alchemy's answers to a forwarded batch (sent
 * with ids 1..n) and adds the refused elements. An element Alchemy left out is
 * left out here too: the caller reads it as unanswered.
 */
export function mergeBatch(
	forward: { id: unknown }[],
	refused: { id: unknown; error: string }[],
	upstream: unknown
): unknown[] | null {
	if (forward.length > 0 && !Array.isArray(upstream)) return null;
	const byId = new Map<number, Record<string, unknown>>();
	for (const element of (upstream as unknown[] | undefined) ?? []) {
		if (element && typeof element === 'object') {
			const id = (element as { id?: unknown }).id;
			if (typeof id === 'number' && !byId.has(id)) byId.set(id, element as Record<string, unknown>);
		}
	}
	const out: unknown[] = [];
	forward.forEach(({ id }, i) => {
		const answer = byId.get(i + 1);
		if (answer) out.push({ ...answer, id });
	});
	for (const { id, error } of refused) out.push({ jsonrpc: '2.0', id, error });
	return out;
}

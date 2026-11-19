// elume's private RPC service: Alchemy, with the key kept here (the
// `alchemy_key` secret). Only the read methods the core uses are allowed,
// one call per request: this is not an open proxy.
import { env } from 'cloudflare:workers';
import type { RequestHandler } from './$types';
import { pass, unavailable } from '#lib/server/proxy.ts';

const METHODS = new Set([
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
	'eth_createAccessList'
]);

/** Chain ID → Alchemy network (`https://<network>.g.alchemy.com/v2/<key>`). */
const ALCHEMY: Record<string, string> = {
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

export const POST: RequestHandler = async ({ params, request }) => {
	const key = env.alchemy_key;
	if (!key) return unavailable(503, 'the private RPC is not configured on this server');
	const network = ALCHEMY[params.chain];
	if (!network) return unavailable(404, 'not configured for this chain');

	let call: { method?: unknown; params?: unknown };
	try {
		call = await request.json();
	} catch {
		return unavailable(400, 'not JSON');
	}
	if (typeof call.method !== 'string' || !METHODS.has(call.method) || !Array.isArray(call.params)) {
		return unavailable(400, 'method not allowed');
	}
	const body = JSON.stringify({ jsonrpc: '2.0', id: 1, method: call.method, params: call.params });
	return pass(
		`https://${network}.g.alchemy.com/v2/${key}`,
		{ method: 'POST', headers: { 'content-type': 'application/json' }, body },
		4 * 1024 * 1024
	);
};

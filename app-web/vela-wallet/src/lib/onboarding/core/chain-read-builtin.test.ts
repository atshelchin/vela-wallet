/**
 * Spec 111 (`ShellOperation::ReadChain`): the sign-in machine's chain reads
 * are answered through the chain's BUILT-IN endpoints, whatever the person's
 * network list says. A wallet made before spec 111 is found through the
 * legacy Gnosis registry contract (D6) — and a person who took Gnosis out of
 * their networks must still be able to sign into it.
 *
 * Through the REAL rpc pool (core + this shell's executor and endpoint
 * collection); only the network list is emptied (no network shown, every
 * Vela network hidden, no saved override) and `fetch` answers on this
 * machine, so nothing leaves it.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const kv = new Map<string, string>();
vi.mock('#lib/services/storage.ts', () => ({
	getItem: vi.fn(async (key: string) => kv.get(key) ?? null),
	setItem: vi.fn(async (key: string, value: string) => void kv.set(key, value)),
	removeItem: vi.fn(async (key: string) => void kv.delete(key))
}));
vi.mock('#lib/core/client.ts', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/core/client.ts')>()),
	loadCore: async () => {}
}));
// The person's list: nothing in it. No network shown, every Vela network
// out of their lists, no RPC of their own saved.
vi.mock('#lib/services/networks.ts', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/services/networks.ts')>()),
	getAllNetworksSync: () => [],
	spaceNetworksSync: () => [],
	inSpace: () => false,
	isHiddenNetwork: () => true
}));
vi.mock('#lib/services/records.ts', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/services/records.ts')>()),
	getNetworkConfig: async () => null
}));

const { readChain } = await import('./chain-read');
const { invalidateAllPools } = await import('#lib/services/rpc-pool.ts');
const { DEFAULT_NETWORKS } = await import('#lib/services/networks.ts');
const { builtinRpcUrls } = await import('#lib/core/kernels.ts');
const { publicRpcs } = await import('#lib/services/rpc-pool-endpoints.ts');

const builtIn = (chainId: number) =>
	new Set([
		DEFAULT_NETWORKS.find((n) => n.chainId === chainId)?.rpcURL,
		...publicRpcs(chainId),
		...builtinRpcUrls(chainId)
	]);

/** Every URL a request was made to, and the node's answers by method. */
let reached: string[] = [];
const answers: Record<string, string> = {};

beforeEach(() => {
	kv.clear();
	reached = [];
	invalidateAllPools();
	vi.stubGlobal('navigator', { onLine: true });
	vi.stubGlobal('fetch', (async (input: RequestInfo | URL, init?: RequestInit) => {
		const url = String(input);
		reached.push(url);
		const body = JSON.parse(String(init?.body ?? '{}')) as
			{ id: number; method: string } | { id: number; method: string }[];
		const one = (request: { id: number; method: string }) => ({
			jsonrpc: '2.0',
			id: request.id,
			result: answers[request.method] ?? null
		});
		return new Response(JSON.stringify(Array.isArray(body) ? body.map(one) : one(body)), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		});
	}) as typeof fetch);
});

describe('ReadChain whatever the network list says (spec 111)', () => {
	it('Gnosis, out of the list: the legacy registry contract is read through Gnosis’s built-in RPCs', async () => {
		answers.eth_chainId = '0x64';
		answers.eth_call = '0x' + 'ab'.repeat(32);
		const answer = await readChain(100, {
			type: 'call',
			to: '0x' + '5e'.repeat(20),
			data: '0x12345678'
		});
		expect(answer).toEqual({ type: 'ok', result: '0x' + 'ab'.repeat(32) });
		expect(reached.length).toBeGreaterThan(0);
		const allowed = builtIn(100);
		for (const url of reached) expect(allowed.has(url), url).toBe(true);
	});

	it('Ethereum, out of the list: the wallet’s code is read through Ethereum’s built-in RPCs', async () => {
		answers.eth_chainId = '0x1';
		answers.eth_getCode = '0x';
		const answer = await readChain(1, { type: 'get_code', address: '0x' + '11'.repeat(20) });
		// An empty account is an answer ("no code"), not silence.
		expect(answer).toEqual({ type: 'ok', result: '0x' });
		const allowed = builtIn(1);
		for (const url of reached) expect(allowed.has(url), url).toBe(true);
	});

	it('the built-in tier is there for both chains even with nothing in the list', () => {
		for (const chainId of [1, 100]) expect(builtinRpcUrls(chainId).length).toBeGreaterThan(0);
	});
});

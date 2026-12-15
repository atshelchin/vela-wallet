/**
 * §28 (r18-8), through the REAL `rpc_pool` core and this shell's executor and
 * registry: a test build's submission to the live relay is refused by the
 * guard (`guardFetch`, the core's `productionWriteVerdict`) before it leaves.
 * The pool fails the call as "nothing can have arrived" (unchanged since
 * 065e5a25c) and now carries why — `PoolFailedError.productionWriteRefused` —
 * so the send can say it with `common.testBuild.productionWriteRefused`.
 *
 * Nothing here can reach a production service: the guard's inner `fetch`
 * answers on this machine, and a write to a production host never gets to it.
 */
import '#lib/i18n/wasm-init.server.ts';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { productionWriteVerdict } from '../../../../../rust/pkg-web/vela_core.js';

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

const world = {
	bundler: [{ url: 'https://vela-relay-cf.getvela.app/1', source: 'builtin' as const }]
};
vi.mock('#lib/services/rpc-pool-endpoints.ts', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/services/rpc-pool-endpoints.ts')>()),
	collectRpcUrls: vi.fn(async () => [{ url: 'https://rpc.alpha.example/', source: 'default' }]),
	collectBundlerUrls: vi.fn(async () => world.bundler),
	ownNodeOnly: vi.fn(async () => false)
}));

const { guardFetch } = await import('./production-guard');
const { invalidateAllPools, poolBundlerCall, PoolFailedError } = await import('./rpc-pool');

/** Every request that got past the guard. */
let reached: string[] = [];

beforeEach(() => {
	kv.clear();
	reached = [];
	invalidateAllPools();
	const inner = (async (input: RequestInfo | URL) => {
		reached.push(String(input));
		return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, error: { code: -1 } }), {
			status: 200,
			headers: { 'content-type': 'application/json' }
		});
	}) as typeof fetch;
	vi.stubGlobal(
		'fetch',
		guardFetch(
			inner,
			() => ({ testBuild: true, allowProductionWrites: false }),
			async (ask) => JSON.parse(productionWriteVerdict(JSON.stringify(ask)))
		)
	);
	vi.stubGlobal('navigator', { onLine: true });
});

describe('a test build’s submission to the live relay (§28, r18-8)', () => {
	it('fails as nothing sent, and says the test build refused it', async () => {
		world.bundler = [{ url: 'https://vela-relay-cf.getvela.app/1', source: 'builtin' }];
		const error = await poolBundlerCall('eth_sendUserOperation', [{}, '0x'], 100).catch(
			(e: unknown) => e
		);
		expect(error).toBeInstanceOf(PoolFailedError);
		expect((error as InstanceType<typeof PoolFailedError>).maybeDelivered).toBe(false);
		expect((error as InstanceType<typeof PoolFailedError>).productionWriteRefused).toBe(true);
		expect(reached.filter((url) => url.includes('getvela.app'))).toEqual([]);
	});

	it('a relay that is not the live service is no test build’s refusal', async () => {
		world.bundler = [{ url: 'https://relay.local.example/1', source: 'builtin' }];
		const error = await poolBundlerCall('eth_sendUserOperation', [{}, '0x'], 100).catch(
			(e: unknown) => e
		);
		// The local relay answered (with an error the core routes on); whatever
		// the verdict, the guard did not refuse it.
		if (error instanceof PoolFailedError) expect(error.productionWriteRefused).toBe(false);
		expect(reached.length).toBeGreaterThan(0);
	});
});

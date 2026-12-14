// The private RPC proxy: who may use it, and how much, counted in calls.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { RPC_LIMITS, handleRpc, resetRpcLimits, takeCalls, type RpcProxyEnv } from './rpc-proxy.ts';

const SITE = 'https://elume.test';
const env: RpcProxyEnv = { alchemy_key: 'test-key', APP_ORIGIN: SITE };
const call = (n: number) => ({ jsonrpc: '2.0', id: n, method: 'eth_chainId', params: [] });
const alchemy = vi.fn<typeof fetch>(async (_url, init) => {
	const body = JSON.parse(String(init?.body));
	const answer = (c: { id: number }) => ({ jsonrpc: '2.0', id: c.id, result: '0x1' });
	return Response.json(Array.isArray(body) ? body.map(answer) : answer(body));
});
const post = (body: unknown, headers: Record<string, string> = {}) =>
	new Request(`${SITE}/api/rpc/1`, {
		method: 'POST',
		headers: { 'content-type': 'application/json', 'cf-connecting-ip': '198.51.100.1', ...headers },
		body: JSON.stringify(body)
	});
const run = (request: Request, e: RpcProxyEnv = env, now = 1_800_000_000_000, dev = false) =>
	handleRpc(request, '1', e, { dev, fetch: alchemy, now: () => now });

beforeEach(() => {
	resetRpcLimits();
	alchemy.mockClear();
});

describe('origin', () => {
	it('serves this site, APP_ORIGIN, callers without an Origin, and localhost only in dev', async () => {
		expect((await run(post(call(1), { origin: SITE }))).status).toBe(200);
		expect((await run(post(call(1)))).status).toBe(200);
		const other = { ...env, APP_ORIGIN: 'https://app.elume.test' };
		expect((await run(post(call(1), { origin: 'https://app.elume.test' }), other)).status).toBe(
			200
		);
		expect((await run(post(call(1), { origin: 'http://localhost:5199' }))).status).toBe(403);
		expect(
			(await run(post(call(1), { origin: 'http://localhost:5199' }), env, undefined, true)).status
		).toBe(200);
	});

	it('refuses another site’s browser before touching Alchemy, in words the shell reads', async () => {
		const response = await run(post(call(1), { origin: 'https://evil.example' }));
		expect(response.status).toBe(403);
		expect(await response.json()).toEqual({ error: "elume's RPC is not available to other sites" });
		expect(alchemy).not.toHaveBeenCalled();
	});
});

describe('limits, in calls', () => {
	it('counts every call of a batch, and answers 429 with Retry-After past the minute limit', async () => {
		const batch = Array.from({ length: 100 }, (_, i) => call(i + 1));
		for (let i = 0; i < RPC_LIMITS.perMinute / 100; i++) {
			expect((await run(post(batch))).status).toBe(200);
		}
		const refused = await run(post(call(1)));
		expect(refused.status).toBe(429);
		expect(Number(refused.headers.get('retry-after'))).toBeGreaterThan(0);
		expect(((await refused.json()) as { error: string }).error).toMatch(/limit/);
		// Another address is not affected; a minute later this one is served again.
		expect((await run(post(call(1), { 'cf-connecting-ip': '198.51.100.2' }))).status).toBe(200);
		expect((await run(post(call(1)), env, 1_800_000_000_000 + 61_000)).status).toBe(200);
	});

	it('holds an hourly ceiling across minutes', async () => {
		let now = 1_800_000_000_000;
		for (let taken = 0; taken < RPC_LIMITS.perHour; taken += 500) {
			expect(await takeCalls('203.0.113.9', 500, {}, now)).toBeNull();
			now += 61_000;
		}
		expect(await takeCalls('203.0.113.9', 1, {}, now)).toBeGreaterThan(60);
	});

	it('uses the Rate Limiting binding when there is one: one unit per call', async () => {
		let used = 0;
		const RPC_CALLS = { limit: vi.fn(async () => ({ success: ++used <= 3 })) };
		const bound = { ...env, RPC_CALLS };
		expect((await run(post([call(1), call(2), call(3)]), bound)).status).toBe(200);
		expect(RPC_CALLS.limit).toHaveBeenCalledTimes(3);
		expect(RPC_CALLS.limit).toHaveBeenCalledWith({ key: 'rpc:198.51.100.1' });
		expect((await run(post(call(4)), bound)).status).toBe(429);
	});

	it('counts only the calls it forwards: refused elements and bad bodies take nothing', async () => {
		const response = await run(
			post([{ jsonrpc: '2.0', id: 1, method: 'eth_sendRawTransaction', params: ['0x'] }])
		);
		expect(response.status).toBe(200);
		expect(alchemy).not.toHaveBeenCalled();
		expect(await takeCalls('198.51.100.1', RPC_LIMITS.perMinute, {}, 1_800_000_000_000)).toBeNull();
	});
});

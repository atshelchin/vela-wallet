import { describe, expect, it, vi } from 'vitest';
import type { HttpResponse, RpcResponse } from './generated/inspect/inspect.ts';
import {
	LEFT_OUT,
	RpcBatcher,
	RpcCache,
	isPinned,
	rpcAnswerOf,
	singleBody,
	type BatchSupport,
	type Refused,
	type RpcTarget
} from './batch.ts';

const HASH = `0x${'ab'.repeat(32)}`;
const ADDR = `0x${'11'.repeat(20)}`;
const pinned = (n: number) =>
	JSON.stringify([ADDR, { blockHash: HASH.replace(/ab$/, n.toString(16).padStart(2, '0')) }]);

type Post = (body: string) => Promise<HttpResponse | Refused>;
const ok = (body: unknown, status = 200): HttpResponse => ({
	kind: 'Ok',
	status,
	body: typeof body === 'string' ? body : JSON.stringify(body)
});

/** An endpoint that answers each call with `result: "<method>:<first param>"`, batches or not. */
function node({ batches = true, reverse = false } = {}) {
	const bodies: unknown[] = [];
	const post = vi.fn<Post>(async (body) => {
		const parsed = JSON.parse(body);
		bodies.push(parsed);
		const answer = (c: { id: number; method: string; params: unknown[] }) => ({
			jsonrpc: '2.0',
			id: c.id,
			result: `${c.method}:${JSON.stringify(c.params[0])}`
		});
		if (Array.isArray(parsed)) {
			if (!batches) return ok({ jsonrpc: '2.0', id: null, error: { code: -32600, message: 'no' } });
			const answers = parsed.map(answer);
			return ok(reverse ? answers.reverse() : answers);
		}
		return ok(answer(parsed));
	});
	return { post, bodies };
}

const target = (post: Post, over: Partial<RpcTarget> = {}): RpcTarget => ({
	key: 'private:1',
	batches: 'yes',
	max: 100,
	post,
	...over
});

describe('RpcBatcher', () => {
	it('sends the calls of one tick to one endpoint as one batch, each answered as alone', async () => {
		const { post, bodies } = node({ reverse: true });
		const batcher = new RpcBatcher();
		const t = target(post);
		const answers = await Promise.all([
			batcher.call(t, 'eth_getBalance', '["0xa","latest"]'),
			batcher.call(t, 'eth_getCode', '["0xb","latest"]'),
			batcher.call(t, 'eth_getStorageAt', '["0xc","0x0","latest"]')
		]);
		expect(post).toHaveBeenCalledTimes(1);
		expect(bodies[0]).toEqual([
			{ jsonrpc: '2.0', id: 1, method: 'eth_getBalance', params: ['0xa', 'latest'] },
			{ jsonrpc: '2.0', id: 2, method: 'eth_getCode', params: ['0xb', 'latest'] },
			{ jsonrpc: '2.0', id: 3, method: 'eth_getStorageAt', params: ['0xc', '0x0', 'latest'] }
		]);
		// Answered out of order, matched by id.
		expect(answers).toEqual([
			{ kind: 'Result', json: '"eth_getBalance:\\"0xa\\""' },
			{ kind: 'Result', json: '"eth_getCode:\\"0xb\\""' },
			{ kind: 'Result', json: '"eth_getStorageAt:\\"0xc\\""' }
		]);
	});

	it('sends a lone call exactly as a single call has always been sent', async () => {
		const { post, bodies } = node();
		const answer = await new RpcBatcher().call(target(post), 'eth_chainId', '[]');
		expect(post.mock.calls[0][0]).toBe(singleBody('eth_chainId', []));
		expect(bodies[0]).toEqual({ jsonrpc: '2.0', id: 1, method: 'eth_chainId', params: [] });
		expect(answer).toEqual({ kind: 'Result', json: '"eth_chainId:undefined"' });
	});

	it('gives each element its own Result, Error or Failed; a missing one is asked again alone', async () => {
		const post = vi.fn<Post>(async (body) =>
			Array.isArray(JSON.parse(body))
				? ok([
						{ jsonrpc: '2.0', id: 3, error: { code: 3, message: 'execution reverted' } },
						{ jsonrpc: '2.0', id: 1, result: null },
						{ jsonrpc: '2.0', id: 4, error: 'method not allowed' },
						{ jsonrpc: '2.0', id: 1, result: '0xdup' } // a repeated id is ignored
					])
				: ok({ jsonrpc: '2.0', id: 1, result: 'alone' })
		);
		const b = new RpcBatcher();
		const t = target(post);
		const answers = await Promise.all(
			['a', 'b', 'c', 'd'].map((x) => b.call(t, 'eth_call', `["${x}","latest"]`))
		);
		expect(answers).toEqual<RpcResponse[]>([
			{ kind: 'Result', json: 'null' },
			{ kind: 'Result', json: '"alone"' },
			{ kind: 'Error', code: 3n, message: 'execution reverted' },
			{ kind: 'Failed', reason: 'method not allowed' }
		]);
		// The left-out call, alone, once.
		expect(post).toHaveBeenCalledTimes(2);
		expect(post.mock.calls[1][0]).toBe(singleBody('eth_call', ['b', 'latest']));
	});

	it('a left-out call asked alone keeps that answer, even when it fails', async () => {
		const post = vi.fn<Post>(async (body) =>
			Array.isArray(JSON.parse(body))
				? ok([{ jsonrpc: '2.0', id: 1, result: '0x1' }])
				: { kind: 'Failed', reason: 'no answer in time' }
		);
		const b = new RpcBatcher();
		const t = target(post);
		const answers = await Promise.all(
			['a', 'b'].map((x) => b.call(t, 'eth_call', `["${x}","latest"]`))
		);
		expect(answers).toEqual<RpcResponse[]>([
			{ kind: 'Result', json: '"0x1"' },
			{ kind: 'Failed', reason: 'no answer in time' }
		]);
		expect(post).toHaveBeenCalledTimes(2);
		expect(LEFT_OUT).toMatch(/left this call out/);
	});

	it('another endpoint: an array answer matching none of our ids is not batch support', async () => {
		const post = vi.fn<Post>(async (body) => {
			const parsed = JSON.parse(body);
			if (Array.isArray(parsed)) return ok([{ jsonrpc: '2.0', id: 99, result: 'stranger' }]);
			return ok({ jsonrpc: '2.0', id: 1, result: parsed.params[0] });
		});
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://custom.example', batches: 'detect' });
		const answers = await Promise.all([1, 2].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(answers).toEqual([
			{ kind: 'Result', json: '1' },
			{ kind: 'Result', json: '2' }
		]);
		expect(support.get(t.key)?.limit).toBe(1);
		await Promise.all([3, 4].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		// One batch, then every call alone, now and later.
		expect(post.mock.calls.map(([body]) => Array.isArray(JSON.parse(body)))).toEqual([
			true,
			false,
			false,
			false,
			false
		]);
	});

	it('maps an element exactly as the same answer to a single call', async () => {
		const element = { jsonrpc: '2.0', id: 1, error: { code: -32602, message: 'bad' } };
		const alone = rpcAnswerOf(ok(element));
		const post = vi.fn<Post>(async () => ok([element, { jsonrpc: '2.0', id: 2, result: '0x1' }]));
		const b = new RpcBatcher();
		const [first] = await Promise.all([
			b.call(target(post), 'eth_call', '[1]'),
			b.call(target(post), 'eth_call', '[2]')
		]);
		expect(first).toEqual(alone);
	});

	it('keeps endpoints apart, and splits more than `max` calls into several batches', async () => {
		const a = node();
		const c = node();
		const b = new RpcBatcher();
		const ta = target(a.post, { max: 2 });
		const tc = target(c.post, { key: 'private:10' });
		await Promise.all([
			...[1, 2, 3, 4, 5].map((n) => b.call(ta, 'eth_chainId', `[${n}]`)),
			b.call(tc, 'eth_chainId', '[9]')
		]);
		expect(a.bodies.map((x) => (Array.isArray(x) ? x.length : 1))).toEqual([2, 2, 1]);
		expect(c.bodies).toHaveLength(1);
	});

	it('the same call twice in one tick is sent once; the next tick asks again', async () => {
		const { post, bodies } = node();
		const b = new RpcBatcher();
		const t = target(post);
		const head = '["latest",false]';
		const [x, y, z] = await Promise.all([
			b.call(t, 'eth_getBlockByNumber', head),
			b.call(t, 'eth_getBlockByNumber', head),
			b.call(t, 'eth_getCode', '["0xa","latest"]')
		]);
		expect(x).toEqual(y);
		expect(z.kind).toBe('Result');
		expect(bodies[0]).toHaveLength(2);
		await b.call(t, 'eth_getBlockByNumber', head);
		expect(post).toHaveBeenCalledTimes(2);
	});

	it('calls in different ticks go out separately', async () => {
		const { post } = node();
		const b = new RpcBatcher();
		await b.call(target(post), 'eth_chainId', '[1]');
		await b.call(target(post), 'eth_chainId', '[2]');
		expect(post).toHaveBeenCalledTimes(2);
	});

	it('another endpoint: tried once; a non-array answer means one call at a time from then on', async () => {
		const { post, bodies } = node({ batches: false });
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://rpc.example', batches: 'detect' });
		const first = await Promise.all([1, 2].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(first).toEqual([
			{ kind: 'Result', json: '"eth_chainId:1"' },
			{ kind: 'Result', json: '"eth_chainId:2"' }
		]);
		expect(support.get(t.key)?.limit).toBe(1);
		// The batch, then each call alone.
		expect(bodies.map((x) => Array.isArray(x))).toEqual([true, false, false]);
		await Promise.all([3, 4].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(bodies.slice(3).every((x) => !Array.isArray(x))).toBe(true);
		expect(post).toHaveBeenCalledTimes(5);
	});

	it('another endpoint: no answer at all is each call’s own failure, not sent again here', async () => {
		let n = 0;
		const post = vi.fn<Post>(async (body) =>
			n++ === 0
				? { kind: 'Failed', reason: 'no answer in time' }
				: ok({ jsonrpc: '2.0', id: 1, result: JSON.parse(body).params[0] })
		);
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://slow.example', batches: 'detect' });
		const answers = await Promise.all([1, 2].map((x) => b.call(t, 'eth_chainId', `[${x}]`)));
		// Whether to ask another endpoint is the core's: an unreachable host costs one wait, not two.
		expect(answers).toEqual([
			{ kind: 'Failed', reason: 'no answer in time' },
			{ kind: 'Failed', reason: 'no answer in time' }
		]);
		expect(post).toHaveBeenCalledTimes(1);
		// Never took a batch: one call at a time from now on.
		expect(support.get(t.key)?.limit).toBe(1);
		expect(await b.call(t, 'eth_chainId', '[3]')).toEqual({ kind: 'Result', json: '3' });
	});

	it('another endpoint: a batch over its plan’s cap is asked again in batches it took before', async () => {
		// drpc's free plan: more than 10 calls are refused whole, HTTP 400, an array of errors.
		const sizes: number[] = [];
		const post = vi.fn<Post>(async (body) => {
			const parsed = JSON.parse(body);
			const calls = Array.isArray(parsed) ? parsed : [parsed];
			sizes.push(calls.length);
			if (calls.length > 10) {
				return ok(
					calls.map((c) => ({
						jsonrpc: '2.0',
						id: c.id,
						error: { message: 'Batch of more than 10 requests are not allowed on free plan' }
					})),
					400
				);
			}
			const answers = calls.map((c) => ({ jsonrpc: '2.0', id: c.id, result: c.params[0] }));
			return ok(Array.isArray(parsed) ? answers : answers[0]);
		});
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://drpc.example', batches: 'detect', max: 20 });
		// First a batch of 6, taken.
		await Promise.all([...Array(6).keys()].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(support.get(t.key)).toEqual({ ok: 6, limit: 20 });
		// Then 20 at once: refused whole, then asked again 6 at a time; every call answered.
		const answers = await Promise.all(
			[...Array(20).keys()].map((n) => b.call(t, 'eth_chainId', `[${n}]`))
		);
		expect(answers.map((a) => (a.kind === 'Result' ? a.json : a.kind))).toEqual(
			[...Array(20).keys()].map(String)
		);
		expect(sizes).toEqual([6, 20, 6, 6, 6, 2]);
		expect(support.get(t.key)).toEqual({ ok: 6, limit: 6 });
		// Later calls go 6 at a time from the start.
		sizes.length = 0;
		await Promise.all([...Array(8).keys()].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(sizes).toEqual([6, 2]);
	});

	it('another endpoint: an array answer is remembered as taking batches', async () => {
		const { post } = node();
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://good.example', batches: 'detect' });
		await Promise.all([1, 2].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(support.get(t.key)).toEqual({ ok: 2, limit: 100 });
	});

	it('another endpoint: an element refused for the batch’s sake is asked again alone', async () => {
		const post = vi.fn<Post>(async (body) => {
			const parsed = JSON.parse(body);
			if (!Array.isArray(parsed)) return ok({ jsonrpc: '2.0', id: 1, result: 'alone' });
			return ok([
				{ jsonrpc: '2.0', id: 1, result: 'first' },
				{ jsonrpc: '2.0', id: 2, error: { code: -32005, message: 'batch limit exceeded' } }
			]);
		});
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://limited.example', batches: 'detect' });
		const answers = await Promise.all([1, 2].map((n) => b.call(t, 'eth_chainId', `[${n}]`)));
		expect(answers).toEqual([
			{ kind: 'Result', json: '"first"' },
			{ kind: 'Result', json: '"alone"' }
		]);
		expect(support.get(t.key)?.limit).toBe(1);
	});

	it('elume’s RPC: an answer too large together is asked again in halves', async () => {
		const sizes: number[] = [];
		const post = vi.fn<Post>(async (body) => {
			const parsed = JSON.parse(body);
			const calls = Array.isArray(parsed) ? parsed : [parsed];
			sizes.push(calls.length);
			if (calls.length > 2) return ok({ error: 'the upstream answer is too large' }, 502);
			const answers = calls.map((c) => ({ jsonrpc: '2.0', id: c.id, result: c.params[0] }));
			return ok(Array.isArray(parsed) ? answers : answers[0]);
		});
		const b = new RpcBatcher();
		const answers = await Promise.all(
			[1, 2, 3, 4, 5].map((n) => b.call(target(post), 'eth_getCode', `[${n}]`))
		);
		expect(answers.map((a) => (a.kind === 'Result' ? a.json : a.kind))).toEqual([
			'1',
			'2',
			'3',
			'4',
			'5'
		]);
		expect(sizes).toEqual([5, 3, 2, 2, 1]);
	});

	it('elume’s RPC: its refusal of the whole batch is each call’s, without asking again', async () => {
		const post = vi.fn<Post>(async () => ok({ error: 'not configured for this chain' }, 404));
		const b = new RpcBatcher();
		const answers = await Promise.all(
			[1, 2, 3].map((n) => b.call(target(post), 'eth_call', `[${n}]`))
		);
		expect(post).toHaveBeenCalledTimes(1);
		expect(
			answers.every((a) => a.kind === 'Failed' && a.reason === 'not configured for this chain')
		).toBe(true);
	});

	it('a refusal before sending is each call’s Failed and says nothing about the endpoint', async () => {
		const post = vi.fn<Post>(async () => ({ kind: 'Refused', reason: 'over budget' }));
		const support = new Map<string, BatchSupport>();
		const b = new RpcBatcher({ support });
		const t = target(post, { key: 'url:https://x.example', batches: 'detect' });
		const answers = await Promise.all([1, 2].map((n) => b.call(t, 'eth_call', `[${n}]`)));
		expect(answers).toEqual([
			{ kind: 'Failed', reason: 'over budget' },
			{ kind: 'Failed', reason: 'over budget' }
		]);
		expect(support.has(t.key)).toBe(false);
		expect(post).toHaveBeenCalledTimes(1);
	});

	it('schedules its flush with queueMicrotask as a browser requires (never on another `this`)', async () => {
		const real = globalThis.queueMicrotask;
		vi.stubGlobal('queueMicrotask', function (this: unknown, task: () => void) {
			// A browser's queueMicrotask throws "Illegal invocation" on a foreign `this`.
			if (this !== undefined && this !== globalThis) throw new TypeError('Illegal invocation');
			real(task);
		});
		try {
			const { post } = node();
			const answer = await new RpcBatcher().call(target(post), 'eth_chainId', '[1]');
			expect(answer.kind).toBe('Result');
		} finally {
			vi.unstubAllGlobals();
		}
	});

	it('answers bad params JSON as Failed without sending', async () => {
		const { post } = node();
		const answer = await new RpcBatcher().call(target(post), 'eth_call', '[oops');
		expect(answer.kind).toBe('Failed');
		expect(post).not.toHaveBeenCalled();
	});
});

describe('the exact cache', () => {
	it('knows which calls are pinned to a block hash', () => {
		const at = { blockHash: HASH };
		expect(isPinned('eth_getBalance', [ADDR, at])).toBe(true);
		expect(isPinned('eth_getTransactionCount', [ADDR, at])).toBe(true);
		expect(isPinned('eth_getCode', [ADDR, at])).toBe(true);
		expect(isPinned('eth_getStorageAt', [ADDR, HASH, at])).toBe(true);
		expect(isPinned('eth_getStorageAt', [ADDR, HASH, { ...at, requireCanonical: true }])).toBe(
			true
		);
		expect(isPinned('eth_call', [{ to: ADDR, data: '0x' }, at])).toBe(true);
		expect(isPinned('eth_getBlockByHash', [HASH, false])).toBe(true);
		// Never "latest", a block number, a tag, a short hash, extra fields or state overrides.
		expect(isPinned('eth_getBalance', [ADDR, 'latest'])).toBe(false);
		expect(isPinned('eth_getBalance', [ADDR, '0x10'])).toBe(false);
		expect(isPinned('eth_getBalance', [ADDR, { blockNumber: '0x10' }])).toBe(false);
		expect(isPinned('eth_getBalance', [ADDR, { blockHash: '0x12' }])).toBe(false);
		expect(isPinned('eth_getBalance', [ADDR, { ...at, other: 1 }])).toBe(false);
		expect(isPinned('eth_call', [{ to: ADDR }, at, { [ADDR]: { balance: '0x1' } }])).toBe(false);
		expect(isPinned('eth_getStorageAt', [ADDR, at])).toBe(false);
		expect(isPinned('eth_getBlockByNumber', ['latest', false])).toBe(false);
		expect(isPinned('eth_createAccessList', [{ to: ADDR }, at])).toBe(false);
	});

	it('answers a pinned call again from memory, per endpoint; never "latest", an error or null', async () => {
		let n = 0;
		const post = vi.fn<Post>(async (body) => {
			const call = JSON.parse(body);
			n++;
			if (call.params[0] === 'err')
				return ok({ id: 1, error: { code: -32000, message: 'header not found' } });
			if (call.params[0] === 'nil') return ok({ id: 1, result: null });
			return ok({ id: 1, result: `0x${n}` });
		});
		const cache = new RpcCache();
		const b = new RpcBatcher({ cache });
		const t = target(post);
		const p = pinned(1);
		expect(await b.call(t, 'eth_getBalance', p)).toEqual({ kind: 'Result', json: '"0x1"' });
		expect(await b.call(t, 'eth_getBalance', p)).toEqual({ kind: 'Result', json: '"0x1"' });
		expect(post).toHaveBeenCalledTimes(1);
		// Another endpoint is asked itself.
		await b.call(target(post, { key: 'url:https://other.example' }), 'eth_getBalance', p);
		expect(post).toHaveBeenCalledTimes(2);
		// "latest" every time.
		await b.call(t, 'eth_getBalance', JSON.stringify([ADDR, 'latest']));
		await b.call(t, 'eth_getBalance', JSON.stringify([ADDR, 'latest']));
		expect(post).toHaveBeenCalledTimes(4);
		// An error or a null is not kept.
		const err = JSON.stringify(['err', { blockHash: HASH }]);
		const nil = JSON.stringify(['nil', { blockHash: HASH }]);
		await b.call(t, 'eth_getCode', err);
		await b.call(t, 'eth_getCode', err);
		await b.call(t, 'eth_getCode', nil);
		await b.call(t, 'eth_getCode', nil);
		expect(post).toHaveBeenCalledTimes(8);
	});

	it('identical pinned calls in flight at once share one request', async () => {
		const { post, bodies } = node();
		const b = new RpcBatcher({ cache: new RpcCache() });
		const t = target(post);
		const [x, y, z] = await Promise.all([
			b.call(t, 'eth_getCode', pinned(1)),
			b.call(t, 'eth_getCode', pinned(1)),
			b.call(t, 'eth_getCode', pinned(2))
		]);
		expect(x).toEqual(y);
		expect(bodies).toHaveLength(1);
		expect(bodies[0]).toHaveLength(2);
		expect(z.kind).toBe('Result');
	});

	it('stays within its entry and byte bounds, dropping the least recently used', () => {
		const cache = new RpcCache(2, 1024);
		cache.put('a', { kind: 'Result', json: '"1"' });
		cache.put('b', { kind: 'Result', json: '"2"' });
		cache.get('a');
		cache.put('c', { kind: 'Result', json: '"3"' });
		expect(cache.size).toBe(2);
		expect(cache.get('b')).toBeUndefined();
		expect(cache.get('a')).toEqual({ kind: 'Result', json: '"1"' });
		const big = new RpcCache(100, 1024);
		big.put('x', { kind: 'Result', json: `"${'f'.repeat(200)}"` }); // over an eighth of the bound
		expect(big.size).toBe(0);
		for (let i = 0; i < 20; i++) big.put(`k${i}`, { kind: 'Result', json: `"${'f'.repeat(100)}"` });
		expect(big.size).toBeLessThan(20);
	});
});

// The server engine: the real wasm core, driven by the server's shell with an
// injected fetch, so no test touches the network.
import { describe, expect, it, vi } from 'vitest';
import {
	COMPILE_UNAVAILABLE,
	ENGINE,
	EngineBusy,
	type EngineCaches,
	Turnstile,
	ServerInspection,
	inspectOnServer,
	pendingSections,
	type ReportJson
} from './engine.ts';
import { toPlain } from './json.ts';
import { RpcCache } from '#lib/core/batch.ts';
import { HttpCache, readCapped, readingNow, request, rpcResponseOf } from './transport.ts';

const SIGNER = '0x72b29e75ff34751c9c5e50e0090ef2065b2675e2';
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const SPENDER = '00000000000000000000000000000000000a11ce';

const personalSign = JSON.stringify({
	method: 'personal_sign',
	params: ['0x48656c6c6f2c20656c756d6521', SIGNER]
});
/** approve(spender, max) with no chain anywhere: nothing can be read on chain. */
const approve = JSON.stringify({
	method: 'eth_sendTransaction',
	params: [
		{
			from: SIGNER,
			to: USDC,
			value: '0x0',
			data: `0x095ea7b3000000000000000000000000${SPENDER}${'f'.repeat(64)}`
		}
	]
});

const noNetwork = () => vi.fn<typeof fetch>(() => Promise.reject(new Error('no network in tests')));

/** Every string in a JSON value, for "does the report say X" checks. */
const strings = (value: unknown): string[] =>
	typeof value === 'string'
		? [value]
		: Array.isArray(value)
			? value.flatMap(strings)
			: value && typeof value === 'object'
				? Object.values(value).flatMap(strings)
				: [];

describe('inspectOnServer, offline', () => {
	it('explains a personal_sign without any outbound request', async () => {
		const fetch = noNetwork();
		const run = await inspectOnServer({ request: personalSign }, { fetch });
		expect(fetch).not.toHaveBeenCalled();
		expect(run.report.kind).toBe('Classified');
		expect(run.complete).toBe(true);
		expect(run.pending).toEqual([]);
		expect(run.subrequests).toEqual({ http: 0, rpc: 0, refused: 0 });
		const report = (run.report as { value: Record<string, unknown> }).value;
		expect(report.method).toBe('personal_sign');
		expect(strings(report).join('\n')).toContain('Hello, elume!');
		// The gist as the browser reads it: unit enums as { kind }, options as null.
		const gist = report.gist as { items: Record<string, unknown>[]; gaps: unknown[] };
		expect(gist.items[0].kind).toEqual({ kind: 'SignMessage' });
		expect(gist.items[0].basis).toMatchObject({ kind: expect.any(String) });
		expect(Object.values(gist.items[0]).includes(undefined)).toBe(false);
		expect(Array.isArray(report.accounts)).toBe(true);
	});

	it('decodes an ERC-20 approve and labels every fact with a basis', async () => {
		const run = await inspectOnServer({ request: approve }, { fetch: noNetwork() });
		expect(run.report.kind).toBe('Classified');
		const report = (run.report as { value: Record<string, unknown> }).value;
		expect(report.method).toBe('eth_sendTransaction');
		const text = strings(report).join('\n').toLowerCase();
		expect(text).toContain('approve');
		expect(text).toContain(SPENDER.replace(/^0+/, ''));
		// Every fact keeps a { kind, … } basis the browser reads.
		const facts = report.facts as { basis: { kind: string } }[];
		expect(facts.length).toBeGreaterThan(0);
		for (const fact of facts) {
			expect(['Verified', 'Rpc', 'Claim', 'Simulated', 'Inference', 'Inconclusive']).toContain(
				fact.basis.kind
			);
		}
		// No chain: nothing pending, nothing fetched, and the core says why.
		expect(run.pending).toEqual([]);
	});

	it('puts the core in TrustChannel mode and refuses to compile', async () => {
		const inspection = await ServerInspection.prepare({ request: approve }, { fetch: noNetwork() });
		try {
			const run = await inspection.run();
			expect(run.view.compile_mode).toEqual({ kind: 'TrustChannel' });
		} finally {
			inspection.dispose();
		}
		expect(COMPILE_UNAVAILABLE).toMatch(/not compiled on the server/);
		expect(ENGINE).toMatch(/^elume-core \d+\.\d+\.\d+/);
	});

	it('passes the core’s objection to bad settings before anything runs', async () => {
		const inspection = await ServerInspection.prepare(
			{ request: approve, rpc: 'ftp://example.com' },
			{ fetch: noNetwork() }
		);
		try {
			expect(inspection.settingsError).toMatch(/https/);
			expect(inspection.canInspect).toBe(false);
		} finally {
			inspection.dispose();
		}
	});

	it('returns an unclassifiable request as the core’s Failed result', async () => {
		const run = await inspectOnServer({ request: '{"method":"eth_frobnicate","params":[]}' });
		expect(run.report.kind).toBe('Failed');
	});
});

describe('inspectOnServer, with chain reads', () => {
	const chained = JSON.stringify({
		method: 'eth_sendTransaction',
		params: [{ ...JSON.parse(approve).params[0], chainId: '0x1' }]
	});

	it('answers the private RPC as unavailable without a key, and stays https-only', async () => {
		const urls: string[] = [];
		const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
			urls.push(String(input));
			return new Response('{}', { status: 503 });
		});
		const run = await inspectOnServer(
			{ request: chained },
			{ fetch, deadlineMs: 20_000, subrequestBudget: 40 }
		);
		expect(run.report.kind).toBe('Classified');
		expect(urls.every((url) => url.startsWith('https://'))).toBe(true);
		expect(urls.some((url) => url.includes('alchemy.com'))).toBe(false);
		expect(run.subrequests.http + run.subrequests.rpc).toBe(urls.length);
		expect(run.subrequests.http + run.subrequests.rpc).toBeLessThanOrEqual(40);
	}, 30_000);

	it('calls Alchemy directly with the key for the Private endpoint', async () => {
		const urls: string[] = [];
		const fetch = vi.fn<typeof globalThis.fetch>(async (input) => {
			urls.push(String(input));
			return new Response('{"jsonrpc":"2.0","id":1,"error":{"code":-32000,"message":"no"}}');
		});
		await inspectOnServer(
			{ request: chained },
			{ fetch, alchemyKey: 'test-key', deadlineMs: 20_000 }
		);
		expect(urls).toContain('https://eth-mainnet.g.alchemy.com/v2/test-key');
		expect(urls.some((url) => url.includes('/api/rpc/'))).toBe(false);
	}, 30_000);

	it('on the deadline returns the latest view, complete:false, pending named', async () => {
		// Every request hangs until it is aborted.
		const fetch = vi.fn<typeof globalThis.fetch>(
			(_input, init) =>
				new Promise((_resolve, reject) => {
					init?.signal?.addEventListener('abort', () =>
						reject(new DOMException('stopped', 'AbortError'))
					);
				})
		);
		const run = await inspectOnServer({ request: chained }, { fetch, deadlineMs: 300 });
		expect(run.report.kind).toBe('Classified');
		expect(run.complete).toBe(false);
		expect(run.pending.length).toBeGreaterThan(0);
		expect(run.pending).toEqual(pendingSections(run.report));
		// Pending sections are reported as pending, never as empty and done.
		const report = (
			run.report as unknown as { value: { contracts: { status: { kind: string } }[] } }
		).value;
		expect(report.contracts.some((c) => c.status.kind === 'Pending')).toBe(true);
	}, 10_000);
});

describe('inspectOnServer, batching and caching change cost only', () => {
	const chained = JSON.stringify({
		method: 'eth_sendTransaction',
		params: [{ ...JSON.parse(approve).params[0], chainId: '0x1' }]
	});
	const HASH = `0x${'12'.repeat(32)}`;
	const HEADER = {
		number: '0x1000000',
		hash: HASH,
		parentHash: `0x${'34'.repeat(32)}`,
		timestamp: '0x67000000',
		gasLimit: '0x1c9c380',
		gasUsed: '0x0',
		baseFeePerGas: '0x3b9aca00',
		miner: `0x${'00'.repeat(20)}`,
		mixHash: `0x${'56'.repeat(32)}`,
		difficulty: '0x0',
		transactions: []
	};
	/** Reads three slots, then stops: enough for a round of reads. */
	const CODE = '0x60005460015460025400';
	const SLOT = `0x${'00'.repeat(31)}01`;
	/** One deterministic node, asked one call at a time or in batches. */
	function answer(
		method: string,
		params: unknown[],
		head: { header: typeof HEADER; balance: string } = {
			header: HEADER,
			balance: '0xde0b6b3a7640000'
		}
	): unknown {
		switch (method) {
			case 'eth_getBlockByNumber':
			case 'eth_getBlockByHash':
				return { result: head.header };
			case 'eth_getBalance':
				return { result: head.balance };
			case 'eth_getTransactionCount':
				return { result: '0x0' };
			case 'eth_getCode':
				return { result: String(params[0]).toLowerCase() === USDC ? CODE : '0x' };
			case 'eth_getStorageAt':
				return { result: SLOT };
			case 'eth_createAccessList':
				return {
					result: { accessList: [{ address: USDC, storageKeys: [SLOT] }], gasUsed: '0x5208' }
				};
			case 'eth_chainId':
				return { result: '0x1' };
			default:
				return { error: { code: 3, message: 'execution reverted' } };
		}
	}
	function node(head?: { header: typeof HEADER; balance: string }, delay?: () => number) {
		const posts: unknown[] = [];
		const gets: string[] = [];
		const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
			if (delay) await new Promise((r) => setTimeout(r, delay()));
			if (!init?.body) {
				gets.push(String(input));
				return new Response('{}', {
					status: 200,
					headers: { 'cache-control': 'public, max-age=3600' }
				});
			}
			const body = JSON.parse(String(init.body));
			posts.push(body);
			const one = (c: { id: number; method: string; params: unknown[] }) => ({
				jsonrpc: '2.0',
				id: c.id,
				...(answer(c.method, c.params, head) as object)
			});
			return Response.json(Array.isArray(body) ? body.map(one) : one(body));
		});
		return { fetch, posts, gets };
	}
	const fresh = (): EngineCaches => ({
		rpc: new RpcCache(),
		http: new HttpCache(),
		batchSupport: new Map()
	});
	const run = (deps: { batch?: boolean; caches?: EngineCaches } = {}) => {
		const n = node();
		return inspectOnServer(
			{ request: chained },
			{ fetch: n.fetch, alchemyKey: 'test-key', deadlineMs: 20_000, caches: fresh(), ...deps }
		).then((r) => ({ ...r, ...n }));
	};

	it('a batched run reports exactly what a call-by-call run reports, in fewer requests', async () => {
		const alone = await run({ batch: false });
		const batched = await run();
		expect(alone.complete).toBe(true);
		expect(alone.posts.some(Array.isArray)).toBe(false);
		expect(batched.posts.some(Array.isArray)).toBe(true);
		expect(batched.view).toEqual(alone.view);
		expect(batched.calls.rpc).toBe(alone.calls.rpc);
		expect(batched.subrequests.rpc).toBeLessThan(alone.subrequests.rpc);
		expect(batched.subrequests.rpc).toBe(batched.posts.length);
	}, 30_000);

	it('keeps at most four GETs open, so a POST always finds a connection', async () => {
		let open = 0;
		let most = 0;
		let posts = 0;
		const base = node();
		const fetch = vi.fn<typeof globalThis.fetch>(async (input, init) => {
			if (init?.body) {
				posts++;
				return base.fetch(input, init);
			}
			open++;
			most = Math.max(most, open);
			await new Promise((r) => setTimeout(r, 15));
			open--;
			return base.fetch(input, init);
		});
		const result = await inspectOnServer(
			{ request: chained },
			{ fetch, alchemyKey: 'test-key', deadlineMs: 20_000, caches: fresh() }
		);
		expect(result.report.kind).toBe('Classified');
		expect(base.gets.length).toBeGreaterThan(4);
		expect(most).toBeLessThanOrEqual(4);
		expect(posts).toBeGreaterThan(0);
	}, 30_000);

	it('a second inspection at the same block reads pinned state from memory, and reports the same', async () => {
		const caches = fresh();
		const first = await run({ caches });
		const second = await run({ caches });
		expect(second.view).toEqual(first.view);
		expect(second.calls.rpcCached).toBeGreaterThan(0);
		expect(second.subrequests.rpc).toBeLessThanOrEqual(first.subrequests.rpc);
		// "latest" is asked again every time: the pin itself is never cached.
		const latest = (posts: unknown[]) =>
			posts.flat().filter((c) => (c as { method: string }).method === 'eth_getBlockByNumber');
		expect(latest(second.posts)).toHaveLength(latest(first.posts).length);
		// A GET is asked once while its Cache-Control allows (here: 60 s of 3600).
		expect(new Set(first.gets).size).toBe(first.gets.length);
		expect(first.gets.length).toBeGreaterThan(0);
		expect(second.gets).toEqual([]);
		expect(second.calls.httpCached).toBeGreaterThan(0);
	}, 30_000);
});

describe('two inspections at once in one isolate', () => {
	it('of the same chain, interleaved: neither sees the other’s head block or RPC answers', async () => {
		const chained = JSON.stringify({
			method: 'eth_sendTransaction',
			params: [{ ...JSON.parse(approve).params[0], chainId: '0x1' }]
		});
		const header = (n: number, byte: string) => ({
			number: `0x${n.toString(16)}`,
			hash: `0x${byte.repeat(32)}`,
			parentHash: `0x${'34'.repeat(32)}`,
			timestamp: '0x67000000',
			gasLimit: '0x1c9c380',
			gasUsed: '0x0',
			baseFeePerGas: '0x3b9aca00',
			miner: `0x${'00'.repeat(20)}`,
			mixHash: `0x${'56'.repeat(32)}`,
			difficulty: '0x0',
			transactions: []
		});
		const SLOT = `0x${'00'.repeat(31)}01`;
		const node = (head: ReturnType<typeof header>, balance: string, tick: number) => {
			const methods: string[] = [];
			let n = 0;
			const fetch = vi.fn<typeof globalThis.fetch>(async (_input, init) => {
				// Each node answers on its own beat, so the two runs' calls interleave.
				await new Promise((r) => setTimeout(r, (n++ % 3) * tick));
				if (!init?.body) {
					return new Response('{}', { headers: { 'cache-control': 'public, max-age=3600' } });
				}
				const body = JSON.parse(String(init.body));
				const one = (c: { id: number; method: string; params: unknown[] }) => {
					methods.push(c.method);
					const result =
						c.method === 'eth_getBlockByNumber' || c.method === 'eth_getBlockByHash'
							? head
							: c.method === 'eth_getBalance'
								? balance
								: c.method === 'eth_getCode'
									? String(c.params[0]).toLowerCase() === USDC
										? '0x60005460015460025400'
										: '0x'
									: c.method === 'eth_getStorageAt'
										? SLOT
										: c.method === 'eth_getTransactionCount'
											? '0x0'
											: c.method === 'eth_chainId'
												? '0x1'
												: c.method === 'eth_createAccessList'
													? {
															accessList: [{ address: USDC, storageKeys: [SLOT] }],
															gasUsed: '0x5208'
														}
													: undefined;
					return result === undefined
						? { jsonrpc: '2.0', id: c.id, error: { code: 3, message: 'execution reverted' } }
						: { jsonrpc: '2.0', id: c.id, result };
				};
				return Response.json(Array.isArray(body) ? body.map(one) : one(body));
			});
			return { fetch, methods };
		};
		// One isolate: the caches every inspection shares.
		const caches: EngineCaches = {
			rpc: new RpcCache(),
			http: new HttpCache(),
			batchSupport: new Map()
		};
		const a = node(header(0x1000000, 'aa'), '0xde0b6b3a7640000', 3);
		const b = node(header(0x1000005, 'bb'), '0x1bc16d674ec80000', 5);
		const [ra, rb] = await Promise.all([
			inspectOnServer(
				{ request: chained },
				{ fetch: a.fetch, alchemyKey: 'k', deadlineMs: 20_000, caches }
			),
			inspectOnServer(
				{ request: chained },
				{ fetch: b.fetch, alchemyKey: 'k', deadlineMs: 20_000, caches }
			)
		]);
		expect(ra.complete).toBe(true);
		expect(rb.complete).toBe(true);
		const ta = JSON.stringify(ra.view);
		const tb = JSON.stringify(rb.view);
		// Each report is pinned to its own node's head, and only that one.
		expect(ta).toContain('aa'.repeat(32));
		expect(ta).not.toContain('bb'.repeat(32));
		expect(tb).toContain('bb'.repeat(32));
		expect(tb).not.toContain('aa'.repeat(32));
		// Both asked their own node for the head ("latest" is never shared).
		expect(a.methods).toContain('eth_getBlockByNumber');
		expect(b.methods).toContain('eth_getBlockByNumber');
		// And each read its own node's state at that head (1 ETH and 2 ETH).
		expect(a.methods).toContain('eth_getBalance');
		expect(b.methods).toContain('eth_getBalance');
		expect(ta).toContain('1000000000000000000');
		expect(ta).not.toContain('2000000000000000000');
		expect(tb).toContain('2000000000000000000');
		expect(tb).not.toContain('1000000000000000000');
	}, 30_000);
});

describe('toPlain', () => {
	class Row {
		constructor(
			public value: string,
			public amount: bigint,
			public note: string | null
		) {}
		serialize() {}
	}

	it('turns classes into plain objects and bigint into decimal strings', () => {
		const plain = toPlain({
			kind: 'Classified',
			value: { rows: [new Row('a', 2n ** 255n, null)], basis: { kind: 'Inference' } }
		});
		expect(plain).toEqual({
			kind: 'Classified',
			value: {
				rows: [{ value: 'a', amount: (2n ** 255n).toString(), note: null }],
				basis: { kind: 'Inference' }
			}
		});
		expect(Object.getPrototypeOf((plain as { value: { rows: object[] } }).value.rows[0])).toBe(
			Object.prototype
		);
		expect(JSON.parse(JSON.stringify(plain))).toEqual(plain);
	});

	it('serialises a real view exactly as its fields (no class left, no bigint left)', async () => {
		const run = await inspectOnServer({ request: approve });
		const text = JSON.stringify(run.view);
		expect(JSON.parse(text)).toEqual(run.view);
		expect(run.view.result).toBe(run.report);
	});

	it('keeps an RPC error code as the core expects it (bigint), from the same bytes as the browser', () => {
		expect(
			rpcResponseOf({ kind: 'Ok', status: 200, body: '{"error":{"code":-32602,"message":"x"}}' })
		).toEqual({ kind: 'Error', code: -32602n, message: 'x' });
		expect(rpcResponseOf({ kind: 'Ok', status: 200, body: '{"result":"0x1"}' })).toEqual({
			kind: 'Result',
			json: '"0x1"'
		});
		expect(rpcResponseOf({ kind: 'Ok', status: 503, body: '{"error":"down"}' })).toEqual({
			kind: 'Failed',
			reason: 'down'
		});
	});
});

describe('pendingSections', () => {
	it('names every pending section and nothing else', () => {
		const report = {
			kind: 'Classified',
			value: {
				contracts: [
					{ title: 'USDC', status: { kind: 'Pending', step: 'code' } },
					{ title: 'Done', status: { kind: 'Done' } }
				],
				readable: [{ title: 'Clear signing', status: { kind: 'Pending', step: 'x' } }],
				simulation: { status: { kind: 'Pending', step: 'state' } },
				signature: { chain: { status: { kind: 'Done' } }, app_data: null }
			}
		} as unknown as ReportJson;
		expect(pendingSections(report)).toEqual([
			'contract: USDC',
			'readable: Clear signing',
			'simulation'
		]);
	});
});

describe('request (redirects)', () => {
	const redirect = (status: number, location: string) =>
		new Response(null, { status, headers: { location } });

	it('follows https redirects of a GET, by hand', async () => {
		const fetch = vi
			.fn<typeof globalThis.fetch>()
			.mockResolvedValueOnce(redirect(302, 'https://b.example/x'))
			.mockResolvedValueOnce(new Response('{"ok":1}'));
		expect(await request('https://a.example/x', {}, { fetch })).toEqual({
			kind: 'Ok',
			status: 200,
			body: '{"ok":1}'
		});
		expect(fetch.mock.calls[0][1]?.redirect).toBe('manual');
		expect(String(fetch.mock.calls[1][0])).toBe('https://b.example/x');
	});

	it('never follows a redirect to plain http, and re-sends a POST only on 307/308', async () => {
		const toHttp = vi
			.fn<typeof globalThis.fetch>()
			.mockResolvedValue(redirect(301, 'http://evil.example/'));
		expect(await request('https://rpc.example', {}, { fetch: toHttp })).toMatchObject({
			kind: 'Failed'
		});
		expect(toHttp).toHaveBeenCalledTimes(1);
		const post = { method: 'POST', body: '{}' };
		const found = vi
			.fn<typeof globalThis.fetch>()
			.mockResolvedValue(redirect(302, 'https://b.example/'));
		expect(await request('https://rpc.example', post, { fetch: found })).toMatchObject({
			kind: 'Failed'
		});
		const kept = vi
			.fn<typeof globalThis.fetch>()
			.mockResolvedValueOnce(redirect(307, 'https://b.example/'))
			.mockResolvedValueOnce(new Response('{"result":"0x1"}'));
		expect(await request('https://rpc.example', post, { fetch: kept })).toMatchObject({
			kind: 'Ok'
		});
		expect(kept.mock.calls[1][1]).toMatchObject({ method: 'POST', body: '{}' });
	});

	it('stops after three redirects', async () => {
		const loop = vi
			.fn<typeof globalThis.fetch>()
			.mockResolvedValue(redirect(302, 'https://a.example/'));
		expect(await request('https://a.example/', {}, { fetch: loop })).toEqual({
			kind: 'Failed',
			reason: 'too many redirects'
		});
		expect(loop).toHaveBeenCalledTimes(4);
	});
});

describe('the brief, as the API serves it', () => {
	type Line = {
		id: { kind: string };
		slots: { kind: string; role: { kind: string } }[];
		conditions: { kind: unknown }[];
	};
	const linesOf = (report: ReportJson) => {
		const brief = (report as unknown as { value: { brief: Record<string, unknown> } }).value.brief;
		return [
			brief.lead,
			...(['also', 'watch', 'unknown'] as const).flatMap((k) => brief[k] as Line[])
		].filter(Boolean) as Line[];
	};

	it.each([
		['personal_sign', personalSign],
		['approve', approve]
	])(
		'%s: every line uses only the slots and conditions its id allows, tags as strings',
		async (_n, request) => {
			const { BRIEF_TABLE } = await import('#lib/core/generated/titles/brief-table.ts');
			const run = await inspectOnServer({ request }, { fetch: noNetwork() });
			const lines = linesOf(run.report);
			expect(lines.length).toBeGreaterThan(0);
			for (const line of lines) {
				const allowed = BRIEF_TABLE[line.id.kind];
				expect(allowed, line.id.kind).toBeDefined();
				for (const slot of line.slots)
					expect(allowed.slots).toContain(`${slot.kind}.${slot.role.kind}`);
				for (const c of line.conditions) {
					// A condition whose tag is not a string has lost its identity: an
					// integrator could not render it, and must then drop the line.
					expect(typeof c.kind, JSON.stringify(c)).toBe('string');
					expect(allowed.conditions).toContain(c.kind);
				}
			}
		}
	);
});

describe('the isolate’s inspection slots', () => {
	it('lets `size` in, queues the rest in order, and refuses a wait past its time', async () => {
		const gate = new Turnstile(2);
		const a = await gate.enter(1_000);
		const b = await gate.enter(1_000);
		expect(gate.busy).toBe(2);
		const order: string[] = [];
		const c = gate.enter(1_000).then((leave) => (order.push('c'), leave));
		const d = gate.enter(1_000).then((leave) => (order.push('d'), leave));
		await expect(gate.enter(10)).rejects.toBeInstanceOf(EngineBusy);
		expect(gate.waiting).toBe(2);
		a();
		a(); // freeing twice frees once
		const leaveC = await c;
		expect(order).toEqual(['c']);
		expect(gate.busy).toBe(2);
		b();
		const leaveD = await d;
		expect(order).toEqual(['c', 'd']);
		leaveC();
		leaveD();
		expect(gate.busy).toBe(0);
		expect(gate.waiting).toBe(0);
	});

	it('an inspection holds its slot until disposed; one that cannot get a slot asks nothing', async () => {
		const gate = new Turnstile(1);
		const fetch = vi.fn<typeof globalThis.fetch>(() => Promise.reject(new Error('offline')));
		const first = await ServerInspection.prepare(
			{ request: personalSign },
			{ fetch, inspections: gate }
		);
		await first.run();
		expect(gate.busy).toBe(1);
		const second = await ServerInspection.prepare(
			{ request: personalSign },
			{ fetch, inspections: gate, inspectionWaitMs: 20 }
		);
		await expect(second.run()).rejects.toBeInstanceOf(EngineBusy);
		second.dispose();
		expect(gate.busy).toBe(1);
		first.dispose();
		first.dispose();
		expect(gate.busy).toBe(0);
	});
});

describe('answers being read, isolate-wide', () => {
	it('refuses an answer past the budget, and gives the bytes back either way', async () => {
		const body = (n: number) => new Response('x'.repeat(n));
		await expect(readCapped(body(2_000), 10_000, 1_000)).rejects.toThrow(
			/too many answers at once/
		);
		expect(readingNow()).toBe(0);
		expect(await readCapped(body(500), 10_000, 1_000)).toHaveLength(500);
		expect(readingNow()).toBe(0);
		await expect(readCapped(body(2_000), 1_000)).rejects.toThrow(/too large/);
		expect(readingNow()).toBe(0);
	});
});

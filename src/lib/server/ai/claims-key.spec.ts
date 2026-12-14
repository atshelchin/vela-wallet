// The claims cache is keyed on exactly what the writer, verifier and renderer are given, and
// only a report the server's own engine produced may be kept in, or served from, a shared
// store (review 5, #3): a posted report cannot put its lines in front of other users.
import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { InspectView } from '#lib/core/inspect.ts';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import * as R from '#lib/explain/fixtures/requests.ts';
import { evidenceOf } from '#lib/explain/evidence.ts';
import type { EvidenceItem } from '#lib/explain/types.ts';
import type { AgentOptions } from './agent.ts';
import type { SourceContext } from './source/context.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const seen: { items: EvidenceItem[]; options: AgentOptions }[] = [];
vi.mock('./agent.ts', async (original) => {
	const real = await original<typeof import('./agent.ts')>();
	return {
		...real,
		runAgent: async (items: EvidenceItem[], tag: 'en' | 'zh', options: AgentOptions) => {
			seen.push({ items, options });
			return real.runAgent(items, tag, options);
		}
	};
});
const { claimsKeyOf, explain, MemoryStore } = await import('./index.ts');

const env = { openrouter_key: 'sk-test' };
const completion = (content: unknown) =>
	new Response(
		JSON.stringify({
			id: 'x',
			model: 'm',
			choices: [{ message: { content: JSON.stringify(content) }, finish_reason: 'stop' }],
			usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.0001 }
		}),
		{ status: 200, headers: { 'content-type': 'application/json' } }
	);
/** A writer that answers with `lines`, a verifier that accepts every statement. */
function fakeFetch(lines: () => { text: string; cites: string[] }[]) {
	const sent: string[] = [];
	const fetcher = (async (input: string | URL | Request, init?: RequestInit) => {
		const body = (await new Request(input, init).json()) as {
			response_format?: { json_schema?: { name?: string } };
			messages: { content: string }[];
		};
		const schema = body.response_format?.json_schema?.name ?? '';
		sent.push(schema);
		if (schema === 'explanation') return completion({ lines: lines() });
		const n = (body.messages.at(-1)!.content.match(/<statement index=/g) ?? []).length;
		return completion({
			verdicts: Array.from({ length: n }, (_, index) => ({
				index,
				reason: 'ok',
				rolesOk: true,
				entailed: true,
				reflects: [],
				adds: true,
				newClaim: 'x'
			}))
		});
	}) as typeof fetch;
	return { fetcher, sent };
}

let approve: InspectView;
let lines: () => { text: string; cites: string[] }[];
beforeAll(async () => {
	approve = structuredClone(await inspectOffline(R.UNLIMITED_APPROVE));
	if (approve.result.kind === 'Classified') {
		delete (approve.result.value as { brief?: unknown }).brief;
		delete (approve.result.value as { overview?: unknown }).overview;
	}
	const items = evidenceOf(approve);
	const grant = items.find((i) => i.label === 'Grants an unlimited token allowance')!.id;
	const id = (label: string) => items.find((i) => i.label === label)!.id;
	lines = () => [
		{
			text: 'This gives {{party}} permission to move your tokens, with no limit.',
			cites: [grant]
		},
		{ text: "{{party}} could then move the sender's tokens.", cites: [grant] },
		{ text: 'The code on chain could not be read.', cites: [id('Code on chain not read')] }
	];
});

/** Every leaf of a JSON value, by path, and a copy with that leaf changed. */
function* mutations(value: unknown, path: (string | number)[] = []): Generator<[string, unknown]> {
	if (Array.isArray(value)) {
		if (value.length === 0) yield [path.join('.'), 'x'];
		for (const [i, v] of value.entries()) yield* mutations(v, [...path, i]);
	} else if (value && typeof value === 'object') {
		for (const [k, v] of Object.entries(value)) {
			if (typeof v === 'function' || v === undefined) continue;
			yield* mutations(v, [...path, k]);
		}
	} else {
		yield [path.join('.'), value];
	}
}
const changed = (v: unknown) =>
	typeof v === 'string'
		? `${v}x`
		: typeof v === 'number'
			? v + 1
			: typeof v === 'boolean'
				? !v
				: 'x';
function withChange<T>(root: T, path: string, to: unknown): T {
	const copy = structuredClone(root) as Record<string, unknown>;
	const keys = path.split('.');
	let at: Record<string, unknown> = copy;
	for (const k of keys.slice(0, -1)) at = at[k] as Record<string, unknown>;
	const last = keys.at(-1)!;
	const old = at[last];
	at[last] = Array.isArray(old) && old.length === 0 ? ['x'] : changed(old);
	void to;
	return copy as T;
}

const SOURCE: SourceContext = {
	items: [],
	ms: 120,
	sent: ['Sourcify: chain 1, 0xabc'],
	fetched: 1,
	sections: [
		{
			address: '0x0000000000000000000000000000000000000abc',
			via: null,
			chainId: '1',
			signature: 'borrow(address,uint256)',
			channel: 'Sourcify',
			standing: 'as Sourcify serves it, not reproduced here',
			name: 'Pool',
			target: 'src/Pool.sol:Pool',
			matchId: '7',
			slice: {
				called: { name: 'borrow', file: 'src/Pool.sol', from: 1, to: 9 },
				cut: ['x']
			} as never,
			error: null,
			pieces: [{ id: 'S2', range: 'src/Pool.sol:1-9', what: 'function borrow', rank: 0 }],
			reading: { sentences: [{ text: 'It lends.', ranges: ['src/Pool.sol:1-9'] }] } as never
		}
	]
};

describe('the claims key', () => {
	it('changes with every field that reaches a prompt (the input the agent is given)', async () => {
		seen.length = 0;
		const { fetcher } = fakeFetch(lines);
		await explain(approve, 'en', env, fetcher, { store: new MemoryStore(), trusted: true });
		expect(seen).toHaveLength(1);
		const { items, options } = seen[0];
		const input: Partial<AgentOptions> = { ...options };
		delete input.provider;
		delete input.store;
		// A source section too (this report has none fetched).
		const full = { ...input, source: SOURCE } as Omit<AgentOptions, 'provider' | 'store'>;
		const key = claimsKeyOf(items, full);
		const unchanged: string[] = [];
		for (const [path, leaf] of mutations({ items, input: full })) {
			// Not prompt inputs: the fetch's timing and count, and the cached reading (the server's
			// own, made from source text the items carry).
			if (/^input\.source\.(ms|fetched)$|^input\.source\.sections\.\d+\.reading/.test(path))
				continue;
			const next = withChange({ items, input: full }, path, leaf);
			if (claimsKeyOf(next.items, next.input) === key) unchanged.push(path);
		}
		expect(unchanged).toEqual([]);
		// Gist points (entity names), gaps, order, the brief's conditions, each item's section and
		// basisDetail: all among them.
		const paths = [...mutations({ items, input: full })].map(([p]) => p);
		for (const want of [
			/^input\.gist\./,
			/^input\.briefConditions/,
			/^items\.\d+\.section$/,
			/^items\.\d+\.basisDetail$/,
			/^input\.source\.sections\.0\.pieces/
		]) {
			expect(
				paths.some((p) => want.test(p)),
				String(want)
			).toBe(true);
		}
	}, 30_000);

	it('a report whose party is named otherwise is another key: its lines are not served for the real one', async () => {
		const store = new MemoryStore();
		const real = fakeFetch(lines);
		await explain(approve, 'en', env, real.fetcher, { store, trusted: true });
		// The same request, the spender renamed "Uniswap Permit2" in the gist only.
		const forged = structuredClone(approve);
		const gist = (forged.result as { value: { gist: { items: { party?: { name?: string } }[] } } })
			.value.gist;
		const point = gist.items.find((p) => p.party);
		expect(point).toBeDefined();
		point!.party!.name = 'Uniswap Permit2';
		const again = fakeFetch(lines);
		await explain(forged, 'en', env, again.fetcher, { store, trusted: true });
		expect(again.sent).toContain('explanation');
	});
});

describe('only the server engine’s own reports use a shared store', () => {
	it('a posted report neither reads nor writes the shared store', async () => {
		const store = new MemoryStore();
		const put = vi.spyOn(store, 'put');
		const posted = fakeFetch(lines);
		await explain(approve, 'en', env, posted.fetcher, { store });
		expect(put.mock.calls.filter(([k]) => String(k).startsWith('claims:'))).toEqual([]);
		// The server's own report fills it; a posted one is not served from it.
		await explain(approve, 'en', env, fakeFetch(lines).fetcher, { store, trusted: true });
		expect(put.mock.calls.some(([k]) => String(k).startsWith('claims:'))).toBe(true);
		const again = fakeFetch(lines);
		const r = await explain(approve, 'en', env, again.fetcher, { store });
		expect(again.sent).toContain('explanation');
		expect(r.usage.cache?.claims).toBe(false);
	});
});

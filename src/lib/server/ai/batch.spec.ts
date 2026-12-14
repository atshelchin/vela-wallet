// A batch of calls (EIP-5792): the topics apply per call. A synthetic batch of public contracts
// (mainnet): call 1 approves Disperse for 0.5 USDC, call 2 calls Disperse.disperseToken, which
// the core has no reading for; the run splits the 0.5 USDC 0.3 / 0.2 between two addresses.
// Before this, a batch never had a topic (only `what` was looked at, and it is `Batch`).
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { evidenceOf, overviewOf } from '#lib/explain/evidence.ts';
import { BATCH_DISPERSE, BATCH_DISPERSE_FAILS } from '#lib/explain/fixtures/recorded.ts';
import { certainSkipOf, mayHaveTopic } from '#lib/explain/skip.ts';
import type { ReportJson } from '#lib/explain/types.ts';
import { explainWith } from './index.ts';
import type { ChatProvider } from './provider.ts';
import type { ContractSource } from './source/fetch.ts';
import { sourceContextFor, targetsOf } from './source/context.ts';
import { MemoryStore } from './source/store.ts';
import { topicKey, topicsOf } from './topics.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const DISPERSE = '0xd152f549545093347a162dce210e7293f1452150';
const SOURCE = JSON.parse(
	readFileSync(new URL('./fixtures/disperse-source.json', import.meta.url), 'utf8')
) as ContractSource;

/** A fake Sourcify v2 that serves Disperse's verified source and nothing else. */
function sourcify() {
	const asked: string[] = [];
	const fetcher = (async (input: string | URL | Request) => {
		const url = String(input instanceof Request ? input.url : input);
		const address = /\/v2\/contract\/\d+\/(0x[0-9a-fA-F]{40})/.exec(url)?.[1]?.toLowerCase() ?? '';
		asked.push(address);
		if (address !== DISPERSE) return new Response('{}', { status: 404 });
		return new Response(
			JSON.stringify({
				sources: Object.fromEntries(
					Object.entries(SOURCE.files).map(([p, c]) => [p, { content: c }])
				),
				abi: SOURCE.abi,
				compilation: { name: SOURCE.name, fullyQualifiedName: SOURCE.target },
				matchId: SOURCE.matchId
			}),
			{ headers: { 'content-type': 'application/json' } }
		);
	}) as typeof fetch;
	return { fetcher, asked };
}

const meter = (model: string) => ({
	model,
	provider: 'rec',
	generationId: null,
	promptTokens: 1,
	completionTokens: 1,
	reasoningTokens: 0,
	cachedTokens: 0,
	costUsd: 0,
	ms: 1,
	ok: true,
	error: null
});

/** The writer answers each topic asked with `line(key)`; the verifier entails every line. */
function recorded(line: (key: string) => { text: string; cites: string[] }) {
	const asked: string[] = [];
	const provider: ChatProvider = {
		name: 'recorded',
		async chat(r) {
			const user = String(r.messages.at(-1)?.content ?? '');
			if (r.schema?.name === 'topics') {
				const first = String(r.messages[1]?.content ?? '');
				const keys = [...new Set([...first.matchAll(/^- (T\d(?:\.\d+)?):/gm)].map((m) => m[1]))];
				asked.push(...keys);
				// Each line cites what its topic asks it to cite.
				const citesOf = (t: string) =>
					(
						new RegExp(`^- ${t.replace('.', '\\.')}:.*?Cite: ([^(]*) \\(`, 'm').exec(first)?.[1] ??
						''
					)
						.split(', ')
						.filter(Boolean);
				return {
					message: {
						content: JSON.stringify({
							lines: keys.map((t) => {
								const l = line(t);
								return {
									topic: t,
									text: l.text,
									cites: l.text ? citesOf(t).filter((c) => c.startsWith('S')) : []
								};
							})
						})
					},
					finish: 'stop',
					meter: meter(r.model)
				};
			}
			const n = [...user.matchAll(/<statement index="(\d+)">/g)].length;
			return {
				message: {
					content: JSON.stringify({
						verdicts: Array.from({ length: n }, (_, index) => ({
							index,
							reason: 'stated by the cited source',
							rolesOk: true,
							entailed: true,
							reflects: [],
							adds: true,
							newClaim: 'where disperseToken sends the tokens',
							cardConflict: -1
						}))
					})
				},
				finish: 'stop',
				meter: meter(r.model)
			};
		}
	};
	return { provider, asked };
}

describe('a batch of calls', () => {
	const view = BATCH_DISPERSE as ReportJson;
	const o = overviewOf(view)!;

	it('reads each call’s own answer: call 2 is a call the core has no reading for', () => {
		expect(o.what?.id).toBe('Batch');
		expect(o.calls?.map((c) => c.id)).toEqual(['AllowUpTo', 'CallFunction']);
		// Not a certain skip any more: call 2 may have a topic.
		expect(mayHaveTopic(o, view)).toBe(true);
		expect(certainSkipOf(view)).toBeNull();
	});

	it('reads the code each call runs, Disperse (call 2, no reading) before USDC (call 1, a token approval)', () => {
		const targets = targetsOf(view);
		expect(targets[0]).toMatchObject({
			calls: [2],
			signature: 'disperseToken(address,address[],uint256[])'
		});
		expect(targets.at(-1)?.calls).toEqual([1]);
	});

	it('T1 for call 2 (what disperseToken does, with its own arguments), T3 labelled call 2: the spender’s code it reads is the function call 2 calls (the power came from call 1)', async () => {
		const { fetcher } = sourcify();
		const source = await sourceContextFor(view, { fetch: fetcher, store: new MemoryStore() });
		const items = [...evidenceOf(view), ...source.items];
		const topics = topicsOf(view, o, source, items);
		expect(topics.map(topicKey)).toEqual(['T1.2', 'T3.2']);
		// The label is the call whose function the reading is about; the ask still says where the
		// power came from.
		expect(topics[1].ask).toMatch(/^call 1 of the batch grants or hands this over/);
		const t1 = topics[0];
		expect(t1.ask).toMatch(/call 2 of the batch/);
		// Its cites: the function's source and call 2's own request item (the run's movements are
		// the plain paragraph's to connect; a line says what the code does).
		const cited = t1.cites.map((id) => items.find((i) => i.id === id)!);
		expect(cited.some((i) => i.group === 'source' && /disperseToken/.test(i.text))).toBe(true);
		expect(cited.some((i) => i.label === 'Call 2')).toBe(true);
		expect(cited.some((i) => i.label === 'Call 1')).toBe(false);
	});

	it('each line said with its call, by code: "Call 2: …" / "调用 2：…"', async () => {
		const { fetcher } = sourcify();
		const { provider, asked } = recorded((key) =>
			key === 'T1.2'
				? {
						text: 'The source shows disperseToken takes the total of the values from your account, then pays each recipient its value.',
						cites: []
					}
				: { text: '', cites: [] }
		);
		const { explanation, usage } = await explainWith(provider, view, 'en', {
			writerModel: 'w',
			verifierModel: 'v',
			sourceFetch: fetcher
		});
		expect(usage.topics).toEqual([
			{ id: 'T1.2', filled: true },
			{ id: 'T3.2', filled: false, reason: 'not supported by the source' }
		]);
		expect([...new Set(asked)]).toEqual(['T1.2', 'T3.2']);
		expect(explanation.lines.map((l) => [l.topic, l.text.slice(0, 40)])).toEqual([
			['T1.2', 'Call 2: The source shows disperseToken t']
		]);
	});

	it('T2 names the failing call (the core’s CallIndex): call 2 of the blacklisted sender', async () => {
		const fails = BATCH_DISPERSE_FAILS as ReportJson;
		const of = overviewOf(fails)!;
		expect(of.now?.id).toBe('Reverts');
		expect(of.now?.slots.find((s) => s.role === 'CallIndex')?.value).toBe('2');
		const { fetcher } = sourcify();
		const source = await sourceContextFor(fails, { fetch: fetcher, store: new MemoryStore() });
		const topics = topicsOf(fails, of, source, [...evidenceOf(fails), ...source.items]);
		// The revert is USDC's ("Blacklistable…"), whose source this fake channel does not serve:
		// no T2 site, so no T2; T1 and T3 still read Disperse (call 2's function).
		expect(topics.map(topicKey)).toEqual(['T1.2', 'T3.2']);
	});
});

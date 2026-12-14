// /api/v1/config's `ai` says exactly which models explain() calls: checked
// against the AI layer's own constants and against a run's recorded calls
// (a fake OpenRouter, as the AI layer's own spec drives it; no network).
import { describe, expect, it, vi } from 'vitest';
import type { InspectView } from '#lib/core/inspect.ts';
import { evidenceOf } from '#lib/explain/evidence.ts';
import { inspectOffline } from '#lib/explain/fixtures/core.ts';
import * as R from '#lib/explain/fixtures/requests.ts';
import {
	DEFAULT_MODEL,
	DEFAULT_READER_MODEL,
	DEFAULT_VERIFIER_MODEL,
	aiModels,
	explain,
	openRouterProvider
} from '#lib/server/ai/index.ts';
import { runAgent } from '#lib/server/ai/agent.ts';
import { keys } from '#lib/server/ai/source/store.ts';
import type { EvidenceItem } from '#lib/explain/types.ts';
import { D1ReadingStore } from './reading-store.ts';
import { memoryDb } from './test-helpers.ts';
import { configOf } from './handlers.ts';
import type { ElumeEnv } from './sub3.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

type Body = {
	model: string;
	messages: { role: string; content: string }[];
	response_format?: unknown;
};

const completion = (model: string, content: unknown) => ({
	id: 'gen-test',
	model,
	provider: 'FakeCloud',
	choices: [
		{ message: { role: 'assistant', content: JSON.stringify(content) }, finish_reason: 'stop' }
	],
	usage: { prompt_tokens: 100, completion_tokens: 20, cost: 0.0001 }
});
const isWriter = (body: Body) =>
	(body.response_format as { json_schema?: { name?: string } } | undefined)?.json_schema?.name ===
	'explanation';
const entailAll = (body: Body) => ({
	verdicts: body.messages[1].content
		.split(/<statement index="/)
		.slice(1)
		.map((block) => ({
			index: Number(block.split('"')[0]),
			reason: 'stated',
			entailed: true,
			reflects: [...block.matchAll(/"id":"(E\d+)"/g)].map((m) => m[1])
		}))
});

/** The plumbing, on a report without its brief (lines under a brief are the AI layer's tests). */
async function approveWithoutBrief(): Promise<InspectView> {
	const view = structuredClone(await inspectOffline(R.UNLIMITED_APPROVE));
	if (view.result.kind === 'Classified') {
		// Without its brief and overview: lines under them are the AI layer's tests (they turn
		// the consistency rules on, which drop the fixture line as a restatement).
		delete (view.result.value as { brief?: unknown }).brief;
		delete (view.result.value as { overview?: unknown }).overview;
	}
	return view;
}

async function modelsCalled(env: ElumeEnv) {
	const view = await approveWithoutBrief();
	const grant = evidenceOf(view).find((i) => i.label === 'Grants an unlimited token allowance')!.id;
	const lines = {
		lines: [
			{
				text: 'This gives {{party}} permission to move your tokens, with no limit.',
				cites: [grant]
			}
		]
	};
	const asked: string[] = [];
	const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
		const body = (await new Request(input, init).json()) as Body;
		asked.push(body.model);
		const answer = isWriter(body) ? lines : entailAll(body);
		return Response.json(completion(body.model, answer));
	}) as unknown as typeof fetch;
	const { usage } = await explain(
		view,
		'en',
		{ openrouter_key: 'test-key-not-real', ...env },
		fetcher
	);
	return { asked: [...new Set(asked)], recorded: [...new Set(usage.calls.map((c) => c.model))] };
}

const published = (env: ElumeEnv) =>
	configOf(new Request('https://elume.test/api/v1/config'), env, { dev: false }).ai;

describe('config.ai is what explain() calls', () => {
	it('with no override: the AI layer’s default writer and verifier, and nothing else', async () => {
		const ai = published({ openrouter_key: 'k' });
		expect(ai).toMatchObject({ writer: DEFAULT_MODEL, verifier: DEFAULT_VERIFIER_MODEL });
		expect(DEFAULT_VERIFIER_MODEL).not.toBe(DEFAULT_MODEL);
		const { asked, recorded } = await modelsCalled({});
		expect(asked.sort()).toEqual([ai.writer, ai.verifier].sort());
		expect(recorded.sort()).toEqual([ai.writer, ai.verifier].sort());
	});

	it('with overrides: exactly the configured models', async () => {
		// Priced models (every model must be: budget.ts) within the run's budget, each other than
		// its default: the writer and the verifier swapped.
		const env = {
			ELUME_AI_MODEL: 'anthropic/claude-haiku-5.5',
			ELUME_AI_VERIFIER_MODEL: 'deepseek/deepseek-v4.1-flash'
		};
		const ai = published({ openrouter_key: 'k', ...env });
		const { asked, recorded } = await modelsCalled(env);
		expect(asked.sort()).toEqual(['anthropic/claude-haiku-5.5', 'deepseek/deepseek-v4.1-flash']);
		expect(recorded.sort()).toEqual([ai.writer, ai.verifier].sort());
	});

	it('docs/api.md names the AI layer’s real default models', async () => {
		const { readFileSync } = await import('node:fs');
		const doc = readFileSync(new URL('../../../docs/api.md', import.meta.url), 'utf8');
		expect(doc).toContain(`"writer": "${DEFAULT_MODEL}"`);
		expect(doc).toContain(`"verifier": "${DEFAULT_VERIFIER_MODEL}"`);
	});

	it('with a called function’s source: writer, verifier and reader are exactly config.ai’s, and the reading lands in D1', async () => {
		const S1: EvidenceItem = {
			id: 'S1',
			group: 'source' as never,
			section:
				'Source: Shop at 0x… , src/Shop.sol:Shop, as Sourcify serves it, not reproduced here',
			label: 'function _mark — src/Shop.sol:40-44',
			text: '40|     function _mark(bytes32 id) private {\n41|         if (_used[id]) revert AlreadyUsed();',
			basis: 'Inference',
			basisDetail: 'a reading of source code as Sourcify serves it, not reproduced here'
		};
		const section = {
			address: '0x00000000000000000000000000000000000005A0',
			via: null,
			chainId: '1',
			signature: 'buy(bytes32)',
			channel: 'Sourcify',
			standing: 'as Sourcify serves it, not reproduced here',
			name: 'Shop',
			target: 'src/Shop.sol:Shop',
			matchId: '42',
			slice: { called: { name: 'buy', file: 'src/Shop.sol', from: 40, to: 44 } } as never,
			error: null,
			pieces: [{ id: 'S1', range: 'src/Shop.sol:40-44', what: 'function _mark' }],
			reading: null
		};
		const asked: string[] = [];
		const fetcher = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
			const body = (await new Request(input, init).json()) as Body & {
				response_format?: { json_schema?: { name?: string } };
			};
			asked.push(body.model);
			const schema = body.response_format?.json_schema?.name;
			const answer =
				schema === 'reading'
					? {
							sentences: [{ text: '_mark reverts with AlreadyUsed for a used id.', cites: ['S1'] }]
						}
					: schema === 'explanation'
						? {
								lines: [
									{
										text: 'The source shows _mark reverts with AlreadyUsed for an id already used.',
										cites: ['S1']
									}
								]
							}
						: entailAll(body);
			return Response.json(completion(body.model, answer));
		}) as unknown as typeof fetch;
		const models = aiModels({});
		const store = new D1ReadingStore(memoryDb());
		const { usage } = await runAgent([S1], 'en', {
			provider: openRouterProvider({ apiKey: 'test-key-not-real', fetch: fetcher }),
			writerModel: models.writer,
			verifierModel: models.verifier,
			readerModel: models.reader,
			source: { items: [S1], sections: [section], ms: 0, sent: [] } as never,
			store
		});
		const ai = published({ openrouter_key: 'k' });
		expect(ai).toMatchObject({ reader: DEFAULT_READER_MODEL });
		const byStep = (step: string) => [
			...new Set(usage.calls.filter((c) => c.step === step).map((c) => c.model))
		];
		expect(byStep('writer')).toEqual([ai.writer]);
		expect(byStep('verifier')).toEqual([ai.verifier]);
		expect(byStep('reader')).toEqual([ai.reader]);
		expect([...new Set(asked)].sort()).toEqual([ai.writer, ai.verifier, ai.reader].sort());
		expect(await store.get(keys.reading('1', section.address, '42', 'buy(bytes32)'))).toMatchObject(
			{
				model: ai.reader
			}
		);
	});
});

// The run's spending ceiling (round 10): a call is made only if its worst case fits, in flight
// counted; the first sentence has its own lane; a refused call is never made.
import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import {
	budgeted,
	BudgetExceeded,
	MODEL_PRICES,
	RunBudget,
	UnpricedModel,
	unpricedModels,
	worstCaseUsd
} from './budget.ts';
import { openRouterProvider, type ChatProvider, type ChatRequest } from './provider.ts';
import { configuredModels, explain } from './index.ts';
import { ExplainError } from '#lib/explain/types.ts';

/** Any classified report: refused before it is read. */
const CLASSIFIED = { kind: 'Classified', value: {} } as never;

const request = (model: string, chars: number, maxTokens: number): ChatRequest => ({
	model,
	messages: [{ role: 'user', content: 'x'.repeat(chars) }],
	maxTokens,
	timeoutMs: 1000
});
const meter = (costUsd: number | null) => ({
	model: 'm',
	provider: 'p',
	generationId: null,
	promptTokens: 1,
	completionTokens: 1,
	reasoningTokens: 0,
	cachedTokens: 0,
	costUsd,
	ms: 1,
	ok: true,
	error: null
});
const replying = (cost: number | null) => {
	let calls = 0;
	const provider: ChatProvider = {
		name: 'fake',
		async chat() {
			calls++;
			return { message: { content: '{}' }, finish: 'stop', meter: meter(cost) };
		}
	};
	return { provider, calls: () => calls };
};

describe('worstCaseUsd', () => {
	it('prices the whole prompt at the input price and maxTokens at the output price', () => {
		// 30 000 bytes ≈ 10 000 tokens (+8) at $2.5/M, 1 000 out at $12.5/M.
		expect(worstCaseUsd(request('anthropic/claude-sonnet-5.5', 30_000, 1000))).toBeCloseTo(
			(10_008 * 2.5 + 1000 * 12.5) / 1e6,
			8
		);
		// A model with no price is not priced high: it is refused (its cost has no bound).
		expect(() => worstCaseUsd(request('x/unknown', 3_000, 100))).toThrow(UnpricedModel);
	});
});

describe('no model without a price (round 11)', () => {
	const ROOT = new URL('../../../../', import.meta.url);
	const VENDORS =
		/'((?:anthropic|deepseek|openai|google|meta-llama|mistralai|qwen|x-ai|moonshotai|z-ai|cohere|amazon|microsoft|nvidia)\/[a-z0-9][\w.:-]*)'/g;

	it('every model the defaults and the Worker configuration can name has a price', () => {
		const vars = (/"vars"\s*:\s*\{([\s\S]*?)\n\t\}/.exec(
			readFileSync(new URL('wrangler.jsonc', ROOT), 'utf8')
		)?.[1] ?? '') as string;
		const named = Object.fromEntries(
			[...vars.matchAll(/"(ELUME_AI_[A-Z_]*MODEL)"\s*:\s*"([^"]*)"/g)].map((m) => [m[1], m[2]])
		);
		// Each model setting the configuration knows is read by `configuredModels`.
		expect(Object.keys(named).length).toBeGreaterThan(0);
		const models = configuredModels(named);
		expect(models.length).toBeGreaterThanOrEqual(3);
		expect(unpricedModels(models)).toEqual([]);
	});

	it('every model id written in the AI layer has a price (a fallback, a default, a choice by budget)', () => {
		const dir = new URL('./', import.meta.url);
		const files = readdirSync(dir, { recursive: true })
			.map(String)
			.filter((f) => f.endsWith('.ts') && !f.endsWith('.spec.ts'));
		const ids = files.flatMap((f) =>
			[...readFileSync(new URL(f, dir), 'utf8').matchAll(VENDORS)].map((m) => `${f}: ${m[1]}`)
		);
		expect(ids.length).toBeGreaterThanOrEqual(3);
		expect(ids.filter((x) => unpricedModels([x.split(': ')[1]]).length)).toEqual([]);
	});

	it('a configuration naming a model with no price runs nothing: not_configured, no call', async () => {
		const fetch = vi.fn<typeof globalThis.fetch>();
		for (const setting of [
			'ELUME_AI_MODEL',
			'ELUME_AI_VERIFIER_MODEL',
			'ELUME_AI_READER_MODEL',
			'ELUME_AI_PLAIN_MODEL',
			'ELUME_AI_PLAIN_CHECK_MODEL'
		]) {
			const error = await explain(
				CLASSIFIED,
				'en',
				{ openrouter_key: 'k', [setting]: 'x/unpriced-1' },
				fetch
			).catch((e: unknown) => e);
			expect(error, setting).toBeInstanceOf(ExplainError);
			expect((error as ExplainError).code, setting).toBe('not_configured');
			expect((error as ExplainError).message, setting).toContain('x/unpriced-1');
		}
		expect(fetch).not.toHaveBeenCalled();
	});

	it('the provider refuses an unpriced model without calling it, and caps every call at the table', async () => {
		const fetch = vi.fn<typeof globalThis.fetch>(async () =>
			Response.json({ choices: [{ message: { content: '{}' }, finish_reason: 'stop' }] })
		);
		const provider = openRouterProvider({ apiKey: 'k', fetch });
		await expect(provider.chat(request('x/unpriced-2', 10, 10))).rejects.toMatchObject({
			code: 'not_configured',
			reason: 'not_configured'
		});
		expect(fetch).not.toHaveBeenCalled();
		await provider.chat(request('deepseek/deepseek-v4.1-flash', 10, 10));
		const sent = JSON.parse(String(fetch.mock.calls[0][1]?.body));
		expect(sent.provider.max_price).toEqual({
			prompt: MODEL_PRICES['deepseek/deepseek-v4.1-flash'].in,
			completion: MODEL_PRICES['deepseek/deepseek-v4.1-flash'].out
		});
	});
});

describe('RunBudget', () => {
	it('never lets the calls of a run pass the ceiling, counting those in flight', () => {
		const b = new RunBudget(0.01, 0);
		b.take(0.006, 'other');
		expect(() => b.take(0.005, 'other')).toThrow(BudgetExceeded);
		b.settle(0.006, 0.001);
		b.take(0.008, 'other');
		expect(b.refused).toBe(1);
	});
	it('holds a part for the first sentence until it is done', () => {
		const b = new RunBudget(0.01, 0.004);
		expect(b.fits(0.007, 'other')).toBe(false);
		expect(b.fits(0.007, 'first')).toBe(true);
		b.releaseFirst();
		expect(b.fits(0.007, 'other')).toBe(true);
	});
	it('settles an unpriced call at its estimate', () => {
		const b = new RunBudget(0.01, 0);
		b.take(0.003, 'other');
		b.settle(0.003, null);
		expect(b.spent).toBeCloseTo(0.003, 10);
	});
});

describe('budgeted', () => {
	it('does not make a call the budget cannot cover, and settles what it makes', async () => {
		const b = new RunBudget(0.001, 0);
		const { provider, calls } = replying(0.0002);
		const p = budgeted(provider, b, 'other');
		await p.chat(request('anthropic/claude-haiku-5.5', 300, 100));
		expect(calls()).toBe(1);
		expect(b.spent).toBeCloseTo(0.0002, 10);
		// A Sonnet reading of a whole file: refused before it is sent.
		await expect(
			p.chat(request('anthropic/claude-sonnet-5.5', 90_000, 4000))
		).rejects.toBeInstanceOf(BudgetExceeded);
		expect(calls()).toBe(1);
	});
});

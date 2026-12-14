// The agent loop against a scripted fake model: what it accepts, what it sends
// back, how it finishes when it runs short, and that every call is accounted for.
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { evidenceOf, gistOf, type BriefView, type GistPoint } from '#lib/explain/evidence.ts';
import { PARASWAP_SWAP, SEAPORT_LISTING } from '#lib/explain/fixtures/recorded.ts';
import { ExplainError, type EvidenceItem } from '#lib/explain/types.ts';
import type { RawExplanation } from '#lib/explain/validate.ts';
import { runAgent, type AgentOptions } from './agent.ts';
import { MemoryStore, keys } from './source/store.ts';
import {
	ProviderError,
	type ChatProvider,
	type ChatReply,
	type ChatRequest,
	type Meter
} from './provider.ts';

// Slow on a loaded machine (the full suite in parallel): a generous, explicit timeout.
vi.setConfig({ testTimeout: 60_000 });

const SPENDER = '0x00000000000000000000000000000000000a11ce';
const TOKEN = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';

const item = (id: string, over: Partial<EvidenceItem>): EvidenceItem => ({
	id,
	group: 'request',
	section: 'Request',
	label: '',
	text: '',
	basis: 'Verified',
	basisDetail: 'read from the request',
	...over
});

const ITEMS: EvidenceItem[] = [
	item('E1', { label: 'Kind of request', text: 'Transaction' }),
	item('E2', {
		group: 'risk',
		label: 'Grants an unlimited token allowance',
		text: `Sets the allowance of ${SPENDER} over the sender's USDC at ${TOKEN} to the largest possible value, until never; ${SPENDER} may then move them.`,
		basis: 'Inference',
		basisDetail: ''
	}),
	item('E3', {
		group: 'undetermined',
		label: 'Code on chain not read',
		text: 'No RPC returned the code.',
		basis: 'Inconclusive',
		basisDetail: 'no RPC returned the code'
	}),
	item('E4', {
		group: 'limit',
		section: 'Simulation',
		label: 'What a simulation cannot promise',
		text: 'The chain can change.'
	}),
	item('E5', {
		group: 'simulation',
		section: 'Simulation',
		label: 'Balances',
		text: 'unchanged for your account',
		basis: 'Simulated',
		basisDetail: 'block 1'
	})
];

const L0 = {
	text: `This gives ${SPENDER} permission to move your USDC with no limit.`,
	cites: ['E2']
};
const L1 = { text: 'In a test run, your balances did not change.', cites: ['E5'] };
const L2 = { text: 'The contract code could not be read.', cites: ['E3'] };
const GOOD: RawExplanation = { lines: [L0, L1, L2] };

const GIST: GistPoint[] = [
	{
		kind: 'Allow',
		asset: { symbol: 'USDC', address: TOKEN, native: false, tokenId: '', symbolIsClaim: true },
		amount: {
			text: 'an unlimited amount',
			unlimited: true,
			atMost: false,
			atLeast: false,
			raw: false,
			increase: false
		},
		party: { address: SPENDER, role: 'Spender', name: '' },
		until: { text: 'until you revoke it', never: true },
		usableUntil: null,
		counter: null,
		account: '',
		via: null,
		basis: 'Inference',
		source: { section: 'Risks', title: 'Grants an unlimited token allowance' },
		cites: ['E2']
	}
];

const meter = (over: Partial<Meter> = {}): Meter => ({
	model: 'fake/model',
	provider: 'FakeCloud',
	generationId: 'gen-1',
	promptTokens: 100,
	completionTokens: 20,
	reasoningTokens: 0,
	cachedTokens: 10,
	costUsd: 0.001,
	ms: 5,
	ok: true,
	error: null,
	...over
});

type Writer = (request: ChatRequest, turn: number) => ChatReply | Promise<ChatReply>;
type Judge = (
	statement: string,
	cites: string[]
) => { entailed: boolean; reason: string; reflects?: string[] };
const ENTAILED: Judge = () => ({ entailed: true, reason: 'stated' });

const answering = (raw: unknown): ChatReply => ({
	message: { content: JSON.stringify(raw) },
	finish: 'stop',
	meter: meter()
});

/** The statements of a verifier request, with the ids their evidence blocks hold. */
const statementsOf = (content: string) =>
	[
		...content.matchAll(
			/<statement(?: index="(\d+)")?>(.*?)<\/statement>[\s\S]*?<evidence>([\s\S]*?)<\/evidence>/g
		)
	].map((m) => ({
		index: Number(m[1] ?? 0),
		text: JSON.parse(m[2]) as string,
		cites: [...m[3].matchAll(/"id":"(E\d+)"/g)].map((c) => c[1])
	}));

/**
 * A fake model: writer requests (schema "explanation") go to `writer`, verifier
 * requests (batched "verdicts", or one "verdict") to `judge`. `answer` picks
 * which of a batch's statements get a verdict.
 */
function fake(
	writer: Writer,
	judge: Judge = ENTAILED,
	answer: (index: number) => boolean = () => true
) {
	const requests: ChatRequest[] = [];
	let turn = 0;
	// The source reader is a writer too (it answers with sentences, not verdicts).
	const isWriter = (r: ChatRequest) =>
		r.schema?.name === 'explanation' || r.schema?.name === 'reading' || r.schema?.name === 'topics';
	const provider: ChatProvider = {
		name: 'fake',
		async chat(request) {
			requests.push(structuredClone(request));
			if (isWriter(request)) return writer(request, ++turn);
			const judged = statementsOf(request.messages[1].content!).map((s) => {
				const v = judge(s.text, s.cites);
				return { index: s.index, adds: true, ...v, reflects: v.reflects ?? s.cites };
			});
			const content =
				request.schema?.name === 'verdicts'
					? { verdicts: judged.filter((v) => answer(v.index)) }
					: { ...judged[0], index: undefined };
			return {
				message: { content: JSON.stringify(content) },
				finish: 'stop',
				meter: meter({ promptTokens: 50, completionTokens: 10, costUsd: 0.0002 })
			};
		}
	};
	return {
		provider,
		requests,
		writers: () => requests.filter(isWriter),
		verifiers: () => requests.filter((r) => !isWriter(r))
	};
}

const options = (provider: ChatProvider, over: Partial<AgentOptions> = {}): AgentOptions => ({
	provider,
	writerModel: 'fake/writer',
	verifierModel: 'fake/verifier',
	// A retried call's pause, instant here (the retry itself is tested with its pauses).
	sleep: async () => {},
	...over
});

const T2 = (text: string, cites: string[]) => ({ text, cites });

/** The feedback the writer was sent after its last answer. */
const lastFeedback = (request: ChatRequest) =>
	JSON.parse(request.messages.at(-1)!.content as string) as {
		problems: { line: string; text?: string; rule: string; message: string }[];
	};

describe('runAgent', () => {
	it('accepts lines with zero violations that the verifier entails, in one batched check', async () => {
		const { provider, requests, verifiers } = fake(() => answering(GOOD));
		const { explanation, usage } = await runAgent(ITEMS, 'en', options(provider));

		expect(explanation).toEqual({
			locale: 'en',
			lines: [
				{ ...L0, basis: 'Inference' },
				{ ...L1, basis: 'Simulated' },
				{ ...L2, basis: 'Inconclusive' }
			],
			// The generic limit (E4) is not conveyed: counted, never claimed absent.
			more: { risks: 0, unknowns: 1 },
			verified: true,
			degraded: false,
			turns: 1,
			model: 'fake/fake/model'
		});
		// One verifier call for all three lines, in its own context.
		expect(verifiers()).toHaveLength(1);
		expect(verifiers()[0]).toMatchObject({ model: 'fake/verifier' });
		expect(verifiers()[0].schema?.name).toBe('verdicts');
		expect(verifiers()[0].messages).toHaveLength(2);
		expect(statementsOf(verifiers()[0].messages[1].content!)).toHaveLength(3);
		// The writer answers strict JSON, with no tools and no reasoning budget to spend.
		expect(requests[0]).toMatchObject({ model: 'fake/writer', temperature: 0 });
		expect(requests[0].schema?.name).toBe('explanation');
		expect(requests[0].tools).toBeUndefined();
		expect(usage).toMatchObject({
			outcome: 'accepted',
			turns: 1,
			promptTokens: 100 + 50,
			completionTokens: 20 + 10,
			cachedTokens: 20,
			unpricedCalls: 0
		});
		expect(usage.calls.map((c) => [c.step, c.turn])).toEqual([
			['writer', 1],
			['verifier', 1]
		]);
		expect(usage.costUsd).toBeCloseTo(0.001 + 0.0002, 10);
	});

	it('gives the writer the gist and only the evidence that matters, generic caveats left out', async () => {
		const writer = fake(() => answering(GOOD));
		await runAgent(ITEMS, 'en', options(writer.provider, { gist: GIST }));
		const first = writer.requests[0].messages[1].content!;
		expect(first).toContain('<gist>');
		expect(first).toContain('"cites":["E2"]');
		expect(first).toContain('"symbols":{"USDC":["E2"]}');
		expect(first).toContain('Risks the report names');
		expect(first).toContain('"id":"E1"');
		expect(first).toContain('"id":"E3"');
		expect(first).not.toContain('"id":"E4"');
	});

	it('sends a bad answer back with every problem, then accepts the correction', async () => {
		const bad = {
			lines: [
				{ text: 'This is safe to sign.', cites: ['E1'] },
				{
					text: 'It lets 0x1234567890123456789012345678901234567890 move your tokens.',
					cites: ['E2']
				},
				{ text: 'There is nothing else to it.', cites: ['E9'] }
			]
		};
		const { provider, writers } = fake((_r, turn) => answering(turn === 1 ? bad : GOOD));
		const { explanation, usage } = await runAgent(ITEMS, 'en', options(provider));
		expect(explanation.turns).toBe(2);
		expect(usage.calls.filter((c) => c.step === 'writer')).toHaveLength(2);

		const sent = writers()[1];
		expect(sent.messages.at(-2)).toEqual({ role: 'assistant', content: JSON.stringify(bad) });
		expect(sent.messages.at(-1)?.role).toBe('user');
		const { problems } = lastFeedback(sent);
		expect(problems.map((p) => [p.line, p.rule])).toEqual([
			['lines[0]', 'verdict'],
			['lines[1]', 'value_not_in_cites'],
			['lines[2]', 'unknown_cite'],
			['lines[2]', 'completeness']
		]);
		expect(problems[0]).toMatchObject({ text: 'This is safe to sign.' });
		expect(problems[0].message).toContain('"safe"');
	});

	it('sends a line the verifier finds strengthened back, verifying only what changed', async () => {
		const strong = { lines: [L0, { text: `${SPENDER} will move your USDC.`, cites: ['E2'] }, L2] };
		const { provider, writers, verifiers } = fake(
			(_r, turn) => answering(turn === 1 ? strong : GOOD),
			(text) =>
				text.includes('will move')
					? { entailed: false, reason: 'E2 says "may then move".' }
					: { entailed: true, reason: 'stated' }
		);
		const { explanation } = await runAgent(ITEMS, 'en', options(provider));
		expect(explanation.lines[1].text).toBe(L1.text);
		expect(lastFeedback(writers()[1]).problems).toEqual([
			{
				line: 'lines[1]',
				text: `${SPENDER} will move your USDC.`,
				rule: 'not_entailed',
				message: 'Not supported by its cited items: E2 says "may then move".'
			}
		]);
		// Turn 2 verifies only the revised line: the other two are cached.
		expect(verifiers()).toHaveLength(2);
		expect(statementsOf(verifiers()[1].messages[1].content!).map((s) => s.text)).toEqual([L1.text]);
	});

	it('completes a cite for a token symbol by code, without a revision', async () => {
		const items = [
			...ITEMS,
			item('E6', {
				group: 'simulation',
				section: 'Simulation',
				label: 'Token event Approval: WETH',
				text: `to ${SPENDER}`,
				basis: 'Claim'
			})
		];
		const weth = { lines: [L0, { text: 'The spender may also move your WETH.', cites: ['E2'] }] };
		const { provider, writers } = fake(() => answering(weth));
		const { explanation } = await runAgent(items, 'en', options(provider));
		expect(writers()).toHaveLength(1);
		expect(explanation.lines[1]).toEqual({
			text: 'The spender may also move your WETH.',
			cites: ['E2', 'E6'],
			basis: 'Inference'
		});
	});

	it('counts what the lines leave out, and never more than the report has', async () => {
		const { provider } = fake(() => answering({ lines: [L0, L1] }));
		const { explanation } = await runAgent(ITEMS, 'en', options(provider));
		expect(explanation.more).toEqual({ risks: 0, unknowns: 2 });
		// Cited but not conveyed (the verifier's reflects) still counts as left out.
		const partly = fake(
			() => answering(GOOD),
			(text) => ({
				entailed: true,
				reason: 'ok',
				reflects: text.includes('could not be read') ? [] : undefined
			})
		);
		const r = await runAgent(ITEMS, 'en', options(partly.provider));
		expect(r.explanation.more).toEqual({ risks: 0, unknowns: 2 });
	});

	it('after the last turn, keeps the lines that passed and drops the rest', async () => {
		// With a gist, entities are written as tokens; code substitutes them.
		const T0 = { ...L0, text: L0.text.replace(SPENDER, '{{party}}') };
		const withVerdict = { lines: [{ text: 'Nothing to worry about.', cites: ['E2'] }, T0, L1] };
		const { provider, writers, verifiers } = fake(() => answering(withVerdict));
		const { explanation, usage } = await runAgent(ITEMS, 'en', options(provider, { gist: GIST }));
		expect(writers()).toHaveLength(2);
		expect(verifiers()).toHaveLength(1); // the two passing lines, cached after turn 1
		expect(usage).toMatchObject({ outcome: 'accepted', turns: 2 });
		expect(explanation).toMatchObject({ degraded: false, verified: true });
		expect(explanation.lines.map((l) => l.text)).toEqual([L0.text, L1.text]);
	});

	it('with no line passing, falls back to the gist, then to the request kind; fails only when nothing can be made', async () => {
		const garbage = () =>
			fake(() => ({ message: { content: '{}' }, finish: 'stop', meter: meter() })).provider;
		// With a gist: its sentence.
		const withGist = await runAgent(ITEMS, 'en', options(garbage(), { gist: GIST }));
		expect(withGist.explanation).toMatchObject({ degraded: true, verified: true });
		expect(withGist.explanation.lines).toEqual([
			{
				text: `You are giving ${SPENDER} permission to spend your USDC (${TOKEN}; the name is the token's own) with no limit and no expiry.`,
				cites: ['E2'],
				basis: 'Inference',
				template: true
			}
		]);
		expect(withGist.usage.outcome).toBe('degraded');
		// In Chinese too.
		const zhGist = await runAgent(ITEMS, 'zh', options(garbage(), { maxTurns: 1, gist: GIST }));
		expect(zhGist.explanation.lines[0].text).toBe(
			`你在给 ${SPENDER} 无限动用你的 USDC（${TOKEN}，名称为代币自称）的权限，没有到期时间。`
		);
		// Without one: the report's own kind of request.
		const noGist = await runAgent(ITEMS, 'en', options(garbage()));
		expect(noGist.explanation.lines).toEqual([
			{ text: 'You are signing a transaction.', cites: ['E1'], basis: 'Verified', template: true }
		]);
		const zh = await runAgent(ITEMS, 'zh', options(garbage(), { maxTurns: 1 }));
		expect(zh.explanation.lines[0].text).toBe('你在签署一笔交易。');
		// Not even that: the explanation fails, with the usage of every turn.
		const error = (await runAgent(ITEMS.slice(1), 'en', options(garbage())).catch(
			(e: unknown) => e
		)) as ExplainError;
		expect(error).toBeInstanceOf(ExplainError);
		expect(error.code).toBe('unfaithful');
		expect(error.usage).toMatchObject({ outcome: 'unfaithful', turns: 2 });
		expect(error.usage?.calls).toHaveLength(2);
	});

	it('asks again for JSON when the writer answers in prose', async () => {
		const { provider, writers } = fake((_r, turn) =>
			turn === 1
				? { message: { content: 'Here is my explanation.' }, finish: 'stop', meter: meter() }
				: answering(GOOD)
		);
		const { explanation } = await runAgent(ITEMS, 'en', options(provider));
		expect(explanation.turns).toBe(2);
		expect(writers()[1].messages.at(-1)?.content).toContain('Answer with the JSON only');
	});

	it('verifies one line at a time what a batch left unanswered, or when not batching', async () => {
		const partial = fake(
			() => answering(GOOD),
			ENTAILED,
			(index) => index === 0
		);
		const r = await runAgent(ITEMS, 'en', options(partial.provider));
		expect(r.usage.outcome).toBe('accepted');
		expect(partial.verifiers().map((v) => v.schema?.name)).toEqual([
			'verdicts',
			'verdict',
			'verdict'
		]);
		const single = fake(() => answering(GOOD));
		await runAgent(ITEMS, 'en', options(single.provider, { batchVerifier: false }));
		expect(single.verifiers().map((v) => v.schema?.name)).toEqual([
			'verdict',
			'verdict',
			'verdict'
		]);
	});

	it('reports an upstream failure before anything was verified as upstream, with its usage', async () => {
		const { provider } = fake(() => {
			throw new ProviderError(
				'upstream',
				'the model provider failed (502)',
				meter({
					ok: false,
					error: 'HTTP 502: bad gateway',
					costUsd: null,
					promptTokens: 0,
					completionTokens: 0,
					cachedTokens: 0
				})
			);
		});
		const error = (await runAgent(ITEMS, 'en', options(provider)).catch(
			(e: unknown) => e
		)) as ExplainError;
		expect(error.code).toBe('upstream');
		expect(error.reason).toBe('provider_error');
		// A 5xx is asked twice more within the deadline: three failed calls, none charged.
		expect(error.usage).toMatchObject({
			outcome: 'upstream',
			reason: 'provider_error',
			turns: 1,
			unpricedCalls: 3,
			costUsd: null
		});
		// Even with a gist: an outage is not shown (and charged) as a template-only explanation.
		const withGist = (await runAgent(ITEMS, 'en', options(provider, { gist: GIST })).catch(
			(e: unknown) => e
		)) as ExplainError;
		expect(withGist.code).toBe('upstream');
	});

	it('on an upstream failure after lines were verified, shows what passed', async () => {
		const { provider } = fake((_r, turn) => {
			if (turn === 1) return answering({ lines: [L0, { text: 'x', cites: [] }] });
			throw new ProviderError(
				'upstream',
				'the model provider failed (502)',
				meter({ ok: false, error: 'HTTP 502: bad gateway', costUsd: null })
			);
		});
		const { explanation, usage } = await runAgent(ITEMS, 'en', options(provider));
		expect(usage).toMatchObject({ outcome: 'accepted', turns: 2, unpricedCalls: 3 });
		expect(explanation).toMatchObject({ degraded: false });
		expect(explanation.lines.map((l) => l.text)).toEqual([L0.text]);
	});

	it('maps a refused key to not_configured, and a refusal to upstream', async () => {
		const refusing = fake(() => ({ message: { content: '' }, finish: 'refusal', meter: meter() }));
		await expect(runAgent(ITEMS, 'en', options(refusing.provider))).rejects.toMatchObject({
			code: 'upstream'
		});
		const keyless = fake(() => {
			throw new ProviderError(
				'not_configured',
				'the model provider rejected the key',
				meter({ ok: false, costUsd: null })
			);
		});
		const error = (await runAgent(ITEMS, 'en', options(keyless.provider)).catch(
			(e: unknown) => e
		)) as ExplainError;
		expect(error.code).toBe('not_configured');
		expect(error.usage?.calls).toHaveLength(1);
	});

	it('at the deadline, finishes with what passed, never a failed line', async () => {
		const { provider, writers } = fake(async () => {
			await new Promise((r) => setTimeout(r, 1_100));
			return answering({ lines: [{ text: 'Safe.', cites: ['E1'] }] });
		});
		const { explanation, usage } = await runAgent(
			ITEMS,
			'en',
			options(provider, { deadlineMs: 4_000, gist: GIST })
		);
		// Too little time for a revision: one turn, then the gist's sentence.
		expect(writers()).toHaveLength(1);
		expect(usage.outcome).toBe('degraded');
		expect(explanation.lines).toHaveLength(1);
		expect(explanation.lines[0].template).toBe(true);
		expect(explanation.lines.some((s) => s.text === 'Safe.')).toBe(false);
	});

	it('a verifier that never answers is an outage: upstream, never a template sold', async () => {
		const writer = fake(() => answering(GOOD));
		const provider: ChatProvider = {
			name: 'fake',
			async chat(request) {
				if (request.schema?.name === 'explanation') return writer.provider.chat(request);
				throw new ProviderError(
					'upstream',
					'the model provider gave no answer in time',
					meter({ ok: false, error: 'no answer in time', costUsd: null })
				);
			}
		};
		const error = (await runAgent(
			ITEMS,
			'en',
			options(provider, { deadlineMs: 5_000, callTimeoutMs: 8_000, gist: GIST })
		).catch((e: unknown) => e)) as ExplainError;
		expect(error).toBeInstanceOf(ExplainError);
		expect(error.code).toBe('upstream');
		expect(error.usage).toMatchObject({ outcome: 'upstream', unpricedCalls: 1 });
		expect(error.usage?.calls.map((c) => [c.step, c.ok])).toEqual([
			['writer', true],
			['verifier', false]
		]);
	});

	it('checks the budget before a verifier call, not only before a writer turn', async () => {
		const { provider, verifiers } = fake(() => answering(GOOD));
		const { explanation, usage } = await runAgent(
			ITEMS,
			'en',
			options(provider, { maxTokens: 1_000, gist: GIST })
		);
		expect(verifiers()).toHaveLength(0);
		expect(usage).toMatchObject({ outcome: 'degraded' });
		expect(usage.calls).toHaveLength(1);
		// Nothing was verified: nothing the model wrote is shown.
		expect(explanation.lines.every((l) => l.template)).toBe(true);
	});

	it('refuses a report too large to explain, before any call', async () => {
		const huge = Array.from({ length: 2_000 }, (_, i) =>
			item(`E${i + 1}`, { group: 'risk', label: `Risk ${i}`, text: 'ab'.repeat(100) })
		);
		const { provider, requests } = fake(() => answering(GOOD));
		const error = (await runAgent(huge, 'en', options(provider)).catch(
			(e: unknown) => e
		)) as ExplainError;
		expect(error.code).toBe('too_large');
		expect(error.usage).toMatchObject({ outcome: 'too_large', calls: [] });
		expect(requests).toHaveLength(0);
	});

	describe('on a recorded swap', () => {
		const items = evidenceOf(PARASWAP_SWAP);
		const gist = gistOf(PARASWAP_SWAP, items);
		const id = (label: string) => items.find((i) => i.label === label)!.id;
		const least = {
			text: 'The call accepts as little as 0.000001 USDC (if in USDC units), far below what the test run returned.',
			cites: [id('Heuristic: Accepts less than this run returned')]
		};

		it('gives the writer both legs, the bounds, the notes and swap patterns', async () => {
			const writer = fake(() => answering({ lines: [least] }));
			await runAgent(items, 'en', options(writer.provider, { gist: gist.points, gaps: gist.gaps }));
			const first = writer.requests[0].messages[1].content!;
			for (const part of [
				'The main item is a Swap',
				'"leastAccepted":{"argument":"toAmount","amount":"0.000001","unitAssumed":true',
				'"quoted":{"argument":"quotedAmount"',
				'"gets":{"amount":"183.366931","simulated":true',
				'"title":"Accepts less than this run returned","about":"item"',
				'"requestSays":',
				'Findings about the main item',
				'Lines written for OTHER requests of this kind'
			]) {
				expect(first, part).toContain(part);
			}
		});

		it("puts the gist's sentence first when no kept line names the action", async () => {
			// Its first line never passes (a verdict), so the line kept is not about the swap itself.
			const verdict = { text: 'This is a safe swap.', cites: [id('Intent')] };
			const { provider } = fake(() => answering({ lines: [verdict, least] }));
			const { explanation, usage } = await runAgent(
				items,
				'en',
				options(provider, { gist: gist.points, gaps: gist.gaps })
			);
			expect(usage.outcome).toBe('accepted');
			expect(explanation.degraded).toBe(false);
			expect(explanation.lines[0]).toMatchObject({ template: true });
			expect(explanation.lines[0].text).toMatch(
				/^You are swapping this ETH for USDC through AugustusV6; in a test run, you get about 183\.366 USDC\.$/
			);
			expect(explanation.lines[1].text).toBe(least.text);
		});
	});

	it("adds the gist's count of a group when no kept line gives it", async () => {
		const items = evidenceOf(SEAPORT_LISTING);
		const gist = gistOf(SEAPORT_LISTING, items);
		const id = (label: string) => items.find((i) => i.label === label)!.id;
		const lines = [
			{
				text: 'This is a sell order: whoever fills it while it is valid takes every item it gives.',
				cites: [id('What it lets someone do')]
			},
			{ text: 'This is safe.', cites: [id('What it lets someone do')] }
		];
		const { provider } = fake(() => answering({ lines }));
		const { explanation } = await runAgent(
			items,
			'en',
			options(provider, { gist: gist.points, gaps: gist.gaps })
		);
		expect(explanation.lines.at(-1)).toMatchObject({ template: true });
		expect(explanation.lines.at(-1)!.text).toMatch(/^25 of the items given are /);
	});

	describe('on showcase snapshots: the gist sentence leads when the first line misses the point', () => {
		const snapshot = (name: string) =>
			JSON.parse(
				readFileSync(new URL(`../../ui/showcase/snapshots/${name}.json`, import.meta.url), 'utf8')
			).report;
		const run = async (
			name: string,
			locale: 'en' | 'zh',
			lines: (id: (l: string) => string) => object[]
		) => {
			const report = snapshot(name);
			const items = evidenceOf(report);
			const gist = gistOf(report, items);
			const id = (label: string) => items.find((i) => i.label === label)!.id;
			const { provider } = fake(() => answering({ lines: lines(id) }));
			return runAgent(items, locale, options(provider, { gist: gist.points, gaps: gist.gaps }));
		};

		it('a payment names its recipient', async () => {
			const { explanation } = await run('send-eth', 'zh', (id) => [
				{ text: '这是一笔转账，模拟显示会成功。', cites: [id('Outcome')] },
				{ text: '模拟显示这笔转账会成功。', cites: [id('Outcome')] }
			]);
			expect(explanation.lines[0]).toMatchObject({ template: true });
			expect(explanation.lines[0].text).toMatch(/^你在转出这笔 ETH，转给 0x[0-9a-fA-F]{40}。$/);
		});

		it('a delegate named at a contract is said as such', async () => {
			const { explanation } = await run('venus-update-delegate-2025', 'en', (id) => [
				{ text: 'This is safe.', cites: [id('Grants a delegate')] },
				{ text: 'In a test run, none of your balances changed.', cites: [id('Balances')] }
			]);
			expect(explanation.lines[0].text).toMatch(
				/^You are letting 0x[0-9a-fA-F]{40} act for (?:your account|the account 0x[0-9a-fA-F]{40}) at the contract (?:Unitroller|0x[0-9a-fA-F]{40})\.$/
			);
		});
	});

	describe('entities are written as tokens, in their own roles', () => {
		const T = (text: string, cites: string[]) => ({ text, cites });

		it('refuses a raw address or a contract name, and a token in the wrong role', async () => {
			const raw = { lines: [T(`This gives ${SPENDER} permission to move your USDC.`, ['E2'])] };
			const { provider, writers } = fake((_r, turn) =>
				answering(
					turn === 1
						? raw
						: { lines: [T('This gives {{party}} permission to move your USDC.', ['E2']), L1] }
				)
			);
			const { explanation } = await runAgent(ITEMS, 'en', options(provider, { gist: GIST }));
			const rules = lastFeedback(writers()[1]).problems.map((p) => p.rule);
			expect(rules).toContain('raw_address');
			expect(explanation.lines[0].text).toBe(L0.text.replace(' with no limit', ''));
		});

		it('refuses "call on the spender": the spender is not the contract called', async () => {
			const wrong = { lines: [T('It calls approve on {{party}}.', ['E2']), L1] };
			const { provider, writers } = fake(() => answering(wrong));
			await runAgent(ITEMS, 'en', options(provider, { gist: GIST }));
			expect(lastFeedback(writers()[1]).problems.map((p) => p.rule)).toContain('role_confused');
		});
	});

	describe('under a brief, the lines add to what the screen already says', () => {
		const brief = (lead: string, when = 'OnInclusion'): BriefView => ({
			lead: {
				id: lead,
				slots: [],
				conditions: [],
				generic: false,
				restatesLead: false,
				sources: []
			},
			also: [],
			watch: [],
			unknown: [],
			when: { kind: when, why: '' },
			conditions: []
		});

		it('shows the brief to the writer and lets one line stand, with no template before it', async () => {
			const { provider, writers } = fake(() => answering({ lines: [L1] }));
			const { explanation, usage } = await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('AllowUnlimited') })
			);
			expect(writers()[0].messages[1].content).toContain('<brief>');
			expect(explanation.lines.map((l) => l.text)).toEqual([L1.text]);
			expect(usage.outcome).toBe('accepted');
		});

		it('takes no line as nothing_to_add, never a template', async () => {
			const { provider } = fake(() => answering({ lines: [] }));
			const { explanation, usage } = await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('AllowUnlimited') })
			);
			expect(explanation.lines).toEqual([]);
			expect(explanation.degraded).toBe(false);
			expect(usage.outcome).toBe('nothing_to_add');
			// The writer had nothing to add: not "nothing passed verification".
			expect(usage.reason).toBe('nothing_new');
			expect(explanation.unverified).toBeUndefined();
		});

		it('finishes with nothing_to_add when no line passed, instead of the degraded template', async () => {
			const { provider } = fake(
				() => answering({ lines: [{ text: 'This is safe.', cites: ['E2'] }] }),
				() => ({ entailed: false, reason: 'judges' })
			);
			const { explanation, usage } = await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('AllowUnlimited') })
			);
			expect(explanation.lines).toEqual([]);
			expect(usage.outcome).toBe('nothing_to_add');
			// Lines were written and refused: said as such (with the rule), never as nothing to add.
			expect(explanation.unverified).toMatch(/^writer_rejected:\w+$/);
			expect(usage.reason).toBe(explanation.unverified);
		});

		it('a writer that leaves its lines out after they were refused: still "nothing passed", never "nothing new"', async () => {
			const { provider } = fake((_r, turn) =>
				answering({ lines: turn === 1 ? [{ text: 'This is safe.', cites: ['E2'] }] : [] })
			);
			const { explanation, usage } = await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('AllowUnlimited') })
			);
			expect(explanation.lines).toEqual([]);
			expect(explanation.unverified).toMatch(/^writer_rejected:/);
			expect(usage.reason).toBe(explanation.unverified);
		});

		it('says "nothing passed verification" when the verifier refused every line', async () => {
			const { provider } = fake(
				() => answering({ lines: [L1] }),
				() => ({ entailed: false, reason: 'not in the cited items' })
			);
			const { explanation, usage } = await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('AllowUnlimited') })
			);
			expect(explanation.lines).toEqual([]);
			expect(usage).toMatchObject({ outcome: 'nothing_to_add', reason: 'verifier_rejected' });
			expect(explanation.unverified).toBe('verifier_rejected');
		});

		it('leaves out, before the verifier, a line saying the lead again with the same party', async () => {
			const said = [
				{
					place: 'lead' as const,
					id: 'AllowUnlimited',
					text: `You are allowing ${SPENDER.slice(0, 8)}…${SPENDER.slice(-6)} to spend any amount of your USDC.`,
					notes: []
				}
			];
			const again = T2('This is a permission: {{party}} may spend this USDC.', ['E2']);
			const { provider, verifiers } = fake(() => answering({ lines: [again, L1] }));
			const { explanation } = await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('AllowUnlimited'), briefSaid: said })
			);
			expect(explanation.lines.map((l) => l.text)).toEqual([L1.text]);
			expect(verifiers().every((r) => !r.messages[1].content!.includes('may spend'))).toBe(true);
		});

		it('sends back a line that describes a reverted call as happening', async () => {
			const happening = { lines: [T2('This lets {{party}} move your USDC.', ['E2'])] };
			const { provider, writers } = fake(() => answering(happening));
			await runAgent(
				ITEMS,
				'en',
				options(provider, { gist: GIST, brief: brief('Reverts', 'Never') })
			);
			expect(lastFeedback(writers()[1]).problems.map((p) => p.rule)).toContain(
				'brief_contradicted'
			);
		});
	});

	describe("with the called contract's source", () => {
		const S1: EvidenceItem = item('S1', {
			group: 'source',
			section:
				'Source: Shop at 0x… , src/Shop.sol:Shop, as Sourcify serves it, not reproduced here',
			label: 'function _mark — src/Shop.sol:40-44',
			text: '40|     function _mark(bytes32 id) private {\n41|         if (_used[id]) revert AlreadyUsed();',
			basis: 'Inference',
			basisDetail: 'a reading of source code as Sourcify serves it, not reproduced here'
		});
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
			pieces: [{ id: 'S1', range: 'src/Shop.sol:40-44', what: 'function _mark', rank: 0 }],
			reading: null
		};
		const line = T2('The source shows _mark reverts with AlreadyUsed for an id already used.', [
			'S1'
		]);

		it('reads the function once, verified, records the call, and attaches the standing to source lines', async () => {
			const store = new MemoryStore();
			const { provider, requests } = fake((r) =>
				answering(
					r.schema?.name === 'reading'
						? {
								sentences: [
									{ text: '_mark reverts with AlreadyUsed for a used id.', cites: ['S1'] }
								]
							}
						: { lines: [line] }
				)
			);
			const reading = (r: ChatRequest) => r.schema?.name === 'reading';
			const { explanation, usage } = await runAgent(
				[...ITEMS, S1],
				'en',
				options(provider, {
					source: { items: [S1], sections: [section], ms: 0, sent: [], fetched: 1 },
					readerModel: 'fake/reader',
					store
				})
			);
			expect(requests.filter(reading)).toHaveLength(1);
			expect(usage.calls.map((c) => c.step)).toContain('reader');
			expect(explanation.lines[0]).toMatchObject({
				cites: ['S1'],
				basis: 'Inference',
				source: "Shop's source, as Sourcify serves it, not reproduced here"
			});
			expect(
				await store.get(keys.reading('1', section.address, '42', 'buy(bytes32)'))
			).toMatchObject({
				sentences: [{ ranges: ['src/Shop.sol:40-44'] }]
			});
		});
	});

	describe('topics', () => {
		it('keeps only the asked topics, one line each in order; an empty one is recorded as unsupported', async () => {
			const { provider } = fake(() =>
				answering({
					lines: [
						{ topic: 'T2', text: '', cites: [] },
						{ topic: 'T1', text: L1.text, cites: L1.cites },
						{ topic: 'T1', text: L2.text, cites: L2.cites },
						{ topic: 'T9', text: L2.text, cites: L2.cites }
					]
				})
			);
			const { explanation, usage } = await runAgent(
				ITEMS,
				'en',
				options(provider, {
					topics: [
						{ id: 'T1', ask: 'what it does', cites: ['E5'] },
						{ id: 'T2', ask: 'why it fails', cites: ['E5'] }
					]
				})
			);
			expect(explanation.lines.map((l) => [l.topic, l.text])).toEqual([['T1', L1.text]]);
			expect(usage.topics).toEqual([
				{ id: 'T1', filled: false },
				{ id: 'T2', filled: false, reason: 'not supported by the source' }
			]);
		});
	});

	it('T1 speaks of assets or control, never of internal functions or modifiers', async () => {
		const { provider, writers } = fake((_r, turn) =>
			answering({
				lines: [
					{
						topic: 'T1',
						text: turn === 1 ? 'The source shows it would call _pay after onlyOwner.' : L1.text,
						cites: L1.cites
					}
				]
			})
		);
		await runAgent(
			ITEMS,
			'en',
			options(provider, { topics: [{ id: 'T1', ask: 'what it does', cites: ['E5'] }] })
		);
		expect(lastFeedback(writers()[1]).problems.map((p) => p.rule)).toContain('topic_internal');
	});

	it('T2 quotes a string revert verbatim; T1 names no token the run does not change', async () => {
		const { provider, writers } = fake(() =>
			answering({
				lines: [
					{ topic: 'T1', text: 'The source shows it would pay you in USDC.', cites: L1.cites },
					{ topic: 'T2', text: 'The source raises it when the return is too low.', cites: L1.cites }
				]
			})
		);
		await runAgent(
			ITEMS,
			'en',
			options(provider, {
				topics: [
					{
						id: 'T1',
						ask: 'what it does',
						cites: ['E5'],
						changes: [
							{
								symbol: 'WETH',
								amount: '5',
								sign: 'Out',
								signer: true,
								address: '0xc0',
								native: false
							}
						]
					},
					{ id: 'T2', ask: 'why it fails', cites: ['E5'], quote: 'Min return not reached' }
				]
			})
		);
		const rules = lastFeedback(writers()[1]).problems.map((p) => p.rule);
		expect(rules).toEqual(expect.arrayContaining(['topic_quote', 'topic_contradicts']));
	});

	it('a minted token the user may not recognise is named as the card shows it', async () => {
		const { provider, writers } = fake(() =>
			answering({
				lines: [
					{
						topic: 'T1',
						text: 'The source shows it mints a debt token to your account.',
						cites: L1.cites
					}
				]
			})
		);
		await runAgent(
			ITEMS,
			'en',
			options(provider, {
				topics: [
					{ id: 'T1', ask: 'what it does', cites: ['E5'], unfamiliar: ['variableDebtEthUSDT'] }
				]
			})
		);
		expect(lastFeedback(writers()[1]).problems.map((p) => p.rule)).toContain('topic_unnamed');
	});

	it('a run that moves nothing ends the T2 line saying so', async () => {
		const { provider, writers } = fake(() =>
			answering({
				lines: [
					{
						topic: 'T2',
						text: 'The source raises AlreadyUsed when the id was used.',
						cites: L1.cites
					}
				]
			})
		);
		await runAgent(
			ITEMS,
			'en',
			options(provider, {
				topics: [{ id: 'T2', ask: 'why it fails', cites: ['E5'], ending: 'so nothing is moved' }]
			})
		);
		expect(lastFeedback(writers()[1]).problems.map((p) => p.rule)).toContain('topic_unended');
	});

	it('an argument name is a reference in backticks, never the explanation', async () => {
		const { provider, writers } = fake((_r, turn) =>
			answering({
				lines: [
					{
						topic: 'T1',
						text:
							turn === 1
								? 'The source shows the debt is recorded against your account as onBehalfOf.'
								: 'The source shows the debt is recorded against your account (`onBehalfOf`).',
						cites: L1.cites
					}
				]
			})
		);
		await runAgent(
			ITEMS,
			'en',
			options(provider, {
				topics: [{ id: 'T1', ask: 'what it does', cites: ['E5'], args: ['onBehalfOf'] }]
			})
		);
		expect(lastFeedback(writers()[1]).problems.map((p) => p.rule)).toContain('topic_argname');
		expect(writers()).toHaveLength(2);
	});
});

describe('a refused or failed provider call', () => {
	const REGION = 'HTTP 403: This model is not available in your region.';
	const refusal = (error: string) =>
		new ProviderError(
			'upstream',
			'the model provider refused the request',
			meter({ ok: false, error, costUsd: null, promptTokens: 0, completionTokens: 0 })
		);
	/** The writer answers GOOD; the verifier is refused `times` times (Infinity: always), then judges. */
	const verifierRefused = (times: number, error = REGION) => {
		let refused = 0;
		const judge = fake(() => answering(GOOD));
		const provider: ChatProvider = {
			name: 'fake',
			async chat(request) {
				if (request.schema?.name !== 'explanation') {
					if (refused < times) {
						refused++;
						throw refusal(error);
					}
				}
				return judge.provider.chat(request);
			}
		};
		return provider;
	};

	it('a verifier refused for the region every time (observation 2): upstream, typed, three attempts, none paid', async () => {
		const pauses: number[] = [];
		const error = (await runAgent(
			ITEMS,
			'en',
			options(verifierRefused(Infinity), {
				sleep: async (ms) => void pauses.push(ms)
			})
		).catch((e: unknown) => e)) as ExplainError;
		expect(error).toBeInstanceOf(ExplainError);
		expect(error).toMatchObject({ code: 'upstream', reason: 'provider_refused_region' });
		expect(error.usage).toMatchObject({ outcome: 'upstream', reason: 'provider_refused_region' });
		expect(error.usage?.calls.map((c) => [c.step, c.ok])).toEqual([
			['writer', true],
			['verifier', false],
			['verifier', false],
			['verifier', false]
		]);
		// The refused calls cost nothing; only the writer's call is in the cost.
		expect(error.usage?.costUsd).toBe(0.001);
		expect(pauses).toEqual([300, 900]);
	});

	it('a region refusal answered on the next attempt explains as usual', async () => {
		const { explanation, usage } = await runAgent(ITEMS, 'en', options(verifierRefused(1)));
		expect(usage.outcome).toBe('accepted');
		expect(explanation.lines.length).toBeGreaterThan(0);
		expect(usage.calls.filter((c) => c.step === 'verifier').map((c) => c.ok)).toEqual([
			false,
			true
		]);
	});

	it('a moderation refusal (403 without the region) is not asked again', async () => {
		const error = (await runAgent(
			ITEMS,
			'en',
			options(verifierRefused(Infinity, 'HTTP 403: flagged by moderation'))
		).catch((e: unknown) => e)) as ExplainError;
		expect(error).toMatchObject({ code: 'upstream', reason: 'provider_refused' });
		expect(error.usage?.calls.filter((c) => c.step === 'verifier')).toHaveLength(1);
	});

	it('asks again only while a call still fits in the deadline', async () => {
		const error = (await runAgent(
			ITEMS,
			'en',
			// 3 s: one pause of 300 ms leaves a call's 2.5 s, the second (900 ms) does not.
			options(verifierRefused(Infinity), { deadlineMs: 3_000 })
		).catch((e: unknown) => e)) as ExplainError;
		expect(error.reason).toBe('provider_refused_region');
		expect(error.usage?.calls.filter((c) => c.step === 'verifier')).toHaveLength(2);
	});
});

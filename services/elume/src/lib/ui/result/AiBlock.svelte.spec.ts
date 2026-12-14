/**
 * The AI block, rendered: an answer with the same cite twice renders (no
 * duplicate key), every failure is one line saying what happened (the AI
 * service did not answer, refused for its region, nothing passed the check,
 * no answer from Elume) with a retry, an answer the block cannot render fails
 * as one line inside it while the report beside it stays, nothing to add is
 * one line that stays (asked for or run by itself, worded by why), the first
 * automatic run is announced with its price and "ask me each time", a 429
 * counts down and then offers to try again.
 */
import { page } from 'vitest/browser';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AiBlock from './AiBlock.svelte';
import { briefOf } from '../ai/brief.ts';
import { i18n } from '../i18n/index.svelte.ts';
import type { Explainer, Phase } from '../ai/explainer.svelte.ts';
import type { ApiError } from '#lib/account/api.ts';
import type { Report } from '#lib/core/inspect.ts';
import BATCH from '#lib/explain/fixtures/recorded/batch-disperse.json';

const CONFIG = {
	billing: 'off',
	sub3: null,
	ai: { enabled: true, provider: 'p', writer: 'w', verifier: 'v' },
	prices: { perRequest: 1 }
};
const REPORT = { simulation: { status: 'Done' } } as unknown as Report;

/** An explainer as the block reads it, its phase settable (and reactive). */
function fake(initial: Phase, over: Record<string, unknown> = {}) {
	const s = $state({ phase: initial });
	const again = vi.fn();
	const explainer = {
		get phase() {
			return s.phase;
		},
		set phase(p: Phase) {
			s.phase = p;
		},
		get brief() {
			return s.phase.kind === 'done' ? briefOf(s.phase.result.explanation) : null;
		},
		config: CONFIG,
		unavailable: false,
		needsSignIn: false,
		note: null,
		signedInViaSub3: false,
		offer: null,
		offerAuto: false,
		canAuto: false,
		autoSetting: null,
		offered: [],
		locale: 'en',
		picked: null,
		view: { stale: false },
		start: vi.fn(),
		again,
		confirm: vi.fn(),
		cancel: vi.fn(),
		signIn: vi.fn(),
		buy: vi.fn(),
		setAuto: vi.fn(),
		autoNotice: false,
		answerAutoNotice: vi.fn(),
		autoPoints: 1,
		billed: true,
		forgetSub3: vi.fn(),
		canAgain: true,
		againPoints: 1,
		report: undefined,
		...over
	};
	return { explainer: explainer as unknown as Explainer, again };
}

const done = (lines: unknown[], asked?: boolean, over: Record<string, unknown> = {}): Phase => ({
	kind: 'done',
	asked,
	result: {
		explanation: { locale: 'en', lines, ...over } as never,
		evidence: [{ id: 'E1', label: 'Lido stETH', section: 'Effects' }] as never,
		charged: null
	}
});
const error = (status: number, over: Partial<ApiError> = {}): Phase => ({
	kind: 'error',
	error: { ok: false, status, code: 'upstream', said: null, body: {}, ...over }
});

/** The report the block sits under: it must still be there whatever the block does. */
function withReport() {
	const report = document.createElement('p');
	report.dataset.testid = 'the-report';
	report.textContent = 'The report';
	document.body.appendChild(report);
	return report;
}

beforeEach(() => i18n.apply('en'));
afterEach(() => {
	document.querySelector('[data-testid="the-report"]')?.remove();
	vi.useRealTimers();
});

describe('the AI block', () => {
	it('a 503 is one failure line (the AI service did not answer), with a retry; the report stays', async () => {
		const report = withReport();
		const { explainer, again } = fake(error(503, { body: { reason: 'provider_error' } }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-failed'))
			.toHaveTextContent(
				'The AI service did not answer this time, so there is no explanation. No point used.'
			);
		expect(report.isConnected).toBe(true);
		await page.getByRole('button', { name: 'Try again' }).click();
		expect(again).toHaveBeenCalledOnce();
	});

	it.each([
		[
			'en',
			'provider_refused_region',
			'The AI service refused the request for now, so there is no explanation. No point used.'
		],
		['zh', 'provider_refused_region', 'AI 服务暂时拒绝了请求，所以没有解释。不扣点。'],
		['zh', 'deadline', 'AI 服务这次没有答复，所以没有解释。不扣点。'],
		['zh', 'writer_rejected:topic_quote', '模型写出的内容没能通过核对，所以不显示。不扣点。'],
		['zh', 'verifier_rejected', '模型写出的内容没能通过核对，所以不显示。不扣点。']
	] as const)('[%s] a failure with reason %s says so', async (lang, reason, says) => {
		i18n.apply(lang);
		const status = /rejected/.test(reason) ? 502 : 503;
		const code = status === 502 ? 'unfaithful' : 'upstream';
		const { explainer } = fake(error(status, { code, body: { reason } }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect.element(page.getByTestId('ai-failed')).toHaveTextContent(says);
		await expect
			.element(page.getByRole('button', { name: lang === 'zh' ? '重试' : 'Try again' }))
			.toBeInTheDocument();
	});

	it('no answer from Elume at all says that', async () => {
		const { explainer } = fake(error(0, { code: 'network' }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-failed'))
			.toHaveTextContent('No answer from Elume’s server. Check the connection.');
	});

	it('lines written and none verified (a 200 with `unverified`) is that line and a retry', async () => {
		i18n.apply('zh');
		const { explainer, again } = fake(done([], false, { unverified: 'verifier_rejected' }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-failed'))
			.toHaveTextContent('模型写出的内容没能通过核对，所以不显示。不扣点。');
		await page.getByRole('button', { name: '重试' }).click();
		expect(again).toHaveBeenCalledOnce();
		await expect.element(page.getByTestId('ai-nothing')).not.toBeInTheDocument();
	});

	it('an answer it cannot render fails as one line inside the block; the report stays', async () => {
		const report = withReport();
		const spy = vi.spyOn(console, 'error').mockImplementation(() => {});
		const { explainer } = fake(done([{ text: 'x', cites: ['E1'] }]));
		Object.defineProperty(explainer, 'brief', {
			get() {
				throw new Error('a shape the block cannot read');
			}
		});
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-broken'))
			.toHaveTextContent('The AI explanation could not be shown; the report is not affected.');
		expect(report.isConnected).toBe(true);
		spy.mockRestore();
	});

	it('says the failure line in Chinese too', async () => {
		i18n.apply('zh');
		vi.spyOn(console, 'error').mockImplementation(() => {});
		const { explainer } = fake(idle());
		Object.defineProperty(explainer, 'note', {
			get() {
				throw new Error('boom');
			}
		});
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-broken'))
			.toHaveTextContent('AI 解释这次无法显示；报告不受影响。');
	});

	it('nothing to add, asked for: one quiet line (no point used)', async () => {
		const { explainer } = fake(done([], true, { skipped: 'the core marks the overview complete' }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-nothing'))
			.toHaveTextContent(
				'The card and the steps already say it all; there is nothing for the AI to add here. No point used.'
			);
	});

	it.each([
		['said', '卡片和步骤已经说全了，这次没有需要 AI 补充的内容。'],
		['no_code', '这笔请求不调用任何合约，没有代码可读，AI 没有可补充的。'],
		// A recording's older reason: said as what it was, never a list of kinds the AI explains.
		['no_topic', '卡片和步骤已经说全了，这次没有需要 AI 补充的内容。']
	])(
		'nothing to add (%s), run by itself: the line stays, worded by why',
		async (skipKind, says) => {
			i18n.apply('zh');
			const { explainer } = fake(done([], false, { skipped: 'x', skipKind }));
			render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
			await new Promise((r) => setTimeout(r, 50));
			await expect.element(page.getByTestId('ai-block')).toBeInTheDocument();
			await expect.element(page.getByTestId('ai-nothing')).toHaveTextContent(says);
			await expect.element(page.getByTestId('ai-nothing')).not.toHaveTextContent(/只补充这几类/);
		}
	);

	it.each([
		['zh', '拿不到 Disperse 的源码，AI 没有能核对的代码可读，所以没有补充。'],
		['en', 'The source code of Disperse is not available, so the AI has no code it could check']
	] as const)(
		'the called contract’s source is not available (%s): said, naming it',
		async (code, says) => {
			i18n.apply(code);
			const { explainer } = fake(
				done([], false, {
					skipped: 'no source: the source code of Disperse is not available from any channel asked',
					skipKind: 'no_source',
					skipContract: { address: '0xd152f549545093347a162dce210e7293f1452150', name: 'Disperse' }
				})
			);
			render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
			await expect.element(page.getByTestId('ai-nothing')).toHaveTextContent(says);
			await expect.element(page.getByTestId('ai-nothing')).toHaveAttribute('data-why', 'no_source');
		}
	);

	/** An accepted run: one sentence, its basis (a card row, a simulated change, a source reading). */
	const accepted = (code: 'zh' | 'en', over: Record<string, unknown> = {}) =>
		done(
			[
				{
					text:
						code === 'zh'
							? '调用 2：按合约源码，disperseToken 会把总额转到 Disperse，再分别付给每个收款人。'
							: 'Call 2: The source shows disperseToken pulls the total into Disperse, then pays each recipient.',
					cites: ['E2'],
					basis: 'Inference',
					source: 'Disperse at 0xd152f549545093347a162dce210e7293f1452150, as Sourcify serves it'
				}
			],
			true,
			{
				locale: code,
				model: 'anthropic/claude-haiku-5.5',
				plain: {
					text:
						code === 'zh'
							? '你先授权 Disperse 动用你最多 0.5 USDC，再由它转走：0.3 USDC 给 0xd8dA…6045，0.2 USDC 给 0xde0B…7BAe。'
							: 'You approve Disperse for up to 0.5 USDC, then it takes it: 0.3 USDC to 0xd8dA…6045 and 0.2 USDC to 0xde0B…7BAe.',
					basis: 'Inference',
					support: [
						{ kind: 'card', cites: ['E1'], answer: 1 },
						{ kind: 'simulation', cites: ['E3'], answer: 'now' },
						{ kind: 'source', cites: ['E2'], line: 0 }
					]
				},
				...over
			}
		);

	it.each(['zh', 'en'] as const)(
		'the default view is exactly: the sentence, one small line, "Basis" and a quiet "Explain again" (%s)',
		async (code) => {
			i18n.apply(code);
			const { explainer } = fake(accepted(code));
			render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
			await expect.element(page.getByTestId('ai-plain')).toBeInTheDocument();
			await expect
				.element(page.getByTestId('ai-small'))
				.toHaveTextContent(
					code === 'zh' ? 'AI 生成，可能有误，以卡片为准。' : 'AI-written; it can be wrong.'
				);
			await expect
				.element(page.getByTestId('ai-basis-toggle'))
				.toHaveTextContent(code === 'zh' ? '依据' : 'Basis');
			// Re-explain says its price before it is pressed: it is a new run, never free.
			await expect
				.element(page.getByTestId('ai-again'))
				.toHaveTextContent(code === 'zh' ? '重新解释 · 1 点' : 'Explain again · 1 point');
			// None of what was removed: sub-headings, source lines, chips, counts, the about text,
			// the model, the sandbox pill, the language selector, the automatic checkbox.
			for (const gone of [
				'ai-plain-label',
				'ai-source-label',
				'ai-supplement-none',
				'ai-basis',
				'ai-conflict'
			])
				expect(document.querySelector(`[data-testid="${gone}"]`), gone).toBeNull();
			expect(document.querySelector('.cite-chip')).toBeNull();
			expect(document.querySelector('select')).toBeNull();
			expect(document.querySelector('input[type="checkbox"]')).toBeNull();
			expect(document.querySelector('.sandbox, [data-testid="sandbox"]')).toBeNull();
			const text = document.querySelector('[data-testid="ai-block"]')!.textContent ?? '';
			expect(text).not.toMatch(/disperseToken pulls|按合约源码/);
			expect(text).not.toMatch(/haiku|openrouter|deepseek/i);
			expect(text).not.toMatch(/另有|more items|值得注意|查看依据/);
		}
	);

	it.each([
		[
			'zh',
			/^调用 1：.*Disperse.*0\.5.*USDC/,
			/^模拟：你的 USDC 减少 0\.5$/,
			'源码 · Disperse',
			'按合约源码，disperseToken 会把总额转到 Disperse'
		],
		[
			'en',
			/^Call 1: .*Disperse.*0\.5.*USDC/,
			/^Simulation: your USDC goes down by 0\.5$/,
			'Source code · Disperse',
			'The source shows disperseToken pulls the total into Disperse'
		]
	] as const)(
		'"Basis" (%s): each row says the fact as the card states it, in the page’s language, and opens it',
		async (code, call1, simulation, source, reading) => {
			i18n.apply(code);
			const reveal = vi.fn(async () => true);
			const phase = accepted(code);
			if (phase.kind === 'done')
				phase.result.evidence = [
					{ id: 'E1', label: 'Grants a token allowance', section: 'Request' },
					{ id: 'E2', label: 'Call 2', section: 'Request' },
					{ id: 'E3', label: 'Balance change: USDC', section: 'Simulation' }
				] as never;
			const { explainer } = fake(phase, { report: (BATCH as { value: unknown }).value });
			render(AiBlock, { report: REPORT, explainer, reveal });
			await page.getByTestId('ai-basis-toggle').click();
			const rows = page.getByTestId('ai-basis-row');
			await expect.element(rows.nth(2)).toBeInTheDocument();
			const texts = [...document.querySelectorAll('[data-testid="ai-basis-row"]')].map(
				(r) => r.textContent ?? ''
			);
			expect(texts[0]).toMatch(call1);
			expect(texts[1]).toMatch(simulation);
			expect(texts[2]).toBe(source);
			await expect.element(page.getByTestId('ai-basis')).toHaveTextContent(reading);
			// The page's language only: no English row label on the Chinese page.
			if (code === 'zh')
				expect(texts.join(' ').replace(/0x[0-9a-fA-F…]+|USDC|Disperse/g, '')).not.toMatch(
					/[A-Za-z]{4,}/
				);
			for (const [i, cite] of [
				[0, 'E1'],
				[1, 'E3'],
				[2, 'E2']
			] as const) {
				await rows.nth(i).click();
				expect(reveal).toHaveBeenLastCalledWith(cite);
			}
		}
	);

	it('re-explain is not offered to an account that cannot pay; the day’s bound is said once', async () => {
		i18n.apply('zh');
		render(AiBlock, {
			report: REPORT,
			explainer: fake(accepted('zh'), { canAgain: false }).explainer,
			reveal: async () => true
		});
		await expect.element(page.getByTestId('ai-plain')).toBeInTheDocument();
		expect(document.querySelector('[data-testid="ai-again"]')).toBeNull();
		document.body.innerHTML = '';
		const exhausted = done([], true, { locale: 'zh' });
		if (exhausted.kind === 'done') exhausted.result.exhausted = true;
		render(AiBlock, {
			report: REPORT,
			explainer: fake(exhausted).explainer,
			reveal: async () => true
		});
		await expect
			.element(page.getByTestId('ai-exhausted'))
			.toHaveTextContent('这笔请求今天没能生成解释，明天可以再试；没有扣点。');
		expect(document.querySelector('[data-testid="ai-retry"], [data-testid="ai-again"]')).toBeNull();
	});

	it('"Basis" lists what the sentence rests on; each row opens its step; the source row shows its reading', async () => {
		i18n.apply('zh');
		const reveal = vi.fn(async () => true);
		const phase = accepted('zh');
		// Each cited statement is on the page (only those can be opened).
		if (phase.kind === 'done')
			phase.result.evidence = [
				{ id: 'E1', label: 'Grants a token allowance', section: 'Request' },
				{ id: 'E2', label: 'Call 2', section: 'Request' },
				{ id: 'E3', label: 'Balance change: USDC', section: 'Simulation' }
			] as never;
		const { explainer } = fake(phase, { report: (BATCH as { value: unknown }).value });
		render(AiBlock, { report: REPORT, explainer, reveal });
		await page.getByTestId('ai-basis-toggle').click();
		const rows = page.getByTestId('ai-basis-row');
		await expect.element(rows.nth(2)).toBeInTheDocument();
		const kinds = [...document.querySelectorAll('[data-testid="ai-basis"] li')].map((li) =>
			li.getAttribute('data-kind')
		);
		expect(kinds).toEqual(['card', 'simulation', 'source']);
		await expect.element(rows.nth(0)).toHaveTextContent('调用 1');
		await expect.element(rows.nth(2)).toHaveTextContent('源码');
		await expect
			.element(page.getByTestId('ai-basis'))
			.toHaveTextContent('按合约源码，disperseToken 会把总额转到 Disperse');
		await expect.element(page.getByTestId('ai-basis-foot')).toHaveTextContent('由 ');
		for (const [i, cite] of [
			[0, 'E1'],
			[1, 'E3'],
			[2, 'E2']
		] as const) {
			await rows.nth(i).click();
			expect(reveal).toHaveBeenLastCalledWith(cite);
		}
		// No numbered chip anywhere: every control there opens what it names.
		expect(document.querySelector('.cite-chip')).toBeNull();
	});

	it.each(['zh', 'en'] as const)(
		'the language gate (%s): no AI sentence in the other language, accepted, cached or dropped',
		async (code) => {
			i18n.apply(code);
			const other = code === 'zh' ? /[A-Za-z]{3,} [a-z]{3,} [a-z]{3,}/ : /[一-鿿]{3}/;
			// Accepted, its source reading left in English (a failed rendering): never shown.
			const english = accepted(code);
			if (english.kind === 'done' && code === 'zh') {
				const e = english.result.explanation as unknown as { lines: Record<string, unknown>[] };
				e.lines[0] = {
					...e.lines[0],
					text: 'Call 2: The source shows disperseToken pulls the total.',
					fallback: true
				};
			}
			render(AiBlock, {
				report: REPORT,
				explainer: fake(english).explainer,
				reveal: async () => true
			});
			await page.getByTestId('ai-basis-toggle').click();
			const shown = (document.querySelector('[data-testid="ai-block"]')?.textContent ?? '').replace(
				/0x[0-9a-fA-F…]+|USDC|Disperse|disperseToken|Sourcify|Haiku[\w .]*|Anthropic[\w .]*/g,
				''
			);
			expect(shown).not.toMatch(other);
		}
	);

	it('a dropped sentence (nothing passed the check) is one line in the page’s language, and a retry', async () => {
		i18n.apply('zh');
		const { explainer } = fake(
			done(
				[{ text: 'Call 2: The source shows it pays.', cites: ['E2'], basis: 'Inference' }],
				true,
				{ unverified: 'writer_rejected:plain_padded' }
			)
		);
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect.element(page.getByTestId('ai-failed')).toHaveTextContent('没能通过核对');
		expect(document.querySelector('[data-testid="ai-plain"]')).toBeNull();
		expect(document.body.textContent).not.toMatch(/The source shows/);
	});

	it('nothing new after the AI read it is said as that, not as "the card says it all"', async () => {
		i18n.apply('zh');
		const { explainer } = fake(done([], false));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-nothing'))
			.toHaveTextContent('AI 读过之后，没有卡片和步骤之外可补充的内容。不扣点。');
	});

	it('a recording without a line says why, never no block', async () => {
		const { explainer } = fake(idle());
		render(AiBlock, {
			report: REPORT,
			explainer,
			reveal: async () => true,
			recordedNote: {
				explanation: { lines: [], skipped: 'no topic: the card says all the evidence supports' },
				at: null
			}
		});
		// The older reason is worded as "the card says it all" (said), never as a list of kinds.
		await expect.element(page.getByTestId('ai-nothing')).toHaveAttribute('data-why', 'said');
	});

	it('a recording shows its plain sentence, as a live run does, never the supplement line alone', async () => {
		i18n.apply('zh');
		const reading = '按合约源码，sweepETH 会把 Safe 的 ETH 转到调用者指定的地址。';
		render(AiBlock, {
			report: REPORT,
			reveal: async () => true,
			recordedNote: {
				explanation: {
					locale: 'zh',
					lines: [{ text: reading, cites: ['S1'], basis: 'Inconclusive', source: 'Sweeper' }],
					plain: {
						text: `你签名让 Safe 换掉自己的实现。${reading}`,
						basis: 'Inference',
						support: [{ kind: 'source', cites: ['S1'], line: 0 }]
					}
				},
				at: null
			}
		});
		await expect
			.element(page.getByTestId('ai-plain'))
			.toHaveTextContent('你签名让 Safe 换掉自己的实现');
		await expect
			.element(page.getByTestId('ai-small'))
			.toHaveTextContent('AI 生成，可能有误，以卡片为准。 · 这段 AI 解释和案例一起录制');
		// The reading is in the sentence once, not again as a line of its own; no label over it.
		expect(
			document.querySelector('[data-testid="ai-block"]')!.textContent!.split('sweepETH')
		).toHaveLength(2);
		expect(document.querySelector('.ai-label')).toBeNull();
		expect(document.querySelector('[data-testid="ai-nothing"]')).toBeNull();
		// "Basis" works from the recording alone: the source row shows its verified reading.
		await page.getByTestId('ai-basis-toggle').click();
		await expect.element(page.getByTestId('ai-basis')).toHaveTextContent('Sweeper');
		await expect.element(page.getByTestId('ai-basis')).toHaveTextContent(reading);
	});

	it('a recording with supplement lines and no plain sentence says "nothing to add" (as a live run does)', async () => {
		render(AiBlock, {
			report: REPORT,
			reveal: async () => true,
			recordedNote: {
				explanation: {
					locale: 'en',
					lines: [
						{ text: 'The source shows it pays the merchant.', cites: ['E1'], basis: 'Inference' }
					]
				},
				at: null
			}
		});
		await expect.element(page.getByTestId('ai-nothing')).toBeInTheDocument();
		expect(document.querySelector('[data-testid="ai-plain"]')).toBeNull();
		expect(document.body.textContent).not.toMatch(/The source shows/);
	});

	it('beside the first automatic result: it ran by itself, its price, "ask me each time" and dismiss', async () => {
		i18n.apply('zh');
		const answerAutoNotice = vi.fn();
		const { explainer } = fake(
			done([], false, {
				plain: { text: '你把 1 ETH 存入 Lido，换回 ≈0.999999 stETH。', basis: 'Inference' }
			}),
			{ autoNotice: true, answerAutoNotice }
		);
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-auto-notice'))
			.toHaveTextContent('已自动解释；只有生成了解释才花 1 点');
		await expect.element(page.getByTestId('ai-plain')).toHaveTextContent('你把 1 ETH 存入 Lido');
		await page.getByTestId('ai-ask-each-time').click();
		expect(answerAutoNotice).toHaveBeenCalledWith(false);
		await page.getByTestId('ai-auto-dismiss').click();
		expect(answerAutoNotice).toHaveBeenCalledWith(true);
	});

	it('the sign-in line says what a request costs, in points', async () => {
		i18n.apply('zh');
		const { explainer } = fake(idle(), {
			needsSignIn: true,
			note: { kind: 'signin', points: 1 }
		});
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-gate'))
			.toHaveTextContent('AI 解释需要登录 · 每笔请求 1 点');
	});

	it('a 429 counts down from Retry-After, then offers to try again', async () => {
		vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval', 'Date'] });
		const { explainer, again } = fake(error(429, { code: 'rate_limited', retryAfter: 3 }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		const retry = page.getByTestId('ai-retry');
		await expect.element(page.getByTestId('ai-too-many')).toHaveTextContent('Try again in 3 s');
		await expect.element(retry).toBeDisabled();
		await vi.advanceTimersByTimeAsync(1000);
		await expect.element(page.getByTestId('ai-too-many')).toHaveTextContent('Try again in 2 s');
		await vi.advanceTimersByTimeAsync(2000);
		await expect.element(retry).toBeEnabled();
		await expect
			.element(page.getByTestId('ai-too-many'))
			.toHaveTextContent('Too many requests. Try again in a moment.');
		await retry.click();
		expect(again).toHaveBeenCalledOnce();
	});

	it('a 429 with the wait only in the body counts down from it', async () => {
		const { explainer } = fake(error(429, { code: 'rate_limited', body: { retryAfter: 2538 } }));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect.element(page.getByTestId('ai-too-many')).toHaveTextContent('2,538 s');
		await expect.element(page.getByTestId('ai-retry')).toBeDisabled();
	});
});

function idle(): Phase {
	return { kind: 'idle' };
}

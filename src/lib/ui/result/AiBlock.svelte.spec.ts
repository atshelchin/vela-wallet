/**
 * The AI block, rendered: an answer with the same cite twice renders (no
 * duplicate key), a failed run (503) is one line, an answer the block cannot
 * render fails as one line inside it while the report beside it stays, a
 * `nothing_to_add` the visitor asked for says so quietly (and stays silent
 * when it ran by itself), a 429 counts down and then offers to try again.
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

const CONFIG = {
	billing: 'off',
	sub3: null,
	ai: { enabled: true, provider: 'p', writer: 'w', verifier: 'v' },
	prices: { inspect: 1, explain: 2, inspectExplain: 3 }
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
		forgetSub3: vi.fn(),
		...over
	};
	return { explainer: explainer as unknown as Explainer, again };
}

const done = (lines: unknown[], asked?: boolean): Phase => ({
	kind: 'done',
	asked,
	result: {
		explanation: { locale: 'en', lines } as never,
		evidence: [{ id: 'E1', label: 'Lido stETH', section: 'Effects' }] as never,
		charged: null
	}
});
const error = (status: number, over: Partial<ApiError> = {}): Phase => ({
	kind: 'error',
	error: { ok: false, status, code: 'upstream', message: '', body: {}, ...over }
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
	it('renders a sentence citing the same item twice (one chip, no duplicate key)', async () => {
		const { explainer } = fake(
			done([
				{ text: 'You stake 1 ETH with Lido.', cites: ['E1', 'E1', 'e2', 'E1'], basis: 'Simulated' },
				{ text: 'You stake 1 ETH with Lido.', cites: ['E1'], basis: 'Simulated' }
			])
		);
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect.element(page.getByText('AI explanation')).toBeInTheDocument();
		expect(document.querySelectorAll('.cite-chip')).toHaveLength(3);
		expect(document.querySelector('[data-testid="ai-broken"]')).toBeNull();
	});

	it('a 503 is one failure line, the report stays', async () => {
		const report = withReport();
		const { explainer } = fake(error(503));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-failed'))
			.toHaveTextContent('No explanation could be verified this time; you were not charged.');
		expect(report.isConnected).toBe(true);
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

	it('nothing to add, asked for: one quiet line (not charged)', async () => {
		const { explainer } = fake(done([], true));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-nothing'))
			.toHaveTextContent('The card already says it all; there is nothing to add (not charged)');
	});

	it('nothing to add, asked for, in Chinese', async () => {
		i18n.apply('zh');
		const { explainer } = fake(done([], true));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-nothing'))
			.toHaveTextContent('这笔请求卡片已说全，没有可补充的解释（未扣费）');
	});

	it('nothing to add, run by itself: no block at all', async () => {
		const { explainer } = fake(done([], false));
		render(AiBlock, { report: REPORT, explainer, reveal: async () => true });
		await new Promise((r) => setTimeout(r, 50));
		await expect.element(page.getByTestId('ai-block')).not.toBeInTheDocument();
		await expect.element(page.getByTestId('ai-nothing')).not.toBeInTheDocument();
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

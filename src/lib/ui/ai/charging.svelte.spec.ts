/**
 * Every sentence the AI block says about charging, rendered in zh and en: the
 * button says what a request costs ("· 1 点" / "· 1 point"); a 402 says which it
 * is, no points left (buy a pack) or no active plan (subscribe; frozen points
 * come back), each with its one offer; a request already counted today says so.
 */
import { page } from 'vitest/browser';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import AiBlock from '../result/AiBlock.svelte';
import { briefOf } from './brief.ts';
import { i18n } from '../i18n/index.svelte.ts';
import type { Explainer, Phase } from './explainer.svelte.ts';
import type { Report } from '#lib/core/inspect.ts';

const CONFIG = {
	billing: 'sandbox',
	sub3: { site: 's', product: 'p', loginUrl: 'l' },
	ai: { enabled: true, provider: 'p', writer: 'w', verifier: 'v' },
	prices: { perRequest: 1 }
};
const REPORT = { simulation: { status: 'Done' } } as unknown as Report;

function fake(phase: Phase, over: Record<string, unknown> = {}) {
	const explainer = {
		phase,
		get brief() {
			return phase.kind === 'done' ? briefOf(phase.result.explanation) : null;
		},
		config: CONFIG,
		unavailable: false,
		needsSignIn: false,
		note: { kind: 'cost', points: 1 },
		shortfall: null,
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
		again: vi.fn(),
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
		...over
	};
	return explainer as unknown as Explainer;
}

const payment = (reason: 'no_points' | 'no_plan', frozen = 0): Phase => ({
	kind: 'error',
	error: {
		ok: false,
		status: 402,
		code: 'payment_required',
		said: null,
		body: { reason, frozen }
	}
});

beforeEach(() => i18n.apply('en'));

describe('charging words in the AI block', () => {
	it('the button says what it costs', async () => {
		i18n.apply('zh');
		await render(AiBlock, {
			report: REPORT,
			explainer: fake({ kind: 'idle' }),
			reveal: async () => true
		});
		await expect.element(page.getByTestId('explain')).toHaveTextContent(/· 1 点$/);
	});

	it('the button says it in English too', async () => {
		await render(AiBlock, {
			report: REPORT,
			explainer: fake({ kind: 'idle' }),
			reveal: async () => true
		});
		await expect.element(page.getByTestId('explain-cost')).toHaveTextContent('· 1 point');
	});

	it('no points left (a plan is active): buy a pack', async () => {
		i18n.apply('zh');
		await render(AiBlock, {
			report: REPORT,
			explainer: fake(payment('no_points'), {
				shortfall: { reason: 'no_points', frozen: 0 },
				offer: { title: '100 点', price: '2.00', url: 'u', kind: 'pack' }
			}),
			reveal: async () => true
		});
		await expect
			.element(page.getByTestId('ai-shortfall'))
			.toHaveTextContent('点数用完了。买一个点数包，或等套餐进入下一期。');
		await expect.element(page.getByRole('button', { name: '购买点数包 · $2.00' })).toBeVisible();
	});

	it('no active plan, points frozen: subscribe, and they come back', async () => {
		i18n.apply('zh');
		await render(AiBlock, {
			report: REPORT,
			explainer: fake(payment('no_plan', 40), {
				shortfall: { reason: 'no_plan', frozen: 40 },
				offer: { title: 'Pro', price: '9.00', url: 'u', kind: 'plan' }
			}),
			reveal: async () => true
		});
		await expect
			.element(page.getByTestId('ai-shortfall'))
			.toHaveTextContent(
				'没有有效的套餐：点数要在套餐有效时使用，请先订阅套餐。你的 40 点到时恢复可用。'
			);
		await expect.element(page.getByRole('button', { name: '订阅 · 每月 $9.00' })).toBeVisible();
	});

	it('the two shortfalls in English', async () => {
		const first = await render(AiBlock, {
			report: REPORT,
			explainer: fake(payment('no_points'), { shortfall: { reason: 'no_points', frozen: 0 } }),
			reveal: async () => true
		});
		await expect
			.element(page.getByTestId('ai-shortfall'))
			.toHaveTextContent('No points left. Buy a point pack, or wait for your plan’s next cycle.');
		await first.unmount();
		await render(AiBlock, {
			report: REPORT,
			explainer: fake(payment('no_plan', 1), { shortfall: { reason: 'no_plan', frozen: 1 } }),
			reveal: async () => true
		});
		await expect
			.element(page.getByTestId('ai-shortfall'))
			.toHaveTextContent(
				'No active plan: points are used with a plan, so subscribe first. Your 1 point becomes usable again then.'
			);
	});

	it('a request already counted today says so, and costs nothing', async () => {
		i18n.apply('zh');
		const phase: Phase = {
			kind: 'done',
			result: {
				explanation: {
					locale: 'zh',
					lines: [],
					// The explanation is its sentence (round 4): the charge sits in its small line.
					plain: { text: '你把 1 ETH 转给 0x1111…1111。', basis: 'Inference' }
				} as never,
				evidence: [{ id: 'E1', label: 'x', section: 'y' }] as never,
				charged: { kind: 'free', points: 0, reason: 'already_counted', left: 12 }
			}
		};
		await render(AiBlock, { report: REPORT, explainer: fake(phase), reveal: async () => true });
		await expect
			.element(page.getByTestId('ai-counted'))
			.toHaveTextContent('这笔请求在过去 24 小时内已经计过点，这次不扣点。');
	});
});

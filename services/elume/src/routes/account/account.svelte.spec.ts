/**
 * The account page's plan card, rendered in zh and en: one balance ("剩余 N 点" /
 * "N points left"), the plan points that expire said apart only when pack points
 * sit beside them, frozen pack points as one small line, the one-sentence rule,
 * and no conversion table (no two counters, no 2 / 3 / 1,000). A pack card
 * without a plan is shown disabled, saying why; with a plan it can be bought.
 */
import { page } from 'vitest/browser';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { render } from 'vitest-browser-svelte';
import Page from './+page.svelte';
import { i18n } from '#lib/ui/i18n/index.svelte.ts';
import type { Account, Config } from '#lib/account/types.ts';

const ADDRESS = `0x${'ab'.repeat(20)}`;
const ENDS = Math.floor(Date.UTC(2026, 11, 20) / 1000);

const config = (): Config => ({
	billing: 'sandbox',
	sub3: {
		site: 'https://sub3.dev/sandbox',
		product: 'elume/app',
		loginUrl: 'https://sub3.dev/sandbox/login',
		audience: location.origin,
		requestOrigin: location.origin,
		originMismatch: false
	},
	ai: { enabled: true, provider: 'openrouter', writer: 'w', verifier: 'v' },
	prices: {
		unit: 'point',
		perRequest: 1,
		planPoints: 300,
		sameRequestHours: 24,
		usd: { pack: '0.02', plan: '0.03' },
		pack: { item: 'credits', price: '2.00', points: '100' },
		subscription: { item: 'pro', price: '9.00', period: 'month', points: 300 }
	}
});

const plan = { item: 'pro', title: 'Pro', price: '9.00', level: 1, url: 'https://sub3.test/c?pro' };
const pack = (member: boolean) => ({
	item: 'credits',
	title: '100 credits',
	price: '2.00',
	points: '100',
	needsPlan: !member,
	url: member ? 'https://sub3.test/c?credits' : null,
	x402: null
});

const MEMBER: Account = {
	address: ADDRESS,
	membership: { active: true, tier: 'pro', level: 1, end: ENDS },
	points: {
		left: 280,
		plan: { left: 180, used: 120, quota: 300, ends: ENDS },
		pack: 100,
		frozen: 0
	},
	purchase: { subscribe: [plan], packs: [pack(true)] },
	billing: 'sandbox',
	pending: false
};
const LAPSED: Account = {
	address: ADDRESS,
	membership: null,
	points: { left: 0, plan: null, pack: 40, frozen: 40 },
	purchase: { subscribe: [plan], packs: [pack(false)] },
	billing: 'sandbox',
	pending: false
};

let current: Account = MEMBER;

beforeAll(() => {
	localStorage.setItem(
		'elume.sub3.session',
		JSON.stringify({ address: ADDRESS, token: 't', expiresAt: Date.now() + 3_600_000 })
	);
	vi.stubGlobal(
		'fetch',
		vi.fn(async (input: RequestInfo | URL) => {
			const url = String(input instanceof Request ? input.url : input);
			if (url.includes('/api/v1/config')) return Response.json(config());
			if (url.includes('/api/v1/account')) return Response.json(current);
			return new Response('{}', { status: 404 });
		})
	);
});
afterAll(() => {
	vi.unstubAllGlobals();
	localStorage.removeItem('elume.sub3.session');
});

/** The plan card's text, once the account has loaded. */
async function planCard(account: Account, locale: 'zh' | 'en') {
	current = account;
	i18n.set(locale, false);
	const screen = await render(Page);
	await expect.element(page.getByTestId('balance')).toBeVisible();
	const card = document.querySelector('[aria-labelledby="plan"]') as HTMLElement;
	return { screen, text: card.textContent ?? '' };
}

/** Nothing of the old conversion table: two counters, 2 / 3 per action, 1,000 runs. */
const LEFTOVERS =
	/消耗|两者|次数|服务器检查|1,000|1000|\/ 300|of 300|both together|Server inspections|Explanations this cycle|allowance|credits/i;

describe('the account page: one unit, one rule', () => {
	it('zh: one balance, the expiring plan points apart, the rule; no conversion', async () => {
		const { screen, text } = await planCard(MEMBER, 'zh');
		await expect.element(page.getByTestId('balance')).toHaveTextContent('剩余 280 点');
		await expect
			.element(page.getByTestId('balance-plan'))
			.toHaveTextContent(/^其中 180 点是本期套餐点数，.+到期。$/);
		await expect
			.element(page.getByTestId('rule'))
			.toHaveTextContent(
				'在浏览器里检查不花点数。让 AI 解释一笔请求花 1 点，通过 API 检查一笔请求也是 1 点。同一笔请求一天内再看，给的是上次的结果，不再扣点；要重新算一遍，再花 1 点。失败不扣点。'
			);
		expect(text).not.toMatch(LEFTOVERS);
		expect(
			document.querySelectorAll('.meter, progress, [role="progressbar"]').length
		).toBeLessThanOrEqual(1);
		// No English product prose on the zh page ("Pro" is a name).
		expect(text.replace(/\bPro\b/g, '')).not.toMatch(/[A-Za-z]{4,}/);
		// The pack works with a plan.
		await expect.element(page.getByTestId('pack').getByRole('button')).toBeEnabled();
		expect(document.querySelector('[data-testid="pack"] h3')?.textContent?.trim()).toBe('100 点');
		await screen.unmount();
	});

	it('the "explain automatically" setting lives here (moved out of the AI block); it is remembered', async () => {
		localStorage.removeItem('elume.ai.auto');
		const { screen } = await planCard(MEMBER, 'zh');
		const box = page.getByTestId('auto-explain');
		await expect.element(box).toHaveTextContent('打开报告时自动让 AI 解释（每笔请求 1 点）');
		// Unanswered counts as on (the AI block runs by itself with a notice beside it).
		await expect.element(box.getByRole('checkbox')).toBeChecked();
		await box.getByRole('checkbox').click();
		expect(localStorage.getItem('elume.ai.auto')).toBe('0');
		await screen.unmount();
		localStorage.removeItem('elume.ai.auto');
	});

	it('en: the same, natively', async () => {
		const { screen, text } = await planCard(MEMBER, 'en');
		await expect.element(page.getByTestId('balance')).toHaveTextContent('280 points left');
		await expect
			.element(page.getByTestId('balance-plan'))
			.toHaveTextContent(/^180 of them are this cycle’s plan points, expiring .+\.$/);
		await expect
			.element(page.getByTestId('rule'))
			.toHaveTextContent(
				'Inspecting in your browser uses no points. An AI explanation of a request uses 1 point, and so does inspecting a request through the API. Looking at the same request again within a day gives you the last result and uses no point; working it out again uses 1 more point. Nothing is used when it fails.'
			);
		expect(text).not.toMatch(LEFTOVERS);
		expect(text).not.toMatch(/[一-鿿]/);
		expect(document.querySelector('[data-testid="pack"] h3')?.textContent?.trim()).toBe(
			'100 points'
		);
		await screen.unmount();
	});

	it('only one kind of points: the balance alone, no split line', async () => {
		const only: Account = {
			...MEMBER,
			points: {
				left: 300,
				plan: { left: 300, used: 0, quota: 300, ends: ENDS },
				pack: 0,
				frozen: 0
			}
		};
		const { screen } = await planCard(only, 'zh');
		await expect.element(page.getByTestId('balance')).toHaveTextContent('剩余 300 点');
		expect(document.querySelector('[data-testid="balance-plan"]')).toBeNull();
		await screen.unmount();
	});

	it('zh without a plan: frozen pack points on their own line, the pack card disabled and why', async () => {
		const { screen } = await planCard(LAPSED, 'zh');
		await expect.element(page.getByTestId('balance')).toHaveTextContent('剩余 0 点');
		await expect
			.element(page.getByTestId('balance-frozen'))
			.toHaveTextContent('另有 40 点，订阅套餐后可用。');
		await expect
			.element(page.getByTestId('pack-needs-plan'))
			.toHaveTextContent('点数包是给套餐用户加点用的：先订阅套餐。');
		await expect.element(page.getByTestId('pack').getByRole('button')).toBeDisabled();
		// The plan is the way forward.
		await expect.element(page.getByRole('button', { name: '订阅' })).toBeEnabled();
		await screen.unmount();
	});

	it('en without a plan: the same', async () => {
		const { screen } = await planCard(LAPSED, 'en');
		await expect
			.element(page.getByTestId('balance-frozen'))
			.toHaveTextContent('40 more points become usable with a plan.');
		await expect
			.element(page.getByTestId('pack-needs-plan'))
			.toHaveTextContent('Point packs top up a plan: subscribe first.');
		await expect.element(page.getByTestId('pack').getByRole('button')).toBeDisabled();
		await screen.unmount();
	});
});

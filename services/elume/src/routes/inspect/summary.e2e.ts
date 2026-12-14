// End to end: the first screen after Inspect (Contract 6: one page, no modes).
// The overview answers three fixed questions with an evidence grade each,
// declines the fourth, draws the picture and keeps the AI apart; the five
// layers open in place; step ⑤'s "Raw data" holds the raw request, and for
// typed data its message expanded: nothing else.
import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inspect, json, network, requestBox } from './e2e-helpers.ts';
import { HOSTS } from '../../lib/hosts.ts';

const ALICE = '0x1111111111111111111111111111111111111111';
const SPENDER = '0x2222222222222222222222222222222222222222';
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const fixtures = 'rust/crates/elume-core/src/inspect/fixtures/signatures';

const approve = {
	method: 'eth_sendTransaction',
	params: [
		{
			from: ALICE,
			to: USDC,
			data: `0x095ea7b3${SPENDER.slice(2).padStart(64, '0')}${'f'.repeat(64)}`,
			chainId: '0x1'
		}
	]
};

/** sub3's sandbox with the AI on, signed out (fixed here: no test reads the server's own). */
const SANDBOX = {
	billing: 'sandbox',
	sub3: { site: 'elume', product: 'elume', loginUrl: 'https://sub3.dev/login' },
	ai: { enabled: true, provider: 'OpenRouter', writer: 'vendor/w', verifier: 'vendor/v' },
	prices: { unit: 'point', perRequest: 1, planPoints: 300, sameRequestHours: 24 },
	hosts: HOSTS
};

/** `mode` is gone; 'pro' (the old name for the tools) opens the raw row after a result. */
async function open(page: Page, mode: 'simple' | 'pro' | null) {
	await network(page, { '/api/v1/config': (route) => json(route, SANDBOX) });
	await page.addInitScript(() => {
		sessionStorage.setItem('elume.view', 'summary');
		localStorage.removeItem('elume.mode');
	});
	await page.goto('/inspect');
	return mode === 'pro';
}

/** Opens step ⑤'s "Raw data" (the request as pasted). */
async function raw(page: Page) {
	// Step ⑤, "Check with your wallet", holds the raw data.
	const step = page.getByTestId('layer-compare');
	await expect(step).toBeVisible();
	if ((await step.getAttribute('aria-expanded')) === 'false') await step.click();
	const row = page.getByTestId('raw-row');
	await expect(row).toBeVisible();
	if (!(await row.evaluate((d) => (d as HTMLDetailsElement).open)))
		await row.locator('summary').first().click();
}

test.describe('The card and the steps', () => {
	test.beforeEach(async ({ page }) => open(page, null));

	test('a title word and rows of things: what, with whom, later; no hex, no verdict', async ({
		page
	}) => {
		await inspect(page, approve);
		const card = page.getByTestId('simple');
		await expect(card).toBeVisible();
		await expect(page.getByTestId('mode-switch')).toHaveCount(0);
		await expect(card.locator('h2')).toHaveText('Approve');
		await expect(page.getByTestId('answer-what')).toContainText('Content');
		await expect(page.getByTestId('answer-what')).toContainText('unlimited');
		await expect(page.getByTestId('answer-party')).toContainText(
			`${SPENDER.slice(0, 6)}…${SPENDER.slice(-4)}`
		);
		await expect(page.getByTestId('answer-later')).toContainText('Later');
		// Every value carries its evidence mark (a shape, its word for a screen reader).
		await expect(page.getByTestId('answer-what').locator('.mark')).toHaveAttribute(
			'aria-label',
			/^(Fact|Simulation|Claim|Inference)$/
		);
		// Nothing longer than a short address; no verdict; no picture repeating the rows.
		expect(await card.innerText()).not.toMatch(/0x[0-9a-fA-F]{20,}/);
		await expect(page.getByText('Elume does not judge')).toHaveCount(0);
		await expect(page.getByTestId('flow')).toHaveCount(0);
		// The AI's block: one line and one button before sign-in; its label only over an explanation.
		const ai = page.getByTestId('ai-block');
		await expect(ai.getByTestId('ai-gate')).toBeVisible();
		await expect(ai.getByTestId('explain')).toHaveCount(1);
		await expect(ai.locator('.ai-label')).toHaveCount(0);
		// No legacy ticket on the page.
		await expect(page.getByTestId('summary')).toHaveCount(0);
	});

	test('a mark opens its step in place, in the URL; steps are numbered', async ({ page }) => {
		await inspect(page, approve);
		const mark = page.getByTestId('answer-what').locator('.mark');
		// The step its mark says: a claim's is step ③ (where the claims are), else its grade's.
		const shown = await mark.getAttribute('data-mark');
		const step = {
			fact: 'facts',
			simulation: 'simulation',
			claim: 'declarations',
			interpretation: 'interpretation'
		}[shown ?? 'fact']!;
		// A tap says what the grade means first (u24), then its step opens from the note.
		await mark.click();
		await expect(page.getByTestId('mark-note')).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(page.getByTestId('mark-note')).toHaveCount(0);
		await mark.click();
		await page.getByTestId('mark-step').click();
		await expect(page.getByTestId('mark-note')).toHaveCount(0);
		await expect(page.getByTestId(`layer-${step}`)).toHaveAttribute('aria-expanded', 'true');
		await expect(page).toHaveURL(new RegExp(`#.*${step}`));
		for (const [k, n] of [
			['facts', '①'],
			['simulation', '②'],
			['declarations', '③'],
			['interpretation', '④'],
			['compare', '⑤']
		])
			await expect(page.getByTestId(`layer-${k}`)).toContainText(n);
		// Several may be open.
		await page.getByTestId('layer-declarations').click();
		await expect(page.getByTestId(`layer-${step}`)).toHaveAttribute('aria-expanded', 'true');
	});

	test('what is not established is said inside its step, with its reason; no separate list', async ({
		page
	}) => {
		await inspect(page, JSON.parse(readFileSync(`${fixtures}/missing_field.json`, 'utf8')));
		await expect(page.getByTestId('layer-unknown')).toHaveCount(0);
		const facts = page.getByTestId('layer-facts');
		await facts.click();
		await expect(facts).toHaveAttribute('aria-expanded', 'true');
		await expect(
			page.locator('[data-layer="facts"] .subject', { hasText: 'Not determined' })
		).toBeVisible();
	});

	test('the raw request sits in step ⑤, under the card, which does not move', async ({ page }) => {
		await inspect(page, approve);
		const top = () =>
			page.getByTestId('simple').evaluate((e) => e.getBoundingClientRect().top + scrollY);
		const before = await top();
		await raw(page);
		const rawRequest = page.getByTestId('raw-request');
		expect(await top()).toBe(before);
		await expect(rawRequest).toContainText('"method": "eth_sendTransaction"');
		await expect(rawRequest).toContainText('0x095ea7b3');
	});

	test('?mode=pro is ignored: the same page', async ({ page }) => {
		await page.goto('/inspect?mode=pro');
		await inspect(page, approve);
		await expect(page.getByTestId('overview')).toBeVisible();
		await expect(page.getByTestId('summary')).toHaveCount(0);
	});
});

test.describe('Raw data', () => {
	test.beforeEach(async ({ page }) => open(page, 'pro'));

	test('step ⑤ says why it is there; its raw data is the request, nothing else', async ({
		page
	}) => {
		await inspect(page, approve);
		await raw(page);
		await expect(page.getByTestId('compare-lede')).toContainText(
			'A page can show Elume one request and the wallet another'
		);
		const row = page.getByTestId('raw-row');
		const rawRequest = row.getByTestId('raw-request');
		await expect(rawRequest).toContainText('"method": "eth_sendTransaction"');
		await expect(rawRequest.getByRole('button', { name: 'Copy request' })).toBeVisible();
		// No ticket, no details, no report, no typed data: a transaction is not typed data.
		await expect(page.getByTestId('summary')).toHaveCount(0);
		await expect(page.getByTestId('details-view')).toHaveCount(0);
		await expect(page.getByTestId('report')).toHaveCount(0);
		await expect(row.getByTestId('raw-typed')).toHaveCount(0);
		await expect(row).not.toContainText('not a safety check');
	});

	test('typed data: the request, then its message expanded, each with a copy button', async ({
		page
	}) => {
		await inspect(
			page,
			JSON.parse(readFileSync(`${fixtures}/eip2612_usdc_unlimited.json`, 'utf8'))
		);
		await raw(page);
		const row = page.getByTestId('raw-row');
		await expect(row.getByTestId('raw-request')).toContainText('"method": "eth_signTypedData_v4"');
		const typed = row.getByTestId('raw-typed');
		await expect(typed).toContainText('"primaryType": "Permit"');
		await expect(typed.getByRole('button', { name: 'Copy typed data' })).toBeVisible();
	});
});

test.describe('A request that names no network', () => {
	const bare = { from: ALICE, to: USDC, value: '0x0', data: approve.params[0].data };

	for (const mode of ['simple', 'pro'] as const) {
		test(`${mode}: a picker asks for one, and a choice runs it again`, async ({ page }) => {
			const tools = await open(page, mode);
			await page.evaluate(() => localStorage.removeItem('elume.chain.last'));
			await inspect(page, bare);
			if (tools) await raw(page);
			const picker = page.getByTestId('network-picker');
			await expect(picker).toBeVisible();
			await expect(picker).toContainText('This request names no network');
			// Never a guess: not simulated, not "nothing moves".
			await expect(page.getByTestId('answer-now')).toContainText(
				/not simulated: no network chosen/i
			);
			await expect(page.getByText('Nothing leaves your wallet')).toHaveCount(0);
			await picker.getByRole('button', { name: 'Ethereum' }).click();
			await expect(picker).toBeHidden();
			// One control: the card's network chip, tagged "chosen"; it reopens the picker.
			const chip = page.getByTestId('network-chosen');
			await expect(chip).toContainText('Ethereum');
			await expect(chip).toContainText('chosen');
			await expect(page.getByTestId('answer-now')).not.toContainText(/no network chosen/i);
			expect(await page.evaluate(() => localStorage.getItem('elume.chain.last'))).toBe('1');
		});
	}

	test('the last choice is offered, never applied by itself', async ({ page }) => {
		await open(page, 'simple');
		await page.evaluate(() => localStorage.setItem('elume.chain.last', '8453'));
		await inspect(page, bare);
		const picker = page.getByTestId('network-picker');
		await expect(picker).toContainText('Last used: Base');
		await expect(picker.getByRole('button', { name: 'Simulate on Base' })).toBeVisible();
		await expect(page.getByTestId('network-chosen')).toHaveCount(0);
	});

	test('a request with its own chain ID gets no picker', async ({ page }) => {
		await open(page, 'simple');
		await inspect(page, { ...bare, chainId: 1 });
		await expect(page.getByTestId('simple')).toBeVisible();
		await expect(page.getByTestId('network-picker')).toHaveCount(0);
		await expect(page.getByTestId('network-chosen')).toHaveCount(0);
	});
});

test('an input that is not a request says so, keeps the form, and offers an example', async ({
	page
}) => {
	await open(page, 'simple');
	await inspect(page, 'hello');
	const failure = page.getByTestId('failure');
	// Not JSON at all: said as such (a JSON object that is no request has its own title).
	await expect(failure).toContainText('This is not valid JSON');
	await expect(requestBox(page)).toBeVisible();
	await failure.getByTestId('failure-example').click();
	await expect(page.getByTestId('simple')).toBeVisible();
});

test('call data alone asks for the address it is sent to, then reads it', async ({ page }) => {
	await open(page, 'simple');
	await inspect(page, approve.params[0].data);
	const failure = page.getByTestId('failure');
	await expect(failure).toContainText('This is call data only');
	// What the call data already shows: its function number.
	await expect(failure).toContainText('0x095ea7b3');
	await page.getByTestId('calldata-to').fill(USDC);
	await failure.getByRole('button', { name: 'Read as a transaction' }).click();
	await expect(page.getByTestId('simple')).toBeVisible();
	await expect(page.getByTestId('network-picker')).toBeVisible();
});

test('Back from a result returns to the form, with the request still in it', async ({ page }) => {
	await open(page, null);
	await inspect(page, approve);
	await expect(page.getByTestId('simple')).toBeVisible();
	await page.goBack();
	await expect(page).toHaveURL(/\/inspect/);
	await expect(page.locator('#request')).toBeVisible();
	await expect(page.locator('#request')).toHaveValue(/0x095ea7b3/);
	// Forward again: the result.
	await page.goForward();
	await expect(page.locator('#request')).toBeHidden();
	await expect(page.getByTestId('simple')).toBeVisible();
});

test('closing the raw row, the URL no longer says #details', async ({ page }) => {
	await open(page, 'pro');
	await inspect(page, approve);
	await raw(page);
	await expect(page).toHaveURL(/#.*details/);
	await page.getByTestId('raw-row').locator('summary').first().click();
	await expect(page.getByTestId('simple')).toBeVisible();
	await expect(page).not.toHaveURL(/details/);
});

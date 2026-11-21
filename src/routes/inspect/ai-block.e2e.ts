// End to end: the AI block never takes the report down. On the Lido submit
// request (blind test r28: the page was replaced by "500 Internal Error" when
// the explanation came back with a cite twice in a sentence, and on a 503),
// the report stays with the AI block's own one line; a `nothing_to_add` the
// visitor asked for is said quietly; a 429 counts down and offers to try again.
import { expect, test, type Page, type Route } from '@playwright/test';
import { inspect, json, network } from './e2e-helpers.ts';
import { HOSTS } from '../../lib/hosts.ts';

const LIDO_SUBMIT = {
	method: 'eth_sendTransaction',
	params: [
		{
			from: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045',
			to: '0xae7ab96520DE3A18E5e111B5EaAb095312D7fE84',
			value: '0xde0b6b3a7640000',
			data: '0xa1903eab0000000000000000000000007a3b1c9d2e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b',
			chainId: '0x1'
		}
	]
};

/** Billing off (a local server): no sign-in, the explain button runs at once. */
const CONFIG = {
	billing: 'off',
	sub3: null,
	ai: { enabled: true, provider: 'OpenRouter', writer: 'vendor/w', verifier: 'vendor/v' },
	prices: { inspect: 0, explain: 0, inspectExplain: 0 },
	hosts: HOSTS
};
const ACCOUNT = {
	address: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
	membership: null,
	allowance: null,
	credits: 0,
	purchase: { subscribe: [], packs: [] },
	billing: 'off'
};

async function open(page: Page, explain: (route: Route) => Promise<void>) {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await network(page, {
		'/api/v1/config': (route) => json(route, CONFIG),
		'/api/v1/account': (route) => json(route, ACCOUNT),
		'/api/v1/explain': explain
	});
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'en'));
	await page.goto('/inspect?lang=en');
	await inspect(page, LIDO_SUBMIT);
	// The report is on screen before the AI is asked anything.
	await expect(page.getByTestId('simple')).toBeVisible({ timeout: 60_000 });
	await page.getByTestId('explain').click();
	return errors;
}

/** The report is still the page: its card, and no error page in its place. */
async function reportStays(page: Page) {
	await expect(page.getByTestId('simple')).toBeVisible();
	await expect(page.getByText('Internal Error')).toHaveCount(0);
}

test.describe('The AI block', () => {
	test.setTimeout(90_000);

	test('an answer citing an item twice in a sentence renders; the report stays', async ({
		page
	}) => {
		const errors = await open(page, (route) =>
			json(route, {
				explanation: {
					locale: 'en',
					lines: [
						{ text: 'You send 1 ETH to Lido to stake it.', cites: ['E1', 'E1'], basis: 'Rpc' },
						{ text: 'You send 1 ETH to Lido to stake it.', cites: ['E1', 'E2', 'E1'] }
					]
				},
				evidence: [
					{ id: 'E1', label: 'Lido: submit', section: 'Effects', basis: 'Rpc' },
					{ id: 'E2', label: 'value 1 ETH', section: 'Effects', basis: 'Rpc' }
				],
				charged: null
			})
		);
		const block = page.getByTestId('ai-block');
		await expect(block).toContainText('You send 1 ETH to Lido to stake it.');
		await expect(block.locator('.cite-chip')).toHaveCount(3);
		await expect(page.getByTestId('ai-broken')).toHaveCount(0);
		await reportStays(page);
		expect(errors.filter((e) => /each_key_duplicate/.test(e))).toEqual([]);
	});

	test('a 503 is one line in the block; the report stays', async ({ page }) => {
		await open(page, (route) =>
			json(route, { code: 'upstream', error: 'The model did not answer.' }, 503)
		);
		await expect(page.getByTestId('ai-failed')).toHaveText(
			/No explanation could be verified this time; you were not charged\./
		);
		await reportStays(page);
	});

	test('nothing to add, asked for: one quiet line (not charged)', async ({ page }) => {
		await open(page, (route) =>
			json(route, {
				explanation: { locale: 'en', lines: [], outcome: 'nothing_to_add' },
				evidence: [],
				charged: null
			})
		);
		await expect(page.getByTestId('ai-nothing')).toHaveText(
			'The card already says it all; there is nothing to add (not charged)'
		);
		await reportStays(page);
	});

	test('a 429 counts down from Retry-After and then offers to try again', async ({ page }) => {
		let calls = 0;
		await open(page, (route) => {
			calls += 1;
			return route.fulfill({
				status: 429,
				contentType: 'application/json',
				headers: { 'retry-after': '2' },
				body: JSON.stringify({ code: 'rate_limited', error: 'Too many requests', retryAfter: 2 })
			});
		});
		await expect(page.getByTestId('ai-too-many')).toContainText(/Try again in [12] s/);
		await expect(page.getByTestId('ai-retry')).toBeDisabled();
		await expect(page.getByTestId('ai-retry')).toBeEnabled({ timeout: 5_000 });
		await page.getByTestId('ai-retry').click();
		await expect.poll(() => calls).toBe(2);
		await reportStays(page);
	});
});

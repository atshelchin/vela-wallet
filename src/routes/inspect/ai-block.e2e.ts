// End to end: the AI block never takes the report down, and never vanishes. Its default view is
// one sentence, one small line, "Basis" and a quiet "Explain again" (round 4): no source lines,
// no numbered chips, no model or language selector. On a 503 the report stays with the block's
// own one line; the AI service's region refusal says so; nothing to add is said and stays; a 429
// counts down and offers to try again. A sign-in is not run by itself (only a sentence could
// come): the button stays, and asked, the sentence comes; the first automatic run is not held
// back, a notice beside its result offering "ask me each time".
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
	prices: { unit: 'point', perRequest: 1, planPoints: 300, sameRequestHours: 24 },
	hosts: HOSTS
};
const ACCOUNT = {
	address: '0xd8da6bf26964af9d7eed9e03e53415d37aa96045',
	membership: null,
	points: null,
	purchase: { subscribe: [], packs: [] },
	billing: 'off'
};

const SIWE = {
	method: 'personal_sign',
	params: [
		'0x6170702e6578616d706c652e6f72672077616e747320796f7520746f207369676e20696e207769746820796f757220457468657265756d206163636f756e743a0a3078373262323965373566463334373531633963356535306530303930654632303635423236373545320a0a5369676e20696e20746f204578616d706c652e0a0a5552493a2068747470733a2f2f6170702e6578616d706c652e6f72670a56657273696f6e3a20310a436861696e2049443a20310a4e6f6e63653a2033323839313735360a4973737565642041743a20323032362d31312d32305431303a30303a30305a',
		'0x72b29e75ff34751c9c5e50e0090ef2065b2675e2'
	]
};

/** The page with the AI's endpoints served; `auto`: the kept "explain automatically" setting. */
async function load(
	page: Page,
	explain: (route: Route) => Promise<void>,
	request: unknown = LIDO_SUBMIT,
	auto: '0' | '1' | null = '0'
) {
	const errors: string[] = [];
	page.on('pageerror', (e) => errors.push(e.message));
	await network(page, {
		'/api/v1/config': (route) => json(route, CONFIG),
		'/api/v1/account': (route) => json(route, ACCOUNT),
		'/api/v1/explain': explain
	});
	await page.addInitScript((auto) => {
		localStorage.setItem('elume.lang', 'en');
		if (auto) localStorage.setItem('elume.ai.auto', auto);
	}, auto);
	await page.goto('/inspect?lang=en');
	await inspect(page, request);
	// The report is on screen before the AI is asked anything.
	await expect(page.getByTestId('simple')).toBeVisible({ timeout: 60_000 });
	return errors;
}

/** "Ask me each time" set: the button asks for it. */
async function open(page: Page, explain: (route: Route) => Promise<void>) {
	const errors = await load(page, explain);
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

	test('the explanation is one sentence, one small line, "Basis" and "Explain again"; the report stays', async ({
		page
	}) => {
		const errors = await open(page, (route) =>
			json(route, {
				explanation: {
					locale: 'en',
					lines: [
						{
							text: 'The source shows it mints shares to your own account for the ETH sent.',
							cites: ['E1', 'E1'],
							basis: 'Inference',
							source: 'Lido at 0xae7ab96520de3a18e5e111b5eaab095312d7fe84'
						}
					],
					model: 'anthropic/claude-haiku-5.5',
					plain: {
						text: 'You deposit 1 ETH with Lido and get ≈0.999999 stETH.',
						basis: 'Inference',
						support: [
							{ kind: 'card', cites: ['E1'], answer: 'what' },
							{ kind: 'source', cites: ['E1', 'E2'], line: 0 }
						]
					}
				},
				evidence: [
					{ id: 'E1', label: 'Lido: submit', section: 'Effects', basis: 'Rpc' },
					{ id: 'E2', label: 'value 1 ETH', section: 'Effects', basis: 'Rpc' }
				],
				charged: null
			})
		);
		const block = page.getByTestId('ai-block');
		await expect(page.getByTestId('ai-plain')).toHaveText(
			'You deposit 1 ETH with Lido and get ≈0.999999 stETH.'
		);
		await expect(page.getByTestId('ai-small')).toContainText('AI-written; it can be wrong.');
		await expect(page.getByTestId('ai-basis-toggle')).toHaveText('Basis');
		await expect(page.getByTestId('ai-again')).toContainText('Explain again');
		// Nothing else by default: no source line, no numbered chip, no model, no selector.
		await expect(block).not.toContainText('mints shares');
		await expect(block.locator('.cite-chip')).toHaveCount(0);
		await expect(block.locator('select')).toHaveCount(0);
		await expect(block).not.toContainText(/haiku/i);
		// "Basis": each row names its source; the source row shows its reading.
		await page.getByTestId('ai-basis-toggle').click();
		await expect(page.getByTestId('ai-basis-row')).toHaveCount(2);
		// A card row says the card's own answer, as the card words it.
		await expect(page.getByTestId('ai-basis-row').first()).toContainText(/^Card: /);
		await expect(page.getByTestId('ai-basis-row').nth(1)).toContainText('Source code');
		await expect(page.getByTestId('ai-basis')).toContainText('mints shares');
		await page.getByTestId('ai-basis-row').first().click();
		await expect(page.getByTestId('ai-broken')).toHaveCount(0);
		await reportStays(page);
		expect(errors.filter((e) => /each_key_duplicate/.test(e))).toEqual([]);
	});

	test('a 503 is one line in the block; the report stays', async ({ page }) => {
		await open(page, (route) =>
			json(route, { code: 'upstream', error: 'The model did not answer.' }, 503)
		);
		await expect(page.getByTestId('ai-failed')).toHaveText(
			/The AI service did not answer this time, so there is no explanation\. No point used\./
		);
		await reportStays(page);
	});

	test('the AI service refusing for its region says so, with a retry', async ({ page }) => {
		let calls = 0;
		await open(page, (route) => {
			calls += 1;
			return json(
				route,
				{ code: 'upstream', reason: 'provider_refused_region', error: 'refused' },
				503
			);
		});
		await expect(page.getByTestId('ai-failed')).toContainText(
			'The AI service refused the request for now, so there is no explanation. No point used.'
		);
		await page.getByTestId('ai-failed').getByRole('button', { name: 'Try again' }).click();
		await expect.poll(() => calls).toBe(2);
		await reportStays(page);
	});

	test('nothing to add: one quiet line that stays (no point used)', async ({ page }) => {
		await open(page, (route) =>
			json(route, {
				explanation: {
					locale: 'en',
					lines: [],
					skipped: 'the core marks the overview complete',
					skipKind: 'said'
				},
				evidence: [],
				charged: { kind: 'free', points: 0, reason: 'nothing_to_add', left: null }
			})
		);
		await expect(page.getByTestId('ai-nothing')).toHaveText(
			'The card and the steps already say it all; there is nothing for the AI to add here. No point used.'
		);
		await page.waitForTimeout(500);
		await expect(page.getByTestId('ai-nothing')).toBeVisible();
		await reportStays(page);
	});

	test('a sign-in: not run by itself (only a sentence could come); asked, the sentence comes', async ({
		page
	}) => {
		let calls = 0;
		await load(
			page,
			(route) => {
				calls += 1;
				return json(route, {
					explanation: {
						locale: 'en',
						lines: [],
						skipped: 'no topic: a sign-in has no contract code to read',
						skipKind: 'no_code',
						plain: {
							text: 'You sign in to app.example.org with this account; it is only a signed message, nothing goes on chain.',
							basis: 'Inference'
						}
					},
					evidence: [],
					charged: null
				});
			},
			SIWE,
			'1'
		);
		await expect(page.getByTestId('explain')).toBeVisible();
		await page.waitForTimeout(500);
		expect(calls).toBe(0);
		await page.getByTestId('explain').click();
		await expect(page.getByTestId('ai-plain')).toContainText('You sign in to app.example.org');
		await expect(page.getByTestId('ai-nothing')).toHaveCount(0);
		expect(calls).toBe(1);
	});

	test('the first automatic run is not held back; the notice beside it offers "ask me each time"', async ({
		page
	}) => {
		let calls = 0;
		await load(
			page,
			(route) => {
				calls += 1;
				return json(route, {
					explanation: {
						locale: 'en',
						lines: [],
						plain: {
							text: 'You deposit 1 ETH with Lido and get ≈0.999999 stETH.',
							basis: 'Inference'
						}
					},
					evidence: [{ id: 'E1', label: 'Lido: submit', section: 'Effects', basis: 'Rpc' }],
					charged: null
				});
			},
			LIDO_SUBMIT,
			null
		);
		await expect(page.getByTestId('ai-block')).toContainText(
			'You deposit 1 ETH with Lido and get ≈0.999999 stETH.'
		);
		await expect(page.getByTestId('ai-auto-notice')).toContainText('Explained automatically');
		expect(calls).toBe(1);
		await page.getByTestId('ai-ask-each-time').click();
		await expect(page.getByTestId('ai-auto-notice')).toHaveCount(0);
		await expect(page.getByTestId('ai-block')).toContainText(
			'You deposit 1 ETH with Lido and get ≈0.999999 stETH.'
		);
		expect(await page.evaluate(() => localStorage.getItem('elume.ai.auto'))).toBe('0');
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

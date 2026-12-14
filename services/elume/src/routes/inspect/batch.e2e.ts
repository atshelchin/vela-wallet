// End to end: a batch of calls (EIP-5792 `wallet_sendCalls`) pasted as its params alone, the
// way a dApp built on viem logs them: read as a batch (never "not recognised"), its calls listed
// on the card in order, each worded in the page's language.
import { expect, test } from '@playwright/test';
import { inspect, network } from './e2e-helpers.ts';

const ALICE = '0x1111111111111111111111111111111111111111';
const SPENDER = '0x2222222222222222222222222222222222222222';
const USDC = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';

/** Approve 1 USDC to a spender, then call it: viem's params, keys in its order. */
const BATCH = [
	{
		atomicRequired: true,
		calls: [
			{
				data: `0x095ea7b3${SPENDER.slice(2).padStart(64, '0')}${'f4240'.padStart(64, '0')}`,
				to: USDC
			},
			{ data: '0x12345678', to: SPENDER }
		],
		chainId: '0x1',
		from: ALICE,
		version: '2.0.0'
	}
];

for (const [lang, words] of [
	['zh', { kind: '一批调用', title: '依次执行 2 个调用', call: '调用', not: '认不出' }],
	[
		'en',
		{
			kind: 'A batch of calls',
			title: '2 calls, in this order',
			call: 'Call',
			not: 'does not recognise'
		}
	]
] as const)
	test(`a batch pasted without its method lists its calls in order (${lang})`, async ({ page }) => {
		await network(page);
		await page.addInitScript(() => sessionStorage.setItem('elume.view', 'summary'));
		await page.goto(`/inspect?lang=${lang}`);
		await inspect(page, BATCH);
		await expect(page.getByTestId('failure')).toHaveCount(0);
		const card = page.getByTestId('simple');
		await expect(card.locator('h2.title')).toHaveText(words.title);
		const calls = card.getByTestId('answer-call');
		await expect(calls).toHaveCount(2);
		await expect(calls.nth(0).locator('dt')).toHaveText(`${words.call} 1`);
		await expect(calls.nth(1).locator('dt')).toHaveText(`${words.call} 2`);
		await expect(page.getByText(words.kind, { exact: false }).first()).toBeVisible();
		await expect(page.locator('body')).not.toContainText(words.not);
	});

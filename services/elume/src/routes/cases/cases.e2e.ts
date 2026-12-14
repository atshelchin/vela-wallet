// The showcase: the index lists every recorded case, and a case renders its
// panes (the raw request, Elume's reading, what happened) from its recorded
// report, with no request leaving the page beyond the site's own files.
import { expect, test, type Page } from '@playwright/test';

/** Records every request; aborts any that is not to the site itself or to /api. */
async function offline(page: Page) {
	const outside: string[] = [];
	const api: string[] = [];
	await page.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		if (!local) {
			outside.push(url.href);
			return route.abort('blockedbyclient');
		}
		if (url.pathname.startsWith('/api/')) {
			api.push(url.pathname);
			return route.abort('blockedbyclient');
		}
		return route.fallback();
	});
	return { outside, api };
}

test('the index shows everyday operations first, incidents on the second tab', async ({ page }) => {
	await page.goto('/cases');
	const cards = page.getByTestId('case-card');
	await expect(cards).toHaveCount(14);
	await expect(page.locator('a[href$="/cases/siwe"]').getByTestId('card-example')).toBeVisible();
	await expect(async () => {
		await page.getByRole('tab', { name: 'Incidents' }).click();
		await expect(cards).toHaveCount(8, { timeout: 500 });
	}).toPass({ timeout: 15_000 });
	await expect(page).toHaveURL(/shelf=incident/);
	// Numbers on cards come from the recorded gist.
	await expect(page.locator('a[href$="/cases/eip7702-batch-approve-2025"]')).toContainText(
		'10 unlimited approvals at once'
	);
	await page.getByRole('tab', { name: 'Everyday' }).click();
	await expect(cards).toHaveCount(14);
});

test('an incident opens on what happened and Elume’s reading, offline', async ({ page }) => {
	const seen = await offline(page);
	await page.goto('/cases/bybit-2025');

	// What happened, from the fixture; its sources one tap away.
	const facts = page.getByTestId('incident-facts');
	await expect(facts).toContainText('February 21, 2025');
	await expect(facts).toContainText('about $1.4-1.5 billion');
	await expect(facts.getByRole('link', { name: 'blocksec.com' })).toBeHidden();

	// Elume's reading, from the recording.
	await expect(page.getByTestId('elume-reading').getByTestId('result')).toBeVisible();

	// One raw disclosure, in the reading's own step ⑤: in it, the request as signed.
	await expect(page.getByTestId('raw-more')).toHaveCount(0);
	const raw = page.getByTestId('raw-request');
	await expect(raw).toBeHidden();
	await expect(async () => {
		const step = page.getByTestId('layer-compare');
		if ((await step.getAttribute('aria-expanded', { timeout: 500 })) === 'false')
			await step.click({ timeout: 500 });
		const row = page.getByTestId('raw-row');
		if ((await row.getAttribute('open', { timeout: 500 })) === null)
			await row.locator('summary').first().click({ timeout: 500 });
		await expect(raw).toBeVisible({ timeout: 500 });
	}).toPass({ timeout: 15_000 });
	await expect(raw).toContainText('"method": "eth_signTypedData_v4"');

	// This recording, after the reading: where, run it live, send to another device.
	const recording = page.getByTestId('recording');
	await expect(recording.getByTestId('recorded-state')).toHaveText(
		'February 21, 2025 · state just before this transaction (number 117 in block 21,895,238)'
	);
	await expect(recording.getByRole('link', { name: /Run it live/ })).toHaveAttribute(
		'href',
		/\/inspect#r=/
	);
	await expect(recording.getByTestId('show-lumen')).toBeVisible();

	expect(seen.outside).toEqual([]);
	// No RPC and no engine call: only the header's account status asks the site's config.
	expect(seen.api.filter((p) => p !== '/api/v1/config')).toEqual([]);
});

test('an everyday case says what it is used for, and reads in Chinese', async ({ page }) => {
	const seen = await offline(page);
	await page.goto('/cases/send-usdc?lang=zh');
	await expect(page.getByTestId('used-for')).toContainText('稳定币');
	await expect(page.getByTestId('incident-facts')).toHaveCount(0);
	await expect(page.getByTestId('elume-reading').getByTestId('result')).toBeVisible();
	await expect(page.getByTestId('raw-row').locator('summary').first()).toContainText('原始数据');
	await expect(page.getByTestId('recording')).toContainText('实时运行');
	expect(seen.outside).toEqual([]);
});

test('home: what it is, the paste box, how it works, three examples', async ({ page }) => {
	const seen = await offline(page);
	await page.goto('/');
	await expect(page.locator('h1')).toBeVisible();
	await expect(page.locator('#paste')).toBeVisible();
	await expect(page.getByTestId('scan-button')).toHaveAttribute('href', '/scan');
	await expect(page.locator('.examples .ex')).toHaveCount(3);
	expect(seen.outside).toEqual([]);
});

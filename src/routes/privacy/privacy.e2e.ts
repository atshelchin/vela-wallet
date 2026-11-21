// End to end: the lists settings on /privacy (#lists) are kept across a
// reload and applied to the next inspection (which hosts it asks).
import { expect, test, type Page } from '@playwright/test';
import { inspect, network } from '../inspect/e2e-helpers.ts';

const TRANSFER = {
	method: 'eth_sendTransaction',
	params: [
		{
			from: '0x1111111111111111111111111111111111111111',
			to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
			data: '0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240',
			chainId: '0x1'
		}
	]
};
const OWN_LIST = 'https://tokens.example.org/list.json';

/** Every URL the page asks for, from now on. */
function asked(page: Page): string[] {
	const urls: string[] = [];
	page.on('request', (r) => urls.push(r.url()));
	return urls;
}

async function transfer(page: Page) {
	await page.goto('/inspect');
	await inspect(page, TRANSFER);
	await expect(page.getByRole('heading', { name: 'Classification: Transaction' })).toBeVisible();
}

test('by default every list is on and GoPlus is asked', async ({ page }) => {
	await network(page);
	const urls = asked(page);
	await page.goto('/privacy#lists');
	for (const id of ['uniswap-default', 'ofac', 'scamsniffer', 'goplus'])
		await expect(page.locator(`#lists [data-list="${id}"]`)).toBeChecked();
	await transfer(page);
	await expect.poll(() => urls.some((u) => u.includes('api.gopluslabs.io'))).toBe(true);
	await expect.poll(() => urls.some((u) => u.includes('scamsniffer'))).toBe(true);
});

test('a switch turned off is kept after a reload, and the next inspection follows it', async ({
	page
}) => {
	await network(page);
	await page.goto('/privacy#lists');
	const goplus = page.locator('#lists [data-list="goplus"]');
	await expect(goplus).toBeChecked();
	// Beside the switch: what GoPlus is sent.
	await expect(page.locator('#lists')).toContainText(
		'each profiled address (at most four per inspection) is sent to GoPlus'
	);
	await goplus.click();
	await page.locator('#lists [data-list="scamsniffer"]').click();
	await expect(page.locator('#lists')).toContainText('Saved. Applies from the next inspection.');

	// Your own token list: refused unless https, kept when it is.
	const field = page.getByLabel('Your own token list');
	await field.fill('http://tokens.example.org/list.json');
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('alert')).toContainText('must start with https://');
	await field.fill(OWN_LIST);
	await page.getByRole('button', { name: 'Save' }).click();
	await expect(page.getByRole('button', { name: 'Remove' })).toBeVisible();

	await page.reload();
	await expect(goplus).not.toBeChecked();
	await expect(page.locator('#lists [data-list="scamsniffer"]')).not.toBeChecked();
	await expect(page.locator('#lists [data-list="ofac"]')).toBeChecked();
	await expect(field).toHaveValue(OWN_LIST);
	expect(
		await page.evaluate(() => JSON.parse(localStorage.getItem('elume.lists') ?? '{}'))
	).toEqual({ disabled: ['scamsniffer'], token_lists: [OWN_LIST], goplus: false });

	const urls = asked(page);
	await transfer(page);
	await expect(page.getByTestId('report')).toBeVisible();
	// The core was sent the settings: your list is fetched; GoPlus and the list turned off are not.
	await expect.poll(() => urls.includes(OWN_LIST)).toBe(true);
	await page.waitForTimeout(1500);
	expect(urls.filter((u) => u.includes('api.gopluslabs.io'))).toEqual([]);
	expect(urls.filter((u) => u.includes('scamsniffer'))).toEqual([]);
});

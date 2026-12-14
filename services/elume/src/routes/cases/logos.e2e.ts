// A case page asks no third party for an image: its token and network logos are
// this site's copies (static/showcase/logos, by scripts/showcase-logos.mjs),
// the letter disc where there is none. Nothing leaves the browser before the
// user presses Inspect. USDC and USDT are told apart by their logos.
import { expect, test, type Page } from '@playwright/test';
import { ETHEREUM_DATA } from '#lib/hosts.ts';

const DATA_HOST = new URL(ETHEREUM_DATA).host;
const USDC = '0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48';
const USDT = '0xdac17f958d2ee523a2206206994597c13d831ec7';

/** Every request to a host other than this site's. */
function thirdParty(page: Page, base: string) {
	const seen: string[] = [];
	page.on('request', (r) => {
		if (new URL(r.url()).host !== new URL(base).host) seen.push(r.url());
	});
	return seen;
}

const disc = (page: Page, address: string) =>
	page
		.getByTestId('elume-reading')
		.locator(`span.disc.drawn img[src="/showcase/logos/tokens/eip155-1/${address}.png"]`)
		.first();

for (const lang of ['zh', 'en']) {
	test(`send-usdc (${lang}): USDC's logo is this site's copy; no request to ${DATA_HOST}`, async ({
		page,
		baseURL
	}) => {
		const seen = thirdParty(page, baseURL!);
		await page.setViewportSize({ width: 390, height: 844 });
		await page.goto(`/cases/send-usdc?lang=${lang}`);
		await expect(page.getByTestId('elume-reading').getByTestId('overview')).toBeVisible();
		await expect(disc(page, USDC)).toBeVisible();
		expect(
			await disc(page, USDC).evaluate((i: HTMLImageElement) => i.naturalWidth)
		).toBeGreaterThan(0);
		await page.waitForLoadState('networkidle');
		expect(seen.filter((u) => new URL(u).host === DATA_HOST)).toEqual([]);
		expect(seen).toEqual([]);
	});
}

test('uniswap-swap: USDC and USDT show different logos, all from this site', async ({
	page,
	baseURL
}) => {
	const seen = thirdParty(page, baseURL!);
	await page.goto('/cases/uniswap-swap?lang=en');
	await expect(page.getByTestId('elume-reading').getByTestId('overview')).toBeVisible();
	await expect(disc(page, USDC)).toBeVisible();
	await expect(disc(page, USDT)).toBeVisible();
	// The network chip's logo is this site's copy too.
	await expect(
		page
			.getByTestId('elume-reading')
			.locator('img[src^="/showcase/logos/chains/eip155-1."]')
			.first()
	).toBeAttached();
	await page.waitForLoadState('networkidle');
	const images = await page
		.locator('img')
		.evaluateAll((all) => all.map((i) => (i as HTMLImageElement).src));
	expect(images.filter((src) => !src.startsWith(baseURL!))).toEqual([]);
	expect(seen.filter((u) => new URL(u).host === DATA_HOST)).toEqual([]);
});

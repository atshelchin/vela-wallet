// Locale URLs in a real browser: the URL alone decides the language; `?lang=` redirects (the
// query kept, a pasted request's fragment kept by the browser); a language the site does not serve
// goes to English (no locale is planned today: the unit specs mark one planned to test that);
// an unknown prefix is a 404; the menu is real links; the banner offers only a live locale, by
// full tag (a Traditional Chinese browser is offered nothing); times are in the reader's zone with
// its offset, with no hydration warning.
import { expect, test } from '@playwright/test';

test('/ is English, /zh-hans is Simplified Chinese, both server-rendered', async ({ page }) => {
	await page.goto('/');
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	await expect(page.locator('h1')).toHaveText('Understand what you sign.');
	await page.goto('/zh-hans');
	await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans-CN');
	await expect(page.locator('h1')).toHaveText('看懂你签署的内容。');
});

test('?lang= redirects permanently to the locale’s URL, query kept, fragment kept', async ({
	page,
	request
}) => {
	const r = await request.get('/inspect?view=full&lang=zh', { maxRedirects: 0 });
	expect(r.status()).toBe(301);
	expect(r.headers()['location']).toBe('/zh-hans/inspect?view=full');
	await page.goto('/cases?lang=zh#facts');
	await expect(page).toHaveURL(/\/zh-hans\/cases#facts$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans-CN');
	const home = await request.get('/?lang=zh', { maxRedirects: 0 });
	expect(home.headers()['location']).toBe('/zh-hans');
});

test('a language the site does not serve goes to the English page; an unknown prefix is a 404', async ({
	page,
	request
}) => {
	const pl = await request.get('/cases?lang=pl', { maxRedirects: 0 });
	expect(pl.status()).toBe(307);
	expect(pl.headers()['location']).toBe('/cases');
	await page.goto('/cases?lang=sv');
	await expect(page).toHaveURL(/\/cases$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'en');
	// A preview locale is served by its URL, noindex.
	const served = await request.get('/it/cases', { maxRedirects: 0 });
	expect(served.status()).toBe(200);
	expect(served.headers()['x-robots-tag']).toBe('noindex');
	expect(await served.text()).toContain('<html lang="it" dir="ltr">');
	expect((await request.get('/xx/cases')).status()).toBe(404);
	expect((await request.get('/pl/cases')).status()).toBe(404);
	expect((await request.get('/zh-hans/api/v1/config')).status()).toBe(404);
	expect((await request.get('/zh-hans/embed')).status()).toBe(404);
});

test('no cookie and no header decides the language: only the URL', async ({ request }) => {
	const r = await request.get('/cases', {
		headers: { cookie: 'elume.lang=zh', 'accept-language': 'zh-CN,zh;q=0.9' }
	});
	expect(await r.text()).toContain('<html lang="en">');
	expect(r.headers()['content-language']).toBe('en');
});

test('the menu is links to the same page in each live language; following one keeps the page', async ({
	page
}) => {
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'en'));
	await page.goto('/cases/bybit-2025');
	const menu = page.getByTestId('language-menu');
	await expect(menu.locator('a[data-locale="zh-CN"]')).toHaveAttribute(
		'href',
		'/zh-hans/cases/bybit-2025'
	);
	await expect(menu.locator('a[data-locale="zh-CN"]')).toHaveAttribute('hreflang', 'zh-Hans');
	await menu.locator('summary').click();
	await menu.locator('a[data-locale="zh-CN"]').click();
	await expect(page).toHaveURL(/\/zh-hans\/cases\/bybit-2025$/);
	await expect(page.locator('html')).toHaveAttribute('lang', 'zh-Hans-CN');
	// Internal links stay in the language.
	const cases = page.locator('header.site-header a[href="/zh-hans/cases"]');
	await expect(cases).toBeVisible();
	await cases.click();
	await expect(page).toHaveURL(/\/zh-hans\/cases$/);
	await expect(page.locator('h1')).toHaveText('案例');
});

test.describe('a Simplified Chinese browser on an English page', () => {
	test.use({ locale: 'zh-CN' });
	test('is offered the page in Simplified Chinese, in Chinese, once', async ({ page }) => {
		await page.goto('/cases');
		const offer = page.getByTestId('locale-offer');
		await expect(offer).toHaveAttribute('lang', 'zh-Hans-CN');
		await expect(offer.getByRole('link')).toHaveText('用简体中文阅读本页');
		await expect(offer.getByRole('link')).toHaveAttribute('href', '/zh-hans/cases');
		await offer.getByRole('button').click();
		await expect(offer).toHaveCount(0);
		await page.reload();
		await page.waitForLoadState('networkidle');
		await expect(page.getByTestId('locale-offer')).toHaveCount(0);
	});
});

test.describe('a Traditional Chinese browser (Taiwan)', () => {
	test.use({ locale: 'zh-TW' });
	test('gets English, and is not offered Simplified Chinese', async ({ page }) => {
		await page.goto('/cases');
		await page.waitForLoadState('networkidle');
		await expect(page.locator('html')).toHaveAttribute('lang', 'en');
		await expect(page.getByTestId('locale-offer')).toHaveCount(0);
	});
});

test.describe('times in the reader’s zone', () => {
	test.use({ timezoneId: 'Asia/Taipei' });
	test('first render UTC, then the browser’s zone with its offset; no hydration warning', async ({
		page,
		request
	}) => {
		const html = await (await request.get('/zh-hans/cases/permit2-signature')).text();
		expect(html).toMatch(/存档于 \d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2}（UTC）/);
		expect(html).not.toContain('北京时间');
		const warnings: string[] = [];
		page.on('console', (m) => {
			if (/hydrat/i.test(m.text())) warnings.push(m.text());
		});
		await page.goto('/zh-hans/cases/permit2-signature');
		await expect(
			page.getByText(/存档于 \d{4}年\d{1,2}月\d{1,2}日 \d{2}:\d{2}（UTC\+8）/).first()
		).toBeVisible();
		expect(warnings).toEqual([]);
		// The zone is kept for the next server render: exact from the first paint.
		const cookies = await page.context().cookies();
		expect(cookies.find((c) => c.name === 'elume.tz')?.value).toBe('Asia%2FTaipei');
		const next = await page.request.get('/zh-hans/cases/permit2-signature');
		expect(await next.text()).toMatch(/（UTC\+8）/);
	});
});

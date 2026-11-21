// End to end: the page budgets. Empty, /inspect is one action (get the raw
// request in): at most 60 characters of Chinese or 35 English words in
// `main` besides the one quiet line "How do I copy the request from my wallet?"
// (itself at most 12 characters or 10 words), exactly six things to press (the
// box, Scan, that line, where the data goes, the examples, Advanced settings;
// Inspect is off while the box is empty), and
// the whole page on one phone screen with both buttons in view. Signed out,
// the header holds four things and the account page under 100 characters.
import { expect, test, type Page } from '@playwright/test';
import { json, network } from './e2e-helpers.ts';
import { HOSTS } from '../../lib/hosts.ts';

/** What the audit counts as something to press. */
const INTERACTIVE =
	'a[href], button:not([disabled]), input:not([type=hidden]), textarea, select, summary, [tabindex]:not([tabindex="-1"])';

async function measure(page: Page, root: string) {
	return page.evaluate(
		([root, selector]) => {
			const el = document.querySelector(root) as HTMLElement;
			// The wallet guide's one line is counted on its own (its body opens only on asking).
			const guide =
				(el.querySelector('[data-testid="wallet-guide-toggle"]') as HTMLElement | null)
					?.innerText ?? '';
			const text = el.innerText.replace(guide, ' ');
			const visible = (e: Element) => {
				const r = e.getBoundingClientRect();
				const s = getComputedStyle(e);
				return r.width > 0 && r.height > 0 && s.visibility !== 'hidden';
			};
			const shown = [...el.querySelectorAll(selector)].filter(visible);
			return {
				chars: text.replace(/\s/g, '').length,
				words: text.split(/\s+/).filter(Boolean).length,
				interactive: shown.length,
				guideChars: guide.replace(/\s/g, '').length,
				guideWords: guide.split(/\s+/).filter(Boolean).length,
				names: shown.map(
					(e) => `${e.tagName.toLowerCase()}:${(e as HTMLElement).innerText?.trim().slice(0, 20)}`
				),
				doc: document.documentElement.scrollHeight,
				viewport: innerHeight
			};
		},
		[root, INTERACTIVE] as const
	);
}

/** sub3's sandbox, as this server reports it locally (fixed here: no test reads the real one). */
const SANDBOX = {
	billing: 'sandbox',
	sub3: { site: 'elume', product: 'elume', loginUrl: 'https://sub3.dev/login' },
	ai: {
		enabled: true,
		provider: 'OpenRouter',
		writer: 'vendor/writer-1',
		verifier: 'vendor/checker-1'
	},
	prices: { inspect: 1, explain: 2, inspectExplain: 3 },
	hosts: HOSTS
};

async function open(page: Page, path: string, lang: 'zh' | 'en') {
	await network(page, { '/api/v1/config': (route) => json(route, SANDBOX) });
	await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
	await page.goto(`${path}?lang=${lang}`);
	await expect(page.locator('html')).not.toHaveClass(/lang-pending/);
}

for (const lang of ['zh', 'en'] as const) {
	for (const size of [
		{ width: 390, height: 844 },
		{ width: 360, height: 740 }
	]) {
		test.describe(`${lang} ${size.width}×${size.height}`, () => {
			test.use({ viewport: size, isMobile: true, hasTouch: true });

			test('/inspect, empty: one action, six things to press, one screen', async ({ page }) => {
				await open(page, '/inspect', lang);
				const main = page.locator('main');
				await expect(main.getByRole('heading', { level: 1 })).toHaveText(
					lang === 'zh' ? '检查签名请求' : 'Inspect a signature request'
				);
				const inspect = main.locator('form button.primary');
				const scan = main.getByTestId('scan-button');
				await expect(inspect).toBeDisabled();
				await expect(scan).toBeVisible();
				await page.waitForTimeout(300);

				const m = await measure(page, 'main');
				if (lang === 'zh') expect(m.chars, 'characters in main').toBeLessThanOrEqual(60);
				else expect(m.words, 'words in main').toBeLessThanOrEqual(35);
				if (lang === 'zh') expect(m.guideChars, 'the guide line').toBeLessThanOrEqual(12);
				else expect(m.guideWords, 'the guide line').toBeLessThanOrEqual(10);
				expect(m.interactive, m.names.join(' | ')).toBe(6);
				expect(m.doc, 'the page is one screen').toBeLessThanOrEqual(m.viewport);
				for (const button of [inspect, scan]) {
					const box = (await button.boundingBox())!;
					expect(box.y + box.height, 'above the fold').toBeLessThanOrEqual(size.height);
				}

				// Gone from the empty page: example cards and menus, the lede, the hints, the long privacy text.
				await expect(main.locator('select:visible')).toHaveCount(0);
				await expect(main.getByTestId('empty-hint')).toHaveCount(0);
				await expect(
					main.getByRole('link', { name: lang === 'zh' ? '数据去向' : 'Where your data goes' })
				).toHaveAttribute('href', /\/privacy$/);
				await expect(main.locator('a[href$="/cases"]')).toBeVisible();
			});

			test('signed out: four things in the header, the account page in a few words', async ({
				page
			}) => {
				await open(page, '/inspect', lang);
				const header = page.locator('header.site-header');
				await expect(header.locator(INTERACTIVE)).toHaveCount(4);
				await expect(page.getByTestId('header-account')).toHaveCount(0);

				await open(page, '/account', lang);
				await expect(
					page.getByRole('button', { name: lang === 'zh' ? '用 sub3 登录' : 'Sign in with sub3' })
				).toBeVisible();
				await expect(page.locator('main .sandbox')).toBeVisible();
				const m = await measure(page, 'main');
				if (lang === 'zh')
					expect(m.chars, 'characters on the account page').toBeLessThanOrEqual(100);
			});
		});
	}

	test(`${lang} desktop: the same six things, both buttons in view`, async ({ page }) => {
		await page.setViewportSize({ width: 1440, height: 900 });
		await open(page, '/inspect', lang);
		await expect(page.locator('main form button.primary')).toBeDisabled();
		await page.waitForTimeout(300);
		const m = await measure(page, 'main');
		expect(m.interactive, m.names.join(' | ')).toBe(6);
		expect(m.doc).toBeLessThanOrEqual(m.viewport);
	});

	test(`${lang}: settings open inline; ⌘/Ctrl+Enter still inspects`, async ({ page }) => {
		await open(page, '/inspect', lang);
		const advanced = page.getByRole('button', {
			name: lang === 'zh' ? '高级设置' : 'Advanced settings'
		});
		await expect(advanced).toHaveAttribute('aria-expanded', 'false');
		await expect(page.locator('#s-rpc')).toBeHidden();
		// Pressed once the page is hydrated (before that the button has no handler).
		await expect(async () => {
			await advanced.click();
			await expect(advanced).toHaveAttribute('aria-expanded', 'true', { timeout: 500 });
		}).toPass();
		await expect(page.locator('#s-rpc')).toBeVisible();
		await advanced.click();

		const box = page.locator('#request');
		const inspect = page.locator('main form button.primary');
		await expect(async () => {
			await box.fill('hello');
			await expect(inspect).toBeEnabled({ timeout: 500 });
		}).toPass();
		// Clear only once there is something to clear.
		await expect(
			page.getByRole('button', { name: lang === 'zh' ? '清空' : 'Clear' })
		).toBeVisible();
		await box.press('ControlOrMeta+Enter');
		await expect(page.getByTestId('failure')).toBeVisible();
	});

	test(`${lang}: /privacy lists every host and fits a phone`, async ({ page }) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await open(page, '/privacy', lang);
		await expect(page.getByRole('heading', { level: 1 })).toHaveText(
			lang === 'zh' ? '数据去向' : 'Where your data goes'
		);
		await expect(page.locator('table.hosts tbody tr')).toHaveCount(HOSTS.length);
		// The models "Explain" uses, as the server's config names them.
		await expect(page.locator('main')).toContainText('OpenRouter');
		const { scroll, client } = await page.evaluate(() => ({
			scroll: document.documentElement.scrollWidth,
			client: document.documentElement.clientWidth
		}));
		expect(scroll).toBeLessThanOrEqual(client);
	});
}

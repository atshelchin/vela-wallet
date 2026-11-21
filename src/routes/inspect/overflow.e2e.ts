// End to end: no page is wider than a phone. At 390 px every route, and
// /inspect in its empty, error and result states, in both modes and both
// languages, keeps `scrollWidth <= clientWidth` (nothing slides sideways).
import { expect, test, type Page } from '@playwright/test';
import { network } from './e2e-helpers.ts';

const ALICE = '0x1111111111111111111111111111111111111111';
const approve = {
	method: 'eth_sendTransaction',
	params: [
		{
			from: ALICE,
			to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48',
			data: `0x095ea7b3${'2'.repeat(64)}${'f'.repeat(64)}`,
			chainId: '0x1'
		}
	]
};

test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

/** Paste and inspect, whatever the language (the box by its id, the button by its role in the form). */
async function inspect(page: Page, request: unknown) {
	const text = typeof request === 'string' ? request : JSON.stringify(request);
	const button = page.locator('form button.primary');
	await expect(async () => {
		await page.locator('#request').fill(text);
		await expect(button).toBeEnabled({ timeout: 500 });
	}).toPass();
	await button.click();
}

async function fits(page: Page, where: string) {
	await page.waitForTimeout(300);
	const { scroll, client } = await page.evaluate(() => ({
		scroll: document.documentElement.scrollWidth,
		client: document.documentElement.clientWidth
	}));
	expect(scroll, `${where}: ${scroll} > ${client}`).toBeLessThanOrEqual(client);
}

for (const lang of ['zh', 'en'] as const) {
	for (const mode of ['simple', 'pro'] as const) {
		test(`${lang} ${mode}: every route fits a 390 px phone`, async ({ page }) => {
			await network(page);
			await page.addInitScript(
				([l, m]) => {
					localStorage.setItem('elume.lang', l);
					localStorage.setItem('elume.mode', m);
					sessionStorage.setItem('elume.view', 'summary');
				},
				[lang, mode]
			);
			// ELUME_E2E_SKIP_HOME=1 leaves out the landing page (its owner's to fix), to check the rest.
			for (const path of [
				...(process.env.ELUME_E2E_SKIP_HOME ? [] : ['/']),
				'/cases',
				'/cases/bybit-2025',
				'/docs',
				'/scan',
				'/account',
				'/embed'
			]) {
				await page.goto(`${path}?lang=${lang}`);
				await fits(page, path);
			}
			// /inspect: empty, an input that is not a request, a result.
			await page.goto(`/inspect?lang=${lang}`);
			await fits(page, '/inspect empty');
			await inspect(page, 'hello');
			await expect(page.getByTestId('failure')).toBeVisible();
			await fits(page, '/inspect error');
			await page.goto(`/inspect?lang=${lang}`);
			await inspect(page, approve);
			await expect(page.getByTestId('result')).toBeVisible();
			await fits(page, '/inspect result');
		});
	}
}

/**
 * Every element inside the steps whose box reaches past an ancestor that clips it (overflow
 * hidden or clip) — a value cut silently. A box that scrolls (auto / scroll) is its own
 * container and ends the search; an SVG's own drawing (an identicon's figure under its round
 * clip) is not a value.
 */
async function clippedInSteps(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const out: string[] = [];
		const root = document.querySelector('[data-testid=layers]');
		for (const el of root?.querySelectorAll('*') ?? []) {
			const r = el.getBoundingClientRect();
			if (r.width <= 1 || r.height <= 1 || el.closest('svg')) continue;
			for (let a = el.parentElement; a && a !== document.body; a = a.parentElement) {
				const s = getComputedStyle(a);
				if (s.overflowX === 'visible') continue;
				if (s.overflowX === 'auto' || s.overflowX === 'scroll') break;
				const ar = a.getBoundingClientRect();
				if (r.right > ar.right + 1 || r.left < ar.left - 1)
					out.push(
						`${el.tagName.toLowerCase()}.${[...el.classList].join('.')} [${Math.round(r.left)}..${Math.round(r.right)}] in [${Math.round(ar.left)}..${Math.round(ar.right)}]: "${(el.textContent ?? '').trim().slice(0, 50)}"`
					);
				break;
			}
		}
		return out;
	});
}

// No value in the steps is ever cut: every step open, every call view (Descriptor / ABI / Raw)
// shown, its long data unfolded, at 390 px.
for (const id of ['curve-dns-approve-2022', 'kevin-rose-seaport-2023', 'okx-swap-fails'])
	for (const lang of ['zh', 'en'] as const)
		test(`${id} (${lang}): every step and call view fits a 390 px phone, nothing clipped`, async ({
			page
		}) => {
			await network(page);
			await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
			await page.goto(`/cases/${id}?lang=${lang}`);
			for (const k of ['facts', 'simulation', 'declarations', 'interpretation']) {
				const head = page.getByTestId(`layer-${k}`);
				await expect(head).toBeVisible();
				if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
				const all = page.getByTestId(`all-${k}`).locator('summary');
				if (await all.count()) await all.click();
			}
			const problems = new Set(await clippedInSteps(page));
			const tabs = page.locator('[data-testid=call-views] [data-view]:not([disabled])');
			for (let i = 0; i < (await tabs.count()); i++) {
				await tabs.nth(i).click();
				for (const d of await page
					.locator('[data-testid=call-views] details:not([open]) > summary')
					.all())
					await d.click();
				for (const x of await clippedInSteps(page))
					problems.add(`${await tabs.nth(i).getAttribute('data-view')}: ${x}`);
			}
			expect([...problems]).toEqual([]);
			await fits(page, `/cases/${id}`);
		});

// A step with nothing to summarise opens to its statements at once, never to a click into nothing;
// the "?" opens a legend of every mark, in place.
test('kevin-rose-seaport-2023 (zh): an empty step shows its statements; the legend has every mark', async ({
	page
}) => {
	await network(page);
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'zh'));
	await page.goto('/cases/kevin-rose-seaport-2023?lang=zh');
	await page.getByTestId('layer-interpretation').click();
	const step = page.locator('[data-layer=interpretation]');
	await expect(step.getByTestId('all-interpretation')).toHaveAttribute('data-raw-only', 'true');
	await expect(step.locator('[data-testid=all-interpretation] li.row').first()).toBeVisible();
	await expect(step.locator('details.all')).toHaveCount(0);
	await page.getByTestId('legend-ask').click();
	const legend = page.getByTestId('legend');
	for (const k of ['fact', 'simulation', 'interpretation', 'established', 'toRead', 'checking'])
		await expect(legend.locator(`[data-mark=${k}]`)).toBeVisible();
	await fits(page, 'legend');
});

// A card's labels and numbers never break inside a word or a number (OKX: "amoun/t",
// "128,812,/731"): at 390 px each label and each value is one line; the value wraps under it.
for (const lang of ['zh', 'en'] as const)
	test(`okx-swap-fails (${lang}): the card's labels and numbers do not break inside`, async ({
		page
	}) => {
		await page.setViewportSize({ width: 390, height: 844 });
		await network(page);
		await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
		await page.goto(`/cases/okx-swap-fails?lang=${lang}`);
		await expect(page.getByTestId('answer-what')).toBeVisible();
		const broken = await page.evaluate(() =>
			[...document.querySelectorAll('[data-testid=simple] .arg > *, [data-testid=simple] .amt')]
				.filter((el) => {
					const range = document.createRange();
					range.selectNodeContents(el);
					const lines = new Set([...range.getClientRects()].map((r) => Math.round(r.top)));
					return lines.size > 1;
				})
				.map((el) => (el.textContent ?? '').trim())
		);
		expect(broken).toEqual([]);
	});

// A descriptor's field labels are its publisher's words: untranslated, and marked as theirs.
test('lido-stake (zh): the descriptor’s field labels are marked as its own words', async ({
	page
}) => {
	await network(page);
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'zh'));
	await page.goto('/cases/lido-stake?lang=zh');
	const label = page.getByTestId('card-field').first().locator('.k');
	await expect(label).toHaveText('Amount');
	await expect(label).toHaveAttribute('data-authored', 'descriptor');
	await expect(label).toHaveAttribute('title', '描述发布方的原话（未翻译）');
	await expect(page.getByTestId('card-attribution')).toContainText('Lido DAO');
});

// The steps' amounts are exact and in the token's own units; the argument table says its values
// are the raw integers; a symbol that is the token's own claim is marked, on the card too.
test('okx and utb (zh, 390 px): exact step amounts, raw-value caption, claimed symbols marked', async ({
	page
}) => {
	await page.setViewportSize({ width: 390, height: 844 });
	await network(page);
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'zh'));
	const open = async (id: string) => {
		await page.goto(`/cases/${id}?lang=zh`);
		for (const k of ['facts', 'simulation']) {
			const head = page.getByTestId(`layer-${k}`);
			await expect(head).toBeVisible();
			if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
		}
	};
	await open('okx-swap-fails');
	const sim = page.locator('[data-layer="simulation"]');
	await expect(sim).toContainText('127.937849');
	await expect(sim).toContainText('127.937722');
	await expect(sim).not.toContainText(/127\.937[78](?!\d)/);
	await expect(page.getByTestId('arg-raw-caption').first()).toHaveText('原始值');
	await expect(page.getByTestId('answer-what').getByTestId('symbol-claim').first()).toHaveText(
		'自报'
	);
	await open('utb-swap-fails');
	const utb = page.locator('[data-layer="simulation"]');
	await expect(utb).toContainText('3.581875');
	await expect(utb).toContainText('CRO');
	await expect(utb).not.toContainText('358,187,500');
});

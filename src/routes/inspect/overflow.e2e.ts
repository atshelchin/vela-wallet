// End to end: no page is wider than a phone. At 390 px every route, and
// /inspect in its empty, error and result states, in both modes and both
// languages, keeps `scrollWidth <= clientWidth` (nothing slides sideways).
import { expect, test, type Page } from '@playwright/test';
import fs from 'node:fs';
import { MINED_LINK, enterRequest, minedOffline, network } from './e2e-helpers.ts';

/** Every served locale's key. */
const SERVED = [
	'zh',
	'en',
	'zh-TW',
	'zh-HK',
	'ja',
	'ko',
	'vi',
	'id',
	'pt-BR',
	'ru',
	'de',
	'fr',
	'es-MX',
	'tr',
	'it'
] as const;

/** Every recorded case (`/cases/<id>`), by its snapshot. */
const CASES = fs
	.readdirSync('src/lib/ui/showcase/snapshots')
	.filter((f) => f.endsWith('.json'))
	.map((f) => f.slice(0, -5))
	.sort();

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

for (const lang of SERVED) {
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
	for (const lang of SERVED)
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

// Seaport's step ④ is the order's own terms (typed): what it gives, the first three then "另有 N 个"
// opening the rest in place; the grade legend is one quiet line in sight, each mark in plain words
// on tap; a step's state dot carries no sentence, and ◐ says what in a few words.
test('kevin-rose-seaport-2023 (zh): step ④ lists the order; the legend is in sight', async ({
	page
}) => {
	await network(page);
	await page.addInitScript(() => localStorage.setItem('elume.lang', 'zh'));
	await page.goto('/cases/kevin-rose-seaport-2023?lang=zh');
	const legend = page.getByTestId('legend');
	for (const k of ['fact', 'simulation', 'interpretation'])
		await expect(legend.locator(`[data-mark=${k}]`)).toBeVisible();
	// A click before the page has hydrated is lost: until the key is open.
	const key = legend.locator('[data-mark=simulation]');
	await expect(async () => {
		if ((await key.getAttribute('aria-expanded')) !== 'true') await key.click();
		await expect(key).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
	}).toPass();
	await expect(page.getByTestId('legend-say')).toHaveText(
		'模拟：在本地试运行出来的，上链时可能不同'
	);
	await page.getByTestId('layer-interpretation').click();
	const step = page.locator('[data-layer=interpretation]');
	const gives = step.locator('[data-digest="signed:gives"]');
	await expect(gives).toContainText('41 项');
	const more = gives.getByTestId('list-more');
	await expect(more).toHaveText(/^另有 \d+ 个$/);
	await more.click();
	await expect(more).toHaveText('收起');
	await expect(page.locator('[data-layer]')).not.toContainText(['这一步确定了它检查的内容']);
	await fits(page, 'kevin step ④');
});

// At 390 px: an amount's sign never sits alone and a number never splits; a long symbol wraps
// whole under its amount; the own-claim mark never wraps inside; pills wrap inside their box.
for (const id of ['lido-stake', 'aave-borrow'])
	for (const lang of SERVED)
		test(`${id} (${lang}): amounts, symbols, marks and pills hold together at 390 px`, async ({
			page
		}) => {
			await page.setViewportSize({ width: 390, height: 844 });
			await network(page);
			await page.addInitScript((l) => localStorage.setItem('elume.lang', l), lang);
			await page.goto(`/cases/${id}?lang=${lang}#facts&simulation`);
			await expect(page.getByTestId('answer-what')).toBeVisible();
			await expect(page.getByTestId('digest-simulation')).toBeVisible();
			const broken = await page.evaluate(() => {
				const lines = (el: Element) => {
					const range = document.createRange();
					range.selectNodeContents(el);
					return new Set([...range.getClientRects()].map((r) => Math.round(r.top))).size;
				};
				const out: string[] = [];
				// The sign with its number, one line (card and steps).
				for (const el of document.querySelectorAll(
					'[data-testid=simple] .signed, [data-testid=layers] .num:not(.long), .claim'
				))
					if (lines(el) > 1) out.push(`split: ${(el.textContent ?? '').trim()}`);
				// A symbol: never broken inside while it fits a line.
				for (const el of document.querySelectorAll('.sym')) {
					const parent = el.parentElement!.getBoundingClientRect().width;
					if (el.getBoundingClientRect().width < parent - 1 && lines(el) > 1)
						out.push(`symbol: ${(el.textContent ?? '').trim()}`);
				}
				// A pill inside its row.
				for (const el of document.querySelectorAll(
					'[data-testid=layers] .tag, [data-testid=layers] .hit'
				)) {
					const r = el.getBoundingClientRect();
					const box = el.closest('.d-group, .layer')!.getBoundingClientRect();
					if (r.right > box.right + 1)
						out.push(`pill: ${(el.textContent ?? '').trim().slice(0, 30)}`);
				}
				return out;
			});
			expect(broken).toEqual([]);
			await fits(page, `/cases/${id}`);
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

/**
 * What leaves the card (it hides its overflow: a cut value would be silent): every element whose
 * right edge passes the card's content box, or its row's values box (under the grade-mark
 * column); and every amount cut short, by an ellipsis or a "…" in its text.
 */
async function cardOverflow(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const out: string[] = [];
		const card = document.querySelector('[data-testid=overview]')!;
		const cs = getComputedStyle(card);
		const box = card.getBoundingClientRect();
		const right = box.right - parseFloat(cs.borderRightWidth) - parseFloat(cs.paddingRight);
		const say = (el: Element, r: DOMRect, edge: number, where: string) =>
			`${el.tagName.toLowerCase()}.${[...el.classList].filter((c) => !c.startsWith('svelte-')).join('.')} ${Math.round((r.right - edge) * 10) / 10} px past ${where}: "${(el.textContent ?? '').trim().slice(0, 50)}"`;
		for (const el of card.querySelectorAll('*')) {
			const r = el.getBoundingClientRect();
			if ((r.width === 0 && r.height === 0) || el.classList.contains('progress')) continue;
			// An SVG's own drawing (an identicon's figure under its round clip) is not a value.
			if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue;
			if (r.right > right + 0.5) out.push(say(el, r, right, 'the card'));
		}
		for (const vals of card.querySelectorAll('.vals')) {
			const edge = vals.getBoundingClientRect().right;
			for (const el of vals.querySelectorAll('*')) {
				const r = el.getBoundingClientRect();
				if ((r.width === 0 && r.height === 0) || (el.closest('svg') && el.tagName !== 'svg'))
					continue;
				if (r.right > edge + 0.5) out.push(say(el, r, edge, 'its row, under the grade mark'));
			}
		}
		for (const el of card.querySelectorAll<HTMLElement>('.amt, .signed')) {
			const s = getComputedStyle(el);
			const cut = s.textOverflow === 'ellipsis' && el.scrollWidth > el.clientWidth;
			if (cut || /…|\.\.\./.test(el.textContent ?? ''))
				out.push(`amount cut: "${(el.textContent ?? '').trim()}"`);
		}
		return out;
	});
}

/**
 * The card's amounts whose text takes more than one line: `digits` when the break is inside the
 * number itself, else between its words and the number ("at least" / "12.53…").
 */
async function amountsBroken(page: Page): Promise<{ text: string; digits: boolean }[]> {
	return page.evaluate(() => {
		const lines = (range: Range) =>
			new Set([...range.getClientRects()].filter((r) => r.width > 0).map((r) => Math.round(r.top)))
				.size;
		const out: { text: string; digits: boolean }[] = [];
		for (const el of document.querySelectorAll('[data-testid=overview] .amt')) {
			const all = document.createRange();
			all.selectNodeContents(el);
			if (lines(all) < 2) continue;
			const t = el.firstChild;
			const m = t?.nodeType === Node.TEXT_NODE ? /\d[\d.,]*/.exec((t as Text).data) : null;
			const num = document.createRange();
			if (m) {
				num.setStart(t!, m.index);
				num.setEnd(t!, m.index + m[0].length);
			}
			out.push({ text: (el.textContent ?? '').trim(), digits: !m || lines(num) > 1 });
		}
		return out;
	});
}

/**
 * Abbreviated addresses ("0xFb79…7804") that span two lines, in the card and the steps: one is
 * a unit, never broken (a full 42-character address may break; it is not matched here).
 */
async function shortsBroken(page: Page): Promise<string[]> {
	return page.evaluate(() => {
		const out: string[] = [];
		for (const root of document.querySelectorAll('[data-testid=overview], [data-testid=layers]')) {
			const walk = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
			for (let n = walk.nextNode() as Text | null; n; n = walk.nextNode() as Text | null)
				for (const m of n.data.matchAll(/0x[0-9a-fA-F]+…[0-9a-fA-F]+/g)) {
					const range = document.createRange();
					range.setStart(n, m.index);
					range.setEnd(n, m.index + m[0].length);
					const rects = [...range.getClientRects()].filter((r) => r.width > 0);
					if (new Set(rects.map((r) => Math.round(r.top))).size > 1)
						out.push(`${m[0]} in "${n.data.trim().slice(0, 60)}"`);
				}
		}
		return out;
	});
}

// The card at phone widths, every recorded case, both languages: nothing past its content box or
// under a row's grade mark, no amount cut. An amount wraps between its parts (the claim label
// under it, the symbol under it), its digits only when it alone is wider than the column; at
// 360 px and less a row's label sits above its value, so at 360 px no amount takes two lines; at
// 390 px none is broken inside its digits; at 320 px any on two lines are listed, not failed. No abbreviated address spans two lines, in the
// card or in any step.
for (const lang of ['zh', 'en'] as const)
	for (const width of [320, 360, 390])
		test(`every recorded card fits ${width} px (${lang}): nothing cut, amounts and short addresses whole`, async ({
			page
		}) => {
			test.setTimeout(120_000);
			await page.setViewportSize({ width, height: 844 });
			await network(page);
			await page.addInitScript((l) => {
				localStorage.setItem('elume.lang', l);
				sessionStorage.setItem('elume.view', 'summary');
			}, lang);
			const problems: string[] = [];
			const broken: string[] = [];
			for (const id of CASES) {
				await page.goto(`/cases/${id}?lang=${lang}`);
				const card = page.getByTestId('overview');
				await expect(card.getByTestId('answer-what')).toBeVisible();
				// What "+N more" opens must fit too. A click before the page has hydrated is lost:
				// until it is open.
				const more = card.getByTestId('card-more');
				for (let i = 0; i < (await more.count()); i++) {
					const button = more.nth(i);
					await expect(async () => {
						if ((await button.getAttribute('aria-expanded')) !== 'true') await button.click();
						await expect(button).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
					}).toPass();
				}
				for (const p of await cardOverflow(page)) problems.push(`${id}: ${p}`);
				// 360 px: every amount on one line. 390 px: its digits on one line (it may wrap after
				// "at least"). 320 px: listed.
				for (const a of await amountsBroken(page))
					if (width === 360) problems.push(`${id}: amount on two lines: "${a.text}"`);
					else if (width > 360 && a.digits) problems.push(`${id}: digits broken: "${a.text}"`);
					else if (width < 360)
						broken.push(
							`${id}: "${a.text}" (${a.digits ? 'inside its digits' : 'before the number'})`
						);
				// Every step open: its short addresses too.
				for (const k of ['facts', 'simulation', 'declarations', 'interpretation']) {
					const head = page.getByTestId(`layer-${k}`);
					if (!(await head.count())) continue;
					await expect(async () => {
						if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
						await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
					}).toPass();
				}
				for (const x of await shortsBroken(page))
					problems.push(`${id}: short address broken: ${x}`);
			}
			// At 320 px, the amounts that still take two lines: reported, not failed.
			test.info().annotations.push({
				type: 'amounts on two lines at 320 px',
				description: broken.length ? broken.join('; ') : 'none'
			});
			if (broken.length) console.log(`${lang} 320 px, amounts on two lines:`, broken);
			expect(problems).toEqual([]);
		});

// A transaction entered by its hash (the worked example, offline), at both moments: the same
// rules as a request's card (nothing past it or under a grade mark, amounts whole at 360 px, no
// short address broken in the card or the steps), and the page never slides sideways.
for (const lang of ['zh', 'en'] as const)
	for (const width of [320, 360, 390])
		test(`a mined transaction's card fits ${width} px (${lang}), both moments`, async ({
			page
		}) => {
			test.setTimeout(180_000);
			await page.setViewportSize({ width, height: 844 });
			await minedOffline(page, false, lang);
			await page.goto(`/inspect?lang=${lang}`);
			await enterRequest(page, MINED_LINK);
			const problems: string[] = [];
			const check = async (moment: string) => {
				for (const p of await cardOverflow(page)) problems.push(`${moment}: ${p}`);
				for (const a of await amountsBroken(page))
					if (width >= 360 && (width === 360 || a.digits))
						problems.push(`${moment}: amount on two lines: "${a.text}"`);
				for (const k of ['facts', 'simulation', 'declarations', 'interpretation']) {
					const head = page.getByTestId(`layer-${k}`);
					await expect(async () => {
						if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
						await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
					}).toPass();
				}
				for (const x of await shortsBroken(page)) problems.push(`${moment}: ${x}`);
				const { scroll, client } = await page.evaluate(() => ({
					scroll: document.documentElement.scrollWidth,
					client: document.documentElement.clientWidth
				}));
				if (scroll > client)
					problems.push(`${moment}: the page slides sideways (${scroll} > ${client})`);
			};
			await expect(page.getByTestId('onchain-status')).toBeVisible({ timeout: 60_000 });
			await check('before');
			const now = page.getByTestId('moment-now');
			await expect(async () => {
				if ((await now.getAttribute('aria-pressed')) !== 'true') await now.click();
				await expect(now).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
			}).toPass({ timeout: 90_000 });
			await expect(page.getByTestId('moment-preface')).toBeVisible({ timeout: 60_000 });
			await check('now');
			expect(problems).toEqual([]);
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
			// A click before the page has hydrated is lost: until the step is open.
			await expect(async () => {
				if ((await head.getAttribute('aria-expanded')) !== 'true') await head.click();
				await expect(head).toHaveAttribute('aria-expanded', 'true', { timeout: 1000 });
			}).toPass();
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

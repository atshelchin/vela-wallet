// Reading-load budgets for the pages a newcomer meets first (the owner's
// brief: what it is, how it works, examples, quick start, nothing more).
// Measured on a phone (390 × 844) in both languages: visible characters (zh)
// or words (en) in <main>, above the fold and in all; visible interactive
// elements in <main>; screens of scrolling; and, on a case page, what comes
// before Elume's reading. Content inside a closed <details> is not visible.
// Header and footer are the site's (not counted here; see the report).
import { expect, test, type Page } from '@playwright/test';
import { MINED_LINK, enterRequest, minedOffline } from '../inspect/e2e-helpers.ts';

type Lang = 'zh' | 'en';

interface Load {
	fold: number;
	main: number;
	beforeReading: number | null;
	interactive: number;
	screens: number;
	text: string;
}

async function measure(page: Page, path: string, lang: Lang): Promise<Load> {
	await page.goto(`${path}${path.includes('?') ? '&' : '?'}lang=${lang}`);
	await page.waitForLoadState('networkidle');
	return page.evaluate((lang) => {
		const count = (t: string) =>
			lang === 'zh'
				? t.replace(/\s+/g, '').length
				: (t.match(/[A-Za-z0-9][\w'’.-]*/g) ?? []).length;
		const folded = (el: Element) => !!el.closest('details:not([open])') && !el.closest('summary');
		const visible = (el: Element) => {
			if (folded(el)) return false;
			const s = getComputedStyle(el);
			const r = el.getBoundingClientRect();
			return s.visibility !== 'hidden' && s.display !== 'none' && r.width > 0 && r.height > 0;
		};
		const main = document.querySelector('main') ?? document.body;
		const reading = document.querySelector('[data-testid="elume-reading"]');
		const pieces = (foldOnly: boolean, beforeReading: boolean, outsideReading: boolean) => {
			let out = '';
			const walker = document.createTreeWalker(main, NodeFilter.SHOW_TEXT);
			for (let n = walker.nextNode(); n; n = walker.nextNode()) {
				const el = n.parentElement;
				if (!el || !visible(el) || el.closest('script,style,[aria-hidden="true"],.sr-only'))
					continue;
				if (outsideReading && reading?.contains(n)) continue;
				if (
					beforeReading &&
					!(reading && reading.compareDocumentPosition(n) & Node.DOCUMENT_POSITION_PRECEDING)
				) {
					continue;
				}
				if (foldOnly) {
					const range = document.createRange();
					range.selectNodeContents(n);
					const r = range.getBoundingClientRect();
					if (r.top >= innerHeight || r.height === 0) continue;
				}
				out += ` ${n.textContent}`;
			}
			return out;
		};
		const sel =
			'a[href],button,input:not([type=hidden]),select,textarea,summary,[tabindex]:not([tabindex="-1"])';
		return {
			fold: count(pieces(true, false, false)),
			main: count(pieces(false, false, false)),
			beforeReading: reading ? count(pieces(false, true, false)) : null,
			interactive: [...main.querySelectorAll(sel)].filter(visible).length,
			screens: document.documentElement.scrollHeight / innerHeight,
			text: pieces(false, false, true)
		};
	}, lang);
}

/** Words a newcomer does not know: not on these pages outside a case's own reading. */
const JARGON = [
	/JSON-RPC/i,
	/RPC ?节点/,
	/\bRPC nodes?\b/i,
	/公共注册表/,
	/public registr/i,
	/DELEGATECALL/,
	/Permit2/,
	/Universal Router/,
	/\bx402\b/,
	/llms\.txt/,
	/\bERC-\d/,
	/摘要哈希/,
	/简明|专业模式|\bSimple\b \| \bPro\b/
];

/**
 * A mined transaction's card, at most: visible characters (zh) / words (en), and its height on a
 * 390 × 844 phone (three quarters of a screen). Measured on the compact card: 119 / 37 and 393 px
 * just before it was mined, 238 / 100 and 543 px if sent now (the preface); the fourteen-statement
 * card it replaces was over a screen.
 */
const MINED_ZH = 260;
const MINED_EN = 120;
const MINED_HEIGHT = 640;

test.use({ viewport: { width: 390, height: 844 } });

for (const lang of ['zh', 'en'] as const) {
	const zh = lang === 'zh';

	test(`home stays within its reading budget (${lang})`, async ({ page }) => {
		const m = await measure(page, '/', lang);
		// 120 / 60 when the principle line named three grades; the fourth (声明 / claims) adds 3 / 1.
		expect(m.fold, 'above the fold').toBeLessThanOrEqual(zh ? 123 : 61);
		expect(m.main, 'in all').toBeLessThanOrEqual(zh ? 350 : 200);
		// The paste box, its two buttons, the data link, three examples, "all cases".
		expect(m.interactive, 'interactive in main').toBeLessThanOrEqual(8);
		expect(m.screens, 'screens').toBeLessThanOrEqual(2);
		for (const word of JARGON) expect(m.text, `${word}`).not.toMatch(word);
	});

	test(`the cases index stays within its budget (${lang})`, async ({ page }) => {
		for (const shelf of ['', '?shelf=incident']) {
			const m = await measure(page, `/cases${shelf}`, lang);
			expect(m.main, `cases${shelf}`).toBeLessThanOrEqual(zh ? 600 : 300);
			for (const word of JARGON) expect(m.text, `${shelf} ${word}`).not.toMatch(word);
		}
	});

	test(`a case says little before Elume’s reading (${lang})`, async ({ page }) => {
		for (const id of ['send-usdc', 'approve-permit2', 'bybit-2025', 'kevin-rose-seaport-2023']) {
			const m = await measure(page, `/cases/${id}`, lang);
			expect(m.beforeReading, id).not.toBeNull();
			expect(m.beforeReading!, id).toBeLessThanOrEqual(zh ? 400 : 200);
			for (const word of JARGON) expect(m.text, `${id} ${word}`).not.toMatch(word);
		}
	});

	// A transaction entered by its hash (the worked example, offline): its card is read at a glance,
	// at both moments: each thing one line, the core's full sentences in the steps.
	test(`a mined transaction's card stays within its budget (${lang})`, async ({ page }) => {
		test.setTimeout(180_000);
		await minedOffline(page, false, lang);
		await page.goto(`/inspect?lang=${lang}`);
		await enterRequest(page, MINED_LINK);
		await expect(page.getByTestId('onchain-status')).toBeVisible({ timeout: 60_000 });
		const card = async () =>
			page.getByTestId('overview').evaluate((el, lang) => {
				const t = (el as HTMLElement).innerText;
				const n =
					lang === 'zh'
						? t.replace(/\s+/g, '').length
						: (t.match(/[A-Za-z0-9][\w'’.-]*/g) ?? []).length;
				return { n, height: Math.round(el.getBoundingClientRect().height) };
			}, lang);
		const before = await card();
		const now = page.getByTestId('moment-now');
		await expect(async () => {
			if ((await now.getAttribute('aria-pressed')) !== 'true') await now.click();
			await expect(now).toHaveAttribute('aria-pressed', 'true', { timeout: 30_000 });
		}).toPass({ timeout: 90_000 });
		await expect(page.getByTestId('moment-preface')).toBeVisible({ timeout: 60_000 });
		const after = await card();
		for (const [moment, m] of [
			['before', before],
			['now', after]
		] as const) {
			expect(m.n, `${moment}: characters / words`).toBeLessThanOrEqual(zh ? MINED_ZH : MINED_EN);
			expect(m.height, `${moment}: height (px)`).toBeLessThanOrEqual(MINED_HEIGHT);
		}
	});

	test(`scan is one sentence and two buttons (${lang})`, async ({ page }) => {
		const m = await measure(page, '/scan', lang);
		expect(m.main).toBeLessThanOrEqual(zh ? 100 : 50);
		// Open the camera, use a video file, and the folded "how to send a request here".
		expect(m.interactive).toBeLessThanOrEqual(3);
		for (const word of JARGON) expect(m.text, `${word}`).not.toMatch(word);
	});
}

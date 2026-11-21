// Reading-load budgets for the pages a newcomer meets first (the owner's
// brief: what it is, how it works, examples, quick start, nothing more).
// Measured on a phone (390 × 844) in both languages: visible characters (zh)
// or words (en) in <main>, above the fold and in all; visible interactive
// elements in <main>; screens of scrolling; and, on a case page, what comes
// before Elume's reading. Content inside a closed <details> is not visible.
// Header and footer are the site's (not counted here; see the report).
import { expect, test, type Page } from '@playwright/test';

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
	/推断/,
	/摘要哈希/,
	/简明|专业模式|\bSimple\b \| \bPro\b/
];

test.use({ viewport: { width: 390, height: 844 } });

for (const lang of ['zh', 'en'] as const) {
	const zh = lang === 'zh';

	test(`home stays within its reading budget (${lang})`, async ({ page }) => {
		const m = await measure(page, '/', lang);
		expect(m.fold, 'above the fold').toBeLessThanOrEqual(zh ? 120 : 60);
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

	test(`scan is one sentence and two buttons (${lang})`, async ({ page }) => {
		const m = await measure(page, '/scan', lang);
		expect(m.main).toBeLessThanOrEqual(zh ? 100 : 50);
		// Open the camera, use a video file, and the folded "how to send a request here".
		expect(m.interactive).toBeLessThanOrEqual(3);
		for (const word of JARGON) expect(m.text, `${word}`).not.toMatch(word);
	});
}

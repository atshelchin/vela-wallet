// What a crawler gets: the server-rendered HTML of each indexable page in each live locale
// (parsed here, no script run), with its title and description in the page's language, its
// canonical, the hreflang set, Open Graph tags and true structured data; noindex where a page
// must not be indexed; the sitemaps and robots.txt.
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

interface Head {
	lang: string | null;
	title: string;
	description: string | null;
	canonical: string | null;
	alternates: Record<string, string>;
	robots: string | null;
	og: Record<string, string>;
	ld: Record<string, unknown>[];
	h1: string;
}

async function headOf(page: Page, request: APIRequestContext, path: string): Promise<Head> {
	const res = await request.get(path, { maxRedirects: 0 });
	expect(res.status(), path).toBe(200);
	const html = await res.text();
	return page.evaluate((h) => {
		const d = new DOMParser().parseFromString(h, 'text/html');
		const meta = (sel: string) => d.querySelector(sel)?.getAttribute('content') ?? null;
		const og: Record<string, string> = {};
		for (const m of d.querySelectorAll('meta[property^="og:"]'))
			og[m.getAttribute('property')!] = m.getAttribute('content')!;
		const alternates: Record<string, string> = {};
		for (const l of d.querySelectorAll('link[rel="alternate"][hreflang]'))
			alternates[l.getAttribute('hreflang')!] = l.getAttribute('href')!;
		const ld = [...d.querySelectorAll('script[type="application/ld+json"]')].flatMap(
			(s) => JSON.parse(s.textContent!)['@graph']
		);
		return {
			lang: d.documentElement.getAttribute('lang'),
			title: d.title,
			description: meta('meta[name="description"]'),
			canonical: d.querySelector('link[rel="canonical"]')?.getAttribute('href') ?? null,
			alternates,
			robots: meta('meta[name="robots"]'),
			og,
			ld,
			h1: d.querySelector('h1')?.textContent?.trim() ?? ''
		};
	}, html);
}

const PAGES = ['/', '/inspect', '/cases', '/cases/bybit-2025', '/privacy', '/docs'];
const zh = (p: string) => (p === '/' ? '/zh-hans' : `/zh-hans${p}`);
const abs = (p: string) => `https://elume.dev${p}`;

test('every indexable page, in both live languages: canonical, hreflang, OG, language', async ({
	page,
	request
}) => {
	for (const p of PAGES) {
		for (const [path, lang, og] of [
			[p, 'en', 'en_US'],
			[zh(p), 'zh-Hans-CN', 'zh_CN']
		] as const) {
			const h = await headOf(page, request, path);
			expect(h.lang, path).toBe(lang);
			expect(h.robots, path).toBeNull();
			expect(h.canonical, path).toBe(abs(path));
			expect(h.alternates, path).toEqual({
				en: abs(p),
				'zh-Hans': abs(zh(p)),
				'x-default': abs(p)
			});
			expect(h.og['og:locale'], path).toBe(og);
			expect(h.og['og:url'], path).toBe(abs(path));
			expect(h.og['og:image'], path).toMatch(/^https:\/\/elume\.dev\/og\/(en|zh-hans)\.png$/);
			expect(h.title, path).toMatch(/Elume/);
			expect(h.description, path).toBeTruthy();
			// Each language reads as its own: Chinese pages’ titles and descriptions have Han text.
			if (lang !== 'en') expect(`${h.title}${h.description}`, path).toMatch(/[一-鿿]/);
			else expect(`${h.title}${h.description}`, path).not.toMatch(/[一-鿿]/);
		}
	}
});

test('structured data: the product on the home page, an Article on a case', async ({
	page,
	request
}) => {
	const home = await headOf(page, request, '/');
	const types = home.ld.map((n) => n['@type']);
	expect(types).toEqual(['Organization', 'WebSite', 'WebApplication']);
	const app = home.ld[2] as { offers: { price: string }; isAccessibleForFree: boolean };
	expect(app.offers.price).toBe('0');
	expect(app.isAccessibleForFree).toBe(true);

	const c = await headOf(page, request, '/zh-hans/cases/bybit-2025');
	const art = c.ld.find((n) => n['@type'] === 'Article') as Record<string, unknown>;
	expect(art.mainEntityOfPage).toBe(abs('/zh-hans/cases/bybit-2025'));
	expect(art.inLanguage).toBe('zh-Hans-CN');
	expect(art.datePublished).toMatch(/^\d{4}-\d{2}-\d{2}T/);
	expect(art.citation).toEqual([
		'https://blocksec.com/blog/bybit-1-5-b-hack-in-depth-analysis-of-the-malicious-safe-wallet-upgrade-attack',
		'https://research.checkpoint.com/2025/the-bybit-incident-when-research-meets-reality'
	]);
	expect(art.headline).toBe(c.h1);
	const crumbs = c.ld.find((n) => n['@type'] === 'BreadcrumbList') as {
		itemListElement: { name: string; item?: string }[];
	};
	expect(crumbs.itemListElement.map((i) => i.item ?? null)).toEqual([
		abs('/zh-hans'),
		abs('/zh-hans/cases'),
		null
	]);
	expect(crumbs.itemListElement[1].name).toBe('案例');
});

test('pages that must not be indexed say noindex (meta and header), with no canonical', async ({
	page,
	request
}) => {
	for (const path of [
		'/account',
		'/zh-hans/account',
		'/scan',
		'/inspect?view=full',
		'/zh-hans/inspect?settings=rpc',
		'/demo/playwright',
		'/embed'
	]) {
		const res = await request.get(path);
		const html = await res.text();
		expect(html, path).toMatch(/<meta name="robots" content="noindex"/);
		if (!path.startsWith('/demo') && !path.startsWith('/embed'))
			expect(res.headers()['x-robots-tag'], path).toBe('noindex');
		expect(html, path).not.toContain('rel="canonical"');
	}
	expect((await request.get('/api/v1/config')).headers()['x-robots-tag']).toBe('noindex');
	void page;
});

test('every case is one plain link from /cases, in each language', async ({ page, request }) => {
	for (const base of ['/cases', '/zh-hans/cases']) {
		const html = await (await request.get(base)).text();
		const links = await page.evaluate((h) => {
			const d = new DOMParser().parseFromString(h, 'text/html');
			return [...d.querySelectorAll('a[href]')].map((a) => a.getAttribute('href')!);
		}, html);
		const prefix = base === '/cases' ? '' : '/zh-hans';
		for (const id of [
			'bybit-2025',
			'curve-dns-approve-2022',
			'bayc-instagram-transfer-2022',
			'eip7702-batch-approve-2025',
			'radiant-2024-arbitrum',
			'venus-update-delegate-2025',
			'send-usdc',
			'siwe'
		])
			expect(links, `${base} → ${id}`).toContain(`${prefix}/cases/${id}`);
	}
});

test('sitemaps and robots.txt', async ({ request }) => {
	const index = await (await request.get('/sitemap.xml')).text();
	expect(index).toContain('<loc>https://elume.dev/sitemaps/pages.xml</loc>');
	const cases = await request.get('/sitemaps/cases.xml');
	expect(cases.headers()['content-type']).toContain('application/xml');
	const xml = await cases.text();
	expect(xml).toContain('<loc>https://elume.dev/zh-hans/cases/bybit-2025</loc>');
	expect(xml.match(/<url>/g)!.length).toBe(44);
	const robots = await (await request.get('/robots.txt')).text();
	expect(robots).toContain('Sitemap: https://elume.dev/sitemap.xml');
	expect(robots).toContain('User-agent: GPTBot');
	const llms = await (await request.get('/llms.txt')).text();
	expect(llms).toMatch(/\[Cases\]\(http:\/\/[^)]+\/cases\)/);
});

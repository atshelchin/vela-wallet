/**
 * The technical SEO base: canonical and hreflang agree with the sitemap; only indexable pages are
 * listed; structured data is valid JSON that says only what the pages show; robots.txt allows
 * search and AI crawlers, names the sitemap, and disallows only what must not be fetched.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	article,
	breadcrumbs,
	itemList,
	jsonLd,
	organization,
	webApplication,
	website
} from './jsonld.ts';
import { llmsLinks } from './llms-links.ts';
import { absolute, alternates, indexable, SITE } from './site.ts';
import { PAGE_PATHS, sitemapIndex, urlset } from './sitemap.ts';
import { CASES } from '#lib/ui/showcase/cases.ts';

const at = (path: string) => new URL(`https://elume.dev${path}`);

describe('canonical URLs and hreflang', () => {
	it('canonical: production origin, the locale prefix, no trailing slash but the root', () => {
		expect(absolute('en', '/')).toBe('https://elume.dev/');
		expect(absolute('zh-CN', '/')).toBe('https://elume.dev/zh-hans');
		expect(absolute('zh-CN', '/cases/bybit-2025')).toBe(
			'https://elume.dev/zh-hans/cases/bybit-2025'
		);
	});
	it('alternates: each live locale (by its hreflang) and x-default = English', () => {
		expect(alternates('/cases')).toEqual([
			{ hreflang: 'en', href: 'https://elume.dev/cases' },
			{ hreflang: 'zh-Hans', href: 'https://elume.dev/zh-hans/cases' },
			{ hreflang: 'x-default', href: 'https://elume.dev/cases' }
		]);
		// A planned locale is never an alternate.
		expect(alternates('/').map((a) => a.hreflang)).not.toContain('zh-TW');
	});
	it('never indexed: account, embed, scan, demo, the API, /inspect with a query, a non-live locale', () => {
		for (const p of [
			'/',
			'/inspect',
			'/cases',
			'/cases/bybit-2025',
			'/privacy',
			'/docs',
			'/zh-hans',
			'/zh-hans/cases'
		])
			expect(indexable(at(p)), p).toBe(true);
		for (const p of [
			'/account',
			'/zh-hans/account',
			'/embed',
			'/scan',
			'/demo/playwright',
			'/api/v1/config',
			'/inspect?view=full',
			'/inspect?settings=rpc',
			'/zh-hans/inspect?mode=pro',
			'/ja/cases'
		])
			expect(indexable(at(p)), p).toBe(false);
	});
});

describe('the sitemaps', () => {
	it('the index names one sitemap per kind of page', () => {
		const xml = sitemapIndex();
		expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">');
		expect(xml).toContain(`<loc>${SITE}/sitemaps/pages.xml</loc>`);
		expect(xml).toContain(`<loc>${SITE}/sitemaps/cases.xml</loc>`);
	});
	it('one <url> per page per live locale, each with the whole hreflang set; only indexable pages', () => {
		const xml = urlset(PAGE_PATHS.map((path) => ({ path })));
		const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
		expect(locs).toEqual([
			'https://elume.dev/',
			'https://elume.dev/zh-hans',
			'https://elume.dev/inspect',
			'https://elume.dev/zh-hans/inspect',
			'https://elume.dev/cases',
			'https://elume.dev/zh-hans/cases',
			'https://elume.dev/privacy',
			'https://elume.dev/zh-hans/privacy',
			'https://elume.dev/docs',
			'https://elume.dev/zh-hans/docs'
		]);
		for (const loc of locs) expect(indexable(new URL(loc)), loc).toBe(true);
		const blocks = xml.split('<url>').slice(1);
		for (const b of blocks) {
			expect(b.match(/hreflang="en"/g)).toHaveLength(1);
			expect(b.match(/hreflang="zh-Hans"/g)).toHaveLength(1);
			expect(b.match(/hreflang="x-default"/g)).toHaveLength(1);
		}
		expect(xml).not.toMatch(/account|embed|scan|demo|\/api\//);
	});
	it('a case’s lastmod is the day of its recording', () => {
		const xml = urlset([{ path: '/cases/bybit-2025', lastmod: '2026-11-21T20:24:18.025Z' }]);
		expect(xml).toContain('<lastmod>2026-11-21</lastmod>');
		expect(xml).toContain(
			'<xhtml:link rel="alternate" hreflang="zh-Hans" href="https://elume.dev/zh-hans/cases/bybit-2025"/>'
		);
	});
});

describe('structured data', () => {
	it('is JSON that cannot close its script tag', () => {
		const text = jsonLd([{ '@type': 'Thing', name: '</script><b>&' }]);
		expect(text).not.toContain('</script>');
		expect(text).not.toContain('<');
		expect(JSON.parse(text)['@graph'][0].name).toBe('</script><b>&');
	});
	it('the product: free in-browser inspection, the only price stated', () => {
		const app = webApplication('zh-CN', { description: 'd', free: 'f' });
		expect(app).toMatchObject({
			'@type': 'WebApplication',
			url: 'https://elume.dev/zh-hans/inspect',
			inLanguage: 'zh-Hans-CN',
			isAccessibleForFree: true,
			offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD', description: 'f' }
		});
		expect(JSON.stringify(app)).not.toMatch(/aggregateRating|review|"price":"[1-9]/);
		expect(organization()).toMatchObject({ '@type': 'Organization', name: 'Elume' });
		expect(website('en', 'd')).toMatchObject({ url: 'https://elume.dev/', inLanguage: 'en' });
	});
	it('a breadcrumb trail ends at the page itself (no URL); a list names its pages', () => {
		const b = breadcrumbs('zh-CN', [
			{ name: 'Elume', path: '/' },
			{ name: '案例', path: '/cases' },
			{ name: 'x' }
		]) as { itemListElement: Record<string, unknown>[] };
		expect(b.itemListElement.map((i) => i.item ?? null)).toEqual([
			'https://elume.dev/zh-hans',
			'https://elume.dev/zh-hans/cases',
			null
		]);
		const l = itemList('en', [{ name: 'a', path: '/cases/a' }]) as {
			itemListElement: Record<string, unknown>[];
		};
		expect(l.itemListElement[0]).toMatchObject({ position: 1, url: 'https://elume.dev/cases/a' });
	});
	it('a case’s Article: its recording’s dates, its sources, its language', () => {
		const a = article('en', {
			path: '/cases/bybit-2025',
			headline: 'h'.repeat(130),
			description: 'd',
			published: '2026-11-21T20:24:18.025Z',
			modified: '2026-11-21T20:24:18.025Z',
			citations: ['https://blocksec.com/x'],
			image: 'https://elume.dev/og/en.png'
		});
		expect(a).toMatchObject({
			'@type': 'Article',
			mainEntityOfPage: 'https://elume.dev/cases/bybit-2025',
			datePublished: '2026-11-21T20:24:18.025Z',
			citation: ['https://blocksec.com/x'],
			inLanguage: 'en'
		});
		expect([...(a.headline as string)].length).toBeLessThanOrEqual(110);
	});
});

describe('robots.txt', () => {
	const robots = readFileSync('static/robots.txt', 'utf8');
	it('allows everyone, names AI crawlers explicitly, and gives the sitemap', () => {
		expect(robots).toMatch(/^User-agent: \*\nAllow: \/$/m);
		for (const ua of [
			'GPTBot',
			'ClaudeBot',
			'Claude-User',
			'PerplexityBot',
			'Google-Extended',
			'OAI-SearchBot'
		])
			expect(robots).toContain(`User-agent: ${ua}\n`);
		expect(robots).toContain('Sitemap: https://elume.dev/sitemap.xml');
	});
	it('disallows only the relay and the admin API: noindex pages stay crawlable, so it is seen', () => {
		const disallowed = [...robots.matchAll(/^Disallow: (.+)$/gm)].map((m) => m[1]);
		expect(new Set(disallowed)).toEqual(new Set(['/api/rpc/', '/api/v1/admin/']));
	});
});

describe('llms.txt’s links', () => {
	const text = llmsLinks('https://elume.dev');
	it('links the pages, every case, the other languages and the machine files', () => {
		expect(text).toContain('[Cases](https://elume.dev/cases)');
		expect(text).toContain('(https://elume.dev/inspect)');
		for (const c of CASES) expect(text).toContain(`(https://elume.dev/cases/${c.id})`);
		expect(text).toContain('[简体中文](https://elume.dev/zh-hans)');
		expect(text).toContain('(https://elume.dev/api/v1/openapi.json)');
		expect(text).not.toContain('{n}');
	});
});

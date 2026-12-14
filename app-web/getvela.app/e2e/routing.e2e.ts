import { expect, test } from '@playwright/test';

/**
 * The URL contract (spec 059, contracts/routing.md). Every expectation here is
 * a row of that table — including the ones that must NOT have changed, because
 * the whole feature moved every localizable route file into a new subtree and
 * the only honest proof that English survived is asking for the English URLs.
 *
 * Redirects are checked with `maxRedirects: 0`: following them would turn a
 * wrong 302 into a passing test.
 */

const ENGLISH_PAGES = [
	'/',
	'/docs',
	'/docs/faq',
	'/docs/whitepaper',
	'/docs/networks-and-fees',
	'/about',
	'/roadmap',
	'/blog',
	'/blog/hello-world',
	'/privacy',
	'/terms',
	'/support',
	'/delete',
	'/registry',
	'/sitemap.xml',
	'/blog/rss.xml'
];

test.describe('English URLs are untouched (FR-009, SC-005)', () => {
	for (const path of ENGLISH_PAGES) {
		test(`${path} still answers 200 with no redirect`, async ({ request }) => {
			const res = await request.get(path, { maxRedirects: 0 });
			expect(res.status(), path).toBe(200);
		});
	}
});

test.describe('the one prefixed locale exists (FR-008)', () => {
	test('/zh renders', async ({ request }) => {
		const res = await request.get('/zh', { maxRedirects: 0 });
		expect(res.status()).toBe(200);
		expect(await res.text()).toContain('<html lang="zh"');
	});

	test('a localized docs page renders', async ({ request }) => {
		const res = await request.get('/zh/docs/faq', { maxRedirects: 0 });
		expect(res.status()).toBe(200);
	});
});

const MUST_404 = [
	// English has exactly one URL, and it is unprefixed.
	'/en',
	'/en/docs',
	// Not a tag, not a language the site ever served.
	'/xx/',
	'/zzz',
	// Outside the locale subtree by R5 — blog and legal stay English-only.
	'/zh/blog',
	'/zh/privacy',
	'/zh/terms',
	'/zh/support',
	'/zh/delete',
	'/zh/registry'
];

test.describe('what must not exist (FR-010, R5)', () => {
	for (const path of MUST_404) {
		test(`${path} is 404`, async ({ request }) => {
			const res = await request.get(path, { maxRedirects: 0 });
			expect(res.status(), path).toBe(404);
		});
	}
});

/**
 * Spec 111 D7/B12: thirteen locales went, but their URLs are in search results,
 * bookmarks and shared links. Each lands on the same page in the language it
 * resolves to — any Chinese tag in Simplified Chinese, the rest in English —
 * and never on a 404.
 */
const MUST_308: [string, string][] = [
	['/ZH', '/zh'],
	['/zh-CN', '/zh'],
	['/zh-Hans', '/zh'],
	['/zh-TW', '/zh'],
	['/zh-TW/docs/faq', '/zh/docs/faq'],
	['/zh-HK/about', '/zh/about'],
	['/zh-Hant', '/zh'],
	['/ja', '/'],
	['/ja/docs/faq', '/docs/faq'],
	['/pt-BR/get-started', '/get-started'],
	['/pt', '/'],
	['/es-MX/roadmap', '/roadmap'],
	['/fr-CA/about', '/about'],
	['/de/chain-setup', '/chain-setup'],
	['/ko', '/'],
	['/ru/docs', '/docs'],
	['/it', '/'],
	['/id', '/'],
	['/tr', '/'],
	['/vi', '/']
];

test.describe('one canonical URL per page, no dead links for removed locales (§Must 308)', () => {
	for (const [from, to] of MUST_308) {
		test(`${from} → ${to}`, async ({ request }) => {
			const res = await request.get(from, { maxRedirects: 0 });
			expect(res.status(), from).toBe(308);
			expect(new URL(res.headers()['location'], 'http://x').pathname, from).toBe(to);
		});
	}

	test('a redirect keeps the campaign query string', async ({ request }) => {
		const res = await request.get('/ja/docs?utm_source=x&ref=y', { maxRedirects: 0 });
		expect(res.status()).toBe(308);
		expect(res.headers()['location']).toContain('utm_source=x');
		expect(res.headers()['location']).toContain('ref=y');
	});

	test('an old locale link ends on a real page', async ({ request }) => {
		const res = await request.get('/zh-TW/docs/faq');
		expect(res.status()).toBe(200);
		expect(await res.text()).toContain('<html lang="zh"');
	});
});

/**
 * Spec 111 D8/D9/D15: Vela is the web wallet. No page offers a store; the
 * phones' and the desktop's association files are gone; `/get-started` keeps
 * its `#extension` anchor (old pages and the retired extension's own notice
 * link to it), now for SignThis's extension, the optional signing path.
 */
test.describe('the web wallet, no stores, no apps or extension of its own (spec 111 D8/D9/D15)', () => {
	for (const path of ['/get-started', '/zh/get-started']) {
		test(`${path} points to SignThis's extension at #extension, and to no store`, async ({
			request
		}) => {
			const html = await (await request.get(path)).text();
			expect(html).toMatch(/id="extension"/);
			expect(html).toContain('docs/signthis-extension');
			expect(html).not.toMatch(/apps\.apple\.com|play\.google\.com|chromewebstore\.google\.com/);
		});
	}

	test('the phones’ and the desktop’s association files are gone', async ({ request }) => {
		expect((await request.get('/.well-known/assetlinks.json')).status()).toBe(404);
		expect((await request.get('/.well-known/apple-app-site-association')).status()).toBe(404);
	});

	// Spec 111 D9: the desktop app is gone. Its download links land on the page
	// that says what Vela is now; its updater's feed address says 410 Gone.
	for (const id of ['macos-arm64', 'windows-x64', 'linux-deb-x64', 'linux-flatpak-arm64']) {
		test(`/download/${id} → /get-started`, async ({ request }) => {
			const res = await request.get(`/download/${id}`, { maxRedirects: 0 });
			expect(res.status()).toBe(308);
			expect(res.headers()['location']).toBe('/get-started');
		});
	}

	// D15: the extension's download link lands on the page that says what to
	// do now; its update feed says 410 Gone and names that page.
	test('/download/extension → /docs/vela-extension', async ({ request }) => {
		const res = await request.get('/download/extension', { maxRedirects: 0 });
		expect(res.status()).toBe(308);
		expect(res.headers()['location']).toBe('/docs/vela-extension');
	});

	test('the extension update feed is 410 Gone, as JSON, naming the page', async ({ request }) => {
		const res = await request.get('/extension/latest.json', { maxRedirects: 0 });
		expect(res.status()).toBe(410);
		const body = await res.json();
		expect(body.error).toBe('gone');
		expect(body.page).toBe('https://getvela.app/docs/vela-extension');
	});

	for (const path of [
		'/docs/vela-extension',
		'/docs/signthis-extension',
		'/zh/docs/vela-extension',
		'/zh/docs/signthis-extension'
	]) {
		test(`${path} is a page`, async ({ request }) => {
			expect((await request.get(path)).status()).toBe(200);
		});
	}

	test('the desktop updater feed address is 410 Gone, as JSON', async ({ request }) => {
		const res = await request.get('/desktop/releases/stable.json', { maxRedirects: 0 });
		expect(res.status()).toBe(410);
		expect((await res.json()).error).toBe('gone');
	});
});

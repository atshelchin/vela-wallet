// End to end: the analytics tracker as it runs on elume.dev, without contacting
// the analytics host. Pages are opened at the production origin (the only one
// the tracker runs on) and answered by the server under test; the tracker is
// the vetted copy (src/lib/analytics/rybbit-script.vetted.txt); its
// configuration and every request it sends are answered here and recorded.
// Nothing reaches the real host, and every other outside request is refused.
import fs from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { analyticsConfig, apiBase, trackingConfigUrl } from '../lib/analytics/analytics.ts';
import { readWorkerVars } from '../lib/server/worker-vars.ts';
import { encodeInspection } from '../lib/ui/deeplink.ts';

const config = analyticsConfig(readWorkerVars(fs.readFileSync('wrangler.jsonc', 'utf8')))!;
const TRACKER = fs.readFileSync('src/lib/analytics/rybbit-script.vetted.txt', 'utf8');
const API = apiBase(config);

const SAFE = {
	type: 'web',
	featureFlagsEnabled: false,
	sessionReplay: false,
	webVitals: false,
	trackErrors: false,
	trackOutbound: false,
	trackUrlParams: true,
	trackInitialPageView: true,
	trackSpaNavigation: true,
	trackButtonClicks: false,
	trackCopy: false,
	trackFormInteractions: false
};

const FROM = '0x1111111111111111111111111111111111111111';
const TO = '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48';
const CALLDATA =
	'0xa9059cbb000000000000000000000000222222222222222222222222222222222222222200000000000000000000000000000000000000000000000000000000000f4240';
const REQUEST = JSON.stringify({
	method: 'eth_sendTransaction',
	params: [{ from: FROM, to: TO, data: CALLDATA, chainId: '0x1' }]
});
const FRAGMENT = encodeInspection({ request: REQUEST });

const CORS = {
	'access-control-allow-origin': config.origin,
	'access-control-allow-methods': 'GET, POST',
	'access-control-allow-headers': 'content-type'
};

interface Seen {
	/** Every URL asked of the analytics host. */
	asked: string[];
	/** Every body posted to it, as sent. */
	posted: { url: string; body: string }[];
}

/**
 * The production origin answered by the server under test; the analytics host
 * answered here: the tracker, then the dashboard configurations in turn (the
 * last one repeated), and a 200 for anything posted.
 */
async function production(page: Page, baseURL: string, answers: object[] = [SAFE]): Promise<Seen> {
	const seen: Seen = { asked: [], posted: [] };
	let configs = 0;
	await page.route(/^https?:\/\//, async (route) => {
		const request = route.request();
		const url = new URL(request.url());
		if (url.origin === config.origin) {
			const headers = { ...request.headers() };
			delete headers.host;
			const response = await route.fetch({
				url: `${baseURL}${url.pathname}${url.search}`,
				headers
			});
			return route.fulfill({ response });
		}
		// The server under test at its own (local) origin: as it is.
		if (url.origin === new URL(baseURL).origin) return route.fallback();
		if (url.href.startsWith(`${API}/`) || url.href === config.script) {
			seen.asked.push(url.href);
			if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
			if (url.href === config.script)
				return route.fulfill({ contentType: 'application/javascript', body: TRACKER });
			if (url.href === trackingConfigUrl(config)) {
				const answer = answers[Math.min(configs++, answers.length - 1)];
				return route.fulfill({ json: answer, headers: CORS });
			}
			seen.posted.push({ url: url.href, body: request.postData() ?? '' });
			return route.fulfill({ json: {}, headers: CORS });
		}
		return route.abort('blockedbyclient');
	});
	return seen;
}

const views = (seen: Seen) =>
	seen.posted
		.filter((p) => p.url === `${API}/track`)
		.map((p) => JSON.parse(p.body) as Record<string, unknown>)
		.filter((b) => b.type === 'pageview');

/** Nothing the request carries, in any form, nor the fragment, in what was sent. */
function expectNothingOfTheRequest(seen: Seen) {
	const sent = [...seen.asked, ...seen.posted.map((p) => p.body)].join('\n');
	for (const part of [
		FRAGMENT,
		FRAGMENT.slice(2, 40),
		'r=',
		'#',
		FROM.slice(2),
		TO.slice(2).toLowerCase(),
		TO.slice(2),
		CALLDATA.slice(2, 40),
		'a9059cbb',
		'eth_sendTransaction'
	])
		expect(sent, part).not.toContain(part);
}

test('a report link: the page view carries the path, never the fragment or the request', async ({
	page,
	baseURL
}) => {
	const seen = await production(page, baseURL!);
	await page.goto(`${config.origin}/inspect#${FRAGMENT}`);
	await expect.poll(() => views(seen).length, { timeout: 15000 }).toBeGreaterThan(0);
	// Elume rewrites its fragment (open steps, the request shown): each rewrite is another page view.
	await page.evaluate(() => {
		location.hash = `facts&${location.hash.slice(1)}`;
	});
	await page.waitForTimeout(2000);
	const all = views(seen);
	expect(all.length).toBeGreaterThan(0);
	for (const v of all) {
		expect(v).toMatchObject({
			site_id: config.siteId,
			hostname: new URL(config.origin).hostname,
			pathname: '/inspect',
			querystring: '',
			referrer: ''
		});
		expect(Object.keys(v).sort()).toEqual(
			[
				'_bs',
				'_bsm',
				'event_name',
				'hostname',
				'language',
				'page_title',
				'pathname',
				'querystring',
				'referrer',
				'screenHeight',
				'screenWidth',
				'site_id',
				'type'
			].sort()
		);
	}
	expectNothingOfTheRequest(seen);
	// Only the tracker, its configuration and page views were asked for.
	expect(
		seen.asked.filter(
			(u) => u !== config.script && u !== trackingConfigUrl(config) && u !== `${API}/track`
		)
	).toEqual([]);
});

test('the sign-in return: its state parameter is never sent', async ({ page, baseURL }) => {
	const seen = await production(page, baseURL!);
	const state = 'c0ffee00c0ffee00c0ffee00c0ffee00';
	// (Once `?lang=en` rode along to be kept; a language is now in the path, and `?lang=` redirects.)
	await page.goto(`${config.origin}/account?sub3state=${state}#sub3_error=Cancelled`);
	await expect.poll(() => views(seen).length, { timeout: 15000 }).toBeGreaterThan(0);
	await page.waitForTimeout(1000);
	for (const v of views(seen)) {
		expect(v.pathname).toBe('/account');
		expect(v.querystring).toBe('');
	}
	const sent = [...seen.asked, ...seen.posted.map((p) => p.body)].join('\n');
	expect(sent).not.toContain(state);
	expect(sent).not.toContain('sub3');
});

test('a dashboard with session replay (or outbound links) on: the tracker is not loaded', async ({
	browser,
	baseURL
}) => {
	const withoutCopy: Record<string, unknown> = { ...SAFE };
	delete withoutCopy.trackCopy;
	for (const answer of [
		{ ...SAFE, sessionReplay: true },
		{ ...SAFE, trackOutbound: true },
		// A setting left out is not "off" (the tracker's own default may be on).
		withoutCopy
	]) {
		const context = await browser.newContext();
		const page = await context.newPage();
		const seen = await production(page, baseURL!, [answer]);
		await page.goto(`${config.origin}/inspect#${FRAGMENT}`);
		await expect.poll(() => seen.asked.length, { timeout: 15000 }).toBeGreaterThan(0);
		await page.waitForTimeout(1500);
		expect(seen.asked).toEqual([trackingConfigUrl(config)]);
		expect(seen.posted).toEqual([]);
		await page.unrouteAll({ behavior: 'ignoreErrors' });
		await context.close();
	}
});

test('replay switched on after the check: its recorder cannot load, nothing is recorded', async ({
	page,
	baseURL
}) => {
	// Our check sees page views only; the tracker's own read, a moment later, sees replay on.
	const seen = await production(page, baseURL!, [SAFE, { ...SAFE, sessionReplay: true }]);
	await page.goto(`${config.origin}/inspect#${FRAGMENT}`);
	await expect.poll(() => views(seen).length, { timeout: 15000 }).toBeGreaterThan(0);
	await page.waitForTimeout(6000);
	expect(seen.asked.filter((u) => u.endsWith('/replay.js'))).toEqual([]);
	expect(seen.posted.filter((p) => p.url.includes('/session-replay/'))).toEqual([]);
	expect(await page.evaluate(() => 'rrweb' in window)).toBe(false);
	// And were the tracker to ask for its recorder anyway, the CSP refuses it before any request.
	const violated = await page.evaluate(
		(src) =>
			new Promise<string>((resolve) => {
				document.addEventListener('securitypolicyviolation', (e) => resolve(e.blockedURI), {
					once: true
				});
				const s = document.createElement('script');
				s.src = src;
				s.onload = () => resolve('loaded');
				document.head.appendChild(s);
			}),
		`${API}/replay.js`
	);
	expect(violated).toBe(`${API}/replay.js`);
	expect(seen.asked.filter((u) => u.endsWith('/replay.js'))).toEqual([]);
});

test('never loaded with Global Privacy Control, the opt-out, in /embed, or off the production origin', async ({
	browser,
	baseURL
}) => {
	test.setTimeout(240000);
	const cases: [string, string, (() => void) | null][] = [
		[
			'GPC',
			`${config.origin}/inspect`,
			() => Object.defineProperty(Navigator.prototype, 'globalPrivacyControl', { get: () => true })
		],
		['opt-out', `${config.origin}/inspect`, () => localStorage.setItem('disable-rybbit', '1')],
		['embed', `${config.origin}/embed#${FRAGMENT}`, null],
		['local', `${baseURL}/inspect#${FRAGMENT}`, null]
	];
	for (const [name, url, init] of cases) {
		const context = await browser.newContext();
		const tab = await context.newPage();
		if (init) await tab.addInitScript(init);
		const seen = await production(tab, baseURL!);
		await tab.goto(url);
		await tab.waitForTimeout(2500);
		expect(seen.asked, name).toEqual([]);
		await tab.unrouteAll({ behavior: 'ignoreErrors' });
		await context.close();
	}
});

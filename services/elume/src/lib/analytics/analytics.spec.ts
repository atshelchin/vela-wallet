// The analytics tag: where it loads, with which attributes, and the assumptions
// about the vetted tracker (rybbit-script.vetted.txt) that the limits rest on.
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { readWorkerVars } from '../server/worker-vars.ts';
import {
	COUNTED,
	OPT_OUT_KEY,
	REQUIRED_OFF,
	SKIP_PATTERNS,
	VETTED,
	analyticsConfig,
	decide,
	resetForTests,
	scriptAttributes,
	startAnalytics,
	trackingConfigUrl,
	unsafeFeatures,
	type Visit
} from './analytics.ts';

const root = (file: string) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
const TRACKER = readFileSync(new URL('./rybbit-script.vetted.txt', import.meta.url), 'utf8');

const VARS = {
	PUBLIC_ANALYTICS_SCRIPT: 'https://tj.appsdata.org/api/script.js',
	PUBLIC_ANALYTICS_SITE_ID: '24ae5b823698',
	PUBLIC_ANALYTICS_ORIGIN: 'https://elume.dev'
};
const CONFIG = analyticsConfig(VARS)!;
const SAFE_ANSWER = {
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

const visit = (over: Partial<Visit> = {}): Visit => ({
	origin: 'https://elume.dev',
	pathname: '/inspect',
	search: '',
	referrer: '',
	gpc: false,
	dnt: false,
	optedOut: false,
	...over
});

/** The tracker's own test for a `re:` skip pattern (`new RegExp(pattern.slice(3)).test(path)`). */
const skipped = (pathname: string) =>
	SKIP_PATTERNS.some((p) => p.startsWith('re:') && new RegExp(p.slice(3)).test(pathname));

describe('the settings', () => {
	it('the Worker configuration holds the owner’s values for production', () => {
		const vars = readWorkerVars(root('wrangler.jsonc'));
		expect(analyticsConfig(vars)).toEqual({
			script: 'https://tj.appsdata.org/api/script.js',
			siteId: '24ae5b823698',
			origin: 'https://elume.dev'
		});
	});

	it('none, or any one missing or malformed: no analytics', () => {
		expect(analyticsConfig({})).toBeNull();
		for (const name of Object.keys(VARS)) {
			expect(analyticsConfig({ ...VARS, [name]: '' }), name).toBeNull();
		}
		for (const script of [
			'http://tj.appsdata.org/api/script.js',
			'https://tj.appsdata.org/api/script.js?v=1',
			'https://tj.appsdata.org/api/tracker.js',
			'https://tj.appsdata.org/script.js/api/script.js',
			'https://user@tj.appsdata.org/api/script.js'
		]) {
			expect(analyticsConfig({ ...VARS, PUBLIC_ANALYTICS_SCRIPT: script }), script).toBeNull();
		}
		for (const origin of ['http://elume.dev', 'https://elume.dev/', 'elume.dev']) {
			expect(analyticsConfig({ ...VARS, PUBLIC_ANALYTICS_ORIGIN: origin }), origin).toBeNull();
		}
		expect(analyticsConfig({ ...VARS, PUBLIC_ANALYTICS_SITE_ID: '"><script>' })).toBeNull();
	});

	it('the tracking configuration URL is derived as the tracker derives it', () => {
		expect(trackingConfigUrl(CONFIG)).toBe(
			'https://tj.appsdata.org/api/site/tracking-config/24ae5b823698'
		);
	});
});

describe('the tag', () => {
	it('has exactly these attributes', () => {
		expect(scriptAttributes(CONFIG)).toEqual({
			src: 'https://tj.appsdata.org/api/script.js',
			'data-site-id': '24ae5b823698',
			'data-skip-patterns': JSON.stringify(SKIP_PATTERNS),
			'data-replay-sample-rate': '0'
		});
	});

	it('the skip pattern lets through only the counted pages', () => {
		for (const p of [
			'/',
			'/inspect',
			'/scan',
			'/cases',
			'/cases/bybit-2025',
			'/privacy',
			'/docs',
			'/account'
		])
			expect(skipped(p), p).toBe(false);
		for (const p of [
			'/embed',
			'/demo/playwright',
			'/inspect/',
			'/nope',
			// A fragment beginning with "#/" replaces the path: never one of these.
			'/r=eyJyZXF1ZXN0Ijoi',
			'/inspect&r=eyJyZXF1ZXN0Ijoi',
			'/0x1111111111111111111111111111111111111111',
			'/cases/Bybit',
			'/cases/x/y'
		])
			expect(skipped(p), p).toBe(true);
	});

	it('every page route is counted, except /embed and the scaffold’s /demo', () => {
		const routes = path.join(new URL('../../routes', import.meta.url).pathname);
		const pages: string[] = [];
		const walk = (dir: string) => {
			for (const name of readdirSync(dir)) {
				const full = path.join(dir, name);
				if (statSync(full).isDirectory()) walk(full);
				else if (name === '+page.svelte') pages.push(path.relative(routes, dir));
			}
		};
		walk(routes);
		const paths = pages.map((p) => `/${p}`.replace(/\/$/, '') || '/');
		const sample = (p: string) => p.replace('[id]', 'bybit-2025');
		expect(paths.filter((p) => !/^\/(embed|demo)/.test(p) && !COUNTED.test(sample(p)))).toEqual([]);
		expect(paths.filter((p) => /^\/(embed|demo)/.test(p) && COUNTED.test(p))).toEqual([]);
	});
	it('counts the same pages under a live locale’s prefix, and nothing under another', () => {
		for (const p of ['/zh-hans', '/zh-hans/cases', '/zh-hans/cases/bybit-2025', '/zh-hans/account'])
			expect(COUNTED.test(p), p).toBe(true);
		for (const p of ['/zh-hans/', '/zh-hans/embed', '/ja/cases', '/zh-tw', '/xx/cases'])
			expect(COUNTED.test(p), p).toBe(false);
	});
});

describe('where it loads', () => {
	it('on the production origin, on a counted page, with safe parameters', () => {
		expect(decide(CONFIG, visit())).toBe('load');
		expect(decide(CONFIG, visit({ pathname: '/', search: '?lang=zh&utm_source=x' }))).toBe('load');
		expect(decide(CONFIG, visit({ pathname: '/cases', search: '?shelf=classic' }))).toBe('load');
	});

	it('nowhere without the settings, nor on another origin', () => {
		expect(decide(null, visit())).toBe('never');
		for (const origin of [
			'http://localhost:5173',
			'http://localhost:4173',
			'http://127.0.0.1:4173',
			'https://elume-dev.someone.workers.dev',
			'https://abc123-elume-dev.someone.workers.dev',
			'http://elume.dev',
			'https://www.elume.dev'
		])
			expect(decide(CONFIG, visit({ origin })), origin).toBe('never');
	});

	it('never in /embed', () => {
		expect(decide(CONFIG, visit({ pathname: '/embed' }))).not.toBe('load');
		expect(decide(CONFIG, visit({ pathname: '/embed/x' }))).not.toBe('load');
	});

	it('honours Global Privacy Control, Do Not Track and the tracker’s opt-out', () => {
		expect(decide(CONFIG, visit({ gpc: true }))).toBe('never');
		expect(decide(CONFIG, visit({ dnt: true }))).toBe('never');
		expect(decide(CONFIG, visit({ optedOut: true }))).toBe('never');
	});

	it('waits while the URL carries the sign-in state (or any parameter not known safe)', () => {
		expect(decide(CONFIG, visit({ pathname: '/account', search: '?sub3state=ab12' }))).toBe(
			'later'
		);
		expect(decide(CONFIG, visit({ search: '?lang=en&sub3state=ab12' }))).toBe('later');
		expect(decide(CONFIG, visit({ search: '?request=0x1111' }))).toBe('later');
		expect(decide(CONFIG, visit({ pathname: '/nope' }))).toBe('later');
	});

	it('never on a page whose referrer carries the sign-in state', () => {
		const referrer =
			'https://sub3.dev/sandbox/login?return=https%3A%2F%2Felume.dev%2Faccount%3Fsub3state%3Dab12';
		expect(decide(CONFIG, visit({ referrer }))).toBe('never');
	});
});

describe('the dashboard check', () => {
	it('every feature beyond page views must be explicitly off', () => {
		expect(unsafeFeatures(SAFE_ANSWER)).toEqual([]);
		for (const key of REQUIRED_OFF) {
			expect(unsafeFeatures({ ...SAFE_ANSWER, [key]: true }), key).toEqual([key]);
			const { [key]: _gone, ...without } = SAFE_ANSWER as Record<string, unknown>;
			void _gone;
			expect(unsafeFeatures(without), `${key} missing`).toEqual([key]);
		}
		expect(unsafeFeatures(null)).toEqual([...REQUIRED_OFF]);
		expect(unsafeFeatures('ok')).toEqual([...REQUIRED_OFF]);
	});
});

/** A browser just enough for startAnalytics. */
function fakeWindow(over: Partial<Visit> = {}, answer: unknown = SAFE_ANSWER) {
	const v = visit(over);
	const head: Element[] = [];
	const asked: string[] = [];
	const storage = new Map<string, string>(v.optedOut ? [[OPT_OUT_KEY, '1']] : []);
	const win = {
		location: { origin: v.origin, pathname: v.pathname, search: v.search },
		navigator: { globalPrivacyControl: v.gpc, doNotTrack: v.dnt ? '1' : null },
		localStorage: { getItem: (k: string) => storage.get(k) ?? null },
		document: {
			referrer: v.referrer,
			createElement: () => {
				const attrs: Record<string, string> = {};
				return {
					attrs,
					setAttribute: (k: string, value: string) => (attrs[k] = value)
				};
			},
			head: { appendChild: (el: Element) => head.push(el) }
		},
		setTimeout: (fn: () => void, ms: number) => setTimeout(fn, ms),
		clearTimeout: (t: ReturnType<typeof setTimeout>) => clearTimeout(t),
		fetch: vi.fn(async (url: string) => {
			asked.push(url);
			return new Response(JSON.stringify(answer), { status: 200 });
		})
	};
	return { win: win as unknown as Window, head: head as unknown as { attrs: object }[], asked };
}

const settle = () => new Promise((r) => setTimeout(r, 20));

describe('startAnalytics', () => {
	afterEach(() => resetForTests());

	it('with the settings, on elume.dev: one tag in <head>, with the exact attributes', async () => {
		const { win, head, asked } = fakeWindow();
		startAnalytics(CONFIG, win);
		startAnalytics(CONFIG, win);
		await settle();
		expect(asked).toEqual([trackingConfigUrl(CONFIG)]);
		expect(head.map((el) => el.attrs)).toEqual([scriptAttributes(CONFIG)]);
	});

	it('without the settings: no tag, nothing asked', async () => {
		const { win, head, asked } = fakeWindow();
		startAnalytics(null, win);
		await settle();
		expect(head).toEqual([]);
		expect(asked).toEqual([]);
	});

	it.each([
		['/embed', { pathname: '/embed' }],
		['localhost', { origin: 'http://localhost:4173' }],
		['Global Privacy Control', { gpc: true }],
		['Do Not Track', { dnt: true }],
		['the opt-out', { optedOut: true }],
		['the sign-in state', { pathname: '/account', search: '?sub3state=ab12' }]
	] as [string, Partial<Visit>][])('%s: no tag, nothing asked', async (_, over) => {
		const { win, head, asked } = fakeWindow(over);
		startAnalytics(CONFIG, win);
		await settle();
		expect(head).toEqual([]);
		expect(asked).toEqual([]);
	});

	it('a dashboard with more than page views on: asked, but no tag', async () => {
		const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
		const { win, head, asked } = fakeWindow({}, { ...SAFE_ANSWER, trackOutbound: true });
		startAnalytics(CONFIG, win);
		await settle();
		expect(asked).toHaveLength(1);
		expect(head).toEqual([]);
		expect(warn).toHaveBeenCalledWith(expect.stringContaining('trackOutbound'));
		warn.mockRestore();
	});

	it('after waiting for the sign-in state to go: loads on the next navigation', async () => {
		const { win, head } = fakeWindow({ pathname: '/account', search: '?sub3state=ab12' });
		startAnalytics(CONFIG, win);
		await settle();
		expect(head).toEqual([]);
		(win.location as { search: string }).search = '';
		startAnalytics(CONFIG, win);
		await settle();
		expect(head).toHaveLength(1);
	});
});

describe('the vetted tracker (what these limits assume; check again when it changes)', () => {
	it('is the copy recorded', () => {
		expect(TRACKER.length).toBe(VETTED.bytes);
		expect(createHash('sha256').update(TRACKER).digest('hex')).toBe(VETTED.sha256);
	});

	it('derives its API host from its src, and reads the dashboard configuration', () => {
		expect(TRACKER).toContain('e.split("/script.js")[0]');
		expect(TRACKER).toContain('/site/tracking-config/${r}');
	});

	it('honours the opt-out key before doing anything', () => {
		expect(TRACKER).toContain(
			't=`disable-${e}`;if(window.__RYBBIT_OPTOUT__||localStorage.getItem(t)!==null)'
		);
	});

	it('skips a path for every event, sends the path from a fragment only when it begins with "#/"', () => {
		expect(TRACKER).toContain(
			'e.hash&&e.hash.startsWith("#/")&&(t=e.hash.substring(1)),$(t,this.config.skipPatterns))'
		);
		expect(TRACKER).toContain('if(n.startsWith("re:"))');
	});

	it('loads no recorder at a replay sample rate of 0, and loads it as a separate script', () => {
		expect(TRACKER).toContain('n.getAttribute("data-replay-sample-rate")');
		expect(TRACKER).toContain('if(n<=0)return!1');
		expect(TRACKER).toContain('r.src=`${this.config.analyticsHost}/replay.js`');
	});
});

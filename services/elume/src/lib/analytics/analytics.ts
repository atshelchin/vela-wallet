/**
 * Page-view statistics for elume.dev: the owner's Rybbit tracker
 * (`<script src=".../api/script.js" data-site-id="...">`), loaded only where
 * every promise of the privacy page stays true. Plain code, no SvelteKit
 * imports: the root layout, vite.config.ts (the CSP), the unit tests and the
 * e2e test all use it.
 *
 * The settings come from the Worker configuration (wrangler.jsonc `vars`,
 * read at build time by vite.config.ts: prerendered pages and the CSP are
 * built then, so a runtime-only value could not reach them):
 * - `PUBLIC_ANALYTICS_SCRIPT`: the tracker's URL, https, ending in `/script.js`
 *   (the tracker derives its API host from it, so it must be unambiguous);
 * - `PUBLIC_ANALYTICS_SITE_ID`: its site id;
 * - `PUBLIC_ANALYTICS_ORIGIN`: the one origin it may run on (production).
 * Any of them missing or malformed: no analytics anywhere (fail closed).
 *
 * The tracker is loaded (once per page) only when all of these hold:
 * - the page's origin is exactly `PUBLIC_ANALYTICS_ORIGIN` (never localhost,
 *   `vite dev`, the e2e suite, a preview URL or someone else's deployment);
 * - the page is not /embed (it runs inside other people's pages);
 * - the browser sends no Global Privacy Control or Do Not Track signal, and
 *   the tracker's own opt-out (`localStorage['disable-rybbit']`) is not set;
 * - the path is one of the pages counted (COUNTED) and every query parameter
 *   is one known to be safe (SAFE_PARAMS): the sign-in return's `sub3state`
 *   is not, so a page carrying it waits until it is gone;
 * - the referrer does not carry the sign-in state (a sign-in page whose own
 *   referrer policy sent its full URL, with our return URL in it);
 * - the dashboard's tracking configuration (the same public answer the
 *   tracker reads) has every feature beyond page views turned off
 *   (REQUIRED_OFF): otherwise the tracker is not loaded at all.
 * And the tag itself skips any path outside COUNTED (a fragment beginning
 * with `#/` would otherwise replace the path) and sets session replay's
 * sample rate to 0; the CSP allows exactly the script's URL, so replay's
 * separate `replay.js` could not load either.
 */
import { LIVE_LOCALES, REGISTRY } from '#lib/locale/registry.ts';

/** The settings as read: strings, maybe missing. */
export type AnalyticsVars = Partial<Record<string, unknown>>;

export interface AnalyticsConfig {
	/** The tracker's exact URL. */
	script: string;
	siteId: string;
	/** The one origin the tracker may run on. */
	origin: string;
}

/** The tracker as vetted for this integration (read in full; behaviour described in docs/product-plan.md). */
export const VETTED = {
	url: 'https://tj.appsdata.org/api/script.js',
	lastModified: 'Mon, 27 Jul 2026 00:27:00 GMT',
	etag: 'W/"806b-19fa0f7c420"',
	bytes: 32875,
	/** Of the copy kept for the e2e test (rybbit-script.vetted.txt). */
	sha256: 'a1b1c77ef96698a9f70217ab0dea5329fbf90cef23ded2f3977e99bc28c62461'
} as const;

const SCRIPT_FILE = '/script.js';

/** The settings, validated; null (no analytics) when any is missing or malformed. */
export function analyticsConfig(vars: AnalyticsVars): AnalyticsConfig | null {
	const text = (name: string) => {
		const v = vars[name];
		return typeof v === 'string' ? v.trim() : '';
	};
	const script = text('PUBLIC_ANALYTICS_SCRIPT');
	const siteId = text('PUBLIC_ANALYTICS_SITE_ID');
	const origin = text('PUBLIC_ANALYTICS_ORIGIN');
	if (!script || !siteId || !origin) return null;
	if (!/^[A-Za-z0-9_-]{1,64}$/.test(siteId)) return null;
	try {
		const s = new URL(script);
		const o = new URL(origin);
		if (s.protocol !== 'https:' || s.username || s.password || s.search || s.hash) return null;
		if (s.href !== script) return null;
		// The tracker takes everything before the first "/script.js" as its API host.
		if (
			!s.pathname.endsWith(SCRIPT_FILE) ||
			script.indexOf(SCRIPT_FILE) !== script.length - SCRIPT_FILE.length
		)
			return null;
		if (o.protocol !== 'https:' || o.origin !== origin) return null;
	} catch {
		return null;
	}
	return { script, siteId, origin };
}

/** The tracker's API base, derived exactly as the tracker derives it from its own `src`. */
export const apiBase = (config: AnalyticsConfig) => config.script.split(SCRIPT_FILE)[0];

/** The public tracking configuration the tracker reads at start (GET, no credentials). */
export const trackingConfigUrl = (config: AnalyticsConfig) =>
	`${apiBase(config)}/site/tracking-config/${config.siteId}`;

/**
 * The pages counted, as the tracker sees their path, in English or under a live locale's prefix
 * ("/zh-hans/cases"; #lib/locale/registry.ts). Anything else (a 404, a path made from a `#/…`
 * fragment, a route added later, a locale not live) is never sent. /embed and the scaffold's
 * /demo are left out on purpose.
 */
const LIVE_PREFIXES = LIVE_LOCALES.map((l) => REGISTRY[l].prefix).filter(Boolean);
const PAGES =
	'\\/|\\/inspect|\\/scan|\\/cases|\\/cases\\/[a-z0-9-]{1,80}|\\/privacy|\\/docs|\\/account';
const PREFIXED = LIVE_PREFIXES.length
	? `|(?:\\/(?:${LIVE_PREFIXES.join('|')}))(?:${PAGES.replace('\\/|', '')})?`
	: '';
export const COUNTED = new RegExp(`^(?:${PAGES}${PREFIXED})$`);

/** The tracker's `data-skip-patterns` entry (`re:` + a regular expression): skips every path not COUNTED. */
export const SKIP_PATTERNS = [`re:^(?!${COUNTED.source.slice(1, -1)}$)`];

/**
 * Query parameters a page view may carry (the tracker sends the query string
 * when the dashboard's "URL parameters" is on): Elume's own interface
 * choices, and campaign tags. Any other one (the sign-in return's
 * `sub3state` first) keeps the tracker from loading on that URL.
 */
export const SAFE_PARAMS: ReadonlySet<string> = new Set([
	'lang',
	'view',
	'mode',
	'shelf',
	'settings',
	'utm_source',
	'utm_medium',
	'utm_campaign',
	'utm_term',
	'utm_content'
]);

/** The tracker's own opt-out: any value under this key (its default namespace) and it sends nothing. */
export const OPT_OUT_KEY = 'disable-rybbit';

/**
 * Dashboard features that must be explicitly off, or the tracker is not
 * loaded: each would send more than a page view (session replay: the page's
 * DOM and its full URL with the fragment; outbound links: the link's URL and
 * text, which can carry an address; errors: messages and stacks, which can
 * quote pasted text; button clicks: button text; copy: the copied text;
 * form interactions: field names and form actions; web vitals: timings;
 * feature flags: the visitor id and the query string).
 */
export const REQUIRED_OFF = [
	'sessionReplay',
	'trackOutbound',
	'trackErrors',
	'trackButtonClicks',
	'trackCopy',
	'trackFormInteractions',
	'webVitals',
	'featureFlagsEnabled'
] as const;

/** The dashboard features that are not explicitly off (all of them for an answer that is not an object). */
export function unsafeFeatures(answer: unknown): string[] {
	if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return [...REQUIRED_OFF];
	const a = answer as Record<string, unknown>;
	return REQUIRED_OFF.filter((key) => a[key] !== false);
}

/** The tag's exact attributes. */
export function scriptAttributes(config: AnalyticsConfig): Record<string, string> {
	return {
		src: config.script,
		'data-site-id': config.siteId,
		'data-skip-patterns': JSON.stringify(SKIP_PATTERNS),
		// The tracker loads no recorder at a sample rate of 0, whatever the dashboard says.
		'data-replay-sample-rate': '0'
	};
}

export const isEmbed = (pathname: string) =>
	pathname === '/embed' || pathname.startsWith('/embed/');

/** What the page knows when deciding. */
export interface Visit {
	origin: string;
	pathname: string;
	search: string;
	referrer: string;
	/** `navigator.globalPrivacyControl === true`. */
	gpc: boolean;
	/** `navigator.doNotTrack` / `window.doNotTrack` is "1" or "yes". */
	dnt: boolean;
	/** The tracker's opt-out is set (or storage is refused). */
	optedOut: boolean;
}

/** `load`; `never` for this page load; `later`: not on this URL, perhaps after the next navigation. */
export type Decision = 'load' | 'never' | 'later';

export function decide(config: AnalyticsConfig | null, visit: Visit): Decision {
	if (!config || visit.origin !== config.origin) return 'never';
	if (visit.gpc || visit.dnt || visit.optedOut) return 'never';
	if (visit.referrer.includes('sub3state')) return 'never';
	if (isEmbed(visit.pathname)) return 'later';
	if (!COUNTED.test(visit.pathname)) return 'later';
	const names = [...new URLSearchParams(visit.search).keys()];
	if (!names.every((name) => SAFE_PARAMS.has(name))) return 'later';
	return 'load';
}

/** The browser's side of a visit. */
export function visitOf(win: Window): Visit {
	const nav = win.navigator as Navigator & { globalPrivacyControl?: boolean };
	const dntValue = String(
		nav.doNotTrack ?? (win as unknown as { doNotTrack?: string }).doNotTrack ?? ''
	);
	let optedOut: boolean;
	try {
		optedOut =
			win.localStorage.getItem(OPT_OUT_KEY) !== null ||
			!!(win as unknown as { __RYBBIT_OPTOUT__?: unknown }).__RYBBIT_OPTOUT__;
	} catch {
		// The tracker cannot read its opt-out (and would throw): nothing is loaded.
		optedOut = true;
	}
	return {
		origin: win.location.origin,
		pathname: win.location.pathname,
		search: win.location.search,
		referrer: win.document.referrer,
		gpc: nav.globalPrivacyControl === true,
		dnt: dntValue === '1' || dntValue === 'yes',
		optedOut
	};
}

/** Appends the tag to `<head>`. */
export function insertScript(doc: Document, config: AnalyticsConfig): HTMLScriptElement {
	const el = doc.createElement('script');
	for (const [name, value] of Object.entries(scriptAttributes(config)))
		el.setAttribute(name, value);
	doc.head.appendChild(el);
	return el;
}

let state: 'idle' | 'checking' | 'done' = 'idle';

/**
 * Called after every navigation (and the first render): loads the tracker
 * once, when `decide` says so and the dashboard has only page views on.
 * Runs after the current task, so every component's mount (the sign-in
 * return clearing its state parameter) has run first.
 */
export function startAnalytics(config: AnalyticsConfig | null, win: Window = window): void {
	if (!config || state !== 'idle') return;
	win.setTimeout(() => void attempt(config, win), 0);
}

async function attempt(config: AnalyticsConfig, win: Window) {
	if (state !== 'idle') return;
	const decision = decide(config, visitOf(win));
	if (decision === 'never') state = 'done';
	if (decision !== 'load') return;
	state = 'checking';
	try {
		const answer = await fetchJson(win, trackingConfigUrl(config));
		const unsafe = unsafeFeatures(answer);
		if (unsafe.length) {
			console.warn(`[analytics] not loaded: the dashboard has ${unsafe.join(', ')} on`);
			return;
		}
		// The URL may have changed while waiting: decided again.
		if (decide(config, visitOf(win)) !== 'load') {
			state = 'idle';
			return;
		}
		insertScript(win.document, config);
	} catch {
		// Unreachable or unreadable: not loaded on this page load.
	} finally {
		if (state === 'checking') state = 'done';
	}
}

async function fetchJson(win: Window, url: string): Promise<unknown> {
	const controller = new AbortController();
	const timer = win.setTimeout(() => controller.abort(), 4000);
	try {
		const response = await win.fetch(url, {
			credentials: 'omit',
			referrerPolicy: 'no-referrer',
			cache: 'no-store',
			signal: controller.signal
		});
		if (!response.ok) throw new Error(String(response.status));
		return await response.json();
	} finally {
		win.clearTimeout(timer);
	}
}

/** Tests only: forget that the tracker was loaded. */
export function resetForTests() {
	state = 'idle';
}

/**
 * What the server answers about a request's locale before and after rendering: the redirects
 * (status, Location, no fragment, query kept) and the headers (Content-Language, noindex).
 */
import { describe, expect, it } from 'vitest';
import { REGISTRY, type LocaleCode } from '#lib/locale/registry.ts';
import { localeRedirect, withLocaleHeaders, zoneOfCookie } from './locale-request.ts';

const at = (path: string) => new URL(`https://elume.dev${path}`);
const html = () => new Response('<html></html>', { headers: { 'content-type': 'text/html' } });

/**
 * One row marked `planned` for the length of a test. No locale is planned today; the refusal of a
 * locale the registry knows but does not serve still has to hold for the next one.
 */
function whilePlanned<T>(code: LocaleCode, run: () => T): T {
	const row = REGISTRY[code] as { status: string };
	const was = row.status;
	row.status = 'planned';
	try {
		return run();
	} finally {
		row.status = was;
	}
}

describe('redirects', () => {
	it('?lang=zh: 301 to the Simplified Chinese page, the rest of the query kept', () => {
		const r = localeRedirect(at('/cases?shelf=incident&lang=zh'))!;
		expect(r.status).toBe(301);
		expect(r.headers.get('location')).toBe('/zh-hans/cases?shelf=incident');
		expect(r.headers.get('cache-control')).toBeNull();
	});
	it('a planned locale’s page: 307 to the English page, never cached', () => {
		const r = whilePlanned('tr', () => localeRedirect(at('/tr/cases/bybit-2025'))!);
		expect(r.status).toBe(307);
		expect(r.headers.get('location')).toBe('/cases/bybit-2025');
		expect(r.headers.get('cache-control')).toBe('no-store');
		expect(whilePlanned('it', () => localeRedirect(at('/cases?lang=it'))!.status)).toBe(307);
		// A code the registry does not have.
		expect(localeRedirect(at('/cases?lang=pl'))!.status).toBe(307);
		// Served (preview): no redirect.
		expect(localeRedirect(at('/tr/cases/bybit-2025'))).toBeNull();
	});
	it('a served page without lang: no redirect', () => {
		expect(localeRedirect(at('/zh-hans/cases'))).toBeNull();
		expect(localeRedirect(at('/'))).toBeNull();
		expect(localeRedirect(at('/embed?lang=zh'))).toBeNull();
	});
});

describe('headers', () => {
	it('Content-Language on pages, the registry’s full tag', () => {
		expect(withLocaleHeaders(html(), at('/zh-hans/cases')).headers.get('content-language')).toBe(
			'zh-Hans-CN'
		);
		expect(withLocaleHeaders(html(), at('/cases')).headers.get('content-language')).toBe('en');
		const json = new Response('{}', { headers: { 'content-type': 'application/json' } });
		expect(
			withLocaleHeaders(json, at('/api/v1/config')).headers.get('content-language')
		).toBeNull();
	});
	it('X-Robots-Tag: noindex where a page may not be indexed, and on the API', () => {
		const robots = (p: string) => withLocaleHeaders(html(), at(p)).headers.get('x-robots-tag');
		expect(robots('/account')).toBe('noindex');
		expect(robots('/zh-hans/scan')).toBe('noindex');
		expect(robots('/inspect?view=full')).toBe('noindex');
		expect(robots('/api/v1/tables.json')).toBe('noindex');
		expect(robots('/cases')).toBeNull();
		expect(robots('/zh-hans')).toBeNull();
	});
	it('an immutable response is copied, not dropped', () => {
		const frozen = new Response('<html></html>', { headers: { 'content-type': 'text/html' } });
		Object.defineProperty(frozen, 'headers', {
			value: new Proxy(frozen.headers, {
				get(t, k) {
					if (k === 'set')
						return () => {
							throw new TypeError('immutable');
						};
					const v = Reflect.get(t, k);
					return typeof v === 'function' ? v.bind(t) : v;
				}
			})
		});
		const out = withLocaleHeaders(frozen, at('/account'));
		expect(out.headers.get('x-robots-tag')).toBe('noindex');
	});
});

describe('the time zone cookie', () => {
	it('only an IANA zone `Intl` knows; anything else is ignored (the render says UTC)', () => {
		expect(zoneOfCookie('Asia/Taipei')).toBe('Asia/Taipei');
		expect(zoneOfCookie('Europe/Berlin')).toBe('Europe/Berlin');
		expect(zoneOfCookie('<script>')).toBeUndefined();
		expect(zoneOfCookie('Mars/Olympus')).toBeUndefined();
		expect(zoneOfCookie(undefined)).toBeUndefined();
	});
});

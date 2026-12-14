// The security headers: per route, and the same set in the hook and in _headers.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMON_HEADERS, NO_FRAMING_CSP, withSecurityHeaders } from './headers.ts';
import { cspDirectives, inlineScriptHashes } from './security.ts';
import { readWorkerVars } from './worker-vars.ts';
import { analyticsConfig } from '#lib/analytics/analytics.ts';

const root = (file: string) => readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');

describe('withSecurityHeaders', () => {
	it.each(['/', '/inspect', '/cases', '/scan', '/account', '/docs', '/api/v1/config'])(
		'%s: the common set, and may not be framed',
		(path) => {
			const r = withSecurityHeaders(
				new Response('x', { headers: { 'content-security-policy': "default-src 'self'" } }),
				path
			);
			for (const [name, value] of Object.entries(COMMON_HEADERS))
				expect(r.headers.get(name)).toBe(value);
			expect(r.headers.get('x-frame-options')).toBe('DENY');
			// The page's own policy is kept; the framing rule is a second policy.
			expect(r.headers.get('content-security-policy')).toBe(
				`default-src 'self', ${NO_FRAMING_CSP}`
			);
		}
	);

	it('/embed: the common set, and may be framed', () => {
		const r = withSecurityHeaders(new Response('x'), '/embed');
		expect(r.headers.get('permissions-policy')).toBe(
			'camera=(self), microphone=(), geolocation=()'
		);
		expect(r.headers.get('x-frame-options')).toBeNull();
		expect(r.headers.get('content-security-policy')).toBeNull();
	});

	it('keeps sub3’s popup handshake possible (never COOP same-origin)', () => {
		expect(COMMON_HEADERS['cross-origin-opener-policy']).toBe('same-origin-allow-popups');
	});

	it('copies a response whose headers are immutable', () => {
		const frozen = Response.redirect('https://elume.test/', 302);
		const r = withSecurityHeaders(frozen, '/');
		expect(r.headers.get('x-frame-options')).toBe('DENY');
		expect(r.status).toBe(302);
	});
});

describe('_headers (static and prerendered files)', () => {
	const file = root('_headers');
	it('sends the same common set and the framing rule, lifted for /embed', () => {
		for (const [name, value] of Object.entries(COMMON_HEADERS)) {
			expect(file.toLowerCase()).toContain(`${name}: ${value}`.toLowerCase());
		}
		expect(file).toContain(`Content-Security-Policy: ${NO_FRAMING_CSP}`);
		expect(file).toMatch(/\/embed\n {2}! X-Frame-Options\n {2}! Content-Security-Policy/);
	});
});

describe('the CSP', () => {
	const directives = cspDirectives(inlineScriptHashes(root('src/app.html')));
	it('never allows inline or eval’d scripts; wasm only', () => {
		expect(directives['script-src']).not.toContain('unsafe-inline');
		expect(directives['script-src']).not.toContain('unsafe-eval');
		expect(directives['script-src']).toContain('wasm-unsafe-eval');
		expect(directives['object-src']).toEqual(['none']);
		expect(directives['form-action']).toEqual(['self']);
		expect(directives['img-src']).toEqual(['self', 'data:', 'https://ethereum-data.getvela.app']);
	});

	it('allows the analytics tracker as exactly its file, never its whole host', () => {
		const script = analyticsConfig(readWorkerVars(root('wrangler.jsonc')))?.script;
		expect(script).toBe('https://tj.appsdata.org/api/script.js');
		const withIt = cspDirectives([], script)['script-src'];
		expect(withIt).toEqual(['self', 'wasm-unsafe-eval', 'https://tj.appsdata.org/api/script.js']);
		// No host-wide, directory or scheme source: replay.js (or anything else there) cannot run.
		for (const loose of [
			'https://tj.appsdata.org',
			'tj.appsdata.org',
			'https://tj.appsdata.org/api/',
			'https:'
		])
			expect(withIt).not.toContain(loose);
		expect(withIt.filter((s) => !s.endsWith('/script.js') && /\/\//.test(s))).toEqual([]);
		expect(withIt).not.toContain('strict-dynamic');
		// Without the setting: nothing added.
		expect(cspDirectives([])['script-src']).toEqual(['self', 'wasm-unsafe-eval']);
		expect(cspDirectives([], null)['script-src']).toEqual(['self', 'wasm-unsafe-eval']);
	});

	it('allows app.html’s inline scripts by their exact hash', () => {
		const html = '<head><script>\n\tvar a = 1;\n</script><script src="/x.js"></script></head>';
		expect(inlineScriptHashes(html)).toEqual([
			'sha256-Az+EgxucgTQxt0yUtXuhxZLhHqgf5vP9tlSNdoc/tV4='
		]);
		expect(directives['script-src'].some((s) => s.startsWith('sha256-'))).toBe(true);
	});
});

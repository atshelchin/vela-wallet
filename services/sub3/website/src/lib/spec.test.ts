// The specification (docs/INTERFACES.md) names only what exists: contract functions and events in the ABI, HTTP
// paths in the API's router. And the pages built from it keep every section reachable.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { headingId, renderSpec, spec } from './spec';

const repo = (path: string) => fileURLToPath(new URL(`../../../${path}`, import.meta.url));
const abi: { type: string; name?: string }[] = JSON.parse(
	readFileSync(repo('interfaces/abi/Sub3Checkout.v2.json'), 'utf8')
);
const router = readFileSync(repo('server/src/api/mod.rs'), 'utf8');

const names = (type: string) => new Set(abi.filter((e) => e.type === type).map((e) => e.name));
const functions = names('function');
const events = names('event');
const errors = names('error');

/** The text of section `n` (`## n. …` up to the next `## `). */
function section(n: number): string {
	const start = spec.search(new RegExp(`^## ${n}\\. `, 'm'));
	expect(start, `section ${n}`).toBeGreaterThanOrEqual(0);
	const rest = spec.slice(start + 3);
	const end = rest.search(/^## /m);
	return end < 0 ? rest : rest.slice(0, end);
}

const contract = section(1);
/** Code spans in the contract section, e.g. `subscribe(productId, …)` or `TierMismatch`. */
const spans = [...contract.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
/** Formulas, not contract calls. */
const notCalls = new Set(['keccak256', 'bytes', 'abi']);

describe('the contract sections name only what the ABI has', () => {
	it('functions', () => {
		const called = spans
			.map((s) => /^([a-z][A-Za-z0-9]*)\(/.exec(s)?.[1])
			.filter((n): n is string => !!n && !notCalls.has(n));
		expect(called.length).toBeGreaterThan(30);
		expect(called.filter((n) => !functions.has(n))).toEqual([]);
	});

	it('events', () => {
		const events15 = contract.slice(contract.indexOf('### 1.5'), contract.indexOf('### 1.6'));
		const named = [...events15.matchAll(/^\| (.+?) \|/gm)]
			.flatMap((row) => [...row[1].matchAll(/`([A-Z][A-Za-z]+)/g)].map((m) => m[1]))
			.filter((n) => n !== 'Event');
		expect(named).toContain('Paid');
		expect(named.filter((n) => !events.has(n))).toEqual([]);
		// And every event of the ABI is documented.
		expect([...events].filter((e) => !named.includes(e!))).toEqual([]);
	});

	it('constants and errors', () => {
		const constants = spans.filter((s) => /^[A-Z][A-Z0-9_]+$/.test(s));
		expect(constants).toContain('MAX_UNITS');
		expect(constants.filter((c) => !functions.has(c))).toEqual([]);
		// Bare CamelCase spans are errors, events or the Membership struct.
		const camel = spans.filter((s) => /^[A-Z][a-z][A-Za-z]+$/.test(s));
		expect(camel).toContain('TermsChanged');
		expect(camel.filter((c) => !errors.has(c) && !events.has(c))).toEqual([]);
	});
});

/** The router's GET and POST routes, as path segments: a quoted literal, or a binding (any one segment). */
const routes = [...router.matchAll(/\(Method::(Get|Post), \[([^\]]*)\]\)/g)].map((m) => ({
	method: m[1].toUpperCase(),
	segments: m[2].split(',').map((s) => {
		const t = s.trim();
		return t.startsWith('"') ? t.slice(1, -1) : null;
	})
}));

describe('the HTTP API section names only routes the server has', () => {
	const endpoints = [...spec.matchAll(/`(GET|POST) (\/[^`\s]*)/g)].map((m) => ({
		method: m[1],
		path: m[2]
	}));

	it('finds the endpoints', () => {
		expect(routes.length).toBeGreaterThan(15);
		const paths = endpoints.map((e) => e.path);
		expect(paths).toContain('/v1/access');
		expect(paths.filter((p) => p.startsWith('/v1/')).length).toBeGreaterThan(15);
	});

	it('every documented endpoint is routed', () => {
		const unrouted = endpoints.filter(({ method, path }) => {
			const segments = path
				.replace(/[?[].*$/, '')
				.replace(/^\/|\/$/g, '')
				.split('/');
			return !routes.some(
				(r) =>
					r.method === method &&
					r.segments.length === segments.length &&
					r.segments.every((literal, i) => {
						const placeholder = /^[{<].*[}>]$/.test(segments[i]);
						return literal === null ? placeholder : literal === segments[i];
					})
			);
		});
		expect(unrouted).toEqual([]);
	});
});

describe('/spec', () => {
	const { html, toc } = renderSpec();

	it('has a contents entry and an anchor for every section', () => {
		const sections = [...spec.matchAll(/^(##|###) (.+)$/gm)];
		expect(toc).toHaveLength(sections.length);
		expect(new Set(toc.map((t) => t.id)).size).toBe(toc.length);
		for (const entry of toc) expect(html).toContain(`id="${entry.id}"`);
		expect(toc.find((t) => t.text.startsWith('2.4'))?.id).toBe('s2.4');
	});

	it('numbers anchors like the § references in code', () => {
		expect(headingId('2.2a Sites: `GET /v1/sites`')).toBe('s2.2a');
		expect(headingId('0. Stability and change policy')).toBe('s0');
		expect(headingId('Something else')).toBe('something-else');
	});

	it('renders tables and code without raw Markdown', () => {
		expect(html).not.toMatch(/<h1/);
		expect(html).toContain('<div class="table-wrap"><table>');
		expect(html).toContain('<pre><code class="language-json">');
		expect(html).not.toMatch(/^\|/m);
	});
});

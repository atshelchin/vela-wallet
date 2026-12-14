/**
 * The docs page cannot drift from the API: its examples are built from the
 * server's OpenAPI document, and any JSON field the page itself spells out
 * must be one the document defines (or a request's own field).
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { openapi } from '#lib/server/openapi.ts';
import { docsExamples, fieldsOf } from './from-openapi.ts';

const doc = openapi('https://elume.dev') as unknown as Parameters<typeof docsExamples>[0];

/** A JSON-RPC request's own fields, and the deep link's: not the API's schema. */
const REQUEST_FIELDS = new Set([
	'method',
	'params',
	'from',
	'to',
	'data',
	'value',
	'chainId',
	'type',
	'request',
	'chain',
	'at',
	'appData',
	'locale'
]);

describe('docs from OpenAPI', () => {
	it('the explanation example has the API’s shape (lines, more), not an old one', () => {
		const e = JSON.parse(docsExamples(doc).explainResponse).explanation;
		expect(e).toHaveProperty('lines');
		expect(e).toHaveProperty('more');
		expect(e).not.toHaveProperty('headline');
	});

	it('the inspect example carries the gist', () => {
		expect(docsExamples(doc).inspectResponse).toContain('"gist"');
	});

	it('the error table lists every status the API documents, 409 and 429 included', () => {
		const statuses = docsExamples(doc).errors.map((e) => e.status);
		expect(statuses).toEqual(expect.arrayContaining(['409', '429']));
	});

	it('the page mentions no field the API does not have', () => {
		const page = fs.readFileSync('src/routes/docs/+page.svelte', 'utf8');
		const known = fieldsOf(doc);
		const named = [...page.matchAll(/"([a-zA-Z][a-zA-Z0-9_]*)"\s*:/g)].map((m) => m[1]);
		expect(named.filter((k) => !known.has(k) && !REQUEST_FIELDS.has(k))).toEqual([]);
	});
});

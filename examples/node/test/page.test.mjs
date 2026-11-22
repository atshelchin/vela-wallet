// The page (public/index.html, public/app.js) without a browser: the code it shows is the code that runs, its
// script finds every element it names, and the server sends it with the headers it relies on.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { app } from '../server.mjs';
import { configuration } from '../config.mjs';

const read = (path) => readFile(new URL(`../${path}`, import.meta.url), 'utf8');
const html = await read('public/index.html');
const script = await read('public/app.js');

const decode = (text) =>
	text
		.replaceAll('&lt;', '<')
		.replaceAll('&gt;', '>')
		.replaceAll('&quot;', '"')
		.replaceAll('&#39;', "'")
		.replaceAll('&amp;', '&');

/** True if `code` is in `file` verbatim, or verbatim at a deeper indentation (an excerpt from a function). */
const quotes = (file, code) =>
	['', '\t', '\t\t', '\t\t\t'].some((indent) =>
		file.includes(
			code
				.split('\n')
				.map((line) => (line ? indent + line : line))
				.join('\n')
		)
	);

test('every code excerpt on the page is copied from the file it names', async () => {
	const figures = [
		...html.matchAll(/<figure data-from="([^"]+)">[\s\S]*?<pre><code>([\s\S]*?)<\/code><\/pre>/g)
	];
	assert.equal(figures.length, html.split('<pre><code>').length - 1, 'an excerpt names no file');
	assert(figures.length >= 9);
	for (const [, path, code] of figures)
		assert(quotes(await read(path), decode(code)), `${path} has no such lines:\n${decode(code)}`);
	// Each step has its excerpts, behind a disclosure: nothing is shown until it is asked for.
	for (const step of html.split('<section class="step ').slice(1))
		assert.match(
			step,
			/<details class="code">\s*<summary[^>]*>Show the code<\/summary>\s*<figure /
		);
});

test('the script finds every element it names, and the page has the five steps', () => {
	const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id));
	const named = [...script.matchAll(/\$\('([^']+)'\)/g)].map(([, id]) => id);
	assert(named.length > 40);
	for (const id of named) assert(ids.has(id), `app.js uses #${id}, which index.html does not have`);
	for (const [, id] of script.matchAll(/\['([a-z-]+)', '\/[^']*'\]/g))
		assert(ids.has(id), `app.js links #${id}, which index.html does not have`);
	assert.deepEqual(
		[...html.matchAll(/<section class="step [^"]*" id="step-(\d)" data-step="(\d)"/g)].map(
			([, id, step]) => [id, step]
		),
		[1, 2, 3, 4, 5].map((n) => [String(n), String(n)])
	);
});

test('the page keeps to its Content-Security-Policy: no inline script, no handler attributes', () => {
	const scripts = [...html.matchAll(/<script\b[^>]*>/g)].map(([tag]) => tag);
	assert.deepEqual(scripts, ['<script type="module" src="app.js">']);
	assert.doesNotMatch(html, /\son[a-z]+\s*=/);
	// Under a path (demo.sub3.dev/sandbox/) the page's own files are relative.
	for (const [, url] of html.matchAll(/\s(?:src|href)="([^"]+)"/g))
		assert(/^https:\/\/|^[a-z0-9.]+$/.test(url), `${url} would leave the page's path`);
});

test('the server sends the page and its files with the headers the popups and the policy need', async (t) => {
	const demo = app(configuration({ SUB3_PRODUCT: 'acme/app', DATABASE: ':memory:' }));
	await new Promise((done) => demo.server.listen(0, '127.0.0.1', done));
	t.after(() => new Promise((done) => demo.server.close(done)));
	const origin = `http://127.0.0.1:${demo.server.address().port}`;
	for (const [path, type] of [
		['/', 'text/html'],
		['/app.js', 'text/javascript'],
		['/sub3.js', 'text/javascript'],
		['/logo.svg', 'image/svg+xml'],
		['/i18n.js', 'text/javascript'],
		['/messages/en.js', 'text/javascript']
	]) {
		const response = await fetch(origin + path);
		assert.equal(response.status, 200, path);
		assert.equal(response.headers.get('content-type'), type);
		assert.match(response.headers.get('content-security-policy'), /default-src 'self'/);
		assert.equal(response.headers.get('cross-origin-opener-policy'), 'same-origin-allow-popups');
		await response.arrayBuffer();
	}
	assert.equal(await (await fetch(origin + '/')).text(), html);
	// Everything the page loads from its own origin is one of those files.
	for (const [, url] of html.matchAll(/\s(?:src|href)="([a-z0-9.]+)"/g))
		assert((await fetch(`${origin}/${url}`)).ok, url);
});

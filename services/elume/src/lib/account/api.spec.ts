/**
 * A failed call to Elume's own API is worded in the page's language, by its code (else its
 * status): a zh page reads no English sentence, an en page no Chinese. The server's own text
 * (or the browser's, offline) is never the sentence: it is kept apart, verbatim, to be quoted
 * after it, with whose words it is.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { en } from '../ui/i18n/en.ts';
import { zh } from '../ui/i18n/zh.ts';
import {
	API_ERROR_CODES,
	apiErrorText,
	getAccount,
	getConfig,
	postExplain,
	type ApiError
} from './api.ts';

const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
/** Latin words in a zh sentence, the technical terms aside. */
const latin = (s: string) => s.replace(/\b(?:HTTP|API)\b/g, '').match(/[A-Za-z]+/g) ?? [];

const fail = (over: Partial<ApiError>): ApiError => ({
	ok: false,
	status: 503,
	code: 'not_configured',
	said: null,
	body: {},
	...over
});

describe('apiErrorText', () => {
	const statuses = [0, 400, 401, 402, 404, 413, 429, 500, 502, 503];

	it('every code and every status has a sentence in each language, in that language only', () => {
		const cases = [
			...API_ERROR_CODES.map((code) => fail({ code })),
			...statuses.map((status) => fail({ status, code: 'something_new' }))
		];
		for (const e of cases) {
			const z = apiErrorText(e, zh).text;
			const n = apiErrorText(e, en).text;
			expect(z, `${e.code} ${e.status}`).toMatch(CJK);
			expect(latin(z), z).toEqual([]);
			expect(n, `${e.code} ${e.status}`).not.toMatch(CJK);
			expect(n).toMatch(/[a-z]/);
		}
	});

	it('the words by code', () => {
		expect(apiErrorText(fail({ code: 'not_configured' }), zh).text).toBe('这台服务器不提供此项。');
		expect(apiErrorText(fail({ code: 'not_configured' }), en).text).toBe(
			'Not available on this server.'
		);
		expect(apiErrorText(fail({ status: 429, code: 'rate_limited' }), zh).text).toBe(
			'请求太频繁，请稍后再试。'
		);
		expect(apiErrorText(fail({ status: 0, code: 'network' }), en).text).toBe(
			'No answer from the server.'
		);
		expect(apiErrorText(fail({ status: 0, code: 'network' }), zh).text).toBe('服务器没有应答。');
	});

	it('a code no locale words falls back on its status, then on the status number', () => {
		expect(apiErrorText(fail({ status: 402, code: 'quota_x' }), zh).text).toBe('这需要点数。');
		expect(apiErrorText(fail({ status: 500, code: 'error' }), zh).text).toBe(
			'服务器返回了错误（HTTP 500）。'
		);
		expect(apiErrorText(fail({ status: 500, code: 'error' }), en).text).toBe(
			'The server answered with an error (HTTP 500).'
		);
		// A code that names a key of the table but no error is not a code.
		expect(apiErrorText(fail({ status: 500, code: 'saidBy' }), en).text).toBe(
			'The server answered with an error (HTTP 500).'
		);
	});

	it('the server’s own text is kept verbatim, apart from the sentence, with whose it is', () => {
		const e = fail({ said: 'AI provider key missing' });
		expect(apiErrorText(e, zh)).toEqual({
			text: '这台服务器不提供此项。',
			said: 'AI provider key missing',
			by: '服务器的原话'
		});
		expect(apiErrorText(e, en)).toEqual({
			text: 'Not available on this server.',
			said: 'AI provider key missing',
			by: 'the server’s own words'
		});
		expect(apiErrorText(fail({ status: 0, code: 'network', said: 'Failed to fetch' }), zh).by).toBe(
			'浏览器的原话'
		);
		expect(apiErrorText(fail({ said: '   ' }), en).said).toBeNull();
	});
});

describe('the client keeps the server’s words apart', () => {
	afterEach(() => vi.unstubAllGlobals());
	const answer = (status: number, body: string, headers: Record<string, string> = {}) =>
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => new Response(body, { status, headers }))
		);

	it('an error body: its code, its text as `said`, no sentence of its own', async () => {
		answer(503, JSON.stringify({ error: 'billing is not set up', code: 'not_configured' }), {
			'content-type': 'application/json'
		});
		const r = await getConfig();
		expect(r.ok).toBe(false);
		if (r.ok) return;
		expect(r).toMatchObject({ status: 503, code: 'not_configured', said: 'billing is not set up' });
		expect('message' in r).toBe(false);
	});

	it('no JSON: the status picks the code, nothing to quote', async () => {
		answer(429, 'slow down', { 'retry-after': '7' });
		const r = await getAccount(null);
		expect(r).toMatchObject({ ok: false, status: 429, code: 'rate_limited', said: null });
		expect(r.ok ? 0 : r.retryAfter).toBe(7);
		answer(500, '<html>oops</html>');
		const s = await getAccount(null);
		expect(s).toMatchObject({ ok: false, status: 500, code: 'error', said: null });
	});

	it('no answer at all: network, the browser’s words to quote', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => {
				throw new TypeError('Failed to fetch');
			})
		);
		const r = await getConfig();
		expect(r).toMatchObject({ ok: false, status: 0, code: 'network', said: 'Failed to fetch' });
	});
});

describe('postExplain, progressive (NDJSON)', () => {
	afterEach(() => vi.unstubAllGlobals());
	const ndjson = (lines: unknown[], cut = false) => {
		const text = lines.map((l) => JSON.stringify(l)).join('\n') + '\n';
		const bytes = new TextEncoder().encode(text);
		// Split mid-line, as a network delivers it.
		const parts = [bytes.slice(0, 7), bytes.slice(7, cut ? bytes.length - 5 : bytes.length)];
		return new Response(
			new ReadableStream({
				start(c) {
					for (const p of parts) c.enqueue(p);
					c.close();
				}
			}),
			{ status: 200, headers: { 'content-type': 'application/x-ndjson; charset=utf-8' } }
		);
	};

	it('gives the first sentence as it comes, then the whole', async () => {
		const fetch = vi.fn(async () =>
			ndjson([
				{ event: 'first', explanation: { plain: { text: 'A.' } }, charged: { points: 1 } },
				{ event: 'done', explanation: { plain: { text: 'A. B.' } }, charged: { points: 1 } }
			])
		);
		vi.stubGlobal('fetch', fetch);
		const firsts: unknown[] = [];
		const r = await postExplain(null, {} as never, 'zh', null, false, (f) => firsts.push(f));
		expect(firsts).toEqual([{ explanation: { plain: { text: 'A.' } }, charged: { points: 1 } }]);
		expect(r).toMatchObject({ ok: true, data: { explanation: { plain: { text: 'A. B.' } } } });
		expect((fetch.mock.calls[0] as unknown[])[1]).toMatchObject({
			headers: { accept: 'application/x-ndjson, application/json' }
		});
	});

	it('an error line is the error (its status and code); a stream cut off is a network failure', async () => {
		vi.stubGlobal(
			'fetch',
			vi.fn(async () =>
				ndjson([{ event: 'error', status: 503, code: 'upstream', error: 'the provider failed' }])
			)
		);
		expect(await postExplain(null, {} as never, 'en', null, false, () => {})).toMatchObject({
			ok: false,
			status: 503,
			code: 'upstream'
		});
		vi.stubGlobal(
			'fetch',
			vi.fn(async () => ndjson([{ event: 'first', explanation: {} }, { event: 'done' }], true))
		);
		expect(await postExplain(null, {} as never, 'en', null, false, () => {})).toMatchObject({
			ok: false,
			status: 0,
			code: 'network'
		});
	});
});

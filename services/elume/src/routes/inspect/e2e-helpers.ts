// Shared by the Inspect e2e tests. Not a test file (no .e2e. in the name).
import fs from 'node:fs';
import zlib from 'node:zlib';
import { expect, type Page, type Route } from '@playwright/test';
import { ETHEREUM_DATA } from '#lib/hosts.ts';
import type { LangKey } from '#lib/locale/registry.ts';

/** The chain directory's host (the privacy list's constant, never written here). */
const DATA_HOST = new URL(ETHEREUM_DATA).host;

const FIXTURES = 'rust/crates/elume-core/src/contract_source/fixtures';

/** A recording from rust/…/contract_source/fixtures (real API answers and solc output). */
export const fixture = (name: string) => fs.readFileSync(`${FIXTURES}/${name}`, 'utf8');

export const json = (route: Route, body: unknown, status = 200) =>
	route.fulfill({
		status,
		contentType: 'application/json',
		body: typeof body === 'string' ? body : JSON.stringify(body)
	});

type Handler = (route: Route, url: URL) => Promise<void>;

/**
 * Every request leaving the page goes through `handlers` (matched on host,
 * or on path for elume's own /api/…). Unmatched outside requests are
 * aborted, so no test depends on the real network. elume's private RPC
 * (/api/rpc/…) answers "not configured" unless a test serves it, since the
 * preview server may hold a real key.
 */
export async function network(page: Page, handlers: Record<string, Handler> = {}) {
	// These tests read the full report; the summary has its own (summary.e2e.ts).
	await page.addInitScript(() => {
		if (!sessionStorage.getItem('elume.view')) sessionStorage.setItem('elume.view', 'full');
	});
	await page.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		const handler = handlers[local ? url.pathname : url.host];
		if (handler) return handler(route, url);
		if (local && url.pathname.startsWith('/api/rpc/')) {
			return json(route, { error: 'not configured for this chain' }, 404);
		}
		return local ? route.fallback() : route.abort('blockedbyclient');
	});
}

export const ZERO_WORD = `0x${'0'.repeat(64)}`;
export const word = (address: string) => `0x${'0'.repeat(24)}${address.slice(2).toLowerCase()}`;

type Call = { method: string; params: unknown[]; id?: unknown };

/**
 * A JSON-RPC endpoint: `eth_getCode` from `codeFor`, and `answer` for
 * anything else (storage reads, calls). By default storage is empty and
 * calls revert: a contract that is no proxy. A batch (an array of calls, as
 * the shell sends elume's relay) is answered call by call, ids kept.
 */
export function rpc(
	codeFor: (address: string) => string,
	answer: (call: Call) => string | undefined = () => undefined
): Handler {
	const one = (call: Call) => {
		const id = call.id ?? 1;
		if (call.method === 'eth_getCode') {
			return { jsonrpc: '2.0', id, result: codeFor(String(call.params[0]).toLowerCase()) };
		}
		const result = answer(call);
		if (result !== undefined) return { jsonrpc: '2.0', id, result };
		if (call.method === 'eth_call') {
			return { jsonrpc: '2.0', id, error: { code: 3, message: 'execution reverted' } };
		}
		return { jsonrpc: '2.0', id, result: ZERO_WORD };
	};
	return async (route) => {
		const body = route.request().postDataJSON() as Call | Call[];
		return json(route, Array.isArray(body) ? body.map(one) : one(body));
	};
}

/** Fills the request box once the page is hydrated (the button enabling proves the core saw it). */
export async function paste(page: Page, request: unknown) {
	const text = typeof request === 'string' ? request : JSON.stringify(request);
	const box = requestBox(page);
	const button = inspectButton(page);
	await expect(async () => {
		await box.fill(text);
		await expect(button).toBeEnabled({ timeout: 500 });
	}).toPass();
}

/** The form's Inspect button, whatever the language. */
/** The form's submit button, in any served language (`form.inspect` of each locale's table). */
export const inspectButton = (page: Page) =>
	page.getByRole('button', {
		name: /^(Inspect|检查|檢查|Проверить|Analisar|確認|確認する|분석하기|Kiểm tra|Periksa|Prüfen|Analyser|Analizar|İncele|Analizza)$/
	});

/** The request box (the shared RequestInput on /inspect), whatever the language. */
export const requestBox = (page: Page) => page.locator('#request');

/** The settings sit behind the form's "Advanced settings" button: opens them if they are closed. */
export async function openSettings(page: Page) {
	const advanced = page.getByRole('button', { name: 'Advanced settings' });
	if ((await advanced.getAttribute('aria-expanded')) !== 'true') await advanced.click();
}

export async function inspect(page: Page, request: unknown) {
	await paste(page, request);
	await inspectButton(page).click();
}

/** The worked example (a mined transaction), offline: its hash and its Etherscan link. */
export const MINED_HASH = '0x93f7505340545a2039a09482352e088767ca41e91a9dd0d7f1ff8f1abfd19782';
export const MINED_LINK = `https://etherscan.io/tx/${MINED_HASH}`;

/** The worked example's recorded RPC answers (rust/…/fixtures/mined/replay). */
let recorded: Record<string, unknown> | null = null;
const minedAnswers = (): Record<string, unknown> =>
	(recorded ??= JSON.parse(
		zlib
			.gunzipSync(
				fs.readFileSync(
					'rust/crates/elume-core/src/inspect/fixtures/mined/replay/worked-example.json.gz'
				)
			)
			.toString('utf8')
	).answers);

type MinedCall = { id?: unknown; method: string; params: unknown[] };

/** One call answered from the recording (another network has no such transaction). */
function minedAnswer(chain: string, call: MinedCall, relay: boolean) {
	const id = call.id ?? 1;
	if (relay && /^(debug_|trace_)/.test(call.method)) return { id, error: 'method not allowed' };
	const a = minedAnswers()[`${chain} ${call.method} ${JSON.stringify(call.params)}`] as
		{ result?: unknown; error?: { code: number; message: string } } | undefined;
	if (a && 'result' in a) return { jsonrpc: '2.0', id, result: a.result };
	if (a?.error) return { jsonrpc: '2.0', id, error: a.error };
	if (call.method === 'eth_getTransactionByHash') return { jsonrpc: '2.0', id, result: null };
	return { jsonrpc: '2.0', id, error: { code: -32000, message: 'not recorded' } };
}

const replyJson = (route: Route, body: unknown, status = 200) =>
	route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) });

/**
 * Every request routed: the chain directory names one "public" RPC per chain, answered from the
 * recording; the relay answers only when `relay` (a bare hash's probe), and never a trace;
 * anything else outside is refused.
 */
export async function minedOffline(page: Page, relay: boolean, lang: LangKey = 'en') {
	await page.addInitScript((l) => {
		sessionStorage.setItem('elume.view', 'simple');
		localStorage.setItem('elume.lang', l);
	}, lang);
	await page.route(/^https?:\/\//, async (route) => {
		const url = new URL(route.request().url());
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		if (local && url.pathname.startsWith('/api/rpc/')) {
			if (!relay) return replyJson(route, { error: 'not configured for this chain' }, 404);
			const chain = url.pathname.split('/').pop() ?? '';
			const body = route.request().postDataJSON() as MinedCall | MinedCall[];
			return replyJson(
				route,
				Array.isArray(body)
					? body.map((c) => minedAnswer(chain, c, true))
					: minedAnswer(chain, body, true)
			);
		}
		if (local) return route.fallback();
		const dir = /\/chains\/eip155-(\d+)\.json$/.exec(url.pathname);
		if (url.host === DATA_HOST && dir)
			return replyJson(route, {
				chainId: Number(dir[1]),
				rpc: [`https://archive.chain-${dir[1]}.example/`]
			});
		const archive = /^archive\.chain-(\d+)\.example$/.exec(url.host);
		if (archive) {
			const body = route.request().postDataJSON() as MinedCall | MinedCall[];
			return replyJson(
				route,
				Array.isArray(body)
					? body.map((c) => minedAnswer(archive[1], c, false))
					: minedAnswer(archive[1], body, false)
			);
		}
		return route.abort('blockedbyclient');
	});
}

/** Pastes `text` (retried until the page has hydrated) and inspects it. */
export async function enterRequest(page: Page, text: string) {
	const box = requestBox(page);
	await expect(async () => {
		await box.fill(text);
		await expect(inspectButton(page)).toBeEnabled({ timeout: 500 });
	}).toPass();
	await inspectButton(page).click();
}

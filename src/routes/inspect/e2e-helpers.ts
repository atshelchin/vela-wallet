// Shared by the Inspect e2e tests. Not a test file (no .e2e. in the name).
import fs from 'node:fs';
import { expect, type Page, type Route } from '@playwright/test';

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
	const button = page.getByRole('button', { name: 'Inspect', exact: true });
	await expect(async () => {
		await box.fill(text);
		await expect(button).toBeEnabled({ timeout: 500 });
	}).toPass();
}

/** The request box (the shared RequestInput on /inspect), whatever the language. */
export const requestBox = (page: Page) => page.locator('#request');

/** The settings sit behind the form's "Advanced settings" button: opens them if they are closed. */
export async function openSettings(page: Page) {
	const advanced = page.getByRole('button', { name: 'Advanced settings' });
	if ((await advanced.getAttribute('aria-expanded')) !== 'true') await advanced.click();
}

export async function inspect(page: Page, request: unknown) {
	await paste(page, request);
	await page.getByRole('button', { name: 'Inspect', exact: true }).click();
}

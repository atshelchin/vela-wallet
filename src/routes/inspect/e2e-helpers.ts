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

type Call = { method: string; params: unknown[] };

/**
 * A JSON-RPC endpoint: `eth_getCode` from `codeFor`, and `answer` for
 * anything else (storage reads, calls). By default storage is empty and
 * calls revert: a contract that is no proxy.
 */
export function rpc(
	codeFor: (address: string) => string,
	answer: (call: Call) => string | undefined = () => undefined
): Handler {
	return async (route) => {
		const call = route.request().postDataJSON() as Call;
		if (call.method === 'eth_getCode') {
			return json(route, {
				jsonrpc: '2.0',
				id: 1,
				result: codeFor(String(call.params[0]).toLowerCase())
			});
		}
		const result = answer(call);
		if (result !== undefined) return json(route, { jsonrpc: '2.0', id: 1, result });
		if (call.method === 'eth_call') {
			return json(route, {
				jsonrpc: '2.0',
				id: 1,
				error: { code: 3, message: 'execution reverted' }
			});
		}
		return json(route, { jsonrpc: '2.0', id: 1, result: ZERO_WORD });
	};
}

/** Fills the request box once the page is hydrated (the button enabling proves the core saw it). */
export async function paste(page: Page, request: unknown) {
	const text = typeof request === 'string' ? request : JSON.stringify(request);
	const box = page.getByLabel('JSON-RPC request');
	const button = page.getByRole('button', { name: 'Inspect', exact: true });
	await expect(async () => {
		await box.fill(text);
		await expect(button).toBeEnabled({ timeout: 500 });
	}).toPass();
}

export async function inspect(page: Page, request: unknown) {
	await paste(page, request);
	await page.getByRole('button', { name: 'Inspect', exact: true }).click();
}

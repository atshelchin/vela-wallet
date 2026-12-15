/**
 * Ethereum, stood in for, for the live SignThis suites (spec 111). Since the
 * key index went, a wallet is found on a new device by its ADDRESS: the core
 * reads that address's code on Ethereum (`ReadChain`), and a wallet not yet
 * activated there has none — then one passkey assertion pins its key
 * (`derive([P]) == address`). These suites make fresh, never-activated
 * wallets, so "no code at any address" is the truthful chain for them, and
 * nothing is asked of a real node.
 *
 * `answerChain` answers a JSON-RPC POST (`true`), or leaves the request to
 * the caller (`false`) when it is not one.
 */
import type { Route } from '@playwright/test';

/** What every node says here: no code at any address, an empty call. */
const ANSWERS: Record<string, unknown> = {
	eth_chainId: '0x1',
	eth_getCode: '0x',
	eth_call: '0x'
};

export async function answerChain(route: Route): Promise<boolean> {
	const request = route.request();
	if (request.method() !== 'POST') return false;
	let body: { id?: number; method?: unknown } | null;
	try {
		body = JSON.parse(request.postData() ?? 'null');
	} catch {
		return false;
	}
	if (!body || typeof body.method !== 'string') return false;
	const reply =
		body.method in ANSWERS
			? { jsonrpc: '2.0', id: body.id ?? 1, result: ANSWERS[body.method] }
			: { jsonrpc: '2.0', id: body.id ?? 1, error: { code: -32601, message: 'not stood in for' } };
	await route.fulfill({
		contentType: 'application/json',
		headers: { 'access-control-allow-origin': '*' },
		body: JSON.stringify(reply)
	});
	return true;
}

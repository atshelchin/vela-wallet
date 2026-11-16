/**
 * The shell's I/O for contract checks: plain transport, no decisions. Each
 * function always resolves: a failure becomes a `Failed` value the core
 * reads, never an exception. Which endpoint to use, what an answer means and
 * whether to try another is decided in the core (`contract_source`).
 */
import type { HttpResponse, RpcCall, RpcResponse } from './generated/inspect/inspect.ts';

const TIMEOUT = 20_000;
/** Sourcify's standard JSON for a large project runs to several MB. */
const MAX_BODY = 24 * 1024 * 1024;

const reasonOf = (error: unknown) =>
	error instanceof Error
		? error.name === 'TimeoutError'
			? 'no answer in time'
			: error.message || error.name
		: String(error);

async function readCapped(response: Response): Promise<string> {
	const length = Number(response.headers.get('content-length') ?? 0);
	if (length > MAX_BODY) throw new Error('the answer is too large');
	const reader = response.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > MAX_BODY) {
			await reader.cancel();
			throw new Error('the answer is too large');
		}
		chunks.push(value);
	}
	const all = new Uint8Array(total);
	let at = 0;
	for (const chunk of chunks) {
		all.set(chunk, at);
		at += chunk.byteLength;
	}
	return new TextDecoder().decode(all);
}

async function request(url: string, init: RequestInit = {}): Promise<HttpResponse> {
	try {
		const response = await fetch(url, {
			...init,
			headers: { accept: 'application/json', ...init.headers },
			signal: AbortSignal.timeout(TIMEOUT)
		});
		return { kind: 'Ok', status: response.status, body: await readCapped(response) };
	} catch (error) {
		return { kind: 'Failed', reason: reasonOf(error) };
	}
}

/** A public API (Sourcify, Blockscout, 4byte), fetched as given. */
export const httpGet = (url: string) => request(url);

export async function rpc(call: RpcCall): Promise<RpcResponse> {
	const url = call.endpoint.kind === 'Private' ? `/api/rpc/${call.chain_id}` : call.endpoint.url;
	const answer = await request(url, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({
			jsonrpc: '2.0',
			id: 1,
			method: call.method,
			params: JSON.parse(call.params)
		})
	});
	if (answer.kind === 'Failed') return answer;
	let body: { result?: unknown; error?: unknown } | undefined;
	try {
		body = JSON.parse(answer.body);
	} catch {
		// Not JSON: the HTTP status says what happened.
	}
	if (answer.status === 200 && body && 'result' in body) {
		return { kind: 'Result', json: JSON.stringify(body.result) };
	}
	const error = body?.error;
	// A JSON-RPC error object from the node.
	if (error && typeof error === 'object') {
		const { code, message } = error as { code?: unknown; message?: unknown };
		return {
			kind: 'Error',
			code: BigInt(typeof code === 'number' && Number.isInteger(code) ? code : 0),
			message: String(message ?? 'error')
		};
	}
	// elume's own proxy explains itself as { error: "…" }.
	return { kind: 'Failed', reason: typeof error === 'string' ? error : `HTTP ${answer.status}` };
}

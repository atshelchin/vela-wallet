/**
 * HTTP plumbing for /api/v1: open CORS, JSON answers, capped bodies, and
 * `Problem` → `{ error, code, … }` with its status. No business decisions.
 */
import { Problem, isProblem } from './problem.ts';

export const CORS: Readonly<Record<string, string>> = {
	'access-control-allow-origin': '*',
	'access-control-allow-methods': 'GET, POST, OPTIONS',
	'access-control-allow-headers': 'authorization, content-type, idempotency-key',
	'access-control-expose-headers': 'retry-after',
	'access-control-max-age': '86400'
};

export const KIB = 1024;

export function json(body: unknown, status = 200, headers: Record<string, string> = {}): Response {
	return new Response(JSON.stringify(body), {
		status,
		headers: {
			'content-type': 'application/json; charset=utf-8',
			'cache-control': 'no-store',
			...CORS,
			...headers
		}
	});
}

export const preflight = (): Response => new Response(null, { status: 204, headers: CORS });

/**
 * Any other method on a POST endpoint (u23 F18): the documented `{ error, code }` with 405 and
 * `Allow`, never the framework's plain text.
 */
export const onlyPost = (): Response =>
	problemResponse(
		new Problem(
			405,
			'invalid_request',
			'This endpoint takes POST (and OPTIONS) only',
			{},
			{
				allow: 'POST, OPTIONS'
			}
		)
	);

export function problemResponse(problem: Problem): Response {
	return json(problem.body(), problem.status, problem.headers);
}

/** Runs a handler; a `Problem` becomes its answer, anything else a logged 500. */
export async function answer(run: () => Promise<Response>): Promise<Response> {
	try {
		return await run();
	} catch (error) {
		if (isProblem(error)) return problemResponse(error);
		console.error('[api] unexpected error', error instanceof Error ? error.stack : error);
		return problemResponse(new Problem(500, 'internal', 'Something went wrong on this server'));
	}
}

/** The request body as text, refusing more than `max` bytes (declared or sent). */
export async function readBody(request: Request, max: number): Promise<string> {
	const declared = Number(request.headers.get('content-length') ?? 0);
	const tooLarge = () =>
		new Problem(413, 'too_large', `The body is larger than ${Math.floor(max / KIB)} KiB`, {
			limit: max
		});
	if (declared > max) throw tooLarge();
	const reader = request.body?.getReader();
	if (!reader) return '';
	const chunks: Uint8Array[] = [];
	let total = 0;
	for (;;) {
		const { done, value } = await reader.read();
		if (done) break;
		total += value.byteLength;
		if (total > max) {
			await reader.cancel().catch(() => {});
			throw tooLarge();
		}
		chunks.push(value);
	}
	const all = new Uint8Array(total);
	let at = 0;
	for (const chunk of chunks) {
		all.set(chunk, at);
		at += chunk.byteLength;
	}
	try {
		return new TextDecoder('utf-8', { fatal: true }).decode(all);
	} catch {
		throw new Problem(400, 'invalid_request', 'The body is not UTF-8');
	}
}

/** A JSON object body, capped. */
export async function readJsonObject(
	request: Request,
	max: number
): Promise<{ raw: string; body: Record<string, unknown> }> {
	const type = request.headers.get('content-type') ?? '';
	if (!/^application\/json\b/i.test(type)) {
		throw new Problem(400, 'invalid_request', 'Send JSON with content-type: application/json');
	}
	const raw = await readBody(request, max);
	let body: unknown;
	try {
		body = JSON.parse(raw);
	} catch {
		throw new Problem(400, 'invalid_request', 'The body is not valid JSON');
	}
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		throw new Problem(400, 'invalid_request', 'The body must be a JSON object');
	}
	return { raw, body: body as Record<string, unknown> };
}

/** Refuses fields this endpoint does not know, so a typo is not silently ignored. */
export function onlyFields(body: Record<string, unknown>, allowed: readonly string[]): void {
	const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
	if (unknown.length) {
		throw new Problem(400, 'invalid_request', `Unknown field: ${unknown.join(', ')}`, {
			allowed
		});
	}
}

/** The bearer token, or null. */
export function bearer(request: Request): string | null {
	return /^Bearer\s+(\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1] ?? null;
}

/** An `Idempotency-Key` header (8–100 of `[A-Za-z0-9_-]`), or null; anything else is a 400. */
export function idempotencyKey(request: Request): string | null {
	const key = request.headers.get('idempotency-key');
	if (key === null) return null;
	if (!/^[\w-]{8,100}$/.test(key)) {
		throw new Problem(400, 'invalid_request', 'Idempotency-Key must be 8–100 of A-Z a-z 0-9 _ -');
	}
	return key;
}

export async function sha256Hex(text: string): Promise<string> {
	const digest = new Uint8Array(
		await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
	);
	return Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

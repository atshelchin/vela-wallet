import { json } from '@sveltejs/kit';

/** A JSON error the shell turns into "unavailable" or "no answer". */
export const unavailable = (status: number, error: string) => json({ error }, { status });

/** Fetches upstream and passes the status and body through, capped. */
export async function pass(
	url: string,
	init: RequestInit,
	maxBytes: number,
	timeout = 20_000,
	fetcher: typeof fetch = (input, init) => fetch(input, init)
): Promise<Response> {
	let upstream: Response;
	try {
		upstream = await fetcher(url, { ...init, signal: AbortSignal.timeout(timeout) });
	} catch {
		return unavailable(502, 'the upstream did not answer');
	}
	const length = Number(upstream.headers.get('content-length') ?? 0);
	if (length > maxBytes) return unavailable(502, 'the upstream answer is too large');
	const body = await upstream.arrayBuffer();
	if (body.byteLength > maxBytes) return unavailable(502, 'the upstream answer is too large');
	return new Response(body, {
		status: upstream.status,
		headers: { 'content-type': upstream.headers.get('content-type') ?? 'application/json' }
	});
}

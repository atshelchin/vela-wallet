/**
 * The account page's calls for client credentials (docs/api.md "Client credentials"): the signed-in
 * address's clients, and removing one, with its sub3 session. Every answer comes back as a value
 * (`ApiResult`, as #lib/account/api.ts gives it), never as an exception.
 */
import type { ApiResult } from './api.ts';

/** One client, as GET /api/v1/clients lists it (times are RFC 3339, UTC). */
export interface ClientRow {
	client_id: string;
	/** The device's name, as the client gave it when it signed in. */
	label: string;
	/** The app's own name, from its sign-in message: a claim. */
	app: string;
	created_at: string;
	signed_in_at: string;
	last_used_at: string;
	expires_at: string;
}

async function call<T>(path: string, token: string, init: RequestInit = {}): Promise<ApiResult<T>> {
	let response: Response;
	try {
		response = await fetch(path, {
			...init,
			headers: { accept: 'application/json', authorization: `Bearer ${token}` }
		});
	} catch (error) {
		return {
			ok: false,
			status: 0,
			code: 'network',
			said: error instanceof Error && error.message ? error.message : null,
			body: {}
		};
	}
	let body: unknown = null;
	try {
		body = await response.json();
	} catch {
		// Not JSON: the status says what happened.
	}
	if (response.ok && body && typeof body === 'object')
		return { ok: true, status: response.status, data: body as T };
	const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
	return {
		ok: false,
		status: response.status,
		code: typeof o.code === 'string' ? o.code : 'error',
		said: typeof o.error === 'string' && o.error.trim() ? o.error : null,
		body: o
	};
}

export const listClients = (token: string) =>
	call<{ address: string; clients: ClientRow[] }>('/api/v1/clients', token);

export const removeClient = (token: string, id: string) =>
	call<{ client_id: string; removed: true }>(`/api/v1/clients/${encodeURIComponent(id)}`, token, {
		method: 'DELETE'
	});

/**
 * A small typed client for Elume's own /api/v1 (Contract 2). Every documented
 * status comes back as a value, never as an exception: 400 invalid_request,
 * 401 sign_in, 402 payment_required, 429, 503 not_configured | upstream, and
 * a network failure (status 0).
 */
import type { ReportJson } from '#lib/explain/types.ts';
import type { Account, Config, ExplainResult } from './types.ts';

export type ApiError = {
	ok: false;
	status: number;
	/** The server's `code` (sign_in, payment_required, not_configured, upstream, …) or "network". */
	code: string;
	message: string;
	body: Record<string, unknown>;
	/** Seconds, from Retry-After (429). */
	retryAfter?: number;
};
export type ApiResult<T> = { ok: true; status: number; data: T } | ApiError;

const FALLBACK: Record<number, [string, string]> = {
	400: ['invalid_request', 'The server did not accept the request.'],
	401: ['sign_in', 'Sign in again.'],
	402: ['payment_required', 'This needs a plan or credits.'],
	404: ['not_found', 'Not available on this server.'],
	413: ['too_large', 'The report is too large to send.'],
	429: ['rate_limited', 'Too many requests. Try again in a moment.'],
	503: ['not_configured', 'Not available on this server.']
};

async function call<T>(
	path: string,
	init: RequestInit = {},
	token?: string | null
): Promise<ApiResult<T>> {
	let response: Response;
	try {
		response = await fetch(path, {
			...init,
			headers: {
				accept: 'application/json',
				...(init.body ? { 'content-type': 'application/json' } : {}),
				...(token ? { authorization: `Bearer ${token}` } : {}),
				...init.headers
			}
		});
	} catch (error) {
		return {
			ok: false,
			status: 0,
			code: 'network',
			message:
				error instanceof Error && error.message ? error.message : 'No answer from the server.',
			body: {}
		};
	}
	let body: unknown = null;
	try {
		body = await response.json();
	} catch {
		// Not JSON: the status says what happened.
	}
	if (response.ok && body && typeof body === 'object') {
		return { ok: true, status: response.status, data: body as T };
	}
	const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
	const [code, message] = FALLBACK[response.status] ?? ['error', `HTTP ${response.status}`];
	const retry = Number(response.headers.get('retry-after'));
	return {
		ok: false,
		status: response.status,
		code: typeof o.code === 'string' ? o.code : code,
		message: typeof o.error === 'string' ? o.error : message,
		body: o,
		retryAfter: Number.isFinite(retry) && retry > 0 ? retry : undefined
	};
}

export const getConfig = () => call<Config>('/api/v1/config');

export function getAccount(
	token: string | null,
	options: { fresh?: boolean; order?: { payer: string; orderId: string } } = {}
) {
	const params = new URLSearchParams();
	if (options.fresh) params.set('fresh', '1');
	if (options.order) {
		params.set('payer', options.order.payer);
		params.set('orderId', options.order.orderId);
	}
	const query = params.size > 0 ? `?${params}` : '';
	return call<Account>(`/api/v1/account${query}`, {}, token);
}

export const postExplain = (token: string | null, report: ReportJson, locale: string) =>
	call<ExplainResult>(
		'/api/v1/explain',
		{ method: 'POST', body: JSON.stringify({ report, locale }) },
		token
	);

/** The core's result as plain JSON: what the API takes as `report` (bigints as decimal strings). */
export function reportJson(result: unknown): ReportJson {
	return JSON.parse(
		JSON.stringify(result, (_key, value: unknown) =>
			typeof value === 'bigint' ? value.toString() : value
		)
	) as ReportJson;
}

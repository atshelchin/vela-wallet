/**
 * A small typed client for Elume's own /api/v1 (Contract 2). Every documented
 * status comes back as a value, never as an exception: 400 invalid_request,
 * 401 sign_in, 402 payment_required, 429, 503 not_configured | upstream, and
 * a network failure (status 0).
 *
 * An error carries no sentence of its own: the page words it in its language by its code
 * (`apiErrorText`); the server's own text (or the browser's, offline) is kept as `said`, a third
 * party's words, shown only quoted after that sentence.
 */
import type { ReportJson } from '#lib/explain/types.ts';
import type { Account, Config, ExplainResult } from './types.ts';

export type ApiError = {
	ok: false;
	status: number;
	/** The server's `code` (sign_in, payment_required, not_configured, upstream, …) or "network". */
	code: string;
	/**
	 * The server's own error text (`error` in its body), or the browser's on a network failure:
	 * verbatim, never Elume's sentence (null when there is none).
	 */
	said: string | null;
	body: Record<string, unknown>;
	/** Seconds, from Retry-After (429). */
	retryAfter?: number;
};
export type ApiResult<T> = { ok: true; status: number; data: T } | ApiError;

/** The code a status means when the body names none. */
const FALLBACK: Record<number, ApiErrorCode> = {
	400: 'invalid_request',
	401: 'sign_in',
	402: 'payment_required',
	404: 'not_found',
	413: 'too_large',
	429: 'rate_limited',
	503: 'not_configured'
};

/** The codes worded in every locale (`account.apiError` in i18n). */
export const API_ERROR_CODES = [
	'invalid_request',
	'sign_in',
	'payment_required',
	'not_found',
	'too_large',
	'rate_limited',
	'not_configured',
	'upstream',
	'network'
] as const;
export type ApiErrorCode = (typeof API_ERROR_CODES)[number];
const worded = (k: string): k is ApiErrorCode => (API_ERROR_CODES as readonly string[]).includes(k);

/** A locale's words for a failed call (`Messages['account']['apiError']`). */
export type ApiErrorWords = Record<ApiErrorCode, string> & {
	/** Any other failure, by its status. */
	other: (status: number) => string;
	/** Whose words `said` is: the server's, or the browser's (no answer at all). */
	saidBy: { server: string; browser: string };
};

/**
 * A failed call in the page's language: its sentence (by its code, else its status), and the
 * third party's own text to quote after it, with whose it is.
 */
export function apiErrorText(
	e: Pick<ApiError, 'status' | 'code' | 'said'>,
	t: { account: { apiError: ApiErrorWords } }
): { text: string; said: string | null; by: string } {
	const w = t.account.apiError;
	const key = worded(e.code) ? e.code : FALLBACK[e.status];
	const said = e.said?.trim() || null;
	return {
		text: key ? t.account.apiError[key] : w.other(e.status),
		said,
		by: e.status === 0 ? w.saidBy.browser : w.saidBy.server
	};
}

const withoutEvent = (o: Record<string, unknown>) => {
	const rest = { ...o };
	delete rest.event;
	return rest;
};

/** Reads an NDJSON body line by line; returns its last object (null: none, or cut off). */
async function readLines(
	response: Response,
	each: (o: Record<string, unknown>) => void
): Promise<Record<string, unknown> | null> {
	const reader = response.body?.getReader();
	if (!reader) return null;
	const decoder = new TextDecoder();
	let buffer = '';
	let last: Record<string, unknown> | null = null;
	const take = (line: string) => {
		if (!line.trim()) return;
		try {
			const o = JSON.parse(line) as Record<string, unknown>;
			last = o;
			each(o);
		} catch {
			// A broken line: skipped (the end says what happened).
		}
	};
	try {
		for (;;) {
			const { done, value } = await reader.read();
			if (done) break;
			buffer += decoder.decode(value, { stream: true });
			let nl: number;
			while ((nl = buffer.indexOf('\n')) >= 0) {
				take(buffer.slice(0, nl));
				buffer = buffer.slice(nl + 1);
			}
		}
		take(buffer);
	} catch {
		return null;
	}
	const end = last as Record<string, unknown> | null;
	return end && (end.event === 'done' || end.event === 'error') ? end : null;
}

async function call<T>(
	path: string,
	init: RequestInit = {},
	token?: string | null,
	/** Progressive answers (NDJSON): each partial one, before the whole. */
	onPartial?: (data: T) => void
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
			said: error instanceof Error && error.message ? error.message : null,
			body: {}
		};
	}
	let body: unknown = null;
	let status = response.status;
	if (response.ok && /application\/x-ndjson/.test(response.headers.get('content-type') ?? '')) {
		// Progressive: one object a line; `first` is a partial answer, `done` or `error` the end.
		const last = await readLines(response, (o) => {
			if (o.event === 'first') onPartial?.(withoutEvent(o) as T);
		});
		if (last?.event === 'done') return { ok: true, status, data: withoutEvent(last) as T };
		status = last?.event === 'error' && typeof last.status === 'number' ? last.status : 0;
		body = last ? withoutEvent(last) : null;
		if (!last) return { ok: false, status: 0, code: 'network', said: null, body: {} };
	} else {
		try {
			body = await response.json();
		} catch {
			// Not JSON: the status says what happened.
		}
	}
	if (status >= 200 && status < 300 && body && typeof body === 'object') {
		return { ok: true, status, data: body as T };
	}
	const o = (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
	const retry = Number(response.headers.get('retry-after'));
	return {
		ok: false,
		status,
		code: typeof o.code === 'string' ? o.code : (FALLBACK[response.status] ?? 'error'),
		said: typeof o.error === 'string' && o.error.trim() ? o.error : null,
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

/** `at`: the state moment the report was asked at ('' = latest), so the same request is counted once. */
export const postExplain = (
	token: string | null,
	report: ReportJson,
	locale: string,
	at: string | null = null,
	/** "Re-explain": the server's stored result for this request is not served. */
	fresh = false,
	/** Progressive: the first sentence, as soon as the server has it (the whole follows). */
	onFirst?: (first: ExplainResult) => void
) =>
	call<ExplainResult>(
		'/api/v1/explain',
		{
			method: 'POST',
			body: JSON.stringify({
				report,
				locale,
				...(at ? { at } : {}),
				...(fresh && { fresh: true })
			}),
			...(onFirst && { headers: { accept: 'application/x-ndjson, application/json' } })
		},
		token,
		onFirst
	);

/** The core's result as plain JSON: what the API takes as `report` (bigints as decimal strings). */
export function reportJson(result: unknown): ReportJson {
	return JSON.parse(
		JSON.stringify(result, (_key, value: unknown) =>
			typeof value === 'bigint' ? value.toString() : value
		)
	) as ReportJson;
}

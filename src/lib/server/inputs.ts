/**
 * Strict validation of /api/v1 request bodies. Only the shape is checked
 * here; what a request means is the core's to decide (it refuses bad
 * settings itself, and those refusals are passed on as 400s).
 */
import type { InspectInput } from './engine.ts';
import { onlyFields } from './api.ts';
import { Problem } from './problem.ts';

const bad = (message: string, field?: string) =>
	new Problem(400, 'invalid_request', message, field ? { field } : {});

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

export interface InspectBody {
	input: InspectInput;
	explain: boolean;
	locale: string;
	/** `gist`, the short answer: only `{ overview, layers (headlines), brief, gist, accounts, meta }` (+ `explanation`); same price. */
	fields: 'all' | 'gist';
}

const INSPECT_FIELDS = [
	'request',
	'chain',
	'at',
	'rpc',
	'appData',
	'auditors',
	'explain',
	'locale',
	'fields'
] as const;

function optionalString(body: Record<string, unknown>, field: string, max: number): string {
	const value = body[field];
	if (value === undefined || value === null) return '';
	if (typeof value !== 'string') throw bad(`${field} must be a string`, field);
	if (value.length > max) throw bad(`${field} is longer than ${max} characters`, field);
	return value;
}

/** The explanation's languages: the ones the AI layer is tested in. */
export const LOCALES = ['en', 'zh'] as const;

export function locale(body: Record<string, unknown>): string {
	const value = body.locale;
	if (value === undefined || value === null) return 'en';
	if (typeof value !== 'string' || !(LOCALES as readonly string[]).includes(value)) {
		throw bad('locale must be "en" or "zh"', 'locale');
	}
	return value;
}

/** The first integer in `value` too large for a JSON number to keep exactly, as written by JS, or null. */
function unsafeNumber(value: unknown): string | null {
	if (typeof value === 'number') {
		return Number.isInteger(value) && !Number.isSafeInteger(value) ? String(value) : null;
	}
	if (Array.isArray(value)) {
		for (const item of value) {
			const found = unsafeNumber(item);
			if (found !== null) return found;
		}
		return null;
	}
	if (value && typeof value === 'object') return unsafeNumber(Object.values(value));
	return null;
}

export function parseInspect(body: Record<string, unknown>): InspectBody {
	onlyFields(body, INSPECT_FIELDS);

	// The request: a JSON-RPC object, or its text.
	let request: string;
	const raw = body.request;
	if (typeof raw === 'string') {
		request = raw;
	} else if (raw && typeof raw === 'object' && !Array.isArray(raw)) {
		const { method, params } = raw as { method?: unknown; params?: unknown };
		if (typeof method !== 'string' || !method)
			throw bad('request.method must be a string', 'request');
		if (params !== undefined && !Array.isArray(params) && (typeof params !== 'object' || !params)) {
			throw bad('request.params must be an array or an object', 'request');
		}
		// JSON.parse has already rounded any integer beyond 2^53: refuse it rather
		// than show the request's own value wrongly. (A string request is passed on
		// byte for byte.)
		const unsafe = unsafeNumber(raw);
		if (unsafe !== null) {
			throw bad(
				`request contains the number ${unsafe}, beyond 2^53: JSON numbers that large lose precision. Send quantities as strings ("0x…" or decimal), or send the whole request as a string`,
				'request'
			);
		}
		request = JSON.stringify(raw);
	} else {
		throw bad('request must be a JSON-RPC request object (or its text)', 'request');
	}
	if (!request.trim()) throw bad('request is empty', 'request');

	// The chain, if the request names none: decimal or 0x.
	let chain: string;
	if (typeof body.chain === 'number') {
		if (!Number.isSafeInteger(body.chain) || body.chain <= 0)
			throw bad('chain is not a chain ID', 'chain');
		chain = String(body.chain);
	} else {
		chain = optionalString(body, 'chain', 32).trim();
		if (chain && !/^(?:[1-9]\d*|0x[0-9a-fA-F]+)$/.test(chain)) {
			throw bad('chain must be a chain ID (decimal or 0x)', 'chain');
		}
	}

	// State at: a block number, a transaction hash, or the latest.
	let at: string;
	if (typeof body.at === 'number') {
		if (!Number.isSafeInteger(body.at) || body.at < 0) throw bad('at is not a block number', 'at');
		at = String(body.at);
	} else {
		at = optionalString(body, 'at', 80).trim();
		if (at.toLowerCase() === 'latest') at = '';
		if (at && !/^(?:\d+|0x[0-9a-fA-F]+)$/.test(at)) {
			throw bad('at must be "latest", a block number or a transaction hash', 'at');
		}
	}

	// The caller's RPC: https only on the server.
	const rpc = optionalString(body, 'rpc', 2048).trim();
	if (rpc) {
		let url: URL;
		try {
			url = new URL(rpc);
		} catch {
			throw bad('rpc is not a URL', 'rpc');
		}
		if (url.protocol !== 'https:') throw bad('rpc must be an https:// URL', 'rpc');
		if (url.username || url.password) throw bad('rpc must not carry credentials in the URL', 'rpc');
	}

	const appData = optionalString(body, 'appData', 128 * 1024);

	let auditors: string;
	if (Array.isArray(body.auditors)) {
		if (body.auditors.length > 32) throw bad('at most 32 auditors', 'auditors');
		if (!body.auditors.every((a) => typeof a === 'string' && ADDRESS.test(a.trim()))) {
			throw bad('auditors must be addresses', 'auditors');
		}
		auditors = (body.auditors as string[]).map((a) => a.trim()).join(', ');
	} else {
		auditors = optionalString(body, 'auditors', 32 * 44).trim();
	}

	if (body.explain !== undefined && typeof body.explain !== 'boolean') {
		throw bad('explain must be true or false', 'explain');
	}

	const fields = body.fields ?? 'all';
	if (fields !== 'all' && fields !== 'gist') throw bad('fields must be "all" or "gist"', 'fields');

	return {
		input: { request, chain, at, rpc, appData, auditors },
		explain: body.explain === true,
		locale: locale(body),
		fields
	};
}

const isObject = (value: unknown): value is Record<string, unknown> =>
	!!value && typeof value === 'object' && !Array.isArray(value);

/**
 * A report posted back for explanation. Only its outline is checked here;
 * the evidence is recomputed from it on the server (ids from a client are
 * never trusted) and read defensively there.
 */
export function parseExplain(body: Record<string, unknown>): {
	report: { kind: 'Classified'; value: Record<string, unknown> };
	locale: string;
} {
	onlyFields(body, ['report', 'locale']);
	const report = body.report;
	if (!isObject(report)) throw bad('report must be the report object of an inspection', 'report');
	if (report.kind !== 'Classified' || !isObject(report.value)) {
		throw bad('report must be a classified report ({ kind: "Classified", value })', 'report');
	}
	const value = report.value;
	for (const field of ['method', 'kind', 'scope']) {
		if (typeof value[field] !== 'string')
			throw bad(`report.value.${field} must be a string`, 'report');
	}
	for (const field of ['facts', 'risks', 'effects', 'inferences', 'contracts', 'readable']) {
		if (!Array.isArray(value[field])) throw bad(`report.value.${field} must be a list`, 'report');
	}
	return { report: { kind: 'Classified', value }, locale: locale(body) };
}

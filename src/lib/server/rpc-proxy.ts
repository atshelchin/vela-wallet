/**
 * elume's private RPC service (/api/rpc/[chain]): Alchemy, with the key kept
 * on the server. Only the read methods the core uses, one call or a batch of
 * at most 100, each element checked as a single call is; the whole answer is
 * capped as one call's is (alchemy.ts).
 *
 * It is not an open proxy:
 * - **Origin.** A browser request from another site is refused (403): only
 *   this origin, `APP_ORIGIN`, and localhost in development. Callers that are
 *   not browsers send no Origin and are held by the limits alone.
 * - **Limits, in calls, per IP.** A batch of 40 calls counts 40. Per minute:
 *   the Workers Rate Limiting binding `RPC_CALLS` (counted per Cloudflare
 *   location, eventually consistent: a brake, not an exact quota); without the
 *   binding (local tools), a counter in this isolate. Per hour: a counter in
 *   this isolate only (the binding has no hour period), so a brake too.
 *
 * Every refusal is the JSON `{ error }` the shells already read as
 * "unavailable": the core falls through to the user's or the public RPCs and
 * says which one answered.
 */
import { json } from '@sveltejs/kit';
import {
	ALCHEMY_MAX_BODY,
	PRIVATE_RPC_BATCH,
	PRIVATE_RPC_METHOD,
	PRIVATE_RPC_NO_CHAIN,
	PRIVATE_RPC_UNCONFIGURED,
	alchemyUrl,
	checkBatch,
	isAllowedMethod,
	mergeBatch
} from './alchemy.ts';
import { pass, unavailable } from './proxy.ts';

/**
 * Calls per IP. From docs/performance.md: one inspection asks 33–89 RPC calls
 * cold (uniswapx 33, approve 40, swap 89), fewer warm. 600 a minute is about
 * six of the heaviest inspections back to back, and 6000 an hour about 65 —
 * far above what a person or an embedding page does, yet a hard ceiling on
 * what one address can draw from the shared key.
 */
export const RPC_LIMITS = { perMinute: 600, perHour: 6000 } as const;

export interface RpcProxyEnv {
	alchemy_key?: string;
	APP_ORIGIN?: string;
	/** Workers Rate Limiting binding (wrangler.jsonc `ratelimits`), `limit` = calls per minute per key. */
	RPC_CALLS?: { limit(options: { key: string }): Promise<{ success: boolean }> };
}

export interface RpcProxyDeps {
	dev: boolean;
	now?: () => number;
	fetch?: typeof fetch;
}

const LOCAL = /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

/** Whether a browser on `origin` may use this proxy. */
export function originAllowed(origin: string, request: Request, env: RpcProxyEnv, dev: boolean) {
	if (origin === new URL(request.url).origin) return true;
	const app = env.APP_ORIGIN?.trim();
	if (app && origin === app) return true;
	return dev && LOCAL.test(origin);
}

type Window = { start: number; count: number };
const minute = new Map<string, Window>();
const hour = new Map<string, Window>();

function count(windows: Map<string, Window>, key: string, span: number, now: number) {
	const slot = windows.get(key);
	const w = slot && now - slot.start < span ? slot : { start: now, count: 0 };
	if (windows.size > 50_000) windows.clear();
	windows.set(key, w);
	return w;
}

/** Forgets every in-isolate counter (tests). */
export function resetRpcLimits(): void {
	minute.clear();
	hour.clear();
}

/**
 * Takes `n` calls for `ip`. Returns null when allowed, or the seconds to
 * wait. Nothing is taken when refused.
 */
export async function takeCalls(
	ip: string,
	n: number,
	env: RpcProxyEnv,
	now: number
): Promise<number | null> {
	const h = count(hour, ip, 3_600_000, now);
	if (h.count + n > RPC_LIMITS.perHour) return Math.ceil((h.start + 3_600_000 - now) / 1000);
	if (env.RPC_CALLS) {
		const outcomes = await Promise.all(
			Array.from({ length: n }, () => env.RPC_CALLS!.limit({ key: `rpc:${ip}` }))
		);
		if (outcomes.some((o) => !o.success)) return 60;
	} else {
		const m = count(minute, ip, 60_000, now);
		if (m.count + n > RPC_LIMITS.perMinute) return Math.ceil((m.start + 60_000 - now) / 1000);
		m.count += n;
	}
	h.count += n;
	return null;
}

const tooMany = (seconds: number) =>
	json(
		{ error: `elume's RPC limit for this address is reached; try again in ${seconds} s` },
		{ status: 429, headers: { 'retry-after': String(Math.max(1, seconds)) } }
	);

const POST_JSON = { method: 'POST', headers: { 'content-type': 'application/json' } };

export async function handleRpc(
	request: Request,
	chain: string,
	env: RpcProxyEnv,
	deps: RpcProxyDeps
): Promise<Response> {
	const origin = request.headers.get('origin');
	if (origin && !originAllowed(origin, request, env, deps.dev)) {
		return unavailable(403, "elume's RPC is not available to other sites");
	}
	const key = env.alchemy_key;
	if (!key) return unavailable(503, PRIVATE_RPC_UNCONFIGURED);
	const url = alchemyUrl(chain, key);
	if (!url) return unavailable(404, PRIVATE_RPC_NO_CHAIN);

	let body: unknown;
	try {
		body = await request.json();
	} catch {
		return unavailable(400, 'not JSON');
	}
	const ip = request.headers.get('cf-connecting-ip') ?? 'unknown';
	const now = (deps.now ?? Date.now)();

	if (Array.isArray(body)) {
		const checked = checkBatch(body);
		if (!checked.ok) return unavailable(400, PRIVATE_RPC_BATCH);
		const { forward, refused } = checked;
		if (forward.length === 0) return json(mergeBatch([], refused, []));
		const wait = await takeCalls(ip, forward.length, env, now);
		if (wait !== null) return tooMany(wait);
		const upstream = await pass(
			url,
			{
				...POST_JSON,
				body: JSON.stringify(forward.map(({ call }, i) => ({ jsonrpc: '2.0', id: i + 1, ...call })))
			},
			ALCHEMY_MAX_BODY,
			undefined,
			deps.fetch
		);
		if (!upstream.ok) return upstream;
		let answers: unknown;
		try {
			answers = await upstream.json();
		} catch {
			return unavailable(502, 'the upstream answer is not JSON');
		}
		const merged = mergeBatch(forward, refused, answers);
		// Not a batch answer (Alchemy refused the batch as a whole): passed on as it came.
		return merged ? json(merged) : json(answers, { status: upstream.status });
	}

	const call = (body && typeof body === 'object' ? body : {}) as {
		method?: unknown;
		params?: unknown;
	};
	if (!isAllowedMethod(call.method) || !Array.isArray(call.params)) {
		return unavailable(400, PRIVATE_RPC_METHOD);
	}
	const wait = await takeCalls(ip, 1, env, now);
	if (wait !== null) return tooMany(wait);
	return pass(
		url,
		{
			...POST_JSON,
			body: JSON.stringify({ jsonrpc: '2.0', id: 1, method: call.method, params: call.params })
		},
		ALCHEMY_MAX_BODY,
		undefined,
		deps.fetch
	);
}

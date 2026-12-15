/**
 * §28 (docs/multisig-machines.md): a test build never writes to production.
 *
 * The rule is the core's (`service_defaults::write_verdict`, wasm
 * `productionWriteVerdict`): in a TEST build, a write — any method but
 * GET/HEAD/OPTIONS; a JSON-RPC POST asking only reads is a read — to a
 * production host (`*.getvela.app` and the defaults' hosts) is refused
 * before it leaves the page, logged, and said honestly ("This test build
 * won't write to the live service; point it at a local one."). Reads stay
 * allowed.
 *
 * The web's test build is the dev server (`vite dev`: `import.meta.env.DEV`).
 * The hosted wallet is not, and installs nothing:
 * `installProductionWriteGuard` returns before touching `fetch`.
 *
 * The opt-in, off by default: `VELA_ALLOW_PRODUCTION_WRITES=1` when the dev
 * server starts, or the dev setting
 * `localStorage['vela.dev.allowProductionWrites'] = '1'`.
 */
import {
	PRODUCTION_WRITE_REFUSED_ENGLISH,
	PRODUCTION_WRITE_REFUSED_KEY
} from '#lib/core/generated/serviceDefaults.ts';

/** The dev setting that opts a test build in. */
export const OPT_IN_KEY = 'vela.dev.allowProductionWrites';

export interface GuardPolicy {
	testBuild: boolean;
	allowProductionWrites: boolean;
}

export type WriteVerdict =
	{ verdict: 'allowed' } | { verdict: 'refused'; host: string; key: string; message: string };

/** The core's answer for one request (`productionWriteVerdict`). */
export type Decide = (ask: {
	testBuild: boolean;
	allowProductionWrites: boolean;
	method: string;
	url: string;
	body?: string;
}) => Promise<WriteVerdict>;

/** A test build's write to a production service, refused before it left. */
export class ProductionWriteRefused extends TypeError {
	readonly host: string;
	readonly key = PRODUCTION_WRITE_REFUSED_KEY;
	constructor(host: string) {
		super(`${PRODUCTION_WRITE_REFUSED_ENGLISH} (${host})`);
		this.name = 'ProductionWriteRefused';
		this.host = host;
	}
}

/**
 * r18-8 (§28, §32): whether `error` is this test build's refusal — its own
 * kind, never the network's. By name too: an error handed across realms
 * fails `instanceof`.
 */
export function isProductionWriteRefused(error: unknown): error is ProductionWriteRefused {
	return (
		error instanceof ProductionWriteRefused ||
		(typeof error === 'object' &&
			error !== null &&
			(error as { name?: unknown }).name === 'ProductionWriteRefused')
	);
}

/**
 * r18-8 (§28): whether `error` says this test build refused the write it
 * stands for — the refusal itself, or a failure that carries it as a fact
 * (`productionWriteRefused: true`: the pool's `PoolFailedError`, a submit's
 * `UserOpNotSentError`). Read by name, like {@link isProductionWriteRefused}.
 */
export function refusedByThisBuild(error: unknown): boolean {
	return (
		isProductionWriteRefused(error) ||
		(typeof error === 'object' &&
			error !== null &&
			(error as { productionWriteRefused?: unknown }).productionWriteRefused === true)
	);
}

/** Methods the core never counts as a write: no need to ask it. */
const READ_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

async function bodyText(input: RequestInfo | URL, init?: RequestInit): Promise<string | undefined> {
	const body = init?.body;
	if (typeof body === 'string') return body;
	if (body instanceof URLSearchParams) return body.toString();
	if (body == null && input instanceof Request) {
		try {
			return await input.clone().text();
		} catch {
			return undefined;
		}
	}
	return undefined;
}

/**
 * `inner`, guarded: each request a test build would send is judged by
 * `decide` (the core) first. A refusal rejects with
 * {@link ProductionWriteRefused} and is logged; nothing reaches `inner`.
 */
export function guardFetch(
	inner: typeof fetch,
	policy: () => Promise<GuardPolicy> | GuardPolicy,
	decide: Decide
): typeof fetch {
	return async (input: RequestInfo | URL, init?: RequestInit) => {
		const method = (
			init?.method ?? (input instanceof Request ? input.method : 'GET')
		).toUpperCase();
		if (READ_METHODS.has(method)) return inner(input, init);
		const { testBuild, allowProductionWrites } = await policy();
		if (!testBuild || allowProductionWrites) return inner(input, init);
		const url = input instanceof Request ? input.url : String(input);
		const verdict = await decide({
			testBuild,
			allowProductionWrites,
			method,
			url,
			body: await bodyText(input, init)
		});
		if (verdict.verdict === 'refused') {
			console.warn(`[vela-wallet] guard: refused ${method} ${url} — ${verdict.message}`);
			throw new ProductionWriteRefused(verdict.host);
		}
		return inner(input, init);
	};
}

/** `1` or `true` opts in (the core's `opt_in`). */
export function optedIn(value: string | null | undefined): boolean {
	const v = (value ?? '').trim().toLowerCase();
	return v === '1' || v === 'true';
}

function devSetting(): boolean {
	try {
		return optedIn(localStorage.getItem(OPT_IN_KEY));
	} catch {
		return false;
	}
}

/** This page's policy: the dev server's, or none. */
export function thisBuild(): () => Promise<GuardPolicy> {
	return async () => {
		if (import.meta.env.DEV) {
			return {
				testBuild: true,
				allowProductionWrites: optedIn(__VELA_ALLOW_PRODUCTION_WRITES__) || devSetting()
			};
		}
		return { testBuild: false, allowProductionWrites: false };
	};
}

/** The core's door (loads the module once — a write is about to need it anyway). */
const coreDecide: Decide = async (ask) => {
	const { loadCore, productionWriteVerdict } = await import('#lib/core/client.ts');
	await loadCore();
	return JSON.parse(productionWriteVerdict(JSON.stringify(ask))) as WriteVerdict;
};

let installed = false;

/**
 * Put the guard in front of `fetch` on the dev server. The hosted wallet's
 * build skips it at compile time.
 */
export function installProductionWriteGuard(): void {
	if (installed || typeof window === 'undefined') return;
	if (!import.meta.env.DEV) return;
	installed = true;
	const inner = window.fetch.bind(window);
	window.fetch = guardFetch(inner, thisBuild(), coreDecide);
}

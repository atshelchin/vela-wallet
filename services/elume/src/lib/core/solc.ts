/**
 * How the shell runs solc for `CompileRequest`: the official emscripten
 * build from binaries.soliditylang.org, run only if its sha256 is the one the
 * official list gives, in a worker of its own that is thrown away after each
 * compile. Builds are cached in the Cache API and checked again every time
 * they come out of it.
 *
 * Always resolves: a compiler that cannot run is `Unavailable`; one that ran
 * returns its output as is, compile errors included, for the core to read.
 */
import type { CompileRequest, CompileResponse } from './generated/inspect/inspect.ts';

export const SOLC_BIN = 'https://binaries.soliditylang.org/emscripten-wasm32';

const DOWNLOAD_TIMEOUT = 120_000;
const COMPILE_TIMEOUT = 180_000;
const CACHE = 'elume-solc';

type Build = { path: string; longVersion: string; sha256: string };

const unavailable = (reason: string): CompileResponse => ({ kind: 'Unavailable', reason });
const reasonOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

export function compile(request: CompileRequest): Promise<CompileResponse> {
	return inBrowser(request.version, request.input);
}

let list: Promise<Build[]> | undefined;

function builds(): Promise<Build[]> {
	list ??= (async () => {
		const response = await fetch(`${SOLC_BIN}/list.json`, {
			signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT)
		});
		if (!response.ok) throw new Error(`the solc list answered HTTP ${response.status}`);
		const body = (await response.json()) as { builds?: unknown };
		if (!Array.isArray(body.builds)) throw new Error('the solc list has an unexpected shape');
		return body.builds.flatMap((b: { path?: unknown; longVersion?: unknown; sha256?: unknown }) =>
			typeof b?.path === 'string' &&
			typeof b.longVersion === 'string' &&
			typeof b.sha256 === 'string'
				? [{ path: b.path, longVersion: b.longVersion, sha256: b.sha256.toLowerCase() }]
				: []
		);
	})().catch((error) => {
		list = undefined; // the next compile asks again
		throw error;
	});
	return list;
}

async function sha256(bytes: ArrayBuffer): Promise<string> {
	const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
	return '0x' + Array.from(digest, (b) => b.toString(16).padStart(2, '0')).join('');
}

/** The checked source of a build. */
async function soljson(version: string): Promise<string> {
	const build = (await builds()).find((b) => b.longVersion === version);
	if (!build) throw new Error(`solc ${version} is not in the official list`);
	const url = `${SOLC_BIN}/${build.path}`;

	const cache = await caches.open(CACHE).catch(() => null);
	const cached = await cache?.match(url);
	const bytes = cached
		? await cached.arrayBuffer()
		: await (async () => {
				const response = await fetch(url, { signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT) });
				if (!response.ok) throw new Error(`the solc download answered HTTP ${response.status}`);
				return response.arrayBuffer();
			})();
	if ((await sha256(bytes)) !== build.sha256) {
		if (cached) await cache?.delete(url);
		throw new Error(`solc ${version} does not match the hash in the official list`);
	}
	if (!cached) await cache?.put(url, new Response(bytes)).catch(() => {});
	return new TextDecoder().decode(bytes);
}

/**
 * Runs in the worker after soljson. >= 0.5 exports `solidity_compile`,
 * 0.4.11–0.4.26 `compileStandard`; older builds have no standard JSON.
 * A build still instantiating says so with `calledRun === false`.
 */
const WORKER_TAIL = `
;(function () {
	function run(input) {
		var name = typeof Module._solidity_compile === 'function' ? 'solidity_compile'
			: typeof Module._compileStandard === 'function' ? 'compileStandard' : null;
		if (!name) { postMessage({ ok: false, error: 'this solc build has no standard JSON interface' }); return; }
		try { postMessage({ ok: true, output: Module.cwrap(name, 'string', ['string', 'number'])(input, 0) }); }
		catch (e) { postMessage({ ok: false, error: String((e && e.message) || e) }); }
	}
	var ready = Module.calledRun !== false, pending = [];
	if (!ready) {
		var before = Module.onRuntimeInitialized;
		Module.onRuntimeInitialized = function () { if (before) before(); ready = true; pending.splice(0).forEach(run); };
	}
	self.onmessage = function (e) { if (ready) run(e.data); else pending.push(e.data); };
})();
`;

async function inBrowser(version: string, input: string): Promise<CompileResponse> {
	if (typeof Worker === 'undefined') return unavailable('this environment cannot run workers');
	let source: string;
	try {
		source = await soljson(version);
	} catch (error) {
		return unavailable(reasonOf(error));
	}
	const url = URL.createObjectURL(new Blob([source, WORKER_TAIL], { type: 'text/javascript' }));
	const worker = new Worker(url);
	try {
		return await new Promise<CompileResponse>((resolve) => {
			const timer = setTimeout(
				() => resolve(unavailable(`solc ${version} did not finish in ${COMPILE_TIMEOUT / 1000} s`)),
				COMPILE_TIMEOUT
			);
			worker.onmessage = (e: MessageEvent<{ ok: boolean; output?: string; error?: string }>) => {
				clearTimeout(timer);
				resolve(
					e.data.ok
						? { kind: 'Output', json: e.data.output ?? '' }
						: unavailable(e.data.error ?? 'the compiler failed')
				);
			};
			worker.onerror = (e) => {
				clearTimeout(timer);
				resolve(unavailable(`the compiler worker failed: ${e.message || 'unknown error'}`));
			};
			worker.postMessage(input);
		});
	} finally {
		worker.terminate();
		URL.revokeObjectURL(url);
	}
}

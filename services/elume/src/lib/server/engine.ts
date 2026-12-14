/**
 * The same wasm core the browser runs, run on the server for the API.
 *
 * Only the shell differs: effects are performed here (transport.ts) instead
 * of in the browser, the private RPC is called directly instead of through
 * /api/rpc, and sources are never compiled: the core is put in
 * `TrustChannel` mode and every `Compile` it might still ask for answers
 * `Unavailable`, so source verification is labelled as the channel's, never
 * as reproduced. A run that hits its deadline returns the latest view with
 * `complete: false` and the sections still pending named; nothing pending is
 * ever reported as absent.
 */
import {
	BincodeDeserializer,
	BincodeSerializer
} from '#lib/core/generated/inspect/bincode/index.ts';
import * as I from '#lib/core/generated/inspect/inspect.ts';
import {
	RpcBatcher,
	RpcCache,
	type BatchSupport,
	type Refused,
	type RpcTarget
} from '#lib/core/batch.ts';
import { Shell, encodeWith, type Codec } from '#lib/core/shell.svelte.ts';
import { InspectCore, loadCore } from '#lib/core/wasm.ts';
import cargo from '../../../rust/Cargo.toml?raw';
import {
	ALCHEMY_MAX_BODY,
	PRIVATE_RPC_METHOD,
	PRIVATE_RPC_NO_CHAIN,
	PRIVATE_RPC_UNCONFIGURED,
	alchemyUrl,
	isAllowedMethod
} from './alchemy.ts';
import { toPlain, type Plain } from './json.ts';
import {
	HttpCache,
	Slots,
	freshFor,
	isServerFetchable,
	reasonOf,
	request,
	type Fetch
} from './transport.ts';

/** `elume-core <workspace version>`, read from rust/Cargo.toml at build time. */
export const ENGINE = `elume-core ${/^\s*version\s*=\s*"([^"]+)"/m.exec(cargo)?.[1] ?? 'unknown'}`;

export const DEFAULT_DEADLINE_MS = 45_000;
/**
 * Outbound requests one run may make before further ones are answered as
 * unavailable (the core then labels what it could not read). Workers cap
 * subrequests per invocation; billing and the AI layer need a few more.
 */
export const DEFAULT_SUBREQUEST_BUDGET = 900;

/** GETs one inspection keeps open at once: below a Worker's six connections (see `httpSlots`). */
export const DEFAULT_HTTP_SLOTS = 4;

/** Calls in one JSON-RPC batch: to Alchemy, and to any other RPC that takes batches. */
export const PRIVATE_BATCH = 100;
export const OTHER_BATCH = 10;

/**
 * For the isolate, shared by its inspections: answers pinned to a block hash
 * (they cannot change), GET answers as long as their own Cache-Control allows
 * and at most 60 s, and which RPCs were found to take batches.
 */
export interface EngineCaches {
	rpc: RpcCache;
	http: HttpCache;
	batchSupport: Map<string, BatchSupport>;
}
const ISOLATE: EngineCaches = {
	rpc: new RpcCache(4096, 4 * 1024 * 1024),
	http: new HttpCache(64, 8 * 1024 * 1024),
	batchSupport: new Map()
};

/**
 * Inspections running at once in one isolate, at most. The isolate has 128 MB,
 * and the core's wasm memory grows with each inspection running alongside and
 * never shrinks (measured, the heaviest example, a UserOperation: 1 at once →
 * 20 MiB, 2 → 30, 3 → 36, 6 → 55). The worst case of the isolate, in MiB:
 * wasm 30 (2 at once) + RPC cache 4 + HTTP cache 8 + list cache 8 + answers
 * being read 12 (READING_BUDGET) + the AI layer's stores 12 + request bodies
 * and per-request stores 4 + code ≈ 12: about 90 of 128.
 */
export const MAX_INSPECTIONS = 2;
/** How long an inspection waits for one of those slots before the request is refused (503, not charged). */
export const INSPECTION_WAIT_MS = 20_000;

/** Thrown by `run` when no slot freed up in time; nothing was asked. */
export class EngineBusy extends Error {
	constructor() {
		super('this server is running as many inspections as it can at once');
		this.name = 'EngineBusy';
	}
}

/** At most `size` holders; the rest wait in order of arrival, each for at most its own time. */
export class Turnstile {
	#busy = 0;
	readonly #waiting: { go: () => void }[] = [];
	constructor(readonly size: number) {}

	get busy(): number {
		return this.#busy;
	}

	get waiting(): number {
		return this.#waiting.length;
	}

	/** Resolves with the function that frees the slot (once), or rejects with EngineBusy after `waitMs`. */
	async enter(waitMs: number): Promise<() => void> {
		if (this.#busy < this.size) {
			this.#busy++;
		} else {
			await new Promise<void>((resolve, reject) => {
				const entry = {
					go: () => {
						clearTimeout(timer);
						resolve();
					}
				};
				const timer = setTimeout(() => {
					const at = this.#waiting.indexOf(entry);
					if (at >= 0) this.#waiting.splice(at, 1);
					reject(new EngineBusy());
				}, waitMs);
				this.#waiting.push(entry);
			});
		}
		let left = false;
		return () => {
			if (left) return;
			left = true;
			// A freed slot goes straight to the next in line: never more than `size`.
			const next = this.#waiting.shift();
			if (next) next.go();
			else this.#busy--;
		};
	}
}
const INSPECTIONS = new Turnstile(MAX_INSPECTIONS);

export const COMPILE_UNAVAILABLE =
	'sources are not compiled on the server: the verification shown is the channel’s (Sourcify or Blockscout), not reproduced';

export interface InspectInput {
	/** The JSON-RPC request, as text. */
	request: string;
	chain?: string;
	/** A block number, a transaction hash (state just before it), or '' for the latest. */
	at?: string;
	/** The caller's own RPC (https). */
	rpc?: string;
	appData?: string;
	auditors?: string;
	/** The address lists and GoPlus, as JSON (`{ disabled, token_lists, goplus }`); '' for the defaults. */
	lists?: string;
	/** A transaction entered by its hash: re-run just before it was mined (default) or as if sent now. */
	moment?: 'before' | 'now';
}

export interface EngineDeps {
	fetch?: Fetch;
	/** Alchemy key for the `Private` endpoint; without it that endpoint is unavailable. */
	alchemyKey?: string;
	deadlineMs?: number;
	subrequestBudget?: number;
	now?: () => number;
	/** Defaults to the isolate's; a test passes its own. */
	caches?: EngineCaches;
	/** The colo's list copies; defaults to the Workers Cache API where there is one. */
	listStore?: ListStore | null;
	/**
	 * GETs (explorers, GoPlus, Sourcify, lists) open at once, at most. A Worker
	 * invocation holds six connections and queues the rest in arrival order:
	 * kept below six, a slow explorer can never stand between the simulation's
	 * next JSON-RPC POST and a free connection.
	 */
	httpSlots?: number;
	/** JSON-RPC batching (default on); off sends every call alone, as before. */
	batch?: boolean;
	/** The isolate's inspection slots (default: MAX_INSPECTIONS of them); a test passes its own. */
	inspections?: Turnstile;
	/** How long `run` waits for a slot (default INSPECTION_WAIT_MS). */
	inspectionWaitMs?: number;
}

/** A plain-JSON `ViewModel`, the shape the browser's `InspectView` has. */
export type ViewJson = { [key: string]: Plain };
/** `ViewModel.result` as plain JSON: `{ kind: 'Classified', value: Report }` etc. */
export type ReportJson =
	{ kind: 'Empty' } | { kind: 'Failed' | 'Classified' | 'Transaction'; value: ViewJson };

export interface EngineRun {
	view: ViewJson;
	report: ReportJson;
	/** Every effect settled before the deadline. */
	complete: boolean;
	/** Sections still `Pending` (empty when complete). */
	pending: string[];
	elapsedMs: number;
	/** Outbound requests made (subrequests), by kind; one JSON-RPC batch is one request. */
	subrequests: { http: number; rpc: number; refused: number };
	/** What the core asked for, and how much of it never left the isolate. */
	calls: { rpc: number; rpcCached: number; httpCached: number };
	/** The settings the core refused (bad chain, block, RPC, auditors), if any. */
	settingsError: string | null;
}

interface CachedAnswer {
	response: I.HttpResponse;
	fetched_at: bigint | null;
	stale_because: string | null;
}

/**
 * List files kept in this isolate across inspections (each a day at most), by
 * URL, least recently used first. Measured: 26 files, 1.39 MB for Ethereum
 * (863 KB of it the Uniswap token list), plus one ~50 KB deployments file per
 * further chain. Bounded all the same (a settings change could name others).
 */
const LIST_FILES = new Map<string, { at: number; answer: I.HttpResponse; bytes: number }>();
/** Three chains' lists (Ethereum's count 2.65 MiB, two bytes a character); see MAX_INSPECTIONS for the whole isolate. */
export const LIST_LIMITS = { entries: 64, bytes: 8 * 1024 * 1024, maxAgeSecs: 24 * 3600 };
let listBytes = 0;

function keepList(url: string, at: number, answer: I.HttpResponse) {
	const bytes = answer.kind === 'Ok' ? answer.body.length * 2 : 0;
	if (bytes > LIST_LIMITS.bytes / 2) return;
	dropList(url);
	LIST_FILES.set(url, { at, answer, bytes });
	listBytes += bytes;
	while (LIST_FILES.size > LIST_LIMITS.entries || listBytes > LIST_LIMITS.bytes) {
		const oldest = LIST_FILES.keys().next().value;
		if (oldest === undefined) break;
		dropList(oldest);
	}
}

function dropList(url: string) {
	const kept = LIST_FILES.get(url);
	if (!kept) return;
	listBytes -= kept.bytes;
	LIST_FILES.delete(url);
}

/** A kept list file, marked most recently used. */
function listOf(url: string) {
	const kept = LIST_FILES.get(url);
	if (kept) {
		LIST_FILES.delete(url);
		LIST_FILES.set(url, kept);
	}
	return kept;
}

/**
 * The colo's copy of the list files, behind the isolate's: a Worker isolate
 * is short-lived, and without it each new one fetches every list file again
 * (27 subrequests for an inspection on a chain the lists cover). The
 * Workers Cache API where there is one (never in Node, vitest or on
 * workers.dev, where it does nothing); the same freshness rule as the
 * isolate's copy: the time it was fetched travels with it.
 */
export interface ListStore {
	match(url: string): Promise<Response | undefined>;
	put(url: string, response: Response): Promise<void>;
}
const FETCHED_AT = 'x-elume-fetched-at';
function coloLists(): ListStore | null {
	const store = (globalThis as { caches?: { default?: Cache } }).caches?.default;
	if (!store) return null;
	return {
		match: (url) => store.match(url).catch(() => undefined),
		put: (url, response) => store.put(url, response).catch(() => undefined)
	};
}

/** The list cache's size (tests, and the report's numbers). */
export const listCacheSize = () => ({ entries: LIST_FILES.size, bytes: listBytes });
/** Empties the list cache (tests). */
export function clearListCache(): void {
	LIST_FILES.clear();
	listBytes = 0;
}

const bincode = () => new BincodeSerializer();
const codec: Codec<I.Event, I.Effect, I.ViewModel> = {
	encodeEvent: encodeWith(bincode, I.serializeEvent),
	decodeRequests: (bytes) => I.Requests.deserialize(new BincodeDeserializer(bytes)).value,
	decodeView: (bytes) => I.ViewModel.deserialize(new BincodeDeserializer(bytes))
};
const httpOut = encodeWith(bincode, I.serializeHttpResponse);
const rpcOut = encodeWith(bincode, I.serializeRpcResponse);
const compileOut = encodeWith(bincode, I.serializeCompileResponse);
const cachedOut = encodeWith(bincode, (value: I.CachedResponse, serializer: BincodeSerializer) =>
	value.serialize(serializer)
);

/** One inspection on the server: prepare, then run once, then it is disposed. */
export class ServerInspection {
	readonly #shell: Shell<I.Event, I.Effect, I.ViewModel>;
	readonly #abort = new AbortController();
	readonly #deps: Required<Omit<EngineDeps, 'alchemyKey'>> & { alchemyKey?: string };
	readonly #counts = { http: 0, rpc: 0, refused: 0 };
	readonly #calls = { httpCached: 0 };
	readonly #batcher: RpcBatcher;
	/** GETs in flight, so identical ones asked at once share one request. */
	readonly #gets = new Map<string, Promise<I.HttpResponse>>();
	readonly #getSlots: Slots;
	#started = false;
	#leave: () => void = () => {};

	private constructor(shell: Shell<I.Event, I.Effect, I.ViewModel>, deps: EngineDeps) {
		this.#shell = shell;
		this.#deps = {
			fetch: deps.fetch ?? ((input, init) => fetch(input, init)),
			alchemyKey: deps.alchemyKey,
			deadlineMs: deps.deadlineMs ?? DEFAULT_DEADLINE_MS,
			subrequestBudget: deps.subrequestBudget ?? DEFAULT_SUBREQUEST_BUDGET,
			now: deps.now ?? (() => Date.now()),
			caches: deps.caches ?? ISOLATE,
			batch: deps.batch ?? true,
			httpSlots: deps.httpSlots ?? DEFAULT_HTTP_SLOTS,
			inspections: deps.inspections ?? INSPECTIONS,
			inspectionWaitMs: deps.inspectionWaitMs ?? INSPECTION_WAIT_MS,
			listStore: deps.listStore === undefined ? coloLists() : deps.listStore
		};
		this.#getSlots = new Slots(Math.max(1, this.#deps.httpSlots));
		this.#batcher = new RpcBatcher({
			cache: this.#deps.caches.rpc,
			support: this.#deps.caches.batchSupport
		});
	}

	/** Loads the core and hands it the request and settings; nothing is fetched yet. */
	static async prepare(input: InspectInput, deps: EngineDeps = {}): Promise<ServerInspection> {
		await loadCore();
		const ref: { self?: ServerInspection } = {};
		const shell = new Shell(new InspectCore(), codec, {
			Http: ({ value }) => ref.self!.#http(value.url).then(httpOut),
			Cached: ({ value }) =>
				ref
					.self!.#cached(value)
					.then((a) => cachedOut(new I.CachedResponse(a.response, a.fetched_at, a.stale_because))),
			Rpc: ({ value }) => ref.self!.#rpc(value).then(rpcOut),
			Compile: () =>
				compileOut({ kind: 'Unavailable', reason: COMPILE_UNAVAILABLE } as I.CompileResponse)
		});
		const self = new ServerInspection(shell, deps);
		ref.self = self;
		try {
			shell.dispatch(I.eventCompileModeChanged({ kind: 'TrustChannel' }));
			shell.dispatch(I.eventInputChanged(input.request));
			shell.dispatch(I.eventChainChanged(input.chain ?? ''));
			shell.dispatch(I.eventAtBlockChanged(input.at ?? ''));
			shell.dispatch(I.eventRpcChanged(input.rpc ?? ''));
			shell.dispatch(I.eventAppDataChanged(input.appData ?? ''));
			shell.dispatch(I.eventAuditorsChanged(input.auditors ?? ''));
			shell.dispatch(I.eventListsChanged(input.lists ?? ''));
			shell.dispatch(
				I.eventMomentChanged({ kind: input.moment === 'now' ? 'Now' : 'BeforeMined' })
			);
		} catch (error) {
			self.dispose();
			throw error;
		}
		return self;
	}

	/** The core's objection to the settings, or null. Read before charging. */
	get settingsError(): string | null {
		return this.#shell.view.settings_error;
	}

	get canInspect(): boolean {
		return this.#shell.view.can_inspect;
	}

	/**
	 * The input names a transaction (its hash, or a link to it) whose network neither the link nor
	 * `chain` gives: the API asks for `chain` rather than probe networks for a key's caller.
	 */
	get needsChain(): boolean {
		const tx = this.#shell.view.tx_input;
		return !!tx && tx.chain_id == null && !this.#shell.view.chain.trim();
	}

	/**
	 * Starts the inspection and waits for every effect, or for the deadline.
	 * Never rejects for an effect: a failed read is a `Failed` answer the core
	 * labels, and a run cut short is `complete: false`.
	 */
	async run(): Promise<EngineRun> {
		if (this.#started) throw new Error('an inspection runs once');
		this.#started = true;
		// Held until dispose, which frees the core; the deadline starts once it is held.
		this.#leave = await this.#deps.inspections.enter(this.#deps.inspectionWaitMs);
		if (this.#abort.signal.aborted) {
			this.#leave();
			throw new Error('the inspection was disposed');
		}
		const started = this.#deps.now();
		this.#shell.dispatch(I.eventInspect());

		let timer: ReturnType<typeof setTimeout> | undefined;
		const deadline = new Promise<'deadline'>((resolve) => {
			timer = setTimeout(() => resolve('deadline'), this.#deps.deadlineMs);
		});
		const settled = this.#shell.settled().then(
			() => 'settled' as const,
			(error: unknown) => {
				// A handler threw (they are written not to): its section stays pending.
				console.error('[engine] an effect failed', reasonOf(error));
				return 'failed' as const;
			}
		);
		const outcome = await Promise.race([settled, deadline]);
		clearTimeout(timer);
		if (outcome !== 'settled') this.#abort.abort();

		const view = toPlain(this.#shell.view) as ViewJson;
		const report = view.result as ReportJson;
		const pending = pendingSections(report);
		return {
			view,
			report,
			complete: outcome === 'settled' && pending.length === 0,
			pending,
			elapsedMs: this.#deps.now() - started,
			subrequests: { ...this.#counts },
			calls: {
				rpc: this.#batcher.stats.calls,
				rpcCached: this.#batcher.stats.cached + this.#batcher.stats.shared,
				httpCached: this.#calls.httpCached
			},
			settingsError: this.#shell.view.settings_error
		};
	}

	/** Stops every request still running and frees the core. Safe to call twice. */
	dispose(): void {
		this.#abort.abort();
		this.#shell.dispose();
		this.#leave();
	}

	#budget(): string | null {
		if (this.#counts.http + this.#counts.rpc < this.#deps.subrequestBudget) return null;
		this.#counts.refused++;
		return `not asked: this server run reached its limit of ${this.#deps.subrequestBudget} outbound requests`;
	}

	#http(url: string): Promise<I.HttpResponse> {
		if (!isServerFetchable(url)) {
			return Promise.resolve({
				kind: 'Failed',
				reason: 'not fetched: the server fetches https:// URLs only'
			});
		}
		const cached = this.#deps.caches.http.get(url);
		if (cached) {
			this.#calls.httpCached++;
			return Promise.resolve(cached);
		}
		// A plain GET of a file the core itself fetches as a list (the context plan
		// reads the token list too): the day's copy, not a second megabyte.
		const listed = listOf(url);
		if (listed && Math.floor(this.#deps.now() / 1000) - listed.at < LIST_LIMITS.maxAgeSecs) {
			this.#calls.httpCached++;
			return Promise.resolve(listed.answer);
		}
		const running = this.#gets.get(url);
		if (running) {
			this.#calls.httpCached++;
			return running;
		}
		const answer = this.#fetchGet(url).finally(() => this.#gets.delete(url));
		this.#gets.set(url, answer);
		return answer;
	}

	async #fetchGet(url: string): Promise<I.HttpResponse> {
		const refused = this.#budget();
		if (refused) return { kind: 'Failed', reason: refused };
		this.#counts.http++;
		let ttl = 0;
		// The wait for a slot is not the request's: its timeout starts when it is sent.
		const answer = await this.#getSlots.run(() =>
			request(
				url,
				{},
				{
					fetch: this.#deps.fetch,
					signal: this.#abort.signal,
					onHeaders: (headers) => (ttl = freshFor(headers))
				}
			)
		);
		this.#deps.caches.http.put(url, answer, ttl);
		return answer;
	}

	/**
	 * A list file with the core's cache hint: kept in the isolate for
	 * `max_age_secs` (they change daily and run to megabytes), the last good
	 * copy served when a refresh fails. Each fetch counts against the budget.
	 */
	async #cached(op: I.CachedGet): Promise<CachedAnswer> {
		const now = Math.floor(this.#deps.now() / 1000);
		const maxAge = Number(op.max_age_secs);
		let kept = listOf(op.url);
		if (kept && now - kept.at < maxAge) {
			this.#calls.httpCached++;
			return { response: kept.answer, fetched_at: BigInt(kept.at), stale_because: null };
		}
		const store = this.#deps.listStore;
		if (store) {
			const hit = await store.match(op.url);
			const at = Number(hit?.headers.get(FETCHED_AT) ?? NaN);
			if (hit && Number.isFinite(at) && (!kept || at > kept.at)) {
				const answer: I.HttpResponse = { kind: 'Ok', status: 200, body: await hit.text() };
				keepList(op.url, at, answer);
				kept = { at, answer, bytes: 0 };
				if (now - at < maxAge) {
					this.#calls.httpCached++;
					return { response: answer, fetched_at: BigInt(at), stale_because: null };
				}
			}
		}
		const fresh = await this.#http(op.url);
		if (fresh.kind === 'Ok' && fresh.status === 200) {
			keepList(op.url, now, fresh);
			await store?.put(
				op.url,
				new Response(fresh.body, {
					headers: {
						[FETCHED_AT]: String(now),
						'content-type': 'application/json',
						// The colo keeps it a little past a day, so a failed refresh can serve it stale.
						'cache-control': `max-age=${maxAge * 2}`
					}
				})
			);
			return { response: fresh, fetched_at: BigInt(now), stale_because: null };
		}
		const why =
			fresh.kind === 'Ok' ? (fresh.status === 404 ? null : `HTTP ${fresh.status}`) : fresh.reason;
		if (op.keep_stale && kept && why !== null) {
			return { response: kept.answer, fetched_at: BigInt(kept.at), stale_because: why };
		}
		return { response: fresh, fetched_at: null, stale_because: null };
	}

	#rpc(call: I.RpcCall): Promise<I.RpcResponse> {
		let target: RpcTarget;
		if (call.endpoint.kind === 'Private') {
			// The same refusals, in the same words, as the browser's /api/rpc proxy.
			const key = this.#deps.alchemyKey;
			const fail = (reason: string) => Promise.resolve<I.RpcResponse>({ kind: 'Failed', reason });
			if (!key) return fail(PRIVATE_RPC_UNCONFIGURED);
			const chain = call.chain_id.toString(10);
			const alchemy = alchemyUrl(chain, key);
			if (!alchemy) return fail(PRIVATE_RPC_NO_CHAIN);
			if (!isAllowedMethod(call.method)) return fail(PRIVATE_RPC_METHOD);
			target = {
				key: `private:${chain}`,
				batches: 'yes',
				max: this.#deps.batch ? PRIVATE_BATCH : 1,
				post: (body) => this.#post(alchemy, body, ALCHEMY_MAX_BODY)
			};
		} else {
			const url = call.endpoint.url;
			if (!isServerFetchable(url)) {
				return Promise.resolve({
					kind: 'Failed',
					reason: 'not asked: the server calls https:// RPCs only'
				});
			}
			target = {
				key: `url:${url}`,
				batches: 'detect',
				max: this.#deps.batch ? OTHER_BATCH : 1,
				post: (body) => this.#post(url, body)
			};
		}
		return this.#batcher.call(target, call.method, call.params);
	}

	/** One POST of one call or one batch: one subrequest. */
	async #post(url: string, body: string, maxBody?: number): Promise<I.HttpResponse | Refused> {
		const refused = this.#budget();
		if (refused) return { kind: 'Refused', reason: refused };
		this.#counts.rpc++;
		const answer = await request(
			url,
			{ method: 'POST', headers: { 'content-type': 'application/json' }, body },
			{ fetch: this.#deps.fetch, signal: this.#abort.signal, maxBody }
		);
		// A stopped run says nothing about the endpoint.
		if (this.#abort.signal.aborted && answer.kind === 'Failed') {
			return { kind: 'Refused', reason: answer.reason };
		}
		return answer;
	}
}

/** Prepares, runs and disposes one inspection. */
export async function inspectOnServer(
	input: InspectInput,
	deps: EngineDeps = {}
): Promise<EngineRun> {
	const inspection = await ServerInspection.prepare(input, deps);
	try {
		return await inspection.run();
	} finally {
		inspection.dispose();
	}
}

type Section = { [key: string]: Plain };
const isPending = (section: Plain | undefined): boolean =>
	!!section &&
	typeof section === 'object' &&
	!Array.isArray(section) &&
	typeof section.status === 'object' &&
	section.status !== null &&
	!Array.isArray(section.status) &&
	section.status.kind === 'Pending';

/** Names of the report's sections whose status is still `Pending`. */
export function pendingSections(report: ReportJson): string[] {
	if (report.kind !== 'Classified') return [];
	const r = report.value;
	const names: string[] = [];
	const list = (value: Plain | undefined) => (Array.isArray(value) ? (value as Section[]) : []);
	list(r.contracts).forEach((c, i) => {
		if (isPending(c)) names.push(`contract: ${String(c.title ?? i)}`);
	});
	list(r.readable).forEach((c, i) => {
		if (isPending(c)) names.push(`readable: ${String(c.title ?? i)}`);
	});
	if (isPending(r.simulation)) names.push('simulation');
	const signature = r.signature as Section | null;
	if (signature) {
		if (isPending(signature.chain)) names.push('signature: chain');
		if (isPending(signature.app_data)) names.push('signature: app data');
	}
	return names;
}

// Dev-only profile of the server engine against the live network. Skipped
// unless ELUME_PROFILE=1; never part of a bundle (a spec file). Run:
//
//   ELUME_PROFILE=1 NODE_USE_ENV_PROXY=1 ELUME_BILLING=off \
//     ELUME_PROFILE_OUT=/some/dir npx vitest run --project server src/lib/server/engine.profile.spec.ts
//
// What it records, without touching the engine: the wasm core's own boundary
// (`InspectCore.update` / `resolve` / `view` are wrapped), so every effect the
// core asks for is seen with its kind, target, the tick that issued it, when
// its answer came back and how big it was; the CPU time of each core call; and
// every physical HTTP request (the injected fetch is wrapped), each matched to
// the effects it carried. From that it builds the dependency graph (an effect
// is issued by the core call that handled another effect's answer) and replays
// it with a substituted upstream latency, with and without a cap on
// simultaneous connections (a Worker invocation may hold six open), to tell
// this machine's proxy apart from the design.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { describe, expect, it, vi } from 'vitest';
import { BincodeDeserializer } from '#lib/core/generated/inspect/bincode/index.ts';
import * as I from '#lib/core/generated/inspect/inspect.ts';
import { InspectCore } from '#lib/core/wasm.ts';
import { EXAMPLES } from '#lib/examples/index.ts';
import { RpcCache } from '#lib/core/batch.ts';
import { clearListCache, inspectOnServer, type EngineCaches, type InspectInput } from './engine.ts';
import { HttpCache } from './transport.ts';

// ELUME_PROFILE_WASM=<dir>: a core built elsewhere (wasm-pack --target web
// output: elume_core_wasm.js + elume_core_wasm_bg.wasm), e.g. a release build
// while the tree holds a dev one. Its types must match src/lib/core/generated.
vi.mock('#lib/core/wasm.ts', async (importOriginal) => {
	const dir = process.env.ELUME_PROFILE_WASM;
	if (!dir) return importOriginal();
	const glue = await import(/* @vite-ignore */ pathToFileURL(`${dir}/elume_core_wasm.js`).href);
	const { readFileSync: read } = await import('node:fs');
	let ready: Promise<void> | undefined;
	return {
		...glue,
		loadCore: () =>
			(ready ??= Promise.resolve().then(() => {
				glue.initSync({ module: new WebAssembly.Module(read(`${dir}/elume_core_wasm_bg.wasm`)) });
			}))
	};
});

// ELUME_PROFILE_TYPES=<dir>: the generated types that go with that core
// (`<dir>/inspect/inspect.ts`, `<dir>/inspect/bincode/index.ts`).
vi.mock('#lib/core/generated/inspect/inspect.ts', async (importOriginal) => {
	const dir = process.env.ELUME_PROFILE_TYPES;
	return dir
		? import(/* @vite-ignore */ pathToFileURL(`${dir}/inspect/inspect.ts`).href)
		: importOriginal();
});
vi.mock('#lib/core/generated/inspect/bincode/index.ts', async (importOriginal) => {
	const dir = process.env.ELUME_PROFILE_TYPES;
	return dir
		? import(/* @vite-ignore */ pathToFileURL(`${dir}/inspect/bincode/index.ts`).href)
		: importOriginal();
});

const PROFILE = process.env.ELUME_PROFILE === '1';
const REANALYSE = process.env.ELUME_PROFILE_REANALYSE;
const OUT = process.env.ELUME_PROFILE_OUT;
const RUNS = Number(process.env.ELUME_PROFILE_RUNS ?? 1);
const ONLY = process.env.ELUME_PROFILE_ONLY;
/** `off`: every call alone, as before batching. */
const BATCH = process.env.ELUME_PROFILE_BATCH !== 'off';
const LABEL = process.env.ELUME_PROFILE_LABEL ?? (BATCH ? 'batched' : 'single');

interface Tick {
	id: number;
	/** The effect whose answer this core call handled (null: an event). */
	parent: number | null;
	at: number;
	cpu: number;
}
interface Effect {
	uid: number;
	kind: string;
	label: string;
	/** For matching against physical requests. */
	key: string;
	tick: number;
	issued: number;
	resolved?: number;
	bytes?: number;
	outcome?: string;
	fetch?: number;
	/** Answered by a request another effect made (an identical one in flight). */
	shared?: number;
}
interface Fetch {
	id: number;
	host: string;
	methods: string[];
	start: number;
	end: number;
	reqBytes: number;
	resBytes: number;
	status: number | string;
}
interface Trace {
	ticks: Tick[];
	effects: Effect[];
	fetches: Fetch[];
	inspectAt: number;
	firstClassified?: { at: number; tick: number };
	gistSettled?: { at: number; tick: number };
	/** Every `view()` the shell asked for: when, the wasm time to build it, its size. */
	views: { at: number; ms: number; bytes: number }[];
	/** First view with a party tag on an account card (the card's counterparty tags). */
	firstTags?: { at: number; tick: number };
	/** First view whose simulation section is no longer Pending (or has none). */
	simSettled?: { at: number; tick: number };
	end: number;
}

const now = () => performance.now();
let trace: Trace | null = null;
let currentTick = -1;
const open = new Map<number, Effect>();
let uid = 0;

const hostOf = (url: string) => {
	try {
		const u = new URL(url);
		return u.host.replace(/\/v2\/.*/, '');
	} catch {
		return url.slice(0, 40);
	}
};
const canonical = (params: string) => {
	try {
		return JSON.stringify(JSON.parse(params));
	} catch {
		return params;
	}
};

function describeEffect(effect: I.Effect): { label: string; key: string } {
	if (effect.kind === 'Rpc') {
		const call = effect.value;
		const where = call.endpoint.kind === 'Private' ? 'private' : hostOf(call.endpoint.url);
		return {
			label: `${call.method} @${where}`,
			key: `rpc ${call.method} ${canonical(call.params)}`
		};
	}
	if (effect.kind === 'Http') {
		const url = new URL(effect.value.url);
		const path = url.pathname.replace(/0x[0-9a-fA-F]{8,}/g, '0x…').replace(/\/\d+(\/|$)/g, '/n$1');
		return { label: `GET ${url.host}${path}`, key: `http ${effect.value.url}` };
	}
	if (effect.kind === 'Cached') {
		const url = new URL(effect.value.url);
		return { label: `CACHED ${url.host}${url.pathname}`, key: `http ${effect.value.url}` };
	}
	return { label: effect.kind, key: effect.kind };
}

function recordRequests(bytes: Uint8Array, tick: number, at: number) {
	if (!trace) return;
	const requests = I.Requests.deserialize(new BincodeDeserializer(bytes)).value;
	for (const { id, effect } of requests) {
		if (effect.kind === 'Render') continue;
		const { label, key } = describeEffect(effect);
		const e: Effect = { uid: uid++, kind: effect.kind, label, key, tick, issued: at };
		trace.effects.push(e);
		open.set(id, e);
	}
}

function outcomeOf(kind: string, output: Uint8Array): string {
	try {
		const d = new BincodeDeserializer(output);
		if (kind === 'Rpc') return I.deserializeRpcResponse(d).kind;
		if (kind === 'Http') {
			const r = I.deserializeHttpResponse(d);
			return r.kind === 'Ok' ? `HTTP ${r.status}` : 'Failed';
		}
	} catch {
		// not decodable: leave it
	}
	return '';
}

type Proto = {
	update(event: Uint8Array): Uint8Array;
	resolve(id: number, output: Uint8Array): Uint8Array;
	view(): Uint8Array;
};
const proto = InspectCore.prototype as unknown as Proto;
const original = { update: proto.update, resolve: proto.resolve, view: proto.view };
let patched = false;
function patch() {
	if (patched) return;
	patched = true;
	proto.update = function (this: Proto, event: Uint8Array) {
		const at = now();
		const bytes = original.update.call(this, event);
		const cpu = now() - at;
		if (trace) {
			const tick = trace.ticks.length;
			trace.ticks.push({ id: tick, parent: null, at, cpu });
			currentTick = tick;
			recordRequests(bytes, tick, at + cpu);
		}
		return bytes;
	};
	proto.resolve = function (this: Proto, id: number, output: Uint8Array) {
		const at = now();
		const effect = open.get(id);
		open.delete(id);
		if (effect) {
			effect.resolved = at;
			effect.bytes = output.byteLength;
			effect.outcome = outcomeOf(effect.kind, output);
		}
		const bytes = original.resolve.call(this, id, output);
		const cpu = now() - at;
		if (trace) {
			const tick = trace.ticks.length;
			trace.ticks.push({ id: tick, parent: effect?.uid ?? null, at, cpu });
			currentTick = tick;
			recordRequests(bytes, tick, at + cpu);
		}
		return bytes;
	};
	proto.view = function (this: Proto) {
		const started = now();
		const bytes = original.view.call(this);
		if (trace) {
			trace.views.push({ at: started, ms: now() - started, bytes: bytes.byteLength });
			const view = I.ViewModel.deserialize(new BincodeDeserializer(bytes));
			if (view.result.kind === 'Classified') {
				const at = now();
				trace.firstClassified ??= { at, tick: currentTick };
				const report = view.result.value;
				if (!trace.gistSettled && report.gist.pending.length === 0) {
					trace.gistSettled = { at, tick: currentTick };
				}
				if (!trace.firstTags && report.accounts.some((a) => (a.context?.tags.length ?? 0) > 0)) {
					trace.firstTags = { at, tick: currentTick };
				}
				if (!trace.simSettled && report.simulation?.status.kind !== 'Pending') {
					trace.simSettled = { at, tick: currentTick };
				}
			}
		}
		return bytes;
	};
}

/** The injected fetch: every physical request, matched to the effects it carries. */
const tracedFetch: typeof fetch = async (input, init) => {
	const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
	const body = typeof init?.body === 'string' ? init.body : '';
	const f: Fetch = {
		id: trace?.fetches.length ?? -1,
		host: hostOf(url),
		methods: [],
		start: now(),
		end: 0,
		reqBytes: body.length,
		resBytes: 0,
		status: 0
	};
	const keys: string[] = [];
	if (body) {
		try {
			const parsed = JSON.parse(body);
			for (const call of Array.isArray(parsed) ? parsed : [parsed]) {
				f.methods.push(String(call.method));
				keys.push(`rpc ${call.method} ${JSON.stringify(call.params)}`);
			}
		} catch {
			// not JSON-RPC
		}
	} else {
		f.methods.push('GET');
		keys.push(`http ${url}`);
	}
	if (trace) {
		trace.fetches.push(f);
		for (const key of keys) {
			const match = trace.effects.find(
				(e) => e.key === key && e.fetch === undefined && e.resolved === undefined
			);
			if (match) match.fetch = f.id;
		}
	}
	try {
		const response = await fetch(input, init);
		const buffer = await response.arrayBuffer();
		f.end = now();
		f.resBytes = buffer.byteLength;
		f.status = response.status;
		return new Response(response.status === 204 ? null : buffer, {
			status: response.status,
			statusText: response.statusText,
			headers: response.headers
		});
	} catch (error) {
		f.end = now();
		f.status = error instanceof Error ? error.name : 'error';
		throw error;
	}
};

// ---------------------------------------------------------------------------
// Analysis
// ---------------------------------------------------------------------------

const median = (xs: number[]) => {
	if (xs.length === 0) return 0;
	const s = [...xs].sort((a, b) => a - b);
	return s.length % 2 ? s[(s.length - 1) / 2] : (s[s.length / 2 - 1] + s[s.length / 2]) / 2;
};

interface Replay {
	gist: number;
	done: number;
	sim: number;
	tags: number;
}

/**
 * Replays the recorded dependency graph: each physical request takes
 * `latency` ms (effects that never left the machine keep their recorded
 * time), each core call its recorded CPU time on one thread, and at most
 * `cap` requests are open at once.
 */
function replay(t: Trace, latency: number | null, cap = Infinity): Replay {
	const effectsByTick = new Map<number, Effect[]>();
	for (const e of t.effects) {
		const list = effectsByTick.get(e.tick) ?? [];
		list.push(e);
		effectsByTick.set(e.tick, list);
	}
	const ticksByParent = new Map<number, Tick[]>();
	const roots: Tick[] = [];
	for (const tick of t.ticks) {
		if (tick.at < t.inspectAt - 0.001) continue; // settings before Inspect
		if (tick.parent === null) roots.push(tick);
		else {
			const list = ticksByParent.get(tick.parent) ?? [];
			list.push(tick);
			ticksByParent.set(tick.parent, list);
		}
	}
	const fetchOf = new Map<number, Fetch>(t.fetches.map((f) => [f.id, f]));
	const durationOf = (f: Fetch) => (latency === null ? f.end - f.start : latency);

	// Event queue: [time, kind, payload]
	type Ev = { time: number; seq: number; run: () => void };
	const queue: Ev[] = [];
	let seq = 0;
	const push = (time: number, run: () => void) => {
		queue.push({ time, seq: seq++, run });
		queue.sort((a, b) => a.time - b.time || a.seq - b.seq);
	};
	let cpuFree = 0;
	let openConns = 0;
	const waiting: (() => void)[] = [];
	const tickEnd = new Map<number, number>();
	let done = 0;
	const forming = new Map<string, Effect[]>();
	const fetchDone = new Map<number, number>();
	const riders = new Map<number, Effect[]>();

	const startFetch = (f: Fetch, at: number, effects: Effect[]) => {
		const go = (when: number) => {
			openConns++;
			push(when + durationOf(f), () => {
				openConns--;
				const time = Math.max(when + durationOf(f), 0);
				fetchDone.set(f.id, time);
				for (const e of effects) resolve(e, time);
				for (const e of riders.get(f.id) ?? []) resolve(e, time);
				const next = waiting.shift();
				if (next) next();
			});
		};
		if (openConns < cap) go(at);
		else waiting.push(() => go(currentTime));
	};
	let currentTime = 0;
	const issue = (e: Effect, at: number) => {
		if (e.resolved === undefined) return; // never answered (deadline)
		if (e.shared !== undefined) {
			const done = fetchDone.get(e.shared);
			if (done !== undefined) push(Math.max(at, done), () => resolve(e, currentTime));
			else (riders.get(e.shared) ?? riders.set(e.shared, []).get(e.shared)!).push(e);
			return;
		}
		if (e.fetch !== undefined) {
			// A batch never waits: the members issued at one moment go out
			// together, at that moment (later ones would have been their own).
			const f = fetchOf.get(e.fetch)!;
			const moment = `${e.fetch}@${at}`;
			const open = forming.get(moment);
			if (open) {
				open.push(e);
				return;
			}
			const members = [e];
			forming.set(moment, members);
			push(at, () => {
				forming.delete(moment);
				startFetch(f, at, members);
			});
			return;
		}
		// Answered without a request leaving (refused, compiled, failed fast).
		push(at + (e.resolved - e.issued), () => resolve(e, currentTime));
	};
	const runTick = (tick: Tick, ready: number) => {
		const start = Math.max(ready, cpuFree);
		const end = start + tick.cpu;
		cpuFree = end;
		tickEnd.set(tick.id, end);
		done = Math.max(done, end);
		for (const e of effectsByTick.get(tick.id) ?? []) issue(e, end);
	};
	const resolve = (e: Effect, time: number) => {
		for (const tick of ticksByParent.get(e.uid) ?? []) runTick(tick, time);
	};

	const base = roots[0]?.at ?? t.inspectAt;
	for (const root of roots) push(root.at - base, () => runTick(root, currentTime));
	while (queue.length) {
		const ev = queue.shift()!;
		currentTime = ev.time;
		ev.run();
	}
	const at = (m?: { tick: number }) => (m ? (tickEnd.get(m.tick) ?? NaN) : NaN);
	return { gist: at(t.gistSettled), done, sim: at(t.simSettled), tags: at(t.firstTags) };
}

/** An effect with no request of its own, answered while an identical one's request was out, rode on it. */
function linkShared(t: Trace) {
	const byId = new Map(t.fetches.map((f) => [f.id, f]));
	for (const e of t.effects) {
		const resolved = e.resolved;
		if (e.fetch !== undefined || resolved === undefined) continue;
		const host = t.effects.find((o) => {
			if (o === e || o.key !== e.key || o.fetch === undefined) return false;
			const f = byId.get(o.fetch)!;
			// Asked after the request's own effect, before its answer came back,
			// and answered once it did.
			return o.issued <= e.issued + 0.5 && e.issued <= f.end + 0.5 && resolved >= f.end - 0.5;
		});
		if (host) e.shared = host.fetch;
	}
}

/** Sequential upstream waits on the chain that leads to each tick. */
function depths(t: Trace) {
	const effectByUid = new Map(t.effects.map((e) => [e.uid, e]));
	const tickById = new Map(t.ticks.map((k) => [k.id, k]));
	const tickDepth = new Map<number, number>();
	const depthOfTick = (id: number): number => {
		const known = tickDepth.get(id);
		if (known !== undefined) return known;
		const tick = tickById.get(id)!;
		let d = 0;
		if (tick.parent !== null) {
			const parent = effectByUid.get(tick.parent)!;
			d =
				depthOfTick(parent.tick) +
				(parent.fetch !== undefined || parent.shared !== undefined ? 1 : 0);
		}
		tickDepth.set(id, d);
		return d;
	};
	const perRound = new Map<number, { effects: number; fetches: Set<number> }>();
	for (const e of t.effects) {
		if (e.fetch === undefined) continue;
		const d = depthOfTick(e.tick) + 1;
		const slot = perRound.get(d) ?? { effects: 0, fetches: new Set() };
		slot.effects++;
		slot.fetches.add(e.fetch);
		perRound.set(d, slot);
	}
	const last = t.ticks.at(-1)?.id ?? 0;
	return {
		gist: t.gistSettled ? depthOfTick(t.gistSettled.tick) : NaN,
		sim: t.simSettled ? depthOfTick(t.simSettled.tick) : NaN,
		done: Math.max(...t.ticks.map((k) => depthOfTick(k.id))),
		last: depthOfTick(last),
		perRound: [...perRound.entries()]
			.sort((a, b) => a[0] - b[0])
			.map(([round, s]) => ({ round, effects: s.effects, requests: s.fetches.size }))
	};
}

// ---------------------------------------------------------------------------
// The three requests
// ---------------------------------------------------------------------------

const example = (id: string) => {
	const found = EXAMPLES.find((e) => e.id === id);
	if (!found) throw new Error(`no example ${id}`);
	return { request: found.request, chain: found.chain, at: found.at, appData: found.appData };
};
const SCRATCH = process.env.ELUME_PROFILE_PARASWAP;
// ELUME_PROFILE_CASES=<file>: { name: { request, chain?, at?, rpc? } | { example: id } }.
const CASE_FILE = process.env.ELUME_PROFILE_CASES;
const FILE_CASES: Record<string, () => InspectInput> = CASE_FILE
	? Object.fromEntries(
			Object.entries(
				JSON.parse(readFileSync(CASE_FILE, 'utf8')) as Record<
					string,
					InspectInput & { example?: string }
				>
			).map(([name, c]) => [name, () => (c.example ? example(c.example) : c)])
		)
	: {};
const CASES: Record<string, () => InspectInput> = CASE_FILE
	? FILE_CASES
	: {
			approve: () => example('unlimited-approve'),
			swap: () => {
				if (!SCRATCH) throw new Error('set ELUME_PROFILE_PARASWAP to the ParaSwap API body');
				const body = JSON.parse(readFileSync(SCRATCH, 'utf8'));
				return {
					request: typeof body.request === 'string' ? body.request : JSON.stringify(body.request),
					chain: body.chain,
					at: body.at,
					rpc: body.rpc
				};
			},
			uniswapx: () => example('uniswapx-order')
		};

function alchemyKey(): string | undefined {
	try {
		const text = readFileSync(new URL('../../../.env', import.meta.url), 'utf8');
		return (
			/^alchemy_key=(.*)$/m
				.exec(text)?.[1]
				?.trim()
				.replace(/^["']|["']$/g, '') || undefined
		);
	} catch {
		return undefined;
	}
}

function analyse(t: Trace) {
	return {
		rounds: depths(t),
		replay: {
			recorded: replay(t, null),
			at30: replay(t, 30),
			at80: replay(t, 80),
			at30cap6: replay(t, 30, 6),
			at80cap6: replay(t, 80, 6)
		}
	};
}

describe.skipIf(!REANALYSE)('engine profile: analyse saved traces again', () => {
	it('re-links shared answers and replays', () => {
		for (const file of readdirSync(REANALYSE!).filter((f) => f.endsWith('.json'))) {
			const path = `${REANALYSE}/${file}`;
			const saved = JSON.parse(readFileSync(path, 'utf8'));
			const t = saved.trace as Trace;
			for (const e of t.effects) delete e.shared;
			linkShared(t);
			const { rounds, replay: r } = analyse(t);
			const d = rounds;
			saved.summary.rounds = { toGist: d.gist, toDone: d.done, perRound: d.perRound };
			saved.summary.replay = r;
			writeFileSync(path, JSON.stringify(saved, null, 1));
		}
		expect(true).toBe(true);
	});
});

const fmt = (ms: number) => (Number.isFinite(ms) ? `${(ms / 1000).toFixed(2)} s` : '—');

describe.skipIf(!PROFILE)('engine profile (live network)', () => {
	for (const [name, input] of Object.entries(CASES)) {
		if (ONLY && !ONLY.split(',').includes(name)) continue;
		it(name, { timeout: 180_000 }, async () => {
			patch();
			// Fresh caches per case: run 0 is a cold isolate, later runs warm (same block, often).
			const caches: EngineCaches = {
				rpc: new RpcCache(4096, 16 * 1024 * 1024),
				http: new HttpCache(64, 8 * 1024 * 1024),
				batchSupport: new Map()
			};
			// Run 0 is a new isolate: no list file kept yet either.
			clearListCache();
			for (let run = 0; run < RUNS; run++) {
				trace = { ticks: [], effects: [], fetches: [], views: [], inspectAt: 0, end: 0 };
				open.clear();
				const t = trace;
				const result = await inspectOnServer(input(), {
					fetch: tracedFetch,
					alchemyKey: alchemyKey(),
					caches,
					batch: BATCH
				});
				t.end = now();
				linkShared(t);
				// Inspect is the last event dispatched: the last root tick.
				const roots = t.ticks.filter((k) => k.parent === null);
				t.inspectAt = roots.at(-1)!.at;
				trace = null;

				const analysis = analyse(t);
				const upstream = t.fetches.filter((f) => f.end > 0);
				const latencies = upstream.map((f) => f.end - f.start);
				const cpu = t.ticks.filter((k) => k.at >= t.inspectAt).reduce((s, k) => s + k.cpu, 0);
				const d = analysis.rounds;
				const {
					recorded: rec,
					at30: r30,
					at80: r80,
					at30cap6: r30c,
					at80cap6: r80c
				} = analysis.replay;
				const sim = JSON.stringify(result.report).match(/after (\d+) rounds? of reads[^"]*/)?.[0];
				const summary = {
					case: name,
					run,
					complete: result.complete,
					pending: result.pending,
					subrequests: result.subrequests,
					calls: result.calls,
					effects: t.effects.filter((e) => e.tick >= 0).length,
					physical: upstream.length,
					byKind: {
						rpcCalls: t.effects.filter((e) => e.kind === 'Rpc').length,
						http: t.effects.filter((e) => e.kind === 'Http').length
					},
					medianUpstreamMs: Math.round(median(latencies)),
					wasmCpuMs: Math.round(cpu),
					views: {
						count: t.views.filter((v) => v.at >= t.inspectAt).length,
						wasmMs: Math.round(
							t.views.filter((v) => v.at >= t.inspectAt).reduce((a, v) => a + v.ms, 0)
						),
						maxBytes: Math.max(0, ...t.views.map((v) => v.bytes))
					},
					toCalldataMs: t.firstClassified ? Math.round(t.firstClassified.at - t.inspectAt) : null,
					toGistMs: t.gistSettled ? Math.round(t.gistSettled.at - t.inspectAt) : null,
					toTagsMs: t.firstTags ? Math.round(t.firstTags.at - t.inspectAt) : null,
					toSimMs: t.simSettled ? Math.round(t.simSettled.at - t.inspectAt) : null,
					byHost: Object.fromEntries(
						[...new Set(upstream.map((f) => f.host))].map((h) => [
							h,
							upstream.filter((f) => f.host === h).length
						])
					),
					toDoneMs: Math.round(t.end - t.inspectAt),
					rounds: { toGist: d.gist, toSim: d.sim, toDone: d.done, perRound: d.perRound },
					simulation: sim ?? null,
					replay: {
						recorded: rec,
						at30: r30,
						at80: r80,
						at30cap6: r30c,
						at80cap6: r80c
					}
				};
				console.log(
					[
						`\n== ${name} (run ${run}) — ${summary.physical} requests for ${summary.effects} effects, median ${summary.medianUpstreamMs} ms, wasm ${summary.wasmCpuMs} ms`,
						`   calldata ${fmt(summary.toCalldataMs ?? NaN)}, gist ${fmt(summary.toGistMs ?? NaN)}, done ${fmt(summary.toDoneMs)}; rounds to gist ${d.gist}, to done ${d.done}`,
						`   replay recorded gist ${fmt(rec.gist)} done ${fmt(rec.done)} | 30 ms: ${fmt(r30.gist)}/${fmt(r30.done)} (cap 6: ${fmt(r30c.gist)}/${fmt(r30c.done)}) | 80 ms: ${fmt(r80.gist)}/${fmt(r80.done)} (cap 6: ${fmt(r80c.gist)}/${fmt(r80c.done)})`,
						`   per round: ${d.perRound.map((r) => `${r.round}:${r.effects}/${r.requests}`).join(' ')}`,
						`   ${sim ?? ''}`
					].join('\n')
				);
				if (OUT) {
					writeFileSync(
						`${OUT}/${LABEL}-${name}-${run}.json`,
						JSON.stringify({ summary, trace: t }, null, 1)
					);
				}
				expect(result.report.kind).toBe('Classified');
			}
		});
	}
});

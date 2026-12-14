// Test helper: runs the real wasm core on one of the core's recorded review cases
// (rust/crates/elume-core/src/inspect/fixtures/review/<set>/), every RPC and HTTP read
// answered from its recording, as the core's own `sets_replay::runs_of` does: the chain
// and the block (the block before the recorded one: its start) set, list files unloaded,
// nothing compiled. Offline and deterministic; the report is the current core's.
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import {
	BincodeDeserializer,
	BincodeSerializer
} from '#lib/core/generated/inspect/bincode/index.ts';
import * as I from '#lib/core/generated/inspect/inspect.ts';
import { Shell, encodeWith, type Codec } from '#lib/core/shell.svelte.ts';
import { InspectCore, loadCore } from '#lib/core/wasm.ts';

const ROOT = new URL(
	'../../../../rust/crates/elume-core/src/inspect/fixtures/review/',
	import.meta.url
);

const bincode = () => new BincodeSerializer();
const codec: Codec<I.Event, I.Effect, I.ViewModel> = {
	encodeEvent: encodeWith(bincode, I.serializeEvent),
	decodeRequests: (bytes) => I.Requests.deserialize(new BincodeDeserializer(bytes)).value,
	decodeView: (bytes) => I.ViewModel.deserialize(new BincodeDeserializer(bytes))
};
const http = encodeWith(bincode, I.serializeHttpResponse);
const rpc = encodeWith(bincode, I.serializeRpcResponse);
const compile = encodeWith(bincode, I.serializeCompileResponse);
const cached = encodeWith(bincode, (value: I.CachedResponse, serializer: BincodeSerializer) =>
	value.serialize(serializer)
);

export interface ReviewCase {
	id: string;
	chainId?: number;
	block?: number;
	tx?: string;
	request: unknown;
}

type Json = null | boolean | number | string | Json[] | { [k: string]: Json };

/** serde_json's compact form with sorted keys (its maps are ordered so): the core's keys. */
function sorted(v: Json): string {
	if (Array.isArray(v)) return `[${v.map(sorted).join(',')}]`;
	if (v && typeof v === 'object')
		return `{${Object.keys(v)
			.sort()
			.map((k) => `${JSON.stringify(k)}:${sorted(v[k])}`)
			.join(',')}}`;
	return JSON.stringify(v);
}

/** Every `"code"` string in `v`, wherever it is (`incident_replay::codes_in`). */
function codesIn(v: Json, f: (code: string) => string): Json {
	if (Array.isArray(v)) return v.map((x) => codesIn(x, f));
	if (v && typeof v === 'object') {
		const out: { [k: string]: Json } = {};
		for (const [k, x] of Object.entries(v))
			out[k] = k === 'code' && typeof x === 'string' ? f(x) : codesIn(x, f);
		return out;
	}
	return v;
}

const STATE = [
	'eth_getCode',
	'eth_getBalance',
	'eth_getTransactionCount',
	'eth_getStorageAt',
	'eth_call'
];

/**
 * Each recorded state read also answers its by-hash form and its address lowercase
 * (`incident_replay::alias_pinned`): the same question, as the core now asks it.
 */
function aliasPinned(answers: Record<string, Json>) {
	const hashes: [string, string, string][] = [];
	const split = (k: string) => {
		const a = k.indexOf(' ');
		const b = k.indexOf(' ', a + 1);
		return a < 0 || b < 0 ? null : [k.slice(0, a), k.slice(a + 1, b), k.slice(b + 1)];
	};
	for (const [k, v] of Object.entries(answers)) {
		const parts = split(k);
		const result = (v as { result?: { hash?: unknown; number?: unknown } } | null)?.result;
		if (!parts || typeof result?.hash !== 'string') continue;
		let p: Json;
		try {
			p = JSON.parse(parts[2]);
		} catch {
			continue;
		}
		if (!Array.isArray(p)) continue;
		if (parts[1] === 'eth_getBlockByNumber') hashes.push([parts[0], sorted(p[0]), result.hash]);
		else if (parts[1] === 'eth_getBlockByHash' && typeof result.number === 'string')
			hashes.push([parts[0], sorted(result.number), result.hash]);
	}
	const lower = (v: Json): Json =>
		typeof v === 'string' && v.length === 42 && v.startsWith('0x')
			? v.toLowerCase()
			: v && typeof v === 'object' && !Array.isArray(v) && typeof v.to === 'string'
				? { ...v, to: v.to.toLowerCase() }
				: v;
	const extra: [string, Json][] = [];
	for (const [k, v] of Object.entries(answers)) {
		const parts = split(k);
		if (!parts || !STATE.includes(parts[1])) continue;
		let p: Json;
		try {
			p = JSON.parse(parts[2]);
		} catch {
			continue;
		}
		if (!Array.isArray(p) || !p.length) continue;
		const last = p[p.length - 1];
		const pinned =
			last && typeof last === 'object' && !Array.isArray(last) && 'blockHash' in last
				? typeof last.blockHash === 'string'
					? [last.blockHash]
					: []
				: hashes.filter(([c, t]) => c === parts[0] && t === sorted(last)).map(([, , h]) => h);
		p[0] = lower(p[0]);
		for (const h of pinned) {
			p[p.length - 1] = { blockHash: h };
			extra.push([`${parts[0]} ${parts[1]} ${sorted(p)}`, v]);
		}
		p[p.length - 1] = last;
		extra.push([`${parts[0]} ${parts[1]} ${sorted(p)}`, v]);
	}
	for (const [k, v] of extra) if (!(k in answers)) answers[k] = v;
}

/** A set's cases (`cases.json`). */
export function reviewCases(set: string): ReviewCase[] {
	return JSON.parse(readFileSync(new URL(`${set}/cases.json`, ROOT), 'utf8')).cases;
}

/** A recording, its codes restored and its state reads aliased; null when not recorded. */
function recording(set: string, id: string) {
	let raw: Buffer;
	try {
		raw = readFileSync(new URL(`${set}/replay/${id}.json.gz`, ROOT));
	} catch {
		return null;
	}
	let rec = JSON.parse(gunzipSync(raw).toString('utf8')) as {
		answers?: Record<string, Json>;
		http?: Record<string, Json>;
		codes?: string[];
	};
	const codes = rec.codes;
	delete rec.codes;
	if (codes)
		rec = codesIn(rec as Json, (c) => {
			const m = /^@(\d+)$/.exec(c);
			return m ? codes[Number(m[1])] : c;
		}) as typeof rec;
	const answers = rec.answers ?? {};
	aliasPinned(answers);
	return { answers, http: rec.http ?? {} };
}

export interface ReplayOptions {
	/**
	 * The sender's balance answered as zero (`eth_getBalance` of the request's `from`), as the
	 * core's `sets_replay::runs_of_broke` does: a run that cannot pay.
	 */
	broke?: boolean;
}

/** The view model after inspecting one recorded case, answered from its recording. */
export async function inspectReplay(
	set: string,
	id: string,
	options: ReplayOptions = {}
): Promise<I.ViewModel> {
	const c = reviewCases(set).find((x) => x.id === id);
	if (!c) throw new Error(`${set}/${id}: no such case`);
	const rec = recording(set, id);
	if (!rec) throw new Error(`${set}/${id}: not recorded`);
	const req = c.request as { from?: unknown; params?: { from?: unknown }[] } | null;
	const from = String(req?.params?.[0]?.from ?? req?.from ?? '').toLowerCase();
	await loadCore();
	const shell = new Shell(new InspectCore(), codec, {
		Http: ({ value }) => {
			const r = rec.http[value.url] as
				{ failed?: string; status?: number; body?: string } | undefined;
			return http(
				r?.failed !== undefined
					? { kind: 'Failed', reason: r.failed }
					: r
						? { kind: 'Ok', status: r.status ?? 0, body: r.body ?? '' }
						: { kind: 'Ok', status: 404, body: '{}' }
			);
		},
		Cached: () =>
			cached(new I.CachedResponse({ kind: 'Failed', reason: 'no list files here' }, null, null)),
		Rpc: ({ value }) => {
			if (
				options.broke &&
				from &&
				value.method === 'eth_getBalance' &&
				value.params.toLowerCase().includes(from)
			)
				return rpc({ kind: 'Result', json: '"0x0"' });
			const a = rec.answers[`${value.chain_id} ${value.method} ${value.params}`] as
				{ result?: Json; error?: { code?: number; message?: string }; failed?: string } | undefined;
			return rpc(
				!a
					? { kind: 'Failed', reason: 'not recorded' }
					: 'result' in a
						? { kind: 'Result', json: sorted(a.result as Json) }
						: a.error
							? {
									kind: 'Error',
									code: BigInt(a.error.code ?? -1),
									message: a.error.message ?? ''
								}
							: { kind: 'Failed', reason: a.failed ?? '' }
			);
		},
		Compile: () => compile({ kind: 'Unavailable', reason: 'not in the replay' })
	});
	try {
		shell.dispatch(I.eventInputChanged(sorted(c.request as Json)));
		shell.dispatch(I.eventChainChanged(String(c.chainId ?? 1)));
		shell.dispatch(I.eventAtBlockChanged(c.tx ?? String((c.block ?? 1) - 1)));
		shell.dispatch(I.eventInspect());
		await shell.settled();
		return shell.view;
	} finally {
		shell.dispose();
	}
}

/** The replayed case's report, as plain JSON (the HTTP API's shape, as the UI reads it). */
export async function replayReport(
	set: string,
	id: string,
	options: ReplayOptions = {}
): Promise<I.Report> {
	const view = await inspectReplay(set, id, options);
	const result = view.result as { kind: string; value?: unknown };
	if (result.kind !== 'Classified') throw new Error(`${set}/${id}: ${result.kind}`);
	return JSON.parse(
		JSON.stringify(result.value, (_, v) => (typeof v === 'bigint' ? v.toString() : v))
	) as I.Report;
}

const MINED = new URL(
	'../../../../rust/crates/elume-core/src/inspect/fixtures/mined/',
	import.meta.url
);

/** The core's mined-transaction cases (`fixtures/mined/cases.json`). */
export function minedCases(): { id: string; input: string; hash: string; chain: number }[] {
	return JSON.parse(readFileSync(new URL('cases.json', MINED), 'utf8'));
}

/** A mined case's recorded answers, keyed as the core asks (`{chain} {method} {params}`). */
export function minedAnswers(id: string): Record<string, Json> {
	const raw = readFileSync(new URL(`replay/${id}.json.gz`, MINED));
	return (JSON.parse(gunzipSync(raw).toString('utf8')) as { answers: Record<string, Json> })
		.answers;
}

/**
 * The view model after inspecting a mined case entered as `input` (its link by default) at
 * `moment`, every read answered from its recording (a hash on any other network: none), as the
 * core's `mined_tests::drive` does. Offline and deterministic.
 */
export async function inspectMined(
	id: string,
	moment: 'BeforeMined' | 'Now' = 'BeforeMined',
	input?: string
): Promise<I.ViewModel> {
	const c = minedCases().find((x) => x.id === id);
	if (!c) throw new Error(`${id}: no such mined case`);
	const answers = minedAnswers(id);
	await loadCore();
	const shell = new Shell(new InspectCore(), codec, {
		Http: ({ value }) => {
			const m = /\/chains\/eip155-(\d+)\.json$/.exec(value.url);
			return http(
				m
					? {
							kind: 'Ok',
							status: 200,
							body: JSON.stringify({
								chainId: Number(m[1]),
								rpc: [`https://archive.chain-${m[1]}.example`]
							})
						}
					: { kind: 'Ok', status: 404, body: '{}' }
			);
		},
		Cached: () =>
			cached(new I.CachedResponse({ kind: 'Failed', reason: 'no list files here' }, null, null)),
		Rpc: ({ value }) => {
			const a = answers[`${value.chain_id} ${value.method} ${value.params}`] as
				{ result?: Json; error?: { code?: number; message?: string }; failed?: string } | undefined;
			// Elume's relay serves no trace (alchemy.ts), as in production.
			if (value.endpoint.kind === 'Private' && value.method.startsWith('debug_'))
				return rpc({ kind: 'Failed', reason: 'method not allowed' });
			if (!a && value.method === 'eth_getTransactionByHash')
				return rpc({ kind: 'Result', json: 'null' });
			return rpc(
				!a
					? { kind: 'Failed', reason: 'not recorded' }
					: 'result' in a
						? { kind: 'Result', json: JSON.stringify(a.result) }
						: a.error
							? { kind: 'Error', code: BigInt(a.error.code ?? -1), message: a.error.message ?? '' }
							: { kind: 'Failed', reason: a.failed ?? '' }
			);
		},
		Compile: () => compile({ kind: 'Unavailable', reason: 'not in the replay' })
	});
	try {
		shell.dispatch(I.eventInputChanged(input ?? c.input));
		shell.dispatch(I.eventMomentChanged({ kind: moment } as I.Moment));
		shell.dispatch(I.eventInspect());
		await shell.settled();
		return shell.view;
	} finally {
		shell.dispose();
	}
}

/** A mined case's report, as plain JSON (the API's shape, as the UI reads it). */
export async function minedReport(
	id: string,
	moment: 'BeforeMined' | 'Now' = 'BeforeMined'
): Promise<I.Report> {
	const view = await inspectMined(id, moment);
	const result = view.result as { kind: string; value?: unknown };
	if (result.kind !== 'Classified') throw new Error(`${id}: ${result.kind}`);
	return JSON.parse(
		JSON.stringify(result.value, (_, v) => (typeof v === 'bigint' ? v.toString() : v))
	) as I.Report;
}

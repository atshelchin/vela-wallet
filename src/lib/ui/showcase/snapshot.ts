/**
 * A recorded report: one showcase case as the engine reported it, frozen so
 * the case opens instantly and the same way every time.
 *
 * Written by `scripts/showcase/record.mjs` (the real engine, the server's
 * shell) into `snapshots/<id>.json`. Any producer may write these files (an
 * offline exporter from the core's replay corpora, say): the loader checks
 * the shape, never the producer.
 */
import type { InspectView, Report } from '#lib/core/inspect.ts';
import type { Explanation } from '#lib/explain/types.ts';
import type { LangKey } from '#lib/locale/registry.ts';

export const SNAPSHOT_VERSION = 1;

export type Shelf = 'incident' | 'everyday';

/**
 * The chain state the report was computed on.
 * - `tx`: just before transaction `value`, in block `block`.
 * - `block`: after block `value`, i.e. at the start of block `block` (= value + 1):
 *   used when the RPC could not give the position before the transaction `wanted`.
 * - `latest`: the chain's latest state when recorded.
 */
export interface SnapshotAt {
	position: 'tx' | 'block' | 'latest';
	/** What was given as "state at": a transaction hash or a block number; null for latest. */
	value: string | null;
	/** The block the state belongs to (see above). */
	block: number | null;
	/** The position the case asked for when the run could not stand there. */
	wanted: string | null;
	/** What the core said about the position (why it moved, what it could not apply). */
	note: string | null;
}

/**
 * An explanation the real explain layer wrote for the recorded report, in
 * one locale, with its own flags (`verified`, `degraded`, `model`); or the
 * layer's refusal (`error`), so the page never shows one that was not made.
 */
export type RecordedExplanation =
	| { recordedAt: string; explanation: Explanation; costUsd: number | null; error?: undefined }
	| { recordedAt: string; error: string; explanation?: undefined };

/** `ViewModel.result` as plain JSON (the engine's `ReportJson`). */
export type SnapshotReport =
	| { kind: 'Empty' }
	| { kind: 'Failed'; value: { title: string; detail: string } }
	| { kind: 'Classified'; value: Report };

export interface Snapshot {
	version: number;
	id: string;
	shelf: Shelf;
	/** ISO time of the recording. */
	recordedAt: string;
	/** Which engine produced it, and how it was run. */
	engine: string;
	at: SnapshotAt;
	/** What "run it live" sends to /inspect besides the request. */
	input: { chain: string | null; at: string | null; appData: string | null };
	/** The request exactly as signed (its JSON-RPC text). */
	request: string;
	report: SnapshotReport;
	run: {
		complete: boolean;
		pending: string[];
		elapsedMs: number;
		subrequests: { http: number; rpc: number; refused: number };
	};
	/**
	 * Where the request comes from and, for an incident, the fixture's own
	 * metadata (name, date, loss, sources, what happened, decisive findings).
	 */
	meta: Record<string, unknown>;
	/** Optional: recorded AI explanations by locale key (`en`, `zh`). */
	explanations?: Partial<Record<LangKey, RecordedExplanation>>;
}

/** Why a file is not a snapshot; null when it is one. */
export function snapshotProblem(value: unknown, id?: string): string | null {
	if (!value || typeof value !== 'object' || Array.isArray(value)) return 'not an object';
	const s = value as Record<string, unknown>;
	if (s.version !== SNAPSHOT_VERSION)
		return `version ${String(s.version)} is not ${SNAPSHOT_VERSION}`;
	if (typeof s.id !== 'string' || !/^[a-z0-9-]+$/.test(s.id)) return 'no id';
	if (id !== undefined && s.id !== id) return `id ${s.id} is not ${id}`;
	if (s.shelf !== 'incident' && s.shelf !== 'everyday') return 'no shelf';
	if (typeof s.recordedAt !== 'string' || Number.isNaN(Date.parse(s.recordedAt))) {
		return 'no recording time';
	}
	if (typeof s.engine !== 'string') return 'no engine';
	if (typeof s.request !== 'string') return 'no request';
	try {
		const request = JSON.parse(s.request);
		if (!request || typeof request.method !== 'string') return 'the request has no method';
	} catch {
		return 'the request is not JSON';
	}
	const at = s.at as Record<string, unknown> | null;
	if (!at || typeof at !== 'object' || !['tx', 'block', 'latest'].includes(at.position as string)) {
		return 'no state position';
	}
	if (at.position !== 'latest' && (typeof at.value !== 'string' || typeof at.block !== 'number')) {
		return 'a historical position names no block';
	}
	const report = s.report as Record<string, unknown> | null;
	if (!report || typeof report !== 'object') return 'no report';
	if (!['Empty', 'Failed', 'Classified'].includes(report.kind as string)) return 'no report kind';
	if (report.kind !== 'Empty' && (!report.value || typeof report.value !== 'object')) {
		return 'the report has no value';
	}
	if (report.kind === 'Classified') {
		const r = report.value as Record<string, unknown>;
		if (!r.gist || typeof r.gist !== 'object') return 'the report has no gist';
		if (typeof r.method !== 'string') return 'the report has no method';
	}
	if (!s.run || typeof s.run !== 'object') return 'no run';
	if (!s.meta || typeof s.meta !== 'object') return 'no meta';
	return null;
}

export function asSnapshot(value: unknown, id?: string): Snapshot {
	const problem = snapshotProblem(value, id);
	if (problem) throw new Error(`not a showcase snapshot${id ? ` (${id})` : ''}: ${problem}`);
	return value as Snapshot;
}

/**
 * The view the report components read, rebuilt from a snapshot: its report,
 * with the request and settings it was run with. Nothing is pending in it
 * that was not pending when it was recorded.
 */
export function viewOf(s: Snapshot): InspectView {
	return {
		input: s.request,
		chain: s.input.chain ?? '',
		rpc: '',
		compile_mode: { kind: 'TrustChannel' },
		auditors: '',
		app_data: s.input.appData ?? '',
		at_block: s.input.at ?? '',
		settings_error: null,
		can_inspect: true,
		stale: false,
		result: s.report
	} as unknown as InspectView;
}

/** The fixture's string field, or null. */
export const metaText = (s: Snapshot, key: string): string | null =>
	typeof s.meta[key] === 'string' && s.meta[key] !== '' ? (s.meta[key] as string) : null;

/** The fixture's list of strings (sources, decisive findings). */
export const metaList = (s: Snapshot, key: string): string[] =>
	Array.isArray(s.meta[key]) ? (s.meta[key] as unknown[]).filter((x) => typeof x === 'string') : [];

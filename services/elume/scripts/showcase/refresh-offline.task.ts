/**
 * The offline refresh's writer (refresh-offline.mjs). For each case: the core's report of its
 * corpus case (bincode, as the bridge sends it, in SHOWCASE_REPORTS_DIR/<id>.bin), decoded with
 * the generated TypeScript and made plain JSON (`toPlain`, as the server's engine does).
 *
 * The recorded report is kept, and every sentence in it that the corpus report states the same
 * way, at the same place, takes the message and typed values the core gives it now (`msg`,
 * `<field>_msg`, `typed`): the
 * recorded figures, sources and lists stay as the live run read them (the corpus replays have no
 * list files and, for some corpora, no source channels: their report is not the recording's). A
 * sentence the core no longer makes stays the recording's own English until the case is
 * re-recorded (`record.mjs`, with the network). Counted and listed per case.
 *
 * An explanation whose cited statements (`citedIn`, by their layer row's key) are among those the
 * core now states otherwise is listed; explanations are never changed here.
 */
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'vitest';
import * as I from '#lib/core/generated/inspect/inspect.ts';
import { BincodeDeserializer } from '#lib/core/generated/inspect/bincode/index.ts';
import { toPlain, type Plain } from '#lib/server/json.ts';
import type { Snapshot } from '#lib/ui/showcase/snapshot.ts';

const ROOT = path.resolve(import.meta.dirname, '../..');
const SNAPSHOTS = path.join(ROOT, 'src/lib/ui/showcase/snapshots');
const REPORTS = process.env.SHOWCASE_REPORTS_DIR ?? '';
const ONLY = (process.env.SHOWCASE_IDS ?? '').split(',').filter(Boolean);

type Obj = { [key: string]: Plain };
const isObj = (v: Plain | undefined): v is Obj => !!v && typeof v === 'object' && !Array.isArray(v);

/** An object's own text: its string fields but its messages', in order (what a message renders). */
const textOf = (o: Obj) =>
	JSON.stringify(
		Object.entries(o).filter(
			([k, v]) => typeof v === 'string' && k !== 'msg' && !k.endsWith('_msg')
		)
	);

/** Fields whose message depends on their own text only (a title's or a label's). */
const TITLES = new Set(['label_msg', 'title_msg']);

/** The fresh message for `<field>_msg` beside `text` at `at` (a title's: wherever it sits). */
const freshOf = (fresh: Map<string, Plain>, at: string, k: string, text: string) =>
	fresh.get(`${at}|${k}|${text}`) ?? (TITLES.has(k) ? fresh.get(`*|${k}|${text}`) : undefined);

/**
 * Every message of the fresh report, by where it sits (the path of keys, array places left out)
 * and the text it travels with: `msg` by its object's own text, `<field>_msg` by that field's.
 */
function messagesOf(report: Plain): Map<string, Plain> {
	const out = new Map<string, Plain>();
	const walk = (v: Plain, at: string) => {
		if (Array.isArray(v)) return v.forEach((x) => walk(x, at));
		if (!isObj(v)) return;
		for (const [k, x] of Object.entries(v)) {
			if (k === 'msg' && x != null) out.set(`${at}|msg|${textOf(v)}`, x);
			else if (k === 'typed' && x != null) out.set(`${at}|typed|${textOf(v)}`, x);
			else if (k.endsWith('_msg') && x != null) {
				const field = v[k.slice(0, -4)];
				if (typeof field === 'string') {
					out.set(`${at}|${k}|${field}`, x);
					// A title's message is its title's, wherever the title sits.
					if (TITLES.has(k)) out.set(`*|${k}|${field}`, x);
				}
			} else walk(x, `${at}.${k}`);
		}
	};
	walk(report, '');
	return out;
}

/** The recorded report with the fresh messages grafted on: (sentences given one, sentences left). */
function graft(recorded: Plain, fresh: Map<string, Plain>): { given: number; left: number } {
	let given = 0;
	let left = 0;
	const walk = (v: Plain, at: string) => {
		if (Array.isArray(v)) return v.forEach((x) => walk(x, at));
		if (!isObj(v)) return;
		// An object recorded before it had a message field (`msg`, or `<field>_msg`).
		if (!('msg' in v) && fresh.has(`${at}|msg|${textOf(v)}`)) v.msg = null;
		for (const [k, x] of Object.entries(v))
			if (typeof x === 'string' && !(`${k}_msg` in v) && freshOf(fresh, at, `${k}_msg`, x))
				v[`${k}_msg`] = null;
		// The same sentence's typed values, as the core gives them now (a profile row's field…).
		const typed = fresh.get(`${at}|typed|${textOf(v)}`);
		if ('typed' in v && typed) v.typed = typed;
		for (const k of Object.keys(v)) {
			if (k === 'typed') continue;
			if (k === 'msg') {
				const m = fresh.get(`${at}|msg|${textOf(v)}`);
				if (m) {
					v.msg = m;
					given++;
				} else if (v.msg == null && textOf(v) !== '[]') left++;
			} else if (k.endsWith('_msg')) {
				const field = v[k.slice(0, -4)];
				const m = typeof field === 'string' ? freshOf(fresh, at, k, field) : undefined;
				if (m) {
					v[k] = m;
					given++;
				} else if (v[k] == null && typeof field === 'string' && field) left++;
			} else walk(v[k], `${at}.${k}`);
		}
	};
	walk(recorded, '');
	return { given, left };
}

type Key = { section: Plain; title: string; within: string | null; nth: number | null };
const keyOf = (k: Key) => JSON.stringify([k.section, k.title, k.within ?? '', k.nth ?? 0]);

/** Each statement of a report's layers by its key (section · title · within · nth), its text. */
function statementsByKey(report: Plain): Map<string, string> {
	const out = new Map<string, string>();
	const walk = (v: Plain) => {
		if (Array.isArray(v)) return v.forEach(walk);
		if (!isObj(v)) return;
		if (isObj(v.key) && typeof v.label === 'string' && typeof v.value === 'string')
			out.set(keyOf(v.key as unknown as Key), v.value);
		Object.values(v).forEach(walk);
	};
	walk(isObj(report) ? (report.layers ?? null) : null);
	return out;
}

it('grafts the core’s messages onto the recorded reports', () => {
	if (!REPORTS) throw new Error('SHOWCASE_REPORTS_DIR is not set: run refresh-offline.mjs');
	const files = fs.readdirSync(REPORTS).filter((f) => f.endsWith('.bin'));
	const lines: string[] = [];
	const stale: string[] = [];
	let unkeyed = 0;
	for (const file of files.sort()) {
		const id = file.replace(/\.bin$/, '');
		if (ONLY.length && !ONLY.includes(id)) continue;
		const at = path.join(SNAPSHOTS, `${id}.json`);
		const snapshot = JSON.parse(fs.readFileSync(at, 'utf8')) as Snapshot;
		if (snapshot.report.kind !== 'Classified') throw new Error(`${id}: not a classified report`);
		const bytes = new Uint8Array(fs.readFileSync(path.join(REPORTS, file)));
		const fresh = toPlain(I.Report.deserialize(new BincodeDeserializer(bytes)));
		const recorded = snapshot.report.value as unknown as Plain;
		const { given, left } = graft(recorded, messagesOf(fresh));
		lines.push(
			`${id}: ${given} sentences worded by the core's messages, ${left} the recording's own`
		);
		// Explanations citing a statement the core now states otherwise (by its layer row's key).
		const before = statementsByKey(recorded);
		const after = statementsByKey(fresh);
		for (const [locale, e] of Object.entries(snapshot.explanations ?? {})) {
			const cited = (e?.explanation?.lines ?? []).flatMap((l) => l.citedIn ?? []);
			const keyed = cited.filter((c) => c.key);
			unkeyed += cited.length - keyed.length;
			const moved = keyed
				.map((c) => keyOf(c.key as unknown as Key))
				.filter((k) => before.get(k) !== after.get(k));
			if (moved.length)
				stale.push(
					`${id} (${locale}): ${moved.length} of ${keyed.length} keyed citations, first ${moved[0]}`
				);
		}
		fs.writeFileSync(at, `${JSON.stringify(snapshot, null, '\t')}\n`);
	}
	console.log(lines.join('\n'));
	console.log(
		stale.length
			? `explanations citing a statement the core now states otherwise:\n  ${stale.join('\n  ')}`
			: 'no explanation cites a statement the core now states otherwise'
	);
	console.log(`${unkeyed} citations carry no layer key (not comparable)`);
});

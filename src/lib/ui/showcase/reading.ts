/**
 * Deterministic helpers for a case page: which of the incident's decisive
 * statements the recorded reading contains (by exact title, as the core
 * wrote it), and the raw request, unfolded for reading.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import { localeOfIntl } from '#lib/locale/dates.ts';
import { metaList, type Snapshot } from './snapshot.ts';

/** Every `title` string in a value: the report's statements, gist notes and sources. */
function titles(value: unknown, out = new Set<string>()): Set<string> {
	if (Array.isArray(value)) value.forEach((v) => titles(v, out));
	else if (value && typeof value === 'object') {
		for (const [key, v] of Object.entries(value)) {
			if (key === 'title' && typeof v === 'string') out.add(v);
			else titles(v, out);
		}
	}
	return out;
}

/**
 * The fixture's decisive statements (and what it records as observed at its
 * block), split by whether the recorded report states them under that exact
 * title. Nothing is matched by meaning: a title the report does not carry
 * is said to be missing.
 */
export function decisiveLines(s: Snapshot): { found: string[]; missing: string[] } {
	const wanted = [...metaList(s, 'decisive')];
	const observed = s.meta.observed_at_block;
	if (observed && typeof observed === 'object') {
		for (const list of Object.values(observed as Record<string, unknown>)) {
			if (Array.isArray(list)) for (const t of list) if (typeof t === 'string') wanted.push(t);
		}
	}
	const unique = [...new Set(wanted)];
	const have = s.report.kind === 'Classified' ? titles(s.report.value) : new Set<string>();
	return {
		found: unique.filter((t) => have.has(t)),
		missing: unique.filter((t) => !have.has(t))
	};
}

/** For typed data: params[1] (a JSON text) parsed and re-indented; null for anything else. */
export function unfoldedTypedData(request: string): string | null {
	try {
		const r = JSON.parse(request);
		if (typeof r?.method !== 'string' || !r.method.startsWith('eth_signTypedData')) return null;
		const data = (r.params as unknown[]).find(
			(p) => typeof p === 'string' && p.trim().startsWith('{')
		);
		return typeof data === 'string' ? JSON.stringify(JSON.parse(data), null, 2) : null;
	} catch {
		return null;
	}
}

/**
 * An incident's date as its fixture states it ("2025-02-21", or "2021-12"
 * for a month), in the locale's words; any other text is shown as is.
 */
export function incidentDate(date: string | null, intl: string): string | null {
	if (!date) return null;
	const day = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
	const month = /^(\d{4})-(\d{2})$/.exec(date);
	const fmt = (y: string, m: string, d: string | null) =>
		new Intl.DateTimeFormat(intl, {
			year: 'numeric',
			month: 'long',
			...(d ? { day: 'numeric' } : {}),
			timeZone: 'UTC'
		}).format(new Date(Date.UTC(Number(y), Number(m) - 1, d ? Number(d) : 1)));
	if (day) return fmt(day[1], day[2], day[3]);
	if (month) return fmt(month[1], month[2], null);
	return date;
}

/**
 * Why the recorded position is not the incident's own, as the core stated
 * it (kept in `at.note`): which call failed and what the nodes answered.
 * Only the facts the core's text carries are returned; the page words them
 * and shows the core's own text beneath.
 */
export type PositionWhy =
	/** The transaction lookup (`method`) answered null on `chain`: no state before it. */
	| { kind: 'no-tx'; method: string; chain: string }
	/** The block's earlier transactions were not applied: these nodes could not trace it. */
	| { kind: 'partial'; count: number; hosts: string[] }
	| { kind: 'other' };

export function positionWhy(s: Snapshot): PositionWhy | null {
	const note = s.at.note;
	if (!note) return null;
	const noTx = /could not be read on chain (\d+): (eth_\w+) answered null/.exec(note);
	if (noTx) return { kind: 'no-tx', chain: noTx[1], method: noTx[2] };
	const partial = /the (\d+) transactions before it in block \d+ are missing/.exec(note);
	if (partial) {
		const hosts = [...note.matchAll(/RPC \(([a-z0-9.-]+\.[a-z]{2,})\)/gi)].map((m) => m[1]);
		return { kind: 'partial', count: Number(partial[1]), hosts: [...new Set(hosts)] };
	}
	return { kind: 'other' };
}

/**
 * The chain state the recorded report says it used, read from the report's
 * own statement (the simulation's "State read at", else the signature's
 * chain "Read at"), never from what the case asked for.
 */
export type StateUsed =
	| { kind: 'before-tx'; block: number; index: number }
	| { kind: 'block-start'; block: number; missing: number }
	| { kind: 'after-block'; block: number }
	| { kind: 'none' };

/** The report's own text about its state, where it states one. */
export function stateEvidence(s: Snapshot): string | null {
	if (s.report.kind !== 'Classified') return null;
	const r = s.report.value as unknown as {
		simulation?: { facts?: { label: string; value: string }[] } | null;
		signature?: { chain?: { facts?: { label: string; value: string }[] } | null } | null;
	};
	const sim = r.simulation?.facts?.find((f) => f.label === 'State read at')?.value;
	if (sim) return sim;
	return r.signature?.chain?.facts?.find((f) => f.label === 'Read at')?.value ?? null;
}

export function stateUsed(s: Snapshot): StateUsed {
	const text = stateEvidence(s);
	if (!text) return { kind: 'none' };
	// "just before transaction 0x…, the 117th transaction (index 116) of block N" (or the
	// older "…, number 117 in block N").
	let m =
		/^just before transaction 0x[0-9a-fA-F]+, the (\d+)\w* transaction \(index \d+\) of block (\d+)/.exec(
			text
		) ?? /^just before transaction 0x[0-9a-fA-F]+, number (\d+) in block (\d+)/.exec(text);
	if (m) return { kind: 'before-tx', index: Number(m[1]), block: Number(m[2]) };
	// "the state after block N, not just before transaction … : without the M transactions before it"
	m =
		/^the state after block (\d+), not just before[\s\S]*?without the (\d+) transactions? before it/.exec(
			text
		);
	if (m) return { kind: 'block-start', block: Number(m[1]) + 1, missing: Number(m[2]) };
	m = /^the start of block (\d+)[\s\S]*?without the (\d+) transactions? before it/.exec(text);
	if (m) return { kind: 'block-start', block: Number(m[1]), missing: Number(m[2]) };
	m = /^the start of block (\d+)/.exec(text);
	if (m) return { kind: 'block-start', block: Number(m[1]), missing: 0 };
	m = /^block (\d+)\b/.exec(text);
	if (m) return { kind: 'after-block', block: Number(m[1]) };
	return { kind: 'none' };
}

/**
 * Contract cards the report read on the latest chain rather than at its own
 * position: those with no `read_block`. A historical case says so only when
 * the report itself has such a card.
 */
export function unpinnedCards(s: Snapshot): number {
	if (s.report.kind !== 'Classified') return 0;
	const contracts = (s.report.value as unknown as { contracts?: { card?: unknown }[] }).contracts;
	return (contracts ?? []).filter((c) => {
		const card = c.card as { read_block?: unknown } | null | undefined;
		return !!card && (card.read_block === null || card.read_block === undefined);
	}).length;
}

/**
 * The number a case's card and title speak of, from the recorded gist only:
 * an order's item count, else how many items of the leading kind the gist
 * has (a grouped item counts its members). Card words write it as `{n}`.
 */
export function countOf(s: Snapshot): number | null {
	if (s.report.kind !== 'Classified') return null;
	const gist = s.report.value.gist as unknown as {
		items: { kind: { kind: string }; count?: number | null }[];
		order?: { items?: number } | null;
	};
	if (typeof gist.order?.items === 'number') return gist.order.items;
	const lead = gist.items.find((i) => i.kind.kind !== 'NoMovement');
	if (!lead) return null;
	return gist.items
		.filter((i) => i.kind.kind === lead.kind.kind)
		.reduce((n, i) => n + (i.count && i.count > 0 ? i.count : 1), 0);
}

/**
 * A card's words with its `{n}` filled from the gist's count: the text is a template
 * (#lib/locale/text/template.ts), so a locale's noun can agree with the count
 * (`{n} {n|one:вызов|few:вызова|many:вызовов|other:вызова}`).
 */
export const withCount = (text: string, n: number | null, intl: string): string =>
	keepSeparator(n === null ? text : sayIn(localeOfIntl(intl), text, { n }));

/**
 * A title's " · " (what it is · whose, when): the dot stays on the line of the words before it, so
 * a wrapped title never starts a line with it ("… a uno sconosciuto\n· Curve 2022").
 */
const keepSeparator = (text: string) => text.replace(/ · /g, '\u00a0· ');

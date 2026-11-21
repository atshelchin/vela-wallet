/**
 * The recorder's checks that need no network (unit-tested in quality.spec.ts):
 * - `localeMismatch`: en and zh must be one claim set rendered twice (same
 *   lines, same cites per line), or the case fails.
 * - `degradations`: what a re-recorded report lost to the RPCs and providers
 *   it read from (against the snapshot it replaces: a position it could not
 *   stand at, the block's earlier transactions untraced, a profile not
 *   answered; always: a provider's limit text in a statement), so the case is
 *   retried later with pacing before it is kept.
 * - `leaks`: a secret or a private RPC URL inside what is about to be written.
 * - `costOf`: the AI cost of a case's explanations.
 */
import type { RecordedExplanation, Snapshot } from '#lib/ui/showcase/snapshot.ts';

type Explanations = Snapshot['explanations'];

/** Every string of a value. */
export const stringsOf = (value: unknown): string[] =>
	typeof value === 'string'
		? [value]
		: Array.isArray(value)
			? value.flatMap(stringsOf)
			: value && typeof value === 'object'
				? Object.values(value).flatMap(stringsOf)
				: [];

const shapeOf = (e: RecordedExplanation | undefined) =>
	e?.explanation ? e.explanation.lines.map((l) => [...l.cites]) : null;

/**
 * Why en and zh are not the same claims rendered twice, or null when they are:
 * both explained (or both refused alike), the same number of lines, the same
 * cites line by line. A locale missing or refused beside an explained one is
 * a mismatch too: the page would show one locale an explanation the other lacks.
 */
export function localeMismatch(explanations: Explanations): string | null {
	const en = explanations?.en;
	const zh = explanations?.zh;
	if (!en || !zh) return `a locale is missing (${en ? 'zh' : 'en'})`;
	if (en.error || zh.error) {
		if (en.error && zh.error) return null;
		return `one locale was refused: en ${en.error ?? 'explained'}, zh ${zh.error ?? 'explained'}`;
	}
	const a = shapeOf(en)!;
	const b = shapeOf(zh)!;
	if (a.length !== b.length) return `en has ${a.length} lines, zh ${b.length}`;
	for (let i = 0; i < a.length; i++) {
		if (a[i].join(',') !== b[i].join(','))
			return `line ${i + 1} cites ${a[i].join(',') || 'nothing'} in en, ${b[i].join(',') || 'nothing'} in zh`;
	}
	return null;
}

/** The block's earlier transactions could not be laid over its start (the core's words). */
const UNTRACED = /missing from this state|earlier transactions .*not (?:applied|traced)/i;
/** A provider refusing for its own limits, quoted inside a statement. */
const LIMITED =
	/usage limit|rate[ -]?limit|too many requests|\bHTTP 429\b|\berror 429\b|quota (?:exceeded|reached)|exceeded (?:the|your) .{0,20}limit|upgrade (?:here|your plan)|daily limit|compute units/i;

/** The limit phrases a report's statements quote, with a little context. */
function limitTexts(snapshot: Pick<Snapshot, 'report'>): Map<string, string> {
	const out = new Map<string, string>();
	for (const s of stringsOf(snapshot.report)) {
		const m = LIMITED.exec(s);
		if (!m) continue;
		const phrase = m[0].toLowerCase();
		if (!out.has(phrase)) {
			const at = Math.max(0, m.index - 60);
			out.set(phrase, s.slice(at, m.index + m[0].length + 60));
		}
	}
	return out;
}

/** Every profile's answer, by the address it profiles (lower case): `Answered`, `NotAnswered`, … */
function profileStatuses(snapshot: Pick<Snapshot, 'report'>): Map<string, string> {
	const out = new Map<string, string>();
	const walk = (v: unknown) => {
		if (!v || typeof v !== 'object') return;
		const o = v as Record<string, unknown>;
		const profile = o.profile as { status?: { kind?: string } } | null | undefined;
		if (typeof o.address === 'string' && profile?.status?.kind)
			out.set(o.address.toLowerCase(), profile.status.kind);
		for (const x of Object.values(o)) walk(x);
	};
	walk(snapshot.report);
	return out;
}

/**
 * What `next` lost to the RPCs and providers it read from: one sentence each.
 * Against `prev` (the snapshot it would replace, or a known-good baseline): a
 * position it could not stand at, the block's earlier transactions untraced
 * where `prev` had them, a profile not answered where `prev` had an answer.
 * Regardless of `prev`: a provider's limit text quoted in a statement (a
 * recording should not ship one, even if the last one did). Only losses to
 * the network: a different reading of the same request is the core's
 * business, never a reason to retry.
 */
export function degradations(
	prev: Pick<Snapshot, 'at' | 'report'> | null,
	next: Pick<Snapshot, 'at' | 'report'>
): string[] {
	const out: string[] = [];
	const before = prev ? limitTexts(prev) : new Map<string, string>();
	for (const [phrase, text] of limitTexts(next))
		out.push(
			`a provider's limit is quoted in a statement${before.has(phrase) ? ' (the previous recording had it too)' : ''}: …${text}…`
		);
	if (!prev) return out;
	const rank = { tx: 0, block: 1, latest: 2 } as const;
	if (rank[next.at.position] > rank[prev.at.position])
		out.push(
			`the state moved from ${prev.at.position} to ${next.at.position}: ${(next.at.note ?? '').slice(0, 160)}`
		);
	const untraced = (s: string | null) => !!s && UNTRACED.test(s);
	if (untraced(next.at.note) && !untraced(prev.at.note))
		out.push(`the block's earlier transactions were not applied (the previous recording had them)`);
	const answered = profileStatuses(prev);
	for (const [address, status] of profileStatuses(next))
		if (status === 'NotAnswered' && answered.get(address) === 'Answered')
			out.push(`the profile of ${address} was not answered (the previous recording had it)`);
	return out;
}

/**
 * Secrets or private RPC URLs in `text` (what is about to be written): the
 * names of what was found, never the values. A report names the endpoints it
 * read from, so a private URL must never be what it read from.
 */
export function leaks(text: string, secrets: Record<string, string | undefined>): string[] {
	const found = Object.entries(secrets)
		.filter(([, v]) => v && v.trim().length >= 8 && text.includes(v.trim()))
		.map(([k]) => k);
	if (/\.g\.alchemy\.com\/v2\//i.test(text)) found.push('an Alchemy RPC URL');
	if (/infura\.io\/v3\/[0-9a-f]{16,}/i.test(text)) found.push('an Infura RPC URL with a key');
	return found;
}

/** The AI cost of a case's explanations, per locale and in all (null where none was priced). */
export function costOf(explanations: Explanations): {
	perLocale: Record<string, number | null>;
	total: number;
} {
	const perLocale: Record<string, number | null> = {};
	let total = 0;
	for (const [locale, e] of Object.entries(explanations ?? {})) {
		const cost = e && 'costUsd' in e && typeof e.costUsd === 'number' ? e.costUsd : null;
		perLocale[locale] = cost;
		total += cost ?? 0;
	}
	return { perLocale, total };
}

/**
 * What a recorded explanation must be before a showcase case ships with it (the recorder,
 * scripts/showcase/record.task.ts). Each language's sentence is written and checked on its own
 * (no "one claim set rendered twice" any more), so what must hold is, per language:
 * - it has its sentence (the plain paragraph): a case never ships without one, nor with an
 *   error in its place;
 * - nothing in it, nor in its lines, is in another language (lang.ts `foreignIn`);
 * - every figure it writes is one of the card's (its facts, its card lines, its readings),
 *   read in its own language's convention;
 * - every address it names is in the card's own short form (round 11: 4+4 beside the card), and
 *   every time in the one form the page shows as the card does.
 */
import { foreignIn, localeOfLang, numbersIn, type ExplainKey } from '#lib/explain/lang.ts';
import { cardFormOf, plainInputOf, shapeProblems } from './plain.ts';
import { utcTime } from '#lib/format/time.ts';
import { intlOfKey } from '#lib/locale/registry.ts';

export interface RecordedEntry {
	explanation?: {
		locale?: string;
		plain?: { text?: string } | null;
		lines?: { text: string }[];
	};
	error?: string;
}

/** Why a recorded explanation of `view` in `tag` may not ship, or [] when it may. */
export function recordedProblems(
	view: unknown,
	tag: ExplainKey,
	entry: RecordedEntry | null | undefined
): string[] {
	if (!entry) return [`${tag}: no explanation`];
	if (entry.error) return [`${tag}: no sentence (${entry.error})`];
	const e = entry.explanation ?? {};
	const plain = e.plain?.text?.trim() ?? '';
	if (!plain) return [`${tag}: no sentence (explained by none)`];
	const out: string[] = [];
	if (e.locale && e.locale !== tag) out.push(`${tag}: labelled ${e.locale}`);
	const lines = (e.lines ?? []).map((l) => l.text);
	for (const t of [plain, ...lines]) {
		const f = foreignIn(t, tag);
		if (f) out.push(`${tag}: "${f.found}" is not ${tag} (${f.why})`);
	}
	// Every number of the sentence is one of its input's (facts, card) or its readings'.
	// A recorded report is the core's result (`{ kind, value }`): the sheet reads a view of it.
	const asView = view && typeof view === 'object' && 'kind' in view ? { result: view } : view;
	const input = plainInputOf(asView, tag);
	const code = localeOfLang(tag);
	const known = new Set([
		...numbersIn(input?.text ?? '', 'en').map((n) => n.value),
		...numbersIn(input?.text ?? '', code).map((n) => n.value),
		...lines.flatMap((l) => numbersIn(l, code).map((n) => n.value))
	]);
	const odd = numbersIn(plain.replace(/0x[0-9a-fA-F]+(?:…[0-9a-fA-F]+)?/g, ' '), code)
		.map((n) => n.value)
		.filter((n) => !known.has(n));
	if (odd.length) out.push(`${tag}: figures not on the card (${odd.join(', ')})`);
	// Every time in the one form the page recasts into the card's (format/time.ts `recastTimes`).
	const forms = (input?.sheet.times ?? []).map((t) => utcTime(t, intlOfKey(tag)));
	const clock = /\d{1,2}:\d{2}|\bUTC\b/.exec(forms.reduce((x, f) => x.split(f).join(' '), plain));
	if (clock) out.push(`${tag}: a time not in the card's form ("${clock[0]}")`);
	// What the card bounds, as the writer's own checks hold it (round 11): a minimum or maximum as
	// its exact figure, a party's own rule beside an unlimited amount, an expired signature as such.
	if (input)
		for (const p of shapeProblems(cardFormOf(asView)(plain), input, tag))
			if (/card's exact figure|The card bounds what it may take|has expired/.test(p.message))
				out.push(`${tag}: ${p.message}`);
	// Every address in the form the card beside it shows (format/address.ts `cardShortsOf`).
	const carded = cardFormOf(asView)(plain);
	if (carded !== plain) {
		const other = (t: string): string[] => t.match(/0x[0-9a-fA-F]+(?:…|\.\.\.)[0-9a-fA-F]+/g) ?? [];
		const was = other(plain).filter((a) => !other(carded).includes(a));
		out.push(`${tag}: addresses not in the card's form (${was.join(', ')})`);
	}
	return out;
}

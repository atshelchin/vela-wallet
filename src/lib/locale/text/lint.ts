/**
 * The template lint: what every locale's templates are held to, whatever table they are in (the
 * core's messages, the brief, the card). Each rule is a problem a writer can fix in the template:
 *
 * - a cited slot (an address, a symbol, a name, a number, a third party's words) is followed by
 *   a suffix or a particle, or preceded by an elided article, that depends on how the value is
 *   pronounced (`rules/<code>.ts`); a date is exempt from the article rule (`timeSlots`);
 * - a plural selector lacks a CLDR category the locale's `Intl.PluralRules` has;
 * - a selector lacks a case the reference template (English) selects on, with no `other`;
 * - a word form is asked for that a word of the locale's table lacks;
 * - the locale's punctuation is hand-spaced (the typography pass owns that space).
 */
import { REGISTRY, type LocaleCode } from '../registry.ts';
import { RULES } from '../rules/index.ts';
import { formOf, parse, placeholders, type Case, type WordEntry } from './template.ts';

const PLURAL = new Set(['zero', 'one', 'two', 'few', 'many', 'other']);
/** A selector on a number: its cases are plural categories and exact values only. */
export const isPlural = (cases: Case[]) =>
	cases.every((c) => PLURAL.has(c.key) || /^=-?\d/.test(c.key)) &&
	cases.some((c) => c.key !== 'other');

/** The CLDR categories a locale's plural selector must list. */
export const pluralCategories = (code: LocaleCode): string[] =>
	new Intl.PluralRules(REGISTRY[code].intl).resolvedOptions().pluralCategories;

/**
 * A nested time's message id that is not a date (`never (the largest uint48)`): a selector case
 * on any other id of a time selector holds a date.
 */
const NOT_A_DATE = /^TimeNever(?!InPractice)/;

/**
 * The text before each placeholder (for the article rule), and whether the slot holds a moment
 * there: a slot of `timeSlots`, or a nested time inside a case of its own selector that is a date
 * (`{until|TimeNeverLargest:…|other:hasta el {until}}`).
 */
function before(
	template: string,
	timeSlots: readonly string[]
): Map<string, { text: string; moment: boolean }[]> {
	const out = new Map<string, { text: string; moment: boolean }[]>();
	const walk = (nodes: ReturnType<typeof parse>, dated: ReadonlySet<string>) =>
		nodes.forEach((n, i) => {
			if ('text' in n) return;
			const prev = nodes[i - 1];
			const moment = timeSlots.includes(n.slot) || dated.has(n.slot);
			if (prev && 'text' in prev)
				out.set(n.slot, [...(out.get(n.slot) ?? []), { text: prev.text, moment }]);
			if ('cases' in n) {
				const onTime = n.cases.some((c) => /^Time[A-Z]/.test(c.key));
				n.cases.forEach((c) =>
					walk(c.body, onTime && !NOT_A_DATE.test(c.key) ? new Set([...dated, n.slot]) : dated)
				);
			}
		});
	walk(parse(template), new Set());
	return out;
}

export interface LintOptions {
	/** The same id's English template: its selectors' cases are the ones this one must cover. */
	reference?: string;
	/** The locale's word table: every form a template asks for must be there. */
	words?: Readonly<Record<string, WordEntry>>;
	/**
	 * The words that can fill each slot (a core message's word slot: its family's words); a slot
	 * it gives none for holds no word, so no form can be asked of it. Narrows `words` per slot.
	 */
	wordsOf?: (slot: string) => Readonly<Record<string, WordEntry>> | null;
	/**
	 * Slots that hold a moment (a date and time, as `#lib/format/time.ts` writes it): the article
	 * rule does not apply before them. An article or contraction before a date is the language's
	 * own ("hasta el 18 nov 2026", "jusqu'au 18 nov. 2026", "bis zum 18. Nov. 2026") and does not
	 * depend on the value, which always starts with its day.
	 */
	timeSlots?: readonly string[];
}

/** The problems of one template in one locale (empty: none). */
export function lintTemplate(template: string, code: LocaleCode, opts: LintOptions = {}): string[] {
	const out: string[] = [];
	const rules = RULES[code];
	const nodes = parse(template);
	const ps = placeholders(nodes);
	const required = pluralCategories(code);
	for (const { node, after } of ps) {
		const cited = !('cases' in node) && !node.form && !node.slot.startsWith('@');
		if (cited && rules.suffixAfterSlot?.test(after))
			out.push(`{${node.slot}} is followed by “${after.slice(0, 6)}”: a suffix on a cited value`);
		if ('cases' in node && isPlural(node.cases)) {
			const missing = required.filter((c) => !node.cases.some((x) => x.key === c));
			if (missing.length)
				out.push(`{${node.slot}|…} lacks the plural categories ${missing.join(', ')}`);
		}
		if (!('cases' in node) && node.form && opts.wordsOf && !opts.wordsOf(node.slot))
			out.push(`{${node.slot}:${node.form}}: the slot holds no word, so it has no forms`);
		const words = opts.wordsOf ? opts.wordsOf(node.slot) : opts.words;
		if (!('cases' in node) && node.form && words) {
			const lacking = Object.entries(words)
				.filter(([, w]) => formOf(w, node.form!) == null)
				.map(([k]) => k);
			if (lacking.length)
				out.push(
					`{${node.slot}:${node.form}}: ${lacking.length} words lack the form (${lacking.slice(0, 5).join(', ')}…)`
				);
		}
	}
	if (rules.prefixBeforeSlot)
		for (const [slot, texts] of before(template, opts.timeSlots ?? []))
			if (texts.some((t) => !t.moment && rules.prefixBeforeSlot!.test(t.text)))
				out.push(`{${slot}} follows an elided article: it assumes the value's first sound`);
	if (opts.reference) {
		const theirs = placeholders(parse(opts.reference));
		for (const { node } of theirs) {
			if (!('cases' in node) || isPlural(node.cases)) continue;
			const mine = ps.filter((p) => p.node.slot === node.slot && 'cases' in p.node);
			for (const m of mine) {
				const keys = new Set(('cases' in m.node ? m.node.cases : []).map((c) => c.key));
				const missing = node.cases.map((c) => c.key).filter((k) => !keys.has(k));
				if (missing.length && !keys.has('other'))
					out.push(`{${node.slot}|…} lacks the cases ${missing.join(', ')}`);
			}
		}
	}
	const marks = Object.keys(REGISTRY[code].spaceBefore);
	if (marks.length) {
		const own = nodes.map((n) => ('text' in n ? n.text : '\u0000')).join('');
		const hand = marks.filter((m) => new RegExp(`[ \\u00a0\\u202f]\\${m}`).test(own));
		if (hand.length) out.push(`hand-spaced ${hand.join(' ')}: the typography pass spaces them`);
	}
	return out;
}

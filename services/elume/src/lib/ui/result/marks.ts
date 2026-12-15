/**
 * The mark a value shows: its grade (the core's: fact, simulation, interpretation), with the
 * third grade split by what it rests on. The core grades a third party's claim and Elume's own
 * reading alike (`interpretation`); the reader must not see "推断 / Inference" on what Elume did
 * not infer, so a value resting only on claims shows "声明 / Claim". Data keeps its grade: this
 * is the word and the picture only.
 */
import type { Basis, Report } from '#lib/core/inspect.ts';
import { tag } from '#lib/brief/index.ts';
import { layersOf, LAYERS, type LayerKey } from './layers.ts';
import type { Grade, Mark } from './words.ts';

export type { Mark };

/** The marks in the legend's order. */
export const MARKS: readonly Mark[] = ['fact', 'simulation', 'claim', 'interpretation'];

/**
 * The mark of a value graded `grade` that rests on statements of these bases (unknown ones
 * undefined). Fact and simulation show as they are. The third grade shows `claim` only when
 * every source that is neither a fact nor a run is a Claim; one Inference or Inconclusive among
 * them makes it `interpretation`: the value is then partly Elume's or the AI's reading, and
 * calling it a claim would hide that it can be wrong in a way no one stated. A source whose
 * basis is not known here leaves the core's grade as it is.
 */
export function markOf(
	grade: Grade,
	bases: readonly (Basis | null | undefined)[],
	of: { conclusion?: boolean; inferredInside?: boolean } = {}
): Mark {
	if (grade !== 'interpretation') return grade;
	// A conclusion (what the run means now, what follows later, a point to read first) is Elume's
	// own sentence whatever it cites: never a claim. A claim is a row whose content is the
	// claimed thing itself: a name, a label, a descriptor's or an ABI's reading of the call.
	if (of.conclusion) return 'interpretation';
	// A value inside the row is marked inferred (a bulb beside it): the weaker reading wins.
	if (of.inferredInside) return 'interpretation';
	const weak = bases.filter((b) => {
		const k = b ? tag(b) : '';
		return k !== 'Verified' && k !== 'Rpc' && k !== 'Simulated';
	});
	return weak.length && weak.every((b) => b && tag(b) === 'Claim') ? 'claim' : 'interpretation';
}

/**
 * A step row's mark. Step ③ holds third parties' claims only, and a row flagged `claim` (a name
 * an explorer gives) or resting on a Claim basis (an ABI a source channel serves) is one: those
 * show `claim`. Any other third-grade row is Elume's reading (a function named from a 4-byte
 * selector database, an order's terms): `interpretation`.
 */
export function markOfRow(
	r: { grade: Grade | null; claim?: boolean; basis?: Basis | null },
	inClaims: boolean
): Mark | null {
	if (r.grade !== 'interpretation') return r.grade;
	return inClaims || r.claim || (r.basis && tag(r.basis) === 'Claim') ? 'claim' : 'interpretation';
}

/**
 * A profile line's mark. A provider's or an explorer's answer names who says it (`claimBy`); a
 * list's answer, its hits or its silence ("on none of the enabled lists"), is its publishers'
 * (the core files it as a Claim: "the lists asked: …"). Either is a claim when not a fact.
 */
export const markOfProfileLine = (l: {
	key: string;
	grade: Grade | null;
	claimBy?: unknown;
}): Mark | null => markOfRow({ grade: l.grade, claim: !!l.claimBy || l.key === 'lists' }, false);

/**
 * A statement that could not be determined (`Inconclusive`) and carries no grade of its own: its
 * chip says so in the basis's words ("不确定" / "not certain"), never "推断": it is no reading.
 */
export const undetermined = (grade: Grade | null | undefined, basis: Basis | null | undefined) =>
	!grade && !!basis && tag(basis) === 'Inconclusive';

/** A single statement's mark, by its grade (when it has one) and its own basis. */
export const markOfBasis = (grade: Grade, basis: Basis | null | undefined): Mark =>
	markOf(grade, [basis]);

/** A statement key without its `nth` (a line cites a statement with none; the steps say 0). */
const unnumbered = (key: string) => key.slice(0, key.lastIndexOf('\u0001'));

/**
 * The bases of the statements a value cites (`Answer.sources`, digest `keys`: `keyOf`), found in
 * the report's steps; a key cited without its `nth` stands for every statement it names.
 */
export function basesOf(report: Report): Cites {
	const exact = new Map<string, Basis>();
	const loose = new Map<string, Basis[]>();
	const layers = layersOf(report);
	for (const k of LAYERS) {
		const L = layers[k];
		for (const r of [...L.groups.flatMap((g) => g.rows), ...L.generic]) {
			exact.set(r.title, r.basis);
			const u = unnumbered(r.title);
			loose.set(u, [...(loose.get(u) ?? []), r.basis]);
		}
	}
	return (keys) =>
		keys.flatMap((k) => {
			const hit = exact.get(k);
			return hit ? [hit] : (loose.get(unnumbered(k)) ?? [undefined]);
		});
}

/** The card's rows that are Elume's own conclusions: what the run shows now, what follows later. */
const CONCLUSIONS: ReadonlySet<string> = new Set(['now', 'later']);

type Cites = (keys: readonly string[]) => (Basis | undefined)[];

/**
 * A card row's mark (`basesOf(report)` resolves what it cites): its answer's grade, never a
 * claim on a conclusion row, and an inference when a value inside it is marked inferred.
 */
export function markOfCardRow(
	r: {
		key: string;
		answer: { grade: Grade | null; sources: readonly string[] };
		things?: readonly unknown[] | null;
		extra?: readonly unknown[];
	},
	cites: Cites
): Mark | null {
	const a = r.answer;
	if (!a.grade) return null;
	const inferredInside = [...(r.things ?? []), ...(r.extra ?? [])].some((x) => {
		const t = x as { kind?: string; inferred?: boolean };
		return t.kind === 'arg' && t.inferred === true;
	});
	return markOf(a.grade, cites(a.sources), { conclusion: CONCLUSIONS.has(r.key), inferredInside });
}

/** A point under the title (what to read first) is Elume's sentence: a conclusion, never a claim. */
export const markOfPoint = (
	p: { grade: Grade | null; sources: readonly string[] },
	cites: Cites
): Mark | null => (p.grade ? markOf(p.grade, cites(p.sources), { conclusion: true }) : null);

/**
 * Whether a mark is shown as its word ("事实" / "Fact") rather than its pictogram: a fact on an
 * amber attention line (a point line, the 以后 row with a standing power). A tick after a warning
 * reads as "this is fine". One rule for every line the card draws a mark on.
 */
export const markWorded = (m: Mark, amber: boolean): boolean => amber && m === 'fact';

/** The step a mark opens: a claim's is step ③, where the claims are; else the grade's. */
export const layerOfMark = (m: Mark, own: LayerKey): LayerKey =>
	m === 'claim' ? 'declarations' : own;

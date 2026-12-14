/**
 * The ③ headline's order (both locales): what third parties declare leads —
 * a block list naming the contract first, then who serves its source (with
 * the name that source gives it), the lists that name it, a descriptor that
 * renders the call; that nothing is registered or listed is never the lead
 * while something is declared. At most two clauses lead; the rest are the
 * headline's caption lines.
 */
import type { Declaration } from '#lib/core/inspect.ts';
import { unhandled } from './never.ts';
import type { Bag } from './types.ts';

type Sources = Extract<Declaration, { kind: 'Sources' }>;

const rank = (d: Declaration): number => {
	switch (d.kind) {
		case 'Lists':
			return d.blocked.length ? 0 : d.on.length ? 3 : 9;
		case 'Sources':
			return d.standing.kind === 'NotFound' || d.standing.kind === 'NotChecked' ? 8 : 1;
		case 'Name':
			return 2;
		case 'Descriptor':
			return d.standing.kind === 'NoneRegistered' || d.standing.kind === 'NotRendered' ? 10 : 4;
		case 'ExplorerProfiles':
			return 5;
		case 'TokensNameThemselves':
			return 6;
		// Third parties' statements none of the above sums up: a declaration all the same.
		case 'Claims':
			return 7;
		default:
			return unhandled(d, 7);
	}
};
/** A clause that says something is there (not that nothing is). */
const POSITIVE = 8;
export const LEAD_CLAUSES = 2;

export function leadOf(
	all: Declaration[],
	say: (d: Declaration) => string,
	sourceNamed: (d: Sources, name: string) => string,
	b: Bag
): string[] {
	const sorted = [...all].sort((x, y) => rank(x) - rank(y));
	// A contract name its source states is said with the source: one clause.
	const src = sorted.find((d): d is Sources => d.kind === 'Sources' && rank(d) < POSITIVE);
	const name = sorted.find(
		(d): d is Extract<Declaration, { kind: 'Name' }> =>
			d.kind === 'Name' && d.identity.kind === 'ContractName'
	);
	const clauses: { text: string; rank: number }[] = [];
	for (const d of sorted) {
		if (d === name && src) continue;
		clauses.push(
			d === src && name
				? { text: sourceNamed(src, name.name), rank: rank(d) }
				: { text: say(d), rank: rank(d) }
		);
	}
	const positive = clauses.filter((c) => c.rank < POSITIVE).slice(0, LEAD_CLAUSES);
	const lead = positive.length ? positive : clauses.slice(0, 1);
	for (const c of clauses) if (!lead.includes(c)) b.note(c.text);
	return lead.map((c) => c.text);
}

/** A declaration a "no list names it" sentence already says (the lists asked name nothing). */
export const onNoList = (d: Declaration) =>
	d.kind === 'Lists' && !d.on.length && !d.blocked.length && d.coverage.kind === 'OnNoList';

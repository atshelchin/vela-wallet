/**
 * Every case's count (`countOf`) from its recorded gist, for the cards: read
 * on the server (+page.server.ts), so a page of cards ships these numbers and
 * not the reports.
 */
import { CASES } from './cases.ts';
import { countOf } from './reading.ts';
import { loadSnapshot } from './snapshots.ts';

export async function cardCounts(): Promise<Record<string, number>> {
	const out: Record<string, number> = {};
	for (const c of CASES) {
		const n = countOf(await loadSnapshot(c.id));
		if (n !== null) out[c.id] = n;
	}
	return out;
}

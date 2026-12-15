// GET /api/v1/brief-table.json serves the generated table unchanged, and every
// enum exactly as the generated core module declares it.
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRIEF_TABLE, HEAD_TABLE, OVERVIEW_TABLE } from '#lib/core/generated/titles/brief-table.ts';
import { BRIEF_ENUMS, briefTableDocument } from './brief-table.ts';

const source = readFileSync(
	new URL('../core/generated/inspect/inspect.ts', import.meta.url),
	'utf8'
);

/** The variants of `export type <name> = | { kind: "A" … } | …` in the generated source. */
function declared(name: string): string[] {
	const start = source.indexOf(`export type ${name} =\n`);
	expect(start, name).toBeGreaterThanOrEqual(0);
	const block = source.slice(start, source.indexOf(';\n', start));
	return [...block.matchAll(/\|\s*\{\s*kind:\s*"([A-Za-z0-9]+)"/g)].map((m) => m[1]).sort();
}

describe('brief-table.json', () => {
	const doc = briefTableDocument();

	it('serves the generated OVERVIEW_TABLE, HEAD_TABLE and BRIEF_TABLE unchanged', () => {
		expect(doc.tables).toEqual({ overview: OVERVIEW_TABLE, head: HEAD_TABLE, brief: BRIEF_TABLE });
		expect(Object.keys(OVERVIEW_TABLE).sort()).toEqual(doc.enums.OverviewId);
		expect(Object.keys(HEAD_TABLE).sort()).toEqual(doc.enums.HeadId);
		expect(doc.table).toEqual(BRIEF_TABLE);
		expect(JSON.parse(JSON.stringify(doc)).table).toEqual(BRIEF_TABLE);
	});

	it.each(Object.keys(BRIEF_ENUMS))('lists every variant of %s, exactly as declared', (name) => {
		expect(doc.enums[name as keyof typeof doc.enums]).toEqual(declared(name));
	});

	it('names only ids and conditions the enums have', () => {
		expect(Object.keys(BRIEF_TABLE).sort()).toEqual(doc.enums.BriefId);
		for (const { conditions, slots } of Object.values(BRIEF_TABLE)) {
			for (const c of conditions) expect(doc.enums.BriefCondition).toContain(c);
			for (const slot of slots) expect(doc.enums.BriefSlot).toContain(slot.split('.')[0]);
		}
		expect(doc.rule).toMatch(/Render every condition of a line, or do not render the line/);
	});
});

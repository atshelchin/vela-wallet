import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { CASE_OF_TX } from './case-tx.ts';

const DIR = path.join(import.meta.dirname, 'snapshots');

describe('recorded cases by their transaction (u23 D9)', () => {
	it('names exactly the snapshots that were built from a mined transaction', () => {
		const fromSnapshots: Record<string, string> = {};
		for (const f of fs.readdirSync(DIR).filter((f) => f.endsWith('.json'))) {
			const s = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')) as {
				id: string;
				meta: { tx?: string | null };
			};
			if (s.meta.tx) fromSnapshots[s.meta.tx.toLowerCase()] = s.id;
		}
		expect(CASE_OF_TX).toEqual(fromSnapshots);
	});
});

/**
 * The mined-transaction reports the component specs and the e2e read (`*.json` beside this file),
 * kept equal to what the current core makes of the core's own recordings
 * (rust/…/inspect/fixtures/mined): `ELUME_WRITE_MINED=1 npx vitest --run src/lib/ui/result/mined`
 * writes them; otherwise each must match, so a core change that alters them fails here first.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { inspectMined } from '#lib/explain/fixtures/replay.ts';

const DIR = new URL('./', import.meta.url);
const plain = (v: unknown) =>
	JSON.parse(JSON.stringify(v, (_, x) => (typeof x === 'bigint' ? x.toString() : x)));

/** Each fixture: its file, the case, the moment, and the input as typed (default: its link). */
export const MINED_FIXTURES = [
	['worked-before', 'worked-example', 'BeforeMined', undefined],
	['worked-now', 'worked-example', 'Now', undefined],
	['okx-before', 'okx-swap-fails', 'BeforeMined', undefined],
	['utb-before', 'utb-swap-fails', 'BeforeMined', undefined]
] as const;

describe('mined report fixtures', () => {
	for (const [file, id, moment, input] of MINED_FIXTURES)
		it(`${file} is the current core's`, async () => {
			const view = plain(await inspectMined(id, moment, input));
			const path = new URL(`${file}.json`, DIR);
			if (process.env.ELUME_WRITE_MINED)
				writeFileSync(path, `${JSON.stringify(view, null, '\t')}\n`);
			const stored = JSON.parse(readFileSync(path, 'utf8'));
			expect(view.result.kind).toBe('Classified');
			expect(stored).toEqual(view);
		}, 60_000);
});

/**
 * The recorded reports, one file per case (`snapshots/<id>.json`), loaded
 * one at a time and checked before use. Swapping a file (re-recorded, or
 * written by another exporter) needs no code change: the loader only knows
 * the file name and the shape.
 */
import { CASES } from './cases.ts';
import { asSnapshot, type Snapshot } from './snapshot.ts';

type Loader = () => Promise<unknown>;

const FILES = import.meta.glob('./snapshots/*.json', { import: 'default' }) as Record<
	string,
	Loader
>;

const fileOf = (id: string) => `./snapshots/${id}.json`;

/** An incident's date as its record states it, for its card; null when there is none. */
export function dateOf(id: string): string | null {
	return CASES.find((c) => c.id === id)?.date ?? null;
}

/** The ids that have a recorded report, in the showcase's order. */
export function recordedIds(files: Record<string, Loader> = FILES): string[] {
	return CASES.map((c) => c.id).filter((id) => fileOf(id) in files);
}

/**
 * The recorded report of a case. Throws when the case is unknown, has no
 * file, or the file is not a snapshot of that case.
 */
export async function loadSnapshot(
	id: string,
	files: Record<string, Loader> = FILES
): Promise<Snapshot> {
	if (!/^[a-z0-9-]+$/.test(id) || !CASES.some((c) => c.id === id)) {
		throw new Error(`no showcase case ${JSON.stringify(id)}`);
	}
	const load = files[fileOf(id)];
	if (!load) throw new Error(`the case ${id} has no recorded report`);
	return asSnapshot(await load(), id);
}

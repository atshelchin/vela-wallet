/**
 * The chain directory's list, as the network picker sees it: not asked for
 * until a field of the picker's "Other" is focused, then fetched once for
 * the page (every picker shares it; chain-search.ts `loadDirectory`), and
 * searched in memory. A failure is said, and asked again only on a later
 * focus, never on a keystroke.
 */
import { directoryNow, forgetDirectory, loadDirectory, type DirChain } from './chain-search.ts';

function byId(list: readonly DirChain[] | null): Record<string, string> {
	return Object.fromEntries((list ?? []).map((c) => [c.id, c.name]));
}

export type DirectoryStatus = 'idle' | 'loading' | 'ready' | 'failed';

export const directory: {
	status: DirectoryStatus;
	list: DirChain[] | null;
	/** Chain ID → the directory's name; replaced whole, never changed in place. */
	names: Readonly<Record<string, string>>;
} = $state({
	status: directoryNow() ? 'ready' : 'idle',
	list: directoryNow(),
	names: byId(directoryNow())
});

/** Ask for the list unless it is here or on its way (on focus of the picker's fields). */
export function wantDirectory() {
	if (directory.status === 'ready' || directory.status === 'loading') return;
	directory.status = 'loading';
	loadDirectory().then(
		(list) => {
			directory.list = list;
			directory.names = byId(list);
			directory.status = 'ready';
		},
		() => {
			directory.status = 'failed';
		}
	);
}

/** The directory's name for a chain ID (its claim), once its list has arrived. */
export const directoryName = (id: string) =>
	Object.hasOwn(directory.names, id) ? directory.names[id] : null;

/** For tests: as a new page. */
export function resetDirectory() {
	forgetDirectory();
	directory.status = 'idle';
	directory.list = null;
	directory.names = {};
}

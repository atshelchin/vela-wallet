/**
 * The lists settings (/privacy#lists): which address lists the core loads,
 * one token list of your own, and whether GoPlus is asked. Kept in this
 * browser and applied to every inspection.
 *
 * Storage: one localStorage key, `elume.lists`, holding the core's own JSON
 * (`ListsChanged`): `{"disabled":[list ids],"token_lists":[https URLs],"goplus":bool}`.
 * Absent means the defaults: all five lists on, no token list added, GoPlus
 * on (as in Onay). The key is removed whenever the settings equal the defaults.
 *
 * Pages that create an inspection shell call `applyLists(shell)` right after
 * creating it; it dispatches `ListsChanged` with the stored settings, and
 * again when another tab changes them.
 */
import type { InspectShell } from '#lib/core/inspect.ts';
import type { Event } from '#lib/core/generated/inspect/inspect.ts';

export const LISTS_KEY = 'elume.lists';

/** The lists the core ships (`elume_core::lists::defaults`), in its order. */
export const LIST_IDS = [
	'uniswap-default',
	'safe-deployments',
	'uniswap-deployments',
	'ofac',
	'scamsniffer'
] as const;
export type ListId = (typeof LIST_IDS)[number];

export interface ListsSettings {
	/** Lists turned off. */
	disabled: ListId[];
	/** Token lists added (Uniswap Token Lists format, https). */
	token_lists: string[];
	/** Ask GoPlus's address security API. */
	goplus: boolean;
}

export const DEFAULT_LISTS: ListsSettings = Object.freeze({
	disabled: [],
	token_lists: [],
	goplus: true
}) as ListsSettings;

/** At most this many token lists the core accepts (`MAX_USER_LISTS`). */
const MAX_TOKEN_LISTS = 8;

/** A URL the core takes as a token list (its `is_https_url`): anything else blocks every inspection. */
export function isTokenListUrl(url: string): boolean {
	if (!url.startsWith('https://') || /[\s\p{Cc}]/u.test(url)) return false;
	const host = url.slice('https://'.length).split(/[/?#]/)[0];
	return host.includes('.') && /^[A-Za-z0-9.:-]+$/.test(host);
}

const isId = (v: unknown): v is ListId => LIST_IDS.includes(v as ListId);

/** The stored settings, read leniently: what the core would refuse is dropped, not sent. */
export function parseLists(raw: string | null | undefined): ListsSettings {
	let v: unknown;
	try {
		v = raw ? JSON.parse(raw) : null;
	} catch {
		v = null;
	}
	if (!v || typeof v !== 'object' || Array.isArray(v)) return { ...DEFAULT_LISTS };
	const o = v as Record<string, unknown>;
	const disabled = Array.isArray(o.disabled) ? o.disabled.filter(isId) : [];
	const urls = Array.isArray(o.token_lists)
		? o.token_lists.filter((u): u is string => typeof u === 'string').map((u) => u.trim())
		: [];
	return {
		disabled: LIST_IDS.filter((id) => disabled.includes(id)),
		token_lists: urls
			.filter((u, i) => isTokenListUrl(u) && urls.indexOf(u) === i)
			.slice(0, MAX_TOKEN_LISTS),
		goplus: typeof o.goplus === 'boolean' ? o.goplus : DEFAULT_LISTS.goplus
	};
}

const isDefault = (s: ListsSettings) =>
	s.disabled.length === 0 && s.token_lists.length === 0 && s.goplus === DEFAULT_LISTS.goplus;

/** The settings as the core reads them (empty: the defaults). */
export function coreLists(s: ListsSettings): string {
	const clean = parseLists(JSON.stringify(s));
	return isDefault(clean) ? '' : JSON.stringify(clean);
}

/** The event that applies `s` to an inspection. */
export const listsEvent = (s: ListsSettings): Event => ({
	kind: 'ListsChanged',
	value: coreLists(s)
});

const store = (): Storage | null => {
	try {
		return typeof localStorage === 'undefined' ? null : localStorage;
	} catch {
		return null;
	}
};

export function readLists(storage: Storage | null = store()): ListsSettings {
	try {
		return parseLists(storage?.getItem(LISTS_KEY));
	} catch {
		return { ...DEFAULT_LISTS };
	}
}

export function writeLists(s: ListsSettings, storage: Storage | null = store()): void {
	const value = coreLists(s);
	try {
		if (value) storage?.setItem(LISTS_KEY, value);
		else storage?.removeItem(LISTS_KEY);
	} catch {
		// Storage refused (private mode, quota): the settings last for this page only.
	}
}

/**
 * Apply the stored settings to `shell` now, and whenever another tab changes
 * them. Returns the cleanup (for `onDestroy`).
 */
export function applyLists(shell: Pick<InspectShell, 'dispatch'>): () => void {
	shell.dispatch(listsEvent(readLists()));
	if (typeof window === 'undefined') return () => {};
	const onStorage = (e: StorageEvent) => {
		if (e.key === LISTS_KEY || e.key === null) shell.dispatch(listsEvent(readLists()));
	};
	window.addEventListener('storage', onStorage);
	return () => window.removeEventListener('storage', onStorage);
}

/** The settings as /privacy edits them: every change is stored at once. */
class ListsState {
	value: ListsSettings = $state({ ...DEFAULT_LISTS });

	start() {
		this.value = readLists();
	}

	enabled(id: ListId): boolean {
		return !this.value.disabled.includes(id);
	}

	setList(id: ListId, on: boolean) {
		const off = (x: ListId) => (x === id ? !on : this.value.disabled.includes(x));
		this.#save({ ...this.value, disabled: LIST_IDS.filter(off) });
	}

	setGoplus(on: boolean) {
		this.#save({ ...this.value, goplus: on });
	}

	/** Your token list: '' removes it. False (nothing stored) when the core would refuse the URL. */
	setTokenList(url: string): boolean {
		const u = url.trim();
		if (u && !isTokenListUrl(u)) return false;
		this.#save({ ...this.value, token_lists: u ? [u] : [] });
		return true;
	}

	#save(next: ListsSettings) {
		this.value = next;
		writeLists(next);
	}
}

export const lists = new ListsState();

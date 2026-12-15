/**
 * The reader's time zone, which every time on a page is shown in (with its UTC offset stated).
 *
 * - The server does not know it on a first visit: it renders UTC, labelled "UTC". Once the page
 *   has run in the browser, the zone is kept in the `elume.tz` cookie (its IANA name, nothing
 *   else), so later server renders are already in it.
 * - The browser starts from the zone the server rendered in (so hydration sees the same text),
 *   then switches to its own zone: only the times' text changes.
 *
 * On the server each request has its own value (the per-request slot hooks.server.ts opens, the
 * same one the interface language uses); in the browser there is one reader. Plain TypeScript (it
 * runs in node tools too): the page makes it reactive by importing zone-store.svelte.ts, after
 * which reading it inside a component's expression makes that expression follow it.
 */

export const TZ_COOKIE = 'elume.tz';
export const UTC = 'UTC';

interface Slot {
	zone?: string;
}
const perRequest = (): Slot | undefined =>
	(globalThis as { __elumeLocale?: { getStore(): Slot | undefined } }).__elumeLocale?.getStore();

interface Store {
	get(): string;
	set(zone: string): void;
}
let plain = UTC;
let store: Store | null = null;

/** Keeps the zone in `s` (a reactive store) from now on (zone-store.svelte.ts). */
export function useZoneStore(s: Store): void {
	s.set(store ? store.get() : plain);
	store = s;
}

/** The zone times are shown in now. */
export const readerZone = (): string => perRequest()?.zone ?? (store ? store.get() : plain);

/** An IANA zone name `Intl` knows, or null (a cookie is input: anything else is ignored). */
export function validZone(value: string | null | undefined): string | null {
	if (!value || value.length > 64 || !/^[A-Za-z][A-Za-z0-9_+\-/]*$/.test(value)) return null;
	try {
		return new Intl.DateTimeFormat('en', { timeZone: value }).resolvedOptions().timeZone;
	} catch {
		return null;
	}
}

/** Shows times in `value` from now on (ignored when it is not a zone). */
export function setReaderZone(value: string | null | undefined): void {
	const z = validZone(value);
	if (!z) return;
	const slot = perRequest();
	if (slot) slot.zone = z;
	else if (store) store.set(z);
	else plain = z;
}

/** The browser's own zone (UTC when it does not say). */
export function browserZone(): string {
	try {
		return validZone(Intl.DateTimeFormat().resolvedOptions().timeZone) ?? UTC;
	} catch {
		return UTC;
	}
}

/**
 * In the browser, after hydration: switch to the browser's zone and (`keep`) keep it for the
 * server's next render. Returns the zone now used.
 */
export function adoptBrowserZone(keep = true): string {
	const z = browserZone();
	setReaderZone(z);
	if (!keep) return z;
	try {
		if (!document.cookie.split('; ').includes(`${TZ_COOKIE}=${encodeURIComponent(z)}`)) {
			document.cookie = `${TZ_COOKIE}=${encodeURIComponent(z)}; path=/; max-age=31536000; samesite=lax`;
		}
	} catch {
		// Not kept: the next server render shows UTC, and this page switches again.
	}
	return z;
}

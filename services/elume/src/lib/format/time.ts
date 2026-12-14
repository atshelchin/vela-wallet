/**
 * Times (shared by the interface and the server): in the reader's own time zone, with its UTC
 * offset stated, in every locale (#lib/locale/dates.ts). The locale chooses the words and the
 * order, never the zone. A first server render does not know the zone and says UTC; the browser
 * then shows its own (#lib/locale/zone.ts). The same instant reads the same everywhere on
 * a page: "Dec 31, 2032, 08:00 UTC+8", "2032年12月31日 08:00（UTC+8）".
 *
 * These take an `Intl` tag, as the shell passes it around; #lib/locale/format.ts has the same by
 * locale code.
 */
import {
	formatClock,
	formatDateTime,
	formatDay,
	localeOfIntl,
	sameDay
} from '#lib/locale/dates.ts';

/** An instant (seconds since the epoch): its date, its time and the zone's offset. */
export function localTime(seconds: number, intl: string): string {
	return formatDateTime(localeOfIntl(intl), seconds * 1000);
}

/**
 * A UTC time as a provider writes it ("2026-11-12T12:34:05.000000Z", "2025-02-18 15:39:11 UTC"),
 * in the same convention as `localTime`; the text as given when it is not one.
 */
export function localTimeOf(text: string, intl: string): string {
	const m = /^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2}:\d{2})(?:\.\d+)?\s*(?:Z|UTC)?$/.exec(text.trim());
	if (!m) return text;
	const ms = Date.parse(`${m[1]}T${m[2]}Z`);
	return Number.isNaN(ms) ? text : localTime(ms / 1000, intl);
}

/** A day, in the reader's zone, so a date beside a time on the page is that time's day. */
export function localDay(seconds: number, intl: string): string {
	return formatDay(localeOfIntl(intl), seconds * 1000);
}

/** Whether two instants (seconds) fall on the same day in the reader's zone. */
export function sameLocalDay(a: number, b: number, intl: string): boolean {
	void intl;
	return sameDay(a * 1000, b * 1000);
}

/** A time of day, to the second, in the reader's zone (a live run's log): "04:25:13". */
export function localClock(ms: number, intl: string): string {
	return formatClock(localeOfIntl(intl), ms);
}

/** The instants (seconds) a report's time slots name (`unix`), each once. */
export function unixTimesIn(value: unknown): number[] {
	const out = new Set<number>();
	JSON.stringify(value ?? null, (key, v) => {
		if (key === 'unix' && (typeof v === 'string' || typeof v === 'number')) {
			const n = Number(v);
			if (Number.isFinite(n) && n > 0 && n < 1e11) out.add(n);
		}
		return typeof v === 'bigint' ? String(v) : v;
	});
	return [...out];
}

/** An instant as a page in `intl` writes it in UTC: the form the AI sentence is given (and must use). */
export function utcTime(seconds: number, intl: string): string {
	return formatDateTime(localeOfIntl(intl), seconds * 1000, 'UTC');
}

/**
 * `text` with each of these instants, written as `utcTime` gives it, in the card's own form
 * (`localTime`: the reader's zone, its offset stated): one moment reads the same on the page,
 * in the card and in the AI sentence beside it.
 */
export function recastTimes(text: string, seconds: readonly number[], intl: string): string {
	let out = text;
	for (const s of seconds) out = out.split(utcTime(s, intl)).join(localTime(s, intl));
	return out;
}

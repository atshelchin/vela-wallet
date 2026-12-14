/**
 * Dates, times, ages and durations per locale: `Intl`, with the registry's conventions, in the
 * reader's time zone (zone.ts) and always with that zone's UTC offset stated. A locale
 * never decides the zone: a Chinese-language reader is not necessarily in Beijing.
 *
 * "Dec 31, 2032, 08:00 UTC+8" · "2032年12月31日 08:00（UTC+8）" · "31/12/2032, 08:00 UTC+7".
 * The 24-hour clock everywhere (crypto interfaces in every target market use it).
 */
import { matchTag } from './negotiate.ts';
import {
	CORE_LANGUAGE,
	isServed,
	keyOf,
	LOCALE_CODES,
	REGISTRY,
	type LangKey,
	type LocaleCode
} from './registry.ts';
import { readerZone } from './zone.ts';

/** The registry locale an `Intl` tag belongs to (the shell passes `intl` tags around). */
export function localeOfIntl(intl: string): LocaleCode {
	const t = intl.toLowerCase();
	return (
		LOCALE_CODES.find((c) => REGISTRY[c].intl.toLowerCase() === t) ??
		LOCALE_CODES.find((c) => REGISTRY[c].htmlLang.toLowerCase() === t) ??
		matchTag(intl) ??
		'en'
	);
}

/**
 * The served locale's strings key for an `Intl` tag ("zh-CN" → "zh"), for the few functions that
 * are given only the tag; the core's language for a tag no served locale has.
 */
export function keyOfIntl(intl: string): LangKey {
	const c = localeOfIntl(intl);
	return isServed(c) ? keyOf(c) : CORE_LANGUAGE;
}

/** "UTC", "UTC+8", "UTC+5:30", "UTC-3": the zone's offset at that instant. */
export function zoneLabel(ms: number, zone = readerZone()): string {
	let name: string;
	try {
		name =
			new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'longOffset' })
				.formatToParts(new Date(ms))
				.find((p) => p.type === 'timeZoneName')?.value ?? '';
	} catch {
		return 'UTC';
	}
	const m = /([+\-−])(\d{2}):(\d{2})/.exec(name);
	if (!m) return 'UTC';
	const hours = Number(m[2]);
	const minutes = m[3] === '00' ? '' : `:${m[3]}`;
	if (hours === 0 && !minutes) return 'UTC';
	return `UTC${m[1] === '+' ? '+' : '-'}${hours}${minutes}`;
}

/** The zone after a time, the locale's way: "08:00 UTC+8", "08:00（UTC+8）". */
const withZone = (code: LocaleCode, text: string, label: string) =>
	REGISTRY[code].aside === 'fullwidth' ? `${text}（${label}）` : `${text} ${label}`;

function dateParts(code: LocaleCode, zone: string, time: boolean): Intl.DateTimeFormatOptions {
	const month = REGISTRY[code].dates.month;
	return {
		year: 'numeric',
		month: month === 'dmy' ? '2-digit' : month,
		day: month === 'dmy' ? '2-digit' : 'numeric',
		// `numeric`: 「2026. 11. 22.」 (Intl's own order and marks for the locale).
		...(time ? { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' as const } : {}),
		timeZone: zone
	};
}

/** Day/month/year in an explicit order (`dmy` locales), "31/12/2032". */
function dmy(code: LocaleCode, ms: number, zone: string): string {
	const parts = new Intl.DateTimeFormat(REGISTRY[code].intl, dateParts(code, zone, false))
		.formatToParts(new Date(ms))
		.reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
	return `${parts.day}/${parts.month}/${parts.year}`;
}

/** A day in the reader's zone: "Dec 31, 2032", "2032年12月31日". */
export function formatDay(code: LocaleCode, ms: number, zone = readerZone()): string {
	if (REGISTRY[code].dates.month === 'dmy') return dmy(code, ms, zone);
	return new Intl.DateTimeFormat(REGISTRY[code].intl, dateParts(code, zone, false)).format(
		new Date(ms)
	);
}

/** An instant: date, time and the zone's offset. */
export function formatDateTime(code: LocaleCode, ms: number, zone = readerZone()): string {
	const label = zoneLabel(ms, zone);
	if (REGISTRY[code].dates.month === 'dmy') {
		return withZone(code, `${dmy(code, ms, zone)}, ${formatClock(code, ms, zone, false)}`, label);
	}
	const text = new Intl.DateTimeFormat(REGISTRY[code].intl, dateParts(code, zone, true)).format(
		new Date(ms)
	);
	return withZone(code, text, label);
}

/** A time of day in the reader's zone ("04:25:13"), without its zone (a live run's log). */
export function formatClock(code: LocaleCode, ms: number, zone = readerZone(), seconds = true) {
	return new Intl.DateTimeFormat(REGISTRY[code].intl, {
		hour: '2-digit',
		minute: '2-digit',
		...(seconds ? { second: '2-digit' as const } : {}),
		hourCycle: 'h23',
		timeZone: zone
	}).format(new Date(ms));
}

/** Whether two instants fall on the same day in the reader's zone. */
export function sameDay(a: number, b: number, zone = readerZone()): boolean {
	const day = (ms: number) =>
		new Intl.DateTimeFormat('en-CA', { timeZone: zone }).format(new Date(ms));
	return day(a) === day(b);
}

const UNITS: [Intl.RelativeTimeFormatUnit, number][] = [
	['year', 365 * 86_400],
	['month', 30 * 86_400],
	['day', 86_400],
	['hour', 3_600],
	['minute', 60],
	['second', 1]
];

/** The largest whole unit of a span of seconds ("3 days", not "72 hours"). */
function unitOf(seconds: number): [Intl.RelativeTimeFormatUnit, number] {
	const s = Math.abs(seconds);
	for (const [unit, size] of UNITS) if (s >= size) return [unit, Math.floor(s / size)];
	return ['second', 0];
}

/** How long ago (negative) or from now (positive), in words: "3 days ago", "3天前", "через 3 дня". */
export function formatAge(code: LocaleCode, seconds: number): string {
	const [unit, n] = unitOf(seconds);
	return new Intl.RelativeTimeFormat(REGISTRY[code].intl, { numeric: 'always' }).format(
		seconds < 0 ? -n : n,
		unit
	);
}

/** A span, in its largest whole unit, with the locale's plural: "3 days", "3 天", "3 дня". */
export function formatDuration(code: LocaleCode, seconds: number): string {
	const [unit, n] = unitOf(seconds);
	return new Intl.NumberFormat(REGISTRY[code].intl, {
		style: 'unit',
		unit,
		unitDisplay: 'long',
		useGrouping: 'always'
	}).format(n);
}

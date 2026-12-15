/**
 * Which registry locale a language tag names (a browser's `navigator.languages`, a `?lang=`
 * value), by its full tag: where the registry has several locales of one language (Chinese),
 * script and region decide, so `zh-TW` and `zh-HK` never mean Simplified Chinese. A language with
 * one locale matches on the language alone (`en-GB` is English, `es-AR` is the Mexican Spanish
 * page, `pt-PT` the Brazilian one).
 */
import {
	isLive,
	LOCALE_CODES,
	REGISTRY,
	type LiveLocale,
	type LocaleCode,
	type LocaleRow
} from './registry.ts';

const maximized = (tag: string) => new Intl.Locale(tag).maximize();
/** The registry's locales by language, in the registry's order. */
const BY_LANGUAGE = new Map<string, LocaleCode[]>();
for (const c of LOCALE_CODES) {
	const lang = maximized(REGISTRY[c].intl).language;
	BY_LANGUAGE.set(lang, [...(BY_LANGUAGE.get(lang) ?? []), c]);
}
/** The regions a locale stands for: its own, and those its row adds (zh-HK: Macau too). */
const regionsOf = (c: LocaleCode) => [
	maximized(REGISTRY[c].intl).region,
	...((REGISTRY[c] as LocaleRow).regions ?? [])
];

/** The registry locale a BCP 47 tag names, whatever its status; null when none does. */
export function matchTag(tag: string | null | undefined): LocaleCode | null {
	if (!tag) return null;
	let loc: Intl.Locale;
	try {
		// `zh` → zh-Hans-CN, `zh-HK` → zh-Hant-HK, `zh-Hant` → zh-Hant-TW (CLDR likely subtags).
		loc = new Intl.Locale(tag.trim().replace(/_/g, '-')).maximize();
	} catch {
		return null;
	}
	const rows = BY_LANGUAGE.get(loc.language);
	if (!rows) return null;
	// One locale for the language: any script or region of it (`en-GB`, `es-AR`, `pt-PT`).
	if (rows.length === 1) return rows[0];
	// Several (Chinese): the script decides, then the region; a script none has is no match.
	const same = rows.filter((c) => maximized(REGISTRY[c].intl).script === loc.script);
	return same.find((c) => regionsOf(c).includes(loc.region)) ?? same[0] ?? null;
}

/**
 * The visitor's language among the registry's: the first of their tags that names any registry
 * locale, in their order. It stops there, whatever that locale's status, so a reader who asks for
 * Traditional Chinese first is never matched to a later `zh` (Simplified).
 */
export function negotiate(tags: readonly string[]): LocaleCode | null {
	for (const tag of tags) {
		const hit = matchTag(tag);
		if (hit) return hit;
	}
	return null;
}

/**
 * The live locale to offer a visitor on a page in `current`: their language, if it is live and
 * is not the page's. Null otherwise (nothing is offered, and nothing redirects).
 */
export function offerFor(tags: readonly string[], current: LocaleCode): LiveLocale | null {
	const hit = negotiate(tags);
	return hit && hit !== current && isLive(hit) ? hit : null;
}

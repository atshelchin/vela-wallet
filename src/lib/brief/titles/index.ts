/**
 * The core's titles (finding titles, gap titles, section headings) in the
 * interface's language, for headings and lists. Only the title: the
 * statement itself (its detail) stays the core's English, marked as such.
 *
 * A static title is looked up as is. A dynamic one (`format!` in the core,
 * `{}` in CORE_TITLES) is matched against its pattern; the translation
 * places the core's values with `{0}`, `{1}`…, untouched. A title with no
 * entry shows as the core wrote it, marked "original".
 */
import { en } from './en.ts';
import { zh } from './zh.ts';

const TABLES: Record<string, Record<string, string>> = { en, zh };

export interface Title {
	text: string;
	/** The core's English, shown as is in another language. */
	original: boolean;
	lang: string;
}

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * Patterns that match nearly any title ("Called contract: 0x… on chain 1"): used only when
 * their heading ({0}) is a title of its own in the table, said in its translation; else the
 * title stays the core's.
 */
const CATCH_ALL = new Set(['{}: {}', '{}: {} on chain {}']);

/** The dynamic entries of a table, as patterns: the most specific (most literal text) first. */
const patterns = new Map<
	string,
	{ re: RegExp; template: string; catchAll: boolean; literal: number }[]
>();
function patternsOf(code: string) {
	let list = patterns.get(code);
	if (!list) {
		list = Object.entries(TABLES[code] ?? {})
			.filter(([key]) => key.includes('{}'))
			.map(([key, template]) => ({
				// A leading `{}` is a prefix the core may leave empty ("plain transfer, by shape").
				re: new RegExp(
					`^${key
						.split('{}')
						.map(escape)
						.map((part, i) =>
							i === 0 ? part : `${i === 1 && !key.split('{}')[0] ? '(.*?)' : '(.+?)'}${part}`
						)
						.join('')}$`
				),
				template,
				catchAll: CATCH_ALL.has(key),
				literal: key.replaceAll('{}', '').length
			}))
			.sort((a, b) => b.literal - a.literal);
		patterns.set(code, list);
	}
	return list;
}

export function coreTitle(title: string, code: string, intl: string): Title {
	if (code === 'en') return { text: title, original: false, lang: 'en' };
	const hit = TABLES[code]?.[title];
	if (hit) return { text: hit, original: false, lang: intl };
	for (const { re, template, catchAll } of patternsOf(code)) {
		const m = re.exec(title);
		if (!m) continue;
		const values = m.slice(1);
		if (catchAll) {
			const heading = TABLES[code]?.[values[0]];
			if (!heading) continue;
			values[0] = heading;
		}
		const text = template.replace(/\{(\d+)\}/g, (_, i) => values[Number(i)] ?? '');
		return { text, original: false, lang: intl };
	}
	return { text: title, original: true, lang: 'en' };
}

export { en, zh };

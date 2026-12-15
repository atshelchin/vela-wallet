/**
 * The locale files on disk, for the gates and the pseudo-locale (node only: specs import this).
 * A locale's file for a table is `<key>.ts` (the directory is the table) or `<area>.<key>.ts`;
 * `<key>` is the registry row's `key` (docs/locales.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { REGISTRY } from './registry.ts';

export const ROOT = 'src/lib';
/** Every key a registry locale's strings may be stored under (served or not). */
const KEYS = [...new Set(Object.values(REGISTRY).map((r) => r.key))];
const KEY_RE = new RegExp(
	`^(?:(.+)\\.)?(${KEYS.map((k) => k.replace(/[-]/g, '\\-')).join('|')})\\.ts$`
);

/**
 * Tables whose English is not a file of this layout but the source itself: the privacy page's
 * host list (#lib/hosts.ts, also served by the API) and the core's labels (the core's own
 * English, keyed by it).
 */
export const ENGLISH_IS_THE_SOURCE = ['ui/i18n/hosts.', 'brief/titles/labels.'];
/** Tables keyed by the core's English text (a title, a label): each locale has its own keys. */
export const KEYED_BY_CORE_TEXT = ['brief/titles/'];
/**
 * Tables of plain text (the interface's chrome, the plain glosses, the progress lines): their
 * strings are shown as written (a brace is a brace: "Safe{Wallet}"), so they are compared by
 * shape and scanned for verdicts, not read as templates.
 */
export const PLAIN_TEXT = [
	'ui/i18n/',
	'brief/plain/',
	'signthis/i18n/',
	'airkeys/i18n/',
	'account/clients-i18n/'
];
/**
 * Slots that hold a moment, by table (the lint's `timeSlots`): the value is a date and time as
 * `#lib/format/time.ts` writes it, so an article before it is the language's own. A core
 * message's nested time (`until`) is a date inside a case of its own selector other than
 * `TimeNeverLargest`; the lint finds that itself.
 */
export const TIME_SLOTS: readonly { at: RegExp; slots: readonly string[] }[] = [
	// `deadline` and `until` may be "never (the largest uint…)": a date only inside a non-never case.
	{ at: /^ui\/msg\//, slots: ['time'] },
	{ at: /^ui\/msg\/.*[.:]UnlimitedPermit2Expired$/, slots: ['at'] },
	{ at: /^brief\/words\./, slots: ['time', 'until'] },
	// A role's value said alone: a time role's value is a moment.
	{ at: /^brief\/words\.[^:]*:BRIEF_\.role\.Time\./, slots: ['v'] },
	// EIP-3009: usable only after {from} (validAfter).
	{
		at: /^brief\/words\.[^:]*:BRIEF_\.(?:overview|line)\.(?:MayTransferWithSignature|AuthorizeTransfer)$/,
		slots: ['from']
	},
	{ at: /^ui\/result\/card\./, slots: ['time'] },
	{ at: /^ui\/result\/details\./, slots: ['time', 'expires', 'deadline', 'issued'] }
];
/**
 * The time slots of a template, by where it is (`brief/words.fr.ts:BRIEF_.role.Time.Expires`,
 * or a core message's id after `ui/msg/`).
 */
export const timeSlotsOf = (at: string): readonly string[] => [
	...new Set(TIME_SLOTS.filter((x) => x.at.test(at)).flatMap((x) => x.slots))
];

/** Directories of data that is not a locale's strings (the gates' own rules). */
const NOT_STRINGS = ['locale/rules'];

export interface LocaleFile {
	file: string;
	/** The table: the path without its locale part (`ui/msg/cat/basis.`, `ui/i18n/`). */
	table: string;
	key: string;
}

export function localeFiles(): LocaleFile[] {
	const out: LocaleFile[] = [];
	const walk = (dir: string) => {
		for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, e.name);
			const rel = path.relative(ROOT, full);
			if (e.isDirectory()) {
				if (e.name !== 'generated' && !NOT_STRINGS.includes(rel)) walk(full);
				continue;
			}
			const m = KEY_RE.exec(e.name);
			if (!m || /\.(spec|e2e)\.ts$/.test(e.name)) continue;
			const dirRel = path.relative(ROOT, dir);
			out.push({ file: full, table: `${dirRel}/${m[1] ? `${m[1]}.` : ''}`, key: m[2] });
		}
	};
	walk(ROOT);
	return out;
}

/**
 * An export's name without its locale token: `EN_BASIS` → `_BASIS`, `simpleZhTw` → `simple`,
 * `zhTw` → `` (docs/locales.md §2: keep the English export's name, swapping the locale part).
 */
export function bareName(name: string, key: string): string {
	const token = key.replace(/-/g, '_');
	const camel = key
		.split('-')
		.map((p) => p[0].toUpperCase() + p.slice(1).toLowerCase())
		.join('');
	const lower = camel[0].toLowerCase() + camel.slice(1);
	// `EN_BASIS`, `ZH_TW_BASIS` · `simpleEn`, `simpleZhTw` · `en`, `zhTw` · `zhTwLabels`.
	return name
		.replace(new RegExp(`(^|_)${token}(_|$)`, 'i'), '$1$2')
		.replace(new RegExp(`${camel}$`), '')
		.replace(new RegExp(`^${lower}$`), '')
		.replace(new RegExp(`^${lower}(?=[A-Z])`), '');
}

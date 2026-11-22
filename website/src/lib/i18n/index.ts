// Translating the pages: t('checkout.pay', { amount }) in the current language, which the root layout's load picks
// (src/routes/+layout.ts) and keeps in page.data. Messages are plain JSON, messages/<locale>/<area>.json; English is
// built in, the others load when their language is used. Rules for writing them: src/lib/i18n/README.md.
import { page } from '$app/state';
import { AREAS, EN, type Area, type Key, type Message } from './catalog';
import { DEFAULT_LOCALE, type Locale } from './locales';

export * from './locales';
export type { Key, Message } from './catalog';

export type Messages = Record<string, Message>;
export type Params = Record<string, string | number | bigint>;

function flatten(catalog: Partial<Record<Area, Record<string, Message>>>): Messages {
	const flat: Messages = {};
	for (const area of AREAS)
		for (const [key, message] of Object.entries(catalog[area] ?? {}))
			flat[`${area}.${key}`] = message;
	return flat;
}

const ENGLISH = flatten(EN as Partial<Record<Area, Record<string, Message>>>);

const files = import.meta.glob<{ default: Record<string, Message> }>('./messages/*/*.json');

/** The messages of `locale`; a message it lacks falls back to English (tests make sure none does). */
export async function loadMessages(locale: Locale): Promise<Messages> {
	if (locale === DEFAULT_LOCALE) return ENGLISH;
	const areas = await Promise.all(
		AREAS.map(async (area) => {
			const load = files[`./messages/${locale}/${area}.json`];
			return [area, load ? (await load()).default : {}] as const;
		})
	);
	return { ...ENGLISH, ...flatten(Object.fromEntries(areas)) };
}

export interface I18n {
	locale: Locale;
	messages: Messages;
}

function current(): I18n {
	try {
		const data = page.data as { i18n?: I18n } | undefined;
		if (data?.i18n) return data.i18n;
	} catch {
		// outside a page (unit tests, module set-up): English
	}
	return { locale: DEFAULT_LOCALE, messages: ENGLISH };
}

/** The language of the page being shown. */
export const locale = (): Locale => current().locale;

const plurals = new Map<string, Intl.PluralRules>();
function pluralOf(lang: Locale, count: number): Intl.LDMLPluralRule {
	// CLDR counts 0 as singular in Portuguese; Brazilians write "0 pagamentos".
	if (lang === 'pt-BR' && count === 0) return 'other';
	let rules = plurals.get(lang);
	if (!rules) plurals.set(lang, (rules = new Intl.PluralRules(lang)));
	return rules.select(count);
}

function pick(message: Message | undefined, lang: Locale, params?: Params): string | undefined {
	if (message === undefined || typeof message === 'string') return message;
	const count = Number(params?.count ?? 0);
	return message[pluralOf(lang, count)] ?? message.other;
}

function fill(text: string, params: Params | undefined, escape: (value: string) => string): string {
	if (!params) return text;
	return text.replace(/\{(\w+)\}/g, (whole, name: string) =>
		name in params ? escape(String(params[name])) : whole
	);
}

/** The text of `key` in the current language, with its {placeholders} filled. */
export function t(key: Key, params?: Params): string {
	const { locale: lang, messages } = current();
	const text = pick(messages[key], lang, params) ?? pick(ENGLISH[key], 'en', params) ?? key;
	return fill(text, params, (value) => value);
}

const ESCAPES: Record<string, string> = {
	'&': '&amp;',
	'<': '&lt;',
	'>': '&gt;',
	'"': '&quot;',
	"'": '&#39;'
};
export const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => ESCAPES[c]);

/**
 * `key` as HTML, for {@html}: a message may hold <strong>, <em>, <code>, <b>, <br> and <a href="{param}"> (only
 * these, and the same ones as in English: a test checks every language). Parameters are always escaped.
 */
export function rich(key: Key, params?: Params): string {
	const { locale: lang, messages } = current();
	const text = pick(messages[key], lang, params) ?? pick(ENGLISH[key], 'en', params) ?? key;
	return fill(text, params, escapeHtml);
}

/** Sentences side by side in one paragraph: Chinese and Japanese put none between them, the others a space. */
export function sentences(...parts: (string | false | null | undefined)[]): string {
	const lang = locale();
	const gap = lang.startsWith('zh') || lang === 'ja' ? '' : ' ';
	return parts.filter(Boolean).join(gap);
}

// --- numbers, money and dates in the current language ---

const numberFormats = new Map<string, Intl.NumberFormat>();
function numberFormat(lang: Locale, options: Intl.NumberFormatOptions): Intl.NumberFormat {
	const id = `${lang}|${JSON.stringify(options)}`;
	let format = numberFormats.get(id);
	if (!format) numberFormats.set(id, (format = new Intl.NumberFormat(lang, options)));
	return format;
}

/** A count or plain number: 1,234 in English, 1.234 in German, 1 234 in French. */
export const number = (value: number | bigint, options: Intl.NumberFormatOptions = {}): string =>
	numberFormat(locale(), options).format(value);

/** The decimal string of `units` of a token with `decimals`, exact: 5000000n, 6 → "5", 5100000n → "5.1". */
function decimal(units: bigint, decimals: number): string {
	const one = 10n ** BigInt(decimals);
	const abs = units < 0n ? -units : units;
	const fraction = (abs % one).toString().padStart(decimals, '0').replace(/0+$/, '');
	return `${units < 0n ? '-' : ''}${abs / one}${fraction ? `.${fraction}` : ''}`;
}

/**
 * A dollar amount (USDC) from token units, in the current language's way of writing dollars: "$5.00" in English,
 * "5,00 $" in German, "US$5.00" in Chinese. Cents always shown; finer digits only when the amount has them.
 * With `cut`, a balance is cut (never rounded up) to cents. With `whole`, a whole amount has no cents: "$20".
 */
export function money(
	units: bigint | number | string,
	decimals: number,
	{ cut = false, whole = false }: { cut?: boolean; whole?: boolean } = {}
): string {
	let value = BigInt(units);
	if (cut) {
		const cent = 10n ** BigInt(Math.max(decimals - 2, 0));
		value = (value / cent) * cent;
	}
	const text = decimal(value, decimals);
	const fraction = (text.split('.')[1] ?? '').length;
	const minimum = whole && fraction === 0 ? 0 : 2;
	const digits = Math.max(minimum, fraction);
	return numberFormat(locale(), {
		style: 'currency',
		currency: 'USD',
		minimumFractionDigits: minimum,
		maximumFractionDigits: Math.min(digits, 20)
	}).format(text as unknown as number); // a decimal string keeps every digit (Intl.NumberFormat v3)
}

/**
 * An amount written right before the token's symbol, "{amount} USDC". English keeps "$5.00 USDC" as it always showed;
 * other languages write the number alone, "5,00 USDC", since their dollar formats ("5,00 USD", "US$5.00") would name
 * the currency twice. Same options as money(); with `bare`, the number alone in English too (balances: "19.98 USDC").
 */
export function tokenAmount(
	units: bigint | number | string,
	decimals: number,
	options: { cut?: boolean; whole?: boolean; bare?: boolean } = {}
): string {
	const lang = locale();
	if (lang === 'en' && !options.bare) return money(units, decimals, options);
	let value = BigInt(units);
	if (options.cut) {
		const cent = 10n ** BigInt(Math.max(decimals - 2, 0));
		value = (value / cent) * cent;
	}
	const text = decimal(value, decimals);
	const fraction = (text.split('.')[1] ?? '').length;
	const minimum = options.whole && fraction === 0 ? 0 : 2;
	return numberFormat(lang, {
		minimumFractionDigits: minimum,
		maximumFractionDigits: Math.min(Math.max(minimum, fraction), 20)
	}).format(text as unknown as number);
}

/** The decimal separator of the current language: "." or ",". */
export const decimalSeparator = (): string =>
	numberFormat(locale(), { minimumFractionDigits: 1 })
		.formatToParts(1.5)
		.find((part) => part.type === 'decimal')?.value ?? '.';

/** What a person typed as a dollar amount, in their language's way ("5,50" in German), as "5.50". */
export const normalizeAmount = (text: string): string => {
	const trimmed = text.trim().replace(/^\$\s*|\s*\$$/g, '');
	return decimalSeparator() === ',' && !trimmed.includes('.') ? trimmed.replace(',', '.') : trimmed;
};

const dateFormats = new Map<string, Intl.DateTimeFormat>();
/** A date from Unix seconds, in the current language: "Nov 22, 2026", "2026年11月22日", "22. Nov. 2026". */
export function date(
	seconds: number | bigint,
	options: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'short', day: 'numeric' }
): string {
	const lang = locale();
	const id = `${lang}|${JSON.stringify(options)}`;
	let format = dateFormats.get(id);
	if (!format) dateFormats.set(id, (format = new Intl.DateTimeFormat(lang, options)));
	return format.format(new Date(Number(seconds) * 1000));
}

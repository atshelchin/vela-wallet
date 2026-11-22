// The page's language. Only the page is translated: the code it shows, the requests and sub3's answers stay as
// they are. `?lang=` picks the language (ja, zh-TW, pt, … matched loosely) and is passed on to sub3's pages, so
// sign-in and checkout speak it too; without it the page is English, as it always was. Not part of an
// integration: nothing here needs copying into your app.
import EN from './messages/en.js';

export const LOCALES = [
	'en',
	'zh-CN',
	'zh-TW',
	'zh-HK',
	'ja',
	'ko',
	'vi',
	'id',
	'tr',
	'es-MX',
	'pt-BR',
	'fr',
	'de',
	'ru',
	'it'
];

/** Each language as its own speakers name it (never flags: a language is not a country). */
export const NATIVE_NAME = {
	en: 'English',
	'zh-CN': '简体中文',
	'zh-TW': '繁體中文（台灣）',
	'zh-HK': '繁體中文（香港）',
	ja: '日本語',
	ko: '한국어',
	vi: 'Tiếng Việt',
	id: 'Bahasa Indonesia',
	tr: 'Türkçe',
	'es-MX': 'Español (México)',
	'pt-BR': 'Português (Brasil)',
	fr: 'Français',
	de: 'Deutsch',
	ru: 'Русский',
	it: 'Italiano'
};

/** The language a `lang` value or a browser language asks for, as sub3.dev matches it: ja-JP → ja, pt → pt-BR. */
export function matchLocale(tag) {
	if (!tag) return undefined;
	const lower = tag.trim().replace(/_/g, '-').toLowerCase();
	if (!/^[a-z]{2,3}(-[a-z0-9]{1,8})*$/.test(lower)) return undefined;
	const exact = LOCALES.find((l) => l.toLowerCase() === lower);
	if (exact) return exact;
	const [language, ...rest] = lower.split('-');
	if (language === 'zh') {
		if (rest.includes('hk') || rest.includes('mo')) return 'zh-HK';
		if (rest.includes('hant') || rest.includes('tw')) return 'zh-TW';
		return 'zh-CN';
	}
	if (language === 'in') return 'id';
	return LOCALES.find((l) => l.split('-')[0].toLowerCase() === language);
}

const asked = () => matchLocale(new URLSearchParams(globalThis.location?.search ?? '').get('lang'));

/** The page's language. */
export const LOCALE = asked() ?? 'en';
const EAST_ASIAN = /^(zh|ja)/.test(LOCALE);

/** A language's messages, English where it has none. */
export async function messagesOf(locale) {
	if (locale === 'en') return EN;
	const response = await fetch(new URL(`messages/${locale}.json`, import.meta.url));
	if (!response.ok) throw new Error(`No messages for ${locale}`);
	return { ...EN, ...(await response.json()) };
}

let messages = EN;
/** Resolves once the page's messages are loaded (at once in English; English if they cannot be). */
export const ready =
	LOCALE === 'en'
		? Promise.resolve()
		: messagesOf(LOCALE).then(
				(loaded) => void (messages = loaded),
				() => {}
			);

// The plural form for `count`. Brazilian Portuguese counts zero as plural ("0 créditos"), as sub3.dev does.
function form(message, count, locale = LOCALE) {
	if (typeof message === 'string') return message;
	const n = Number(count);
	const rule = locale === 'pt-BR' && n === 0 ? 'other' : new Intl.PluralRules(locale).select(n);
	return message[rule] ?? message.other;
}

const template = (key, params) => {
	const message = messages[key] ?? EN[key];
	if (message === undefined) throw new Error(`No message ${key}`);
	return form(message, params?.count);
};

const value = (params, name) => (name === 'count' ? number(params.count) : params[name]);

/** A message as text: t('summary.bought', { item: 'Pro' }). `count` chooses the plural form and is shown formatted. */
export function t(key, params = {}) {
	return template(key, params).replace(/\{(\w+)\}/g, (all, name) =>
		name in params ? String(value(params, name)) : all
	);
}

const TOKEN = /(<\/?(?:code|strong|em|small|a)>|\{\w+\})/;

/**
 * A message as nodes, for messages with markup (<code>, <strong>, <em>, <small>, and one <a> whose href is
 * `params.href`) or with an element for a placeholder ({address} → a node). Text is never parsed as HTML.
 */
export function nodes(key, params = {}) {
	const root = document.createDocumentFragment();
	const open = [root];
	for (const part of template(key, params).split(TOKEN)) {
		if (!part) continue;
		const tag = /^<(\/?)(\w+)>$/.exec(part);
		const slot = /^\{(\w+)\}$/.exec(part);
		const parent = open.at(-1);
		if (tag && tag[1]) open.length > 1 && open.pop();
		else if (tag) {
			const node = document.createElement(tag[2]);
			if (tag[2] === 'a') node.href = params.href;
			parent.append(node);
			open.push(node);
		} else if (slot && slot[1] in params) {
			const filler = value(params, slot[1]);
			parent.append(filler instanceof Node ? filler : String(filler));
		} else parent.append(part);
	}
	return [...root.childNodes];
}

/** What joins two sentences: nothing in Chinese and Japanese, a space elsewhere. */
export const GAP = EAST_ASIAN ? '' : ' ';

// Numbers, money and dates in the reader's way. English keeps exactly what the page always showed.
const formats = new Map();
const format = (kind, options) => {
	const id = kind + JSON.stringify(options);
	if (!formats.has(id))
		formats.set(
			id,
			kind === 'number'
				? new Intl.NumberFormat(LOCALE, options)
				: kind === 'list'
					? new Intl.ListFormat(LOCALE, options)
					: new Intl.DateTimeFormat(LOCALE, options)
		);
	return formats.get(id);
};
const exact = (text) => (/^\d+$/.test(String(text)) ? BigInt(text) : Number(text));

/** A count: 1000 / 1.000 / 1 000. */
export const number = (n) => (LOCALE === 'en' ? String(n) : format('number', {}).format(exact(n)));

/** A price in USDC, a decimal string ("0.10"), as dollars: $0.10, 0,10 $, US$0.10. */
export const money = (text) =>
	LOCALE === 'en'
		? `$${text}`
		: format('number', { style: 'currency', currency: 'USD', minimumFractionDigits: 2 }).format(
				Number(text)
			);

/** A date, from seconds. */
export const day = (seconds) =>
	format('date', { dateStyle: 'medium' }).format(new Date(seconds * 1000));

/** A time of day, 24-hour. */
export const clock = (date) => date.toLocaleTimeString(LOCALE, { hour12: false });

/** Names in a row: "Pro, Max" / "Pro、Max". */
export const list = (names) =>
	LOCALE === 'en' ? names.join(', ') : format('list', { type: 'conjunction' }).format(names);

/** A sub3 page in this page's language: /login?merchant=acme&lang=ja. English adds nothing. */
export const withLang = (path) =>
	LOCALE === 'en' ? path : `${path}${path.includes('?') ? '&' : '?'}lang=${LOCALE}`;

/** sub3.dev's guide in this language: https://sub3.dev/ja/docs. */
export const docsPath = () => (LOCALE === 'en' ? '/docs' : `/${LOCALE.toLowerCase()}/docs`);

/**
 * Translates the page as written: every element with data-i18n="key" gets its message (an element inside it with
 * data-slot="name" stays, at {name}); data-i18n-label sets aria-label. English is left exactly as it is.
 */
export function translate(root = document) {
	document.documentElement.lang = LOCALE;
	if (LOCALE === 'en') return;
	for (const element of root.querySelectorAll('[data-i18n]')) {
		const slots = Object.fromEntries(
			[...element.querySelectorAll(':scope > [data-slot]')].map((node) => [node.dataset.slot, node])
		);
		element.replaceChildren(...nodes(element.dataset.i18n, slots));
	}
	for (const element of root.querySelectorAll('[data-i18n-label]'))
		element.setAttribute('aria-label', t(element.dataset.i18nLabel));
}

/** This page in another language: the same URL with ?lang= (none for English). */
export function pageIn(locale) {
	const url = new URL(location.href);
	if (locale === 'en') url.searchParams.delete('lang');
	else url.searchParams.set('lang', locale);
	url.hash = '';
	return url.href;
}

/** The language menu: every language in its own name; choosing one opens the page in it. */
export function languageMenu(select) {
	select.replaceChildren(
		...LOCALES.map((locale) => {
			const option = new Option(NATIVE_NAME[locale], locale, false, locale === LOCALE);
			option.lang = locale;
			return option;
		})
	);
	select.onchange = () => location.assign(pageIn(select.value));
}

const DISMISSED = 'language-suggestion';

/**
 * A visitor whose browser asks for another language the page speaks is offered it, in that language, once: never
 * redirected, and "No thanks" is remembered. Only when the URL names no language.
 */
export async function offerLanguage(bar) {
	if (asked()) return;
	const wanted = navigator.languages.map(matchLocale).find(Boolean);
	if (!wanted || wanted === LOCALE) return;
	try {
		if (localStorage.getItem(DISMISSED)) return;
	} catch {
		// no storage: offer anyway
	}
	const theirs = await messagesOf(wanted).catch(() => null);
	if (!theirs) return;
	const say = (key) => form(theirs[key], undefined, wanted);
	const action = Object.assign(document.createElement('a'), {
		href: pageIn(wanted),
		hreflang: wanted,
		textContent: say('suggest.action')
	});
	const dismiss = Object.assign(document.createElement('button'), {
		type: 'button',
		className: 'link',
		textContent: say('suggest.dismiss')
	});
	dismiss.onclick = () => {
		bar.hidden = true;
		try {
			localStorage.setItem(DISMISSED, 'dismissed');
		} catch {
			// not remembered
		}
	};
	bar.lang = wanted;
	bar.replaceChildren(
		Object.assign(document.createElement('span'), { textContent: say('suggest.text') }),
		action,
		dismiss
	);
	bar.hidden = false;
}

import '#lib/i18n/wasm-init.server.ts';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
	FALLBACK_LOCALE,
	REMOVED_LOCALES,
	SUPPORTED_LOCALES,
	localeOfPath,
	negotiate,
	negotiateLanguages,
	pinnedLocaleTarget,
	removedLocaleTarget,
	resolveLocale,
	toLocale
} from './locales';
import {
	i18nEndonym,
	i18nResolveLocale,
	i18nSupportedLanguages,
	i18nSystemLanguage
} from '#lib/core/kernels.ts';

describe('registry (spec 111 D7)', () => {
	it('ships exactly the core’s locales: English and Simplified Chinese', () => {
		expect([...SUPPORTED_LOCALES]).toEqual(i18nSupportedLanguages());
		expect([...SUPPORTED_LOCALES]).toEqual(['en', 'zh']);
		expect(FALLBACK_LOCALE).toBe('en');
		expect(SUPPORTED_LOCALES.map(i18nEndonym)).toEqual(['English', '简体中文']);
	});

	it('the removed list is the core’s REMOVED (every one resolves elsewhere)', () => {
		const core = readFileSync(
			new URL('../../../../../rust/crates/vela-core/src/i18n/resolve.rs', import.meta.url),
			'utf8'
		);
		const block = core.slice(
			core.indexOf('pub const REMOVED'),
			core.indexOf('];', core.indexOf('pub const REMOVED'))
		);
		const tags = [...block.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
		expect([...REMOVED_LOCALES]).toEqual(tags);
		for (const tag of REMOVED_LOCALES) expect(toLocale(tag)).toBeUndefined();
	});

	it('toLocale is case-insensitive and returns canonical case', () => {
		expect(toLocale('ZH')).toBe('zh');
		expect(toLocale('En')).toBe('en');
		expect(toLocale('zh-TW')).toBeUndefined();
		expect(toLocale('xx')).toBeUndefined();
	});
});

/** Tags every resolver must agree on: BCP-47, POSIX, odd case, junk. */
const CORPUS = [
	'en',
	'en-US',
	'EN-gb',
	'en_US.UTF-8',
	'en_US@euro',
	'zh',
	'ZH',
	'zh-CN',
	'zh-SG',
	'zh-Hans',
	'zh-Hans-CN',
	'zh-Hant',
	'zh-Hant-TW',
	'zh-TW',
	'zh-HK',
	'zh-MO',
	'zh_TW.UTF-8',
	'zho',
	'chi',
	'cmn',
	'yue',
	'yue-Hant-HK',
	'ja',
	'ko-KR',
	'de-AT',
	'es-MX',
	'pt-BR',
	'fr',
	'ru',
	'it',
	'vi',
	'id',
	'in',
	'tr',
	'th',
	'ar-EG',
	'',
	'   ',
	'-',
	'_',
	'xx-YY',
	'english',
	'zhuang'
];

describe('the copy is the core’s rule (B12) — run against the core itself', () => {
	it('resolveLocale ≡ i18nResolveLocale over the corpus', () => {
		for (const tag of CORPUS) expect(resolveLocale(tag), tag).toBe(i18nResolveLocale(tag));
	});

	it('negotiateLanguages ≡ i18nSystemLanguage over lists from the corpus', () => {
		const lists: string[][] = [[], ...CORPUS.map((t) => [t])];
		for (let i = 0; i < CORPUS.length; i++)
			lists.push([
				CORPUS[i],
				CORPUS[(i * 7 + 3) % CORPUS.length],
				CORPUS[(i * 5 + 1) % CORPUS.length]
			]);
		for (const list of lists)
			expect(negotiateLanguages(list), JSON.stringify(list)).toBe(i18nSystemLanguage(list));
	});

	it('negotiate (Accept-Language) is system_language over the header in quality order', () => {
		const headers: Array<[string, string[]]> = [
			['ja, zh;q=0.5', ['ja', 'zh']],
			['zh-Hant-HK;q=0.9, en;q=0.95', ['en', 'zh-Hant-HK']],
			['de-AT, fr;q=0.8', ['de-AT', 'fr']],
			['th, yue;q=0.3, en;q=0.2', ['th', 'yue', 'en']]
		];
		for (const [header, ordered] of headers)
			expect(negotiate(header), header).toBe(i18nSystemLanguage(ordered));
	});
});

describe('negotiate — Accept-Language (spec 111 B12)', () => {
	const table: Array<[string, string]> = [
		['en', 'en'],
		['en-AU', 'en'],
		['zh', 'zh'],
		['zh-CN', 'zh'],
		['zh-Hans-CN', 'zh'],
		// Traditional Chinese reads Simplified far better than English.
		['zh-Hant', 'zh'],
		['zh-TW', 'zh'],
		['zh-HK', 'zh'],
		['zh-MO', 'zh'],
		// every other language: English
		['ja', 'en'],
		['es-MX', 'en'],
		['pt-BR', 'en'],
		['de-AT', 'en'],
		['th', 'en']
	];
	for (const [header, expected] of table) {
		it(`${header} → ${expected}`, () => {
			expect(negotiate(header)).toBe(expected);
		});
	}

	it('honors q-ordering, not listing order — and skips what does not ship', () => {
		expect(negotiate('en;q=0.5, zh;q=0.9')).toBe('zh');
		expect(negotiate('ja, zh-TW;q=0.9, en;q=0.8')).toBe('zh');
		expect(negotiate('ja, ko;q=0.9')).toBe('en');
	});

	it('falls back to en on empty, missing, wildcard, or junk headers', () => {
		expect(negotiate(null)).toBe('en');
		expect(negotiate(undefined)).toBe('en');
		expect(negotiate('')).toBe('en');
		expect(negotiate('*')).toBe('en');
		expect(negotiate(';;;,,q=')).toBe('en');
	});

	it('ignores q=0 (explicitly refused) candidates', () => {
		expect(negotiate('zh;q=0, en;q=0.5')).toBe('en');
	});
});

describe('localeOfPath (issue 317)', () => {
	it('reads the locale a page’s path names, on the site and in the packaged extension', () => {
		expect(localeOfPath('/zh/wallet')).toBe('zh');
		expect(localeOfPath('/zh/wallet.html')).toBe('zh');
		expect(localeOfPath('/en.html')).toBe('en');
		for (const locale of SUPPORTED_LOCALES) {
			expect(localeOfPath(`/${locale}/request.html`)).toBe(locale);
		}
	});

	it('names nothing for a path no locale page has — a removed locale included', () => {
		expect(localeOfPath('/')).toBeUndefined();
		expect(localeOfPath('/ja/wallet')).toBeUndefined();
		expect(localeOfPath('/panel.html')).toBeUndefined();
		expect(localeOfPath('/app/immutable/x.js')).toBeUndefined();
		expect(localeOfPath('')).toBeUndefined();
	});
});

describe('old locale URLs (spec 111 D7): redirected, never a 404', () => {
	it('goes to the locale the old one resolves to, the rest of the path kept', () => {
		expect(removedLocaleTarget('/ja')).toBe('/en');
		expect(removedLocaleTarget('/ja/wallet')).toBe('/en/wallet');
		expect(removedLocaleTarget('/zh-TW/settings/')).toBe('/zh/settings/');
		expect(removedLocaleTarget('/zh-hk/pay')).toBe('/zh/pay');
		expect(removedLocaleTarget('/pt-BR/create')).toBe('/en/create');
		expect(removedLocaleTarget('/de.html')).toBe('/en.html');
		expect(removedLocaleTarget('/zh-TW/wallet.html')).toBe('/zh/wallet.html');
		for (const tag of REMOVED_LOCALES)
			expect(removedLocaleTarget(`/${tag}/x`)).toBe(`/${resolveLocale(tag)}/x`);
	});

	it('leaves every other path alone', () => {
		for (const path of [
			'/',
			'/en',
			'/zh/wallet',
			'/pay',
			'/dapp',
			'/clientmcp',
			'/vela_core_bg.x.wasm'
		])
			expect(removedLocaleTarget(path)).toBeNull();
	});
});

describe('negotiateLanguages — what "Follow system" follows before the core is up (set-13)', () => {
	it('takes the first of the browser’s languages that ships', () => {
		expect(negotiateLanguages(['th', 'zh-Hant-HK', 'en'])).toBe('zh');
		expect(negotiateLanguages(['ja', 'en-GB', 'zh'])).toBe('en');
	});

	it('falls back to en when the browser names nothing it ships', () => {
		expect(negotiateLanguages(['th', 'he'])).toBe(FALLBACK_LOCALE);
		expect(negotiateLanguages([])).toBe(FALLBACK_LOCALE);
		expect(negotiateLanguages(undefined)).toBe(FALLBACK_LOCALE);
	});
});

describe('a pinned language, honoured by the locale page (set-12)', () => {
	it('moves to the pinned locale, keeping the rest of the path', () => {
		expect(pinnedLocaleTarget('/en', 'zh')).toBe('/zh');
		expect(pinnedLocaleTarget('/zh/wallet', 'en')).toBe('/en/wallet');
		expect(pinnedLocaleTarget('/en/settings/', 'ZH')).toBe('/zh/settings/');
	});

	it('a pin of a removed language resolves the way the core does (B12)', () => {
		expect(pinnedLocaleTarget('/en/wallet', 'zh-TW')).toBe('/zh/wallet');
		expect(pinnedLocaleTarget('/en/wallet', 'zh-HK')).toBe('/zh/wallet');
		expect(pinnedLocaleTarget('/zh/wallet', 'ja')).toBe('/en/wallet');
		expect(pinnedLocaleTarget('/en/wallet', 'de')).toBeNull();
	});

	it('stays for no pin, `auto`, the same locale, or a path with no locale', () => {
		expect(pinnedLocaleTarget('/zh/wallet', null)).toBeNull();
		expect(pinnedLocaleTarget('/zh/wallet', 'auto')).toBeNull();
		expect(pinnedLocaleTarget('/zh/wallet', 'ZH')).toBeNull();
		expect(pinnedLocaleTarget('/clientmcp', 'zh')).toBeNull();
		expect(pinnedLocaleTarget('/', 'zh')).toBeNull();
	});

	/** The copy in `app.html`, run with a page's location and storage. */
	function inline(
		href: string,
		pinned: string | null
	): { replaced: string | null; hidden: boolean } {
		const html = readFileSync(new URL('../../app.html', import.meta.url), 'utf8');
		const block = html.slice(html.indexOf('/* set-12:begin */'), html.indexOf('/* set-12:end */'));
		const url = new URL(href);
		let replaced: string | null = null;
		const style: Record<string, string> = {};
		const location = {
			protocol: url.protocol,
			pathname: url.pathname,
			search: url.search,
			hash: url.hash,
			replace: (to: string) => (replaced = to)
		};
		const storage = { getItem: (key: string) => (key === 'vela.language' ? pinned : null) };
		new Function('location', 'localStorage', 'document', block)(location, storage, {
			documentElement: { style }
		});
		return { replaced, hidden: style.visibility === 'hidden' };
	}

	it('is what app.html does before the first paint — hidden while it hops', () => {
		const cases: Array<[string, string | null]> = [
			['https://getvela.app/en', 'zh'],
			['https://getvela.app/en/wallet', 'zh-tw'],
			['https://getvela.app/en/wallet', 'zh_HK.UTF-8'],
			['https://getvela.app/zh/settings/', 'pt-BR'],
			['https://getvela.app/zh/wallet', 'xx'],
			['https://getvela.app/zh/wallet', null],
			['https://getvela.app/zh/wallet', 'auto'],
			['https://getvela.app/zh/wallet', 'zh'],
			['https://getvela.app/en/wallet', 'de'],
			['https://getvela.app/clientmcp', 'zh']
		];
		for (const [href, pinned] of cases) {
			const url = new URL(href);
			const target = pinnedLocaleTarget(url.pathname, pinned);
			const ran = inline(href, pinned);
			expect(ran.replaced).toBe(target);
			expect(ran.hidden).toBe(target !== null);
		}
		// The query and the fragment ride along (campaign links, deep links).
		expect(inline('https://getvela.app/en/wallet?utm_source=x#top', 'zh').replaced).toBe(
			'/zh/wallet?utm_source=x#top'
		);
		// The extension's pages have their own language doorways.
		expect(inline('chrome-extension://abc/en/wallet.html', 'zh').replaced).toBeNull();
	});

	it('resolves a pin exactly as the core does', () => {
		for (const tag of CORPUS.filter((t) => t.trim() !== '' && t !== 'auto')) {
			const expected = i18nResolveLocale(tag);
			const from = expected === 'en' ? 'zh' : 'en';
			expect(inline(`https://getvela.app/${from}/wallet`, tag).replaced, tag).toBe(
				`/${expected}/wallet`
			);
		}
	});
});

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
	DEFAULT_LOCALE,
	LOCALES,
	PREFIXED_LOCALES,
	SUPPORTED_LOCALES,
	REMOVED_LOCALES,
	isLocale,
	negotiate,
	resolveLocale,
	pathFor,
	resolveAlias,
	splitLocalePath,
	switchTo,
	toLocale
} from './locales';

/**
 * FR-007, now against the core (spec 111 D7/B12): the site's locale set is the
 * core's `SUPPORTED`, its removed list the core's `REMOVED`, its endonyms the
 * core's `endonym`. Read off disk and parsed rather than imported — crude on
 * purpose: it fails loudly the moment one side changes alone.
 */
function coreResolve(): string {
	return readFileSync(
		fileURLToPath(
			new URL('../../../../../rust/crates/vela-core/src/i18n/resolve.rs', import.meta.url)
		),
		'utf8'
	);
}

function coreList(name: string): string[] {
	const block = coreResolve().match(
		new RegExp(`pub const ${name}: \\[&str; \\d+\\] = \\[([\\s\\S]*?)\\];`)
	);
	expect(block, `${name} not found in the core`).not.toBeNull();
	return [...block![1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
}

describe('locale parity with the core (FR-007, spec 111 D7)', () => {
	it('has exactly the core’s shipped tags', () => {
		expect([...SUPPORTED_LOCALES]).toEqual(coreList('SUPPORTED'));
	});

	it('knows exactly the core’s removed tags', () => {
		expect([...REMOVED_LOCALES].sort()).toEqual(coreList('REMOVED').sort());
	});

	it('names each language the way the core does', () => {
		const src = coreResolve();
		for (const tag of SUPPORTED_LOCALES) {
			expect(src, `endonym for ${tag}`).toContain(`"${tag}" => "${LOCALES[tag].endonym}"`);
		}
	});

	it('describes every supported tag exactly once', () => {
		expect(Object.keys(LOCALES).sort()).toEqual([...SUPPORTED_LOCALES].sort());
	});

	it('gives English no prefix and Chinese one', () => {
		expect(DEFAULT_LOCALE).toBe('en');
		expect(PREFIXED_LOCALES).toEqual(['zh']);
	});

	it('has no right-to-left locale', () => {
		expect(Object.values(LOCALES).every((l) => l.dir === 'ltr')).toBe(true);
	});
});

describe('tag recognition', () => {
	it('accepts a canonical tag in any casing', () => {
		expect(isLocale('zh')).toBe(true);
		expect(isLocale('ZH')).toBe(true);
		expect(toLocale('ZH')).toBe('zh');
	});

	it('rejects what is not a shipped tag', () => {
		expect(isLocale('xx')).toBe(false);
		expect(isLocale('ja')).toBe(false);
		expect(toLocale('')).toBeUndefined();
		expect(toLocale(undefined)).toBeUndefined();
	});
});

describe('B12: any Chinese tag is zh, everything else en', () => {
	it.each([
		['zh', 'zh'],
		['zh-CN', 'zh'],
		['zh-Hant', 'zh'],
		['zh-TW', 'zh'],
		['zh-HK', 'zh'],
		['zh_TW.UTF-8', 'zh'],
		['yue', 'zh'],
		['cmn', 'zh'],
		['ja', 'en'],
		['pt-BR', 'en'],
		['', 'en'],
		['klingon', 'en']
	])('%s → %s', (tag, want) => {
		expect(resolveLocale(tag)).toBe(want);
	});
});

describe('alias resolution (contracts/routing.md §Must 308; spec 111 D7)', () => {
	it('sends every Chinese variant to zh', () => {
		for (const tag of [
			'zh-CN',
			'zh-Hans',
			'zh-SG',
			'zh-Hant',
			'zh-TW',
			'zh-HK',
			'zh-MO',
			'ZH-tw'
		]) {
			expect(resolveAlias(tag), tag).toBe('zh');
		}
	});

	it('sends every removed locale, any region or case, to English', () => {
		for (const tag of [
			...REMOVED_LOCALES.filter((t) => !t.startsWith('zh')),
			'pt',
			'es',
			'fr-CA',
			'PT-BR',
			'in'
		]) {
			expect(resolveAlias(tag), tag).toBe('en');
		}
	});

	it('fixes casing', () => {
		expect(resolveAlias('ZH')).toBe('zh');
	});

	it('leaves a canonical tag, and /en/, alone', () => {
		expect(resolveAlias('zh')).toBeUndefined();
		expect(resolveAlias('en')).toBeUndefined();
		expect(resolveAlias('EN')).toBeUndefined();
	});

	it('does not touch a segment that is not a language the site ever served', () => {
		for (const seg of ['xx', 'klingon', 'docs', 'delete', 'demo', 'pay', 'about', 'blog']) {
			expect(resolveAlias(seg), seg).toBeUndefined();
		}
	});
});

describe('negotiation — offer banner only, never a redirect (R3, FR-013)', () => {
	it('reads an Accept-Language header by quality, first shipped language wins', () => {
		expect(negotiate('zh-TW;q=0.9,en;q=0.8')).toBe('zh');
		expect(negotiate('ja;q=0.9,zh;q=0.8')).toBe('zh');
		expect(negotiate('en-US,en;q=0.9')).toBe('en');
	});

	it('reads navigator.languages', () => {
		expect(negotiate(['zh-HK', 'en'])).toBe('zh');
		expect(negotiate(['fr-CA'])).toBe('en');
	});

	it('falls back to English for nothing, wildcards and strangers', () => {
		expect(negotiate(null)).toBe('en');
		expect(negotiate('')).toBe('en');
		expect(negotiate('*')).toBe('en');
		expect(negotiate(['xx', 'yy'])).toBe('en');
	});

	it('skips a q=0 rejection', () => {
		expect(negotiate('zh;q=0,en;q=0.5')).toBe('en');
	});
});

describe('paths (FR-008, FR-012)', () => {
	it('leaves English unprefixed', () => {
		expect(pathFor('en', '/')).toBe('/');
		expect(pathFor('en', '/docs/faq')).toBe('/docs/faq');
	});

	it('prefixes Chinese', () => {
		expect(pathFor('zh', '/')).toBe('/zh');
		expect(pathFor('zh', '/docs/faq')).toBe('/zh/docs/faq');
	});

	it('splits a localized path back apart', () => {
		expect(splitLocalePath('/zh/docs/faq')).toEqual({ locale: 'zh', path: '/docs/faq' });
		expect(splitLocalePath('/zh')).toEqual({ locale: 'zh', path: '/' });
		expect(splitLocalePath('/docs/faq')).toEqual({ locale: 'en', path: '/docs/faq' });
	});

	it('does not treat /en/ as a locale prefix — English has one URL', () => {
		expect(splitLocalePath('/en/docs')).toEqual({ locale: 'en', path: '/en/docs' });
	});

	it('does not treat a removed or mis-cased prefix as a locale — that is a redirect', () => {
		expect(splitLocalePath('/ZH/docs')).toEqual({ locale: 'en', path: '/ZH/docs' });
		expect(splitLocalePath('/ja/docs')).toEqual({ locale: 'en', path: '/ja/docs' });
	});

	it('keeps the reader on the same page when switching language (SC-003)', () => {
		expect(switchTo('zh', '/docs/networks-and-fees')).toBe('/zh/docs/networks-and-fees');
		expect(switchTo('en', '/zh/docs/networks-and-fees')).toBe('/docs/networks-and-fees');
	});
});

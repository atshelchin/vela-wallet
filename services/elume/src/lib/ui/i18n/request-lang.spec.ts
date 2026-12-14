/**
 * The server renders in the language its URL names, by the path's locale prefix alone: no
 * query, cookie or header decides it (`?lang=` is redirected first; see #lib/locale/url.ts).
 * `<html lang>` and `dir` follow it, with the registry's full tag.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { REGISTRY, type LocaleCode } from '#lib/locale/registry.ts';
import { requestLang, requestLocale, withHtmlLang } from './request-lang.ts';

const at = (path: string) => new URL(`https://elume.dev${path}`);

/**
 * One row marked `planned` for the length of a test. No locale is planned today; the refusal of a
 * locale the registry knows but does not serve still has to hold for the next one.
 */
function whilePlanned<T>(code: LocaleCode, run: () => T): T {
	const row = REGISTRY[code] as { status: string };
	const was = row.status;
	row.status = 'planned';
	try {
		return run();
	} finally {
		row.status = was;
	}
}

describe('the server render’s language', () => {
	it('is the path’s prefix: English at the root, Simplified Chinese under /zh-hans', () => {
		expect(requestLocale(at('/cases'))).toBe('en');
		expect(requestLocale(at('/zh-hans/cases'))).toBe('zh-CN');
		expect(requestLocale(at('/zh-hans'))).toBe('zh-CN');
		// The string tables' key for Simplified Chinese is still `zh`.
		expect(requestLang(at('/zh-hans/cases'))).toBe('zh');
		expect(requestLang(at('/cases'))).toBe('en');
	});
	it('nothing but the path decides it (a query names no language here)', () => {
		expect(requestLocale(at('/cases?lang=zh'))).toBe('en');
		expect(requestLocale(at('/zh-hans/cases?lang=en'))).toBe('zh-CN');
	});
	it('a planned locale’s prefix is never rendered in (it is redirected): English', () => {
		whilePlanned('tr', () => expect(requestLocale(at('/tr/cases'))).toBe('en'));
		whilePlanned('it', () => expect(requestLocale(at('/it'))).toBe('en'));
		// A prefix the registry does not have names no locale.
		expect(requestLocale(at('/pl/cases'))).toBe('en');
	});
	it('a preview locale’s prefix is rendered in, with its full tag', () => {
		expect(requestLocale(at('/tr/cases'))).toBe('tr');
		expect(requestLocale(at('/it'))).toBe('it');
		expect(withHtmlLang('<html lang="en">', 'tr')).toBe('<html lang="tr" dir="ltr">');
	});
	it('<html lang> in the first chunk is the registry’s full tag; app.html writes the tag it replaces', () => {
		const html = '<!doctype html>\n<html lang="en">\n\t<head>';
		expect(withHtmlLang(html, 'zh-CN')).toContain('<html lang="zh-Hans-CN" dir="ltr">');
		expect(withHtmlLang(html, 'en')).toBe(html);
		expect(fs.readFileSync('src/app.html', 'utf8')).toContain('<html lang="en">');
	});
});

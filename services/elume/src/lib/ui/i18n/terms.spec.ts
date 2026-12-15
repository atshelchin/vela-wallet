/**
 * One word for one thing, in the shell's own strings (tables and templates): the terms chosen
 * for the zh and en pages, and the words they replaced, which never come back.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { LOCALES } from './locales.ts';
import { REGISTRY } from '#lib/locale/registry.ts';
import { LAYER_WORDS } from '../result/headlines.ts';

/** Every interface source (tables, components), without tests and the core-generated files. */
function files(): { file: string; text: string }[] {
	const out: { file: string; text: string }[] = [];
	const walk = (dir: string) => {
		for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
			const full = path.join(dir, e.name);
			if (e.isDirectory()) {
				if (!['generated', 'msg', 'server', 'explain', 'vendor'].includes(e.name)) walk(full);
			} else if (/\.(svelte|ts)$/.test(e.name) && !/\.(spec|e2e)\.ts$/.test(e.name)) {
				out.push({ file: full, text: fs.readFileSync(full, 'utf8') });
			}
		}
	};
	['src/lib/ui', 'src/lib/brief', 'src/lib/components', 'src/routes'].forEach(walk);
	return out;
}

/** A file of a locale other than Simplified Chinese and English (`<key>.ts`, `<area>.<key>.ts`). */
const OTHER_KEYS = [...new Set(Object.values(REGISTRY).map((r) => r.key))].filter(
	(k) => k !== 'zh' && k !== 'en'
);
const otherLocale = (file: string) =>
	OTHER_KEYS.some((k) => file.endsWith(`/${k}.ts`) || file.endsWith(`.${k}.ts`));

const hits = (re: RegExp) =>
	files()
		.filter((f) => re.test(f.text))
		.map((f) => f.file);
/** The zh-CN rules: in every file but another locale's own. */
const zhHits = (re: RegExp) => hits(re).filter((f) => !otherLocale(f));

describe('terminology', () => {
	it('zh: the feature is “AI 解释”, its button “用大白话解释”; no third or fourth name', () => {
		expect(zhHits(/通俗解释|(?<!用)大白话解释/)).toEqual([]);
	});
	it('zh: 签名者 and 被授权方, never 签名方, 签名人 or 花费方', () => {
		expect(zhHits(/签名方|签名人|花费方/)).toEqual([]);
	});
	it('zh: “ ” for quoted words and control names, never 「 」 (zh-CN only: zh-TW, zh-HK, ja use 「 」)', () => {
		expect(hits(/「|」/).filter((f) => !f.endsWith('card.ts') && !otherLocale(f))).toEqual([]);
	});
	it('zh: one label per value (签名摘要（EIP-191）, 域哈希), and the list names /privacy uses', () => {
		expect(zhHits(/ERC-191 摘要|域分隔符|允许名单|屏蔽列表|屏蔽名单|封锁名单/)).toEqual([]);
	});
	it('en: “unlimited” on the card as in the steps; the brand is “Elume” in titles', () => {
		expect(hits(/unlimited: 'no limit'/)).toEqual([]);
		expect(hits(/ · elume['` ]/)).toEqual([]);
	});
	it('every locale’s titles say Elume, capitalised', () => {
		for (const l of LOCALES) {
			for (const t of [l.messages.inspect.metaTitle, l.messages.docs.metaTitle]) {
				expect(t).toContain('Elume');
				expect(t).not.toMatch(/\belume\b/);
			}
		}
	});
});

describe('the log’s summary', () => {
	it('counts every statement, without calling them all “原文”', () => {
		expect(LAYER_WORDS.zh.all(5)).toBe('全部 5 条');
		expect(LAYER_WORDS.zh.noDigest(2)).toBe('没有摘要 · 全部 2 条');
		expect(LAYER_WORDS.en.all(5)).toBe('All 5 statements');
		expect(LAYER_WORDS.en.all(1)).toBe('All 1 statement');
	});
});

describe('the error page', () => {
	it('has its words in every language, and a title that names Elume', () => {
		for (const l of LOCALES) {
			const e = l.messages.error;
			for (const s of [
				e.notFoundTitle,
				e.notFound,
				e.noCase,
				e.failedTitle,
				e.failed,
				e.inspect,
				e.cases
			])
				expect(s.length, l.code).toBeGreaterThan(2);
			// The brand after the page's title: ' · Elume', Japanese titles' own 「｜Elume」.
			expect(e.metaTitle(e.notFoundTitle)).toMatch(l.code === 'ja' ? /｜Elume$/ : / · Elume$/);
			expect(e.status(404)).toContain('404');
		}
		expect(LOCALES.find((l) => l.code === 'zh')!.messages.error.notFoundTitle).toMatch(/[一-鿿]/);
		expect(fs.existsSync('src/routes/+error.svelte')).toBe(true);
	});
});

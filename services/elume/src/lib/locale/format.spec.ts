/**
 * The formatting module, pinned per locale: all fifteen, whatever their status (formatting needs
 * no translation, so a planned locale is ready here). The ICU in the test runner is the ICU these
 * tables were written against; a change in it shows up here, not on a page.
 */
import { afterEach, describe, expect, it } from 'vitest';
import {
	aside,
	colon,
	formatAge,
	formatAmount,
	formatDateTime,
	formatDay,
	formatDuration,
	formatList,
	formatNumber,
	formatPercent,
	numberPattern,
	parseNumber,
	pluralOf,
	quote,
	spaceJoin
} from './format.ts';
import { LOCALE_CODES, REGISTRY, type LocaleCode } from './registry.ts';
import { setReaderZone } from './zone.ts';

const NB = ' ';
const NNB = ' ';
const AT = Date.UTC(2032, 11, 31, 8, 5);

interface Row {
	number: string;
	percent: string;
	amount: string;
	list: string;
	/** The instant, the reader in UTC (a first server render). */
	utc: string;
	/** The same instant, the reader in Shanghai. */
	shanghai: string;
	day: string;
	age: string;
	duration: string;
	quote: string;
}

const TABLE: Record<LocaleCode, Row> = {
	en: {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		list: 'USDC, Permit2, and ETH',
		utc: 'Dec 31, 2032, 08:05 UTC',
		shanghai: 'Dec 31, 2032, 16:05 UTC+8',
		day: 'Dec 31, 2032',
		age: '3 days ago',
		duration: '2 days',
		quote: '“Min return not reached”'
	},
	'zh-CN': {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		// Intl joins, then the house CJK–Latin spacing (msg/render.ts `spaced`).
		list: 'USDC、Permit2 和 ETH',
		utc: '2032年12月31日 08:05（UTC）',
		shanghai: '2032年12月31日 16:05（UTC+8）',
		day: '2032年12月31日',
		age: '3天前',
		duration: '2天',
		quote: '“Min return not reached”'
	},
	'zh-TW': {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		list: 'USDC、Permit2 和 ETH',
		utc: '2032年12月31日 08:05（UTC）',
		// Never a city or a country label: the offset.
		shanghai: '2032年12月31日 16:05（UTC+8）',
		day: '2032年12月31日',
		age: '3 天前',
		duration: '2 天',
		quote: '「Min return not reached」'
	},
	'zh-HK': {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		list: 'USDC、Permit2 及 ETH',
		utc: '2032年12月31日 08:05（UTC）',
		shanghai: '2032年12月31日 16:05（UTC+8）',
		day: '2032年12月31日',
		age: '3 日前',
		duration: '2 日',
		quote: '「Min return not reached」'
	},
	ja: {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		// No inserted space in Japanese.
		list: 'USDC、Permit2、ETH',
		utc: '2032年12月31日 08:05（UTC）',
		shanghai: '2032年12月31日 16:05（UTC+8）',
		day: '2032年12月31日',
		age: '3 日前',
		duration: '2 日',
		quote: '「Min return not reached」'
	},
	ko: {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		list: 'USDC, Permit2 및 ETH',
		// The numeric form of docs/locales/style/ko.md (「2026. 11. 22. 22:05」), with the offset.
		utc: '2032. 12. 31. 08:05 UTC',
		shanghai: '2032. 12. 31. 16:05 UTC+8',
		day: '2032. 12. 31.',
		age: '3일 전',
		duration: '2일',
		quote: '“Min return not reached”'
	},
	vi: {
		number: '1.234.567,5',
		percent: '24,6%',
		amount: `1.234,5678${NB}USDC`,
		list: 'USDC, Permit2 và ETH',
		// Day/month/year first (Intl vi puts the time first).
		utc: '31/12/2032, 08:05 UTC',
		shanghai: '31/12/2032, 16:05 UTC+8',
		day: '31/12/2032',
		age: '3 ngày trước',
		duration: '2 ngày',
		quote: '“Min return not reached”'
	},
	id: {
		number: '1.234.567,5',
		percent: '24,6%',
		amount: `1.234,5678${NB}USDC`,
		list: 'USDC, Permit2, dan ETH',
		utc: '31 Des 2032, 08.05 UTC',
		shanghai: '31 Des 2032, 16.05 UTC+8',
		day: '31 Des 2032',
		age: '3 hari yang lalu',
		duration: '2 hari',
		quote: '“Min return not reached”'
	},
	tr: {
		number: '1.234.567,5',
		percent: '%24,6',
		amount: `1.234,5678${NB}USDC`,
		list: 'USDC, Permit2 ve ETH',
		utc: '31 Ara 2032 08:05 UTC',
		shanghai: '31 Ara 2032 16:05 UTC+8',
		day: '31 Ara 2032',
		age: '3 gün önce',
		duration: '2 gün',
		quote: '“Min return not reached”'
	},
	'es-MX': {
		number: '1,234,567.5',
		percent: '24.6%',
		amount: `1,234.5678${NB}USDC`,
		list: 'USDC, Permit2 y ETH',
		utc: '31 dic 2032, 08:05 UTC',
		shanghai: '31 dic 2032, 16:05 UTC+8',
		day: '31 dic 2032',
		age: 'hace 3 días',
		duration: '2 días',
		quote: '“Min return not reached”'
	},
	'pt-BR': {
		number: '1.234.567,5',
		percent: '24,6%',
		amount: `1.234,5678${NB}USDC`,
		list: 'USDC, Permit2 e ETH',
		utc: '31 de dez. de 2032, 08:05 UTC',
		shanghai: '31 de dez. de 2032, 16:05 UTC+8',
		day: '31 de dez. de 2032',
		age: 'há 3 dias',
		duration: '2 dias',
		quote: '“Min return not reached”'
	},
	fr: {
		number: `1${NNB}234${NNB}567,5`,
		percent: `24,6${NB}%`,
		amount: `1${NNB}234,5678${NB}USDC`,
		list: 'USDC, Permit2 et ETH',
		utc: '31 déc. 2032, 08:05 UTC',
		shanghai: '31 déc. 2032, 16:05 UTC+8',
		day: '31 déc. 2032',
		age: 'il y a 3 jours',
		duration: `2${NB}jours`,
		quote: `«${NNB}Min return not reached${NNB}»`
	},
	de: {
		number: '1.234.567,5',
		percent: `24,6${NB}%`,
		amount: `1.234,5678${NB}USDC`,
		list: 'USDC, Permit2 und ETH',
		utc: '31. Dez. 2032, 08:05 UTC',
		shanghai: '31. Dez. 2032, 16:05 UTC+8',
		day: '31. Dez. 2032',
		age: 'vor 3 Tagen',
		duration: '2 Tage',
		quote: '„Min return not reached“'
	},
	ru: {
		number: `1${NB}234${NB}567,5`,
		percent: `24,6${NB}%`,
		amount: `1${NB}234,5678${NB}USDC`,
		list: 'USDC, Permit2 и ETH',
		utc: '31 дек. 2032 г., 08:05 UTC',
		shanghai: '31 дек. 2032 г., 16:05 UTC+8',
		day: '31 дек. 2032 г.',
		age: '3 дня назад',
		duration: '2 дня',
		quote: '«Min return not reached»'
	},
	it: {
		number: '1.234.567,5',
		percent: '24,6%',
		// Grouped from four digits (CLDR `it` alone would print "1234,5678").
		amount: `1.234,5678${NB}USDC`,
		list: 'USDC, Permit2 e ETH',
		utc: '31 dic 2032, 08:05 UTC',
		shanghai: '31 dic 2032, 16:05 UTC+8',
		day: '31 dic 2032',
		age: '3 giorni fa',
		duration: '2 giorni',
		quote: '“Min return not reached”'
	}
};

afterEach(() => setReaderZone('UTC'));

describe('every registry locale formats (table-driven)', () => {
	it('the table covers the registry', () => {
		expect(Object.keys(TABLE).sort()).toEqual([...LOCALE_CODES].sort());
	});
	for (const code of LOCALE_CODES) {
		const row = TABLE[code];
		it(`${code}: numbers, amounts, percentages, lists, quotes`, () => {
			expect(formatNumber(code, 1234567.5)).toBe(row.number);
			expect(formatPercent(code, 0.246)).toBe(row.percent);
			expect(formatAmount(code, '1234.5678', 'USDC')).toBe(row.amount);
			expect(formatList(code, ['USDC', 'Permit2', 'ETH'])).toBe(row.list);
			expect(quote(code, 'Min return not reached')).toBe(row.quote);
		});
		it(`${code}: dates and times in the reader’s zone, the offset stated`, () => {
			setReaderZone('UTC');
			expect(formatDateTime(code, AT)).toBe(row.utc);
			expect(formatDay(code, AT)).toBe(row.day);
			setReaderZone('Asia/Shanghai');
			expect(formatDateTime(code, AT)).toBe(row.shanghai);
			expect(formatDateTime(code, AT)).not.toMatch(/北京|台北|Beijing|AM|PM/);
		});
		it(`${code}: ages and durations with the locale’s plural`, () => {
			expect(formatAge(code, -3 * 86_400)).toBe(row.age);
			expect(formatDuration(code, 2 * 86_400)).toBe(row.duration);
		});
		it(`${code}: the registry’s number conventions are what Intl writes, and read back`, () => {
			const { decimal, group } = REGISTRY[code].numbers;
			expect(formatNumber(code, 1234567.5)).toBe(`1${group}234${group}567${decimal}5`);
			expect(parseNumber(code, formatNumber(code, 1234567.5))).toBe(1234567.5);
			expect(parseNumber(code, formatNumber(code, -0.125))).toBe(-0.125);
		});
	}
});

describe('the card’s own amount rules stay, in every locale’s digits', () => {
	it('cut, never rounded; "≈" before a shortened value; the symbol after a no-break space', () => {
		expect(formatAmount('en', '22662.70', 'USDT', 'card')).toBe(`22,662.7${NB}USDT`);
		expect(formatAmount('de', '22662.70', 'USDT', 'card')).toBe(`22.662,7${NB}USDT`);
		expect(formatAmount('en', '0.099999999999999999', 'ETH', 'readable')).toBe(
			`≈0.0999999${NB}ETH`
		);
		expect(formatAmount('fr', '0.099999999999999999', 'ETH', 'readable')).toBe(
			`≈0,0999999${NB}ETH`
		);
		expect(formatAmount('en', 'unlimited (the largest uint256)')).toBe(
			'unlimited (the largest uint256)'
		);
	});
});

describe('parseNumber reads a locale’s own numbers, and only those', () => {
	it('decimal-comma locales: "1.234,5" is 1234.5, never 1.234 and 5', () => {
		expect(parseNumber('de', '1.234,5')).toBe(1234.5);
		expect(parseNumber('pt-BR', '1.234.567,89')).toBe(1234567.89);
		expect(parseNumber('tr', '128,81')).toBe(128.81);
		expect(parseNumber('it', '1234,5')).toBe(1234.5);
		expect(parseNumber('id', '0,000975')).toBe(0.000975);
		expect(parseNumber('vi', '1.000')).toBe(1000);
	});
	it('space-grouped locales: NBSP, narrow NBSP or a plain space', () => {
		expect(parseNumber('fr', `1${NNB}000,5`)).toBe(1000.5);
		expect(parseNumber('fr', `1${NB}000,5`)).toBe(1000.5);
		expect(parseNumber('ru', '1 234 567,5')).toBe(1234567.5);
	});
	it('dot-decimal locales', () => {
		expect(parseNumber('en', '1,234.5')).toBe(1234.5);
		expect(parseNumber('zh-CN', '26,469,550')).toBe(26469550);
		expect(parseNumber('ja', '0.5')).toBe(0.5);
		expect(parseNumber('en', '−3')).toBe(-3);
	});
	it('another convention, or not one number: null (never a misread)', () => {
		expect(parseNumber('en', '1.234,5')).toBeNull();
		expect(parseNumber('de', '1,234.5')).toBeNull();
		expect(parseNumber('de', '1.23.4')).toBeNull();
		expect(parseNumber('en', '1,23')).toBeNull();
		expect(parseNumber('en', '12 USDC')).toBeNull();
		expect(parseNumber('fr', '')).toBeNull();
	});
	it('numberPattern finds them inside a sentence', () => {
		const found = (code: LocaleCode, text: string) =>
			[...text.matchAll(numberPattern(code))].map((m) => parseNumber(code, m[0]));
		expect(found('de', 'Sie erlauben 1.000,5 USDC und 2 ETH')).toEqual([1000.5, 2]);
		expect(found('fr', `Vous autorisez 1${NNB}000,5 USDC`)).toEqual([1000.5]);
		expect(found('en', 'You allow 1,000.5 USDC and 2 ETH')).toEqual([1000.5, 2]);
	});
});

describe('plural categories, label punctuation and the CJK–Latin spacing', () => {
	it('CLDR categories (what a template selects by)', () => {
		expect([0, 1, 2, 5, 21].map((n) => pluralOf('ru', n))).toEqual([
			'many',
			'one',
			'few',
			'many',
			'one'
		]);
		expect([0, 1, 2].map((n) => pluralOf('pt-BR', n))).toEqual(['one', 'one', 'other']);
		expect([0, 1, 2].map((n) => pluralOf('fr', n))).toEqual(['one', 'one', 'other']);
		expect([0, 1].map((n) => pluralOf('en', n))).toEqual(['other', 'one']);
		expect(pluralOf('ja', 1)).toBe('other');
	});
	it('a label’s colon and a parenthetical, the locale’s way', () => {
		expect(colon('en')).toBe(': ');
		expect(colon('zh-CN')).toBe('：');
		expect(colon('fr')).toBe(`${NB}: `);
		expect(aside('en', 'note')).toBe(' (note)');
		expect(aside('ja', '注')).toBe('（注）');
	});
	it('the spacing rule runs where the house style has it (zh-*), never in ja or ko', () => {
		expect(spaceJoin('zh-CN', ['约', '0.1 USDT', '的额度'])).toBe('约 0.1 USDT 的额度');
		expect(spaceJoin('zh-TW', ['約', '0.1 USDT'])).toBe('約 0.1 USDT');
		expect(spaceJoin('ja', ['約', '0.1 USDT'])).toBe('約0.1 USDT');
		expect(spaceJoin('ko', ['USDT', '를'])).toBe('USDT를');
		expect(spaceJoin('en', ['about ', '0.1 USDT'])).toBe('about 0.1 USDT');
	});
});

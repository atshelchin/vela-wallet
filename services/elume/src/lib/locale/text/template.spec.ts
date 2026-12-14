/**
 * The template language (`template.ts`), its typography pass (`typeset.ts`) and its lint
 * (`lint.ts`), feature by feature, and three hard grammars proving it can say what they need.
 *
 * The Russian, Turkish and Korean sentences here are test fixtures of the mechanism, written for
 * this spec: they are not product text and are not shipped (no locale table holds them).
 */
import { describe, expect, it } from 'vitest';
import { MISSING_FORM, parse, slotNames, type WordEntry } from './template.ts';
import { cite, list, own, pick, sayIn, word } from './say.ts';
import { REGISTRY, type LocaleCode } from '../registry.ts';
import { lintTemplate, pluralCategories } from './lint.ts';
import { msgText } from '#lib/ui/msg/render.ts';
import type { Msg } from '#lib/ui/msg/types.ts';

describe('parsing', () => {
	it('slots, a capital, a form, braces', () => {
		expect(parse('a {x} {y^} {z:gen} {{b}}')).toEqual([
			{ text: 'a ' },
			{ slot: 'x' },
			{ text: ' ' },
			{ slot: 'y', capital: true },
			{ text: ' ' },
			{ slot: 'z', form: 'gen' },
			{ text: ' {b}' }
		]);
	});
	it('a selector whose cases are templates, nested', () => {
		const [n] = parse('{who|signer:You allow {x}.|observer:{n|one:{n} call|other:{n} calls}}');
		expect(n).toEqual({
			slot: 'who',
			cases: [
				{ key: 'signer', body: [{ text: 'You allow ' }, { slot: 'x' }, { text: '.' }] },
				{
					key: 'observer',
					body: [
						{
							slot: 'n',
							cases: [
								{ key: 'one', body: [{ slot: 'n' }, { text: ' call' }] },
								{ key: 'other', body: [{ slot: 'n' }, { text: ' calls' }] }
							]
						}
					]
				}
			]
		});
	});
	it('the core’s unnamed forms read as one|other; exact values as keys', () => {
		expect(parse('{n|call|calls}')).toEqual([
			{
				slot: 'n',
				cases: [
					{ key: 'one', body: [{ text: 'call' }] },
					{ key: 'other', body: [{ text: 'calls' }] }
				]
			}
		]);
		const [z] = parse('{n|=0:none|one:one|other:many}');
		expect('cases' in z! && z.cases.map((c) => c.key)).toEqual(['=0', 'one', 'other']);
	});
	it('slot names: inside selectors too, context values left out', () => {
		expect(slotNames('{@who|signer:{a} and {b}|observer:{b}} {c:gen} {n|one:x|other:y}')).toEqual([
			'a',
			'b',
			'c',
			'n'
		]);
	});
});

describe('selectors', () => {
	it('a count by its CLDR category, an exact value first', () => {
		const t = '{n|=0:no points left|one:{n} point left|other:{n} points left}';
		expect(sayIn('en', t, { n: 0 })).toBe('no points left');
		expect(sayIn('en', t, { n: 1 })).toBe('1 point left');
		expect(sayIn('en', t, { n: 1234 })).toBe('1,234 points left');
	});
	it('French and Brazilian Portuguese: 0 and 1.5 are singular; millions are “many”', () => {
		const fr = '{n|one:{n} jour|many:{n} de jours|other:{n} jours}';
		expect(sayIn('fr', fr, { n: 0 })).toBe('0 jour');
		expect(sayIn('fr', fr, { n: 1.5 })).toBe('1,5 jour');
		expect(sayIn('fr', fr, { n: 1_000_000 })).toBe('1\u202f000\u202f000 de jours');
		expect(pluralCategories('pt-BR').sort()).toEqual(['many', 'one', 'other']);
		expect(pluralCategories('ru').sort()).toEqual(['few', 'many', 'one', 'other']);
	});
	it('a perspective, a flag, a word’s gender', () => {
		const t =
			'{who|signer:You allow {x} to spend {amount}.|observer:This transaction allows {x} to spend {amount}.}';
		expect(sayIn('en', t, { who: pick('signer'), x: 'Permit2', amount: '5 USDC' })).toBe(
			'You allow Permit2 to spend 5 USDC.'
		);
		expect(sayIn('en', t, { who: pick('observer'), x: 'Permit2', amount: '5 USDC' })).toBe(
			'This transaction allows Permit2 to spend 5 USDC.'
		);
		const f = '{unl|true:any amount|false:up to {amount}}';
		expect(sayIn('en', f, { unl: true })).toBe('any amount');
		expect(sayIn('en', f, { unl: false, amount: '5 USDC' })).toBe('up to 5 USDC');
		const g = '{w|m:ce {w}|f:cette {w}|other:{w}}';
		expect(sayIn('fr', g, { w: word({ base: 'transaction', gender: 'f' }) })).toBe(
			'cette transaction'
		);
		expect(sayIn('fr', g, { w: word({ base: 'contrat', gender: 'm' }) })).toBe('ce contrat');
		expect(sayIn('fr', g, { w: word('Permit2') })).toBe('Permit2');
	});
	it('no case fits and no `other`: nothing (the lint finds it before a reader does)', () => {
		expect(sayIn('en', '[{who|signer:you}]', { who: pick('observer') })).toBe('[]');
	});
});

describe('word forms', () => {
	const message: WordEntry = { base: 'сообщение', gender: 'n', forms: { gen: 'сообщения' } };
	it('a form from the locale’s table; an indeclinable word is its base form, on purpose', () => {
		expect(sayIn('ru', 'Текст {what:gen}', { what: word(message) })).toBe('Текст сообщения');
		expect(sayIn('ru', '{w:gen}', { w: word({ base: 'URI', indeclinable: true }) })).toBe('URI');
	});
	it('a missing form fails (strict in tests), never a silent base form', () => {
		MISSING_FORM.strict = true;
		try {
			expect(() => sayIn('ru', '{w:dat}', { w: word(message) })).toThrow(/no form "dat"/);
		} finally {
			MISSING_FORM.strict = false;
		}
		expect(lintTemplate('{w:dat}', 'ru', { words: { Message: message } })).toEqual([
			'{w:dat}: 1 words lack the form (Message…)'
		]);
	});
});

describe('capitals', () => {
	it('the locale’s case mapping, on the locale’s own words only', () => {
		expect(sayIn('tr', '{x^} gerekli.', { x: own('izin') })).toBe('İzin gerekli.');
		expect(sayIn('en', '{x^} is required.', { x: own('it') })).toBe('It is required.');
		// A cited value is never re-capitalised.
		expect(sayIn('tr', '{x^} sözleşmesi', { x: cite('iexec') })).toBe('iexec sözleşmesi');
	});
});

describe('lists', () => {
	const three = ['USDC', 'Permit2', 'ETH'];
	it('nouns joined by Intl.ListFormat, then the locale’s spacing', () => {
		const as = (code: LocaleCode) => sayIn(code, '{xs}', { xs: list(three, REGISTRY[code].intl) });
		expect(as('en')).toBe('USDC, Permit2, and ETH');
		expect(as('zh-CN')).toBe('USDC、Permit2 和 ETH');
		expect(as('ja')).toBe('USDC、Permit2、ETH');
		expect(as('ko')).toBe('USDC, Permit2 및 ETH');
		expect(as('tr')).toBe('USDC, Permit2 ve ETH');
		expect(as('fr')).toBe('USDC, Permit2 et ETH');
		expect(sayIn('es-MX', '{xs}', { xs: list(['USDC', 'Ithaca'], 'es-MX') })).toBe('USDC e Ithaca');
	});
	it('a core list of nouns (AndBare) through ListFormat; a list of clauses by its separator', () => {
		const ids = (n: number): Msg => ({
			id: { kind: 'WhatIsSignedUndetermined' },
			slots: [
				{
					name: 'fields',
					value: {
						kind: 'List',
						sep: { kind: 'AndBare' },
						items: ['chainId', 'verifyingContract', 'salt'].slice(0, n).map((ident) => ({
							kind: 'Nested',
							msg: {
								id: { kind: 'InCode' },
								slots: [{ name: 'ident', value: { kind: 'Ident', ident } }]
							}
						}))
					}
				}
			]
		});
		expect(msgText(ids(2), 'en', 'en')).toContain('chainId and verifyingContract');
		expect(msgText(ids(3), 'en', 'en')).toContain('chainId, verifyingContract, and salt');
		expect(msgText(ids(3), 'zh', 'zh-CN')).toContain('chainId、verifyingContract 和 salt');
	});
});

describe('typography, per locale (its registry row, never its language code)', () => {
	it('CJK–Latin spacing for zh-CN, zh-TW and zh-HK only; none for ja and ko', () => {
		const t = '允许{x}动用';
		expect(sayIn('zh-CN', t, { x: 'Permit2' })).toBe('允许 Permit2 动用');
		expect(sayIn('zh-TW', t, { x: 'Permit2' })).toBe('允许 Permit2 动用');
		expect(sayIn('zh-HK', t, { x: 'Permit2' })).toBe('允许 Permit2 动用');
		expect(sayIn('ja', '{x}に許可', { x: 'Permit2' })).toBe('Permit2に許可');
		expect(sayIn('ko', '{x} 컨트랙트가', { x: 'Permit2' })).toBe('Permit2 컨트랙트가');
	});
	it('French: the no-break spaces before : ; ! ? are the pass’s, whatever the template wrote', () => {
		expect(sayIn('fr', 'Attention: le contrat {x}; vraiment?', { x: 'Permit2' })).toBe(
			'Attention\u00a0: le contrat Permit2\u202f; vraiment\u202f?'
		);
		expect(sayIn('fr', 'Attention : {x} !', { x: 'Permit2' })).toBe(
			'Attention\u00a0: Permit2\u202f!'
		);
		// "12:30" and a URL's colon are not a French colon.
		expect(sayIn('fr', 'à 12:30', {})).toBe('à 12:30');
		expect(lintTemplate('Attention : {x} ?', 'fr')).toEqual([
			'hand-spaced : ?: the typography pass spaces them'
		]);
	});
	it('a third party’s words in the locale’s quotation marks', () => {
		const q = { parts: [{ kind: 'quote' as const, text: 'Min return not reached', by: 'node' }] };
		expect(sayIn('en', 'It said {q}.', { q })).toBe('It said “Min return not reached”.');
		expect(sayIn('ja', '{q}と返した', { q })).toBe('「Min return not reached」と返した');
		expect(sayIn('de', 'Er sagte {q}.', { q })).toBe('Er sagte „Min return not reached“.');
		expect(sayIn('fr', 'Il dit {q}.', { q })).toBe('Il dit «\u202fMin return not reached\u202f».');
		expect(sayIn('ru', 'Он ответил {q}.', { q })).toBe('Он ответил «Min return not reached».');
	});
	it('an amount: number and symbol joined by a no-break space', () => {
		const m: Msg = {
			id: { kind: 'MovesFrom' },
			slots: [
				{
					name: 'amount',
					value: { kind: 'Amount', raw: '128810000', decimals: 6, symbol: 'USDT' }
				},
				{
					name: 'token',
					value: { kind: 'Address', address: '0xdAC17F958D2ee523a2206206994597C13D831ec7' }
				},
				{
					name: 'from',
					value: { kind: 'Address', address: '0x8c7900000000000000000000000000000000b9A9' }
				},
				{
					name: 'to',
					value: { kind: 'Address', address: '0x9Eb5F8e83359Bb5013f3D8eee60bDCe5654e8881' }
				}
			]
		};
		expect(msgText(m, 'en', 'en')).toContain('128.81\u00a0USDT');
	});
});

describe('the citation lint', () => {
	it('a suffix or particle on a cited slot, an elided article before one', () => {
		expect(lintTemplate("{x}'ye izin veriyorsunuz", 'tr')).toHaveLength(1);
		expect(lintTemplate('{x}yi gönderiyorsunuz', 'tr')).toHaveLength(1);
		expect(lintTemplate('{x}를 보내요', 'ko')).toHaveLength(1);
		expect(lintTemplate('{x} 를 보내요', 'ko')).toHaveLength(1);
		expect(lintTemplate('{x}로 보내요', 'ko')).toHaveLength(1);
		expect(lintTemplate("l'{x}", 'fr')).toHaveLength(1);
		expect(lintTemplate("dell'{x}", 'it')).toHaveLength(1);
		expect(lintTemplate('{x}-у', 'ru')).toHaveLength(1);
		// Invariant particles and head nouns are fine; so is a word asked for in a form.
		expect(lintTemplate('{x}에 위임된 코드', 'ko')).toEqual([]);
		expect(lintTemplate('{x}의 권한', 'ko')).toEqual([]);
		expect(lintTemplate('{x} sözleşmesine', 'tr')).toEqual([]);
		expect(lintTemplate('Текст {what:gen}', 'ru')).toEqual([]);
		expect(lintTemplate('{x}に許可', 'ja')).toEqual([]);
	});
	it('plural coverage per locale, case coverage against the English template', () => {
		expect(lintTemplate('{n|one:x|other:y}', 'ru')).toEqual([
			'{n|…} lacks the plural categories few, many'
		]);
		expect(lintTemplate('{n|other:个}', 'zh-CN')).toEqual([]);
		const en = '{who|signer:You sign|observer:The sender signed}';
		expect(lintTemplate('{who|signer:Вы подписываете}', 'ru', { reference: en })).toEqual([
			'{who|…} lacks the cases observer'
		]);
		expect(lintTemplate('{who|other:Подписано}', 'ru', { reference: en })).toEqual([]);
	});
	it('a date takes the language’s own article: the slots that hold a moment are exempt', () => {
		const timeSlots = ['time'];
		expect(lintTemplate('hasta el {time}', 'es-MX', { timeSlots })).toEqual([]);
		expect(lintTemplate('jusqu’au {time}', 'fr', { timeSlots })).toEqual([]);
		expect(lintTemplate('bis zum {time}', 'de', { timeSlots })).toEqual([]);
		// Any other slot is still held to the rule, a date-shaped name or not.
		expect(lintTemplate('hasta el {x}', 'es-MX', { timeSlots })).toHaveLength(1);
		expect(lintTemplate('hasta el {time}', 'es-MX')).toHaveLength(1);
		// A nested time is a date inside its own selector's cases, except "never".
		expect(
			lintTemplate(
				'{until|TimeNeverLargest:sin vencimiento ({until})|other:hasta el {until}}',
				'es-MX'
			)
		).toEqual([]);
		expect(
			lintTemplate('{until|TimeNeverLargest:hasta el {until}|other:hasta el {until}}', 'es-MX')
		).toHaveLength(1);
		expect(lintTemplate('hasta el {until}', 'es-MX')).toHaveLength(1);
	});
});

/**
 * Three hard grammars (grammar.md §1–§4): each fixture is a template a writer of that language
 * could write, rendered through the same renderer and pass as the shipped tables, and linted.
 */
describe('hard grammars: fixtures of the mechanism (not product text)', () => {
	it('Russian: one / few / many after a count, a genitive word form, a gender selector', () => {
		const calls =
			'Кошелёк должен выполнить {n|one:все {n} вызов|few:все {n} вызова|many:все {n} вызовов|other:все {n} вызова} вместе.';
		const said = (n: number) => sayIn('ru', calls, { n });
		expect(said(1)).toBe('Кошелёк должен выполнить все 1 вызов вместе.');
		expect(said(2)).toBe('Кошелёк должен выполнить все 2 вызова вместе.');
		expect(said(5)).toBe('Кошелёк должен выполнить все 5 вызовов вместе.');
		expect(said(11)).toBe('Кошелёк должен выполнить все 11 вызовов вместе.');
		expect(said(21)).toBe('Кошелёк должен выполнить все 21 вызов вместе.');
		expect(said(22)).toBe('Кошелёк должен выполнить все 22 вызова вместе.');
		expect(said(1000)).toBe('Кошелёк должен выполнить все 1\u00a0000 вызовов вместе.');
		expect(lintTemplate(calls, 'ru')).toEqual([]);
		const words: Record<string, WordEntry> = {
			Message: { base: 'сообщение', gender: 'n', forms: { gen: 'сообщения' } },
			Call: { base: 'вызов', gender: 'm', forms: { gen: 'вызова' } },
			Signature: { base: 'подпись', gender: 'f', forms: { gen: 'подписи' } }
		};
		const unread =
			'Текст {what:gen} не проверен: {what|m:этот {what}|f:эта {what}|n:это {what}} не прочитан{what|f:а|n:о|other:}.';
		expect(sayIn('ru', unread, { what: word(words.Message) })).toBe(
			'Текст сообщения не проверен: это сообщение не прочитано.'
		);
		expect(sayIn('ru', unread, { what: word(words.Call) })).toBe(
			'Текст вызова не проверен: этот вызов не прочитан.'
		);
		expect(sayIn('ru', unread, { what: word(words.Signature) })).toBe(
			'Текст подписи не проверен: эта подпись не прочитана.'
		);
		expect(lintTemplate(unread, 'ru', { words })).toEqual([]);
	});

	it('Turkish: the cited value stays out of suffix position; a head noun takes the case', () => {
		const allow =
			'{spender} sözleşmesine, {owner} adresindeki {amount} tutarına kadar harcama izni veriyorsunuz.';
		expect(
			sayIn('tr', allow, {
				spender: 'Permit2',
				owner: '0x8c79…b9A9',
				amount: '128,81\u00a0USDT'
			})
		).toBe(
			'Permit2 sözleşmesine, 0x8c79…b9A9 adresindeki 128,81\u00a0USDT tutarına kadar harcama izni veriyorsunuz.'
		);
		expect(lintTemplate(allow, 'tr')).toEqual([]);
		// The same sentence with the suffix on the value is what the lint stops.
		expect(lintTemplate("{spender}'ye {amount} harcama izni veriyorsunuz.", 'tr')).toEqual([
			"{spender} is followed by “'ye ”: a suffix on a cited value"
		]);
		const calls = '{n} çağrının hepsi birlikte çalışır.';
		expect(sayIn('tr', calls, { n: 3 })).toBe('3 çağrının hepsi birlikte çalışır.');
		expect(lintTemplate("{n}'ü birlikte çalışır.", 'tr')).toHaveLength(1);
	});

	it('Korean: no particle after a slot; a noun carries it; no space is inserted', () => {
		const allow =
			'{spender} 컨트랙트가 {token} 토큰을 최대 {amount}까지 옮길 수 있도록 허용해요. 호출 {n}건이 함께 실행돼요.';
		expect(
			sayIn('ko', allow, { spender: 'Permit2', token: 'USDT', amount: '128.81\u00a0USDT', n: 3 })
		).toBe(
			'Permit2 컨트랙트가 USDT 토큰을 최대 128.81\u00a0USDT까지 옮길 수 있도록 허용해요. 호출 3건이 함께 실행돼요.'
		);
		expect(lintTemplate(allow, 'ko')).toEqual([]);
		expect(lintTemplate('{spender}가 {token}을 옮길 수 있어요.', 'ko')).toEqual([
			'{spender} is followed by “가 ”: a suffix on a cited value',
			'{token} is followed by “을 옮길 수”: a suffix on a cited value'
		]);
	});
});

// The AI path's language tables and number reading: every served language has its tables
// (a missing one is a compile error, checked here at run time too), and numbers are read the
// locale's way: decimal-comma locales (de, pt-BR, ru) included, though none has sentences yet.
import { describe, expect, it } from 'vitest';
import { EXPLAIN_LOCALES } from './locales.ts';
import { PLAIN_GOLD } from './plain-gold.ts';
import { PLAIN_GLOSSARY } from './plain-glossary.ts';
import { PLAIN_LIMITS } from './plain-facts.ts';
import {
	byLang,
	CANONICAL,
	foreignInLocale,
	EXPLAIN_KEYS,
	lengthInLocale,
	lengthOf,
	numbersIn,
	unitOfLocale
} from './lang.ts';
import { amountsIn } from './amounts.ts';
import { AI_TABLE_KEYS, LOCALE_CODES } from '#lib/locale/registry.ts';

describe('the AI sentence’s per-language tables', () => {
	it('cover every served language, with no fallback', () => {
		expect(EXPLAIN_KEYS).toContain(CANONICAL);
		// Every language with tables: those shown, and those written before shown (registry `aiTables`).
		for (const tag of AI_TABLE_KEYS) {
			expect(EXPLAIN_LOCALES[tag], tag).toBeTruthy();
			expect(PLAIN_LIMITS[tag].max, tag).toBeGreaterThan(0);
			for (const g of PLAIN_GOLD) {
				expect(g[tag], `${g.shape} ${tag}`).toBeTruthy();
				expect(g.observer[tag], `${g.shape} observer ${tag}`).toBeTruthy();
			}
			for (const g of PLAIN_GLOSSARY)
				expect(g.forms[tag].length, `${g.key} ${tag}`).toBeGreaterThan(0);
		}
		expect(byLang('zh', { en: 1, zh: 2, 'zh-TW': 3 })).toBe(2);
		expect(byLang('zh-TW', { en: 1, zh: 2, 'zh-TW': 3 })).toBe(3);
	});
});

describe('numbersIn: numbers read the locale’s way', () => {
	const values = (text: string, code: Parameters<typeof numbersIn>[1]) =>
		numbersIn(text, code).map((n) => n.value);
	it('en and zh: "1,234.5"', () => {
		expect(values('You send 1,234.5 USDC and 0.0670312 ETH.', 'en')).toEqual([
			'1234.5',
			'0.0670312'
		]);
		expect(values('你把 5,009.01 USDT 转给 0xEdb3…a7B5。', 'zh-CN')).toEqual(['5009.01']);
	});
	it('de: "1.234,5"', () => {
		expect(values('Du sendest 1.234,5 USDC und 0,0670312 ETH.', 'de')).toEqual([
			'1234.5',
			'0.0670312'
		]);
		// "1,234.5" is not a German number: never misread as 1.2345.
		expect(values('1,234.5', 'de')).not.toContain('1.2345');
	});
	it('pt-BR: "1.234,5"', () => {
		expect(values('Você envia 22.662,7 USDT.', 'pt-BR')).toEqual(['22662.7']);
	});
	it('ru: "1 234,5" (a no-break space groups)', () => {
		expect(values('Вы отправляете 1 234,5 USDC.', 'ru')).toEqual(['1234.5']);
		expect(values('Вы отправляете 5 000 USDC.', 'ru')).toEqual(['5000']);
	});
	it('a number glued to an address or a word is not one', () => {
		expect(values('0xEdb3…a7B5 v2 #3491', 'en')).toEqual([]);
	});
});

describe('numbersIn: the shapes of the locales planned (no sentences in them yet)', () => {
	const values = (text: string, code: Parameters<typeof numbersIn>[1]) =>
		numbersIn(text, code).map((n) => n.value);
	it('pt-BR, de, it, id, tr, vi: a dot groups, a comma is the decimal mark', () => {
		expect(values('Você envia 1.234,56 USDC e recebe 0,5 ETH.', 'pt-BR')).toEqual([
			'1234.56',
			'0.5'
		]);
		expect(values('Sie senden 12.345.678,9 USDT.', 'de')).toEqual(['12345678.9']);
		expect(values('1.234,5 USDC gönderiyorsunuz.', 'tr')).toEqual(['1234.5']);
		expect(values('Bạn gửi 2.500,75 USDT.', 'vi')).toEqual(['2500.75']);
		// Grouping is optional; a lone comma is the decimal mark, never a thousands separator.
		expect(values('5000,25 USDC', 'de')).toEqual(['5000.25']);
		expect(values('1,234 USDC', 'de')).toEqual(['1.234']);
	});
	it('fr: a narrow no-break space groups (or a no-break space, or a space)', () => {
		expect(values('Vous envoyez 1\u202f234,5 USDC.', 'fr')).toEqual(['1234.5']);
		expect(values('Vous envoyez 1\u00a0234\u00a0567,25 USDC.', 'fr')).toEqual(['1234567.25']);
		expect(values('Vous envoyez 1 234,5 USDC.', 'fr')).toEqual(['1234.5']);
	});
	it('ru: a no-break space groups, a comma is the decimal mark', () => {
		expect(values('Вы отправляете 12\u00a0345,678 USDC.', 'ru')).toEqual(['12345.678']);
	});
	it("a sentence-ending mark is the sentence's, not a decimal", () => {
		expect(values('Sie senden 5 USDC.', 'de')).toEqual(['5']);
		expect(values('Você envia 5, depois 6.', 'pt-BR')).toEqual(['5', '6']);
	});
	it('CJK myriads: 万 / 萬 / 亿 / 億 and Korean 만 / 억, exactly', () => {
		expect(values('你转出 1.5万 USDT。', 'zh-CN')).toEqual(['15000']);
		expect(values('你转出 2 亿 USDT。', 'zh-CN')).toEqual(['200000000']);
		expect(values('你轉出 3萬 USDT。', 'zh-TW')).toEqual(['30000']);
		expect(values('1.25億 USDTを送ります。', 'ja')).toEqual(['125000000']);
		expect(values('2만 USDT를 보냅니다.', 'ko')).toEqual(['20000']);
		// Not in a Latin locale: "5万" there is no number of its own.
		expect(values('5万', 'de')).toEqual(['5']);
	});
	it('amountsIn reads a line in its locale: "1.234,5 USDC" is 1234.5 USDC in de, never 1.2345', () => {
		const de = amountsIn('Sie senden 1.234,5 USDC an 0x1234…5678.', '', 'de');
		expect(de.map((a) => [a.value, a.unit])).toEqual([['1234.5', 'USDC']]);
		const en = amountsIn('You send 1,234.5 USDC.');
		expect(en.map((a) => [a.value, a.unit])).toEqual([['1234.5', 'USDC']]);
		// English digits on a German line are no German amount (fail closed: not read as 1.234).
		expect(amountsIn('Sie senden 1,234.5 USDC.', '', 'de').map((a) => a.value)).not.toContain(
			'1.234'
		);
	});
});

describe("lengthOf: a sentence measured with Intl.Segmenter, in its language's unit", () => {
	it('words where words are spaced; an address, a number or a symbol counts one', () => {
		expect(
			lengthOf('You send ≈0.0670312 ETH to 0xEdb32E…1Da7B5, once the Safe’s owners sign.', 'en')
		).toBe(11);
		expect(lengthOf('Uniswap’s off-chain EIP-7702 order (v2) — at 13:23 UTC.', 'en')).toBe(8);
	});
	it('characters where words are not spaced: each Han character, plus each word among them', () => {
		expect(lengthOf('你把 0.067 ETH 转给 0xEdb3…a7B5。', 'zh')).toBe(7);
		expect(lengthOf('你用 5,000 USDC 换 USDT。', 'zh')).toBe(6);
	});
	it('every registry locale has its unit: characters for zh, ja, ko; words for the rest', () => {
		const chars = LOCALE_CODES.filter((c) => unitOfLocale(c) === 'characters');
		expect(chars.sort()).toEqual(['ja', 'ko', 'zh-CN', 'zh-HK', 'zh-TW']);
		expect(lengthInLocale('0,5 ETH an 0x1234…5678 senden.', 'de')).toBe(5);
		expect(lengthInLocale('Вы отправляете 1\u00a0234,5 USDC.', 'ru')).toBe(4);
		expect(lengthInLocale('0.5 ETH を送ります。', 'ja')).toBe(7);
		// Korean by syllable, its spaces not counted.
		expect(lengthInLocale('0.5 ETH를 보냅니다.', 'ko')).toBe(7);
	});
});

describe('foreignIn: the language gate', () => {
	it('by script where the scripts differ', () => {
		expect(foreignInLocale('You approve Permit2 for 授权 USDT.', 'en')?.found).toBe('授权');
		expect(foreignInLocale('You send 0.5 ETH to 0xEdb3…a7B5.', 'en')).toBeNull();
		// Quoted text and code are not prose.
		expect(foreignInLocale('The run fails with "余额不足" in `transfer`.', 'en')).toBeNull();
		expect(foreignInLocale('你把 0.5 ETH 转给 Uniswap 的 Universal Router。', 'zh-CN')).toBeNull();
		expect(foreignInLocale('你把 0.5 ETH 转给 0xEdb3…a7B5합니다。', 'zh-CN')?.why).toMatch(
			/script/
		);
		expect(foreignInLocale('0.5 ETH를 보냅니다.', 'ko')).toBeNull();
		expect(foreignInLocale('0.5 ETH を送ります。', 'ja')).toBeNull();
		// Han with no kana is Chinese, not Japanese.
		expect(foreignInLocale('你把 0.5 ETH 转给对方。', 'ja')?.why).toMatch(/no kana/);
	});
	it('by character set where one script has two standards (zh-CN Simplified, zh-TW / zh-HK Traditional)', () => {
		expect(foreignInLocale('你把 0.5 ETH 轉給這個地址。', 'zh-CN')?.why).toMatch(/Traditional/);
		expect(foreignInLocale('你把 0.5 ETH 轉給這個地址。', 'zh-TW')).toBeNull();
		expect(foreignInLocale('你把 0.5 ETH 转给这个地址。', 'zh-HK')?.why).toMatch(/Simplified/);
	});
	it('zh-TW: one Simplified character in a Traditional sentence is refused', () => {
		const tw = (t: string) => foreignInLocale(t, 'zh-TW');
		const f = tw('你授權 Permit2 動用你的 USDT，额度無上限。');
		expect(f?.found).toBe('额');
		expect(f?.why).toMatch(/a Simplified character/);
		// The common Simplified characters of signing and money, each on its own.
		for (const c of '签约权额账户转换链币钱网络数据码调发时为这们会说对过还个么无于开关门问间见长东车书买卖图团国产业认证项预设软验检续务实现应该让给从进运动单双两达并将与当后里没备处断级构确销览审协议记录获节状态拟败滚费杂复余种储读写语显订阅价质视频线规讯诈骗险风')
			expect(tw(`你把 0.5 ETH 轉${c}給對方。`)?.why, c).toMatch(/Simplified/);
		// Characters both standards share are not Simplified (准許, 文件, 查核, 撤銷, 授權).
		expect(tw('簽署前請查核文件，准許之後才會撤銷授權。')).toBeNull();
	});
	it('zh-TW: a mainland term written in Traditional characters is refused, with the Taiwan word', () => {
		const tw = (t: string) => foreignInLocale(t, 'zh-TW');
		const cases: [string, string, RegExp][] = [
			['你正在調用 Uniswap 的合約。', '調用', /呼叫/],
			['這筆 USDT 會從你的賬戶轉出。', '賬', /帳/],
			['你在以太坊網絡上簽署這筆交易。', '網絡', /網路/],
			['你正在簽署一段信息。', '信息', /訊息/],
			['這個合約的默認額度無上限。', '默認', /預設/],
			['依當前鏈上狀態模擬，這筆交易會失敗。', '當前', /目前/],
			['按目前鏈上狀態模擬，你會收到 0.5 ETH。', '按', /依/],
			['你把 0.5 ETH 轉給 0xEdb3…a7B5，通過 Uniswap 的路由合約。', '通過', /透過/],
			['用戶授權 Permit2 動用 USDT。', '用戶', /使用者/],
			['交易哈希寫在收據上。', '哈希', /雜湊/],
			['模擬運行之後，你的餘額沒有變化。', '運行', /執行/],
			['這個合約支持 Permit 簽名。', '支持', /支援/],
			['你正在創建一個合約。', '創建', /建立/],
			['你授權這個智慧合約動用你的 USDT。', '智慧合約', /智能合約/],
			['簽署之後，直到你收回授權前都有效。', '收回', /撤銷授權/],
			['您授權 Permit2 動用您的 USDT。', '您', /你/]
		];
		for (const [text, found, instead] of cases) {
			const f = tw(text);
			expect(f?.found, text).toBe(found);
			expect(f?.why, text).toMatch(/^not 繁體中文（台灣） wording: (?:Taiwan|Elume) writes/);
			expect(f?.why, text).toMatch(instead);
		}
	});
	it('zh-TW: natural Taiwan sentences pass; quoted text and the Taiwan senses of shared words are not refused', () => {
		const tw = (t: string) => foreignInLocale(t, 'zh-TW');
		for (const t of [
			'你授權 Permit2 動用你的 USDT，額度無上限；簽署後會一直有效，直到你撤銷授權。',
			'依目前鏈上狀態模擬，這筆交易會失敗，全部不會生效：「Min return not reached」。',
			'你把 0.5 ETH 轉給 0xEdb3…a7B5，透過 Uniswap 的路由合約。',
			'你正在呼叫 Disperse 的 disperseToken：0.3 給 0xd8dA…6045，0.2 給 0xde0B…7BAe。',
			'你簽名同意 Safe 0xC67a…50AA 向 3 個地址轉出共 0.0002 ETH，Safe 執行後才會生效。',
			// 通過 as "pass", 錯誤代碼, 用戶端, a bundle (打包的使用者操作): Taiwan usage.
			'簽名核對通過之後，用戶端會送出打包的使用者操作，錯誤代碼會寫在收據上。',
			// A revert reason quoted as the contract wrote it.
			'模擬失敗，全部不會生效：「調用失敗：當前餘額不足」。'
		])
			expect(tw(t), t).toBeNull();
	});
	it('zh-TW gate leaves the other Chinese pages as they were', () => {
		// zh (Simplified) keeps its own words: 调用, 当前, 网络, 按 are zh-CN usage.
		expect(foreignInLocale('按当前链上状态模拟，调用会失败，网络费由你支付。', 'zh-CN')).toBeNull();
		expect(foreignInLocale('你正在調用合約。', 'zh-CN')?.why).toMatch(/Traditional/);
		// zh-HK has no list yet: 網絡 and 軟件 are Hong Kong words.
		expect(foreignInLocale('你在以太坊網絡上用錢包軟件簽署。', 'zh-HK')).toBeNull();
	});
	it('every zh-TW sentence Elume itself writes passes the gate and states no verdict', async () => {
		const { verdictIn } = await import('./validate.ts');
		const own = [
			...PLAIN_GOLD.flatMap((g) => [g['zh-TW'], g.observer['zh-TW']]),
			...PLAIN_GLOSSARY.map((g) => g.gloss['zh-TW']),
			...Object.values(EXPLAIN_LOCALES['zh-TW'].patterns).flat(),
			...EXPLAIN_LOCALES['zh-TW'].example.lines.map((l) => l.text)
		];
		for (const t of own) {
			expect(foreignInLocale(t, 'zh-TW'), t).toBeNull();
			// ("Safe" is the wallet's name where the cited items name it.)
			expect(verdictIn(t, 'Safe'), t).toBeNull();
		}
	});
	it("by the language's own function words where the script is shared (Latin)", () => {
		expect(
			foreignInLocale('Você envia 0,5 ETH para o endereço, e não pode desfazer.', 'en')?.why
		).toMatch(/pt/);
		expect(
			foreignInLocale('Sie senden 0,5 ETH an die Adresse, und das ist nicht rückgängig.', 'en')?.why
		).toMatch(/de/);
		expect(foreignInLocale('You send 0.5 ETH to the Safe, and it may move them.', 'en')).toBeNull();
		expect(
			foreignInLocale('Vous envoyez 0,5 ETH avec votre compte pour une adresse.', 'fr')
		).toBeNull();
		expect(
			foreignInLocale('You send 0.5 ETH to the address with your account.', 'fr')?.why
		).toMatch(/en/);
		// English prose on a Chinese page (names and symbols are fine).
		expect(
			foreignInLocale('你签名：you approve the router to move your USDT.', 'zh-CN')?.why
		).toMatch(/en/);
	});
});

describe('a bound is an exact figure, never "≈"', () => {
	it('the card’s exact figure, grouped, never rounded (round 11, F18: "22,662.8" for 22,662.707394)', async () => {
		const { bound } = await import('./plain-facts.ts');
		expect(bound('5009.013824', 'down')).toBe('5,009.013824');
		expect(bound('22662.71234', 'up')).toBe('22,662.71234');
		expect(bound('5000', 'down')).toBe('5,000');
	});
});

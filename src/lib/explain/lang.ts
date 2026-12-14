/**
 * Per-language values for the AI sentence and its checks, keyed by the languages the AI sentence
 * is written in (the registry's `ExplainKey`: the served locales with `explains`): a table that
 * lacks one is a compile error, so a language never silently falls back to English. A served
 * locale outside them (a `preview` without AI text) has no AI block and no API explanation; it
 * is in no table here. Every two-way `tag === 'zh' ? … : …` of the AI path is a
 * `byLang(tag, { en, zh })` table.
 */
import { numberPattern, parseNumber } from '#lib/locale/numbers.ts';
import {
	DEFAULT_LOCALE,
	EXPLAIN_KEYS,
	REGISTRY,
	explains,
	localeOfKey,
	type ExplainKey,
	type LocaleCode,
	type Script
} from '#lib/locale/registry.ts';

export type { ExplainKey };
export { EXPLAIN_KEYS, explains };

/** The value for `tag` from a table keyed by every language the AI sentence is written in. */
export const byLang = <T>(tag: ExplainKey, table: Record<ExplainKey, T>): T => table[tag];

/**
 * The language the claims and checks are written in: every other language is a rendering of
 * it (checked line by line). Comparing with it is not a fallback: it asks "is this the source?".
 */
export const CANONICAL = 'en' satisfies ExplainKey;

/** The registry locale a served language is (its numbers, quotes, colon). */
export const localeOfLang = (tag: ExplainKey): LocaleCode => localeOfKey(tag) ?? DEFAULT_LOCALE;

/**
 * The numbers written in `text` the locale's way ("1,234.5" en; "1.234,5" de; "1 234,5" ru;
 * "1.234,5" pt-BR), each as a plain decimal ("1234.5", digits kept exactly) with where it is.
 * A number glued to a word or an address (0x12…, "v2", "#3491") is not one.
 */
export function numbersIn(
	text: string,
	code: LocaleCode
): { value: string; index: number; raw: string }[] {
	const { decimal, group } = REGISTRY[code].numbers;
	const out: { value: string; index: number; raw: string }[] = [];
	for (const m of text.matchAll(numberPattern(code))) {
		const raw = m[0].replace(/^[+\-−]/, '');
		const index = (m.index ?? 0) + (m[0].length - raw.length);
		const before = text[index - 1] ?? '';
		const after = text[index + raw.length] ?? '';
		if (/[0-9A-Za-z_…#x]/.test(before) || /[0-9A-Za-z_…]/.test(after)) continue;
		// A trailing mark is the sentence's (en "5.", de "5,"), not a decimal.
		if (parseNumber(code, raw) === null) continue;
		const plain = raw
			.split(group === '\u00a0' || group === '\u202f' ? /[\u00a0\u202f ]/ : group)
			.join('')
			.replace(decimal, '.');
		// A CJK myriad after it ("1.5万", "3億", "2만"): the number it makes, exactly.
		const myriad = MYRIADS.has(REGISTRY[code].script)
			? /^\s?([万萬亿億만억])/.exec(text.slice(index + raw.length))
			: null;
		if (myriad) {
			out.push({
				value: shifted(plain, MYRIAD[myriad[1]]),
				index,
				raw: text.slice(index, index + raw.length + myriad[0].length)
			});
			continue;
		}
		out.push({ value: plain, index, raw });
	}
	return out;
}

/** Scripts whose numbers may be said in myriads (万 10⁴, 亿/億 10⁸; Korean 만, 억). */
const MYRIADS = new Set<Script>(['Hans', 'Hant', 'Jpan', 'Kore']);
const MYRIAD: Record<string, number> = { 万: 4, 萬: 4, 만: 4, 亿: 8, 億: 8, 억: 8 };

/** A plain decimal times 10^`places`, exactly ("1.5", 4 → "15000"). */
function shifted(value: string, places: number): string {
	const [int, frac = ''] = value.split('.');
	const digits = `${int}${frac.padEnd(places, '0')}`;
	const point = int.length + places;
	const whole = digits.slice(0, point).replace(/^0+(?=\d)/, '');
	const rest = digits.slice(point).replace(/0+$/, '');
	return rest ? `${whole}.${rest}` : whole;
}

/** A served language from untyped input (an explanation's `locale`), or null: never a guess. */
export const asLang = (x: unknown): ExplainKey | null =>
	typeof x === 'string' && (EXPLAIN_KEYS as readonly string[]).includes(x)
		? (x as ExplainKey)
		: null;

/** The script a served language is written in (the registry's row). */
export const scriptOf = (tag: ExplainKey): Script => REGISTRY[localeOfLang(tag)].script;

/** Scripts written without spaces between words: a sentence is measured in characters. */
const UNSPACED = new Set<Script>(['Hans', 'Hant', 'Jpan', 'Kore']);

/**
 * How a sentence's length is counted in a language: words where words are spaced (Latin,
 * Cyrillic), characters where they are not (Chinese, Japanese; Korean by syllable, its spaces
 * not counted), with each Latin word, number or address among them one unit.
 */
export const lengthUnit = (tag: ExplainKey): 'words' | 'characters' =>
	unitOfLocale(localeOfLang(tag));
/** The same for any registry locale (served or not). */
export const unitOfLocale = (code: LocaleCode): 'words' | 'characters' =>
	UNSPACED.has(REGISTRY[code].script) ? 'characters' : 'words';

/** One unit wherever it stands: an address (full or short), a number with its marks, a joined identifier. */
const ATOM =
	/0x[0-9a-fA-F]+(?:(?:…|\.\.\.)[0-9a-fA-F]+)?|(?<![\p{Script=Latin}\p{Script=Cyrillic}\p{N}_])[≈~]?\d(?:[\d.,:\u00a0\u202f]*\d)?(?![\p{Script=Latin}\p{Script=Cyrillic}_])|[\p{Script=Latin}\p{Script=Cyrillic}\p{N}]+(?:[-_./:'’][\p{Script=Latin}\p{Script=Cyrillic}\p{N}]+)+/gu;
/** A character of a script written without spaces (one unit each). */
const IDEOGRAPH = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]/u;

const segmenters = new Map<string, { word: Intl.Segmenter; grapheme: Intl.Segmenter }>();
const segmenterOf = (intl: string) => {
	let s = segmenters.get(intl);
	if (!s) {
		s = {
			word: new Intl.Segmenter(intl, { granularity: 'word' }),
			grapheme: new Intl.Segmenter(intl, { granularity: 'grapheme' })
		};
		segmenters.set(intl, s);
	}
	return s;
};

/**
 * How long a sentence reads in `tag` (`lengthUnit`), counted with `Intl.Segmenter` in the
 * locale's own rules, never by code units: words (`isWordLike` segments) in a spaced script; in
 * an unspaced one each Han, kana or Hangul grapheme, plus each word of anything else (an
 * address, a symbol, a number counts one).
 */
export const lengthOf = (text: string, tag: ExplainKey): number =>
	lengthInLocale(text, localeOfLang(tag));

/** The same for any registry locale (what a new locale's ceilings will be counted with). */
export function lengthInLocale(text: string, code: LocaleCode): number {
	const { word, grapheme } = segmenterOf(REGISTRY[code].intl);
	const atoms = text.replace(ATOM, ' A ');
	const words = (t: string) => [...word.segment(t)].filter((s) => s.isWordLike).length;
	if (unitOfLocale(code) === 'words') return words(atoms);
	let n = 0;
	let rest = '';
	for (const { segment } of grapheme.segment(atoms)) {
		if (IDEOGRAPH.test(segment)) {
			n += 1;
			rest += ' ';
		} else rest += segment;
	}
	return n + words(rest);
}

/** A sentence's length, said with its unit ("27 words", "43 characters"). */
export const lengthSaid = (n: number, tag: ExplainKey): string => `${n} ${lengthUnit(tag)}`;

/**
 * The language gate: whether a sentence is in its page's language. Decided by script where the
 * scripts differ (an English page carries no Han, kana, Hangul or Cyrillic; a Korean one no Han or
 * kana; a Japanese sentence always has kana), by the character set where one script has two
 * written standards (zh-CN Simplified, zh-TW / zh-HK Traditional), and by the language's own
 * function words where the script is shared (the Latin languages: es, pt, it, fr, de, id, tr, vi
 * and en). Quoted text, code in backticks, addresses and symbols are not prose and are skipped.
 * Null: in the language; else what was found and why.
 */
export function foreignIn(text: string, tag: ExplainKey): { found: string; why: string } | null {
	const code = localeOfLang(tag);
	return foreignInLocale(text, code);
}

/** The gate for any registry locale (served or not: what a new locale's checks will be). */
export function foreignInLocale(
	text: string,
	code: LocaleCode
): { found: string; why: string } | null {
	const prose = text
		.replace(/"[^"]*"|“[^”]*”|「[^」]*」|『[^』]*』|«[^»]*»|„[^“”]*[“”]|`[^`]*`/g, ' ')
		.replace(/0x[0-9a-fA-F]+(?:(?:…|\.\.\.)[0-9a-fA-F]+)?/g, ' ');
	const script = REGISTRY[code].script;
	const name = REGISTRY[code].name;
	const hit = (re: RegExp) => re.exec(prose)?.[0] ?? null;
	const scripts: Record<Script, RegExp | null> = {
		Latn: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}]+/u,
		Cyrl: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}]+/u,
		Hans: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}]+/u,
		Hant: /[\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Hangul}\p{Script=Cyrillic}]+/u,
		Jpan: /[\p{Script=Hangul}\p{Script=Cyrillic}]+/u,
		Kore: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Cyrillic}]+/u
	};
	const other = scripts[script] ? hit(scripts[script]!) : null;
	if (other) return { found: other, why: `not the script ${name} is written in` };
	// Not one character of the page's own script, only Latin words: another language's sentence.
	const OWN: Partial<Record<Script, RegExp>> = {
		Hans: /\p{Script=Han}/u,
		Hant: /\p{Script=Han}/u,
		Jpan: /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u,
		Kore: /\p{Script=Hangul}/u,
		Cyrl: /\p{Script=Cyrillic}/u
	};
	const latinWords = prose.match(/\p{Script=Latin}{2,}/gu) ?? [];
	if (OWN[script] && !OWN[script]!.test(prose) && latinWords.length >= 3)
		return {
			found: latinWords.slice(0, 4).join(' '),
			why: `no character of ${name}: another language's sentence`
		};
	if (script === 'Hans') {
		const t = hit(TRADITIONAL_ONLY);
		if (t) return { found: t, why: `a Traditional character: ${name} is written in Simplified` };
	}
	if (script === 'Hant') {
		const s = hit(SIMPLIFIED_ONLY);
		if (s) return { found: s, why: `a Simplified character: ${name} is written in Traditional` };
	}
	// Words of another region written in this locale's characters ("調用", "網絡" on a Taiwan page).
	for (const [re, instead] of REGION_TERMS[code] ?? []) {
		const t = hit(re);
		if (t) return { found: t, why: `not ${name} wording: ${instead}` };
	}
	if (
		script === 'Jpan' &&
		/\p{Script=Han}/u.test(prose) &&
		!/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(prose)
	)
		return {
			found: prose.trim().slice(0, 12),
			why: 'Han characters with no kana: Chinese, not Japanese'
		};
	// Latin prose: whose function words it uses. On a page in another script, a run of English
	// prose (names and symbols are fine; "you approve the …" is not).
	const words = prose.toLowerCase().match(/\p{Script=Latin}+(?:['’]\p{Script=Latin}+)?/gu) ?? [];
	const counts = Object.entries(FUNCTION_WORDS).map(([lang, set]) => ({
		lang,
		n: words.filter((w) => set.has(w)).length
	}));
	const own = REGISTRY[code].script === 'Latn' ? code.split('-')[0] : null;
	const mine = counts.find((c) => c.lang === own)?.n ?? 0;
	const top = counts.filter((c) => c.lang !== own).sort((a, b) => b.n - a.n)[0];
	if (top && top.n >= 3 && top.n > mine)
		return {
			found: words
				.filter((w) => FUNCTION_WORDS[top.lang].has(w))
				.slice(0, 4)
				.join(' '),
			why: `reads as ${top.lang}, not ${name}`
		};
	return null;
}

/**
 * Function words of the Latin-script languages Elume plans (a starting list per language, to be
 * reviewed by each language's author: words common in one and rare in the others; short
 * cognates shared by several, "a", "e", "de", "la", "no", are left out).
 */
const FUNCTION_WORDS: Record<string, Set<string>> = {
	en: new Set(
		'the you your to of and with for from this that is are it its will may can only once until which'.split(
			' '
		)
	),
	es: new Set(
		'el los las del con para por una sus que está están puede hasta solo también esta este cuando'.split(
			' '
		)
	),
	pt: new Set(
		'os das dos com para uma você seu sua seus não está pode até só também esta este quando'.split(
			' '
		)
	),
	it: new Set(
		'il gli della delle con per una tuo tua tuoi non è può fino solo anche questa questo quando'.split(
			' '
		)
	),
	fr: new Set(
		'le les des du avec pour une vous votre vos est sont peut jusqu seulement aussi cette ce quand'.split(
			' '
		)
	),
	de: new Set(
		'der die das den dem und mit für von ein eine ihr ihre ist sind kann bis nur auch diese dieser wenn nicht'.split(
			' '
		)
	),
	id: new Set(
		'yang dan dengan untuk dari ini itu anda akan dapat hanya sampai juga tidak ke'.split(' ')
	),
	tr: new Set('ve bir bu ile için olarak sizin kadar sadece değil olan şu çok'.split(' ')),
	vi: new Set('và của cho với này là bạn được có không chỉ đến khi những các một'.split(' '))
};

/**
 * Characters only Traditional Chinese uses (common ones of the money and signing vocabulary): a
 * Simplified sentence has none. A starting list, not a full mapping (a Simplified/Traditional
 * table such as OpenCC's is the data a zh-TW / zh-HK author brings).
 */
const TRADITIONAL_ONLY =
	/[這們個來說時對會為與開關進過發經動現帳戶額幣轉給簽號碼約權錢買賣實際讓從還證價種數條點筆單請確認錯誤網鏈區塊擁屬應該當於後樣麼嗎機構則處無東變換達選擇結繼續執設資產]/u;
/** Characters only Simplified Chinese uses (the same vocabulary): a Traditional sentence has none. */
const SIMPLIFIED_ONLY =
	/[这们个来说时对会为与开关进过发经动现账户额币转给签号码约权钱买卖实际让从还证数条点笔单请确认错误网链区块拥属应该当样吗机构则处无东变换达选择结继续执设资产络据调么于门问间见长车书图团国业项预软验检务运双两并将后里没备断级销览浏审协议记录获节状态拟败滚闭输费杂历复余种参储读写语页显头辑订阅帮广场价质视频线罗归齐层气环优惠坏识课题话详细计论负责贷贸赎赔债偿汇银钥锁铸镜钟终组织纪练维缴纳绑缩罚规觉讯词译试诈骗险隐风飞馈驱鉴适尝]/u;

/**
 * Words a locale never uses although they are written in its own characters: another region's
 * vocabulary (mainland terms in Traditional characters on a Taiwan page, what character
 * conversion leaves behind), and the forms the locale's glossary fixes otherwise. Each with what
 * the locale writes instead. Per locale (zh-HK has its own list: 網絡 and 軟件 are its words).
 * Checked on prose only (quoted text, code and addresses are skipped).
 */
const REGION_TERMS: Partial<Record<LocaleCode, readonly (readonly [RegExp, string])[]>> = {
	'zh-TW': [
		// docs/locales/style/zh-TW.md §Taiwan register rules ("Never") and the glossary's "Never" column.
		[/調用/, 'Taiwan writes 呼叫'],
		[/賬/, 'Taiwan writes 帳 (帳戶, 轉帳)'],
		[/網絡/, 'Taiwan writes 網路'],
		[/信息/, 'Taiwan writes 資訊 (information) or 訊息 (message)'],
		[/消息/, 'Taiwan writes 訊息 (a message)'],
		[/默認/, 'Taiwan writes 預設'],
		[/設置/, 'Taiwan writes 設定'],
		[/軟件/, 'Taiwan writes 軟體'],
		[/硬件/, 'Taiwan writes 硬體'],
		[/數據/, 'Taiwan writes 資料'],
		// (用戶端, a client, is Taiwan usage too.)
		[/用戶(?!端)/, 'Taiwan writes 使用者'],
		[/哈希/, 'Taiwan writes 雜湊'],
		[/回執/, 'Taiwan writes 收據 / 交易收據'],
		[/源代碼|源碼/, 'Taiwan writes 原始碼'],
		// Code a contract runs (錯誤代碼, 狀態代碼, an app's 代碼 are Taiwan usage).
		[/(?:合約|源|程序|執行|一段|這段|那段|上的)代碼/, 'Taiwan writes 程式碼'],
		[/程序/, 'Taiwan writes 程式'],
		[/批量/, 'Taiwan writes 批次 / 一批'],
		[/運行/, 'Taiwan writes 執行'],
		[/當前/, 'Taiwan writes 目前'],
		[/按照|按(?=目前|當前|鏈上|合約|這個|這筆|此)/, 'Taiwan writes 依 / 根據'],
		// "Via" a party (通過 for "pass a check" is Taiwan usage too: 核對通過, 通過型別檢查).
		[
			/通過(?=\s*(?:\{\{|0x|[A-Za-z]|(?:這個|該|它的?|上面的?|另一個)?(?:合約|代理合約|路由|錢包|帳戶|地址)))/,
			'Taiwan writes 透過 (via)'
		],
		[/視頻/, 'Taiwan writes 影片'],
		[/質量/, 'Taiwan writes 品質'],
		[/支持/, 'Taiwan writes 支援'],
		[/創建/, 'Taiwan writes 建立'],
		[/導入/, 'Taiwan writes 匯入'],
		[/激活/, 'Taiwan writes 啟用'],
		[/登錄/, 'Taiwan writes 登入'],
		[/套餐/, 'Taiwan writes 方案 / 訂閱方案'],
		[/充值/, 'Taiwan writes 加值'],
		[/積分/, 'Taiwan writes 點數'],
		[/屏幕/, 'Taiwan writes 螢幕'],
		[/文檔/, 'Taiwan writes 文件'],
		[/菜單/, 'Taiwan writes 選單'],
		[/鏈接/, 'Taiwan writes 連結'],
		[/黑客/, 'Taiwan writes 駭客'],
		[/後臺/, 'Taiwan writes 背景 (in the background)'],
		[/服務器/, 'Taiwan writes 伺服器'],
		[/緩存/, 'Taiwan writes 快取'],
		[/字節/, 'Taiwan writes 位元組'],
		[/內存/, 'Taiwan writes 記憶體'],
		[/十六進制/, 'Taiwan writes 十六進位'],
		[/交互/, 'Taiwan writes 互動'],
		[/實時/, 'Taiwan writes 即時'],
		[/添加/, 'Taiwan writes 新增 / 加入'],
		[/存儲/, 'Taiwan writes 儲存'],
		// (打包的使用者操作, a bundle, is the UI's word; included in a block is not.)
		[/打包上鏈|打包進區塊|被打包/, 'Taiwan writes 上鏈 / 納入區塊'],
		[/實現合約/, 'Taiwan writes 實作合約'],
		[/轉賬|到賬/, 'Taiwan writes 轉帳 / 入帳'],
		[/仿真/, 'Taiwan writes 模擬'],
		[/通證|令牌/, 'Taiwan writes 代幣'],
		[/合集/, 'Taiwan writes 系列'],
		[/合同/, 'Taiwan writes 合約'],
		[/私隱/, 'Taiwan writes 隱私 (私隱 is Hong Kong usage)'],
		[/內地/, 'Taiwan writes 中國大陸'],
		[/大白話|小白|靠譜|搞定/, 'mainland colloquialism: say it plainly'],
		[
			/北京時間|中國台灣|中國臺灣|台灣省|臺灣省|台灣地區|臺灣地區/,
			'never in Elume: name the browser time zone, and 台灣 as such'
		],
		// Elume's fixed Taiwan wording (the glossary): one word for one thing.
		[/智慧合約|智慧帳戶/, 'Elume writes 智能合約 / 智能帳戶'],
		[/收回|取消授權/, 'Elume writes 撤銷授權 / 撤銷'],
		[/函數/, 'Elume writes 函式'],
		[/您/, 'Elume writes 你']
	]
};

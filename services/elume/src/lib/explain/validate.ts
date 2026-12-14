/**
 * The faithfulness boundary between a model's text and the user. A statement
 * passes only if it:
 *
 * - cites at least one item (at most 8), and only items that exist;
 * - asserts no verdict (safe, scam, "sign it", "do not sign", …) and claims
 *   no completeness ("nothing else", "no other risks", "没有其他问题");
 * - introduces no address, hash, number or number word its cited items lack,
 *   and writes every address in full;
 * - names a token symbol (USDC, WETH…) only if its cited items contain it;
 * - restates text written by whoever made the request only as what it says;
 * - keeps a simulated basis audible ("in a test run…", "模拟显示…").
 * Its basis is the weakest of its cites, computed here.
 *
 * Plain-language rules (plain.ts, and generic caveats, generic.ts) are style:
 * `review` reports them like the others; code that assembles an explanation
 * from what passed may ignore them, never the faithfulness rules.
 */
import { literal } from './regex.ts';
import { claimsOf, repeats } from './repeats.ts';
import { WEAKNESS, weakest } from './evidence.ts';
import {
	ALL_COMPLETENESS,
	ALL_NUMBER_WORDS,
	ALL_REPORTING,
	ALL_VERDICTS,
	EXPLAIN_LOCALES,
	type ExplainLocaleCode
} from './locales.ts';
import { PLAIN, SHORT_ADDRESS, styleOf } from './plain.ts';
import { byLang, foreignIn } from './lang.ts';
import { isGeneric } from './generic.ts';
import { isQuoted } from './scope.ts';
import type { EntityRule } from './entities.ts';
import {
	amountProblems,
	amountsIn,
	approxProblems,
	comparisonProblems,
	isTruncation,
	marksAssumedUnit,
	type AmountRule
} from './amounts.ts';
import type { EvidenceItem, Statement } from './types.ts';

/** The shape the model is asked for. */
export interface RawStatement {
	text: string;
	cites: string[];
}
export interface RawExplanation {
	lines: RawStatement[];
}

export const MAX_TEXT = 600;
export const MAX_LINES = 3;
export const MAX_CITES = 8;

const isObj = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;
const isStatement = (x: unknown): x is RawStatement =>
	isObj(x) &&
	typeof x.text === 'string' &&
	Array.isArray(x.cites) &&
	x.cites.every((c) => typeof c === 'string');
const isList = (x: unknown): x is RawStatement[] => Array.isArray(x) && x.every(isStatement);

/** The model's output if it has the requested shape, else null (worth one retry). */
export function shapeOf(raw: unknown): RawExplanation | null {
	if (!isObj(raw) || !isList(raw.lines)) return null;
	return { lines: raw.lines };
}

// ---------------------------------------------------------------------------
// Normalisation
// ---------------------------------------------------------------------------

/** Invisible and direction-changing characters, which can disguise an address. */
const INVISIBLE =
	// eslint-disable-next-line no-control-regex -- stripping control characters is the point
	/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\u00ad\u061c\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g;

/** Cyrillic and Greek letters that look like Latin ones. */
const CONFUSABLES: Record<string, string> = Object.fromEntries(
	[
		['аАɑα', 'a'],
		['вВβ', 'b'],
		['сСϲ', 'c'],
		['ԁ', 'd'],
		['еЕεΕ', 'e'],
		['ɡ', 'g'],
		['нНΗ', 'h'],
		['іІıιΙӏ', 'i'],
		['јЈ', 'j'],
		['кКκΚ', 'k'],
		['мМΜ', 'm'],
		['ΝΠ', 'n'],
		['оОοΟσ', 'o'],
		['рРρΡ', 'p'],
		['ԛ', 'q'],
		['ѕЅ', 's'],
		['тТτΤ', 't'],
		['υ', 'u'],
		['νѵ', 'v'],
		['ԝ', 'w'],
		['хХχΧ', 'x'],
		['уУγΥ', 'y'],
		['ΖΖ', 'z']
	].flatMap(([chars, latin]) => [...chars].map((c) => [c, latin]))
);

/**
 * What verdict matching reads: compatibility forms folded (full-width, math
 * letters), accents and invisible characters dropped, look-alike letters made
 * Latin. Only for matching; the statement keeps its own text.
 */
export function fold(text: string): string {
	return text
		.normalize('NFKD')
		.replace(/\p{M}/gu, '')
		.replace(INVISIBLE, '')
		.replace(/[Ͱ-ϿЀ-ӿԀ-ԯɐ-ʯ]/g, (c) => CONFUSABLES[c] ?? c);
}

// ---------------------------------------------------------------------------
// Verdicts
// ---------------------------------------------------------------------------

/** "Safe" the multisig wallet, allowed only where a cited item names it. */
const SAFE_NAME =
	/\bGnosis Safe\b|\bSafe(?='s\b|\{|\s*(?:wallet|account|multisig|multi-sig|transaction|tx|contract|module|guard|owners?|proxy|singleton|smart account|钱包|多签|账户|合约|交易|錢包|多簽|帳戶|合約))/g;

/**
 * The verdict or advice wording in `text`, or null. `names` is the text of the
 * cited items: "Safe" counts as the wallet's name only if they name it.
 */
export function verdictIn(text: string, names = ''): string | null {
	let t = fold(text);
	// Where a cited item names a Safe, "Safe" is that name, unless said of the request ("Safe to…", "Safe.").
	if (/\bSafe\b/.test(names)) {
		t = t
			.replace(SAFE_NAME, ' ')
			// "the Safe" (capital S, the article): the wallet, whatever follows ("runs as the Safe:").
			.replace(/\bthe Safe\b/g, 'the ')
			.replace(/\bSafe\b(?!\s*(?:to\b|for\b|enough\b|[.!?,;:]|$))/g, ' ');
	}
	for (const re of ALL_VERDICTS) {
		const found = re.exec(t);
		if (found) return found[0].trim();
	}
	return null;
}

export const assertsVerdict = (text: string, names = ''): boolean =>
	verdictIn(text, names) !== null;

/** Wording that claims or implies nothing more is there ("nothing else", "没有其他问题"), or null. */
export function completenessIn(text: string): string | null {
	const t = fold(text);
	for (const re of ALL_COMPLETENESS) {
		const found = re.exec(t);
		if (found) return found[0].trim();
	}
	return null;
}

// ---------------------------------------------------------------------------
// Values the model may not introduce
// ---------------------------------------------------------------------------

const HEX = /\b0x[0-9a-f]+/gi;
const BARE_HEX = /\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{8,}\b/gi;
/** A number standing on its own: digits inside a name ("AugustusV6", "Permit2") are part of the name. */
const NUMBER = /(?:(?<![A-Za-z])|(?<=\d[eE]))\d+(?:[,_'\u2009\u202f]\d{3})*(?:\.\d+)?%?/g;
/** Evidence ids written into the text ("E12") are references, not values. */
const CITE_ID = /\bE\d+\b/g;

const plainNumber = (n: string) => n.replace(/[,_'\u2009\u202f%]/g, '');

/** Addresses, hashes and every number in `text`, normalised for comparison. */
export function valuesOf(text: string): Set<string> {
	const t = text.normalize('NFKC');
	const out = new Set<string>();
	for (const h of t.match(HEX) ?? []) out.add(h.toLowerCase());
	const rest = t.replace(HEX, ' ');
	for (const h of rest.match(BARE_HEX) ?? []) out.add(`0x${h.toLowerCase()}`);
	for (const n of rest.replace(BARE_HEX, ' ').replace(CITE_ID, ' ').match(NUMBER) ?? []) {
		out.add(plainNumber(n));
	}
	return out;
}

/** Digits outside ASCII (after NFKC) cannot be compared: they are refused. */
export const foreignDigits = (text: string): boolean =>
	/(?![0-9])\p{Nd}/u.test(text.normalize('NFKC'));

/** Numbers in words, in any registered locale: they must occur, as words, in the cited items. */
export function numberWordsIn(text: string): string[] {
	const t = fold(text);
	return [
		...new Set(ALL_NUMBER_WORDS.flatMap((re) => t.match(re) ?? []).map((w) => w.toLowerCase()))
	];
}

/**
 * Evidence-side values: every number counts, so a statement may repeat any of
 * them. Section title and basis detail count too: the report states them (a
 * contract's address is in its section's title, a date in how a fact was checked).
 */
function valuesIn(items: EvidenceItem[]): Set<string> {
	const out = new Set<string>();
	for (const item of items) {
		const t = `${item.section} ${item.label} ${item.text} ${item.basisDetail}`.normalize('NFKC');
		for (const h of t.match(HEX) ?? []) out.add(h.toLowerCase());
		const rest = t.replace(HEX, ' ');
		for (const h of rest.match(BARE_HEX) ?? []) out.add(`0x${h.toLowerCase()}`);
		for (const n of rest.match(NUMBER) ?? []) out.add(plainNumber(n));
	}
	return out;
}

// ---------------------------------------------------------------------------
// Statements
// ---------------------------------------------------------------------------

/** Where a statement sits: every line is checked by the same rules. */
export type Part = 'lines';

export type Rule =
	| 'malformed'
	| 'empty'
	| 'too_long'
	| 'no_cites'
	| 'unknown_cite'
	| 'verdict'
	| 'value_not_in_cites'
	| 'completeness'
	| 'basis_unsaid'
	| 'short_address'
	| 'unknown_symbol'
	| 'number_word'
	| 'quote_as_fact'
	| 'generic'
	| 'cite_in_text'
	| 'ticket_repeat'
	| AmountRule
	| EntityRule
	| 'unit_unmarked'
	| 'action_unsaid'
	| 'standing_unsaid'
	| 'run_misplaced'
	| 'party_unsaid'
	| 'meta_phrase'
	| 'filler_line'
	| 'brief_contradicted'
	| 'source_unmarked'
	| 'source_unfounded'
	| 'source_uncited'
	| 'locale_mixed'
	| 'repeats_card'
	| 'repeats_line'
	| 'meta_display'
	| 'speculation'
	| 'universal_limit'
	| 'digest_cited'
	| 'raw_value'
	| 'provider_alone'
	| 'point_unsaid'
	| 'hindsight_unqualified'
	| 'age_unit'
	| 'absence_trivia'
	| 'repeats_clause'
	| 'function_unsaid'
	| 'topic_internal'
	| 'topic_quote'
	| 'topic_message'
	| 'topic_whose'
	| 'contradicts_fact'
	| 'topic_contradicts'
	| 'topic_argname'
	| 'topic_unnamed'
	| 'topic_unended'
	| 'control_untold'
	| 'long_number'
	| 'expiry_unsaid'
	| 'run_untold'
	| 'group_untold'
	| 'internal_hop'
	| 'risk_untold'
	// Style (plain.ts and above): `review` reports them; the agent never keeps a line breaking one.
	| 'plain_headline'
	| 'plain_length'
	| 'plain_addresses'
	| 'plain_number'
	| 'plain_jargon'
	| 'plain_provenance'
	| 'plain_count'
	| 'too_many_cites'
	// Set by the agent (its verifier, its loop), not by this module:
	| 'not_entailed';

export interface Violation {
	/** "lines[1]", or "lines" for the list; null for the whole explanation. */
	statement: string | null;
	rule: Rule;
	message: string;
	/** A plain-language rule, not a faithfulness one. */
	style?: true;
}

const haystack = (items: EvidenceItem[]) =>
	items
		.map((i) => `${i.section} ${i.label} ${i.text} ${i.basisDetail}`.normalize('NFKC'))
		.join('\n');

/**
 * Short addresses: each must expand to exactly one full address of the cited
 * items. Returns the problems, and the text with the short forms taken out
 * (so the value check does not read their halves as values).
 */
const addressesIn = (hay: string) => [
	...new Set((hay.match(/\b0x[0-9a-f]{40}(?![0-9a-z])/gi) ?? []).map((a) => a.toLowerCase()))
];

/**
 * Short addresses (`0x1234…abcd`) are refused: a look-alike sharing those few
 * digits is cheap to generate. Returns a problem per short form, naming the
 * full address where one fits, and the text with the short forms taken out
 * (so their halves are not read as values too).
 */
function shortAddresses(text: string, all: EvidenceItem[]): { problems: string[]; rest: string } {
	const known = addressesIn(haystack(all));
	const problems: string[] = [];
	for (const m of text.matchAll(SHORT_ADDRESS)) {
		const [head, tail] = [m[1].toLowerCase(), m[2].toLowerCase()];
		const fits = known.filter((a) => a.slice(2).startsWith(head) && a.endsWith(tail));
		problems.push(
			fits.length === 1
				? `${m[0]}: write the full address, ${fits[0]} (in ${holders(fits[0], all)})`
				: `${m[0]}: write the full address exactly as a cited item gives it`
		);
	}
	return { problems, rest: text.replace(SHORT_ADDRESS, ' ') };
}

/** Which items (up to three) contain `value`, for feedback. */
function holders(value: string, all: EvidenceItem[]): string {
	const v = value.toLowerCase();
	const ids = all.filter((i) => haystack([i]).toLowerCase().includes(v)).map((i) => i.id);
	return ids.length ? ids.slice(0, 3).join(', ') : 'no item';
}

/** Acronyms that are not token symbols. */
const ACRONYMS = new Set(
	'ERC EIP ABI RPC UTC ID API EVM NFT URL JSON HTTP HTTPS UTF EOA CREATE CREATE2 OK AM PM TX'.split(
		' '
	)
);
/** Capitalised words that look like token symbols and do not occur in the cited items. */
function unknownSymbols(text: string, hay: string): string[] {
	const words = text.match(/(?<![A-Za-z0-9])[A-Z][A-Z0-9]{1,9}(?![A-Za-z0-9])/g) ?? [];
	return [
		...new Set(
			words.filter(
				(w) =>
					(w.match(/[A-Z]/g) ?? []).length >= 2 &&
					!ACRONYMS.has(w) &&
					!new RegExp(`(?<![A-Za-z0-9])${literal(w)}(?![A-Za-z0-9])`).test(hay)
			)
		)
	];
}

const where = (_part: Part, index: number) => `lines[${index}]`;

/** Saying the effect does not happen, or only would/could ("would give", "本会", "if", "no longer"). */
const HEDGED: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:would|could have|had it|if it|were it|even if|no longer|not|never|cannot|can't|won't|nothing|skipp\w*|ignor\w*|revert\w*|fail\w*|refus\w*|expired|instead|would-be)\b/i,
	zh: /本会|本可|本来|若|如果|即使|即便|不会|不能|无法|没有|未|不再|忽略|跳过|回滚|失败|拒绝|过期|作废|假如/,
	'zh-TW':
		/原本會|原本可以|本會|本可|本來|若|如果|即使|即便|不會|不能|無法|沒有|未|不再|忽略|跳過|略過|回滾|失敗|拒絕|過期|作廢|假如|假設/
};
const MAYBE: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:may|might|could|cannot be told|can't be told|not shown|unknown|any)\b/i,
	zh: /可能|也许|看不出|无法得知|无法确定|不知道|任何/,
	'zh-TW': /可能|也許|或許|看不出|無法得知|無法確定|不知道|任何/
};
const SUCCEEDS: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:succeed\w*|goes through|went through|will go through)\b/i,
	zh: /会成功|能成功|执行成功|顺利完成|成功执行/,
	'zh-TW': /會成功|能成功|執行成功|順利完成|成功執行/
};
const AT_ONCE: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:right away|immediately|at once)\b/gi,
	zh: /立刻|马上|立即/g,
	'zh-TW': /立刻|馬上|立即|即刻/g
};
const EFFECT: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:sends?|sending|transfers?|pays?|moves?|gives?|giving|permission|allowance|approves?|swaps?|delegat\w*|spend\w*)\b/i,
	zh: /转出|转给|转账|付给|支付|授权|权限|动用|兑换|委托|换到|转走/,
	'zh-TW': /轉出|轉給|轉帳|付給|支付|授權|權限|動用|兌換|委託|換到|轉走/
};

/** A later use still to come ("until X uses it", "在 X 动用之前"): untrue of what never takes effect. */
const STILL_TO_COME: Record<ExplainLocaleCode, RegExp> = {
	en: /\buntil\b[^.;:]{0,60}?\b(?:uses?|spends?|submits?|fills?|claims?)\b/i,
	zh: /在[^。；：]{0,40}?(?:动用|使用|提交|成交)之前/,
	'zh-TW': /在[^。；：]{0,40}?(?:動用|使用|送出|提交|成交)之前/
};
const WOULD: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:would|had it|if it had|were it)\b/i,
	zh: /本会|本可|本来|若没有|如果没有/,
	'zh-TW': /原本會|原本可以|本會|本可|本來|若沒有|如果沒有/
};

/** A count of things a brief counts: "41 items", "9 collections", "41 件", "9 个系列". */
const COUNTED: Record<ExplainLocaleCode, RegExp> = {
	en: /(?<![\d.,])(\d[\d,]*)\s+(?:(?:of\s+(?:the|its|your)\s+)?(?:\d[\d,]*\s+)?)?(?:[a-z-]+\s+){0,2}(?:orders?|items?|collections?|recipients?|calls?|NFTs?|tokens? ids?|listings?|payments?|transfers?)\b/gi,
	zh: /(?<![\d.,])(\d+)\s*(?:件|笔订单|份订单|个订单|张挂单|个系列|个合集|个收款方|个地址|笔调用|个藏品|项)/g,
	'zh-TW':
		/(?<![\d.,])(\d+)\s*(?:件|筆訂單|份訂單|個訂單|張掛單|個系列|個收款方|個接收方|個地址|個呼叫|筆呼叫|個藏品|項)/g
};
/** "one order", "a single order", "一份挂单", "同一笔订单". */
const ONE_ORDER: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:one|a single|single|just one|only one)\s+(?:(?:big|combined|bundled)\s+)?(?:order|listing|sale|offer)\b|\bnot (?:a )?separate (?:sales?|orders?|listings?)\b/i,
	zh: /(?:一|单)(?:份|个|笔|张)(?:订单|挂单)|同一(?:份|个|笔|张)?(?:订单|挂单)|不是(?:每件|逐件)(?:单独|各自)/,
	'zh-TW':
		/(?:一|單)(?:份|個|筆|張)(?:訂單|掛單)|同一(?:份|個|筆|張)?(?:訂單|掛單)|不是(?:每件|逐件)(?:單獨|各自)/
};

const ANYONE_SPENDS: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:anyone|anybody|whoever)\b[^.;]{0,50}\b(?:can|could|may)\b[^.;]{0,30}\b(?:spend|move|take|use (?:the|this|your) (?:tokens?|USDC|funds))\b/i,
	zh: /(?:谁|任何人)[^。；]{0,16}(?:都能|就能|都可以|可以)[^。；]{0,24}(?:动用|转走|拿走|花掉|使用这笔)/,
	'zh-TW':
		/(?:誰|任何人)[^。；]{0,16}(?:都能|就能|都可以|可以)[^。；]{0,24}(?:動用|轉走|拿走|取走|花掉|使用這筆)/
};
const NO_EXPIRY: Record<ExplainLocaleCode, RegExp> = {
	en: /\bno expiry\b|\bnever expires?\b|\bdoes not expire\b|\bwithout (?:an )?expiry\b/i,
	zh: /没有到期时间|没有期限|永不过期|不会过期/,
	'zh-TW': /沒有到期時間|沒有期限|永不過期|不會過期|永久有效/
};
const SIGNATURE_WORD: Record<ExplainLocaleCode, RegExp> = {
	en: /\bsignature\b/i,
	zh: /签名/,
	'zh-TW': /簽名/
};
const META_DISPLAY: Record<ExplainLocaleCode, RegExp> = {
	// Anything about what a view, description, screen, rendering or explanation shows or omits.
	en: /\b(?:view|explanation|rendering|display|screen|summary|page|description|interface|card|ui)\b[^.;]{0,40}\b(?:show\w*|display\w*|omit\w*|hid\w*|leaves? out|mark\w* hidden)\b|\b(?:shown|displayed|rendered)\b[^.;]{0,20}\b(?:nor|not)\b|\bneither shown nor\b|\bnot (?:shown|displayed|rendered|marked hidden)\b|\bmarked (?:as )?hidden\b/i,
	zh: /(?:界面|视图|说明|描述|展示|屏幕|页面|这里|卡片)[^。；]{0,15}(?:显示|展示|隐藏|没提|省略|标出|看不出|看不到|没有说明|未说明)|(?:没有|没|未)(?:在[^。；]{0,8})?(?:显示|展示|标为隐藏|标出)|隐藏|没有说明它|说明里没有/,
	'zh-TW':
		/(?:介面|畫面|檢視|說明|描述|展示|螢幕|頁面|這裡|卡片)[^。；]{0,15}(?:顯示|展示|隱藏|沒提|省略|標出|看不出|看不到|沒有說明|未說明)|(?:沒有|沒|未)(?:在[^。；]{0,8})?(?:顯示|展示|標為隱藏|標出)|隱藏|沒有說明它|說明(?:裡|中)沒有/
};
const SPECULATION: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:may|might|could) be\b[^.;]{2,60}\bor (?:it )?(?:may|might|could)? ?(?:just|simply|only|merely)?\b[^.;]{0,10}\b(?:be|data|bytes)\b/i,
	zh: /可能是[^。；]{1,30}也可能(?:只)?是/,
	'zh-TW': /可能是[^。；]{1,30}也可能(?:只)?是/
};
const UNIVERSAL_LIMIT: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:a|the|this) (?:test run|simulation) (?:only )?(?:covers|ran|runs) (?:one|a single)\b|\bearlier (?:transactions )?in the (?:same )?block\b|\bin other states\b|\bon other states\b|\bwhat (?:it|the code|that code) does (?:later|elsewhere|in other states) cannot be told\b/i,
	zh: /模拟只(?:跑|运行|执行)了一次|其他状态下|别的状态下|之后会怎样无法得知|同一区块里更早的|没算上[^。；]{0,12}(?:交易|区块)/,
	'zh-TW':
		/模擬只(?:跑|執行|運行)了一次|其他狀態下|別的狀態下|之後會怎樣無法得知|同一(?:個)?區塊(?:裡|中)更早的|沒算(?:上|進)[^。；]{0,12}(?:交易|區塊)/
};
/** A run that changes who controls an account or what code it runs. */
export const CONTROL_CHANGE =
	/\bimplementation (?:changes|changed|\(masterCopy\))|\bmasterCopy\b|\bowners? (?:change|changed|added|removed)\b|\bthreshold (?:changes|changed)\b|\bguard (?:is )?(?:set|changes|changed)\b|\bmodule (?:enabled|added)\b/i;
/** Answers from providers and lists (GoPlus, block and allow lists): today's, not the state's. */
const PROVIDER = /^Card: (?:goplus|on a block list|on a list|lists|a list differs)$/i;
/** Who answered, and the words for answering: what is left of a line without them is its own claim. */
const PROVIDER_NAMED =
	/GoPlus|SlowMist|OFAC|ScamSniffer|block ?list|名单|黑名单|名單|黑名單|封鎖清單/i;
const PROVIDER_WORDS =
	/GoPlus|SlowMist|OFAC|ScamSniffer|\b(?:on no|on none of the|no) lists?(?: looked up)?\b|\blists?\b|\bflags?\w*|\bmarks?\w*|\bciting\b|\bdata source\b|\bdoubtful\b|\bsuspect\w*|名单|黑名单|标为|数据源|判断|疑似|可疑|不在|名單|黑名單|封鎖清單|清單|標為|資料來源|判斷/gi;
const TODAY: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:today|now|currently|as of (?:today|now)|answered (?:later|after|today))\b/i,
	zh: /现在|目前|今天|当前|事后/,
	'zh-TW': /現在|目前|今天|當前|事後/
};
const BLOCKS_AGO: Record<ExplainLocaleCode, RegExp> = {
	en: /\b\d[\d,]*\s+blocks?\s+(?:before|ago|earlier)\b/i,
	zh: /\d+\s*个?区块(?:之前|前|以前)/,
	'zh-TW': /\d+\s*個?區塊(?:之前|前|以前)/
};
const ABSENT = /not in the ABI|Function not in|not in (?:its|the) (?:ABI|source)/i;
const ABSENT_SAID: Record<ExplainLocaleCode, RegExp> = {
	en: /\bnot in (?:the |its |the contract['’]s )?(?:ABI|description of the contract['’]s functions|function (?:list|description))|\bnot (?:found|defined) in (?:the |its )?(?:source|ABI)\b|\bnot in the (?:code|source) (?:read|that was read|shown)\b/i,
	zh: /不在[^。；]{0,20}(?:ABI|函数(?:的)?说明|说明里|代码里|源码里)|(?:源码|ABI)(?:里|中)(?:也)?(?:没|没有)(?:找到|定义)/,
	'zh-TW':
		/不在[^。；]{0,20}(?:ABI|函式(?:的)?說明|說明(?:裡|中)|程式碼(?:裡|中)|原始碼(?:裡|中))|(?:原始碼|ABI)(?:裡|中)(?:也)?(?:沒|沒有)(?:找到|定義)/
};
const RAW_ANSWER: Record<ExplainLocaleCode, RegExp> = {
	en: /\banswers? "[^"]{1,12}"|\breturns? "[^"]{1,6}" for\b/i,
	zh: /回答(?:是|为)\s*"?[a-z0-9_]{1,24}"?/i,
	'zh-TW': /(?:回答|回傳)(?:是|為|了)?\s*[「"]?[a-z0-9_]{1,24}[」"]?/i
};
const DIGEST_LABEL =
	/^(?:Calldata Digest|EIP-712 Digest|Domain Hash|Message Hash|Signing digest|Message hash)$/i;

/** A line presenting itself as a reading of the source. */
const SOURCE_READING: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:the|its) source (?:shows|says|code)|\baccording to the source\b|\bper (?:the|its) source\b/i,
	zh: /按(?:合约)?源码|源码(?:显示|里|中|写)|按合约代码/,
	'zh-TW': /(?:依|根據|按)(?:合約)?原始碼|原始碼(?:顯示|裡|中|寫)|(?:依|根據|按)合約程式碼/
};
/** A reading of source code says so. */
const SOURCE_MARK: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:source|code)\b/i,
	zh: /源码|源代码|代码/,
	'zh-TW': /原始碼|源代碼|程式碼|代碼/
};
/** A name as code writes it: `quoted`, _private, camelCase, PascalCase compounds, f(). */
export const CODE_NAME =
	/`([^`\s]{2,60})`|(?<![A-Za-z0-9_{.])(_[A-Za-z0-9_]+|[a-z]+[A-Z][A-Za-z0-9_]*|[A-Z][a-z0-9]+[A-Z][A-Za-z0-9_]*|[A-Za-z_]\w*(?=\(\)))(?![A-Za-z0-9_}])/g;

/** "Anyone can fill it": untrue when only the offerer, or someone the zone approves, can. */
const ANYONE: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:anyone|anybody|whoever|any buyer|any filler|someone else)\b/i,
	zh: /任何人|谁都|谁来|谁先|任何买家|别人都/,
	'zh-TW': /任何人|誰都|誰來|誰先|任何買家|別人都/
};
const ZONE: Record<ExplainLocaleCode, RegExp> = {
	en: /\bzone\b|\bapprov\w*|\bonly the offerer\b/i,
	zh: /批准|同意|许可|zone|只有挂单人/i,
	'zh-TW': /核准|批准|同意|許可|zone|只有掛單方|只有掛單人/i
};
/** Signing as the moment it happens: untrue when it takes effect once the account executes it. */
const ON_SIGNING: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:as soon as you sign|once you sign|on signing|when you sign|by signing)\b/gi,
	zh: /签名即|一签就|签了就|签完就|签名后就|签名后立即/g,
	'zh-TW': /簽名即|簽署即|一簽就|簽了就|簽完就|簽下去就|簽名後就|簽署後就|簽名後立即|簽署後立即/g
};
const YOUR_ASSETS: Record<ExplainLocaleCode, RegExp> = {
	en: /\byour (?:tokens?|assets?|funds?|balances?|money|coins?)\b/i,
	zh: /你的(?:资产|代币|钱|余额|币)/,
	'zh-TW': /你的(?:資產|代幣|錢|餘額|幣)/
};
/** "An ordinary account": untrue to say of an address with no code at this block (code can come). */
const ORDINARY: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:an? )?(?:ordinary|plain|regular|normal|personal) (?:account|wallet|address)\b|\bEOA\b|\bexternally owned\b/i,
	zh: /普通账户|一般账户|个人账户|普通地址|普通钱包|外部账户/,
	'zh-TW': /普通帳戶|一般帳戶|個人帳戶|普通地址|普通錢包|外部帳戶|外部擁有帳戶/
};
const SIM_MARK: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:test run|simulat\w*)\b/i,
	zh: /模拟/,
	'zh-TW': /模擬|試跑/
};
const negatedBefore = (text: string, at: number) =>
	/\b(?:not|nothing|never|no|only)\b|不会|不|不能|并非|並非|而是/i.test(
		text.slice(Math.max(0, at - 14), at)
	);

/** A line against what the brief already says: its outcome, whose assets, when. */
function briefProblems(
	text: string,
	b: NonNullable<ReviewContext['brief']>,
	locale: ExplainLocaleCode
): string[] {
	const out: string[] = [];
	if (b.never && EFFECT[locale].test(text) && !HEDGED[locale].test(text)) {
		out.push(
			`The screen says it does not happen as such (${b.lead}): build on that — say what it would have done ("would give", "本会"), never that it does.`
		);
	}
	if (b.counts?.length) {
		for (const m of text.matchAll(COUNTED[locale])) {
			const n = m[1].replace(/,/g, '');
			if (!b.counts.includes(n)) {
				out.push(
					`"${m[0]}": the screen counts ${b.counts.join(', ')}; give one of its counts or none.`
				);
			}
		}
	}
	if (b.manyOrders && ONE_ORDER[locale].test(text)) {
		out.push(
			'The screen shows several orders under one signature: never "one order" or "not a separate sale for each".'
		);
	}
	if (b.never && STILL_TO_COME[locale].test(text) && !WOULD[locale].test(text)) {
		out.push(
			`The screen says it never takes effect (${b.lead}): nothing is waiting to be used, so not "until someone uses it".`
		);
	}
	if (b.never && SUCCEEDS[locale].test(text) && !HEDGED[locale].test(text)) {
		out.push(`The screen says it does not go through (${b.lead}): never that it succeeds.`);
	}
	if (b.rawHash && EFFECT[locale].test(text) && !MAYBE[locale].test(text)) {
		out.push(
			'A raw hash is signed: what it authorizes cannot be told. Say it only as what it may be.'
		);
	}
	const has = new Set(b.conditions ?? []);
	// A grant names its spender: whoever may submit a signature, only that spender may move the tokens.
	const grant = [b.lead, ...(b.ids ?? [])].some((id) => /^(?:Allow|MaySpend|MayMove)/.test(id));
	if (grant && ANYONE_SPENDS[locale].test(text)) {
		out.push(
			'The card names the spender: anyone may submit the signature, but only that spender may then move the tokens.'
		);
	}
	// A signature usable until a stated time: "no expiry" without it misleads.
	if (
		has.has('UsableUntil') &&
		NO_EXPIRY[locale].test(text) &&
		!SIGNATURE_WORD[locale].test(text)
	) {
		out.push(
			'The card says the signature is usable until a stated time: say "no expiry" only of the allowance, beside that deadline, or not at all.'
		);
	}
	if (has.has('OnlyWithZoneApproval') && ANYONE[locale].test(text) && !ZONE[locale].test(text)) {
		out.push(
			'The screen says only the offerer, or someone its zone approves, can fill it: never "anyone".'
		);
	}
	if (has.has('AssetsBelongTo') && YOUR_ASSETS[locale].test(text)) {
		out.push('The screen says whose assets these are (another account\'s): never "your" assets.');
	}
	if (has.has('OnlyOnceExecuted')) {
		for (const m of text.matchAll(ON_SIGNING[locale])) {
			if (!negatedBefore(text, m.index)) {
				out.push(`The screen says it takes effect once the account executes it: not "${m[0]}".`);
			}
		}
	}
	if (has.has('NoCodeAtThisBlock') && ORDINARY[locale].test(text)) {
		out.push(
			'The screen says there is no code there at this block (code can still come): "has no code (yet)", never "an ordinary account".'
		);
	}
	if (b.simulated?.length && !SIM_MARK[locale].test(text)) {
		const sim = new Set(b.simulated);
		const given = amountsIn(text).filter((a) => sim.has(a.value.replace(/,/g, '')));
		if (given.length) {
			out.push(
				`${given.map((a) => a.value).join(', ')}: only a test run shows this ("in a test run…" / "模拟显示…").`
			);
		}
	}
	for (const sym of b.foreign) {
		const mine = byLang(locale, {
			en: new RegExp(`\\byour\\s+${literal(sym)}(?![A-Za-z0-9])`, 'i'),
			zh: new RegExp(
				`你(?:的|账户里的|地址上的|持有的)?\\s*(?:这笔\\s*)?${literal(sym)}(?![A-Za-z])`
			),
			'zh-TW': new RegExp(
				`你(?:的|帳戶裡的|地址上的|持有的)?\\s*(?:這筆\\s*)?${literal(sym)}(?![A-Za-z])`
			)
		});
		if (mine.test(text)) {
			out.push(
				`${sym} is not yours here: the screen says whose it is (an account such as a Safe).`
			);
		}
	}
	if (b.when !== 'OnInclusion' && b.when !== 'NotDetermined') {
		for (const m of text.matchAll(AT_ONCE[locale])) {
			const before = text.slice(Math.max(0, m.index - 14), m.index);
			if (!/\b(?:not|nothing|never|no)\b|不会|不|不能|并非|並非/i.test(before)) {
				out.push(`The screen says when it takes effect (${b.when}): not "${m[0]}" on signing.`);
			}
		}
	}
	return out;
}

/** What the review knows from the gist (all optional: without a gist, these rules do not apply). */
export interface ReviewContext {
	/** Amounts the ticket already shows. */
	ticket?: string[];
	/** Amounts whose unit is assumed (a decoded call's bound): a line giving one says so. */
	assumed?: string[];
	/** Amounts as a test run gave them: "about" may stand before them. */
	simulated?: string[];
	/** The primary gist item's kind: the first line names its action. */
	action?: string;
	/** Addresses the gist names (lower case): any other address is a hop inside the run. */
	addresses?: string[];
	/** Evidence ids of the main item's notes about its amounts: telling one tells what matters most. */
	notes?: string[];
	/** A swap's arriving amounts as the test run gave them: one line says one (cut short or whole). */
	run?: string[];
	/** Counts of grouped items (the core's): one line gives the count. */
	counts?: string[];
	/**
	 * What the screen's brief already says (Report.brief): with it, the lines add to it and
	 * may not contradict it (its outcome, whose assets, when); zero lines are allowed.
	 */
	brief?: {
		lead: string;
		/** The effect never happens as such (reverts, refused, skipped, expired, nonce used, not yet). */
		never: boolean;
		/** A raw hash is signed: what it authorizes cannot be told. */
		rawHash: boolean;
		/** Symbols of assets that are not the signer's (a Safe's). */
		foreign: string[];
		/** The brief's When: OnInclusion, OnExecutionByAccount, WhenFilled, OnSubmissionByHolder, Never… */
		when: string;
		/** The brief's Count slots (lead and also): a line's count of orders, items… is one of them. */
		counts?: string[];
		/** The brief shows several orders (an OrderMany lead, or two Order lines): never "one order". */
		manyOrders?: boolean;
		/**
		 * Condition kinds the brief states (its card's, and on its lines): each is checked where a
		 * check exists; an unknown kind is only shown to the verifier (it cannot be checked here).
		 */
		conditions?: string[];
		/** Amounts (as digits) the brief says only a test run shows: a line giving one says so. */
		simulated?: string[];
		/** The ids of the card's lines (lead and the rest): a grant names who may spend. */
		ids?: string[];
	};
	/** Statements answered after the inspected block (a provider's, an explorer's: today's): a line using one says so, and never as its main claim. */
	hindsight?: string[];
	/** A call the core has no reading for, with its source read: one line says what it does with the user's assets, per source. */
	mustSayFunction?: boolean;
	/** What the card above the lines says, as rendered (the overview's answers or the brief's lines): a line repeating only that is left out. */
	card?: string[];
	/** Index of the last line (set by `review`): its slot is for what is specific to the request. */
	lastIndex?: number;
	/** The controller of a control change beside the main item: one line names it. */
	control?: string[];
	/** The main item never expires: a line about revoking says that it has no expiry. */
	noExpiry?: boolean;
	/** The main item is not usable (Expired, NonceUsed, NotYetEffective, Skipped): line 1 says so first. */
	standing?: string;
	/** The main action rests on the request's own data: no "test run" qualifier before it. */
	actionGrounded?: boolean;
	/** For a permission, a payment or a delegate: the party, by name or full address: line 1 names it. */
	party?: string[];
	/**
	 * Evidence ids that are never the point of a line: the proxy-ness of a token or of the
	 * account's own wallet contract, unknown log lines, that it is sent to the network.
	 */
	filler?: string[];
}
const reviewContextHasBrief = (c: ReviewContext | string[]) => !Array.isArray(c) && !!c.brief;
const contextOf = (c: ReviewContext | string[] | undefined): ReviewContext =>
	Array.isArray(c) ? { ticket: c } : (c ?? {});

/** Every rule `raw` breaks, and the statement as it would be kept. */
function examine(
	raw: RawStatement,
	part: Part,
	index: number,
	byId: Map<string, EvidenceItem>,
	locale: ExplainLocaleCode,
	context: ReviewContext = {}
): { statement: Statement; violations: Violation[] } {
	const ticket = context.ticket ?? [];
	const at = where(part, index);
	const out: Violation[] = [];
	const v = (rule: Rule, message: string) => out.push({ statement: at, rule, message });

	const text = raw.text.replace(INVISIBLE, '').replace(/\s+/g, ' ').trim();
	if (!text) v('empty', 'The statement has no text.');
	if (text.length > MAX_TEXT) v('too_long', `Longer than ${MAX_TEXT} characters: split it.`);

	const ids = [...new Set(raw.cites.map((c) => c.trim().toUpperCase()))];
	const missing = ids.filter((id) => !byId.has(id));
	const items = ids.flatMap((id) => byId.get(id) ?? []);
	if (ids.length === 0) v('no_cites', 'It cites no evidence item: cite the items it rests on.');
	if (missing.length > 0) v('unknown_cite', `No evidence item has the id ${missing.join(', ')}.`);

	const hay = haystack(items);
	const verdict = verdictIn(text, hay);
	if (verdict) {
		v(
			'verdict',
			`"${verdict}" is verdict or advice wording. Do not use it, not even negated or quoting the request's own text: describe what the request does, and where its text makes claims, say that it does without repeating them.`
		);
	}
	const complete = completenessIn(text);
	if (complete) {
		v(
			'completeness',
			`"${complete}" claims or implies there is nothing more. The explanation is never complete: the report has more; never say or imply that nothing else is there.`
		);
	}
	if (weakest(items.map((i) => i.basis)) === 'Simulated') {
		if (!Object.values(EXPLAIN_LOCALES).some((l) => l.simulated.test(fold(text)))) {
			v('basis_unsaid', 'It rests on a test run: say so ("in a test run…", "模拟显示…").');
		}
	}
	const all = [...byId.values()];
	const short = shortAddresses(text, all);
	if (short.problems.length > 0) {
		v('short_address', `${short.problems.join('; ')}. Addresses are written in full.`);
	}
	if (foreignDigits(text)) v('value_not_in_cites', 'Write numbers with the digits 0-9 only.');
	const known = valuesIn(items);
	const approx = approxProblems(text, items, context.simulated);
	for (const p of approx.problems) v(p.rule, p.message);
	for (const p of comparisonProblems(text, items)) v(p.rule, p.message);
	for (const p of amountProblems(text, items)) v(p.rule, p.message);
	// The gist's counts of grouped items are the core's own numbers.
	const invented = [...valuesOf(short.rest)].filter(
		(value) =>
			!known.has(value) && !approx.truncations.has(value) && !context.counts?.includes(value)
	);
	const assumed = [...valuesOf(short.rest)].filter((x) => context.assumed?.includes(x));
	if (assumed.length > 0 && !marksAssumedUnit(text)) {
		v(
			'unit_unmarked',
			`${assumed.join(', ')} is in a unit the report only assumes (from the argument's name and the token received): say so ("if in USDC units", "若以 USDC 计").`
		);
	}
	if (invented.length > 0) {
		v(
			'value_not_in_cites',
			`${invented.map((x) => `${x} (found in: ${holders(x, all)})`).join(', ')} does not occur in the items it cites (${ids.join(', ') || 'none'}). Copy values exactly, cite an item that holds the value, or leave it out.`
		);
	}
	const words = numberWordsIn(text).filter((w) => !fold(hay).toLowerCase().includes(w));
	if (words.length > 0) {
		v(
			'number_word',
			`${words.map((w) => `"${w}"`).join(', ')}: a number in words that the cited items do not use. Give numbers as the items give them, or leave them out.`
		);
	}
	const repeated = [...valuesOf(short.rest)].filter((x) => ticket.includes(x));
	if (repeated.length > 0) {
		out.push({
			statement: at,
			rule: 'ticket_repeat',
			message: `${repeated.join(', ')} is already on the screen above the explanation: refer to it ("these tokens", "这笔 USDT") and say what it means instead.`,
			style: true
		});
	}
	if (/\bE\d+\b/.test(text)) {
		out.push({
			statement: at,
			rule: 'cite_in_text',
			message: 'Evidence ids belong in cites, not in the sentence the person reads.',
			style: true
		});
	}
	if (items.some(isGeneric)) {
		out.push({
			statement: at,
			rule: 'generic',
			message: `${items
				.filter(isGeneric)
				.map((i) => i.id)
				.join(
					', '
				)} is a caveat true of nearly every request: it stays in the report. Say what is specific to this one.`,
			style: true
		});
	}
	if (ids.length > MAX_CITES) {
		out.push({
			statement: at,
			rule: 'too_many_cites',
			message: `${ids.length} cites: at most ${MAX_CITES}. Cite what the sentence rests on, or split it.`,
			style: true
		});
	}
	const symbols = unknownSymbols(short.rest, hay);
	if (symbols.length > 0) {
		v(
			'unknown_symbol',
			`${symbols.map((x) => `${x} (found in: ${holders(x, all)})`).join(', ')} does not occur in the items it cites: name a token only as cited items name it (and where an item says the name is the token's own, say so), or by its address.`
		);
	}
	if (items.some(isQuoted) && !ALL_REPORTING.some((re) => re.test(fold(text)))) {
		v(
			'quote_as_fact',
			'It cites text written by whoever made the request: say that the request says it ("the message says …", "文本写着…"), never state it as fact.'
		);
	}
	// Three parties may share a sentence when one cited item names all three.
	const named = (fold(text).match(/\b0x[0-9a-f]{40}(?![0-9a-z])/gi) ?? []).map((a) =>
		a.toLowerCase()
	);
	const together =
		new Set(named).size === 3 &&
		items.some((i) => [...new Set(named)].every((a) => haystack([i]).toLowerCase().includes(a)));
	const long = amountsIn(text).filter(
		(a) =>
			a.value.includes('.') &&
			a.value.replace('.', '').replace(/^0+/, '').length > 6 &&
			!ticket.includes(a.value)
	);
	if (long.length > 0) {
		out.push({
			statement: at,
			rule: 'long_number',
			message: `${long.map((a) => a.value).join(', ')}: cut it to at most 6 significant digits after "about" / "约" (244.336477 → "约 244.336"), never rounded up.`,
			style: true
		});
	}
	if (
		context.noExpiry &&
		/\brevok\w*|撤销|撤回|撤銷/i.test(text) &&
		!/no expiry|never expires|没有到期|没有期限|永不过期|沒有到期|沒有期限|永不過期/i.test(text)
	) {
		out.push({
			statement: at,
			rule: 'expiry_unsaid',
			message:
				'It never expires: say "no expiry" / "没有到期时间" rather than only "until you revoke it".',
			style: true
		});
	}
	if (index === 0 && context.standing) {
		const words = EXPLAIN_LOCALES[locale].standing[context.standing];
		const first = text.split(/[,，;；:：。.]/)[0];
		if (words && !words.test(first)) {
			out.push({
				statement: at,
				rule: 'standing_unsaid',
				message:
					context.standing === 'Skipped'
						? 'Say first that the network will skip this authorization ("这份委托授权会被网络忽略：…", "The network will skip this authorization: …"), citing the item that says so.'
						: `Say first that it ${context.standing === 'NotYetEffective' ? 'cannot take effect yet' : 'can no longer be used'} ("这张签名已经过期，按现在的链上状态无法再使用", "This signature has expired: …"), citing the item that says so.`,
				style: true
			});
		}
	}
	if (index === 0 && context.actionGrounded && context.action) {
		const words = EXPLAIN_LOCALES[locale].actions[context.action];
		// The first sentence part (up to ";" / "；") says what the request is: no qualifier in it.
		const part = text.split(/[;；。]/)[0];
		const run = Object.values(EXPLAIN_LOCALES).some((l) => l.simulated.test(fold(part)));
		if (run && words?.test(part)) {
			out.push({
				statement: at,
				rule: 'run_misplaced',
				message:
					'What the request is comes from its own data: do not put "in a test run" / "模拟显示" before it. Put it only before what the run gave ("这是一笔兑换：用这笔 ETH 换 USDC；模拟显示能换到约 177 USDC").',
				style: true
			});
		}
	}
	if (index === 0 && context.party?.length) {
		const t = text.toLowerCase();
		if (!context.party.some((p) => t.includes(p.toLowerCase()))) {
			out.push({
				statement: at,
				rule: 'party_unsaid',
				message: `The first line names the other side (who gets the permission or the payment, or the delegate): ${context.party.join(' or ')} (in full).`,
				style: true
			});
		}
	}
	if (
		/报告(?:指出|显示|提到|说|称)|上面提到|如上所述|前面提到|報告(?:指出|顯示|提到|說|稱)|\bthe report (?:says|shows|notes|states|finds)\b|\bas (?:noted|mentioned|said) above\b/i.test(
			text
		)
	) {
		out.push({
			statement: at,
			rule: 'meta_phrase',
			message: 'Say the fact itself, not that the report says it ("报告指出", "the report says").',
			style: true
		});
	}
	// What this explanation or the view does not show is never a line; nor a guess at what
	// undisplayed data might be; nor a limit that holds for every simulation.
	if (META_DISPLAY[locale].test(text)) {
		v(
			'meta_display',
			'Never say what this view or explanation does not show: say a fact, or nothing.'
		);
	}
	if (SPECULATION[locale].test(text)) {
		v(
			'speculation',
			'It guesses between possibilities the evidence does not state: say only what an item states.'
		);
	}
	if (UNIVERSAL_LIMIT[locale].test(text)) {
		v('universal_limit', 'A limit true of every simulation is not a line.');
	}
	// Answered after the inspected block: today's answer, said as such, never the main claim.
	const later = new Set(context.hindsight ?? []);
	if (items.some((i) => later.has(i.id)) && !TODAY[locale].test(text)) {
		v(
			'hindsight_unqualified',
			'It rests on an answer given after the inspected block (today\'s): say so ("today, GoPlus…", "GoPlus 现在…"), and only beside what the request or the run shows.'
		);
	}
	// An age the core gives in days is said in days.
	if (items.some((i) => i.label === 'Card: age') && BLOCKS_AGO[locale].test(text)) {
		v('age_unit', 'Say the age as the core gives it (days), not in blocks.');
	}
	// That a function is absent from an ABI or a source is not a line by itself.
	if (items.some((i) => ABSENT.test(i.label)) && ABSENT_SAID[locale].test(text)) {
		v(
			'absence_trivia',
			'That a function is not in an ABI or a source is not a line: it does not change what the request does. Leave it out, or say whose ABI, and what that means for you.'
		);
	}
	// A provider's raw field name or value ("blacklist_doubt", answers "1") is not plain
	// language; code identifiers are fine only when the cited source lines name them.
	const rawNames = [...text.matchAll(/(?<![A-Za-z0-9`])[a-z][a-z0-9]*_[a-z0-9_]+(?![A-Za-z0-9`])/g)]
		.map((m) => m[0])
		.filter((w) => !items.some((i) => i.group === 'source' && i.text.includes(w)));
	if (rawNames.length || RAW_ANSWER[locale].test(text)) {
		v(
			'raw_value',
			`${rawNames.length ? `${rawNames.join(', ')}: a raw field name.` : 'A raw answer value.'} Say in plain words what the provider says (and that it says so), not its field or value.`
		);
	}
	// A provider's answer (GoPlus, a list) is today's, not necessarily as of the inspected
	// state: it never carries a line by itself.
	const providerOnly =
		items.length > 0 &&
		items.every((i) => PROVIDER.test(i.label) || i.label === 'Card: is a contract');
	// Or the line cites something else, but all it says beyond the provider's word is nothing.
	const providerPadded =
		items.some((i) => PROVIDER.test(i.label)) &&
		PROVIDER_NAMED.test(text) &&
		claimsOf(text.replace(PROVIDER_WORDS, ' '), locale).concepts.size === 0;
	if (providerOnly || providerPadded) {
		v(
			'provider_alone',
			"A provider's or list's answer is not necessarily as of this state: it never makes a line alone; give it beside what the request or the run shows, or leave it out."
		);
	}
	// A signed message's one-time number is true of every such message: never the point.
	if (
		items.length &&
		items.every((i) => /nonce/i.test(i.label)) &&
		/nonce|一次性编号|一次性(?:序號|編號)|序號/i.test(text)
	) {
		v('universal_limit', "A signed message's one-time number (nonce) is not a line.");
	}
	if (items.some((i) => DIGEST_LABEL.test(i.label))) {
		v('digest_cited', 'Digests and signing hashes are for matching on a device, never a line.');
	}
	// A line in its locale's language only (lang.ts `foreignIn`): an English line carries no
	// Chinese (a pattern copied from the other locale), a Chinese one no English prose.
	// (A line wholly in another language is a mistranslation the other checks catch; this is
	// the copied fragment inside a line of the page's own language.)
	const unquoted = text.replace(/'[^']*'/g, '');
	const foreign = foreignIn(unquoted, locale);
	const prose = unquoted.replace(/0x[0-9a-fA-F]+(?:…[0-9a-fA-F]+)?|[\s\p{P}]/gu, '');
	if (foreign && foreign.found.length * 2 < prose.length) {
		v(
			'locale_mixed',
			`"${foreign.found}" is not ${EXPLAIN_LOCALES[locale].name} (${foreign.why}): write the line in ${EXPLAIN_LOCALES[locale].name} only.`
		);
	}
	// A line reading source code says so, and names only what the cited lines name.
	const code = items.filter((i) => i.group === 'source' && i.basis !== 'Inconclusive');
	if (
		!code.length &&
		SOURCE_READING[locale].test(text) &&
		[...byId.values()].some((i) => i.group === 'source' && i.basis !== 'Inconclusive')
	) {
		v(
			'source_uncited',
			'It says it reads the source but cites no source lines (S-items): cite the lines, or do not say "the source shows".'
		);
	}
	if (code.length) {
		if (!SOURCE_MARK[locale].test(text)) {
			v(
				'source_unmarked',
				'It rests on source code: say it is a reading of the source ("the source shows…", "按合约源码…"), never as something observed.'
			);
		}
		const cited = items.map((i) => `${i.section}\n${i.label}\n${i.text}`).join('\n');
		const unfound = [...new Set([...text.matchAll(CODE_NAME)].map((m) => m[1] ?? m[2]))].filter(
			(name) => !new RegExp(`(?<![A-Za-z0-9_])${literal(name)}(?![A-Za-z0-9_])`).test(cited)
		);
		if (unfound.length) {
			v(
				'source_unfounded',
				`${unfound.join(', ')}: not in the cited lines or items. Name code only as the cited source writes it.`
			);
		}
		if (
			items.some((i) => i.basis === 'Simulated') &&
			!Object.values(EXPLAIN_LOCALES).some((l) => l.simulated.test(fold(text)))
		) {
			v(
				'basis_unsaid',
				'It also rests on a test run: say which part ("in the simulation…", "模拟中…").'
			);
		}
	}
	if (context.brief) {
		for (const p of briefProblems(text, context.brief, locale)) {
			out.push({ statement: at, rule: 'brief_contradicted', message: p });
		}
	}
	const filler = new Set(context.filler ?? []);
	// (A token event or balance row cited only for a symbol does not make a line specific.)
	const substantive = items.filter(
		(i) =>
			!filler.has(i.id) &&
			!(i.section === 'Simulation' && /^(?:Token event|Balance change)/.test(i.label))
	);
	if (
		index > 0 &&
		index === context.lastIndex &&
		ids.some((id) => filler.has(id)) &&
		substantive.length === 0
	) {
		out.push({
			statement: at,
			rule: 'filler_line',
			message:
				'This line is not specific to this request (a token or wallet being a proxy, an unknown log, that it is sent to the network): leave it out. Two lines are fine.',
			style: true
		});
	}
	if (index === 0 && context.action) {
		const words = EXPLAIN_LOCALES[locale].actions[context.action];
		if (words && !words.test(text)) {
			out.push({
				statement: at,
				rule: 'action_unsaid',
				message: `The first line says in plain words what the request does (its main item is a ${context.action}: a swap, a permission, an order, a delegation, a sign-in…), not only that it is signed and sent; that may be a clause, never the point.`,
				style: true
			});
		}
	}
	if (context.addresses?.length) {
		const allowed = new Set(context.addresses.map((a) => a.toLowerCase()));
		const risky = haystack(items.filter((i) => i.group === 'risk' || i.group === 'undetermined'));
		const hops = named.filter((a) => !allowed.has(a) && !risky.toLowerCase().includes(a));
		if (hops.length > 0) {
			out.push({
				statement: at,
				rule: 'internal_hop',
				message: `${[...new Set(hops)].join(', ')} is not a party of this request (a hop inside the run, such as a wrapped token or a pool): leave it out.`,
				style: true
			});
		}
	}
	for (const p of styleOf(text, index === 0, locale, {
		part,
		citesRisk: items.some((i) => i.group === 'risk' || i.group === 'undetermined'),
		maxAddresses: together ? 3 : PLAIN.addresses
	})) {
		out.push({ statement: at, rule: p.rule, message: p.message, style: true });
	}
	return {
		statement: { text, cites: ids, basis: weakest(items.map((i) => i.basis)) },
		violations: out
	};
}

export interface Reviewed {
	lines: Statement[];
}

/**
 * Strict: every violation, line by line. `accepted` only when there are none;
 * `statements` is every line as it would be kept, accepted or not (null if the
 * output is malformed). `context` is what the gist tells (see ReviewContext); a
 * list is taken as the ticket's amounts.
 */
export function review(
	raw: unknown,
	items: EvidenceItem[],
	locale: ExplainLocaleCode = 'en',
	reviewContext: ReviewContext | string[] = {}
): { violations: Violation[]; accepted: Reviewed | null; statements: Reviewed | null } {
	const context = contextOf(reviewContext);
	const shaped = shapeOf(raw);
	if (!shaped || (shaped.lines.length === 0 && !reviewContextHasBrief(reviewContext))) {
		return {
			violations: [
				{
					statement: null,
					rule: 'malformed',
					message: 'Submit {lines: [1 to 3 × {text, cites}]}.'
				}
			],
			accepted: null,
			statements: null
		};
	}
	const byId = new Map(items.map((item) => [item.id, item]));
	const violations: Violation[] = [];
	const lines = shaped.lines.map((raw, i) => {
		const { statement, violations: found } = examine(raw, 'lines', i, byId, locale, {
			...context,
			lastIndex: shaped.lines.length - 1
		});
		violations.push(...found);
		return statement;
	});
	if (lines.length > MAX_LINES) {
		violations.push({
			statement: 'lines',
			rule: 'plain_count',
			message: `${lines.length} lines: at most ${MAX_LINES}. Keep what adds most.`,
			style: true
		});
	}
	// A risk specific to this request is not left out to sound reassuring.
	const risks = items.filter(
		(i) => i.group === 'risk' && !isGeneric(i) && !(context.filler ?? []).includes(i.id)
	);
	const cited = new Set(lines.flatMap((s) => s.cites));
	const told =
		risks.some((i) => cited.has(i.id)) || (context.notes ?? []).some((id) => cited.has(id));
	// With a brief, its watch lines already show them: a line may explain one, need not.
	if (risks.length > 0 && !told && !context.brief) {
		violations.push({
			statement: null,
			rule: 'risk_untold',
			message: `The report names risks specific to this request (${risks.map((i) => `${i.id} ${i.label}`).join('; ')}): say the most important in a line, citing it.`,
			style: true
		});
	}
	if (lines.length < 2 && context.action) {
		violations.push({
			statement: 'lines',
			rule: 'plain_count',
			message:
				'One line: write two or three (what it is, what the other side can do, what is worth knowing).',
			style: true
		});
	}
	const values = lines.flatMap((l) => amountsIn(l.text).map((a) => a.value));
	const run = context.run ?? [];
	if (run.length > 0 && !values.some((v) => run.some((r) => v === r || isTruncation(v, r)))) {
		violations.push({
			statement: null,
			rule: 'run_untold',
			message: `Say what the test run returned (${run.join(', ')}, cut short after "about" / "约" is fine), in a line citing that row.`,
			style: true
		});
	}
	const controllers = (context.control ?? []).map((a) => a.toLowerCase());
	if (
		controllers.length > 0 &&
		!lines.some((l) => controllers.some((a) => l.text.toLowerCase().includes(a)))
	) {
		violations.push({
			statement: null,
			rule: 'control_untold',
			message: `Control changes hands here (to ${context.control!.join(', ')}): say who gains it, in one line.`,
			style: true
		});
	}
	const counts = context.counts ?? [];
	// The brief states a group's count itself.
	if (!context.brief && counts.length > 0 && !values.some((v) => counts.includes(v))) {
		violations.push({
			statement: null,
			rule: 'group_untold',
			message: `The gist groups items (${counts.join(', ')} alike): say how many in one line.`,
			style: true
		});
	}
	// A line whose every claim is already on the card, or in another line, adds nothing:
	// fewer lines are better (1–3 is a ceiling). The line with the least of its own goes first.
	if (context.card?.length) {
		const order = lines
			.map((l, i) => ({ i, own: claimsOf(l.text, locale) }))
			.sort(
				(a, b) => a.own.rest.length + a.own.names.length - (b.own.rest.length + b.own.names.length)
			);
		const dropped = new Set<number>();
		for (const { i } of order) {
			const others = lines.filter((_, j) => j !== i && !dropped.has(j)).map((l) => l.text);
			const onCard = repeats(lines[i].text, context.card, locale);
			if (onCard || repeats(lines[i].text, [...context.card, ...others], locale)) {
				dropped.add(i);
				violations.push({
					statement: `lines[${i}]`,
					rule: onCard ? 'repeats_card' : 'repeats_line',
					message: onCard
						? 'Everything it says is already on the card above: leave it out.'
						: 'Everything it says is already on the card or in another line: leave it out.',
					style: true
				});
			}
		}
	}
	// The point first: when the run changes who controls an account or its code (an
	// implementation slot, owners, a guard), some line says so.
	const control = items.filter(
		(i) => i.basis === 'Simulated' && CONTROL_CHANGE.test(`${i.label} ${i.text}`)
	);
	if (
		control.length &&
		!lines.some((l) => l.cites.some((id) => control.some((c) => c.id === id)))
	) {
		violations.push({
			statement: null,
			rule: 'point_unsaid',
			message: `The run changes control (${control.map((c) => `${c.id} ${c.label}`).join('; ')}): one line says what that means, citing it, before anything else.`,
			style: true
		});
	}
	// The same clause in two lines ("…，模拟显示它能动用你全部 USDC"): the later one repeats.
	const clauses = (t: string) =>
		t
			.split(/[，,；;。.:：]/)
			.map((c) => c.replace(/\s+/g, '').toLowerCase())
			.filter((c) => c.length >= 8);
	lines.forEach((l, i) => {
		if (!context.card?.length) return;
		const seen = new Set(lines.slice(0, i).flatMap((e) => clauses(e.text)));
		if (clauses(l.text).some((c) => seen.has(c))) {
			violations.push({
				statement: `lines[${i}]`,
				rule: 'repeats_clause',
				message: 'It ends with a clause an earlier line already says: say it once.',
				style: true
			});
		}
	});
	// A call the core has no reading for: what it does with the user's assets, per its
	// source, is the one line that must be tried (and dropped only if the source does not say).
	if (context.mustSayFunction) {
		const says = lines.some((l) => {
			const cited = l.cites.flatMap((id) => byId.get(id) ?? []);
			const c = claimsOf(l.text, locale).concepts;
			return (
				cited.some((i) => i.group === 'source' && i.basis !== 'Inconclusive') &&
				(['pays', 'grants', 'swaps', 'subscribes', 'revokes', 'holds'] as const).some((k) =>
					c.has(k)
				)
			);
		});
		if (!says) {
			violations.push({
				statement: null,
				rule: 'function_unsaid',
				message:
					'This calls a function the card cannot read: line 1 says what it does with your assets (pays whom, grants what, subscribes to what), per its source, citing those lines; leave it out only if the source does not say.',
				style: true
			});
		}
	}
	const statements: Reviewed = { lines };
	return { violations, accepted: violations.length === 0 ? statements : null, statements };
}

/**
 * Deterministic repairs that change no sentence: a token symbol, or a name or
 * address of the gist's parties, that the line uses but its cites do not hold
 * gets the item that holds it added to its cites
 * (the strongest such item; one from a test run only if the line says so), so
 * both checks then judge the line against that item too; and of more than
 * MAX_LINES lines, the first two and the first later one citing a risk (else
 * the third) are kept. Anything else is left for the writer to fix.
 */
export function mend(
	raw: unknown,
	items: EvidenceItem[],
	gist: { names?: string[]; addresses?: string[]; wanted?: string[] } = {}
): unknown {
	const shaped = shapeOf(raw);
	if (!shaped) return raw;
	const byId = new Map(items.map((i) => [i.id, i]));
	const rank = (b: EvidenceItem['basis']) => WEAKNESS.indexOf(b);
	const lines = shaped.lines.map((line) => {
		const cites = [...new Set(line.cites.map((c) => c.trim().toUpperCase()))];
		const cited = cites.flatMap((id) => byId.get(id) ?? []);
		const text = line.text.replace(INVISIBLE, '');
		const saysRun = Object.values(EXPLAIN_LOCALES).some((l) => l.simulated.test(fold(text)));
		for (const sym of unknownSymbols(text.replace(SHORT_ADDRESS, ' '), haystack(cited))) {
			const naming = items
				.filter((i) => !isGeneric(i) && !isQuoted(i) && symbolIn(sym, i))
				.filter((i) => saysRun || i.basis !== 'Simulated')
				.sort((a, b) => rank(a.basis) - rank(b.basis));
			if (naming[0] && cites.length < MAX_CITES) cites.push(naming[0].id);
		}
		// A name or an address of the gist's parties the line uses, held by no cited item:
		// the strongest item that holds it (the verifier then judges the line against it too).
		const hay = () => haystack(cites.flatMap((id) => byId.get(id) ?? [])).toLowerCase();
		const used = [
			...(gist.names ?? []).filter((n) => n.length > 2 && text.includes(n)),
			...(gist.addresses ?? []).filter((a) => text.toLowerCase().includes(a.toLowerCase()))
		];
		for (const value of used) {
			if (hay().includes(value.toLowerCase())) continue;
			const holder = items
				.filter(
					(i) =>
						!isGeneric(i) &&
						!isQuoted(i) &&
						haystack([i]).toLowerCase().includes(value.toLowerCase())
				)
				.filter((i) => saysRun || i.basis !== 'Simulated')
				.sort((a, b) => rank(a.basis) - rank(b.basis))[0];
			if (holder && cites.length < MAX_CITES) cites.push(holder.id);
		}
		return { text: line.text, cites };
	});
	if (lines.length <= MAX_LINES) return { lines };
	// The third line kept: one giving what the gist wants said (a group's count, a test run's
	// return), else one citing a risk, else the third.
	const rest = lines.slice(MAX_LINES - 1);
	const wanted = gist.wanted ?? [];
	const giving = rest.find((l) =>
		amountsIn(l.text).some((a) => wanted.some((w) => a.value === w || isTruncation(a.value, w)))
	);
	const risky = rest.find((l) => l.cites.some((id) => byId.get(id)?.group === 'risk'));
	return { lines: [...lines.slice(0, MAX_LINES - 1), giving ?? risky ?? lines[MAX_LINES - 1]] };
}

const symbolIn = (sym: string, i: EvidenceItem) =>
	new RegExp(`(?<![A-Za-z0-9])${literal(sym)}(?![A-Za-z0-9])`).test(haystack([i]));

/** One statement against every rule (for statements built by code, such as gist templates). */
export function examineStatement(
	raw: RawStatement,
	items: EvidenceItem[],
	locale: ExplainLocaleCode = 'en',
	index = 0,
	context: ReviewContext | string[] = {}
): { statement: Statement; violations: Violation[] } {
	return examine(
		raw,
		'lines',
		index,
		new Map(items.map((i) => [i.id, i])),
		locale,
		contextOf(context)
	);
}

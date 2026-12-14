/**
 * Does a line say anything the card above it, or another line, does not? A deterministic
 * reading of claims: the names, numbers and identifiers it uses, the few concepts it
 * asserts (fails, nothing changes, pays, grants, unlimited, no expiry, off-chain, swaps,
 * subscribes, likely-before), and whatever words remain. A line is a repeat when every
 * one of those is already in the reference: it adds nothing to read.
 */
import type { ExplainLocaleCode } from './locales.ts';
import { byLang, EXPLAIN_KEYS } from '#lib/explain/lang.ts';

export type Concept =
	| 'fails'
	| 'nothing_changes'
	| 'pays'
	| 'grants'
	| 'unlimited'
	| 'no_expiry'
	| 'off_chain'
	| 'swaps'
	| 'subscribes'
	| 'likely_before'
	| 'no_code'
	| 'revokes'
	| 'no_balance_change'
	| 'changes_control'
	| 'approved_fill'
	| 'holds';

const CONCEPTS: Record<Concept, Record<ExplainLocaleCode, RegExp>> = {
	approved_fill: {
		en: /\bonly (?:the offerer|you)\b[^.;]{0,60}\b(?:approv\w*|zone)\b|\bzone\b[^.;]{0,30}\bapprov\w*/gi,
		zh: /(?:只有|仅)(?:挂单人|你)[^。；]{0,30}批准|(?:zone|区域)[^。；]{0,12}批准|批准的人/g,
		'zh-TW':
			/(?:只有|僅)(?:掛單方|掛單人|你)[^。；]{0,30}(?:同意|核准|批准|確認)|(?:zone|區域)[^。；]{0,12}(?:同意|核准|批准)|(?:同意|核准|批准)的人/g
	},
	changes_control: {
		en: /\bimplementation\b[^.;]{0,90}\b(?:switch|chang|replac|becom)\w*|\b(?:switch|chang|replac)\w* (?:its|the) implementation\b|\bcontrol\w*\b/gi,
		zh: /实现[^。；]{0,90}(?:换成|改成|变成|替换|换掉)|控制权|改变控制|换掉实现/g,
		'zh-TW': /實作(?:合約)?[^。；]{0,90}(?:換成|改成|變成|替換|換掉)|控制權|改變控制|換掉實作/g
	},
	fails: {
		en: /\b(?:revert\w*|fail\w*|does not succeed|will not succeed)\b/gi,
		zh: /回滚|失败|报错|不会成功|报出/g,
		'zh-TW': /回滾|失敗|報錯|出錯|不會成功|全部不會生效/g
	},
	nothing_changes: {
		en: /\bas it stands\b|\bwould not (?:go through|happen|move|be (?:sent|charged|paid))\b|\bnothing (?:moves|happens|is (?:sent|charged|paid))\b|\bno (?:money|tokens?) (?:moves?|leaves?)\b/gi,
		zh: /照现在的样子|不会(?:真的)?(?:扣款|付款|发生|转出|生效|成交|动)|付款不会发生|什么都不会/g,
		'zh-TW':
			/照(?:目前|現在)的(?:樣子|情況)|不會(?:真的)?(?:扣款|付款|發生|轉出|生效|成交|動)|付款不會發生|什麼都不會|都不會發生/g
	},
	pays: {
		en: /\b(?:pay\w*|charg\w*|transfer\w*|send\w*|debit\w*|takes? .{0,12}from you|mov\w* .{0,40}\bout|sweep\w*|drain\w*)\b/gi,
		zh: /扣款|付款|转出|转走|支付|划给|付给|扣/g,
		'zh-TW': /扣款|付款|轉出|轉走|支付|劃給|付給|匯給|扣/g
	},
	grants: {
		// "Move" is a permission only as one ("may move your USDC"); "443 USDC moves from A to B" is
		// a movement (round 8: a mined bundle's sentence refused as granting something).
		en: /\b(?:allow\w*|approv\w*|permission|allowance|spend\w*|(?:may|can|could|to)\s+move\w*|lets?\s+\S+\s+move\w*)\b/gi,
		zh: /授权|额度|动用|权限/g,
		'zh-TW': /授權|額度|動用|權限/g
	},
	unlimited: {
		en: /\b(?:unlimited|no (?:limit|cap)|any amount|all (?:of )?(?:your|that|the|this)(?: \w+)?(?: you hold)?|all (?:of )?your)\b/gi,
		// (全部 of a holding, "你全部的 USDC"; not "全部进入 X", all of it arriving.)
		zh: /无上限|无限|不设上限|没有上限|数额不限|全部(?:的)?\s*(?=[A-Z]|代币)|任意数量/g,
		'zh-TW': /無上限|無限|不設上限|沒有上限|全部(?:的)?\s*(?=[A-Z]|代幣)|任意數量/g
	},
	no_expiry: {
		en: /\bno expiry\b|\bnever expires?\b|\bwithout (?:an )?expiry\b|\b(?:neither|no)(?: \w+)? (?:has|have) an expiry\b|\buntil (?:you )?revoke\w*|\buntil (?:it is )?revoked\b/gi,
		zh: /没有到期时间|直到(?:你)?撤销|永不过期|一直有效/g,
		'zh-TW': /沒有到期時間|沒有期限|直到(?:你)?撤銷|永不過期|不會過期|一直有效/g
	},
	off_chain: {
		en: /\boff-chain\b|\bonly a signature\b/gi,
		zh: /链下|只是签名/g,
		'zh-TW': /鏈下|鏈外|只是(?:一個)?簽名/g
	},
	swaps: {
		en: /\bswap\w*\b|\bexchang\w*\b/gi,
		zh: /兑换|换成|换到/g,
		'zh-TW': /兌換|換成|換到|換取/g
	},
	// What a lending, staking or vault call does with the user's assets.
	holds: {
		en: /\b(?:borrow\w*|lend\w*|deposit\w*|stak(?:e|es|ed|ing)|mint\w*|burn\w*|withdraw\w*|redeem\w*|suppl(?:y|ies|ied|ying)|repa(?:y|ys|id|ying)|credit\w*)\b/gi,
		zh: /借入|借出|存入|质押|铸造|销毁|取出|赎回|偿还|记到你/g,
		'zh-TW': /借入|借出|存入|質押|鑄造|銷毀|取出|提領|贖回|償還|記到你/g
	},
	subscribes: {
		en: /\bsubscri\w*\b|\bmembership\b/gi,
		zh: /订阅|会员/g,
		'zh-TW': /訂閱|會員/g
	},
	no_balance_change: {
		en: /\bbalances? (?:do(?:es)? not|don't|did not|never) change\b|\bbalances? (?:stay|stays|remain|remains) (?:the same|unchanged|as (?:they|it) (?:are|is|were|was))\b|\bno balances? changes?\b|\bbalances? (?:are |is |were |was )?unchanged\b/gi,
		zh: /余额(?:都)?(?:没有|没|未)(?:变化|变)|余额不变|没有资产转出/g,
		'zh-TW':
			/餘額(?:都)?(?:沒有|沒|未)(?:任何)?(?:變化|變動|改變|變)|餘額不變|沒有資產轉出|沒有轉出任何資產/g
	},
	revokes: {
		en: /\brevok\w*|\btak\w* back\b|\bsets? .{0,90}?\bto (?:0|zero)\b|\bback to (?:0|zero)\b|\bno longer\b/gi,
		zh: /收回|撤销|撤回|设(?:回|成|为)\s*0|清零|归零|不能再/g,
		'zh-TW': /收回|撤銷|撤回|取消授權|設(?:回|成|為)\s*0|清零|歸零|不能再/g
	},
	no_code: {
		en: /\bno (?:contract )?code\b|\bnot a contract\b|\b(?:an? )?(?:ordinary|plain) account\b/gi,
		zh: /没有(?:合约)?代码|不是合约|普通账户|一般账户/g,
		'zh-TW': /沒有(?:合約)?(?:程式碼|代碼)|不是合約|普通帳戶|一般帳戶/g
	},
	likely_before: {
		en: /\b(?:probably|likely)\b[^.;]{0,40}\b(?:before|already|once)\b/gi,
		zh: /很可能[^。；]{0,20}(?:过|已经)/g,
		'zh-TW': /很可能[^。；]{0,20}(?:過|已經)/g
	}
};
/** What one concept says along with it. */
const IMPLIES: Partial<Record<Concept, Concept[]>> = {
	revokes: ['grants'],
	fails: ['nothing_changes'],
	off_chain: ['nothing_changes']
};

/** Words that carry no claim: grade markers, attributions, filler. */
const MARKERS: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:in (?:a|the|this) (?:test run|simulation)|the source (?:shows|says)|according to the source|per (?:the|its) source|this (?:request|call|transaction)|it|this|that|the|a|an|and|so|but|which|with|when|would|will|is|are|was|be|of|to|for|from|on|in|at|by|as|its|your|you|there|then|also|only|just|here|now|each|every|both|neither|either|lets?|holds?|held|still|though|later|can|could|may|might|has|have|had|does|do|their|they|them|those|these|any|all|that|yet|been|being|into|onto|over|after|before|once|block|there|though)\b/gi,
	zh: /按合约源码|源码显示|源码里|模拟中|模拟显示|模拟里|这次模拟|这笔请求|这次调用|这笔交易|这个|这笔|它|的|了|是|就|会|也|都|把|被|在|和|与|或|及|你|你的|而|所以|因为|如果|但|这|那|正是这样|这样|不过|之后|以后|仍然|仍|可能|还|这个地址|地址|上面|上|执行后|执行时/g,
	'zh-TW':
		/依合約原始碼|根據合約原始碼|原始碼顯示|原始碼中|原始碼裡|模擬中|模擬顯示|模擬裡|這次模擬|這筆請求|這次呼叫|這個呼叫|這筆交易|這個|這筆|這項|這張|它|的|了|是|就|會|也|都|把|被|在|和|與|或|及|你|你的|而|所以|因為|如果|若|但|這|那|正是這樣|這樣|不過|之後|以後|仍然|仍|可能|還|這個地址|地址|上面|上|執行後|執行時/g
};
const NAME =
	/`[^`]+`|0x[0-9a-fA-F]{6,}|(?<![A-Za-z0-9_])(?:_[A-Za-z0-9_]+|[a-z]+[A-Z][A-Za-z0-9_]*|[A-Z][A-Za-z0-9_]*[A-Z0-9][A-Za-z0-9_]*|[A-Z][a-z]+[A-Z]\w*)(?:\(\))?|\d[\d,.]*/g;

export interface Claims {
	names: string[];
	concepts: Set<Concept>;
	/** Remaining content: English words, or Chinese character pairs. */
	rest: string[];
}

/** Chinese content as character pairs (one character on its own stays one). */
const hanPairs = (rest: string) =>
	(rest.match(/[㐀-鿿]+/g) ?? []).flatMap((run) =>
		run.length === 1 ? [run] : Array.from({ length: run.length - 1 }, (_, i) => run.slice(i, i + 2))
	);

export function claimsOf(text: string, locale: ExplainLocaleCode): Claims {
	let rest = text;
	const concepts = new Set<Concept>();
	for (const [c, re] of Object.entries(CONCEPTS) as [
		Concept,
		Record<ExplainLocaleCode, RegExp>
	][]) {
		// Its own language first, then every other served one (a phrase in another language counts).
		for (const loc of [locale, ...EXPLAIN_KEYS.filter((l) => l !== locale)]) {
			const r = new RegExp(re[loc].source, re[loc].flags);
			if (r.test(rest)) {
				concepts.add(c);
				for (const i of IMPLIES[c] ?? []) concepts.add(i);
				rest = rest.replace(new RegExp(re[loc].source, re[loc].flags), ' ').replace(/\s+/g, ' ');
			}
		}
	}
	// An address is one name, however it is written (in full, or shortened on the card).
	const names = [...rest.matchAll(NAME)].map((m) => {
		const n = m[0].replace(/[`()]/g, '').replace(/,/g, '').toLowerCase();
		return /^0x[0-9a-f]{6,}/.test(n) ? n.slice(0, 8) : n;
	});
	rest = rest.replace(NAME, ' ');
	rest = rest.replace(MARKERS[locale], ' ');
	const words = byLang(locale, {
		zh: hanPairs(rest),
		'zh-TW': hanPairs(rest),
		en: rest.toLowerCase().match(/[a-z]{4,}/g) ?? []
	});
	return { names, concepts, rest: words };
}

/** Is every claim of `line` already in `reference` (the card's text, other lines)? */
export function repeats(line: string, reference: string[], locale: ExplainLocaleCode): boolean {
	const own = claimsOf(line, locale);
	if (!own.names.length && !own.concepts.size && !own.rest.length) return false;
	const ref = reference.map((r) => claimsOf(r, locale));
	const refText = reference.join('\n').toLowerCase();
	const shortRef = refText.replace(/0x([0-9a-f]{6})[0-9a-f]*(?:…[0-9a-f]+)?/g, '0x$1');
	const names = new Set(ref.flatMap((r) => r.names));
	const concepts = new Set(ref.flatMap((r) => [...r.concepts]));
	const rest = new Set(ref.flatMap((r) => r.rest));
	if (!own.names.every((n) => names.has(n) || refText.includes(n) || shortRef.includes(n)))
		return false;
	if (![...own.concepts].every((c) => concepts.has(c))) return false;
	if (!own.rest.length) return true;
	const known = own.rest.filter((w) => rest.has(w) || refText.includes(w)).length;
	return known / own.rest.length >= 0.8;
}

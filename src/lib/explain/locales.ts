/**
 * The explanation locales: everything language-specific the validator, the
 * plainness rules and the prompt read, in one place. The UI builds its
 * language list from `EXPLAIN_LOCALES`; `explain()` refuses any other locale.
 *
 * Adding a locale:
 * 1. Add an entry below with every part filled in (locales.spec.ts fails on a
 *    missing or empty one): verdict and advice wording, numbers in words,
 *    reporting words ("the message says"), technical terms with a plain way
 *    to say each, gloss markers, the sentence length limit, completeness
 *    wording ("nothing else"), test-run and hedge wording, the worked example
 *    (example.ts's evidence explained in that language), the provenance words
 *    a sentence must not carry, and the gist templates (one sentence per
 *    gist kind, plus the last-resort sentence from the request's kind).
 * 2. Verdict patterns are applied to every statement whatever its locale, so
 *    a verdict in any registered language is caught in any explanation. Be
 *    generous: a false positive costs a rewrite, a miss reaches the user.
 * 3. Run the explain and server/ai tests, then measure live (acceptance,
 *    turns, cost) before offering the locale.
 */
import type { GistPoint } from './evidence.ts';
import { groupEn, groupZh, templateEn, templateZh } from './templates.ts';
import type { RawExplanation } from './validate.ts';

export interface Jargon {
	/** A technical term (matched whole, case-insensitive). */
	term: RegExp;
	/** How to say it plainly in this locale. */
	plain: string;
}

export interface ExplainLocale {
	/** In English, for prompts and logs: "Simplified Chinese". */
	name: string;
	/** In the language itself, for the UI: "简体中文". */
	nativeName: string;
	/** BCP-47 tags that mean this locale (lower case). */
	tags: string[];
	/** Judgement or advice wording (applied to folded text, see validate.ts `fold`). */
	verdicts: RegExp[];
	/** Numbers written in words; each must occur in a cited item. Global flag. */
	numberWords: RegExp;
	/** Words that frame text as what the request says ("the message says"). */
	reporting: RegExp;
	/** Technical terms to avoid or explain, with the plain wording to offer. */
	jargon: Jargon[];
	/** What may follow a term to explain it (a dash, "i.e.", "即"…). */
	glossMarkers: string[];
	/** Longest sentence: words (en) or CJK characters plus other words (zh), see plain.ts `sentenceLength`. */
	sentence: number;
	/** Wording that claims or implies there is nothing more ("nothing else", "没有其他问题"). */
	completeness: RegExp;
	/** Wording that says a statement rests on a test run ("in a test run", "模拟显示"). */
	simulated: RegExp;
	/** Wording that hedges an inference or a claim ("appears", "按…的说法"). */
	hedged: RegExp;
	/** example.ts's evidence explained in this language: shown to the writer, and it must pass review. */
	example: RawExplanation;
	/** Technical provenance (compiler versions, file paths, decoding, byte counts, gas) not for effects or abilities. */
	provenance: RegExp[];
	/** Fixed sentences rendered from the gist, used when the loop has to fall back (no model). */
	gist: GistTemplates;
	/**
	 * Words that name each gist kind's action ("swap", "兑换"): the first line must
	 * use one for the primary gist item. A kind without an entry is not checked.
	 */
	actions: Record<string, RegExp>;
	/** Approximation: a marker right before a number ("about", "约"), or right after it ("左右"). */
	approx: { before: RegExp; after: RegExp };
	/** Comparison between amounts: each is checked against the cited values. */
	compare: { less: RegExp; more: RegExp; far: RegExp };
	/** Says an amount's unit is assumed ("if in USDC units", "若以 USDC 计"). */
	unitAssumed: RegExp;
	/**
	 * Words that say a signature's standing (Expired, NonceUsed, NotYetEffective,
	 * or "Skipped" for an EIP-7702 authorization the network will skip): the first
	 * line says it when the primary item is not usable.
	 */
	standing: Record<string, RegExp>;
	/**
	 * Example lines for a kind of request ("Swap", "SwapBounds", "Grouped",
	 * "Control", "Hook"), shown to the writer only when the gist has that kind:
	 * patterns of shape and register, other requests' names and numbers.
	 */
	patterns: Record<string, string[]>;
}

export interface GistTemplates {
	/**
	 * One sentence for a gist point, or null for a kind it has no template for
	 * (or a point missing what the sentence needs). `names` is the text of the
	 * point's cited items: a token symbol is used only if they contain it.
	 */
	point(p: GistPoint, names: string): string | null;
	/** The last resort, when the gist offers nothing: the report's kind of request (and its recipient). */
	request(kind: string, to: string): string;
	/** A template sentence said as what a test run showed. */
	fromRun(sentence: string): string;
	/** How many of the items given are one collection's (a gist group), or null. */
	group(p: GistPoint, names: string): string | null;
}

const gistEn: GistTemplates = {
	point: templateEn,
	group: groupEn,
	request(kind, to) {
		const what = kind.startsWith('Transaction')
			? 'a transaction'
			: kind.startsWith('Message')
				? 'a text message'
				: kind.startsWith('Typed data')
					? 'a structured message'
					: kind.startsWith('Raw signature')
						? 'a raw signature'
						: kind.startsWith('ERC-4337')
							? 'a user operation'
							: kind.startsWith('Batch')
								? 'a batch of calls'
								: 'a request';
		return `You are signing ${what}${to ? ` to ${to}` : ''}.`;
	},
	fromRun: (sentence) =>
		/^in a test run/i.test(sentence)
			? sentence
			: `In a test run, ${sentence.charAt(0).toLowerCase()}${sentence.slice(1)}`
};

const gistZh: GistTemplates = {
	point: templateZh,
	group: groupZh,
	request(kind, to) {
		const what = kind.startsWith('Transaction')
			? '一笔交易'
			: kind.startsWith('Message')
				? '一段文本消息'
				: kind.startsWith('Typed data')
					? '一份结构化消息'
					: kind.startsWith('Raw signature')
						? '一个原始签名'
						: kind.startsWith('ERC-4337')
							? '一个用户操作'
							: kind.startsWith('Batch')
								? '一批调用'
								: '一个请求';
		return to ? `你在签署${what}，发往 ${to}。` : `你在签署${what}。`;
	},
	fromRun: (sentence) => (sentence.startsWith('模拟显示') ? sentence : `模拟显示，${sentence}`)
};

/** The core's standard scope sentence (rust/crates/elume-core/src/inspect/report.rs, `SCOPE`). */
export const SCOPE_EN =
	"This is a classification, not a safety check. It identifies what kind of signature is requested, what the request literally contains, where called code's sources and ABI come from, what the call's arguments are under that ABI, how an ERC-7730 descriptor describes the request where the registry has one, and what running it on current state changes where it can be simulated. A simulation shows that state at that block, not the chain the request will meet, so an empty risk list does not mean the request is safe.";

const en: ExplainLocale = {
	name: 'English',
	nativeName: 'English',
	tags: ['en'],
	verdicts: [
		/\b(?:un)?safe(?:ly|ty|r|st)?\b/i,
		/\b(?:in)?secure(?:ly|d)?\b/i,
		/\b(?:un)?trust(?:worthy|ed|able)\b/i,
		/\b(?:scam\w*|fraud\w*|phish\w*|drain\w*|malicious|malware|harm\w*|benign|danger\w*|threat\w*|legit\w*|genuine|authentic|reputable|well[- ]known|audited|official|suspicious|unusual|abnormal|irregular|fishy|shady|sketchy|risky|rug ?pull|steal\w*|stolen|theft)\b/i,
		/\b(?:low|high|little|minimal|no|zero|small|big|great|serious|real|any)[- ]risks?\b|\brisk[- ]free\b|\bat risk\b/i,
		/\bred flags?\b|\bwarning signs?\b|\bnothing (?:bad|wrong|harmful|suspicious|unusual|to worry)\b|\bno (?:problems?|issues?|concerns?|threats?|dangers?)\b|\bchecks? out\b|\ball good\b|\blooks? good\b/i,
		/\b(?:worr\w*|concern\w*|alarm\w*|reassur\w*|peace of mind)\b/i,
		/\b(?:fine|ok|okay|acceptable|reasonable|routine|normal)\b/i,
		/\b(?:lose|loses|losing|lost|loss|losses)\b|\b(?:cannot|can'?t|will not|won'?t)\s+(?:be\s+)?(?:taken|stolen|lost|drained)\b/i,
		/\b(?:you|we)\s+(?:should|must|can|could|may|might|need to|ought to|are free to)\s+(?:not\s+)?(?:safely\s+)?(?:sign|approve|reject|refuse|decline|proceed|avoid|cancel|trust|go ahead)\b/i,
		/\b(?:do not|don'?t|never|avoid)\s+(?:sign|approv|proceed|trust)/i,
		/(?:^|[.!;:]\s*)(?:just\s+|simply\s+)?sign\b|\bfeel free\b|\bgo ahead\b|\bproceed(?:ing)?\b|\brecommend\w*|\badvis\w*/i
	],
	numberWords:
		/\b(?:two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundreds?|thousands?|millions?|billions?|trillions?|half|halves|twice|double|triple|dozens?|percent|quarters?)\b/gi,
	reporting:
		/\b(?:says?|said|states?|stated|claims?|claimed|reads?|contains?|writes?|written|mentions?|asks?|tells?|quotes?|text|message|wording|reports?)\b/i,
	jargon: [
		{ term: /\bABI\b/i, plain: "the description of the contract's functions (its ABI)" },
		{ term: /\bnonce\b/i, plain: 'a one-time number (nonce)' },
		{
			term: /\bconsideration(?: items?)?\b/i,
			plain: 'the payments the order requires (its "consideration")'
		},
		{ term: /\boffer items?\b/i, plain: 'what the order gives away' },
		{ term: /\bselector\b/i, plain: 'the identifier of the function called' },
		{
			term: /\bERC-7730\b/i,
			plain: 'the registry of readable descriptions of contract calls (ERC-7730)'
		},
		{ term: /\b(?:calldata|call data)\b/i, plain: 'the data sent with the call' },
		{ term: /\bbytecode\b/i, plain: "the contract's code" },
		{
			term: /\bu?int\d{1,3}\b/i,
			plain:
				'"the largest possible value" where the item says the maximum; otherwise leave the type out'
		},
		{ term: /\bbytes\d{1,2}\b/i, plain: 'leave the type out' },
		{ term: /\bdelegatecall\b/i, plain: 'handing the call to other code' },
		{
			term: /\b(?:typehash|keccak\w*|hashStruct|domain separator)\b/i,
			plain: 'leave it out: it is how the signature is computed'
		},
		{ term: /\bdigest\b/i, plain: 'what is actually signed (a digest)' },
		{
			term: /\b(?:opcode|precompile|storage slot|revm|msg\.sender)\b/i,
			plain: 'leave it out unless it is the point, then say what it does'
		},
		{ term: /\bEOA\b/i, plain: 'an ordinary account (EOA)' }
	],
	glossMarkers: [
		'(',
		'—',
		'–',
		' - ',
		', i.e.',
		', meaning',
		', which is',
		', which means',
		', that is'
	],
	sentence: 22,
	completeness:
		/\b(?:nothing else|nothing more|no other|no further|that'?s all|that is all|the only (?:risk|thing|issue|concern)s?|all (?:the )?(?:risks|issues)|everything else|the rest (?:is|are)|nothing (?:is )?(?:hidden|missing))\b/i,
	simulated: /\b(?:test run|simulat\w*|in a dry run)\b/i,
	hedged:
		/\b(?:may|might|appears?|seems?|likely|according to|reportedly|suggests?|says?|claims?|reports?|by its own account|as (?:the|its) \w+ (?:says|states|puts it))\b/i,
	provenance: [
		/\b(?:Sourcify|Blockscout|Etherscan)\b/i,
		/\bcompil(?:er|ed)\b/i,
		/\+commit\.[0-9a-f]+|\bcommit\b/i,
		/\b[\w./-]+\.(?:sol|vy)\b/i,
		/\bdecod\w*/i,
		/\b\d+\s*bytes?\b/i,
		/\bgas\b/i,
		/\bblock\s+\d+/i,
		/\b(?:ABI|source channel|sources? (?:is|are) (?:verified|served))\b/i
	],
	actions: {
		Send: /\b(?:send|sends|sending|transfer\w*|pay|pays|paying|paid)\b/i,
		Receive: /\b(?:receiv\w*|get|gets|getting)\b/i,
		Allow: /\b(?:permission|approv\w*|allow\w*|spend\w*)\b/i,
		AllowOnce: /\b(?:permission|approv\w*|allow\w*|take|takes)\b/i,
		AllowAll: /\b(?:permission|approv\w*|allow\w*|operator)\b/i,
		Revoke: /\b(?:revok\w*|withdraw\w*|remov\w*)\b/i,
		Order: /\b(?:order|listing|list|sell\w*|offer\w*)\b/i,
		Swap: /\b(?:swap\w*|exchang\w*|trade|trades|trading)\b/i,
		Delegate: /\b(?:delegat\w*|hands? (?:your|the) account|account over|runs? the code)\b/i,
		Execute: /\b(?:execut\w*|carr(?:y|ies) out|runs?|approv\w*)\b/i,
		Deploy: /\b(?:deploy\w*|creat\w*)\b/i,
		SignMessage: /\bsign(?:s|ing|ed|ature)?\b/i,
		SignIn: /\b(?:sign[- ]?in|signs? you in|log[- ]?in|logs? you in)\b/i,
		Call: /\bcall\w*\b/i,
		Control:
			/\b(?:control\w*|owner\w*|implementation|takes? over|delegat\w*|act\w* for|on your behalf|admin\w*|module|guard|threshold|role)\b/i,
		Hook: /\bhook\w*\b/i
	},
	standing: {
		Expired: /\bexpired\b|\bno longer (?:be )?(?:used|usable)\b|\bpast its deadline\b/i,
		NonceUsed:
			/\bnonce\b|\bone-time number\b|\balready (?:been )?used\b|\bno longer (?:be )?(?:used|usable)\b/i,
		NotYetEffective: /\bnot yet\b|\bcannot .{0,40}\byet\b|\bcan't .{0,40}\byet\b/i,
		Skipped: /\bskip\w*|\bignor\w*/i
	},
	approx: {
		before: /(?:\b(?:about|around|roughly|approximately|some|nearly|almost)\s+|~\s*)$/i,
		after: /^$/
	},
	compare: {
		less: /\b(?:less than|lower than|below|fewer than|smaller than)\b/i,
		more: /\b(?:more than|greater than|higher than|larger than|exceeds?|exceeding)\b/i,
		far: /\b(?:far|much|way|vastly|many times)\s+(?:less|lower|below|fewer|smaller|under|more|greater|higher|larger)\b/i
	},
	unitAssumed:
		/\bif (?:it is |they are |that is |this is |counted )?in (?:[A-Z][A-Za-z0-9]{1,9}|the received token's) units\b|\bif (?:in|counted in) [A-Z][A-Za-z0-9]{1,9}\b|\bassuming (?:it is )?in [A-Z][A-Za-z0-9]{1,9}\b/,
	patterns: {
		Brief: [
			"The hook's allowance only matters if the order fills.",
			'{{party}} has no code, so whoever holds its key decides how this permission is used.',
			'Because it reverts, the payment above would not go through as it stands.',
			'The permission and the payment are separate: the permission stays after the payment is done.',
			'The source raises NonceAlreadyUsed when this nonce was spent before, so this request was probably submitted once already.'
		],
		SwapBounds: [
			'This is a swap: this ETH for USDC, carried out by {{party}}.',
			'In a test run on the current chain state it returned about 183 USDC; the call quotes 244.336477 USDC.',
			'The least the call accepts is 0.000001 USDC (if in USDC units), far below what the test run returned.'
		],
		Swap: [
			'This is a swap: this ETH for USDC, through the contract shown.',
			'In a test run on the current chain state, it returned about 183 USDC.'
		],
		Grouped: [
			'This is a sell order: whoever fills it before 2032 takes every item listed, 25 of them from one collection.',
			'Almost nothing comes back to you: 0.000975 ETH in all.',
			'The other payments go to an address that is not yours.'
		],
		Control: [
			"This hands the Safe's control to other code: the call runs as the Safe itself.",
			"In a test run, the Safe's implementation changed to code that is not one of Safe's own."
		],
		Hook: [
			'This is an order with a hook: before the trade, a call gives another address permission over your WBTC.'
		],
		Expired: [
			'This signature has expired: on the current chain state it can no longer be used to grant this permission.',
			'Had it been used, {{party}} could have spent up to this USDC of yours.'
		],
		NonceUsed: ['This signature can no longer be used: its one-time number has already been used.'],
		NotYetEffective: [
			'This order cannot be filled yet: the marketplace may not move these items now.'
		],
		Skipped: [
			'The network will skip this delegation: its signature does not recover to any key, so no delegation follows.'
		],
		Through: ['{{account}} sends this ETH to {{party}}, through {{through}}.']
	},
	gist: gistEn,
	example: {
		lines: [
			{
				text: 'This is an order, not a trade: nothing moves until a filler takes it.',
				cites: ['E3']
			},
			{
				text: 'Until November 19, a filler can take this USDT once, paying you at least the WETH shown.',
				cites: ['E3', 'E4']
			},
			{ text: 'Part of the WETH also goes to a third address.', cites: ['E5'] }
		]
	}
};

const zh: ExplainLocale = {
	name: 'Simplified Chinese',
	nativeName: '简体中文',
	tags: ['zh', 'zh-cn', 'zh-sg', 'zh-hans', 'zh-hans-cn', 'zh-hans-sg'],
	verdicts: [
		/安全|危险|威胁|可疑|欺诈|诈骗|骗局|骗子|钓鱼|恶意|盗取|窃取|被盗|无害|有害|合法|正规|官方|靠谱|可靠|可信|信誉|值得信[任赖]|信得过|知名|审计过|已审计|放心|担心|担忧|顾虑|无忧|一切正常|正常|常规|寻常|异常|反常|没问题|没有问题|无问题|有问题|损失|风险(?:很|较|极|非常)?[高低大小]|[高低]风险|无风险|没有风险|零风险|风险可控/,
		/(?:应该|应当|必须|建议|推荐|最好|可以|能够|请|不要|别|切勿|请勿|勿|不应|不该|不能|不可|直接)\s*(?:签|拒绝|批准)|签名即可|签署即可|即可签/
	],
	numberWords:
		/[一二两三四五六七八九十百千]+[百千万亿]|百分之|[二两三四五六七八九十]+倍|[二两三四五六七八九十]+\s*(?:个|笔|次|种|位|项|份|条|枚)|一半|半数|双倍|翻倍/g,
	reporting: /写着|写有|写道|声称|称|提到|内容|文本|消息|表示|说|要求|自称/,
	jargon: [
		{ term: /\bABI\b/i, plain: '合约函数的说明（ABI）' },
		{ term: /\bconsideration(?: items?)?\b/i, plain: '订单要求付出的款项（consideration）' },
		{ term: /\boffer items?\b/i, plain: '订单给出的东西' },
		{ term: /\bnonce\b|随机数/i, plain: '一次性编号（nonce）' },
		{ term: /选择器|\bselector\b/i, plain: '所调用函数的标识' },
		{ term: /\bERC-7730\b/i, plain: '合约调用的可读说明登记处（ERC-7730）' },
		{ term: /调用数据|\b(?:calldata|call data)\b/i, plain: '随调用发送的数据' },
		{ term: /字节码|\bbytecode\b/i, plain: '合约代码' },
		{ term: /\bu?int\d{1,3}\b/i, plain: '条目写明最大值时说"可能的最大值"，否则省略类型' },
		{ term: /类型哈希|域分隔符/, plain: '省略：这是签名的计算方式' },
		{ term: /签名摘要/, plain: '实际被签名的内容（摘要）' },
		{ term: /操作码|预编译|存储槽/, plain: '除非正是要点，否则省略' }
	],
	glossMarkers: [
		'（',
		'(',
		'——',
		'—',
		'，即',
		'，也就是',
		'，也就是说',
		'，通常被称为',
		'，指',
		'，意思是'
	],
	sentence: 40,
	completeness:
		/没有其他|没有别的|别无|仅此而已|就这些|仅此|唯一的?(?:风险|问题|隐患)|所有(?:的)?(?:风险|问题)|其余(?:都|的都)|其他(?:都|一切)|一切都|没有隐藏|没有遗漏/,
	simulated: /模拟|试运行|测试运行/,
	hedged: /可能|似乎|看起来|按照?|据|根据|自称|声称|显示|称|说法|看来/,
	provenance: [
		/\b(?:Sourcify|Blockscout|Etherscan)\b/i,
		/编译器|\bcompil(?:er|ed)\b/i,
		/\+commit\.[0-9a-f]+|\bcommit\b/i,
		/\b[\w./-]+\.(?:sol|vy)\b/i,
		/解码|\bdecod\w*/i,
		/\d+\s*个?字节/,
		/\bgas\b|燃料费/i,
		/区块\s*\d+/,
		/来源渠道|函数说明|\bABI\b/i
	],
	actions: {
		Send: /转账|转给|转出|转走|付给|支付|发给/,
		Receive: /收到|转入|得到|拿到/,
		Allow: /授权|权限|动用/,
		AllowOnce: /授权|权限|取走/,
		AllowAll: /授权|权限|全部/,
		Revoke: /撤销|收回|取消/,
		Order: /挂单|订单|出售|上架|卖单|买单/,
		Swap: /兑换|换成|换取|用.{0,48}换/,
		Delegate: /委托|托管|交给.{0,48}代码|运行.{0,60}代码|改由.{0,60}代码/,
		Execute: /执行|批准|调用/,
		Deploy: /部署|创建/,
		SignMessage: /签/,
		SignIn: /登录/,
		Call: /调用/,
		Control: /控制|所有者|实现|接管|委托|代表|代你|管理员|模块|守卫|门槛|角色/,
		Hook: /钩子/
	},
	standing: {
		Expired: /过期|无法再使用|不能再使用|不能再用/,
		NonceUsed: /编号.{0,8}用过|已经用过|已被使用|无法再使用/,
		NotYetEffective: /还不能|尚未|暂时不能|还无法|还没法/,
		Skipped: /忽略|跳过/
	},
	approx: {
		before: /(?:约|大约|大概|约为|约是|大约是|差不多|将近)\s*$/,
		after: /^\s*(?:[A-Z][A-Z0-9]{1,9}\s*)?左右/
	},
	compare: {
		less: /低于|少于|小于|(?<![看找查读收拿得做办想听猜])不到|不足/,
		more: /高于|多于|大于|超过/,
		far: /远远?(?:低于|少于|小于|高于|多于|大于|超过)|大大(?:低于|少于|小于|高于|多于|大于|超过)/
	},
	unitAssumed: /(?:若|如果|假如)(?:是)?以.{1,16}计|按.{1,16}(?:计|单位计)|假设.{0,16}单位/,
	patterns: {
		Brief: [
			'钩子给出的授权只在订单成交时才有用。',
			'{{party}} 上没有代码，所以这份授权怎么用，由握有它私钥的人决定。',
			'因为会失败并撤销，上面这笔付款照现在的样子不会发生。',
			'授权和付款是两回事：付款做完之后，授权还留着。',
			'按合约源码，这个编号用过才会报错 NonceAlreadyUsed、失败并撤销，所以这笔请求很可能已经提交过一次。'
		],
		SwapBounds: [
			'这是一笔兑换：用这笔 ETH 换 USDC，经 {{party}} 执行。',
			'按当前链上状态模拟，能换到约 183 USDC；调用里写的报价是 244.336477 USDC。',
			'调用愿意接受的最低数量是 0.000001 USDC（若以 USDC 计），远低于模拟所得。'
		],
		Swap: [
			'这是一笔兑换：用这笔 ETH 换 USDC，经上面的合约执行。',
			'按当前链上状态模拟，能换到约 183 USDC。'
		],
		Grouped: [
			'这是一张出售挂单：2032 年前谁来成交，就能拿走上面列出的全部物品，其中 25 件来自同一个合集。',
			'回到你手里的几乎没有：总共只有 0.000975 ETH。',
			'其余付款都付给另一个地址，不是你。'
		],
		Control: [
			'这会把 Safe 的控制权交给别的代码：调用以 Safe 自己的身份运行。',
			'模拟显示，Safe 的实现换成了 Safe 发布的版本之外的代码。'
		],
		Hook: ['这张挂单带一个钩子：成交前会调用一段代码，把你 WBTC 的动用权限交给另一个地址。'],
		Expired: [
			'这张签名已经过期，按现在的链上状态无法再使用。',
			'若还有效，{{party}} 本可动用你最多这笔 USDC。'
		],
		NonceUsed: ['这张签名已经无法再使用：它的一次性编号已经用过。'],
		NotYetEffective: ['这张挂单还不能成交：交易市场现在还无权转走这些物品。'],
		Skipped: ['这份委托授权会被网络忽略：它的签名对应不到任何密钥，不会产生委托。'],
		Through: ['{{account}} 把这笔 ETH 转给 {{party}}，通过 {{through}}。']
	},
	gist: gistZh,
	example: {
		lines: [
			{ text: '这是一张挂单，签名后不会立刻成交。', cites: ['E3'] },
			{
				text: '11月19日前，成交方可以按上面的价格拿走这笔 USDT，只能成交一次。',
				cites: ['E3', 'E4']
			},
			{ text: '另有一部分 WETH 付给第三方地址。', cites: ['E5'] }
		]
	}
};

export const EXPLAIN_LOCALES = { en, zh } as const;
export type ExplainLocaleCode = keyof typeof EXPLAIN_LOCALES;

export const isExplainLocale = (code: string): code is ExplainLocaleCode =>
	Object.hasOwn(EXPLAIN_LOCALES, code);

/** The registered locale a BCP-47 tag means ("en-US" → "en", "zh-Hans" → "zh"), or null. */
export function explainLocaleOf(tag: string): ExplainLocaleCode | null {
	const t = tag.trim().toLowerCase();
	for (const [code, locale] of Object.entries(EXPLAIN_LOCALES)) {
		if (locale.tags.includes(t) || (code === 'en' && /^en-[a-z0-9]{2,8}$/.test(t))) {
			return code as ExplainLocaleCode;
		}
	}
	return null;
}

const ALL = Object.values(EXPLAIN_LOCALES);
/** Every registered locale's verdict patterns: a verdict in any language is caught in any statement. */
export const ALL_VERDICTS: RegExp[] = ALL.flatMap((l) => l.verdicts);
export const ALL_NUMBER_WORDS: RegExp[] = ALL.map((l) => l.numberWords);
export const ALL_REPORTING: RegExp[] = ALL.map((l) => l.reporting);
export const ALL_COMPLETENESS: RegExp[] = ALL.map((l) => l.completeness);
export const ALL_JARGON: { term: RegExp; plain: Partial<Record<ExplainLocaleCode, string>> }[] = [
	...new Map(ALL.flatMap((l) => l.jargon.map((j) => [j.term.source, j.term] as const))).values()
].map((term) => ({
	term,
	plain: Object.fromEntries(
		Object.entries(EXPLAIN_LOCALES).flatMap(([code, l]) =>
			l.jargon.filter((j) => j.term.source === term.source).map((j) => [code, j.plain])
		)
	)
}));
export const ALL_GLOSS_MARKERS: string[] = [...new Set(ALL.flatMap((l) => l.glossMarkers))];
export const ALL_UNIT_ASSUMED: RegExp[] = ALL.map((l) => l.unitAssumed);

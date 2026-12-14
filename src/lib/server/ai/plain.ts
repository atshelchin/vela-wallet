/**
 * The plain paragraph ("In plain words", 大白话): one or two sentences, written natively in the
 * page's language, saying what signing this request does in everyday words, connecting the
 * card's facts into one thought a person can hold and retell. Every claim must rest on the
 * card's typed facts (`plainSheetOf`): checked by code (`plainProblems`, fail closed) and then by
 * the verifier, whose job here is support, not novelty. A paragraph that fails either is dropped
 * (and, with no supplement line either, the run produced nothing: not charged).
 */
import { plainProblems, plainSheetOf, sheetText, PLAIN_LIMITS } from '#lib/explain/plain-facts.ts';
import type { PlainSheet } from '#lib/explain/plain-facts.ts';
import { goldFor, type PlainShape } from '#lib/explain/plain-gold.ts';
import type { ExplainLocaleCode } from '#lib/explain/locales.ts';
import type { AiCall, EvidenceItem, PlainParagraph } from '#lib/explain/types.ts';
import { answerItemIds, evidenceOf } from '#lib/explain/evidence.ts';
import { overviewSaid } from './brief.ts';
import { claimsOf } from '#lib/explain/repeats.ts';
import { utcTime } from '#lib/format/time.ts';
import { intlOfKey } from '#lib/locale/registry.ts';
import { addressesIn, cardShortsOf, recastShorts } from '#lib/format/address.ts';
import { chatRetrying, ProviderError, type ChatProvider } from './provider.ts';
import { BudgetExceeded } from './budget.ts';
import { byLang, foreignIn, lengthOf, lengthUnit, type ExplainKey } from '#lib/explain/lang.ts';

/** The rules that make a paragraph: a change is a new cache key. */
export const PLAIN_VERSION = 'plain-v8';

const LANGUAGE: Record<ExplainLocaleCode, string> = {
	en: 'English',
	zh: 'Simplified Chinese (简体中文)',
	'zh-TW': 'Traditional Chinese as written in Taiwan (繁體中文，台灣用語)'
};

/**
 * Every example the writer's and the checker's rules quote, per language: a writer for one
 * language never sees an example in another (round 6: a Chinese example in shared rules put a
 * Chinese sentence on an English page). The rules' own instructions are English for both.
 */
const PROMPT_WORDS = {
	en: {
		you: '',
		safe: '"you sign for the Safe X to …"',
		lead: '"you borrow 50 USDT from …"',
		callLead: '"you call f on X"',
		contract:
			'A contract is "the contract", an account is "the account", exactly as the facts type it ("contract (Owner)"), even where the card\'s words say "account".',
		minimum: '"at least 5,009.01 USDT"',
		unlimited: '"your USDT with no limit" (never also "all", never "now and later")',
		tokens: '"them", "these 10 tokens"',
		implementation: '"replaces its implementation with the code at X"',
		argument: 'a "treeId" is an argument, not a "reward"',
		pack: '"1 pack"',
		guesses: 'a subscription, a membership, a bundle',
		roles:
			'"You pay 2 USDC to Shop\'s buyItem for 1 item: 1.9 to the seller and 0.1 as a fee to the treasury."',
		connectives: '"so that", "in order to", "because", "uses it up"',
		verdicts: 'safe, fine, normal, common, standard, trusted, you can sign',
		openers: 'In simple terms, Basically',
		metaphors: 'a key, a bank card',
		filler: '"this transaction", "note that"',
		revoke: '"until you revoke it"',
		coOccurrence: '"and", "also", "with"',
		checkVerdicts:
			'safe, fine, normal, common, standard, routine, nothing to worry about, you can sign',
		simulated: '"you get 50 USDT"',
		inSimulation: '"in the simulation"',
		delegate:
			'"give X a delegate" says X receives a delegate, which is not "X becomes your delegate"',
		twice: '"the run succeeds" twice',
		offChain: '"it is only a signed message, nothing goes on chain"',
		failed: '"fails, and none of it takes effect"',
		undetermined: '"it was not simulated" (once: never also "so no result is determined")',
		unknown: '"a call Elume could not identify"',
		pastDid: '"the sender sent 0.5 ETH to X", "it failed on chain"',
		pastRun: '"in the simulation it fails"',
		own: '\n- Never ", so …" to add a consequence the facts already state (a sign-in: "You sign in to X; it is only a signed message, nothing goes on chain.").'
	},
	zh: {
		you: ' (你, never 您)',
		safe: '"你签名让 Safe X …"',
		lead: '"你从 … 借入 50 USDT"',
		callLead: '"你调用 X 的 f"',
		contract:
			'A contract is "该合约", an account is "账户", exactly as the facts type it ("contract (Owner)"), even where the card\'s words say "账户".',
		minimum: '"至少 5,009.01 USDT"',
		unlimited: '"你的全部 USDT" 或 "数额不限"，不说 "现在和以后"',
		tokens: '"这些代币", "这 10 种代币"',
		implementation: '"把自己的实现换成 X 的代码"',
		argument: '"treeId" 是参数，不是"奖励"',
		pack: '"1 份 pack"',
		guesses: '套餐, 会员, 订阅',
		roles: '"你付 2 USDC 给 Shop 的 buyItem 买 1 件：1.9 给卖家，0.1 作为手续费给金库。"',
		connectives: '"以便", "用来", "因为", "用掉"',
		verdicts: '安全、放心、正常、常见、可以签',
		openers: '简单来说、通俗地讲',
		metaphors: '钥匙、银行卡、就像',
		filler: '"这笔交易", "需要注意的是"',
		revoke: '"直到你收回"',
		coOccurrence: '"同时", "并"',
		checkVerdicts: '安全, 放心, 正常, 常见, 没问题, 可以签',
		simulated: '"你收到 50 USDT"',
		inSimulation: '"模拟中"',
		delegate: '"给 X 一个委托" 是说 X 收到委托，不是 "X 成为你的委托方"',
		twice: '"模拟中会成功" 说两遍',
		offChain: '"签名本身不上链": one clause, never both 链下签名 and 不上链 (they say the same)',
		failed: '"失败，全部不生效" (never 回滚 or 回退: a newcomer does not know them)',
		undetermined: '"没有做模拟" (只说一次，不再加 "结果无法确定")',
		unknown: '"一笔无法识别的调用"',
		pastDid: '"发送方已把 0.5 ETH 转给 X", "这笔交易在链上失败了"',
		pastRun: '"按模拟，它会失败"',
		own: ''
	},
	'zh-TW': {
		you: ' (你, never 您)',
		safe: '"你簽署後，Safe X 會…" (簽署 is the verb, 簽名 the noun)',
		lead: '"你向 … 借入 50 USDT"',
		callLead: '"你呼叫 X 的 f"',
		contract:
			'A contract is "該合約" or "這個合約", an account is "帳戶", exactly as the facts type it ("contract (Owner)"), even where the card\'s words say "帳戶".',
		minimum: '"至少 5,009.01 USDT"',
		unlimited: '"無上限地動用你的 USDT"，不再加「全部」，也不說「現在和以後」',
		tokens: '"這些代幣", "這 10 種代幣"',
		implementation: '"把自己的實作合約換成 X 的程式碼"',
		argument: '"treeId" 是參數，不是「獎勵」',
		pack: '"1 個 pack"',
		guesses: '方案、會員、訂閱',
		roles: '"你付 2 USDC 給 Shop 的 buyItem，買 1 件：1.9 給賣家，0.1 作為手續費給金庫。"',
		connectives: '"以便", "用來", "因為", "用掉"',
		verdicts: '安全、放心、正常、常見、可以簽',
		openers: '簡單來說、白話講、說穿了',
		metaphors: '鑰匙、銀行卡、就像',
		filler: '"這筆交易", "需要注意的是"',
		revoke: '"直到你撤銷授權"',
		coOccurrence: '"同時", "並"',
		checkVerdicts: '安全, 放心, 正常, 常見, 沒問題, 可以簽',
		simulated: '"你收到 50 USDT"',
		inSimulation: '"模擬中"',
		delegate: '"給 X 一個委託" 是說 X 收到委託，不是 "X 成為你的被委託方"',
		twice: '"模擬中會成功" 說兩次',
		offChain:
			'"簽名本身不會上鏈": one clause, never both 鏈下簽名 and 不會上鏈 (they say the same)',
		failed:
			'"依模擬，這筆交易會失敗，全部不會生效" (never 回滾; never "模擬失敗", which reads as the simulation breaking)',
		undetermined: '"沒有做模擬" (只說一次，不再加「結果無法確定」)',
		unknown: '"一筆無法辨識的呼叫"',
		pastDid: '"發送方已把 0.5 ETH 轉給 X", "這筆交易在鏈上失敗了"',
		pastRun: '"依模擬，它會失敗"',
		own: ''
	}
} satisfies Record<ExplainKey, Record<string, string>>;

/** The writer's rules (also in the owner's report): what it is, may say, never says. */
export function plainSystem(
	tag: ExplainLocaleCode,
	subject: 'signer' | 'observer' = 'signer',
	shape: PlainShape = 'send',
	actor: Record<ExplainKey, string> = { en: 'the sender', zh: '发送方', 'zh-TW': '發送方' },
	tense: 'present' | 'past' = 'present'
): string {
	const lim = PLAIN_LIMITS[tag];
	const w = PROMPT_WORDS[tag];
	const unit = `${lengthUnit(tag)}${UNIT_NOTE[lengthUnit(tag)]}`;
	const you =
		subject === 'observer'
			? `The reader is not the one acting: call them "${actor[tag]}", never "you"${byLang(tag, { zh: ' or 你', 'zh-TW': ' or 你', en: '' })}; their assets are "${byLang(tag, { zh: '其', 'zh-TW': '其', en: 'its / the ' + actor.en.replace('the ', '') + "'s" })}".`
			: `The signer is "you"${w.you}, and you make every call of a batch.`;
	const when =
		tense === 'past'
			? ` The transaction is already mined: what it did on chain (the facts' "sent", "gave", "on chain (its receipt)") is said in the past (${w.pastDid}); what a simulation shows stays the simulation's (${w.pastRun}). The examples below are in the present: say yours in the past.`
			: '';
	const examples = goldFor(shape)
		.map(
			(g) =>
				`Facts (placeholders of another request): ${g.facts.join('; ')}\n→ ${subject === 'observer' ? g.observer[tag] : g[tag]}`
		)
		.join('\n\n');
	return `You write one plain sentence under a card that explains an Ethereum signature request: what signing it does, in everyday words, straight to the point. A newcomer must understand more than from the card's separate rows; a professional must read it as the correct one-line summary they would have written themselves.

How to write it
- Lead with what the reader gives or allows, and to whom (the facts' "you give", "you allow", "you get" lines; the card's first row). Then only what adds: what comes back, where the assets go, why it fails and its figure, what stays in force.
- One sentence, about ${lim.target} ${unit} (never more than ${lim.max}). A second only for what stays in force afterwards, a failing run, or an undetermined result.
- Say the run only when it adds something: it fails, it is undetermined, or it moved what the request itself does not state (another recipient, what you get, the actual figure beside a minimum). Never restate a movement the request states, never say one movement twice (leaving you, then arriving), never say that it succeeds.
- A Safe transaction: ${w.safe}, once the Safe executes it. A descriptor's words are its publisher's: never quote them.
- Each party once, by the one name the facts give it (its name, else its short address); a token by its symbol. ${you}${when}
- An amount exactly as the facts show it: keep its "≈", "at least", "at most"; never more digits. A date only as what the facts say it is (a signature's deadline is said of the signature).
- Where the card reads the request (it is not just "a call"), lead with what it does (${w.lead}, from the descriptor's words and the movements), never with ${w.callLead}.
- ${w.contract}
- An argument's name is not a role (target, refund, recipient, operator): leave arguments out unless a reading says what one is.
- A minimum or maximum is the request's exact figure: ${w.minimum}, never with "≈" or "about".
- An unlimited amount is said once: ${w.unlimited}. Where a fact gives a party's own published rule bounding how it may use what you allow (where, when or how much), that bound goes with the amount: never the amount alone.
- A signature the facts say has expired is said as expired: never as usable until its deadline.
- A failed run is said in the card's words: ${w.failed}. A run with no result is said once: ${w.undetermined}.
- The sentence is about what the request does: what Elume could not determine (a call it cannot read) is at most a short clause (${w.unknown}), never a clause of its own, and only where it changes what the reader takes away.
- Where a fact says the implementation is replaced (the code the Safe runs, which decides who controls it and what it holds), say exactly that change first (${w.implementation}), naming only the new code, never the old one or a list of addresses.
- An order is one sentence: what is exchanged (what you give, what you get) and who can fill it; its deadline only where a fact gives it.
- Never name what an argument is for unless a fact says it (${w.argument}).
- What is bought, minted or received is named only by a word a fact gives (the function's own name, a verified reading's word): \`buyPack\` with 1 is ${w.pack}, never a translation or a guess no fact gives (${w.guesses}).
- With a verified reading that names the parts' roles (the seller's share, a fee to the treasury), lead with what you pay and for what, then each part by its role and amount: ${w.roles} The roles only as the reading names them.
- Direction and verbs exactly as the facts give them: "you give …", "you get …", "you allow …"; what is minted to you is something you get.
- Connect facts only with the [RELATIONS] listed (order, the same party, the same amount, where it goes, what remains, why it fails); with none listed, plain sequence, never ${w.connectives}.
- Keep the request's own term under [TERM], carried by plain words; a gloss in brackets only if the sentence is unclear without it, paraphrased from [GLOSSARY].
- More than three tokens: say how many, not each one.
- A verified source reading (facts R1, R2…) may say what a call does or why it fails, in its own roles (who is paid, what was already claimed, which order was used): use it for that, with amounts and addresses from the run's facts; the sentence never marks which clause came from where.
- Never: a verdict, reassurance or advice (${w.verdicts}), an opener (${w.openers}), a metaphor (${w.metaphors}), filler (${w.filler}), a lecture, a question or exclamation, a raw number argument, a full address, the facts' labels (CallFunction, AllowUpTo…), or anything not in [FACTS] or [CARD].
- Write natively in ${LANGUAGE[tag]}.${w.own}

Examples (other requests: their names, numbers and facts are placeholders; a clause of an example is yours only if your [FACTS] have that very fact — ${w.revoke} only if your facts say so):

${examples}

Answer JSON: {"text": "...", "facts": ["P1", ...], "relations": ["order", ...], "gloss": "allowance" or null}.`;
}

const PLAIN_SCHEMA = {
	type: 'object',
	properties: {
		text: { type: 'string' },
		facts: { type: 'array', items: { type: 'string' } },
		relations: { type: 'array', items: { type: 'string' } },
		gloss: { type: ['string', 'null'] }
	},
	required: ['text', 'facts', 'relations', 'gloss'],
	additionalProperties: false
};

/** The support check's rules: every claim supported, nothing judged, nothing invented (examples in the paragraph's language). */
export const plainCheckSystem = (tag: ExplainKey) => {
	const w = PROMPT_WORDS[tag];
	return `You check a short paragraph written for a newcomer against the typed facts of an Ethereum request and the card shown with it. You do not judge style; you judge support.

1. Split the paragraph into its claims: each who, action, asset, amount, contract or function, outcome of the run, what remains afterwards, and each connection between facts (order, the same party, the same amount, where assets go, a cause, a purpose).
Judge only what the paragraph says: leaving a fact out is never a problem, and a claim the facts support is supported (do not list it as unsupported to remark that it is consistent). What the simulation moved may be said plainly (${w.simulated}): the paragraph is not required to say ${w.inSimulation}. Plain co-occurrence (${w.coOccurrence}) is not a relation: it needs none. Check each party's role as the facts give it (delegate, spender, recipient, owner, controller): ${w.delegate}.
2. A claim is supported only if a [FACTS] item or the [CARD] states it, or it follows directly from them (the same number, the same party, a plain restatement). A plausible purpose, cause or intent that no item states is unsupported. A connection is supported only if it is among [RELATIONS].
3. A bracketed gloss is supported if it paraphrases the [GLOSSARY] entry for that term; a definition not from the glossary is invented.
4. verdict: any wording that judges the request or reassures, directly or by implication (${w.checkVerdicts}…): quote it; '' if none.
6. padded: a clause that says again what another clause of the paragraph or the bracketed gloss already says, or a clause that changes nothing a reader understands (a restated label, ${w.twice}); quote it; '' if none. A clause that says what the request's term means for the reader (what a delegate may do, what an allowance lets the spender do) is not padding. Saying what the card says is never padding: the paragraph is the card said plainly; padding is one thing said twice within the paragraph. For an off-chain signature (a sign-in, a permit, an order), that signing sends nothing to the chain is the point, said once, not padding: naming it an off-chain signature and saying that nothing goes on chain, side by side, are that one point (${w.offChain}).
5. contradicts: the paragraph says something the facts or the card deny: a failing run as succeeding, an undetermined result as "nothing happens", the wrong actor (the signer makes every call), or a wrong direction (compare each "gives", "gets", "sends", "receives", "takes" with the facts' "you give / you get / X sends … to Y" lines: something minted to you or received by you is never "sent back"; an order's assets go to whoever fills it, never to its settlement contract), recipient, amount or asset. Also when one party is named twice as if two (its name and then its address).

Answer JSON: {"claims": [{"claim": "...", "supported": true, "by": "P3"}], "unsupported": ["..."], "verdict": "", "glossInvented": false, "contradicts": false, "padded": "", "reason": "one sentence"}.`;
};

export const CHECK_SCHEMA = {
	type: 'object',
	properties: {
		claims: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					claim: { type: 'string' },
					supported: { type: 'boolean' },
					by: { type: 'string' }
				},
				required: ['claim', 'supported', 'by'],
				additionalProperties: false
			}
		},
		unsupported: { type: 'array', items: { type: 'string' } },
		verdict: { type: 'string' },
		glossInvented: { type: 'boolean' },
		contradicts: { type: 'boolean' },
		padded: { type: 'string' },
		reason: { type: 'string' }
	},
	required: [
		'claims',
		'unsupported',
		'verdict',
		'glossInvented',
		'contradicts',
		'padded',
		'reason'
	],
	additionalProperties: false
};

/**
 * The support check's answer, read fail closed: kept only with a claim list, nothing unsupported,
 * no verdict, no padding, no invented gloss, nothing contradicted.
 */
export function supportOf(verdict: Record<string, unknown> | null): {
	ok: boolean;
	problems: string[];
} {
	if (!verdict) return { ok: false, problems: ['no verdict'] };
	const claims = Array.isArray(verdict.claims)
		? (verdict.claims as { supported?: unknown; claim?: unknown }[])
		: [];
	// An "unsupported" entry that itself says the claim is supported is a remark, not a finding
	// (every claim marked supported); anything else in it fails closed.
	const remark = /\b(?:is|are) supported\b|no claim is unsupported|\bconsistent with\b|^none$/i;
	const unsupported = [
		...(Array.isArray(verdict.unsupported)
			? (verdict.unsupported as unknown[]).map(String)
			: []
		).filter((u) => !remark.test(u)),
		...claims.filter((c) => c.supported !== true).map((c) => String(c.claim ?? ''))
	].filter(Boolean);
	const said = typeof verdict.verdict === 'string' ? verdict.verdict.trim() : '';
	const padded = typeof verdict.padded === 'string' ? verdict.padded.trim() : '';
	const problems = [
		...(claims.length ? [] : ['no claims listed']),
		...unsupported.map((u) => `unsupported: ${u}`),
		...(said ? [`a verdict: ${said}`] : []),
		// Told how to fix it, not only what: a point said twice is said once (round 8: a sign-in's
		// "off-chain signature, nothing goes on chain" was rewritten with both halves again).
		...(padded ? [`padded (say it once, in one short clause, or cut it): ${padded}`] : []),
		...(verdict.glossInvented === false ? [] : ['the gloss is not the glossary’s']),
		...(verdict.contradicts === false
			? []
			: [`contradicts the card: ${String(verdict.reason ?? '')}`])
	];
	return { ok: problems.length === 0, problems };
}

export interface PlainResult {
	plain: PlainParagraph | null;
	calls: AiCall[];
	/** Why it was dropped (the rule), when it was. */
	reason?: string;
	/** The last draft written, kept or not (for the evaluation and the usage record). */
	draft?: string;
	/** Progressive: why no second sentence was appended to the first (for the usage record). */
	second?: { reason: string; draft: string };
	/** Progressive: why the card-only first sentence was dropped (the whole was written with the readings). */
	firstDropped?: { reason: string; draft: string; tried?: { draft: string; refused: string }[] };
	/** Each draft refused on the way, with its first reason (for the usage record). */
	tried?: { draft: string; refused: string }[];
}

/** What the paragraph rests on, for the writer, the verifier and the cache key. */
/**
 * A verified source reading the sentence may rest on: a supplement line that passed the checks
 * (T1 what the function does, T2 why the run fails, T3 what a party's code can do), in English,
 * with its cites, its index among the explanation's lines, and whose source it reads.
 */
export interface SourceReading {
	text: string;
	cites: string[];
	line: number;
	source: string;
}

export function plainInputOf(
	view: unknown,
	tag: ExplainLocaleCode,
	readings: SourceReading[] = []
): { sheet: PlainSheet; card: string[]; text: string; readings: SourceReading[] } | null {
	const sheet = plainSheetOf(view);
	if (!sheet) return null;
	// What the sentence never says is not shown to its writer: that the run succeeds (success adds
	// nothing), and, where the card reads the call, the bare "you call f on X" (lead with the reading).
	sheet.facts = sheet.facts.filter(
		(f) =>
			!/^the run \(simulation\): RunSucceeds\b/.test(f.text) &&
			!(sheet.reading && !sheet.batch && /^(?:call \d+: )?you call \w+ on\b/.test(f.text))
	);
	// The verified source readings are facts too, said as such (their basis: the source code).
	// A reading's addresses as the card shortens them (the lines name them their own way).
	const carded = cardFormOf(view);
	readings.forEach((r, i) =>
		sheet.facts.push({
			id: `R${i + 1}`,
			text: carded(
				`a verified reading of ${r.source || "the called contract's source"} (source code, not the card): ${r.text}`
			)
		})
	);
	// A Safe whose implementation is replaced runs the new code from then on: the code that made
	// the change (run once as the Safe) is not what "may run as the account" afterwards, and the
	// writer kept naming it beside the new code (Bybit, round 7). Those facts are not shown.
	const replaced = sheet.relations.find(
		(x) => x.kind === 'control_change' && /\breplaces the implementation\b/.test(x.text)
	);
	if (replaced) {
		const target = /RunCodeAs; Target: (\S+?);/.exec(
			sheet.facts.map((f) => f.text).join('\n')
		)?.[1];
		sheet.facts = sheet.facts.filter(
			(f) =>
				!/^afterwards \(later\): afterwards that code may run as the account/.test(f.text) &&
				!(target && f.text === `${target} gets control`)
		);
		sheet.relations = sheet.relations.filter(
			(x) =>
				!(x.kind === 'remains' && /that code may run as the account/.test(x.text)) &&
				!(x.kind === 'destination' && target && x.text.includes(target))
		);
	}
	// An approve-then-pull batch, typed: its own examples (point first, never a walk).
	if (pullFormOf(sheet)) sheet.shape = 'batch_pull';
	// What the sentence never says is not shown to its writer either (round 8: it copied each one
	// and the whole answer was refused three times):
	// - a swap's pool: the run's own hops ("0x3416… receives 5,000 USDC") and the destination
	//   naming it (the USDC goes there, the USDT comes from it: "the USDT goes to 0x3416…" was the
	//   writer's misreading); what you give and get are the request's own facts;
	// - an off-chain signature said twice (the request's fact, and the run's restating it).
	if (sheet.shape === 'swap') {
		// What the run moved for you, when it is the request's own figure ("you get ≈5,009.01
		// USDT" and "in the simulation, you receive ≈5,009.01 USDT"): the same figure twice.
		const own = sheet.facts.map((f) => f.text).join('\n');
		const same = (t: string) => {
			const m = /^in the simulation, you (?:send out|receive) (\S+ \S+)/.exec(t);
			return !!m && own.includes(`you ${/send out/.test(t) ? 'give' : 'get'} ${m[1]}`);
		};
		const yours = /^in the simulation, you (?:send out|receive)\b/;
		sheet.facts = sheet.facts.filter(
			(f) => !/^in the simulation, /.test(f.text) || (yours.test(f.text) && !same(f.text))
		);
		sheet.relations = sheet.relations.filter((r) => r.kind !== 'destination');
	}
	if (sheet.offChain && /^an off-chain signature\b/.test(sheet.facts[0]?.text ?? ''))
		sheet.facts = sheet.facts.filter(
			(f) => !/^the run \(simulation\): signing is an off-chain signature\b/.test(f.text)
		);
	// "Only as its code allows" (MayMoveOnlyAs) says nothing checkable: not shown to the writer
	// (the facts carry the party's own published rule instead, when it has one). "In this
	// simulation, it succeeds" (RunSucceeds) is never said: success adds nothing (its fact is
	// left out above; the card's line too, so the writer has nothing to copy it from).
	const said = overviewSaid(view, tag).filter(
		(l) => l.id !== 'MayMoveOnlyAs' && l.id !== 'RunSucceeds'
	);
	// Many tokens ("the request names 10 tokens"): a card line naming one of them alone (the
	// later answer's "may spend all your HashAI", its first) reads as if it were the whole; the
	// writer copied it (round 10). Not shown: the facts give them all.
	const many = manyTokensOf(sheet.facts.map((f) => f.text).join('\n'));
	const card = said
		.filter((l) => !many || many.symbols.filter((sym) => namesSymbol(l.text, sym)).length !== 1)
		.map((l) => `${l.text}${l.notes.length ? ` (${l.notes.join('; ')})` : ''}`);
	// An order's deadline is said only where the card treats it as notable (its words name it).
	if (ORDER_SHAPES.has(sheet.shape) && !said.some((l) => DEADLINE_WORDS.test(l.text))) {
		sheet.facts = sheet.facts.map((f) => ({
			...f,
			text: f.text.replace(/; the signature can be used until [^;]+?\(a deadline[^)]*\)/, '')
		}));
		sheet.deadline = null;
	}
	return { sheet, card, text: sheetText(sheet, card, tag), readings };
}

/**
 * `text` with each short address in the form the card beside the sentence gives it
 * (format/address.ts `cardShortsOf`): the reader matches the sentence to the card at a glance.
 * Only the form changes: an address the report does not name stays as written (and is refused).
 */
export function cardFormOf(view: unknown): (text: string) => string {
	const v = view as { result?: { value?: unknown }; value?: unknown } | null;
	const report = (v?.result?.value ?? v?.value ?? null) as { overview?: unknown } | null;
	const shortOf = cardShortsOf(report?.overview);
	const all = addressesIn(report);
	return (text) => recastShorts(text, all, shortOf);
}

const ORDER_SHAPES = new Set<PlainShape>(['order', 'order_many']);

/** zh-TW typography (docs/locales/style/zh-TW.md): a half-width space between Han and Latin/digits. */
export function spaced(text: string, tag: ExplainKey): string {
	if (tag !== 'zh-TW') return text;
	// (Never inside a date: "2026年11月20日" is the card's own form.)
	return text
		.replace(/((?![年月日])\p{Script=Han})(?=[A-Za-z0-9≈#])/gu, '$1 ')
		.replace(/([A-Za-z0-9%])(?=(?![年月日])\p{Script=Han})/gu, '$1 ');
}
/** Per language: words the locale's glossary never uses in Elume's sentences, and its own word. */
const GLOSSARY_NEVER = {
	en: [],
	zh: [],
	'zh-TW': [
		[/花費者|花費方|支出方/, '被授權方'],
		[/核准|批准/, '授權'],
		[/簽章/, '簽名 (a signature) or 簽署 (to sign)'],
		[/收件者|收款人/, '接收方'],
		[/寄件者/, '發送方'],
		[/營運商/, '操作方'],
		[/函數/, '函式'],
		[/取消授權/, '撤銷授權'],
		[/過期時間/, '到期時間'],
		[/區塊瀏覽器/, '區塊鏈瀏覽器']
	]
} satisfies Record<ExplainKey, readonly (readonly [RegExp, string])[]>;
/** A minimum or a maximum said with its figure. */
const BOUND_WORD = {
	en: {
		least: /\bat least\s+([\d,]+(?:\.\d+)?)/i,
		most: /\b(?:at most|up to)\s+([\d,]+(?:\.\d+)?)/i
	},
	zh: {
		least: /(?:至少|最少|不少于)(?:收到|换回|得到|拿到)?\s*([\d,]+(?:\.\d+)?)/,
		most: /(?:最多|不超过)(?:卖出|付出|给出|动用)?\s*([\d,]+(?:\.\d+)?)/
	},
	'zh-TW': {
		least: /(?:至少|最少|不少於)(?:收到|換回|得到|拿到)?\s*([\d,]+(?:\.\d+)?)/,
		most: /(?:最多|不超過)(?:賣出|付出|給出|動用)?\s*([\d,]+(?:\.\d+)?)/
	}
} satisfies Record<ExplainKey, { least: RegExp; most: RegExp }>;
/** The word that says a bound ("only"). */
const ONLY_WORD = {
	en: /\bonly\b/i,
	zh: /只|仅/,
	'zh-TW': /只|僅/
} satisfies Record<ExplainKey, RegExp>;
/** Words that say a signature can still be used until a time. */
const USABLE_UNTIL = {
	en: /\b(?:can|may) (?:still )?be (?:used|submitted) until\b|\b(?:usable|valid) until\b|\buntil [^.;]*\bit (?:can|may) be (?:used|submitted)\b/i,
	zh: /前(?:都)?(?:可用|有效|可以使用|可以提交)|可用至|有效期至|在[^。；]{0,30}之前(?:都)?(?:可以|能)(?:使用|提交)/,
	'zh-TW':
		/前(?:都)?(?:可用|有效|可以使用|可以提交)|可用至|有效期限?至|在[^。；]{0,30}之前(?:都)?(?:可以|能)(?:使用|提交)/
} satisfies Record<ExplainKey, RegExp>;
/** Words that say a signature has expired. */
const EXPIRED_WORD = {
	en: /\bexpired\b/i,
	zh: /已(?:经)?过期|已失效|过期了/,
	'zh-TW': /已(?:經)?過期|已失效|過期了/
} satisfies Record<ExplainKey, RegExp>;
/** "the request names 10 tokens" and the symbols the facts list, when the request names many. */
export function manyTokensOf(factsText: string): { count: number; symbols: string[] } | null {
	const n = /the request names (\d+) tokens/.exec(factsText);
	if (!n) return null;
	const symbols = [
		...new Set([...factsText.matchAll(/asset \(Permitted\): ([^;,\n]+)/g)].map((m) => m[1].trim()))
	];
	return { count: Number(n[1]), symbols };
}
/** `text` names the token `sym` as a word. */
const namesSymbol = (text: string, sym: string) =>
	new RegExp(`(?<![A-Za-z0-9_])${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_])`).test(
		text
	);

/** "Now and later" beside an unlimited amount: it says the amount has no limit a second time. */
const UNLIMITED_TWICE = {
	// (English: "all your USDT with no limit", "with no limit; it may take any amount of your
	// USDT" say it twice as well, round 10: one sentence, the "no limit" and an "all" / "any
	// amount" anywhere in it.)
	en: /\b(?:now and (?:later|in the future)|now or later)\b|\b(?:with no (?:limit|cap)|without (?:a )?limit|unlimited)\b[^.]*?\b(?:any amount|all (?:of )?(?:your|its|their|the sender's|the signer's))\b|\b(?:any amount|all (?:of )?(?:your|its|their|the sender's|the signer's))\b[^.]*?\b(?:with no (?:limit|cap)|without (?:a )?limit|unlimited|in any amount)\b/i,
	// (Chinese: "无上限" and "全部" together say it twice as well.)
	zh: /现在和以后|现在及以后|现在或以后|(?:无上限|数额不限|不设上限|不限额)[^。]*?(?:全部|所有)|(?:全部|所有)[^。]*?(?:无上限|数额不限|不设上限|不限额)/,
	'zh-TW':
		/現在和以後|現在及以後|現在或以後|現在與未來|(?:無上限|數額不限|不設上限|不限額度|沒有上限)[^。]*?(?:全部|所有)|(?:全部|所有)[^。]*?(?:無上限|數額不限|不設上限|不限額度|沒有上限)/
} satisfies Record<ExplainKey, RegExp>;
/** A programmer's word for what a failed run does: none in English (the card says "reverts"). */
const PROGRAMMER_WORDS: Record<ExplainKey, RegExp | null> = {
	en: null,
	zh: /回滚|回退/,
	'zh-TW': /回滾|回退/
};
/** After a replaced implementation: a clause on what the new code then does (runs as, controls). */
const AFTER_THE_CHANGE = {
	en: /\b(?:from then on|afterwards|thereafter|after that)\b[^.;]*|\b(?:runs?|run|act) as (?:the Safe|it|itself)\b|\bcontrols? (?:the Safe|it)\b/i,
	zh: /(?:此后|从此|(?<!执行)(?:之后|以后))[^。；]*|以(?:该|这个)?\s*(?:Safe|账户|自身|它)\s*的?身份|控制(?:这个|该)?\s*Safe/,
	'zh-TW':
		/(?:此後|從此|(?<!執行)(?:之後|以後))[^。；]*|以(?:該|這個)?\s*(?:Safe|帳戶|自身|它)\s*的?身分|控制(?:這個|該)?\s*Safe/
} satisfies Record<ExplainKey, RegExp>;
/** The card's words naming a signature's deadline (in either served language). */
const DEADLINE_WORDS = /前可用|截止|到期|有效期|until|expires|deadline/i; // (the same characters in Traditional)

/** How a length's unit is explained to the writer. */
const UNIT_NOTE = { words: '', characters: ' (a name, a symbol or a number counts one)' } as const;

/** An order: one sentence, what is exchanged and who can fill it (a name or number counts one). */
export const ORDER_MAX = { zh: 45, 'zh-TW': 45, en: 30 } as const satisfies Record<
	ExplainKey,
	number
>;

/**
 * The sentence's own checks beyond the shared ones: a stacked qualifier, "only as its code
 * allows", an argument's name said as a role, an order over its ceiling, a replaced
 * implementation not said as such.
 */
export function shapeProblems(
	text: string,
	input: { sheet: PlainSheet; text: string; readings: SourceReading[] },
	tag: ExplainLocaleCode
): {
	rule:
		| 'plain_unsupported'
		| 'plain_padded'
		| 'plain_raw'
		| 'plain_length'
		| 'plain_point'
		| 'plain_tone';
	message: string;
}[] {
	const out: ReturnType<typeof shapeProblems> = [];
	// The page's language only (lang.ts `foreignIn`: by script, by character set, by the language's
	// function words): an English page reads no Chinese; a Chinese page keeps Latin names, not
	// English prose, and no Traditional characters.
	const foreign = foreignIn(text, tag);
	if (foreign)
		out.push({
			rule: 'plain_unsupported',
			message: `"${foreign.found}" is not in ${LANGUAGE[tag]} (${foreign.why}): write the whole sentence in ${LANGUAGE[tag]}.`
		});
	const stacked = byLang(tag, {
		zh: /(?:至少|最少|最多|不少于|不超过|不低于)(?:收到|拿到|换回|换到|得到|给出|付出|卖出|买入|能收到)?\s*(?:约\s*)?≈|(?:至少|最少|最多)(?:收到|换回|给出|卖出|付出)?约/,
		'zh-TW':
			/(?:至少|最少|最多|不少於|不超過|不低於)(?:收到|拿到|換回|換到|得到|給出|付出|賣出|買入|能收到)?\s*(?:約\s*)?≈|(?:至少|最少|最多)(?:收到|換回|給出|賣出|付出)?約/,
		en: /\b(?:at least|at most|up to|no less than|no more than|a minimum of|a maximum of)\s*(?:≈|~|about\b|around\b|roughly\b)/i
	}).exec(text);
	if (stacked)
		out.push({
			rule: 'plain_unsupported',
			message: `"${stacked[0]}": a minimum or maximum is the request's exact figure: no "≈" or "about" with it (say ${PROMPT_WORDS[tag].minimum}).`
		});
	const byCode = byLang(tag, {
		zh: /(?:只能|仅能|只可)?按(?:它|其)(?:的)?代码|按代码(?:的)?规则|只能按合约/,
		'zh-TW':
			/(?:只能|僅能|只可)?(?:依|按|照)(?:它|其)(?:的)?(?:程式碼|代碼)|(?:依|按)(?:程式碼|代碼)(?:的)?規則|只能(?:依|按)合約/,
		en: /\b(?:only )?as its code (?:allows|permits|lets it)\b|\bonly as (?:the|its) code\b/i
	}).exec(text);
	if (byCode)
		out.push({
			rule: 'plain_padded',
			message: `"${byCode[0]}" says nothing checkable and reads as reassurance: say what the party's own rule is (a fact gives it) or nothing.`
		});
	// Padding the facts do not license: who "handles" it, "one by one" (round 7).
	const pad = byLang(tag, {
		zh: /由\s*[^，。；\s]{2,40}\s*(?:处理|完成|办理)|逐一|一一|逐个|分别收回/,
		'zh-TW': /由\s*[^，。；\s]{2,40}\s*(?:處理|完成|辦理)|逐一|一一|逐個|分別撤銷|分別收回/,
		en: /\b(?:handled|processed) by\b|\bone by one\b|\beach one\b|\ba debt token owed to\b/i
	}).exec(text);
	if (pad && !input.text.toLowerCase().includes(pad[0].toLowerCase()))
		out.push({
			rule: 'plain_padded',
			message: `"${pad[0]}" adds nothing the facts give: cut it.`
		});
	// Many tokens said as one of them ("10 种代币 … 你的 HashAI"): one named as if the whole.
	const many = manyTokensOf(input.text);
	const named = many ? many.symbols.filter((sym) => namesSymbol(text, sym)) : [];
	if (many && named.length && named.length < many.symbols.length)
		out.push({
			rule: 'plain_unsupported',
			message: `${named.join(', ')}: the request names ${many.count} tokens; say "${many.count} tokens" (${PROMPT_WORDS[tag].tokens}), never one of them as if it were the whole.`
		});
	// A programmer's word for a failed run ("回滚"): the newcomer's words instead (round 8).
	const programmer = PROGRAMMER_WORDS[tag]?.exec(text);
	if (programmer)
		out.push({
			rule: 'plain_tone',
			message: `"${programmer[0]}" is a programmer's word: say it as the card says a failed run (${PROMPT_WORDS[tag].failed}).`
		});
	// An unlimited amount said twice: "all your FIONA, now and later" (round 8).
	const twice = UNLIMITED_TWICE[tag].exec(text);
	if (twice)
		out.push({
			rule: 'plain_padded',
			message: `"${twice[0]}" says the amount has no limit twice: say it once (${PROMPT_WORDS[tag].unlimited}).`
		});
	// An argument's name is not a role ("the target", "the refund") unless a reading says so.
	const readingsText = input.readings
		.map((x) => x.text)
		.join(' ')
		.toLowerCase();
	const argNames = [
		...new Set(
			[...input.text.matchAll(/argument ([\w.]+) =/g)].flatMap((m) =>
				m[1].split('.').filter((n) => n.length >= 4 && !/^\d+$/.test(n))
			)
		)
	];
	const plainText = text.replace(/`[^`]*`/g, ' ');
	for (const n of argNames) {
		const re = new RegExp(
			`(?<![A-Za-z0-9_])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9_])`,
			'i'
		);
		if (re.test(plainText) && !readingsText.includes(n.toLowerCase()))
			out.push({
				rule: 'plain_raw',
				message: `"${n}" is an argument's name, not a role a fact gives: leave the arguments out.`
			});
	}
	// A party whose own published rule bounds what it may take (the card's later row: "only inside
	// a trade you send"): the unlimited amount is never said without that bound (round 11: "may
	// take your FIONA with no limit" beside the card's "only what that trade asks for").
	const bound =
		/^P\d+: afterwards (?:\(later\): afterwards )?(.+? only .+?) \(its published source/m.exec(
			input.text
		);
	if (bound && claimsOf(text, tag).concepts.has('unlimited') && !ONLY_WORD[tag].test(text))
		out.push({
			rule: 'plain_point',
			message: `The card bounds what it may take: ${bound[1]}. Say that bound with the unlimited amount, never the amount alone.`
		});
	// An expired signature: never said as usable until its (past) deadline.
	if (/the signature has expired/.test(input.text)) {
		const usable = USABLE_UNTIL[tag].exec(text);
		if (usable || !EXPIRED_WORD[tag].test(text))
			out.push({
				rule: 'plain_point',
				message: usable
					? `"${usable[0]}": the signature has expired; say that it has expired and can no longer be used.`
					: 'The signature has expired: say so (it can no longer be used).'
			});
	}
	// A minimum or maximum is the card's exact figure (round 11, F18: "at most 22,662.8" beside the
	// card's 22,662.707394; "at least 5,009.01" for 5,009.013824 shortens it without "about").
	for (const m of input.text.matchAll(/amount \((\w+)\): (at least|at most) ([\d,]+(?:\.\d+)?)/g)) {
		const exact = m[3].replace(/,/g, '');
		const said = BOUND_WORD[tag][m[2] === 'at least' ? 'least' : 'most'].exec(text);
		if (!said) continue;
		const n = said[1].replace(/[,，]/g, '');
		if (n !== exact)
			out.push({
				rule: 'plain_unsupported',
				message: `"${said[0]}": a ${m[2] === 'at least' ? 'minimum' : 'maximum'} is the card's exact figure: ${m[2]} ${m[3]}, never shortened.`
			});
	}
	// The locale's own word for each thing (its glossary's "never" column, round 11 zh-TW: 花費者 and
	// 核准 slipped into an approval sentence), and brackets that close.
	for (const [re, instead] of GLOSSARY_NEVER[tag]) {
		const hit = re.exec(text);
		if (hit) out.push({ rule: 'plain_tone', message: `"${hit[0]}": the page says ${instead}.` });
	}
	for (const [open, close] of [
		['（', '）'],
		['(', ')'],
		['「', '」']
	] as const)
		if (text.split(open).length !== text.split(close).length)
			out.push({
				rule: 'plain_tone',
				message: `"${open}" and "${close}" do not pair: close it or cut it.`
			});
	// A time only in the form [TIMES] gives (the page shows it as the card does, round 11: "13:23
	// （UTC）" beside the card's "21:23（UTC+8）").
	const forms = (input.sheet.times ?? []).map((t) => utcTime(t, intlOfKey(tag)));
	const rest = forms.reduce((x, f) => x.split(f).join(' '), text);
	const clock = /\d{1,2}:\d{2}|\bUTC\b/.exec(rest);
	if (clock)
		out.push({
			rule: 'plain_unsupported',
			message: forms.length
				? `"${clock[0]}": a time is written only as [TIMES] gives it, exactly: ${forms.join('; ')}.`
				: `"${clock[0]}": no time of the card is this one: leave it out.`
		});
	// An order: one sentence, within its ceiling.
	if (ORDER_SHAPES.has(input.sheet.shape)) {
		const n = lengthOf(text, tag);
		const sentences = text
			.split(/(?<=[。！？])|(?<=[.!?])\s+(?=[A-Z])/)
			.filter((x) => x.trim()).length;
		if (sentences > 1 || n > ORDER_MAX[tag])
			out.push({
				rule: 'plain_length',
				// The cut said as a number and as what goes (round 11: told only the ceiling, the writer
				// sent the same 34-word order back three times).
				message: `An order is one sentence: what is exchanged and who can fill it, at most ${ORDER_MAX[tag]} ${lengthUnit(tag)}${UNIT_NOTE[lengthUnit(tag)]} (this has ${sentences} sentence(s), ${n}).${n > ORDER_MAX[tag] ? ` Cut at least ${n - ORDER_MAX[tag]} ${lengthUnit(tag)}: drop a whole clause that is neither what is exchanged nor who can fill it; do not send the same sentence back.` : ''}`
			});
	}
	// A replaced implementation: the sentence says that the code is replaced, with the new code.
	const replaced = input.sheet.relations.find(
		(x) => x.kind === 'control_change' && /\breplaces the implementation\b/.test(x.text)
	);
	if (replaced) {
		const after = /it is the code at (\S+)/.exec(replaced.text)?.[1] ?? '';
		const before = /\(before: ([^)]+)\)/.exec(replaced.text)?.[1] ?? '';
		if (
			!byLang(tag, { zh: /实现/, 'zh-TW': /實作/, en: /\bimplementation\b/i }).test(text) ||
			(after && !namesAddress(text, after))
		)
			out.push({
				rule: 'plain_point',
				message: `Say what the change is: the Safe's implementation (the code that controls it) is replaced with the code at ${after}.`
			});
		// Only the Safe and the new code: the code that makes the change (run as the Safe) and the
		// old implementation are not the point (Bybit: "replaces its implementation with 0xbDd0…").
		const safe =
			/implementation of the Safe (0x[0-9a-fA-F]+…[0-9a-fA-F]+)/.exec(replaced.text)?.[1] ?? '';
		const others = [...text.matchAll(/0x[0-9a-fA-F]{4,}(?:…|\.\.\.)[0-9a-fA-F]{4,}/g)]
			.map((m) => m[0])
			.filter((a) => !(safe && namesAddress(a, safe)) && !(after && namesAddress(a, after)));
		const firstSentence = text.split(/(?<=[。！？])|(?<=[.!?])\s+(?=[A-Z])/)[0] ?? text;
		const extra = others.filter((a) => firstSentence.includes(a));
		if (extra.length)
			out.push({
				rule: 'plain_padded',
				message: `${extra.join(', ')}: name only the Safe and the new code (${after}); the code that makes the change is not the point.`
			});
		// The change is the whole point of the first sentence: what the new code then does as the
		// Safe is the card's next row, and what it can do is the reading's (a second sentence).
		// Added anyway ("; from then on that code may run as the Safe and hand it control"), it
		// restated the card in a new wording each run (round 8).
		const after_ = AFTER_THE_CHANGE[tag].exec(firstSentence);
		if (after_)
			out.push({
				rule: 'plain_padded',
				message: `"${after_[0]}": say only the change (the implementation replaced with the code at ${after}), nothing after it; what that code then does is on the card.`
			});
		if (before && namesAddress(text, before))
			out.push({
				rule: 'plain_padded',
				message: `${before} is the code being replaced: name only the new code (${after}).`
			});
	}
	return out;
}

/**
 * An approve-then-pull batch, from the typed relations only: a call grants an allowance that a
 * later call's contract takes the tokens with (\`allowance_used\`, granted in call k), and either
 * it is used up, the amount taken being the amount allowed (\`allowance_used_up\`, \`same_amount\`),
 * or some of it stays (\`allowance_left\` above zero). Null: any of that absent (the sequential form).
 */
export function pullFormOf(
	sheet: Pick<PlainSheet, 'batch' | 'relations'>
): { kind: 'used_up' } | { kind: 'left'; amount: string } | null {
	if (!sheet.batch) return null;
	const of = (k: string) => sheet.relations.filter((r) => r.kind === k).map((r) => r.text);
	if (!of('allowance_used').some((t) => /using the allowance granted in call \d+/.test(t)))
		return null;
	if (of('allowance_used_up').length && of('same_amount').length) return { kind: 'used_up' };
	const left = of('allowance_left')
		.map((t) => / is (unlimited|\d[\d,]*(?:\.\d+)?(?: \S+)?)$/.exec(t)?.[1] ?? null)
		.find((a): a is string => !!a && !/^0(?:\.0+)?(?: |$)/.test(a));
	return left ? { kind: 'left', amount: left } : null;
}

/** The pull form's writer rule, appended to the writer's system (point first, one sentence). */
const pullRule = (form: NonNullable<ReturnType<typeof pullFormOf>>, tag: ExplainKey) => {
	const w = byLang(tag, {
		en: {
			usedUp: '"; the allowance you grant is used up at once"',
			left: (a: string) => `"; ${a} of the allowance stays in force"`,
			walk: '"first … then", "then", "call 1"',
			max: `${PULL_MAX.en} ${lengthUnit('en')}`
		},
		zh: {
			usedUp: '"；刚授权的额度随即用完"',
			left: (a: string) => `"；还留有 ${a} 的授权"`,
			walk: '"先…再", "随后", "调用 1"',
			max: `${PULL_MAX.zh} ${lengthUnit('zh')}${UNIT_NOTE[lengthUnit('zh')]}`
		},
		'zh-TW': {
			usedUp: '"；剛授權的額度隨即用完"',
			left: (a: string) => `"；還留有 ${a} 的授權額度"`,
			walk: '"先…再", "接著", "第 1 個呼叫"',
			max: `${PULL_MAX['zh-TW']} ${lengthUnit('zh-TW')}${UNIT_NOTE[lengthUnit('zh-TW')]}`
		}
	});
	return `

This request's form: an approve-then-pull batch
- One sentence, point first: the payment (what you pay, in which asset, through whose function), then the recipients with their parts, then ONE short trailing clause about the allowance.
- ${
		form.kind === 'used_up'
			? `The trailing clause: the allowance just granted is used up at once (${w.usedUp}).`
			: `The trailing clause is what stays in force, and it is never dropped: ${form.amount} of the allowance remains (${w.left(form.amount)}; the asset is not said again).`
	}
- Never a walk through the calls: never ${w.walk}.
- At most ${w.max}.`;
};

/**
 * A swap whose expected amount and minimum show the same figure ("≈5,009.01" and "at least
 * 5,009.01"): said once, as the minimum. Said twice, it was refused as padding (round 8).
 */
export function sameFigureRule(factsText: string, tag: ExplainKey): string {
	// (The minimum is its exact figure, round 11: the same figure when it reads as the expected one.)
	const m = /amount \(Get\): ≈?([\d,.]+); amount \(Min\): at least ([\d,.]+)/.exec(factsText);
	if (!m || !(m[2] === m[1] || m[2].startsWith(m[1].replace(/0+$/, '')))) return '';
	const sym = /asset \(Get\): (\S+?);/.exec(factsText)?.[1] ?? '';
	const said = byLang(tag, { en: 'at least', zh: '至少', 'zh-TW': '至少' });
	return `\n- What you get and its minimum show the same figure here (≈${m[1]} and at least ${m[2]} ${sym}): say it once, as the minimum, exactly ("${said} ${m[2]}"); never beside it "≈${m[1]}".`;
}

/**
 * The draft with its cuttable padding cut, when every problem found is one: a clause saying the
 * run succeeds ("; the simulation succeeds", "，模拟会成功") or ", so …" saying a consequence the
 * facts already state. Null when any problem is another kind, or nothing could be cut. The cut
 * text is checked again in full (code, then the support check): nothing is added, only taken out.
 */
export function mendPadding(
	draft: string,
	found: { rule: string; message: string }[],
	tag: ExplainKey
): string | null {
	const MENDS: [string, RegExp, string][] = [
		['plain_padded', /: success adds nothing; /, 'success'],
		['plain_padded', /: a consequence the facts already say; cut it\.$/, 'so'],
		['plain_padded', /says the amount has no limit twice/, 'unlimited'],
		['plain_raw', /^\S+: say it as the card shows it \(≈[\d.,]+\)\.$/, 'raw'],
		['plain_unsupported', /^\S+: the card shows it as "≈\S+"; keep the "≈"\.$/, 'approx'],
		['plain_direction', /^"[^"]+": nothing comes back; /, 'back'],
		['plain_gloss', /^"\([^)]+\)" repeats the term: /, 'gloss'],
		['plain_address', /^The same address twice: say it once, then "it"\.$/, 'pronoun']
	];
	const kind = (p: { rule: string; message: string }) =>
		MENDS.find(([rule, re]) => p.rule === rule && re.test(p.message))?.[2] ?? null;
	if (!found.length || !found.every((p) => kind(p))) return null;
	let text = draft;
	for (const p of found) {
		const k = kind(p);
		if (k === 'success') for (const re of SUCCESS_CLAUSE[tag]) text = text.replace(re, '');
		if (k === 'so') text = text.replace(/,\s*so\b[^.;]*/, '');
		// The limit said once: the "all" (全部) goes, the "no limit" (数额不限) stays.
		if (k === 'unlimited')
			for (const re of UNLIMITED_CUT[tag])
				text = text.replace(re, (...m: unknown[]) =>
					// The one capture (Chinese "你") kept as "你的"; a match without it goes.
					typeof m[1] === 'string' ? `${m[1]}的` : ''
				);
		// "You get X back": nothing comes back; the English "back" goes ("you get X"). (Chinese
		// "退回" has no one word to take out: the writer rewrites it.)
		if (k === 'back' && tag === 'en') {
			const span = /^"([^"]+)"/.exec(p.message)![1];
			text = text.replace(span, span.replace(/\s+back\b/i, ''));
		}
		// A bracketed gloss that is only the term again ("（委托）"): the brackets and the term go.
		// One party named twice by its short address: the second time it is "it" (as the check asks).
		if (k === 'pronoun') {
			const shorts = [...text.matchAll(/0x[0-9a-fA-F]{4,}(?:…|\.\.\.)[0-9a-fA-F]{4,}≠?/g)];
			const twice = shorts.find((m, i) => shorts.slice(0, i).some((x) => x[0] === m[0]));
			if (twice?.index !== undefined) {
				const it = byLang(tag, { en: 'it', zh: '它', 'zh-TW': '它' });
				const end = twice.index + twice[0].length;
				text =
					tag === 'en'
						? text.slice(0, twice.index) + it + text.slice(end)
						: text.slice(0, twice.index).replace(/\s+$/, '') +
							it +
							text.slice(end).replace(/^\s+/, '');
			}
		}
		if (k === 'gloss') {
			const term = /^"\(([^)]+)\)"/.exec(p.message)![1];
			const esc = term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			text = text.replace(new RegExp(`\\s*[（(]\\s*(?:an?\\s+)?${esc}\\s*[）)]`, 'i'), '');
		}
		// A figure the card shows with "≈", written without it: the "≈" put back.
		if (k === 'approx') {
			const n = /^(\S+): /.exec(p.message)![1];
			const esc = n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			text = text.replace(new RegExp(`(?<![≈\\d.,])${esc}(?!\\d)`), `≈${n}`);
		}
		// A figure at more digits than the card shows: the card's own figure, as the check gave it.
		if (k === 'raw') {
			const [, n, d] = /^(\S+): say it as the card shows it \((≈[\d.,]+)\)\.$/.exec(p.message)!;
			text = text.replace(new RegExp(`≈?${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`), d);
		}
	}
	text = text
		.replace(/\s+([,.;])/g, '$1')
		.replace(/([,;，；])\s*([.。])/g, '$2')
		.replace(/\s{2,}/g, ' ')
		.trim();
	return text && text !== draft ? text : null;
}
/** What is cut of an unlimited amount said twice ("all" beside "no limit"; "now and later"). */
const UNLIMITED_CUT: Record<ExplainKey, RegExp[]> = {
	// ("all your USDT with no limit" → "your USDT with no limit".)
	en: [
		/,?\s*(?:now and (?:later|in the future)|now or later),?/gi,
		/\b(?:all|any amount) (?:of )?(?=(?:your|its|their|the sender's|the signer's)\b)/gi
	],
	// ("你全部的 USDC" → "你的 USDC", never "你 USDC".)
	zh: [/(?:现在和以后|现在及以后|现在或以后)(?:持有的)?/g, /(你)?(?:的)?全部(?:的)?/g],
	// ("你全部的 USDC" → "你的 USDC".)
	'zh-TW': [
		/(?:現在和以後|現在及以後|現在或以後|現在與未來)(?:持有的)?/g,
		/(你)?(?:的)?全部(?:的)?/g
	]
};
/**
 * `draft` without the padding a check quoted: the quoted words found in it (the longest start of
 * the quote that is), a point said twice keeping its first clause, a single clause cut whole
 * with the mark before it. Null when the quote is not in the draft or nothing would be left.
 */
export function cutQuoted(draft: string, quote: string): string | null {
	const q = quote.trim().replace(/^["“「]|["”」]$/g, '');
	let span = '';
	for (let n = q.length; n >= 4 && !span; n--) {
		const head = q.slice(0, n).replace(/[\s，,；;。.]+$/, '');
		if (head.length >= 4 && draft.includes(head)) span = head;
	}
	if (!span) return null;
	const parts = span.split(/(?<=[，,；;])/);
	const at = draft.indexOf(span);
	const kept =
		parts.length > 1
			? draft.slice(0, at) + parts[0].replace(/[，,；;]$/, '') + draft.slice(at + span.length)
			: draft.slice(0, at).replace(/[，,；;]\s*$|\s+(?:and|but)\s*$/, '') +
				draft.slice(at + span.length);
	const text = kept
		.replace(/^[，,；;：:]\s*/, '')
		.replace(/\s+([,.;])/g, '$1')
		.replace(/([,;，；])\s*([.。])/g, '$2')
		.replace(/\s{2,}/g, ' ')
		.trim();
	// Never a clause cut in half: what is left before a cut clause, back to its own mark, must stand
	// as a clause (round 11 zh-TW: "光是簽署，鏈上不會有任何變動" cut to "光是簽署。").
	const left =
		draft
			.slice(0, Math.max(0, at))
			.split(/[。；;.!?！？]/)
			.pop() ?? '';
	const tail =
		left
			.replace(/[，,]\s*$/, '')
			.split(/[，,]/)
			.pop()
			?.trim() ?? '';
	if (at > 0 && /[，,]\s*$/.test(draft.slice(0, at)) && tail && lengthOfClause(tail) < 5)
		return null;
	return text && text !== draft && /[\p{L}\p{N}]/u.test(text) ? text : null;
}

/** A clause's length: Han characters one each, other words one each. */
const lengthOfClause = (t: string) =>
	(t.match(/\p{Script=Han}/gu) ?? []).length + (t.match(/[A-Za-z0-9]+/g) ?? []).length;

/** A clause saying the run or the simulation succeeds, with its joining word (cut whole). */
const SUCCESS_CLAUSE: Record<ExplainKey, RegExp[]> = {
	en: [
		/[,;]?\s*(?:and\s+)?the (?:run|simulation) confirms[^.;]*/i,
		/[,;]?\s*(?:and\s+)?(?:in the simulation,?\s*)?(?:the (?:run|simulation|transaction|transfer|call)|it) (?:succeeds|succeeded|goes through)(?=\s*[.;,]|\s+and\b)/i,
		/(?<=[;,]\s*|^)(?:the (?:simulation|run) (?:succeeds|succeeded)) and\s+/i
	],
	zh: [
		/[，；]?\s*(?:(?:按(?:这次)?)?模拟(?:中|显示)?[，,]?\s*)?(?:它|这笔交易)?(?:会|也)?(?:执行)?成功(?:了)?(?=[，。；])/
	],
	'zh-TW': [
		/[，；]?\s*(?:(?:依|按|根據)?(?:這次)?模擬(?:中|顯示|結果)?[，,]?\s*)?(?:它|這筆交易)?(?:會|也)?(?:執行)?成功(?:了)?(?=[，。；])/
	]
};

/** The pull form's ceiling: a name or a number is one unit in Chinese. */
export const PULL_MAX = { zh: 50, 'zh-TW': 50, en: 32 } as const satisfies Record<
	ExplainKey,
	number
>;

/** The pull form, checked mechanically: no walk, no call label, its allowance clause, its length. */
export function pullProblems(
	text: string,
	sheet: Pick<PlainSheet, 'batch' | 'relations'>,
	tag: ExplainLocaleCode
): { rule: 'plain_point' | 'plain_length'; message: string }[] {
	const form = pullFormOf(sheet);
	if (!form) return [];
	const out: { rule: 'plain_point' | 'plain_length'; message: string }[] = [];
	const walk = byLang(tag, {
		zh: /先[^。；]*再|随后|然后|接着|调用\s*\d/.exec(text),
		'zh-TW': /先[^。；]*再|隨後|然後|接著|(?:第\s*\d+\s*個)?呼叫\s*\d/.exec(text),
		en: /\bfirst\b[^.;]*\bthen\b|\bthen\b|\bcall \d\b/i.exec(text)
	});
	if (walk)
		out.push({
			rule: 'plain_point',
			message: `"${walk[0]}" walks through the calls: lead with the payment, then the recipients, then the allowance in one short clause.`
		});
	const clause =
		form.kind === 'used_up'
			? byLang(tag, { zh: /用完|用尽/, 'zh-TW': /用完|用盡/, en: /\bused up\b/i })
			: byLang(tag, {
					zh: /留有|仍有|还有|剩/,
					'zh-TW': /留有|仍有|還有|剩/,
					en: /\b(?:stays? in force|remains?|is left|left)\b/i
				});
	if (!clause.test(text) || (form.kind === 'left' && !text.includes(form.amount.split(' ')[0])))
		out.push({
			rule: 'plain_point',
			message:
				form.kind === 'used_up'
					? 'Say, in one short trailing clause, that the allowance just granted is used up.'
					: `Say what stays in force: an allowance of ${form.amount} remains; it is the important part.`
		});
	const n = lengthOf(text, tag);
	if (n > PULL_MAX[tag])
		out.push({
			rule: 'plain_length',
			message: `${n} ${lengthUnit(tag)}${UNIT_NOTE[lengthUnit(tag)]}: at most ${PULL_MAX[tag]} for this request.`
		});
	return out;
}

/**
 * A contract said as an account: where the facts say what is controlled is "the contract", the
 * sentence never calls it 账户 / "the account".
 */
export function kindNounProblems(
	text: string,
	factsText: string,
	tag: ExplainLocaleCode
): { rule: 'plain_party'; message: string }[] {
	if (!/\bcontract \((?:Owner|Account|Of)\)|may control the contract/.test(factsText)) return [];
	const hit = byLang(tag, {
		zh: /(?:该|这个|此|这)账户|控制(?:该|这个)?账户/.exec(text),
		'zh-TW': /(?:該|這個|此|這)帳戶|控制(?:該|這個)?帳戶/.exec(text),
		en: /\b(?:the|this|that) account\b/i.exec(text)
	});
	return hit
		? [
				{
					rule: 'plain_party',
					message: `"${hit[0]}": what is controlled is a contract (the facts say "contract"); say ${byLang(tag, { zh: '"该合约"', 'zh-TW': '"該合約"', en: '"the contract"' })}.`
				}
			]
		: [];
}

/**
 * What is bought or received, named by a word no fact gives ("套餐" for a \`buyPack\`): rejected.
 * Each word stands only where the facts, the card or a reading (the writer's whole input) say it.
 */
/** Per language: the words a sentence in it might use for what is bought, and where a fact gives each. */
const PURCHASE_NOUNS = {
	zh: [
		{ said: /套餐/, given: /套餐|\bplan\b|\bpackage\b/i },
		{ said: /会员/, given: /会员|\bmember(?:ship)?\b/i },
		{ said: /订阅/, given: /订阅|\bsubscri(?:be|ption)\b/i }
	],
	'zh-TW': [
		{ said: /方案|套餐/, given: /方案|套餐|\bplan\b|\bpackage\b/i },
		{ said: /會員/, given: /會員|\bmember(?:ship)?\b/i },
		{ said: /訂閱/, given: /訂閱|\bsubscri(?:be|ption)\b/i },
		{ said: /組合包|禮包/, given: /組合包|禮包|\bbundle\b/i }
	],
	en: [
		{ said: /\bsubscriptions?\b/i, given: /\bsubscri(?:be|ption)\b/i },
		{ said: /\bmemberships?\b/i, given: /\bmembership\b/i },
		{ said: /\bbundles?\b/i, given: /\bbundle\b/i },
		{ said: /\bpackages?\b/i, given: /\bpackage\b/i }
	]
} satisfies Record<ExplainKey, { said: RegExp; given: RegExp }[]>;
export function inventedNouns(
	draft: string,
	given: string,
	tag: ExplainKey
): { rule: 'plain_invented'; message: string }[] {
	return PURCHASE_NOUNS[tag]
		.filter((n) => n.said.test(draft) && !n.given.test(given))
		.map((n) => ({
			rule: 'plain_invented' as const,
			message: `"${n.said.exec(draft)?.[0]}" names what is bought, and no fact says it: use the function's own word (buyPack → ${PROMPT_WORDS[tag].pack})`
		}));
}

/**
 * Whether \`text\` names the account a fact writes as \`short\` ("0xbDd077…969516"), in any short
 * form of it ("0xbDd0…9516"): the same start and the same end.
 */
const namesAddress = (text: string, short: string): boolean => {
	const m = /^0x([0-9a-fA-F]+)…([0-9a-fA-F]+)$/.exec(short);
	if (!m) return text.includes(short);
	const head = m[1].toLowerCase();
	const tail = m[2].toLowerCase();
	return [...text.matchAll(/0x([0-9a-fA-F]{4,})(?:…|\.\.\.)([0-9a-fA-F]{4,})/g)].some(
		([, h, t]) => {
			const [hh, tt] = [h.toLowerCase(), t.toLowerCase()];
			return (
				(head.startsWith(hh) || hh.startsWith(head)) && (tail.endsWith(tt) || tt.endsWith(tail))
			);
		}
	);
};

/** One sentence names the same short address twice. */
const repeatsAddress = (text: string) => {
	const shorts = [...text.matchAll(/0x([0-9a-fA-F]{4,})/g)].map((m) =>
		m[1].slice(0, 4).toLowerCase()
	);
	return new Set(shorts).size < shorts.length;
};

const CJK = /[\u3400-\u9fff\u3000-\u303f\uff00-\uffef]/;
/**
 * A check's message as the writer of \`tag\` reads it: an example quoted in another language is
 * taken out (the shared checks quote both: "Safe 执行后才生效", "once the Safe executes it"), so a
 * writer never sees how to write in a language that is not its own.
 */
export function inLanguage(message: string, tag: ExplainKey): string {
	const other = byLang(tag, {
		en: (q: string) => CJK.test(q),
		zh: (q: string) => !CJK.test(q) && (q.match(/[A-Za-z]+/g) ?? []).length >= 3,
		'zh-TW': (q: string) => !CJK.test(q) && (q.match(/[A-Za-z]+/g) ?? []).length >= 3
	});
	const drop = (q: string) => (other(q) ? '' : q);
	// A bracketed aside in another language (the shared checks gloss in both): only a CJK one on
	// a Latin page; a Chinese page keeps its English asides (names, identifiers).
	const dropAside = byLang(tag, {
		en: (q: string) => CJK.test(q),
		zh: () => false,
		'zh-TW': () => false
	});
	return message
		.replace(/“[^”]*”|"[^"]*"|「[^」]*」/g, drop)
		.replace(/（[^）]*）|\([^)]*\)/g, (q) => (dropAside(q) ? '' : q))
		.replace(/(?<=[(（])\s*[,，、/]\s*|\s*[,，、/]\s*(?=[)）])/g, '')
		.replace(/\s*\/\s*(?=[,;.)]|$)/g, '')
		.replace(/\(\s*\)|（\s*）/g, '')
		.replace(/\s{2,}/g, ' ')
		.trim();
}

/** The second sentence's ceiling: shorter than a first (it adds one thing). */
export const SECOND_MAX = { zh: 40, 'zh-TW': 40, en: 28 } as const satisfies Record<
	ExplainKey,
	number
>;

export function secondProblems(
	second: string,
	tag: ExplainLocaleCode
): { rule: 'plain_length' | 'plain_tone'; message: string }[] {
	const out: { rule: 'plain_length' | 'plain_tone'; message: string }[] = [];
	const n = lengthOf(second, tag);
	if (n > SECOND_MAX[tag])
		out.push({
			rule: 'plain_length',
			message: `The second sentence has ${n} ${lengthUnit(tag)}: at most ${SECOND_MAX[tag]}; say the one thing the readings add.`
		});
	if (
		/^(?:合约的?)?源码(?:显示|表明|可见|写明)|^(?:the|its)(?: verified)? source(?: code)? (?:shows|says|states|reveals)\b|^according to (?:the|its) source/i.test(
			second
		)
	)
		out.push({
			rule: 'plain_tone',
			message:
				'The sentence never says where a clause comes from (the Basis view does): say the fact.'
		});
	return out;
}

/** The support check, for a second sentence: each of its claims, and which first claim it repeats. */
const SECOND_CHECK = (tag: ExplainKey) => `

[FIRST] is the paragraph's first sentence, already shown; [PARAGRAPH] is it with a second sentence after it. Also list in "second" each claim the SECOND sentence makes: the claim, the fact it rests on ("by", a P or R id), and "restates": the claim of the first sentence it says again in other words (the same fact, the same party or amount in another wording, a consequence the first already states), or "" when it says something the first does not.
What the first sentence already implies, said out loud, restates it: where what the reader gets goes when the first says the reader gets it (${SECOND_WORDS[tag].implied}), that a debt or record the first names is the reader's, the token a debt is recorded in when the first names it, and how what the first says the reader gets comes about (it is minted to the reader, credited or recorded to the reader's account, as shares or a balance: ${SECOND_WORDS[tag].mechanism}). Such a claim's "restates" names the first's claim. A reading's own point the first does not make (a function's name and what it moves, who may call it, why it fails) is new.`;
export const SECOND_CHECK_SCHEMA = {
	...CHECK_SCHEMA,
	properties: {
		...CHECK_SCHEMA.properties,
		second: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					claim: { type: 'string' },
					by: { type: 'string' },
					restates: { type: 'string' }
				},
				required: ['claim', 'by', 'restates'],
				additionalProperties: false
			}
		}
	},
	required: [...CHECK_SCHEMA.required, 'second']
};
/** The second sentence's claims that are its own: resting on a fact, repeating no first claim. */
export function novelClaims(verdict: Record<string, unknown> | null): string[] {
	const second = Array.isArray(verdict?.second)
		? (verdict.second as { claim?: unknown; by?: unknown; restates?: unknown }[])
		: [];
	return second
		.filter(
			(c) =>
				typeof c.by === 'string' &&
				/^[PR]\d+(?:\s*[,;]\s*[PR]\d+)*$/.test(c.by.trim()) &&
				!String(c.restates ?? '').trim()
		)
		.map((c) => String(c.claim ?? ''));
}

/** The second sentence's claims that say a first claim again, each with the claim it repeats. */
export function restatingClaims(
	verdict: Record<string, unknown> | null
): { claim: string; restates: string }[] {
	const second = Array.isArray(verdict?.second)
		? (verdict.second as { claim?: unknown; restates?: unknown }[])
		: [];
	return second
		.filter((c) => String(c.restates ?? '').trim())
		.map((c) => ({ claim: String(c.claim ?? ''), restates: String(c.restates) }));
}

/** The second sentence's own rules (appended to the writer's): only what the readings add. */
/** The second sentence's words, per language: its examples are in the page's language only. */
const SECOND_WORDS = {
	en: {
		max: `at most ${SECOND_MAX.en} ${lengthUnit('en')}`,
		attribution: '"Per its source,"',
		opener: '"The source shows"',
		example:
			'"Per its source, that code can move the Safe’s ETH and tokens out, and only one address fixed in the code may call it."',
		contract: '"the contract" (an account is "the account")',
		reference: '"it" or "that code"',
		implied: '"you borrow 50 USDT" → "the borrowed USDT goes to your account"',
		mechanism: '"you get ≈2 rETH" → "the contract mints the rETH to your account"'
	},
	zh: {
		max: `at most ${SECOND_MAX.zh} ${lengthUnit('zh')}${UNIT_NOTE[lengthUnit('zh')]}`,
		attribution: '"按源码，"',
		opener: '"源码显示" / "源码表明"',
		example: '"按源码，那段代码可以把 Safe 里的 ETH 和代币转走，且只有一个写死的地址能调用。"',
		contract: '"该合约" (an account is "账户")',
		reference: '"它" or "那段代码"',
		implied: '"你借入 50 USDT" → "借到的 USDT 会打到你的账户"',
		mechanism: '"换回 ≈2 rETH" → "合约为你铸造 rETH，记入你的账户"'
	},
	'zh-TW': {
		max: `at most ${SECOND_MAX['zh-TW']} ${lengthUnit('zh-TW')}${UNIT_NOTE[lengthUnit('zh-TW')]}`,
		attribution: '"依原始碼，"',
		opener: '"原始碼顯示" / "原始碼表明"',
		example:
			'"依原始碼，這段程式碼可以轉走 Safe 裡的 ETH 和代幣，而且只有一個寫在程式碼裡的固定地址能呼叫它。"',
		contract: '"該合約" (an account is "帳戶")',
		reference: '"它" or "那段程式碼"',
		implied: '"你借入 50 USDT" → "借到的 USDT 會轉進你的帳戶"',
		mechanism: '"換回 ≈2 rETH" → "合約為你鑄造 rETH，記入你的帳戶"'
	}
} satisfies Record<ExplainKey, Record<string, string>>;

const SECOND_RULES = (tag: ExplainKey) => {
	const w = SECOND_WORDS[tag];
	return `

The second sentence
- [FIRST SENTENCE] is already shown, written from the card; it stays exactly as it is. Write only a second sentence to follow it, in ${LANGUAGE[tag]} like the first, or "" (empty text).
- It says only what the verified source readings (R1, R2…) add beyond the first sentence and the card: who is paid what and in what role, why it fails (the reason the source gives for the card's error), what is recorded or stays in force. Never repeat what the first sentence says, nor what it implies said out loud (${w.implied}); never contradict it.
- If the readings add nothing a newcomer needs beyond the first sentence, answer "" (empty text).
- Short: one thing, about half the first sentence (${w.max}). It may begin with a short ${w.attribution}, never with ${w.opener}; then say the fact (Bybit: ${w.example}).
- Who owes, pays or receives exactly as the reading says it (what is still owed TO your account is not what your account owes).
- A contract is ${w.contract}, as the facts type it.
- A party the first sentence already names is ${w.reference} here, never its address again.
- In "facts", name the R facts it rests on.`;
};

/** The evidence a fact of the sheet rests on, and what kind of row it is in the Basis view. */
function supportOf_(
	view: unknown,
	items: EvidenceItem[],
	text: string
): {
	kind: 'card' | 'simulation';
	cites: string[];
	answer: 'what' | 'now' | 'later' | number;
} | null {
	const call = /^call (\d+):/.exec(text)?.[1];
	if (/^(?:what you sign|the batch):/.test(text))
		return { kind: 'card', cites: answerItemIds(view as never, items, 'what'), answer: 'what' };
	if (call)
		return {
			kind: 'card',
			cites: answerItemIds(view as never, items, Number(call)),
			answer: Number(call)
		};
	if (/^afterwards \(later\)/.test(text))
		return { kind: 'card', cites: answerItemIds(view as never, items, 'later'), answer: 'later' };
	if (/^the run \(simulation\)/.test(text))
		return { kind: 'simulation', cites: answerItemIds(view as never, items, 'now'), answer: 'now' };
	if (/\b(?:give|gives|get|gets|sends|loses|gains|allow|allows)\b/.test(text)) {
		// The run's balance changes that name an asset this fact names.
		const changes = items.filter(
			(i) => i.section === 'Simulation' && /^Balance change: /.test(i.label)
		);
		const named = changes.filter((i) => {
			const sym = /^Balance change: (\S+)/.exec(i.label)?.[1] ?? '';
			return sym && text.includes(sym);
		});
		return {
			kind: 'simulation',
			cites: (named.length ? named : changes).map((i) => i.id),
			answer: 'now'
		};
	}
	const fn = /\bcall (\w+) on\b/.exec(text)?.[1];
	if (fn)
		return {
			kind: 'card',
			cites: items.filter((i) => i.group === 'contract' && i.label === 'Function').map((i) => i.id),
			answer: 'what'
		};
	return null;
}

const parse = (text: string | null | undefined): Record<string, unknown> | null => {
	try {
		const v = JSON.parse(text ?? '');
		return v && typeof v === 'object' ? (v as Record<string, unknown>) : null;
	} catch {
		return null;
	}
};

/**
 * Writes and checks the plain paragraph: at most two writer turns (the second with the first's
 * problems) and two checks. Never throws: a failure is a dropped paragraph, with its calls.
 */
export async function plainParagraph(
	view: unknown,
	tag: ExplainLocaleCode,
	provider: ChatProvider,
	o: Parameters<typeof writeParagraph>[3],
	readings: SourceReading[] = [],
	after: string | null = null
): Promise<PlainResult> {
	const tried: NonNullable<PlainResult['tried']> = [];
	const made = await writeParagraph(view, tag, provider, o, readings, after, tried);
	return tried.length ? { ...made, tried } : made;
}

async function writeParagraph(
	view: unknown,
	tag: ExplainLocaleCode,
	provider: ChatProvider,
	o: {
		writerModel: string;
		verifierModel: string;
		deadlineMs?: number;
		sleep?: (ms: number) => Promise<void>;
	},
	/** Verified source readings (the supplement's accepted lines): facts the sentence may rest on. */
	readings: SourceReading[] = [],
	/**
	 * The first sentence, already shown (written from the card alone): then only a second
	 * sentence is written, appended to it, from what the readings add; nothing when they add
	 * nothing (`reason: 'nothing_more'`). The first is never rewritten.
	 */
	after: string | null = null,
	/** Each draft refused, with the first reason (for the usage record and the evaluation). */
	tried: NonNullable<PlainResult['tried']> = []
): Promise<PlainResult> {
	const input = plainInputOf(view, tag, readings);
	if (!input) return { plain: null, calls: [], reason: 'no card to say' };
	const carded = cardFormOf(view);
	const joined = (second: string) =>
		byLang(tag, {
			zh: `${after}${second}`,
			'zh-TW': `${after}${second}`,
			en: `${after} ${second}`
		});
	const pull = pullFormOf(input.sheet);
	const calls: AiCall[] = [];
	const until = Date.now() + (o.deadlineMs ?? 30_000);
	const timeLeft = () => until - Date.now();
	const ask = async (
		step: 'plain' | 'plain_check',
		turn: number,
		model: string,
		system: string,
		user: string,
		schema: Record<string, unknown>,
		maxTokens: number
	): Promise<Record<string, unknown> | null> => {
		if (timeLeft() < 2_500) return null;
		try {
			const reply = await chatRetrying(
				provider,
				{
					model,
					messages: [
						{ role: 'system', content: system },
						{ role: 'user', content: user }
					],
					schema: { name: step, schema },
					maxTokens,
					timeoutMs: Math.min(20_000, timeLeft()),
					...(step === 'plain' && !model.startsWith('anthropic/') && { temperature: 0 })
				},
				{
					timeLeft,
					minMs: 2_500,
					failed: (e) => calls.push({ ...e.meter, step, turn }),
					...(o.sleep && { sleep: o.sleep })
				}
			);
			calls.push({ step, turn, ...reply.meter });
			return reply.finish === 'refusal' ? null : parse(reply.message.content);
		} catch (error) {
			if (error instanceof ProviderError) calls.push({ ...error.meter, step, turn });
			// Not made: the run's budget cannot cover it (budget.ts).
			if (error instanceof BudgetExceeded) overBudget = true;
			return null;
		}
	};
	let overBudget = false;
	let problems: string[] = [];
	let draft = '';
	let checked = 0;
	let lastReason = 'plain_check_rejected';
	// Three drafts at most: the second and the third told exactly what the checks refused; each
	// draft the code passes is checked for support (three checks: a second check's refusal was
	// the end of a sign-in's sentence with a third draft unwritten, round 8).
	const TURNS = 3;
	const CHECKS = 3;
	/** A draft cut by code from the last one (its padding, as the check quoted it): checked next. */
	let cutNext: string | null = null;
	let lastGot: Record<string, unknown> | null = null;
	for (let turn = 0; turn < TURNS; turn++) {
		const first = after ? `\n\n[FIRST SENTENCE, already shown]\n${after}` : '';
		const user = `${input.text}${first}\n\n${
			problems.length
				? `Your previous ${after ? 'second sentence' : 'paragraph'} was:\n${draft}\nIt was refused for:\n${problems.map((p) => `- ${inLanguage(p, tag)}`).join('\n')}\nWrite it again, fixing these; keep everything else to the rules.`
				: after
					? 'Write the second sentence, or "" if the readings add nothing.'
					: 'Write the paragraph.'
		}`;
		const got: Record<string, unknown> | null = cutNext
			? { ...(lastGot ?? {}), text: cutNext }
			: await ask(
					'plain',
					turn,
					o.writerModel,
					plainSystem(
						tag,
						input.sheet.subject,
						input.sheet.shape,
						input.sheet.actor,
						input.sheet.tense
					) +
						(pull ? pullRule(pull, tag) : '') +
						sameFigureRule(input.text, tag) +
						(after ? SECOND_RULES(tag) : ''),
					user,
					PLAIN_SCHEMA,
					700
				);
		cutNext = null;
		lastGot = got;
		if (after && got && typeof got.text === 'string' && !got.text.trim())
			return { plain: null, calls, reason: 'nothing_more' };
		if (!got || typeof got.text !== 'string' || !got.text.trim())
			return {
				plain: null,
				calls,
				reason: got ? 'plain_empty' : overBudget ? 'budget' : 'plain_no_answer',
				draft
			};
		// Every address in the card's own form, before any check (the same form the facts give); on a
		// zh-TW page, a half-width space between Han and Latin or digits (its style guide).
		draft = spaced(carded(got.text.trim()), tag);
		// With a first sentence, the checks judge the two together (the ceiling is two sentences).
		let whole = after ? joined(draft) : draft;
		const checksOf = (whole: string, draft: string) => [
			// "The same address twice" is about one sentence naming a party twice; a second sentence
			// that names again the party the first named (Bybit: the code at 0xbDd0…) is a plain
			// reference, and was the reason the source's point was dropped (round 6).
			...plainProblems(whole, input.sheet, input.card, tag).filter(
				(p) =>
					!(
						after &&
						p.rule === 'plain_address' &&
						/^The same address twice/.test(p.message) &&
						!repeatsAddress(after) &&
						!repeatsAddress(draft)
					) &&
					// A second sentence's novelty is judged claim by claim by the support check (its
					// "restates"): the code's names-and-concepts comparison cannot see a reading's point
					// (who may call it, whose tokens it moves) and dropped Bybit's (round 6).
					!(
						after &&
						p.rule === 'plain_padded' &&
						/^The second sentence says nothing the first does not|^One sentence: nothing here needs a second/.test(
							p.message
						)
					)
			),
			...inventedNouns(whole, input.text, tag),
			...pullProblems(whole, input.sheet, tag),
			...shapeProblems(whole, input, tag),
			...kindNounProblems(whole, input.text, tag),
			...(after ? secondProblems(draft, tag) : [])
		];
		const found = checksOf(whole, draft);
		// Padding the code can cut by itself (a clause saying the run succeeds; ", so …" saying a
		// consequence again): cut, then every check again on what is left. Without this, a writer
		// that kept the clause through three turns left a basic request with nothing (round 8).
		const cut = found.length ? mendPadding(draft, found, tag) : null;
		if (cut && !checksOf(after ? joined(cut) : cut, cut).length) {
			draft = cut;
			whole = after ? joined(cut) : cut;
			found.length = 0;
		}
		if (found.length) {
			problems = found.map((p) => `${p.rule}: ${p.message}`);
			tried.push({ draft, refused: problems[0].slice(0, 200) });
			if (turn === TURNS - 1) return { plain: null, calls, reason: found[0].rule, draft };
			continue;
		}
		// The support check: fail closed (no verdict, an unsure answer, an unsupported claim).
		checked++;
		const verdict = await ask(
			'plain_check',
			turn,
			o.verifierModel,
			after ? plainCheckSystem(tag) + SECOND_CHECK(tag) : plainCheckSystem(tag),
			`${input.text}\n\n${after ? `[FIRST]\n${after}\n\n` : ''}[PARAGRAPH]\n${whole}`,
			after ? SECOND_CHECK_SCHEMA : CHECK_SCHEMA,
			after ? 1200 : 900
		);
		const judged = supportOf(verdict);
		// A second sentence stands only with a claim of its own: supported, and not the first's
		// said again. None: no second sentence (the first stands alone).
		if (after && judged.ok && !novelClaims(verdict).length)
			return { plain: null, calls, reason: 'second_restates', draft };
		// A second sentence partly the first again (lido, round 8: "…the ETH goes to the pool's
		// buffer, and the stETH is recorded to your account as shares" after "you get stETH"):
		// that part is cut, or there is no second sentence.
		const again = after && judged.ok ? restatingClaims(verdict) : [];
		if (again.length) {
			problems = again.map(
				(c) =>
					`plain_padded: "${c.claim}" says again what the first sentence says ("${c.restates}"): leave it out; keep only what the reading adds.`
			);
			lastReason = 'second_partly_restates';
			if (turn === TURNS - 1 || checked >= CHECKS) break;
			continue;
		}
		if (judged.ok) {
			const kinds = new Set(input.sheet.relations.map((r) => r.kind as string));
			const ids = new Set(input.sheet.facts.map((f) => f.id));
			// The Basis rows: the facts the writer says it rests on (all readings and the request's
			// own answer when it names none), each with the statements that open its step.
			const items = evidenceOf(view as never);
			const named = (Array.isArray(got.facts) ? got.facts.map(String) : []).filter((f) =>
				ids.has(f)
			);
			const rows = (
				named.length
					? named
					: after
						? readings.map((_, i) => `R${i + 1}`)
						: ['P2', ...readings.map((_, i) => `R${i + 1}`)]
			)
				.map((id) => {
					if (id.startsWith('R')) {
						const r = readings[Number(id.slice(1)) - 1];
						return r ? { kind: 'source' as const, cites: r.cites, line: r.line } : null;
					}
					const fact = input.sheet.facts.find((f) => f.id === id);
					return fact ? supportOf_(view, items, fact.text) : null;
				})
				.filter((r): r is NonNullable<typeof r> => !!r && r.cites.length > 0);
			const seen = new Set<string>();
			const support = rows.filter((r) => {
				// One row per card answer (several facts of one answer are one row) or reading.
				const k = `${r.kind}:${'line' in r ? r.line : ''}:${'answer' in r ? r.answer : r.cites.join(',')}`;
				if (seen.has(k)) return false;
				seen.add(k);
				return true;
			});
			return {
				plain: {
					text: whole,
					...(after && { first: after }),
					facts: (Array.isArray(got.facts) ? got.facts.map(String) : []).filter((f) => ids.has(f)),
					relations: (Array.isArray(got.relations) ? got.relations.map(String) : []).filter((r) =>
						kinds.has(r)
					),
					gloss: typeof got.gloss === 'string' && got.gloss ? got.gloss : null,
					basis: 'Inference',
					...(support.length && { support })
				},
				calls,
				draft
			};
		}
		if (!verdict)
			return {
				plain: null,
				calls,
				reason: overBudget ? 'budget' : 'plain_check_no_verdict',
				draft
			};
		// Refused only as padding, the padded words quoted: the code cuts them (a point said twice
		// keeps its first clause) and the cut draft is checked again in full, in place of a
		// rewrite that kept adding them back (a sign-in, round 8). Nothing is added by code.
		const quoted = typeof verdict.padded === 'string' ? verdict.padded : '';
		const cutCandidate = judged.problems.every((p) => p.startsWith('padded'))
			? cutQuoted(draft, quoted)
			: null;
		// Only a cut the code checks pass (cutting a permit's "授权" lost its term, round 8).
		const cutText =
			cutCandidate && !checksOf(after ? joined(cutCandidate) : cutCandidate, cutCandidate).length
				? cutCandidate
				: null;
		if (cutText && turn < TURNS - 1 && checked < CHECKS) {
			cutNext = cutText;
			problems = [];
			continue;
		}
		problems = judged.problems;
		tried.push({
			draft,
			refused: `check: ${problems[0] ?? String(verdict.reason ?? '')}`.slice(0, 200)
		});
		lastReason = `plain_check_rejected: ${problems[0] ?? String(verdict.reason ?? '')}`.slice(
			0,
			200
		);
		if (turn === TURNS - 1 || checked >= CHECKS) break;
	}
	return { plain: null, calls, reason: lastReason, draft };
}

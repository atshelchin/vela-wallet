/**
 * Contract 7: the card's things, from the overview's lines — Rabby's shape
 * (one title, label left, value right; values are things, not sentences) on
 * the core's data. Nothing here is worded beyond the action word and the
 * short tags: amounts, symbols, names and addresses are the slots' own.
 */
import { readable } from '#lib/format/amount.ts';
import { integerArg, longInteger } from '#lib/format/integer.ts';
import { amountShown } from '#lib/format/gist-amount.ts';
import { comparedText, givesInOrder, short4, tag, timeOf, wordsOf } from '#lib/brief/index.ts';
import { unhandled, wordOf } from '#lib/brief/never.ts';
import { CONTROL_EVENT_SHAPE, type ControlEventName, type ControlShape } from '#lib/brief/types.ts';
import { displayName } from '#lib/identity/name.ts';
import type {
	BalanceChange,
	BriefAccount,
	BriefSlot,
	GistAmount,
	GistAsset,
	Report,
	RunConfirmation
} from '#lib/core/inspect.ts';
import { sameAllowances, type Answer, type Overview } from './overview.ts';
import { argNoteOf, inferredText, tokenOf, type PartyTag } from './digest.ts';
import { answeredOf, type Answered } from './layers.ts';

export interface AssetThing {
	kind: 'asset';
	/** "−" given, "+" received, "" permitted. */
	sign: '' | '−' | '+';
	amount: string | null;
	symbol: string;
	address: string | null;
	native: boolean;
	/** The symbol is the token's own claim (`symbol_is_claim`): marked beside it. */
	claim?: boolean;
}
export interface PartyThing {
	kind: 'party';
	address: string | null;
	name: string | null;
	short: string;
	/** The core's tags for it (its card's `context.tags`): a block list's first, at most three. */
	tags: PartyTag[];
	/** When its lists and providers answered, on an inspection of a past block (its rows'). */
	answered: { lists: Answered | null; profile: Answered | null };
	/**
	 * Its creation not found: how many blocks before the block read it was first seen (a point's
	 * `Count.FirstSeenBlocks`), said as a bound.
	 */
	firstSeen: string | null;
	/** The slot role the line names it by ("Spender", "Via"): its caption is this row's. */
	role: string;
}
export interface TextThing {
	kind: 'text';
	text: string;
	lang?: string;
	/** A contract's own words (a revert reason): verbatim, in mono. */
	mono?: boolean;
}
/** An argument the core picked for the card: its name and value ("months 1", "beneficiary 你"). */
export interface ArgThing {
	kind: 'arg';
	name: string;
	value: string;
	address: string | null;
	/** The address is a token the report names: its symbol (a chip with its disc). */
	symbol: string | null;
	/** A long integer (over 24 digits), said by type and length: it opens step ①'s table. */
	long?: boolean;
	/** Its value is the core's reading of it (an amount in a token's unit), graded as interpretation. */
	inferred?: boolean;
	/** The amount's symbol is the token's own claim: marked beside it. */
	symbolClaim?: boolean;
}
/** One payment of a group: its amount, and to whom (the signer marked). */
export interface PaymentItem {
	amount: string;
	symbol: string;
	token: string | null;
	native: boolean;
	to: string | null;
	name: string | null;
	short: string;
	/** The payment is to the signer ("你" / "you"). */
	you: boolean;
	/** The run did not confirm it as stated (`Payment.confirmed`): why, said; null when it did. */
	unconfirmed: string | null;
}
/** A group of payments (`Payments`): how many, the total out, and each one (opened in place). */
export interface PaymentsThing {
	kind: 'payments';
	count: number;
	total: AssetThing | null;
	items: PaymentItem[];
}
/** One group of what an order gives: a collection and how many of it, or an amount of a token. */
export interface GiveGroup {
	symbol: string;
	/**
	 * A symbol with no letter or digit ("☵"): beside it, the collection's name from its contract
	 * card, else its short address.
	 */
	aside: string | null;
	/** The run did not confirm it as stated (`GiveItem.confirmed`): why, said; null when it did. */
	unconfirmed: string | null;
	address: string | null;
	native: boolean;
	count: number;
	amount: string | null;
}
/** What an order gives (`Gives`), by group, the largest first; how many items in all (`Count.Items`). */
export interface GivesThing {
	kind: 'gives';
	items: number | null;
	groups: GiveGroup[];
}
/** A run's control change (`ControlWrite`: a slot write, an event, or both): whose, which, from, to. */
export interface WriteThing {
	kind: 'write';
	/** "Safe 的实现合约" / "The Safe’s implementation" (an event's: "按合约发出的事件：…"). */
	what: string;
	/**
	 * Then the change, in order: words, and the values there are (an address with its identicon;
	 * the line's own account labelled, "Safe"). Absent values are not shown, nor words for them.
	 */
	parts: WritePart[];
}
export type WritePart = { text: string } | { address: string; label: string | null };
/** Assets under a short label ("收到 0.000975 ETH"), on their own line. */
export interface LabelledThing {
	kind: 'labelled';
	label: string;
	assets: AssetThing[];
}
/** A short link in a row ("4 个参数 ›"): it opens the step where the thing is. */
export interface LinkThing {
	kind: 'link';
	text: string;
}
/**
 * A batch of allowances (`Allowances`, a Permit2 batch), one member per line: its token with its
 * own amount, and its own expiry ("WETH · 无上限 · 已过期（时间）", "USDT · 1 · 永不过期").
 */
export interface AllowancesThing {
	kind: 'allowances';
	members: { asset: AssetThing; expiry: string | null; expired: boolean }[];
}
/**
 * A line the card says on a row beside its things, from a typed condition (the delegation that
 * stays when the call fails; a grant to an address with no code): words and addresses.
 */
export interface SaidThing {
	kind: 'said';
	/** Its test id ("delegation-stays", "no-code", "compared"). */
	id: 'delegation-stays' | 'no-code' | 'compared';
	parts: WritePart[];
}
/** One field of a descriptor-driven call: its label (the publisher's words) and its typed value. */
export interface FieldRow {
	label: string;
	value:
		| { kind: 'asset'; asset: AssetThing }
		| { kind: 'address'; address: string; you: boolean }
		| { kind: 'text'; text: string }
		/** An amount whose units are not determined: its raw integer, said as raw. */
		| { kind: 'raw'; raw: string; symbol: string | null };
	/** The formatter's warning on it, in this interface's words. */
	warning: string | null;
}
/** 内容 of a descriptor-driven call (`DescribedCall`): the function, then its fields one per line. */
export interface FieldsThing {
	kind: 'fields';
	fn: string | null;
	rows: FieldRow[];
}
export type Thing =
	| FieldsThing
	| AllowancesThing
	| SaidThing
	| LinkThing
	| LabelledThing
	| AssetThing
	| PartyThing
	| TextThing
	| ArgThing
	| PaymentsThing
	| GivesThing
	| WriteThing;

export interface CardWords {
	title: Record<string, string>;
	/** A title that names whose account (`Account.Owner`) when it is not the signer's: a Safe, or another account. */
	titleAs: Partial<Record<string, (safe: boolean) => string>>;
	/** "3 笔付款" / "3 payments". */
	payments: (n: number) => string;
	/** Before a group's total ("合计" / "total"). */
	total: string;
	/** What an order gives, before its groups ("给出 41 件" / "Gives 41 items"). */
	gives: (items: number | null) => string;
	/** What it gets back, before the assets ("收到" / "Gets"). */
	gets: string;
	/** The groups not shown, as the control that shows them ("+6 个系列"; `tokens`: some are tokens). */
	moreGroups: (n: number, tokens: boolean) => string;
	/** The members of a group, opened in place ("明细" / "each"), and closed again. */
	details: string;
	less: string;
	/** Whose control slot a run writes: the Safe's, the signer's, another account's ("0x1Db9…FCF4"). */
	whose: (who: { safe: boolean; you: boolean; short: string }, slot: string) => string;
	/** Before a change known from the contract's event only. */
	byEvent: string;
	/** 模拟 when the run's answer restates 内容 (`restates_what`): one short confirmation. */
	agrees: string;
	/** Before a contract's own revert reason ("失败：合约给出的原因"). */
	failsReason: string;
	/** A call's arguments the line does not list, as the link to step ①'s table ("4 个参数 ›"). */
	argCount: (n: number) => string;
	/**
	 * The words around a control change's values, by its shape and the values present (A: before,
	 * B: after): "从 A 换成 B", "从 A 转给 B", "加入 B"…
	 */
	change: (shape: ControlShape, before: boolean, after: boolean) => (string | 'A' | 'B')[];
	/** The tokens a sentence did not name, as the control that shows them all. */
	moreTokens: (n: number) => string;
	/** A long list's members beyond the first three, as the control that shows them ("另有 7 个"). */
	moreMembers: (n: number) => string;
	/** A token whose balance the run could not read ("0xA0b8… 余额没能读到"). */
	balanceUnread: (token: string) => string;
	/** A member the run did not show (`RunConfirmation::NotObserved`). */
	notObserved: string;
	/** A member the run showed with another amount (`RunConfirmation::Differently`). */
	observed: (amount: string) => string;
	/** A delegate (EIP-7702: the code the account runs), as the card's row label. */
	delegate: string;
	/** A counterparty first seen N blocks before the block read, its creation not found: a bound. */
	firstSeen: (blocks: string) => string;
	unlimited: string;
	labels: { content: string; party: string; sim: string; later: string };
	/** 内容 of a call no interface names. */
	unknownCall: string;
	/** 内容 while the core is still reading what the call does. */
	identifying: string;
	/** The title of a decoded call: the action and the function's name. */
	call: (fn: string) => string;
	/** An argument that is the sender itself. */
	you: string;
	/** A batch member's own allowance has already expired: when. */
	expired: (time: string) => string;
	/** A batch member's own allowance never expires. */
	neverExpires: string;
	/** A batch member's own allowance ends then. */
	until: (time: string) => string;
	/**
	 * 模拟 of a reverting EIP-7702 transaction (`DelegationStays`): the delegation still takes
	 * effect; the words before and after the delegate's address.
	 */
	delegationStays: [string, string];
	/** 以后 of a grant to (or through) an address with no code on that chain (`NoCodeAtThisBlock`). */
	laterNoCode: string;
	/** The title of a call whose target is not known to be a contract (no code read yet, no chain). */
	callPlain: string;
	/** A descriptor's field label: its publisher's words, untranslated (on hover / to a reader). */
	authored: string;
	/** A user operation Elume cannot read: a call to its smart account (by its function when named). */
	callAccount: (fn: string | null) => string;
	/** Beside a symbol that is the token's own claim (its `symbol()`), and what that means on hover. */
	claimMark: string;
	claimTitle: string;
	/** 以后's no-code line after the address it names (`NoCode`). */
	laterNoCodeAt: string;
	/** An amount of a descriptor field whose units are not determined. */
	unresolved: (raw: string) => string;
	/** A descriptor field's warning (`RowWarning`), by its kind. */
	fieldWarning: (w: RowWarning) => string;
}

type RowWarning = NonNullable<Extract<BriefSlot, { kind: 'Fields' }>['fields'][number]['warning']>;

interface Slot {
	kind: string;
	role?: unknown;
	asset?: {
		symbol?: string | null;
		native?: boolean;
		address?: string | null;
		token_id?: string | null;
		identity?: { name?: string } | null;
	};
	amount?: { text?: string; value?: string | null; unlimited?: boolean; near?: string | null };
	party?: {
		address?: string | null;
		name?: string | null;
		identity?: { name?: string; kind?: unknown } | null;
	};
	text?: string;
}

const PARTY_ORDER = [
	'Spender',
	'Operator',
	'Recipient',
	'Delegate',
	'Controller',
	'Via',
	'Target',
	'Site',
	'Verifier'
];

/** The assets a line names, each with its amount: what is given, received or permitted. */
export function assetsOf(
	a: Answer | null,
	native: string,
	intl: string,
	// Kept for callers; the shared formatter words amounts (unlimited too).
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	_w?: CardWords
): AssetThing[] {
	if (!a) return [];
	const slots = a.slots as Slot[];
	const out: AssetThing[] = [];
	// The k-th asset of a role is counted by the k-th amount of that role (a line of several
	// tokens carries each one's own): never the first amount for every token.
	const seen: Record<string, number> = {};
	for (const s of slots) {
		if (s.kind !== 'Asset' || !s.asset) continue;
		const role = tag(s.role);
		const k = (seen[role] = (seen[role] ?? -1) + 1);
		const amounts = slots.filter((x) => x.kind === 'Amount' && tag(x.role) === role);
		// One amount for several assets (every member unlimited, said once): each one's.
		const amt = (amounts.length === 1 ? amounts[0] : amounts[k])?.amount;
		const sym =
			s.asset.symbol ??
			(s.asset.native ? native : (s.asset.identity?.name ?? short4(s.asset.address ?? '')));
		out.push({
			kind: 'asset',
			sign: role === 'Give' ? '−' : role === 'Get' ? '+' : '',
			amount: amt ? amountShown(amt, intl) : null,
			symbol: `${sym}${s.asset.token_id ? ` #${s.asset.token_id.slice(0, 8)}` : ''}`,
			address: s.asset.address ?? null,
			native: !!s.asset.native,
			claim: (s.asset as { symbol_is_claim?: boolean }).symbol_is_claim === true
		});
	}
	return out;
}

/**
 * The core's tags for an address, from its card (a contract's, a delegate's or an account's
 * `context.tags`), matched by address: in the core's order, except that a block list's come
 * first (never cut); at most three in all.
 */
export function cardTagsOf(report: Report, address: string | null): PartyTag[] {
	if (!address) return [];
	const key = address.toLowerCase();
	type AnyCard = { address: string; context?: { tags?: PartyTag[] } | null };
	const cards: AnyCard[] = [
		...(report.contracts ?? []).flatMap((c) => [c.card, c.delegate_card]),
		...(report.accounts ?? [])
	].filter((c): c is NonNullable<typeof c> => !!c) as unknown as AnyCard[];
	const tags = cards.find((c) => c.address.toLowerCase() === key)?.context?.tags ?? [];
	// The card shows only positive list hits and providers' flags (step ① has the rest, "on no
	// list" worded in full there); a block list's hit and a provider's flag first, never cut.
	const heavy = (t: PartyTag) => t.kind === 'OnBlockList' || t.kind === 'ProviderFlag';
	const listHit = (t: PartyTag) => t.kind === 'OnAllowList' || t.kind === 'OnTokenList';
	const block = tags.filter(heavy);
	const rest = tags.filter(listHit);
	return [...block, ...rest.slice(0, Math.max(0, 3 - block.length))];
}

/** The counterparty: the first party a line names, with the core's tags for it. */
export function partyOf(
	a: Answer | null,
	report: Report,
	lang = 'en',
	roles: readonly string[] = PARTY_ORDER
): PartyThing | null {
	if (!a) return null;
	const parties = (a.slots as Slot[]).filter(
		(s) => s.kind === 'Party' && s.party && roles.includes(tag(s.role))
	);
	parties.sort((x, y) => roles.indexOf(tag(x.role)) - roles.indexOf(tag(y.role)));
	const p = parties[0]?.party;
	if (!p) return null;
	const n = p.identity?.name ?? p.name;
	return {
		kind: 'party',
		address: p.address ?? null,
		name: n ? displayName(n, lang, p.identity ? tag(p.identity.kind) : null) : null,
		short: p.address ? short4(p.address) : '',
		tags: cardTagsOf(report, p.address ?? null),
		answered: answeredOf(report, p.address),
		firstSeen: null,
		role: tag(parties[0].role)
	};
}

/** The function a call line names (when there is no asset to show). */
export const functionOf = (a: Answer | null): string | null =>
	((a?.slots ?? []) as Slot[]).find((s) => s.kind === 'Text' && tag(s.role) === 'Function')?.text ??
	null;

export const CARD_WORDS: Record<string, CardWords> = {
	zh: {
		titleAs: {
			RunCodeAs: (safe) => (safe ? '以 Safe 的身份运行代码' : '以该账户的身份运行代码'),
			CallAs: (safe) => (safe ? '代 Safe 调用' : '代该账户调用')
		},
		payments: (n) => `${n} 笔付款`,
		total: '合计',
		gives: (n) => (n ? `给出 ${n} 项：` : '给出：'),
		gets: '收到',
		moreGroups: (n, tokens) => (tokens ? `+${n} 项` : `+${n} 个系列`),
		details: '明细',
		less: '收起',
		whose: (w, slot) =>
			w.safe ? `Safe 的${slot}` : w.you ? `你的账户的${slot}` : `${w.short} 的${slot}`,
		byEvent: '按合约发出的事件：',
		agrees: '模拟结果一致',
		failsReason: '失败：合约给出的原因',
		argCount: (n) => `${n} 个参数 ›`,
		change: (shape, a, b) => {
			const v = b ? 'B' : 'A';
			switch (shape) {
				case 'add':
					return ['加入', v];
				case 'remove':
					return ['去掉', v];
				case 'grant':
					return ['授予', v];
				case 'revoke':
					return ['收回', v];
				default: {
					const to = shape === 'transfer' ? '转给' : '换成';
					return a && b
						? ['从', 'A', to, 'B']
						: b
							? [shape === 'transfer' ? '转给' : '变为', 'B']
							: a
								? [shape === 'transfer' ? '不再属于' : '不再是', 'A']
								: ['有变化'];
				}
			}
		},
		delegate: '委托',
		moreTokens: (n) => `+${n} 种代币`,
		moreMembers: (n) => `另有 ${n} 个`,
		balanceUnread: (t) => `${t} 余额没能读到`,
		notObserved: '模拟中未见',
		observed: (a) => `模拟中为 ${a}`,
		firstSeen: (n) => `最早见于 ${n} 个区块前 · 未找到创建记录`,
		title: {
			AllowUnlimited: '授权',
			AllowUpTo: '授权',
			AllowAll: '授权全部',
			AllowOnce: '一次性授权',
			AllowMany: '授权',
			AllowManyUnlimited: '授权',
			Revoke: '撤销授权',
			SendAsset: '转账',
			SendMany: '转账',
			ReceiveAsset: '收款',
			Swap: '兑换',
			Order: '挂单',
			OrderMany: '挂单',
			HandControl: '交出控制权',
			NameDelegate: '指定代理',
			DelegateAccount: '账户委托',
			RunCodeAs: '以你的账户运行代码',
			CallAs: '代你调用',
			CallFunction: '调用合约',
			CallUnknown: '调用合约',
			Deploy: '部署合约',
			SignIn: '登录',
			SignMessage: '签名消息',
			SignRawHash: '签原始哈希',
			Hook: '附带调用',
			Unclear: '无法归类',
			// The card's title is the descriptor's own words; this only when it has none.
			DescribedCall: '调用合约'
		},
		unlimited: '无上限',
		labels: { content: '内容', party: '对方', sim: '模拟', later: '以后' },
		unknownCall: '未能识别的函数',
		identifying: '正在识别…',
		call: (fn) => `调用 ${fn}`,
		you: '你',
		expired: (t) => `已过期（${t}）`,
		neverExpires: '永不过期',
		until: (t) => `${t} 到期`,
		delegationStays: ['调用会失败，但委托仍会生效：账户此后运行', '的代码'],
		callPlain: '调用',
		authored: '描述发布方的原话（未翻译）',
		callAccount: (fn) => (fn ? `调用智能账户的 ${fn}` : '调用智能账户'),
		claimMark: '自报',
		claimTitle: '代币自己报的符号（它的 symbol()），不是名单给的',
		laterNoCodeAt: '在这条链上（读取的区块）还没有代码：除非以后在那里部署代码，否则拿不走任何东西',
		unresolved: (raw) => `单位未确定 · 原始数 ${raw}`,
		fieldWarning: (x) =>
			x.kind === 'Other'
				? `描述的提示：${x.code}`
				: (wordOf(x.kind, {
						UnknownAddress: '没能解析出这个地址的名字',
						UnknownToken: '没能识别这个代币',
						UnknownChain: '没能识别这条链',
						UnknownEncoding: '没能识别这种编码',
						UnknownNftCollection: '没能识别这个 NFT 系列',
						UnknownBlock: '没能识别这个区块'
					}) ?? x.kind),
		laterNoCode:
			'授权涉及的地址在这条链上（读取的区块）还没有代码：除非以后在那里部署代码，否则拿不走任何东西'
	},
	en: {
		titleAs: {
			RunCodeAs: (safe) => (safe ? 'Run code as the Safe' : 'Run code as that account'),
			CallAs: (safe) => (safe ? 'Call as the Safe' : 'Call as that account')
		},
		payments: (n) => `${n} ${n === 1 ? 'payment' : 'payments'}`,
		total: 'total',
		gives: (n) => (n ? `Gives ${n} ${n === 1 ? 'item' : 'items'}:` : 'Gives:'),
		gets: 'Gets',
		moreGroups: (n, tokens) =>
			tokens ? `+${n} more` : `+${n} more ${n === 1 ? 'collection' : 'collections'}`,
		details: 'each',
		less: 'less',
		whose: (w, slot) =>
			w.safe ? `The Safe’s ${slot}` : w.you ? `Your account’s ${slot}` : `${w.short}’s ${slot}`,
		byEvent: 'By the event the contract emitted: ',
		agrees: 'Simulation agrees',
		failsReason: 'Fails: the contract’s reason',
		argCount: (n) => `${n} ${n === 1 ? 'argument' : 'arguments'} ›`,
		// Spaced: the change reads as one text with the values in it.
		change: (shape, a, b) => {
			const v = b ? 'B' : 'A';
			switch (shape) {
				case 'add':
					return [' adds ', v];
				case 'remove':
					return [' removes ', v];
				case 'grant':
					return [' granted to ', v];
				case 'revoke':
					return [' revoked from ', v];
				default: {
					const t = shape === 'transfer';
					return a && b
						? [t ? ' passes from ' : ' from ', 'A', ' to ', 'B']
						: b
							? [t ? ' passes to ' : ' becomes ', 'B']
							: a
								? [t ? ' no longer belongs to ' : ' is no longer ', 'A']
								: [' changes'];
				}
			}
		},
		delegate: 'Delegate',
		moreTokens: (n) => `+${n} more tokens`,
		moreMembers: (n) => `${n} more`,
		balanceUnread: (t) => `balance of ${t} could not be read`,
		notObserved: 'not seen in the run',
		observed: (a) => `the run shows ${a}`,
		firstSeen: (n) => `first seen ${n} blocks before · creation not found`,
		title: {
			AllowUnlimited: 'Approve',
			AllowUpTo: 'Approve',
			AllowAll: 'Approve all',
			AllowOnce: 'Approve once',
			AllowMany: 'Approve',
			AllowManyUnlimited: 'Approve',
			Revoke: 'Revoke',
			SendAsset: 'Send',
			SendMany: 'Send',
			ReceiveAsset: 'Receive',
			Swap: 'Swap',
			Order: 'Order',
			OrderMany: 'Order',
			HandControl: 'Hand over control',
			NameDelegate: 'Name a delegate',
			DelegateAccount: 'Delegate account',
			RunCodeAs: 'Run code as you',
			CallAs: 'Call for you',
			CallFunction: 'Contract call',
			CallUnknown: 'Contract call',
			Deploy: 'Deploy',
			SignIn: 'Sign in',
			SignMessage: 'Sign a message',
			SignRawHash: 'Sign a raw hash',
			Hook: 'Hook',
			Unclear: 'Unclassified',
			DescribedCall: 'Contract call'
		},
		unlimited: 'no limit',
		labels: { content: 'Content', party: 'With', sim: 'Simulated', later: 'Later' },
		unknownCall: 'an unrecognised function',
		identifying: 'Identifying…',
		call: (fn) => `Call ${fn}`,
		you: 'you',
		expired: (t) => `expired (${t})`,
		neverExpires: 'never expires',
		until: (t) => `until ${t}`,
		delegationStays: [
			'The call fails, but the delegation still takes effect: the account runs',
			'’s code from then on'
		],
		callPlain: 'Call',
		authored: 'the descriptor publisher’s own words',
		callAccount: (fn) => (fn ? `Call the smart account’s ${fn}` : 'Call the smart account'),
		claimMark: 'own claim',
		claimTitle: 'the token’s own symbol (its symbol()), not a list’s',
		laterNoCodeAt:
			'has no code on this chain at the block read: nothing can be taken unless code is deployed there later',
		unresolved: (raw) => `units not determined · raw ${raw}`,
		fieldWarning: (x) =>
			x.kind === 'Other'
				? `the descriptor’s note: ${x.code}`
				: (wordOf(x.kind, {
						UnknownAddress: 'the address’s name was not resolved',
						UnknownToken: 'the token was not recognised',
						UnknownChain: 'the chain was not recognised',
						UnknownEncoding: 'the encoding was not recognised',
						UnknownNftCollection: 'the NFT collection was not recognised',
						UnknownBlock: 'the block was not recognised'
					}) ?? x.kind),
		laterNoCode:
			'An address this grant names has no code on this chain at the block read: nothing can be taken unless code is deployed there later'
	}
};
export const cardWordsOf = (code: string) => CARD_WORDS[code] ?? CARD_WORDS.en;

/**
 * The arguments a call line carries (the core picks at most three): chips of name and value.
 * An integer is said in full with separators and no unit (the core attaches none); an address
 * the report names as a token carries its symbol (typed: the report's own asset). A value is
 * shown as the core types it (an address packed in a uint stays an integer).
 */
export function argsOf(
	a: Answer | null,
	intl: string,
	w: CardWords,
	report: Report | null = null
): ArgThing[] {
	const slot = ((a?.slots ?? []) as { kind: string; args?: unknown[] }[]).find(
		(s) => s.kind === 'Args'
	);
	const code = intl.startsWith('zh') ? 'zh' : 'en';
	return (
		(slot?.args ?? []) as { name?: string; ty?: string; value?: string; note?: unknown }[]
	).map((x) => {
		const v = String(x.value ?? '');
		// The least-return argument in the paid token's unit (core round 21c): said, as a reading.
		const inf = argNoteOf(x.note as never).inferred;
		if (inf)
			return {
				kind: 'arg',
				name: x.name ?? '',
				value: inferredText(inf, intl),
				address: null,
				symbol: null,
				inferred: true,
				symbolClaim:
					!inf.amount.raw &&
					(x.note as { asset?: { symbol_is_claim?: boolean } }).asset?.symbol_is_claim === true
			};
		const sender = tag(x.note) === 'TheSender';
		const address = /^0x[0-9a-fA-F]{40}$/.test(v) ? v : null;
		const token = address && report ? tokenOf(report, address) : null;
		const n = /^\d{4,}$/.test(v) ? integerArg(v, intl) : null;
		return {
			kind: 'arg',
			name: x.name ?? '',
			value: sender
				? w.you
				: address
					? short4(address)
					: n?.kind === 'long'
						? `${longInteger(x.ty ?? '', n.digits, code)} ›`
						: n?.kind === 'grouped'
							? n.text
							: v.length > 18
								? `${v.slice(0, 8)}…${v.slice(-6)}`
								: v,
			address: sender ? null : address,
			symbol: token?.symbol ?? null,
			long: n?.kind === 'long'
		};
	});
}

/** A function's name, from the signature the call line carries ("subscribe(bytes32,…)" → "subscribe"). */
export const functionName = (fn: string | null) => (fn ? fn.split('(')[0] : null);

type SlotOf<K extends BriefSlot['kind']> = Extract<BriefSlot, { kind: K }>;
const slotsOf = (a: Answer | null) => (a?.slots ?? []) as BriefSlot[];
const countOf = (a: Answer | null, role: string) =>
	(
		slotsOf(a).find((s) => s.kind === 'Count' && tag(s.role) === role) as
			SlotOf<'Count'> | undefined
	)?.count;

const symbolOf = (x: GistAsset, native: string) =>
	x.symbol ?? (x.native ? native : (x.identity?.name ?? short4(x.address ?? '')));
/** An amount by the one shared formatter (exact value; raw units, bounds and `near` said). */
const amountOf = (x: GistAmount, intl: string, w: CardWords) =>
	x.unlimited ? w.unlimited : amountShown(x, intl);

/**
 * Whose account a line is about: its `Account.Owner`, else its `AssetsBelongTo` condition's
 * account (never the signer's when the request acts for a Safe or another owner).
 */
export function ownerOf(a: Answer | null): BriefAccount | null {
	const own = slotsOf(a).find((s) => s.kind === 'Account' && tag(s.role) === 'Owner') as
		SlotOf<'Account'> | undefined;
	if (own) return own.account;
	const c = (a?.conditions ?? []).find((x) => tag(x) === 'AssetsBelongTo') as
		{ account?: BriefAccount } | undefined;
	return c?.account ?? null;
}

/** The card's title: the action word, naming whose account when it is a Safe's or another's. */
export function titleOf(id: string, owner: BriefAccount | null, w: CardWords): string | undefined {
	const as = w.titleAs[id];
	if (as && owner && !owner.is_signer && owner.address) return as(tag(owner.kind) === 'Safe');
	return w.title[id];
}

/** A group of payments (`Payments`, `Amount.Total`, `Count.Members`): the card's 内容. */
export function paymentsOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords
): PaymentsThing | null {
	const slots = slotsOf(a);
	const pays = slots.find((s) => s.kind === 'Payments') as SlotOf<'Payments'> | undefined;
	if (!pays?.payments.length) return null;
	const asset = (
		slots.find((s) => s.kind === 'Asset' && tag(s.role) === 'Give') as SlotOf<'Asset'> | undefined
	)?.asset;
	const total = (
		slots.find((s) => s.kind === 'Amount' && tag(s.role) === 'Total') as
			SlotOf<'Amount'> | undefined
	)?.amount;
	const symbol = asset ? symbolOf(asset, native) : '';
	return {
		kind: 'payments',
		count: countOf(a, 'Members') ?? pays.payments.length,
		total: total
			? {
					kind: 'asset',
					sign: '−',
					amount: amountOf(total, intl, w),
					symbol,
					address: asset?.address ?? null,
					native: !!asset?.native
				}
			: null,
		items: pays.payments.map((p) => {
			const n = p.to.identity?.name ?? p.to.name;
			return {
				amount: amountOf(p.amount, intl, w),
				symbol,
				token: asset?.address ?? null,
				native: !!asset?.native,
				to: p.to.address ?? null,
				name: n ? displayName(n, 'en', p.to.identity ? tag(p.to.identity.kind) : null) : null,
				short: p.to.address ? short4(p.to.address) : '',
				you: p.to_signer,
				unconfirmed: unconfirmedOf((p as { confirmed?: RunConfirmation | null }).confirmed, intl, w)
			};
		})
	};
}

/** A symbol with no letter or digit in it ("☵"): it names nothing a reader can say. */
const unreadable = (symbol: string) => !/[\p{L}\p{N}]/u.test(symbol);

/** An address's name on its contract card (a contract's, a delegate's or an account's), if any. */
function cardNameOf(report: Report | null, address: string | null | undefined): string | null {
	if (!report || !address) return null;
	const key = address.toLowerCase();
	type Named = { address: string; name?: { name?: string } | null };
	const cards = [
		...(report.contracts ?? []).flatMap((c) => [c.card, c.delegate_card]),
		...(report.accounts ?? [])
	].filter((c): c is NonNullable<typeof c> => !!c) as unknown as Named[];
	const n = cards.find((c) => c.address.toLowerCase() === key)?.name?.name;
	return n && !unreadable(n) ? n : null;
}

/** What an order gives (`Gives`, `Count.Items`), the largest groups first. */
export function givesOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords,
	report: Report | null = null
): GivesThing | null {
	const g = slotsOf(a).find((s) => s.kind === 'Gives') as SlotOf<'Gives'> | undefined;
	if (!g?.items.length) return null;
	return {
		kind: 'gives',
		items: countOf(a, 'Items') ?? null,
		groups: givesInOrder(g.items).map((i) => ({
			symbol: symbolOf(i.asset, native),
			aside: unreadable(symbolOf(i.asset, native))
				? (cardNameOf(report, i.asset.address) ??
					(i.asset.address ? short4(i.asset.address) : null))
				: null,
			address: i.asset.address ?? null,
			native: !!i.asset.native,
			count: i.count,
			amount: i.amount ? amountOf(i.amount, intl, w) : null,
			unconfirmed: unconfirmedOf((i as { confirmed?: RunConfirmation | null }).confirmed, intl, w)
		}))
	};
}

/**
 * A member the run did not confirm as stated (core round 19): not seen in the run, or seen with
 * another amount; nothing when as stated, or when there was no run (the 模拟 row says so).
 */
function unconfirmedOf(c: RunConfirmation | null | undefined, intl: string, w: CardWords) {
	if (!c) return null;
	if (c.kind === 'NotObserved') return w.notObserved;
	if (c.kind === 'Differently') return w.observed(amountOf(c.observed, intl, w));
	return null;
}

/** A run's control changes (`ControlWrite`): whose (as `Account.Owner` names it), which, from, to. */
export function writesOf(a: Answer | null, code: string, w: CardWords): WriteThing[] {
	const owner = ownerOf(a);
	const bw = wordsOf(code);
	return slotsOf(a)
		.filter((s): s is SlotOf<'ControlWrite'> => s.kind === 'ControlWrite')
		.map(({ write: x }) => {
			const same = !!owner?.address && owner.address.toLowerCase() === x.account.toLowerCase();
			const slot = x.slot ? (tag(x.slot) as keyof typeof bw.controlSlot) : null;
			const event = x.event ? (tag(x.event) as ControlEventName) : null;
			const noun = slot
				? (bw.controlSlot[slot] ?? slot)
				: event
					? (bw.controlEvent[event] ?? event)
					: bw.controlAny;
			const byEvent = !slot && !!event;
			const shape = (event && CONTROL_EVENT_SHAPE[event]) || 'change';
			// The line's own account, where a value is it: "Safe" (or "你") before its address.
			const valueOf = (v: string): WritePart =>
				/^0x[0-9a-fA-F]{40}$/.test(v)
					? {
							address: v,
							label:
								owner?.address && owner.address.toLowerCase() === v.toLowerCase()
									? owner.is_signer
										? w.you
										: tag(owner.kind) === 'Safe'
											? 'Safe'
											: null
									: null
						}
					: { text: v };
			const before = x.before || null;
			const after = x.after || null;
			return {
				kind: 'write',
				what: `${byEvent ? w.byEvent : ''}${w.whose(
					{
						safe: same && tag(owner?.kind) === 'Safe',
						you: same && !!owner?.is_signer,
						short: short4(x.account)
					},
					noun
				)}`,
				parts: w
					.change(shape, !!before, !!after)
					.map((p) => (p === 'A' ? valueOf(before!) : p === 'B' ? valueOf(after!) : { text: p }))
			};
		});
}

/**
 * The run's changes to the signer, typed (`Overview.changes`, round 19): each asset with its
 * signed amount (an NFT by its id); all of them, as the 模拟 row's things.
 */
export function changesOf(report: Report, native: string, intl: string): AssetThing[] {
	const all = ((report as { overview?: { changes?: BalanceChange[] } | null }).overview?.changes ??
		[]) as BalanceChange[];
	return all
		.filter((c) => c.is_signer)
		.map((c) => ({
			kind: 'asset',
			sign: tag(c.sign) === 'Out' ? '−' : '+',
			amount: c.amount ? amountShown(c.amount, intl) : null,
			symbol: `${symbolOf(c.asset, native)}${c.token_id != null ? ` #${c.token_id}` : ''}`,
			address: c.asset.address ?? null,
			native: !!c.asset.native,
			claim: c.asset.symbol_is_claim === true
		}));
}

/**
 * 模拟: the run's changes as the `now` line types them (`Balance`, one per change; the asset by
 * address, its symbol the token's own claim unless listed), and each token whose balance could
 * not be read (`BalanceUnread`) said so — never "no change".
 */
export function balancesOf(a: Answer | null, native: string, intl: string, w: CardWords): Thing[] {
	const out: Thing[] = [];
	for (const s of slotsOf(a)) {
		if (s.kind === 'Balance') {
			const c = s.change;
			out.push({
				kind: 'asset',
				sign: tag(c.sign) === 'Out' ? '−' : '+',
				amount: c.amount ? amountShown(c.amount, intl) : null,
				symbol: `${symbolOf(c.asset, native)}${c.token_id != null ? ` #${c.token_id}` : ''}`,
				address: c.asset.address ?? null,
				native: !!c.asset.native,
				claim: c.asset.symbol_is_claim === true
			});
		} else if (s.kind === 'BalanceUnread')
			out.push({
				kind: 'text',
				text: w.balanceUnread(/^0x[0-9a-fA-F]{40}$/.test(s.token) ? short4(s.token) : s.token)
			});
	}
	return out;
}

/** The slots a row's things show, by key ("Payments", "Amount.Total"): their captions are not said again. */
export function shownKeys(list: readonly Thing[] | null): string[] {
	const keys = new Set<string>();
	const add = (...k: string[]) => k.forEach((x) => keys.add(x));
	for (const x of list ?? []) {
		if (x.kind === 'payments')
			add('Payments', 'Asset.Give', 'Amount.Give', 'Amount.Total', 'Count.Members');
		if (x.kind === 'gives')
			add('Gives', 'Count.Items', 'Count.Collections', 'Asset.Give', 'Amount.Give');
		if (x.kind === 'write') add('ControlWrite', 'Account.Owner');
		if (x.kind === 'allowances')
			add('Allowances', 'Asset.Permitted', 'Amount.Permitted', 'Count.Members');
		if (x.kind === 'said')
			add(
				...(x.id === 'no-code'
					? ['condition:NoCodeAtThisBlock', 'NoCode']
					: x.id === 'compared'
						? ['Compared']
						: ['condition:DelegationStays'])
			);
		if (x.kind === 'fields')
			add('Described', 'Fields', 'Undisplayed', 'Text.Function', 'Args', 'Count.Args');
	}
	return [...keys];
}

/**
 * A counterparty's age as a bound: the overview's `NewUnlistedCounterparty` point for that
 * address, its creation not found (`Count.FirstSeenBlocks`, no `Count.AgeDays`).
 */
export function firstSeenOf(
	points: readonly (Answer['point'] | undefined)[],
	address: string | null,
	intl: string
): string | null {
	if (!address) return null;
	for (const p of points) {
		if (!p || p.id !== 'NewUnlistedCounterparty') continue;
		const slots = p.slots as BriefSlot[];
		const who = slots.find((s) => s.kind === 'Party' && tag(s.role) === 'Subject') as
			SlotOf<'Party'> | undefined;
		if (who?.party.address?.toLowerCase() !== address.toLowerCase()) continue;
		if (slots.some((s) => s.kind === 'Count' && tag(s.role) === 'AgeDays')) continue;
		const n = slots.find((s) => s.kind === 'Count' && tag(s.role) === 'FirstSeenBlocks') as
			SlotOf<'Count'> | undefined;
		if (n) return readable(String(n.count), intl).full;
	}
	return null;
}

/**
 * 内容 of a batch of allowances (`Allowances`, core round 20): each member on its own line, its
 * token with its own amount and its own expiry (the signature's deadline is the row's caption).
 */
export function allowancesOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords
): AllowancesThing | null {
	const slot = slotsOf(a).find((s) => s.kind === 'Allowances') as SlotOf<'Allowances'> | undefined;
	if (!slot?.members.length) return null;
	return {
		kind: 'allowances',
		members: slot.members.map((m) => ({
			asset: {
				kind: 'asset',
				sign: '',
				amount: m.amount ? amountOf(m.amount, intl, w) : null,
				symbol: symbolOf(m.asset, native),
				address: m.asset.address ?? null,
				native: !!m.asset.native,
				claim: m.asset.symbol_is_claim === true
			},
			expired: !!m.expired_at,
			expiry: m.expired_at
				? w.expired(timeOf(m.expired_at, intl))
				: m.until?.never
					? w.neverExpires
					: m.until
						? w.until(timeOf(m.until.text, intl))
						: null
		}))
	};
}

/** A typed condition of the line, by its kind. */
const conditionOf = (a: Answer | null, kind: string) =>
	(a?.conditions ?? []).find((c) => tag(c) === kind) as Record<string, unknown> | undefined;

/** 模拟 of a reverting EIP-7702 transaction: the delegation still takes effect (`DelegationStays`). */
export function delegationStaysOf(a: Answer | null, w: CardWords): SaidThing | null {
	const c = conditionOf(a, 'DelegationStays');
	if (!c) return null;
	const d = typeof c.delegate === 'string' ? c.delegate : null;
	return {
		kind: 'said',
		id: 'delegation-stays',
		parts: d
			? [
					{ text: w.delegationStays[0] },
					{ address: d, label: null },
					{ text: w.delegationStays[1] }
				]
			: [{ text: w.delegationStays[0] }]
	};
}

/** 以后 of a grant to (or through) an address with no code on that chain (`NoCodeAtThisBlock`). */
export function laterNoCodeOf(a: Answer | null, w: CardWords): SaidThing | null {
	if (!conditionOf(a, 'NoCodeAtThisBlock')) return null;
	// The address it names (`NoCode`, core round 21), else the general words.
	const at = slotsOf(a).find((s) => s.kind === 'NoCode') as SlotOf<'NoCode'> | undefined;
	return {
		kind: 'said',
		id: 'no-code',
		parts: at
			? [{ address: at.address, label: null }, { text: w.laterNoCodeAt }]
			: [{ text: w.laterNoCode }]
	};
}

/** 模拟 of a failing run: what it gave beside the least the request asks (`Compared`). */
export function comparedOf(
	a: Answer | null,
	f: { code: string; intl: string; native: string }
): SaidThing | null {
	const c = slotsOf(a).find((s) => s.kind === 'Compared') as SlotOf<'Compared'> | undefined;
	return c
		? {
				kind: 'said',
				id: 'compared',
				parts: [{ text: comparedText(c.compared, { ...f, checking: false }) }]
			}
		: null;
}

/** A descriptor-driven call (`Described`): its words, whose, and whether attested. */
export function describedOf(a: Answer | null) {
	const d = slotsOf(a).find((s) => s.kind === 'Described') as SlotOf<'Described'> | undefined;
	if (!d) return null;
	const c = d.call;
	return {
		title: (c.interpolated ?? c.intent).text,
		owner: c.provenance.owner ?? c.intent.author.owner ?? null,
		attested: c.provenance.attested,
		functionName: c.function_name
	};
}

/** 内容 of a descriptor-driven call: the function and the fields, typed. */
export function fieldsOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords
): FieldsThing | null {
	const fs = slotsOf(a).find((s) => s.kind === 'Fields') as SlotOf<'Fields'> | undefined;
	const d = describedOf(a);
	if (!fs && !d) return null;
	return {
		kind: 'fields',
		fn: d?.functionName ?? null,
		rows: (fs?.fields ?? []).map((x) => {
			const v = x.value;
			const value: FieldRow['value'] =
				v.kind === 'Amount'
					? {
							kind: 'asset',
							asset: {
								kind: 'asset',
								sign: '',
								amount: amountOf(v.amount, intl, w),
								symbol: symbolOf(v.asset, native),
								address: v.asset.address ?? null,
								native: !!v.asset.native,
								claim: v.asset.symbol_is_claim === true
							}
						}
					: v.kind === 'AmountUnresolved'
						? { kind: 'raw', raw: v.raw, symbol: v.asset ? symbolOf(v.asset, native) : null }
						: v.kind === 'Address'
							? { kind: 'address', address: v.address, you: tag(v.note) === 'TheSender' }
							: v.kind === 'Rendered'
								? { kind: 'text', text: v.text }
								: unhandled(v, { kind: 'text', text: '' });
			return { label: x.label, value, warning: x.warning ? w.fieldWarning(x.warning) : null };
		})
	};
}

/** The decoded arguments the descriptor does not show (`Undisplayed`), by name. */
export function undisplayedOf(a: Answer | null): string[] {
	const u = slotsOf(a).find((s) => s.kind === 'Undisplayed') as SlotOf<'Undisplayed'> | undefined;
	return (u?.args ?? []).map((x) => x.arg.name || x.arg.ty);
}

export type RowKey = 'what' | 'party' | 'delegate' | 'now' | 'later';

/** One row of the card: its label, the answer it shows, its things (null: the sentence), its captions. */
export interface CardRow {
	key: RowKey;
	label: string;
	answer: Answer;
	things: Thing[] | null;
	/** Said on the row after its things (or its sentence): from a typed condition of the line. */
	extra: Thing[];
	/** The captions, less what the row's things already show (by slot key, never by text). */
	notes: string[];
}

export interface Card {
	/** The action word; one short sentence when no word carries it. */
	title: string;
	/**
	 * The title is a descriptor's own words (`DescribedCall`, core round 21), shown untranslated and
	 * attributed: whose they are and whether attested (a caption in this interface's words), and
	 * the grade of the line they come from.
	 */
	attribution: {
		caption: string;
		grade: Answer['grade'];
		layer: Answer['layer'];
		sources: string[];
	} | null;
	/** What the core says to read first, under the title (a block-list hit, where proceeds go…). */
	points: NonNullable<Answer['pointSaid']>[];
	rows: CardRow[];
	/** 以后 of several tokens: all of them (the sentence names three), opened in place. */
	laterTokens: AssetThing[];
	/** Still reading what the call does: 内容 says so, the title is neutral. */
	identifying: boolean;
}

export interface CardFormat {
	code: string;
	intl: string;
	native: string;
	/** Checks still run. */
	checking: boolean;
	/** The request's kind in words (the title while still identifying). */
	kindName: string;
	/** The title when nothing names the action. */
	notReduced: string;
}

/**
 * Contract 7's card, from the core's overview: the title, the point line, and the rows 内容 /
 * 对方 / (委托) / 模拟 / 以后, each with its things and its captions. Every decision is by slot
 * key or condition kind (typed), never by matching rendered text.
 */
export function cardOf(report: Report, ov: Overview, f: CardFormat): Card {
	const w = cardWordsOf(f.code);
	const { native, intl } = f;
	const what = ov.what;
	const assets = assetsOf(what, native, intl, w);
	const firstParty = partyOf(what, report, f.code);
	const party = firstParty
		? {
				...firstParty,
				firstSeen: firstSeenOf(
					[ov.what.point, ov.now?.point, ov.later?.point],
					firstParty.address,
					intl
				)
			}
		: null;
	const d = partyOf(what, report, f.code, ['Delegate']);
	const delegate = d && d.address !== party?.address ? d : null;
	const fn = functionOf(what);
	const args = argsOf(what, intl, w, report);
	const pays = paymentsOf(what, native, intl, w);
	const gives = givesOf(what, native, intl, w, report);
	const allowances = allowancesOf(what, native, intl, w);
	// A call one registry descriptor renders: its function and fields; the arguments it does not
	// show, as one quiet line that opens step ①'s table.
	const described = describedOf(what);
	const fields = described ? fieldsOf(what, native, intl, w) : null;
	const hidden = described ? undisplayedOf(what) : [];
	const gets = assets.filter((x) => x.sign === '+').map((x) => ({ ...x, sign: '' as const }));
	const identifying = f.checking && (what.id === 'CallUnknown' || what.id === 'Unclear');
	const argCount = args.length
		? 0
		: Number(
				((what.slots ?? []) as { kind?: string; role?: unknown; count?: number }[]).find(
					(x) => x.kind === 'Count' && tag(x.role) === 'Args'
				)?.count ?? 0
			);
	const content: Thing[] | null = fields
		? [
				fields,
				...(hidden.length
					? [{ kind: 'link' as const, text: wordsOf(f.code).undisplayed(hidden) }]
					: [])
			]
		: pays
			? [pays]
			: gives
				? [
						gives,
						...(gets.length ? [{ kind: 'labelled' as const, label: w.gets, assets: gets }] : [])
					]
				: allowances
					? [allowances]
					: assets.length
						? assets
						: args.length
							? args
							: argCount
								? [{ kind: 'link', text: w.argCount(argCount) }]
								: fn
									? [{ kind: 'text', text: fn, lang: 'en' }]
									: identifying
										? [{ kind: 'text', text: w.identifying }]
										: what.id === 'CallUnknown'
											? [{ kind: 'text', text: w.unknownCall }]
											: null;
	const now = ov.now;
	const writes = now ? writesOf(now, f.code, w) : [];
	// 模拟: the assets the run moves, when the core types every change it lists.
	const moved = (() => {
		if (!now) return [];
		const n = (now.slots as { kind?: string; role?: unknown }[]).filter(
			(x) => x.kind === 'Text' && tag(x.role) === 'Change'
		).length;
		const list = assetsOf(now, native, intl, w).filter((x) => x.sign);
		return list.length >= n ? list : [];
	})();
	const typed = now ? balancesOf(now, native, intl, w) : [];
	const changes = typed.length ? typed : changesOf(report, native, intl);
	// A run that fails with the contract's own reason (`Error(string)`): its words, verbatim.
	const reason = (() => {
		if (now?.id !== 'Reverts') return null;
		const r = (now.slots as { kind?: string; revert?: unknown; text?: string }[]).find(
			(x) => x.kind === 'Revert'
		);
		return r && tag(r.revert) === 'ErrorString' && r.text ? r.text : null;
	})();
	const nowThings: Thing[] | null = ov.nowRestatesWhat
		? [{ kind: 'text', text: w.agrees }]
		: reason
			? [
					{ kind: 'text', text: w.failsReason },
					{ kind: 'text', text: `“${reason}”`, lang: 'en', mono: true }
				]
			: writes.length
				? writes
				: changes.length
					? changes
					: moved.length
						? moved
						: null;
	const stays = delegationStaysOf(now, w);
	const noCode = laterNoCodeOf(ov.later, w);
	/** A row's captions, less what another row (or its own things) already shows. */
	const notesOf = (a: Answer, list: Thing[] | null, extra: Thing[]) =>
		a.notesWithout([
			...shownKeys([...(list ?? []), ...extra]),
			// The 对方 row is the counterparty itself ("经由 X" / "through X" is not said again).
			...((a === what || a === now) && party?.role ? [`Party.${party.role}`] : []),
			// An off-chain signature's run answer carries the grant 内容 shows: not said again.
			...(a === now && a.id === 'OffChainSignature' ? ['Asset.Permitted', 'Amount.Permitted'] : []),
			// The chips (or the count's link) are the arguments; their count is step ①'s.
			...(a === what && (args.length || argCount) ? ['Args', 'Count.Args'] : []),
			// A swap's minimum: its unit caveat is step ①'s (by the condition's kind).
			...(a === what ? ['condition:IfUnitIsReceivedToken'] : []),
			...(a === what && delegate ? ['Party.Delegate'] : []),
			...(a.id === 'RunGrants' || a.id === 'RunRevokes' ? ['Text.Title'] : []),
			...(a === now && reason ? ['Revert'] : []),
			// The run's moved assets shown as things: their changes are not said again.
			...(a === now && (moved.length || changes.length)
				? [
						'Text.Change',
						'Balance',
						'BalanceUnread',
						'Count.Changes',
						'Asset.Give',
						'Asset.Get',
						'Amount.Give',
						'Amount.Get'
					]
				: [])
		]);
	const rows: CardRow[] = [
		{ key: 'what', label: w.labels.content, answer: what, things: content, extra: [], notes: [] }
	];
	rows[0].notes = notesOf(what, content, []);
	if (party)
		rows.push({
			key: 'party',
			label: w.labels.party,
			answer: what,
			things: [party],
			extra: [],
			notes: []
		});
	if (delegate)
		rows.push({
			key: 'delegate',
			label: w.delegate,
			answer: what,
			things: [delegate],
			extra: [],
			notes: []
		});
	if (now) {
		// A failing run's least-return comparison, graded as the run (simulation).
		const compared = comparedOf(now, f);
		const extra = [...(stays ? [stays] : []), ...(compared ? [compared] : [])];
		rows.push({
			key: 'now',
			label: w.labels.sim,
			answer: now,
			things: nowThings,
			extra,
			notes: ov.nowRestatesWhat ? [] : notesOf(now, nowThings, extra)
		});
	}
	if (ov.later) {
		// Allowances granted together: the members still usable, each with its own amount and expiry;
		// the same ones as 内容 lists are referred to there ("上面这 N 种代币"), not listed again.
		const same = sameAllowances(what, ov.later) > 0;
		const members = same ? null : allowancesOf(ov.later, native, intl, w);
		const extra = [...(members ? [members] : []), ...(noCode ? [noCode] : [])];
		rows.push({
			key: 'later',
			label: w.labels.later,
			answer: ov.later,
			things: null,
			extra,
			notes: notesOf(ov.later, null, extra)
		});
	}
	// "Contract call" only once the target is known to have code (`is_contract`): before any code
	// is read (no chain), it is a call to an address.
	const target = (what.slots as Slot[]).find((x) => x.kind === 'Party' && tag(x.role) === 'Target')
		?.party as { is_contract?: boolean | null } | undefined;
	const plainCall =
		(what.id === 'CallUnknown' || what.id === 'CallFunction') && target?.is_contract !== true;
	// A user operation Elume cannot read is a call to its own smart account (core round 21c).
	const userOp =
		report.kind === 'ERC-4337 user operation' &&
		(what.id === 'CallUnknown' || what.id === 'CallFunction');
	const title = identifying
		? f.kindName
		: userOp
			? w.callAccount(functionName(fn))
			: described
				? described.title
				: what.id === 'CallFunction' && functionName(fn)
					? w.call(functionName(fn)!)
					: plainCall
						? w.callPlain
						: (titleOf(what.id, ownerOf(what), w) ?? (what.text || f.notReduced));
	return {
		title,
		attribution: described
			? {
					caption: wordsOf(f.code).describedBy(described.owner, described.attested),
					grade: what.grade,
					layer: what.layer,
					sources: what.sources
				}
			: null,
		points: [ov.what, ov.now, ov.later].flatMap((a) => (a?.pointSaid ? [a.pointSaid] : [])),
		rows,
		// Several tokens the sentence names three of, unless a batch's members are listed (or above).
		laterTokens:
			ov.later && !slotsOf(ov.later).some((s) => s.kind === 'Allowances')
				? assetsOf(ov.later, native, intl, w)
				: [],
		identifying
	};
}

/** A piece of a sentence or a change: words, or an address chip with what is glued to it. */
export type Glued =
	| { text: string; address: null }
	| { text: string; address: string; label: string | null; suffix: string };

/** A possessive ("’s") or a closing mark that belongs to the address before it. */
const GLUED = /^(’s|'s|[。，；：、！？）」』.,;:!?)])/u;
const HAN = /\p{Script=Han}/u;

/**
 * One rule for words around address chips, in one place: what belongs to an address (an English
 * possessive, a closing mark) is glued inside its chip — never "0x9622…7242 ’s", never a space
 * before "。" — and in Chinese a chip (or its label, "Safe") is spaced from the characters next
 * to it, as the rest of the interface writes Latin inside Chinese ("从 Safe 0x111C…").
 */
export function glue(
	pieces: readonly { text: string; address: string | null; label?: string | null }[],
	code: string
): Glued[] {
	const out: Glued[] = [];
	for (const p of pieces) {
		const prev = out[out.length - 1];
		if (p.address) {
			// Chinese right before a chip: one space between them.
			if (code === 'zh' && prev && prev.address === null && HAN.test(prev.text.slice(-1)))
				prev.text += ' ';
			out.push({ text: p.text, address: p.address, label: p.label ?? null, suffix: '' });
			continue;
		}
		let t = p.text;
		if (prev && prev.address !== null) {
			const m = GLUED.exec(t);
			if (m) {
				prev.suffix += m[1];
				t = t.slice(m[1].length);
			}
			// A chip right before Chinese: one space between them.
			if (code === 'zh' && !prev.suffix && HAN.test(t.charAt(0))) t = ` ${t}`;
		}
		if (t) out.push({ text: t, address: null });
	}
	return out;
}

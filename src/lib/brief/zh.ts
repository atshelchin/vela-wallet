/**
 * 简明模式的中文：每个 BriefId 一句话，只含动作、数量、资产和对方；其余槽位和
 * 每个条件各成一条简短的说明，排在句子下面（从不塞进句子的括号里）。没放进句子
 * 的槽位由它的角色短语补进说明，从不丢掉（brief.spec.ts 检查）。
 * 规则：交易会失败时先说失败；没有代码的地址不说“普通账户”；不是签名人的资产
 * 不说“你的”；只有 `when` 这么说时才说“上链后无法撤回”。
 */
import type { Declaration, Inference } from '#lib/core/inspect.ts';
import { leadOf, onNoList } from './declared.ts';
import { unhandled, wordOf } from './never.ts';
import { coreTitle } from './titles/index.ts';
import type { Bag, BriefWords, SlotKey, Template } from './types.ts';

const NOONE = '一个请求没有写明的地址';
const opt = (v: string | undefined, f: (v: string) => string) => (v ? f(v) : '');
/** “你” or the account named (spaced; tidied where it meets Chinese). */
const whose = (b: Bag, key: SlotKey) => {
	const o = b.owner(key);
	return o ? ` ${o} ` : '你';
};
const give = (b: Bag, total = true) =>
	b.take('Amount.Give') ?? (total ? b.take('Amount.Total') : undefined) ?? b.take('Asset.Give');
const get = (b: Bag, total = false) =>
	b.take('Amount.Get') ?? (total ? b.take('Amount.Total') : undefined) ?? b.take('Asset.Get');

const allow = (
	b: Bag,
	how: 'unlimited' | 'upTo' | 'all' | 'once' | 'revoke',
	sp: string | undefined
) => {
	const who = sp ?? NOONE;
	const asset = b.take('Asset.Permitted') ?? '代币';
	const unl = b.unlimited('Amount.Permitted');
	const amt = b.take('Amount.Permitted');
	switch (how) {
		case 'unlimited':
			return amt && !unl
				? `你要允许 ${who} 动用 ${asset}，最多 ${amt}。`
				: `你要允许 ${who} 无上限地动用 ${asset}。`;
		case 'upTo':
			// "动用你最多 1,000 USDC": the amount says its asset; whose it is, once.
			return amt && !unl
				? `你要允许 ${who} 动用${whose(b, 'Asset.Permitted')}最多 ${amt}。`
				: `你要允许 ${who} 动用 ${asset}${amt ? '，不限数量' : ''}。`;
		case 'all':
			if (amt && !unl) b.note(`数量 ${amt}`);
			return `你要允许 ${who} 动用 ${asset}，不限数量。`;
		case 'once':
			return amt
				? unl
					? `你要允许 ${who} 从 ${asset} 里一次性拿走任意数量。`
					: `你要允许 ${who} 一次性从${whose(b, 'Asset.Permitted')}这里拿走最多 ${amt}。`
				: `你要允许 ${who} 一次性拿走 ${asset}。`;
		case 'revoke':
			if (amt) b.note(`额度改为 ${amt}`);
			return `你要收回 ${who} 动用 ${asset} 的权限。`;
	}
};

/** 谁的账户（控制类的行）：核心的 Account.Owner，否则这一行的 AssetsBelongTo；签名人自己的是“你的账户”。 */
const whoseAccount = (b: Bag) => b.take('Account.Owner') ?? b.account;
/** 概览里的控制类句子：账户按 Account.Owner 说（不是签名人的就不说“你的账户”）。 */
const owned =
	(t: Template): Template =>
	(b) =>
		t({ ...b, account: whoseAccount(b) });

/** 这次运行的变化，按行里的类型（`Balance`、`BalanceUnread`；NFT 按系列和编号），否则用核心的 `Text.Change`。 */
const changeList = (b: Bag) => {
	const bal = b.all('Balance');
	const unread = b.all('BalanceUnread').map((t) => `${t} 余额没能读到`);
	if (!bal.length && !unread.length) return b.all('Text.Change');
	b.all('Text.Change');
	return [...bal, ...unread];
};
/** 这次运行的余额变化，作为说明（主句在说别的事时放在下面）。 */
const balances = (b: Bag) => {
	const c = changeList(b);
	const n = b.take('Count.Changes');
	if (c.length) b.note(`余额：${c.join('，')}`);
	if (n && n !== '0' && Number(n) > c.length) b.note(`共 ${n} 项变化`);
};
/** “Safe 0x… 的实现合约从 A 换成 B”：是谁的，按 Account.Owner。 */
const controlChanges = (b: Bag) => {
	const ws = b.writes();
	const owner = b.take('Account.Owner');
	if (owner && !ws.some((x) => x.account === owner)) b.note(`变化发生在${owner}`);
	balances(b);
	return ws.length
		? ws.map((x) => briefZh.controlWrite(x)).join('；')
		: '它改变了某个账户运行的代码，或由谁管理它';
};
/** “授权已生效：无上限 USDC → 0x9Eb5…”。 */
const grant = (b: Bag) => {
	const sp = b.party('Party.Spender', 'Party.Operator');
	const unl = b.unlimited('Amount.Permitted');
	const at = b.unnamed('Asset.Permitted');
	const sym = at ? briefZh.tokensAt(at) : b.sym('Asset.Permitted');
	const amt = b.take('Amount.Permitted');
	const n = b.take('Count.Members');
	if (n) b.note(`共 ${n} 项授权`);
	balances(b);
	const what = unl ? `无上限 ${sym ?? '代币'}` : (amt ?? sym ?? '一笔额度');
	return `授权已生效：${what}${sp ? ` → ${sp}` : ''}`;
};

/** “授权已撤销：0x8787… 不能再动用 LBTC”：读回的额度（零）在说明里。 */
const revoked = (b: Bag) => {
	const sp = b.party('Party.Spender', 'Party.Operator');
	const sym = b.sym('Asset.Permitted') ?? b.sym('Asset.Give');
	const amt = b.take('Amount.Permitted');
	if (amt) b.note(`读回的额度：${amt}`);
	const n = b.take('Count.Members');
	if (n) b.note(`共 ${n} 项撤销`);
	balances(b);
	return `授权已撤销：${sp ?? '对方'} 不能再动用 ${sym ?? '这个代币'}`;
};
/** “要求支付 43 项：1 项给你，42 项给他人”：总数和分给谁，说在一起。 */
const consideration = (b: Bag) => {
	const n = b.take('Count.Consideration');
	const split = [
		opt(b.take('Count.ConsiderationToOfferer'), (m) => `${m} 项给你`),
		opt(b.take('Count.ConsiderationToOthers'), (k) => `${k} 项给他人`)
	]
		.filter(Boolean)
		.join('，');
	if (n) b.note(`要求支付 ${n} 项${split ? `：${split}` : ''}`);
	else if (split) b.note(`要求支付：${split}`);
};

export const briefZh: BriefWords = {
	line: {
		AllowUnlimited: (b) => allow(b, 'unlimited', b.party('Party.Spender')),
		AllowUpTo: (b) => allow(b, 'upTo', b.party('Party.Spender')),
		AllowAll: (b) => allow(b, 'all', b.party('Party.Operator')),
		AllowOnce: (b) => allow(b, 'once', b.party('Party.Spender')),
		Revoke: (b) => allow(b, 'revoke', b.party('Party.Spender', 'Party.Operator')),
		SendAsset: (b) => {
			const o = b.owner('Asset.Give');
			const what = give(b) ?? '资产';
			const to = b.party('Party.Recipient') ?? NOONE;
			return `${o ? `你要让 ${o} ` : '你要'}把 ${what} 发给 ${to}。`;
		},
		ReceiveAsset: (b) => {
			const what = get(b, true) ?? '资产';
			return `你会收到 ${what}${opt(b.party('Party.Sender'), (f) => `，来自 ${f}`)}。`;
		},
		Swap: (b) => {
			const via = b.party('Party.Via');
			const g = give(b, false) ?? '资产';
			const r = get(b) ?? '另一种代币';
			// The router is the caption's: the sentence is what you give and get.
			if (via) b.note(`经由 ${via}`);
			return `你要用 ${g} 换 ${r}。`;
		},
		Order: (b) => {
			const g = give(b) ?? '资产';
			const r = get(b);
			return `你要挂单：卖出 ${g}${opt(r, (x) => `，换回 ${x}`)}。`;
		},
		OrderMany: (b) => {
			const items = b.take('Count.Items');
			const kinds = b.take('Count.Collections');
			const what =
				items && kinds
					? `${kinds} 个系列共 ${items} 件`
					: items
						? `${items} 件`
						: (give(b) ?? '资产');
			// One of the items, when the core names one: said as one of them.
			if (items) b.note(opt(b.take('Asset.Give'), (x) => `其中包括 ${x}`));
			const r = get(b);
			return `你要挂单：一次卖出 ${what}${opt(r, (x) => `，总共换回 ${x}`)}。`;
		},
		HandControl: (b) => {
			const who = b.take('Account.Owner') ?? b.account;
			return `你要把${who ? ` ${who} ` : '账户'}的控制权交给 ${b.party('Party.Controller') ?? NOONE}。`;
		},
		NameDelegate: (b) => {
			const who = b.account;
			return `你要让 ${b.party('Party.Controller') ?? NOONE} 代${who ? ` ${who} ` : '你'}在 ${b.take('Party.Scope') ?? '一个合约'} 里操作。`;
		},
		DelegateAccount: (b) => {
			// Whose account: the authorization's signer (`Account.Owner`), never "你的" unless it is.
			const who = b.take('Account.Owner') ?? b.account ?? '这个账户';
			return `你要让 ${b.party('Party.Delegate') ?? NOONE} 上的代码控制 ${who}${opt(b.take('Count.Members'), (n) => `（共 ${n} 项）`)}。`;
		},
		RunCodeAs: (b) => {
			const code = b.party('Party.Target') ?? NOONE;
			const g = give(b, false);
			if (g) b.note(`带上 ${g}`);
			const who = b.account;
			return `你要让${who ? ` ${who} ` : '账户'}以自身身份运行 ${code} 的代码。`;
		},
		CallAs: (b) => {
			const who = b.account;
			return `你要${who ? `让 ${who} ` : ''}调用 ${b.party('Party.Target') ?? NOONE}${opt(give(b, false), (g) => `，带上 ${g}`)}。`;
		},
		CallUnknown: (b) =>
			`你要调用 ${b.party('Party.Target') ?? NOONE}，Elume 没能确定这次调用做什么。`,
		CallFunction: (b) => {
			const fn = b.take('Text.Function');
			const to = b.party('Party.Target') ?? NOONE;
			return fn ? `你要调用 ${to} 的 ${fn}。` : `你要调用 ${to}。`;
		},
		Deploy: (b) => `你要部署一个新合约${opt(b.party('Party.Target'), (p) => `：${p}`)}。`,
		SignIn: (b) => `你要登录 ${b.party('Party.Site') ?? '一个网站'}。`,
		SignMessage: (b) => {
			b.note('签它本身不会转走资产；谁会接受这个签名、拿它做什么，Elume 无法确定');
			return `你要签一条消息${opt(b.party('Party.Verifier', 'Party.Target'), (p) => `，交给 ${p}`)}。`;
		},
		SignRawHash: (b) => {
			b.note('它可能是一笔交易或一笔 Safe 交易的哈希：签了它，可能等于批准那笔交易');
			return '你要签一段 32 字节的原始数据。';
		},
		Hook: (b) => `成交时还会调用 ${b.party('Party.Target') ?? NOONE}。`,
		NothingMoves: (b) => `${b.account ? `${b.account} ` : '你的钱包'}没有资产转出。`,
		Reverts: (b) => {
			const why = b.take('Revert');
			const n = b.take('Count.CallIndex');
			if (n) b.note(`第 ${n} 个调用失败`);
			// A short reason fits the sentence; a long one is its caption.
			if (why && why.length > 16) b.note(why);
			return `按当前链上状态模拟，这笔交易会失败${why && why.length <= 16 ? `：${why}` : ''}。`;
		},
		Refused: () => '按当前链上状态，EntryPoint 会拒绝这笔操作。',
		SkippedAuthorization: (b) => {
			const by = b.take('Account.Owner');
			return `这份${by ? `由 ${by} 签的` : ''}委托授权会被网络跳过，不会生效${opt(b.take('Skip'), (r) => `：${r}`)}。`;
		},
		Expired: (b) => {
			const t = b.take('Time.Expires');
			if (t) b.note(`${t} 到期`);
			return '这张签名已经过期，无法再使用。';
		},
		DomainMismatch: () => '这个代币不会接受这份签名：它的域分隔符与所签的不同。',
		NonceUsed: () => '这张签名的序号已经用过，无法再使用。',
		NotYetEffective: (b) => `这张签名现在还不会生效${opt(b.take('NotYet'), (r) => `：${r}`)}。`,
		CanMoveOnlyAs: (b) => {
			const sp = b.party('Party.Spender') ?? NOONE;
			b.sym('Asset.Permitted');
			const unl = b.unlimited('Amount.Permitted');
			const amt = b.take('Amount.Permitted');
			if (amt && !unl) b.note(`额度 ${amt}`);
			const id = b.kind('Note') as keyof typeof briefZh.note | undefined;
			if (id && briefZh.note[id]) {
				const read = b.known('Party.Spender')?.note?.codeBasis;
				b.explain(
					[briefZh.note[id](b.asset ?? '代币'), read ? briefZh.codeRead(read) : null]
						.filter(Boolean)
						.join(' ')
				);
			}
			return `${sp} ${id ? briefZh.noteShort[id](b.asset ?? '代币') : '不会自己动用你的资产'}。`;
		},
		CanTakeAllUntilRevoked: (b) => {
			const sp = b.party('Party.Spender') ?? NOONE;
			// 没有名称的代币：“你在 0x… 这个代币里的全部余额”，不说“全部的 地址 0x… 上的代币”。
			const at = b.unnamed('Asset.Permitted');
			if (at)
				return `${sp} 以后随时可以转走${briefZh.balanceAt(at, b.owner('Asset.Permitted'), true)}，直到撤销。`;
			const who = whose(b, 'Asset.Permitted');
			const sym = b.sym('Asset.Permitted') ?? '代币';
			return `${sp} 以后随时可以转走${who}全部的 ${sym}，直到撤销。`;
		},
		CanTakeUpToUntil: (b) => {
			const sp = b.party('Party.Spender') ?? NOONE;
			const who = whose(b, 'Asset.Permitted');
			const what = b.take('Amount.Permitted') ?? b.sym('Asset.Permitted') ?? '代币';
			return `${sp} 最多可以从${who}这里转走 ${what}。`;
		},
		RevokedCannotMove: (b) => {
			const who = b.party('Party.Spender', 'Party.Operator') ?? NOONE;
			const at = b.unnamed('Asset.Permitted');
			const what = at
				? briefZh.balanceAt(at, b.owner('Asset.Permitted'), false)
				: `${whose(b, 'Asset.Permitted')}的 ${b.sym('Asset.Permitted') ?? '代币'}`;
			return `收回之后，${who} 不能再动用${what}。`;
		},
		CounterpartyListed: (b) => {
			const k = b.known('Party.Subject');
			const name = b.take('Party.Subject') ?? NOONE;
			const note = k?.note && k.code === 'Matches' ? briefZh.note[k.note.id] : undefined;
			// The protocol's role, opened on demand: the line itself stays one line.
			// The note, and how the protocol's code was read (`code_basis`), when opened.
			if (note) {
				const read = k?.note?.codeBasis ? briefZh.codeRead(k.note.codeBasis) : null;
				b.explain([note(b.asset ?? '代币'), read].filter(Boolean).join(' '));
			}
			return k?.code === 'Differs'
				? briefZh.known.differs(name)
				: k?.code === 'NotRead'
					? briefZh.known.notRead(name)
					: k?.code === 'NoHashOnFile'
						? briefZh.known.noHash(name)
						: briefZh.known.matches(name);
		},
		CounterpartyOnList: (b) => {
			const k = b.known('Party.Subject');
			return briefZh.known.onList(
				b.take('Party.Subject') ?? NOONE,
				k?.lists ?? [],
				k?.publishers ?? []
			);
		},
		CounterpartyNamedBySource: (b) => {
			const k = b.known('Party.Subject');
			return briefZh.known.source(b.take('Party.Subject') ?? NOONE, !!k?.reproduced);
		},
		CounterpartyUnnamed: (b) => `Elume 不认识 ${b.take('Party.Subject') ?? NOONE}：它没有名字。`,
		NoCodeNow: (b) => {
			// 没有代码的地址就是这些对象本身：只说一次。
			b.all('NoCode');
			const who = b.all('Party.Subject');
			// Several addresses the core groups: one line with how many, the addresses on demand.
			if (who.length > 1) {
				b.explain(who.join('、'));
				return `${who.length} 个地址在这个区块上还没有合约代码；以后仍可能在那里部署代码，Elume 无法知道它们会是什么。`;
			}
			return `${who[0] ?? NOONE} 在这个区块上还没有合约代码；以后仍可能在那里部署代码，Elume 无法知道它会是什么。`;
		},
		NewUnlistedCounterparty: (b) => {
			const who = b.take('Party.Subject') ?? NOONE;
			const d = b.take('Count.AgeDays');
			// 没找到创建记录时，核心给的是一个上限：最早见到它的交易在多少个区块前。
			const seen = d === undefined ? b.take('Count.FirstSeenBlocks') : undefined;
			// "On no list" is the sentence's own: the lists' same answer is not said again.
			for (const x of b.declared()) if (!onNoList(x)) b.note(declarationZh(x));
			if (d === undefined && seen)
				return `对方 ${who} 不在任何名单上；最早见于 ${seen} 个区块前，未找到创建记录。`;
			// 天数按读取的区块算（不是今天）。
			const when =
				d === undefined ? '不久前才部署' : d === '0' ? '部署还不到一天' : `${d} 天前才部署`;
			return `对方 ${who} ${when}，不在任何名单上。`;
		},
		DelegatedAccount: (b) =>
			`${b.take('Party.Subject') ?? NOONE} 是一个已把代码委托给 ${b.take('Text.DelegatedTo') ?? '另一个地址'} 的账户。`,
		// A finding, by its title: the plain catalogue's words (index.ts); here the title as given.
		MinimumBelowRun: (b) => b.take('Text.Title') ?? '',
		BadChecksum: (b) => b.take('Text.Title') ?? '',
		Finding: (b) => b.take('Text.Title') ?? '',
		Unknown: (b) => b.take('Text.Title') ?? ''
	},
	role: {
		'Amount.Give': (v) => `付出 ${v}`,
		'Amount.Get': (v) => `换回 ${v}`,
		'Amount.Permitted': (v) => `额度 ${v}`,
		'Amount.Min': (v) => `最少收到 ${v}（按合约的最低收款参数）`,
		'Amount.Max': (v) => `最多付出 ${v}`,
		'Amount.Quoted': (v) => `报价 ${v}`,
		'Amount.Total': (v) => `合计 ${v}`,
		'Asset.Give': (v) => `付出 ${v}`,
		'Asset.Get': (v) => `换回 ${v}`,
		'Asset.Permitted': (v) => `涉及 ${v}`,
		'Party.Spender': (v) => `动用方 ${v}`,
		'Party.Recipient': (v) => `收款方 ${v}`,
		'Party.Sender': (v) => `发出方 ${v}`,
		'Party.Operator': (v) => `操作方 ${v}`,
		'Party.Delegate': (v) => `代理方 ${v}`,
		'Party.Controller': (v) => `取得控制的一方 ${v}`,
		'Party.Target': (v) => `调用 ${v}`,
		'Party.Via': (v) => `经由 ${v}`,
		'Party.Verifier': (v) => `由 ${v} 核对`,
		'Party.Site': (v) => `网站 ${v}`,
		'Party.Scope': (v) => `在 ${v} 里`,
		'Party.Subject': (v) => `对象 ${v}`,
		'Account.Owner': (v) => `账户：${v}`,
		'Account.Signer': (v) => `签名人 ${v}`,
		'Time.Expires': (v) => `${v} 到期`,
		'Time.UsableUntil': (v) => `签名在 ${v} 前可用`,
		'Time.ReadAt': (v) => `读取于 ${v}`,
		'Count.Members': (v) => `共 ${v} 项`,
		'Count.Items': (v) => `共 ${v} 件`,
		'Count.Collections': (v) => `${v} 个系列`,
		'Text.Reason': (v) => `原因（原文）：${v}`,
		// A finding's title in a caption: the core's titles in Chinese where the table has it.
		'Text.Title': (v) => coreTitle(v, 'zh', 'zh-CN').text,
		'Text.DelegatedTo': (v) => `委托给 ${v}`,
		'Text.EventAmount': (v) => `事件里记的数量 ${v}`,
		'Count.CallIndex': (v) => `第 ${v} 个调用`,
		Revert: (v) => v,
		Skip: (v) => v,
		NotYet: (v) => v,
		Note: (v) => v,
		Args: (v) => `参数：${v}`,
		NotRun: (v) => `未模拟：${v}`,
		Source: (v) => v,
		Declared: (v) => v,
		Inferred: (v) => v,
		'Count.Args': (v) => `共 ${v} 个参数`,
		'Count.Changes': (v) => `${v} 项变化`,
		'Count.CodeRead': (v) => `读取了 ${v} 份合约代码`,
		'Count.Calls': (v) => `共 ${v} 个调用`,
		'Count.Statements': (v) => `${v} 条`,
		'Count.Descriptors': (v) => `${v} 份 ERC-7730 描述`,
		'Count.Specific': (v) => (v === '0' ? '没有只关这次请求的未知项' : `${v} 项只关这次请求`),
		'Count.Generic': (v) => `${v} 条每次都有的局限`,
		'Count.Others': (v) => `另有 ${v} 项操作，见下面各层`,
		Proceeds: (v) => `所得去向：${v}`,
		'Text.Function': (v) => `函数 ${v}`,
		'Text.Change': (v) => `变化 ${v}`,
		'Text.Selector': (v) => `函数编号 ${v}`,
		Abi: (v) => v,
		'Count.TokenClaims': (v) => `${v} 条代币自报的信息`,
		'Count.Cited': (v) => (v === '0' ? '概览没有引用其中任何一条' : `其中 ${v} 条被概览引用`),
		'Count.Consideration': (v) => `要求支付 ${v} 项`,
		'Count.ConsiderationToOfferer': (v) => `其中 ${v} 项给你`,
		'Count.ConsiderationToOthers': (v) => `其中 ${v} 项给他人`,
		'Count.FirstSeenBlocks': (v) => `最早见于 ${v} 个区块前；未找到创建记录`,
		'Text.PrimaryType': (v) => `类型 ${v}`,
		InnerCall: (v) => `Safe 交易：${v}`,
		SafeVersion: (v) => v,
		Balance: (v) => `余额变化：${v}`,
		BalanceUnread: (v) => `${v} 余额没能读到`,
		'Count.AgeDays': (v) => `${v} 天前才部署`,
		Payments: (v) => `各笔：${v}`,
		Gives: (v) => `给出 ${v}`,
		Control: (v) => `控制：${v}`,
		ControlWrite: (v) => v,
		Allowances: (v) => `各项：${v}`,
		Described: (v) => `按描述：${v}`,
		Fields: (v) => v,
		Undisplayed: (v) => v,
		Compared: (v) => v,
		Outcome: (v) => v,
		NoCode: (v) => `${v} 在这个区块没有代码`,
		CurrentNonce: (v) => `Safe 当前的序号是 ${v}`
	},
	condition: {
		InThisSimulation: () => '按这次模拟',
		NotOnThisState: () => '按当前链上状态不会发生',
		IfUnitIsReceivedToken: () =>
			'最低收款数按收到的代币计：只有合约的这个参数确实以该代币为单位时才成立',
		AssetsBelongTo: (v) => `这些资产属于 ${v.account ?? '另一个账户'}，不是你的`,
		OnlyOnceExecuted: (v) => `签名本身不改变任何东西，${v.kind ?? '账户'} 执行后才生效`,
		AsOfBlock: (v) => `区块 ${v.block} 时`,
		NoCodeAtThisBlock: () => '以后仍可能被部署代码',
		RawUnits: () => '原始单位，没有按小数位换算',
		PerElumeList: () => '名称和小数位来自 Elume 的代币列表，代币本身还没读取',
		OnlyWithZoneApproval: (v) => `只有下单人自己，或得到 ${v.zone || '指定合约'} 批准，才能成交`,
		NotStatedWhetherSent: () => '粘贴的内容没有说明是要发送，还是只签名',
		UsableUntil: (v) => (v.never ? '签名没有使用期限' : `签名在 ${v.time} 前可用`),
		AmountsDiffer: () => '实际转出的数量和请求的略有不同',
		OnlyIfItBecomesEffective: (v) => `只在签名生效之后${v.reason ? `（现在：${v.reason}）` : ''}`,
		AcceptsAnyAmount: () => '最少收到的数量是零：换回多少都接受',
		FeesAside: () => '手续费另计',
		PerChannelAbi: (v) => `按 ${v.channel ?? '来源'} 提供的 ABI 解读`,
		PerChainDirectory: () => '网络名称和原生币来自链目录（第三方的说法）',
		DelegationStays: (v) =>
			`调用会失败，但委托仍会生效：账户此后运行 ${v.delegate ?? '委托地址'} 的代码`
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant: (a) =>
			`Permit2 是多个应用共用的授权合约：它只按你给某个应用的授权或签名许可（以前给过的也算）替那个应用动用你的 ${a}。`,
		UniversalRouterPaysFromCaller: () =>
			'Universal Router 是 Uniswap 的交易路由：它只在你发起的交易里，替你付出那笔交易要付的代币。',
		MultiSendCallOnlyCallsOnly: () =>
			'MultiSendCallOnly 是 Safe 的批量工具：它只按顺序发出这批调用，不会以 Safe 的身份运行别的代码。',
		CowRelayerOnlyForSettlement: (a) =>
			`这是 CoW Protocol 的 vault relayer：它只在 CoW 结算你签的订单时，才动用你的 ${a}。`
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant: (a) =>
			`只按你给某个应用的授权或签名许可，替那个应用动用你的 ${a}`,
		UniversalRouterPaysFromCaller: () => '只在你自己发起的交易里，替你付那笔交易要付的代币',
		MultiSendCallOnlyCallsOnly: () => '只按顺序发出这批调用，不以 Safe 的身份运行别的代码',
		CowRelayerOnlyForSettlement: (a) => `只在 CoW 结算你签的订单时，才动用你的 ${a}`
	},
	revertKind: {
		// 合约自己的话：原样，加引号，不翻译。
		ErrorString: (t) => `合约给出的原因 “${t}”`,
		CustomError: (t) => `合约报出自定义错误 ${t}`,
		Panic: (t) => `合约运行出错（panic ${t}）`,
		Halt: (t) => `执行中止（${t}）`,
		NoData: () => '合约回退，没有给出原因',

		Validation: (t) => t,
		Other: (t) => `原文：${t}`
	},
	customError: (n) => `自定义错误 ${n}`,
	validation: {
		InsufficientFunds: '发送方的余额不够付这笔交易',
		Nonce: '交易的序号对不上',
		GasLimit: 'gas 上限不够',
		Other: '网络在执行前就拒绝了它'
	},
	codeRead: (k) =>
		k === 'Verified'
			? '代码已核对：与这个协议公开发布的一致'
			: k === 'Rpc'
				? '代码从链上读取'
				: k === 'Claim'
					? '代码信息来自第三方的说法'
					: null,
	near: (n, d) => (d ? `${n}（${d}）` : n),
	nearDiff: (less, u, wei) => `${less ? '少' : '多'} ${u} ${wei ? 'wei' : '个最小单位'}`,
	skip: {
		BadSignature: '它的签名对应不到任何密钥',
		WrongNonce: '它的序号对不上',
		WrongChain: '它写的链对不上',
		NonceOrCode: '它的序号对不上，或签名账户已经有别的代码',
		NotDetermined: '原因未能确定',
		Other: '原因见专业模式'
	},
	notYet: {
		NoApprovalToPermit2: '你还没有授权 Permit2 动用这个代币',
		NoApprovalToConduit: '卖出的东西还没有授权给成交合约',
		NotOwner: '签名的地址不是这些东西的主人',
		EarlierNonce: '还有序号更早的签名没有用掉'
	},
	callIndex: (n) => `第 ${n} 个调用`,
	tokens: '代币',
	yourAccount: '你的账户',
	known: {
		matches: (n) => `对方是 ${n} · 代码与它公开发布的一致`,
		differs: (n) => `这个地址在 Elume 的协议表里叫 ${n}，但这里读到的代码与记录的不一致。`,
		notRead: (n) => `对方是 Elume 协议表里的 ${n} · 这次没有核对它的代码`,
		noHash: (n) => `对方是 Elume 协议表里的 ${n} · 没有可以比对的代码记录`,
		source: (n, r) => `对方自称 ${n} · 名字来自合约源码（${r ? '已在这里复现' : '据 Sourcify'}）`,
		onList: (n, lists, pubs) =>
			`对方是 ${n} · 名字来自${lists.length ? `列表 ${lists.join('、')}` : '一份列表'}，是${pubs.length ? ` ${pubs.join('、')} ` : '发布方'}的说法`
	},
	tag: (k) =>
		k.how === 'Listed'
			? `〔${k.code === 'Matches' ? '已收录的协议' : '已收录，但代码不一致'}〕`
			: k.how === 'NamedBySource'
				? '〔名字来自源码〕'
				: k.how === 'OnList'
					? '〔名字来自列表〕'
					: k.how === 'Unnamed'
						? '〔Elume 不认识〕'
						: null,
	tagNote: (k) =>
		k.how === 'Listed'
			? k.code === 'Matches'
				? '对方：Elume 收录的协议'
				: '对方：Elume 收录的地址，但代码不一致'
			: k.how === 'NamedBySource'
				? '对方：名字来自合约源码'
				: k.how === 'OnList'
					? `对方：名字来自${k.lists.length ? `列表 ${k.lists.join('、')}` : '列表'}（发布方的说法）`
					: k.how === 'Unnamed'
						? '对方：Elume 不认识这个地址'
						: null,
	thisAccount: (kind) => (kind === 'Safe' ? '这个 Safe' : '这个账户'),
	nativeNote: '主币：这条链的原生代币（未指定网络）',
	prose: (text) => `${text}（原文）`,
	sep: ' · ',
	contains: '它的内容（不会发生）：',
	notHappening: '这是请求想做的；按这次模拟它不会发生',
	verbatim: (text) => `${text}（原文）`,
	owned: (o, a) => `${o} 的 ${a}`,
	yours: (a) => `你的 ${a}`,
	leg: (amount, asset) => (asset ? `${amount} ${asset}` : amount),
	raw: (digits, asset) => `原始单位 ${digits}${asset ? `（${asset} 的最小单位）` : ''}`,
	unlimited: '无上限',
	safe: (a) => `Safe ${a}`,
	tokenPending: '某种代币（正在读取名称）',
	tokenAt: (a) => `地址 ${a} 上的代币`,
	tokensAt: (a) => `位于 ${a} 的代币`,
	allowance: (m) =>
		[
			m.at ? `${m.at} 上的代币` : m.symbol,
			m.amount,
			m.expired
				? `已过期（${m.expired}）`
				: m.never
					? '永不过期'
					: m.until
						? `${m.until} 到期`
						: null
		]
			.filter(Boolean)
			.join(' · '),
	allowanceList: (list) => list.join('；'),
	describedBy: (o, attested) =>
		`按 ${o ?? '未署名的发布方'} 发布的 ERC-7730 描述 · ${attested ? '已证明' : '未经证明'}`,
	field: (label, value) => `${label}：${value}`,
	unresolved: (raw) => `单位未确定（原始数 ${raw}）`,
	undisplayed: (names) => `描述未显示的参数：${names.join('、')}`,
	compared: (c) =>
		`运行中收到 ${c.received}，少于请求要求的最少 ${c.least}${c.short ? `（差 ${c.short}）` : ''}`,
	outcome: {
		NonceUsed: '序号已经用过',
		Expired: '签名已经过期',
		Skipped: '委托授权会被跳过',
		DomainMismatch: '域分隔符与所签的不同',
		NotYetEffective: '签名现在还不会生效',
		Refused: 'EntryPoint 会拒绝它',
		Reverts: '会失败'
	},
	notEffective: '现在不会生效',
	balanceAt: (a, o, all) => `${o ? ` ${o} ` : '你'}在 ${a} 这个代币里的${all ? '全部' : ''}余额`,
	control: {
		Implementation: '它运行的代码（实现合约）',
		Owner: '所有权',
		Owners: '所有者名单',
		Threshold: '签名门槛',
		Module: '模块',
		Guard: '守卫合约',
		FallbackHandler: '回退处理合约',
		Delegate: '代理人权限',
		Admin: '管理员权限',
		Role: '角色',
		Assets: '资产',
		Settings: '设置'
	},
	controlSlot: {
		SafeImplementation: '实现合约',
		Eip1967Implementation: '实现合约',
		Eip1967Admin: '管理员',
		Eip1967Beacon: '信标合约'
	},
	controlEvent: {
		OwnershipTransferred: '所有权',
		OwnershipTransferStarted: '待接手的所有者',
		AdminChanged: '管理员',
		Upgraded: '实现合约',
		BeaconUpgraded: '信标合约',
		RoleGranted: '角色',
		RoleRevoked: '角色',
		AddedOwner: '所有者名单',
		RemovedOwner: '所有者名单',
		ChangedThreshold: '签名门槛',
		ChangedMasterCopy: '实现合约',
		EnabledModule: '模块',
		DisabledModule: '模块',
		ChangedGuard: '守卫合约',
		ChangedFallbackHandler: '回退处理合约'
	},
	controlAny: '控制设置',
	// 只说有的值：没有的不说，也不留空箭头。
	controlWrite: (x) => {
		const lead = x.byEvent ? '按合约发出的事件：' : '';
		const of = `${x.account} 的${x.slot}`;
		const v = x.after ?? x.before;
		const role = x.role ? `角色 ${x.role}` : '一个角色';
		switch (x.shape) {
			case 'add':
				return `${lead}${of}${v ? `加入 ${v}` : '有新增'}`;
			case 'remove':
				return `${lead}${of}${v ? `去掉 ${v}` : '有移除'}`;
			case 'transfer':
				return `${lead}${of}${
					x.before && x.after
						? `从 ${x.before} 转给 ${x.after}`
						: x.after
							? `转给 ${x.after}`
							: x.before
								? `不再属于 ${x.before}`
								: '已转移'
				}`;
			case 'grant':
				return `${lead}${x.account} ${v ? `把${role}授予 ${v}` : `授予了${role}`}`;
			case 'revoke':
				return `${lead}${x.account} ${v ? `收回 ${v} 的${role}` : `收回了${role}`}`;
			default:
				return `${lead}${of}${
					x.before && x.after
						? `从 ${x.before} 变为 ${x.after}`
						: x.after
							? `变为 ${x.after}`
							: x.before
								? `不再是 ${x.before}`
								: '有变化'
				}`;
		}
	},
	// DELEGATECALL 时按选择器得来的名字不说（推断那一行说它只是选择器相同）。
	safeVersion: (v) => (v ? `Safe ${v}` : 'Safe'),
	innerCall: (c) =>
		c.delegate
			? `DELEGATECALL 到 ${c.target}${c.name && !c.bySelector ? `，${c.name}` : ''}`
			: `调用 ${c.target}${c.name ? (c.bySelector ? `，按选择器读作 ${c.name}` : ` 的 ${c.name}`) : ''}`,
	payment: (a, to) => `${a} 给 ${to}`,
	payments: (list, more) => `${list.join('；')}${more ? `；另有 ${more} 笔` : ''}`,
	giveItem: (asset, n, amount) => amount ?? (n > 1 ? `${asset} ×${n}` : asset),
	gives: (list, more) => `${list.join('、')}${more ? `，另有 ${more} 组` : ''}`,
	proceed: (amount, to, share) => `${amount}${share ? `（${share}）` : ''}付给 ${to}`,
	proceeds: (list) => list.join('；'),
	itemsAbove: '上述资产',
	you: '你',
	notRun: {
		NoNetwork: '未选择网络',
		Pending: '还在运行',
		Failed: '没能完成（读取失败或检查放弃）',
		NotRunnable: '这不是可以运行的调用',
		Inconclusive: '结果无法确定'
	},
	namedBy: {
		ElumeTable: '函数名与参数按 Elume 的函数表解读',
		SignatureDatabase: '函数名按公开签名库猜测',
		ChannelAbi: '函数名与参数按来源提供的 ABI 解读',
		ReproducedAbi: '函数名与参数按已复现的源码解读',
		ListedCode: '函数名与参数按 Elume 收录的合约解读'
	},
	namedByChannel: (c) => `函数名与参数按 ${c} 提供的 ABI 解读`,
	source: (s, c) =>
		s === 'Reproduced'
			? `源码来自 ${c ?? '来源'}，已在此复现`
			: s === 'ChannelSays'
				? `${c ?? '来源'} 提供源码`
				: s === 'NotFound'
					? '没找到源码'
					: '源码未检查',
	args: (l) => l.join('，'),
	declaration: (d) => declarationZh(d),
	inference: (i, channel) => inferenceZh(i, channel),
	get overview() {
		return overviewZh(this.line);
	},
	head: {
		CallsFunction: (b) => {
			const fn = b.take('Text.Function');
			// 没有写明目标（还没读到代码、没有网络）：不说“合约”，它的代码还不知道。
			const to = b.party('Party.Target');
			return fn ? `调用${to ? ` ${to} 的` : ''} ${fn}` : `调用 ${to ?? NOONE}`;
		},
		CallsUnnamed: (b) =>
			`调用${opt(b.party('Party.Target'), (t) => ` ${t} 的`)}未命名函数${opt(b.take('Text.Selector'), (s) => ` ${s}`)}`,
		SendsValue: (b) => `向 ${b.party('Party.Recipient') ?? NOONE} 转出原生币`,
		// The count is the layer's small number (the UI's); the headline says what it is.
		// 主类型和验证合约；Safe 交易时它里面的调用（DELEGATECALL 时按选择器的名字只是猜测）。
		// Safe 交易：“SafeTx · DELEGATECALL 到 0x9622…”（验证合约在说明里）。
		SignsTypedData: (b) => {
			const t = b.take('Text.PrimaryType');
			const inner = b.take('InnerCall');
			// The Safe by its version when known ("Safe 1.1.1 · DELEGATECALL 到 0x9622…").
			const safe = b.take('SafeVersion');
			if ((safe || t) && inner) {
				if (safe && t) b.note(t);
				return `${safe ?? t} · ${inner}`;
			}
			const v = b.party('Party.Verifier');
			return `你要签一份结构化数据${t ? ` ${t}` : ''}${v ? `，验证合约 ${v}` : ''}${inner ? `；Safe 交易：${inner}` : ''}`;
		},
		SignsMessage: () => '你要签一条消息',
		SignsRawHash: () => '你要签一段 32 字节的原始哈希',
		FactsOnly: () => '从请求里读到或算出的内容',
		RunReverts: (b) => `会失败${opt(b.take('Revert'), (r) => `：${r}`)}`,
		RunSucceeds: (b) => {
			const c = changeList(b);
			const owner = b.take('Account.Owner');
			const n = b.take('Count.Members');
			if (n) b.note(`付给 ${n} 个其他地址`);
			const whose = owner && owner !== briefZh.yourAccount ? ` ${owner} ` : '你';
			if (!c.length) return `运行成功，${whose}的余额没有变化`;
			if (owner && owner !== briefZh.yourAccount) return `运行成功：${owner} ${c.join('，')}`;
			if (owner) b.note(`变化发生在${owner}`);
			return `运行成功：${c.join('，')}`;
		},
		RunChangesControl: (b) => controlChanges(b),
		RunGrants: (b) => grant(b),
		RunRevokes: (b) => revoked(b),
		RunNotRun: (b) => `没有运行${opt(b.take('NotRun'), (r) => `：${r}`)}`,
		NoRunForSignature: () => '签名不经过模拟',
		// 现在什么都不会发生的运行（序号已用、已过期……）：与卡片的“模拟”一致。
		NotEffectiveNow: (b) => {
			const k = b.kind('Outcome');
			const why = b.take('Outcome');
			return k && why !== briefZh.notEffective ? `现在不会生效：${why}` : briefZh.notEffective;
		},
		// ③ 和 ④ 说结论：第三方声明了什么、Elume 推断了什么（条数由界面以小数字显示）。
		Declared: (b) =>
			leadOf(b.declared(), declarationZh, sourceNamedZh, b).join('；') || '第三方对它有所声明',
		NothingDeclared: () => '没有第三方对它作出声明',
		Inferred: (b) => {
			const ch = b.abiChannel();
			const all = b.inferred();
			const first =
				all.find((i) => i.kind === 'CallNamed') ?? all.find((i) => i.kind !== 'Other') ?? all[0];
			// A selector matched under DELEGATECALL is said with the lead, never only in a caption.
			const sel = all.find((i) => i.kind === 'SelectorUnderDelegatecall' && i !== first);
			for (const i of all) if (i !== first && i !== sel) b.note(inferenceZh(i, ch));
			if (!first || first.kind === 'Other') {
				if (first) b.note(inferenceZh(first, ch));
				return sel ? inferenceZh(sel, ch) : 'Elume 对这个请求自己的解读';
			}
			return sel ? `${inferenceZh(first, ch)}；${inferenceZh(sel, ch)}` : inferenceZh(first, ch);
		},
		NothingInferred: () => 'Elume 在这里没有作任何推断',
		SpecificUnknowns: (b) => {
			const s = b.take('Count.Specific');
			if (s) b.note(`${s} 项只关这次请求`);
			const g = b.take('Count.Generic');
			if (g && g !== '0') b.note(`${g} 条每次都有的局限`);
			return '这次请求有些地方没能确定';
		},
		NothingSpecific: (b) => {
			const g = b.take('Count.Generic');
			if (g && g !== '0') b.note(`${g} 条每次都有的局限`);
			return '没有只关这次请求的未知项';
		},
		NothingUnknown: () => '没有未知项'
	}
};

/** “Sourcify 提供了它的源码，合约名 TetherToken”. */
function sourceNamedZh(d: Extract<Declaration, { kind: 'Sources' }>, name: string): string {
	const s = d.standing;
	return s.kind === 'Reproduced'
		? `源码来自 ${s.channel}，已在此复现，合约名 ${name}`
		: s.kind === 'ChannelSays'
			? `${s.channel} 提供了它的源码，合约名 ${name}`
			: `${declarationZh(d)}；源码里的合约名是 ${name}`;
}

/** 一项第三方声明，作为 ③ 标题的一个分句（“列表 Uniswap Labs Default 收录了它”）。 */
function declarationZh(d: Declaration): string {
	switch (d.kind) {
		case 'Descriptor': {
			const s = d.standing;
			switch (s.kind) {
				case 'Registry':
					return s.attested
						? '有一份经过证明的 ERC-7730 描述说明这次调用'
						: '注册表里有一份 ERC-7730 描述说明这次调用，未经证明';
				case 'SelectorTemplate':
					return '按函数编号套用 ERC-20 模板解读这次调用';
				case 'ListedToken':
					return '代币列表给出代币名称，按 ERC-20 模板解读这次调用';
				case 'NoneRegistered':
					return '没有为它登记的 ERC-7730 描述';
				case 'NotRendered':
					return '没有读到 ERC-7730 描述';
				default:
					return unhandled(s, '有一份 ERC-7730 描述');
			}
		}
		case 'Sources': {
			const s = d.standing;
			switch (s.kind) {
				case 'Reproduced':
					return `源码来自 ${s.channel}，已在此复现`;
				case 'ChannelSays':
					return `${s.channel} 提供了它的源码`;
				case 'NotFound':
					return '没有公开的源码';
				case 'NotChecked':
					return '没有检查源码';
				default:
					return unhandled(s, '源码');
			}
		}
		case 'Name':
			return (
				wordOf(d.identity.kind, {
					ContractName: `源码里的合约名是 ${d.name}`,
					SelfDeclared: `它自称 ${d.name}`,
					Ens: `ENS 名称是 ${d.name}`,
					KnownProtocol: `名为 ${d.name}`
				}) ?? `名为 ${d.name}`
			);
		case 'Lists': {
			if (d.blocked.length) return `屏蔽列表 ${d.blocked.join('、')} 列有它`;
			if (d.on.length) return `列表 ${d.on.join('、')} 收录了它`;
			return (
				wordOf(d.coverage.kind, {
					OnNoList: '没有列表收录它',
					NotOnLoadedLists: '已加载的列表都没有收录它',
					NoListEnabled: '没有启用任何列表',
					Listed: '有列表收录它'
				}) ?? '有列表收录它'
			);
		}
		case 'TokensNameThemselves':
			return `${d.count} 个代币自报名称`;
		case 'ExplorerProfiles':
			return `区块浏览器有 ${d.parties} 个地址的档案`;
		// 以上都概括不了的第三方说法（服务商的标记、列表的说法）：有几条。
		case 'Claims':
			return `第三方对它有 ${d.count} 条说法`;
		default:
			return unhandled(d, '第三方对它有所声明');
	}
}

/** 一类推断，作为 ④ 标题的一个分句（“按 Sourcify 提供的 ABI，这次调用读作 approve”）。 */
function inferenceZh(i: Inference, channel: string | undefined): string {
	switch (i.kind) {
		case 'CallNamed':
			return (
				wordOf(i.by.kind, {
					ElumeTable: `按 Elume 的函数表，这次调用读作 ${i.name}`,
					SignatureDatabase: `按公开签名库猜测，这次调用是 ${i.name}`,
					ChannelAbi: `按 ${channel ?? '来源'} 提供的 ABI，这次调用读作 ${i.name}`,
					ReproducedAbi: `按已在此复现的源码，这次调用读作 ${i.name}`,
					ListedCode: `按 Elume 收录的合约的 ABI，这次调用读作 ${i.name}`
				}) ?? `这次调用读作 ${i.name}`
			);
		case 'ReadFromSelector':
			return '按 4 字节函数编号判断这次调用做什么';
		case 'SelectorUnderDelegatecall':
			return `选择器与 ${i.signature} 相同；实际运行的是目标地址的代码`;
		case 'RequestKind':
			return '按请求的字段判断它是哪类请求';
		case 'RunReading':
			return '按经验规则解读模拟里的事件和变化';
		case 'Other':
			return `另有 ${i.count} 条推断`;
		default:
			return unhandled(i, 'Elume 对这个请求自己的解读');
	}
}

/** The overview's sentences: the brief's where an id restates one, the rest here. */
function overviewZh(l: BriefWords['line']): BriefWords['overview'] {
	const many = (b: Bag, unlimited: boolean) => {
		const who = b.party('Party.Spender') ?? NOONE;
		const o = b.owner('Asset.Permitted');
		// 每种代币各自的额度和到期时间（从不是别的代币的），在说明里。
		const each = b.allowances();
		if (each.length)
			b.note(`各项：${briefZh.allowanceList(each.map((m) => briefZh.allowance(m)))}`);
		const assets = b.syms('Asset.Permitted');
		const list =
			assets.length > 3
				? `${assets.slice(0, 3).join('、')} 等 ${assets.length} 种代币`
				: assets.join('、');
		const whose = o ? ` ${o} 的` : '你的';
		return unlimited
			? `你要允许 ${who} 无上限地动用${whose} ${list || '多种代币'}。`
			: `你要允许 ${who} 动用${whose} ${list || '多种代币'}。`;
	};
	const changes = (b: Bag, lead: string, none: string) => {
		const c = changeList(b);
		// No change: the count says nothing more (a zero is not said).
		const n = b.take('Count.Changes');
		if (!c.length && n && n !== '0') return `${lead}${n} 项变化`;
		// More changes than the sentence lists: how many in all, in its caption.
		if (c.length && n && Number(n) > c.length) b.note(`共 ${n} 项变化`);
		return c.length ? `${lead}${c.join('，')}` : none;
	};
	return {
		AllowUnlimited: l.AllowUnlimited,
		AllowUpTo: l.AllowUpTo,
		AllowAll: l.AllowAll,
		AllowOnce: l.AllowOnce,
		AllowMany: (b) => many(b, false),
		AllowManyUnlimited: (b) => many(b, true),
		Revoke: l.Revoke,
		SendAsset: l.SendAsset,
		SendMany: (b) => {
			const total = b.take('Amount.Total');
			const n = b.take('Count.Members');
			// 核心列出各笔付款（金额和收款方）时，列它们；否则只列金额。
			const pays = b.take('Payments');
			const each = pays ? [] : b.all('Amount.Give');
			if (pays) b.note(`各笔：${pays}`);
			else if (each.length && each.length <= 3) b.note(`各笔：${each.join('、')}`);
			const to = b.party('Party.Recipient') ?? (pays ? undefined : NOONE);
			const what = total ? `共 ${total}` : (b.take('Asset.Give') ?? '资产');
			return to
				? `你要把 ${what}${n ? ` 分 ${n} 笔` : ''}发给 ${to}。`
				: `你要${n ? `分 ${n} 笔` : ''}付出 ${what}。`;
		},
		ReceiveAsset: l.ReceiveAsset,
		Swap: l.Swap,
		Order: l.Order,
		OrderMany: (b) => {
			const said = l.OrderMany(b);
			consideration(b);
			return said;
		},
		// 交出的是某个合约的控制（所有权等）：谁交、交的是什么、交给谁。
		HandControl: (b) => {
			const who = whoseAccount(b);
			const t = b.party('Party.Target');
			if (!t) return l.HandControl({ ...b, account: who });
			const c = b.party('Party.Controller') ?? NOONE;
			const k = b.take('Control');
			const by = !who ? '' : who === briefZh.yourAccount ? `以${who}` : `让 ${who} `;
			return `你要${by}把 ${t} 的${k ?? '控制权'}交给 ${c}。`;
		},
		NameDelegate: owned(l.NameDelegate),
		DelegateAccount: l.DelegateAccount,
		RunCodeAs: owned(l.RunCodeAs),
		CallAs: owned(l.CallAs),
		CallFunction: l.CallFunction,
		CallUnknown: l.CallUnknown,
		Deploy: l.Deploy,
		SignIn: l.SignIn,
		SignMessage: l.SignMessage,
		SignRawHash: l.SignRawHash,
		Hook: l.Hook,
		Unclear: () => '这个请求里没有一项说明它要做什么。',
		// 一份注册表 ERC-7730 描述说明的调用：发布方自己的话，注明出处（不翻译）。
		DescribedCall: (b) => {
			const d = b.described();
			if (!d) return l.CallFunction(b);
			const fn = b.take('Text.Function');
			const to = b.party('Party.Target');
			b.note(briefZh.describedBy(d.owner, d.attested));
			return `描述把它读作“${d.title}”${fn ? `（${fn}）` : ''}${to ? `，调用 ${to}` : ''}。`;
		},
		RunSucceeds: (b) => changes(b, '你的钱包：', '运行成功，你的余额没有变化。'),
		Reverts: (b) => `失败：${b.take('Revert') ?? '合约回退'}`,
		Refused: l.Refused,
		Skipped: l.SkippedAuthorization,
		Expired: l.Expired,
		NonceUsed: l.NonceUsed,
		DomainMismatch: l.DomainMismatch,
		NotYetEffective: l.NotYetEffective,
		OffChainSignature: (b) => {
			const sp = b.party('Party.Spender', 'Party.Via');
			return `签名这一步不会改变链上任何东西${sp ? `，之后由 ${sp} 拿去用` : ''}。`;
		},
		WhenExecuted: (b) => changes(b, '执行后：', '执行后没有读到余额变化。'),
		RunChangesControl: (b) => `${controlChanges(b)}。`,
		RunGrants: (b) => `${grant(b)}。`,
		RunRevokes: (b) => `${revoked(b)}。`,
		NotSimulated: (b) =>
			b.kind('NotRun') === 'Pending' ? '正在模拟…' : `未模拟：${b.take('NotRun') ?? ''}`,
		// 多种代币：前三种和共几种（卡片上可展开全部）。
		MaySpendAllUntilRevoked: (b) => {
			// 与上面列出的是同一批额度：说谁能拿走、到什么时候，不再列一遍。
			if (b.above) {
				b.allowances();
				b.syms('Asset.Permitted');
				b.take('Count.Members');
				const sp = b.party('Party.Spender') ?? NOONE;
				return `${sp} 以后随时可以转走${whose(b, 'Asset.Permitted')}在上面这 ${b.above} 种代币里的全部余额，直到撤销。`;
			}
			const n = b.syms('Asset.Permitted');
			if (n.length < 2) return l.CanTakeAllUntilRevoked({ ...b, sym: () => n[0] });
			const sp = b.party('Party.Spender') ?? NOONE;
			const who = whose(b, 'Asset.Permitted');
			const total = b.take('Count.Members') ?? String(n.length);
			const list = n.length > 3 ? `${n.slice(0, 3).join('、')} 等 ${total} 种代币` : n.join('、');
			return `${sp} 以后随时可以转走${who}全部的 ${list}，直到撤销。`;
		},
		MaySpendUpTo: (b) => {
			if (!b.above) return l.CanTakeUpToUntil(b);
			b.allowances();
			b.syms('Asset.Permitted');
			b.all('Amount.Permitted');
			b.take('Count.Members');
			const sp = b.party('Party.Spender') ?? NOONE;
			return `${sp} 最多可以从${whose(b, 'Asset.Permitted')}这里转走上面这 ${b.above} 种代币各自的额度。`;
		},
		MayMoveOnlyAs: l.CanMoveOnlyAs,
		NoLongerMay: l.RevokedCannotMove,
		MayControl: (b) => {
			const c = b.party('Party.Controller') ?? NOONE;
			const target = b.party('Party.Target', 'Party.Scope');
			const t = target ?? whoseAccount(b);
			// 交出的是什么（所有权等）、由谁交出：说在句子里。
			const k = b.take('Control');
			const o = target && k ? b.take('Account.Owner') : undefined;
			if (k && target) return `${o ? `${o} 交出后，` : ''}${c} 以后掌握 ${target} 的${k}。`;
			return `${c} 以后可以控制${t ? ` ${t}` : '你的账户'}。`;
		},
		MayActAsDelegate: (b) => {
			const c = b.party('Party.Controller') ?? NOONE;
			const where = b.party('Party.Scope', 'Party.Target');
			const who = whoseAccount(b);
			return `${c} 以后可以代${who ? ` ${who} ` : '你'}${where ? `在 ${where} 里` : ''}操作。`;
		},
		MayRunAsAccount: (b) => {
			const d = b.party('Party.Delegate', 'Party.Target') ?? NOONE;
			const o = b.take('Account.Owner');
			return `${d} 的代码以后可以以${o ? ` ${o} ` : '你的账户'}的身份运行。`;
		},
		// 能拿走什么、到什么时候：订单给出的各组，和它的截止时间。
		MayFill: (b) => {
			const v = b.party('Party.Via', 'Party.Recipient');
			const until = b.take('Time.UsableUntil');
			const gives = b.take('Gives') ?? b.take('Asset.Give');
			// 有效期先说（窄屏上不用滚动就能看到）。
			return `${until ? `${until} 前都有效：` : '以后'}可以${v ? `经 ${v} ` : ''}按这份订单成交${gives ? `，成交时转走 ${gives}` : ''}。`;
		},
		MayUseSignature: (b) => `${b.take('Account.Signer') ?? '你'}的这份签名以后可以被拿去使用。`
	};
}

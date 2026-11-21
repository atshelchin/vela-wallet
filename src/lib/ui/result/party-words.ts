/**
 * The words of step ①'s parties (the core's tags, the address profiles, the
 * lists), of the call views (Descriptor / ABI / Raw) and of step ⑤'s digests,
 * in zh and en. Every value they word is typed data; a reason or a name the
 * core gives in its own words is shown as it is, never translated here.
 */
import type { DigestTerm } from '../details/model.ts';
import type { GapReason, GoPlusKind } from '#lib/core/inspect.ts';
import type { ClaimBy, LikeListed, PartyTag, ProfileKey, ProfileWord, ViewKey } from './digest.ts';
import type { Answered } from './layers.ts';
import { readable } from '#lib/format/amount.ts';
import { unhandled, wordOf } from '#lib/brief/never.ts';
import { displayName } from '#lib/identity/name.ts';

type ListKind = 'BlockList' | 'AllowList' | 'TokenList';

/** Why a profile datum is missing (`GapReason`), by name. */
export type GapReasonName = GapReason['kind'];
/** Every reason the core can send: the type checks this list against it (a new one fails here). */
export const GAP_REASONS = [
	'NotAnsweredYet',
	'NoAnswer',
	'ErrorStatus',
	'RpcNull',
	'NoRecord',
	'ChainNotCovered',
	'SwitchedOff',
	'SkippedForBudget',
	'NotRead',
	'IdentifiedByCodeHash',
	'SignersOwnAccount'
] as const satisfies readonly GapReasonName[];
type MissingReason = Exclude<GapReasonName, (typeof GAP_REASONS)[number]>;
export const GAP_REASONS_COMPLETE: MissingReason extends never ? true : MissingReason = true;

const GAP_ZH: Record<GapReasonName, string> = {
	NotAnsweredYet: '还没有回答',
	NoAnswer: '提供方没有回答',
	ErrorStatus: '返回了错误状态',
	RpcNull: 'RPC 返回空',
	NoRecord: '提供方没有这条记录',
	ChainNotCovered: '这条链不在提供方覆盖范围内',
	SwitchedOff: '已在设置中关闭',
	SkippedForBudget: '为控制请求数而跳过',
	NotRead: '没有读取',
	IdentifiedByCodeHash: '未查询：已按代码哈希确认身份',
	SignersOwnAccount: '未查询：这是签名者自己的账户'
};
const GAP_EN: Record<GapReasonName, string> = {
	NotAnsweredYet: 'not answered yet',
	NoAnswer: 'the provider did not answer',
	ErrorStatus: 'an error status came back',
	RpcNull: 'the RPC returned nothing',
	NoRecord: 'the provider has no record of it',
	ChainNotCovered: 'this chain is outside the provider’s coverage',
	SwitchedOff: 'switched off in the settings',
	SkippedForBudget: 'skipped to keep the number of requests down',
	NotRead: 'not read',
	IdentifiedByCodeHash: 'Not asked: identified by its code hash',
	SignersOwnAccount: 'Not asked: this is the signer’s own account'
};
/** The reason words, by locale (exported for the completeness test). */
export const GAP_REASON_WORDS = { zh: GAP_ZH, en: GAP_EN };

/** GoPlus's flags the core knows (`GoPlusKind`), each with one plain label; `Other` keeps its name. */
export type GoPlusKnown = Exclude<GoPlusKind['kind'], 'Other'>;

/**
 * What a tag's words depend on beyond the tag: the inspection is pinned to a past block (an age
 * is said before that block, not "ago"), it is a recording (an answer is the recording's), and
 * the titles of the lists asked (on no list: which were checked).
 */
export interface TagContext {
	pinned?: boolean;
	recorded?: boolean;
	asked?: readonly string[];
}

export interface PartyWords {
	tag: (t: PartyTag, c?: TagContext) => string;
	/** A tag on the card, beside the party's name (a listed protocol's name is not said twice). */
	cardTag: (t: PartyTag, c?: TagContext) => string;
	/** A tag's longer title (on hover): what it rests on. */
	tagTitle: (t: PartyTag) => string | null;
	profile: string;
	atBlock: (block: string) => string;
	deployerOf: string;
	label: Record<ProfileKey, string>;
	word: Record<ProfileWord, string>;
	/** No profile: why (its typed reason follows), or still being read. */
	noProfile: string;
	/** Not determined: the typed reason follows. */
	gap: string;
	/** A typed reason (`GapReason`), worded; one not in the table (a newer core) said by its name. */
	gapReason: (reason: string) => string;
	/** Who says so: GoPlus (a closed service), or the explorer at its host. */
	claimBy: (who: ClaimBy, host: string | null) => string;
	bytes: (n: string) => string;
	/** An age in days: before the block read when the inspection is pinned to a past one. */
	days: (days: string, pinned?: boolean) => string;
	daysTitle: (block: string) => string;
	block: (n: string) => string;
	nonce: (n: string) => string;
	txs: (n: string, atLeast: boolean) => string;
	firstSeen: string;
	list: (kind: ListKind, title: string, publisher: string, label: string | null) => string;
	/** Lists that could not be read: their titles (the reasons open in place). */
	notLoaded: (titles: string) => string;
	why: string;
	copy: string;
	/** Before GoPlus's flags, said as its claim ("GoPlus 称：" / "GoPlus says: "). */
	goplusSays: string;
	/** GoPlus's flags, by the core's `GoPlusKind`, in plain words (`Other` shows GoPlus's own name). */
	goplusFlag: Record<GoPlusKnown, string>;
	/** GoPlus's `number_of_malicious_contracts_created`. */
	goplusCreated: (n: string) => string;
	views: {
		label: string;
		key: Record<ViewKey, string>;
		absent: Record<ViewKey, string>;
		/** Why no descriptor renders the call (`NoDescriptorReason`, core round 21b). */
		noDescriptor: Record<'NoneRegistered' | 'NoCodeAtAddress', string>;
		/** "The core says" before its provenance sentence. */
		provenance: string;
		/** Where a view's names come from, from its typed provenance (`AbiProvenance`). */
		from: (p: { from: string; channel: string | null; via: string | null }) => string;
		registry: string;
		attested: string;
		unattested: string;
		template: string;
		listed: (by: string) => string;
		selector: string;
		length: string;
		hex: string;
		digest: string;
		showAll: (n: number) => string;
	};
	compare: {
		title: string;
		term: Record<DigestTerm, string>;
		hint: Record<DigestTerm, string>;
		call: (n: number) => string;
		notComputed: string;
		bytes: (n: number) => string;
	};
	listsLink: string;
	/** A list and Elume's table disagree: "列表 X 的 symbol 是 A，Elume 收录的是 B". */
	disagree: (list: string, field: string, listed: string, elume: string) => string;
	/** Beside a symbol that is the token's own claim, and what that means on hover. */
	claimMark: string;
	claimTitle: string;
	/** Holdings on no token list loaded for the chain, collapsed: how many. */
	unlisted: (n: number) => string;
	/** A held token's symbol like a listed token's: what was compared (never a verdict). */
	likeListed: (l: LikeListed) => string;
	/** A generic proxy's two names, whose claim each is ("名称来自实现合约：Lido · 代理合约自称 …"). */
	proxyNames: (implementation: string, proxy: string) => string;
	/** Who makes a claim (`Claimant`), by its kind: a source, a provider, "other sources". */
	claimant: (kind: string) => string;
	/**
	 * A provider's or a list's answer on an inspection of a past block: "今天的回答，不是区块 N 当时的"
	 * (its day when it is not today; "when recorded" for a recording that does not say).
	 */
	answered: (a: Answered, intl: string, recorded: boolean) => string;
}

/** The answer's day: today, another day (its date), or the recording's. */
function answeredDay(a: Answered, intl: string, recorded: boolean): Date | 'today' | 'recorded' {
	if (a.at == null) return recorded ? 'recorded' : 'today';
	const d = new Date(a.at * 1000);
	return d.toDateString() === new Date().toDateString() ? 'today' : d;
}

/** Which of a party's answers a tag rests on: a list's tags on its lists, its age on its profile. */
export function tagAnswered(
	t: PartyTag,
	a: { lists: Answered | null; profile: Answered | null } | null | undefined
): Answered | null {
	if (!a) return null;
	switch (t.kind) {
		case 'OnBlockList':
		case 'OnAllowList':
		case 'OnTokenList':
		case 'OnNoList':
			return a.lists;
		case 'DeployedDaysBefore':
			return a.profile;
		// A provider's flag carries its own answer time (round 19).
		case 'ProviderFlag':
			return t.answered_after_block == null
				? null
				: {
						at: t.answered_at == null ? null : Number(t.answered_at),
						after: String(t.answered_after_block)
					};
		// What the card's own rows rest on (its code, its sources): no answer of a list or provider.
		case 'ListedProtocol':
		case 'Contract':
		case 'NoCodeAtBlock':
		case 'DelegatedAccount':
		case 'SourceReproduced':
		case 'SourceByChannel':
		case 'SourceNotFound':
			return null;
		default:
			return unhandled(t, null);
	}
}

const codeZh = {
	Matches: '代码相符',
	Differs: '代码不同',
	NotRead: '代码未读',
	NoHashOnFile: '无存档哈希'
};
const codeEn = {
	Matches: 'code matches',
	Differs: 'code differs',
	NotRead: 'code not read',
	NoHashOnFile: 'no hash on file'
};

export const PARTY_WORDS: Record<string, PartyWords> = {
	zh: {
		tag: (t, c) => {
			switch (t.kind) {
				case 'ListedProtocol':
					return `Elume 收录：${displayName(t.name, 'zh', 'KnownProtocol')}${t.code ? ` · ${codeZh[t.code.kind]}` : ''}`;
				case 'OnBlockList':
					return `在 ${t.list} 名单上`;
				case 'OnAllowList':
					return `在 ${t.list} 允许名单上：${t.label}`;
				case 'OnTokenList':
					return `在 ${t.list} 代币名单上${t.symbol ? `：${t.symbol}` : ''}`;
				case 'OnNoList':
					return c?.asked?.length
						? `不在所查的 ${c.asked.length} 份名单上：${c.asked.join('、')}`
						: '未在名单中';
				case 'ProviderFlag':
					return `${t.provider}${flagDay(t, 'zh', !!c?.recorded)}：${goplusLabel(t.flag, 'zh')}`;
				case 'Contract':
					return '合约';
				case 'NoCodeAtBlock':
					return '该区块无代码';
				case 'DelegatedAccount':
					return '委托账户（EIP-7702）';
				case 'DeployedDaysBefore':
					return c?.pinned ? `事发区块前 ${t.days} 天部署` : `${t.days} 天前部署`;
				case 'SourceReproduced':
					return '源码已在此复现';
				case 'SourceByChannel':
					return `源码由 ${t.channel} 提供`;
				case 'SourceNotFound':
					return '未找到源码';
			}
		},
		cardTag: (t, c) =>
			t.kind === 'ListedProtocol'
				? `Elume 收录${t.code ? ` · ${codeZh[t.code.kind]}` : ''}`
				: t.kind === 'OnAllowList'
					? `在 ${t.list} 允许名单上`
					: PARTY_WORDS.zh.tag(t, c),
		tagTitle: (t) =>
			t.kind === 'OnBlockList'
				? `${t.publisher} 发布的封锁名单：这是关于名单的事实`
				: t.kind === 'DeployedDaysBefore'
					? `相对读取档案的区块 ${t.block}`
					: t.kind === 'OnNoList'
						? '不在任何已启用的名单上'
						: null,
		profile: '地址档案',
		atBlock: (b) => `读于区块 ${b}`,
		deployerOf: '部署者的档案',
		label: {
			kind: '类型',
			age: '部署',
			deployer: '部署者',
			activity: '活动',
			balance: '余额',
			holdings: '持有',
			name: '浏览器名',
			mark: '浏览器标记',
			goplus: 'GoPlus',
			lists: '名单',
			differences: '两个来源的定义不同'
		},
		word: {
			contract: '合约',
			noCode: '无代码（普通账户）',
			noCodeAtBlock: '该区块时无代码',
			deployerSender: '部署者（创建交易的发送方）',
			creatorInTx: '创建者（交易内执行创建的地址）',
			deployerPerSourcify: 'Sourcify：部署者是（创建交易的发送方）',
			creatorPerBlockscout: 'Blockscout：创建者是（交易内执行创建的地址）',
			delegatedTo: '委托给',
			goplusOff: '已在设置中关闭',
			goplusPending: '询问中…',
			goplusNoFlag: '未设置任何标记',
			goplusNoData: '这条链上没有数据',
			onNoList: '不在任何已启用的名单上',
			notOnLoaded: '不在已读取的名单上',
			noListEnabled: '没有启用名单',
			listsLoading: '名单读取中…',
			moreTokens: '还有更多',
			atLeast: '或以上'
		},
		noProfile: '没有地址档案',
		gap: '未能确定',
		claimBy: (who, host) =>
			who === 'GoPlus'
				? `据 GoPlus（${host ? `${host}，` : ''}闭源服务）`
				: `据 Blockscout${host ? `（${host}）` : ''}`,
		bytes: (n) => `${n} 字节`,
		days: (d, pinned) => (pinned ? `事发区块前 ${d} 天` : `${d} 天前`),
		daysTitle: (b) => `相对区块 ${b}`,
		block: (n) => `区块 ${n}`,
		nonce: (n) => `nonce ${n}`,
		txs: (n, more) => `${n}${more ? ' 笔或以上' : ' 笔'}交易`,
		firstSeen: '首笔交易',
		list: (kind, title, publisher, label) =>
			kind === 'BlockList'
				? `在 ${title} 名单上（${publisher} 发布）`
				: kind === 'AllowList'
					? `在 ${title} 允许名单上${label ? `：${label}` : ''}`
					: `在 ${title} 代币名单上${label ? `：${label}` : ''}`,
		notLoaded: (titles) => `未能读取：${titles}`,
		why: '原因',
		copy: '复制',
		goplusSays: 'GoPlus 称：',
		goplusFlag: {
			Cybercrime: '涉及网络犯罪',
			MoneyLaundering: '涉及洗钱',
			FinancialCrime: '涉及金融犯罪',
			DarkwebTransactions: '有暗网交易',
			PhishingActivities: '涉及钓鱼',
			StealingAttack: '涉及盗窃攻击',
			BlackmailActivities: '涉及勒索',
			Sanctioned: '受到制裁',
			Mixer: '是混币器',
			FakeKyc: '涉及虚假 KYC',
			FakeToken: '涉及假冒代币',
			FakeStandardInterface: '伪造标准接口',
			HoneypotRelatedAddress: '与蜜罐（只进不出的骗局代币）有关',
			MaliciousMiningActivities: '涉及恶意挖矿',
			GasAbuse: '滥用 gas',
			Reinit: '涉及重新初始化（reinit）',
			BlacklistDoubt: '疑似有恶意行为'
		},
		goplusCreated: (n) => `创建过 ${n} 个恶意合约`,
		views: {
			label: '同一段调用数据的三种读法',
			key: { descriptor: '描述文件', abi: 'ABI 解码', raw: '原始' },
			absent: {
				descriptor: '没有描述文件',
				abi: '没有可用的 ABI',
				raw: '没有调用数据'
			},
			noDescriptor: {
				NoneRegistered: '注册表里没有为它登记的描述文件',
				NoCodeAtAddress: '这个地址在这条链上没有代码：没有描述文件可用'
			},
			provenance: '名称来源：',
			from: ({ from, channel, via }) =>
				`${
					(
						{
							Descriptor: 'ERC-7730 描述文件',
							TokenList: '代币名单，按 ERC-20 模板',
							SelectorTemplate: '按函数编号套用的 ERC-20 模板',
							AbiReproduced: `已在此复现的源码${channel ? `（${channel}）` : ''}`,
							Reproduced: `已在此复现的源码${channel ? `（${channel}）` : ''}`,
							AbiByChannel: `${channel ?? '来源'} 提供的 ABI，未在此编译核对`,
							ChannelWord: `${channel ?? '来源'} 提供的 ABI，未在此编译核对`,
							ListedCode: 'Elume 收录的合约的 ABI',
							SignatureDatabase: '公开签名库按选择器匹配：没有参数名，且别的函数可能共用这个选择器'
						} as Record<string, string>
					)[from] ?? '没有名称来源'
				}${via ? `；经由实现合约 ${via}` : ''}`,
			registry: 'ERC-7730 注册表',
			attested: '有证明',
			unattested: '无证明',
			template: '按选择器模板',
			listed: (by) => `按 ${by} 的代币名单与 ERC-20 模板`,
			selector: '选择器',
			length: '长度',
			hex: '数据',
			digest: '调用数据摘要',
			showAll: (n) => `显示全部 ${n} 字节`
		},
		compare: {
			title: '摘要',
			term: {
				calldata: '调用数据摘要（ERC-8213）',
				eip712: 'EIP-712 摘要',
				domain: '域哈希（Domain Hash）',
				message: '消息哈希（Message Hash）',
				erc191: 'ERC-191 摘要',
				userOpHash: '用户操作哈希（userOpHash）',
				authorization: 'EIP-7702 授权哈希'
			},
			hint: {
				calldata: '支持 ERC-8213 的钱包或硬件钱包在盲签时显示这个调用数据摘要，应逐字一致',
				eip712: '实际被签名的哈希；钱包只显示一个哈希时，应与它一致',
				domain: '硬件钱包盲签结构化数据时显示为 “Domain hash”，应与它一致',
				message: '硬件钱包盲签结构化数据时显示为 “Message hash”，应与它一致',
				erc191: '加上 ERC-191 前缀后实际被签名的哈希；钱包显示哈希时应与它一致',
				userOpHash:
					'EntryPoint 为这笔用户操作算出的哈希；钱包或打包服务显示 userOpHash 时应与它一致',
				authorization: '签这份授权时实际被签名的哈希；钱包或硬件钱包显示授权哈希时应与它一致'
			},
			call: (n) => `第 ${n} 笔调用`,
			notComputed: '未能计算',
			bytes: (n) => `${n.toLocaleString('zh')} 字节`
		},
		answered: (a, intl, recorded) => {
			const d = answeredDay(a, intl, recorded);
			// A recording's answer is the recording's (its day where the data has it), never "today".
			const when =
				d === 'recorded'
					? '录制时'
					: recorded
						? `录制时（${(d === 'today' ? new Date() : d).toLocaleDateString(intl, { dateStyle: 'medium' })}）`
						: d === 'today'
							? '今天'
							: d.toLocaleDateString(intl, { dateStyle: 'medium' });
			return `${when}的回答，不是区块 ${readable(a.after, intl).full} 当时的`;
		},
		claimMark: '自报',
		claimTitle: '代币自己报的符号（它的 symbol()），不是名单给的',
		unlisted: (n) => `另有 ${n} 个不在任何名单上的代币`,
		likeListed: (l) =>
			wordOf(l.likeness.kind, {
				Same: `符号与 ${l.list} 名单上的 ${l.listed_symbol} 相同，地址不同`,
				CaseDiffers: `符号与 ${l.list} 名单上的 ${l.listed_symbol} 只差大小写，地址不同`,
				HiddenCharacters: `符号去掉不可见字符后与 ${l.list} 名单上的 ${l.listed_symbol} 相同，地址不同`,
				LookAlike: `符号与 ${l.list} 名单上的 ${l.listed_symbol} 字形相近，地址不同`
			}) ?? `符号与 ${l.list} 名单上的 ${l.listed_symbol} 相近，地址不同`,
		disagree: (list, field, listed, elume) =>
			`${list} 的 ${field} 是 ${listed}，Elume 收录的是 ${elume}`,
		gapReason: (r) => `：${GAP_ZH[r as GapReasonName] ?? r}`,
		proxyNames: (impl, proxy) => `名称来自实现合约：${impl} · 代理合约自称 ${proxy}`,
		claimant: (k) =>
			({
				Erc7730Descriptor: 'ERC-7730 描述',
				Attestation: '证明（ERC-8176）',
				SourceChannel: '源码渠道',
				TheToken: '代币自身',
				ExplorerProfile: '区块浏览器档案',
				ElumeList: 'Elume 名单',
				ChainDirectory: '链目录',
				CowApi: 'CoW 的 API',
				ListPublisher: '名单发布方',
				GoPlus: 'GoPlus',
				ElumeInference: 'Elume 的推断',
				Other: '其他来源'
			})[k] ?? k,
		listsLink: '设置名单与来源'
	},
	en: {
		tag: (t, c) => {
			switch (t.kind) {
				case 'ListedProtocol':
					return `listed by Elume: ${t.name}${t.code ? ` · ${codeEn[t.code.kind]}` : ''}`;
				case 'OnBlockList':
					return `on the ${t.list} list`;
				case 'OnAllowList':
					return `on the ${t.list} allow list as ${t.label}`;
				case 'OnTokenList':
					return `on the ${t.list} token list${t.symbol ? ` as ${t.symbol}` : ''}`;
				case 'OnNoList':
					return c?.asked?.length
						? `on none of the ${c.asked.length} lists checked: ${c.asked.join(', ')}`
						: 'on no list';
				case 'ProviderFlag':
					return `${t.provider}${flagDay(t, 'en', !!c?.recorded)}: ${goplusLabel(t.flag, 'en')}`;
				case 'Contract':
					return 'contract';
				case 'NoCodeAtBlock':
					return 'no code at the block';
				case 'DelegatedAccount':
					return 'delegated account (EIP-7702)';
				case 'DeployedDaysBefore':
					return `deployed ${t.days} ${String(t.days) === '1' ? 'day' : 'days'} ${c?.pinned ? 'before this block' : 'ago'}`;
				case 'SourceReproduced':
					return 'source reproduced here';
				case 'SourceByChannel':
					return `source from ${t.channel}`;
				case 'SourceNotFound':
					return 'no source found';
			}
		},
		cardTag: (t, c) =>
			t.kind === 'ListedProtocol'
				? `listed by Elume${t.code ? ` · ${codeEn[t.code.kind]}` : ''}`
				: t.kind === 'OnAllowList'
					? `on the ${t.list} allow list`
					: PARTY_WORDS.en.tag(t, c),
		tagTitle: (t) =>
			t.kind === 'OnBlockList'
				? `a block list published by ${t.publisher}: a fact about the list`
				: t.kind === 'DeployedDaysBefore'
					? `before block ${t.block}, where the profile was read`
					: t.kind === 'OnNoList'
						? 'on none of the enabled lists'
						: null,
		profile: 'Address profile',
		atBlock: (b) => `read at block ${b}`,
		deployerOf: 'The deployer’s profile',
		label: {
			kind: 'Kind',
			age: 'Deployed',
			deployer: 'Deployer',
			activity: 'Activity',
			balance: 'Balance',
			holdings: 'Holdings',
			name: 'Explorer name',
			mark: 'Explorer mark',
			goplus: 'GoPlus',
			lists: 'Lists',
			differences: 'The two sources define it differently'
		},
		word: {
			contract: 'contract',
			noCode: 'no code (an account)',
			noCodeAtBlock: 'no code at that block',
			deployerSender: 'deployer (the creation transaction’s sender)',
			creatorInTx: 'creator (the address that ran the creation in it)',
			deployerPerSourcify: 'Sourcify: deployer (the creation transaction’s sender)',
			creatorPerBlockscout: 'Blockscout: creator (the address that ran the creation)',
			delegatedTo: 'delegated to',
			goplusOff: 'turned off in the settings',
			goplusPending: 'asking…',
			goplusNoFlag: 'sets none of its flags',
			goplusNoData: 'no data on this chain',
			onNoList: 'on none of the enabled lists',
			notOnLoaded: 'on none of the lists read',
			noListEnabled: 'no list enabled',
			listsLoading: 'loading the lists…',
			moreTokens: 'and more',
			atLeast: 'or more'
		},
		noProfile: 'No address profile',
		gap: 'not determined',
		claimBy: (who, host) =>
			who === 'GoPlus'
				? `per GoPlus (${host ? `${host}, ` : ''}a closed service)`
				: `per Blockscout${host ? ` (${host})` : ''}`,
		bytes: (n) => `${n} bytes`,
		days: (d, pinned) =>
			`${d} ${d === '1' ? 'day' : 'days'} ${pinned ? 'before this block' : 'ago'}`,
		daysTitle: (b) => `before block ${b}`,
		block: (n) => `block ${n}`,
		nonce: (n) => `nonce ${n}`,
		txs: (n, more) => `${n}${more ? ' or more' : ''} transactions`,
		firstSeen: 'first transaction',
		list: (kind, title, publisher, label) =>
			kind === 'BlockList'
				? `on the ${title} list (published by ${publisher})`
				: kind === 'AllowList'
					? `on the ${title} allow list${label ? ` as ${label}` : ''}`
					: `on the ${title} token list${label ? ` as ${label}` : ''}`,
		notLoaded: (titles) => `could not read ${titles}`,
		why: 'why',
		copy: 'Copy',
		goplusSays: 'GoPlus says: ',
		goplusFlag: {
			Cybercrime: 'involved in cybercrime',
			MoneyLaundering: 'involved in money laundering',
			FinancialCrime: 'involved in financial crime',
			DarkwebTransactions: 'has dark-web transactions',
			PhishingActivities: 'involved in phishing',
			StealingAttack: 'involved in stealing attacks',
			BlackmailActivities: 'involved in blackmail',
			Sanctioned: 'sanctioned',
			Mixer: 'a mixer',
			FakeKyc: 'involved in fake KYC',
			FakeToken: 'involved in fake tokens',
			FakeStandardInterface: 'fakes a standard interface',
			HoneypotRelatedAddress: 'related to honeypots (tokens that can be bought but not sold)',
			MaliciousMiningActivities: 'involved in malicious mining',
			GasAbuse: 'abuses gas',
			Reinit: 'involved in re-initialisation (reinit)',
			BlacklistDoubt: 'suspected of malicious behaviour'
		},
		goplusCreated: (n) => `created ${n} malicious ${n === '1' ? 'contract' : 'contracts'}`,
		views: {
			label: 'Three readings of the same calldata',
			key: { descriptor: 'Descriptor', abi: 'ABI', raw: 'Raw' },
			absent: {
				descriptor: 'no descriptor',
				abi: 'no ABI to decode with',
				raw: 'no calldata'
			},
			noDescriptor: {
				NoneRegistered: 'no descriptor is registered for it',
				NoCodeAtAddress: 'no code at this address on this chain: no descriptor applies'
			},
			provenance: 'Names from: ',
			from: ({ from, channel, via }) =>
				`${
					(
						{
							Descriptor: 'an ERC-7730 descriptor',
							TokenList: 'a token list, with the ERC-20 template',
							SelectorTemplate: 'the ERC-20 template, by the selector',
							AbiReproduced: `source reproduced here${channel ? ` (${channel})` : ''}`,
							Reproduced: `source reproduced here${channel ? ` (${channel})` : ''}`,
							AbiByChannel: `the ABI ${channel ?? 'a source channel'} serves, not compiled here`,
							ChannelWord: `the ABI ${channel ?? 'a source channel'} serves, not compiled here`,
							ListedCode: 'the ABI of a contract Elume lists',
							SignatureDatabase:
								'a public signature database matching the selector: no parameter names, and another function can share it'
						} as Record<string, string>
					)[from] ?? 'nothing names it'
				}${via ? `; via the implementation ${via}` : ''}`,
			registry: 'ERC-7730 registry',
			attested: 'attested',
			unattested: 'not attested',
			template: 'by a selector template',
			listed: (by) => `by ${by}'s token list and the ERC-20 template`,
			selector: 'Selector',
			length: 'Length',
			hex: 'Data',
			digest: 'Calldata digest',
			showAll: (n) => `Show all ${n} bytes`
		},
		compare: {
			title: 'Digests',
			term: {
				calldata: 'Calldata Digest (ERC-8213)',
				eip712: 'EIP-712 Digest',
				domain: 'Domain Hash',
				message: 'Message Hash',
				erc191: 'ERC-191 Digest',
				userOpHash: 'userOpHash',
				authorization: 'EIP-7702 authorization hash'
			},
			hint: {
				calldata:
					'A wallet or hardware wallet that supports ERC-8213 shows this digest of the calldata when blind signing; it must match exactly',
				eip712: 'The hash actually signed; a wallet that shows a single hash should show this one',
				domain: 'Hardware wallets blind-signing typed data show it as “Domain hash”; it must match',
				message:
					'Hardware wallets blind-signing typed data show it as “Message hash”; it must match',
				erc191:
					'The hash actually signed, with the ERC-191 prefix; a wallet that shows a hash should show this one',
				userOpHash:
					'The hash the EntryPoint computes for this user operation; a wallet or bundler that shows the userOpHash should show this one',
				authorization:
					'The hash actually signed for this authorization; a wallet or hardware wallet that shows an authorization hash should show this one'
			},
			call: (n) => `call ${n}`,
			notComputed: 'not computed',
			bytes: (n) => `${n.toLocaleString('en')} bytes`
		},
		answered: (a, intl, recorded) => {
			const d = answeredDay(a, intl, recorded);
			const when =
				d === 'recorded'
					? 'when recorded'
					: recorded
						? `when recorded (${(d === 'today' ? new Date() : d).toLocaleDateString(intl, { dateStyle: 'medium' })})`
						: d === 'today'
							? 'today'
							: `on ${d.toLocaleDateString(intl, { dateStyle: 'medium' })}`;
			return `answered ${when}, not at block ${readable(a.after, intl).full}`;
		},
		claimMark: 'own claim',
		claimTitle: 'the token’s own symbol (its symbol()), not a list’s',
		unlisted: (n) => `${n} more ${n === 1 ? 'token' : 'tokens'} on no list`,
		likeListed: (l) =>
			wordOf(l.likeness.kind, {
				Same: `same symbol as ${l.listed_symbol} on the ${l.list} list, another address`,
				CaseDiffers: `symbol differs from ${l.listed_symbol} on the ${l.list} list only in case, another address`,
				HiddenCharacters: `symbol is ${l.listed_symbol} on the ${l.list} list once invisible characters are removed, another address`,
				LookAlike: `symbol looks like ${l.listed_symbol} on the ${l.list} list, another address`
			}) ?? `symbol like ${l.listed_symbol} on the ${l.list} list, another address`,
		disagree: (list, field, listed, elume) =>
			`${list} gives ${field} ${listed}; Elume’s table has ${elume}`,
		gapReason: (r) => `: ${GAP_EN[r as GapReasonName] ?? r}`,
		proxyNames: (impl, proxy) =>
			`named by its implementation: ${impl} · the proxy calls itself ${proxy}`,
		claimant: (k) =>
			({
				Erc7730Descriptor: 'ERC-7730 descriptor',
				Attestation: 'Attestation (ERC-8176)',
				SourceChannel: 'Source channel',
				TheToken: 'The token itself',
				ExplorerProfile: 'Explorer profile',
				ElumeList: 'Elume’s lists',
				ChainDirectory: 'Chain directory',
				CowApi: 'CoW’s API',
				ListPublisher: 'List publisher',
				GoPlus: 'GoPlus',
				ElumeInference: 'Elume’s inference',
				Other: 'Other sources'
			})[k] ?? k,
		listsLink: 'Lists and sources'
	}
};

export const partyWordsOf = (code: string) => PARTY_WORDS[code] ?? PARTY_WORDS.en;

/** A GoPlus flag in plain words; one the core does not know, by GoPlus's own name. */
function goplusLabel(flag: GoPlusKind, code: 'zh' | 'en'): string {
	return flag.kind === 'Other' ? flag.name : PARTY_WORDS[code].goplusFlag[flag.kind];
}

/**
 * When a provider's flag was answered, on an inspection of a past block: "（今天的回答）" /
 * " (answered today)", or its day; nothing when the inspection reads the current state.
 */
function flagDay(
	t: Extract<PartyTag, { kind: 'ProviderFlag' }>,
	code: 'zh' | 'en',
	recorded = false
): string {
	if (t.answered_after_block == null) return '';
	const d = t.answered_at == null ? null : new Date(Number(t.answered_at) * 1000);
	const date = (x: Date) =>
		x.toLocaleDateString(code === 'zh' ? 'zh-CN' : 'en', { dateStyle: 'medium' });
	// A recording's answer is the recording's (its day where the data has it), never "today".
	if (recorded)
		return code === 'zh'
			? `（录制时${d ? `（${date(d)}）` : ''}的回答）`
			: ` (answered when recorded${d ? `, ${date(d)}` : ''})`;
	const day = !d || d.toDateString() === new Date().toDateString() ? null : date(d);
	return code === 'zh'
		? `（${day ? `${day}的回答` : '今天的回答'}）`
		: ` (answered ${day ? `on ${day}` : 'today'})`;
}

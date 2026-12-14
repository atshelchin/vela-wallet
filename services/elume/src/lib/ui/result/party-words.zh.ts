/**
 * 第①步各方、调用的三种读法和第⑤步摘要的用语（简体中文模板；`party-words.ts` 用同一套与语言无关的
 * 代码选择句式）。`listName` 和 `answered` 仍是代码（协议名经 `displayName` 取自 `identity/name.zh.ts`）：名单名有中文的叫法，
 * `answered` 里的日期紧贴汉字（不加空格）。只由简体中文的作者编辑（docs/locales.md）。
 */
import { readable } from '#lib/format/amount.ts';
import { listNameZh } from '#lib/brief/list-names.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_ZH = {
	tag: {
		ListedProtocol: 'Elume 的表把它记为 {name}{hasCode|true: · {code}|false:}',
		OnBlockList: '在 {list}上',
		OnAllowList: '{list}里列为 {label}',
		OnTokenList: '在 {list}上{sym|true:：{symbol}|false:}',
		OnNoList: '{any|false:未在名单中|true:不在所查的 {n} 份名单上：{lists}}',
		ProviderFlag: '{provider}{day}：{flag}',
		Contract: '合约',
		NoCodeAtBlock: '该区块无代码',
		DelegatedAccount: '委托账户（EIP-7702）',
		DeployedDaysBefore: '{pinned|true:该区块之前 {days} 天部署|false:{days} 天前部署}',
		SourceReproduced: '源码已在此复现',
		SourceByChannel: '源码由 {channel} 提供',
		SourceNotFound: '未找到源码'
	},
	cardTag: {
		ListedProtocol: 'Elume 表中有记录{hasCode|true: · {code}|false:}',
		OnAllowList: '列在{list}里'
	},
	tagTitle: {
		OnBlockList: '{publisher} 发布的黑名单：这是关于名单的事实',
		DeployedDaysBefore: '相对读取档案的区块 {block}',
		OnNoList: '不在任何已启用的名单上',
		ListedProtocol:
			'Elume 的表在这条链上把这个地址记为这个名字，代码核对是把它的代码与存档比对：这只说明它是哪个合约，不说明它会怎样使用你签出的权限。',
		OnAllowList: '协议自己公布的合约名单：只说明这是哪个合约，不说明它会怎样使用你签出的权限。'
	},
	code: {
		Matches: '代码与存档一致',
		Differs: '代码不同',
		NotRead: '代码未读',
		NoHashOnFile: '无存档哈希'
	},
	listName: listNameZh,
	listSep: '、',
	flagRecorded: '（{dated|true:{day}|false:}存档时查到的结果）',
	flagAnswered: '（{dated|true:{day}查到的结果|false:今天查到的结果}）',
	atBlock: '读于区块 {block}',
	claimBy:
		'{by|GoPlus:据 GoPlus（{hasHost|true:{host}，|false:}闭源服务）|other:据 Blockscout{hasHost|true:（{host}）|false:}}',
	bytes: '{n} 字节',
	days: '{pinned|true:该区块之前 {d} 天|false:{d} 天前}',
	daysTitle: '相对区块 {block}',
	block: '区块 {n}',
	nonce: 'nonce（交易序号）{n}',
	txs: '{n}{more|true: 笔或以上|false: 笔}交易',
	list: {
		BlockList: '在 {list}上（{publisher} 发布）',
		AllowList: '列在{list}里{hasLabel|true:：{label}|false:}',
		TokenList: '在 {list}上{hasLabel|true:：{label}|false:}'
	},
	notLoaded: '未能读取：{titles}',
	goplusCreated: '创建过 {n} 个恶意合约',
	from: {
		kind: {
			Descriptor: 'ERC-7730 描述文件',
			TokenList: '代币列表，按 ERC-20 模板',
			SelectorTemplate: '按函数编号套用的 ERC-20 模板',
			AbiReproduced: '已在此复现的源码{named|true:（{channel}）|false:}',
			Reproduced: '已在此复现的源码{named|true:（{channel}）|false:}',
			AbiByChannel: '{named|true:{channel}|false:来源} 提供的 ABI，未在此编译核对',
			ChannelWord: '{named|true:{channel}|false:来源} 提供的 ABI，未在此编译核对',
			ListedCode: 'Elume 收录的合约的 ABI',
			SignatureDatabase: '公开签名库按选择器匹配：没有参数名，且别的函数可能共用这个选择器'
		},
		none: '没有名称来源',
		via: '；经由实现合约 {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		// A recording's answer is the recording's (its day where the data has it), never "today".
		const when =
			d === 'recorded' ? '存档时' : recorded ? `存档时（${d}）` : d === 'today' ? '今天' : d;
		return `这是${when}查到的结果，不是区块 ${readable(a.after, intl).full} 当时的状态`;
	},
	unlisted: '另有 {n} 个不在任何名单上的代币',
	likeListed:
		'{kind|Same:符号与 {list} 名单上的 {symbol} 相同，地址不同|CaseDiffers:符号与 {list} 名单上的 {symbol} 只差大小写，地址不同|HiddenCharacters:符号去掉不可见字符后与 {list} 名单上的 {symbol} 相同，地址不同|LookAlike:符号与 {list} 名单上的 {symbol} 字形相近，地址不同|other:符号与 {list} 名单上的 {symbol} 相近，地址不同}',
	disagree: '{list} 的 {field} 是 {listed}，Elume 收录的是 {elume}',
	gapReasons: {
		NotAnsweredYet: '还没有回答',
		NoAnswer: '提供方没有回答',
		ErrorStatus: '返回了错误状态',
		RpcNull: 'RPC 返回空',
		NoRecord: '提供方没有这条记录',
		ChainNotCovered: '这条链不在提供方覆盖范围内',
		SwitchedOff: '已在设置中关闭',
		SkippedForBudget: '为控制请求数而跳过',
		NotRead: '没有读取',
		IdentifiedByCodeHash: '未查询（已按代码哈希确认身份）',
		SignersOwnAccount: '未查询（这是签名者自己的账户）'
	},
	gapReason: '：{reason}',
	proxyNames: '名称来自实现合约：{impl} · 代理合约自称 {proxy}',
	claimant: {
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
	},
	profile: '地址档案',
	deployerOf: '部署者的档案',
	label: {
		kind: '类型',
		age: '部署',
		deployer: '部署者',
		activity: '活动',
		balance: '余额',
		holdings: '持有',
		name: '区块浏览器上的名称',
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
		goplusNoFlag: '它的回答里没有任何标记（它只标记自己有记录的地址）',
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
	firstSeen: '首笔交易',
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
		HoneypotRelatedAddress: '与蜜罐（能买入但卖不出的代币）有关',
		MaliciousMiningActivities: '涉及恶意挖矿',
		GasAbuse: '滥用 gas',
		Reinit: '涉及重新初始化（reinit）',
		BlacklistDoubt: '疑似有恶意行为'
	},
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
		registry: 'ERC-7730 注册表',
		official: '官方注册表',
		attested: '有证明',
		unattested: '无证明',
		template: '按选择器模板',
		listed: '按 {by} 代币列表与 ERC-20 模板',
		selector: '选择器',
		length: '长度',
		hex: '数据',
		digest: '调用数据摘要',
		showAll: '显示全部 {n} 字节'
	},
	compare: {
		title: '摘要',
		term: {
			calldata: '调用数据摘要（ERC-8213）',
			eip712: 'EIP-712 摘要',
			domain: '域哈希（Domain Hash）',
			message: '消息哈希（Message Hash）',
			erc191: '签名摘要（EIP-191）',
			userOpHash: '用户操作哈希（userOpHash）',
			authorization: 'EIP-7702 授权哈希'
		},
		hint: {
			calldata: '支持 ERC-8213 的钱包或硬件钱包在盲签时显示这个调用数据摘要，应逐字一致',
			eip712: '实际被签名的哈希；钱包只显示一个哈希时，应与它一致',
			domain: '硬件钱包盲签结构化数据时显示为 “Domain hash”，应与它一致',
			message: '硬件钱包盲签结构化数据时显示为 “Message hash”，应与它一致',
			erc191: '加上 EIP-191 前缀后实际被签名的哈希；钱包显示哈希时应与它一致',
			userOpHash: 'EntryPoint 为这笔用户操作算出的哈希；钱包或打包服务显示 userOpHash 时应与它一致',
			authorization: '签这份授权时实际被签名的哈希；钱包或硬件钱包显示授权哈希时应与它一致'
		},
		call: '第 {n} 笔调用',
		notComputed: '未能计算',
		bytes: '{n} 字节'
	},
	claimMark: '代币自称',
	claimTitle: '代币自己报的符号（它的 symbol()），不是名单给的',
	listsLink: '设置名单与来源'
} satisfies PartyText;

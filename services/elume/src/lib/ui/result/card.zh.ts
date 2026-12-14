/**
 * 卡片的用语（简体中文模板，由 `card.ts` 绑定）。
 * 只由简体中文的作者编辑（docs/locales.md）。
 */
import type { CardTemplates } from './card.ts';

export const CARD_ZH = {
	titleAs: {
		RunCodeAs: '{safe|true:以 Safe 的身份运行代码|false:以该账户的身份运行代码}',
		CallAs: '{safe|true:代 Safe 调用|false:代该账户调用}'
	},
	payments: '{n} 笔付款',
	total: '合计',
	gives: '{some|true:给出 {n} 项：|false:给出：}',
	gets: '收到',
	moreGroups: '{tokens|true:+{n} 项|false:+{n} 个系列}',
	details: '明细',
	less: '收起',
	whose:
		'{whose|safe:Safe 的{slot}|you:{@who|signer:你的账户的{slot}|observer:发送方账户的{slot}}|other:{short} 的{slot}}',
	byEvent: '按合约发出的事件：',
	agrees: '与上面“内容”一行相同',
	agreesLead: '试运行结果与第一行所说一致',
	deadlinePassed: '这个时间已经过了',
	signInNoExpiry: '消息没有写过期时间：这次登录没有写明何时失效',
	otherLoses: '重新运行中，{account} 失去：',
	notExecuted: '无法确定：这次调用没有运行（见第 ② 步）',
	cannotSend: '照现在的样子，节点会在运行前拒绝这笔交易：它发不出去，也不会花手续费。',
	walletAmount: '数额',
	walletToken: '代币合约',
	messageFrame: '要签名的消息，照请求原文（不是 Elume 的话）：',
	hiddenChars: '这条消息里有隐藏字符或改变文字方向的字符，下面以 \\u… 转义显示。',
	signInDomain: '网站名只是消息自己写的：Elume 看不到实际请求签名的是哪个网站（钱包看得到）',
	failsReason: '失败：合约给出的原因',
	argCount: '{n} 个参数 ›',
	change: {
		add: '加入{value}',
		remove: '去掉{value}',
		grant: '授予{value}',
		revoke: '收回{value}',
		change: {
			both: '从{before}换成{after}',
			after: '变为{after}',
			before: '不再是{before}',
			none: '有变化'
		},
		transfer: {
			both: '从{before}转给{after}',
			after: '转给{after}',
			before: '不再属于{before}',
			none: '有变化'
		}
	},
	delegate: '委托',
	moreTokens: '+{n} 种代币',
	moreMembers: '另有 {n} 个',
	balanceUnread: '{token} 余额没能读到',
	notObserved: '模拟中未见',
	observed: '模拟中为 {amount}',
	firstSeen: '最早见于 {n} 个区块前 · 未找到创建记录',
	title: {
		// New in the core (EIP-3009, typed data for a contract): minimal titles.
		AuthorizeTransfer: '授权转账',
		CancelAuthorization: '取消转账授权',
		SignForContract: '为合约签名',
		ApproveSafeMessage: '批准 Safe 消息',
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
		RunCodeAs: '{@who|signer:以你的账户运行代码|observer:以发送方的账户运行代码}',
		CallAs: '{@who|signer:代你调用|observer:代发送方调用}',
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
	labels: {
		content: '内容',
		party: '对方',
		sim: '{@who|signer:模拟|observer:重新运行}',
		later: '{@who|signer:签完之后|observer:此后}'
	},
	role: {
		Spender: '被授权方',
		Operator: '被授权方',
		Recipient: '接收方',
		Via: '经由',
		Site: '网站',
		contract: '合约',
		to: '目标'
	},
	sender: { signer: '{@who|signer:签名者|observer:发送方}', smartAccount: '智能账户' },
	noSender: {
		signer: '{@who|signer:请求没有写签名者|observer:请求没有写发送方}',
		smartAccount: '请求没有写智能账户'
	},
	unknownCall: '未能识别的函数',
	identifying: '正在识别…',
	call: '调用 {fn}',
	batchTitle: '依次执行 {n} 个调用',
	callN: '调用 {n}',
	you: '{@who|signer:你|observer:发送方}',
	expired: '已过期（{time}）',
	neverExpires: '永不过期',
	until: '{time} 到期',
	delegationStays: [
		'调用会失败，但委托仍会生效：账户此后运行',
		'的代码',
		'调用会失败，但委托仍会生效：账户此后运行它所委托地址的代码'
	],
	callPlain: '调用',
	authored: '描述发布方的原话（未翻译）',
	callAccount: '{named|true:调用智能账户的 {fn}|false:调用智能账户}',
	claimMark: '代币自称',
	claimTitle: '代币自己报的符号（它的 symbol()），不是名单给的',
	claimSay:
		'代币自称：这个符号是代币合约自己写的（它的 symbol()），未经核实；所查的名单都没有收录这个地址。任何合约都可以给自己起这个名字。',
	implementationPoint:
		'执行后，{account} 的实现合约换成 {implementation}：此后这份代码以该账户的身份运行，控制这个账户及其中的全部资产。',
	signerDelegated: [
		'{@who|signer:你的账户当前运行|observer:发送方的账户当前运行}',
		'的代码（EIP-7702 委托）'
	],
	failFee:
		'{@who|signer:如果仍然发送，这笔交易会失败并照样消耗手续费|observer:用这个调用再发一笔新交易会失败，并且仍要付手续费}',
	lowBitsYou:
		'{@who|signer:你自己（这个数值的后 20 字节就是你的地址）|observer:发送方自己（这个数值的后 20 字节就是它的地址）}',
	amountPending: '数额待定：选了网络才知道是哪种代币',
	refusedUndetermined: '没能确定：模拟中这笔请求被拒绝，绕过拒绝之后的运行结果不作准',
	precompile: '{address} 是预编译合约 {name}：那里有代码在运行，不可能再部署别的代码',
	laterNoCodeAt:
		'在这条链上（读取的区块）没有代码。没有代码的账户，只要有人持有它的私钥，照样可以使用这项授权；以后也可能有人在那里部署代码',
	unresolved: '单位未确定 · 原始数 {raw}',
	fieldWarning:
		'{kind|Other:描述的提示：{code}|UnknownAddress:没能解析出这个地址的名字|UnknownToken:没能识别这个代币|UnknownChain:没能识别这条链|UnknownEncoding:没能识别这种编码|UnknownNftCollection:没能识别这个 NFT 系列|UnknownBlock:没能识别这个区块|other:{raw}}',
	laterNoCode:
		'授权涉及的一个地址在这条链上（读取的区块）没有代码。没有代码的账户，只要有人持有它的私钥，照样可以使用这项授权；以后也可能有人在那里部署代码',
	cleaning: {
		removed: '已去掉隐藏或改变方向的字符 {chars}',
		cut: '原文 {n} 个字符，已截断',
		charSep: '、',
		sep: '；'
	}
} satisfies CardTemplates;

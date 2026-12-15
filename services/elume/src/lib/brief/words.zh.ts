/**
 * 简明模式的中文：每一句、每条说明和条件都是一个模板（src/lib/locale/text/template.ts），由 `variants.ts`
 * 选用并填值。视角选择（`{@who|signer:…|observer:…}`）对要签名的人说，或说一笔已发送的交易。
 * 本文件只由简体中文的作者编辑（docs/locales.md）。
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_ZH = {
	w: {
		noone: '这里没有列出的地址（见第 ① 步）',
		tokens: '代币',
		you: '{@who|signer:你|observer:发送方}',
		yourAccount: '{@who|signer:你的账户|observer:发送方的账户}',
		balanceAt:
			'{@who|signer:{owned|true: {owner} |false:你}在 {at} 这个代币里的{all|true:全部|false:}余额|observer:{owned|true: {owner} |false:发送方}在 {at} 这个代币里的{all|true:全部|false:}余额}',
		assets: '资产',
		thisAccount: '{safe|true:这个 Safe|false:这个账户}',
		nativeNote: '主币：这条链的原生代币（未指定网络）',
		prose: '{text}（原文）',
		sep: ' · ',
		contains: '它的内容（不会发生）：',
		notHappening: '这是请求想做的；按这次模拟它不会发生',
		customError: '自定义错误 {name}',
		near: '{hasDiff|true:{near}（{diff}）|false:{near}}',
		nearDiff: '{less|true:少|false:多} {units} {wei|true:wei|false:个最小单位}',
		callIndex: '第 {n} 个调用',
		verbatim: '{text}（原文）',
		owned: '{owner} 的 {asset}',
		yours: '{@who|signer:你的 {asset}|observer:发送方的 {asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '原始单位 {digits}{hasAsset|true:（{asset} 的最小单位）|false:}',
		unlimited: '无上限',
		safe: 'Safe {address}',
		tokenPending: '某种代币（正在读取名称）',
		tokenAt: '地址 {address} 上的代币',
		tokensAt: '位于 {address} 的代币',
		describedBy:
			'按{hasOwner|true: {owner} |false:未署名的发布方}{via|true:为其实现合约|false:}发布的 ERC-7730 描述 · {attested|true:有审计方背书|false:无审计方背书}',
		field: '{label}：{value}',
		unresolved: '单位未确定（原始数 {raw}）',
		undisplayed: '描述未显示的参数：{names}',
		notEffective: '现在不会生效',
		controlAny: '控制设置',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL 到 {target}{named|true:，{name}|false:}|named:调用 {target} 的 {name}|selector:调用 {target}，按选择器读作 {name}|other:调用 {target}}',
		payment: '{amount} 给 {to}',
		payments: '{list}{hasMore|true:；另有 {more} 笔|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:，另有 {more} 组}',
		proceed: '{amount}{hasShare|true:（{share}）|false:}付给 {to}',
		itemsAbove: '上述资产',
		aSource: '来源',
		explorerName: '{name}（区块浏览器给的名字）',
		tagged: '{tag}',
		sentence: '{x}'
	},
	join: {
		writes: {
			sep: '；',
			last: '{head}；{last}'
		},
		changes: '，',
		split: '，',
		subjects: '、',
		times: '；',
		args: '，',
		allowances: '；',
		names: '、',
		payments: '；',
		gives: '、',
		proceeds: '；',
		lead: '；',
		syms: '、',
		each: '、'
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:你要允许 {whom} 动用 {asset}，实际上不设上限：最多 {amount}。|observer:这笔交易允许 {whom} 动用 {asset}，实际上不设上限：最多 {amount}。}',
		upToCapped:
			'{@who|signer:你要允许 {whom} 动用{owned|true: {owner} |false:你}最多 {amount}。|observer:这笔交易允许 {whom} 动用{owned|true: {owner} |false:发送方}最多 {amount}。}',
		unlimitedAll:
			'{@who|signer:你要允许 {whom} 无上限地动用 {asset}。|observer:这笔交易允许 {whom} 无上限地动用 {asset}。}',
		upToAll:
			'{@who|signer:你要允许 {whom} 动用 {asset}{hasAmount|true:，不限数量|false:}。|observer:这笔交易允许 {whom} 动用 {asset}{hasAmount|true:，不限数量|false:}。}',
		allNote: '数量 {amount}',
		all: '{@who|signer:你要允许 {whom} 动用 {asset}，不限数量。|observer:这笔交易允许 {whom} 动用 {asset}，不限数量。}',
		onceAny:
			'{@who|signer:你要允许 {whom} 从 {asset} 里一次性拿走任意数量。|observer:这笔交易允许 {whom} 从 {asset} 里一次性拿走任意数量。}',
		onceUpTo:
			'{@who|signer:你要允许 {whom} 一次性从{owned|true: {owner} |false:你}这里拿走最多 {amount}。|observer:这笔交易允许 {whom} 一次性从{owned|true: {owner} |false:发送方}这里拿走最多 {amount}。}',
		once: '{@who|signer:你要允许 {whom} 一次性拿走 {asset}。|observer:这笔交易允许 {whom} 一次性拿走 {asset}。}',
		revokeNote: '额度改为 {amount}',
		revoke:
			'{@who|signer:你要收回 {whom} 动用 {asset} 的权限。|observer:这笔交易收回 {whom} 动用 {asset} 的权限。}'
	},
	run: {
		unread: '{token} 余额没能读到',
		balances: '余额：{list}',
		changesInAll: '共 {n} 项变化',
		changesIn: '变化发生在{owner}',
		controlAny: '它改变了某个账户运行的代码，或由谁管理它',
		grants: '共 {n} 项授权',
		grant:
			'授权已生效：{unlimited|true:无上限 {hasSymbol|true:{symbol}|false:代币}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:一笔额度}}}{hasSpender|true: → {spender}|false:}',
		readBack: '读回的额度：{amount}',
		revocations: '共 {n} 项撤销',
		revoked:
			'授权已撤销：{hasSpender|true:{spender}|false:对方} 不能再动用 {hasSymbol|true:{symbol}|false:这个代币}',
		nonce: '授权编号 {n}：{used|yes:已经用过（这份签名用不了）|no:还没用过|other:是否用过没能确定}'
	},
	order: {
		toYou: '{@who|signer:{n} 项付给你|observer:{n} 项付给发送方}',
		toOthers: '{n} 项付给其他地址',
		pays: '成交的人要付出 {n} 项{hasSplit|true:：{split}|false:}',
		paysSplit: '成交的人要付出：{split}'
	},
	limits: {
		inlineReason: 16
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:你要让 {owner} |false:你要}把 {what} 发给 {to}。|observer:{owned|true:这笔交易让 {owner} |false:这笔交易}把 {what} 发给 {to}。}',
		ReceiveAsset:
			'{@who|signer:你会收到 {what}{hasFrom|true:，来自 {from}|false:}。|observer:发送方会收到 {what}{hasFrom|true:，来自 {from}|false:}。}',
		SwapOther: '另一种代币',
		SwapVia: '经由 {via}',
		Swap: '{@who|signer:你要用 {give} 换 {get}。|observer:这笔交易用 {give} 换 {get}。}',
		Order:
			'{@who|signer:你要挂单：卖出 {give}{hasGet|true:，换回 {get}|false:}。|observer:这笔交易挂单：卖出 {give}{hasGet|true:，换回 {get}|false:}。}',
		OrderManyItemsFrom: '{kinds} 个系列共 {items} 件',
		OrderManyItems: '{items} 件',
		OrderManyAmong: '其中包括 {asset}',
		OrderMany:
			'{@who|signer:你要挂单：一次卖出 {what}{hasGet|true:，总共换回 {get}|false:}。|observer:这笔交易挂单：一次卖出 {what}{hasGet|true:，总共换回 {get}|false:}。}',
		HandControl:
			'{@who|signer:你要把{hasWhose|true: {whose} |false:账户}的控制权交给 {to}。|observer:这笔交易把{hasWhose|true: {whose} |false:账户}的控制权交给 {to}。}',
		NameDelegate:
			'{@who|signer:你要让 {controller} 代{hasWhose|true: {whose} |false:你}在 {hasScope|true:{scope}|false:一个合约} 里操作{hasAmount|true:，额度最多 {amount}|false:}。|observer:这笔交易让 {controller} 代{hasWhose|true: {whose} |false:发送方}在 {hasScope|true:{scope}|false:一个合约} 里操作{hasAmount|true:，额度最多 {amount}|false:}。}',
		DelegateAccountThis: '这个账户',
		DelegateAccount:
			'{@who|signer:你要让 {delegate} 上的代码控制 {whose}{hasN|true:（共 {n} 项授权）|false:}{hasBefore|true:，替换掉它现在运行的 {before} 的代码|false:}。|observer:这笔交易让 {delegate} 上的代码控制 {whose}{hasN|true:（共 {n} 项授权）|false:}{hasBefore|true:，替换掉它现在运行的 {before} 的代码|false:}。}',
		AuthorizeTransfer:
			'{@who|signer:你要签一份转账授权：允许{hasOwner|true:从{owner}|false:}{hasGive|true:把 {give} |false:}转给 {to}，只能用一次{ends|true:，{until} 前有效|false:，永不过期}{hasBy|true:，只有 {by} 能提交|false:}（EIP-3009）。|observer:签名者签一份转账授权：允许{hasOwner|true:从{owner}|false:}{hasGive|true:把 {give} |false:}转给 {to}，只能用一次{ends|true:，{until} 前有效|false:，永不过期}{hasBy|true:，只有 {by} 能提交|false:}（EIP-3009）。}',
		CancelAuthorization:
			'{@who|signer:你要签名取消一份还没用过的转账授权（EIP-3009）：取消后它就不能再用。|observer:签名者签名取消一份还没用过的转账授权（EIP-3009）：取消后它就不能再用。}',
		SignForContract:
			'这是给 {hasVerifier|true:{verifier}|false:一个合约} 的{hasType|true: {type} |false:}签名；它拿到签名后会做什么，这里没有读取。',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:Safe} 会把这条{hasType|true: {type} |false:}消息视为已签署{hasThreshold|true:（门槛 {threshold}{hasOwners|true: / {owners} 位所有者|false:}）|false:}。',
		DescribedMessageUnread:
			'{@who|signer:你要签一条{hasType|true: {type} |false:}消息{hasVerifier|true:，交给 {verifier}|false:}；谁会接受它、接受后做什么，Elume 看不出来。|observer:签名者签一条{hasType|true: {type} |false:}消息{hasVerifier|true:，交给 {verifier}|false:}；谁会接受它、接受后做什么，Elume 看不出来。}',
		PrimaryTypeNote: '类型 {type}',
		DescribedMessage: '描述把这份签名读作“{title}”{hasVerifier|true:，交给 {verifier}|false:}。',
		ValueWord: '币',
		ValueToPrecompile:
			'{@who|signer:你要把 {what} 转给预编译合约 {precompile}：那里运行协议内置代码，不能部署别的代码，转给它的币取不回来。|observer:这笔交易把 {what} 转给预编译合约 {precompile}：那里运行协议内置代码，不能部署别的代码，转给它的币取不回来。}',
		Precompile:
			'对方是预编译合约 {precompile}：那里运行协议内置代码，不能部署别的代码，转给它的币取不回来。',
		RunCodeAsWithNote: '带上 {give}',
		RunCodeAs:
			'{@who|signer:你要让{hasWhose|true: {whose} |false:账户}以自身身份运行 {code} 的代码。|observer:这笔交易让{hasWhose|true: {whose} |false:账户}以自身身份运行 {code} 的代码。}',
		CallAs:
			'{@who|signer:你要{hasWhose|true:让 {whose} |false:}调用 {to}{hasGive|true:，带上 {give}|false:}。|observer:这笔交易{hasWhose|true:让 {whose} |false:}调用 {to}{hasGive|true:，带上 {give}|false:}。}',
		CallUnknown:
			'{@who|signer:你要调用 {to}，Elume 没能确定这次调用做什么。|observer:这笔交易调用 {to}，Elume 没能确定这次调用做什么。}',
		CallFunction:
			'{@who|signer:{hasFn|true:你要调用 {to} 的 {fn}。|false:你要调用 {to}。}|observer:{hasFn|true:这笔交易调用 {to} 的 {fn}。|false:这笔交易调用 {to}。}}',
		Deploy:
			'{@who|signer:你要部署一个新合约{hasTarget|true:：{target}|false:}。|observer:这笔交易部署一个新合约{hasTarget|true:：{target}|false:}。}',
		SignInSite: '一个网站',
		SignIn:
			'{@who|signer:{hasHost|true:你要登录 {site}，但消息的 URI 在 {host}：会话属于 {host}。|false:你要登录 {site}。}|observer:{hasHost|true:签名者登录 {site}，但消息的 URI 在 {host}：会话属于 {host}。|false:签名者登录 {site}。}}',
		SignMessageNote: '谁会接受这个签名、拿它做什么，Elume 无法确定',
		SignMessage:
			'{@who|signer:你要签一条消息{hasVerifier|true:，交给 {verifier}|false:}。|observer:签名者签一条消息{hasVerifier|true:，交给 {verifier}|false:}。}',
		SignRawHashNote: '它可能是一笔交易或一笔 Safe 交易的哈希：签了它，可能等于批准那笔交易',
		SignRawHash:
			'{@who|signer:你要签一段 32 字节的原始数据。|observer:签名者签一段 32 字节的原始数据。}',
		Hook: '成交时还会调用 {target}。',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account} |false:你的钱包}没有资产转出。|observer:{hasAccount|true:{account} |false:发送方的钱包}没有资产转出。}',
		RevertsCall: '第 {n} 个调用失败',
		Reverts: '按当前链上状态模拟，这笔交易会失败{short|true:：{why}|false:}。',
		Refused: '按当前链上状态，EntryPoint 会拒绝这笔操作。',
		SkippedAuthorization:
			'这份{hasBy|true:由 {by} 签的|false:}委托授权会被网络跳过，不会生效{hasReason|true:：{reason}|false:}。',
		ExpiredNote: '{time} 到期',
		Expired: '这张签名已经过期，无法再使用。',
		DomainMismatch: '这个代币不会接受这份签名：它的域哈希与所签的不同。',
		NonceUsed: '这张签名的 nonce 已经用过，无法再使用。',
		NotYetEffective: '这张签名现在还不会生效{hasReason|true:：{reason}|false:}。',
		CanMoveOnlyAsNote: '额度 {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender} {hasRole|true:{role}|false:不会自己动用你的资产}。|observer:{spender} {hasRole|true:{role}|false:不会自己动用发送方的资产}。}',
		CanTakeAllUntilRevokedAt:
			'{spender} 随时可以转走{balance}{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender} 随时可以转走{owned|true: {owner} |false:你}全部的 {symbol}{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。|observer:{spender} 随时可以转走{owned|true: {owner} |false:发送方}全部的 {symbol}{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。}',
		CanTakeUpToUntil:
			'{@who|signer:在这项授权有效期间，{spender} 最多可以从{owned|true: {owner} |false:你}这里转走 {what}。|observer:在这项授权有效期间，{spender} 最多可以从{owned|true: {owner} |false:发送方}这里转走 {what}。}',
		RevokedCannotMoveAt: '收回之后，{whom} 不能再动用{balance}。',
		RevokedCannotMove:
			'{@who|signer:收回之后，{whom} 不能再动用{owned|true: {owner} |false:你}的 {symbol}。|observer:收回之后，{whom} 不能再动用{owned|true: {owner} |false:发送方}的 {symbol}。}',
		CounterpartyUnnamed: 'Elume 不认识 {subject}，也没有它的名字。',
		NoCodeNowMany:
			'{n} 个地址在这个区块上还没有合约代码；以后仍可能在那里部署代码，Elume 无法知道它们会是什么。',
		NoCodeNow:
			'{subject} 在这个区块上还没有合约代码；以后仍可能在那里部署代码，Elume 无法知道它会是什么。',
		FirstSeenAt: '最早见于 {time}',
		BlockReadAt: '读取的区块在 {time}',
		NewUnlistedSeen:
			'对方 {subject} 不在任何名单上；最早见于读取的区块之前 {blocks} 个区块{hasAbout|true:（约 {about}）|false:}，未找到创建记录。',
		NewUnlisted:
			'对方 {subject} {age|unknown:在读取的区块之前不久才部署|zero:在读取的区块之前不到一天才部署|other:在读取的区块之前 {days} 天才部署}，不在任何名单上。',
		DelegatedAccountOther: '另一个地址',
		DelegatedAccount: '{subject} 是一个已把代码委托给 {to} 的账户。'
	},
	role: {
		'Amount.Give': '付出 {v}',
		'Amount.Get': '换回 {v}',
		'Amount.Permitted': '额度 {v}',
		'Amount.Min': '最少收到 {v}（按合约的最低收款参数）',
		'Amount.Max': '最多付出 {v}',
		'Amount.Quoted': '报价 {v}',
		'Amount.Total': '合计 {v}',
		'Asset.Give': '付出 {v}',
		'Asset.Get': '换回 {v}',
		'Asset.Permitted': '涉及 {v}',
		'Party.Spender': '动用方 {v}',
		'Party.Recipient': '收款方 {v}',
		'Party.Sender': '发出方 {v}',
		'Party.Operator': '操作方 {v}',
		'Party.Delegate': '代理方 {v}',
		'Party.Controller': '取得控制的一方 {v}',
		'Party.Target': '调用 {v}',
		'Party.Via': '经由 {v}',
		'Party.Verifier': '由 {v} 核对',
		'Party.Site': '网站 {v}',
		'Party.Scope': '在 {v} 里',
		'Party.Subject': '对象 {v}',
		'Account.Owner': '账户：{v}',
		'Account.Signer': '签名者 {v}',
		'Time.Expires': '{v} 到期',
		'Time.UsableUntil': '签名可用至 {v}',
		'Time.ReadAt': '读取于 {v}',
		'Count.Members': '共 {v} 项',
		'Count.Items': '共 {v} 件',
		'Count.Collections': '{v} 个系列',
		'Text.Reason': '原因（原文）：{v}',
		'Text.DelegatedTo': '委托给 {v}',
		'Text.EventAmount': '事件里记的数量 {v}',
		'Count.CallIndex': '第 {v} 个调用',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: '参数：{v}',
		NotRun: '未模拟：{v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '共 {v} 个参数',
		'Count.Changes': '{v} 项变化',
		'Count.CodeRead': '读取了 {v} 份合约代码',
		'Count.Calls': '共 {v} 个调用',
		'Count.Statements': '{v} 条',
		'Count.Descriptors': '{v} 份 ERC-7730 描述',
		'Count.Generic': '{v} 条通用局限',
		'Count.Others': '另有 {v} 项操作，见下面各步',
		Proceeds: '所得去向：{v}',
		'Text.Function': '函数 {v}',
		'Text.Change': '变化 {v}',
		'Text.Selector': '函数编号 {v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v} 条代币自称的信息',
		'Count.Consideration': '要求支付 {v} 项',
		'Count.ConsiderationToOfferer': '{@who|signer:其中 {v} 项给你|observer:其中 {v} 项给发送方}',
		'Count.ConsiderationToOthers': '其中 {v} 项给他人',
		'Count.FirstSeenBlocks': '最早见于 {v} 个区块前；未找到创建记录',
		'Text.PrimaryType': '类型 {v}',
		InnerCall: 'Safe 交易：{v}',
		SafeVersion: '{v}',
		Balance: '余额变化：{v}',
		BalanceUnread: '{v} 余额没能读到',
		'Count.AgeDays': '在读取的区块之前 {v} 天才部署',
		Payments: '各笔：{v}',
		Gives: '给出 {v}',
		Control: '控制：{v}',
		ControlWrite: '{v}',
		Allowances: '各项：{v}',
		Described: '按描述：{v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} 在这个区块没有代码',
		CurrentNonce: 'Safe 当前的 nonce 是 {v}',
		AuthorizationNonce: '授权 nonce {v}',
		'Party.Caller': '只有 {v} 能提交',
		'Time.UsableFrom': '{v} 起可用',
		'Count.Contracts': '{v} 个合约',
		Precompile: '预编译合约 {v}',
		'Text.UriHost': 'URI 在 {v}',
		'Count.Threshold': '需要 {v} 个签名',
		'Count.Owners': '共 {v} 个所有者',
		'Party.PreviousDelegate': '替换掉现在的委托 {v}',
		'Time.FirstSeen': '最早见于 {v}',
		'Time.BlockRead': '读取的区块：{v}',
		'Text.Title': '{v}',
		'Count.Specific': '{v|=0:没有只关这次请求的未知项|other:{v} 项只关这次请求}',
		'Count.Cited': '{v|=0:概览没有引用其中任何一条|other:其中 {v} 条被概览引用}'
	},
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
	validation: {
		InsufficientFunds: '发送方的余额不够付这笔交易',
		Nonce: '交易的 nonce 对不上',
		GasLimit: 'gas 上限不够',
		Other: '网络在执行前就拒绝了它'
	},
	skip: {
		BadSignature: '它的签名对应不到任何密钥',
		WrongNonce: '它的 nonce 对不上',
		WrongChain: '它写的链对不上',
		NonceOrCode: '它的 nonce 对不上，或签名账户已经有别的代码',
		NotDetermined: '原因未能确定',
		Other: '原因见专业模式'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:你还没有授权 Permit2 动用这个代币|observer:发送方还没有授权 Permit2 动用这个代币}',
		NoApprovalToConduit: '卖出的东西还没有授权给 Seaport（或它的 conduit）',
		NotOwner: '签名的地址不是这些东西的主人',
		EarlierNonce: '还有 nonce 更早的签名没有用掉'
	},
	outcome: {
		NonceUsed: 'nonce 已经用过',
		Expired: '签名已经过期',
		Skipped: '委托授权会被跳过',
		DomainMismatch: '域哈希与所签的不同',
		NotYetEffective: '签名现在还不会生效',
		Refused: 'EntryPoint 会拒绝它',
		Reverts: '会失败'
	},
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
	condition: {
		InThisSimulation: '按这次模拟',
		NotOnThisState: '按当前链上状态不会发生',
		IfUnitIsReceivedToken: '最低收款数按收到的代币计：只有合约的这个参数确实以该代币为单位时才成立',
		AssetsBelongTo:
			'{@who|signer:这些资产属于 {hasAccount|true:{account}|false:另一个账户}，不是你的|observer:这些资产属于 {hasAccount|true:{account}|false:另一个账户}，不是发送方的}',
		OnlyOnceExecuted: '签名本身不改变任何东西，{hasKind|true:{kind}|false:账户} 执行后才生效',
		AsOfBlock: '区块 {block} 时',
		NoCodeAtThisBlock: '以后仍可能被部署代码',
		RawUnits: '原始单位，没有按小数位换算',
		PerElumeList: '名称和小数位来自 Elume 的代币列表，代币本身还没读取',
		OnlyWithZoneApproval:
			'只有下单人自己，或得到 {hasZone|true:{zone}|false:指定合约} 批准，才能成交',
		NotStatedWhetherSent: '粘贴的内容没有说明是要发送，还是只签名',
		UsableUntil: '{never|true:签名没有使用期限|false:签名可用至 {time}}',
		AmountsDiffer: '实际转出的数量和请求的略有不同',
		OnlyIfItBecomesEffective: '只在签名生效之后{hasReason|true:（现在：{reason}）|false:}',
		AcceptsAnyAmount: '最少收到的数量是零：换回多少都接受',
		FeesAside: '手续费另计',
		PerChannelAbi: '按 {hasChannel|true:{channel}|false:来源} 提供的 ABI 解读',
		PerChainDirectory: '网络名称和原生币来自链目录（第三方的说法）',
		DelegationStays:
			'调用会失败，但委托仍会生效：账户此后运行 {hasDelegate|true:{delegate}|false:委托地址} 的代码',
		AlreadyExpired: '这份额度已经过期{hasAt|true:（{at}）|false:}，用不了',
		AmountIsWholeBalance:
			'{@who|signer:这是{you|true:你|false:付款方}当时的全部余额{hasBlock|true:（区块 {block}）|false:}|observer:这是{you|true:发送方|false:付款方}当时的全部余额{hasBlock|true:（区块 {block}）|false:}}',
		PerTokenEvent: '依据代币{hasToken|true: {token} |false:}自己发出的事件，不是读到的状态',
		SignInNoExpiration: '消息没有写过期时间：这次登录没有写明的结束时间',
		SignInDomainNotChecked: '消息里写的网站只是它自己的说法：只有钱包能看到是哪个网站在请求',
		SignInAccountNotSigner:
			'{@who|signer:消息里写的登录账户是 {account}，不是你|observer:消息里写的登录账户是 {account}，不是发送方}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 是多个应用共用的授权合约：它只按你给某个应用的授权或签名许可（以前给过的也算）替那个应用动用你的 {asset}。|observer:Permit2 是多个应用共用的授权合约：它只按发送方给某个应用的授权或签名许可（以前给过的也算）替那个应用动用发送方的 {asset}。}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router 是 Uniswap 的交易路由：它只在你发起的交易里，替你付出那笔交易要付的代币。|observer:Universal Router 是 Uniswap 的交易路由：它只在发送方发起的交易里，替发送方付出那笔交易要付的代币。}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly 是 Safe 的批量工具：它只按顺序发出这批调用，不会以 Safe 的身份运行别的代码。',
		CowRelayerOnlyForSettlement:
			'{@who|signer:这是 CoW Protocol 的 vault relayer：它只在 CoW 结算你签的订单时，才动用你的 {asset}。|observer:这是 CoW Protocol 的 vault relayer：它只在 CoW 结算发送方签的订单时，才动用发送方的 {asset}。}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:不会自行拿走你的 {asset}：只有你在 Permit2 里另外授权某个应用（授权额度或签名许可），它才替那个应用转出，且不超过你在那里给的额度|observer:不会自行拿走发送方的 {asset}：只有发送方在 Permit2 里另外授权某个应用（授权额度或签名许可），它才替那个应用转出，且不超过发送方在那里给的额度}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:只在你自己发起的交易里，替你付那笔交易要付的代币|observer:只在发送方自己发起的交易里，替发送方付那笔交易要付的代币}',
		MultiSendCallOnlyCallsOnly: '只按顺序发出这批调用，不以 Safe 的身份运行别的代码',
		CowRelayerOnlyForSettlement:
			'{@who|signer:只在 CoW 结算你签的订单时，才动用你的 {asset}|observer:只在 CoW 结算发送方签的订单时，才动用发送方的 {asset}}'
	},
	revertKind: {
		ErrorString: '合约给出的原因{t}',
		CustomError: '合约报出自定义错误 {t}',
		Panic: '合约运行出错（panic {t}）',
		Halt: '执行中止（{t}）',
		NoData: '合约回退，没有给出原因',
		Validation: '{t}',
		Other: '原文：{t}'
	},
	codeRead: {
		Verified: '代码已核对：与这个协议公开发布的一致',
		Rpc: '代码从链上读取',
		Claim: '代码信息来自第三方的说法'
	},
	known: {
		matches: '对方是 {name} · 代码与它公开发布的一致',
		differs: '这个地址在 Elume 的协议表里叫 {name}，但这里读到的代码与记录的不一致。',
		notRead: '对方是 Elume 协议表里的 {name} · 这次没有核对它的代码',
		noHash: '对方是 Elume 协议表里的 {name} · 没有可以比对的代码记录',
		source:
			'对方自称 {name} · 名字来自合约源码（{reproduced|true:已在这里复现|false:据 Sourcify}）',
		onList:
			'对方是 {name} · 名字来自{lists|=0:一份列表|other:{named|true:{names}|false:列表 {names}}}，是{hasPubs|true: {pubs} |false:发布方}的说法'
	},
	tag: {
		Listed: '{matches|true:〔已收录的协议〕|false:〔已收录，但代码不一致〕}',
		NamedBySource: '〔名字来自源码〕',
		OnList: '〔名字来自列表〕',
		Unnamed: '〔Elume 不认识〕'
	},
	tagNote: {
		Listed: '{matches|true:对方：Elume 收录的协议|false:对方：Elume 收录的地址，但代码不一致}',
		NamedBySource: '对方：名字来自合约源码',
		OnList:
			'对方：名字来自{hasLists|true:{named|true:{lists}|false:列表 {lists}}|false:列表}（发布方的说法）',
		Unnamed: '对方：Elume 不认识这个地址'
	},
	namedByChannel: '函数名与参数按 {channel} 提供的 ABI 解读',
	source:
		'{standing|Reproduced:源码来自 {channel}，已在此复现|ChannelSays:{channel} 提供源码|NotFound:没找到源码|other:源码未检查}',
	allowance: {
		token: '{unnamed|true:{at} 上的代币|false:{symbol}}',
		expired: '已过期（{time}）',
		never: '永不过期',
		until: '{time} 到期'
	},
	compared: {
		same: '推断：运行中送达 {received}；如果 {argument} 也以这种代币计，它要求至少 {least}{scaled|true:（{argument} {rawLeast} 是同一个数，按代币最小单位写）|false:}{hasShort|true:，那就差 {short}|false:}',
		other:
			'运行中收到 {received}，少于请求要求的最少 {least}{hasShort|true:（差 {short}）|false:}{scaled|true:；{argument} {rawLeast} 是同一个数，按代币最小单位写|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:按合约发出的事件：|false:}',
		of: '{account} 的{slot}',
		add: '{lead}{of}{hasV|true:加入 {v}|false:有新增}',
		remove: '{lead}{of}{hasV|true:去掉 {v}|false:有移除}',
		transfer:
			'{lead}{of}{state|both:从 {before} 转给 {after}|after:转给 {after}|before:不再属于 {before}|other:已转移}',
		grant: '{lead}{account} {hasV|true:把{role}授予 {v}|false:授予了{role}}',
		revoke: '{lead}{account} {hasV|true:收回 {v} 的{role}|false:收回了{role}}',
		change:
			'{lead}{of}{state|both:从 {before} 变为 {after}|after:变为 {after}|before:不再是 {before}|other:有变化}',
		role: '{hasRole|true:角色 {role}|false:一个角色}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:有一份经审计方背书的 ERC-7730 描述说明这次调用|false:注册表里有一份 ERC-7730 描述说明这次调用，无审计方背书}',
		descriptorTemplate: '按函数编号套用 ERC-20 模板解读这次调用',
		descriptorListedToken: '代币列表给出代币名称，按 ERC-20 模板解读这次调用',
		descriptorNone: '没有为它登记的 ERC-7730 描述',
		descriptorNotRead: '没有读到 ERC-7730 描述',
		descriptor: '有一份 ERC-7730 描述',
		sourceReproduced: '源码来自 {channel}，已在此复现',
		sourceChannel: '{channel} 提供了它的源码',
		sourceNotFound: '没有公开的源码',
		sourceNotChecked: '没有检查源码',
		source: '源码',
		name: {
			ContractName: '源码里的合约名是 {name}',
			SelfDeclared: '它自称 {name}',
			Ens: 'ENS 名称是 {name}',
			KnownProtocol: '名为 {name}',
			ExplorerName: '区块浏览器称它为 {name}（它的说法，没有核对）'
		},
		nameOther: '名为 {name}',
		listsBlocked: '它在黑名单上：{names}',
		listsOn: '{names}{latinEnd|true: |false:}收录了它',
		coverage: {
			OnNoList: '没有列表收录它',
			NotOnLoadedLists: '已加载的列表都没有收录它',
			NoListEnabled: '没有启用任何列表',
			Listed: '有列表收录它'
		},
		coverageOther: '有列表收录它',
		tokensNameThemselves: '{n} 个代币的名称是自称',
		explorerProfiles: '区块浏览器有 {n} 个地址的档案',
		claims: '有 {n} 条来自第三方的说法',
		other: '第三方对它有所声明',
		namedReproduced: '源码来自 {channel}，已在此复现，合约名 {name}',
		namedChannel: '{channel} 提供了它的源码，合约名 {name}',
		namedOther: '{clause}；源码里的合约名是 {name}'
	},
	inference: {
		which: '{hasCall|true:调用 {call} |false:这次调用}',
		callNamed: {
			ElumeTable: '按 Elume 的函数表，{which}读作 {name}',
			SignatureDatabase: '按公开签名库猜测，{which}是 {name}',
			ChannelAbi: '按 {channel} 提供的 ABI，{which}读作 {name}',
			ReproducedAbi: '按已在此复现的源码，{which}读作 {name}',
			ListedCode: '按 Elume 收录的合约的 ABI，{which}读作 {name}'
		},
		callNamedOther: '{which}读作 {name}',
		aChannel: '来源',
		selectorUnderDelegatecall: '选择器与 {signature} 相同；实际运行的是目标地址的代码',
		readFromSelector: '按 4 字节函数编号判断这次调用做什么',
		requestKind: '按请求的字段判断它是哪类请求',
		runReading: '按经验规则解读模拟里的事件和变化',
		other: '另有 {n} 条推断',
		own: 'Elume 对这个请求自己的解读'
	},
	head: {
		CallsFunction: '{hasFn|true:调用{hasTo|true: {to} 的|false:} {fn}|false:调用 {to}}',
		CallsUnnamed: '调用{hasTo|true: {to} 的|false:}未命名函数{hasSel|true: {sel}|false:}',
		SendsValue: '向 {to} 转出原生币',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:你要签一份链下签名：结构化数据{hasType|true: {type}|false:}{hasVerifier|true:，由 {verifier} 核验|false:}{hasInner|true:；Safe 交易：{inner}|false:}|observer:签名者签了一份链下签名：结构化数据{hasType|true: {type}|false:}{hasVerifier|true:，由 {verifier} 核验|false:}{hasInner|true:；Safe 交易：{inner}|false:}}',
		SignsMessage: '{@who|signer:你要签一条消息|observer:签名者签一条消息}',
		SignsRawHash:
			'{@who|signer:你要签一段 32 字节的原始哈希|observer:签名者签一段 32 字节的原始哈希}',
		FactsOnly: '从请求里读到或算出的内容',
		RunReverts: '会失败{hasWhy|true:：{why}|false:}',
		RunSucceedsPays: '付给 {n} 个其他地址',
		RunSucceedsNone:
			'{power|true:{@who|signer:这笔交易本身不移动资产；它之后允许做的事见卡片上的“签完之后”|observer:这笔交易本身不移动资产；它之后允许做的事见卡片上的“此后”}|false:{@who|signer:运行成功，{other|true: {owner} |false:你}的余额没有变化|observer:运行成功，{other|true: {owner} |false:发送方}的余额没有变化}}',
		RunSucceedsOther: '运行成功：{owner} {list}',
		RunSucceedsList: '运行成功：{list}',
		RunNotRun: '{stopped|true:模拟中途停下|false:没有运行}{hasWhy|true:：{why}|false:}',
		NoRunForSignature: '签名不经过模拟',
		NotEffectiveNow: '{full|true:现在不会生效：{why}|false:{x}}',
		DeclaredDefault: '第三方对它有所声明',
		NothingDeclared: '没有第三方对它作出声明',
		NothingInferred: 'Elume 在这里没有作任何推断',
		SpecificNote: '{n} 项只关这次请求',
		GenericNote: '{n} 条通用局限',
		SpecificUnknowns: '这次请求有些地方没能确定',
		NothingSpecific: '没有只关这次请求的未知项',
		NothingUnknown: '没有未知项'
	},
	overview: {
		each: '各项：{list}',
		manyMore: '{first} 等 {total} 种代币',
		manyOf:
			'{@who|signer:{owned|true: {owner} 的|false:你的} {hasList|true:{list}|false:多种代币}|observer:{owned|true: {owner} 的|false:发送方的} {hasList|true:{list}|false:多种代币}}',
		many: '{@who|signer:{unlimited|true:你要允许 {whom} 无上限地动用{of}。|false:你要允许 {whom} 动用{of}。}|observer:{unlimited|true:这笔交易允许 {whom} 无上限地动用{of}。|false:这笔交易允许 {whom} 动用{of}。}}',
		changesInAll: '共 {n} 项变化',
		SendManyPays: '各笔：{pays}',
		SendManyEach: '各笔：{list}',
		SendMany:
			'{@who|signer:{hasTo|true:你要把 {hasTotal|true:共 {total}|false:{asset}}{hasN|true: 分 {n} 笔|false:}发给 {to}。|false:你要{hasN|true:分 {n} 笔|false:}付出 {hasTotal|true:共 {total}|false:{asset}}。}|observer:{hasTo|true:这笔交易把 {hasTotal|true:共 {total}|false:{asset}}{hasN|true: 分 {n} 笔|false:}发给 {to}。|false:这笔交易{hasN|true:分 {n} 笔|false:}付出 {hasTotal|true:共 {total}|false:{asset}}。}}',
		HandControl:
			'{@who|signer:你要{by|none:|yours:以{whose}|other:让 {whose} }把 {target} 的{hasControl|true:{control}|false:控制权}交给 {to}。|observer:这笔交易{by|none:|yours:以{whose}|other:让 {whose} }把 {target} 的{hasControl|true:{control}|false:控制权}交给 {to}。}',
		RunEmitsApproval:
			'{@who|signer:运行中，代币{hasSymbol|true: {symbol}|false:}{hasTarget|true: {target}|false:} 自己的事件记下：你对 {spender} 的{size|unlimited:无上限|amount:{amount} |other:}授权。|observer:运行中，代币{hasSymbol|true: {symbol}|false:}{hasTarget|true: {target}|false:} 自己的事件记下：发送方对 {spender} 的{size|unlimited:无上限|amount:{amount} |other:}授权。}',
		Unclear: '这个请求里没有一项说明它要做什么。',
		Batch: '依次执行{hasN|true: {n} 个|false:这些}调用：',
		DescribedCall:
			'描述把它读作“{title}”{hasFn|true:（{fn}）|false:}{hasTo|true:，调用 {to}|false:}。',
		RunSucceeds:
			'{@who|signer:{state|count:你的钱包：{n} 项变化|list:你的钱包：{list}|power:这笔交易本身不移动资产；它之后允许做的事，见“签完之后”。|other:运行成功，你的余额没有变化。}|observer:{state|count:发送方的钱包：{n} 项变化|list:发送方的钱包：{list}|power:这笔交易本身不移动资产；它之后允许做的事，见“此后”。|other:运行成功，发送方的余额没有变化。}}',
		WhenExecuted:
			'{state|count:执行后：{n} 项变化|list:执行后：{list}|power:执行后，这笔交易本身不移动资产；它之后允许做的事，见“签完之后”。|other:执行后没有读到余额变化。}',
		Reverts: '{hasWhy|true:失败：{why}|false:失败：合约回退}',
		OffChainSignature:
			'{hasSpender|true:签名本身不会执行，签名时也不会上链；{spender} 之后可以拿这份签名去用（见“签完之后”）。|false:签名本身不会执行，签名时也不会上链。}',
		Sentence: '{x}。',
		NotSimulated: '{state|Pending:正在模拟…|Inconclusive:模拟中途停下：{why}|other:未模拟：{why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender} 随时可以转走{owned|true: {owner} |false:你}在上面这 {above} 种代币里的全部余额{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。|observer:{spender} 随时可以转走{owned|true: {owner} |false:发送方}在上面这 {above} 种代币里的全部余额{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。}',
		MaySpendAllMore: '{first} 等 {total} 种代币',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender} 随时可以转走{owned|true: {owner} |false:你}全部的 {list}{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。|observer:{spender} 随时可以转走{owned|true: {owner} |false:发送方}全部的 {list}{sig|true:：在被使用之前，撤销授权并不能作废这份签名；只有它过期，或它的 nonce 被用掉，它才失效|false:，直到撤销}。}',
		MaySpendUpToAbove:
			'{@who|signer:{spender} 最多可以从{owned|true: {owner} |false:你}这里转走上面这 {above} 种代币各自的额度。|observer:{spender} 最多可以从{owned|true: {owner} |false:发送方}这里转走上面这 {above} 种代币各自的额度。}',
		MayControl:
			'{@who|signer:{handed|true:{hasOwner|true:{owner} 交出后，|false:}{controller} 此后掌握 {target} 的{control}。|false:{controller} 此后可以控制{hasT|true: {t}|false:你的账户}。}|observer:{handed|true:{hasOwner|true:{owner} 交出后，|false:}{controller} 此后掌握 {target} 的{control}。|false:{controller} 此后可以控制{hasT|true: {t}|false:发送方的账户}。}}',
		MayActAsDelegate:
			'{@who|signer:{controller} 此后可以代{hasWhose|true: {whose} |false:你}{hasWhere|true:在 {where} 里|false:}操作。|observer:{controller} 此后可以代{hasWhose|true: {whose} |false:发送方}{hasWhere|true:在 {where} 里|false:}操作。}',
		MayRunAsAccount:
			'{@who|signer:{called|true:执行时，这次调用的 {code} 的代码以{hasOwner|true: {owner} |false:你的账户}的身份运行：这个账户能做的它都能做，包括转走其中的全部资产。|false:{code} 的代码此后可以以{hasOwner|true: {owner} |false:你的账户}的身份运行：这个账户能做的它都能做，包括转走其中的全部资产。}|observer:{called|true:执行时，这次调用的 {code} 的代码以{hasOwner|true: {owner} |false:发送方的账户}的身份运行：这个账户能做的它都能做，包括转走其中的全部资产。|false:{code} 的代码此后可以以{hasOwner|true: {owner} |false:发送方的账户}的身份运行：这个账户能做的它都能做，包括转走其中的全部资产。}}',
		MayFill:
			'{hasUntil|true:{until} 前都有效：|false:以后}可以{hasVia|true:经 {via} |false:}按这份订单成交{hasGives|true:，成交时转走 {gives}|false:}。',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:{signer}|false:你}的这份签名以后可以被拿去使用。|observer:{hasSigner|true:{signer}|false:发送方}的这份签名以后可以被拿去使用。}',
		MayMoveEveryToken:
			'{@who|signer:{operator}可以转走{hasOwner|true:{owner}|false:你的账户}持有的每一个 {collection}，包括之后收到的，直到这项授权被撤销。|observer:{operator}可以转走{hasOwner|true:{owner}|false:发送方账户}持有的每一个 {collection}，包括之后收到的，直到这项授权被撤销。}',
		MayTransferWithSignature:
			'{by|payee:只有收款方 {caller} 可以提交它，|caller:只有 {caller} 可以提交它，|other:任何拿到这份签名的人都可以}{hasFrom|true:在 {from} 之后|false:}{never|true:|false:在 {until} 之前}{hasOwner|true:从{owner}|false:}把 {hasWhat|true:{what}|false:代币} 转给 {to}，只能用一次{never|true:（永不过期）|false:}。'
	},
	listNames: {
		'OFAC sanctions': 'OFAC 制裁名单',
		'Safe deployments': 'Safe 部署列表',
		'Uniswap deployments': 'Uniswap 部署列表'
	}
} satisfies BriefTemplates;

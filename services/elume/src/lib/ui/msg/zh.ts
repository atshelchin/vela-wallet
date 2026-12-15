/**
 * 每个消息 id 的中文（core round 24）：给用钱包的中文读者看，短句、平实，沿用术语表的说法；与核心的英文模板
 * 意思完全一致——读到了什么、没核对什么、是谁的说法、什么没确定——不加强也不减弱；与它用同样的 `{name}`
 * 占位（`msg.spec.ts` 比对）。中文与拉丁字母、数字之间留一个空格；引文由渲染器加引号，模板不另加。
 */
import type { Templates } from './types.ts';
import { ZH_CONTRACTS } from './cat/contracts.zh.ts';
import { ZH_SIMULATION } from './cat/simulation.zh.ts';
import { ZH_REPORT } from './cat/report.zh.ts';
import { ZH_BASIS } from './cat/basis.zh.ts';
import { ZH_TITLES } from './cat/titles.zh.ts';
import { ZH_ROWS } from './cat/rows.zh.ts';
import { ZH_SIGNATURE } from './cat/signature.zh.ts';
import { ZH_FIELDS } from './cat/fields.zh.ts';

export const ZH = {
	...ZH_CONTRACTS,
	...ZH_SIMULATION,
	...ZH_REPORT,
	...ZH_SIGNATURE,
	...ZH_ROWS,
	...ZH_BASIS,
	...ZH_TITLES,
	...ZH_FIELDS,
	// --- 请求 ---
	MethodNotStated: '未写明：请求没有 JSON-RPC 外层',
	EnvelopeReadAsBatch:
		'没有：因为它有 {fields}，按 wallet_sendCalls（一批调用，EIP-5792）的参数来读',
	UnknownObjectFields:
		'这个对象没有 "method"，也不是交易（{{"to", "data", "value", …}}）、一批调用（wallet_sendCalls：{{"calls", …}}）、EIP-712 签名数据（{{"types", "primaryType", "domain", "message"}}）、ERC-4337 用户操作（{{"sender", "nonce", "callData", …}}），也不是 Safe 导出的 Safe 交易。它的字段：{fields}。',
	ChosenChainDiffers:
		'请求写的是链 {request}，你选的是链 {chosen}。按请求写的链 {request} 来读和模拟，钱包也会在这条链上发送。',
	// --- 一批调用（EIP-5792） ---
	BatchNoCalls: '这批调用是空的：“calls”里没有任何调用。',
	BatchCallsNotList: '“calls”应该是一个调用列表。',
	BatchCallNotObject: '第 {call} 个调用不是含“to”、“data”或“value”的对象。',
	BatchCallEmpty: '第 {call} 个调用既没有接收方（“to”），也没有数据（“data”），没有可发送的内容。',
	BatchAtomicNotBool: '“atomicRequired”只能是 true 或 false。',
	BatchChainsDiffer: '这些调用写的链不一样（{first} 和 {second}），一笔请求只能在一条链上发送。',
	BatchUnknownField:
		'它有“calls”，像一批调用（wallet_sendCalls），但还有批量调用里没有的“{field}”。',
	BatchPreparedCalls:
		'它有“calls”和“key”：这是 ERC-7836 的 wallet_prepareCalls，用来准备之后再签名的调用；Elume 暂时还不读这种请求。',
	BatchAtomic:
		'钱包必须把这 {n} 个调用一起执行：要么全部生效，要么全部不生效，中间不会插入别的交易。',
	BatchNotAtomic: '钱包可以逐个发送这 {n} 个调用：如果其中一个失败，它之前的调用可能已经生效。',
	BatchAtomicityNotStated: '请求没有说明这些调用是否必须一起执行。',
	BatchExecutionUndetermined:
		'钱包怎么执行这批调用（通过账户自己的合约代码合成一笔交易，还是拆成几笔交易），由钱包和账户决定，这笔请求里没有写。',
	BatchVersionUnknown: '{version}：不是 Elume 认识的版本（1.0、2.0.0），按 2.0.0 的字段来读',
	CapabilityPaymaster:
		'手续费可能由别人代付：请求让钱包使用 {host} 的代付服务（ERC-7677）。谁来付、条件如何，由钱包和这个服务决定；这里没有模拟。',
	CapabilityPaymasterNoHost:
		'手续费可能由别人代付：请求让钱包使用一个代付服务（ERC-7677）。谁来付、条件如何，由钱包和这个服务决定；这里没有模拟。',
	CapabilityOptional: '请求要求钱包功能 {name}，标为可选：不支持的钱包可以忽略。',
	CapabilityRequired:
		'请求要求钱包功能 {name}，且不可省略：不支持它的钱包必须拒绝整笔请求（EIP-5792）。这个功能做什么，这里没有模拟。',
	BatchRunInOrder: '这些调用按顺序模拟，每个调用都能看到前面调用造成的变化。',
	BatchRunAccountNoCode:
		'按账户依次发出的 {n} 笔交易模拟；每个调用的发送方（msg.sender）都是这个账户。钱包若要一起执行，需要先升级这个账户（EIP-7702）；这次升级不在这笔请求里，也没有模拟。',
	BatchRunAccountDelegated:
		'这个账户已委托给 {delegate} 的代码。模拟时直接以账户身份发出各个调用，没有运行钱包会经过的这段代码；它可能加上这里没显示的检查或效果。',
	BatchRunAccountContract:
		'这个账户是合约（智能账户）。模拟时当作它自己逐个发出调用；实际上由它自己的代码执行，可能加上这里没显示的检查、费用或效果。',
	BatchRunAccountNotRead:
		'模拟时以账户自己的身份依次发出每个调用（msg.sender 和 tx.origin 都是这个账户）。这个账户是普通账户、已委托的账户还是合约，没有读到：智能账户或使用 EIP-7702 的钱包会通过代码执行一批调用，这些代码可能加上这里没显示的检查或效果。',
	BatchCapabilitiesNotRun: '请求要求的钱包功能（{names}）没有模拟。',
	RunStoppedInBuiltin:
		'模拟停在 {address} 里：这个地址在这个网络上代表一项内置功能，Elume 不会运行它。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunStoppedInNamedBuiltin:
		'模拟停在 {address} 里：它在这个网络上是{builtin}，一项 Elume 不会运行的内置功能。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunStoppedAtReservedAddress:
		'模拟调用了 {address}：那里没有代码，也不是以太坊的预编译合约，在这个网络上可能是一项内置功能，Elume 不会运行它。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunUsedAbsentOpcode:
		'模拟执行了 {opcode}，但这个网络没有这个操作码；Elume 是按以太坊的规则执行的。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunReadUnknownValue:
		'模拟读取了 {opcode}，而 Elume 不知道它在这个网络上的值。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunOutcomeInconclusive: '无法确定：既不算成功，也不算失败',
	RunOutcomeNotRun: '没有运行：前面的调用没有成功',
	RunOutcomeSucceeds: '成功',
	RunUsedOpcodeNotModelled:
		'模拟执行了带金额的 {opcode}，这个网络会用自己的方式检查并记录它，Elume 没有模拟这一点。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunReadL1BlockHash:
		'模拟读取了 BLOCKHASH：在这个网络上，它返回的是 ArbOS 保存的以太坊区块哈希，Elume 没有模拟这一点。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunUsedMissingNativeCoin:
		'模拟转移或读取了原生币，但这个网络没有原生币：它拒绝带金额的转账，所有余额都读作 0。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunPrecompileInputTooLarge:
		'模拟给预编译合约 {address} 传入了 {length} 字节的输入，超过了这个网络在那里接受的上限（{max} 字节）：链上可能会失败，而 Elume 的模拟不会。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunValueRefused:
		'模拟向 {address} 转入或从它转出原生 USDC，而这个网络会拒绝（零地址，或在它黑名单上的账户）。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunBelowReserve:
		'模拟让 {address} 花掉 MON 之后余额低于 10 MON，Monad 的保留余额规则可能让它回滚。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	RunGasAboveUnconfirmedCap:
		'请求给了 {gas} gas，超过了 Elume 假定这个网络单笔交易允许的 {cap}，而这个上限没有对照它的资料确认：网络会不会拒绝这笔交易，并不知道。所以既不能显示成功，也不能显示失败，也就不显示任何效果。',
	NetworkRules:
		'{network} 自己在这个区块上的规则，按 Elume 的规则表：{fork}，基于以太坊的 {spec} 规则。这里没有模拟：{gaps}。',
	NetworkRulesComplete:
		'{network} 自己在这个区块上的规则，按 Elume 的规则表：{fork}，基于以太坊的 {spec} 规则。规则表列出的差异，这里都没有略去。',
	NetworkRulesReplayed:
		'{network} 自己在这个区块上的规则，按 Elume 的规则表：{fork}，基于以太坊的 {spec} 规则。抽样的 {n} 笔这个网络的交易，按它自己的执行跟踪回放（2026 年 11 月），每一笔的状态、执行 gas、日志和状态变化都与链上一致（手续费除外）。这里没有模拟：{gaps}。',
	NetworkRulesBuiltinsReplayed:
		'{network} 自己在这个区块上的规则，按 Elume 的规则表：{fork}，基于以太坊的 {spec} 规则，这个网络的原生币内置功能在这里运行。抽样的 {n} 笔这个网络的交易（整块回放，2026 年 11 月），对照链上回执，每一笔的状态、gas 用量和日志都一致，每个账户在区块结束时的原生币余额也一致（手续费除外）。这里没有模拟：{gaps}。',
	NetworkRulesBuiltinsUnreplayed:
		'{network} 自己在这个区块上的规则，按 Elume 的规则表：{fork}，基于以太坊的 {spec} 规则，这个网络的原生币内置功能在这里运行；运行它们的代码只对照测试网的回执回放过，没有对照这个网络本身。这里没有模拟：{gaps}。',
	NetworkRulesUnknown:
		'以太坊当前的规则（{fork}，基于 {spec}）：Elume 不知道链 {chain} 自己的规则，所以在两者不同的地方（gas 成本、手续费、内置功能、区块数值读出的内容），显示的结果可能不是那个网络上会发生的。',
	NetworkRulesUnknownAtBlock:
		'以太坊当前的规则（{fork}，基于 {spec}）：Elume 的规则表只有 {network} 从更晚区块开始的规则，所以在两者不同的地方，显示的结果可能不是那个网络当时发生的。',
	RulesUnconfirmed:
		'这些没有对照 {network} 自己的资料确认，模拟在这些地方可能与链上不同：{items}。',
	// --- 其他句子嵌入的片段 ---
	InCode: '{ident}',
	// --- ERC-7730 渲染 ---
	DescriptorInRegistry: '官方注册表中的 {path}',
	DescriptorInRegistryViaImplementation:
		'官方注册表中的 {path}，绑定的是代理合约的实现合约（见合约检查）',
	DescriptorNoneFoundNoReason: '没有找到',
	DescriptorNoneForAddress: '没有找到：注册表里没有链 {chain} 上地址 {address} 的描述',
	DescriptorNoneUnsupportedDomain:
		'没有查找：只有域里写明 chainId 和 verifyingContract 的 EIP-712 消息才会查找描述',
	RenderedWithErc20Template:
		'注册表里没有这个合约的描述，但函数选择器是 ERC-20 的，所以参数按 ERC-20 调用显示。选择器只有 4 个字节：这个合约是否像标准代币那样运作，没有确认。',
	TemplateSaysWithFields:
		'“{intent}”，字段见下方：这是按选择器对应的 ERC-20 函数解出的参数。调用实际做什么，由合约的代码决定。',
	TemplateSays:
		'“{intent}”：这是按选择器对应的 ERC-20 函数解出的参数。调用实际做什么，由合约的代码决定。',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”，字段见下方。这是描述作者的说法，套用在请求的参数上；它不是从合约的代码得出的，不过你信任的审计方证明过这份描述。',
	DescriptorSaysAttested:
		'“{intent}”。这是描述作者的说法，套用在请求的参数上；它不是从合约的代码得出的，不过你信任的审计方证明过这份描述。',
	DescriptorSaysWithFields:
		'“{intent}”，字段见下方。这是描述作者的说法，套用在请求的参数上；它不是从合约的代码得出的，也没有你信任的审计方证明过它。',
	DescriptorSays:
		'“{intent}”。这是描述作者的说法，套用在请求的参数上；它不是从合约的代码得出的，也没有你信任的审计方证明过它。',
	NamesShownForAddresses:
		'代币的名称和符号来自代币合约自己，ENS 名称来自反向记录并经过正向核对：合约可以给自己起任何名字。每个名字旁边都显示了地址。',
	DescriptorAttested:
		'{auditor} 证明了这份描述（UID {uid}）：签名恢复出的是这个审计方，签的是这里所渲染描述的哈希，而且在 EAS 上没有被撤销',
	NoTrustedAuditors:
		'设置里还没有填入信任的审计方，所以没有核对是否有人为这份描述作证明。请把这份渲染当作预览：填入审计方的地址，就会核对它的证明。',
	DescriptorKeyDiffers:
		'它的格式键是 {key}，已核验 ABI 中的函数是 {abi}：选择器相同、类型不同，所以描述把这些字节显示成了它们并不是的东西。',
	RenderingMisreads: '{path}：描述引擎读出的是 {shown}，严格解码读出的是 {strict}。',
	UnshownArgumentsInMessage: '消息里有 {n} 个参数（{paths}），描述既没有显示，也没有标为隐藏。',
	UnshownArgumentsInCall:
		'调用里有 {n} 个参数（{paths}），描述既没有显示，也没有标为隐藏；合约检查里解出的参数会逐一显示。',
	CoverageButTrailing:
		'{whole}的每个参数都已显示，或被描述标为隐藏；参数之后的 {bytes} 个字节，没有任何渲染显示',
	TrailingBytesNoRendering:
		'调用数据在渲染读取的所有参数之后还有 {bytes} 个字节：该地址上的代码可以读取它们，这里没有任何地方显示它们的内容。',
	CoverageComplete: '{whole}的每个参数都已显示，或被描述标为隐藏',
	HiddenOnPurpose: '{paths}：描述作者把它们标为永不显示，认为不值得显示。',
	// --- 卡片：代码、源码、名称、资料 ---
	CardHasCode: '{address}：有代码',
	CardNoCode: '{address}：没有代码',
	HasCode: '有代码',
	NoCode: '没有代码',
	SourcesReproduced: '源码已在这里复现',
	ChannelServesSources: '{channel} 提供已核验的源码',
	NoVerifiedSources: '没有找到已核验的源码',
	SourcesNotCheckedNoCode: '未检查源码：这个地址上没有代码',
	SourcesNotCheckedUnreadable: '未检查源码：读不到代码',
	SourcesNotCheckedDelegated:
		'未检查源码：这是委托给 {delegate} 的账户（它的代码是委托标记 0xef0100…）：委托合约的源码见它自己的卡片',
	Name: '{name}',
	ProfileNotAskedNoExplorer: '未询问：Elume 不知道这条链上可以问哪个区块浏览器',
	ProfileAskedNoAnswerYet: '已询问（{url}），还没有回答',
	ProfileAnswered: '已回答（{url}）',
	ProfileAskedNoUsableAnswer: '已询问（{url}），没有可用的回答',
	ProfileAskedHttp: '已询问（{url}），没有可用的回答：HTTP {status}',
	// --- 名单 ---
	OnBlockList: '这个地址在 {title} 上，这是 {publisher} 发布的拦截名单（其中的条目：{entry}）',
	TokenListNamesTokenWithDecimals:
		'{publisher} 的名单 {title} 把这个地址列为代币 {token}（精度 {decimals}）',
	TokenListNamesTokenWithDecimalsS:
		'{publisher} 的名单 {title} 把这个地址列为代币 {token}（精度 {decimals}）',
	TokenListNamesToken: '{publisher} 的名单 {title} 把这个地址列为代币 {token}',
	TokenListNamesTokenS: '{publisher} 的名单 {title} 把这个地址列为代币 {token}',
	AllowListNames: '{publisher} 的名单 {title} 把这个地址列为 {entry}',
	AllowListNamesS: '{publisher} 的名单 {title} 把这个地址列为 {entry}',
	OnNoList: '不在任何名单上',
	ListNotLoaded: '没有核对：{title} 没能加载（{why}）',
	ListNotFetchedYet: '还没有获取',
	ListNotFetchedForChain: '没有获取链 {chain} 的部分',
	ListTooManyEntries: '条目超过 {n} 个',
	ListFileHttp: '{file}：HTTP {status}',
	ListFileTooLarge: '{file}：超过大小上限',
	ListFileNotJson: '{file}：不是 JSON',
	ListFileFailed: '{file}：{reason}',
	// --- 摘要 ---
	DigestOf: '{digest}（{covers}）',
	CoversCalldataTo: '调用数据（发往 {to}），{bytes} 字节',
	CoversCalldataCreation: '调用数据（创建合约），{bytes} 字节',
	CoversCallTo: '第 {n} 个调用（发往 {to}），{bytes} 字节',
	CoversCallCreation: '第 {n} 个调用（创建合约），{bytes} 字节',
	CoversTypedData: '结构化数据',
	CoversMessage: '消息，{bytes} 字节',
	// --- 时间 ---
	TimeAt: '{time}（{unix}）',
	TimeLargestDate: '{time}（{unix}，uint{bits} 的最大值：这是一个日期，不是永不过期）',
	TimeNeverLargest: '永不（uint{bits} 的最大值）',
	TimeNeverInPractice: '{time}（{unix}）：实际上等于永不',
	TimeBeyond9999: '{n}，超过公元 9999 年：实际上等于永不',
	// --- 调用按选择器授予的权限 ---
	RawUnitsUnlimitedInEffect: '{n}，实际上无上限（2^128 个原始单位或更多）',
	RawUnits: '{n} 个原始单位',
	ExpiresEndOfBlock: '设置它的那个区块结束时（expiration 为 0）',
	Permit2At: 'Permit2（{address}）',
	NotPermit2At: '{address}（有 Permit2 的函数，但不是 Permit2 的标准地址）',
	DelegateScopeComet:
		'在 Compound III（Comet；allow 在它的 CometExt 扩展里）中，管理者可以提取和转走账户的基础资产与抵押品，并以账户为抵押借款（Comet 的 hasPermission）。',
	DelegateScopeMorpho:
		'在 Morpho Blue 中，被授权的地址可以替账户提取、借款和提取抵押品（Morpho 的 _isSenderAuthorized）。',
	DelegateScopeAave:
		'在 Aave V3 中，被委托人可以用委托人的信用借款，最多到签名的数额（信用委托）：债务属于委托人。',
	DelegateScopeUnknown: '被委托的地址在那里能做什么（借款、赎回、移动仓位），由它的代码决定。',
	SetsAllowance:
		'把 {spender} 对发送方在 {contract} 上的代币的授权额度设为 {amount}：此后它可以随时转走这些代币，直到额度用完或被收回。',
	RaisesAllowance:
		'把 {spender} 对发送方在 {contract} 上的代币的授权额度提高 {amount}：此后它可以随时转走这些代币，直到额度用完或被收回。',
	ApprovesCollection:
		'让 {operator} 可以转走发送方在 {contract} 上持有的每一个代币，现在和以后都可以，直到被收回。',
	MakesOwner:
		'让 {owner} 成为 {contract} 的所有者：所有者在那里能做什么（升级它、设置参数、转走它持有的东西），由它的代码决定。',
	PointsAtNewCode: '让 {contract} 指向新代码 {code}：此后由那份代码决定 {contract} 做什么。',
	MakesAdmin: '让 {admin} 成为 {contract} 的管理员，管理员可以升级它。',
	CreditDelegation:
		'让 {delegatee} 以发送方的信用借入这个债务代币对应的资产，最多 {amount}（Aave V3 信用委托：在 {contract} 上调用 approveDelegation，按 Aave 的 DebtTokenBase 的定义）：债务算发送方的，借到的资产归被委托人。',
	SubmitsDelegateSignature:
		'提交 {owner} 的签名，让 {who} 在 {contract} 上替那个账户行事（{function}）：{scope}',
	GrantsDelegate: '让 {who} 在 {contract} 上替发送方行事（{function}）：{scope}',
	GrantsRole: '在 {contract} 上授予 {who} 角色 {role}：这个角色能做什么，由它的代码决定。',
	SendsRawUnits: '把 {contract} 上的代币转出 {n} 个原始单位，给 {recipient}。',
	SetsAllowanceByPermit:
		'用 {owner} 签的 permit（{usable}），把 {spender} 对{senders|true:发送方|false:{owner}（不是发送方）}在 {contract} 上的代币的授权额度设为 {amount}：此后它可以随时转走这些代币，直到额度用完或被收回。',
	SetsAllowanceByDaiPermit:
		'用 {owner} 签的 permit（{usable}；DAI 的 allowed 型 permit，无上限），把 {spender} 对{senders|true:发送方|false:{owner}（不是发送方）}在 {contract} 上的代币的授权额度设为 {amount}：此后它可以随时转走这些代币，直到额度用完或被收回。',
	UsableAnyTimeDai: '随时可用：DAI 的到期时间为 0，表示永不过期',
	UsableUntil: '可用到 {time}',
	SelfPermit:
		'让 {contract} 把发送方签好的 permit（selfPermit）提交给 {token} 上的代币：{contract} 对发送方在那里的代币的授权额度变为 {amount}，直到用完或被收回。',
	SelfPermitIfNecessary:
		'让 {contract} 把发送方签好的 permit（selfPermit）提交给 {token} 上的代币：{contract} 对发送方在那里的代币的授权额度变为 {amount}，直到用完或被收回（IfNecessary：只有额度低于这个数时才提交；否则什么也不提交，额度保持不变）。',
	Permit2Approves:
		'让 {spender} 通过 {permit2} 转走发送方在 {token} 上的代币，最多 {amount}{until|TimeNeverLargest:；有效期：{until}|other:，直到 {until}}。只有发送方已在这个代币上授权给 Permit2，Permit2 才能转走它。',
	Permit2SubmitsPermit:
		'把 {owner} 签的 permit（{deadline|TimeNeverLargest:有效期：{deadline}|other:可用到 {deadline}}）提交给 {permit2}：此后 {spender} 可以转走{senders|true:发送方|false:{owner}（不是发送方）}的代币：{allowances}。只有代币持有人已在这个代币上授权给 Permit2，Permit2 才能转走它。',
	UpToAtUntil:
		'{token} 上的代币最多 {amount}{until|TimeNeverLargest:；有效期：{until}|other:，直到 {until}}',
	Permit2MovesUnderAllowances: '让 {permit2} 转移{moves}，用的是 Permit2 为调用者记下的授权额度。',
	Permit2MovesBySignature: '让 {permit2} 转移{moves}，用的是代币持有人签的签名。',
	MovesFromSender: '{token} 上的代币 {amount}，从发送方转给 {to}',
	MovesFrom: '{token} 上的代币 {amount}，从 {from} 转给 {to}',
	MovesAt: '在 {contract} 上把{what}从 {from} 转给 {to}。',
	AmountOfTokenId: '代币 id {id} 的 {n} 个',
	TokenId: '代币 id {id}',
	RawUnitsOrTokenId: '{id} 个原始单位（或代币 id {id}）',
	BySelector:
		'{what}这个函数是按 4 字节选择器认定为 {signature} 的；别的函数也可能用同一个选择器，它实际做什么由合约的代码决定。',
	InCallsBySelector:
		'在{path}中：{what}这个函数是按 4 字节选择器认定为 {signature} 的；别的函数也可能用同一个选择器，它实际做什么由合约的代码决定。',
	InnerCall: '第 {n} 个内部调用（{signature}）',
	// --- 请求的形式 ---
	AddressIfIncluded: '{address}（如果交易被打包）',
	CreateAddressNoSender: '不知道：请求没有写发送方',
	CreateAddressNoNonce: '不知道：它取决于 nonce，而请求把 nonce 留给钱包决定',
	PlainTransferByShape:
		'没有调用数据，所以没有指定任何函数。如果接收方是合约，它的 receive 或 fallback 代码仍会运行；这一点没有检查。',
	CallsFunctionOn:
		'调用 {to} 上的函数 {selector}。下面的合约检查会尽量识别这个函数并解出参数；如果有 ERC-7730 描述，ERC-7730 部分会显示描述怎么说明它们。',
	CallsFunctionOnRecipient:
		'调用接收方的函数 {selector}。下面的合约检查会尽量识别这个函数并解出参数；如果有 ERC-7730 描述，ERC-7730 部分会显示描述怎么说明它们。',
	CallWithoutSelector:
		'调用数据不足 4 个字节，所以没有指定任何函数；接收方的 fallback 代码会收到它。',
	DeploymentInitCode:
		'没有接收方，所以调用数据会作为新合约的初始化代码。那个合约做什么，没有检查。',
	// --- 摘要条目 ---
	NotReducedToItems: '它没有归入摘要的条目：下面的完整报告写了关于它已知的内容。',
	ItemsFromRequestData: '模拟没有显示这一点，所以这里的条目是请求数据里写的，不是运行后看到的。',
	BackNotSplitPerItem:
		'这张订单一起付出 {given} 项，换回付给挂单人的 1 项：换回的东西没有分摊到每一项上，所以列在上面的订单里，而不是这里的每一项旁边。',
	// --- 签名 ---
	TokenHonoursPermitUnchecked:
		'验证地址上的合约是否按规范实现了 EIP-2612，没有核对；由它的代码决定。',
	// --- 模拟中动用的授权额度 ---
	OnlyLosesAssets:
		'在模拟得到的状态里，{account}只付出资产（gas 除外）。付款或赠送是这个样子，把资产转到签名者本不想转去的地方的请求也是这个样子：请看清它们去了哪里。',
	AllowanceLeftNotDetermined:
		'这次模拟里，{owner} 给了 {spender} 对 {token} 的授权额度，随后 {spender} 转走了这些代币：额度还剩多少无法确定，因为调用结束后这个代币的 allowance() 没有给出答复。',
	// --- 合约检查 ---
	SelectorNotInAbi:
		'选择器 {selector} 不在上面的 ABI 里。这次调用可能会执行这项检查没有识别出的代码（自定义的代理合约，或 fallback 函数）。',
	NotAContract:
		'在读取的区块上，RPC 返回这个地址没有代码：现在那里不会运行任何函数，调用数据只是数据；以后仍可能有代码部署到那里。没有再查别的。',
	// --- 模拟没有模拟到的部分 ---
	SafeExecViaExecTransaction:
		'按签名人调用 Safe 的 execTransaction 来运行，所以和链上一样由 Safe 自己的代码发起调用（msg.sender 是 Safe；DELEGATECALL 会在 Safe 自己的上下文里运行目标的代码）。签名人代替实际执行的人：这里 tx.origin 和 execTransaction 的调用者都是签名人；限制执行者的 guard 换一个执行者可能得出不同结果。运行时没有附带 ETH：执行者如果附带了，会增加 Safe 在这次调用中持有的资产。',
	ApprovalsAsApprovedHashes:
		'所有者的同意在这里以 Safe 的 approved-hash 签名（v = 1）提供；真实交易带的是他们自己的签名。Safe 的检查对两者一视同仁；检查签名字节的 guard 在这里看到的字节不同。',
	SafeExecDirect:
		'按 Safe 直接调用目标来运行：msg.sender 是 Safe，和链上一样；这里 tx.origin 是 Safe，而不是实际执行的人。没有运行的部分：所有者的签名和门槛、nonce 检查、guard 在调用前后的检查，以及任何 gas 退款（gasPrice）。Safe 自己的代码也没有运行；调用按 Safe 1.3.0 和 1.4.1 的方式发起（依据它们公开的源码）。',
	NewContractNotExamined: '它的代码只显示大小：它做什么，是否与任何公开源码一致，这里都没有检查。',
	UserOpExecutionContext:
		'账户由 EntryPoint 调用（msg.sender 与真实操作一样），但这里 tx.origin 是 EntryPoint 而不是 bundler，也没有应用 callGasLimit。',
	RunThroughEntryPoint:
		'按 bundler 的方式发送：由一个代替的 bundler（它同时是受益人）用 handleOps 只提交这一个操作，所以 EntryPoint 的验证（签名、nonce、预付款、paymaster）、执行和 postOp 都和链上一样运行。这里的 gas 价格不含基础费用，所以付的手续费会不同；同一批里 bundler 的其他操作没有运行。',
	RefusedThenRunDirectly:
		'EntryPoint 拒绝了这个操作（见“验证”）：按原样发送，它不会执行，除非这里失败的是只有 bundler 才会提供的东西。这里显示的是直接运行账户的调用，没有 validateUserOp、预付款和 paymaster：是这次调用如果被执行会做什么，而不是发送这个操作会怎样。',
	FailingOperationStillIncluded:
		'账户的调用回滚时，EntryPoint 仍会打包这个操作，账户（或它的 paymaster）仍要付手续费；只有调用的效果被撤销。',
	// --- 按交易哈希或链接输入的交易 ---
	RpcYours: '自定义 RPC（{host}）',
	RpcRelay: 'Elume 的中继',
	RpcPublic: '公共 RPC {host}',
	NetworkById: '链 {id}',
	LinkTestnet: '{host} 是 {network}，Elume 不运行这个测试网。它上面的交易不会到其他网络上去查。',
	LinkUserOperation:
		'{host} 链接的是一个 ERC-4337 用户操作：它的哈希不是交易哈希，Elume 暂时还不查用户操作。要解释打包它的那批操作，请粘贴那笔交易的哈希。',
	LinkSafeTransaction:
		'{host} 链接的是一笔 Safe 交易：它的哈希是 Safe 自己的，不是链上交易，Elume 暂时还不查这种哈希。请粘贴签它的请求，或执行它的那笔交易的哈希。',
	LinkNetworkNotRun: '{host} 写的是链 {chain}，Elume 不运行这个网络。',
	LinkNotATransaction:
		'{host} 是 Elume 认识的区块浏览器，但这个页面不是交易页：请粘贴某一笔交易的链接（…/tx/0x…）或它的哈希。',
	LinkHostUnknown: '链接所在的网站 {host} 不是 Elume 认识的，不按它判断网络。',
	LinkNamesNoNetwork: '链接（{host}）没有写网络。',
	LinkUnknownNetwork: '链接（{host}）写的网络是 {name}，Elume 不认识这个名字，不按它判断网络。',
	TxProbing:
		'正在通过 Elume 的中继，在它服务的 {n} 个网络上查交易 {hash}（已有 {answered} 个网络回答）…',
	TxFetching: '正在 {network} 上查交易 {hash}…',
	TxNotFound:
		'{network} 上没有哈希为 {hash} 的交易：{rpc} 回答说没有。它可能在别的网络上，可能这个节点还没收到，可能已被丢弃或替换（这只是某个交易池的看法，没有节点把它作为事实保存），也可能根本不是交易哈希：可能是用户操作、Safe 交易、消息或区块的哈希。',
	TxNotFoundMaybeUserOperation:
		'{host} 的交易页也按哈希显示 ERC-4337 用户操作：这可能是一个用户操作的哈希，Elume 暂时还不查用户操作。',
	TxIsBlockHash: '这是 {network} 上区块 {block} 的哈希，不是交易哈希。',
	TxNotOnRelay:
		'Elume 的中继在它服务的 {n} 个网络（{networks}）上都没有找到这个哈希的交易。请选择要查的网络：会通过那个网络的 RPC 去查。',
	TxRelayIncomplete:
		'在 Elume 中继服务的 {n} 个网络中，有 {answered} 个回答了，都没有这个哈希的交易；{unanswered} 没有回答。请选择要查的网络。',
	TxOnSeveral:
		'有 {n} 个网络上都有这个哈希的交易：{networks}。同一个哈希确实可能出现在多个网络上（没有链 ID 的交易被重放、无密钥部署）：请选择要解释哪一个。',
	TxLookupFailed: '没能在 {network} 上读到交易 {hash}：{why}',
	TxNotRequestDeposit:
		'这是链从 L1 发来的存款（类型 {kind}）：在这条链上没有人签它，所以没有请求可解释。只显示它的回执。',
	TxNotRequestSystem:
		'这是链自己产生的交易（类型 {kind}）：没有人签它，所以没有请求可解释。只显示它的回执。',
	TxNotRequestTempo:
		'这是一笔 Tempo 交易（类型 0x76：一批调用，有自己的手续费规则），Elume 暂时还不能还原它：只显示它的回执。',
	TxNotRequestUnknown: '这是一笔类型为 {kind} 的交易，Elume 不还原这种类型：只显示它的回执。',
	TxNotRebuilt: '{rpc} 返回的这笔交易无法还原成请求：{why}',
	MinedSucceeded: '成功：在区块 {block} 中，是 {count} 笔交易里的第 {position} 笔，时间 {time}。',
	MinedFailed:
		'失败（回滚）：在区块 {block} 中，是 {count} 笔交易里的第 {position} 笔，时间 {time}。回滚的交易除了发送方的 nonce 和余额（手续费）之外什么都不改变。',
	MinedReceiptUnread:
		'在区块 {block} 中，是 {count} 笔交易里的第 {position} 笔，时间 {time}；没能读到它的回执，所以不知道它是否成功：{why}',
	MinedPending:
		'按 {rpc} 的回答，它还没有进入区块（该节点最新的区块是 {head}）。按现在发送来解释。',
	MinedFee: '已付手续费：{fee}（{gas} gas，每 gas {price}）。',
	MinedFeeL1: '已付手续费：{fee}（{gas} gas，每 gas {price}，另加 L1 数据费 {l1}）。',
	MinedConfirmations: '它之后已有 {n} 个区块（截至区块 {head}）。',
	MinedFrom: '交易和回执都按 {rpc} 的回答。',
	MinedSenderIsCoinbase: '按区块头，发送方 {sender} 也是这个区块的手续费接收方（coinbase）。',
	MinedPre155:
		'签名时没有写链 ID（EIP-155 之前）：凡是接受它的网络上它都有效；这里是找到它的那个网络。',
	MinedRebuilt:
		'下面的请求是按 {rpc} 返回的交易 {hash} 还原的：发送方、接收方、金额、数据、gas 上限和 nonce，以及它有的访问列表、blob 哈希和授权。',
	MinedArbitrumGas:
		'还原出的 gas 上限是这笔交易的 {limit} 减去回执所说用于 L1 数据的 {l1} gas：也就是执行实际拿到的部分。',
	MinedBundle:
		'这笔交易打包了 {n} 个用户操作（ERC-4337 handleOps）：下面解释的是 bundler 的调用。要解释其中一个操作，需要它自己的请求；暂时还不支持按哈希查用户操作。',
	MinedFeeNotIncluded: '重新运行的余额变化不含手续费：已付的手续费以回执为准。',
	MinedFeeNotIncludedBlob:
		'重新运行的余额变化不含 gas 手续费（已付的手续费以回执为准），但包含运行时收取的 blob 费用。',
	MinedLaterNotChecked: '它留下的状态来自上链前一刻的重新运行；现在是否仍然有效，这里没有核对。',
	MomentBeforeApplied:
		'在这笔交易之前的状态上重新运行：区块 {parent} 之后的状态，加上区块 {block} 中排在它前面的 {n} 笔交易造成的变化（取自 {rpc} 对该区块的追踪）。',
	MomentBeforeFirst:
		'在这笔交易之前的状态上重新运行，它是区块 {block} 的第一笔：区块 {parent} 之后的状态，前面没有需要计入的交易。',
	MomentBeforeNotApplied:
		'按区块 {block} 开头的状态重新运行，不是这笔交易之前的状态：区块中排在它前面的 {n} 笔交易所做的变化没有计入（{why}）。',
	MomentBeforeUnread: '没能读到这笔交易之前的状态：{why}',
	MomentNow: '在最新状态（区块 {block}）上，按现在再发送同样的调用重新运行。',
	NowPreface:
		'这笔交易已经上链（区块 {block}；链上结果：{status}）。它的 nonce {nonce} 已被使用，原样不能再发送；本次运行忽略 nonce，只运行其中的调用。一次成功的调用重复时可能失败：订单已成交、签名或 nonce 已用过、期限或区块时间已过。',
	NowPrefaceNext:
		'这笔交易已经上链（区块 {block}；链上结果：{status}）。它的 nonce {nonce} 已被使用（发送方下一个 nonce 是 {next}），原样不能再发送；本次运行忽略 nonce，只运行其中的调用。一次成功的调用重复时可能失败：订单已成交、签名或 nonce 已用过、期限或区块时间已过。',
	NowAuthorizations:
		'它的 {n} 个授权签的 nonce 现在已被使用：协议会跳过这样的授权，所以本次运行不会像原交易那样应用它们。',
	MinedOriginal: '原交易在链上{status}（回执）。',
	RerunAgrees: '重新运行{status}，与这笔交易在链上的结果一致（回执）。',
	RerunNotReproduced:
		'链上结果是{chain}；这里重新运行{run}：重新运行没有复现这笔交易，所以它的变化不作为实际发生的情况显示。',
	RerunGasSame: 'Gas {gas}，与回执相同。',
	RerunGasDiffers:
		'Gas 不同：这里是 {run}，链上是 {chain}。这里的状态或规则与链上并不完全一致，所以重新运行不精确。',
	RerunGasNotCompared: '没有与回执比较 gas：{why}。',
	NetworkByIdListed: '链 {id}',
	ListNoEntriesForChain: '已加载，但没有链 {chain} 的条目：在这条链上它什么也没核对',
	DelegateScopeVenus:
		'在 Venus 中，被批准的代理人可以替该账户借款，债务记在该账户上，借出的资金付给代理人（borrowBehalf）；也可以赎回该账户存入的资产，赎回所得付给代理人（redeemBehalf、redeemUnderlyingBehalf）：它能拿走抵押品，把债务留给该账户（Venus 的市场合约代码会检查 comptroller.approvedDelegates）。',
	GapRpcFailed: '{method}：{why}'
} satisfies Templates;

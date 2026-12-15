/**
 * 核心消息（rows）：每个 id 的中文模板。并入 `ZH`（`../zh.ts`），其 `satisfies Templates` 保证每个 id
 * 都有中文。本文件只由简体中文的作者编辑（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_ROWS = {
	ElumeTokenList: 'Elume 的代币清单（{issuer}）',
	TemplateUnlimitedInEffect: '实际上不限额（{amount}）',
	TemplateUsesOwn: '金额按代币自己给出的为准',
	TemplateUsesListed: '金额按清单给出的为准（代币自己的小数位未知）',
	TemplateSymbolDiffers:
		'{per} 给出的代币符号是 {listed}；代币自己的 symbol() 回答 {own}。两者并存；{uses}。',
	TemplateDecimalsDiffers:
		'{per} 给出的代币小数位是 {listed}；代币自己的 decimals() 回答 {own}。两者并存；{uses}。',
	UnixTimeRaw: 'Unix 时间 {n}',
	TemplateSend: '发送 {amount} 给 {to}',
	TemplateSendFrom: '从 {from} 发送 {amount} 给 {to}',
	TemplateAllow: '允许 {spender} 花费 {amount}',
	TemplateRaise: '把 {spender} 的授权额度提高 {amount}',
	TemplateLower: '把 {spender} 的授权额度降低 {amount}',
	TemplatePermit:
		'提交 {owner} 的 permit，允许 {spender} 花费 {amount}；{deadline|TimeNeverLargest:随时都可以提交（截止时间：{deadline}）|other:截至 {deadline}（含）都可以提交}',
	TemplateSentence: '按 {per}：{action}',
	TokenTemplateSays:
		'{sentence}。清单给出代币，ERC-20 标准给出函数的含义。这笔调用实际做什么，由代币的代码决定。',
	TokenTemplateSaysDiffers:
		'{sentence}。清单给出代币，ERC-20 标准给出函数的含义。这笔调用实际做什么，由代币的代码决定；{disagreements}',
	CreatorDiffersCalled:
		'Sourcify 认定 {deployer} 是部署者（创建交易的发送方）；Blockscout 认定 {creator} 是创建者（执行创建的地址，即这笔交易调用的合约）',
	CreatorDiffersInside:
		'Sourcify 认定 {deployer} 是部署者（创建交易的发送方）；Blockscout 认定 {creator} 是创建者（在这笔交易内部执行创建的地址）',
	ProfileOfDeployer: '部署者 {address}：{says}',
	DecodedWithRouterSignature:
		'用 Uniswap 公开的 {signature} 解码：这里的代码就是 Elume 为这个地址存档的 Universal Router {version} 代码',
	NoCandidateSignatureFits: '数据库里这个选择器的签名没有一个能读懂这些字节，所以参数无法显示。',
	SeveralSignaturesFit:
		'{signatures} 都能解码这段 calldata，结果各不相同。合约用的是哪一个并不知道；这里显示第一个。',
	DecodedWithDatabaseSignature:
		'用 4byte.sourcify.dev 的签名解码，那里没有参数名。一个 4 字节选择器可能对应别的签名，把同样的字节读成别的意思。',
	BytesAfterArguments:
		'参数之后还跟着 {n} 字节：它们不改变任何已解码的参数，但被调用的合约可以读到（界面常在这里附上推荐码或 ERC-2771 发送方）',
	RouterCommandsV2:
		'按 Uniswap 的命令表读取，因为经验证的源码把这个合约命名为 UniversalRouter；它的 ABI 显示为 v2 或更新的路由器。它的代码是否像 Uniswap 那样处理命令，这里没有检查。',
	RouterCommandsUnknownVersion:
		'按 Uniswap 的命令表读取，因为经验证的源码把这个合约命名为 UniversalRouter；路由器版本没有确定，所以只读取各版本共有的命令。它的代码是否像 Uniswap 那样处理命令，这里没有检查。',
	ForwardingRestsOnSignature:
		'{schema}。这建立在合约确实按它的签名行事之上：实际运行什么，由它的代码决定。',
	ForwardedDelegatecall:
		'第 {n} 个调用以 delegatecall 调用 {target}：那段代码带着这个合约的存储和资金运行，所以它能做这个合约能做的任何事。',
	ForwardedDelegatecallItself:
		'第 {n} 个调用以 delegatecall 调用合约自身：那段代码带着这个合约的存储和资金运行，所以它能做这个合约能做的任何事。',
	V4ActionsByNameOnly: '{number}. {name}：这些动作的参数这里没有解码。',
	RouterCommandByte: '命令 {byte}',
	SchemaMulticall: 'multicall：每一项都是对合约自身的调用',
	SchemaMulticallDeadline: '带截止时间的 multicall：每一项都是对合约自身的调用',
	SchemaMulticallBlockHash: '带区块哈希检查的 multicall：每一项都是对合约自身的调用',
	SchemaAggregate: 'Multicall aggregate：每一项都是对其目标的调用',
	SchemaTryAggregate: 'Multicall tryAggregate：每一项都是对其目标的调用',
	SchemaAggregate3: 'Multicall3 aggregate3：每一项都是对其目标的调用',
	SchemaAggregate3Value: 'Multicall3 aggregate3Value：每一项都是对其目标的调用，带金额',
	SchemaExecute: '智能账户 execute：对目标的一次调用，带金额',
	SchemaExecuteBatch: '智能账户 executeBatch：每个目标一次调用',
	SchemaExecuteBatchValue: '智能账户 executeBatch：每个目标一次调用，带金额',
	SchemaExecuteBatchItems: '智能账户 executeBatch：每一项一次调用，带金额',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute：按执行模式进行的调用',
	SchemaSafeModule: 'Safe 模块执行：Safe 凭模块的权限发起一次调用',
	SchemaMultiSend: 'Safe MultiSend：打包的调用，一个接一个执行',
	SchemaSafeExec: 'Safe execTransaction：所有者的签名验证通过后，由 Safe 发起一次调用',
	RequestText: '{text}',
	MessageMentions:
		'文本里提到了{what}。消息签名本身不会转移任何东西；验证方拿它做什么，从请求里无法得知。',
	MentionsAddress: '地址',
	MentionsAmount: '金额',
	MentionsWording: '转账或授权的字眼',
	SiweFieldsRead:
		'这条消息符合登录格式；它的字段按 EIP-4361 规定的顺序在下面读出。它写明的域名没有和请求签名的网站核对过（只有钱包能看到那个网站）。',
	SiweFieldsNotRead:
		'第一行符合登录格式，但后面的行不是 EIP-4361 规定的顺序（第 2 行是账户，第 3 行空行，第 4 行是 “URI: ”；或者在一行声明和一个空行之后，在第 6 行），所以没有读取它的字段。它写明的域名没有和请求签名的网站核对过。',
	SiweDomainIsClaim:
		'消息声称是 {domain} 在请求这个签名。钱包会把它和实际请求签名的网站核对（EIP-4361）；Elume 看不到那个网站，所以这个域名只是消息自己的说法。',
	AppDataNoDocumentZero: '无：没有哪份文档的哈希为零',
	AppDataZeroIsEmpty:
		'没有文档可读：按 CoW 服务自己的约定，全零的 appData 被当作空文档（这不是这笔订单的签名本身能表明的）。',
	AppDataNotAtApi:
		'CoW 的 API 里没有这份文档。订单的 app data 通常在签名之后随订单一起送到 API；请求签名的页面持有它。可以把它粘贴到上面（app data 一栏），只要它的哈希等于签名中的 appData 就会被采用。',
	AppDataNoneAvailable:
		'没有能哈希到签名中 appData 的文档。可以把它粘贴到上面（app data 一栏），只要它的哈希等于签名中的 appData 就会被采用。',
	AppDataHooksUndetermined:
		'{why}在读到哈希等于签名中 appData 的文档之前，hooks（结算前后运行的调用）和合作方费用都是未确定的：不等于没有。',
	AmountLargest: '不限额（uint{bits} 的最大值）',
	AmountUnlimitedInEffect: '{n}：实际上不限额（2^128 原始单位或更多）',
	AmountRawUnread: '{n}（原始单位；这里没有读取代币的小数位）',
	AmountInTokenUnits: '{amount}（{raw} 原始单位；小数位 {decimals}，按代币合约的回答）',
	TokenPerList: '{symbol}，{decimals} 位小数：在读取代币之前，按 Elume 的代币清单（{issuer}）',
	TokenSymbolDiffersFromList:
		'{address} 回答的符号是 {own}；Elume 的代币清单（{issuer}）在这条链上给这个地址的符号是 {symbol}。',
	AcceptsLessThanReturned:
		'如果按收到代币的单位计，这笔调用的 {name} 最少只接受 {least}；这次运行返回了 {returned}。',
	GrantNotNamed: '未写明',
	GrantFromTheStart: '从一开始（validAfter 为 0）',
	GrantBytes: '{n} 字节',
	GrantTheSigner: '签名者',
	GrantYes: '是',
	GrantNoRevoked: '否：撤销',
	GrantTrue: '是',
	GrantFalse: '否',
	GrantExpiryZero: '永不：expiry 为 0 表示没有期限',
	GrantExpirationZero: '在设置它的那个区块结束时（expiration 为 0）',
	GrantAddressTheSigner: '{address}（签名者）',
	GrantUniswapXReactor: '{address}（UniswapX 的 {reactor}）',
	GrantOfToken: '代币 {token} 的 {amount}',
	GrantGivesAtFirstDecay: '{n}，随后沿衰减曲线并随基础费变化，不超过最大值',
	GrantGivesAtFirstRising: '{n}，随拍卖进行升到最大值',
	GrantOutput: '至少 {amount} 的代币 {token}，给 {to}',
	GrantOutputStarting: '至少 {amount} 的代币 {token}，给 {to}（起始为 {start}）',
	GrantAuction: '从 {from} 到 {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}，独占；独占结束时间：{until}|other:{filler}，独占至 {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}，独占结束时间：{until}；其他人要成交，必须让每项输出多付 {bps} 个基点|other:{filler}，至 {until}；在此之前，其他人要成交，必须让每项输出多付 {bps} 个基点}',
	GrantCosigner:
		'{cosigner}：订单成交时，由它决定拍卖何时进行、谁可以优先成交，并且可以改善金额；这些都不在这里的签名之内',
	GrantGasAdjustment: '金额随基础费变化，起点为 {wei} wei，在上面的范围之内',
	GrantValidationContract: '{address}，每次成交前都会被询问：它可以拒绝某次成交，但不能转移代币',
	GrantSignedTransfer: '代币 {token} 的最多 {amount}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} 字节，函数选择器 {selector}',
	SafeDataShort: '{n} 字节（比选择器还短）',
	SafeOperationInvalid: '{n}：不是有效的操作（0 是 CALL，1 是 DELEGATECALL）',
	WhoeverExecutesIt: '执行它的人',
	RefundAtLeastEth:
		'至少 baseGas × gas 价格 = {wei} wei（如果执行者按这个 gas 价格支付；以执行者的价格为上限），再加上执行所用 gas × gas 价格，以 ETH 支付',
	RefundAtLeastToken:
		'至少 baseGas × gas 价格 = 代币 {token} 的 {n} 原始单位，再加上执行所用 gas × gas 价格（不受执行者 gas 价格的限制）',
	SafeRefundPaidTo: '由 Safe 支付给{receiver}：{refund}',
	SafePaysRefund: '执行它会从 Safe 的资金中付给{receiver}{refund}；即使调用失败也照付。',
	SafePaysRefundNamed:
		'执行它会从 Safe 的资金中付给{receiver}{refund}；即使调用失败也照付。收款方写在交易里，所以不管谁执行，这笔钱都付到那里。',
	PaymentsToOthers: '{n} 项对价付给 {to}，而不是挂单方（手续费和版税就是这样；挪用也是这样）。',
	RecipientOfItems: '{address}（{n} 项）',
	AllowanceEmptyReturn: '未确定：{token} 没有回答授权额度（返回为空）',
	BatchCall: '{op} 到 {to}',
	BatchCallWithValue: '{op} 到 {to}，{amount}（{wei} wei）',
	BatchCallNoData: '{call}，无数据',
	BatchCallData: '{call}，{n} 字节数据（选择器 {selector}）',
	BatchCallDelegate:
		'{call}，{n} 字节数据（选择器 {selector}）：{to} 的代码以 Safe 自身的身份运行（DELEGATECALL），完全控制它的存储和资产；这个选择器在代币 ABI 里的含义不适用',
	BatchCallDataSays: '{call}，{n} 字节数据（选择器 {selector}）：{effects}',
	SeaportFullOpen: '只能整单成交，任何人都可以成交',
	SeaportPartialOpen: '可以部分成交，任何人都可以成交',
	SeaportFullRestrictedOfferer:
		'只能整单成交，受限：由挂单方成交，或经 zone 批准（zone 可以批准任何人）',
	SeaportPartialRestrictedOfferer:
		'可以部分成交，受限：由挂单方成交，或经 zone 批准（zone 可以批准任何人）',
	SeaportFullRestrictedZone:
		'只能整单成交，受限：由 zone 自己成交，或经它批准，挂单方的成交也包括在内（zone 可以批准任何人）',
	SeaportPartialRestrictedZone:
		'可以部分成交，受限：由 zone 自己成交，或经它批准，挂单方的成交也包括在内（zone 可以批准任何人）',
	SeaportContractOrder: '合约订单',
	SeaportUnknownOrderType: '未知',
	SeaportNoConduit: '无：由 Seaport 自己转移这些物品',
	SeaportThroughConduit: '{key}：物品经由这个 conduit 转移',
	SeaportItemNative: '原生币（以太坊上为 ETH）',
	SeaportItemCriteria: '{standard}，任何符合 criteria 根的 id',
	SeaportItemUnknown: '未知的物品类型',
	SeaportWei: '{n} wei（{eth}）',
	SeaportAmountMoving: '开始时 {start}，到结束时变为 {end}',
	SeaportItem: '{kind}，代币 {token}，数量 {amount}',
	SeaportItemId: '{kind}，代币 {token}，id 或 criteria {id}，数量 {amount}',
	SeaportItemTo: '{kind}，代币 {token}，数量 {amount}，给 {to}',
	SeaportItemIdTo: '{kind}，代币 {token}，id 或 criteria {id}，数量 {amount}，给 {to}',
	CowSell: '卖出',
	CowBuy: '买入',
	GrantQuoted: '{text}',
	CowProceedsOwner: '订单的所有者（receiver 为 0）',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{asset} 的 {amount}',
	OneInchProceedsMaker: '挂单方（receiver 为 0）',
	OneInchNeverExpires: '永不（expiration 为 0）',
	OneInchAnyoneFills: '任何人',
	OneInchOnlySuffix: '只有以 {suffix} 结尾的地址',
	GrantList: '{items}',
	OneInchNoPartialFills: '不允许部分成交',
	OneInchMultipleFills: '允许多次成交',
	OneInchPreInteraction: '成交前调用',
	OneInchPostInteraction: '成交后调用',
	OneInchEpochManager: 'epoch 管理器检查',
	OneInchHasExtension: '带扩展',
	OneInchUsesPermit2: '使用 Permit2',
	OneInchUnwrapsWeth: '解包 WETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label}：{value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label}：{value}',
	EthStaysInAccount: '留在账户里：另一个地址发给它的 1 ETH 在调用之后仍然在（探测所得）',
	EthRefusedByAccount: '被拒收：账户运行委托合约的代码之后，向它普通转账 1 ETH 会失败（探测所得）',
	EthForwardedGone:
		'账户运行 {delegate} 的代码之后，另一个地址发给它的 1 ETH 留不住：它从账户里消失了。清扫合约就是这样做的；谁控制它的去向，谁就拿到账户收到的东西（探测所得）。',
	EthForwardedTo:
		'账户运行 {delegate} 的代码之后，另一个地址发给它的 1 ETH 留不住：它转到了 {to}。清扫合约就是这样做的；谁控制它的去向，谁就拿到账户收到的东西（探测所得）。',
	AddressGainedWei: '{address}（+{wei} wei）',
	AnotherAddress: '另一个地址',
	TokensLeaveAccount:
		'假设账户持有一些 USDC、USDT 和 WETH，账户运行 {delegate} 的代码之后，{callers}调用它时 {symbols} 被转走了：不需要它的私钥，它持有的东西就能被拿走（探测所得）。',
	ControllerNamedByCode:
		'{delegate} 的代码中写明的 {controller}，在没有账户签名的情况下，通过 {through} 让账户转出了 ETH：账户一旦运行 {delegate} 的代码，谁控制那个地址，谁就控制账户持有的东西（探测所得）。',
	ControllerIsOwner:
		'账户认定为所有者的 {controller}，在没有账户签名的情况下，通过 {through} 让账户转出了 ETH：账户一旦运行 {delegate} 的代码，谁控制那个地址，谁就控制账户持有的东西（探测所得）。',
	OrdersRefused:
		'拒绝：一个不是这个账户的地址通过 {tried} 要它转 1 wei，账户没有照做（探测所得；其他函数和调用方没有试过）',
	OrdersRefusedNamed:
		'拒绝：一个不是这个账户的地址通过 {tried} 要它转 1 wei，账户没有照做；对委托合约代码中写明的 {n} 个地址也是如此（探测所得；其他函数和调用方没有试过）',
	AnyoneMakesSend:
		'一个不是这个账户的地址，没有私钥也没有签名，就通过 {through} 让它转出了 ETH：一旦授权给 {delegate}，它的资产任何人都能拿走（探测所得）。',
	BatchChangesSafe:
		'批量中有调用指向 Safe 自己的 {n} 个函数（{names}）：会改变谁控制这个 Safe，或者什么可以代表它行事。'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * 核心消息（signature）：每个 id 的中文模板。并入 `ZH`（`../zh.ts`），其 `satisfies Templates` 保证每个 id
 * 都有中文。本文件只由简体中文的作者编辑（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: '它不是有效的 JSON。',
	SigWhoSignsIt:
		'请求没有写明签名者，所以签名者是不是这些代币或这笔订单的主人、收益是否归签名者，这里无法确定。',
	SigNoPracticalDeadline: '在它的 nonce 被用掉之前，这个签名随时都可以提交。',
	SigWhichTokenThisIs: '这里没有读取它的名称、符号和小数位；金额以原始单位表示。',
	SigWhetherTheNonceIsCurrent:
		'只有当所有者在这个代币上的 nonce 等于签名中的 nonce 时，签名才能使用；这里没有读取。',
	SigWhoTheSpenderIs: '被授权方是已知合约还是某人的账户，这里没有核对。',
	SigNoPracticalDeadline2: '这份授权在被使用或被取消之前，随时都可以提交。',
	SigWhetherTheTokenHonoursThis: '验证地址上的合约是否按规范实现了 EIP-3009，由它的代码决定。',
	SigDataMayBeAHash:
		'内层消息是 32 字节：它可能是任何东西的哈希（一笔交易、另一条消息），请求里看不出来。',
	SigWhatTheInnerMessageIs: '它的字节显示在上面；其含义由请求方决定，这里不做解释。',
	SigNoDeadline: '有效期为 0：在它的 nonce 被用掉之前，这个签名随时都可以提交。',
	SigWhichTokenThisIs2: '这里没有读取它的名称和符号。',
	SigWhetherTheNonceIsCurrent2: '这里没有读取持有者在这个代币上的 nonce。',
	SigWhetherPermit2MayMoveTheseTokens:
		'只有签名者在某个代币上授权了 Permit2（一笔 ERC-20 授权额度），Permit2 才能转走它；这里没有读取。',
	SigWhetherTheNoncesAreCurrent:
		'每个签名的 nonce 都必须等于 Permit2 对这个所有者、代币和被授权方的当前 nonce；这里没有读取。',
	SigWhichTokensTheseAre: '这里没有读取名称、符号和小数位；金额以原始单位表示。',
	SigWhetherPermit2MayMoveTheseTokens2:
		'只有签名者在某个代币上授权了 Permit2，Permit2 才能转走它；这里没有读取。',
	SigWhetherTheNonceIsUnused:
		'Permit2 的 nonce 只能用一次，顺序不限；这个是否已用过，这里没有读取。',
	SigNothingGuaranteedInReturn: '给签名者的每项输出最低都是 0：成交时可能什么也不付给签名者。',
	SigWhetherPermit2MayMoveTheseTokens3:
		'只有交换方在某个代币上授权了 Permit2，Permit2 才能转走它；这里没有读取。',
	SigWhoOwnsTheSafe: '签名者是不是所有者、这个 Safe 的门槛是多少，这里没有读取。',
	SigWhetherTheNonceIsCurrent3: '这里没有读取 Safe 当前的 nonce；未来的 nonce 以后仍可使用。',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'用 DELEGATECALL 运行的代码就是以 Safe 本身的身份行事。模拟只在一个区块的状态上运行它一次；这段代码在其他状态下、或之后通过它改动的东西会做什么，无法知道。',
	SigNothingComesBackToTheOfferer:
		'没有任何对价项付给挂单方：成交的人拿走所给的物品，任何付款都给了别人。',
	SigWhatTheItemsAreWorth: '这里不知道价格：请比较订单给出的东西和返还给挂单方的东西。',
	SigWhichTokenIdsACriteriaItemCovers:
		'条件项匹配 Merkle 根下的任意 id（根为 0 时匹配任意 id）；具体是哪些 id，这里无法确定。',
	SigWhetherTheCounterIsCurrent: '这里没有读取挂单方在 Seaport 的计数器；提高它会取消这笔订单。',
	SigWhetherTheItemsCanMove: 'Seaport（或 conduit）需要挂单方对每个所给代币的授权；这里没有读取。',
	SigWhatTheAppDataSays:
		'App data 是一份链下文档的哈希；它可以带有在结算前后运行的钩子和合作方费用。它的内容只从哈希（在这里计算）等于签名中那个的文档里读取（见 app data 部分）。',
	SigWhetherTheTokensCanMove:
		'结算需要所有者对卖出代币的授权（给 CoW Protocol 的 vault relayer）；这里没有读取。',
	SigTheOrderNeverExpires: '它的 maker traits 没有设置有效期。',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'这笔订单带有扩展或交互调用（记录在它的 salt 里）；它们做什么，这里不做解释。',
	SigWhetherTheTokensCanMove2: '路由合约需要挂单方对 maker 资产的授权；这里没有读取。',
	UnlimitedPermit2Allowance: '{spender} 可以转走签名者持有的全部 {token} 代币，直到额度到期。',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:代币 {token} 的额度不会过期，到期时间：{until}。|other:代币 {token} 的额度有效到 {until}。}',
	SpenderCouldTakeAllOwners: '{spender} 现在和以后都可以转走所有者的全部代币。',
	SpenderCouldTakeAllHolders: '{spender} 现在和以后都可以转走持有者的全部代币。',
	DelegatecallRunsAsSafe: '{to} 上的代码会以 Safe 本身的身份运行，完全掌控它的存储和资产。',
	DelegatecallReadsAsTokenCall:
		'数据是 {name}，看起来像普通的代币调用，但用 DELEGATECALL 时运行的是 {to} 自己的代码，以 Safe 的身份：不管那段代码拿 {name} 这个名字做什么，它都可以改写 Safe 的存储（所有者、实现合约）或转走它的资产。',
	ChangesTheSafeItself:
		'这笔交易调用 Safe 自己的 {name}：它会改变谁控制 Safe，或什么可以代表它行事。',
	OneOwnerAlone: '这个调用把 Safe 的门槛设为 1：此后任何一个所有者都可以单独从 Safe 执行任何操作。',
	OneOwnerAloneAdded:
		'这个调用把 Safe 的门槛设为 1：此后任何一个所有者，包括它添加的那个（{added}），都可以单独从 Safe 执行任何操作。',
	TokenSymbolDecimals: '{symbol}，{decimals} 位小数',
	TokenSymbolNoDecimals: '{symbol}（没有报告小数位）',
	TokenNoSymbolDecimals: '没有报告符号，{decimals} 位小数',
	TokenAnswersNeither: 'symbol() 和 decimals() 都没有回答：可能不是代币',
	AddressNamed: '{address}（{name}）',
	FormatIs: '{format}',
	AmountUnlimited: '无上限',
	RawUnitsParen: '{n}（原始单位）',
	AmountAtBlock: '区块 {block} 时为 {amount}',
	SignedIsWholeBalance: '签名的金额等于付款方在区块 {block} 时这个代币的全部余额',
	BalanceUndetermined: '无法确定：这个代币没有回答 balanceOf',
	AuthorizationStateUnused:
		'在区块 {block} 时未使用：authorizationState 为 false，所以代币会接受它一次',
	AuthorizationStateUsed:
		'在区块 {block} 时 authorizationState 为 true：这个 nonce 已被使用或取消，代币不再接受这个签名。',
	AuthorizationStateUnanswered:
		'合约没有回答 authorizationState(authorizer, nonce)：这份授权是否已用过无法确定，合约也可能没有实现 EIP-3009。',
	TokenNonceCurrent: '当前：{nonce}，正是代币期待的下一个',
	TokenNonceUsed: '代币期待的 nonce 是 {nonce}；这个签名的 nonce {signed} 已经用过，不能再提交。',
	TokenNonceLater:
		'代币期待的 nonce 是 {nonce}；这个签名（nonce {signed}）要等更早的都用掉之后才能使用。',
	TokenNonceUnanswered: '合约没有回答 nonces(owner)：它可能没有实现这种 permit。',
	DomainMatches:
		'与合约自己的 {getter} 一致：请求签的域就是这个合约检查的域（是否绑定某条链，由上面写明的域本身决定）',
	DomainDiffers:
		'合约的 {getter} 是 {theirs}，而不是由请求算出的 {computed}：对这笔请求的签名在那里验证不通过（名称、版本、链或合约不同）。',
	DomainUnanswered: '合约没有回答 {getter}。',
	Permit2NotApproved:
		'签名者没有在 {token} 上授权 Permit2：在为这个代币授权 Permit2 的交易发出之前，这个签名转不走它。',
	NonceCurrent: '当前：{nonce}',
	NonceUnused: '未使用',
	Permit2NonceUsed:
		'{who}对这个代币和被授权方期待的 nonce 是 {nonce}；签名中的 nonce {signed} 不能再使用。',
	Permit2NonceLater: '{who}期待的 nonce 是 {nonce}；签名中的 nonce {signed} 还不能使用。',
	Permit2NonceMarkedUsed: '{who}已把这个签名的 nonce 标为已用：它不能再使用。',
	SignerNotSafeOwner: '{signer} 不在 Safe 的所有者之中：Safe 不计这个签名。',
	NoGetOwners: '验证合约没有回答 getOwners()。',
	SafeThresholdNeeded: '需要 {n} 个签名',
	SafeNonceCurrent: '当前：{nonce}，即下一笔要执行的交易',
	SafeNonceAlreadyUsed:
		'Safe 的 nonce 是 {nonce}：nonce 为 {signed} 的交易已经执行过，这一笔不能再执行。',
	SafeNonceLater:
		'Safe 的 nonce 是 {nonce}：这笔交易（nonce {signed}）要等前面的执行之后才能执行。',
	NftNotOfferers:
		'{collection} #{id} 属于 {owner}，不是挂单方：在它属于别人期间，这笔订单无法成交。',
	OperatorMayMoveItems: '{operator} 可以转走挂单方在这个系列里的物品',
	OperatorNotApproved:
		'挂单方没有在 {collection} 上授权 {operator}：在授权之前，所给的物品无法转移，所以这笔订单目前无法成交。',
	OperatorUnanswered: '{collection} 没有回答 isApprovedForAll：物品能否转移无法知道。',
	SeaportCancelled: '挂单方的计数器是 {counter}，不是签名中的 {signed}：Seaport 不再接受这笔订单。',
	NoGetCounter: '验证合约没有回答 getCounter()。',
	PartyNoCode: '{address}：在区块 {block} 时没有代码',
	PartyNoCodeSigner: '{address}：在区块 {block} 时没有代码（签名者）',
	PartyDelegated: '{address}：已委托（EIP-7702）给 {delegate} 的账户',
	PartyContract: '{address}：合约（{bytes} 字节代码）',
	CodeIsPublishedHere:
		'{name}：它的代码就是公开发布的 {kind} 部署（{address}）的代码，而且就是那个地址',
	CodeIsPublishedElsewhere:
		'{name}：它的代码就是公开发布的 {kind} 部署（{address}）的代码，在这里又部署了一次',
	DeadlineInDays: '距区块 {block} 的时间（{time}，链上读取）约 {days} 天',
	DeadlineUnderADay: '距区块 {block} 的时间（{time}，链上读取）不到一天',
	WhatIsSignedUndetermined:
		'无法确定：导出数据没有说明是哪条链上的哪个 Safe（没有给出 {fields}），而所有者签的摘要是按这两者计算的。',
	FieldsNotSigned:
		'{fields} 没有任何类型声明（共 {n} 个字段），所以不属于被签名的内容，尽管页面可能会显示。',
	FormatNotRecognized:
		'这个签名允许做什么，由 {contract} 上的代码决定：消息的字段已显示在上面，但这里不解释它们的含义。',
	FormatNotRecognizedNoContract:
		'这个签名允许做什么，由检查它的合约的代码决定：消息的字段已显示在上面，但这里不解释它们的含义。',
	DomainNoChainId: '域里没有 chainId，所以同一个签名在验证合约接受这个域的每条链上都有效。',
	DomainChainNotSigned:
		'域里写了一条链，但它的类型不包含 chainId，所以没有被签名：同一个签名在验证合约接受这个域的每条链上都有效。',
	OrderBuysPaidElsewhere: '订单买到的东西付给 {receiver}，而不是签名者。',
	OrderReceivesPaidElsewhere: '订单收到的东西付给 {receiver}，而不是签名者。',
	LibraryMultiSendCallOnly:
		'目标的代码是 {name}（它的哈希与 safe-deployments 公布的一致）：Safe 发布的、供 DELEGATECALL 调用的库，它依次以 Safe 的身份运行批次中的每个调用，只要其中有一个是 DELEGATECALL 就拒绝整个批次。它以 Safe 的身份运行，所以它做的事就是 Safe 自己做的。',
	LibraryMultiSend:
		'目标的代码是 {name}（它的哈希与 safe-deployments 公布的一致）：Safe 发布的、供 DELEGATECALL 调用的库，它依次以 Safe 的身份运行批次中的每个调用。它以 Safe 的身份运行，所以它做的事就是 Safe 自己做的。',
	LibrarySignMessageLib:
		'目标的代码是 {name}（它的哈希与 safe-deployments 公布的一致）：Safe 发布的、供 DELEGATECALL 调用的库，它在 Safe 的存储里把一条消息标为 Safe 已签（用于 EIP-1271 检查）。它以 Safe 的身份运行，所以它做的事就是 Safe 自己做的。',
	LibraryCreateCall:
		'目标的代码是 {name}（它的哈希与 safe-deployments 公布的一致）：Safe 发布的、供 DELEGATECALL 调用的库，它以 Safe 作为部署者部署一个合约。它以 Safe 的身份运行，所以它做的事就是 Safe 自己做的。',
	LibrarySafeMigration:
		'目标的代码是 {name}（它的哈希与 safe-deployments 公布的一致）：Safe 发布的、供 DELEGATECALL 调用的库，它把 Safe 切换到另一个公开发布的 Safe 单例合约，并可能设置它的 fallback handler。它以 Safe 的身份运行，所以它做的事就是 Safe 自己做的。',
	LibrarySafeToL2Migration:
		'目标的代码是 {name}（它的哈希与 safe-deployments 公布的一致）：Safe 发布的、供 DELEGATECALL 调用的库，它把 Safe 切换到它单例合约的 L2 版本。它以 Safe 的身份运行，所以它做的事就是 Safe 自己做的。',
	LibraryWithBatch:
		'{library}这个批次包含 {n} 个调用，没有一个是 DELEGATECALL；模拟会显示它们做什么。',
	UnlimitedPermit2Expired:
		'这个签名授予了代币 {token} 无上限的额度，但这份额度已在 {at} 到期，早于读取的区块：任何人都不能再用它转走任何东西。',
	GrantHolds: '{meaning}前提是：{rests}。',
	GrantMeansPermit:
		'任何持有这份签名的人都可以把它提交给代币合约。提交后，{spender} 对 {owner} 的代币的授权额度会被设为{unlimited|true:无上限|false: {amount} 个原始单位}（取代现有的授权额度），此后它可以随时转走不超过这个额度的代币：授权额度本身不会过期，截止时间只限制这份签名何时还能提交。',
	GrantMeansTransferAuth:
		'{receive|true:只有 {to}（收款方，作为 receiveWithAuthorization 的调用者）|false:任何持有它的人}可以把这份签名提交给代币合约，代币合约随即把{unlimited|true:无上限的数额|false: {amount} 个原始单位}的代币从 {from} 转给 {to}，只能一次：之后这个 nonce 就用掉了。只能在“生效时间”之后、“失效时间”之前提交。',
	GrantMeansSafeMessage:
		'当 {safe} 上这个 Safe 签名的所有者人数达到它的门槛时，这个 Safe 就会对内层消息的 ERC-1271 isValidSignature 回答“已由 Safe 签名”：任何接受这个 Safe 对该消息签名的合约，随后都会据此行事。内层消息本身没有说明它的含义。',
	GrantMeansAuthority:
		'任何持有这份签名的人都可以把它提交给 {at}（{function}），之后 {who} 就可以在那里代表{signer|true:签名者|false: {owner} }行事：{scope}',
	GrantMeansAuthorityRevoked:
		'任何持有这份签名的人都可以把它提交给 {at}（{function}），之后 {who} 在那里代表{signer|true:签名者|false: {owner} }行事的权利就被收回。',
	ScopeComet:
		'在 Compound III（Comet；allowBySig 在它的 CometExt 扩展里）中，管理者可以提取和转走这个账户的基础资产与抵押品，并以这个账户借款（Comet 的 hasPermission）。',
	ScopeMorpho:
		'在 Morpho Blue 中，被授权的地址可以为这个账户提取资产、借款和提取抵押品（Morpho 的 _isSenderAuthorized）。',
	ScopeAave:
		'在 Aave V3 中，被委托方可以用委托方的信用借款，最多到签名的数额（信用委托）：债务归委托方。',
	GrantMeansCancelAuth:
		'任何持有这份签名的人都可以把它提交给代币合约，代币合约随即把 {authorizer} 用这个 nonce 的授权标为已使用：它就不能再被提交了。',
	GrantMeansDaiAllowed:
		'任何持有这份签名的人都可以把它提交给代币合约。提交后，{spender} 对 {holder} 的代币的授权额度会被设为 uint256 的最大值（无上限），被授权方可以随时使用。',
	GrantMeansDaiRevoked:
		'任何持有这份签名的人都可以提交它，把 {spender} 对 {holder} 的代币的授权额度设为 0。',
	GrantMeansPermit2Allowance:
		'在签名截止时间之前，任何持有这份签名的人都可以把它提交给 Permit2。之后 Permit2 允许 {spender} 通过 Permit2 从签名者那里转走代币 {token}，{unlimited|true:数额无上限|false:最多 {amount} 个原始单位}，直到这笔授权到期；每次转账都会扣减额度{largest|true:，但无上限的额度永远不会被扣减|false:}。',
	GrantMeansPermit2Transfer:
		'只有 {spender} 可以在截止时间之前使用这份签名一次，把代币 {token} 从签名者那里转到它选择的地址，{unlimited|true:数额无上限|false:最多 {amount} 个原始单位}：收款地址不在签名的内容里。',
	GrantMeansUniswapXRejected:
		'reactor 会拒绝按签名内容成交这笔订单：{reasons}。它无法使用这份签名，所以这份签名不会让任何资产转移。',
	GrantMeansUniswapX:
		'在订单截止时间之前，成交方可以让 reactor 成交这笔订单一次：reactor 通过 Permit2 从 {swapper} 那里拿走代币 {token}（{unlimited|true:数额无上限|false:最多 {amount} 个原始单位}）交给成交方，成交方必须在同一笔交易中支付{pays}；只要任何一项输出不足，整笔成交就会回滚。在这些范围之内，具体数额取决于成交的时间{cosigner|true:和 cosigner|false:}。',
	UniswapXPays:
		'{unlimited|true:无上限的数额|false:至少 {amount} 个原始单位}的代币 {token} 给 {to}',
	UniswapXPaysNothing: '无（订单没有输出）',
	UxRejectInputAbove: '它的输入起始数额高于结束数额（IncorrectAmounts）',
	UxRejectOutputBelow: '有一项输出的起始数额低于结束数额（IncorrectAmounts）',
	UxRejectBothDecay: '它的输入和某项输出都在衰减（InputAndOutputDecay）',
	UxRejectEndBeforeStart: '它的衰减在开始之前就结束了（OrderEndTimeBeforeStartTime）',
	UxRejectDeadlineBeforeEnd: '它的截止时间早于衰减结束（DeadlineBeforeEndTime）',
	UxRejectCurve: '有一条衰减曲线超过 16 个点（InvalidDecayCurve）',
	UxRejectReactor: '订单写明的 reactor 是 {reactor}，不是被授权方（InvalidReactor）',
	UxRejectToken: '签名的转账是代币 {signed}，不是订单的输入 {input}',
	UxRejectAmount: '签名的转账最多 {signed} 个原始单位，不是订单的最大输入 {input}',
	UxRejectNonce: '签名的 nonce 不是订单的 nonce',
	UxRejectDeadline: '签名的截止时间不是订单的截止时间',
	UxRejectedNotFillable:
		'{reasons}。订单显示的内容并不是能执行的内容：reactor 会根据订单构造转账并加以检查，所以这份签名不能用于这笔订单。',
	GrantMeansSafeTx:
		'这份签名是一位所有者对这笔交易（这个 nonce）本身的批准。一旦批准的所有者够多（达到 Safe 的门槛），任何人都可以执行它，Safe 随即{delegate|true:对 {to} 发起 DELEGATECALL|false:调用 {to}}{data|true:，带上上面的数据|false:}{paid|true:，然后付给{receiver}一笔 gas 退款：{refund}|false:}。',
	GrantMeansSeaportRestricted:
		'{offerer|true:挂单方|false:zone 本身}，或 zone {zone} 批准的任何人，可以在订单有效期内成交这笔订单（受限订单，Seaport 定义为 FULL_RESTRICTED 和 PARTIAL_RESTRICTED），并从挂单方那里收到每一项所给物品，前提是每一项对价都在同一次成交中付给它的收款方。',
	GrantMeansSeaportOpen:
		'在订单有效期内成交它的人（任何人：订单类型不加限制）都会从挂单方那里收到每一项所给物品，前提是每一项对价都在同一次成交中付给它的收款方。',
	GrantMeansCowSell:
		'在订单到期之前，solver 可以结算这笔订单：卖出 {sell} 最多 {sell_amount} 个原始单位（另加最多 {fee} 的手续费），换回 {buy} 至少 {buy_amount} 个原始单位，付给{owner|true:订单的所有者|false: {to}}。',
	GrantMeansCowBuy:
		'在订单到期之前，solver 可以结算这笔订单：买入 {buy} 恰好 {buy_amount} 个原始单位，付给{owner|true:订单的所有者|false: {to}}，最多花费 {sell} {sell_amount} 个原始单位（另加最多 {fee} 的手续费）。',
	GrantMeansCowKindUnknown: '订单的类型是 {kind}，既不是 sell 也不是 buy：结算合约会拒绝它。',
	GrantMeansOneInchExtension:
		'可以成交这笔订单的人（见上）可以在订单到期之前，用接单方的资产换走挂单方的资产；订单带有扩展，扩展可以改变数额，所以签名的兑换比例并不是限制（见下）。',
	GrantMeansOneInch:
		'可以成交这笔订单的人（见上）可以在订单到期之前，按签名的兑换比例用接单方的资产换走挂单方的资产；除非订单禁止，部分成交会按比例取走相应部分。',
	RestsEip2612: '代币按 EIP-2612 的规定实现了它',
	RestsEip3009: '代币按 EIP-3009 的规定实现了它',
	RestsSafeFallbackHandler:
		'这个 Safe 的 fallback handler 是 Safe 公开发布的 CompatibilityFallbackHandler',
	RestsPublishedSource: '合约按它公开的源码实现了这一点',
	RestsDaiPermit:
		'代币实现了 DAI 的 permit（allowed：uint256 的最大值，否则为 0；expiry 为 0：不过期）',
	RestsPermit2Allowance: '验证合约就是公开发布的 Permit2（AllowanceTransfer）',
	RestsPermit2Signature: '验证合约就是公开发布的 Permit2（SignatureTransfer）',
	RestsNotPermit2: '验证合约的行为和 Permit2 一样，而这里并非如此（见风险）',
	RestsUniswapX:
		'被授权方就是公开发布的 UniswapX {reactor}，位于 UniswapX 为链 {chain} 列出的地址上（Elume 的清单；那里的代码是否就是这个 reactor，这里没有核对）{canonical|true:|false:，并且验证合约的行为和 Permit2 一样，而这里并非如此（见风险）}',
	RestsSafeVersion: '验证地址上的 Safe 是公开发布的 Safe 1.1.1 或更高版本',
	RestsSeaport: '验证合约就是公开发布的 Seaport',
	RestsNotSeaport: '验证合约的行为和 Seaport 一样，而这里并非如此（见风险）',
	RestsCow: '验证合约就是公开发布的 CoW Protocol 结算合约（GPv2Order）',
	RestsNotCow: '验证合约的行为和 CoW Protocol 的结算合约一样，而这里并非如此（见风险）',
	RestsOneInch:
		'验证合约是 1inch 的路由合约，并且它的 maker traits 按协议公开的 MakerTraitsLib 的说明排布（从源码读出，没有和部署的代码核对）',
	RestsNotOneInch: '验证合约的行为和 1inch 的路由合约一样，而这里并非如此（见风险）',
	OrderPaysTheOfferer:
		'订单给出 {n} 件物品，按签名内容，它付给挂单方的是 {back}。这里不知道价格：请把这些物品的价值和这个数额比一比。',
	SigDeadlineFarOff:
		'这个签名的截止时间是 {time}：在那之前，只要它的 nonce 还没被用掉，随时都可以提交。',
	CancelPermitNonce:
		'在提交之前，这个签名在截止时间前一直可以使用。把授权额度设为 0 并不能取消它：那样不会改变所有者的 permit nonce，之后仍然可以提交这个签名。只有用掉这个 nonce 才能取消它：为同一个 nonce 提交所有者的另一份 permit（EIP-2612 和 DAI 都没有定义取消 permit 的函数）。',
	CancelPermit2Allowance:
		'在提交之前，这个签名在截止时间前一直可以使用。撤销 Permit2 授权（approve 为 0，或 lockdown）并不能取消它：两者都不会改变它签名时用的 nonce，之后提交它还会重新设置授权。从签名者的账户调用 Permit2 的 {function}，把这个 nonce 往前推，才能取消它。',
	CancelPermit2Unordered:
		'在被使用之前，这个签名在截止时间前一直可以使用，撤销哪项授权都取消不了它。从签名者的账户调用 Permit2 的 {function}，把它的 nonce 标记为已用，才能取消它。',
	SafeModuleActsAlone:
		'这个调用把 {module} 启用为 Safe 的模块：从此这个地址无需任何所有者签名，就能从 Safe 执行任何交易（execTransactionFromModule），转走它持有的任何东西，直到这个模块被停用。',
	UxEveryOutputToOthers: '每一笔输出都付给别的地址，没有一笔付给签名者：{outputs}。',
	UxOutputTo: '至少 {amount} 的代币 {token} 付给 {to}',
	FormatNotContractDetail:
		'这条消息是 {what} 的格式，但它的 domain 写的是 {at}，不是 {what} 的标准合约。这个签名在那里会起什么作用，只由 {at} 上的代码决定。',
	RecipientNotSigned: '使用这个签名时，代币转到哪里由被授权方（{spender}）决定。',
	WitnessSigned: '一个 {kind}，见上面的消息',
	WitnessNotInterpreted:
		'见证数据（{kind}）和这笔转账一起被签名；它承诺了什么（一个订单、它的输出、它的收款方）由被授权方的代码决定，这里不作解读。'
} satisfies Partial<Record<MsgKey, Template>>;

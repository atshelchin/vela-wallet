/**
 * 核心消息（simulation）：每个 id 的中文模板。并入 `ZH`（`../zh.ts`），其 `satisfies Templates` 保证每个 id
 * 都有中文。本文件只由简体中文的作者编辑（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_SIMULATION = {
	RunOutcomeReverts: '回滚：{reason}',
	RunOutcomeHalts: '中止（{reason}），耗尽全部 gas',
	RunOutcomeRefused: '运行前就被拒绝：{reason}',
	RunOutcomeApproximated: '{outcome}（在近似模拟中）',
	ThroughEntryPointSucceeds:
		'handleOps 运行了它：验证通过（账户的，以及任何 paymaster 的，用的是这个操作自己的签名），账户的调用成功',
	ThroughEntryPointReverts: 'handleOps 运行了它：验证通过，但账户的调用回滚了',
	ThroughEntryPointRevertsBecause: 'handleOps 运行了它：验证通过，但账户的调用回滚了：{reason}',
	OperationCallFails:
		'EntryPoint 验证通过，所以这个操作会被打包并支付手续费，但账户的调用回滚了：它的效果被撤销。',
	OperationCallFailsBecause:
		'EntryPoint 验证通过，所以这个操作会被打包并支付手续费，但账户的调用回滚了（{reason}）：它的效果被撤销。',
	ValidationFailsHere:
		'在这里没有通过：{why}。下面账户的调用是在没有验证的情况下运行的，只是近似（验证在这里可能因为缺少 bundler 会提供的东西而失败：paymaster、资金、聚合器）',
	CallArgs: '{signature}：{args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:空|other:{n} 项}',
	SimBlockUnread: '没能读取区块 {block}：{why}',
	SimLatestBlockUnread: '没能读取最新区块：{why}',
	SimTheBlockUnread: '没能读取这个区块：{why}',
	SimParentBlockUnread: '没能读取父区块：{why}',
	SimNotRun: '没有运行',
	SimTooManyRounds:
		'读了 {n} 轮状态后仍需要更多状态，所以模拟不完整；这些调用涉及的状态太多，这里无法模拟',
	SimTooManyReads: '它需要超过 {n} 次状态读取，所以模拟不完整；太多了，这里无法模拟',
	RpcAnsweredNotJson: '{method} 返回的不是 JSON',
	RpcAnsweredNull: '{method} 返回 null：节点没有这项数据',
	FieldNotHexQuantity: '{what}不是十六进制数值',
	FieldTooLarge: '{what}太大',
	FieldNotNBytes: '{what}不是 {n} 字节',
	SimCodeNotHex: '代码不是十六进制',
	SimStorageWordTooLong: '一个存储字长于 32 字节',
	SimBlockHashOutOfRange: '区块 {block} 超出了 BLOCKHASH 能读取的 256 个区块',
	SimAncestorNotChained: '一个祖先区块与固定的区块接不上',
	TraceNotAddress: '追踪数据里的{key}不是地址',
	TraceNotHex: '追踪数据里的{v}不是十六进制',
	TraceLongerThanWord: '追踪数据里的{v}超过一个字长',
	TraceNonceNotCount: '追踪数据里的一个 nonce 不是计数',
	TraceCodeNotHex: '追踪数据里的代码不是十六进制',
	TraceStorageNotString: '追踪数据里的一个存储值不是字符串',
	TraceTxIndex: '交易 {k}',
	TraceTxIndexHash: '交易 {k}（{hash}）',
	TraceTxNotTraced: '节点没能追踪 {tx}：{err}',
	TraceNotPrestateDiff: '{tx} 的追踪数据不是 prestate 差异',
	TraceInconsistentAccount: '追踪数据前后不一致：{tx} 开始时的账户 {key} 与之前交易留下的不同',
	TraceInconsistentSlot:
		'追踪数据前后不一致：{tx} 开始时 {key} 的存储槽 {slot} 的值与之前交易留下的不同',
	TraceNodeDidNotTrace: '节点没有追踪这个区块（{why}）',
	TraceNotList: '区块的追踪数据不是列表',
	TraceIndexTooLarge: '序号太大',
	TraceTooShort: '区块的追踪数据只有 {n} 笔交易，序号 {index} 处没有交易',
	TraceOtherTxAtIndex: '区块的追踪数据在序号 {index} 处是 {hash}，不是这笔交易',
	PosTxOnOtherChain: '交易 {hash} 在链 {chain} 上，不是链 {asked}',
	PosTxUnread: '没能在链 {chain} 上读取交易 {hash}：{why}',
	PosTxBlockHashNot32: '这笔交易的区块哈希不是 32 字节',
	PosTxNotInBlockYet: '交易 {hash} 还没有进入任何区块',
	PosTxBlockUnread: '没能读取这笔交易所在的区块：{why}',
	PosTxBlockNotRead: '这笔交易所在的区块不是读到的那个区块',
	PosTxBlockNumberMismatch: '这笔交易记录的区块号与它所在区块的不一致',
	PositionJustBefore:
		'交易 {tx} 之前一刻，它是区块 {block} 的第 {nth} 笔交易（序号 {index}）：区块 {parent} 之后的状态，加上本区块中更早的交易',
	PositionJustBeforeOnChain:
		'交易 {tx} 之前一刻，它是链 {chain} 上区块 {block} 的第 {nth} 笔交易（序号 {index}）：区块 {parent} 之后的状态，加上本区块中更早的交易',
	PositionBlockStart:
		'区块 {parent} 之后的状态，而不是交易 {tx}（区块 {block} 的第 {nth} 笔交易，序号 {index}）之前一刻：不含这个区块中在它之前的 {index} 笔交易',
	PositionBlockStartOnChain:
		'链 {chain} 上区块 {parent} 之后的状态，而不是交易 {tx}（区块 {block} 的第 {nth} 笔交易，序号 {index}）之前一刻：不含这个区块中在它之前的 {index} 笔交易',
	StateReadAtPosition:
		'{heading}；区块 {block} 的状态（哈希 {hash}），由 {rpc} 返回（未经证明）；每次读取都固定在这个哈希上',
	StateReadAtBlock:
		'区块 {block}（哈希 {hash}），由 {rpc} 返回（未经证明）；每次读取都固定在这个哈希上',
	EarlierApplied:
		'在它之前的 {n} 笔交易造成的变化（{accounts} 个账户、{slots} 个存储槽），叠加在这个状态上：来自节点自己对区块 {block} 的追踪（debug_traceBlockByHash，prestateTracer），每笔交易的起始状态都与之前交易留下的状态核对过；这里没有重新运行它们',
	RoundsPlain: '经过 {n} 轮读取（{reads} 项状态）',
	RoundsListed:
		'经过 {n} 轮读取（{reads} 项状态，其中 {listed} 项因为这些调用的访问列表提到而先读；为此只把调用发给了 {by}，从不发给公共 RPC）',
	RoundsHinted: '经过 {n} 轮读取（{reads} 项状态，{hinted} 项因为请求提到而提前读取）',
	RoundsListedHinted:
		'经过 {n} 轮读取（{reads} 项状态，其中 {listed} 项因为这些调用的访问列表提到而先读；为此只把调用发给了 {by}，从不发给公共 RPC；{hinted} 项因为请求提到而提前读取）',
	YourRpcOrElumes: '你的 RPC 或 Elume 的 RPC',
	RunInBlock: '区块 {run}，基于区块 {state} 之后的状态（{time}），{rounds}',
	RunInBlockHeader:
		'区块 {run}，用它自己的区块头（时间、gas 上限、手续费接收方），基于{state}，{rounds}',
	TimeSameSecond: '时间按与那个区块同一秒计',
	TimeSecondsAfter: '时间按那个区块之后 {n} 秒计',
	StateEarlierApplied: '已加上本区块中更早交易的状态',
	StateEarlierNotApplied: '区块 {block} 之后的状态，没有加上本区块中更早的交易',
	AnRpc: '某个 RPC',
	ChainNotRead: '{reason}。宁可什么都不显示，也不给出不完整的回答。',
	InconclusiveNoEffects: '{reason}。既不能显示成功也不能显示失败，所以不显示任何效果。',
	InconclusiveUserOpCallFails:
		'账户的调用在这次近似模拟中失败了，但它的验证（validateUserOp）没有运行，而账户可能依赖验证时写入的状态：在抽样的主网操作中，这类账户在这里失败，真实操作却成功了',
	InconclusiveFactoryCallFails:
		'工厂合约的调用在这次近似模拟中失败了（真正的 EntryPoint 会拒绝这个操作，AA13），但它是在没有操作的验证 gas 上限、也没有任何验证之前运行的，所以不能说明这个操作会失败',
	FactoryReturnedNoAddress:
		'工厂合约没有返回地址，而 EntryPoint 期望的是发送方 {sender}（如果工厂合约在链上行为相同，会是 AA13 或 AA14）',
	FactoryReturnedOther:
		'工厂合约返回的是 {returned}，不是发送方 {sender}：真正的 EntryPoint 会拒绝（AA14），如果工厂合约在链上行为相同',
	FactoryCreatedNone:
		'在这次运行中，工厂合约没有在发送方 {sender} 创建账户：这个账户可能已经存在（真正的 EntryPoint 那样会拒绝这个操作，AA10），或者工厂合约用别的方式部署它',
	FactoryCreatedNoCode: '工厂合约创建的发送方 {sender} 没有代码：真正的 EntryPoint 会拒绝（AA15）',
	NonceNotCurrent:
		'请求的 nonce {n} 不是发送方当前的 nonce（按 RPC 的回答）：这笔交易只能在发送方的其他交易之后运行，如果 nonce {n} 已经用过则永远不会运行，所以它并不是在它将遇到的状态上运行的',
	AtSenderCurrentNonce: '{address}（按发送方当前的 nonce）',
	CallDoesNotSucceed: '第 {n} 个调用没有成功（见事实）。',
	RequestDoesNotSucceed: '这笔请求没有成功（见事实）。',
	BatchAtomicRevertsWhole: '这批调用要求原子执行，所以会整体回滚：其中任何调用都不生效',
	BatchTakenAsAtomic: '按原子执行处理，所以不显示任何生效的内容（请求没有说明）',
	BatchAtomicityNotStatedRun:
		'请求没有说明这批调用是否必须原子执行。如果非原子执行，失败那个之前的调用会生效，之后的也可能照样发出。',
	BatchNotAtomicCallsAfter:
		'这批调用不要求原子执行：第 {n} 个调用之前的调用会生效（已显示），之后的是否发出由钱包决定；它们没有模拟。',
	SafeExecutionRevertsWhole:
		'Safe 的执行整体回滚（safeTxGas 和 gasPrice 为 0，按 Safe 1.3.0 和 1.4.1 的规则：GS013；更早的版本可能不同）：什么也不会发生，nonce 也不会被用掉',
	SafeMarksFailed:
		'Safe 把这笔交易标为失败（ExecutionFailure）：调用的效果被撤销，但 nonce 会被用掉，任何 gas 退款仍会支付',
	SimulationCannotPromise:
		'请求上链之前链上状态可能变化（余额、价格、额度，或别的交易先执行），所以即使上面每个数字对运行时的状态都准确，结果仍可能不同。',
	EventsAreTokensOwn:
		'代币事件是代币合约自己选择发出的，balanceOf、symbol() 和 decimals() 也是它们自己的代码：合约可以发出或回答任何内容。原生币的变化来自模拟出的状态本身。',
	BalancesUnchanged:
		'{account}没有变化：在这次模拟里，它的原生币余额和读到的任何代币余额（运行中事件提到的每个代币）都没有变化',
	EventsDifferByRounding:
		'{token}：事件显示 {holder} 变动 {reported}，它的 balanceOf 变动 {read}（相差 {diff}，即 {units} 个最小单位）：以份额记账的代币的舍入误差。',
	EventsDisagreeWithBalance:
		'{token}：事件显示 {holder} 变动 {reported}，它的 balanceOf 却变动 {read}。转账收费和自动调整余额的代币会这样；发出事件却不照做的合约也会这样。观察到的变化以 balanceOf 为准。',
	BalanceOfUnanswered:
		'{token} 对 {holder} 的 balanceOf 没有返回单个字，所以无法用它的状态核对事件；这个代币只显示事件。',
	KnownByAllowanceRead: '调用结束后读取的 allowance()',
	KnownByApprovalEventOnly: '只有 Approval 事件：allowance() 没有回答',
	KnownByOperatorRead: '调用结束后读取的 isApprovedForAll()',
	KnownByOperatorEventOnly: '只有 ApprovalForAll 事件',
	KnownByPermit2Read: '调用结束后读取的 Permit2 的 allowance()',
	KnownByPermit2EventOnly: '只有 Permit2 的事件：它的 allowance() 没有回答',
	MayTransferNft: '{approved} 可以转走 {token} 的代币 #{id}（Approval 事件）。',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: '无上限（uint256 的最大值）',
	MoveUnlimitedUint160: '无上限（uint160 的最大值）',
	MoveUnlimitedInEffect: '{amount}：实际上无上限（2^128 个原始单位或更多）',
	MoveNftToken: '代币 #{id}',
	MoveMultiOf: '#{id} 的 {n} 个',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:；到期时间：{until}|other:，直到 {until}}',
	MoveAllGranted: '全部代币：已授权',
	MoveAllRevoked: '全部代币：已撤销',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: '{token} 的代币',
	MoveAssetNftOf: '{token} 的 NFT',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{emitter} 发出的 {event}',
	RowControlEventBefore: '{emitter} 发出的 {event}，之前为 {before}',
	RowControlEventAfter: '{emitter} 发出的 {event}，之后为 {after}',
	RowControlEventBeforeAfter: '{emitter} 发出的 {event}，之前为 {before}，之后为 {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: '区块 {block}（{hash}）的状态，由 {rpc} 返回',
	StateOfBlockAsReturned: '区块 {block} 的状态（{hash}），由 {rpc} 返回',
	StateJustBeforeFirst: '交易 {tx} 之前一刻的状态，它是区块 {block} 的第一笔交易：{base}',
	StateJustBeforeApplied:
		'区块 {block} 中交易 {tx} 之前一刻的状态：{base}，加上它之前的 {n} 笔交易造成的变化，来自节点对这个区块的追踪',
	StateAtBlockStart:
		'区块 {block} 开始时的状态，而不是交易 {tx} 之前一刻：{base}，不含它之前的 {n} 笔交易',
	SafeHashDiffers:
		'Safe 为这笔交易算出的哈希是 {computed}；签名的却是 {signed}。对它的签名不能授权这个 Safe 上的这笔交易（域、链或版本不同）。',
	SafeNonceUsed:
		'Safe 当前的 nonce 是 {nonce}；这笔交易的 nonce {tx_nonce} 已经用过，所以它永远不能执行。',
	SafeTooFewOwners: 'Safe 需要 {threshold} 个同意，却只有 {owners} 个所有者。',
	OwnersThreshold: '{owners} 个所有者中需要 {threshold} 个同意：{list}',
	OwnersThresholdVersion: '{owners} 个所有者中需要 {threshold} 个同意（Safe {version}）：{list}',
	ExecutorIsOwner:
		'{executor}，即签名者，代替实际执行的人；它是所有者，所以发送交易本身就算它的同意',
	ExecutorNotOwner: '{executor}，即签名者，代替实际执行的人；它不是这个 Safe 的所有者',
	SignerNotAnOwner:
		'{executor} 不在 Safe 的所有者之中，所以它的签名不计入门槛。下面的运行改为假设 {n} 个所有者同意。',
	NoOtherApprovalNeeded: '不需要其他同意：门槛是 1，签名者是所有者',
	ApprovalsAssumed:
		'这次运行假设 {owners} 同意这笔确切的交易（它的哈希，即签名摘要）：写入 Safe 中这笔交易的 approvedHashes，Safe 的其他东西都没改（Safe 如果在使用时清除同意，这里也照做；这些写入不显示为变化）。同意不够，Safe 根本不会执行它。由哪些所有者同意不影响它做什么，除非有 guard 检查他们是谁。',
	SafeNonceNext: '{nonce}，Safe 的下一个：现在就可以执行',
	EarlierSafeTxsAssumed:
		'Safe 当前的 nonce 是 {nonce}；这笔交易的 nonce 比它大 {n}，所以排在它前面的 {n} 笔交易必须先执行。这次运行把 Safe 的 nonce 设为这笔交易的，其他什么都不假设：那些交易会改变什么，没有模拟。',
	GuardNoneByVersion: '没有：这个 Safe 版本没有 guard',
	GuardRuns: '{guard}：它在调用前后的检查都在这次模拟中运行',
	GuardNoneSet: '没有设置',
	GuardNotRead: '没有读到（getStorageAt 没有回答）；即使有 guard，它在这次模拟中仍会运行',
	SafeExecutesCallFails:
		'Safe 把这笔交易标为失败（ExecutionFailure）：调用的效果被撤销，但 nonce 会被用掉，任何 gas 退款仍会支付（见下）。',
	SafeRevertMeaning: '{revert}：{meaning}',
	SafeRevertNotOwnError: '{revert}（不是 Safe 自己的错误：可能是它的 guard 或调用本身拒绝了）',
	SafeWouldNotExecute:
		'execTransaction 回滚：{why}。什么也不会发生，nonce 也不会被用掉；不显示任何效果。',
	SafeExecutionFailsHere:
		'execTransaction 回滚：{why}。这是这里的运行结果：由签名者执行，没有附带 ETH（execTransaction 可以附带 ETH，执行者附带的 ETH 归 Safe 在这次调用中使用），在这个状态上。换一个执行者、附带 ETH、更多 gas 或之后的状态都可能让它成功；不显示任何发生的效果。',
	SafeRefusedNothingSimulated: '{why}没有进行模拟，也不显示任何效果。',
	NothingSimulated: '没有进行模拟，也不显示任何效果。',
	RevocationAssumed:
		'请求没有带签名的授权，所以这次运行假设发送方用账户的下一个 nonce 为这条链签署它：授权给零地址会清除账户的委托，此后它不再运行任何代码。nonce 或链不对，委托就保持原样。',
	SafeRefundAtZeroGasPrice:
		'这笔交易设置了 gas 价格，所以 Safe 要支付 gas 退款，相关代码在这里会运行。但这次模拟中 GASPRICE 读出来是 0：以 ETH 支付的退款（按签名的 gas 价格和交易的 gas 价格中较低者）在这里是 0，显示得偏低；以 gas 代币支付的退款与链上一致。',
	DelegatecallEmulated:
		'目标的代码以 Safe 的身份（它的地址、存储和余额）运行：在这一次调用中用这段代码代替 Safe 自己的代码来调用 Safe。与真实执行的不同之处：代码看到的调用者是签名者，代替实际执行的人；在调用内部读取的 Safe 自身代码（对自己地址的 EXTCODESIZE、EXTCODECOPY），这里是目标的代码，链上是 Safe 代理的代码；Safe 在它前后的检查、guard 和退款都没有运行。',
	SafeRefundNotSimulated:
		'这笔交易设置了 gas 价格，所以执行它还会让 Safe 支付 gas 退款（最低额和接收方见上面的签名部分）；这笔支付不在这里显示的变化之中。',
	AccountDeploymentApproximated:
		'工厂合约由 {caller} 带着它的数据调用，{caller} 被当作 EntryPoint 的 SenderCreator（它创建的第一个合约；只在以太坊主网上对标准 EntryPoint 核对过，其他链没有），所以 tx.origin 是那个合约，也不适用验证 gas 上限。EntryPoint 自己对结果的检查照样执行（发送方此前必须不存在，工厂合约必须创建它并返回它的地址）；违反其中一条的运行算作无法判断，而不是失败。',
	AccountDeploymentApproximatedUnnamed:
		'工厂合约由某个合约带着它的数据调用，这个合约被当作 EntryPoint 的 SenderCreator（它创建的第一个合约；只在以太坊主网上对标准 EntryPoint 核对过，其他链没有），所以 tx.origin 是那个合约，也不适用验证 gas 上限。EntryPoint 自己对结果的检查照样执行（发送方此前必须不存在，工厂合约必须创建它并返回它的地址）；违反其中一条的运行算作无法判断，而不是失败。',
	ExecuteUserOpCalled:
		'callData 以 executeUserOp 开头，所以调用账户时带上整个操作和它的哈希（这里按 EntryPoint 的方式计算）；签名字段用的是请求里的（还没签名的操作则为空）。',
	ValidationNotRun:
		'账户的 validateUserOp（签名、nonce）和它向 EntryPoint 的预付款都没有运行，任何 paymaster 也没有：预付款是一笔没有显示的余额变化，验证失败的操作根本不会执行。',
	BalancesTruncated:
		'变动的代币持有者超过了一次模拟会做的 {n} 次 balanceOf 读取；其余的只按事件显示。',
	AddressPublishedOf: '{address}（{name} 公开发布的地址）',
	OwnersAdded: '添加 {owners}',
	OwnersRemoved: '移除 {owners}',
	OwnersCountChanges: '所有者从 {from} 个变为 {to} 个',
	ThresholdChanges: '从需要 {from} 个所有者同意变为 {to} 个',
	ModulesEnabled: '启用 {modules}：模块可以不经所有者同意，从 Safe 执行任何交易',
	ModulesDisabled: '停用 {modules}',
	ModulesDuringRun:
		'启用 {modules}，并在结束前再次停用（Safe 的 EnabledModule 和 DisabledModule 事件）：这笔交易运行期间，这 {n} 个模块可以不经所有者同意代表 Safe 行事；之后不能',
	GuardChanges: '从 {from} 变为 {to}：guard 会在所有者执行的每笔交易前后检查，并且可以拒绝它',
	FallbackHandlerChanges:
		'从 {from} 变为 {to}：这个合约负责回答 Safe 自己没有实现的调用（包括 EIP-1271 签名检查）',
	SingletonAtPublished: '{address}（{name}，在它公开发布的地址）',
	SafeImplementationToSingleton:
		'从 {from} 变为 {to}：按哈希，它的代码是 {name} 的代码。此后 Safe 运行那个版本的 Safe 自己的代码；它的所有者、门槛和模块仍按存储里的为准。',
	SafeImplementationChanges:
		'Safe 代理存放实现合约的槽位 0 从 {from} 变为 {to}：此后 Safe 运行那个地址的代码，由它决定谁控制 Safe 以及 Safe 持有的资产。{what}',
	NewCodeNotSingleton:
		'它的代码是 {name} 的代码，不是 Safe 的单例合约：Safe 将不再作为 Safe 运行。',
	NewCodeNone: '那个地址没有代码：此后 Safe 什么也不运行，对它的调用什么也不做。',
	NewCodeUnknown:
		'它的代码（{bytes} 字节）不是 Safe 公开发布的任何单例合约（safe-deployments，按代码哈希）。',
	NewCodeUnread: '没能读取它的代码（{why}）。',
	NewCodeNotRead: '没有读取它的代码。',
	SafeStateUnread:
		'没能读取 Safe 的状态，所以没有运行它自己的 execTransaction：{reason}。改为模拟这次调用（见下）：Safe 的检查不包含在内。',
	NotRunAsSafe:
		'{account} 没有按 Safe 运行：它{check|SafeCheckOwners:不像 Safe 那样返回它的所有者（getOwners）|SafeCheckThreshold:不像 Safe 那样返回门槛（getThreshold）|SafeCheckNonce:不像 Safe 那样返回 nonce（nonce）|SafeCheckHash:不像 Safe 那样计算交易哈希（getTransactionHash）}。改为模拟这次调用（见下）。',
	AccountNotASafe:
		'{account}{check|SafeCheckOwners:不像 Safe 那样返回它的所有者（getOwners）|SafeCheckThreshold:不像 Safe 那样返回门槛（getThreshold）|SafeCheckNonce:不像 Safe 那样返回 nonce（nonce）|SafeCheckHash:不像 Safe 那样计算交易哈希（getTransactionHash）}。为它签署的 Safe 交易只有在它是 Safe 或像 Safe 一样工作时才会执行：下面的效果是把调用当作 Safe 发起来模拟的，并不表示会发生。',
	SimulationIncomplete: '{reason}。宁可什么都不显示，也不给出部分结果。',
	EarlierNotApplied:
		'没有加上：区块 {block} 中在它之前的 {n} 笔交易不在这个状态里（{reason}）；它们改变了什么，这里看不到',
	HandleOpsRunIncomplete: '运行没有完成（{why}）',
	HandleOpsNoUserOperationEvent: 'handleOps 没有为这个操作发出 UserOperationEvent',
	EntryPointRefuses: 'EntryPoint 拒绝了它：{reason}',
	EntryPointRefusesWithRevert: 'EntryPoint 拒绝了它：{reason}（{inner}）',
	EntryPointRefusesBundlerNotAllowed:
		'EntryPoint 拒绝了它：{reason}（BundlerNotAllowed：这个 paymaster 只接受它允许的 bundler 提交的操作，而这里代替的 bundler 不在其中）',
	HandleOpsReverts: 'handleOps 回滚（{reason}）',
	HandleOpsDidNotComplete: 'handleOps 没有完成（{outcome}）',
	HandleOpsDidNotRun: 'handleOps 没有运行',
	RevertDecodedChannel:
		'回滚：自定义错误 {signature}（{selector}，按源码渠道提供的 {contract} 的 ABI 定义）',
	RevertDecodedChannelArgs:
		'回滚：自定义错误 {signature}（{selector}，按源码渠道提供的 {contract} 的 ABI 定义）：{args}',
	RevertDecodedReproduced:
		'回滚：自定义错误 {signature}（{selector}，按 {contract} 已复现源码的 ABI 定义）',
	RevertDecodedReproducedArgs:
		'回滚：自定义错误 {signature}（{selector}，按 {contract} 已复现源码的 ABI 定义）：{args}',
	DecodedCustomError: '{signature}：{contract} 的自定义错误，按它的 ABI 定义',
	DecodedCustomErrorArgs: '{signature}（{args}）：{contract} 的自定义错误，按它的 ABI 定义',
	RevertedIn: '{address}，调用深度 {depth}（1：被调用的合约本身）',
	RevertedInRunning: '{address}（运行 {code} 的代码），调用深度 {depth}（1：被调用的合约本身）',
	RevertNoReason: '没有给出原因',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code})：{what}',
	RevertKnownCustom: '自定义错误 {error}（{selector}，{whose} 的），{bytes} 字节',
	RevertCustom: '自定义错误 {selector}（{bytes} 字节）',
	RevertNotAnError: '{bytes} 字节，不是错误',
	CreatedNoCode: '已创建，没有代码',
	CreatedWithCode: '已创建：{bytes} 字节代码',
	CreatedThenDestroyed: '已销毁：创建后在同一笔交易中被它自己的 SELFDESTRUCT 移除',
	CreatedThenUndone: '已撤销：创建后被调用方回滚',
	NotCreatedReverts: '没有创建：初始化代码回滚',
	NotCreatedHalts: '没有创建：初始化代码中止（{reason}）',
	NotCreatedCollision: '没有创建：这个地址已经有代码或 nonce（地址冲突）',
	NotCreatedNeverRuns: '没有创建：它根本没有运行（{reason}）',
	NotEveryCreationListed: '这些调用尝试了 {n} 次创建；只列出前 {max} 次。',
	AccountCreatedWithImplementation:
		'这个账户在这次运行中创建，它的 EIP-1967 实现槽被设为 {implementation}（从无到有：是首次初始化，不是控制权的变更）',
	AccountImplementationChanges:
		'它的 EIP-1967 实现槽从 {from} 变为 {to}：此后账户运行那个地址的代码，由它决定谁控制这个账户以及账户持有的资产。',
	ModuleBecomesValidator:
		'{module} 成为验证器（ERC-7579）：它可以像所有者的密钥一样为账户授权操作。',
	ModuleBecomesExecutor: '{module} 成为执行器（ERC-7579）：它可以不经所有者让账户调用任何东西。',
	ModuleInstalledFallback: '{module}，fallback 处理器（ERC-7579）：它回答账户自己没有实现的调用',
	ModuleInstalledHook: '{module}，钩子（ERC-7579）：它在账户的调用前后运行，并且可以拒绝这些调用',
	ModuleInstalledOther:
		'{module}，模块（ERC-7579）：它能做什么取决于它的类型，而这个类型不是 ERC-7579 定义的',
	ModuleRemovedValidator: '{module}，验证器（ERC-7579）',
	ModuleRemovedExecutor: '{module}，执行器（ERC-7579）',
	ModuleRemovedFallback: '{module}，fallback 处理器（ERC-7579）',
	ModuleRemovedHook: '{module}，钩子（ERC-7579）',
	ModuleRemovedOther: '{module}，模块（ERC-7579）',
	AccountOwnerChanges:
		'账户报告它的所有者从 {from} 变为 {to}（OwnershipTransferred）：新所有者控制它。',
	AuthorizationAppliedCleared: '已生效：{who} 的委托被清除（它在这个区块的 nonce 和代码允许）',
	AuthorizationApplied: '已生效：此后 {who} 运行 {to} 的代码（它在这个区块的 nonce 和代码允许）',
	AuthorizationNonceSender:
		'它的 nonce 是 {nonce}，而 {who}（发送方）在这个区块的 nonce 是 {n}，在授权生效前被它自己的交易加到 {next}，所以只接受 nonce {next}',
	AuthorizationNonceOther: '它的 nonce 是 {nonce}，而 {who} 在这个区块的 nonce 是 {n}',
	AuthorizationNonceUnread:
		'它的 nonce（{nonce}）不是 {who} 在这个区块的 nonce，或者 {who} 持有的不是委托而是别的代码（运行中没有应用任何委托；这里没有读出那个账户的 nonce）',
	AuthorizationSkipped:
		'签名者 {who} 给 {to} 的授权在这次运行中被协议跳过：{why}。账户没有因此被委托，运行结果也是这样显示的。',
	MaySpend:
		'此后 {spender} 可以随时花费{whose|AccountYours:你|AccountTheSenders:发送方|other:Safe}的 {token}，{unlimited|true:{largest|true:额度无上限（uint{bits} 的最大值）|false:实际上无上限（最多 {amount}：2^128 个原始单位或更多）}|false:最多 {amount}}，直到{whose|AccountYours:你|AccountTheSenders:发送方|other:Safe}撤销（{known}）。',
	BecomesOperator:
		'{operator} 成为{whose|AccountYours:你|AccountTheSenders:发送方|other:Safe}在 {token} 中持有的每个代币的操作员，现在和以后都是（{known}）。',
	MayMoveThroughPermit2:
		'此后 {spender} 可以通过 Permit2 转走{whose|AccountYours:你|AccountTheSenders:发送方|other:Safe}的 {token}，{unlimited|true:{largest|true:额度无上限（uint{bits} 的最大值）|false:实际上无上限（最多 {amount}：2^128 个原始单位或更多）}|false:最多 {amount}}，{until|TimeNeverLargest:（到期时间：{until}），直到|other:直到 {until}，或直到}{whose|AccountYours:你|AccountTheSenders:发送方|other:Safe}撤销（{known}）。只有{whose|AccountYours:你的账户|AccountTheSenders:发送方的账户|other:这个 Safe}在某个代币上授权了 Permit2，Permit2 才能转走它。',
	StorageSafeSingleton: 'Safe 代理合约的实现合约（masterCopy），按公开的源码是它的第一个存储变量',
	StorageSafeNonce: 'Safe 的 nonce（Safe 1.1.1 到 1.4.1 把它放在 slot 5）'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * 核心消息（fields）：每个 id 的中文模板。并入 `ZH`（`../zh.ts`），其 `satisfies Templates` 保证每个 id
 * 都有中文。本文件只由简体中文的作者编辑（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_FIELDS = {
	StatePosFirst: '区块 {block} 第一笔交易（序号 0）之前一刻：区块 {parent} 之后的状态（{hash}）',
	StatePosApplied:
		'区块 {block} 第 {nth} 笔交易（序号 {index}）之前一刻：区块 {parent} 之后的状态（{hash}），加上本区块中更早的 {index} 笔交易',
	StatePosNotApplied:
		'区块 {parent} 之后的状态（{hash}），不含区块 {block} 中更早的 {index} 笔交易（这是第 {nth} 笔交易，序号 {index}）',
	StatePosRunIn: '区块 {parent} 之后的状态（{hash}），在区块 {block} 中运行',
	StatePosAfter: '区块 {parent} 之后的状态（{hash}）',
	AbiNamesReproduced:
		'函数名和参数名来自从 {channel} 获取、在这里编译并与链上代码对上的源码的 ABI，而不是来自 Clear Signing 描述文件。',
	AbiNamesReproducedVia:
		'函数名和参数名来自从 {channel} 获取、在这里编译并与链上代码对上的源码的 ABI（它的实现合约 {implementation} 的 ABI），而不是来自 Clear Signing 描述文件。',
	AbiNamesChannel:
		'函数名和参数名来自 {channel} 提供的 ABI，以 {channel} 的说法为准（没有在这里编译），而不是来自 Clear Signing 描述文件。',
	AbiNamesChannelVia:
		'函数名和参数名来自 {channel} 提供的 ABI（它的实现合约 {implementation} 的 ABI），以 {channel} 的说法为准（没有在这里编译），而不是来自 Clear Signing 描述文件。',
	AbiTypesFromDatabase:
		'函数的参数类型来自与选择器相符的签名数据库（4byte）：没有参数名，而且别的函数也可能有同一个选择器。',
	AbiFromListedCode: '函数来自 Elume 名单上某个合约公布的签名，这里读到的代码与它存档的代码一致。',
	AbiNotDecodedBecause: '这次调用没有解码：{why}。',
	NotDecodedCheckRunning: '合约检查还在进行',
	NotDecodedNoChain: '没有可以查找这个合约的链',
	NotCheckedNoChain: '没有可以查找的链',
	SourcesNotCheckedBecause: '未检查源码：{why}',
	NotCheckedNoCode: '这个地址上没有代码',
	NotCheckedUnreadable: '读不到代码',
	NotCheckedDelegated:
		'这是委托给 {delegate} 的账户（它的代码是委托标记 0xef0100…）：委托合约的源码见它自己的卡片',
	NoDescriptorNoCode:
		'在所读的区块，这个地址上没有代码：那里不会运行任何函数，所以没有描述文件能解读这次调用',
	NoDescriptorNoneRegistered: '这个合约没有登记描述文件',
	ReportScope:
		'这是分类，不是安全检查。它说明请求的是哪一种签名、请求字面上包含什么、被调用代码的源码和 ABI 从哪里来、按那个 ABI 调用的参数是什么、在注册表有 ERC-7730 描述文件时描述文件怎样描述这个请求，以及在能模拟时在当前状态上运行它会改变什么。模拟显示的是那个区块上的状态，而不是请求将来遇到的链上状态，所以风险列表为空并不代表请求是安全的。',
	ListLicenceNoneStated: '列表文件没有写明任何许可',
	ListLicenceNotStated: '未说明',
	ListNoteFileNoLicence: '名单文件没有写明许可证',
	ListNoteRepoNoLicence: '仓库没有写明许可证',
	ListNoteOfacNightly: '每晚根据美国财政部的名单生成',
	ListNoteFrozenSince: '地址文件自 {month} 起不再更新',
	ListNoteUserAdded: '在你的设置中添加',
	ListNoneEnabled: '没有启用任何名单',
	ListsNoneOfLoaded: '不在已加载的任何名单上；没有核对：{missing}',
	ListCouldNotLoad: '{title} 没能加载（{why}）',
	BasisTheChannel: '来源渠道',
	BasisCanonicalAddress:
		'域里的验证合约（读自请求）是 {name} 的标准地址（按 Elume 的名单；这条链上这个地址的合约是否真是 {name}，这里没有检查）',
	BasisSafeTargetCode:
		'目标的代码，在链上读取、在这里计算哈希，并在 Safe 公布的部署中找到（safe-deployments，每一项都对照主网核对过）；调用的操作类型读自签名的消息',
	BasisPrecompileTable:
		'Elume 的各网络规则表（simulate/chains.rs）：网络在表中最新分叉的预编译合约，以太坊的按执行规范中那个分叉的定义（0x01–0x0a、EIP-2537 的 BLS12-381 0x0b–0x11、P256VERIFY 0x100），再加上该网络自己的改动；表里没有的网络，只按最初的九个',
	GapSourcifyFailed: 'Sourcify：{why}',
	GapBlockscoutFailed: 'Blockscout：{why}',
	CoversAuthorization: '委托给 {delegate} 的授权（链 {chain}，nonce {nonce}）',
	CoversUserOperation: '这个用户操作（EntryPoint {entry_point}，链 {chain}）',
	DigestGapNoCalldata:
		'这个调用没有调用数据（是一笔普通的转账）：ERC-8213 只为非空的调用数据定义 Calldata Digest',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'uint{bits} 的最大值',
	ArgBytes: '{n} 字节',
	ArgBytesMaybeCall:
		'{n} 字节；开头是 {selector}，可能是函数选择器：这可能是一次调用，这里没有解码',
	ArgBytesReadBelow: '{n} 字节；下文解读',
	SchemaRouterPlan: 'Universal Router 计划：命令按顺序执行',
	ItemParts: '{parts}',
	ItemCallTo: '调用 {target}',
	ItemDelegatecallTo: 'delegatecall 到 {target}',
	ItemStaticcallTo: 'staticcall 到 {target}',
	ItemTheContractItself: '这个合约自己',
	ItemValueWei: '金额 {wei} wei',
	ItemNoCalldata: '没有 calldata：普通转账',
	ItemCalldataTooShort: '{n} 字节的 calldata，太短，不足以指明函数',
	ItemCallsSeeSection: '调用 {selector}；见“{section} › 调用 {n}”一节',
	ItemMayFail: '允许失败，不会让其余调用回滚',
	ItemInputDecoded: '输入按该命令的布局解码',
	ItemSubPlan: '一个含 {n} 条命令的子计划，编号为 {number}.n',
	ItemV4Actions: 'V4 操作：{actions}',
	ItemPositionManagerCall: '路由器发给其仓位管理合约的 calldata，函数 {selector}',
	ItemPositionManagerData: '路由器发给其仓位管理合约的 calldata',
	ItemNotInterpreted: '未解读',
	ItemDoesNotDecode: '输入无法解码',
	RowWarnAddressName: '无法解析地址名称',
	RowWarnToken: '无法解析代币',
	RowWarnChain: '无法解析链的信息',
	RowWarnTimestamp: '无法解析时间戳的值',
	RowWarnNftCollection: '无法解析 NFT 合集名称',
	RowWarnBlockTimestamp: '无法解析区块时间戳',
	UntilAllowanceSpentOrRevoked: '直到额度用完或被撤销',
	UntilRevoked: '直到被撤销',
	UntilSpentOrRevoked: '直到用完或被撤销',
	UntilAllowanceDoesNotExpire: '授权额度本身不会过期',
	UntilAnyTime: '任何时候',
	UntilNowAndLater: '现在和以后',
	UntilRevokedBy:
		'{whose|AccountYours:直到你撤销|AccountTheSenders:直到发送方撤销|other:直到 Safe 撤销}',
	ExplorerNotKnown: 'Elume 不知道这条链的区块浏览器',
	NotStated: '未写明',
	ChainSkippedFormat: '不是 Elume 能解读的格式，或者无法算出它的摘要',
	ChainSkippedNoSigner: '请求没有写明签名者，而这些读取针对的正是签名者的状态',
	ChainSkippedNoChain: '请求没有写明链：请在上方填入链 ID 后重新检查',
	CreateByTheTransaction: '由交易本身 CREATE，发起方 {creator}',
	CreateBy: '由 {creator} CREATE',
	Create2By: '由 {creator} CREATE2，salt {salt}',
	CreationHow: '{scheme}；初始化代码 {n} 字节，keccak {hash}',
	CreationHowSends: '{scheme}；初始化代码 {n} 字节，keccak {hash}；转入 {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;

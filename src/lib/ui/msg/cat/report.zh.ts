/**
 * 核心消息（report）：每个 id 的中文模板。并入 `ZH`（`../zh.ts`），其 `satisfies Templates` 保证每个 id
 * 都有中文。本文件只由简体中文的作者编辑（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_REPORT = {
	EnvelopeReadAsTransaction: '没有：因为它有 {fields}，按交易来读',
	EnvelopeReadAsTypedData: '没有：因为它有 {fields}，按 EIP-712 签名数据来读',
	EnvelopeReadAsUserOperation: '没有：因为它有 {fields}，按 ERC-4337 用户操作来读',
	EnvelopeReadAsSafeExport: '没有：因为它有 {fields}，按 Safe 交易（Safe 界面导出的格式）来读',
	EnvelopeReadAsAuthorization: '没有：因为它有 {fields}，按 EIP-7702 授权来读',
	EnvelopeReadAsAuthorizationList: '没有：因为它有 {fields}，按只含一项的 EIP-7702 授权列表来读',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: '未设置',
	ByteCount: '{n} 字节',
	ByteCountSelector: '{bytes}（选择器 {selector}）',
	BroadcastNotStated: '未写明：单独的交易对象没有说明是发送出去还是只签名',
	BroadcastYes: '是：签名并发送到网络',
	BroadcastNo: '否：只签名；拿到它的人以后可以发送',
	ToNoRecipient: '没有（没有接收方字段）',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} 个这条链的原生币（18 位小数）',
	TxTypeNotStated: '请求没有写交易类型，也没有某一类型特有的字段：由钱包决定用哪种。',
	TxTypeFromGasPrice: '取自“type”，或取自“gasPrice”。',
	TxTypeFromAccessList: '取自“type”，或取自“accessList”。',
	TxTypeFromFeeFields: '取自“type”，或取自 EIP-1559 的手续费字段。',
	TxTypeFromBlobFields: '取自“type”，或取自 blob 字段。',
	TxTypeFromAuthorizationList: '取自“type”，或取自授权列表。',
	CallSummary: '发往 {to} · 金额 {value} · 调用数据 {calldata}',
	TypedDataFlatV1: '一列平铺的类型化值（v1）',
	SignerNotStated: '未写明',
	ContentUtf8Text: 'UTF-8 文本',
	ContentBytesNotText: '不是可读文本的字节，{bytes}',
	TupleUnsigned: '没有：这份授权还没有签名',
	SignatureIsAnothers:
		'这份授权的签名恢复出的是 {who}，不是被要求签名的账户：它委托的是 {who} 的账户。',
	SignedAuthorizationDoes:
		'签了之后，这份授权就是一份许可：任何拿到它的人都可以把它放进一笔 EIP-7702 交易（类型 4），由任何账户发送；协议随后把签名者账户的代码设为委托合约的代码，那段代码掌控这个账户的一切，直到另一份授权替换它。',
	WhatAcceptsSignature:
		'消息签名由它被交给的代码或服务来检查；请求没有说是哪个，所以它会被当作什么接受，无法确定。',
	WhereSignatureUsed:
		'除非消息文本本身写明，消息签名不绑定任何网站、合约或链；它会在哪里被使用，从请求里无法确定。',
	SubmittedNotStated: '未写明：这个操作是单独粘贴的',
	SubmittedToBundler: 'eth_sendUserOperation（bundler RPC）',
	SubmittedAsTypedData: '对这个操作的 EIP-712 签名',
	TreatedAsUserOperation:
		'主类型 {primary} 是 ERC-4337 操作的已知签名格式（EntryPoint v0.8+，或 Safe 的 4337 模块），所以按这个操作会做什么来归类。这只依据类型的名称和字段。',
	DeploysAccountYes: '是（设置了 initCode / factory）',
	DeploysAccountEip7702:
		'否：initCode 是 EIP-7702 标记（EntryPoint v0.8+），所以发送方是 EIP-7702 账户',
	DeploysAccountNo: '否',
	FactoryChoosesAccount:
		'EntryPoint 调用工厂合约，并要求它正好创建这里写明的发送方；它是否照做取决于工厂合约的代码，下面的模拟会运行它。',
	EntryPointCanonical:
		'这个地址与一个标准的 EntryPoint 部署一致。这条链上这个地址的合约是否就是那个部署，没有核实。',
	EntryPointUnrecognized:
		'{address} 不是任何标准的 EntryPoint 部署（v0.6 到 v0.9）。这个操作会由这里没有人识别过的代码来验证。',
	EntryPointNotStated: '请求没有写明 EntryPoint，所以它的版本未知。',
	AccountCallInterpretedByCode:
		'callData 由智能账户自己的代码解释，不同的账户实现各不相同；只有 ERC-7730 注册表描述了这个账户，下面才会按描述展示它。',
	BadChecksum:
		'{addresses}（共 {n} 个）的大小写不符合 EIP-55 校验和：可能是笔误或手动改过。地址按它的十六进制数字来读；它是不是原本想要的那个，无法知道。',
	DuplicateKeys:
		'{keys}（共 {n} 个）在签名数据 JSON 的同一个对象里出现了两次。解析器会保留其中一个（多数保留后一个，这里也是），所以页面显示的和钱包签的可能不同。',
	HiddenCharacters:
		'它的文本含有 {points}：这些字符不可见或会反转文字的显示方向，所以屏幕上显示的可能与实际签的不同。',
	NoteParamsSwapped:
		'签名者地址和数据的顺序与方法规范相反。钱包能接受这个顺序，但规范写的是反过来的顺序。',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 不把签名绑定到任何应用、合约或链：任何接受这些字段的地方都会接受这个签名。',
	NoteDomainWithoutChainId: '签名没有绑定到某一条链，可能在其他链上被重放。',
	NoteLooksLikeHash: '要签的 32 字节不可读。如果它们是哈希，可能是任何东西的哈希，包括一笔交易。',
	NoteBlindSigning:
		'eth_sign 要求签一段 32 字节，请求无法说明它的含义。JSON-RPC 规范和 geth 在签名前会加上前缀 "\\x19Ethereum Signed Message:\\n32"；有些钱包直接签这些字节，这样签下的原始哈希可能就是一笔交易的哈希。这个钱包是哪一种，从请求里无法确定，这些字节授权了什么也无法确定。',
	NoteDelegatesAccount:
		'这笔交易带有 EIP-7702 委托授权：协议应用的每一份，都会把签名者账户的代码设为所列的合约，之后由那个合约掌控这个账户的一切。每一份是否生效，在它旁边写明。',
	AuthorizationNWouldBeSkipped: '第 {n} 份授权会被协议跳过：{why}。不会因此产生委托。',
	AuthorizationWouldBeSkipped: '这份授权会被协议跳过：{why}。不会因此产生委托。',
	AuthorizationNUndetermined: '第 {n} 份授权：{why}。',
	AuthorizationUndetermined: '{why}。',
	TupleParityNot01: '它的 y parity 是 {parity}，不是 0 或 1',
	TupleHighS: '它的 s 值在曲线阶的上半部分，EIP-7702 拒绝这种签名（EIP-2）',
	TupleRsOutOfRange: '它的 r 或 s 为零，或不小于曲线阶',
	TupleParityInvalid: '它的 y parity 不是 0 或 1',
	TupleNoKey: '它的签名恢复不出任何密钥',
	TupleIncomplete: '它的签名不完整（r、s 和 yParity 都需要）',
	TupleRsTooLong: '它的 r 或 s 超过 32 字节',
	TupleAddressInvalid: '它的地址不是一个地址',
	TupleNoNonce: '请求没有写明它的 nonce，而签名覆盖了 nonce：无法恢复出是谁签的',
	TupleNonceTooLarge: '它的 nonce 超出 64 位',
	TupleNonceMax: '它的 nonce 是 2^64 − 1，EIP-7702 拒绝这个值',
	TupleNoChainId: '请求没有写明它的 chainId，而签名覆盖了 chainId：无法恢复出是谁签的',
	TupleOtherChain: '它是为链 {signed} 签的，而这笔交易在链 {tx} 上',
	TupleChainUnnamed: '它是为链 {signed} 签的，而这笔交易没有写明链',
	AuthorizationDelegateOnEvery: '在所有链（链 ID 0）上委托给 {address}',
	AuthorizationDelegateOnChain: '在链 {id} 上委托给 {address}',
	AuthorizationDelegateOnUnstated: '在未写明的链上委托给 {address}',
	AuthorizationClearOnEvery: '在所有链（链 ID 0）上清除账户的委托（零地址）',
	AuthorizationClearOnChain: '在链 {id} 上清除账户的委托（零地址）',
	AuthorizationClearOnUnstated: '在未写明的链上清除账户的委托（零地址）',
	TupleNonceNotCurrent:
		'它签的 nonce 是 {signed}，而账户在区块 {block} 的 nonce 是 {current}：{sender|true:这笔交易由该账户自己发送，所以这份授权必须带 {need}|false:这份授权必须带 {need}}',
	SiweAccountNotSigner:
		'消息里写的登录账户是 {account}，而请求要 {signer} 来签：签名会是 {signer} 的，签的却是一条写着另一个账户的消息。',
	NoCodeSoNoGrant:
		'在区块 {block}，被调用的地址上没有代码，所以这个调用在那里什么都不会执行，也不会授权或转走任何东西。按它的数据所写的函数来读，它会是：{reading}'
} satisfies Partial<Record<MsgKey, Template>>;

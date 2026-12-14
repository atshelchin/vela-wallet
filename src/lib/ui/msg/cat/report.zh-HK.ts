/**
 * 核心訊息（report）：每個 id 的繁體中文（香港）範本，併入 `ZH_HK`（`../zh-HK.ts`），由其 `satisfies Templates`
 * 確保每個 id 都有譯文。用詞依 zh-HK 詞彙表；槽位旁不手動加空格，由排版處理。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_HK_REPORT = {
	EnvelopeReadAsTransaction: '沒有：因為它有{fields}，所以當作交易讀取',
	EnvelopeReadAsTypedData: '沒有：因為它有{fields}，所以當作 EIP-712 結構化訊息讀取',
	EnvelopeReadAsUserOperation: '沒有：因為它有{fields}，所以當作 ERC-4337 用戶操作讀取',
	EnvelopeReadAsSafeExport: '沒有：因為它有{fields}，所以當作 Safe 交易（Safe 介面匯出的格式）讀取',
	EnvelopeReadAsAuthorization: '沒有：因為它有{fields}，所以當作 EIP-7702 委託授權讀取',
	EnvelopeReadAsAuthorizationList:
		'沒有：因為它有{fields}，所以當作只有一項的 EIP-7702 委託授權列表讀取',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: '未設定',
	ByteCount: '{n}字節',
	ByteCountSelector: '{bytes}（選擇器{selector}）',
	BroadcastNotStated: '未有寫明：單獨一個交易物件不會說明是簽署後發送，還是只簽署',
	BroadcastYes: '是：簽署後發送到網絡',
	BroadcastNo: '否：只簽署；取得簽名的人日後可以自行發送',
	ToNoRecipient: '沒有（沒有接收方欄位）',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '這條鏈的原生代幣{amount}（18 位小數）',
	TxTypeNotStated: '沒有寫明類型，也沒有任何類型專屬的欄位：由錢包決定。',
	TxTypeFromGasPrice: '取自「type」，或取自「gasPrice」。',
	TxTypeFromAccessList: '取自「type」，或取自「accessList」。',
	TxTypeFromFeeFields: '取自「type」，或取自 EIP-1559 的費用欄位。',
	TxTypeFromBlobFields: '取自「type」，或取自 blob 欄位。',
	TxTypeFromAuthorizationList: '取自「type」，或取自委託授權列表。',
	CallSummary: '發往{to} · 金額{value} · 調用數據{calldata}',
	TypedDataFlatV1: '平鋪排列、各自帶有類型的數值列表（v1）',
	SignerNotStated: '未有寫明',
	ContentUtf8Text: 'UTF-8 文字',
	ContentBytesNotText: '不是可讀文字的字節，{bytes}',
	TupleUnsigned: '沒有：這項委託授權尚待簽署',
	SignatureIsAnothers:
		'這項委託授權的簽名恢復出{who}，而不是被要求簽署的帳戶：它委託的是{who}的帳戶。',
	SignedAuthorizationDoes:
		'簽署之後，這項委託授權就成為一項許可：任何持有它的人都可以把它放進一筆 EIP-7702 交易（類型 4），由任何帳戶發送；該交易納入區塊時，協議便把簽署人帳戶的程式碼設為獲委託合約的程式碼，而該程式碼掌控這個帳戶持有的一切，直至另一項委託授權取代它。',
	WhatAcceptsSignature:
		'訊息簽名由接收它的程式碼或服務檢查；請求沒有說明是哪一個，所以未能確定這個簽名會被當作什麼來接受。',
	WhereSignatureUsed:
		'除非訊息文字本身寫明，否則訊息簽名不會與任何網站、合約或鏈綁定；它會在哪裡使用，無法從請求確定。',
	SubmittedNotStated: '未有寫明：這個操作是單獨貼上的',
	SubmittedToBundler: 'eth_sendUserOperation（Bundler RPC）',
	SubmittedAsTypedData: '對這個操作的 EIP-712 簽名',
	TreatedAsUserOperation:
		'主類型{primary}是 ERC-4337 操作的已知簽名格式（EntryPoint v0.8+，或 Safe 的 4337 模組），所以按這個操作將會執行的內容來分類。這只依據類型的名稱和欄位。',
	DeploysAccountYes: '是（已設定 initCode / factory）',
	DeploysAccountEip7702:
		'否：initCode 是 EIP-7702 標記（EntryPoint v0.8+），所以發送方是 EIP-7702 帳戶',
	DeploysAccountNo: '否',
	FactoryChoosesAccount:
		'EntryPoint 會調用工廠合約，並要求它建立的正是這裡寫明的發送方；工廠合約是否照做，取決於其程式碼，而下方的模擬會執行這段程式碼。',
	EntryPointCanonical:
		'這個地址與一個標準的 EntryPoint 部署相符。這條鏈上這個地址的合約是否就是該部署，未有核實。',
	EntryPointUnrecognized:
		'{address}不是任何一個標準的 EntryPoint 部署（v0.6 至 v0.9）。這個操作會由一段這裡未能識別的程式碼驗證。',
	EntryPointNotStated: '請求沒有寫明 EntryPoint，所以其版本不得而知。',
	AccountCallInterpretedByCode:
		'callData 由智能帳戶本身的程式碼解讀，不同的帳戶實現各有不同；只有 ERC-7730 註冊表描述了這個帳戶，下方才會按描述顯示它。',
	BadChecksum:
		'{addresses}（共{n}個）以大小寫混合書寫，卻不符合 EIP-55 校驗和：打錯字或手動修改都可能造成這種情況。地址按其十六進制數字讀取；它是否就是原本想用的地址，不得而知。',
	DuplicateKeys:
		'{keys}（共{n}個）在結構化訊息 JSON 的同一個物件中出現了兩次。解析器會保留其中一個（大多保留後一個，這裡亦然），所以頁面顯示的內容和錢包簽署的內容可能不同。',
	HiddenCharacters:
		'其文字含有{points}：這些字元不可見，或會反轉文字的顯示方向，所以螢幕上顯示的內容可能與實際簽署的不同。',
	NoteParamsSwapped:
		'簽署人地址和數據的位置與該方法的規範相反。錢包會接受這個次序，但規範寫的是相反的次序。',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 不會把簽名綁定到任何應用程式、合約或鏈：任何接受這些欄位的地方，都會接受這個簽名。',
	NoteDomainWithoutChainId: '這個簽名沒有綁定到某一條鏈，可能可以在其他鏈上重放。',
	NoteLooksLikeHash:
		'要簽署的 32 個字節不是可讀內容。如果它們是一個哈希值，可以是任何東西的哈希值，包括一筆交易。',
	NoteBlindSigning:
		'eth_sign 要求簽署 32 個字節，而請求無法顯示其含義。JSON-RPC 規範和 geth 會在簽署前加上「\\x19Ethereum Signed Message:\\n32」；有些錢包則直接簽署這些字節，這樣簽下的原始哈希可以是一筆交易的哈希。這個錢包屬於哪一種，無法從請求確定；這些字節授權了什麼，亦無法確定。',
	NoteDelegatesAccount:
		'這筆交易帶有 EIP-7702 委託授權：協議每套用一項，就會把該項簽署人帳戶的程式碼設為所列的合約，之後由該合約掌控這個帳戶持有的一切。每一項是否套用，已在該項旁邊註明。',
	AuthorizationNWouldBeSkipped: '第{n}項委託授權會被協議略過：{why}。它不會產生任何委託。',
	AuthorizationWouldBeSkipped: '這項委託授權會被協議略過：{why}。它不會產生任何委託。',
	AuthorizationNUndetermined: '第{n}項委託授權：{why}。',
	AuthorizationUndetermined: '{why}。',
	TupleParityNot01: '其 y parity 是{parity}，不是 0 或 1',
	TupleHighS: '其 s 值位於曲線階的上半部分，EIP-7702 不接受這種值（EIP-2）',
	TupleRsOutOfRange: '其 r 或 s 為零，或不小於曲線階',
	TupleParityInvalid: '其 y parity 不是 0 或 1',
	TupleNoKey: '無法從其簽名恢復出任何公鑰',
	TupleIncomplete: '其簽名不完整（r、s 和 yParity 缺一不可）',
	TupleRsTooLong: '其 r 或 s 超出 32 個字節',
	TupleAddressInvalid: '其地址不是有效的地址',
	TupleNoNonce: '請求沒有寫明其 Nonce，而簽名涵蓋 Nonce：無法恢復出簽署人',
	TupleNonceTooLarge: '其 Nonce 超出 64 位整數的範圍',
	TupleNonceMax: '其 Nonce 是 2^64 − 1，EIP-7702 不接受這個值',
	TupleNoChainId: '請求沒有寫明其 chainId，而簽名涵蓋 chainId：無法恢復出簽署人',
	TupleOtherChain: '它是為鏈{signed}簽署的，而這筆交易是在鏈{tx}上',
	TupleChainUnnamed: '它是為鏈{signed}簽署的，而這筆交易沒有寫明鏈',
	AuthorizationDelegateOnEvery: '在所有鏈（鏈 ID 0）上委託給{address}',
	AuthorizationDelegateOnChain: '在鏈{id}上委託給{address}',
	AuthorizationDelegateOnUnstated: '在未寫明的鏈上委託給{address}',
	AuthorizationClearOnEvery: '在所有鏈（鏈 ID 0）上清除帳戶的委託（零地址）',
	AuthorizationClearOnChain: '在鏈{id}上清除帳戶的委託（零地址）',
	AuthorizationClearOnUnstated: '在未寫明的鏈上清除帳戶的委託（零地址）',
	TupleNonceNotCurrent:
		'它簽署的 Nonce 是 {signed}，而帳戶在區塊 {block} 的 Nonce 是 {current}：{sender|true:這筆交易由該帳戶自行發出，所以這份授權必須帶 {need}|false:這份授權必須帶 {need}}',
	SiweAccountNotSigner:
		'訊息寫明的登入帳戶是 {account}，而請求要 {signer} 簽署：簽名會屬於 {signer}，但簽的卻是一則寫有另一個帳戶的訊息。',
	NoCodeSoNoGrant:
		'在區塊 {block}，被調用的地址沒有程式碼，所以這個調用在那裡不會執行任何東西，也不會授權或轉走任何資產。按它的數據所寫的函數來看，它會是：{reading}'
} satisfies Partial<Record<MsgKey, Template>>;

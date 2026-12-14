/**
 * 核心訊息（report）：每個 id 的繁體中文（台灣）範本，關於請求的外層、欄位、授權元組與注意事項。併入 `ZH_TW`
 * （`../zh-TW.ts`），由其 `satisfies Templates` 確保每個 id 都有譯文。本檔只由 zh-TW 的作者編輯（docs/locales.md）。
 */
import type { MsgKey, Template } from '../types.ts';

export const ZH_TW_REPORT = {
	EnvelopeReadAsTransaction: '無：它有{fields}，因此當作交易讀取',
	EnvelopeReadAsTypedData: '無：它有{fields}，因此當作 EIP-712 結構化資料讀取',
	EnvelopeReadAsUserOperation: '無：它有{fields}，因此當作 ERC-4337 使用者操作讀取',
	EnvelopeReadAsSafeExport: '無：它有{fields}，因此當作 Safe 交易（Safe 介面匯出的格式）讀取',
	EnvelopeReadAsAuthorization: '無：它有{fields}，因此當作 EIP-7702 授權讀取',
	EnvelopeReadAsAuthorizationList: '無：它有{fields}，因此當作只含一項的 EIP-7702 授權清單讀取',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: '未設定',
	ByteCount: '{n}位元組',
	ByteCountSelector: '{bytes}（選擇器{selector}）',
	BroadcastNotStated: '未寫明：單獨一個交易物件，不會說明它要送出，還是只簽署',
	BroadcastYes: '是：簽署後送到網路上',
	BroadcastNo: '否：只簽署；拿到它的人之後可以送出',
	ToNoRecipient: '無（沒有接收方欄位）',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '這條鏈的原生代幣，數量{amount}（18 位小數）',
	TxTypeNotStated: '沒有交易類型，也沒有特定類型才有的欄位：由錢包決定。',
	TxTypeFromGasPrice: '取自「type」，或取自「gasPrice」。',
	TxTypeFromAccessList: '取自「type」，或取自「accessList」。',
	TxTypeFromFeeFields: '取自「type」，或取自 EIP-1559 的手續費欄位。',
	TxTypeFromBlobFields: '取自「type」，或取自 blob 欄位。',
	TxTypeFromAuthorizationList: '取自「type」，或取自授權清單。',
	CallSummary: '發送至{to} · 金額{value} · calldata {calldata}',
	TypedDataFlatV1: '扁平的型別值清單（v1）',
	SignerNotStated: '未寫明',
	ContentUtf8Text: 'UTF-8 文字',
	ContentBytesNotText: '不是可讀文字的位元組，{bytes}',
	TupleUnsigned: '無：這個授權元組還沒有簽署',
	SignatureIsAnothers:
		'這個授權元組的簽名還原出的是{who}，不是被要求簽署的帳戶：它委託的是{who}的帳戶。',
	SignedAuthorizationDoes:
		'簽署之後，這個授權元組就是一份許可：任何拿到它的人，都可以把它放進一筆 EIP-7702 交易（類型 4），由任何帳戶送出；協定接著會把簽署者帳戶的程式碼設為被委託方的程式碼，而那段程式碼掌控這個帳戶持有的一切，直到另一份授權取代它。',
	WhatAcceptsSignature:
		'訊息簽名由收到它的程式碼或服務查核；請求沒有說是哪一方，所以無法確定對方會把這個簽名當成什麼來接受。',
	WhereSignatureUsed:
		'除非訊息文字本身寫明，否則訊息簽名不會綁定任何網站、合約或鏈；它會在哪裡被使用，無法從請求確定。',
	SubmittedNotStated: '未寫明：這個操作是單獨貼上的',
	SubmittedToBundler: 'eth_sendUserOperation（Bundler RPC）',
	SubmittedAsTypedData: '對這個操作的 EIP-712 簽名',
	TreatedAsUserOperation:
		'主型別{primary}是 ERC-4337 操作已知的簽署格式（EntryPoint v0.8+，或 Safe 的 4337 模組），因此依這個操作會做什麼來分類。這只依據型別的名稱和欄位。',
	DeploysAccountYes: '是（已設定 initCode / factory）',
	DeploysAccountEip7702:
		'否：initCode 是 EIP-7702 標記（EntryPoint v0.8+），所以發送方是 EIP-7702 帳戶',
	DeploysAccountNo: '否',
	FactoryChoosesAccount:
		'EntryPoint 會呼叫工廠合約，並要求它正好建立這裡寫明的發送方；它是否照做，取決於工廠合約的程式碼，下方的模擬會執行它。',
	EntryPointCanonical:
		'這個地址與某個標準 EntryPoint 部署相同。這條鏈上這個地址的合約是否就是那個部署，沒有查核。',
	EntryPointUnrecognized:
		'{address}不是任何一個標準 EntryPoint 部署（v0.6 到 v0.9）。這個操作會由 Elume 沒有辨識出的程式碼來驗證。',
	EntryPointNotStated: '請求沒有寫明 EntryPoint，所以它的版本不明。',
	AccountCallInterpretedByCode:
		'callData 由智能帳戶的程式碼解讀，不同的帳戶實作各有不同；只有在 ERC-7730 註冊表描述了這種帳戶時，下方才會呈現它。',
	BadChecksum:
		'{addresses}的大小寫混用，卻不符合 EIP-55 檢查碼（共{n}個地址）：打錯字或手動修改都可能造成這種情形。地址依它的十六進位數字讀取；它是不是原本想用的那一個，無法得知。',
	DuplicateKeys:
		'{keys}在結構化資料 JSON 的同一個物件中出現了兩次（共{n}個）。解析器只會保留其中一個（多數保留後面那個，這裡也是），所以頁面顯示的內容和錢包簽署的內容可能不同。',
	HiddenCharacters:
		'它的文字含有{points}：這些字元看不見，或會反轉文字的顯示方向，所以螢幕上顯示的內容可能與實際簽署的不同。',
	NoteParamsSwapped:
		'簽署者地址和資料的順序與這個方法的規格相反。錢包仍會接受這個順序，但規格寫的是相反的順序。',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 不會把簽名綁定到任何應用程式、合約或鏈：任何接受這些欄位的地方，都會接受這個簽名。',
	NoteDomainWithoutChainId: '這個簽名沒有綁定到單一條鏈，可能在其他鏈上被重放。',
	NoteLooksLikeHash:
		'要簽署的 32 位元組無法讀懂。如果它們是雜湊，可能是任何東西的雜湊，包括一筆交易。',
	NoteBlindSigning:
		'eth_sign 要求簽署 32 位元組，而請求無法顯示它們的意義。JSON-RPC 規格和 geth 會在簽署前加上「\\x19Ethereum Signed Message:\\n32」；有些錢包則直接簽署這些位元組，這樣簽下的原始雜湊可能就是某筆交易的雜湊。這個錢包採用哪一種做法，無法從請求確定，這些位元組授權了什麼也無法確定。',
	NoteDelegatesAccount:
		'這筆交易帶有 EIP-7702 授權：協定套用的每一項，都會把它的簽署者帳戶程式碼設為所列的合約，之後由那個合約掌控該帳戶持有的一切。每一項是否會套用，寫在它旁邊。',
	AuthorizationNWouldBeSkipped: '第{n}項授權會被協定略過：{why}。它不會造成任何委託。',
	AuthorizationWouldBeSkipped: '這項授權會被協定略過：{why}。它不會造成任何委託。',
	AuthorizationNUndetermined: '第{n}項授權：{why}。',
	AuthorizationUndetermined: '{why}。',
	TupleParityNot01: '它的 y parity 是{parity}，不是 0 或 1',
	TupleHighS: '它的 s 值落在曲線階的上半部，EIP-7702 會拒絕（EIP-2）',
	TupleRsOutOfRange: '它的 r 或 s 為零，或不小於曲線階',
	TupleParityInvalid: '它的 y parity 不是 0 或 1',
	TupleNoKey: '它的簽名無法還原出任何金鑰',
	TupleIncomplete: '它的簽名不完整（r、s 和 yParity 缺一不可）',
	TupleRsTooLong: '它的 r 或 s 超過 32 位元組',
	TupleAddressInvalid: '它的地址不是有效的地址',
	TupleNoNonce: '請求沒有寫明它的 Nonce，而簽名涵蓋了 Nonce：無法還原出是誰簽署的',
	TupleNonceTooLarge: '它的 Nonce 超出 64 位元',
	TupleNonceMax: '它的 Nonce 是 2^64 − 1，EIP-7702 會拒絕這個值',
	TupleNoChainId: '請求沒有寫明它的 chainId，而簽名涵蓋了 chainId：無法還原出是誰簽署的',
	TupleOtherChain: '它是為鏈{signed}簽署的，而這筆交易是在鏈{tx}上',
	TupleChainUnnamed: '它是為鏈{signed}簽署的，而這筆交易沒有寫明鏈',
	AuthorizationDelegateOnEvery: '在所有鏈（鏈 ID 0）上委託給{address}',
	AuthorizationDelegateOnChain: '在鏈{id}上委託給{address}',
	AuthorizationDelegateOnUnstated: '在未寫明的鏈上委託給{address}',
	AuthorizationClearOnEvery: '在所有鏈（鏈 ID 0）上清除帳戶的委託（零地址）',
	AuthorizationClearOnChain: '在鏈{id}上清除帳戶的委託（零地址）',
	AuthorizationClearOnUnstated: '在未寫明的鏈上清除帳戶的委託（零地址）',
	TupleNonceNotCurrent:
		'它簽署的 Nonce 是 {signed}，而帳戶在區塊 {block} 的 Nonce 是 {current}：{sender|true:這筆交易由該帳戶自己送出，所以這份授權必須帶 {need}|false:這份授權必須帶 {need}}',
	SiweAccountNotSigner:
		'訊息裡寫的登入帳戶是 {account}，而請求要 {signer} 來簽署：簽名會是 {signer} 的，簽的卻是一則寫著另一個帳戶的訊息。',
	NoCodeSoNoGrant:
		'在區塊 {block}，被呼叫的地址上沒有程式碼，所以這個呼叫在那裡什麼都不會執行，也不會授權或轉走任何資產。依它的資料所寫的函式來看，它會是：{reading}'
} satisfies Partial<Record<MsgKey, Template>>;

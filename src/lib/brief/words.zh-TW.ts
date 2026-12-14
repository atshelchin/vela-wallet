/**
 * 簡易模式的繁體中文（台灣）：每一句、每條說明和條件都是一個範本（src/lib/locale/text/template.ts），由 `variants.ts`
 * 選用並填值。視角選擇（`{@who|signer:…|observer:…}`）對準備簽署的人說，或描述一筆已發送的交易（發送方）。
 * 本檔只由繁體中文（台灣）的作者編輯（docs/locales.md）。
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_ZH_TW = {
	w: {
		noone: '這裡沒有列出的地址（見第①步）',
		tokens: '代幣',
		you: '{@who|signer:你|observer:發送方}',
		yourAccount: '{@who|signer:你的帳戶|observer:發送方的帳戶}',
		balanceAt:
			'{@who|signer:{owned|true:{owner}|false:你}持有的{all|true:全部|false:}代幣{at}|observer:{owned|true:{owner}|false:發送方}持有的{all|true:全部|false:}代幣{at}}',
		assets: '資產',
		thisAccount: '{safe|true:這個 Safe|false:這個帳戶}',
		nativeNote: '原生代幣：這條鏈本身的代幣（未指定網路）',
		prose: '{text}（原文）',
		sep: ' · ',
		contains: '它包含的內容（都不會發生）：',
		notHappening: '這是請求想做的事；在這次模擬中沒有發生',
		customError: '自訂錯誤{name}',
		near: '{hasDiff|true:{near}（{diff}）|false:{near}}',
		nearDiff: '{less|true:少|false:多}{units}{wei|true: wei|false:個最小單位}',
		callIndex: '第{n}個呼叫',
		verbatim: '{text}（原文）',
		owned: '{owner}的{asset}',
		yours: '{@who|signer:你的{asset}|observer:發送方的{asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits}{hasAsset|true:（{asset}的原始單位）|false:（原始單位）}',
		unlimited: '無上限',
		safe: 'Safe {address}',
		tokenPending: '某個代幣（正在讀取名稱）',
		tokenAt: '地址{address}的代幣',
		tokensAt: '地址{address}的代幣',
		describedBy:
			'依據{hasOwner|true:{owner}|false:未具名的發布者}{via|true:為這個代理合約背後的實作合約|false:}發布的 ERC-7730 描述檔 · {attested|true:已附證明|false:未附證明}',
		field: '{label}：{value}',
		unresolved: '單位無法確定（原始數值{raw}）',
		undisplayed: '描述檔沒有顯示的參數：{names}',
		notEffective: '目前不會生效',
		controlAny: '控制設定',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:以 DELEGATECALL 呼叫{target}{named|true:，{name}|false:}|named:呼叫{target}的{name}|selector:呼叫{target}，依選擇器判讀為{name}|other:呼叫{target}}',
		payment: '{amount}付給{to}',
		payments: '{list}{hasMore|true:；另有{more}筆|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:，另有{more}組}',
		proceed: '{amount}{hasShare|true:（{share}）|false:}付給{to}',
		itemsAbove: '上面列出的資產',
		aSource: '某個來源',
		explorerName: '{name}（區塊鏈瀏覽器給它的名稱）',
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
			'{@who|signer:你授權{whom}最多動用{owned|true:{owner}|false:你}的{amount}，實際上等於額度無上限。|observer:這筆交易授權{whom}最多動用{owned|true:{owner}|false:發送方}的{amount}，實際上等於額度無上限。}',
		upToCapped:
			'{@who|signer:你授權{whom}最多動用{owned|true:{owner}|false:你}的{amount}。|observer:這筆交易授權{whom}最多動用{owned|true:{owner}|false:發送方}的{amount}。}',
		unlimitedAll:
			'{@who|signer:你授權{whom}動用{unnamed|true:{balance}|false:{asset}}，額度無上限。|observer:這筆交易授權{whom}動用{unnamed|true:{balance}|false:{asset}}，額度無上限。}',
		upToAll:
			'{@who|signer:你授權{whom}動用{unnamed|true:{balance}|false:{asset}}{hasAmount|true:，額度無上限|false:}。|observer:這筆交易授權{whom}動用{unnamed|true:{balance}|false:{asset}}{hasAmount|true:，額度無上限|false:}。}',
		allNote: '數量{amount}',
		all: '{@who|signer:你授權{whom}轉移{unnamed|true:{balance}|false:{asset}，不限數量}。|observer:這筆交易授權{whom}轉移{unnamed|true:{balance}|false:{asset}，不限數量}。}',
		onceAny:
			'{@who|signer:你授權{whom}取走{asset}，數量不限，只能使用一次。|observer:這筆交易授權{whom}取走{asset}，數量不限，只能使用一次。}',
		onceUpTo:
			'{@who|signer:你授權{whom}從{owned|true:{owner}|false:你}那裡取走最多{amount}，只能使用一次。|observer:這筆交易授權{whom}從{owned|true:{owner}|false:發送方}那裡取走最多{amount}，只能使用一次。}',
		once: '{@who|signer:你授權{whom}取走{asset}，只能使用一次。|observer:這筆交易授權{whom}取走{asset}，只能使用一次。}',
		revokeNote: '授權額度改為{amount}',
		revoke:
			'{@who|signer:你撤銷{whom}動用{asset}的授權。|observer:這筆交易撤銷{whom}動用{asset}的授權。}'
	},
	run: {
		unread: '未能讀取{token}的餘額',
		balances: '餘額：{list}',
		changesInAll: '共{n}項變化',
		changesIn: '這些是{owner}的變化',
		controlAny: '這會改變某個帳戶執行的程式碼，或改變帳戶的管理者',
		grants: '共{n}項授權',
		grant:
			'授權已生效：{hasSpender|true:{spender}可以動用|false:被授權方可以動用}{unlimited|true:{hasSymbol|true:{symbol}|false:代幣}，額度無上限|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:代幣}}}',
		readBack: '模擬後讀到的授權額度：{amount}',
		revocations: '共{n}項撤銷',
		revoked:
			'授權已撤銷：{hasSpender|true:{spender}|false:被授權方}不能再動用{hasSymbol|true:{symbol}|false:這個代幣}',
		nonce:
			'授權序號{n}：{used|yes:已經用過（這個簽名無法再使用）|no:尚未使用|other:無法確定是否已使用}'
	},
	order: {
		toYou: '{@who|signer:{n}項付給你|observer:{n}項付給發送方}',
		toOthers: '{n}項付給其他地址',
		pays: '成交的一方需支付{n}項{hasSplit|true:：{split}|false:}',
		paysSplit: '成交的一方需支付：{split}'
	},
	limits: {
		inlineReason: 16
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner}會把|false:你要把}{what}轉給{to}。|observer:{owned|true:{owner}把|false:這筆交易把}{what}轉給{to}。}',
		ReceiveAsset:
			'{@who|signer:{hasFrom|true:你會從{from}收到{what}|false:你會收到{what}}。|observer:{hasFrom|true:這筆交易讓發送方從{from}收到{what}|false:這筆交易讓發送方收到{what}}。}',
		SwapOther: '另一種代幣',
		SwapVia: '透過{via}',
		Swap: '{@who|signer:你要把{give}兌換成{get}。|observer:這筆交易把{give}兌換成{get}。}',
		Order:
			'{@who|signer:你要下一筆訂單：賣出{give}{hasGet|true:，換取{get}|false:}。|observer:這筆交易下了一筆訂單：賣出{give}{hasGet|true:，換取{get}|false:}。}',
		OrderManyItemsFrom: '{kinds}個系列共{items}件資產',
		OrderManyItems: '{items}件資產',
		OrderManyAmong: '其中包括{asset}',
		OrderMany:
			'{@who|signer:你要下一筆訂單：一次賣出{what}{hasGet|true:，總共換取{get}|false:}。|observer:這筆交易下了一筆訂單：一次賣出{what}{hasGet|true:，總共換取{get}|false:}。}',
		HandControl:
			'{@who|signer:你要把{hasWhose|true:{whose}|false:這個帳戶}的控制權交給{to}。|observer:這筆交易把{hasWhose|true:{whose}|false:這個帳戶}的控制權交給{to}。}',
		NameDelegate:
			'{@who|signer:你要讓{controller}代表{hasWhose|true:{whose}|false:你}在{hasScope|true:{scope}|false:某個合約}中操作{hasAmount|true:，額度最多{amount}|false:}。|observer:這筆交易讓{controller}代表{hasWhose|true:{whose}|false:發送方}在{hasScope|true:{scope}|false:某個合約}中操作{hasAmount|true:，額度最多{amount}|false:}。}',
		DelegateAccountThis: '這個帳戶',
		DelegateAccount:
			'{@who|signer:你要把{whose}的控制權交給{delegate}的程式碼{hasN|true:（共{n}項授權）|false:}{hasBefore|true:，取代目前正在執行的{before}程式碼|false:}。|observer:這筆交易把{whose}的控制權交給{delegate}的程式碼{hasN|true:（共{n}項授權）|false:}{hasBefore|true:，取代目前正在執行的{before}程式碼|false:}。}',
		AuthorizeTransfer:
			'{@who|signer:你要簽署一份轉帳授權（EIP-3009）：允許把{hasOwner|true:{owner}的|false:}{hasGive|true:{give}|false:代幣}轉給{to}，只能使用一次{ends|true:，在{until}之前有效|false:，永不到期}{hasBy|true:，而且只有{by}能提交|false:}。|observer:簽署者簽署一份轉帳授權（EIP-3009）：允許把{hasOwner|true:{owner}的|false:}{hasGive|true:{give}|false:代幣}轉給{to}，只能使用一次{ends|true:，在{until}之前有效|false:，永不到期}{hasBy|true:，而且只有{by}能提交|false:}。}',
		CancelAuthorization:
			'{@who|signer:你要以簽名取消一份尚未使用的轉帳授權（EIP-3009）：取消之後，那份授權就不能再使用。|observer:簽署者以簽名取消一份尚未使用的轉帳授權（EIP-3009）：取消之後，那份授權就不能再使用。}',
		SignForContract:
			'這是給{hasVerifier|true:{verifier}|false:某個合約}的{hasType|true:{type}|false:}簽名；對方拿到簽名之後會做什麼，這裡沒有讀取。',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:這個 Safe}會把這則{hasType|true:{type}|false:}訊息視為已簽署{hasThreshold|true:（門檻{threshold}{hasOwners|true:，共{owners}位擁有者|false:}）|false:}。',
		DescribedMessageUnread:
			'{@who|signer:你要簽署一則{hasVerifier|true:給{verifier}的|false:}{hasType|true:{type}|false:}訊息；誰會接受這則訊息、接受之後會做什麼，Elume 無法判斷。|observer:簽署者簽署一則{hasVerifier|true:給{verifier}的|false:}{hasType|true:{type}|false:}訊息；誰會接受這則訊息、接受之後會做什麼，Elume 無法判斷。}',
		PrimaryTypeNote: '主要類型{type}',
		DescribedMessage:
			'描述檔將這個簽名解讀為「{title}」{hasVerifier|true:，由{verifier}驗證|false:}。',
		ValueWord: '原生代幣',
		ValueToPrecompile:
			'{@who|signer:你要把{what}轉給預編譯合約{precompile}：這個地址執行的是鏈內建的程式碼，任何人都無法在這個地址部署程式碼，轉進去的資產也拿不回來。|observer:這筆交易把{what}轉給預編譯合約{precompile}：這個地址執行的是鏈內建的程式碼，任何人都無法在這個地址部署程式碼，轉進去的資產也拿不回來。}',
		Precompile:
			'對方是預編譯合約{precompile}：這個地址執行的是鏈內建的程式碼，任何人都無法在這個地址部署程式碼，轉進去的資產也拿不回來。',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:你要讓{hasWhose|true:{whose}|false:你的帳戶}以自己的身分執行{code}的程式碼{hasGive|true:，並附帶{give}|false:}。|observer:這筆交易讓{hasWhose|true:{whose}|false:發送方的帳戶}以自己的身分執行{code}的程式碼{hasGive|true:，並附帶{give}|false:}。}',
		CallAs:
			'{@who|signer:{hasWhose|true:你要讓{whose}呼叫{to}|false:你要呼叫{to}}{hasGive|true:，並附帶{give}|false:}。|observer:{hasWhose|true:這筆交易讓{whose}呼叫{to}|false:這筆交易呼叫{to}}{hasGive|true:，並附帶{give}|false:}。}',
		CallUnknown:
			'{@who|signer:你要呼叫{to}；Elume 未能確定這次呼叫的作用。|observer:這筆交易呼叫{to}；Elume 未能確定這次呼叫的作用。}',
		CallFunction:
			'{@who|signer:{hasFn|true:你要呼叫{to}的{fn}。|false:你要呼叫{to}。}|observer:{hasFn|true:這筆交易呼叫{to}的{fn}。|false:這筆交易呼叫{to}。}}',
		Deploy:
			'{@who|signer:你要部署一個新合約{hasTarget|true:：{target}|false:}。|observer:這筆交易部署一個新合約{hasTarget|true:：{target}|false:}。}',
		SignInSite: '某個網站',
		SignIn:
			'{@who|signer:{hasHost|true:你要登入{site}，但訊息中的 URI 位於{host}：這次登入的對象其實是{host}。|false:你要登入{site}。}|observer:{hasHost|true:簽署者登入{site}，但訊息中的 URI 位於{host}：這次登入的對象其實是{host}。|false:簽署者登入{site}。}}',
		SignMessageNote: '誰會接受這個簽名、拿它做什麼，Elume 無法確定',
		SignMessage:
			'{@who|signer:你要簽署一則訊息{hasVerifier|true:，由{verifier}驗證|false:}。|observer:簽署者簽署一則訊息{hasVerifier|true:，由{verifier}驗證|false:}。}',
		SignRawHashNote:
			'這段資料可能是一筆交易或一筆 Safe 交易的雜湊：簽署它，可能就等於同意執行那筆交易',
		SignRawHash:
			'{@who|signer:你要簽署一段 32 位元組的原始資料。|observer:簽署者簽署一段 32 位元組的原始資料。}',
		Hook: '訂單成交時，也會呼叫{target}。',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account}|false:你的錢包}不會轉出任何資產。|observer:{hasAccount|true:{account}|false:發送方的錢包}沒有轉出任何資產。}',
		RevertsCall: '第{n}個呼叫失敗',
		Reverts: '依目前鏈上狀態模擬，這筆交易會失敗{short|true:：{why}|false:}。',
		Refused: '依目前鏈上狀態，EntryPoint 會拒絕這個操作。',
		SkippedAuthorization:
			'網路會略過這項{hasBy|true:由{by}簽署的|false:}委託：這項委託不會生效{hasReason|true:（{reason}）|false:}。',
		ExpiredNote: '已於{time}到期',
		Expired: '這個簽名已經過期，無法再使用。',
		DomainMismatch:
			'這個代幣不會接受這個簽名：代幣合約的簽名域雜湊（domain separator）和簽名裡用的不一樣。',
		NonceUsed: '這個簽名的序號已經用過：依目前鏈上狀態，這個簽名無法使用。',
		NotYetEffective: '這個簽名目前還不會生效{hasReason|true:：{reason}|false:}。',
		CanMoveOnlyAsNote: '授權額度{amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender}{hasRole|true:{role}|false:不會自行動用你的資產}。|observer:{spender}{hasRole|true:{role}|false:不會自行動用發送方的資產}。}',
		CanTakeAllUntilRevokedAt:
			'{spender}隨時可以轉走{balance}{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender}隨時可以轉走{owned|true:{owner}|false:你}全部的{symbol}{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。|observer:{spender}隨時可以轉走{owned|true:{owner}|false:發送方}全部的{symbol}{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。}',
		CanTakeUpToUntil:
			'{@who|signer:在這項授權有效期間，{spender}最多可以從{owned|true:{owner}|false:你}那裡轉走{what}。|observer:在這項授權有效期間，{spender}最多可以從{owned|true:{owner}|false:發送方}那裡轉走{what}。}',
		RevokedCannotMoveAt: '撤銷之後，{whom}就不能再動用{balance}。',
		RevokedCannotMove:
			'{@who|signer:撤銷之後，{whom}就不能再動用{owned|true:{owner}|false:你}的{symbol}。|observer:撤銷之後，{whom}就不能再動用{owned|true:{owner}|false:發送方}的{symbol}。}',
		CounterpartyUnnamed: 'Elume 不認得{subject}：沒有可用的名稱。',
		NoCodeNowMany:
			'{n}個地址在這個區塊還沒有合約程式碼；之後仍可能有人在這些地址部署程式碼，Elume 無法得知會是什麼。',
		NoCodeNow:
			'{subject}在這個區塊還沒有合約程式碼；之後仍可能有人在這個地址部署程式碼，Elume 無法得知會是什麼。',
		FirstSeenAt: '最早出現於{time}',
		BlockReadAt: '這個區塊：{time}',
		NewUnlistedSeen:
			'對方{subject}不在任何清單上；這個地址最早出現在這個區塊之前{blocks}個區塊{hasAbout|true:（約{about}）|false:}，找不到建立紀錄。',
		NewUnlisted:
			'對方{subject}是在這個區塊{age|unknown:之前不久|zero:之前不到一天|other:的{days}天前}才部署的，不在任何清單上。',
		DelegatedAccountOther: '另一個地址',
		DelegatedAccount: '{subject}是一個已把程式碼委託給{to}的帳戶。'
	},
	role: {
		'Amount.Give': '付出{v}',
		'Amount.Get': '換得{v}',
		'Amount.Permitted': '授權額度{v}',
		'Amount.Min': '至少{v}（合約參數設定的最少收到數量）',
		'Amount.Max': '最多付出{v}',
		'Amount.Quoted': '報價{v}',
		'Amount.Total': '合計{v}',
		'Asset.Give': '付出{v}',
		'Asset.Get': '換得{v}',
		'Asset.Permitted': '涉及{v}',
		'Party.Spender': '被授權方{v}',
		'Party.Recipient': '接收方{v}',
		'Party.Sender': '發送方{v}',
		'Party.Operator': '操作方{v}',
		'Party.Delegate': '被委託方{v}',
		'Party.Controller': '取得控制權：{v}',
		'Party.Target': '呼叫{v}',
		'Party.Via': '透過{v}',
		'Party.Verifier': '由{v}驗證',
		'Party.Site': '網站{v}',
		'Party.Scope': '在{v}中',
		'Party.Subject': '關於{v}',
		'Party.PreviousDelegate': '取代目前的被委託方{v}',
		'Account.Owner': '帳戶：{v}',
		'Account.Signer': '簽署者{v}',
		'Time.Expires': '{v}到期',
		'Time.UsableUntil': '簽名可用至{v}',
		'Time.ReadAt': '讀取於{v}',
		'Time.FirstSeen': '最早出現於{v}',
		'Time.BlockRead': '這個區塊：{v}',
		'Count.Members': '共{v}項',
		'Count.Items': '{v}件',
		'Count.Collections': '{v}個系列',
		'Text.Reason': '原因：{v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': '委託給{v}',
		'Text.EventAmount': '事件記錄的數量為{v}',
		'Count.CallIndex': '第{v}個呼叫',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: '參數：{v}',
		NotRun: '未模擬：{v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v}個參數',
		'Count.Changes': '{v}項變化',
		'Count.CodeRead': '讀取了{v}個合約的程式碼',
		'Count.Calls': '{v}個呼叫',
		'Count.Statements': '{v}項說明',
		'Count.Descriptors': '{v}份 ERC-7730 描述檔',
		'Count.Generic': '{v}項通用限制',
		'Count.Others': '另有{v}項操作，見下方步驟',
		Proceeds: '所得去向：{v}',
		'Text.Function': '函式{v}',
		'Text.Change': '變化{v}',
		'Text.Selector': '選擇器{v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v}項代幣自稱的資訊',
		'Count.Consideration': '要求支付{v}項',
		'Count.ConsiderationToOfferer': '{@who|signer:其中{v}項付給你|observer:其中{v}項付給發送方}',
		'Count.ConsiderationToOthers': '其中{v}項付給其他人',
		'Count.FirstSeenBlocks': '最早出現在{v}個區塊之前；找不到建立紀錄',
		'Text.PrimaryType': '主要類型{v}',
		InnerCall: 'Safe 交易：{v}',
		SafeVersion: '{v}',
		Balance: '餘額變化：{v}',
		BalanceUnread: '未能讀取{v}的餘額',
		'Count.AgeDays': '在這個區塊的{v}天前部署',
		Payments: '各筆付款：{v}',
		Gives: '付出{v}',
		Control: '控制：{v}',
		ControlWrite: '{v}',
		Allowances: '各項：{v}',
		Described: '依描述檔：{v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v}在這個區塊沒有程式碼',
		CurrentNonce: 'Safe 目前的序號是{v}',
		AuthorizationNonce: '授權序號{v}',
		'Party.Caller': '只有{v}能提交',
		'Time.UsableFrom': '{v}起可用',
		'Count.Contracts': '{v}個合約',
		Precompile: '預編譯合約{v}',
		'Text.UriHost': '它的 URI 位於{v}',
		'Count.Threshold': '需要{v}個簽名',
		'Count.Owners': '{v}位擁有者',
		'Count.Specific': '{v|=0:沒有只與這筆請求相關的未知項目|other:{v}項只與這筆請求相關的未知項目}',
		'Count.Cited': '{v|=0:總覽沒有引用其中任何一項|other:總覽引用了其中{v}項}'
	},
	notRun: {
		NoNetwork: '沒有選擇網路',
		Pending: '仍在執行中',
		Failed: '無法完成（某項讀取失敗，或某項檢查中止）',
		NotRunnable: '這不是可以執行的呼叫',
		Inconclusive: '無法確定結果'
	},
	namedBy: {
		ElumeTable: '函式和參數依 Elume 的函式表判讀',
		SignatureDatabase: '函式名稱是依公開的簽名資料庫推測的',
		ChannelAbi: '函式和參數依某個來源提供的 ABI 判讀',
		ReproducedAbi: '函式和參數依在這裡重現的原始碼判讀',
		ListedCode: '函式和參數依 Elume 收錄的合約判讀'
	},
	validation: {
		InsufficientFunds: '發送方的餘額不足以支付這筆交易',
		Nonce: '交易的序號不符',
		GasLimit: 'Gas 上限設得太低',
		Other: '網路在執行前就拒絕了這筆交易'
	},
	skip: {
		BadSignature: '這項委託的簽名對應不到任何金鑰',
		WrongNonce: '這項委託的序號不符',
		WrongChain: '這項委託指定的鏈不符',
		NonceOrCode: '這項委託的序號不符，或簽署的帳戶已經有其他程式碼',
		NotDetermined: '無法確定原因',
		Other: '原因請見進階模式'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:你還沒有授權 Permit2 動用這個代幣|observer:發送方還沒有授權 Permit2 動用這個代幣}',
		NoApprovalToConduit: '要賣出的資產還沒有授權給 Seaport（或它的 conduit 合約）',
		NotOwner: '簽署的地址並不持有這些資產',
		EarlierNonce: '還有一個序號更早的簽名尚未使用'
	},
	outcome: {
		NonceUsed: '簽名的序號已經用過',
		Expired: '簽名已經過期',
		Skipped: '這項委託會被略過',
		DomainMismatch: '代幣的簽名域雜湊和簽名裡用的不一樣',
		NotYetEffective: '簽名目前還不會生效',
		Refused: 'EntryPoint 會拒絕這個操作',
		Reverts: '交易會失敗'
	},
	control: {
		Implementation: '它執行的程式碼',
		Owner: '擁有權',
		Owners: '擁有者名單',
		Threshold: '簽署門檻',
		Module: '模組',
		Guard: '守衛合約',
		FallbackHandler: '後備處理器',
		Delegate: '被委託方的權限',
		Admin: '管理員權限',
		Role: '角色',
		Assets: '資產',
		Settings: '設定'
	},
	controlSlot: {
		SafeImplementation: '實作合約',
		Eip1967Implementation: '實作合約',
		Eip1967Admin: '管理員',
		Eip1967Beacon: '信標合約'
	},
	controlEvent: {
		OwnershipTransferred: '擁有權',
		OwnershipTransferStarted: '待接手的擁有者',
		AdminChanged: '管理員',
		Upgraded: '實作合約',
		BeaconUpgraded: '信標合約',
		RoleGranted: '角色',
		RoleRevoked: '角色',
		AddedOwner: '擁有者名單',
		RemovedOwner: '擁有者名單',
		ChangedThreshold: '簽署門檻',
		ChangedMasterCopy: '實作合約',
		EnabledModule: '模組',
		DisabledModule: '模組',
		ChangedGuard: '守衛合約',
		ChangedFallbackHandler: '後備處理器'
	},
	condition: {
		InThisSimulation: '在這次模擬中',
		NotOnThisState: '依目前鏈上狀態不會發生',
		IfUnitIsReceivedToken:
			'這裡把最少收到數量當作以收到的代幣計算：只有合約的這個參數確實以這種代幣為單位時，才成立',
		AssetsBelongTo:
			'{@who|signer:這些資產屬於{hasAccount|true:{account}|false:另一個帳戶}，不是你的|observer:這些資產屬於{hasAccount|true:{account}|false:另一個帳戶}，不是發送方的}',
		OnlyOnceExecuted:
			'光是簽署，鏈上不會有任何變動；要等{hasKind|true:{kind}|false:帳戶}執行之後才會生效',
		AsOfBlock: '在區塊{block}時',
		NoCodeAtThisBlock: '之後仍可能有人在這個地址部署程式碼',
		RawUnits: '原始單位：沒有套用代幣的小數位數',
		PerElumeList: '名稱和小數位數來自 Elume 的代幣清單；尚未向代幣合約本身讀取',
		OnlyWithZoneApproval:
			'只有掛單方本人，或{hasZone|true:{zone}|false:指定的 zone 合約}同意的人，才能成交',
		NotStatedWhetherSent: '貼上的內容沒有說明它是已發送的交易，還是只是簽名',
		UsableUntil: '{never|true:這個簽名永不到期|false:簽名可用至{time}}',
		AmountsDiffer: '實際轉出的數量和請求的數量略有不同',
		OnlyIfItBecomesEffective: '要等簽名生效之後{hasReason|true:（目前：{reason}）|false:}',
		AcceptsAnyAmount: '最少收到數量是零：收到多少都接受',
		FeesAside: '不含手續費',
		PerChannelAbi: '依{hasChannel|true:{channel}|false:某個來源}提供的 ABI 判讀',
		PerChainDirectory: '網路名稱和原生代幣來自鏈目錄（第三方的說法）',
		DelegationStays:
			'呼叫會失敗，但委託仍會生效：帳戶之後會執行{hasDelegate|true:{delegate}|false:被委託方}的程式碼',
		AlreadyExpired: '這項授權額度已經過期{hasAt|true:（{at}）|false:}：無法再使用',
		AmountIsWholeBalance:
			'{@who|signer:這是{you|true:你|false:付款方}當時的全部餘額{hasBlock|true:（區塊{block}）|false:}|observer:這是{you|true:發送方|false:付款方}當時的全部餘額{hasBlock|true:（區塊{block}）|false:}}',
		PerTokenEvent: '依據代幣{hasToken|true:{token}|false:}自己發出的事件，不是讀取代幣的狀態',
		SignInNoExpiration: '訊息沒有寫明到期時間：它沒有寫出這次登入何時結束',
		SignInDomainNotChecked:
			'訊息裡寫的網站只是訊息自己的說法：實際是哪個網站在請求，只有錢包看得到',
		SignInAccountNotSigner:
			'{@who|signer:訊息寫明登入的帳戶是{account}，不是你|observer:訊息寫明登入的帳戶是{account}，不是發送方}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 是許多應用程式共用的授權合約：它只會在你給某個應用程式的授權額度或 Permit 簽名範圍內（包括先前給過的），替那個應用程式動用你的{asset}。|observer:Permit2 是許多應用程式共用的授權合約：它只會在發送方給某個應用程式的授權額度或 Permit 簽名範圍內（包括先前給過的），替那個應用程式動用發送方的{asset}。}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router 是 Uniswap 的交易路由合約：它只會在你送出的交易中動用你的代幣，而且只動用那筆交易要求的數量。|observer:Universal Router 是 Uniswap 的交易路由合約：它只會在發送方送出的交易中動用發送方的代幣，而且只動用那筆交易要求的數量。}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly 是 Safe 的批次工具：它只會依序執行這些呼叫，不會以 Safe 的身分執行其他程式碼。',
		CowRelayerOnlyForSettlement:
			'{@who|signer:這是 CoW Protocol 的 vault relayer：只有在 CoW 結算你簽署的訂單時，它才會動用你的{asset}。|observer:這是 CoW Protocol 的 vault relayer：只有在 CoW 結算發送方簽署的訂單時，它才會動用發送方的{asset}。}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:不會自行拿走你的{asset}：只有你另外在 Permit2 裡授權某個應用程式（授權額度或 Permit 簽名），它才會替那個應用程式轉出，而且不超過你在那裡給的額度|observer:不會自行拿走發送方的{asset}：只有發送方另外在 Permit2 裡授權某個應用程式（授權額度或 Permit 簽名），它才會替那個應用程式轉出，而且不超過發送方在那裡給的額度}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:只會在你送出的交易中動用你的代幣，而且只動用那筆交易要求的數量|observer:只會在發送方送出的交易中動用發送方的代幣，而且只動用那筆交易要求的數量}',
		MultiSendCallOnlyCallsOnly: '只會依序執行這些呼叫，不會以 Safe 的身分執行其他程式碼',
		CowRelayerOnlyForSettlement:
			'{@who|signer:只有在 CoW 結算你簽署的訂單時，才會動用你的{asset}|observer:只有在 CoW 結算發送方簽署的訂單時，才會動用發送方的{asset}}'
	},
	revertKind: {
		ErrorString: '合約回傳的原因是{t}',
		CustomError: '合約執行失敗，自訂錯誤為{t}',
		Panic: '合約發生 panic（{t}）',
		Halt: '執行中止（{t}）',
		NoData: '合約執行失敗，沒有提供原因',
		Validation: '{t}',
		Other: '{t}（原文）'
	},
	codeRead: {
		Verified: '程式碼已查核：與這個協定公開發布的版本一致',
		Rpc: '程式碼是從鏈上讀取的',
		Claim: '程式碼資訊來自第三方的說法'
	},
	known: {
		matches: '對方是{name} · 程式碼與公開發布的一致',
		differs: 'Elume 的清單把這個地址列為{name}，但這裡讀到的程式碼和紀錄中的不一致。',
		notRead: '對方是 Elume 清單上的{name} · 這次沒有查核它的程式碼',
		noHash: '對方是 Elume 清單上的{name} · 沒有可以比對的程式碼紀錄',
		source:
			'對方自稱{name} · 名稱來自它的原始碼（{reproduced|true:已在這裡重現|false:依據 Sourcify}）',
		onList:
			'對方是{name} · 名稱來自{lists|=0:某份清單|other:{named|true:{names}|false:清單{names}}}，是{hasPubs|true:{pubs}|false:清單發布者}的說法'
	},
	tag: {
		Listed: '{matches|true:〔已收錄的協定〕|false:〔已收錄，但程式碼不一致〕}',
		NamedBySource: '〔名稱來自原始碼〕',
		OnList: '〔名稱來自清單〕',
		Unnamed: '〔Elume 不認得〕'
	},
	tagNote: {
		Listed: '{matches|true:對方：Elume 收錄的協定|false:對方：Elume 有收錄，但程式碼不一致}',
		NamedBySource: '對方：名稱來自它的原始碼',
		OnList:
			'對方：名稱來自{hasLists|true:{named|true:{lists}|false:清單{lists}}|false:某份清單}（清單發布者的說法）',
		Unnamed: '對方：Elume 不認得的地址'
	},
	namedByChannel: '函式和參數依{channel}提供的 ABI 判讀',
	source:
		'{standing|Reproduced:原始碼來自{channel}，已在這裡重現|ChannelSays:原始碼來自{channel}|NotFound:找不到原始碼|other:沒有檢查原始碼}',
	allowance: {
		token: '{unnamed|true:地址{at}的代幣|false:{symbol}}',
		expired: '已過期（{time}）',
		never: '永不到期',
		until: '{time}到期'
	},
	compared: {
		same: '推斷：模擬中實際收到{received}；如果{argument}也以這種代幣計算，它要求至少{least}{scaled|true:（{argument}寫的{rawLeast}是同一個數，只是以代幣的最小單位表示）|false:}{hasShort|true:，也就是還差{short}|false:}',
		other:
			'模擬中收到{received}：{hasShort|true:比請求要求的最少{least}還少{short}|false:少於請求要求的最少{least}}{scaled|true:（{argument}寫的{rawLeast}是同一個數，只是以代幣的最小單位表示）|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:依合約發出的事件：|false:}',
		of: '{@who|signer:{yours|true:你的帳戶|false:{account}}的{slot}|observer:{yours|true:發送方的帳戶|false:{account}}的{slot}}',
		add: '{lead}{hasV|true:{account}把{v}加入{slot}|false:{of}新增一名成員}',
		remove: '{lead}{hasV|true:{account}把{v}從{slot}中移除|false:{of}移除一名成員}',
		transfer:
			'{lead}{of}{state|both:從{before}轉移給{after}|after:轉移給{after}|before:不再屬於{before}|other:已轉移}',
		grant: '{lead}{account}{hasV|true:把{role}授予{v}|false:授予{role}}',
		revoke: '{lead}{account}{hasV|true:撤銷{v}的{role}|false:撤銷{role}}',
		change:
			'{lead}{of}{state|both:從{before}變為{after}|after:變為{after}|before:不再是{before}|other:有所變更}',
		role: '{hasRole|true:角色{role}|false:某個角色}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:有一份附有證明的 ERC-7730 描述檔說明這次呼叫|false:註冊表中有一份未附證明的 ERC-7730 描述檔說明這次呼叫}',
		descriptorTemplate: '依函式選擇器套用 ERC-20 範本判讀這次呼叫',
		descriptorListedToken: '代幣清單提供代幣名稱，再以 ERC-20 範本判讀這次呼叫',
		descriptorNone: '註冊表中沒有適用的 ERC-7730 描述檔',
		descriptorNotRead: '沒有取得 ERC-7730 描述檔',
		descriptor: '一份 ERC-7730 描述檔',
		sourceReproduced: '原始碼來自{channel}，已在這裡重現',
		sourceChannel: '{channel}提供了它的原始碼',
		sourceNotFound: '找不到公開的原始碼',
		sourceNotChecked: '沒有檢查它的原始碼',
		source: '它的原始碼',
		name: {
			ContractName: '原始碼中的合約名稱是{name}',
			SelfDeclared: '它自稱{name}',
			Ens: '它的 ENS 名稱是{name}',
			KnownProtocol: '它的名稱是{name}',
			ExplorerName: '區塊鏈瀏覽器稱它為{name}（這是瀏覽器的說法，未經查核）'
		},
		nameOther: '它的名稱是{name}',
		listsBlocked: '它在封鎖清單上：{names}',
		listsOn: '{names}收錄了它',
		coverage: {
			OnNoList: '已查詢的清單都沒有收錄它',
			NotOnLoadedLists: '已載入的清單都沒有收錄它',
			NoListEnabled: '沒有啟用任何清單',
			Listed: '有清單收錄它'
		},
		coverageOther: '有清單收錄它',
		tokensNameThemselves: '{n}個代幣的名稱只來自代幣本身',
		explorerProfiles: '區塊鏈瀏覽器提供了{n}個地址的資料',
		claims: '有{n}項來自第三方的聲明',
		other: '有第三方對它提出說法',
		namedReproduced: '原始碼來自{channel}並已在這裡重現，其中的合約名稱是{name}',
		namedChannel: '{channel}提供了它的原始碼，其中的合約名稱是{name}',
		namedOther: '{clause}；原始碼中的合約名稱是{name}'
	},
	inference: {
		which: '{hasCall|true:第{call}個呼叫|false:這次呼叫}',
		callNamed: {
			ElumeTable: '依 Elume 的函式表，{which}判讀為{name}',
			SignatureDatabase: '依公開的簽名資料庫推測，{which}是{name}',
			ChannelAbi: '依{channel}提供的 ABI，{which}判讀為{name}',
			ReproducedAbi: '依在這裡重現的原始碼，{which}判讀為{name}',
			ListedCode: '依 Elume 收錄合約的 ABI，{which}判讀為{name}'
		},
		callNamedOther: '{which}判讀為{name}',
		aChannel: '某個來源',
		selectorUnderDelegatecall: '選擇器和{signature}的相同；實際執行的是目標地址的程式碼',
		readFromSelector: '依 4 位元組的函式選擇器判斷這次呼叫做什麼',
		requestKind: '依請求的欄位判斷它是哪一類請求',
		runReading: '依經驗法則判讀模擬中的事件和變化',
		other: '另有{n}項推斷',
		own: 'Elume 自己對這筆請求的判讀'
	},
	head: {
		CallsFunction: '{hasFn|true:呼叫{hasTo|true:{to}的|false:}{fn}|false:呼叫{to}}',
		CallsUnnamed: '呼叫{hasTo|true:{to}的|false:}名稱不明的函式{hasSel|true:{sel}|false:}',
		SendsValue: '把原生代幣轉給{to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:你要簽署結構化資料{hasType|true:{type}|false:}{hasVerifier|true:，由{verifier}驗證|false:}{hasInner|true:；Safe 交易：{inner}|false:}|observer:簽署者簽署結構化資料{hasType|true:{type}|false:}{hasVerifier|true:，由{verifier}驗證|false:}{hasInner|true:；Safe 交易：{inner}|false:}}',
		SignsMessage: '{@who|signer:你要簽署一則訊息|observer:簽署者簽署一則訊息}',
		SignsRawHash:
			'{@who|signer:你要簽署一段 32 位元組的原始雜湊|observer:簽署者簽署一段 32 位元組的原始雜湊}',
		FactsOnly: '從請求中讀到或算出的內容',
		RunReverts: '會失敗{hasWhy|true:：{why}|false:}',
		RunSucceedsPays: '付款給另外{n}方',
		RunSucceedsNone:
			'{power|true:這筆交易本身不會移動任何資產；它之後允許的事，列在卡片上的{@who|signer:「簽署之後」|observer:「此後」}|false:{@who|signer:執行成功；{other|true:{owner}|false:你}的餘額沒有變化|observer:執行成功；{other|true:{owner}|false:發送方}的餘額沒有變化}}',
		RunSucceedsOther: '執行成功；{owner}：{list}',
		RunSucceedsList: '執行成功：{list}',
		RunNotRun: '{stopped|true:模擬中途停止|false:沒有執行模擬}{hasWhy|true:：{why}|false:}',
		NoRunForSignature: '簽名不經過模擬',
		NotEffectiveNow: '{full|true:目前不會生效：{why}|false:{x}}',
		DeclaredDefault: '有第三方對它提出說法',
		NothingDeclared: '沒有第三方對它提出任何聲明',
		NothingInferred: 'Elume 在這裡沒有做任何推斷',
		SpecificNote: '{n}項只與這筆請求相關',
		GenericNote: '{n}項通用限制',
		SpecificUnknowns: '這筆請求有部分內容無法確定',
		NothingSpecific: '沒有只與這筆請求相關的未知項目',
		NothingUnknown: '沒有未知項目'
	},
	overview: {
		each: '各項：{list}',
		manyMore: '{first}等{total}種代幣',
		manyOf:
			'{@who|signer:{owned|true:{owner}|false:你}{at|true:在{list}的餘額|false:的{hasList|true:{list}|false:多種代幣}}|observer:{owned|true:{owner}|false:發送方}{at|true:在{list}的餘額|false:的{hasList|true:{list}|false:多種代幣}}}',
		many: '{@who|signer:{unlimited|true:你授權{whom}動用{of}，額度無上限。|false:你授權{whom}動用{of}。}|observer:{unlimited|true:這筆交易授權{whom}動用{of}，額度無上限。|false:這筆交易授權{whom}動用{of}。}}',
		changesInAll: '共{n}項變化',
		SendManyPays: '各筆付款：{pays}',
		SendManyEach: '各筆：{list}',
		SendMany:
			'{@who|signer:{hasTo|true:你要把{hasTotal|true:共{total}|false:{asset}}{hasN|true:分{n}筆|false:}轉給{to}。|false:你要{hasN|true:分{n}筆|false:}付出{hasTotal|true:共{total}|false:{asset}}。}|observer:{hasTo|true:這筆交易把{hasTotal|true:共{total}|false:{asset}}{hasN|true:分{n}筆|false:}轉給{to}。|false:這筆交易{hasN|true:分{n}筆|false:}付出{hasTotal|true:共{total}|false:{asset}}。}}',
		HandControl:
			'{@who|signer:你要{by|none:|yours:以{whose}|other:讓{whose}}把{target}的控制權交給{to}{hasControl|true:（{control}）|false:}。|observer:這筆交易{by|none:|yours:以{whose}|other:讓{whose}}把{target}的控制權交給{to}{hasControl|true:（{control}）|false:}。}',
		RunEmitsApproval:
			'{@who|signer:在模擬中，代幣{hasSymbol|true:{symbol}|false:}{hasTarget|true:（{target}）|false:}自己的事件記錄了你給{spender}的{size|unlimited:無上限|amount:{amount}|other:}授權額度。|observer:在模擬中，代幣{hasSymbol|true:{symbol}|false:}{hasTarget|true:（{target}）|false:}自己的事件記錄了發送方給{spender}的{size|unlimited:無上限|amount:{amount}|other:}授權額度。}',
		Unclear: '這個請求裡沒有任何內容說明它要做什麼。',
		Batch: '{hasN|true:共{n}個呼叫|false:多個呼叫}，依序如下：',
		DescribedCall:
			'描述檔將它解讀為「{title}」{hasFn|true:（{fn}）|false:}{hasTo|true:，呼叫的是{to}|false:}。',
		RunSucceeds:
			'{@who|signer:{state|count:你的錢包：{n}項變化|list:你的錢包：{list}|power:這筆交易本身不會移動任何資產；它之後允許的事，見「簽署之後」。|other:執行成功；你的餘額沒有變化。}|observer:{state|count:發送方的錢包：{n}項變化|list:發送方的錢包：{list}|power:這筆交易本身不會移動任何資產；它之後允許的事，見「此後」。|other:執行成功；發送方的餘額沒有變化。}}',
		WhenExecuted:
			'{state|count:執行之後：{n}項變化|list:執行之後：{list}|power:執行之後，這筆交易本身不會移動任何資產；它之後允許的事，見{@who|signer:「簽署之後」|observer:「此後」}。|other:執行之後，沒有讀到任何餘額變化。}',
		Reverts: '{hasWhy|true:失敗：{why}|false:失敗：合約中止執行，變動全部還原}',
		OffChainSignature:
			'{hasSpender|true:簽署時，簽名本身不會執行，也不會送上鏈；{spender}之後可以使用它（見{@who|signer:「簽署之後」|observer:「此後」}）。|false:簽署時，簽名本身不會執行，也不會送上鏈。}',
		Sentence: '{x}。',
		NotSimulated: '{state|Pending:模擬中……|Inconclusive:模擬中途停止：{why}|other:未模擬：{why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender}隨時可以轉走{owned|true:{owner}|false:你}在上面這{above}種代幣中的全部餘額{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。|observer:{spender}隨時可以轉走{owned|true:{owner}|false:發送方}在上面這{above}種代幣中的全部餘額{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。}',
		MaySpendAllMore: '{first}等{total}種代幣',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender}隨時可以轉走{owned|true:{owner}|false:你}{at|true:在{list}的全部餘額|false:全部的{list}}{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。|observer:{spender}隨時可以轉走{owned|true:{owner}|false:發送方}{at|true:在{list}的全部餘額|false:全部的{list}}{sig|true:：撤銷授權並不能讓這份尚未使用的簽名作廢，要等它過期，或它的 nonce 被用掉，它才會失效|false:，直到撤銷授權}。}',
		MaySpendUpToAbove:
			'{@who|signer:{spender}可以從{owned|true:{owner}|false:你}那裡轉走上面這{above}種代幣，每種以各自的授權額度為上限。|observer:{spender}可以從{owned|true:{owner}|false:發送方}那裡轉走上面這{above}種代幣，每種以各自的授權額度為上限。}',
		MayControl:
			'{@who|signer:{handed|true:{hasOwner|true:{owner}交出之後，|false:}{controller}從此可以控制{target}（{control}）。|false:{controller}從此可以控制{hasT|true:{t}|false:你的帳戶}{hasControl|true:（{control}）|false:}。}|observer:{handed|true:{hasOwner|true:{owner}交出之後，|false:}{controller}從此可以控制{target}（{control}）。|false:{controller}從此可以控制{hasT|true:{t}|false:發送方的帳戶}{hasControl|true:（{control}）|false:}。}}',
		MayActAsDelegate:
			'{@who|signer:{controller}從此可以代表{hasWhose|true:{whose}|false:你}{hasWhere|true:在{where}中|false:}操作。|observer:{controller}從此可以代表{hasWhose|true:{whose}|false:發送方}{hasWhere|true:在{where}中|false:}操作。}',
		MayRunAsAccount:
			'{@who|signer:{called|true:執行時，{code}的程式碼會以{hasOwner|true:{owner}的身分|false:你的帳戶身分}執行：這個帳戶能做的事它都能做，包括轉走帳戶裡的全部資產。|false:{code}的程式碼之後可以用{hasOwner|true:{owner}的身分|false:你的帳戶身分}執行：這個帳戶能做的事它都能做，包括轉走帳戶裡的全部資產。}|observer:{called|true:執行時，{code}的程式碼會以{hasOwner|true:{owner}的身分|false:發送方的帳戶身分}執行：這個帳戶能做的事它都能做，包括轉走帳戶裡的全部資產。|false:{code}的程式碼之後可以用{hasOwner|true:{owner}的身分|false:發送方的帳戶身分}執行：這個帳戶能做的事它都能做，包括轉走帳戶裡的全部資產。}}',
		MayFill:
			'{hasUntil|true:有效至{until}：|false:}這筆訂單可以{hasVia|true:透過{via}|false:}成交{hasGives|true:；成交時會轉走{gives}|false:}。',
		MayUseSignature:
			'{@who|signer:之後可能有人會使用{hasSigner|true:{signer}|false:你}的這個簽名。|observer:之後可能有人會使用{hasSigner|true:{signer}|false:發送方}的這個簽名。}',
		MayMoveEveryToken:
			'{@who|signer:{operator}可以轉走{hasOwner|true:{owner}|false:你的帳戶}持有的所有{collection}代幣，包括之後才收到的，直到這項授權被撤銷。|observer:{operator}可以轉走{hasOwner|true:{owner}|false:發送方的帳戶}持有的所有{collection}代幣，包括之後才收到的，直到這項授權被撤銷。}',
		MayTransferWithSignature:
			'{by|payee:只有接收方{caller}可以|caller:只有{caller}可以|other:任何持有這個簽名的人都可以}{hasFrom|true:在{from}之後|false:}{never|true:|false:{hasFrom|true:、|false:在}{until}之前}用它把{hasOwner|true:{owner}的|false:}{hasWhat|true:{what}|false:代幣}轉給{to}，只能使用一次{never|true:（永不到期）|false:}。'
	},
	listNames: {
		'OFAC sanctions': 'OFAC 制裁名單',
		'Safe deployments': 'Safe 部署清單',
		'Uniswap deployments': 'Uniswap 部署清單'
	}
} satisfies BriefTemplates;

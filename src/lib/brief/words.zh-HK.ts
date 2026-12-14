/**
 * 簡易模式的繁體中文（香港）：每一句、每項說明和條件都是一個範本（src/lib/locale/text/template.ts），由
 * `variants.ts` 選用並填入數值。視角選擇（`{@who|signer:…|observer:…}`）：signer 是即將簽署的人（你），
 * observer 讀的是已發送的交易（發送方，從不寫作「你」）。
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_ZH_HK = {
	w: {
		noone: '這裡沒有列出的地址（見第①步）',
		tokens: '代幣',
		you: '{@who|signer:你|observer:發送方}',
		yourAccount: '{@who|signer:你的帳戶|observer:發送方的帳戶}',
		balanceAt:
			'{@who|signer:{owned|true:{owner}|false:你}在代幣 {at} 的{all|true:全部|false:}餘額|observer:{owned|true:{owner}|false:發送方}在代幣 {at} 的{all|true:全部|false:}餘額}',
		assets: '資產',
		thisAccount: '{safe|true:這個 Safe|false:這個帳戶}',
		nativeNote: '原生代幣：指這條鏈本身的代幣（未指定網絡）',
		prose: '{text}（英文原文）',
		sep: ' · ',
		contains: '請求包含的內容（這些都不會發生）：',
		notHappening: '這是請求想做的事；這次模擬中並沒有發生',
		customError: '自訂錯誤 {name}',
		near: '{hasDiff|true:{near}（{diff}）|false:{near}}',
		nearDiff: '{less|true:實際少|false:實際多} {units} {wei|true:wei|false:個最小單位}',
		callIndex: '第 {n} 個調用',
		verbatim: '{text}（Elume 的原文）',
		owned: '{owner}的{asset}',
		yours: '{@who|signer:你的{asset}|observer:發送方的{asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} 個原始單位{hasAsset|true:的{asset}|false:}',
		unlimited: '無上限',
		safe: 'Safe {address}',
		tokenPending: '某種代幣（正在讀取名稱）',
		tokenAt: '地址 {address} 的代幣',
		tokensAt: '地址 {address} 的代幣',
		describedBy:
			'根據{hasOwner|true:{owner}|false:未具名的發布方}{via|true:為這個代理合約所執行的實現合約|false:}發布的 ERC-7730 描述檔案 · {attested|true:已附證明|false:未附證明}',
		field: '{label}：{value}',
		unresolved: '單位未能確定（原始數值 {raw}）',
		undisplayed: '描述檔案沒有顯示的參數：{names}',
		notEffective: '目前不會生效',
		controlAny: '控制設定',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:以 DELEGATECALL 調用{target}{named|true:（{name}）|false:}|named:調用{target}的函數{name}|selector:調用{target}，按函數選擇器讀作{name}|other:調用{target}}',
		payment: '{amount}付給{to}',
		payments: '{list}{hasMore|true:；另有 {more} 筆|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|other:，另有 {more} 組}',
		proceed: '{amount}{hasShare|true:（{share}）|false:}付給{to}',
		itemsAbove: '上面列出的資產',
		aSource: '某個來源',
		explorerName: '{name}（區塊鏈瀏覽器給這個地址的名稱）',
		tagged: '{tag}',
		sentence: '{x}'
	},
	join: {
		writes: {
			sep: '；',
			last: '{head}；{last}'
		},
		changes: '、',
		split: '，',
		subjects: '、',
		times: '；',
		args: '、',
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
			'{@who|signer:你授權{whom}動用{owned|true:{owner}的|false:你的}{asset}，額度實際上無上限：最多{amount}。|observer:這筆交易授權{whom}動用{owned|true:{owner}的|false:發送方的}{asset}，額度實際上無上限：最多{amount}。}',
		upToCapped:
			'{@who|signer:你授權{whom}最多動用{owned|true:{owner}的|false:你的}{amount}。|observer:這筆交易授權{whom}最多動用{owned|true:{owner}的|false:發送方的}{amount}。}',
		unlimitedAll:
			'{@who|signer:你授權{whom}動用{unnamed|true:{balance}|false:{asset}}，額度無上限。|observer:這筆交易授權{whom}動用{unnamed|true:{balance}|false:{asset}}，額度無上限。}',
		upToAll:
			'{@who|signer:你授權{whom}動用{unnamed|true:{balance}|false:{asset}}{hasAmount|true:，額度無上限|false:}。|observer:這筆交易授權{whom}動用{unnamed|true:{balance}|false:{asset}}{hasAmount|true:，額度無上限|false:}。}',
		allNote: '數量 {amount}',
		all: '{@who|signer:你授權{whom}轉移{unnamed|true:{balance}|false:{asset}}，不限數量。|observer:這筆交易授權{whom}轉移{unnamed|true:{balance}|false:{asset}}，不限數量。}',
		onceAny:
			'{@who|signer:你允許{whom}轉走{asset}，數量不限，只限一次。|observer:這筆交易允許{whom}轉走{asset}，數量不限，只限一次。}',
		onceUpTo:
			'{@who|signer:你允許{whom}最多轉走{owned|true:{owner}的|false:你的}{amount}，只限一次。|observer:這筆交易允許{whom}最多轉走{owned|true:{owner}的|false:發送方的}{amount}，只限一次。}',
		once: '{@who|signer:你允許{whom}轉走{asset}，只限一次。|observer:這筆交易允許{whom}轉走{asset}，只限一次。}',
		revokeNote: '授權額度改為 {amount}',
		revoke:
			'{@who|signer:你撤銷授權：{whom}不能再動用{asset}。|observer:這筆交易撤銷授權：{whom}不能再動用{asset}。}'
	},
	run: {
		unread: '未能讀取{token}的餘額',
		balances: '餘額變化：{list}',
		changesInAll: '共 {n} 項變化',
		changesIn: '變化發生在{owner}',
		controlAny: '這項請求會改變某個帳戶執行的程式碼，或改變由誰管理這個帳戶',
		grants: '共 {n} 項授權',
		grant:
			'授權已生效：{unlimited|true:{hasSpender|true:{spender}|false:獲授權方}可動用{hasSymbol|true:{symbol}|false:代幣}，額度無上限|false:{hasAmount|true:{hasSpender|true:{spender}|false:獲授權方}最多可動用{amount}|false:{hasSpender|true:{spender}|false:獲授權方}可在授權額度內動用{hasSymbol|true:{symbol}|false:代幣}}}',
		readBack: '讀回的授權額度：{amount}',
		revocations: '共撤銷 {n} 項授權',
		revoked:
			'授權已撤銷：{hasSpender|true:{spender}|false:獲授權方}不能再動用{hasSymbol|true:{symbol}|false:這種代幣}',
		nonce:
			'授權序號 {n}：{used|yes:已經用過（這個簽名無法使用）|no:尚未使用|other:未能確定是否已經用過}'
	},
	order: {
		toYou: '{@who|signer:{n} 項付給你|observer:{n} 項付給發送方}',
		toOthers: '{n} 項付給其他地址',
		pays: '成交方須付出 {n} 項資產{hasSplit|true:：{split}|false:}',
		paysSplit: '成交方須付出：{split}'
	},
	limits: {
		inlineReason: 16
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner}|false:你}把{what}發送給{to}。|observer:{owned|true:{owner}|false:這筆交易}把{what}發送給{to}。}',
		ReceiveAsset:
			'{@who|signer:你會{hasFrom|true:從{from}|false:}收到{what}。|observer:發送方{hasFrom|true:從{from}|false:}收到{what}。}',
		SwapOther: '另一種代幣',
		SwapVia: '透過{via}',
		Swap: '{@who|signer:你用{give}兌換{get}。|observer:這筆交易用{give}兌換{get}。}',
		Order:
			'{@who|signer:你掛出一筆訂單：賣出{give}{hasGet|true:，換取{get}|false:}。|observer:這筆交易掛出一筆訂單：賣出{give}{hasGet|true:，換取{get}|false:}。}',
		OrderManyItemsFrom: '來自 {kinds} 個系列的 {items} 項資產',
		OrderManyItems: '{items} 項資產',
		OrderManyAmong: '當中包括{asset}',
		OrderMany:
			'{@who|signer:你掛出一筆訂單：一次過賣出{what}{hasGet|true:，合共換取{get}|false:}。|observer:這筆交易掛出一筆訂單：一次過賣出{what}{hasGet|true:，合共換取{get}|false:}。}',
		HandControl:
			'{@who|signer:你把{hasWhose|true:{whose}|false:這個帳戶}的控制權交給{to}。|observer:這筆交易把{hasWhose|true:{whose}|false:這個帳戶}的控制權交給{to}。}',
		NameDelegate:
			'{@who|signer:你允許{controller}在{hasScope|true:{scope}|false:某個合約}中代{hasWhose|true:{whose}|false:你}操作{hasAmount|true:，額度最多{amount}|false:}。|observer:這筆交易允許{controller}在{hasScope|true:{scope}|false:某個合約}中代{hasWhose|true:{whose}|false:發送方}操作{hasAmount|true:，額度最多{amount}|false:}。}',
		DelegateAccountThis: '這個帳戶',
		DelegateAccount:
			'{@who|signer:你把{whose}的控制權交給{delegate}的程式碼{hasN|true:（共 {n} 項授權）|false:}{hasBefore|true:，取代帳戶目前執行的{before}的程式碼|false:}。|observer:這筆交易把{whose}的控制權交給{delegate}的程式碼{hasN|true:（共 {n} 項授權）|false:}{hasBefore|true:，取代帳戶目前執行的{before}的程式碼|false:}。}',
		AuthorizeTransfer:
			'{@who|signer:你簽署一項轉帳授權（EIP-3009）：{hasOwner|true:從{owner}|false:}把{hasGive|true:{give}|false:代幣}轉給{to}，只可使用一次{ends|true:，在{until}之前有效|false:，永不到期}{hasBy|true:，只有{by}可以提交|false:}。|observer:簽署人簽署一項轉帳授權（EIP-3009）：{hasOwner|true:從{owner}|false:}把{hasGive|true:{give}|false:代幣}轉給{to}，只可使用一次{ends|true:，在{until}之前有效|false:，永不到期}{hasBy|true:，只有{by}可以提交|false:}。}',
		CancelAuthorization:
			'{@who|signer:你簽署取消一項尚未使用的轉帳授權（EIP-3009）：取消後，這項授權便無法再使用。|observer:簽署人簽署取消一項尚未使用的轉帳授權（EIP-3009）：取消後，這項授權便無法再使用。}',
		SignForContract:
			'這是給{hasVerifier|true:{verifier}|false:某個合約}的{hasType|true:{type}|false:}簽名；合約取得簽名後會做什麼，這裡沒有讀取。',
		ApproveSafeMessage:
			'{named|true:Safe {safe}|false:這個 Safe}會把這則{hasType|true:{type}|false:}訊息視為已簽署{hasThreshold|true:（門檻：{hasOwners|true:{owners} 位擁有人中的 {threshold} 位|false:{threshold} 位擁有人}）|false:}。',
		DescribedMessageUnread:
			'{@who|signer:你簽署一則{hasType|true:{type}|false:}訊息{hasVerifier|true:，由{verifier}核對|false:}；誰會接受這則訊息、接受後會做什麼，Elume 無法得知。|observer:簽署人簽署一則{hasType|true:{type}|false:}訊息{hasVerifier|true:，由{verifier}核對|false:}；誰會接受這則訊息、接受後會做什麼，Elume 無法得知。}',
		PrimaryTypeNote: '主類型 {type}',
		DescribedMessage:
			'描述檔案把這個簽名讀作「{title}」{hasVerifier|true:，由{verifier}核對|false:}。',
		ValueWord: '原生代幣',
		ValueToPrecompile:
			'{@who|signer:你把{what}發送給預編譯合約{precompile}：這個地址執行的是鏈本身內置的程式碼，無法在這裡部署其他程式碼，發送到這裡的資產無法取回。|observer:這筆交易把{what}發送給預編譯合約{precompile}：這個地址執行的是鏈本身內置的程式碼，無法在這裡部署其他程式碼，發送到這裡的資產無法取回。}',
		Precompile:
			'對方是預編譯合約{precompile}：這個地址執行的是鏈本身內置的程式碼，無法在這裡部署其他程式碼，發送到這裡的資產無法取回。',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:你讓{hasWhose|true:{whose}|false:你的帳戶}以自身的身份執行{code}的程式碼{hasGive|true:，並附帶{give}|false:}。|observer:這筆交易讓{hasWhose|true:{whose}|false:發送方的帳戶}以自身的身份執行{code}的程式碼{hasGive|true:，並附帶{give}|false:}。}',
		CallAs:
			'{@who|signer:{hasWhose|true:你讓{whose}調用|false:你調用}{to}{hasGive|true:，並附帶{give}|false:}。|observer:{hasWhose|true:這筆交易讓{whose}調用|false:這筆交易調用}{to}{hasGive|true:，並附帶{give}|false:}。}',
		CallUnknown:
			'{@who|signer:你調用{to}；Elume 未能確定這次調用會做什麼。|observer:這筆交易調用{to}；Elume 未能確定這次調用會做什麼。}',
		CallFunction:
			'{@who|signer:{hasFn|true:你調用{to}的函數{fn}。|false:你調用{to}。}|observer:{hasFn|true:這筆交易調用{to}的函數{fn}。|false:這筆交易調用{to}。}}',
		Deploy:
			'{@who|signer:你部署一個新合約{hasTarget|true:：{target}|false:}。|observer:這筆交易部署一個新合約{hasTarget|true:：{target}|false:}。}',
		SignInSite: '某個網站',
		SignIn:
			'{@who|signer:{hasHost|true:你登入{site}，但訊息中的 URI 位於{host}：這次登入屬於{host}。|false:你登入{site}。}|observer:{hasHost|true:簽署人登入{site}，但訊息中的 URI 位於{host}：這次登入屬於{host}。|false:簽署人登入{site}。}}',
		SignMessageNote: '誰會接受這個簽名、會用這個簽名做什麼，Elume 無法得知',
		SignMessage:
			'{@who|signer:你簽署一則訊息{hasVerifier|true:，由{verifier}核對|false:}。|observer:簽署人簽署一則訊息{hasVerifier|true:，由{verifier}核對|false:}。}',
		SignRawHashNote: '這可能是一筆交易或一筆 Safe 交易的哈希值：簽署這段數據，可能等同確認那筆交易',
		SignRawHash: '{@who|signer:你簽署 32 字節的原始數據。|observer:簽署人簽署 32 字節的原始數據。}',
		Hook: '訂單成交時，亦會調用{target}。',
		NothingMoves:
			'{@who|signer:{hasAccount|true:{account}|false:你的錢包}沒有資產轉出。|observer:{hasAccount|true:{account}|false:發送方的錢包}沒有資產轉出。}',
		RevertsCall: '第 {n} 個調用失敗',
		Reverts: '按目前鏈上狀態模擬，這筆交易會失敗{short|true:：{why}|false:}。',
		Refused: '按目前鏈上狀態，EntryPoint 會拒絕這個用戶操作。',
		SkippedAuthorization:
			'網絡會略過這項{hasBy|true:由{by}簽署的|false:}委託授權：這項委託授權不會生效{hasReason|true:（{reason}）|false:}。',
		ExpiredNote: '已於 {time} 到期',
		Expired: '這個簽名已過期，無法使用。',
		DomainMismatch: '這種代幣不會接受這個簽名：代幣的簽名域哈希與簽名所用的不同。',
		NonceUsed: '這個簽名的序號已經用過：按目前鏈上狀態，這個簽名無法使用。',
		NotYetEffective: '這個簽名尚未生效{hasReason|true:：{reason}|false:}。',
		CanMoveOnlyAsNote: '授權額度 {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender}{hasRole|true:{role}|false:不會自行動用你的資產}。|observer:{spender}{hasRole|true:{role}|false:不會自行動用發送方的資產}。}',
		CanTakeAllUntilRevokedAt:
			'{spender}可隨時轉走{balance}{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender}可隨時轉走{owned|true:{owner}|false:你}的全部{symbol}{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。|observer:{spender}可隨時轉走{owned|true:{owner}|false:發送方}的全部{symbol}{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。}',
		CanTakeUpToUntil:
			'{@who|signer:在這項授權有效期間，{spender}最多可轉走{owned|true:{owner}|false:你}的{what}。|observer:在這項授權有效期間，{spender}最多可轉走{owned|true:{owner}|false:發送方}的{what}。}',
		RevokedCannotMoveAt: '撤銷授權後，{whom}不能再動用{balance}。',
		RevokedCannotMove:
			'{@who|signer:撤銷授權後，{whom}不能再動用{owned|true:{owner}|false:你}的{symbol}。|observer:撤銷授權後，{whom}不能再動用{owned|true:{owner}|false:發送方}的{symbol}。}',
		CounterpartyUnnamed: 'Elume 不認識{subject}：沒有取得這個地址的名稱。',
		NoCodeNowMany:
			'{n} 個地址在這個區塊時沒有合約程式碼；之後仍可在這些地址部署程式碼，而 Elume 無法得知會是什麼程式碼。',
		NoCodeNow:
			'{subject}在這個區塊時沒有合約程式碼；之後仍可在這個地址部署程式碼，而 Elume 無法得知會是什麼程式碼。',
		FirstSeenAt: '首次出現於 {time}',
		BlockReadAt: '讀取的區塊時間：{time}',
		NewUnlistedSeen:
			'對方{subject}不在已查詢的任何名單上；首次出現於這個區塊之前 {blocks} 個區塊{hasAbout|true:（約 {about}）|false:}，找不到建立紀錄。',
		NewUnlisted:
			'對方{subject}{age|unknown:在這個區塊之前不久才部署|zero:在這個區塊之前不足一天才部署|other:在這個區塊之前 {days} 天部署}，已查詢的名單都沒有收錄這個地址。',
		DelegatedAccountOther: '另一個地址',
		DelegatedAccount: '{subject}是一個已把程式碼委託給{to}的帳戶。'
	},
	role: {
		'Amount.Give': '付出 {v}',
		'Amount.Get': '換回 {v}',
		'Amount.Permitted': '授權額度 {v}',
		'Amount.Min': '至少 {v}（合約的最少收到數量參數）',
		'Amount.Max': '最多付出 {v}',
		'Amount.Quoted': '報價 {v}',
		'Amount.Total': '合共 {v}',
		'Asset.Give': '付出{v}',
		'Asset.Get': '換回{v}',
		'Asset.Permitted': '涉及{v}',
		'Party.Spender': '獲授權方{v}',
		'Party.Recipient': '接收方{v}',
		'Party.Sender': '發送方{v}',
		'Party.Operator': '操作方{v}',
		'Party.Delegate': '獲委託方{v}',
		'Party.Controller': '取得控制權：{v}',
		'Party.Target': '調用{v}',
		'Party.Via': '透過{v}',
		'Party.Verifier': '由{v}核對',
		'Party.Site': '網站{v}',
		'Party.Scope': '範圍：{v}',
		'Party.Subject': '對象：{v}',
		'Party.PreviousDelegate': '取代目前的獲委託方{v}',
		'Account.Owner': '帳戶：{v}',
		'Account.Signer': '簽署人{v}',
		'Time.Expires': '到期時間：{v}',
		'Time.UsableUntil': '簽名可用至 {v}',
		'Time.ReadAt': '讀取於 {v}',
		'Time.FirstSeen': '首次出現於 {v}',
		'Time.BlockRead': '讀取的區塊時間：{v}',
		'Count.Members': '共 {v} 項',
		'Count.Items': '{v} 項資產',
		'Count.Collections': '{v} 個系列',
		'Text.Reason': '原因：{v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': '委託給{v}',
		'Text.EventAmount': '事件記錄的數量：{v}',
		'Count.CallIndex': '第 {v} 個調用',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: '參數：{v}',
		NotRun: '未有模擬：{v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v} 個參數',
		'Count.Changes': '{v} 項變化',
		'Count.CodeRead': '已讀取 {v} 個合約的程式碼',
		'Count.Calls': '{v} 個調用',
		'Count.Statements': '{v} 項陳述',
		'Count.Descriptors': '{v} 份 ERC-7730 描述檔案',
		'Count.Generic': '{v} 項通用限制',
		'Count.Others': '另有 {v} 項操作，見下方步驟',
		Proceeds: '所得分配：{v}',
		'Text.Function': '函數{v}',
		'Text.Change': '變化：{v}',
		'Text.Selector': '函數選擇器{v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v} 項代幣自稱的資料',
		'Count.Consideration': '要求支付 {v} 項資產',
		'Count.ConsiderationToOfferer':
			'{@who|signer:當中 {v} 項付給你|observer:當中 {v} 項付給發送方}',
		'Count.ConsiderationToOthers': '當中 {v} 項付給其他地址',
		'Count.FirstSeenBlocks': '首次出現於 {v} 個區塊之前；找不到建立紀錄',
		'Text.PrimaryType': '主類型 {v}',
		InnerCall: 'Safe 交易：{v}',
		SafeVersion: '{v}',
		Balance: '餘額變化：{v}',
		BalanceUnread: '未能讀取{v}的餘額',
		'Count.AgeDays': '在這個區塊之前 {v} 天部署',
		Payments: '各筆付款：{v}',
		Gives: '付出{v}',
		Control: '控制權：{v}',
		ControlWrite: '{v}',
		Allowances: '各項：{v}',
		Described: '按描述檔案：{v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v}在這個區塊時沒有程式碼',
		CurrentNonce: 'Safe 目前的序號是 {v}',
		AuthorizationNonce: '授權序號 {v}',
		'Party.Caller': '只有{v}可以提交',
		'Time.UsableFrom': '由 {v} 起可用',
		'Count.Contracts': '{v} 個合約',
		Precompile: '預編譯合約{v}',
		'Text.UriHost': 'URI 位於{v}',
		'Count.Threshold': '須有 {v} 個簽名',
		'Count.Owners': '{v} 位擁有人',
		'Count.Specific': '{v|=0:沒有只涉及這項請求的未知之處|other:{v} 項只涉及這項請求的未知之處}',
		'Count.Cited': '{v|=0:概覽沒有引用其中任何一項|other:概覽引用了其中 {v} 項}'
	},
	notRun: {
		NoNetwork: '未選擇網絡',
		Pending: '仍在執行',
		Failed: '未能完成（有讀取失敗，或有檢查中止）',
		NotRunnable: '這不是可以執行的調用',
		Inconclusive: '未能確定結果'
	},
	namedBy: {
		ElumeTable: '函數和參數按 Elume 的函數表解讀',
		SignatureDatabase: '函數名稱按公開的簽名數據庫推測',
		ChannelAbi: '函數和參數按某個來源提供的 ABI 解讀',
		ReproducedAbi: '函數和參數按在這裡重現的源代碼解讀',
		ListedCode: '函數和參數按 Elume 收錄的合約解讀'
	},
	validation: {
		InsufficientFunds: '發送方的餘額不足以支付這筆交易',
		Nonce: '交易的序號不符',
		GasLimit: 'Gas 上限太低',
		Other: '網絡會在執行前拒絕這筆交易'
	},
	skip: {
		BadSignature: '無法從簽名還原出簽署地址',
		WrongNonce: '序號不符',
		WrongChain: '指定的鏈不符',
		NonceOrCode: '序號不符，或簽署帳戶已有其他程式碼',
		NotDetermined: '原因未能確定',
		Other: '原因見專業模式'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:你尚未授權 Permit2 動用這種代幣|observer:發送方尚未授權 Permit2 動用這種代幣}',
		NoApprovalToConduit: '要賣出的資產尚未授權給 Seaport（或其 conduit 合約）',
		NotOwner: '簽署的地址並不持有這些資產',
		EarlierNonce: '仍有一個序號較早的簽名尚未使用'
	},
	outcome: {
		NonceUsed: '序號已經用過',
		Expired: '簽名已過期',
		Skipped: '網絡會略過委託授權',
		DomainMismatch: '簽名域哈希與簽名所用的不同',
		NotYetEffective: '簽名尚未生效',
		Refused: 'EntryPoint 會拒絕這個用戶操作',
		Reverts: '會失敗'
	},
	control: {
		Implementation: '執行的程式碼（實現合約）',
		Owner: '擁有權',
		Owners: '擁有人名單',
		Threshold: '簽署門檻',
		Module: '模組',
		Guard: '守衛合約',
		FallbackHandler: '後備處理合約',
		Delegate: '獲委託方的權限',
		Admin: '管理員權限',
		Role: '角色',
		Assets: '資產',
		Settings: '設定'
	},
	controlSlot: {
		SafeImplementation: '實現合約',
		Eip1967Implementation: '實現合約',
		Eip1967Admin: '管理員',
		Eip1967Beacon: '信標合約'
	},
	controlEvent: {
		OwnershipTransferred: '擁有權',
		OwnershipTransferStarted: '待接手的擁有人',
		AdminChanged: '管理員',
		Upgraded: '實現合約',
		BeaconUpgraded: '信標合約',
		RoleGranted: '角色',
		RoleRevoked: '角色',
		AddedOwner: '擁有人名單',
		RemovedOwner: '擁有人名單',
		ChangedThreshold: '簽署門檻',
		ChangedMasterCopy: '實現合約',
		EnabledModule: '模組',
		DisabledModule: '模組',
		ChangedGuard: '守衛合約',
		ChangedFallbackHandler: '後備處理合約'
	},
	condition: {
		InThisSimulation: '在這次模擬中',
		NotOnThisState: '按目前鏈上狀態不會發生',
		IfUnitIsReceivedToken:
			'最少收到數量按收到的代幣計算：只有合約這個參數確實以該代幣為單位時才成立',
		AssetsBelongTo:
			'{@who|signer:這些資產屬於{hasAccount|true:{account}|false:另一個帳戶}，不是你的|observer:這些資產屬於{hasAccount|true:{account}|false:另一個帳戶}，不是發送方的}',
		OnlyOnceExecuted:
			'單是簽署，鏈上不會有任何變動；要待{hasKind|true:{kind}|false:帳戶}執行後才會生效',
		AsOfBlock: '以區塊 {block} 為準',
		NoCodeAtThisBlock: '之後仍可在這個地址部署程式碼',
		RawUnits: '原始單位：未按代幣的小數位換算',
		PerElumeList: '名稱和小數位取自 Elume 的代幣列表；尚未讀取代幣本身',
		OnlyWithZoneApproval:
			'只有掛單方本人，或獲{hasZone|true:{zone}|false:指定合約}同意的人，才可以成交',
		NotStatedWhetherSent: '貼上的內容沒有說明這是要發送，還是只需簽署',
		UsableUntil: '{never|true:這個簽名永不到期|false:簽名可用至 {time}}',
		AmountsDiffer: '實際轉出的數量與請求的數量略有不同',
		OnlyIfItBecomesEffective: '要待簽名生效之後才會發生{hasReason|true:（目前：{reason}）|false:}',
		AcceptsAnyAmount: '最少收到數量為零：換回多少都會接受',
		FeesAside: '不計費用',
		PerChannelAbi: '按{hasChannel|true:{channel}|false:某個來源}提供的 ABI 解讀',
		PerChainDirectory: '網絡名稱和原生代幣取自鏈目錄（第三方的說法）',
		DelegationStays:
			'調用會失敗，但委託仍會生效：此後帳戶會執行{hasDelegate|true:{delegate}|false:獲委託方}的程式碼',
		AlreadyExpired: '這項授權已過期{hasAt|true:（{at}）|false:}：無法再使用',
		AmountIsWholeBalance:
			'{@who|signer:這是{you|true:你|false:付款方}當時的全部餘額{hasBlock|true:（區塊 {block}）|false:}|observer:這是{you|true:發送方|false:付款方}當時的全部餘額{hasBlock|true:（區塊 {block}）|false:}}',
		PerTokenEvent: '根據代幣{hasToken|true:{token}|false:}自身發出的事件，並非讀取其狀態所得',
		SignInNoExpiration: '訊息沒有寫明過期時間：這次登入沒有寫明的結束時間',
		SignInDomainNotChecked: '訊息所寫的網站只是它自己的說法：只有錢包看到是哪個網站在請求',
		SignInAccountNotSigner:
			'{@who|signer:訊息寫明的登入帳戶是 {account}，並非你|observer:訊息寫明的登入帳戶是 {account}，並非發送方}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 是多個應用程式共用的授權合約：它只會在你給某個應用程式的授權額度或 Permit 簽名範圍內（包括以前給過的），替該應用程式動用你的{asset}。|observer:Permit2 是多個應用程式共用的授權合約：它只會在發送方給某個應用程式的授權額度或 Permit 簽名範圍內（包括以前給過的），替該應用程式動用發送方的{asset}。}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router 是 Uniswap 的交易路由合約：它只能在你送出的交易中動用你的代幣，而且只限該交易所需的數量。|observer:Universal Router 是 Uniswap 的交易路由合約：它只能在發送方送出的交易中動用發送方的代幣，而且只限該交易所需的數量。}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly 是 Safe 的批量調用工具：它只會按次序執行這些調用，不會以 Safe 的身份執行其他程式碼。',
		CowRelayerOnlyForSettlement:
			'{@who|signer:這是 CoW Protocol 的 vault relayer：只有在 CoW 結算你簽署的訂單時，它才會動用你的{asset}。|observer:這是 CoW Protocol 的 vault relayer：只有在 CoW 結算發送方簽署的訂單時，它才會動用發送方的{asset}。}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:不會自行取走你的{asset}：只有你另外在 Permit2 內授權某個應用程式（授權額度或 Permit 簽名），它才會替該應用程式轉出，且不超過你在那裡給的額度|observer:不會自行取走發送方的{asset}：只有發送方另外在 Permit2 內授權某個應用程式（授權額度或 Permit 簽名），它才會替該應用程式轉出，且不超過發送方在那裡給的額度}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:只能在你送出的交易中動用你的代幣，而且只限該交易所需的數量|observer:只能在發送方送出的交易中動用發送方的代幣，而且只限該交易所需的數量}',
		MultiSendCallOnlyCallsOnly: '只會按次序執行這些調用，不會以 Safe 的身份執行其他程式碼',
		CowRelayerOnlyForSettlement:
			'{@who|signer:只有在 CoW 結算你簽署的訂單時，才會動用你的{asset}|observer:只有在 CoW 結算發送方簽署的訂單時，才會動用發送方的{asset}}'
	},
	revertKind: {
		ErrorString: '合約給出的原因{t}',
		CustomError: '合約以自訂錯誤 {t} 失敗',
		Panic: '合約執行出錯（panic {t}）',
		Halt: '執行中止（{t}）',
		NoData: '合約沒有提供失敗原因',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: '程式碼已核實：與這個協議公開發布的一致',
		Rpc: '程式碼讀取自鏈上',
		Claim: '程式碼是第三方提供的版本'
	},
	known: {
		matches: '對方是{name} · 程式碼與公開發布的一致',
		differs: 'Elume 把這個地址收錄為{name}，但這次讀取的程式碼與紀錄不符。',
		notRead: '對方是 Elume 收錄的{name} · 這次沒有核對這個合約的程式碼',
		noHash: '對方是 Elume 收錄的{name} · 沒有可供比對的程式碼紀錄',
		source: '對方自稱{name} · 名稱取自源代碼（{reproduced|true:已在這裡重現|false:據 Sourcify}）',
		onList:
			'對方是{name} · 名稱來自{lists|=0:某份名單|other:{named|true:{names}|false:名單 {names}}}，這是{hasPubs|true:{pubs}|false:名單發布方}的說法'
	},
	tag: {
		Listed: '{matches|true:〔已收錄的協議〕|false:〔已收錄，但程式碼不符〕}',
		NamedBySource: '〔名稱取自源代碼〕',
		OnList: '〔名稱來自名單〕',
		Unnamed: '〔Elume 不認識〕'
	},
	tagNote: {
		Listed: '{matches|true:對方：Elume 收錄的協議|false:對方：Elume 收錄的地址，但程式碼不符}',
		NamedBySource: '對方：名稱取自源代碼',
		OnList:
			'對方：名稱來自{hasLists|true:{named|true:{lists}|false:名單 {lists}}|false:某份名單}（名單發布方的說法）',
		Unnamed: '對方：Elume 不認識的地址'
	},
	namedByChannel: '函數和參數按{channel}提供的 ABI 解讀',
	source:
		'{standing|Reproduced:源代碼來自{channel}，已在這裡重現|ChannelSays:源代碼來自{channel}|NotFound:找不到源代碼|other:未有檢查源代碼}',
	allowance: {
		token: '{unnamed|true:地址 {at} 的代幣|false:{symbol}}',
		expired: '已過期（{time}）',
		never: '永不到期',
		until: '有效至 {time}'
	},
	compared: {
		same: '推斷：模擬中收到 {received}；如{argument}以這種代幣為單位，這個參數要求至少 {least}{scaled|true:（{argument} 寫的 {rawLeast} 是同一個數值，只是以代幣的最小單位表示）|false:}{hasShort|true:，即仍差 {short}|false:}',
		other:
			'模擬中收到 {received}：{hasShort|true:比請求要求的最少 {least} 少了 {short}|false:少於請求要求的最少 {least}}{scaled|true:（{argument} 寫的 {rawLeast} 是同一個數值，只是以代幣的最小單位表示）|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:根據合約發出的事件：|false:}',
		of: '{@who|signer:{yours|true:你的帳戶|false:{account}}的{slot}|observer:{yours|true:發送方的帳戶|false:{account}}的{slot}}',
		add: '{lead}{hasV|true:{account}把{v}加入{slot}|false:{of}新增了成員}',
		remove: '{lead}{hasV|true:{account}把{v}從{slot}中移除|false:{of}移除了成員}',
		transfer:
			'{lead}{of}{state|both:由{before}轉給{after}|after:轉給{after}|before:不再屬於{before}|other:已轉移}',
		grant: '{lead}{account}{hasV|true:把{role}授予{v}|false:授予了{role}}',
		revoke: '{lead}{account}{hasV|true:撤銷{v}的{role}|false:撤銷了{role}}',
		change:
			'{lead}{of}{state|both:由{before}變為{after}|after:變為{after}|before:不再是{before}|other:有所改變}',
		role: '{hasRole|true:角色 {role}|false:某個角色}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:一份已附證明的 ERC-7730 描述檔案說明了這次調用|false:註冊表中一份未附證明的 ERC-7730 描述檔案說明了這次調用}',
		descriptorTemplate: '這次調用按函數選擇器以 ERC-20 範本解讀',
		descriptorListedToken: '代幣名稱取自代幣列表，這次調用以 ERC-20 範本解讀',
		descriptorNone: '註冊表中沒有為這個地址登記的 ERC-7730 描述檔案',
		descriptorNotRead: '未有讀取 ERC-7730 描述檔案',
		descriptor: '一份 ERC-7730 描述檔案',
		sourceReproduced: '源代碼來自{channel}，已在這裡重現',
		sourceChannel: '{channel}提供了源代碼',
		sourceNotFound: '找不到公開的源代碼',
		sourceNotChecked: '未有檢查源代碼',
		source: '源代碼',
		name: {
			ContractName: '源代碼中的合約名稱是{name}',
			SelfDeclared: '這個合約自稱{name}',
			Ens: 'ENS 名稱是{name}',
			KnownProtocol: '名為{name}',
			ExplorerName: '區塊鏈瀏覽器稱這個地址為{name}（這是區塊鏈瀏覽器的說法，未經核實）'
		},
		nameOther: '名為{name}',
		listsBlocked: '這個地址列於封鎖名單：{names}',
		listsOn: '{names}收錄了這個地址',
		coverage: {
			OnNoList: '沒有名單收錄這個地址',
			NotOnLoadedLists: '已載入的名單都沒有收錄這個地址',
			NoListEnabled: '沒有啟用任何名單',
			Listed: '有名單收錄這個地址'
		},
		coverageOther: '有名單收錄這個地址',
		tokensNameThemselves: '{n} 種代幣的名稱只來自代幣自身',
		explorerProfiles: '區塊鏈瀏覽器為 {n} 個地址提供了資料',
		claims: '{n} 項第三方聲明',
		other: '第三方對這個地址作出了聲明',
		namedReproduced: '源代碼來自{channel}並已在這裡重現，合約名稱是{name}',
		namedChannel: '{channel}提供了源代碼，合約名稱是{name}',
		namedOther: '{clause}；源代碼中的合約名稱是{name}'
	},
	inference: {
		which: '{hasCall|true:第 {call} 個調用|false:這次調用}',
		callNamed: {
			ElumeTable: '按 Elume 的函數表，{which}讀作{name}',
			SignatureDatabase: '按公開簽名數據庫推測，{which}是{name}',
			ChannelAbi: '按{channel}提供的 ABI，{which}讀作{name}',
			ReproducedAbi: '按在這裡重現的源代碼，{which}讀作{name}',
			ListedCode: '按 Elume 所收錄合約的 ABI，{which}讀作{name}'
		},
		callNamedOther: '{which}讀作{name}',
		aChannel: '某個源代碼來源',
		selectorUnderDelegatecall: '函數選擇器與{signature}相同；實際執行的是目標地址的程式碼',
		readFromSelector: '這次調用會做什麼，是按 4 字節函數選擇器判斷的',
		requestKind: '請求的類型是按請求本身的欄位判斷的',
		runReading: '模擬中的事件和變化是按經驗法則解讀的',
		other: '另有 {n} 項推斷',
		own: 'Elume 自己對這項請求的解讀'
	},
	head: {
		CallsFunction: '{hasFn|true:調用{hasTo|true:{to}的|false:}{fn}|false:調用{to}}',
		CallsUnnamed: '調用{hasTo|true:{to}的|false:}未能識別的函數{hasSel|true:{sel}|false:}',
		SendsValue: '向{to}發送原生代幣',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:你簽署一則{hasType|true:{type}|false:}結構化訊息{hasVerifier|true:，由{verifier}核對|false:}{hasInner|true:；Safe 交易：{inner}|false:}|observer:簽署人簽署一則{hasType|true:{type}|false:}結構化訊息{hasVerifier|true:，由{verifier}核對|false:}{hasInner|true:；Safe 交易：{inner}|false:}}',
		SignsMessage: '{@who|signer:你簽署一則訊息|observer:簽署人簽署一則訊息}',
		SignsRawHash:
			'{@who|signer:你簽署一個 32 字節的原始哈希值|observer:簽署人簽署一個 32 字節的原始哈希值}',
		FactsOnly: '從請求讀取或計算出的內容',
		RunReverts: '會失敗{hasWhy|true:：{why}|false:}',
		RunSucceedsPays: '付給另外 {n} 方',
		RunSucceedsNone:
			'{power|true:這筆交易本身不會轉移任何資產；它之後容許做的事，列於卡片上的{@who|signer:「簽署之後」|observer:「此後」}|false:{@who|signer:執行成功；{other|true:{owner}|false:你}的餘額沒有變化|observer:執行成功；{other|true:{owner}|false:發送方}的餘額沒有變化}}',
		RunSucceedsOther: '執行成功；{owner}：{list}',
		RunSucceedsList: '執行成功：{list}',
		RunNotRun: '{stopped|true:模擬中途停止|false:未有模擬}{hasWhy|true:：{why}|false:}',
		NoRunForSignature: '簽名不作模擬',
		NotEffectiveNow: '{full|true:目前不會生效：{why}|false:{x}}',
		DeclaredDefault: '第三方對這個地址作出了聲明',
		NothingDeclared: '沒有取得第三方對這個地址的任何聲明',
		NothingInferred: 'Elume 在這裡沒有作出任何推斷',
		SpecificNote: '{n} 項只涉及這項請求',
		GenericNote: '{n} 項通用限制',
		SpecificUnknowns: '這項請求有部分內容未能確定',
		NothingSpecific: '沒有只涉及這項請求的未知之處',
		NothingUnknown: '沒有未知之處'
	},
	overview: {
		each: '各項：{list}',
		manyMore: '{first}及另外 {more} 種代幣',
		manyOf:
			'{@who|signer:{owned|true:{owner}|false:你}{at|true:在{list}的餘額|false:的{hasList|true:{list}|false:代幣}}|observer:{owned|true:{owner}|false:發送方}{at|true:在{list}的餘額|false:的{hasList|true:{list}|false:代幣}}}',
		many: '{@who|signer:{unlimited|true:你授權{whom}動用{of}，額度無上限。|false:你授權{whom}動用{of}。}|observer:{unlimited|true:這筆交易授權{whom}動用{of}，額度無上限。|false:這筆交易授權{whom}動用{of}。}}',
		changesInAll: '共 {n} 項變化',
		SendManyPays: '{pays}',
		SendManyEach: '每筆：{list}',
		SendMany:
			'{@who|signer:你把{hasTotal|true:合共 {total}|false:{asset}}{hasN|true:分 {n} 筆|false:}發送{hasTo|true:給{to}|false:出去}。|observer:這筆交易把{hasTotal|true:合共 {total}|false:{asset}}{hasN|true:分 {n} 筆|false:}發送{hasTo|true:給{to}|false:出去}。}',
		HandControl:
			'{@who|signer:{by|none:你把|yours:你從{whose}把|other:你讓{whose}把}{target}的{hasControl|true:{control}|false:控制權}交給{to}。|observer:{by|none:這筆交易把|yours:發送方從{whose}把|other:這筆交易讓{whose}把}{target}的{hasControl|true:{control}|false:控制權}交給{to}。}',
		RunEmitsApproval:
			'{@who|signer:模擬中，代幣{hasSymbol|true:{symbol}|false:}{hasTarget|true:（{target}）|false:}自身的事件記錄了你給{spender}的{size|unlimited:無上限的|amount:{amount}|other:}授權額度。|observer:模擬中，代幣{hasSymbol|true:{symbol}|false:}{hasTarget|true:（{target}）|false:}自身的事件記錄了發送方給{spender}的{size|unlimited:無上限的|amount:{amount}|other:}授權額度。}',
		Unclear: '這項請求的內容沒有說明會做什麼。',
		Batch: '{hasN|true:{n} 個調用|false:多個調用}，按以下次序執行：',
		DescribedCall:
			'描述檔案把這次調用讀作「{title}」{hasFn|true:（{fn}）|false:}{hasTo|true:，即調用{to}|false:}。',
		RunSucceeds:
			'{@who|signer:{state|count:你的錢包：{n} 項變化|list:你的錢包：{list}|power:這筆交易本身不會轉移任何資產；它之後容許做的事，見「簽署之後」。|other:執行成功；你的餘額沒有變化。}|observer:{state|count:發送方的錢包：{n} 項變化|list:發送方的錢包：{list}|power:這筆交易本身不會轉移任何資產；它之後容許做的事，見「此後」。|other:執行成功；發送方的餘額沒有變化。}}',
		WhenExecuted:
			'{state|count:執行後：{n} 項變化|list:執行後：{list}|power:執行後，這筆交易本身不會轉移任何資產；它之後容許做的事，見{@who|signer:「簽署之後」|observer:「此後」}。|other:執行後，未有讀到餘額變化。}',
		Reverts: '{hasWhy|true:失敗：{why}|false:失敗：合約中止並還原}',
		OffChainSignature:
			'{hasSpender|true:簽署時，簽名本身不會執行，亦不會傳送上鏈；{spender}之後可以使用這個簽名（見{@who|signer:「簽署之後」|observer:「此後」}）。|false:簽署時，簽名本身不會執行，亦不會傳送上鏈。}',
		Sentence: '{x}。',
		NotSimulated:
			'{state|Pending:正在模擬……|Inconclusive:模擬中途停止：{why}|other:未有模擬：{why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender}可隨時轉走{owned|true:{owner}|false:你}在上述 {above} 種代幣的全部餘額{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。|observer:{spender}可隨時轉走{owned|true:{owner}|false:發送方}在上述 {above} 種代幣的全部餘額{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。}',
		MaySpendAllMore: '{first}等，合共 {total} 種代幣',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender}可隨時轉走{owned|true:{owner}|false:你}{at|true:在{list}的全部餘額|false:全部的{list}}{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。|observer:{spender}可隨時轉走{owned|true:{owner}|false:發送方}{at|true:在{list}的全部餘額|false:全部的{list}}{sig|true:：這份簽名在使用之前，撤銷授權並不能令它作廢；只有它到期，或它的 nonce 已被用掉，它才會失效|false:，直至授權撤銷為止}。}',
		MaySpendUpToAbove:
			'{@who|signer:{spender}可轉走{owned|true:{owner}|false:你}在上述 {above} 種代幣中的資產，以各自的授權額度為上限。|observer:{spender}可轉走{owned|true:{owner}|false:發送方}在上述 {above} 種代幣中的資產，以各自的授權額度為上限。}',
		MayControl:
			'{@who|signer:{handed|true:{hasOwner|true:{owner}交出後，|false:}{controller}此後可控制{target}的{control}。|false:{controller}此後可控制{hasT|true:{t}|false:你的帳戶}{hasControl|true:：{control}|false:}。}|observer:{handed|true:{hasOwner|true:{owner}交出後，|false:}{controller}此後可控制{target}的{control}。|false:{controller}此後可控制{hasT|true:{t}|false:發送方的帳戶}{hasControl|true:：{control}|false:}。}}',
		MayActAsDelegate:
			'{@who|signer:{controller}此後可{hasWhere|true:在{where}中|false:}代{hasWhose|true:{whose}|false:你}操作。|observer:{controller}此後可{hasWhere|true:在{where}中|false:}代{hasWhose|true:{whose}|false:發送方}操作。}',
		MayRunAsAccount:
			'{@who|signer:{called|true:執行時，{code}的程式碼會以{hasOwner|true:{owner}|false:你的帳戶}身份執行：這個帳戶能做的，它都能做，包括轉走帳戶內的全部資產。|false:{code}的程式碼可以{hasOwner|true:{owner}|false:你的帳戶}身份執行：這個帳戶能做的，它都能做，包括轉走帳戶內的全部資產。}|observer:{called|true:執行時，{code}的程式碼會以{hasOwner|true:{owner}|false:發送方的帳戶}身份執行：這個帳戶能做的，它都能做，包括轉走帳戶內的全部資產。|false:{code}的程式碼可以{hasOwner|true:{owner}|false:發送方的帳戶}身份執行：這個帳戶能做的，它都能做，包括轉走帳戶內的全部資產。}}',
		MayFill:
			'{hasUntil|true:有效至 {until}：這筆訂單|false:這筆訂單}可以{hasVia|true:透過{via}|false:}成交{hasGives|true:；成交時會轉走{gives}|false:}。',
		MayUseSignature:
			'{@who|signer:之後有人可以使用{hasSigner|true:{signer}|false:你}的這個簽名。|observer:之後有人可以使用{hasSigner|true:{signer}|false:發送方}的這個簽名。}',
		MayMoveEveryToken:
			'{@who|signer:{operator}可以轉走{hasOwner|true:{owner}|false:你的帳戶}持有的每一個 {collection}，包括之後收到的，直至這項授權被撤銷。|observer:{operator}可以轉走{hasOwner|true:{owner}|false:發送方帳戶}持有的每一個 {collection}，包括之後收到的，直至這項授權被撤銷。}',
		MayTransferWithSignature:
			'{by|payee:只有接收方{caller}可以提交這個簽名，藉此|caller:只有{caller}可以提交這個簽名，藉此|other:任何持有這個簽名的人都可以}{hasFrom|true:在 {from} 之後|false:}{never|true:|false:{hasFrom|true:、|false:}在 {until} 之前}{hasOwner|true:從{owner}|false:}把{hasWhat|true:{what}|false:代幣}轉給{to}，只限一次{never|true:（永不到期）|false:}。'
	},
	listNames: {
		'OFAC sanctions': 'OFAC 制裁名單',
		'Safe deployments': 'Safe 部署地址名單',
		'Uniswap deployments': 'Uniswap 部署地址名單'
	}
} satisfies BriefTemplates;

/**
 * 卡片的用語（繁體中文範本，由 `card.ts` 綁定）。卡片是最常被讀的地方：標籤和標記保持簡短，一行放得下。
 */
import type { CardTemplates } from './card.ts';

export const CARD_ZH_TW = {
	titleAs: {
		RunCodeAs: '{safe|true:以 Safe 的身分執行程式碼|false:以這個帳戶的身分執行程式碼}',
		CallAs: '{safe|true:以 Safe 的身分呼叫|false:以這個帳戶的身分呼叫}'
	},
	payments: '{n}筆付款',
	total: '合計',
	gives: '{some|true:付出{n}項：|false:付出：}',
	gets: '收到',
	moreGroups: '{tokens|true:+{n}項|false:+{n}個系列}',
	details: '明細',
	less: '收合',
	whose:
		'{whose|safe:Safe 的{slot}|you:{@who|signer:你帳戶的{slot}|observer:發送方帳戶的{slot}}|other:{short}的{slot}}',
	byEvent: '依合約發出的事件：',
	agrees: '與上方「內容」相同',
	agreesLead: '{@who|signer:模擬結果|observer:重新執行的結果}與第一行所說的相符',
	deadlinePassed: '這個時間已經過了',
	signInNoExpiry: '訊息沒有寫明到期時間：訊息裡沒有任何內容會讓這次登入結束',
	otherLoses: '重新執行時，{account}失去：',
	notExecuted: '無法確定：這次呼叫沒有執行（見第②步）',
	cannotSend: '照目前的內容，節點在執行之前就會拒絕這筆交易：它送不出去，也不會花費手續費。',
	walletAmount: '金額',
	walletToken: '代幣合約',
	messageFrame: '要簽署的訊息，照請求的原文呈現（不是 Elume 的文字）：',
	hiddenChars: '這則訊息含有隱藏字元或會改變文字方向的字元，下面以 \\u… 跳脫序列顯示。',
	signInDomain: '網站名稱只是訊息自己寫的：Elume 看不到實際是哪個網站在要求簽署（你的錢包看得到）',
	failsReason: '失敗：合約提供的原因',
	argCount: '{n}個參數 ›',
	change: {
		add: '加入{value}',
		remove: '移除{value}',
		grant: '授予{value}',
		revoke: '從{value}撤銷',
		change: {
			both: '從{before}改為{after}',
			after: '改為{after}',
			before: '不再是{before}',
			none: '有變更'
		},
		transfer: {
			both: '從{before}轉移給{after}',
			after: '轉移給{after}',
			before: '不再屬於{before}',
			none: '有變更'
		}
	},
	delegate: '委託',
	moreTokens: '+{n}種代幣',
	moreMembers: '另有{n}個',
	balanceUnread: '無法讀取{token}的餘額',
	notObserved: '模擬中未出現',
	observed: '模擬結果為{amount}',
	firstSeen: '最早出現在{n}個區塊前 · 找不到建立紀錄',
	title: {
		AuthorizeTransfer: '授權轉帳',
		CancelAuthorization: '撤銷轉帳授權',
		SignForContract: '為合約簽署',
		ApproveSafeMessage: '簽核 Safe 訊息',
		AllowUnlimited: '授權',
		AllowUpTo: '授權',
		AllowAll: '授權全部',
		AllowOnce: '單次授權',
		AllowMany: '授權',
		AllowManyUnlimited: '授權',
		Revoke: '撤銷授權',
		SendAsset: '轉帳',
		SendMany: '轉帳',
		ReceiveAsset: '收款',
		Swap: '兌換',
		Order: '掛單',
		OrderMany: '掛單',
		HandControl: '交出控制權',
		NameDelegate: '指定被委託方',
		DelegateAccount: '帳戶委託',
		RunCodeAs: '{@who|signer:以你的帳戶執行程式碼|observer:以發送方的帳戶執行程式碼}',
		CallAs: '{@who|signer:以你的身分呼叫|observer:以發送方的身分呼叫}',
		CallFunction: '呼叫合約',
		CallUnknown: '呼叫合約',
		Deploy: '部署合約',
		SignIn: '登入',
		SignMessage: '簽署訊息',
		SignRawHash: '簽署原始雜湊',
		Hook: 'Hook',
		Unclear: '無法歸類',
		// 卡片標題用描述檔自己的文字；只有描述檔沒寫時才用這個。
		DescribedCall: '呼叫合約'
	},
	unlimited: '無上限',
	labels: {
		content: '內容',
		party: '對方',
		sim: '{@who|signer:模擬|observer:重新執行}',
		later: '{@who|signer:簽署之後|observer:此後}'
	},
	role: {
		Spender: '被授權方',
		Operator: '操作方',
		Recipient: '接收方',
		Via: '經由',
		Site: '網站',
		contract: '合約',
		to: '目標'
	},
	sender: { signer: '{@who|signer:簽署者|observer:發送方}', smartAccount: '智能帳戶' },
	noSender: {
		signer: '{@who|signer:請求沒有指明簽署者|observer:請求沒有指明發送方}',
		smartAccount: '請求沒有指明智能帳戶'
	},
	unknownCall: '無法辨識的函式',
	identifying: '辨識中……',
	call: '呼叫{fn}',
	batchTitle: '依序執行{n}個呼叫',
	callN: '第{n}個呼叫',
	you: '{@who|signer:你|observer:發送方}',
	expired: '已過期（{time}）',
	neverExpires: '永不到期',
	until: '{time}到期',
	delegationStays: [
		'呼叫會失敗，但委託仍會生效：此後帳戶會執行',
		'的程式碼',
		'呼叫會失敗，但委託仍會生效：此後帳戶會執行它所委託地址的程式碼'
	],
	callPlain: '呼叫',
	authored: '描述檔發布方的原文（未翻譯）',
	callAccount: '{named|true:呼叫智能帳戶的{fn}|false:呼叫智能帳戶}',
	claimMark: '代幣自稱',
	claimTitle: '代幣合約自己宣稱的符號（symbol() 回傳的值），不是來自代幣清單',
	claimSay:
		'代幣自稱：這個符號是代幣合約自己宣稱的（symbol() 回傳的值），未經查核；查過的代幣清單都沒有收錄這個地址。任何合約都可以自稱這個符號。',
	implementationPoint:
		'執行後，{account}會把實作合約換成{implementation}：此後這份程式碼以這個帳戶的身分執行，控制這個帳戶和其中的全部資產。',
	signerDelegated: [
		'{@who|signer:你的帳戶目前執行|observer:發送方的帳戶目前執行}',
		'的程式碼（EIP-7702 委託）'
	],
	failFee:
		'{@who|signer:如果還是發送，這筆交易會失敗，手續費照樣要付|observer:用這個呼叫再發送一筆新交易會失敗，手續費照樣要付}',
	lowBitsYou:
		'{@who|signer:你（這個數值的最後 20 個位元組就是你的地址）|observer:發送方（這個數值的最後 20 個位元組就是它的地址）}',
	amountPending: '數量待定：要選定網路才知道是哪一種代幣',
	refusedUndetermined: '無法確定：模擬時這筆請求被拒絕，拒絕之後的執行結果不算數',
	precompile:
		'{address}是預編譯合約{name}：這個地址執行的是內建程式碼，任何人都無法在這個地址部署其他程式碼',
	laterNoCodeAt:
		'在這條鏈上沒有程式碼（以讀取時的區塊為準）。沒有程式碼的帳戶，只要有人握有它的私鑰，一樣可以使用這項授權；之後也可能有人在這個地址部署程式碼',
	unresolved: '單位無法確定 · 原始值{raw}',
	fieldWarning:
		'{kind|Other:描述檔的提示：{code}|UnknownAddress:未能解析這個地址的名稱|UnknownToken:未能辨識這個代幣|UnknownChain:未能辨識這條鏈|UnknownEncoding:未能辨識這種編碼|UnknownNftCollection:未能辨識這個 NFT 系列|UnknownBlock:未能辨識這個區塊|other:{raw}}',
	laterNoCode:
		'這項授權涉及的某個地址在這條鏈上沒有程式碼（以讀取時的區塊為準）。沒有程式碼的帳戶，只要有人握有它的私鑰，一樣可以使用這項授權；之後也可能有人在那個地址部署程式碼',
	cleaning: {
		removed: '已移除隱藏或改變文字方向的字元：{chars}',
		cut: '原文有{n}個字元，已截斷',
		charSep: '、',
		sep: '；'
	}
} satisfies CardTemplates;

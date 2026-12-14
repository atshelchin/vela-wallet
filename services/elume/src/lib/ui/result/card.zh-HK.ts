/**
 * 卡片的用語（繁體中文（香港）範本，由 `card.ts` 綁定）。
 * 只由香港繁體中文的作者編輯（docs/locales.md）。
 */
import type { CardTemplates } from './card.ts';

export const CARD_ZH_HK = {
	titleAs: {
		RunCodeAs: '{safe|true:以 Safe 的身份執行程式碼|false:以這個帳戶的身份執行程式碼}',
		CallAs: '{safe|true:以 Safe 的身份調用|false:以這個帳戶的身份調用}'
	},
	payments: '{n}筆付款',
	total: '合計',
	gives: '{some|true:付出{n}項：|false:付出：}',
	gets: '收到',
	moreGroups: '{tokens|true:+{n}項|false:+{n}個系列}',
	details: '明細',
	less: '收起',
	whose:
		'{whose|safe:Safe 的{slot}|you:{@who|signer:你帳戶的{slot}|observer:發送方帳戶的{slot}}|other:{short}的{slot}}',
	byEvent: '按合約發出的事件：',
	agrees: '與上方「內容」相同',
	agreesLead: '{@who|signer:模擬結果|observer:重新執行的結果}與第一行所說的相符',
	deadlinePassed: '這個時間已經過去',
	signInNoExpiry: '訊息沒有註明到期時間：訊息中沒有任何內容會令這次登入結束',
	otherLoses: '重新執行時，{account}失去：',
	notExecuted: '無法確定：這次調用沒有執行（見第②步）',
	cannotSend: '按目前的內容，節點在執行前便會拒絕這筆交易：它無法發出，亦不會花費手續費。',
	walletAmount: '數額',
	walletToken: '代幣合約',
	messageFrame: '要簽署的訊息，按請求的原文顯示（並非 Elume 的文字）：',
	hiddenChars: '這則訊息含有隱藏字元或會改變文字方向的字元，下面以 \\u… 轉義序列顯示。',
	signInDomain: '網站名稱只是訊息自己寫的：Elume 看不到實際是哪個網站要求簽署（你的錢包看得到）',
	failsReason: '失敗：合約提供的原因',
	argCount: '{n}個參數 ›',
	change: {
		add: '加入{value}',
		remove: '移除{value}',
		grant: '授予{value}',
		revoke: '從{value}撤銷',
		change: {
			both: '由{before}改為{after}',
			after: '改為{after}',
			before: '不再是{before}',
			none: '有所改變'
		},
		transfer: {
			both: '由{before}轉給{after}',
			after: '轉給{after}',
			before: '不再屬於{before}',
			none: '有所改變'
		}
	},
	delegate: '委託',
	moreTokens: '+{n}種代幣',
	moreMembers: '另有{n}個',
	balanceUnread: '未能讀取{token}的餘額',
	notObserved: '模擬中未見',
	observed: '模擬顯示為{amount}',
	firstSeen: '首次出現於{n}個區塊之前 · 找不到建立紀錄',
	title: {
		AuthorizeTransfer: '授權轉帳',
		CancelAuthorization: '取消轉帳授權',
		SignForContract: '為合約簽署',
		ApproveSafeMessage: '確認 Safe 訊息',
		AllowUnlimited: '授權',
		AllowUpTo: '授權',
		AllowAll: '授權全部',
		AllowOnce: '單次授權',
		AllowMany: '授權',
		AllowManyUnlimited: '授權',
		Revoke: '撤銷授權',
		SendAsset: '發送',
		SendMany: '發送',
		ReceiveAsset: '接收',
		Swap: '兌換',
		Order: '掛單',
		OrderMany: '掛單',
		HandControl: '交出控制權',
		NameDelegate: '指定獲委託方',
		DelegateAccount: '帳戶委託',
		RunCodeAs: '{@who|signer:以你的帳戶執行程式碼|observer:以發送方的帳戶執行程式碼}',
		CallAs: '{@who|signer:代你調用|observer:代發送方調用}',
		CallFunction: '調用合約',
		CallUnknown: '調用合約',
		Deploy: '部署合約',
		SignIn: '登入',
		SignMessage: '簽署訊息',
		SignRawHash: '簽署原始哈希',
		Hook: 'Hook 調用',
		Unclear: '未能分類',
		// 卡片標題用描述檔案自己的字眼；描述檔案沒有標題時才用這一個。
		DescribedCall: '調用合約'
	},
	unlimited: '無上限',
	labels: {
		content: '內容',
		party: '對方',
		sim: '{@who|signer:模擬|observer:重新執行}',
		later: '{@who|signer:簽署之後|observer:此後}'
	},
	role: {
		Spender: '獲授權方',
		Operator: '操作方',
		Recipient: '接收方',
		Via: '經由',
		Site: '網站',
		contract: '合約',
		to: '目標'
	},
	sender: { signer: '{@who|signer:簽署人|observer:發送方}', smartAccount: '智能帳戶' },
	noSender: {
		signer: '{@who|signer:請求沒有列明簽署人|observer:請求沒有列明發送方}',
		smartAccount: '請求沒有列明智能帳戶'
	},
	unknownCall: '未能識別的函數',
	identifying: '正在識別……',
	call: '調用{fn}',
	batchTitle: '依次執行{n}個調用',
	callN: '第{n}個調用',
	you: '{@who|signer:你|observer:發送方}',
	expired: '已過期（{time}）',
	neverExpires: '永不到期',
	until: '有效至{time}',
	delegationStays: [
		'調用會失敗，但委託仍會生效：此後帳戶會執行',
		'的程式碼',
		'調用會失敗，但委託仍會生效：此後帳戶會執行它所委託地址的程式碼'
	],
	callPlain: '調用',
	authored: '描述檔案發布方的原文（未經翻譯）',
	callAccount: '{named|true:調用智能帳戶的{fn}|false:調用智能帳戶}',
	claimMark: '代幣自稱',
	claimTitle: '代幣自稱的符號（取自合約的 symbol()），並非來自名單',
	claimSay:
		'代幣自稱：這個符號由代幣合約自己提供（取自 symbol()），未經核實；已查詢的名單都沒有收錄這個地址。任何合約都可以用這個符號自稱。',
	implementationPoint:
		'執行後，{account}的實現合約會換成{implementation}：此後這份程式碼以這個帳戶的身份執行，控制這個帳戶及其中的全部資產。',
	signerDelegated: [
		'{@who|signer:你的帳戶目前執行|observer:發送方的帳戶目前執行}',
		'的程式碼（EIP-7702 委託）'
	],
	failFee:
		'{@who|signer:如仍然發送，這筆交易會失敗，但仍須支付 Gas 費|observer:以這個調用發送新交易會失敗，但仍須支付 Gas 費}',
	lowBitsYou:
		'{@who|signer:你（這個數值的最後 20 個字節就是你的地址）|observer:發送方（這個數值的最後 20 個字節就是它的地址）}',
	amountPending: '數額待定：屬於哪種代幣，要視乎選擇的網絡',
	refusedUndetermined: '未能確定：模擬時這項請求遭拒絕，拒絕之後的執行結果沒有計算在內',
	precompile:
		'{address}是預編譯合約{name}：這個地址執行的是鏈本身內置的程式碼，永遠不能在這個地址部署其他程式碼',
	laterNoCodeAt:
		'在這條鏈上（按讀取的區塊）沒有程式碼。沒有程式碼的帳戶，只要有人持有它的私鑰，一樣可以使用這項授權；日後亦可能有人在這個地址部署程式碼',
	unresolved: '單位未能確定 · 原始數值{raw}',
	fieldWarning:
		'{kind|Other:描述檔案的提示：{code}|UnknownAddress:未能解析這個地址的名稱|UnknownToken:未能識別這種代幣|UnknownChain:未能識別這條鏈|UnknownEncoding:未能識別這種編碼|UnknownNftCollection:未能識別這個 NFT 系列|UnknownBlock:未能識別這個區塊|other:{raw}}',
	laterNoCode:
		'這項授權涉及的一個地址在這條鏈上（按讀取的區塊）沒有程式碼。沒有程式碼的帳戶，只要有人持有它的私鑰，一樣可以使用這項授權；日後亦可能有人在這個地址部署程式碼',
	cleaning: {
		removed: '已移除隱藏字元或改變文字方向的字元：{chars}',
		cut: '原文{n}個字元，已截斷',
		charSep: '、',
		sep: '；'
	}
} satisfies CardTemplates;

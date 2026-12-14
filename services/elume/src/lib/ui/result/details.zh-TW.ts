/**
 * 說明的細節（繁體中文範本，由 `details.ts` 以同一套與語言無關的程式碼選擇句式並填值）。`fixed` 以核心的標題為索引，
 * 只在核心的英文原句與 `details.en.ts` 的 `fixed` 一致時使用。
 */
import type { DetailsText } from './details.ts';

export const DETAILS_ZH_TW = {
	sep: { list: '、', clause: '；', comma: '，', end: '。' },
	field: {
		Code: '程式碼',
		Nonce: 'Nonce',
		Balance: '原生代幣餘額',
		Name: '名稱',
		Creation: '建立',
		Age: '部署時間',
		Deployer: '部署者',
		Transactions: '交易數',
		FirstTransaction: '第一筆交易',
		Tokens: '持有代幣',
		ExplorerMark: '區塊鏈瀏覽器標記',
		GoPlus: 'GoPlus'
	},
	rawUnits: '代幣{token}的{n}個原始單位',
	channelToday: '（來源今天的回覆）',
	profile: {
		delegated: '執行{delegate}的程式碼（EIP-7702 委託）',
		contract: '合約（{bytes}位元組的程式碼）',
		account: '在這個區塊時沒有程式碼（一般帳戶）',
		nonceContract: '{n}（合約的 Nonce 是它建立過的合約數再加一）',
		nonceAccount: '已發送{n}筆交易',
		creationTx: '於交易{hash}',
		creationBlock: '區塊{block}',
		creationCalled: '一筆發送到{address}的交易',
		age: '在區塊{block}的{days}天前建立（相差{blocks}個區塊）',
		deployer: '{address}發送了建立合約的交易',
		transactionsAtLeast: '至少{n}筆（只計算 Blockscout 的第一頁）',
		noFirstTransaction: '沒有列出',
		firstTransaction:
			'{inBlock|true:區塊{block}中的|false:}交易{hash}{dated|true:（{time}）|false:}',
		noTokens: '沒有 ERC-20 代幣',
		moreTokens: '，以及其他',
		goplusSource: '（GoPlus 的 data_source：{sources}）',
		goplusNoFlag: 'GoPlus 的回覆中，這個地址沒有任何標記欄位；GoPlus 只會標記它有紀錄的地址',
		goplusFlag: '{field}：{answer}',
		goplus: 'GoPlus 回覆{flags}{source}',
		row: '{whose}{name}：{value}',
		gap: '{whose}{name}無法確定：{why}',
		deployerOf: '部署者{address}：'
	},
	refusal: {
		UsageLimit: '已達使用上限',
		MethodNotOffered: '不提供這個方法',
		StatePruned: '節點已不保留這個區塊的狀態',
		AnswerTooLarge: '回應過大',
		Timeout: '逾時',
		Other: '拒絕了請求'
	},
	refusalOf: '{endpoint}：{refusal}',
	more: '{endpoint}回覆{coded|true:（錯誤碼{code}）|false:}（原文）：「{message}」',
	SignInUriHost:
		'訊息寫明的網站是{domain}，但它的 URI {uri}位於{host}：簽署後登入的是{host}的工作階段，不是{domain}的。',
	SignInResourceHosts: '除了網域{domain}之外，這則訊息還授權存取{hosts}上的資源。',
	SignInNoExpiry: '訊息沒有寫明到期時間（Expiration Time），因此登入後的工作階段沒有寫明何時結束。',
	SignInLongExpiryFromBlock:
		'訊息沒有寫明簽發時間（Issued At）；從讀取的區塊{block}{dated|true:（{time}）|false:}算起，要到{expires}才到期：登入後的工作階段最長可以有效一年或更久。',
	SignInLongExpiry:
		'簽發時間為{issued}，到期時間為{expires}：登入後的工作階段最長可以有效一年或更久。',
	TypedDataOtherChain:
		'請求本身標示的是鏈{request}，但結構化資料的簽名域寫的是鏈{domain}。無論錢包目前在哪條鏈上，簽名都會在鏈{domain}上驗證。',
	PastDeadline:
		'{forToken|true:代幣{token}的|false:}截止時間{deadline}早於區塊{block}的時間（{blockTime}）。',
	DelegatecallTargets:
		'這批呼叫以 DELEGATECALL 呼叫{targets}：目標合約的程式碼會以 Safe 本身的身分執行，能控制 Safe 的儲存空間和資產。',
	InitCode: '建立合約的初始化程式碼，共{bytes}位元組。',
	NoDatabaseNameFits:
		'函式簽名資料庫中有{n}個名稱對應{selector}，但它們的參數都和呼叫資料的長度對不上：無法辨識這個函式。',
	ZoneWithoutCode: '訂單的 zone {zone}在區塊{block}沒有程式碼。',
	ZoneSeaport11:
		'{head}依 Seaport 1.1 公開的程式碼，受限訂單除了掛單方和 zone 本身之外，任何成交方都必須經過 zone 同意；沒有程式碼的帳戶不會同意任何成交，所以只有掛單方，或持有 zone 私鑰的人，才能成交這筆訂單（直到有人在 zone 地址部署程式碼為止）。',
	ZoneSeaport:
		'{head}依 Seaport {version}公開的程式碼，受限訂單的每一次成交，只要不是 zone 自己發送的，都必須經過 zone 同意，掛單方也不例外；沒有程式碼的帳戶不會同意任何成交，所以只有持有 zone 私鑰、以 zone 身分發送的人，才能成交這筆訂單（直到有人在 zone 地址部署程式碼為止）。',
	AllowanceAtBlock:
		'在區塊{block}時，{spender}對代幣{token}的授權額度是{amount}個原始單位{expires|true:，{time}到期|false:}。',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: '來源回覆的是今天的狀態；Elume 讀取的是指定的區塊。',
		BothNow: '兩者都是目前的讀數。',
		Unknown: ''
	},
	proxyNone: '沒有',
	ProxyReadingsDisagree:
		'{channel}表示它是{kind}，實作合約為{implementations}；Elume 讀到的是{own}{atBlock|true:（區塊{block}）|false:}。{when}',
	earlierWhat: '（{accounts}個帳戶、{slots}個儲存槽）',
	EarlierApplied: '已套用區塊{block}中排在它前面的{n}筆交易{what}。',
	EarlierNotApplied:
		'沒有套用區塊{block}中排在它前面的{n}筆交易。{why|refused:{refused}|node:節點回覆（原文）：「{node}」|other:}',
	AuthorizationAllChains:
		'這項授權的 chainId 是 0：它在每條鏈上都有效，在任何一條鏈上都能把帳戶委託給{delegate}的程式碼。',
	nonceAt: '（區塊{block}）',
	nonceOnChain: '這是鏈{chain}上的情況；這項委託授權在每條鏈上都有效，在其他鏈上的狀況可能不同。',
	nonceStanding: {
		AlreadyUsed:
			'這項授權的 Nonce 是{signed}；帳戶的 Nonce{atBlock|true:{at}|false: }是{current}：已經用過，不會生效。',
		UsableNow:
			'這項授權的 Nonce 是{signed}，與帳戶的 Nonce{atBlock|true:{at}|false: }一致：現在由其他人發送就能生效。',
		UsableInOwnTransaction:
			'這項授權的 Nonce 是{signed}，比帳戶的 Nonce{at} {current}大一：可以在帳戶自己發送的交易中生效。',
		LaterNonce:
			'這項授權的 Nonce 是{signed}，比帳戶的 Nonce{at} {current}還要後面：要等前面的 Nonce 都用掉之後才能生效。',
		NotDetermined:
			'這項授權的 Nonce 是{signed}；帳戶的 Nonce 無法確定（不知道簽署者是誰，或沒有讀到它的 Nonce），所以無法確定它能否生效。'
	},
	DelegationAssumed:
		'解讀這筆請求時，假設帳戶執行的是{delegate}的程式碼（這是假設，不是從鏈上讀到的）。',
	OtherEvents: '有{n}筆事件日誌不是標準的代幣事件，這裡沒有顯示其中可能記錄的內容。',
	RegistryUnread: '無法讀取 ERC-7730 註冊表（{reason}）：這裡顯示的內容都不是依描述檔呈現的。',
	envOwnHeader: '區塊的時間、coinbase 和隨機數取自這個區塊自己的區塊頭',
	envShifted: '區塊的時間（+{seconds}秒）、coinbase 和隨機數取自讀取狀態的那個區塊',
	envEthereums: '（以太坊的規則；鏈{chain}自己的規則可能不同）',
	RunEnvironment:
		'模擬時不收 Gas 費（GASPRICE 和 BASEFEE 設為 0），實際送出時還要另外支付 Gas；不檢查發送方帳戶的 Nonce；{header}。規則：{rules}{other}。',
	ordersNamed: '；改由委託程式碼中寫到的{n}個地址來要求，結果也一樣',
	OrdersRefused:
		'被拒絕：用帳戶以外的地址透過{tried}要求帳戶轉出 1 wei，帳戶沒有照做{named}（這是試探的結果；其他函式和呼叫方沒有測試）。',
	Precompile:
		'{address}是預編譯合約（{name}）：這個地址執行的是內建程式碼，任何人都無法在這裡部署程式碼，轉進去的原生代幣也拿不回來。',
	NoCodeAt: '地址{address}（{role}）在區塊{block}沒有程式碼。',
	signerIsSender: '，也就是發送方',
	signerNotSender: '，不是發送方：它委託的是這個帳戶，而不是發送方的帳戶',
	signerForm: {
		YParity: '',
		LegacyV: '（以舊式的 v = {v}表示，奇偶位依 v − 27 取得）',
		HighS: '（它的 s 值位於上半區：照原樣會被拒絕，把 s 換成對應的低位形式後就有效）'
	},
	AuthorizationSigner: '{signer}{who}{form}。',
	AuthorizationHighS:
		'授權{index}的簽名使用 high s。照原樣送出時，協定會拒絕（EIP-2），但任何拿到這個簽名的人都能把 s 換成對應的低位形式，換過之後就是{signer}的有效授權：委託仍可能生效。{given|true:這筆交易帶的是原樣的簽名，所以這一項會被略過。|false:}',
	SafeSignsMessage:
		'執行後，Safe {safe}會把一則{bytes}位元組的訊息（SafeMessage 雜湊{hash}）標記為已簽署：此後 Safe 的 ERC-1271 檢查會直接認定這則訊息已由 Safe 簽署，不需要擁有者再簽一次。{mayBeHash|true:這則訊息剛好 32 位元組，可能是任何內容的雜湊，光看訊息本身無法得知 Safe 認可的是什麼。|false:}',
	TrailingBytes:
		'呼叫資料在顯示的參數之後還多了{bytes}位元組：目標地址的程式碼讀得到這些資料，但這裡沒有顯示內容。',
	DutchAuctionAt:
		'依區塊{block}的時間{dated|true:（{time}）|false:}計算為{now}；這一項會從{start}的{startAmount}，變動到{end}的{endAmount}{zero|true:，屆時為零|false:}。',
	DutchAuction:
		'這筆訂單要求成交方支付的第{item}項，會在{start}到{end}之間，從{startAmount}降到{endAmount}{zero|true:：越接近結束時成交，這一項付得越少，最後幾乎為零|false:}。',
	proceedsNone: '{@who|signer:你|observer:發送方}完全收不到',
	proceedsSome: '{@who|signer:你|observer:發送方}至少收到{amount}',
	proceedsEach: '至少有{other}付給{recipient}，佔訂單以這種代幣支付總額的{share}（{mine}）',
	ProceedsMaterial: '{list}。',
	ProceedsFee:
		'{list}：不超過 1%，其餘付給{@who|signer:你|observer:發送方}，因此推斷這是手續費，而不是分潤。',
	SignerDelegated: '{account}執行的是{delegate}的程式碼{atBlock|true:（區塊{block}）|false:}。',
	readHash: '（{hash}）',
	readChain: '，鏈{chain}',
	ReadAtFirst:
		'區塊{block}{h}{chain}，也就是交易{tx}所在區塊的上一個區塊：模擬從這裡的狀態開始（這筆交易是所在區塊的第一筆）。',
	ReadAtApplied:
		'緊接在交易{tx}之前（區塊{next}中的第{position:nth}筆）{chain}：區塊{block}之後的狀態，再加上同一區塊中排在它前面的交易。',
	ReadAtNotApplied:
		'區塊{block}之後的狀態{h}{chain}，而不是緊接在交易{tx}之前（區塊{next}中的第{position:nth}筆）：同一區塊中排在它前面的{indexed|true:{index}筆|false:}交易沒有套用。',
	ReadAt: '區塊{block}{h}{chain}{latest|true:，開始檢查時的最新區塊|false:}',
	channel: {
		SaysVerified: '表示已驗證{said|true:（{text}）|false:}',
		NotVerified: '未驗證',
		NoAnswer: '沒有可用的回覆{said|true:（{text}）|false:}',
		NotForThisChain: '不涵蓋這條鏈',
		NotAsked: '未查詢'
	},
	channelOf: '{channel}：{what}',
	SourcesFound: '{channel}上的{contract}，{language}，編譯器{compiler}{today}',
	calledWhose: { implementation: '實作合約', contract: '合約' },
	channelUnnamed: '來源',
	CalledReproduced: '{signature}（以{whose}已重現的 ABI 在此計算雜湊）',
	CalledFunction:
		'{signature}，來自{whose}的 ABI。這個函式簽名的雜湊確實是{selector}，但這份 ABI 只是{channel}的說法，沒有在此重現。',
	DecodedReproduced:
		'以原始碼的 ABI 解碼，這份原始碼經 Elume 編譯後與鏈上程式碼一致（參數名稱來自這份原始碼）',
	Decoded:
		'以{channel}提供的 ABI 解碼，這份 ABI 沒有經過 Elume 編譯核對：參數的型別和名稱都只是{channel}的說法。',
	fixed: {
		'No verified sources': '回覆的來源都沒有這段程式碼的原始碼，所以無法讀出它做什麼。',
		'What a simulation cannot promise':
			'請求上鏈之前，鏈上狀態可能改變（餘額、價格、授權額度，或其他交易先執行），所以即使上面每個數字在模擬當下都正確，實際結果仍可能不同。',
		"Events are the tokens' own account":
			'代幣事件是代幣合約自己決定要發出的，balanceOf、symbol() 和 decimals() 也是代幣合約自己的程式碼：合約想發出什麼事件、回傳什麼值都可以。原生代幣的變化則直接來自模擬出的狀態。',
		'Upgradeable proxy':
			'代理合約中存著實際執行的程式碼（實作合約）的地址，控制代理合約的人隨時可以把它指向其他程式碼。以下說明的是目前的版本。',
		'Delegates the account (EIP-7702)':
			'這筆交易帶有 EIP-7702 授權：協定套用的每一項，都會把簽署者帳戶的程式碼設為所列的合約，之後由那份合約掌控這個帳戶持有的一切。每一項是否套用，都寫在它旁邊。',
		'What the signed authorization does':
			'簽署之後，這組授權就成為一份許可：任何拿到它的人，都可以把它放進一筆由任何帳戶發送的 EIP-7702 交易（類型 4）；協定接著會把簽署者帳戶的程式碼設為被委託方的程式碼，由那段程式碼掌控這個帳戶持有的一切，直到另一項授權取代它。',
		'Transaction type: not stated': '請求沒有寫明交易類型，也沒有任何類型專屬的欄位：由錢包決定。',
		'Names shown for addresses':
			'代幣的名稱和符號來自代幣合約本身，ENS 名稱來自反向紀錄並經過正向核對：合約可以替自己取任何名字。每個名稱旁邊都會顯示地址。',
		'What the items are worth':
			'這裡沒有價格資訊：你可以自行比較這筆訂單付出的資產，和掛單方換回的資產。',
		'Who the spender is': '這裡沒有查核被授權方是已知的合約，還是某個人的帳戶。',
		'What accepts this signature':
			'訊息簽名由收到它的程式碼或服務驗證；請求沒有說明是哪一方，所以無法確定對方會把這個簽名當成什麼來用。',
		'Where this signature is used':
			'除非訊息文字本身有寫，否則訊息簽名不會綁定任何網站、合約或鏈；從請求無法確定它會用在哪裡。',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'第一行符合登入訊息的格式。它寫的網域還沒有和要求簽名的網站核對，訊息的其餘部分也沒有解析。'
	}
} satisfies DetailsText;

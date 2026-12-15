/**
 * 第①步各方、呼叫的三種讀法和第⑤步摘要的用語（繁體中文範本；`party-words.ts` 以同一套與語言無關的程式碼選擇句式）。
 * `listName` 和 `answered` 仍是程式碼（協定名稱經 `displayName` 取自 `identity/name.zh-TW.ts`）：清單名稱有中文的叫法，`answered` 裡的日期緊貼中文（不加空格）。
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

/** 核心的清單標題（英文）在台灣讀者眼中的名稱；這裡沒有的，以標題加上種類稱呼：「ScamSniffer 封鎖清單」。 */
const LISTS: Record<string, string> = {
	'OFAC sanctions': 'OFAC 制裁清單',
	'Safe deployments': 'Safe 部署清單',
	'Uniswap deployments': 'Uniswap 部署清單'
};

const listName = (title: string, kind: 'block' | 'allow' | 'token' | null): string => {
	const named = LISTS[title];
	if (named) return named;
	const word =
		kind === 'block'
			? '封鎖清單'
			: kind === 'allow'
				? '允許清單'
				: kind === 'token'
					? '代幣清單'
					: '';
	return word ? `${title} ${word}` : title;
};

export const PARTY_ZH_TW = {
	tag: {
		ListedProtocol: 'Elume 的資料表把它記為{name}{hasCode|true: · {code}|false:}',
		OnBlockList: '在{list}中',
		OnAllowList: '在{list}中列為{label}',
		OnTokenList: '在{list}中{sym|true:，符號為{symbol}|false:}',
		OnNoList: '{any|false:不在任何清單中|true:不在查過的{n}份清單中：{lists}}',
		ProviderFlag: '{provider}{day}：{flag}',
		Contract: '合約',
		NoCodeAtBlock: '此區塊無程式碼',
		DelegatedAccount: '已委託的帳戶（EIP-7702）',
		DeployedDaysBefore: '{pinned|true:在這個區塊的{days}天前部署|false:{days}天前部署}',
		SourceReproduced: '原始碼已在此重現',
		SourceByChannel: '原始碼由{channel}提供',
		SourceNotFound: '找不到原始碼'
	},
	cardTag: {
		ListedProtocol: '列在 Elume 的資料表中{hasCode|true: · {code}|false:}',
		OnAllowList: '列在{list}中'
	},
	tagTitle: {
		OnBlockList: '{publisher}發布的封鎖清單：這裡的事實只是「這個地址在清單上」',
		DeployedDaysBefore: '以讀取地址概況時的區塊{block}為基準',
		OnNoList: '不在任何已啟用的清單中',
		ListedProtocol:
			'Elume 的資料表在這條鏈上把這個地址記為這個名稱，程式碼核對則是把它的程式碼與存檔比對：這只說明它是哪個合約，不說明它會怎麼使用你簽出的權限。',
		OnAllowList: '協定自己公布的合約清單：只說明這是哪個合約，不說明它會怎麼使用你簽出的權限。'
	},
	code: {
		Matches: '程式碼與存檔一致',
		Differs: '程式碼不同',
		NotRead: '未讀取程式碼',
		NoHashOnFile: '沒有存檔的雜湊'
	},
	listName,
	listSep: '、',
	flagRecorded: '（{dated|true:{day}|false:}記錄當時查到的結果）',
	flagAnswered: '（{dated|true:{day}查到的結果|false:今天查到的結果}）',
	atBlock: '讀取於區塊{block}',
	claimBy:
		'{by|GoPlus:根據 GoPlus（{hasHost|true:{host}，|false:}非開源服務）|other:根據 Blockscout{hasHost|true:（{host}）|false:}}',
	bytes: '{n}位元組',
	days: '{pinned|true:這個區塊的{d}天前|false:{d}天前}',
	daysTitle: '相對於區塊{block}',
	block: '區塊{n}',
	nonce: 'Nonce（交易序號）{n}',
	txs: '{more|true:至少|false:}{n}筆交易',
	list: {
		BlockList: '在{list}中（{publisher}發布）',
		AllowList: '列在{list}中{hasLabel|true:：{label}|false:}',
		TokenList: '在{list}中{hasLabel|true:：{label}|false:}'
	},
	notLoaded: '無法讀取：{titles}',
	goplusCreated: '建立過{n}個被標記為惡意的合約',
	from: {
		kind: {
			Descriptor: 'ERC-7730 描述檔',
			TokenList: '代幣清單，套用 ERC-20 範本',
			SelectorTemplate: '依選擇器套用的 ERC-20 範本',
			AbiReproduced: '已在此重現的原始碼{named|true:（{channel}）|false:}',
			Reproduced: '已在此重現的原始碼{named|true:（{channel}）|false:}',
			AbiByChannel: '{named|true:{channel}|false:原始碼來源}提供的 ABI，未在此編譯核對',
			ChannelWord: '{named|true:{channel}|false:原始碼來源}提供的 ABI，未在此編譯核對',
			ListedCode: 'Elume 收錄的合約 ABI',
			SignatureDatabase:
				'公開的函式簽名資料庫依選擇器比對：沒有參數名稱，而且其他函式可能共用這個選擇器'
		},
		none: '沒有任何來源提供名稱',
		via: '；經由實作合約{via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		// 當時記錄的報告，回覆屬於記錄當時（資料有日期時寫出日期），絕不寫成「今天」。
		const when =
			d === 'recorded' ? '記錄當時' : recorded ? `記錄當時（${d}）` : d === 'today' ? '今天' : d;
		return `這是${when}查到的結果，不是區塊 ${readable(a.after, intl).full} 當時的狀態`;
	},
	unlisted: '另有{n}種不在任何清單中的代幣',
	likeListed:
		'{kind|Same:符號與{list}清單上的{symbol}相同，但地址不同|CaseDiffers:符號與{list}清單上的{symbol}只差在大小寫，但地址不同|HiddenCharacters:去掉不可見字元後，符號與{list}清單上的{symbol}相同，但地址不同|LookAlike:符號與{list}清單上的{symbol}外觀相似，但地址不同|other:符號與{list}清單上的{symbol}相近，但地址不同}',
	disagree: '{list}的{field}是{listed}，Elume 收錄的是{elume}',
	gapReasons: {
		NotAnsweredYet: '尚未回覆',
		NoAnswer: '提供方沒有回覆',
		ErrorStatus: '回傳了錯誤狀態',
		RpcNull: 'RPC 沒有回傳任何內容',
		NoRecord: '提供方沒有這筆紀錄',
		ChainNotCovered: '這條鏈不在提供方的涵蓋範圍內',
		SwitchedOff: '已在設定中關閉',
		SkippedForBudget: '為了減少請求次數而略過',
		NotRead: '未讀取',
		IdentifiedByCodeHash: '未查詢（已依程式碼雜湊確認身分）',
		SignersOwnAccount: '未查詢（這是簽署者自己的帳戶）'
	},
	gapReason: '：{reason}',
	proxyNames: '名稱來自實作合約：{impl} · 代理合約自稱{proxy}',
	claimant: {
		Erc7730Descriptor: 'ERC-7730 描述檔',
		Attestation: '證明（ERC-8176）',
		SourceChannel: '原始碼來源',
		TheToken: '代幣本身',
		ExplorerProfile: '區塊鏈瀏覽器的地址概況',
		ElumeList: 'Elume 清單',
		ChainDirectory: '鏈目錄',
		CowApi: 'CoW 的 API',
		ListPublisher: '清單發布方',
		GoPlus: 'GoPlus',
		ElumeInference: 'Elume 的推斷',
		Other: '其他來源'
	},
	profile: '地址概況',
	deployerOf: '部署者的地址概況',
	label: {
		kind: '類型',
		age: '部署時間',
		deployer: '部署者',
		activity: '鏈上活動',
		balance: '餘額',
		holdings: '持有資產',
		name: '區塊鏈瀏覽器名稱',
		mark: '區塊鏈瀏覽器標記',
		goplus: 'GoPlus',
		lists: '清單',
		differences: '兩個來源的定義不同'
	},
	word: {
		contract: '合約',
		noCode: '沒有程式碼（一般帳戶）',
		noCodeAtBlock: '在那個區塊時沒有程式碼',
		deployerSender: '部署者（建立合約交易的發送方）',
		creatorInTx: '建立者（在交易中執行建立的地址）',
		deployerPerSourcify: 'Sourcify：部署者（建立合約交易的發送方）',
		creatorPerBlockscout: 'Blockscout：建立者（執行建立的地址）',
		delegatedTo: '委託給',
		goplusOff: '已在設定中關閉',
		goplusPending: '查詢中……',
		goplusNoFlag: '它的回覆中沒有任何標記（它只標記自己有紀錄的地址）',
		goplusNoData: 'GoPlus 沒有這條鏈的資料',
		onNoList: '不在任何已啟用的清單中',
		notOnLoaded: '不在已讀取的清單中',
		noListEnabled: '沒有啟用任何清單',
		listsLoading: '正在載入清單……',
		moreTokens: '以及其他',
		atLeast: '以上'
	},
	noProfile: '沒有地址概況',
	gap: '無法確定',
	firstSeen: '第一筆交易',
	why: '原因',
	copy: '複製',
	goplusSays: 'GoPlus 表示：',
	goplusFlag: {
		Cybercrime: '涉及網路犯罪',
		MoneyLaundering: '涉及洗錢',
		FinancialCrime: '涉及金融犯罪',
		DarkwebTransactions: '有暗網交易',
		PhishingActivities: '涉及網路釣魚',
		StealingAttack: '涉及竊取攻擊',
		BlackmailActivities: '涉及勒索',
		Sanctioned: '受到制裁',
		Mixer: '是混幣器',
		FakeKyc: '涉及偽造 KYC',
		FakeToken: '涉及假冒代幣',
		FakeStandardInterface: '偽造標準介面',
		HoneypotRelatedAddress: '與蜜罐有關（可以買入、但無法賣出的代幣）',
		MaliciousMiningActivities: '涉及惡意挖礦',
		GasAbuse: '濫用 Gas',
		Reinit: '涉及重新初始化（reinit）',
		BlacklistDoubt: '疑似有惡意行為'
	},
	views: {
		label: '同一段呼叫資料的三種讀法',
		key: { descriptor: '描述檔', abi: 'ABI', raw: '原始' },
		absent: {
			descriptor: '找不到描述檔',
			abi: '找不到可用來解碼的 ABI',
			raw: '沒有呼叫資料'
		},
		noDescriptor: {
			NoneRegistered: '註冊表中沒有這個合約的描述檔',
			NoCodeAtAddress: '這個地址在這條鏈上沒有程式碼：沒有適用的描述檔'
		},
		provenance: '名稱來源：',
		registry: 'ERC-7730 註冊表',
		official: '官方註冊表',
		attested: '已附證明',
		unattested: '未附證明',
		template: '依選擇器範本',
		listed: '依{by}的代幣清單與 ERC-20 範本',
		selector: '選擇器',
		length: '長度',
		hex: '資料',
		digest: '呼叫資料摘要',
		showAll: '顯示全部{n}位元組'
	},
	compare: {
		title: '摘要',
		term: {
			calldata: '呼叫資料摘要（ERC-8213）',
			eip712: 'EIP-712 摘要',
			domain: '簽名域雜湊（Domain Hash）',
			message: '訊息雜湊（Message Hash）',
			erc191: '簽名摘要（EIP-191）',
			userOpHash: '使用者操作雜湊（userOpHash）',
			authorization: 'EIP-7702 授權雜湊'
		},
		hint: {
			calldata:
				'支援 ERC-8213 的錢包或硬體錢包在盲簽時會顯示這個呼叫資料摘要，錢包上顯示的應與這裡完全一致',
			eip712: '實際簽署的雜湊；只顯示一個雜湊的錢包，應該顯示這一個',
			domain: '硬體錢包盲簽結構化資料時會顯示為「Domain hash」，應與這裡一致',
			message: '硬體錢包盲簽結構化資料時會顯示為「Message hash」，應與這裡一致',
			erc191: '加上 EIP-191 前綴後實際簽署的雜湊；會顯示雜湊的錢包，應該顯示這一個',
			userOpHash:
				'EntryPoint 為這個使用者操作算出的雜湊；會顯示 userOpHash 的錢包或 Bundler，應該顯示這一個',
			authorization: '這項授權實際簽署的雜湊；會顯示授權雜湊的錢包或硬體錢包，應該顯示這一個'
		},
		call: '第{n}個呼叫',
		notComputed: '未能計算',
		bytes: '{n}位元組'
	},
	claimMark: '代幣自稱',
	claimTitle: '代幣合約自己宣稱的符號（symbol() 回傳的值），不是來自代幣清單',
	listsLink: '清單與來源'
} satisfies PartyText;

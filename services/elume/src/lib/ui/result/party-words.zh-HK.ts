/**
 * 第①步各方、調用的三種讀法和第⑤步摘要的用語（繁體中文（香港）範本；`party-words.ts` 以同一套與語言無關的
 * 程式碼選擇句式）。`listName` 和 `answered` 仍是程式碼（協議名稱經 `displayName` 取自 `identity/name.zh-HK.ts`）：名單名稱有中文的叫法，
 * `answered` 裡的日期緊貼漢字。只由香港繁體中文的作者編輯（docs/locales.md）。
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

/** 核心的名單標題（英文）在香港讀者眼中的叫法；這裡沒有的，以標題加上名單類型稱呼。 */
const LISTS: Record<string, string> = {
	'OFAC sanctions': 'OFAC 制裁名單',
	'Safe deployments': 'Safe 部署列表',
	'Uniswap deployments': 'Uniswap 部署列表'
};

const listNameZhHk = (title: string, kind: 'block' | 'allow' | 'token' | null): string => {
	const named = LISTS[title];
	if (named) return named;
	const word =
		kind === 'block'
			? '封鎖名單'
			: kind === 'allow'
				? '允許名單'
				: kind === 'token'
					? '代幣列表'
					: '';
	return word ? `${title} ${word}` : title;
};

/** 拉丁字母或數字開頭的日期，前面與漢字之間留一個空格。 */
const spaced = (s: string) => (/^[0-9A-Za-z]/.test(s) ? ` ${s}` : s);

export const PARTY_ZH_HK = {
	tag: {
		ListedProtocol: 'Elume 的資料表把它記為{name}{hasCode|true: · {code}|false:}',
		OnBlockList: '列於{list}',
		OnAllowList: '{list}把它列為{label}',
		OnTokenList: '列於{list}{sym|true:，符號為{symbol}|false:}',
		OnNoList: '{any|false:未列於任何名單|true:已查的{n}份名單都沒有列出：{lists}}',
		ProviderFlag: '{provider}{day}：{flag}',
		Contract: '合約',
		NoCodeAtBlock: '在這個區塊沒有程式碼',
		DelegatedAccount: '已委託帳戶（EIP-7702）',
		DeployedDaysBefore: '{pinned|true:在這個區塊之前{days}天部署|false:{days}天前部署}',
		SourceReproduced: '源代碼已由 Elume 重現',
		SourceByChannel: '源代碼來自{channel}',
		SourceNotFound: '找不到源代碼'
	},
	cardTag: {
		ListedProtocol: '列於 Elume 的資料表{hasCode|true: · {code}|false:}',
		OnAllowList: '列於{list}'
	},
	tagTitle: {
		OnBlockList: '{publisher}發布的封鎖名單：這個地址列於這份名單，這一點是事實',
		DeployedDaysBefore: '以區塊{block}為準（地址資料在這個區塊讀取）',
		OnNoList: '不在任何已啟用的名單上',
		ListedProtocol:
			'Elume 的資料表在這條鏈上把這個地址記為這個名稱，程式碼核對則是把它的程式碼與存檔比對：這只說明它是哪一個合約，並不說明它會如何使用你簽出的權限。',
		OnAllowList: '協議自己公布的合約名單：只說明這是哪一個合約，並不說明它會如何使用你簽出的權限。'
	},
	code: {
		Matches: '程式碼與存檔一致',
		Differs: '程式碼不符',
		NotRead: '未讀取程式碼',
		NoHashOnFile: '沒有存檔的哈希值'
	},
	listName: listNameZhHk,
	listSep: '、',
	flagRecorded: '（記錄時的回應{dated|true:，{day}|false:}）',
	flagAnswered: '（{dated|true:{day}的回應|false:今天的回應}）',
	atBlock: '於區塊{block}讀取',
	claimBy:
		'{by|GoPlus:據 GoPlus（{hasHost|true:{host}，|false:}非開源服務）|other:據 Blockscout{hasHost|true:（{host}）|false:}}',
	bytes: '{n}字節',
	days: '{pinned|true:這個區塊之前{d}天|false:{d}天前}',
	daysTitle: '區塊{block}之前',
	block: '區塊{n}',
	nonce: 'Nonce（交易序號）{n}',
	txs: '{n}{more|true:筆或以上|false:筆}交易',
	list: {
		BlockList: '列於{list}（由{publisher}發布）',
		AllowList: '列於{list}{hasLabel|true:，標示為{label}|false:}',
		TokenList: '列於{list}{hasLabel|true:，標示為{label}|false:}'
	},
	notLoaded: '未能讀取：{titles}',
	goplusCreated: '曾建立{n}個被列為惡意的合約',
	from: {
		kind: {
			Descriptor: 'ERC-7730 描述檔案',
			TokenList: '代幣列表，配合 ERC-20 範本',
			SelectorTemplate: '按選擇器套用 ERC-20 範本',
			AbiReproduced: 'Elume 重現的源代碼{named|true:（{channel}）|false:}',
			Reproduced: 'Elume 重現的源代碼{named|true:（{channel}）|false:}',
			AbiByChannel: '{named|true:{channel}|false:某個源代碼來源}提供的 ABI，未經 Elume 重現',
			ChannelWord: '{named|true:{channel}|false:某個源代碼來源}提供的 ABI，未經 Elume 重現',
			ListedCode: 'Elume 收錄合約的 ABI',
			SignatureDatabase:
				'公開簽名數據庫按選擇器配對：沒有參數名稱，而且其他函數可能共用同一個選擇器'
		},
		none: '沒有來源提供名稱',
		via: '；經由實現合約{via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		// 紀錄中的回應屬於記錄時（資料有日期就附上），永遠不說「今天」。
		const when =
			d === 'recorded'
				? '記錄時'
				: recorded
					? `記錄時（${d}）`
					: d === 'today'
						? '今天'
						: spaced(d);
		return `這是${when}的回應，並非區塊 ${readable(a.after, intl).full} 當時的狀態`;
	},
	unlisted: '另有{n}種代幣未列於任何名單',
	likeListed:
		'{kind|Same:符號與{list}名單上的{symbol}相同，但地址不同|CaseDiffers:符號與{list}名單上的{symbol}只有大小寫不同，但地址不同|HiddenCharacters:移除不可見字元後，符號與{list}名單上的{symbol}相同，但地址不同|LookAlike:符號與{list}名單上的{symbol}字形相近，但地址不同|other:符號與{list}名單上的{symbol}相近，但地址不同}',
	disagree: '{list}的{field}是{listed}；Elume 收錄的是{elume}',
	gapReasons: {
		NotAnsweredYet: '尚未回應',
		NoAnswer: '提供方沒有回應',
		ErrorStatus: '傳回了錯誤狀態',
		RpcNull: 'RPC 沒有傳回任何內容',
		NoRecord: '提供方沒有相關紀錄',
		ChainNotCovered: '這條鏈不在提供方的涵蓋範圍內',
		SwitchedOff: '已在設定中關閉',
		SkippedForBudget: '為減少請求數目而略過',
		NotRead: '未讀取',
		IdentifiedByCodeHash: '未查詢（已按程式碼哈希識別）',
		SignersOwnAccount: '未查詢（這是簽署人自己的帳戶）'
	},
	gapReason: '：{reason}',
	proxyNames: '名稱來自實現合約：{impl} · 代理合約自稱{proxy}',
	claimant: {
		Erc7730Descriptor: 'ERC-7730 描述檔案',
		Attestation: '證明（ERC-8176）',
		SourceChannel: '源代碼來源',
		TheToken: '代幣本身',
		ExplorerProfile: '區塊鏈瀏覽器的地址資料',
		ElumeList: 'Elume 的名單',
		ChainDirectory: '鏈目錄',
		CowApi: 'CoW 的 API',
		ListPublisher: '名單發布方',
		GoPlus: 'GoPlus',
		ElumeInference: 'Elume 的推斷',
		Other: '其他來源'
	},
	profile: '地址資料',
	deployerOf: '部署者的地址資料',
	label: {
		kind: '類型',
		age: '部署時間',
		deployer: '部署者',
		activity: '活動',
		balance: '餘額',
		holdings: '持有資產',
		name: '區塊鏈瀏覽器上的名稱',
		mark: '區塊鏈瀏覽器標記',
		goplus: 'GoPlus',
		lists: '名單',
		differences: '兩個來源的定義不同'
	},
	word: {
		contract: '合約',
		noCode: '沒有程式碼（普通帳戶）',
		noCodeAtBlock: '在該區塊沒有程式碼',
		deployerSender: '部署者（建立交易的發送方）',
		creatorInTx: '建立者（在交易中執行建立的地址）',
		deployerPerSourcify: 'Sourcify：部署者（建立交易的發送方）',
		creatorPerBlockscout: 'Blockscout：建立者（執行建立的地址）',
		delegatedTo: '委託給',
		goplusOff: '已在設定中關閉',
		goplusPending: '查詢中……',
		goplusNoFlag: '它的回應中沒有任何標記（它只標記自己有紀錄的地址）',
		goplusNoData: 'GoPlus 沒有這條鏈的數據',
		onNoList: '不在任何已啟用的名單上',
		notOnLoaded: '已讀取的名單都沒有列出',
		noListEnabled: '沒有啟用名單',
		listsLoading: '正在載入名單……',
		moreTokens: '還有更多',
		atLeast: '或以上'
	},
	noProfile: '沒有取得地址資料',
	gap: '未能確定',
	firstSeen: '首筆交易',
	why: '原因',
	copy: '複製',
	goplusSays: 'GoPlus 表示：',
	goplusFlag: {
		Cybercrime: '涉及網絡犯罪',
		MoneyLaundering: '涉及洗錢',
		FinancialCrime: '涉及金融犯罪',
		DarkwebTransactions: '有暗網交易',
		PhishingActivities: '涉及網絡釣魚',
		StealingAttack: '涉及盜竊攻擊',
		BlackmailActivities: '涉及勒索',
		Sanctioned: '受制裁',
		Mixer: '是混幣器',
		FakeKyc: '涉及虛假 KYC',
		FakeToken: '涉及假冒代幣',
		FakeStandardInterface: '偽造標準介面',
		HoneypotRelatedAddress: '與蜜罐有關（可以買入但無法賣出的代幣）',
		MaliciousMiningActivities: '涉及惡意挖礦',
		GasAbuse: '濫用 Gas',
		Reinit: '涉及重新初始化（reinit）',
		BlacklistDoubt: '疑似有惡意行為'
	},
	views: {
		label: '同一段調用數據的三種讀法',
		key: { descriptor: '描述檔案', abi: 'ABI', raw: '原始數據' },
		absent: {
			descriptor: '沒有描述檔案',
			abi: '沒有可用於解碼的 ABI',
			raw: '沒有調用數據'
		},
		noDescriptor: {
			NoneRegistered: '註冊表沒有為這個合約登記描述檔案',
			NoCodeAtAddress: '這個地址在這條鏈上沒有程式碼：不適用任何描述檔案'
		},
		provenance: '名稱來源：',
		registry: 'ERC-7730 註冊表',
		official: '官方註冊表',
		attested: '已附證明',
		unattested: '未附證明',
		template: '按選擇器範本',
		listed: '按{by}的代幣列表及 ERC-20 範本',
		selector: '選擇器',
		length: '長度',
		hex: '數據',
		digest: '調用數據摘要',
		showAll: '顯示全部{n}字節'
	},
	compare: {
		title: '摘要',
		term: {
			calldata: '調用數據摘要（ERC-8213）',
			eip712: 'EIP-712 摘要',
			domain: '簽名域哈希（Domain Hash）',
			message: '訊息哈希（Message Hash）',
			erc191: '簽名摘要（EIP-191）',
			userOpHash: '用戶操作哈希（userOpHash）',
			authorization: 'EIP-7702 委託授權哈希'
		},
		hint: {
			calldata: '支援 ERC-8213 的錢包或硬件錢包在盲簽時會顯示這個調用數據摘要；兩者必須完全相同',
			eip712: '實際簽署的哈希；只顯示一個哈希的錢包應顯示這一個',
			domain: '硬件錢包盲簽結構化訊息時會顯示為「Domain hash」；兩者必須相同',
			message: '硬件錢包盲簽結構化訊息時會顯示為「Message hash」；兩者必須相同',
			erc191: '加上 EIP-191 前綴後實際簽署的哈希；顯示哈希的錢包應顯示這一個',
			userOpHash:
				'EntryPoint 為這個用戶操作計算的哈希；顯示 userOpHash 的錢包或 Bundler 應顯示這一個',
			authorization: '這項委託授權實際簽署的哈希；顯示委託授權哈希的錢包或硬件錢包應顯示這一個'
		},
		call: '第{n}個調用',
		notComputed: '未能計算',
		bytes: '{n}字節'
	},
	claimMark: '代幣自稱',
	claimTitle: '代幣自稱的符號（取自合約的 symbol()），並非來自名單',
	listsLink: '名單與來源'
} satisfies PartyText;

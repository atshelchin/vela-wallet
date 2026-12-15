/**
 * 展示頁的繁體中文（台灣）文案。鍵與 en.ts 完全一致（showcase.spec.ts 檢查）。
 * 事件的事實（經過、損失、名稱）只改寫事件紀錄（fixture）本身的文字，不增不減；不替讀者下判斷。
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('zh-TW').format(n);
/** 整頁同一種時間寫法（#lib/format/time.ts）：讀者自己的時區，並標明時差。 */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'zh-TW');
const kib = (bytes: number) =>
	bytes < 1024
		? `${bytes} 位元組`
		: `${new Intl.NumberFormat('zh-TW', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseZhTw: ShowcaseMessages = {
	nav: { cases: '案例' },

	landing: {
		what: '用白話看懂錢包要你簽署的是什麼。',
		scan: '掃描',
		scanHint: '接收另一台裝置螢幕上顯示的請求',
		privacy: '不連接錢包，也不需要私鑰；按下「檢查」時，會送出請求中的地址來讀取鏈上資料',
		dataLink: '資料會傳到哪裡',
		howTitle: '使用方式',
		steps: ['在錢包裡複製請求', '貼上或掃描', '看懂它會做什麼'],
		principle: '事實、模擬、聲明、推斷分開呈現；不判斷安全與否。',
		examplesTitle: '範例',
		examples: [
			['send-usdc', '發送 USDC'],
			['uniswap-swap', '在 Uniswap 兌換'],
			['bybit-2025', 'Bybit，2025']
		] as [string, string][],
		allCases: '所有案例',
		shelfIncidents: '過往事件',
		shelfEveryday: '常見操作'
	},

	cases: {
		metaTitle: '案例 · Elume',
		description: '經典的簽名事件與常見操作：原始請求與 Elume 的解讀並排對照，取自預先產生的報告。',
		title: '案例',
		lede: '真實的簽名請求，各附一份預先產生的 Elume 解讀。虛構的案例都會標明是範例。',
		filters: '顯示',
		filter: { everyday: '常見操作', incident: '經典事件' },
		open: '開啟',
		example: '範例（虛構）',
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? `，${example}` : ''}：${line}${when ? `日期：${when}。` : ''}`,
		back: '所有案例'
	},

	case: {
		metaTitle: (title: string) => `${title} · Elume 案例`,
		recordingTitle: '這份紀錄',
		rawTitle: '簽署時的原始請求',
		rawSub: '錢包被要求簽署的完整原文。至於某個錢包當時怎麼顯示它，這裡沒有記錄。',
		rawVerbatim: '原文',
		rawUnfold: '展開完整請求',
		rawFold: '收合',
		rawUnfolded: '結構化資料（展開）',
		rawUnfoldedNote: '同一則訊息，只是重新縮排方便閱讀：把 params[1] 解析後重新輸出。',
		elumeTitle: 'Elume 呈現的內容',
		elumeSub:
			'已預先產生，開啟就能看；按「在同一區塊重新執行」會現在再執行一次，即時讀取鏈上資料。',
		mode: '檢視',
		simple: '簡易',
		pro: '進階',
		sourcesTitle: '來源與細節',
		happenedTitle: '事件經過',
		usedForTitle: '常見用途：',
		labelGap: '',
		fields: {
			date: '日期',
			who: '事件',
			chain: '鏈',
			loss: '損失',
			noLoss: '事件紀錄中沒有寫明',
			sources: '來源',
			tx: '交易',
			attribution: '與事件的關聯依據'
		},
		attribution: {
			published: '有來源公開了這筆交易，並已在鏈上確認',
			matched: '依日期、代幣和金額比對；沒有任何來源公開過這筆交易',
			weak: '只依月份、代幣、類型和大致金額比對；沒有任何來源公開過這筆交易'
		} as Record<string, string>,
		readingShows: 'Elume 的解讀顯示：',
		readingMissing: (titles: string[]) =>
			`這份預先產生的解讀中沒有：${titles.map((t) => `「${t}」`).join('、')}。`,
		readingNote:
			'這幾行是事後才挑出來的。新的攻擊可能利用別的機制，一般的請求也可能出現同樣的內容：Elume 只負責說明，不做判斷。',
		devTitle: '給開發者：這個請求是怎麼重建的',
		rebuild: '重建檢查',
		signerNote: '簽署者',
		notKnowable: '單看請求本身無法得知的事',
		sourceOf: '取自',
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elume 的測試語料（${name}${entry ? `，條目 ${entry}` : ''}）`,
			examples: (note: string | null) =>
				`Elume 的範例${note ? `（${note === 'constructed' ? '虛構' : note.replace(/^adversarial /, '對抗樣本 ')}）` : ''}`,
			mined: (hash: string, block: number) =>
				`已上鏈的交易 ${hash}（區塊 ${num(block)}），依發送方錢包當時送出的 eth_sendTransaction 重建`,
			permit2: (hash: string, block: number) =>
				`Universal Router 交易 ${hash}（區塊 ${num(block)}）中的 PERMIT2_PERMIT 指令，依擁有者簽署的結構化資料重建；其中附帶的簽名，這裡沒有重新驗證`,
			filled: (hash: string, block: number, file: string) =>
				`已在交易 ${hash}（區塊 ${num(block)}）中成交，依據 ${file}`,
			join: (a: string, b: string) => `${a}；${b}`
		},
		constructed: '語料庫中虛構的範例，不是在鏈上出現過的請求。',
		recorded: (when: string) => `產生於 ${dateTime(when)}`,
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`這份報告產生於 ${dateTime(when)}${block != null ? `，依據${tx ? `區塊 ${num(block)} 中這筆交易之前` : `區塊 ${num(block)} 當時`}的鏈上狀態` : ''}。按「在同一區塊重新執行」，就能在同一個區塊上，現在重新檢查這個請求。`,
		techTitle: '技術細節',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}，依伺服器的方式執行（不在這裡編譯原始碼，採用來源服務的驗證結果）；時限 ${deadline} 秒，最多 ${requests} 次請求`,
		stateTx: (block: number, index: number) =>
			`這筆交易執行前一刻的狀態（區塊 ${num(block)} 中的第 ${num(index)} 筆）`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `區塊 ${num(block)} 開始時的狀態，不含這筆之前的 ${num(missing)} 筆交易`
				: `區塊 ${num(block)} 開始時的狀態`,
		stateAfter: (block: number) => `區塊 ${num(block)} 結束後的狀態`,
		stateNone: '沒有讀取鏈上狀態',
		contractsNow:
			'這份解讀中的合約資訊（名稱、原始碼、代理合約目前執行的程式碼）讀取的是今天的鏈上狀態，不是那個區塊當時的狀態。',
		notIncidentPosition: '不是事件發生當下的鏈上狀態',
		aboutRecording: '關於這份紀錄',
		whyNoTx: (method: string, chain: string) =>
			`在 ${chain} 上，Elume 詢問的節點對這筆交易的 ${method} 回傳了 null，所以讀不到它之前的狀態；這個案例改依它所在區塊開始時的狀態產生報告。`,
		whyPartial: (n: number, hosts: string[]) =>
			`被要求追蹤這個區塊的節點都沒有成功${hosts.length ? `（${hosts.join('、')}）` : ''}，所以這個狀態沒有套用同一區塊中更早的 ${num(n)} 筆交易。`,
		whyOther: '無法使用事件發生當下的鏈上狀態；Elume 核心提供的原因見下方。',
		original: 'Elume 核心的原文',
		engine: '引擎',
		runLive: '在同一區塊重新執行',
		runLiveHint:
			'現在重新模擬同一個請求：即時讀取同一區塊（同一筆交易之前）的鏈上狀態，而不是使用這份預先產生的報告。',
		showCode: '傳到另一台裝置',
		copyRequest: '複製請求',
		copied: '已複製',
		notRecorded: '這個案例還沒有預先產生的報告。',
		failed: (why: string) => `無法讀取預先產生的報告：${why}`
	},

	scan: {
		metaTitle: '掃描請求 · Elume',
		description: '透過 Lumen Code 從另一個螢幕接收簽名請求，再檢查它。相機畫面不會離開這個頁面。',
		title: '掃描請求',
		back: '上一頁',
		lede: '把相機對準另一台裝置顯示的碼。畫面只在這個頁面裡讀取，不會上傳。',
		privacyTitle: '開啟相機之前',
		privacy: [
			'瀏覽器會詢問相機權限。Elume 只用相機讀取另一個螢幕上的碼。',
			'所有解碼都在這個頁面裡完成。任何影像、請求的任何一個位元組，都不會傳送到任何地方。',
			'收到的文字會先顯示給你看。在你確認之前，不會檢查任何內容。'
		],
		start: '開啟相機',
		fromFile: '改用影片檔',
		fromFileHint: '螢幕錄影，或用手機拍下的 Lumen Code 影片。',
		stop: '停止',
		again: '重新掃描',
		starting: '正在開啟相機……',
		aim: '把相機對準碼，讓整個碼都在畫面內；寧可靠近一點，也不要傾斜。',
		seen: '找到碼了：正在接收……',
		notSeen: '正在尋找碼……',
		progress: (got: number, need: number | null) =>
			need
				? `已收到 ${num(got)} 個封包，約需 ${num(need)} 個`
				: `已收到 ${num(got)} 個封包，正在等待總大小`,
		percent: (p: number) => `${p}%`,
		restarted: '檔案的完整性檢查沒有通過，所以傳輸已自動重新開始（很少發生）。',
		stats: (frames: number, ms: number) => `已讀取 ${num(frames)} 個影格 · 每個 ${ms} 毫秒`,
		denied: '相機權限沒有開啟。你可以在瀏覽器的網站設定中允許，或改用錄好的影片。',
		noCamera: '找不到相機。你可以改用錄好的影片。',
		unsupported:
			'這個瀏覽器無法在這裡開啟相機（頁面必須透過 https 或 localhost 開啟）。你可以改用錄好的影片。',
		failedCamera: (why: string) => `無法開啟相機：${why}`,
		receivedTitle: '已收到',
		receivedLede: '以下就是收到的完整內容。請先確認這是你要傳送的請求，再檢查它。',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · 傳送時的名稱為「${name}」` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `鏈 ${chain}` : '', at ? `狀態時間點 ${at}` : ''].filter(Boolean).join(' · '),
		inspect: '檢查這個請求',
		refusedTitle: '這不是簽名請求',
		problem: {
			empty: '沒有收到任何內容。',
			'too-large': (bytes: number) =>
				`發送方宣告的大小為 ${kib(bytes)}；請求最多只能有 1 MiB，所以沒有接收。`,
			'not-text': '收到的內容不是 UTF-8 文字，所以不是 JSON-RPC 請求。',
			'not-json': '收到的是文字，但不是 JSON。',
			'not-request': '收到的是 JSON，但不是 JSON-RPC 請求（沒有「method」欄位）。',
			method: (method: string) =>
				`「${method}」不是 Elume 能讀取的請求方法（eth_sendTransaction、eth_signTypedData_v4、personal_sign、eth_sendUserOperation……）。`,
			params: '這個請求沒有可以讀取的 params。'
		},
		helpTitle: '如何把請求傳到這裡',
		help: [
			'在另一台裝置上開啟 Elume 的任一個案例，選擇「傳到另一台裝置」。',
			'或是開啟 lumencode.link/send，貼上請求文字，讓它顯示碼。',
			'從電腦傳到手機也一樣：在電腦上顯示碼，在手機上開啟這個頁面。'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code 是開放協定（MIT 授權條款）；這個頁面使用它的參考接收器。'
	},

	show: {
		title: '顯示為 Lumen Code',
		lede: 'Lumen Code 用一格格不斷變化的彩色方塊，把資料從一個螢幕傳給一台相機。在另一台裝置上開啟 elume.dev/scan，把相機對準這裡：不經過網路、也不需要帳號，請求就能傳過去。',
		close: '關閉',
		paused: '已暫停',
		pause: '暫停',
		resume: '繼續',
		size: (bytes: number) => `正在傳送 ${kib(bytes)}`,
		reduced: '這個碼會持續變化：它正是靠變化來傳送資料。只有在這個對話框開啟時才會播放。',
		failed: '這個請求太大，無法在這裡顯示成碼。'
	},

	items: {
		'bybit-2025': {
			title: 'Bybit 冷錢包',
			verb: 'Safe 交易',
			asset: 'Safe 本身',
			line: '一筆以 DELEGATECALL 呼叫另一個合約的 Safe 交易：那段程式碼會以 Safe 自己的身分執行。',
			usedFor: null,
			happened:
				'簽署者在遭入侵的 Safe{Wallet} 介面上看到的是一筆普通轉帳，實際簽下的卻是一筆以 DELEGATECALL 呼叫攻擊者合約的 SafeTx；那個合約的 transfer() 覆寫了 Safe 的實作合約，錢包隨後被盜空。',
			loss: '約 14 億至 15 億美元',
			name: 'Bybit 冷錢包',
			cardTitle: 'Safe 背後的程式碼被換掉 · Bybit 2025',
			cardLine: '他們以為自己確認的是一筆普通轉帳；這個簽名卻讓另一段程式碼接管了整個多簽錢包。'
		},
		'curve-dns-approve-2022': {
			title: 'Curve 前端遭劫持',
			verb: '授權',
			asset: 'USDC',
			line: '遭劫持的專案網站要求的一筆 USDC 授權，額度無上限。',
			usedFor: null,
			happened: '把 USDC 授權給攻擊者的合約，額度無上限。',
			loss: '約 57 萬美元',
			name: 'Curve 前端遭劫持（無上限授權）',
			cardTitle: 'USDC 無上限授權給陌生地址 · Curve 2022',
			cardLine: '遭劫持的網站要求一筆無上限的授權。'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2 批次簽名（PEPE、APU）',
			verb: '簽署 Permit',
			asset: 'PEPE、APU',
			line: '一個鏈下簽名：兩種代幣的 Permit2 授權額度都無上限，而且永不到期。',
			usedFor: null,
			happened:
				'一個 Permit2 PermitBatch，以最大的額度和最晚的到期時間，授權給盜幣者的地址。這個地址在區塊 20957741（事件交易所在的區塊）之前沒有程式碼，之後才有合約：報告讀取的是這個區塊的父區塊狀態，讀到「沒有程式碼」，對那個狀態來說是正確的。',
			loss: '約 139 萬美元',
			name: 'Permit2 PermitBatch 釣魚（PEPE、APU）',
			cardTitle: '一個簽名，交出兩種代幣、永不到期 · PEPE 2024',
			cardLine: '一個鏈下簽名，讓另一個地址可以轉走這兩種代幣的全部數量，沒有到期時間。'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin Rose 的 Seaport 訂單',
			verb: '簽署訂單',
			asset: '{n} 項資產',
			line: '一筆 Seaport 訂單，幾乎沒有換回任何東西，就送出 {n} 項資產。',
			usedFor: null,
			happened: '一筆 Seaport 1.1 訂單，以總共 0.001 ETH 讓出 40 個 NFT 和 WETH。',
			loss: '約 110 萬至 200 萬美元的 NFT',
			name: 'Kevin Rose 的 Seaport 訂單',
			cardTitle: '{n} 項資產幾乎白送 · Kevin Rose 2023',
			cardLine: '一筆交易市集的掛單，幾乎沒有換回任何東西，就把這些資產送出。'
		},
		'bayc-instagram-transfer-2022': {
			title: '無聊猿 Instagram 釣魚事件',
			verb: '發送',
			asset: '一個 NFT',
			line: '一筆普通的 NFT 轉帳，在釣魚連結上簽署（連結來自專案的 Instagram 帳號）。',
			usedFor: null,
			happened: '受害者自己把 NFT 轉給了攻擊者（safeTransferFrom）。',
			loss: '約 280 萬美元',
			name: '無聊猿 Instagram 釣魚事件',
			cardTitle: 'NFT 直接轉給了陌生人 · BAYC 2022',
			cardLine: '一筆普通轉帳，在釣魚連結上簽署。'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702 批次授權',
			verb: '授權 ×{n}',
			asset: '{n} 種代幣',
			line: '一筆發往簽署者自己委託帳戶的交易，執行了 {n} 項無上限授權。',
			usedFor: null,
			happened:
				'一筆發往受害者自己 EIP-7702 委託帳戶（MetaMask 的 delegator）的交易，一次執行了 10 項給盜幣者的無上限授權（九次 approve、一次 increaseAllowance，每次針對不同的代幣）。',
			loss: '約 14.6 萬美元',
			name: 'EIP-7702 批次授權釣魚',
			cardTitle: '一次給出 {n} 項無上限授權 · 2025',
			cardLine: '一筆發往簽署者自己帳戶的交易，讓陌生地址可以動用 {n} 種代幣。'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital（Arbitrum）',
			verb: 'Safe 交易',
			asset: '協定合約',
			line: '一筆轉移借貸池地址提供者合約（addresses provider）擁有權的 Safe 交易。',
			usedFor: null,
			happened:
				'惡意軟體讓簽署者看到一筆例行交易，他們的硬體錢包實際簽下的，卻是一筆把借貸池地址提供者合約的擁有權轉給攻擊者合約的 SafeTx；那個合約隨後升級了借貸池。',
			loss: '約 5,000 萬美元（含 BNB Chain）',
			name: 'Radiant Capital（Arbitrum）',
			cardTitle: '協定的擁有權被交出 · Radiant 2024',
			cardLine: '以例行 Safe 交易的樣子簽署，卻把一個合約交給了新的擁有者。'
		},
		'venus-update-delegate-2025': {
			title: 'Venus 使用者（updateDelegate）',
			verb: '委託',
			asset: '借貸部位',
			line: '一次呼叫，讓另一個地址可以操作簽署者的借貸部位。',
			usedFor: null,
			happened:
				'遭入侵的用戶端把一次贖回（redeem）換成 updateDelegate(attacker, true)，讓攻擊者可以用這個部位借款，再把它掏空。',
			loss: '約 1,350 萬美元',
			name: 'Venus 使用者（updateDelegate）',
			cardTitle: '陌生地址可以操作你的借款 · Venus 2025',
			cardLine: '一次呼叫，讓另一個地址可以在借貸協定裡代你操作。'
		},
		'send-usdc': {
			title: '發送 USDC',
			verb: '發送',
			asset: 'USDC',
			line: '把穩定幣轉給另一個地址。',
			usedFor: '付款給別人，或把穩定幣轉到交易所或另一個錢包。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: '發送 ETH',
			verb: '發送',
			asset: 'ETH',
			line: '一筆單純的 ETH 轉帳，不經過任何合約。',
			usedFor: '用 ETH 付款給別人，或替另一個錢包補充 ETH。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: '授權 Uniswap 動用 USDT',
			verb: '授權',
			asset: 'USDT',
			line: '讓 Uniswap 的授權合約之後可以動用你的 USDT。',
			usedFor: '在 Uniswap 這類應用程式第一次兌換某種代幣之前，先授權一次。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: '在 Uniswap 兌換',
			verb: '兌換',
			asset: 'USDC → USDT',
			line: '在 Uniswap 上兌換兩種穩定幣。',
			usedFor: '依市價把一種代幣換成另一種。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: '在 Lido 質押 ETH',
			verb: '質押',
			asset: 'ETH → stETH',
			line: '把 ETH 交給 Lido，換回 stETH。',
			usedFor:
				'把 ETH 交給 Lido 質押，並拿回代表這份質押的 stETH。Elume 對這個呼叫沒有自己的模型：卡片標題取自 Lido DAO 發布的 ERC-7730 描述檔，並註明出處，旁邊附上模擬結果。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: '在 Aave 借入 USDT',
			verb: '借入',
			asset: 'USDT',
			line: '從 Aave 借入 USDT，並記下你欠的債務。',
			usedFor:
				'以存入 Aave 的資產作為擔保，借入代幣。Elume 對這個呼叫沒有自己的模型：卡片標題取自 Aave DAO 發布的 ERC-7730 描述檔，並註明出處，旁邊附上模擬結果。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: '一筆會失敗的兌換（OKX 路由合約）',
			verb: '兌換',
			asset: '代幣',
			line: '換回的數量會低於你設定的最少數量，所以整筆呼叫都會失敗，所有變動都會還原。',
			usedFor:
				'透過兌換合約把一種代幣換成另一種。模擬顯示失敗的原因：執行時收到的數量，少於這次呼叫要求的最少數量。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: '一筆會失敗的兌換（UTB 合約）',
			verb: '兌換',
			asset: '代幣',
			line: '其中一次代幣呼叫失敗，整筆呼叫因此失敗，所有變動都會還原。',
			usedFor:
				'透過兌換合約把一種代幣換成另一種。執行到一次代幣轉帳時失敗，卡片引用了那則錯誤訊息，至於這次轉帳為什麼失敗，Elume 未能確定。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: '給 Uniswap 的授權簽名',
			verb: '簽署 Permit',
			asset: '一種代幣',
			line: 'Uniswap 在兌換前要求的鏈下簽名。',
			usedFor: '讓 Uniswap 在這次兌換中動用某種代幣，不必另外發送一筆授權交易。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'UniswapX 訂單',
			verb: '簽署訂單',
			asset: 'USDT → WETH',
			line: '一筆簽好的訂單，由別人替你完成成交。',
			usedFor: '兌換時不必自己支付網路手續費：其他人會競相來完成這張訂單。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safe 批次付款',
			verb: 'Safe 交易',
			asset: 'ETH',
			line: '一位擁有者對共用 Safe 帳戶一批付款所做的簽名。',
			usedFor: '從共用帳戶一次付款給好幾個人，團隊和 DAO 常這樣做。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: '用以太坊登入',
			verb: '登入',
			asset: '一個網站',
			line: '一則登入訊息：沒有交易，也不涉及代幣。',
			usedFor: '用錢包登入網站，取代密碼。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: '撤銷代幣授權',
			verb: '撤銷授權',
			asset: 'LBTC',
			line: '一個 Safe 把某個應用程式對代幣的授權額度改回零。',
			usedFor: '不再使用某個應用程式時，撤銷它動用你代幣的權限。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: '智能帳戶付款',
			verb: '發送',
			asset: 'USDC',
			line: '智能錢包發出的一筆 USDC 付款。',
			usedFor: '從智能錢包發送（通行密鑰、由他人代付 Gas）：它送出的是這種操作，而不是一般交易。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};

/**
 * 展示頁的繁體中文（香港）：首頁、案例、掃描頁和 Lumen Code 對話框。鍵與 en.ts 完全一致（showcase.spec.ts 檢查）。
 * 事件的事實（經過、損失、名稱）只按事件紀錄（fixture）本身的文字寫出，不增不減。
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('zh-HK').format(n);
/** 全頁統一的時間寫法（#lib/format/time.ts）：讀者所在時區，並註明 UTC 時差。 */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'zh-HK');
const kib = (bytes: number) =>
	bytes < 1024
		? `${bytes} 字節`
		: `${new Intl.NumberFormat('zh-HK', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseZhHk: ShowcaseMessages = {
	nav: { cases: '案例' },

	landing: {
		what: '用淺白的文字，看清錢包要你簽署的是什麼。',
		scan: '掃描',
		scanHint: '接收另一部裝置螢幕上顯示的請求',
		privacy: '不連接錢包，不涉及私鑰；按「檢查」後，會傳送請求中的地址以讀取鏈上數據',
		dataLink: '資料去向',
		howTitle: '使用方法',
		steps: ['在錢包內複製請求', '貼上或掃描', '看清請求會做什麼'],
		principle: '事實、模擬、聲明與推斷分開列出；Elume 不會判斷是否安全。',
		examplesTitle: '例子',
		examples: [
			['send-usdc', '發送 USDC'],
			['uniswap-swap', '在 Uniswap 兌換'],
			['bybit-2025', 'Bybit，2025 年']
		] as [string, string][],
		allCases: '所有案例',
		shelfIncidents: '重大事件',
		shelfEveryday: '日常操作'
	},

	cases: {
		metaTitle: '案例 · Elume',
		description: '重大簽名事件與日常操作：原始請求與 Elume 的解讀並列，取自預先記錄的報告。',
		title: '案例',
		lede: '真實的簽名請求，各附 Elume 預先記錄的解讀。凡屬虛構的，都會標明為例子。',
		filters: '顯示',
		filter: { everyday: '日常操作', incident: '重大事件' },
		open: '開啟',
		example: '例子（虛構）',
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? `（${example}）` : ''}：${line}${when ? `日期：${when}。` : ''}`,
		back: '所有案例'
	},

	case: {
		metaTitle: (title: string) => `${title} · Elume 案例`,
		recordingTitle: '這份紀錄',
		rawTitle: '簽署時的請求',
		rawSub: '這是當時要求錢包簽署的原文。個別錢包當時如何顯示，這裡沒有紀錄。',
		rawVerbatim: '簽署時的原文',
		rawUnfold: '顯示完整請求',
		rawFold: '收起',
		rawUnfolded: '展開的結構化訊息',
		rawUnfoldedNote: '同一則訊息，只是重新縮排方便閱讀：把 params[1] 解析後重新輸出。',
		elumeTitle: 'Elume 顯示的內容',
		elumeSub:
			'已預先記錄，開啟即可看到；按「在同一區塊重新執行」會現在再執行一次，即時讀取鏈上數據。',
		mode: '顯示模式',
		simple: '簡易',
		pro: '專業',
		sourcesTitle: '來源與詳情',
		happenedTitle: '事件經過',
		usedForTitle: '用途：',
		labelGap: '',
		fields: {
			date: '日期',
			who: '事件',
			chain: '鏈',
			loss: '損失',
			noLoss: '事件紀錄沒有列明',
			sources: '來源',
			tx: '交易',
			attribution: '與事件的關聯依據'
		},
		attribution: {
			published: '有來源公布了這筆交易，並已在鏈上確認',
			matched: '按日期、代幣和金額配對；沒有來源公布過這筆交易',
			weak: '只按月份、代幣、類型和大致金額配對；沒有來源公布過這筆交易'
		} as Record<string, string>,
		readingShows: 'Elume 的解讀列出：',
		readingMissing: (titles: string[]) =>
			`這份紀錄的解讀中沒有：${titles.map((t) => `「${t}」`).join('、')}。`,
		readingNote:
			'這幾項是事後挑選的。新的攻擊可能依靠其他手法，一般的請求亦可能出現同樣的項目：Elume 只作描述，不作判斷。',
		devTitle: '給開發者：這項請求如何重建',
		rebuild: '重建核對',
		signerNote: '簽署人',
		notKnowable: '單憑請求本身無法得知的事',
		sourceOf: '取自',
		source: {
			corpus: (name: string, entry: string | null) =>
				`Elume 的測試語料庫（${name}${entry ? `，條目 ${entry}` : ''}）`,
			examples: (note: string | null) =>
				`Elume 的例子${note ? `（${note === 'constructed' ? '虛構' : note.replace(/^adversarial /, '對抗樣本 ')}）` : ''}`,
			mined: (hash: string, block: number) =>
				`已上鏈的交易 ${hash}（區塊 ${num(block)}），按發送方錢包當時送出的 eth_sendTransaction 重建`,
			permit2: (hash: string, block: number) =>
				`Universal Router 交易 ${hash}（區塊 ${num(block)}）中的 PERMIT2_PERMIT 指令，按擁有人簽署的結構化訊息重建；這裡沒有再次核實指令附帶的簽名`,
			filled: (hash: string, block: number, file: string) =>
				`根據 ${file}，已在交易 ${hash}（區塊 ${num(block)}）中成交`,
			join: (a: string, b: string) => `${a}；${b}`
		},
		constructed: '取自語料庫的虛構例子，並非在鏈上出現過的請求。',
		recorded: (when: string) => `記錄於 ${dateTime(when)}`,
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`這份報告記錄於 ${dateTime(when)}${
				block != null
					? tx
						? `，所依據的是區塊 ${num(block)} 中這筆交易之前的鏈上狀態`
						: `，所依據的是區塊 ${num(block)} 時的鏈上狀態`
					: ''
			}。按「在同一區塊重新執行」，可以在同一個區塊上，現在再次檢查這項請求。`,
		techTitle: '技術詳情',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}，按伺服器的方式執行（不在這裡編譯源代碼，採用源代碼來源的驗證結果）；時限 ${deadline} 秒，最多 ${requests} 次請求`,
		stateTx: (block: number, index: number) =>
			`這筆交易執行前的狀態（區塊 ${num(block)} 中的第 ${num(index)} 筆）`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `區塊 ${num(block)} 開始時的狀態，未計入這筆交易之前的 ${num(missing)} 筆交易`
				: `區塊 ${num(block)} 開始時的狀態`,
		stateAfter: (block: number) => `區塊 ${num(block)} 之後的狀態`,
		stateNone: '沒有讀取鏈上狀態',
		contractsNow:
			'這份解讀中的合約資訊（名稱、源代碼、代理合約執行哪段程式碼）是按今日的鏈上狀態讀取，而非該區塊時的狀態。',
		notIncidentPosition: '並非事件發生時的位置',
		aboutRecording: '關於這份紀錄',
		whyNoTx: (method: string, chain: string) =>
			`Elume 查詢的節點在 ${chain} 上對這筆交易的 ${method} 傳回 null，因此無法讀取交易之前的狀態；這個案例改為按交易所在區塊開始時的狀態記錄。`,
		whyPartial: (n: number, hosts: string[]) =>
			`Elume 要求節點追蹤這個區塊，但節點都未能完成${hosts.length ? `（${hosts.join('、')}）` : ''}，因此這個狀態沒有計入區塊中較早的 ${num(n)} 筆交易。`,
		whyOther: '無法使用事件發生時的位置；Elume 給出的原因見下文。',
		original: 'Elume 的英文原文',
		engine: '引擎',
		runLive: '在同一區塊重新執行',
		runLiveHint:
			'現在重新模擬同一項請求：即時讀取同一區塊（同一筆交易之前）的鏈上狀態，而不是使用這份紀錄。',
		showCode: '發送到另一部裝置',
		copyRequest: '複製請求',
		copied: '已複製',
		notRecorded: '這個案例尚未有記錄的報告。',
		failed: (why: string) => `無法讀取已記錄的報告：${why}`
	},

	scan: {
		metaTitle: '掃描接收請求 · Elume',
		description: '透過 Lumen Code 從另一個螢幕接收簽名請求，然後檢查。相機畫面不會離開這個頁面。',
		title: '掃描接收請求',
		back: '返回',
		lede: '把相機對準另一部裝置顯示的 Lumen Code。畫面只在這個頁面內讀取，從不上載。',
		privacyTitle: '開啟相機之前',
		privacy: [
			'瀏覽器會要求使用相機的權限。Elume 只用相機讀取另一個螢幕上的碼。',
			'所有解碼都在這個頁面內完成。任何影像、請求的任何一個字節都不會傳送出去。',
			'收到的文字會先顯示給你看。在你確認之前，不會檢查任何內容。'
		],
		start: '開啟相機',
		fromFile: '改用影片檔案',
		fromFileHint: 'Lumen Code 的螢幕錄影，或用手機拍下的影片。',
		stop: '停止',
		again: '再掃描一次',
		starting: '正在開啟相機……',
		aim: '把相機對準碼，讓整個碼都在畫面內；寧可靠近一點，也不要傾斜。',
		seen: '已找到碼：正在接收……',
		notSeen: '正在尋找碼……',
		progress: (got: number, need: number | null) =>
			need
				? `已收到 ${num(got)} 個數據包，共約 ${num(need)} 個`
				: `已收到 ${num(got)} 個數據包，正在等待總大小`,
		percent: (p: number) => `${p}%`,
		restarted: '檔案核對不符，傳輸已自動重新開始（這種情況很少見）。',
		stats: (frames: number, ms: number) => `已讀取 ${num(frames)} 幀 · 每幀 ${ms} 毫秒`,
		denied: '未獲准使用相機。你可以在瀏覽器的網站設定中允許，或改用錄好的影片。',
		noCamera: '找不到相機。你可以改用錄好的影片。',
		unsupported:
			'這個瀏覽器無法在這裡開啟相機（頁面須經 https 或 localhost 開啟）。你可以改用錄好的影片。',
		failedCamera: (why: string) => `無法開啟相機：${why}`,
		receivedTitle: '已收到',
		receivedLede: '以下就是收到的原文。請確認這是你打算發送的請求，然後再檢查。',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · 發送時名為「${name}」` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `鏈 ${chain}` : '', at ? `狀態時間點 ${at}` : ''].filter(Boolean).join(' · '),
		inspect: '檢查這項請求',
		refusedTitle: '這不是簽名請求',
		problem: {
			empty: '沒有收到任何內容。',
			'too-large': (bytes: number) =>
				`發送方表示的大小是 ${kib(bytes)}；請求最大為 1 MiB，因此沒有接收。`,
			'not-text': '收到的內容不是 UTF-8 文字，因此不是 JSON-RPC 請求。',
			'not-json': '收到的是文字，但不是 JSON。',
			'not-request': '收到的是 JSON，但不是 JSON-RPC 請求（沒有「method」欄位）。',
			method: (method: string) =>
				`「${method}」不是 Elume 可讀取的簽署方法（eth_sendTransaction、eth_signTypedData_v4、personal_sign、eth_sendUserOperation……）。`,
			params: '這項請求沒有可讀取的 params。'
		},
		helpTitle: '如何把請求發送到這裡',
		help: [
			'在另一部裝置上開啟 Elume 的案例，選擇「發送到另一部裝置」。',
			'或開啟 lumencode.link/send，貼上請求文字，再顯示所產生的碼。',
			'由電腦到手機也一樣：在電腦上顯示碼，在手機上開啟這個頁面。'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code 是開放協議（MIT 許可證）；這個頁面使用其參考接收器。'
	},

	show: {
		title: '以 Lumen Code 顯示',
		lede: 'Lumen Code 以一格格不斷變化的彩色方格，把數據從一個螢幕傳到一部相機。在另一部裝置上開啟 elume.dev/scan，把相機對準這裡：請求毋須經過網絡，亦毋須帳戶，就能傳送過去。',
		close: '關閉',
		paused: '已暫停',
		pause: '暫停',
		resume: '繼續',
		size: (bytes: number) => `正在發送 ${kib(bytes)}`,
		reduced: '這個碼會不斷變化，正是靠變化來傳送數據；只會在這個對話框開啟時運作。',
		failed: '這項請求太大，無法在這裡顯示為碼。'
	},

	items: {
		'bybit-2025': {
			title: 'Bybit 冷錢包',
			verb: 'Safe 交易',
			asset: 'Safe 本身',
			line: '一筆以 DELEGATECALL 調用另一個合約的 Safe 交易：該合約的程式碼會以 Safe 自身的身份執行。',
			usedFor: null,
			happened:
				'簽署人在已被入侵的 Safe{Wallet} 介面上看到的是一筆普通轉帳，簽署的卻是一個以 DELEGATECALL 調用攻擊者合約的 SafeTx；該合約的 transfer() 改寫了 Safe 的實現合約，錢包隨後被清空。',
			loss: '約 14 億至 15 億美元',
			name: 'Bybit 冷錢包',
			cardTitle: 'Safe 背後的程式碼被調換 · Bybit 2025',
			cardLine: '他們以為只是確認一筆普通轉帳；這個簽名卻讓另一段程式碼接管了整個多簽錢包。'
		},
		'curve-dns-approve-2022': {
			title: 'Curve 前端遭劫持',
			verb: '授權',
			asset: 'USDC',
			line: '一項額度無上限的 USDC 授權，由遭劫持的項目網站提出。',
			usedFor: null,
			happened: '授權攻擊者的合約動用 USDC，額度無上限。',
			loss: '約 57 萬美元',
			name: 'Curve 前端遭劫持（無上限授權）',
			cardTitle: '陌生地址可無上限動用 USDC · Curve 2022',
			cardLine: '遭劫持的網站要求一項額度無上限的授權。'
		},
		'pepe-permit2-batch-2024': {
			title: 'Permit2 批量簽名（PEPE、APU）',
			verb: '簽署 Permit',
			asset: 'PEPE、APU',
			line: '一個鏈下簽名：兩種代幣的 Permit2 授權額度都無上限，而且永不到期。',
			usedFor: null,
			happened:
				'一個 Permit2 PermitBatch，以最大的額度和最遲的到期時間，授權給盜幣程式的地址。這個地址在區塊 20957741（事件交易所在的區塊）之前沒有程式碼，之後才有合約：報告讀取的是該區塊的父區塊，讀到「沒有程式碼」，對那個狀態而言是正確的。',
			loss: '約 139 萬美元',
			name: 'Permit2 PermitBatch 網絡釣魚（PEPE、APU）',
			cardTitle: '一個簽名，讓另一地址一直可轉走兩種代幣 · PEPE 2024',
			cardLine: '一個鏈下簽名，讓另一個地址可以轉走這兩種代幣的全部餘額，沒有到期時間。'
		},
		'kevin-rose-seaport-2023': {
			title: 'Kevin Rose 的 Seaport 訂單',
			verb: '簽署訂單',
			asset: '{n} 項資產',
			line: '一筆 Seaport 訂單，幾乎不換回任何東西，就送出 {n} 項資產。',
			usedFor: null,
			happened: '一筆 Seaport 1.1 訂單，以合共 0.001 ETH 出讓 40 個 NFT 及 WETH。',
			loss: '約 110 萬至 200 萬美元的 NFT',
			name: 'Kevin Rose 的 Seaport 訂單',
			cardTitle: '{n} 項資產幾乎白送 · Kevin Rose 2023',
			cardLine: '一筆市場訂單，幾乎不換回任何東西就送出這些資產。'
		},
		'bayc-instagram-transfer-2022': {
			title: '無聊猿 Instagram 網絡釣魚',
			verb: '發送',
			asset: '一個 NFT',
			line: '一筆普通的 NFT 轉帳，經網絡釣魚連結簽署（連結來自項目的 Instagram 帳戶）。',
			usedFor: null,
			happened: '受害者親自把 NFT 轉給攻擊者（safeTransferFrom）。',
			loss: '約 280 萬美元',
			name: '無聊猿 Instagram 網絡釣魚',
			cardTitle: 'NFT 直接發送給陌生人 · BAYC 2022',
			cardLine: '一筆普通轉帳，經網絡釣魚連結簽署。'
		},
		'eip7702-batch-approve-2025': {
			title: 'EIP-7702 批量授權',
			verb: '授權 ×{n}',
			asset: '{n} 種代幣',
			line: '一筆發往簽署人自己帳戶（已作 EIP-7702 委託）的交易，執行 {n} 項額度無上限的授權。',
			usedFor: null,
			happened:
				'一筆發往受害者自己的 EIP-7702 委託帳戶（MetaMask 的 delegator）的交易，一次過向盜幣程式給出 10 項額度無上限的授權（九次 approve 和一次 increaseAllowance，每次針對一種不同的代幣）。',
			loss: '約 14.6 萬美元',
			name: 'EIP-7702 批量授權網絡釣魚',
			cardTitle: '一次過給出 {n} 項無上限授權 · 2025',
			cardLine: '一筆發往簽署人自己帳戶的交易，讓陌生地址可以動用 {n} 種代幣。'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital（Arbitrum）',
			verb: 'Safe 交易',
			asset: '協議合約',
			line: '一筆轉移借貸池地址提供者（addresses provider）擁有權的 Safe 交易。',
			usedFor: null,
			happened:
				'惡意軟件向簽署人顯示的是一筆例行交易，他們的硬件錢包簽署的，卻是一個把借貸池地址提供者的擁有權轉移給攻擊者合約的 SafeTx；攻擊者合約隨後升級了借貸池。',
			loss: '約 5,000 萬美元（連同 BNB Chain）',
			name: 'Radiant Capital（Arbitrum）',
			cardTitle: '協議合約的擁有權被交出 · Radiant 2024',
			cardLine: '看似例行的 Safe 交易，簽署後把一個合約交給新的擁有人。'
		},
		'venus-update-delegate-2025': {
			title: 'Venus 用戶（updateDelegate）',
			verb: '委託',
			asset: '一個借貸倉位',
			line: '一次調用，讓另一個地址可以操作簽署人的借貸倉位。',
			usedFor: null,
			happened:
				'遭入侵的客戶端把一次贖回（redeem）換成 updateDelegate(attacker, true)，讓攻擊者可以用這個倉位借入資產，再把倉位掏空。',
			loss: '約 1,350 萬美元',
			name: 'Venus 用戶（updateDelegate）',
			cardTitle: '陌生地址可操作你的借貸倉位 · Venus 2025',
			cardLine: '一次調用，讓另一個地址可以在借貸協議中代你操作。'
		},
		'send-usdc': {
			title: '發送 USDC',
			verb: '發送',
			asset: 'USDC',
			line: '把穩定幣轉帳到另一個地址。',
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
			line: '一筆普通的 ETH 轉帳，不涉及合約。',
			usedFor: '以 ETH 付款，或為另一個錢包增值。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: '為 Uniswap 授權 USDT',
			verb: '授權',
			asset: 'USDT',
			line: '讓 Uniswap 的授權合約日後可以動用你的 USDT。',
			usedFor: '在 Uniswap 等應用程式首次兌換某種代幣之前，先為這種代幣授權一次。',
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
			usedFor: '按市價把一種代幣換成另一種。',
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
				'把 ETH 交給 Lido 質押，並取回代表這份質押的 stETH。Elume 沒有為這個調用編寫專屬解讀：卡片的標題取自 Lido DAO 發布的 ERC-7730 描述檔案，並註明出處，旁邊顯示模擬結果。',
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
			line: '從 Aave 借入 USDT，並由 Aave 記錄你的欠款。',
			usedFor:
				'以存入 Aave 的資產作抵押，借入代幣。Elume 沒有為這個調用編寫專屬解讀：卡片的標題取自 Aave DAO 發布的 ERC-7730 描述檔案，並註明出處，旁邊顯示模擬結果。',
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
			line: '按模擬，換回的數量會少於你設定的最少數量，因此整個調用會失敗並還原。',
			usedFor:
				'透過兌換合約把一種代幣換成另一種。模擬顯示失敗的原因：執行時收到的數量少於調用要求的最少數量。',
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
			line: '模擬中，其中一個代幣調用失敗，因此整個調用會失敗並還原。',
			usedFor:
				'透過兌換合約把一種代幣換成另一種。執行在一次代幣轉帳時失敗，卡片引述了該錯誤，而 Elume 未能確定這次轉帳為何失敗。',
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
			usedFor: '讓 Uniswap 在這次兌換中動用某種代幣，毋須另外發送一筆授權交易。',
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
			line: '一筆已簽署的訂單，由其他人代你完成成交。',
			usedFor: '毋須自己支付網絡費用也可以兌換：由其他人競相為訂單報價並代為成交。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Safe 批量付款',
			verb: 'Safe 交易',
			asset: 'ETH',
			line: '共用 Safe 帳戶的一位擁有人為一批付款簽署。',
			usedFor: '從共用帳戶一次過向多人付款，團隊和 DAO 常會這樣做。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: '用以太坊帳戶登入',
			verb: '登入',
			asset: '一個網站',
			line: '一則登入訊息：不涉及交易，也不涉及代幣。',
			usedFor: '用錢包代替密碼登入網站。',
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
			line: '一個 Safe 把某個應用程式對某種代幣的授權額度重設為零。',
			usedFor: '不再使用某個應用程式時，撤銷該應用程式動用你代幣的權限。',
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
			line: '智能帳戶以 USDC 付款。',
			usedFor:
				'從智能帳戶付款（例如以通行密鑰簽署、由他人代付網絡費用）：智能帳戶送出的是這種用戶操作，而不是一般交易。',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};

/**
 * 簡易模式的繁體中文（香港）：圖示周圍的字句、網絡選擇、錯誤頁和工具列。
 * 句子本身來自核心的 brief（src/lib/ui/brief/zh-HK.ts）。純文字表：漢字與拉丁字母、數字之間的空格由這裡手動加上。
 */
import type { SimpleMessages } from './types.ts';

/** 插入的值以拉丁字母或數字開頭時，前面留一個半形空格。 */
const before = (s: string) => (/^[\w(#]/.test(s) ? ' ' : '');
/** 插入的值以拉丁字母或數字結尾時，後面留一個半形空格。 */
const after = (s: string) => (/[\w)]$/.test(s) ? ' ' : '');

export const simpleZhHk: SimpleMessages = {
	code: 'zh-HK',
	mode: { label: '顯示模式', simple: '簡易', pro: '專業' },
	// 未設定網絡時跟在數字後面：「1 個原生代幣」。
	native: (s) => (s ? `${s}（這條鏈的原生代幣）` : '個原生代幣'),
	nativeAlone: '原生代幣',
	/** 陣列參數按其長度顯示（「3 項」）。 */
	arrayItems: (n) => `${new Intl.NumberFormat('zh-HK').format(n)} 項`,
	tokenPending: '某種代幣（正在讀取名稱）',
	kindPlain: {
		Transaction: '交易',
		'Typed data (EIP-712)': '待簽署的訊息',
		'Message (personal_sign)': '待簽署的訊息',
		'Raw signature (eth_sign)': '待簽署的訊息',
		'ERC-4337 user operation': '智能帳戶操作',
		'Batch of calls (EIP-5792)': '一批調用',
		'EIP-7702 authorization': 'EIP-7702 委託授權'
	},
	backToSimple: '返回簡易模式',
	safeLater: {
		revoke: '單是簽署，鏈上不會有任何變動；Safe 執行之後，這項權限才會撤銷。',
		grant: '單是簽署，鏈上不會有任何變動；Safe 執行之後，這項權限才會生效。',
		control: '單是簽署，鏈上不會有任何變動；Safe 執行之後，控制權才會交出。',
		moves: '單是簽署，鏈上不會有任何變動；Safe 執行之後，資產才會轉出。'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) => `這個簽名已經過期${d ? `（截止時間 ${d}）` : ''}，按目前鏈上狀態已不能再使用。`,
		nonceUsed: '這個簽名的序號已經用過，按目前鏈上狀態已不能再使用。',
		// 核心的原因是技術性的：在「值得留意」中以淺白文字說明。
		notYet: (why) => (why ? `這個簽名目前尚未生效：${why}。` : '這個簽名目前尚未生效。'),
		ignored: () => '網絡會略過這項委託授權，授權不會生效（原因見下文）。',
		reasons: {
			NoApprovalToPermit2: '簽署人尚未授權 Permit2 動用這種代幣',
			NoApprovalToConduit: '要賣出的資產尚未授權給 Seaport（或其 conduit 合約）',
			NotOwner: '簽署的地址並不持有這些資產',
			EarlierNonce: '還有一個序號較早的簽名尚未使用'
		},
		was: '簽名的內容：',
		ifEffective: '如果生效：',
		caption: {
			Expired: '已過期，不能再使用',
			NonceUsed: '序號已用過，不能再使用',
			NotYetEffective: '尚未生效',
			Ignored: '網絡會略過'
		}
	},
	skipped: (w) =>
		({
			simulated: '這次沒有執行模擬（原因見專業模式）。',
			read: '這次沒有讀取鏈上數據（原因見專業模式）。',
			checked: '這次沒有檢查合約（原因見專業模式）。',
			rendered: '這次沒有使用錢包描述檔案（原因見專業模式）。'
		})[w],
	moreItems: (n) => `這項請求另有 ${n} 項內容`,
	fewer: '收起',
	watch: '值得留意',
	moreArgs: (n) => `還有 ${n} 個參數`,
	watchMore: (n) => `還有 ${n} 項`,
	means: '這代表什麼',
	unsure: (n) => `有 ${n} 項內容 Elume 未能確定`,
	checking: '仍在核對，結果或會改變。',
	howKnown: 'Elume 如何得知？',
	failsCaption: '模擬顯示不會發生',
	unglossedUnknown: (n) =>
		n === 1
			? '其中一項尚未有淺白說法，請在專業模式查看'
			: `其中 ${n} 項尚未有淺白說法，請在專業模式查看`,
	signingMovesNothing: '單是簽署，不會轉走任何資產',
	noBrief: '這份紀錄沒有簡易解讀：記錄時 Elume 尚未提供這類解讀。',
	unglossed: (n) =>
		n === 1 ? '另有一項發現，Elume 尚未有淺白說法' : `另有 ${n} 項發現，Elume 尚未有淺白說法`,
	raw: {
		raw: '原始請求',
		reading: 'Elume 的解讀',
		label: '顯示',
		formatted: '貼上的原文，已排版方便閱讀',
		expand: '展開',
		collapse: '收起',
		copy: '複製請求',
		typed: '展開的結構化訊息',
		typedNote: '同一則訊息，只是重新縮排方便閱讀：把 params 中的結構化訊息文字解析後重新輸出。',
		copyTyped: '複製結構化訊息'
	},
	legend: {
		solid: '實線：交易上鏈時發生',
		dashed: '虛線：之後可能發生'
	},
	flow: {
		label: '誰得到什麼',
		you: '你',
		yourAccount: '你的帳戶',
		yourAsset: (s) => `你的${before(s)}${s}`,
		ownedAsset: (o, s) => `${o}${after(o)}的${before(s)}${s}`,
		someone: '某個地址',
		anyone: '任何成交方',
		newContract: '新合約',
		canUse: '可動用',
		unlimited: '無上限',
		upTo: (a) => `最多${before(a)}${a}`,
		forever: '沒有到期時間',
		until: (d) => `有效至${before(d)}${d}`,
		once: '一次',
		control: '控制權',
		signIn: '登入',
		signature: '簽名',
		call: '調用',
		deploy: '部署',
		revoke: '撤銷授權',
		about: '約',
		atLeast: '至少',
		nothingMoves: '簽署時，不會有資產離開你的錢包。',
		nothingMovesAccount: '執行時，不會有資產離開這個帳戶。',
		hookBefore: '成交前',
		hookAfter: '成交後',
		runsCode: '以自身身份執行該合約的程式碼',
		items: (n, k) => (k ? `${n} 件（${k} 個系列）` : `${n} 件`),
		knownCaption: {
			listed: '程式碼與公開發布的一致',
			differs: '程式碼與紀錄不符',
			source: '名稱取自源代碼',
			unnamed: 'Elume 不認識這個地址'
		}
	},
	network: {
		ask: '這項請求沒有註明網絡，請選擇一個以便模擬',
		anyChain:
			'這項授權的鏈 ID 是 0：在帳戶 nonce 相符的每個網絡上都有效。請選擇要在哪個網絡上模擬',
		more: '更多',
		fewer: '收起',
		other: '其他',
		chainId: '鏈 ID',
		rpc: 'RPC 網址（選填）',
		run: '模擬',
		last: (name) => `上次使用：${name}`,
		useLast: (name) => `在${before(name)}${name}${after(name)}上模擬`,
		change: '更改',
		chosen: (name) => `你選擇的網絡：${name}`,
		linked: (name) => `按你開啟的連結設定的網絡：${name}`,
		recorded: (name) => `記錄時的網絡：${name}`,
		badChain: '鏈 ID 必須是數字',
		search: '按名稱或鏈 ID 搜尋網絡',
		noMatch: '找不到這個名稱的網絡，可在下方輸入鏈 ID',
		notListed: '列表上沒有？請輸入該網絡的鏈 ID（可在錢包的網絡設定中找到）。',
		loading: '正在載入完整的網絡列表；Elume 內置的網絡已可搜尋。',
		unreachable:
			'未能載入完整的網絡列表，因此只會搜尋 Elume 內置的網絡。其他網絡請在下方輸入鏈 ID。',
		closest: '沒有名稱完全相符的網絡，最接近的是：',
		testnet: '測試網',
		notRuled: (name) =>
			`Elume 沒有${before(name)}${name}${after(name)}本身的規則：模擬會按以太坊目前的規則執行，並會註明這一點。`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: '這項請求不完整或已損壞',
				body: '它的開頭像是從錢包複製的請求，但無法讀到結尾。請重新完整複製。',
				// 這裡的說明已涵蓋核心的固定說法，毋須再列出英文原文。
				whole: true
			},
			'Not a request': {
				title: '這不是一項請求',
				body: 'Elume 讀取的是從錢包複製的一筆交易或一項簽名請求（一段 JSON）。',
				whole: true
			},
			'Not a signature request': {
				title: '這個方法不須簽名',
				body: '這個方法不會要求你簽署或發送任何東西。Elume 讀取的是交易、結構化訊息簽名、訊息和用戶操作。'
			},
			'Malformed parameters': {
				title: '參數無法使用',
				body: '這個方法可以辨認，但參數不完整或格式不正確。'
			},
			'Not a request Elume reads': {
				title: 'Elume 無法辨認這個物件',
				body: '這個物件沒有「method」欄位，看來亦不是交易、一批調用（wallet_sendCalls）、EIP-712 結構化訊息、用戶操作或 Safe 匯出的交易。',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: '無法讀取這批調用',
				body: '這段內容看來是錢包的一批調用（wallet_sendCalls），但其中一部分有誤。',
				whole: true
			},
			'More than one way to read it': {
				title: '這個物件有多於一種讀法',
				body: '這個物件沒有註明是哪種請求，又同時符合幾種格式，所以 Elume 不會猜測。請貼上連同「method」的完整請求。'
			},
			'Calldata only': {
				title: '這裡只有調用數據',
				body: '缺少這段調用數據要發往的合約。加上合約地址，Elume 便會當作一筆交易讀取；再填上簽署人，便可以模擬。',
				whole: true
			},
			'A raw transaction': {
				title: '這是一筆已簽署的原始交易',
				body: '目前尚未能讀取已簽署的原始交易。請改為貼上從錢包複製的交易數據（JSON）。'
			}
		},
		original: '詳細原因（Elume 的英文原文）',
		to: '發往（合約地址）',
		from: '簽署人（選填，用於模擬）',
		wrap: '當作交易讀取',
		badAddress: '地址必須是 0x 加 40 位十六進制字元',
		example: '查看例子',
		selector: (s) => `這段調用數據以函數編號 ${s} 開頭。`,
		arg: (n) => `第 ${n} 個參數`,
		decoded: (sig, from) =>
			`根據${from}，這段調用數據可讀作 ${sig}（不知道發往哪個合約，便無法知道實際會做什麼）：`,
		standing: {
			Reproduced: '在這裡重現的合約源代碼',
			Channel: '源代碼來源公開的合約介面',
			Database: '函數簽名數據庫（同一個編號可能代表另一個函數）',
			ListedCode: 'Elume 收錄的協議程式碼'
		},
		notRequest: {
			address: {
				title: '這是一個地址，不是請求',
				body: '單憑一個地址，並沒有任何要簽署的內容，所以這裡沒有可讀的東西。'
			},
			key: {
				title: '這看來像私鑰',
				body: '這是 64 位十六進制數字，前面沒有 0x，正是私鑰顯示的形式。如果這是私鑰，不要貼到任何地方，這裡也不例外：誰取得它，誰就能控制這個帳戶。Elume 從不要求私鑰，這段內容亦沒有傳送到任何地方。',
				lookup: '這是交易哈希：查詢這筆交易'
			},
			oddHex: {
				title: '這段十六進制不完整',
				body: '它的位數是單數，而每個字節佔兩位：有一部分缺失了。請重新完整複製。'
			},
			text: {
				title: '這是一段文字，不是從錢包複製的請求',
				body: '如果有網站要你把這段文字當作訊息簽署，Elume 可以把它當作該則訊息來讀。',
				signer: '被要求簽署的帳戶（你的地址）',
				signerNamed: '這段文字寫有這個地址；如要簽署的是另一個帳戶，請把它改掉。',
				inspect: '當作待簽署的訊息檢查',
				developers: '給開發者：它不是 JSON、十六進制、交易哈希，亦不是區塊鏈瀏覽器連結。'
			},
			reads:
				'Elume 讀取的是：從錢包複製的請求、交易哈希（0x 加 64 位十六進制數字），或區塊鏈瀏覽器上某筆交易的連結。'
		}
	},
	glossary: { close: '關閉', terms: '這裡出現的術語：' },
	copyJson: '複製報告 JSON',
	block: (n) => `區塊 ${n} 之後的狀態`,
	blockBefore: (b, i, p) =>
		i === 0
			? `區塊 ${b} 第一筆交易之前的狀態${p ? `；父區塊 ${p}` : ''}`
			: `區塊 ${b} 第 ${i + 1} 筆交易（索引 ${i}）之前的狀態${p ? `；父區塊 ${p}` : ''}`,
	jsonCopied: '已複製',
	jsonWhat: '報告 JSON'
};

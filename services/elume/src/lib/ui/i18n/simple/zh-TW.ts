/**
 * 簡易模式的繁體中文（台灣）：圖示周圍的幾行字、網路選擇、錯誤畫面和工具列。
 * 句子本身來自核心的 brief（src/lib/ui/brief/）。詞彙依 glossary/zh-TW.ts 的寫法（序號、手續費、授權額度、無上限……）。
 */
import { say } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';

export const simpleZhTw: SimpleMessages = {
	code: 'zh-TW',
	mode: { label: '檢視', simple: '簡易', pro: '進階' },
	// 沒有指定網路時寫成「1 個原生代幣」。
	native: (s) => (s ? `${s}（這條鏈的原生代幣）` : '個原生代幣'),
	nativeAlone: '原生代幣',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => say('zh-TW', '{n} 項', { n }),
	tokenPending: '某種代幣（正在讀取名稱）',
	kindPlain: {
		Transaction: '交易',
		'Typed data (EIP-712)': '要簽署的訊息',
		'Message (personal_sign)': '要簽署的訊息',
		'Raw signature (eth_sign)': '要簽署的訊息',
		'ERC-4337 user operation': '智能帳戶操作',
		'Batch of calls (EIP-5792)': '一批呼叫',
		'EIP-7702 authorization': 'EIP-7702 授權'
	},
	backToSimple: '回到簡易模式',
	safeLater: {
		revoke: '光是簽署，鏈上不會有任何變動；要等 Safe 執行之後，這項授權才會撤銷。',
		grant: '光是簽署，鏈上不會有任何變動；要等 Safe 執行之後，這項授權才會生效。',
		control: '光是簽署，鏈上不會有任何變動；要等 Safe 執行之後，控制權才會交出去。',
		moves: '光是簽署，鏈上不會有任何變動；要等 Safe 執行之後，資產才會轉移。'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`這個簽名已經過期${d ? `（截止時間 ${d}）` : ''}：依目前的鏈上狀態，它已經無法再使用。`,
		nonceUsed: '這個簽名的序號已經用過：依目前的鏈上狀態，它已經無法再使用。',
		// 核心給的原因是技術性的：這裡用白話說，寫在「值得留意」裡。
		notYet: (why) => (why ? `這個簽名目前還不會生效：${why}。` : '這個簽名目前還不會生效。'),
		ignored: () => '網路會忽略這項委託，它不會生效（原因見下方）。',
		reasons: {
			NoApprovalToPermit2: '簽署者還沒有授權 Permit2 動用這種代幣',
			NoApprovalToConduit: '要付出的資產，還沒有授權給 Seaport（或它的 conduit 合約）',
			NotOwner: '簽署者沒有持有這些資產',
			EarlierNonce: '還有一個序號更早的簽名尚未使用'
		},
		was: '它的內容：',
		ifEffective: '若生效：',
		caption: {
			Expired: '已過期，無法再使用',
			NonceUsed: '序號已用過，無法再使用',
			NotYetEffective: '目前還不會生效',
			Ignored: '會被網路忽略'
		}
	},
	skipped: (w) =>
		({
			simulated: '這次沒有執行模擬（原因請見進階模式）。',
			read: '這次沒有讀取鏈上資料（原因請見進階模式）。',
			checked: '這次沒有查核合約（原因請見進階模式）。',
			rendered: '這次沒有使用錢包的描述檔（原因請見進階模式）。'
		})[w],
	moreItems: (n) => `這筆請求還有 ${n} 件事`,
	fewer: '收合',
	watch: '值得留意',
	moreArgs: (n) => `還有 ${n} 個參數`,
	watchMore: (n) => `還有 ${n} 項`,
	means: '這代表什麼',
	unsure: (n) => `有 ${n} 件事 Elume 無法確定`,
	checking: '仍在查核，結果可能會改變。',
	howKnown: 'Elume 怎麼知道的？',
	failsCaption: '依目前狀態模擬，不會發生',
	unglossedUnknown: (n) =>
		n === 1
			? '其中 1 件還沒有白話說明，請到進階模式查看'
			: `其中 ${n} 件還沒有白話說明，請到進階模式查看`,
	signingMovesNothing: '光是簽署這一步，不會轉走任何資產',
	noBrief: '這份紀錄沒有白話說明：當時產生紀錄時，Elume 還沒有提供這項說明。',
	unglossed: (n) =>
		n === 1 ? '還有 1 項發現，Elume 還沒有白話說明' : `還有 ${n} 項發現，Elume 還沒有白話說明`,
	raw: {
		raw: '原始請求',
		reading: 'Elume 的解讀',
		label: '顯示',
		formatted: '貼上的原文，排版後方便閱讀',
		expand: '展開',
		collapse: '收合',
		copy: '複製請求',
		typed: '結構化資料（展開）',
		typedNote: '同一則訊息，只是重新縮排方便閱讀：把 params 裡的結構化資料文字解析後重新輸出。',
		copyTyped: '複製結構化資料'
	},
	legend: { solid: '實線：交易上鏈時發生', dashed: '虛線：之後可能發生' },
	flow: {
		label: '誰得到什麼',
		you: '你',
		yourAccount: '你的帳戶',
		yourAsset: (s) => `你的 ${s}`,
		ownedAsset: (o, s) => `${o} 的 ${s}`,
		someone: '某個地址',
		anyone: '任何成交方',
		newContract: '新合約',
		canUse: '可動用',
		unlimited: '無上限',
		upTo: (a) => `最多 ${a}`,
		forever: '沒有到期時間',
		until: (d) => `有效至 ${d}`,
		once: '一次',
		control: '控制權',
		signIn: '登入',
		signature: '簽名',
		call: '呼叫',
		deploy: '部署',
		revoke: '撤銷授權',
		about: '約',
		atLeast: '至少',
		nothingMoves: '簽署時，不會有資產從你的錢包轉出。',
		nothingMovesAccount: '執行時，不會有資產從那個帳戶轉出。',
		hookBefore: '成交前',
		hookAfter: '成交後',
		runsCode: '以自己的身分執行它的程式碼',
		items: (n, k) => (k ? `${n} 件（${k} 個系列）` : `${n} 件`),
		knownCaption: {
			listed: '程式碼與公開版本一致',
			differs: '程式碼與紀錄不符',
			source: '名稱取自原始碼',
			unnamed: 'Elume 不認得這個地址'
		}
	},
	network: {
		ask: '這筆請求沒有指定網路：選一個網路來模擬',
		anyChain:
			'這份授權的鏈 ID 是 0：在帳戶 nonce 相符的每個網路上都有效。請選擇要在哪個網路上模擬',
		more: '更多',
		fewer: '收合',
		other: '其他',
		chainId: '鏈 ID',
		rpc: 'RPC 網址（選填）',
		run: '模擬',
		last: (name) => `上次使用：${name}`,
		useLast: (name) => `在 ${name} 上模擬`,
		change: '更換',
		chosen: (name) => `你選擇的網路：${name}`,
		linked: (name) => `你開啟的連結指定的網路：${name}`,
		recorded: (name) => `當時記錄的網路：${name}`,
		badChain: '鏈 ID 必須是數字',
		search: '依名稱或鏈 ID 搜尋網路',
		noMatch: '找不到這個名稱的網路；請在下方輸入它的鏈 ID',
		notListed: '清單裡沒有？請輸入那個網路的鏈 ID（錢包的網路設定裡就看得到）。',
		loading: '正在載入完整的網路清單；Elume 內建的網路已經可以搜尋。',
		unreachable:
			'無法載入完整的網路清單，所以只搜尋 Elume 內建的網路。其他網路請在下方輸入它的鏈 ID。',
		closest: '沒有名稱完全相符的網路，最接近的是：',
		testnet: '測試網',
		notRuled: (name) =>
			`Elume 沒有 ${name} 專屬的規則：模擬會依以太坊目前的規則執行，並註明這一點。`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: '這段請求不完整或已損壞',
				body: '它的開頭像是從錢包複製出來的請求，但無法讀到結尾。請重新完整複製。',
				whole: true
			},
			'Not a request': {
				title: '這不是一筆請求',
				body: 'Elume 讀取的是從錢包複製出來的一筆交易或簽名請求：一個含有「method」欄位（方法名稱）的 JSON 物件。',
				whole: true
			},
			'Not a signature request': {
				title: '這個方法不需要簽名',
				body: '它不會請你簽署或發送任何東西。Elume 讀取的是交易、結構化資料簽名、訊息和使用者操作。'
			},
			'Malformed parameters': {
				title: '參數無法使用',
				body: '方法可以辨識，但參數不完整，或格式不對。'
			},
			'Not a request Elume reads': {
				title: 'Elume 無法辨識這個物件',
				body: '它沒有「method」欄位，看起來也不像交易、一批呼叫（wallet_sendCalls）、EIP-712 結構化資料、使用者操作，或從 Safe 匯出的交易。',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: '無法讀取這批呼叫',
				body: '它看起來像錢包的一批呼叫（wallet_sendCalls），但其中有一部分不對。',
				whole: true
			},
			'More than one way to read it': {
				title: '這個物件有不只一種讀法',
				body: '它沒有寫明是哪一種請求，又同時符合好幾種格式，所以 Elume 不會用猜的。請貼上寫明「method」的完整請求。'
			},
			'Calldata only': {
				title: '這裡只有呼叫資料',
				body: '還缺少它要發往的合約地址。填上地址，Elume 就會把它當成一筆交易來讀取；再填上簽署者，就能模擬。',
				whole: true
			},
			'A raw transaction': {
				title: '這是一筆已簽署的原始交易',
				body: '目前還無法解讀已簽署的原始交易。請改貼從錢包複製出來的交易資料（JSON）。'
			}
		},
		original: '詳細原因：原文（英文）',
		to: '發往（合約地址）',
		from: '簽署者（選填，用於模擬）',
		wrap: '當成交易讀取',
		badAddress: '地址必須是 0x 加上 40 個十六進位字元',
		example: '看一個範例',
		selector: (s) => `它的開頭是函式編號 ${s}。`,
		arg: (n) => `第 ${n} 個參數`,
		decoded: (sig, from) =>
			`依${from}，它讀作 ${sig}（不知道它要發往哪個合約，就無法得知它實際會做什麼）：`,
		standing: {
			Reproduced: '在這裡重現的合約原始碼',
			Channel: '合約公開的介面說明',
			Database: '函式簽名資料庫（同一個編號可能對應其他函式）',
			ListedCode: 'Elume 收錄的協定程式碼'
		},
		notRequest: {
			address: {
				title: '這是一個地址，不是請求',
				body: '單獨一個地址裡沒有要簽署的內容，所以這裡沒有可讀的東西。'
			},
			key: {
				title: '這看起來像私鑰',
				body: '這是 64 位十六進位數字，前面沒有 0x，正是私鑰顯示的樣子。如果這是私鑰，不要貼到任何地方，這裡也一樣：誰拿到它，誰就能控制這個帳戶。Elume 從不要求私鑰，也沒有把這段內容送到任何地方。',
				lookup: '這是交易雜湊：查詢這筆交易'
			},
			oddHex: {
				title: '這段十六進位不完整',
				body: '它的位數是奇數，而每個位元組佔兩位：有一部分不見了。請重新完整複製。'
			},
			text: {
				title: '這是一段文字，不是從錢包複製出來的請求',
				body: '如果有網站要你把這段文字當作訊息來簽署，Elume 可以把它當成那則訊息來讀。',
				signer: '被要求簽署的帳戶（你的地址）',
				signerNamed: '這段文字寫著這個地址；如果要簽署的是別的帳戶，請改掉它。',
				inspect: '當作待簽署的訊息來檢查',
				developers: '給開發者：它不是 JSON、十六進位、交易雜湊，也不是區塊鏈瀏覽器連結。'
			},
			reads:
				'Elume 讀取的是：從錢包複製出來的請求、交易雜湊（0x 加上 64 位十六進位數字），或區塊鏈瀏覽器上某筆交易的連結。'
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

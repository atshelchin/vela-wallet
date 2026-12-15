/**
 * 核心進度提示（「Reading the latest block…」）和幾個常見取值的繁體中文（香港）：`{}` 是核心的值，
 * 按 `{0}`、`{1}`…… 放入，原樣不改。較具體的句式排在前面（steps.ts 亦按字面長度排序）。
 */
import type { StepWords } from './steps.ts';

export const STEPS_ZH_HK = {
	lines: {
		'Reading the latest block…': '正在讀取最新區塊……',
		'Reading the chain…': '正在讀取鏈上數據……',
		'Reading the code on chain…': '正在讀取鏈上的程式碼……',
		"Reading the implementation's code…": '正在讀取實現合約的程式碼……',
		'Reading balances…': '正在讀取餘額……',
		"Reading the moved tokens' balances before and after…": '正在讀取所轉移代幣在交易前後的餘額……',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'正在讀取 ERC-7730 註冊表，並按描述檔案解讀……',
		"Asking CoW's API for the app data…": '正在向 CoW 的 API 查詢 app data……',
		'Starting the simulation…': '正在啟動模擬……',
		'Simulating: round {}, {} state reads so far…': '正在模擬：第 {0} 輪，已讀取 {1} 項狀態……',
		'Reading state: round {}, {} reads so far…': '正在讀取狀態：第 {0} 輪，已讀取 {1} 項……',
		'Asking {} for verified sources for the implementation…':
			'正在向 {0} 查詢實現合約的已驗證源代碼……',
		'Asking {} for verified sources…': '正在向 {0} 查詢已驗證源代碼……',
		'Checking whether it is a proxy…': '正在檢查這是否代理合約……',
		'Looking up the selector on 4byte.sourcify.dev…': '正在向 4byte.sourcify.dev 查詢函數選擇器……',
		'Looking up transaction {} on {}…': '正在 {1} 上查詢交易 {0}……',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'正在透過 Elume 的中繼，在中繼支援的 {1} 個網絡上查詢交易 {0}（目前已有 {2} 個回應）……',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'正在讀取地址 {0} 的概況（鏈、區塊鏈瀏覽器、服務供應商）……',
		'Reading…': '正在讀取……',
		"of the chain's native coin (18 decimals)": '這條鏈的原生代幣（18 位小數）',
		none: '無',
		'not set': '未設定'
	},
	compiling: '正在瀏覽器內編譯合約源代碼……',
	nativeUnit: '{n}（以這條鏈的原生代幣計，18 位小數）'
} satisfies StepWords;

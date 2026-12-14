/**
 * 核心進度提示（「Reading the latest block…」）和幾個常見值的繁體中文（台灣）：`{}` 是核心的值，依 `{0}`、`{1}`……放入，
 * 原樣不改。含 `{}` 的鍵依序比對，較具體的放在前面（實作合約那一行在一般那一行之前）。
 */
import type { StepWords } from './steps.ts';

export const STEPS_ZH_TW = {
	lines: {
		'Reading the latest block…': '正在讀取最新區塊……',
		'Reading the chain…': '正在讀取鏈上資料……',
		'Reading the code on chain…': '正在讀取鏈上的程式碼……',
		"Reading the implementation's code…": '正在讀取實作合約的程式碼……',
		'Checking whether it is a proxy…': '正在檢查它是不是代理合約……',
		'Looking up the selector on 4byte.sourcify.dev…': '正在向 4byte.sourcify.dev 查詢函式選擇器……',
		'Reading balances…': '正在讀取餘額……',
		"Reading the moved tokens' balances before and after…": '正在讀取轉移代幣前後的餘額……',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'正在讀取 ERC-7730 註冊表，並依描述檔顯示……',
		"Asking CoW's API for the app data…": '正在向 CoW 的 API 查詢 app data……',
		'Starting the simulation…': '正在開始模擬……',
		'Simulating: round {}, {} state reads so far…': '模擬中：第 {0} 輪，目前已讀取 {1} 項狀態……',
		'Reading state: round {}, {} reads so far…': '正在讀取狀態：第 {0} 輪，目前已讀取 {1} 項……',
		'Asking {} for verified sources for the implementation…':
			'正在向 {0} 查詢實作合約已驗證的原始碼……',
		'Asking {} for verified sources…': '正在向 {0} 查詢已驗證的原始碼……',
		'Looking up transaction {} on {}…': '正在 {1} 上查找交易 {0}……',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'正在透過 Elume 的中繼，在它服務的 {1} 個網路上查找交易 {0}（已有 {2} 個回應）……',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'正在讀取 {0} 的概況（鏈、區塊鏈瀏覽器、服務提供者）……',
		'Reading…': '正在讀取……',
		"of the chain's native coin (18 decimals)": '這條鏈的原生代幣（18 位小數）',
		none: '無',
		'not set': '未設定'
	},
	compiling: '正在瀏覽器中編譯合約原始碼……',
	nativeUnit: '{n} 個這條鏈的原生代幣（18 位小數）'
} satisfies StepWords;

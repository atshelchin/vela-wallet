/**
 * 概覽的固定用語（繁體中文（香港）範本，由 `words.ts` 綁定）。只由香港繁體中文的作者編輯（docs/locales.md）。
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_ZH_HK = {
	what: '{@who|signer:你要簽署的是什麼|observer:這筆交易要求做什麼}',
	now: '{@who|signer:模擬|observer:重新執行}',
	later: '{@who|signer:簽署之後|observer:上鏈之後}',
	grade: { fact: '事實', simulation: '模擬', claim: '聲明', interpretation: '推斷' },
	offChain: '單是簽署，鏈上不會有任何變動',
	ai: 'AI 解說',
	aiUnbacked: '沒有可供核對的執行結果',
	aiRunning: '正在解說……',
	aiRunningFor: '正在解說……已用{s}秒',
	aiEnglish: '英文原文',
	aiUnverified: '這次未能取得經核實的解說。不扣積分。',
	aiNothingToAdd: '卡片和步驟已經說明了所有內容，AI 沒有可補充的地方。不扣積分。',
	aiNoCode: '這項請求沒有調用任何合約，AI 沒有程式碼可讀，亦沒有可補充的內容。不扣積分。',
	aiNoTopic: '卡片和步驟已經說明了所有內容，AI 沒有可補充的地方。不扣積分。',
	aiNoSource: '未能取得{contract}的源代碼，AI 沒有可核對的程式碼，所以沒有補充。不扣積分。',
	aiPlain: '簡單來說',
	aiFromSource: '源代碼補充',
	aiSupplementNone: {
		no_source: '未能取得{contract}的源代碼，所以沒有從源代碼補充的內容。',
		nothing_new: 'AI 讀過源代碼，沒有發現卡片未有提及的內容。'
	},
	aiDisclaimer: '由 AI 撰寫，或有錯誤。請以卡片為準。',
	aiBasis: '依據',
	aiBasisKind: { card: '卡片', simulation: '模擬', source: '源代碼' },
	aiBasisCall: '第{k}個調用',
	aiBasisColon: '：',
	aiBasisFoot: '由{model}撰寫；另一個模型和一套規則已核對每一項說法。',
	aiAgain: '{free|true:重新解說|false:重新解說 · {n}積分}',
	aiAgainTitle: '重新分析，並以新的解說取代這一份；只有成功產生解說才會扣除積分。',
	aiExhausted: '今天未能為這項請求產生解說，明天可以再試。不扣積分。',
	aiConflict: 'AI 從源代碼讀到的內容，與卡片的推斷不一致。',
	aiConflictCard: '上面一句是 AI 對源代碼的解讀；卡片的推斷是：',
	aiNothingNew: 'AI 讀過之後，在卡片和步驟以外沒有可補充的內容。不扣積分。',
	aiRejected: '模型寫出的內容未能通過核對，所以不會顯示。不扣積分。',
	aiNoService: 'AI 服務這次沒有回應，所以沒有解說。不扣積分。',
	aiRefused: 'AI 服務暫時拒絕了這項請求，所以沒有解說。不扣積分。',
	aiBroken: 'AI 解說未能顯示；報告不受影響。',
	explainLink: '用淺白文字解說',
	notHappening: '這是請求想做的事；這次模擬中並沒有發生',
	same: '已成功，同上',
	recorded: '來自紀錄',
	example: '例子',
	chainTag: { chosen: '已選擇', link: '來自連結', recorded: '來自紀錄' },
	changeNetwork: '更換網絡',
	chainClaim: '網絡名稱來自鏈目錄（第三方的說法）'
} satisfies OverviewTemplates;

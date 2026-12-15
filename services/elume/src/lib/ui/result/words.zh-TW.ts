/**
 * 概覽的固定用語（繁體中文範本，由 `words.ts` 綁定）。
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_ZH_TW = {
	what: '{@who|signer:你要簽署什麼|observer:這筆交易要做什麼}',
	now: '{@who|signer:模擬|observer:重新執行}',
	later: '{@who|signer:簽署之後|observer:上鏈之後}',
	grade: { fact: '事實', simulation: '模擬', claim: '聲明', interpretation: '推斷' },
	offChain: '光是簽署，鏈上不會有任何變動',
	ai: 'AI 說明',
	aiUnbacked: '沒有可供核對的執行結果',
	aiRunning: '正在說明……',
	aiRunningFor: '正在說明……（{s}秒）',
	aiEnglish: '原文（英文）',
	aiUnverified: '這次沒有產生通過查核的說明。不扣點數。',
	aiNothingToAdd: '卡片和步驟已經說明完整，這裡沒有需要 AI 補充的內容。不扣點數。',
	aiNoCode: '這筆請求沒有呼叫任何合約，沒有程式碼可讀，AI 也沒有可補充的內容。不扣點數。',
	aiNoTopic: '卡片和步驟已經說明完整，這裡沒有需要 AI 補充的內容。不扣點數。',
	aiNoSource: '無法取得{contract}的原始碼，AI 沒有可查核的程式碼，因此沒有補充。不扣點數。',
	aiPlain: '白話說明',
	aiFromSource: '原始碼補充',
	aiSupplementNone: {
		no_source: '無法取得{contract}的原始碼，因此沒有原始碼補充。',
		nothing_new: 'AI 讀過原始碼，沒有卡片以外可補充的內容。'
	},
	aiDisclaimer: '由 AI 撰寫，可能有誤，請以卡片為準。',
	aiBasis: '依據',
	aiBasisKind: { card: '卡片', simulation: '模擬', source: '原始碼' },
	aiBasisCall: '第{k}個呼叫',
	aiBasisColon: '：',
	aiBasisFoot: '由{model}撰寫；另一個模型和一組規則已逐一查核其中的說法。',
	aiAgain: '{free|true:重新說明|false:重新說明 · {n}點}',
	aiAgainTitle: '重新產生一次說明，取代目前這則；只有成功產生時才會扣點數。',
	aiExhausted: '今天無法為這筆請求產生說明，明天可以再試一次。不扣點數。',
	aiConflict: 'AI 在原始碼中讀到的內容，與卡片的判讀不一致。',
	aiConflictCard: '上面這句是 AI 對原始碼的解讀；卡片的判讀是：',
	aiNothingNew: 'AI 讀過之後，沒有卡片和步驟以外可補充的內容。不扣點數。',
	aiRejected: '模型寫出的內容沒有通過查核，因此不顯示。不扣點數。',
	aiNoService: 'AI 服務這次沒有回應，因此沒有說明。不扣點數。',
	aiRefused: 'AI 服務暫時拒絕了這次請求，因此沒有說明。不扣點數。',
	aiBroken: '這次無法顯示 AI 說明；報告本身不受影響。',
	explainLink: '用白話說明',
	notHappening: '這是請求想做的事；在這次模擬中沒有發生',
	same: '已成功，同上',
	recorded: '當時記錄',
	example: '範例',
	chainTag: { chosen: '自選', link: '來自連結', recorded: '當時記錄' },
	changeNetwork: '更換網路',
	chainClaim: '網路名稱來自鏈目錄（第三方的說法）'
} satisfies OverviewTemplates;

/**
 * 按交易哈希查到的交易：卡片自己的用語（繁體中文（香港）範本，由 `mined-card.ts` 綁定）。只由香港繁體中文的作者編輯。
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_ZH_HK = {
	status: { Succeeded: '成功', Failed: '失敗', Pending: '尚未上鏈', NotRead: '未能讀取收據' },
	fee: 'Gas 費{fee}',
	moment: {
		before: '按上鏈前一刻的狀態',
		blockStart: '按區塊{block}開始時的狀態（未計入排在這筆交易之前的{n}筆交易）',
		unread: '未能讀取上鏈前一刻的狀態',
		now: '按最新狀態（區塊{block}）'
	},
	preface:
		'已在區塊{block}上鏈（{status}）；Nonce {nonce}已經用過，所以這筆交易不能原樣再次發送；即使再發出相同的調用，亦可能失敗。',
	rerun: {
		matches: '與鏈上結果一致',
		matchesGasNotCompared: '結果與鏈上一致（未有比較 Gas）',
		notReproduced:
			'重新執行未能重現鏈上的結果：上面的變化是重新執行得出的，可能與實際發生的情況不同',
		gasDiffers: 'Gas 與鏈上不同：重新執行為{run}，鏈上為{chain}；重新執行的結果並不精確',
		blockStart: '並非按上鏈前一刻的狀態執行：結果可能與鏈上不同',
		notCompared: '未有與鏈上結果比較',
		original: '原交易在鏈上的結果：{status}'
	},
	receiptDetails: '收據詳情'
} satisfies MinedCardTemplates;

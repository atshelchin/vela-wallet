/**
 * 依交易雜湊查到的交易：卡片本身的用語（繁體中文範本，由 `mined-card.ts` 綁定）。
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_ZH_TW = {
	status: { Succeeded: '成功', Failed: '失敗', Pending: '尚未上鏈', NotRead: '未能讀取收據' },
	fee: '手續費{fee}',
	moment: {
		before: '依上鏈前一刻的狀態',
		blockStart: '依區塊{block}開頭的狀態（未計入同一區塊中排在這筆交易前面的{n}筆交易）',
		unread: '未能讀取上鏈前一刻的狀態',
		now: '依最新狀態（區塊{block}）'
	},
	preface:
		'已在區塊{block}上鏈（{status}），Nonce {nonce}已經用過，無法原樣再發送一次；再發送相同的呼叫可能會失敗。',
	rerun: {
		matches: '與鏈上一致',
		matchesGasNotCompared: '結果與鏈上一致（未比較 Gas）',
		notReproduced: '重新執行沒有重現鏈上的結果：上面的變化是重新執行得出的，可能和實際發生的不同',
		gasDiffers: 'Gas 與鏈上不同：這裡是{run}，鏈上是{chain}；重新執行的結果並不精確',
		blockStart: '不是依上鏈前一刻的狀態執行：結果可能與鏈上不同',
		notCompared: '未與鏈上的結果比較',
		original: '原交易在鏈上的結果：{status}'
	},
	receiptDetails: '收據明細'
} satisfies MinedCardTemplates;

/**
 * 由型別化事實回答的一般說法（繁體中文，台灣）。
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_ZH_TW = {
	plainTransfer: {
		noCode:
			'沒有呼叫資料，所以沒有指明任何函式。接收方在讀取的區塊沒有程式碼（一般帳戶）：收款時不會執行任何程式碼。',
		contract:
			'沒有呼叫資料，所以沒有指明任何函式。接收方是合約：收款時仍會執行它的 receive 或 fallback 程式碼，這裡沒有查核那段程式碼。',
		unknown:
			'沒有呼叫資料，所以沒有指明任何函式。如果接收方是合約，收款時仍會執行它的 receive 或 fallback 程式碼；這部分沒有查核。'
	}
} satisfies AnsweredText;

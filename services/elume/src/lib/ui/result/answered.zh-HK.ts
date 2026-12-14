/**
 * 由類型化事實回答的一般說法（繁體中文（香港））。只由香港繁體中文的作者編輯（docs/locales.md）。
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_ZH_HK = {
	plainTransfer: {
		noCode:
			'沒有調用數據，所以沒有指明任何函數。在讀取的區塊，接收方沒有程式碼（是普通帳戶）：收款時不會執行任何程式碼。',
		contract:
			'沒有調用數據，所以沒有指明任何函數。接收方是合約：收款時仍會執行接收方的 receive 或 fallback 程式碼；這段程式碼未經檢查。',
		unknown:
			'沒有調用數據，所以沒有指明任何函數。如接收方是合約，收款時仍會執行接收方的 receive 或 fallback 程式碼；這一點未經檢查。'
	}
} satisfies AnsweredText;

/**
 * 由类型化事实回答的一般性说法（简体中文）。只由简体中文的作者编辑（docs/locales.md）。
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_ZH = {
	plainTransfer: {
		noCode:
			'没有调用数据，所以没有调用任何函数。接收方在读取的区块没有代码（普通账户），收款时不会运行任何代码。',
		contract:
			'没有调用数据，所以没有调用任何函数。接收方是合约：收款时仍会运行它的 receive 或 fallback 代码，这里没有检查那段代码。',
		unknown:
			'没有调用数据，所以没有调用任何函数。如果接收方是合约，收款时仍会运行它的 receive 或 fallback 代码；这里没有检查。'
	}
} satisfies AnsweredText;

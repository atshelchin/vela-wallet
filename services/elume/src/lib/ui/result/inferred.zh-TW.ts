/**
 * 被讀作數量的參數（第①步和卡片）：以原始單位表示的數量，以及這樣解讀的依據（繁體中文，台灣）。
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_ZH_TW = {
	raw: '{at|true:代幣{token}：|false:}{n}，小數位數無法確定',
	because: {
		out: '模擬中，剛好有這個數量的這種代幣從{@who|signer:你|observer:發送方}轉出',
		in: '模擬中，剛好有這個數量的這種代幣轉入{@who|signer:你|observer:發送方}',
		least: '對照模擬中收到的數量得出（這個參數是最少收到數量）'
	}
} satisfies InferredText;

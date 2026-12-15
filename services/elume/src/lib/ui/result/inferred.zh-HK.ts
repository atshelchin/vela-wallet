/**
 * 被讀作數額的參數（第①步和卡片）：原始單位的數額，以及這樣讀的根據（繁體中文（香港））。只由香港繁體中文的
 * 作者編輯（docs/locales.md）。
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_ZH_HK = {
	raw: '{at|true:代幣{token}：|false:}{n}（小數位數未能確定）',
	because: {
		out: '模擬中，這種代幣正好有這個數額從{@who|signer:你的帳戶|observer:發送方的帳戶}轉出',
		in: '模擬中，這種代幣正好有這個數額轉入{@who|signer:你的帳戶|observer:發送方的帳戶}',
		least: '對照模擬中收到的數額讀出（即「最少收到數量」參數）'
	}
} satisfies InferredText;

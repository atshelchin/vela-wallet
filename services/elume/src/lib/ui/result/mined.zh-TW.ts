/**
 * 依交易雜湊查到的交易：頁面本身的用語（繁體中文，台灣）。
 */
import type { MinedWords } from './mined.ts';

export const MINED_ZH_TW = {
	onChain: '鏈上',
	moment: '時間點',
	before: '上鏈前一刻',
	now: '如果現在發送',
	switchLabel: '重新執行所用的時間點',
	lookup: '依交易雜湊查詢的交易',
	choose: '選擇要查詢的網路',
	switchExplain:
		'Elume 會重新執行這筆交易來說明它：「上鏈前一刻」依當時的鏈上狀態重播；「如果現在發送」則依今天的鏈上狀態試一次。',
	nextStep:
		'想知道這個帳戶今天還有哪些授權，或要撤銷某項授權，可以在錢包的授權清單，或區塊鏈瀏覽器的代幣授權頁面查詢這個地址。',
	recordedCase: 'Elume 收錄了一個根據這筆交易建立的案例，附有預先產生的報告。',
	openCase: '開啟案例'
} satisfies MinedWords;

/**
 * 按交易哈希查到的交易：頁面自己的用語（繁體中文（香港））。只由香港繁體中文的作者編輯。
 */
import type { MinedWords } from './mined.ts';

export const MINED_ZH_HK = {
	onChain: '鏈上',
	moment: '時刻',
	before: '上鏈前一刻',
	now: '如果現在發送',
	switchLabel: '重新執行時採用哪一刻的狀態',
	lookup: '按交易哈希查詢的交易',
	choose: '選擇要查詢的網絡',
	switchExplain:
		'Elume 會重新執行這筆交易來解說它：「上鏈前一刻」按當時的鏈上狀態重播；「如果現在發送」則按今天的鏈上狀態試行一次。',
	nextStep:
		'如想知道這個帳戶今天仍給出哪些授權，或要撤銷某項授權，可在錢包的授權列表，或區塊鏈瀏覽器的代幣授權頁面查詢這個地址。',
	recordedCase: 'Elume 收錄了一個根據這筆交易建立的案例，附有預先記錄的報告。',
	openCase: '開啟案例'
} satisfies MinedWords;

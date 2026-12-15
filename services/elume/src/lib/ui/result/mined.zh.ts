/**
 * 按哈希查到的交易：页面自己的用语（简体中文）。只由简体中文的作者编辑。
 */
import type { MinedWords } from './mined.ts';

export const MINED_ZH = {
	onChain: '链上',
	moment: '时刻',
	before: '上链前一刻',
	now: '假如现在发送',
	switchLabel: '重新运行所用的时刻',
	lookup: '按哈希查找的交易',
	switchExplain:
		'Elume 会把这笔交易重新运行一遍来解释它：“上链前一刻”按当时的链上状态重放；“假如现在发送”按今天的链上状态试一次。',
	nextStep:
		'想知道这个账户今天还给出了哪些授权，或要撤回某个授权，可以在钱包的授权列表或区块浏览器的“代币授权”页面里查这个地址。',
	recordedCase: 'Elume 有一个根据这笔交易整理的存档案例。',
	openCase: '打开案例',
	choose: '选择要查的网络'
} satisfies MinedWords;

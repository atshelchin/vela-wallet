/**
 * 按哈希查到的交易：卡片自己的用语（简体中文模板，由 `mined-card.ts` 绑定）。只由简体中文的作者编辑。
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_ZH = {
	status: { Succeeded: '成功', Failed: '失败', Pending: '尚未上链', NotRead: '没能读到回执' },
	fee: '手续费 {fee}',
	moment: {
		before: '按它上链前一刻的状态',
		blockStart: '按区块 {block} 开头的状态（未计入它前面的 {n} 笔交易）',
		unread: '没能读到它上链前一刻的状态',
		now: '按最新状态（区块 {block}）'
	},
	preface:
		'已在区块 {block} 上链（{status}），nonce {nonce} 已用过，原样不能再发送；重复的调用可能失败。',
	rerun: {
		matches: '与链上一致',
		matchesGasNotCompared: '结果与链上一致（gas 没有比较）',
		notReproduced: '重新运行没有复现链上的结果：上面的变化是重新运行得到的，可能与实际发生的不同',
		gasDiffers: 'gas 与链上不同：这里 {run}，链上 {chain}；重新运行不精确',
		blockStart: '不是按上链前一刻的状态运行的：结果可能与链上不同',
		notCompared: '没能与链上结果比较',
		original: '原交易在链上{status}'
	},
	receiptDetails: '回执明细'
} satisfies MinedCardTemplates;

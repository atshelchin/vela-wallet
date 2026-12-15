/**
 * 被读作数额的参数（第①步和卡片）：原始单位的数额，以及这样读的依据（简体中文）。只由简体中文的作者编辑
 * （docs/locales.md）。
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_ZH = {
	raw: '{at|true:{token} 代币：|false:}{n}，小数位未确定',
	because: {
		out: '运行恰好从{@who|signer:你|observer:发送方}这里转出这个数额的该代币',
		in: '运行恰好向{@who|signer:你|observer:发送方}转入这个数额的该代币',
		least: '与运行中收到的数额对照得出（最少收款参数）'
	}
} satisfies InferredText;

/**
 * A generic statement answered by a typed fact, as the English page says it. The English
 * writer's file (docs/locales.md).
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_EN = {
	plainTransfer: {
		noCode:
			'There is no calldata, so no function is named. The recipient has no code at the block read (an account): no code runs when it receives.',
		contract:
			'There is no calldata, so no function is named. The recipient is a contract: its receive or fallback code still runs when it receives; that code has not been checked.',
		unknown:
			'There is no calldata, so no function is named. If the recipient is a contract, its receive or fallback code still runs; this has not been checked.'
	}
} satisfies AnsweredText;

/**
 * An argument read as an amount (step ① and the card), in English: the amount in raw units, and
 * why it is read so. The English writer's file (docs/locales.md).
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_EN = {
	raw: '{n}{at|true: of the token at {token}|false:}; its decimals are not determined',
	because: {
		out: 'the run moved exactly this amount of that token from {@who|signer:you|observer:the sender}',
		in: 'the run moved exactly this amount of that token to {@who|signer:you|observer:the sender}',
		least: 'read beside what the run received (the least-return argument)'
	}
} satisfies InferredText;

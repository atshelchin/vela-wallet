/**
 * The page's own words about a mined transaction, in English. The English writer's file.
 */
import type { MinedWords } from './mined.ts';

export const MINED_EN = {
	onChain: 'On chain',
	moment: 'Moment',
	before: 'Just before it was mined',
	now: 'If sent now',
	switchLabel: 'The moment the re-run reads',
	lookup: 'A transaction looked up by its hash',
	choose: 'Choose the network to look on',
	switchExplain:
		'Elume runs this transaction again to explain it: “Just before it was mined” replays it on the chain as it was then; “If sent now” tries it on the chain as it is today.',
	nextStep:
		'To see what this account still allows today, or to take an allowance back, look its address up in your wallet’s list of approvals or on a block explorer’s token-approval page.',
	recordedCase: 'Elume keeps a recorded case built from this transaction.',
	openCase: 'Open the case'
} satisfies MinedWords;

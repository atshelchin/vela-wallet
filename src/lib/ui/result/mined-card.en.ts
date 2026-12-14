/**
 * The card's own words for a mined transaction, in English (templates: `mined-card.ts` binds
 * them). The English writer's file.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_EN = {
	status: {
		Succeeded: 'Succeeded',
		Failed: 'Failed',
		Pending: 'Not mined yet',
		NotRead: 'Receipt not read'
	},
	fee: 'fee {fee}',
	moment: {
		before: 'on the state just before it was mined',
		blockStart:
			'on the state at the start of block {block} (the {n} transactions before it not applied)',
		unread: 'the state just before it could not be read',
		now: 'on the latest state (block {block})'
	},
	preface:
		'Already mined in block {block} ({status|Succeeded:succeeded|Failed:failed|Pending:not mined yet|NotRead:receipt not read}); nonce {nonce} is used, so it cannot be sent again as it is, and a repeated call can fail.',
	rerun: {
		matches: 'matches the chain',
		matchesGasNotCompared: 'same result as on chain (gas not compared)',
		notReproduced:
			'The re-run does not reproduce the chain’s result: the changes above are the re-run’s, and may differ from what happened',
		gasDiffers: 'Gas differs from the chain: {run} here, {chain} on chain; the re-run is not exact',
		blockStart: 'Not run on the state just before it: the result may differ from the chain’s',
		notCompared: 'Not compared with the chain’s result',
		original:
			'{status|Succeeded:the original succeeded on chain|Failed:the original failed on chain|Pending:the original is not mined yet|NotRead:the original’s receipt was not read}'
	},
	receiptDetails: 'Receipt details'
} satisfies MinedCardTemplates;

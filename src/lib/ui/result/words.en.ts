/**
 * The overview's fixed words in English (templates: `words.ts` binds them). The English writer's
 * file (docs/locales.md).
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_EN = {
	what: '{@who|signer:What you are signing|observer:What this transaction asked}',
	now: '{@who|signer:Simulated|observer:Re-run}',
	later: 'Later',
	grade: { fact: 'Fact', simulation: 'Simulation', claim: 'Claim', interpretation: 'Inference' },
	offChain: 'Signing changes nothing on chain by itself',
	ai: 'AI explanation',
	aiUnbacked: 'no executed result to check it against',
	aiRunning: 'Explaining…',
	aiRunningFor: 'Explaining… {s} s',
	aiEnglish: 'original English',
	aiUnverified: 'No explanation could be verified this time; no point used.',
	aiNothingToAdd:
		'The card and the steps already say it all; there is nothing for the AI to add here. No point used.',
	aiNoCode:
		'This request calls no contract, so there is no code for the AI to read and nothing to add. No point used.',
	aiNoTopic:
		'The card and the steps already say it all; there is nothing for the AI to add here. No point used.',
	aiNoSource:
		'The source code of {contract} is not available, so the AI has no code it could check and adds nothing. No point used.',
	aiPlain: 'In plain words',
	aiFromSource: 'From the source',
	aiSupplementNone: {
		no_source: 'The source code of {contract} is not available, so nothing is added from it.',
		nothing_new: 'The AI read the source and found nothing the card does not already say.'
	},
	aiDisclaimer: 'AI-written; it can be wrong. Go by the card.',
	aiBasis: 'Basis',
	aiBasisKind: { card: 'Card', simulation: 'Simulation', source: 'Source code' },
	aiBasisCall: 'Call {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Written by {model}, then compared claim by claim with the card’s facts by another model and fixed rules. That comparison can miss things: the sentence can still be wrong or leave something out.',
	aiAgain: '{free|true:Explain again|false:Explain again · {n|one:{n} point|other:{n} points}}',
	aiAgainTitle:
		'Works it out again and replaces this explanation with the new one; the point is used only if one is made.',
	aiExhausted:
		'No explanation could be made for this request today; you can try again tomorrow. No point used.',
	aiConflict: 'What the AI read in the source differs from the card’s interpretation.',
	aiConflictCard: 'The line above is the AI’s reading of the source; the card’s interpretation is:',
	aiNothingNew:
		'The AI read it and found nothing to add beyond the card and the steps. No point used.',
	aiRejected: 'What the model wrote did not pass the check, so it is not shown. No point used.',
	aiNoService:
		'The AI service did not answer this time, so there is no explanation. No point used.',
	aiRefused:
		'The AI service refused the request for now, so there is no explanation. No point used.',
	aiBroken: 'The AI explanation could not be shown; the report is not affected.',
	explainLink: 'Explain in plain language',
	notHappening: 'what the request tries to do; in this simulation it does not happen',
	same: 'succeeded, as above',
	recorded: 'recorded',
	example: 'example',
	chainTag: { chosen: 'chosen', link: 'from the link', recorded: 'recorded' },
	changeNetwork: 'Change the network',
	chainClaim: 'The network’s name is a chain directory’s claim'
} satisfies OverviewTemplates;

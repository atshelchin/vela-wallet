/**
 * English words for identities' names (`name.ts`): the core's names are English already, so
 * nothing is rewritten; the sentence for a listed protocol's address on a chain its listing does
 * not cover, and an unnamed chain.
 */
import type { NameWords } from './name.ts';

export const NAMES_EN = {
	chains: {},
	chain: 'chain {id}',
	sameAddress: 'same address as {what} on {chain} (not confirmed to be the same contract)',
	protocols: []
} satisfies NameWords;

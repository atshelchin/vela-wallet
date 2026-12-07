/**
 * Why nothing here can confirm a signature for an account (spec 111 B18), in
 * the person's words — Settings', the sheets' and the send screen's.
 *
 * Which refusal, and with which values, is the core's (`VenueBlock`,
 * `venueBlockLine`); this file only puts the corpus's words on it.
 */
import type { VenueBlock } from '#lib/core/generated/VenueBlock.ts';
import { venueBlockLine } from '#lib/core/kernels.ts';
import { fill } from '#lib/wallet/messages.ts';

/**
 * The refusals' words, by the corpus key the core names for each
 * (`VenueBlock::key()`). A manifest resolves exactly `VENUE_BLOCK_KEYS`
 * (`./messages`).
 */
export type VenueBlockWords = Readonly<Record<string, string>>;

/**
 * Why a signature cannot be confirmed here: the core's whole sentence
 * (`venueBlockLine` — its corpus key and the values that fill it),
 * translated. Empty only for a line this build has no words for, which
 * `VENUE_BLOCK_KEYS` and `venue.test.ts` rule out.
 */
export function venueBlockText(block: VenueBlock, words: VenueBlockWords): string {
	const line = venueBlockLine(block);
	const template = line === null ? undefined : words[line.key];
	return line === null || template === undefined ? '' : fill(template, line.vars);
}

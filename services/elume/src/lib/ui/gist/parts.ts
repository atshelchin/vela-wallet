/**
 * What a gist template returns: the lines of a ticket, each the parts in the
 * order the locale reads them. Words come from the locale; values (asset, amount,
 * party, expiry) are the core's, passed through untouched.
 */
import type { GistAmount, GistAsset, GistParty, GistUntil } from './types.ts';

export type GistPart =
	| { t: 'verb'; text: string }
	| { t: 'word'; text: string }
	/** A quiet qualifier on the value before it (raw units). */
	| { t: 'note'; text: string }
	| { t: 'amount'; amount: GistAmount; text: string }
	| { t: 'asset'; asset: GistAsset }
	| { t: 'party'; party: GistParty; label: string }
	| { t: 'until'; until: GistUntil; text: string }
	| { t: 'account'; address: string; label: string };

/**
 * One line of a ticket: where it runs (a hook), the action, a value (two for
 * an order), the other party, whose account, the expiry.
 */
export interface TicketLine {
	line: 'via' | 'action' | 'value' | 'row' | 'caption' | 'bound' | 'party' | 'account' | 'until';
	parts: GistPart[];
	/** A `row`'s label (an order's or a swap's legs: give, get, at least, quoted). */
	label?: string;
}

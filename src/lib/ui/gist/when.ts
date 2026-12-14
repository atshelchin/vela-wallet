/**
 * When what a ticket says happens, read from the core's `Gist.when` (one
 * statement for the request): when the transaction is included, later (what
 * a permission or a signature lets someone do), once an account (a Safe)
 * executes it, or never on the current state. The interface decides nothing.
 */
import type { Gist } from '#lib/core/inspect.ts';
import { unhandled } from '#lib/brief/never.ts';
import { GROUP, kindOf, type GistItem } from './types.ts';

export type When = 'now' | 'later' | 'execute' | 'never';

const tag = (x: unknown) =>
	x && typeof x === 'object' && 'kind' in x
		? String((x as { kind: unknown }).kind)
		: String(x ?? '');

/** The gist's `when`, by its variant. */
export const whenKind = (gist: Gist | null) => tag(gist?.when);

/** A ticket line's caption: the request's `when`, and for a request included as sent, its item's group. */
export function whenOf(item: GistItem, gist: Gist | null): When | null {
	const w = gist?.when;
	if (!w || typeof w !== 'object') return null;
	switch (w.kind) {
		case 'Never':
			return 'never';
		case 'OnExecutionByAccount':
			return 'execute';
		case 'OnInclusion':
			return GROUP[kindOf(item)];
		// A signature a contract may accept (`IfSubmittedTo`): anything happens only if someone
		// submits it there.
		case 'WhenFilled':
		case 'OnSubmissionByHolder':
		case 'IfSubmittedTo':
			return 'later';
		case 'NotDetermined':
			return null;
		default:
			return unhandled(w, null);
	}
}

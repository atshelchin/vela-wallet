/**
 * One screen's glossary underlines: each term is underlined where it first
 * appears in the document, not on every line. "First" is by the order the
 * texts were created in (document order, the same on the server and in the
 * browser), so the server's HTML and the hydrated page always agree.
 */
import { getContext, setContext } from 'svelte';

const KEY = Symbol('gloss-seen');

export interface GlossSeen {
	/** This text's place in the document (taken once, when it is created). */
	order(): number;
	/** Whether the text at `order` is where `term` first appears (registering it if so). */
	first(term: string, order: number): boolean;
}

export function provideGlossSeen(): GlossSeen {
	let next = 0;
	const held = new Map<string, number>();
	const seen: GlossSeen = {
		order: () => next++,
		first(term, order) {
			const at = held.get(term);
			if (at === undefined || order < at) held.set(term, order);
			return held.get(term) === order;
		}
	};
	setContext(KEY, seen);
	return seen;
}

export const glossSeen = (): GlossSeen | undefined => getContext<GlossSeen | undefined>(KEY);

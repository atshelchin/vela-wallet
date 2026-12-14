/**
 * The day a provider's or a list's answer was given, as the party words say it (shared by every
 * locale's `party-words.<key>.ts`).
 */
import { localDay, sameLocalDay } from '#lib/format/time.ts';
import type { Answered } from './layers.ts';

/**
 * The answer's day: today, another day (its date, in the reader's zone; #lib/format/time.ts), or
 * the recording's. A recording's day is always its own answer time, never the reader's clock.
 */
export function answeredDay(
	a: Answered,
	intl: string,
	recorded: boolean
): string | 'today' | 'recorded' {
	if (a.at == null) return recorded ? 'recorded' : 'today';
	if (!recorded && sameLocalDay(a.at, Date.now() / 1000, intl)) return 'today';
	return localDay(a.at, intl);
}

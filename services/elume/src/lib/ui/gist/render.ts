/**
 * A gist item as the lines of a ticket, in the order the locale reads them.
 * Words are the locale's (en.ts / zh.ts); every value is the core's own,
 * except an expiry, which is the core's time in the locale's date format
 * (the core's own text stays on it as its title).
 */
import type { Messages } from '../i18n/en.ts';
import type { TicketLine } from './parts.ts';
import { kindOf, roleOf, type GistItem, type GistUntil } from './types.ts';
import { localTime } from '../i18n/format.ts';

export { localTime };

/** The seconds the core's time text carries ("2026-11-20 14:00:00 UTC (1795183200)"). */
export function secondsOf(until: GistUntil): number | null {
	const m = /\((\d{1,12})\)/.exec(until.text);
	return m ? Number(m[1]) : null;
}

/** The expiry's date the locale's way, "Never expires", or the core's text. */
export function untilDate(until: GistUntil, t: Messages, intl: string): string {
	if (until.never) return t.gist.never;
	// The core's "… UTC (seconds)", or an ISO time (a Sign-In message's own field).
	const iso = /^\d{4}-\d\d-\d\dT[\d:.]+(Z|[+-]\d\d:?\d\d)$/.test(until.text)
		? Date.parse(until.text) / 1000
		: null;
	const seconds = secondsOf(until) ?? (iso !== null && !Number.isNaN(iso) ? iso : null);
	if (seconds === null) return until.text;
	// One time, the reader's own, with its zone (the core's UTC text stays on hover).
	return localTime(seconds, intl);
}

/** An expiry in plain words: "Never expires", or "until" the date. */
export function untilText(until: GistUntil, t: Messages, intl: string): string {
	return until.never ? t.gist.never : t.gist.until(untilDate(until, t, intl));
}

export function ticketOf(item: GistItem, t: Messages, intl = 'en'): TicketLine[] {
	const lines = t.gist.templates[kindOf(item)](item, {
		amount: (amount) => (amount.unlimited ? t.gist.unlimited : amount.text),
		until: (until) => untilText(until, t, intl),
		role: (party) => t.gist.roles[roleOf(party)],
		fromAccount: t.gist.fromAccount,
		hook: t.gist.hook,
		usable: (until) => (until.never ? t.gist.never : t.gist.usable(untilDate(until, t, intl)))
	});
	// Repeated items the core collapsed into one: how many, on the action line.
	const n = item.count ?? item.members?.length ?? 0;
	if (n > 1) {
		const action = lines.find((l) => l.line === 'action');
		action?.parts.push({ t: 'note', text: t.gist.count(n) });
	}
	return lines;
}

export { shortAddress } from '#lib/format/address.ts';

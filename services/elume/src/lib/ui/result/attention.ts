/**
 * One attention level, in one place (no verdict: it says "read this first", never "dangerous").
 * It is used only for: (a) the card's point line, when the core raises a point; (b) a third
 * party's flag or a block-list hit among the counterparty's tags (attributed as they are); (c) a
 * 以后 line that leaves a standing power over the signer's assets or account (unlimited or
 * whole-balance allowances, control of an account, code that runs as the account, a delegate
 * acting for it); (d) an EIP-3009 transfer authorization (`AuthorizeTransfer`) that is, in effect,
 * the same power: for the signer's whole balance (the core's `AmountIsWholeBalance` condition) to
 * an address that is not the signer's, and never expiring (its `UsableUntil` is never, or has no
 * practical end). A one-time authorization that is bounded, or expires, or pays the signer
 * itself, has none. Everything else (a send, a swap, a capped approval, a sign-in) has none.
 */
import { tag } from '#lib/brief/index.ts';
import type { Card } from './card.ts';

export type AttentionWhy = 'point' | 'flag' | 'standingPower' | 'wholeBalanceTransfer';

export interface Attention {
	/** The point lines take the attention level. */
	points: boolean;
	/** The tag kinds that take it (a third party's flag, a block list's hit). */
	tags: ReadonlySet<string>;
	/** The 以后 row takes it. */
	later: boolean;
	why: AttentionWhy[];
}

/** Tags that are a third party's flag or a block list's hit. */
export const FLAG_TAGS: ReadonlySet<string> = new Set(['OnBlockList', 'ProviderFlag']);

/** 以后 lines that leave a standing power over the signer's assets or account (`OverviewId`). */
export const STANDING_POWER: ReadonlySet<string> = new Set([
	'MaySpendAllUntilRevoked',
	'MayControl',
	'MayRunAsAccount',
	'MayActAsDelegate'
]);

type Slot = { kind?: string; role?: unknown; party?: { address?: string | null } | null };
type Condition = { kind?: string; never?: unknown; text_utc?: unknown };

/**
 * Rule (d): an EIP-3009 transfer authorization for the signer's whole balance, to another address,
 * that never expires. Read from the typed line only (its id, slots and conditions): the `what`
 * line carries the conditions, `later` the same slots.
 */
export function wholeBalanceTransfer(card: Card): boolean {
	// The request's line: the lead's when the card leads with it (its 内容 row may be left out).
	const what = card.rows.find((r) => r.key === 'what')?.answer ?? card.lead?.answer;
	if (!what || what.id !== 'AuthorizeTransfer') return false;
	const later = card.rows.find((r) => r.key === 'later')?.answer;
	const conditions = [...what.conditions, ...(later?.conditions ?? [])] as Condition[];
	if (!conditions.some((c) => tag(c) === 'AmountIsWholeBalance')) return false;
	const slots = what.slots as Slot[];
	const party = (role: string) =>
		slots.find((s) => s.kind === 'Party' && tag(s.role) === role)?.party?.address?.toLowerCase();
	const owner = (
		slots.find((s) => s.kind === 'Account' && tag(s.role) === 'Owner') as
			{ account?: { address?: string | null } } | undefined
	)?.account?.address?.toLowerCase();
	const to = party('Recipient');
	if (!to || (owner && to === owner)) return false;
	// Never, or no practical end ("…: never, in practice"): the core's flag, else its words.
	return conditions.some(
		(c) =>
			tag(c) === 'UsableUntil' &&
			(c.never === true || (typeof c.text_utc === 'string' && /\bnever\b/i.test(c.text_utc)))
	);
}

export function attentionOf(card: Card): Attention {
	const why: AttentionWhy[] = [];
	const points = card.points.length > 0;
	if (points) why.push('point');
	const party = card.rows
		.filter((r) => r.key === 'party' || r.key === 'delegate')
		.flatMap((r) => r.things ?? [])
		.flatMap((x) => (x.kind === 'party' ? x.tags : []));
	const flagged = party.some((t) => FLAG_TAGS.has(t.kind));
	if (flagged) why.push('flag');
	const later = card.rows.find((r) => r.key === 'later');
	const standing = !!later && STANDING_POWER.has(later.answer.id);
	if (standing) why.push('standingPower');
	const whole = !!later && wholeBalanceTransfer(card);
	if (whole) why.push('wholeBalanceTransfer');
	return { points, tags: flagged ? FLAG_TAGS : new Set(), later: standing || whole, why };
}

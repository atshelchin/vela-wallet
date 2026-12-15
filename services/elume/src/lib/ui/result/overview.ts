/**
 * Contract 6 (amended): the overview's three answers — what you are signing,
 * what this simulation shows, what it makes possible later — each one line
 * with its evidence grade, and the layer it opens.
 *
 * Only the core's `Report.overview`, rendered by the overview templates. A
 * report without one has no card: nothing is guessed from the brief or the
 * gist (every showcase recording carries `overview`).
 */
import type { BriefLine, Report } from '#lib/core/inspect.ts';
import { renderLine, tag, type BriefFormat } from '#lib/brief/index.ts';
import { cardShortsOf, shortAddress } from '#lib/format/address.ts';
import type { Grade, OverviewWords } from './words.ts';
import type { LayerKey } from './layers.ts';

interface CoreLine {
	id: unknown;
	grade?: unknown;
	happens?: boolean;
	/** `now` only: the core marks the run's answer as restating `what` (a plain send). */
	restates_what?: boolean;
	sources?: { section?: unknown; title?: unknown; within?: unknown; nth?: unknown }[];
	point?: { sources?: CoreLine['sources']; id?: unknown; slots?: unknown[] } | null;
	slots?: unknown[];
	conditions?: unknown[];
}
interface CoreOverview {
	what: CoreLine;
	now: CoreLine;
	later?: CoreLine | null;
}

export interface Answer {
	text: string;
	/** What the line holds under (its conditions, values left out of it). */
	notes: string[];
	grade: Grade | null;
	/** The layer the grade opens. */
	layer: LayerKey;
	/** The core's own words (English), not this interface's. */
	verbatim: boolean;
	/** The report statements it restates, by key (to highlight them in the layers). */
	sources: string[];
	/** Short addresses in it and their full value (identicons). */
	addresses: Record<string, string>;
	/** The line's id (an `OverviewId`), its slots (the card's things) and its conditions. */
	id: string;
	slots: readonly unknown[];
	conditions: readonly unknown[];
	/** The line's point, when the core gives one (its id and slots, typed). */
	point: { id: string; slots: readonly unknown[] } | null;
	/**
	 * The point said, when the card shows it (where an order's proceeds go, `Proceeds`): its
	 * sentence and captions.
	 */
	pointSaid: {
		text: string;
		notes: string[];
		verbatim: boolean;
		grade: Grade | null;
		layer: LayerKey;
		sources: string[];
	} | null;
	/**
	 * The captions when the card shows these slots as things ("Payments", "Amount.Total"):
	 * the line rendered without them, so what they say is not said again under them.
	 */
	notesWithout: (keys: readonly string[]) => string[];
}

export interface Overview {
	what: Answer;
	now: Answer | null;
	/**
	 * The core marks `now` as restating `what` (a plain send: "你的钱包：−443 USDC" under
	 * "你要把 443 USDC 发给…"): the card leaves that row out.
	 */
	nowRestatesWhat: boolean;
	later: Answer | null;
	/** The request is an off-chain signature: the picture is dashed only. */
	offChain: boolean;
	/** A batch of calls (`what` is `Batch`): each call's own answer, in order; else empty. */
	calls: Answer[];
}

const LAYER_OF: Record<Grade, LayerKey> = {
	fact: 'facts',
	simulation: 'simulation',
	interpretation: 'interpretation'
};

/** The run's answers that say the request fails or is refused (the 模拟 row says it). */
const FAILING = new Set([
	'Reverts',
	'Refused',
	'Skipped',
	'Expired',
	'NonceUsed',
	'DomainMismatch',
	'NotYetEffective'
]);

/**
 * How many allowances `b` carries that are exactly `a`'s (each token, amount, expiry, in order);
 * 0 when they differ or either has none.
 */
export function sameAllowances(
	a: { slots?: readonly unknown[] } | null | undefined,
	b: { slots?: readonly unknown[] } | null | undefined
): number {
	const of = (l: { slots?: readonly unknown[] } | null | undefined) => {
		const s = (l?.slots ?? []).find((x) => (x as { kind?: string }).kind === 'Allowances') as
			| {
					members?: {
						asset?: { address?: string | null; symbol?: string | null };
						amount?: { value?: string | null; text?: string; unlimited?: boolean } | null;
						until?: { text?: string } | null;
						expired_at?: string | null;
					}[];
			  }
			| undefined;
		return s?.members ?? [];
	};
	const key = (m: ReturnType<typeof of>[number]) =>
		JSON.stringify([
			(m.asset?.address ?? m.asset?.symbol ?? '').toLowerCase(),
			m.amount?.unlimited ? 'max' : (m.amount?.value ?? m.amount?.text ?? null),
			m.until?.text ?? null,
			m.expired_at ?? null
		]);
	const x = of(a);
	const y = of(b);
	return y.length && x.length === y.length && x.every((m, i) => key(m) === key(y[i]))
		? y.length
		: 0;
}

/**
 * `later` lines that leave someone a power over the signer's assets or account after this one
 * request (an allowance, a delegate, control, code that runs as the account, a signature or an
 * order usable later); `NoLongerMay` (a revocation) is none.
 */
export const POWER_LATER: ReadonlySet<string> = new Set([
	'MayActAsDelegate',
	'MayControl',
	'MayFill',
	'MayMoveOnlyAs',
	'MayRunAsAccount',
	'MaySpendAllUntilRevoked',
	'MaySpendUpTo',
	'MayTransferWithSignature',
	'MayUseSignature'
]);
/** `what` lines that give such a power themselves (whatever `later` says, or when it is absent). */
export const POWER_WHAT: ReadonlySet<string> = new Set([
	'AllowUnlimited',
	'AllowUpTo',
	'AllowAll',
	'AllowMany',
	'AllowManyUnlimited',
	'AllowOnce',
	'NameDelegate',
	'DelegateAccount',
	'HandControl',
	'RunCodeAs',
	'CallAs',
	'AuthorizeTransfer',
	'Order',
	'OrderMany'
]);

/**
 * The request leaves a standing power (D1, round u23): the run's "nothing moves" is then said of
 * this transaction only, and points at 以后 / "Later". By the lines' ids (typed), never their words.
 */
export function standingPower(
	ov: { what?: { id?: unknown } | null; later?: { id?: unknown } | null } | null | undefined
): boolean {
	if (!ov) return false;
	return POWER_WHAT.has(tag(ov.what?.id)) || (!!ov.later && POWER_LATER.has(tag(ov.later.id)));
}

/** The report's overview leaves a standing power (`standingPower`). */
export const reportPower = (report: Report): boolean =>
	standingPower((report as { overview?: CoreOverview | null }).overview);

/** A statement's stable key, as lines cite it and the layers list it. */
export const keyOf = (k: { section?: unknown; title?: unknown; within?: unknown; nth?: unknown }) =>
	[tag(k.section), String(k.title ?? ''), String(k.within ?? ''), String(k.nth ?? '')].join(
		'\u0001'
	);

const GRADE: Record<string, Grade> = {
	Fact: 'fact',
	Simulation: 'simulation',
	Interpretation: 'interpretation'
};
export const gradeOfCore = (g: unknown): Grade | null => GRADE[tag(g)] ?? null;

/**
 * The core's overview (Contract 6, rounds 16–17), rendered by the overview templates; null when
 * the report carries none (no card then). No answer says "in this simulation": its grade mark
 * (模拟) says where it comes from.
 */
export function overviewOf(report: Report, given: BriefFormat, w: OverviewWords): Overview | null {
	const ov = (report as { overview?: CoreOverview | null }).overview;
	if (!ov?.what || !ov.now) return null;
	// A run that moves nothing, on a request that leaves a power: said of this transaction only.
	// An off-chain signature: its power ends by expiry or nonce, not by revoking (u23 F2).
	const f: BriefFormat = {
		...given,
		power: standingPower(ov),
		signature: !!(report as { signature?: unknown }).signature
	};
	// The run fails (or the network refuses it): the 模拟 row says so, once; 内容 does not repeat it.
	const failing = FAILING.has(tag(ov.now.id));
	// `later` gives what `what` gives (the same groups): "上述资产", not the list again.
	// Compared by what each group is (its asset's address, count and amount), not by the JSON.
	const givesOf = (l: CoreLine | null | undefined) => {
		const g = (l?.slots ?? []).find((x) => (x as { kind?: string }).kind === 'Gives') as
			| {
					items?: {
						asset?: { address?: string | null };
						count?: number;
						amount?: { value?: string | null; text?: string } | null;
					}[];
			  }
			| undefined;
		return JSON.stringify(
			g?.items?.map((i) => [
				(i.asset?.address ?? '').toLowerCase(),
				i.count,
				i.amount?.value ?? i.amount?.text ?? null
			]) ?? null
		);
	};
	const laterGivesAbove =
		!!ov.later && givesOf(ov.later) !== 'null' && givesOf(ov.later) === givesOf(ov.what);
	// `later`'s allowances the same as `what`'s (each token, amount and expiry): "上面这 N 种代币".
	const laterAllowancesAbove = ov.later ? sameAllowances(ov.what, ov.later) : 0;
	// `later` names every token of a multi-token allowance itself (core round 19).
	const later = ov.later;
	// Every address the overview names, each with one short form on the page: two different
	// addresses never read the same (keyed by the full address, widened and marked "≠").
	// (The same form wherever the card is said again: the AI sentence's facts, format/address.ts.)
	const coreCalls = ((ov as { calls?: CoreLine[] | null }).calls ?? []) as CoreLine[];
	const shortOf = cardShortsOf({ what: ov.what, now: ov.now, later: ov.later, calls: coreCalls });
	// The line's point, said under it (a block-list hit, where an order's proceeds go, a new
	// unlisted counterparty…): the core's own choice of what to read first.
	const pointSaidOf = (l: CoreLine) => {
		const p = l.point as { slots?: { kind?: string }[] } | null | undefined;
		if (!p) return null;
		const r = renderLine(
			{
				...p,
				conditions: ((p as { conditions?: unknown[] }).conditions ?? []).filter(
					(c) => tag(c) !== 'InThisSimulation'
				)
			} as unknown as BriefLine,
			f,
			'line'
		);
		let text = r.text;
		let notes = r.notes;
		for (const [shown, full] of Object.entries(r.addresses)) {
			text = text.split(shown).join(shortOf(full));
			notes = notes.map((n) => n.split(shown).join(shortOf(full)));
		}
		const g = gradeOfCore((p as { grade?: unknown }).grade);
		return {
			text,
			notes,
			verbatim: r.verbatim,
			grade: g,
			layer: g ? LAYER_OF[g] : ('unknown' as LayerKey),
			sources: ((p as { sources?: CoreLine['sources'] }).sources ?? []).map(keyOf)
		};
	};
	const one = (l: CoreLine): Answer => {
		// The accounts and zones its conditions name: short like every address on the card.
		const named: Record<string, string> = {};
		for (const c of (l.conditions ?? []) as {
			account?: { address?: unknown };
			zone?: unknown;
			delegate?: unknown;
		}[])
			for (const a of [c.account?.address, c.zone, c.delegate])
				if (typeof a === 'string' && /^0x[0-9a-fA-F]{40}$/.test(a)) named[shortAddress(a)] = a;
		const said = (line: CoreLine) => {
			// "In this simulation" is the 模拟 mark's (dropped by its kind, not its words).
			const r = renderLine(
				{
					...line,
					conditions: (line.conditions ?? []).filter((c) => tag(c) !== 'InThisSimulation')
				} as unknown as BriefLine,
				l === later && (laterGivesAbove || laterAllowancesAbove)
					? {
							...f,
							givesAbove: laterGivesAbove || undefined,
							allowancesAbove: laterAllowancesAbove || undefined
						}
					: f,
				'overview'
			);
			// Short addresses (0x9Eb5…8881); the identicon and the full one on tap.
			let text = r.text;
			let notes = r.notes;
			const addresses: Record<string, string> = {};
			for (const [shown, full] of Object.entries({ ...named, ...r.addresses })) {
				const s = shortOf(full);
				if (![text, ...notes].some((x) => x.includes(shown))) continue;
				text = text.split(shown).join(s);
				notes = notes.map((n) => n.split(shown).join(s));
				addresses[s] = full;
			}
			// "It does not happen": said once — the line's own condition says it, else these words.
			if (
				l.happens === false &&
				tag(l.id) !== 'NotSimulated' &&
				!(l.conditions ?? []).some((c) => tag(c) === 'NotOnThisState') &&
				!(failing && l === ov.what)
			)
				notes = [w.notHappening, ...notes];
			return { r, text, notes, addresses };
		};
		const { r, text, notes, addresses } = said(l);
		const grade = gradeOfCore(l.grade);
		const slotKey = (x: { kind?: unknown; role?: unknown }) =>
			x.role ? `${String(x.kind)}.${tag(x.role)}` : String(x.kind);
		return {
			text,
			notes,
			grade,
			layer: grade ? LAYER_OF[grade] : 'unknown',
			verbatim: r.verbatim,
			sources: [...(l.sources ?? []), ...(l.point?.sources ?? [])].map(keyOf),
			addresses,
			id: tag(l.id),
			slots: l.slots ?? [],
			conditions: l.conditions ?? [],
			point: l.point ? { id: tag(l.point.id), slots: l.point.slots ?? [] } : null,
			pointSaid: pointSaidOf(l),
			notesWithout: (keys) =>
				keys.length
					? said({
							...l,
							slots: (l.slots ?? []).filter(
								(x) => !keys.includes(slotKey(x as { kind?: unknown; role?: unknown }))
							),
							// A condition by its kind ("condition:IfUnitIsReceivedToken").
							conditions: (l.conditions ?? []).filter((c) => !keys.includes(`condition:${tag(c)}`))
						}).notes
					: notes
		};
	};
	return {
		what: one(ov.what),
		now: one(ov.now),
		nowRestatesWhat: ov.now.restates_what === true,
		later: later ? one(later) : null,
		calls: coreCalls.map(one),
		// An off-chain signature: the report has a signature section and no run (typed, not its kind's words).
		offChain: !!(report as { signature?: unknown }).signature && !report.simulation
	};
}

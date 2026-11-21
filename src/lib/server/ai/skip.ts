/**
 * When there is nothing to add: the deterministic pre-check that skips the model calls
 * entirely (outcome `nothing_to_add`, zero calls, zero cost). The overview already says all
 * there is when the request is a plain send that succeeds in the run, or a sign-in, with no
 * consequence later, no request-specific point, finding or unknown, and no contract on the
 * other side whose code would decide anything. Once the core's `overview.complete` carries
 * meaning (from its next round) it decides too.
 */
import type { EvidenceItem } from '#lib/explain/types.ts';
import type { OverviewView } from '#lib/explain/evidence.ts';
import { isGeneric } from '#lib/explain/generic.ts';
import { fillerOf } from './prompt.ts';
import type { GistPoint } from '#lib/explain/evidence.ts';

/** Points the overview shows that need no explaining for a plain send: the recipient has no code. */
const PLAIN_POINTS = new Set(['NoCodeNow']);

/** Limits that hold for every simulation: said once in the layers, never a reason to explain. */
const UNIVERSAL = new Set([
	'Fees, nonce and block',
	'What a simulation cannot promise',
	'Chain rules',
	'Scope'
]);

/** What the overview names without saying what it does: a call the core has no reading for. */
const OPAQUE = new Set(['CallFunction', 'CallUnknown', 'CallAs', 'Unclear']);
/** A run that fails: the overview names the error, the called code says what raises it. */
const FAILS = new Set(['Reverts', 'Refused']);
/**
 * Handing power over (code run as the account, a delegation, control): the overview names
 * who gets it; what that lets them do later is the explanation's job, complete or not.
 */
const POWER = new Set(['RunCodeAs', 'DelegateAccount', 'HandControl']);

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

/** The parties the `what` answer names, as the report has them. */
const partiesOf = (view: unknown): Obj[] => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const what =
		isObj(r?.value) && isObj((r.value as Obj).overview)
			? ((r.value as Obj).overview as Obj).what
			: null;
	const slots = isObj(what) && Array.isArray(what.slots) ? (what.slots as Obj[]) : [];
	return slots.flatMap((s) => (s.kind === 'Party' && isObj(s.party) ? [s.party as Obj] : []));
};

/** Why the model is not asked, or null when it is. */
export function skipOf(
	view: unknown,
	items: EvidenceItem[],
	o: OverviewView | null,
	gist: GistPoint[] = []
): string | null {
	if (!o?.what) return null;
	const what = o.what.id;
	const now = o.now?.id ?? '';
	// `complete` says the overview cites every notable finding. It does not say what a call
	// the core has no reading for does, or why a run fails: only the called code says that.
	const opaque = OPAQUE.has(what) || FAILS.has(now) || POWER.has(what);
	if (o.complete && !opaque) return 'the core marks the overview complete';
	// A sign-in is its message: there is no called code to read, and what the core finds in the
	// text (no expiry, another host) it states itself. A model has no source to add from.
	if (what === 'SignIn' && now === 'OffChainSignature' && !o.later)
		return 'a sign-in the overview says in full';
	const plain =
		(what === 'SendAsset' && now === 'RunSucceeds') ||
		(what === 'SignIn' && now === 'OffChainSignature');
	const pointed = [o.what.point, o.now?.point].filter((p) => p && !PLAIN_POINTS.has(p.id));
	if (!plain || o.later || pointed.length) return null;
	if (o.rows.some((r) => r.notable)) return null;
	if (o.rows.some((r) => r.layer === 'unknown' && !r.generic && !UNIVERSAL.has(r.label)))
		return null;
	// A token's own proxy-ness and the like are never the point (prompt.ts fillerOf).
	const filler = new Set(fillerOf(items, gist));
	if (items.some((i) => i.group === 'risk' && !isGeneric(i) && !filler.has(i.id))) return null;
	// A contract on the other side: its code decides what the send does.
	if (partiesOf(view).some((p) => p.is_contract === true)) return null;
	return what === 'SignIn'
		? 'a sign-in the overview says in full'
		: 'a plain send that succeeds, which the overview says in full';
}

/**
 * When there is nothing to add: the deterministic pre-check that skips the model calls
 * entirely (outcome `nothing_to_add`, zero calls, zero cost). The overview already says all
 * there is when the request is a plain send that succeeds in the run, or a sign-in, with no
 * consequence later, no request-specific point, finding or unknown, and no contract on the
 * other side whose code would decide anything. Once the core's `overview.complete` carries
 * meaning (from its next round) it decides too.
 *
 * Pure (no server imports): the browser decides the same skip from the same report and asks
 * no server for it (`certainSkipOf`), the server before any source fetch or model call.
 */
import type { EvidenceItem, ExplainReason } from './types.ts';
import {
	evidenceOf,
	gistOf,
	isClassified,
	overviewOf,
	type GistPoint,
	type OverviewPoint,
	type OverviewView
} from './evidence.ts';
import { isGeneric } from './generic.ts';
import { fillerOf } from './filler.ts';

/** Points the overview shows that need no explaining for a plain send: the recipient has no code. */
const PLAIN_POINTS = new Set(['NoCodeNow']);

/** Limits that hold for every simulation: said once in the layers, never a reason to explain. */
const UNIVERSAL = new Set([
	'Fees, nonce and block',
	'What a simulation cannot promise',
	'Chain rules',
	'Rules not confirmed',
	'Scope'
]);

/** What the overview names without saying what it does: a call the core has no reading for. */
const OPAQUE = new Set(['CallFunction', 'CallUnknown', 'CallAs', 'Unclear', 'DescribedCall']);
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

/**
 * The answers the request's calls get, each with its call (1-based) in a batch: `what` alone,
 * or for a batch of calls (`what` is `Batch`) each call's own answer (`overview.calls`).
 */
export const answersOf = (o: OverviewView): { call: number | null; line: OverviewPoint }[] => {
	const calls = o.calls ?? [];
	if (calls.length) return calls.map((line, i) => ({ call: i + 1, line }));
	return o.what ? [{ call: null, line: o.what }] : [];
};

/** A batch's answer for call `k` (1-based), else `what`. */
const answerFor = (o: OverviewView, k: number | null): OverviewPoint | null =>
	(k !== null ? o.calls?.[k - 1] : undefined) ?? o.what;

/**
 * Token functions whose effect the card reads in full with the token template (an ERC-20 or
 * ERC-721 approval or transfer): with that reading, the function's source has nothing for a
 * line to add that the card and the run's balance changes do not already say.
 */
const STANDARD_FNS = new Set([
	'approve(address,uint256)',
	'increaseAllowance(address,uint256)',
	'decreaseAllowance(address,uint256)',
	'transfer(address,uint256)',
	'transferFrom(address,address,uint256)',
	'safeTransferFrom(address,address,uint256)',
	'safeTransferFrom(address,address,uint256,bytes)',
	'setApprovalForAll(address,bool)'
]);
/** The card's readings of those functions (the template's, or a list's). */
const TOKEN_READINGS = new Set([
	'SendAsset',
	'AllowUpTo',
	'AllowUnlimited',
	'AllowAll',
	'AllowOnce',
	'AllowMany',
	'AllowManyUnlimited',
	'Revoke'
]);

/** A contract the request calls, as the report has it. */
export interface CalledContract {
	address: string;
	/** The name its card gives (the implementation's behind a proxy), or ''. */
	name: string;
	/** Its call in a batch (1-based), or null. */
	call: number | null;
	signature: string;
	/** A channel has its verified source (or its implementation's): it can be read. */
	source: boolean;
	/** No channel has it: there is no code to check a line against. */
	noSource: boolean;
	/** The card reads it with the token template (an approval or transfer it says in full). */
	standard: boolean;
}

const kindOf = (x: unknown) => (isObj(x) ? String(x.kind ?? '') : String(x ?? ''));
const READABLE = new Set(['ChannelSays', 'Reproduced']);

/** The contracts the request calls (each with its call in a batch), in the report's order. */
export function calledContractsOf(view: unknown, o: OverviewView | null): CalledContract[] {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const report = isObj(r?.value) ? (r.value as Obj) : null;
	const contracts = report && Array.isArray(report.contracts) ? (report.contracts as Obj[]) : [];
	return contracts.flatMap((c) => {
		if (!isObj(c) || !isObj(c.call) || !isObj(c.card)) return [];
		const card = c.card as Obj;
		const address = String(card.address ?? '');
		const signature = String((c.call as Obj).signature ?? '');
		if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return [];
		const title = String(c.title ?? '');
		const n =
			typeof c.batch_call === 'number'
				? c.batch_call
				: Number(/(?:^Call |› call )(\d+)\b/.exec(title)?.[1] ?? NaN);
		const call = Number.isFinite(n) && (o?.calls?.length ?? 0) > 0 ? n : null;
		const proxy = isObj(card.proxy) ? (card.proxy as Obj) : null;
		const own = kindOf(card.source);
		const impl = proxy ? kindOf(proxy.implementation_source) : '';
		const source = READABLE.has(own) || READABLE.has(impl);
		const name =
			(proxy && isObj(proxy.implementation_name)
				? String(proxy.implementation_name.name ?? '')
				: '') || (isObj(card.name) ? String(card.name.name ?? '') : '');
		const answer = o ? answerFor(o, call) : null;
		return [
			{
				address,
				name,
				call,
				signature,
				source,
				noSource: !source && (own === 'NotFound' || impl === 'NotFound'),
				standard: STANDARD_FNS.has(signature) && TOKEN_READINGS.has(answer?.id ?? '')
			}
		];
	});
}

/**
 * The calls whose source a channel has and whose effect the card does not read in full with a
 * token template: what each function does, per its source, may be asked (T1), whatever the
 * card's reading; the verifier's "adds" rule still drops whatever the card already says.
 */
export const readableCallsOf = (view: unknown, o: OverviewView | null): CalledContract[] =>
	calledContractsOf(view, o).filter((c) => c.source && !c.standard && !!c.signature);

/** Why the model is not asked for supplement lines, or null when it is. */
export function skipOf(
	view: unknown,
	items: EvidenceItem[],
	o: OverviewView | null,
	gist: GistPoint[] = []
): string | null {
	if (!o?.what) return null;
	const what = o.what.id;
	const now = o.now?.id ?? '';
	const answers = answersOf(o).map((a) => a.line.id);
	// `complete` says the overview cites every notable finding. It does not say what a call
	// the core has no reading for does, or why a run fails, or what a function with readable
	// source does beyond the card's reading: only the called code says that.
	const opaque =
		answers.some((id) => OPAQUE.has(id) || POWER.has(id)) ||
		FAILS.has(now) ||
		POWER.has(what) ||
		readableCallsOf(view, o).length > 0;
	if (o.complete && !opaque) {
		// Said in full; and with no contract called or on the other side, no code to read at all.
		const code =
			calledContractsOf(view, o).length > 0 || partiesOf(view).some((p) => p.is_contract === true);
		return code || what !== 'SendAsset' ? 'the core marks the overview complete' : PLAIN_SEND;
	}
	const signIn = what === 'SignIn' && now === 'OffChainSignature';
	// A sign-in is its message: there is no called code for any line to read.
	if (signIn && !o.later) return SIGN_IN_NO_CODE;
	const plain = what === 'SendAsset' && now === 'RunSucceeds';
	/** The overview says it in full: no point, notable row, request-specific unknown or risk. */
	const saidInFull = () => {
		const pointed = [o.what!.point, o.now?.point].filter((p) => p && !PLAIN_POINTS.has(p.id));
		if (o.later || pointed.length) return false;
		if (o.rows.some((r) => r.notable)) return false;
		if (o.rows.some((r) => r.layer === 'unknown' && !r.generic && !UNIVERSAL.has(r.label)))
			return false;
		// A token's own proxy-ness and the like are never the point (prompt.ts fillerOf).
		const filler = new Set(fillerOf(items, gist));
		return !items.some((i) => i.group === 'risk' && !isGeneric(i) && !filler.has(i.id));
	};
	if (!plain || !saidInFull()) return null;
	// A contract on the other side (or called): its code decides what the send does.
	if (partiesOf(view).some((p) => p.is_contract === true)) return null;
	if (calledContractsOf(view, o).length) return null;
	return PLAIN_SEND;
}

/** A sign-in the overview says in full (recordings made before sign-ins were said as "no code"). */
export const SIGN_IN_SAID = 'a sign-in the overview says in full';
/** A sign-in: nothing for a line to read (its message is the request). */
export const SIGN_IN_NO_CODE = 'no topic: a sign-in has no contract code to read';
/** A plain send that succeeds to an account without code, said in full. */
export const PLAIN_SEND = 'no code: a plain send to an account without code, said in full';
/** The request calls no contract and names none whose code would decide anything. */
export const NO_CODE = 'no code: the request calls no contract whose code a line could read';
/** Every call is read in full by the card (a token approval or transfer, with the run). */
export const SAID_STANDARD =
	'said: the card reads every call in full (a token approval or transfer, and the run)';
/** The called contract's source is not available: nothing checkable to read. */
export const noSourceWhy = (name: string) =>
	`no source: the source code of ${name} is not available from any channel asked`;

/**
 * What a skip says, typed: `said` (the card says everything there is), `no_code` (no contract
 * code to read: a plain send, a sign-in), `no_source` (the called contract's source is not
 * available: nothing checkable to read), `no_topic` (a recording's older reason: worded as
 * `said`). Read from the reason's words, so a recording made before the kind was sent reads too.
 */
export type SkipKind = 'said' | 'no_code' | 'no_source' | 'no_topic';
export const skipKindOf = (why: string): SkipKind =>
	why === SIGN_IN_NO_CODE || /^no code\b/.test(why)
		? 'no_code'
		: /^no source\b/.test(why)
			? 'no_source'
			: /^no topic\b/.test(why)
				? 'no_topic'
				: 'said';

/**
 * The overview answers a topic may be about (`server/ai/topics.ts` uses these very sets): T1 a
 * call the core has no reading for, T2 a run that fails, T3 control or a grant handed over.
 */
export const TOPIC_OPAQUE: ReadonlySet<string> = OPAQUE;
export const TOPIC_FAILS: ReadonlySet<string> = FAILS;
export const TOPIC_POWER: ReadonlySet<string> = new Set([
	'HandControl',
	'NameDelegate',
	'DelegateAccount',
	'RunCodeAs',
	'AllowUnlimited',
	'AllowUpTo',
	'AllowAll',
	'AllowOnce',
	'AllowMany',
	'AllowManyUnlimited'
]);

/**
 * T4's `what`: typed data the core has no model for (`SignForContract`; before the core's round
 * 22 `SignMessage` / `Unclear`), or one only a descriptor describes (`DescribedMessage`: its
 * publisher's claim, the source the independent reading). Never one the core models
 * (`AuthorizeTransfer`, `CancelAuthorization`, `ApproveSafeMessage`, a permit, an order).
 */
export const T4_WHAT: ReadonlySet<string> = new Set([
	'SignForContract',
	'DescribedMessage',
	'SignMessage',
	'Unclear'
]);

/**
 * T4's precondition from the report: typed data with a `T4_WHAT` answer and a verifying
 * contract whose source a channel says it has.
 */
export function typedDataForT4(view: unknown, o: OverviewView): boolean {
	if (!T4_WHAT.has(o.what?.id ?? '')) return false;
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const report = isObj(r?.value) ? (r.value as Obj) : null;
	if (!report || !/^eth_signTypedData/.test(String(report.method ?? ''))) return false;
	const contracts = Array.isArray(report.contracts) ? (report.contracts as Obj[]) : [];
	return contracts.some((c) => {
		if (!isObj(c) || !/^Verifying contract/.test(String(c.title ?? '')) || !isObj(c.card))
			return false;
		const card = c.card as Obj;
		const kindOf = (x: unknown) => (isObj(x) ? String(x.kind ?? '') : String(x ?? ''));
		const proxy = isObj(card.proxy) ? (card.proxy as Obj) : null;
		return [card.source, proxy?.implementation_source].some((s) =>
			['ChannelSays', 'Reproduced'].includes(kindOf(s))
		);
	});
}

/**
 * Whether any topic could apply to this overview, whatever the called code's source says: a call
 * the core has no reading for whose contract may have source (T1), a failing run with any source
 * to find the raising site in (T2), power handed over (T3: its party's source is looked up), typed
 * data a contract with source accepts (T4), or any call whose source can be read (T1, widened).
 */
export const mayHaveTopic = (o: OverviewView, view?: unknown): boolean => {
	const called = view === undefined ? null : calledContractsOf(view, o);
	/** A call's contract may have source (unknown: not in the report, so not ruled out). */
	const mayRead = (k: number | null) => {
		const mine = called?.filter((c) => c.call === k || k === null || c.call === null) ?? [];
		return !called || !mine.length || mine.some((c) => !c.noSource);
	};
	return (
		answersOf(o).some(({ call, line }) => TOPIC_OPAQUE.has(line.id) && mayRead(call)) ||
		(TOPIC_FAILS.has(o.now?.id ?? '') &&
			(!called || !called.length || called.some((c) => !c.noSource))) ||
		TOPIC_POWER.has(o.what?.id ?? '') ||
		answersOf(o).some(({ line }) => TOPIC_POWER.has(line.id)) ||
		(view !== undefined && (typedDataForT4(view, o) || readableCallsOf(view, o).length > 0))
	);
};

/** The skip's words when no topic applies (recordings; now said by its kind, `whyNot`). */
export const NO_TOPIC =
	'no topic: none of the kinds the AI explains (a call the core has no reading for, a failing run, power handed to code, typed data a contract accepts)';

/**
 * Why no supplement line can be asked, when no topic applies: the called contract's source is
 * not available (naming it), there is no contract code to read at all, or the card says it all.
 */
export function whyNot(
	view: unknown,
	o: OverviewView
): { why: string; contract?: { address: string; name: string } } {
	const called = calledContractsOf(view, o);
	const missing = called.find((c) => c.noSource && !c.standard);
	if (missing) {
		return {
			why: noSourceWhy(missing.name || missing.address),
			contract: { address: missing.address, name: missing.name }
		};
	}
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const report = isObj(r?.value) ? (r.value as Obj) : null;
	const contracts = report && Array.isArray(report.contracts) ? report.contracts.length : 0;
	if (!called.length && !contracts && !partiesOf(view).some((p) => p.is_contract === true))
		return { why: NO_CODE };
	return { why: called.length ? SAID_STANDARD : 'the card says everything there is' };
}

/** What a certain skip is: the reason the usage records, the kind the screen words. */
export interface CertainSkip {
	why: string;
	reason: Extract<ExplainReason, 'deterministic_skip' | 'no_topic'>;
	kind: SkipKind;
	/** `no_source`: the contract whose source is not available. */
	contract?: { address: string; name: string };
}

/**
 * Why no supplement line will be asked, decided from the report alone: the deterministic skip,
 * or no topic that could apply. The server answers exactly this for this report before
 * fetching anything (no supplement model call); the browser knows it before asking. Null: it
 * depends on the called code's source, or on the model.
 */
export function certainSkipOf(view: Parameters<typeof evidenceOf>[0]): CertainSkip | null {
	try {
		if (!isClassified(view)) return null;
		const items = evidenceOf(view);
		const o = overviewOf(view);
		const skip = skipOf(view, items, o, gistOf(view, items).points);
		const of = (why: string, contract?: CertainSkip['contract']): CertainSkip => {
			const kind = skipKindOf(why);
			return {
				why,
				reason: kind === 'said' ? 'deterministic_skip' : 'no_topic',
				kind,
				...(contract && { contract })
			};
		};
		if (skip) return of(skip);
		if (o?.what && !mayHaveTopic(o, view)) {
			const not = whyNot(view, o);
			return of(not.why, not.contract);
		}
		return null;
	} catch {
		// A shape it cannot read: not certain, the server decides.
		return null;
	}
}

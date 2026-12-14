/**
 * What an explanation may say, derived from the evidence, not left to the writer: a fixed,
 * ordered set of topics, each filled with at most one line or left out ("not supported by
 * the source"). Anything else is the card's job.
 *
 * - T1: a call the core has no reading for (CallFunction, CallUnknown, CallAs) whose source
 *   was read: what the function does with the user's assets or control, per the source.
 * - T2: a run that reverts (Reverts, Refused) whose raising site was found in the sliced
 *   source: which condition there raises the error, and (only for this request's own data, such
 *   as an amount already claimed) what that implies about this request.
 * - T3: control handed over, or a grant, to a contract whose source was read (the party the
 *   card's `later` answer names, fetched for it): what its code lets its holder do with the
 *   signer's assets (who can call the function that moves them), only where the source says.
 * - T4: typed data the core has no model for, whose verifying contract's source was read and
 *   names the signed struct's typehash: who can submit the signature and what the contract
 *   then does with the signer's assets; any recipient or amount is exactly the message's.
 */
import { literal } from '#lib/explain/regex.ts';
import {
	answersOf,
	readableCallsOf,
	T4_WHAT,
	TOPIC_FAILS,
	TOPIC_OPAQUE,
	TOPIC_POWER
} from '#lib/explain/skip.ts';
import type { EvidenceItem } from '#lib/explain/types.ts';
import type { OverviewPoint, OverviewView } from '#lib/explain/evidence.ts';
import type { SourceContext } from './source/context.ts';

export type TopicId = 'T1' | 'T2' | 'T3' | 'T4';

export interface Topic {
	id: TopicId;
	/**
	 * In a batch of calls: the call (1-based) the line is about; its line is shown as "Call k: …"
	 * ("调用 k：…"), the prefix set by code, never by the writer.
	 */
	call?: number;
	/** T1 for a call the card already reads (a known action, a descriptor, a template): widened. */
	known?: boolean;
	/** T1: the card's reading of the call (its answer's id: "Swap", "CallFunction"…). */
	reads?: string;
	/** What the line must say, for the writer. */
	ask: string;
	/** The items it should rest on (the called function, the revert site, the run's outcome). */
	cites: string[];
	/** T2: the contract's own revert text, which the line quotes verbatim. */
	quote?: string;
	/** T1: the run's balance changes on the card (`overview.changes`): the line must agree. */
	changes?: {
		symbol: string;
		amount: string;
		sign: string;
		signer: boolean;
		address: string;
		native: boolean;
	}[];
	/** T2: the run attempted no transfer and changes nothing: the line ends saying so (`ending`). */
	ending?: string;
	/** T1: symbols the card shows that the user may not recognise (a debt token): named as shown. */
	unfamiliar?: string[];
	/** The call's argument names that read as code (`onBehalfOf`): a reference only, in backticks. */
	args?: string[];
	/** T4: the signed message's addresses and amounts (the request's own): a line names no other. */
	message?: { addresses: string[]; amounts: string[] };
	/**
	 * T3 for code that will run as an account: whose assets move (never the code's own), and
	 * whether a stored owner it checks is that account's storage (not determined here).
	 */
	runsAs?: { account: 'the Safe' | 'your account'; ownerFromStorage: boolean };
}

/** The card's balance changes (`overview.changes`), as symbol, amount, sign. */
const changesOf = (view: unknown): NonNullable<Topic['changes']> => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const o =
		isObj(r?.value) && isObj((r.value as Obj).overview) ? ((r.value as Obj).overview as Obj) : null;
	const list = o && Array.isArray(o.changes) ? (o.changes as Obj[]) : [];
	return list.flatMap((c) => {
		const asset = isObj(c.asset) ? c.asset : {};
		const symbol = String((asset as Obj).symbol ?? '');
		const amount = isObj(c.amount) ? String((c.amount as Obj).text ?? '') : '';
		const sign = isObj(c.sign) ? String((c.sign as Obj).kind ?? '') : String(c.sign ?? '');
		return symbol
			? [
					{
						symbol,
						amount,
						sign,
						signer: c.is_signer === true,
						address: String((asset as Obj).address ?? '').toLowerCase(),
						native: (asset as Obj).native === true
					}
				]
			: [];
	});
};

/** The report's value (`Classified`), or null. */
const resultValue = (view: unknown): Obj | null => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	return isObj(r) && isObj(r.value) ? (r.value as Obj) : null;
};
/** The report's simulation, or null. */
const simulationOf = (view: unknown): Obj | null => {
	const s = resultValue(view)?.simulation;
	return isObj(s) ? s : null;
};

/**
 * The call's arguments as the card decodes them (the Args slot of `overview.what`, or of call
 * `k`'s own answer in a batch): name, value.
 */
const argsOf = (view: unknown, k: number | null = null): { name: string; value: string }[] => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const o =
		isObj(r?.value) && isObj((r.value as Obj).overview) ? ((r.value as Obj).overview as Obj) : null;
	const calls = o && Array.isArray(o.calls) ? (o.calls as Obj[]) : [];
	const line = k !== null && isObj(calls[k - 1]) ? calls[k - 1] : o?.what;
	const what = isObj(line) ? (line as Obj) : null;
	const slots = what && Array.isArray(what.slots) ? (what.slots as Obj[]) : [];
	return slots.flatMap((sl) =>
		sl.kind === 'Args' && Array.isArray(sl.args)
			? (sl.args as Obj[]).map((a) => ({
					name: String(a.name ?? ''),
					value: String(a.value ?? '').toLowerCase()
				}))
			: []
	);
};

/** The called function's parameter names, from its declaration in the source item. */
const paramsOf = (text: string, fn: string): string[] => {
	const code = text.replace(/^\s*\d+\|/gm, '');
	const decl = new RegExp(`function\\s+${literal(fn)}\\s*\\(([^)]*)\\)`).exec(code)?.[1] ?? '';
	return decl
		.split(',')
		.map((p) => /([A-Za-z_]\w*)\s*$/.exec(p.trim())?.[1] ?? '')
		.filter(Boolean);
};

/** An argument name that reads as code, not as a word: camelCase, an underscore, a digit. */
const CODEY = /[a-z][A-Z]|_|\d/;

/**
 * A change to the signer's balance in an asset the request does not name (not an argument,
 * not the called contract's own token, not the native coin): a token the protocol mints to
 * or burns from the user (a debt token, a receipt), which the user may not recognise.
 */
const unfamiliarOf = (
	changes: NonNullable<Topic['changes']>,
	args: { value: string }[],
	targets: string[]
) =>
	changes.filter(
		(c) =>
			c.signer &&
			!c.native &&
			c.address &&
			!targets.includes(c.address) &&
			!args.some((a) => a.value === c.address)
	);

// The very sets the deterministic skip uses (`certainSkipOf`): no topic outside them.
const OPAQUE = TOPIC_OPAQUE;
const FAILS = TOPIC_FAILS;
const POWER = TOPIC_POWER;

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

/**
 * The parties the card's answers name (spender, controller, delegate, target), lower case; in a
 * batch, also each call's own answer (call `k`'s alone when given).
 */
const partiesOf = (view: unknown, k: number | null = null): string[] => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const o =
		isObj(r?.value) && isObj((r.value as Obj).overview) ? ((r.value as Obj).overview as Obj) : null;
	if (!o) return [];
	const calls = Array.isArray(o.calls) ? (o.calls as unknown[]) : [];
	return (k !== null ? [calls[k - 1]] : [o.what, o.later, ...calls])
		.filter(isObj)
		.flatMap((l) => (Array.isArray(l.slots) ? (l.slots as Obj[]) : []))
		.flatMap((s) =>
			s.kind === 'Party' && isObj(s.party)
				? [String((s.party as Obj).address ?? '').toLowerCase()]
				: []
		)
		.filter(Boolean);
};

/** At most this many topics: the ceiling of lines (validate.ts `MAX_LINES`), per request. */
const MAX_TOPICS = 3;

/** A topic's key: its id, and in a batch its call ("T1.2"): what the writer's line names. */
export const topicKey = (t: Pick<Topic, 'id' | 'call'>): string =>
	t.call ? `${t.id}.${t.call}` : t.id;
/** The topic id of a key ("T1.2" → "T1"). */
export const topicIdOf = (key: string | undefined): string => (key ?? '').replace(/\.\d+$/, '');
/** The call of a key ("T1.2" → 2), or null. */
export const topicCallOf = (key: string | undefined): number | null => {
	const m = /\.(\d+)$/.exec(key ?? '');
	return m ? Number(m[1]) : null;
};

/** The topics this request has, in order. None: there is nothing for a line to say. */
export function topicsOf(
	view: unknown,
	o: OverviewView | null,
	source: SourceContext | null,
	items: EvidenceItem[]
): Topic[] {
	if (!o?.what || !source) return [];
	const out: Topic[] = [];
	const batch = (o.calls?.length ?? 0) > 0;
	/** The code the call runs: the called contract's, or the extension its fallback hands it to. */
	const runs = (sec: SourceContext['sections'][number]) =>
		(sec.role ?? 'called') === 'called' || sec.role === 'extension';
	const read = source.sections.filter((s) => s.slice && s.pieces.length);
	/** The code call `k` runs (any call outside a batch); a section of no call is anyone's. */
	const ranBy = (sec: SourceContext['sections'][number], k: number | null) =>
		k === null || !sec.calls || sec.calls.includes(k);
	/** The argument names that read as code, for call `k` and the function its section reads. */
	const codeyOf = (k: number | null, sec: SourceContext['sections'][number] | undefined) => {
		const fnName = /^(\w+)\(/.exec(sec?.signature ?? '')?.[1] ?? '';
		const params = (sec?.pieces ?? [])
			.filter((p) => p.rank === 0)
			.flatMap((p) => paramsOf(items.find((i) => i.id === p.id)?.text ?? '', fnName));
		return [
			...new Set([...argsOf(view, k).map((a) => a.name), ...params].filter((n) => CODEY.test(n)))
		];
	};
	const argRuleOf = (codey: string[]) =>
		codey.length
			? `; never explain with an argument name (${codey.join(', ')}): say whose account or what it is in words, the name only after it in backticks as a reference (as in "the minimum you set (\`minReturn\`)")`
			: '';
	const read0 = source.sections.find((sec) => runs(sec) && sec.slice?.called);
	const codey = codeyOf(batch ? null : null, read0);
	const argRule = argRuleOf(codey);
	/** Calls whose source says more than the card's token reading (T1 widened). */
	const readable = readableCallsOf(view, o);
	const changes = changesOf(view);
	/** "call 2 (approve on USDC)": the batch's words for call `k`. */
	const callWords = (k: number, line: OverviewPoint) =>
		`call ${k} of the batch (the card reads it as ${line.id})`;
	let called: SourceContext['sections'][number] | undefined;
	for (const { call, line } of answersOf(o)) {
		const k = batch ? call : null;
		const sec = read.find((s) => runs(s) && s.slice?.called && ranBy(s, k));
		if (!sec) continue;
		called ??= sec;
		const opaque = OPAQUE.has(line.id);
		const front = (sec.via ?? sec.address).toLowerCase();
		const known =
			!opaque &&
			readable.some(
				(c) =>
					(k === null || c.call === k) &&
					[front, sec.address.toLowerCase()].includes(c.address.toLowerCase())
			);
		if (!opaque && !known) continue;
		const args = argsOf(view, k);
		const codeyK = batch ? codeyOf(k, sec) : codeyOf(null, sec);
		// A descriptor's title is its publisher's claim: the source is the independent reading.
		const described =
			line.id === 'DescribedCall'
				? "; the card already shows the ERC-7730 descriptor's title for this call (its publisher's claim): say what the source shows beyond that title (what is minted to, taken from or recorded for the user's account, and who can move it later), never the title again"
				: '';
		// The card already reads it (a known action, a token template): only what the source adds.
		const beyond = known
			? `; the card already reads this call as ${line.id} and says what it does: say only what its source shows that the card does not (a condition it checks, where the assets go, what else it records or allows); if the source shows nothing beyond the card, leave this topic empty`
			: '';
		const inBatch = k
			? `; this is ${callWords(k, line)}: the line is about this call alone, its own arguments (never another call's)`
			: '';
		// Reached through the fallback: say so by citing where the fallback hands the call.
		const handed = items
			.filter(
				(i) =>
					i.group === 'source' &&
					i.label === 'Where the fallback hands the call' &&
					i.section.includes(sec.via ?? sec.address)
			)
			.map((i) => i.id);
		const fn = sec.pieces.filter((p) => p.rank <= 1).map((p) => p.id);
		const unfamiliar = unfamiliarOf(changes, args, [sec.address.toLowerCase(), ...partiesOf(view)]);
		// A descriptor-titled call whose run mints the user a token the card shows (a debt token):
		// the title says the action and the card's flow the token, which the sentence says from
		// the facts; a line from the source could only say them again. Asked anyway (Aave's
		// borrow, round 8), it failed review every time: not attempted (one sentence is right).
		if (line.id === 'DescribedCall' && unfamiliar.length) continue;
		const tied = unfamiliar.length
			? `; the card also shows ${unfamiliar.map((c) => `${c.sign === 'Out' ? '-' : '+'}${c.amount} ${c.symbol}`).join(', ')}, which the user may not recognise: only where the source shows the protocol minting it to (or burning it from) the user's account, name it as the card does and say what it stands for as far as the source says ("…and the debt is recorded as the ${unfamiliar[0].symbol} minted to your account"; "which tracks what you owe" only where the source says what the token tracks); where the source does not show the mint or burn, leave it out`
			: '';
		// The run's movements are the plain paragraph's to say (it connects them to the calls);
		// a line here says what the code does, citing the code.
		const moved: string[] = [];
		const argItems = batch
			? items
					.filter((i) => i.group === 'request' && new RegExp(`^Call ${k}$`).test(i.label))
					.map((i) => i.id)
			: [];
		out.push({
			id: 'T1',
			...(k && { call: k }),
			...(known && { known: true }),
			reads: line.id,
			ask: `what ${sec.signature} does with the user's assets or control (whom it pays and from where, what it grants or extends), per its source, with the values of the call's arguments (whose account, which amount); state an amount and its token only where an item gives both the token and its decimals (the chain's native coin is not the payment token unless the source says so; never guess decimals), else leave amounts out; never name internal functions or modifiers${inBatch}${described}${beyond}${tied}${argRuleOf(codeyK)}`,
			cites: [
				...fn,
				...handed,
				...items.filter((i) => i.group === 'source' && i.label === 'Who calls it').map((i) => i.id),
				...argItems,
				...moved,
				// The balance change the card shows for each token the user may not recognise.
				...items
					.filter(
						(i) =>
							/^Balance change: /.test(i.label) &&
							unfamiliar.some((c) => i.label.toLowerCase().includes(c.address)) &&
							!moved.includes(i.id)
					)
					.map((i) => i.id)
			],
			changes,
			...(unfamiliar.length && { unfamiliar: unfamiliar.map((c) => c.symbol) }),
			...(codeyK.length && { args: codeyK })
		});
		if (!batch) break;
	}
	const now = o.now?.id ?? '';
	// In a batch, the call that fails (the core's CallIndex count on `now`), whose code raises it.
	const failing = batch ? failingCallOf(o) : null;
	const reverting =
		read.find(
			(s) =>
				s.slice?.revertError &&
				s.slice.revertError.sites > 0 &&
				failing !== null &&
				!!s.calls?.includes(failing)
		) ?? read.find((s) => s.slice?.revertError && s.slice.revertError.sites > 0);
	if (FAILS.has(now) && reverting) {
		const e = reverting.slice!.revertError!;
		// A string reason is the contract's own text: quoted verbatim.
		const quoted = e.selector === '0x08c379a0' ? `"${e.name}"` : e.name;
		const sites = reverting.pieces.filter((p) => p.what.includes('reverts with')).map((p) => p.id);
		const decoded = items.find(
			(i) => i.group === 'source' && i.label === 'The revert, decoded'
		)?.id;
		const outcome = items.find((i) => i.section === 'Simulation' && i.label === 'Outcome')?.id;
		// Nothing attempted, nothing changed: the line says nothing is moved (only the fee is
		// paid when it is sent), not leaving it to the reader.
		const sim = simulationOf(view);
		const still =
			!!sim &&
			Array.isArray(sim.attempted) &&
			sim.attempted.length === 0 &&
			!changesOf(view).length;
		const sent = isObj(resultValue(view)) && resultValue(view)!.method === 'eth_sendTransaction';
		const ending = still
			? sent
				? 'so nothing is moved apart from the network fee'
				: 'so nothing is moved'
			: undefined;
		const still_cites = still
			? items
					.filter(
						(i) =>
							i.section === 'Simulation' &&
							(i.label === 'Balances' || (sent && /^Gas used/.test(i.label)))
					)
					.map((i) => i.id)
			: [];
		out.push({
			id: 'T2',
			...(failing && { call: failing }),
			ask: `${failing ? `call ${failing} of the batch fails (the run stops there and none of the calls take effect): ` : ''}which condition in the source raises ${quoted}, as the source states it (the check or the call that fails, and whose assets it concerns), never the message in other words${e.selector === '0x08c379a0' ? " (quote it exactly, in double quotes: it is the contract's own text)" : ''} (the site: ${reverting.pieces
				.filter((p) => sites.includes(p.id))
				.map((p) => `${p.id} ${p.range}`)
				.join(
					'; '
				)}); add what it implies about this request only where the condition is about this request's own data (a nonce already used ⇒ "this request was probably sent before"; an amount already claimed for this account ⇒ "this was probably claimed before"), as a likelihood; for any other condition, imply nothing${argRule}`,
			cites: [
				...sites,
				...(decoded ? [decoded] : []),
				...(outcome ? [outcome] : []),
				...still_cites
			],
			...(ending && { ending }),
			...(e.selector === '0x08c379a0' && { quote: e.name }),
			...(codey.length && { args: codey })
		});
	}
	// In a batch, the first call that hands power over (its own answer names the party).
	const powerCall = batch
		? (answersOf(o).find(({ line }) => POWER.has(line.id))?.call ?? null)
		: null;
	const parties = new Set(partiesOf(view, powerCall));
	const theirs =
		read.find((s) => s.role === 'party' && s.slice?.called) ??
		read.find(
			(s) =>
				runs(s) &&
				s.slice?.called &&
				(parties.has(s.address.toLowerCase()) || parties.has((s.via ?? '').toLowerCase())) &&
				(s !== called || batch)
		);
	if ((POWER.has(o.what.id) || powerCall !== null) && theirs) {
		// The call the line is labelled with ("调用 k："): the one whose function the reading is
		// about (the party's function called in the batch), not the call that granted the power.
		const aboutCall =
			batch && theirs.slice?.called && theirs.calls?.length ? theirs.calls[0] : powerCall;
		const who = theirs.name || theirs.address;
		const cites = theirs.pieces.filter((p) => p.rank <= 1).map((p) => p.id);
		if (theirs.role === 'party' && theirs.runsAs) {
			// Code that will run AS the account: the assets it moves are the account's, and any
			// owner it checks is read from the account's storage, not from the code's own.
			const account = theirs.runsAs.kind === 'Safe' ? 'the Safe' : 'your account';
			const accountS = theirs.runsAs.kind === 'Safe' ? "the Safe's" : 'your';
			const texts = items
				.filter((i) => theirs.pieces.some((p) => p.id === i.id))
				.map((i) => i.text);
			// The whole source's declarations decide (a modifier's variable is not always sliced).
			const ownerFromStorage = theirs.callers ? theirs.callers.stored : storedCallerChecks(texts);
			const fixedCaller = !ownerFromStorage && (theirs.callers?.checked ?? callerChecks(texts));
			out.push({
				id: 'T3',
				...(aboutCall && { call: aboutCall }),
				ask: `the code at ${theirs.via ?? theirs.address}${theirs.name ? ` (${who})` : ''} will run AS ${account} (its code replaced or delegated to): which of its functions move ${accountS} assets — never the code's own: what it moves is ${accountS} — and who may call them (anyone, a role the source names), with the condition it checks, only where its source states it${ownerFromStorage ? `; a check against a stored owner reads ${accountS} own storage at that slot, so say that owner is whatever ${accountS} storage holds there, not determined here` : fixedCaller ? '; the caller it checks is fixed in the code (a constant or immutable), the same whichever account runs it: say "one address fixed in the code", never "its owner"' : ''}; the card already says that it will run as the account: the line is what its functions do (begin with "The source shows", cite the S-items whose lines show it, never only the card's items); never a verdict on whether it is malicious`,
				cites: [
					...cites,
					...items
						.filter(
							(i) =>
								i.section === items.find((x) => x.id === theirs.pieces[0]?.id)?.section &&
								['Runs as the account', 'The caller it checks, declared'].includes(i.label)
						)
						.map((i) => i.id)
				],
				runsAs: { account, ownerFromStorage }
			});
		} else {
			out.push({
				id: 'T3',
				...(aboutCall && { call: aboutCall }),
				ask: `${powerCall ? `call ${powerCall} of the batch grants or hands this over: ` : ''}what the code at ${theirs.via ?? theirs.address}${theirs.name ? ` (${who})` : ''} lets its holder do with the signer's assets once this request is done: which of its functions moves them (or runs calls as the account), who may call that function (anyone, only its owner, a role the source names), and from whose account it takes them (the caller's own, \`msg.sender\`, or an account passed in), with the condition it checks, only where its source states it; never a verdict on whether it is malicious`,
				cites
			});
		}
	}
	const verifier = read.find((s) => s.role === 'verifying' && s.slice?.called);
	const found = items.find((i) => i.group === 'source' && i.label === 'The signed struct, found');
	if (verifier && found && T4_WHAT.has(o.what.id)) {
		const fields = items.filter((i) => /^Typed data/.test(i.section) && i.group === 'readable');
		const hay = fields.map((i) => `${i.label} ${i.text}`).join('\n');
		out.push({
			id: 'T4',
			ask: `who can submit this signature to ${verifier.via ?? verifier.address} and what that contract then does with the signer's assets (whom it pays or allows, how much, from which account, until when), per its source: the functions using the signed struct (${found.text.split(' is the typehash')[0]}), with the message's own values; a recipient or an amount only exactly as the message gives it; if the card says signing moves nothing but the source shows the contract moves assets when the signature is submitted, say what the source shows: the check flags the difference`,
			cites: [
				found.id,
				...verifier.pieces.filter((p) => p.rank <= 1).map((p) => p.id),
				...fields.map((i) => i.id)
			],
			message: {
				addresses: [
					...new Set((hay.match(/0x[0-9a-fA-F]{40}/g) ?? []).map((a) => a.toLowerCase()))
				],
				amounts: [...new Set(hay.match(/\d[\d,]*(?:\.\d+)?/g) ?? [])].map((a) =>
					a.replace(/,/g, '')
				)
			}
		});
	}
	return capped(out);
}

/**
 * Only topics whose line can tell the reader something the card and the first sentence do not
 * (round 10: a reading costs a source call and a verification; a line that only restates is
 * dropped afterwards anyway, its cost spent for nothing):
 * - a failing call: why it fails (T2) is the point; what it would have done (T1 of the same
 *   call) only restates the attempted action ("it swaps the amount you set and pays the
 *   receiver", okx);
 * - a swap the card reads in full (its give, its get, its minimum): its source adds only the
 *   routine guards every router has (a deadline, a lock), not worth a sentence (uniswap).
 */
export function worthReading(topics: Topic[]): Topic[] {
	const failing = new Set(topics.filter((t) => t.id === 'T2').map((t) => t.call ?? 0));
	return topics.filter(
		(t) =>
			!(t.id === 'T1' && failing.has(t.call ?? 0)) &&
			!(t.id === 'T1' && t.known && t.reads === 'Swap')
	);
}

/**
 * At most `MAX_TOPICS`, the ones that matter most kept: why the run fails (T2), what a call the
 * card has no reading for does (T1), the power handed over (T3), typed data (T4), and only then
 * what a call the card already reads does per its source (T1 widened). Then in the order of the
 * calls, T1 before T2 before T3 within one.
 */
function capped(topics: Topic[]): Topic[] {
	if (topics.length <= MAX_TOPICS) return topics;
	const weight = (t: Topic) =>
		t.id === 'T2' ? 0 : t.id === 'T1' && !t.known ? 1 : t.id === 'T3' ? 2 : t.id === 'T4' ? 3 : 4;
	const kept = new Set(
		topics
			.map((t, i) => ({ t, i }))
			.sort((a, b) => weight(a.t) - weight(b.t) || a.i - b.i)
			.slice(0, MAX_TOPICS)
			.map(({ t }) => t)
	);
	return topics.filter((t) => kept.has(t));
}

/** A batch's failing call: the CallIndex count on the `now` answer (1-based), or null. */
function failingCallOf(o: OverviewView): number | null {
	const slot = o.now?.slots.find((sl) => sl.kind === 'Count' && sl.role === 'CallIndex');
	const n = Number(slot?.value);
	return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Whether the access checks in these source pieces compare the caller with a stored variable
 * (not a constant or an immutable fixed in the code): run as another account, that variable is
 * read from that account's storage. Unknown declarations count as stored.
 */
/** The caller compared in the access checks of these source pieces (`msg.sender == x`), by name. */
const callerNames = (texts: string[]): string[] => {
	const code = texts.join('\n').replace(/^\s*\d+\|/gm, '');
	return [
		...new Set(
			[
				...code.matchAll(/msg\.sender\s*==\s*([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*==\s*msg\.sender/g)
			].map((m) => m[1] ?? m[2])
		)
	];
};
/** Whether these source pieces check the caller at all. */
export const callerChecks = (texts: string[]): boolean => callerNames(texts).length > 0;

export function storedCallerChecks(texts: string[], declarations = ''): boolean {
	const code = texts.join('\n').replace(/^\s*\d+\|/gm, '');
	const declared = `${code}\n${declarations}`;
	const names = new Set(
		[...code.matchAll(/msg\.sender\s*==\s*([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*==\s*msg\.sender/g)].map(
			(m) => m[1] ?? m[2]
		)
	);
	if (!names.size) return false;
	return [...names].some((n) => {
		// Its declarations (a type before the name): fixed in the code only if one says so.
		const decls = declared.match(
			new RegExp(
				`^[^;\\n]*\\b(?:address|bytes32|u?int\\d*)\\b[^;\\n]*\\b${literal(n)}\\s*[;=][^\\n]*$`,
				'gm'
			)
		);
		return !decls?.some((d) => /\b(?:immutable|constant)\b/.test(d));
	});
}

/** How each topic's line is said, so the first draft passes the rules it must pass. */
const SAY: Record<TopicId, (fails: boolean) => string> = {
	T1: (fails) =>
		`begin with "The source shows"${fails ? '; the run fails, so say what it would do ("would pay…"), never that it does' : ''}; at most 22 words`,
	T2: () =>
		'name both grades: "The source raises … when …" and "in the simulation it reverts"; an implication only as allowed above, with "probably"; at most 22 words',
	T3: () => 'begin with "The source shows"; at most 22 words',
	T4: () =>
		'begin with "The source shows" and who can submit the signature ("anyone", "only the recipient"), then what "it" would do with the signer\'s assets ("it would move…": "it" is the contract; never "the contract", whose name is long), with "would" (nothing happens until it is submitted); at most 18 words'
};

/**
 * A topic line's word ceiling, where it is above the usual sentence's: a line that must carry
 * fixed words (whose assets move and who may call, or a fixed ending) gets room for them. The
 * writer is told this ceiling and review holds the line to it (agent.ts), the same number: a
 * Bybit reading of 27 words, told "at most 26" by one and "about 22" by the other, was rewritten
 * word for word three times and lost (round 8). Null: the usual sentence's ceiling.
 */
export const topicWords = (t: Pick<Topic, 'runsAs' | 'ending'>): number | null =>
	t.runsAs || t.ending ? 30 : null;

/** A topic's "say it so", with its fixed ending (and the words that ending needs). */
const sayOf = (t: Topic, fails: boolean) =>
	t.runsAs
		? `begin with "The source shows"; cite only the S-items given; say whose assets move ("${t.runsAs.account === 'the Safe' ? "the Safe's ETH and tokens" : 'your ETH and tokens'}"), never "its", "it holds" or the code's own${t.runsAs.ownerFromStorage ? `; an owner it checks is "whoever ${t.runsAs.account === 'the Safe' ? "the Safe's" : "your account's"} storage holds as owner (not determined here)"` : ''}; at most ${topicWords(t)} words`
		: t.ending
			? `${SAY[t.id](fails).replace('at most 22 words', `at most ${topicWords(t)} words`)}; end with ", ${t.ending}"`
			: SAY[t.id](fails);

/** The writer's instruction for the topics: exactly these, one line each, in order. */
export function topicBlock(topics: Topic[], fails = false, observer = false): string {
	// The reader is not the one who sent it (a mined transaction viewed by someone else).
	const third = observer
		? 'The reader is not the sender: say "the sender" (its account, its assets), never "you" or "your", wherever the asks below say "you", "your" or "the user".\n'
		: '';
	return `${third}Write exactly these topics, at most one line each, in this order, and nothing else (anything else is already on the card):
${topics.map((t) => `- ${topicKey(t)}: ${t.ask}. Cite: ${t.cites.join(', ')} (and only what supports it). Say it so: ${sayOf(t, fails)}.`).join('\n')}
For a topic the cited items do not support, answer it with empty text and no cites: {"topic": "${topicKey(topics[topics.length - 1] ?? { id: 'T2' })}", "text": "", "cites": []}. Never write a line on anything else.${topics.some((t) => t.call) ? ' A topic with a call number (T1.2) is about that call of the batch alone; never write "Call 2:" yourself: the screen puts it before the line.' : ''}
`;
}

export const TOPIC_SCHEMA = {
	type: 'object',
	properties: {
		lines: {
			type: 'array',
			items: {
				type: 'object',
				properties: {
					// "T1".."T4", and in a batch "T1.2" (call 2): the loop keeps only the topics asked.
					topic: { type: 'string' },
					text: { type: 'string' },
					cites: { type: 'array', items: { type: 'string' } }
				},
				required: ['topic', 'text', 'cites'],
				additionalProperties: false
			}
		}
	},
	required: ['lines'],
	additionalProperties: false
};

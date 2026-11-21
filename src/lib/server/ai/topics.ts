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
 * - T3: control handed over, or a grant, to a contract whose source was read: what its code
 *   can then do, only where the source states it.
 */
import { literal } from '#lib/explain/regex.ts';
import type { EvidenceItem } from '#lib/explain/types.ts';
import type { OverviewView } from '#lib/explain/evidence.ts';
import type { SourceContext } from './source/context.ts';

export type TopicId = 'T1' | 'T2' | 'T3';

export interface Topic {
	id: TopicId;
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

/** The call's arguments as the card decodes them (`overview.what`'s Args slot): name, value. */
const argsOf = (view: unknown): { name: string; value: string }[] => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const o =
		isObj(r?.value) && isObj((r.value as Obj).overview) ? ((r.value as Obj).overview as Obj) : null;
	const what = o && isObj(o.what) ? (o.what as Obj) : null;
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

const OPAQUE = new Set(['CallFunction', 'CallUnknown', 'CallAs', 'Unclear']);
const FAILS = new Set(['Reverts', 'Refused']);
const POWER = new Set([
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

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);

/** The parties the card's answers name (spender, controller, delegate, target), lower case. */
const partiesOf = (view: unknown): string[] => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	const o =
		isObj(r?.value) && isObj((r.value as Obj).overview) ? ((r.value as Obj).overview as Obj) : null;
	if (!o) return [];
	return [o.what, o.later]
		.filter(isObj)
		.flatMap((l) => (Array.isArray(l.slots) ? (l.slots as Obj[]) : []))
		.flatMap((s) =>
			s.kind === 'Party' && isObj(s.party)
				? [String((s.party as Obj).address ?? '').toLowerCase()]
				: []
		)
		.filter(Boolean);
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
	const args = argsOf(view);
	const read0 = source.sections.find((sec) => sec.slice?.called);
	const fnName = /^(\w+)\(/.exec(read0?.signature ?? '')?.[1] ?? '';
	const params = (read0?.pieces ?? [])
		.filter((p) => p.rank === 0)
		.flatMap((p) => paramsOf(items.find((i) => i.id === p.id)?.text ?? '', fnName));
	const codey = [...new Set([...args.map((a) => a.name), ...params].filter((n) => CODEY.test(n)))];
	const argRule = codey.length
		? `; never explain with an argument name (${codey.join(', ')}): say whose account or what it is in words, the name only after it in backticks as a reference (as in "the minimum you set (\`minReturn\`)")`
		: '';
	const read = source.sections.filter((s) => s.slice && s.pieces.length);
	const called = read.find((s) => s.slice?.called);
	if (OPAQUE.has(o.what.id) && called) {
		const fn = called.pieces.filter((p) => p.rank <= 1).map((p) => p.id);
		const changes = changesOf(view);
		const unfamiliar = unfamiliarOf(changes, args, [
			called.address.toLowerCase(),
			...partiesOf(view)
		]);
		const tied = unfamiliar.length
			? `; the card also shows ${unfamiliar.map((c) => `${c.sign === 'Out' ? '-' : '+'}${c.amount} ${c.symbol}`).join(', ')}, which the user may not recognise: only where the source shows the protocol minting it to (or burning it from) the user's account, name it as the card does and say what it stands for as far as the source says ("…and the debt is recorded as the ${unfamiliar[0].symbol} minted to your account"; "which tracks what you owe" only where the source says what the token tracks); where the source does not show the mint or burn, leave it out`
			: '';
		out.push({
			id: 'T1',
			ask: `what ${called.signature} does with the user's assets or control (whom it pays and from where, what it grants or extends), per its source, with the values of the call's arguments (whose account, which amount); state an amount and its token only where an item gives both the token and its decimals (the chain's native coin is not the payment token unless the source says so; never guess decimals), else leave amounts out; never name internal functions or modifiers${tied}${argRule}`,
			cites: [
				...fn,
				...items.filter((i) => i.group === 'source' && i.label === 'Who calls it').map((i) => i.id),
				// The balance change the card shows for each token the user may not recognise.
				...items
					.filter(
						(i) =>
							/^Balance change: /.test(i.label) &&
							unfamiliar.some((c) => i.label.toLowerCase().includes(c.address))
					)
					.map((i) => i.id)
			],
			changes,
			...(unfamiliar.length && { unfamiliar: unfamiliar.map((c) => c.symbol) }),
			...(codey.length && { args: codey })
		});
	}
	const now = o.now?.id ?? '';
	const reverting = read.find((s) => s.slice?.revertError && s.slice.revertError.sites > 0);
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
			ask: `which condition in the source raises ${quoted}, as the source states it (the check or the call that fails, and whose assets it concerns), never the message in other words${e.selector === '0x08c379a0' ? " (quote it exactly, in double quotes: it is the contract's own text)" : ''} (the site: ${reverting.pieces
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
	const parties = new Set(partiesOf(view));
	const theirs = read.find((s) => parties.has(s.address.toLowerCase()) && s !== called);
	if (POWER.has(o.what.id) && theirs) {
		out.push({
			id: 'T3',
			ask: `what the code of ${theirs.name || theirs.address} can then do with what this request gives it, only where its source states it`,
			cites: theirs.pieces.map((p) => p.id)
		});
	}
	return out;
}

/** How each topic's line is said, so the first draft passes the rules it must pass. */
const SAY: Record<TopicId, (fails: boolean) => string> = {
	T1: (fails) =>
		`begin with "The source shows"${fails ? '; the run fails, so say what it would do ("would pay…"), never that it does' : ''}; at most 22 words`,
	T2: () =>
		'name both grades: "The source raises … when …" and "in the simulation it reverts"; an implication only as allowed above, with "probably"; at most 22 words',
	T3: () => 'begin with "The source shows"; at most 22 words'
};

/** A topic's "say it so", with its fixed ending (and the words that ending needs). */
const sayOf = (t: Topic, fails: boolean) =>
	t.ending
		? `${SAY[t.id](fails).replace('at most 22 words', 'at most 30 words')}; end with ", ${t.ending}"`
		: SAY[t.id](fails);

/** The writer's instruction for the topics: exactly these, one line each, in order. */
export function topicBlock(topics: Topic[], fails = false): string {
	return `Write exactly these topics, at most one line each, in this order, and nothing else (anything else is already on the card):
${topics.map((t) => `- ${t.id}: ${t.ask}. Cite: ${t.cites.join(', ')} (and only what supports it). Say it so: ${sayOf(t, fails)}.`).join('\n')}
For a topic the cited items do not support, answer it with empty text and no cites: {"topic": "T2", "text": "", "cites": []}. Never write a line on anything else.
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
					topic: { type: 'string', enum: ['T1', 'T2', 'T3'] },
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

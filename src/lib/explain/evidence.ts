/**
 * Flattens everything a report states into numbered evidence items: the only
 * thing an explanation may cite. Deterministic (same report, same ids), and
 * lossless: every fact, finding and row becomes one item, nothing is merged or
 * dropped, and wording is the core's own.
 *
 * Accepts the core's view (generated class instances) and the same data as
 * plain JSON, possibly from an untrusted client, so every field is read
 * defensively: a missing list is empty, a value that is not a string is
 * stringified, and a basis it does not recognise counts as Inconclusive (the
 * weakest), never as anything stronger.
 */
import {
	ExplainError,
	type BasisKind,
	type EvidenceGroup,
	type EvidenceItem,
	type InspectView,
	type ReportJson
} from './types.ts';

/** Strongest → weakest. A statement is worth its weakest citation. */
export const WEAKNESS: BasisKind[] = [
	'Verified',
	'Rpc',
	'Claim',
	'Simulated',
	'Inference',
	'Inconclusive'
];

/** The weakest of `kinds` (Inconclusive for none: nothing is established). */
export function weakest(kinds: Iterable<BasisKind>): BasisKind {
	let worst = -1;
	for (const kind of kinds) worst = Math.max(worst, WEAKNESS.indexOf(kind));
	return worst < 0 ? 'Inconclusive' : WEAKNESS[worst];
}

type Obj = Record<string, unknown>;
interface Basis {
	kind: BasisKind;
	detail: string;
}

const isObj = (x: unknown): x is Obj => typeof x === 'object' && x !== null;
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const str = (x: unknown): string =>
	typeof x === 'string'
		? x
		: typeof x === 'number' || typeof x === 'bigint' || typeof x === 'boolean'
			? String(x)
			: x == null
				? ''
				: JSON.stringify(x, (_k, v: unknown) => (typeof v === 'bigint' ? v.toString() : v));
const field = (x: unknown, key: string): unknown => (isObj(x) ? x[key] : undefined);

const DETAIL: Record<BasisKind, string | null> = {
	Verified: 'how',
	Rpc: 'rpc',
	Claim: 'source',
	Simulated: 'on',
	Inference: null,
	Inconclusive: 'reason'
};

function basisOf(x: unknown): Basis {
	const kind = field(x, 'kind');
	if (typeof kind === 'string' && kind in DETAIL) {
		const key = DETAIL[kind as BasisKind];
		return { kind: kind as BasisKind, detail: key ? str(field(x, key)) : '' };
	}
	return { kind: 'Inconclusive', detail: `unrecognised basis: ${str(kind) || 'none'}` };
}

const verified = (how: string): Basis => ({ kind: 'Verified', detail: how });
const inconclusive = (reason: string): Basis => ({ kind: 'Inconclusive', detail: reason });

/** Where the parameter types of decoded arguments come from (as Arguments.svelte labels it). */
const CALL_STANDING: Record<string, Basis> = {
	Reproduced: verified('decoded with the reproduced ABI'),
	Channel: { kind: 'Claim', detail: "decoded with the source channel's ABI (not reproduced)" },
	Database: { kind: 'Inference', detail: '' }
};
/** What an ERC-7730 rendering is worth (as Rendering.svelte labels it). */
const DISPLAY_STANDING: Record<string, Basis> = {
	Attested: { kind: 'Claim', detail: "descriptor's account, attested by an auditor you trust" },
	Unattested: {
		kind: 'Claim',
		detail: "descriptor's account, not attested by an auditor you trust"
	},
	Template: { kind: 'Inference', detail: '' }
};
const standing = (table: Record<string, Basis>, x: unknown): Basis =>
	table[str(field(x, 'kind'))] ?? inconclusive(`unrecognised standing: ${str(field(x, 'kind'))}`);

class Collector {
	readonly items: EvidenceItem[] = [];

	add(group: EvidenceGroup, section: string, label: string, text: string, basis: Basis): void {
		// Anything the report could not establish is an unknown, wherever it sits.
		const g = basis.kind === 'Inconclusive' && group !== 'limit' ? 'undetermined' : group;
		this.items.push({
			id: `E${this.items.length + 1}`,
			group: g,
			section,
			label,
			text,
			basis: basis.kind,
			basisDetail: basis.detail
		});
	}

	facts(group: EvidenceGroup, section: string, facts: unknown, prefix = ''): void {
		for (const f of list(facts)) {
			this.add(
				group,
				section,
				prefix + str(field(f, 'label')),
				str(field(f, 'value')),
				basisOf(field(f, 'basis'))
			);
		}
	}

	findings(group: EvidenceGroup, section: string, findings: unknown, prefix = ''): void {
		for (const f of list(findings)) this.finding(group, section, f, prefix);
	}

	finding(group: EvidenceGroup, section: string, f: unknown, prefix = ''): void {
		this.add(
			group,
			section,
			prefix + str(field(f, 'title')),
			str(field(f, 'detail')),
			basisOf(field(f, 'basis'))
		);
	}

	/** A section that has not run to the end says so, as an unknown. */
	status(section: string, status: unknown): void {
		const kind = str(field(status, 'kind'));
		if (kind === 'Done') return;
		if (kind === 'Pending') {
			const step = str(field(status, 'step'));
			this.add('undetermined', section, 'Not finished', step, inconclusive('still running'));
		} else if (kind === 'NoChain') {
			this.add(
				'undetermined',
				section,
				'Not checked',
				'The request names no chain.',
				inconclusive('the request names no chain')
			);
		} else {
			this.add(
				'undetermined',
				section,
				'Status unknown',
				kind,
				inconclusive(`unrecognised status: ${kind || 'none'}`)
			);
		}
	}
}

function args(c: Collector, section: string, rows: unknown, basis: Basis, prefix: string): void {
	for (const r of list(rows)) {
		const note = str(field(r, 'note'));
		c.add(
			'contract',
			section,
			`${prefix}${str(field(r, 'name')) || 'argument'} (${str(field(r, 'ty'))})`,
			str(field(r, 'value')) + (note ? `: ${note}` : ''),
			basis
		);
	}
}

function call(c: Collector, section: string, view: unknown): void {
	if (!isObj(view)) return;
	const basis = standing(CALL_STANDING, view.standing);
	c.add('contract', section, 'Function', str(view.signature), basis);
	args(c, section, view.rows, basis, '');
	const nested = field(view, 'nested');
	if (!isObj(nested)) return;
	const schema = str(nested.schema);
	list(nested.items).forEach((item, i) => {
		const prefix = `${schema} ${i + 1}: `;
		const summary = str(field(item, 'summary'));
		const notes = list(field(item, 'notes')).map(str);
		c.add(
			'contract',
			section,
			prefix + str(field(item, 'label')),
			[summary, ...notes].filter(Boolean).join('; '),
			basis
		);
		args(c, section, field(item, 'rows'), basis, prefix);
	});
}

/** How the core knows a name, said in words (the name's own basis travels with the item). */
const NAME_KIND: Record<string, string> = {
	KnownProtocol: "the name elume's own table lists for this address",
	ContractName: 'the contract name in its sources',
	Ens: 'its ENS name',
	SelfDeclared: 'the name it gives itself'
};
const kindOfName = (id: Obj) => str(field(id.kind, 'kind')) || str(id.kind);

/** A name the core gives an address, as an item. */
function name(c: Collector, section: string, label: string, id: unknown): void {
	if (!isObj(id) || !str(id.name)) return;
	const how = NAME_KIND[kindOfName(id)] ?? 'a name the report gives it';
	c.add('contract', section, label, `${str(id.name)} (${how})`, basisOf(id.basis));
}

/** Whether there is code at an address, as an item (nothing when it was not read). */
function isContract(c: Collector, section: string, value: unknown, basis: unknown): void {
	if (typeof value !== 'boolean') return;
	const text = value
		? 'yes: there is code at this address'
		: 'no: there is no code at this address';
	c.add('contract', section, 'Card: is a contract', text, basisOf(basis));
}

const SOURCE: Record<string, (x: Obj) => string> = {
	Reproduced: () => 'reproduced here: compiled from its sources to the code on chain',
	ChannelSays: (x) =>
		`${str(x.channel) || 'a source channel'} says it is verified; not reproduced here`,
	NotFound: () => 'not found: no source channel has its sources',
	NotChecked: (x) => `not checked${str(x.why) ? `: ${str(x.why)}` : ''}`
};

/** An address profile (Blockscout's answer), as one item: only what it carries. */
function profile(c: Collector, section: string, p: unknown): void {
	if (!isObj(p) || str(field(p.status, 'kind')) !== 'Answered') return;
	const parts = [
		str(p.created_at) && `created ${str(p.created_at)}`,
		p.created_block != null && str(p.created_block) && `in block ${str(p.created_block)}`,
		str(p.creator) && `by ${str(p.creator)}`,
		p.transactions != null && str(p.transactions) && `${str(p.transactions)} transactions`
	].filter(Boolean);
	if (parts.length) c.add('contract', section, 'Card: history', parts.join('; '), basisOf(p.basis));
}

/** Profile rows worth placing a party by: when it was made, by whom, how active; GoPlus's answer. */
const PROFILE_ROWS = new Set(['Age', 'Deployer', 'Transactions', 'First transaction', 'GoPlus']);

/**
 * What the core gathered about a party (card.context): its profile rows (each with its own
 * basis: the chain as an RPC returned it, an explorer's or GoPlus's word) and the lists it
 * is on or not on (each hit as the list's own statement). Labelled "Card: …", so the writer
 * sees them for the parties the gist names. Digests are never evidence for a line.
 */
function partyContext(c: Collector, section: string, ctx: unknown): void {
	if (!isObj(ctx)) return;
	for (const row of list(field(ctx.profile, 'rows'))) {
		const label = str(field(row, 'label'));
		if (!PROFILE_ROWS.has(label)) continue;
		c.add(
			'contract',
			section,
			`Card: ${label.toLowerCase()}`,
			str(field(row, 'text')),
			basisOf(field(row, 'basis'))
		);
	}
	const lists = field(ctx, 'lists');
	if (isObj(lists)) {
		for (const hit of list(lists.hits)) {
			const kind = str(field(field(hit, 'kind'), 'kind'));
			c.add(
				kind === 'BlockList' ? 'risk' : 'contract',
				section,
				kind === 'BlockList' ? 'Card: on a block list' : 'Card: on a list',
				str(field(hit, 'statement')),
				basisOf(field(hit, 'basis'))
			);
		}
		const coverage = str(field(lists.coverage, 'kind'));
		if (coverage === 'OnNoList' || coverage === 'NotOnLoadedLists') {
			const asked = list(lists.asked).map(str).filter(Boolean);
			c.add(
				'contract',
				section,
				'Card: lists',
				`${str(lists.summary) || 'not on any list'}${asked.length ? ` (lists looked up: ${asked.join(', ')})` : ''}`,
				verified("looked up here in the lists as loaded; what a list says is its publisher's word")
			);
		}
	}
	for (const d of list(field(ctx, 'list_differences'))) {
		c.add('contract', section, 'Card: a list differs', str(field(d, 'statement')), {
			kind: 'Claim',
			detail: `the list ${str(field(d, 'list'))}`
		});
	}
}

/**
 * The contract's card (ContractSection.card): the few facts that place it, each
 * with its own basis. They repeat the section's facts in short form.
 */
function card(c: Collector, section: string, k: unknown): void {
	if (!isObj(k)) return;
	isContract(c, section, k.is_contract, k.code_basis);
	name(c, section, 'Card: name', k.name);
	const source = field(k, 'source');
	const said = isObj(source) ? SOURCE[str(source.kind)] : undefined;
	if (said && isObj(source)) {
		c.add('contract', section, 'Card: source', said(source), basisOf(k.source_basis));
	}
	const proxy = field(k, 'proxy');
	if (isObj(proxy)) {
		const impl = str(proxy.implementation);
		const implName = field(proxy, 'implementation_name');
		const called = isObj(implName) && str(implName.name) ? ` (${str(implName.name)})` : '';
		const runs = impl ? `it runs the code of ${impl}${called}` : 'the code it runs is not read';
		const by = str(proxy.upgradable_by);
		const text =
			proxy.upgradeable === true
				? `yes: ${runs}, and that code can be switched${by ? ` by ${by}` : ''}`
				: proxy.upgradeable === false
					? `no: a proxy whose code cannot be switched; ${runs}`
					: `a proxy (${runs}); whether its code can be switched is not read`;
		c.add('contract', section, 'Card: upgradeable proxy', text, basisOf(proxy.basis));
	}
	const delegated = str(field(k, 'delegated_to'));
	if (delegated) {
		c.add(
			'contract',
			section,
			'Card: delegated to',
			`${delegated}: this account runs that contract's code (EIP-7702)`,
			basisOf(k.code_basis)
		);
	}
	profile(c, section, k.profile);
	partyContext(c, section, k.context);
}

function contract(c: Collector, s: unknown): void {
	const section = str(field(s, 'title')) || 'Contract';
	c.status(section, field(s, 'status'));
	card(c, section, field(s, 'card'));
	card(c, `${section} · its delegate`, field(s, 'delegate_card'));
	c.facts('contract', section, field(s, 'facts'));
	c.findings('risk', section, field(s, 'risks'));
	c.findings('inference', section, field(s, 'inferences'));
	call(c, section, field(s, 'call'));
}

/** Report.accounts: the other addresses the request names, as the core places them. */
function account(c: Collector, a: unknown): void {
	const address = str(field(a, 'address'));
	if (!address) return;
	const section = `Account: ${address}`;
	isContract(c, section, field(a, 'is_contract'), field(a, 'code_basis'));
	name(c, section, 'Card: name', field(a, 'identity'));
	profile(c, section, field(a, 'profile'));
	partyContext(c, section, field(a, 'context'));
}

function readable(c: Collector, s: unknown): void {
	const section = str(field(s, 'title')) || 'Rendering';
	c.status(section, field(s, 'status'));
	const display = field(s, 'display');
	if (isObj(display)) {
		const basis = standing(DISPLAY_STANDING, display.standing);
		c.add('readable', section, 'Intent', str(display.intent), basis);
		for (const r of list(display.rows)) {
			const text = [field(r, 'value'), field(r, 'address'), field(r, 'warning')]
				.map(str)
				.filter(Boolean)
				.join(' · ');
			c.add('readable', section, str(field(r, 'label')), text, basis);
		}
	}
	c.facts('readable', section, field(s, 'facts'));
	c.findings('risk', section, field(s, 'risks'));
	c.findings('inference', section, field(s, 'inferences'));
}

function simulation(c: Collector, s: unknown): void {
	if (!isObj(s)) return;
	const section = 'Simulation';
	const skipped = str(s.skipped);
	if (skipped) {
		c.add('undetermined', section, 'Not simulated', skipped, inconclusive(skipped));
	} else c.status(section, s.status);
	c.facts('simulation', section, s.facts);
	for (const r of list(s.observed)) {
		const token = str(field(r, 'token'));
		const you = field(r, 'signer') === true ? ' (the signer)' : '';
		c.add(
			'simulation',
			section,
			`Balance change: ${str(field(r, 'asset'))}${token ? ` (${token})` : ''}`,
			`${str(field(r, 'account'))}${you}: ${str(field(r, 'change'))}`,
			basisOf(field(r, 'basis'))
		);
	}
	for (const r of list(s.movements)) {
		const signer = field(r, 'involves_signer') === true ? '; involves the signer' : '';
		c.add(
			'simulation',
			section,
			`Token event ${str(field(r, 'event'))}: ${str(field(r, 'asset'))} (${str(field(r, 'token'))})`,
			`from ${str(field(r, 'from'))} to ${str(field(r, 'to'))}, amount ${str(field(r, 'amount'))}${signer}`,
			basisOf(field(r, 'basis'))
		);
	}
	for (const r of list(s.created)) {
		c.add(
			'simulation',
			section,
			`Contract created (${str(field(r, 'how'))})`,
			`${str(field(r, 'address')) || 'address not derived'}: ${str(field(r, 'result'))}; ${field(r, 'kept') === true ? 'kept' : 'not kept'}`,
			basisOf(field(r, 'basis'))
		);
	}
	for (const r of list(s.storage)) {
		const meaning = str(field(r, 'meaning'));
		c.add(
			'simulation',
			section,
			`Storage change at ${str(field(r, 'account'))}`,
			`slot ${str(field(r, 'slot'))}: ${str(field(r, 'before'))} → ${str(field(r, 'after'))}; holds: ${meaning || 'not known'}`,
			basisOf(field(r, 'basis'))
		);
	}
	c.findings('risk', section, s.risks);
	c.findings('inference', section, s.heuristics, 'Heuristic: ');
	// "Not simulated, or approximated": what this run left out is unknown.
	c.findings('undetermined', section, s.unsupported);
	// "Assumptions, and what a simulation cannot promise".
	c.findings('limit', section, s.inferences);
}

function chain(c: Collector, v: unknown): void {
	if (!isObj(v)) return;
	const section = 'Read from the chain';
	const skipped = str(v.skipped);
	if (skipped) {
		c.add('undetermined', section, 'Not read', skipped, inconclusive(skipped));
	} else c.status(section, v.status);
	c.facts('signature', section, v.facts);
	c.findings('signature', section, v.findings);
	// `answered` only names unknowns the core already removed; it states nothing new.
}

function appData(c: Collector, v: unknown): void {
	if (!isObj(v)) return;
	const section = 'App data';
	c.facts('app-data', section, v.requests, 'Asked outside: ');
	c.status(section, v.status);
	c.facts('app-data', section, v.facts);
	const hookBasis =
		v.verified === true
			? verified('read from the verified app data document')
			: ({ kind: 'Claim', detail: 'an app data document not matched to the signed hash' } as Basis);
	for (const h of list(v.hooks)) {
		const phase = str(field(h, 'phase'));
		const label = `Hook ${phase === 'pre' ? 'before the trades' : phase === 'post' ? 'after the trades' : phase}`;
		const dapp = str(field(h, 'dapp_id'));
		c.add(
			'app-data',
			section,
			label,
			`target ${str(field(h, 'target'))}; gas limit ${str(field(h, 'gas_limit'))}; call data ${str(field(h, 'data'))}${dapp ? `; from ${dapp}` : ''}`,
			hookBasis
		);
		c.findings('app-data', section, field(h, 'findings'), `${label}: `);
	}
	c.findings('risk', section, v.risks);
	c.findings('undetermined', section, v.undetermined);
}

function signature(c: Collector, s: unknown): void {
	if (!isObj(s)) return;
	const section = 'Signature';
	c.facts('signature', section, s.facts);
	for (const g of list(s.grants)) {
		const title = str(field(g, 'title'));
		const where = title ? `${section}: ${title}` : section;
		c.facts('signature', where, field(g, 'rows'));
		c.finding('signature', where, field(g, 'meaning'));
	}
	c.findings('risk', section, s.risks);
	c.findings('effect', section, s.effects);
	c.findings('undetermined', section, s.unknowns);
	chain(c, s.chain);
	appData(c, s.app_data);
}

function report(c: Collector, r: Obj): void {
	const section = 'Request';
	c.add(
		'request',
		section,
		'Kind of request',
		str(r.kind),
		verified('classified here from the request')
	);
	// The method the page shows; the core also lists it as a fact, so add it only if missing.
	const method = str(r.method);
	const listed = list(r.facts).some(
		(f) => str(field(f, 'label')) === 'Method' && str(field(f, 'value')) === method
	);
	if (method && !listed)
		c.add('request', section, 'Method', method, verified('read from the request'));
	c.facts('request', section, r.facts);
	c.findings('risk', section, r.risks);
	c.findings('effect', section, r.effects);
	c.findings('inference', section, r.inferences);
	for (const s of list(r.contracts)) contract(c, s);
	for (const a of list(r.accounts)) account(c, a);
	for (const s of list(r.readable)) readable(c, s);
	simulation(c, r.simulation);
	signature(c, r.signature);
	c.add('limit', section, 'Scope', str(r.scope), verified('stated by elume with every report'));
}

const isReport = (x: Obj) => Array.isArray(x.facts) && typeof x.method === 'string';

/** The result inside whatever was passed: a view model, its result, or a bare report. */
function resultOf(input: unknown): Obj {
	if (!isObj(input)) throw new ExplainError('invalid_request', 'not a report');
	if (isReport(input)) return { kind: 'Classified', value: input };
	if ('result' in input && isObj(input.result)) return input.result;
	if (typeof input.kind === 'string') return input;
	throw new ExplainError('invalid_request', 'not a report');
}

/** Whether `view` holds a classified report (anything else has nothing to explain). */
export function isClassified(view: InspectView | ReportJson | { result: ReportJson }): boolean {
	const result = resultOf(view);
	return result.kind === 'Classified' && isObj(result.value);
}

/**
 * Every statement in the report as an evidence item, in report order: the
 * request, its contracts, renderings, simulation and signature, the scope last.
 * An unclassified request yields its error as one undetermined item; an empty
 * view yields none.
 */
export function evidenceOf(
	view: InspectView | ReportJson | { result: ReportJson }
): EvidenceItem[] {
	const result = resultOf(view);
	const c = new Collector();
	if (result.kind === 'Classified' && isObj(result.value)) report(c, result.value);
	else if (result.kind === 'Failed') {
		c.add(
			'undetermined',
			'Request',
			str(field(result.value, 'title')) || 'Not classified',
			str(field(result.value, 'detail')),
			inconclusive('the request could not be classified')
		);
	} else if (result.kind !== 'Empty') throw new ExplainError('invalid_request', 'not a report');
	return c.items;
}

// ---------------------------------------------------------------------------
// The gist: the point of the request, as the core states it (Contract 4)
// ---------------------------------------------------------------------------

/** Who the core says an address is ("Permit2", a contract's source name), and how it knows. */
export interface GistIdentity {
	name: string;
	/** KnownProtocol, ContractName, Ens or SelfDeclared (kinds this code does not know are kept). */
	kind: string;
	basis: BasisKind;
}
export interface GistAssetPoint {
	symbol: string;
	address: string;
	native: boolean;
	tokenId: string;
	/** The symbol is the token contract's own claim. */
	symbolIsClaim: boolean;
	identity?: GistIdentity;
}
export interface GistAmountPoint {
	text: string;
	unlimited: boolean;
	atMost: boolean;
	atLeast: boolean;
	raw: boolean;
	increase: boolean;
	/** The amount as a plain decimal, when the core gives one. */
	value?: string;
	/** As this run gave it (a swap's return), not a bound. */
	simulated?: boolean;
}
/** A bound the decoded call states on what comes back (a swap's least return, a quote). */
export interface GistBoundPoint {
	/** The argument's name ("toAmount", "quotedAmount"). */
	name: string;
	amount: GistAmountPoint;
	/** The unit is assumed from the argument's name and the token received. */
	unitAssumed: boolean;
	basis: BasisKind;
	cites: string[];
}
/** A finding of the report about this point (a risk, a heuristic, a contract's risk). */
export interface GistNotePoint {
	section: string;
	title: string;
	/** The contract section it sits in, when it is a contract's. */
	within: string;
	/** About this point's amounts (the run, the signed message), or about a contract it names. */
	about: 'item' | 'contract';
	cites: string[];
}
export interface GistPartyPoint {
	address: string;
	role: string;
	name: string;
	identity?: GistIdentity;
}
export interface GistPoint {
	/** "Allow", "Order", …; kinds this code does not know are kept, as named. */
	kind: string;
	asset: GistAssetPoint | null;
	amount: GistAmountPoint | null;
	party: GistPartyPoint | null;
	until: { text: string; never: boolean } | null;
	usableUntil: { text: string; never: boolean } | null;
	counter: {
		asset: GistAssetPoint | null;
		amount: GistAmountPoint | null;
		party: GistPartyPoint | null;
	} | null;
	account: string;
	/** Through what the point happens (a hook's phase and target), when the core says. */
	via: { phase: string; target: string } | null;
	basis: BasisKind;
	source: { section: string; title: string; within?: string };
	/** The evidence items of the statement this point restates (empty if none is found). */
	cites: string[];
	/** A swap's arriving leg: the evidence of that row. */
	counterCites?: string[];
	/** A swap's least return and quote, as the decoded call states them. */
	counterMin?: GistBoundPoint | null;
	counterQuoted?: GistBoundPoint | null;
	/** The report's findings about this point, each tied to its evidence. */
	notes?: GistNotePoint[];
	/** Items alike but for their token id or amount, counted as one (1 for a single item). */
	count?: number;
	/** The token ids of a grouped point's members, as the core lists them. */
	members?: string[];
	/** The counter is for all of a group's members together, not for each. */
	counterForAll?: boolean;
	/** A call's operation, where the core states it ("Call", "DelegateCall"). */
	operation?: string;
	/** What kind of control changes hands, where the core states it ("Implementation", "Owner"…). */
	controlKind?: string;
	/** Whose account it is, where the core knows its kind ("Safe"). */
	accountKind?: string;
	/** A group's amounts added up, as the core states it. */
	total?: GistAmountPoint | null;
	/**
	 * Whether a signature can still be used (Usable, Expired, NonceUsed, NotYetEffective,
	 * NotDetermined); for NotYetEffective, its `reason` (NoApprovalToPermit2, NoApprovalToConduit,
	 * NotOwner, EarlierNonce).
	 */
	standing?: { kind: string; at: string; why: string; reason?: string; cites: string[] };
	/** The library a batch's call runs through (a Safe's MultiSendCallOnly). */
	through?: { address: string; name: string };
	/** The party's own basis, where it is weaker than the item's (a token event's counterparty). */
	partyBasis?: BasisKind;
	/** Where it applies, for a control change at a contract (Venus's updateDelegate): the contract. */
	scope?: GistPartyPoint | null;
	/** Its address (kept for the templates' "at the contract …"). */
	at?: string;
	/** The most the item may take, as the decoded call states it. */
	amountMax?: GistBoundPoint | null;
	/** Set by the agent: render a swap's sentence without what the run returned. */
	withoutRun?: boolean;
	/** Set by the agent: the request's own data states the point; only its extent is the run's. */
	requestStated?: boolean;
}
/** A multi-item order's summary: how many items of how many collections, for what in all. */
export interface GistOrderPoint {
	items: number;
	collections: number;
	back: { asset: GistAssetPoint | null; amount: GistAmountPoint | null } | null;
	cites: string[];
}

export interface GistGap {
	title: string;
	detail: string;
	/** The evidence item stating the same (by title), if there is one. */
	cites: string[];
}

const identityOf = (x: unknown): { identity?: GistIdentity } => {
	const id = field(x, 'identity');
	return isObj(id) && str(id.name)
		? { identity: { name: str(id.name), kind: kindOfName(id), basis: basisOf(id.basis).kind } }
		: {};
};
const asset = (x: unknown): GistAssetPoint | null =>
	isObj(x)
		? {
				symbol: str(x.symbol),
				address: str(x.address),
				native: x.native === true,
				tokenId: str(x.token_id),
				symbolIsClaim: x.symbol_is_claim !== false,
				...identityOf(x)
			}
		: null;
const amount = (x: unknown): GistAmountPoint | null =>
	isObj(x)
		? {
				text: str(x.text),
				unlimited: x.unlimited === true,
				atMost: x.at_most === true,
				atLeast: x.at_least === true,
				raw: x.raw === true,
				increase: x.increase === true,
				...(str(x.value) && { value: str(x.value) }),
				...(x.simulated === true && { simulated: true as const })
			}
		: null;
const party = (x: unknown): GistPartyPoint | null =>
	isObj(x)
		? {
				address: str(x.address),
				role: str(field(x.role, 'kind')),
				name: str(x.name),
				...identityOf(x)
			}
		: null;
const until = (x: unknown) => (isObj(x) ? { text: str(x.text), never: x.never === true } : null);

interface Source {
	section: string;
	title: string;
	within: string;
}
const sourceOf = (x: unknown): Source => ({
	section: str(field(field(x, 'section'), 'kind')),
	title: str(field(x, 'title')),
	within: str(field(x, 'within'))
});

/** Where a gist item's source statement sits among the evidence items. */
function sourceIds(items: EvidenceItem[], src: Source, a: GistAssetPoint | null = null): string[] {
	const { section, title, within } = src;
	const pick = (f: (i: EvidenceItem) => boolean) => items.filter(f).map((i) => i.id);
	switch (section) {
		case 'Facts':
		case 'Risks':
		case 'Effects':
		case 'Inferences':
			return pick((i) => i.section === 'Request' && i.label === title);
		case 'SimulationObserved':
			// The signer's own row: other accounts' rows for the same asset are hops inside the run.
			return pick(
				(i) =>
					i.section === 'Simulation' &&
					i.label.startsWith(`Balance change: ${title}`) &&
					i.text.includes('(the signer)')
			).concat(
				pick(
					(i) =>
						i.section === 'Simulation' &&
						i.label.startsWith(`Balance change: ${title}`) &&
						!items.some(
							(j) =>
								j.label.startsWith(`Balance change: ${title}`) && j.text.includes('(the signer)')
						)
				)
			);
		case 'SimulationMovements':
			return pick((i) => i.section === 'Simulation' && i.label.startsWith(`Token event ${title}`));
		case 'SimulationCreated':
			return pick(
				(i) =>
					i.section === 'Simulation' &&
					i.label.startsWith('Contract created') &&
					i.text.includes(title)
			);
		case 'SimulationFacts':
		case 'SimulationRisks':
			return pick((i) => i.section === 'Simulation' && i.label === title);
		case 'AppDataFacts':
		case 'AppDataRisks':
			return pick((i) => i.section === 'App data' && i.label === title);
		case 'AppDataHooks':
			return pick((i) => i.section === 'App data' && i.label.endsWith(`: ${title}`));
		case 'SimulationHeuristics':
			return pick((i) => i.section === 'Simulation' && i.label === `Heuristic: ${title}`);
		case 'SignatureGrants': {
			// A grant lists every row; the point is the rows naming its asset, and what the grant lets happen.
			const where = `Signature: ${title}`;
			const address = a?.address.toLowerCase();
			const rows = address
				? pick(
						(i) =>
							i.section === where &&
							i.text.toLowerCase().includes(address) &&
							(!a?.tokenId || i.text.includes(`id or criteria ${a.tokenId},`))
					).slice(0, 2)
				: [];
			const meaning = pick(
				(i) => i.section === where && ['What it lets someone do', 'Valid until'].includes(i.label)
			);
			return rows.length || meaning.length
				? [...rows, ...meaning]
				: pick((i) => i.section === where).slice(0, 6);
		}
		case 'SignatureRisks':
		case 'SignatureEffects':
			return pick((i) => i.section === 'Signature' && i.label === title);
		case 'ChainFindings':
			return pick((i) => i.section === 'Read from the chain' && i.label === title);
		case 'ContractRisks':
		case 'ContractInferences':
			return pick((i) => (!within || i.section === within) && i.label === title);
		case 'ContractCall':
			return pick((i) => i.section === (within || title)).slice(0, 4);
		default:
			return pick((i) => i.label === title);
	}
}

/** The items stating a bound of the decoded call: its unit-stated row first, then its argument. */
function boundIds(items: EvidenceItem[], src: Source, name: string, text: string): string[] {
	const section = src.within || src.title;
	const inSection = items.filter((i) => i.section === section && i.label.includes(name));
	const stated = inSection.filter((i) => !text || i.text.includes(text));
	return (stated.length ? stated : inSection).slice(0, 2).map((i) => i.id);
}

const bound = (items: EvidenceItem[], x: unknown): GistBoundPoint | null => {
	if (!isObj(x)) return null;
	const a = amount(x.amount);
	if (!a) return null;
	const src = sourceOf(x.source);
	return {
		name: str(x.name),
		amount: a,
		unitAssumed: x.unit_assumed === true,
		basis: basisOf(x.basis).kind,
		cites: boundIds(items, src, str(x.name), a.text)
	};
};

/** The findings stating a signature's standing (the chain view's), by what they say. */
const STANDING_LABEL: Record<string, RegExp> = {
	Expired: /expired/i,
	NonceUsed: /nonce.*used|already used/i,
	NotYetEffective: /cannot be filled yet|not yet|cannot take effect/i
};
function standingOf(items: EvidenceItem[], x: unknown) {
	const kind = kindOrText(x);
	const at = str(field(x, 'at'));
	const re = STANDING_LABEL[kind];
	const cites = re
		? items
				.filter((i) => re.test(i.label) || (!!at && i.text.includes(at) && re.test(i.text)))
				.map((i) => i.id)
				.slice(0, 2)
		: [];
	return { kind, at, why: str(field(x, 'why')), reason: kindOrText(field(x, 'reason')), cites };
}

/** An enum the core writes as {kind} or as a bare string. */
const kindOrText = (x: unknown): string =>
	str(field(x, 'kind')) || (typeof x === 'string' ? x : '');

const ITEM_NOTES = new Set([
	'SimulationHeuristics',
	'SimulationRisks',
	'SignatureRisks',
	'SignatureEffects',
	'AppDataRisks',
	'ChainFindings',
	'Risks'
]);

/**
 * The gist's points in the core's order (it states the primary point first),
 * except that what happens now (`NoMovement`) comes after what is agreed to.
 */
/**
 * The request's main item: what it does for the signer (a revoke, a payment, a grant)
 * before the mechanics of how (a Safe's Execute, a Control a run shows), NoMovement last.
 */
export const mainOf = (points: GistPoint[]): GistPoint | undefined => {
	const ordered = byAgreement(points);
	return (
		ordered.find((p) => !['NoMovement', 'Execute', 'Control', 'Hook'].includes(p.kind)) ??
		ordered.find((p) => p.kind !== 'NoMovement')
	);
};

export const byAgreement = (points: GistPoint[]): GistPoint[] => [
	...points.filter((p) => p.kind !== 'NoMovement'),
	...points.filter((p) => p.kind === 'NoMovement')
];

/**
 * The report's gist, read defensively (a report without one has none), each
 * point tied to the evidence it restates. The gist is not evidence itself: it
 * only restates statements that are.
 */
export function gistOf(
	view: InspectView | ReportJson | { result: ReportJson },
	items: EvidenceItem[] = evidenceOf(view)
): {
	points: GistPoint[];
	gaps: GistGap[];
	pending: GistGap[];
	refining: GistGap[];
	order: GistOrderPoint | null;
	plainTransfer: boolean;
} {
	const result = resultOf(view);
	const gist = result.kind === 'Classified' ? field(result.value, 'gist') : undefined;
	const points = list(field(gist, 'items')).map((g): GistPoint => {
		const source = sourceOf(field(g, 'source'));
		const counter = field(g, 'counter');
		const a = asset(field(g, 'asset'));
		const counterSource = field(g, 'counter_source');
		const count = Number(field(g, 'count'));
		return {
			kind: str(field(field(g, 'kind'), 'kind')) || str(field(g, 'kind')),
			asset: a,
			amount: amount(field(g, 'amount')),
			party: party(field(g, 'party')),
			until: until(field(g, 'until')),
			usableUntil: until(field(g, 'usable_until')),
			counter: isObj(counter)
				? {
						asset: asset(counter.asset),
						amount: amount(counter.amount),
						party: party(counter.party)
					}
				: null,
			account: str(field(g, 'account')),
			via: isObj(field(g, 'via'))
				? {
						phase: str(field(field(g, 'via'), 'phase')),
						target: str(field(field(g, 'via'), 'target'))
					}
				: null,
			basis: basisOf(field(g, 'basis')).kind,
			source,
			cites: sourceIds(items, source, a),
			counterCites: isObj(counterSource) ? sourceIds(items, sourceOf(counterSource)) : [],
			counterMin: bound(items, field(g, 'counter_min')),
			counterQuoted: bound(items, field(g, 'counter_quoted')),
			notes: list(field(g, 'notes')).map((n) => {
				const src = sourceOf(n);
				return {
					...src,
					about: ITEM_NOTES.has(src.section) ? ('item' as const) : ('contract' as const),
					cites: sourceIds(items, src)
				};
			}),
			count: Number.isFinite(count) && count > 1 ? count : 1,
			members: list(field(g, 'members'))
				.map((m) => str(field(m, 'token_id')))
				.filter(Boolean),
			counterForAll: field(g, 'counter_for_all') === true,
			...(kindOrText(field(g, 'operation')) && { operation: kindOrText(field(g, 'operation')) }),
			...(kindOrText(field(g, 'control')) && { controlKind: kindOrText(field(g, 'control')) }),
			...(kindOrText(field(g, 'account_kind')) && {
				accountKind: kindOrText(field(g, 'account_kind'))
			}),
			...(isObj(field(g, 'total')) && { total: amount(field(g, 'total')) }),
			...(isObj(field(g, 'standing')) && { standing: standingOf(items, field(g, 'standing')) }),
			...(isObj(field(g, 'through')) && {
				through: {
					address: str(field(field(g, 'through'), 'address')),
					name: str(field(field(g, 'through'), 'name'))
				}
			}),
			...(isObj(field(g, 'party_basis')) && { partyBasis: basisOf(field(g, 'party_basis')).kind }),
			...(isObj(field(g, 'scope')) && {
				scope: party(field(g, 'scope')),
				at: str(field(field(g, 'scope'), 'address'))
			}),
			...(!isObj(field(g, 'scope')) && str(field(g, 'at')) && { at: str(field(g, 'at')) }),
			...(isObj(field(g, 'amount_max')) && { amountMax: bound(items, field(g, 'amount_max')) })
		};
	});
	const findings = (key: string): GistGap[] =>
		list(field(gist, key)).map((f) => {
			const title = str(field(f, 'title'));
			return {
				title,
				detail: str(field(f, 'detail')),
				cites: items.filter((i) => i.label === title).map((i) => i.id)
			};
		});
	const o = field(gist, 'order');
	const back = field(o, 'back');
	const order: GistOrderPoint | null = isObj(o)
		? {
				items: Number(o.items) || 0,
				collections: Number(o.collections) || 0,
				back: isObj(back) ? { asset: asset(back.asset), amount: amount(back.amount) } : null,
				cites: isObj(o.source) ? sourceIds(items, sourceOf(o.source)) : []
			}
		: null;
	return {
		points,
		gaps: findings('gaps'),
		pending: findings('pending'),
		refining: findings('refining'),
		order,
		plainTransfer: field(gist, 'plain_transfer') === true
	};
}

// ---------------------------------------------------------------------------
// The brief: what the screen already says (Report.brief), read defensively
// ---------------------------------------------------------------------------

export interface BriefSlotPoint {
	kind: string;
	role: string;
	/** As said: an amount's text, an asset's symbol, a party's address, a time, a count, a text. */
	value: string;
	address?: string;
	/** Whose assets (an Asset slot): the signer, or another account (a Safe). */
	owner?: { address: string; isSigner: boolean; kind: string };
	/** A party's role note, where the core gives one. */
	note?: string;
}
export interface BriefPoint {
	id: string;
	slots: BriefSlotPoint[];
	conditions: string[];
	generic: boolean;
	/** The core marks a line that says again what the lead says (Simple never shows it). */
	restatesLead: boolean;
	sources: { section: string; title: string; within: string }[];
}
export interface BriefView {
	lead: BriefPoint | null;
	also: BriefPoint[];
	watch: BriefPoint[];
	unknown: BriefPoint[];
	when: { kind: string; why: string };
	/** The card's own conditions (Brief.conditions), by name: said once above its lines. */
	conditions: string[];
	/** Whose assets the card is about when not the signer's (AssetsBelongTo), lower case. */
	assetsOf?: string;
}

const briefSlot = (x: unknown): BriefSlotPoint => {
	const kind = str(field(x, 'kind'));
	// Revert, Skip, NotYet and Note slots carry no role: their variant stands in.
	const role =
		kindOrText(field(x, 'role')) ||
		kindOrText(field(x, 'revert')) ||
		kindOrText(field(x, 'skip')) ||
		kindOrText(field(x, 'not_yet')) ||
		kindOrText(field(x, 'note'));
	const owner = field(x, 'owner');
	const party = field(x, 'party');
	const assetX = field(x, 'asset');
	const amountX = field(x, 'amount');
	const account = field(x, 'account');
	const note = str(field(field(party, 'identity'), 'role_note'));
	return {
		kind,
		role,
		value:
			kind === 'Amount'
				? str(field(amountX, 'text'))
				: kind === 'Asset'
					? str(field(assetX, 'symbol')) || str(field(assetX, 'address'))
					: kind === 'Party'
						? str(field(party, 'address')) || str(field(party, 'name'))
						: kind === 'Account'
							? str(field(account, 'address'))
							: kind === 'Time'
								? str(field(x, 'text_utc'))
								: kind === 'Count'
									? str(field(x, 'count'))
									: kind === 'Skip' || kind === 'NotYet' || kind === 'Note'
										? role
										: kind === 'Args'
											? list(field(x, 'args'))
													.map((a) => {
														const note = kindOrText(field(a, 'note'));
														return `${str(field(a, 'name'))} = ${str(field(a, 'value'))}${note ? ` (${note})` : ''}`;
													})
													.join(', ')
											: str(field(x, 'text')),
		...(kind === 'Party' &&
			str(field(party, 'address')) && { address: str(field(party, 'address')) }),
		...(kind === 'Asset' &&
			str(field(assetX, 'address')) && { address: str(field(assetX, 'address')) }),
		...(isObj(owner) && {
			owner: {
				address: str(owner.address),
				isSigner: owner.is_signer === true,
				kind: kindOrText(owner.kind)
			}
		}),
		...(note && { note })
	};
};

const briefPoint = (x: unknown): BriefPoint | null =>
	isObj(x)
		? {
				id: kindOrText(x.id),
				slots: list(x.slots).map(briefSlot),
				conditions: list(x.conditions).map(kindOrText),
				generic: x.generic === true,
				restatesLead: x.restates_lead === true,
				sources: list(x.sources).map(sourceOf)
			}
		: null;

const assetsOf = (conditions: unknown[]): { assetsOf?: string } => {
	const c = conditions.find((x) => kindOrText(x) === 'AssetsBelongTo');
	const account = field(c, 'account');
	return isObj(account) && account.is_signer !== true && str(account.address)
		? { assetsOf: str(account.address).toLowerCase() }
		: {};
};

/** The report's brief (what the Simple view shows), or null for a report without one. */
export function briefOf(view: InspectView | ReportJson | { result: ReportJson }): BriefView | null {
	const result = resultOf(view);
	const b = result.kind === 'Classified' ? field(result.value, 'brief') : undefined;
	if (!isObj(b)) return null;
	const many = (k: string) => list(b[k]).flatMap((x) => briefPoint(x) ?? []);
	return {
		lead: briefPoint(b.lead),
		also: many('also'),
		watch: many('watch'),
		unknown: many('unknown'),
		when: { kind: kindOrText(b.when), why: kindOrText(field(b.when, 'why')) },
		conditions: list(b.conditions).map(kindOrText),
		...assetsOf(list(b.conditions))
	};
}

// ---------------------------------------------------------------------------
// The overview (Report.overview, Contract 6) and the layers' rows, read defensively
// ---------------------------------------------------------------------------

export type LayerKey = 'facts' | 'simulation' | 'declarations' | 'interpretation' | 'unknown';
export const LAYER_KEYS: LayerKey[] = [
	'facts',
	'simulation',
	'declarations',
	'interpretation',
	'unknown'
];

export interface OverviewPoint extends BriefPoint {
	/** "Fact", "Simulation", "Interpretation" (the core's), or '' when it gives none. */
	grade: string;
	/** Whether what it says happens on this state. */
	happens: boolean;
	/** The core's one request-specific point under it, if any. */
	point: BriefPoint | null;
}
export interface LayerRowRef {
	layer: LayerKey;
	key: { section: string; title: string; within: string; nth: number | null };
	label: string;
	value: string;
	generic: boolean;
	notable: boolean;
	/** The block it was answered after (a provider's or explorer's answer today), when it was. */
	answeredAfter: string | null;
}
export interface OverviewView {
	what: OverviewPoint | null;
	now: OverviewPoint | null;
	later: OverviewPoint | null;
	/** The core says the overview says it all (meaningful from its next round). */
	complete: boolean;
	rows: LayerRowRef[];
	/** A batch of calls (`what` is `Batch`): each call's own answer, in order (1-based in words); else empty. */
	calls?: OverviewPoint[];
}

const overviewPoint = (x: unknown): OverviewPoint | null => {
	const p = briefPoint(x);
	if (!p || !isObj(x)) return null;
	return {
		...p,
		grade: kindOrText(x.grade),
		happens: x.happens === true,
		point: briefPoint(x.point)
	};
};

/** The report's overview and layer rows, or null for a report without them. */
export function overviewOf(
	view: InspectView | ReportJson | { result: ReportJson }
): OverviewView | null {
	const result = resultOf(view);
	if (result.kind !== 'Classified') return null;
	const o = field(result.value, 'overview');
	if (!isObj(o)) return null;
	const layers = field(result.value, 'layers');
	const rows: LayerRowRef[] = [];
	for (const layer of LAYER_KEYS) {
		const l = field(layers, layer);
		const refs = [
			...list(field(l, 'groups')).flatMap((g) => [
				...list(field(g, 'essential')),
				...list(field(g, 'more'))
			]),
			...list(field(l, 'generic'))
		];
		for (const r of refs) {
			const key = field(r, 'key');
			const nth = field(key, 'nth');
			rows.push({
				layer,
				key: {
					section: kindOrText(field(key, 'section')),
					title: str(field(key, 'title')),
					within: str(field(key, 'within')),
					nth: typeof nth === 'number' ? nth : null
				},
				label: str(field(r, 'label')),
				value: str(field(r, 'value')),
				generic: field(r, 'generic') === true,
				notable: field(r, 'notable') === true,
				answeredAfter: str(field(r, 'answered_after_block')) || null
			});
		}
	}
	return {
		what: overviewPoint(o.what),
		now: overviewPoint(o.now),
		later: overviewPoint(o.later),
		complete: o.complete === true,
		rows,
		calls: list(o.calls).flatMap((c) => overviewPoint(c) ?? [])
	};
}

/** The layer a basis puts a statement in (Contract 6). */
export const layerOfBasis = (basis: string): LayerKey =>
	basis === 'Verified' || basis === 'Rpc'
		? 'facts'
		: basis === 'Simulated'
			? 'simulation'
			: basis === 'Claim'
				? 'declarations'
				: basis === 'Inference'
					? 'interpretation'
					: 'unknown';

/**
 * Where an evidence item sits in the layers: the row whose key matches it (its title, and
 * its section where the row names one), else the layer its basis says. A source range (S…)
 * is a reading: Interpretation.
 */
export function layerOfItem(
	item: EvidenceItem,
	rows: LayerRowRef[]
): { layer: LayerKey; key?: LayerRowRef['key'] } {
	if (item.group === 'source') {
		return { layer: item.basis === 'Inconclusive' ? 'unknown' : 'interpretation' };
	}
	const label = item.label.replace(/^Card: /, '');
	const match =
		rows.find((r) => r.key.title === item.label && r.key.within && item.section === r.key.within) ??
		rows.find(
			(r) => (r.key.title === item.label || r.label === item.label) && r.value === item.text
		) ??
		rows.find((r) => r.key.title === label && (!r.key.within || item.section === r.key.within));
	return match ? { layer: match.layer, key: match.key } : { layer: layerOfBasis(item.basis) };
}

/**
 * The evidence items one answer of the card rests on (`what`, `now`, `later`, or call `k` of a
 * batch, 1-based): the statements its sources name, and the point under it. For the plain
 * sentence's basis rows: each opens the step holding its statement.
 */
export function answerItemIds(
	view: InspectView | ReportJson | { result: ReportJson },
	items: EvidenceItem[],
	which: 'what' | 'now' | 'later' | number
): string[] {
	const result = resultOf(view);
	if (result.kind !== 'Classified') return [];
	const o = field(result.value, 'overview');
	if (!isObj(o)) return [];
	const line = typeof which === 'number' ? list(o.calls)[which - 1] : o[which];
	if (!isObj(line)) return [];
	const ids = new Set<string>();
	for (const raw of [...list(line.sources), ...(isObj(line.point) ? list(line.point.sources) : [])])
		for (const id of sourceIds(items, sourceOf(raw))) ids.add(id);
	return [...ids];
}

/**
 * The evidence items the card rests on: every statement the overview's answers (and the
 * point under each) cite. A line citing only these restates the card, however worded.
 */
export function cardItemIds(
	view: InspectView | ReportJson | { result: ReportJson },
	items: EvidenceItem[]
): Set<string> {
	const result = resultOf(view);
	const ids = new Set<string>();
	if (result.kind !== 'Classified') return ids;
	const o = field(result.value, 'overview');
	if (!isObj(o)) return ids;
	const lines = [o.what, o.now, o.later].filter(isObj);
	const sources = lines.flatMap((l) => [
		...list(l.sources),
		...(isObj(l.point) ? list(l.point.sources) : [])
	]);
	for (const raw of sources) {
		const src = sourceOf(raw);
		const section = src.within || src.title;
		const extra =
			src.section === 'ContractCall'
				? // The card says the decoded call: its function and every argument.
					items.filter(
						(i) =>
							i.section === section &&
							i.group === 'contract' &&
							(i.label === 'Function' || /^\w+ \([^)]+\)$/.test(i.label))
					)
				: src.section === 'SignatureGrants'
					? items.filter((i) => i.section === `Signature: ${src.title}`)
					: src.section === 'SimulationStorage'
						? items.filter(
								(i) =>
									i.section === 'Simulation' &&
									i.label === `Storage change at ${src.within.toLowerCase()}`
							)
						: [];
		for (const id of [...sourceIds(items, src), ...extra.map((i) => i.id)]) ids.add(id);
	}
	return ids;
}

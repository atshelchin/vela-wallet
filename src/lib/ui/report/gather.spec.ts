/**
 * Every statement list the core produces must reach the report's summary
 * (gather.ts), or be declared here as shown in the evidence only. The view
 * model's shape is read from the generated types themselves, so a list the
 * core adds later fails this test until it is placed, instead of silently
 * never reaching "Potential risks" or "What remains unknown".
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import type { Report } from '#lib/core/inspect.ts';
import { gather, type Gathered } from './gather.ts';

const GENERATED = 'src/lib/core/generated/inspect/inspect.ts';

/** class name → [field, type] in constructor order, parsed from the generated file. */
function schema(): Map<string, [string, string][]> {
	const source = fs.readFileSync(GENERATED, 'utf8');
	const classes = new Map<string, [string, string][]>();
	for (const m of source.matchAll(/export class (\w+) \{\s*constructor \(([^)]*)\)/g)) {
		const fields: [string, string][] = [];
		for (const p of m[2].split(/,\s*public /)) {
			const [name, type] = p.replace(/^public /, '').split(/:\s*/);
			if (name) fields.push([name.trim(), type.trim()]);
		}
		classes.set(m[1], fields);
	}
	return classes;
}

const isFinding = (fields: [string, string][]) =>
	['title', 'detail', 'basis'].every((f) => fields.some(([n]) => n === f));
const isFact = (fields: [string, string][]) =>
	['label', 'value', 'basis'].every((f) => fields.some(([n]) => n === f));

/** A value for each union the report uses. A new union needs one here. */
const UNIONS: Record<string, () => unknown> = {
	SectionStatus: () => ({ kind: 'Done' }),
	// txhash V1: whom the words address, and a transaction entered by its hash.
	Perspective: () => ({ kind: 'Signer' }),
	Moment: () => ({ kind: 'BeforeMined' }),
	MinedStatus: () => ({ kind: 'Succeeded' }),
	MinedRole: () => ({ kind: 'OnChain' }),
	GasCheck: () => ({ kind: 'Same', gas: 21000 }),
	AbiStanding: () => ({ kind: 'Channel' }),
	Standing: () => ({ kind: 'Unattested' }),
	GistOperation: () => ({ kind: 'DelegateCall' }),
	GistStanding: () => ({ kind: 'Expired', at: '2026-01-01 00:00:00 UTC (1767225600)' }),
	ControlKind: () => ({ kind: 'Implementation' }),
	// Core round 18: control changes read from the run's events.
	ControlEventKind: () => ({ kind: 'OwnershipTransferred' }),
	// Core round 19: the run's balance changes, and how the run confirms a member.
	ChangeSign: () => ({ kind: 'Out' }),
	NamesFrom: () => ({ kind: 'Unnamed' }),
	GapReason: () => ({ kind: 'NoAnswer' }),
	AddressKind: () => ({ kind: 'Eoa' }),
	SafeEvidence: () => ({ kind: 'VersionCall' }),
	Provider: () => ({ kind: 'Blockscout' }),
	RunConfirmation: () => ({ kind: 'AsStated' }),
	AccountKind: () => ({ kind: 'Safe' }),
	GistKind: () => ({ kind: 'Allow' }),
	GistRole: () => ({ kind: 'Spender' }),
	GistSection: () => ({ kind: 'Risks' }),
	IdentityKind: () => ({ kind: 'ContractName' }),
	SourceStanding: () => ({ kind: 'Reproduced' }),
	ProfileStatus: () => ({ kind: 'Answered', url: '' }),
	CodeIdentity: () => ({ kind: 'Matches' }),
	PartyKnown: () => ({ kind: 'Unnamed' }),
	ProtocolNoteId: () => ({ kind: 'Permit2MovesOnlyWhatOwnersGrant' }),
	NeverWhy: () => ({ kind: 'Reverts' }),
	When: () => ({ kind: 'OnInclusion' }),
	NotYetReason: () => ({ kind: 'NotOwner' }),
	BriefId: () => ({ kind: 'Finding' }),
	BriefSlot: () => ({ kind: 'Text', role: { kind: 'Title' }, text: 'T' }),
	BriefCondition: () => ({ kind: 'InThisSimulation' }),
	// Contract 6 in the core (rounds 16–17).
	Grade: () => ({ kind: 'Fact' }),
	OverviewId: () => ({ kind: 'Unclear' }),
	HeadId: () => ({ kind: 'FactsOnly' }),
	Subject: () => ({ kind: 'Request' }),
	RowPart: () => ({ kind: 'Amount', text: '1' }),
	Claimant: () => ({ kind: 'Other' }),
	FlowKind: () => ({ kind: 'Pays' }),
	NotRunReason: () => ({ kind: 'NoNetwork' }),
	RevertKind: () => ({ kind: 'ErrorString' }),
	SkipReason: () => ({ kind: 'BadSignature' }),
	ValidationReason: () => ({ kind: 'Other' }),
	// Core round 31: a signature's cancel scheme.
	NonceScheme: () => ({ kind: 'PerOwner' }),
	DelegationState: () => ({ kind: 'NotRead' }),
	LaterState: () => ({ kind: 'Undetermined' }),
	ChangesState: () => ({ kind: 'NotRun' }),
	ArgNote: () => ({ kind: 'TheSender' }),
	// Core round 21: holdings' markers, typed details, row warnings and values, descriptor text.
	HoldingMarker: () => ({ kind: 'OnNoList', lists: [] }),
	Likeness: () => ({ kind: 'Same' }),
	StatementDetail: () => ({ kind: 'SignInNoExpiry' }),
	ReadingsWhen: () => ({ kind: 'Unknown' }),
	RowWarning: () => ({ kind: 'UnknownAddress' }),
	RowValue: () => ({ kind: 'Address', address: '0x' }),
	DecimalsFrom: () => ({ kind: 'TokenContract' }),
	DescribedValue: () => ({ kind: 'Rendered', text: 't', format: null }),
	TextAuthor: () => ({ kind: 'DescriptorPublisher', owner: null }),
	UndisplayedWhy: () => ({ kind: 'NotShown' }),
	// Lists, profiles, digests and the call views.
	ProfileRole: () => ({ kind: 'Named' }),
	ProfileField: () => ({ kind: 'Code' }),
	GoPlusAnswer: () => ({ kind: 'NoData' }),
	ListKind: () => ({ kind: 'BlockList' }),
	ListCoverage: () => ({ kind: 'OnNoList' }),
	ListLoad: () => ({ kind: 'NotLoaded', why: 'w' }),
	PartyTag: () => ({ kind: 'OnNoList' }),
	DescriptorView: () => ({ kind: 'NoDescriptor', why: 'w' }),
	AbiFrom: () => ({ kind: 'None' }),
	TokenFunction: () => ({ kind: 'Transfer' }),
	TokenNamedBy: () => ({ kind: 'ElumeTable', issuer: 'i' }),
	TemplateRole: () => ({ kind: 'Amount' }),
	UnitsFrom: () => ({ kind: 'Listed' }),
	// Core round 16: the request envelope, the chain's identity, the run's outcome, the inferences.
	SignMethod: () => ({ kind: 'EthSendTransaction' }),
	Broadcast: () => ({ kind: 'Sent' }),
	ChainNameSource: () => ({ kind: 'Directory' }),
	RunOutcome: () => ({ kind: 'Succeeds' }),
	Inference: () => ({ kind: 'RequestKind' }),
	// Core round 24: messages, and a comparison's units.
	MsgId: () => ({ kind: 'MethodNotStated' }),
	MsgValue: () => ({ kind: 'Ident', ident: 'x' }),
	MsgWord: () => ({ kind: 'NotSet' }),
	QuoteBy: () => ({ kind: 'Node' }),
	MsgSep: () => ({ kind: 'Comma' }),
	ComparedUnit: () => ({ kind: 'NamedOutput' }),
	// Core round 25: where an allowance a run used came from, why one is undetermined, a debt.
	AllowanceSource: () => ({ kind: 'Granted', call: 1 }),
	AllowanceUnread: () => ({ kind: 'NoAnswer' }),
	DebtRate: () => ({ kind: 'Variable' })
};

/**
 * Where each Finding list of the view model is shown. Lists named for risks
 * or unknowns must land in `risks` or `unknowns`; `evidence` means "only in
 * its evidence panel" (still swept into unknowns when Inconclusive).
 */
const PLACEMENT: Record<string, keyof Gathered | 'evidence' | 'grant' | 'card'> = {
	'Report.risks': 'risks',
	'Report.effects': 'effects',
	'Report.inferences': 'inferences',
	'ContractSection.risks': 'risks',
	'ContractSection.inferences': 'evidence',
	'ReadableSection.risks': 'risks',
	'ReadableSection.inferences': 'evidence',
	'SimulationSection.risks': 'risks',
	'SimulationSection.heuristics': 'heuristics',
	'SimulationSection.unsupported': 'unknowns',
	'SimulationSection.inferences': 'unknowns',
	'SignatureSection.risks': 'risks',
	'SignatureSection.effects': 'effects',
	'SignatureSection.unknowns': 'unknowns',
	'ChainView.findings': 'chain',
	'AppDataView.risks': 'risks',
	'AppDataView.undetermined': 'unknowns',
	'Hook.findings': 'hooks',
	'Grant.meaning': 'grant',
	// Why the summary's card has no items, or not all: shown in the card itself.
	'Gist.gaps': 'card',
	'Gist.pending': 'card',
	'Gist.refining': 'card'
};

/**
 * A report with every list holding one item, each statement with a unique
 * title, and `where` recording which list (Class.field) each title came from.
 */
function maximal(basis: unknown) {
	const classes = schema();
	const where = new Map<string, string>();
	const facts = new Map<string, string>();
	let n = 0;
	function make(type: string, path: string): unknown {
		const seq = /^Seq<(.+)>$/.exec(type);
		if (seq) return [make(seq[1], path)];
		const opt = /^Optional<(.+)>$/.exec(type);
		if (opt) return make(opt[1], path);
		if (type === 'str') return `s${n++}`;
		if (type === 'bool') return true;
		if (/^u?int\d+$/.test(type)) return 1;
		if (type === 'Basis') return basis;
		if (UNIONS[type]) return UNIONS[type]();
		const fields = classes.get(type);
		if (!fields) throw new Error(`no sample for ${type} (at ${path}): add it to UNIONS`);
		if (isFinding(fields)) {
			const title = `F${n++}`;
			where.set(title, path);
			return { title, detail: `d${title}`, basis };
		}
		if (isFact(fields)) {
			const label = `A${n++}`;
			facts.set(label, path);
			return { label, value: `v${label}`, basis };
		}
		const value: Record<string, unknown> = {};
		for (const [name, t] of fields) value[name] = make(t, `${type}.${name}`);
		return value;
	}
	return { report: make('Report', 'Report') as Report, where, facts };
}

describe('gather', () => {
	it('places every Finding list of the view model, and only known ones', () => {
		const { where } = maximal({ kind: 'Inference' });
		const lists = new Set(where.values());
		for (const list of lists) {
			expect(PLACEMENT, `${list} is not placed in the summary: add it to gather.ts`).toHaveProperty(
				[list]
			);
		}
	});

	it('lists named for risks or unknowns land in risks or unknowns', () => {
		for (const [list, bucket] of Object.entries(PLACEMENT)) {
			const field = list.split('.')[1];
			if (/risk/i.test(field)) expect(bucket, list).toBe('risks');
			if (/undetermined|unknown|unsupported/i.test(field)) expect(bucket, list).toBe('unknowns');
		}
	});

	it('every placed list reaches its place in the summary', () => {
		const { report, where } = maximal({ kind: 'Inference' });
		const g = gather(report);
		for (const [title, list] of where) {
			const bucket = PLACEMENT[list];
			if (bucket === 'evidence' || bucket === 'grant' || bucket === 'card') continue;
			const found = (g[bucket] as { title: string }[]).some((p) => p.title === title);
			expect(found, `${list} (${title}) does not reach gathered.${bucket}`).toBe(true);
		}
	});

	it('every statement whose basis is Inconclusive reaches what remains unknown', () => {
		const { report, where, facts } = maximal({ kind: 'Inconclusive', reason: 'r' });
		const g = gather(report);
		const titles = new Set(g.unknowns.map((u) => u.title));
		for (const [title, list] of [...where, ...facts]) {
			if (list.startsWith('Gist')) continue; // the card's own gaps, shown in the card
			// The layers restate every statement (Contract 6): the statement itself is checked.
			if (/^(Layer|LayerGroup|Overview|OverviewLine|OverviewPoint)\./.test(list)) continue;
			// A mined transaction's statements are restated in `Report.facts` (inspect/mod.rs),
			// where they are checked; the card shows them from `mined` (MinedLines).
			if (/^MinedStatement\./.test(list)) continue;
			expect(titles.has(title), `${list} (${title}) is Inconclusive but not in unknowns`).toBe(
				true
			);
		}
	});

	it('a section not finished or not checked is said', () => {
		const { report } = maximal({ kind: 'Inference' });
		const r = report as unknown as {
			contracts: { status: unknown }[];
			readable: { status: unknown }[];
			simulation: { status: unknown; skipped: unknown };
		};
		r.contracts[0].status = { kind: 'Pending', step: 'reading code' };
		r.readable[0].status = { kind: 'NoChain' };
		r.simulation.skipped = 'the transaction names no sender';
		const g = gather(report);
		expect(g.pending.map((p) => p.evText)).toContain('reading code');
		const said = g.notRun.map((x) => `${x.section}:${x.reason}:${x.what}`);
		expect(said).toContain(`${report.readable[0].title}:noChain:rendered`);
		expect(said).toContain('Simulation:skipped:simulated');
	});
});

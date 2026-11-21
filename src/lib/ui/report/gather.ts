/**
 * Groups the report's own statements under the five headings of the draft's
 * §7. Pure selection: every item is passed through as the core wrote it
 * (same title, detail and basis), nothing is reworded, merged, ranked or
 * dropped from its place in the evidence; an item may appear under a heading
 * *in addition to* its place in the evidence. Nothing here decides what an
 * item means: the lists it reads are the core's own (risks, effects, grants,
 * unknowns, unsupported, …), and the only test it applies to a basis is
 * "Inconclusive", the core's own word for "not determined".
 */
import type {
	Basis,
	ContractSection,
	Fact,
	Finding,
	ReadableSection,
	Report
} from '#lib/core/inspect.ts';
import type { EvAt } from './context.svelte.ts';
import type { Origin } from './FindingList.svelte';

type SectionStatus = ContractSection['status'];

/** A statement shown under a heading, with where it sits in the evidence. */
export interface Placed {
	title: string;
	detail: string;
	basis: Basis;
	at: EvAt;
	origin: Origin;
}

/** A section that did not run, or has not finished: said, never left out. */
export interface NotRun {
	section: string;
	/** Why: still running, no chain named, or skipped (with the core's reason in `evText`). */
	reason: 'pending' | 'noChain' | 'skipped';
	/** What did not happen to the section. */
	what: 'checked' | 'rendered' | 'simulated' | 'read';
	/** evidenceOf's label for it. */
	label: string;
	evText: string;
	origin: Origin;
	pending: boolean;
}

export const PANEL = {
	request: { panel: 'request', name: 'request', title: '' },
	signature: { panel: 'signature', name: 'signature', title: '' },
	chain: { panel: 'signature', name: 'chain', title: '' },
	appData: { panel: 'signature', name: 'appData', title: '' },
	simulation: { panel: 'simulation', name: 'simulation', title: '' },
	contract: (i: number, c: ContractSection): Origin => ({
		panel: `contract-${i}`,
		name: 'contract',
		title: c.title
	}),
	readable: (i: number, r: ReadableSection): Origin => ({
		panel: `readable-${i}`,
		name: 'readable',
		title: r.title
	})
} satisfies Record<string, Origin | ((i: number, s: never) => Origin)>;

const finding = (f: Finding, at: EvAt, origin: Origin): Placed => ({
	title: f.title,
	detail: f.detail,
	basis: f.basis,
	at,
	origin
});
const fact = (f: Fact, at: EvAt, origin: Origin): Placed => ({
	title: f.label,
	detail: f.value,
	basis: f.basis,
	at,
	origin
});

export interface Gathered {
	/** Every list the core files as potential risks, from every section. */
	risks: Placed[];
	/** The request's and the approved call's effects. */
	effects: Placed[];
	/** The simulation's heuristics (patterns worth a look, not findings). */
	heuristics: Placed[];
	/** The request's own inferences. */
	inferences: Placed[];
	/** What the chain shows about a signature. */
	chain: Placed[];
	/** Findings about an order's hooks. */
	hooks: Placed[];
	/** Everything not determined: the core's unknown lists and every Inconclusive item. */
	unknowns: Placed[];
	notRun: NotRun[];
	pending: NotRun[];
}

/** Every statement in the report, in report order, with where it sits. */
function everything(r: Report): { item: Finding | Fact; placed: Placed }[] {
	const all: { item: Finding | Fact; placed: Placed }[] = [];
	const F = (list: Finding[], at: EvAt, o: Origin) =>
		list.forEach((f) => all.push({ item: f, placed: finding(f, at, o) }));
	const A = (list: Fact[], at: EvAt, o: Origin) =>
		list.forEach((f) => all.push({ item: f, placed: fact(f, at, o) }));

	const req = { section: 'Request' };
	A(r.facts, req, PANEL.request);
	F(r.risks, req, PANEL.request);
	F(r.effects, req, PANEL.request);
	F(r.inferences, req, PANEL.request);
	r.contracts.forEach((c, i) => {
		const at = { section: c.title };
		const o = PANEL.contract(i, c);
		A(c.facts, at, o);
		F(c.risks, at, o);
		F(c.inferences, at, o);
	});
	r.readable.forEach((s, i) => {
		const at = { section: s.title };
		const o = PANEL.readable(i, s);
		A(s.facts, at, o);
		F(s.risks, at, o);
		F(s.inferences, at, o);
	});
	const sim = r.simulation;
	if (sim) {
		const at = { section: 'Simulation' };
		A(sim.facts, at, PANEL.simulation);
		F(sim.risks, at, PANEL.simulation);
		F(sim.heuristics, { section: 'Simulation', prefix: 'Heuristic: ' }, PANEL.simulation);
		F(sim.unsupported, at, PANEL.simulation);
		F(sim.inferences, at, PANEL.simulation);
	}
	const sig = r.signature;
	if (sig) {
		const at = { section: 'Signature' };
		A(sig.facts, at, PANEL.signature);
		for (const g of sig.grants) {
			const gat = { section: `Signature: ${g.title}` };
			A(g.rows, gat, PANEL.signature);
			F([g.meaning], gat, PANEL.signature);
		}
		F(sig.risks, at, PANEL.signature);
		F(sig.effects, at, PANEL.signature);
		F(sig.unknowns, at, PANEL.signature);
		if (sig.chain) {
			const cat = { section: 'Read from the chain' };
			A(sig.chain.facts, cat, PANEL.chain);
			F(sig.chain.findings, cat, PANEL.chain);
		}
		if (sig.app_data) {
			const app = sig.app_data;
			const aat = { section: 'App data' };
			A(app.requests, { section: 'App data', prefix: 'Asked outside: ' }, PANEL.appData);
			A(app.facts, aat, PANEL.appData);
			for (const h of app.hooks) {
				const label = `Hook ${h.phase === 'pre' ? 'before the trades' : h.phase === 'post' ? 'after the trades' : h.phase}`;
				F(h.findings, { section: 'App data', prefix: `${label}: ` }, PANEL.appData);
			}
			F(app.risks, aat, PANEL.appData);
			F(app.undetermined, aat, PANEL.appData);
		}
	}
	return all;
}

function status(
	out: Gathered,
	section: string,
	s: SectionStatus,
	what: NotRun['what'],
	origin: Origin
) {
	if (s.kind === 'NoChain') {
		out.notRun.push({
			section,
			reason: 'noChain',
			what,
			label: 'Not checked',
			evText: 'The request names no chain.',
			origin,
			pending: false
		});
	} else if (s.kind === 'Pending') {
		out.pending.push({
			section,
			reason: 'pending',
			what,
			label: 'Not finished',
			evText: s.step,
			origin,
			pending: true
		});
	}
}

export function gather(r: Report): Gathered {
	const out: Gathered = {
		risks: [],
		effects: [],
		heuristics: [],
		inferences: [],
		chain: [],
		hooks: [],
		unknowns: [],
		notRun: [],
		pending: []
	};
	const put = (bucket: Placed[], list: Finding[], at: EvAt, origin: Origin) =>
		list.forEach((f) => bucket.push(finding(f, at, origin)));
	const REQ = { section: 'Request' };
	const SIG = { section: 'Signature' };
	const SIM = { section: 'Simulation' };
	const APP = { section: 'App data' };
	const sim = r.simulation;
	const sig = r.signature;
	const app = sig?.app_data;

	// What it does now: the core's effect lists, then the simulation's heuristics.
	put(out.effects, r.effects, REQ, PANEL.request);
	if (sig) put(out.effects, sig.effects, SIG, PANEL.signature);
	if (sim) {
		put(out.heuristics, sim.heuristics, { ...SIM, prefix: 'Heuristic: ' }, PANEL.simulation);
	}
	put(out.inferences, r.inferences, REQ, PANEL.request);

	// Potential risks: every list the core files as risks, wherever it sits,
	// in report order (request, contracts, renderings, simulation, signature).
	put(out.risks, r.risks, REQ, PANEL.request);
	r.contracts.forEach((c, i) =>
		put(out.risks, c.risks, { section: c.title }, PANEL.contract(i, c))
	);
	r.readable.forEach((s, i) => put(out.risks, s.risks, { section: s.title }, PANEL.readable(i, s)));
	if (sim) put(out.risks, sim.risks, SIM, PANEL.simulation);
	if (sig) put(out.risks, sig.risks, SIG, PANEL.signature);
	if (app) put(out.risks, app.risks, APP, PANEL.appData);

	// What the chain shows about a signature, and an order's hooks.
	if (sig?.chain)
		put(out.chain, sig.chain.findings, { section: 'Read from the chain' }, PANEL.chain);
	if (app) {
		for (const h of app.hooks) {
			const label = `Hook ${h.phase === 'pre' ? 'before the trades' : h.phase === 'post' ? 'after the trades' : h.phase}`;
			put(out.hooks, h.findings, { ...APP, prefix: `${label}: ` }, PANEL.appData);
		}
	}

	// What remains unknown: the core's own unknown / undetermined / unsupported /
	// assumption lists first, then anything else whose basis is Inconclusive.
	const seen = new Set<Finding | Fact>();
	const unknown = (list: Finding[], at: EvAt, origin: Origin) =>
		list.forEach((f) => {
			seen.add(f);
			out.unknowns.push(finding(f, at, origin));
		});
	if (sig) unknown(sig.unknowns, SIG, PANEL.signature);
	if (app) unknown(app.undetermined, APP, PANEL.appData);
	if (sim) {
		unknown(sim.unsupported, SIM, PANEL.simulation);
		unknown(sim.inferences, SIM, PANEL.simulation);
	}
	for (const { item, placed } of everything(r)) {
		if (item.basis.kind === 'Inconclusive' && !seen.has(item)) {
			seen.add(item);
			out.unknowns.push(placed);
		}
	}

	// Sections that did not run, or have not finished.
	r.contracts.forEach((c, i) => status(out, c.title, c.status, 'checked', PANEL.contract(i, c)));
	r.readable.forEach((s, i) => status(out, s.title, s.status, 'rendered', PANEL.readable(i, s)));
	if (sim?.skipped) {
		out.notRun.push({
			section: 'Simulation',
			reason: 'skipped',
			what: 'simulated',
			label: 'Not simulated',
			evText: sim.skipped,
			origin: PANEL.simulation,
			pending: false
		});
	} else if (sim) {
		status(out, 'Simulation', sim.status, 'simulated', PANEL.simulation);
	}
	const chain = sig?.chain;
	if (chain?.skipped) {
		out.notRun.push({
			section: 'Read from the chain',
			reason: 'skipped',
			what: 'read',
			label: 'Not read',
			evText: chain.skipped,
			origin: PANEL.chain,
			pending: false
		});
	} else if (chain) {
		status(out, 'Read from the chain', chain.status, 'read', PANEL.chain);
	}
	if (app) status(out, 'App data', app.status, 'read', PANEL.appData);
	return out;
}

/** Whether any part of the report is still being filled in. */
export function pendingCount(r: Report): number {
	return gather(r).pending.length;
}

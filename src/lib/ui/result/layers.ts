/**
 * Contract 6: the four layers (and what is not known), as rows. A statement
 * lives in exactly one layer — the one its basis says: Verified / Rpc → facts;
 * Simulated → simulation; Claim → declarations; Inference → interpretation;
 * Inconclusive → not known. Layers never borrow from each other.
 *
 * Until the core sends `Report.layers`, this reads the report's own
 * statements and files them by their basis (nothing is worded here: labels,
 * values, titles and details are the core's). When `Report.layers` arrives,
 * `layersOf` returns it as is.
 */
import type { Basis, Report } from '#lib/core/inspect.ts';
import { briefOf, short4, tag } from '#lib/brief/index.ts';
import { unhandled } from '#lib/brief/never.ts';
import { gradeOfCore, keyOf } from './overview.ts';
import type { Grade } from './words.ts';
import type { StatementDetail } from './details.ts';
import { msgOf, type Msg } from '../msg/types.ts';
import { msgText } from '../msg/render.ts';
import type { LangKey } from '#lib/locale/registry.ts';

export const LAYERS = ['facts', 'simulation', 'declarations', 'interpretation', 'unknown'] as const;
export type LayerKey = (typeof LAYERS)[number];

export interface Row {
	/** Stable within the report: the layer, the subject and the statement. */
	id: string;
	/** A fact's label, or a finding's title. */
	label: string;
	/** A fact's value (absent for a finding). */
	value: string | null;
	/** A finding's detail (shown on tap). */
	detail: string | null;
	basis: Basis;
	/** The single most consequential kind of statement: marked at its row (no separate list). */
	notable: boolean;
	/** True of every request of its kind: one quiet line at the bottom of the layer. */
	generic: boolean;
	/** The report statement it is (for highlighting from the overview). */
	title: string;
	/** The label is already in the reader's language (said by the interface, not the core). */
	local?: boolean;
	/** The core's grade for it (absent: not established). */
	grade?: Grade | null;
	/** An RPC's answer: a fact as the RPC returned it, not proven. */
	asRpc?: boolean;
	/** Who states it (a declaration), as the core names the claimant. */
	claimant?: string | null;
	/** A decoded call's arguments. */
	args?: GistArgLike[];
	/** A provider's or a list's answer on an inspection of a past block: asked today, not then. */
	answered?: Answered | null;
	/** The core's typed detail (core round 21): worded here, in place of its English sentence. */
	typed?: StatementDetail | null;
	/** The statement's own title, as the core keys it (for a fixed detail's words). */
	coreTitle?: string;
	/** The core's message (core round 24): worded by `src/lib/ui/msg`, in place of its English. */
	msg?: Msg | null;
	/**
	 * The label is a third party's words, shown quoted as they are (an ERC-7730 descriptor's intent
	 * heading its rendering): never looked up as one of the core's titles.
	 */
	quotedLabel?: boolean;
	/** The label as the core's message (core round 26: its titles are messages too). */
	labelMsg?: Msg | null;
}

/**
 * When a provider or a list answered (`StatementRef.answered_at`, unix seconds, where known) on an
 * inspection pinned to a past block (`answered_after_block`): "answered today, not at block N".
 */
export interface Answered {
	at: number | null;
	after: string;
}

export interface GistArgLike {
	name: string;
	ty: string;
	value: string;
	note?: unknown;
}

export interface Group {
	subject: string;
	/** What to call it: a contract's name, or its short address (null: the subject's own word). */
	name: string | null;
	/** A call's section title as its message (`{part}: {address} on chain {chain}`): its heading. */
	headingMsg?: Msg | null;
	/** How many rows are shown before "more" (the core's `essential`). */
	essential?: number;
	rows: Row[];
}

/**
 * A call group's heading from its section title's message (`{part}: {address} on chain {chain}`):
 * the part in `code`, the address and the chain as their slots carry them; null where the title
 * is not that message.
 */
export function callHeadingOf(
	m: Msg | null | undefined,
	code: LangKey,
	intl: string
): { what: string; address: string; chain: string | null } | null {
	if (!m || (m.id.kind !== 'TitlePartOnChain' && m.id.kind !== 'TitlePartAt')) return null;
	const slot = (n: string) => m.slots.find((s) => s.name === n)?.value;
	const part = slot('part');
	const address = slot('address');
	const chain = slot('chain');
	if (part?.kind !== 'Nested' || address?.kind !== 'Address') return null;
	return {
		what: msgText(part.msg, code, intl),
		address: address.address,
		chain: chain?.kind === 'Ident' ? chain.ident : null
	};
}

export interface Layer {
	key: LayerKey;
	/** The core's one-line conclusion, when it gives one. */
	headline: string | null;
	/** The core's headline line (rendered by the head templates). */
	head?: unknown;
	groups: Group[];
	generic: Row[];
	count: number;
}

/** Where a statement belongs, by its basis. */
export function layerOfBasis(b: Basis | null | undefined): LayerKey {
	if (!b) return 'unknown';
	switch (b.kind) {
		case 'Verified':
		case 'Rpc':
			return 'facts';
		case 'Simulated':
			return 'simulation';
		case 'Claim':
			return 'declarations';
		case 'Inference':
			return 'interpretation';
		case 'Inconclusive':
			return 'unknown';
		default:
			return unhandled(b, 'unknown');
	}
}

type Statement = {
	label?: string;
	title?: string;
	value?: string;
	detail?: string;
	basis: Basis;
	typed?: StatementDetail | null;
	msg?: unknown;
};

/** The core's layers when it sends them; else the report's statements, filed by basis. */
export function layersOf(report: Report): Record<LayerKey, Layer> {
	const core = coreLayers(report);
	if (core) return core;

	const brief = briefOf(report);
	const generic = new Set<string>();
	const notable = new Set<string>();
	for (const l of brief?.watch ?? []) {
		for (const s of l.sources ?? []) (l.generic ? generic : notable).add(s.title);
	}
	for (const f of report.risks ?? []) notable.add(f.title);

	const out = Object.fromEntries(
		LAYERS.map((k) => [k, { key: k, headline: null, groups: [], generic: [], count: 0 }])
	) as unknown as Record<LayerKey, Layer>;
	const seen = new Set<string>();
	const names = new Map<string, string>();
	const add = (subject: string, st: Statement, layer = layerOfBasis(st.basis)) => {
		const title = st.label ?? st.title ?? '';
		const id = `${layer}:${subject}:${title}:${st.value ?? ''}`;
		if (!title || seen.has(id)) return;
		seen.add(id);
		const row: Row = {
			id,
			label: title,
			value: st.value ?? null,
			detail: st.detail ?? null,
			basis: st.basis,
			notable: notable.has(title),
			generic: generic.has(title),
			title,
			typed: st.typed ?? null,
			coreTitle: title,
			msg: msgOf(st)
		};
		const L = out[layer];
		L.count++;
		if (row.generic) {
			L.generic.push(row);
			return;
		}
		let g = L.groups.find((x) => x.subject === subject);
		if (!g) L.groups.push((g = { subject, name: names.get(subject) ?? null, rows: [] }));
		// Notable rows first within their subject; the core's order otherwise.
		if (row.notable) g.rows.splice(g.rows.filter((r) => r.notable).length, 0, row);
		else g.rows.push(row);
	};
	const each = (subject: string, list: readonly Statement[] | null | undefined) =>
		(list ?? []).forEach((s) => add(subject, s));

	const REQUEST = 'request';
	each(REQUEST, report.facts);
	each(REQUEST, report.risks);
	each(REQUEST, report.effects);
	each(REQUEST, report.inferences);
	for (const c of report.contracts ?? []) {
		const card = c.card ?? c.delegate_card;
		if (card) names.set(c.title, card.name?.name || short4(card.address));
		// The decoded call: by how its signature is known (reproduced: a fact; a channel's or a
		// listed protocol's interface: a declaration; a database guess: an inference).
		if (c.call) {
			const how = tag(c.call.standing);
			const layer: LayerKey =
				how === 'Reproduced' ? 'facts' : how === 'Database' ? 'interpretation' : 'declarations';
			const basis = {
				kind: layer === 'facts' ? 'Verified' : layer === 'declarations' ? 'Claim' : 'Inference'
			} as Basis;
			add(c.title, { label: 'Function', value: c.call.signature, basis }, layer);
			for (const r of c.call.rows ?? [])
				add(
					c.title,
					{ label: r.name || r.ty, value: r.value, detail: r.note ?? undefined, basis },
					layer
				);
		}
		each(c.title, c.facts);
		each(c.title, c.risks);
		each(c.title, c.inferences);
	}
	for (const r of report.readable ?? []) {
		each(r.title, r.facts);
		each(r.title, r.risks);
		each(r.title, r.inferences);
	}
	const sim = report.simulation;
	if (sim) {
		const SIM = 'simulation';
		each(SIM, sim.facts);
		for (const c of sim.observed ?? [])
			add(SIM, { label: c.asset, value: c.change, basis: c.basis, detail: c.account });
		each(SIM, sim.risks);
		each(SIM, sim.heuristics);
		each(SIM, sim.unsupported);
		each(SIM, sim.inferences);
	}
	const sig = report.signature;
	if (sig) {
		const SIG = 'signature';
		each(SIG, sig.facts);
		each(SIG, sig.risks);
		each(SIG, sig.effects);
		each(SIG, sig.unknowns);
		each('chain', sig.chain?.facts);
		each('chain', sig.chain?.findings);
	}
	each('gaps', report.gist?.gaps);
	return out;
}

interface CoreRef {
	key: { section?: unknown; title?: unknown; within?: unknown; nth?: unknown };
	label: string;
	value: string;
	basis: Basis;
	grade?: unknown;
	as_rpc_returned?: boolean;
	claimant?: unknown;
	notable?: boolean;
	generic?: boolean;
	args?: GistArgLike[];
	answered_at?: unknown;
	answered_after_block?: unknown;
	typed?: StatementDetail | null;
	msg?: unknown;
}
interface CoreLayer {
	headline: unknown;
	groups: { subject: unknown; essential: CoreRef[]; more: CoreRef[] }[];
	generic: CoreRef[];
}

/** The core's layers (Contract 6, round 17): its groups, essential rows and generic line as sent. */
function coreLayers(report: Report): Record<LayerKey, Layer> | null {
	const own = (report as { layers?: Record<LayerKey, CoreLayer> | null }).layers;
	if (!own || typeof own !== 'object' || !own.facts?.groups) return null;
	const names = new Map<string, string>();
	for (const c of report.contracts ?? []) {
		const card = c.card ?? c.delegate_card;
		if (card) {
			names.set(card.address.toLowerCase(), card.name?.name || short4(card.address));
			names.set(c.title, card.name?.name || short4(card.address));
		}
	}
	const subjectOf = (
		s: unknown
	): { subject: string; name: string | null; headingMsg?: Msg | null } => {
		const k = tag(s);
		const v = s as { title?: string; title_msg?: Msg | null; address?: string; asset?: string };
		if (k === 'Call')
			return {
				subject: v.title ?? 'call',
				name: names.get(v.title ?? '') ?? null,
				headingMsg: v.title_msg ?? null
			};
		if (k === 'Party')
			return {
				subject: `party:${v.address}`,
				name: names.get((v.address ?? '').toLowerCase()) ?? short4(v.address ?? '')
			};
		if (k === 'Token') return { subject: `token:${v.asset}`, name: v.asset ?? null };
		return { subject: k === 'Run' ? 'simulation' : 'request', name: null };
	};
	const rowOf =
		(layer: LayerKey) =>
		(r: CoreRef): Row => {
			const key = keyOf(r.key);
			return {
				id: `${layer}:${key}`,
				label: r.label,
				value: r.value || null,
				detail: null,
				basis: r.basis,
				notable: !!r.notable,
				generic: !!r.generic,
				title: key,
				grade: gradeOfCore(r.grade),
				asRpc: !!r.as_rpc_returned,
				claimant: r.claimant ? tag(r.claimant) : null,
				args: r.args?.length ? r.args : undefined,
				answered: answeredOfRef(r),
				// Its typed detail (core round 21), worded by the shell in place of its English.
				typed: r.typed ?? null,
				coreTitle: typeof r.key.title === 'string' ? r.key.title : r.label,
				// Its message (core round 24), worded by the shell in place of its English.
				msg: msgOf(r),
				labelMsg: (r as { label_msg?: Msg | null }).label_msg ?? null,
				// A descriptor's rendering is headed by the descriptor's own intent.
				...(tag(r.key.section) === 'ReadableDisplay' ? { quotedLabel: true } : {})
			};
		};
	return Object.fromEntries(
		LAYERS.map((k) => {
			const L = own[k];
			const row = rowOf(k);
			const groups: Group[] = (L?.groups ?? []).map((g) => {
				const rows = [...g.essential.map(row), ...g.more.map(row)];
				return { ...subjectOf(g.subject), rows, essential: g.essential.length };
			});
			const generic = (L?.generic ?? []).map(row);
			return [
				k,
				{
					key: k,
					headline: null,
					head: L?.headline ?? null,
					groups,
					generic,
					count: groups.reduce((n, g) => n + g.rows.length, 0) + generic.length
				}
			];
		})
	) as unknown as Record<LayerKey, Layer>;
}

const answeredOfRef = (r: CoreRef): Answered | null =>
	r.answered_after_block == null
		? null
		: {
				at: r.answered_at == null ? null : Number(r.answered_at),
				after: String(r.answered_after_block)
			};

/**
 * What the lists and the providers (Blockscout, GoPlus) answered for an address on an inspection
 * of a past block, read from its rows (`lists` / `profile` statements of its card): null when
 * they answered for that block, or not at all.
 */
export function answeredOf(
	report: Report,
	address: string | null | undefined
): { lists: Answered | null; profile: Answered | null } {
	const out = { lists: null as Answered | null, profile: null as Answered | null };
	const own = (report as unknown as { layers?: Record<string, CoreLayer> | null }).layers;
	if (!address || !own) return out;
	const key = address.toLowerCase();
	for (const L of Object.values(own)) {
		const refs = [
			...(L?.groups ?? []).flatMap((g) => [...g.essential, ...g.more]),
			...(L?.generic ?? [])
		];
		for (const r of refs) {
			const title = String(r.key?.title ?? '');
			if (title !== 'lists' && title !== 'profile') continue;
			const within = String(r.key?.within ?? '').toLowerCase();
			if (!within.includes(key)) continue;
			const a = answeredOfRef(r);
			// The list's own fetch time where it is known.
			if (a && (!out[title] || (out[title]!.at == null && a.at != null))) out[title] = a;
		}
	}
	return out;
}

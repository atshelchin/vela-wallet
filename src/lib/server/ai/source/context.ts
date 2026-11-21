/**
 * The `[SOURCE]` context of an explanation: for the contracts a report says
 * were called (the implementation behind a proxy), their verified sources
 * fetched from the channel the report names, sliced to what the call runs, as
 * evidence items S1, S2… a line can cite. Only addresses the report names; at
 * most three contracts; one deadline for every fetch. A source that cannot be
 * had is an item saying why, and the explanation goes on without it.
 */
import type { EvidenceItem } from '#lib/explain/types.ts';
import { fetchSource, type ContractSource, type Fetched } from './fetch.ts';
import { rangeOf, render, sliceSource, type SourceSlice } from './slice.ts';
import { keys, type SourceStore } from './store.ts';

export interface SourceOptions {
	fetch: typeof fetch;
	store?: SourceStore;
	/** One deadline for every fetch (default 8 s). */
	timeoutMs?: number;
	/** Tokens of source code per contract (default 20k). */
	budgetTokens?: number;
	maxContracts?: number;
	maxDepth?: number;
}

/** A request-independent, verified reading of what a function does, cites as source ranges. */
export interface Reading {
	sentences: { text: string; ranges: string[] }[];
	model: string;
}

export interface SourceSection {
	address: string;
	/** The proxy it was reached through, when the code is an implementation's. */
	via: string | null;
	chainId: string;
	signature: string;
	channel: string;
	/** "as Sourcify serves it, not reproduced here", or "reproduced here". */
	standing: string;
	name: string;
	target: string;
	matchId: string;
	slice: SourceSlice | null;
	/** Why there is no source, when there is none. */
	error: string | null;
	/** The S-ids of its pieces, in order, with their ranges and rank (0 the called function, 1–1.5 its modifiers and revert sites, deeper callees after). */
	pieces: { id: string; range: string; what: string; rank: number }[];
	/** The cached reading, when there is one. */
	reading: Reading | null;
}

export interface SourceContext {
	items: EvidenceItem[];
	sections: SourceSection[];
	/** Time spent fetching (ms). */
	ms: number;
	/** What the server sent, per fetch: the channel, the chain id and the address. */
	sent: string[];
	/** Fetches actually made (cache hits not counted). */
	fetched: number;
}

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown) => (typeof x === 'string' ? x : '');
const kind = (x: unknown) => (isObj(x) ? str(x.kind) : str(x));
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

const resultOf = (view: unknown): Obj | null => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	return isObj(r) && r.kind === 'Classified' && isObj(r.value) ? r.value : null;
};

interface Target {
	address: string;
	via: string | null;
	chainId: string;
	signature: string;
	channel: string;
	standing: string;
	name: string;
}

const standingOf = (s: unknown, channel: string) =>
	kind(s) === 'Reproduced'
		? `reproduced here from ${channel}'s sources (compiled and matched to the code on chain)`
		: `as ${channel} serves it, not reproduced here`;

/** A sent transaction's From and To (lower case), when the signer calls the contract itself. */
function directOf(view: unknown): { from: string; to: string } | null {
	const report = resultOf(view);
	if (!report || report.method !== 'eth_sendTransaction') return null;
	const fact = (label: string) =>
		str((list(report.facts).find((f) => isObj(f) && f.label === label) as Obj | undefined)?.value);
	const from = fact('From').toLowerCase();
	const to = fact('To').toLowerCase();
	return /^0x[0-9a-f]{40}$/.test(from) && /^0x[0-9a-f]{40}$/.test(to) ? { from, to } : null;
}

/** The contracts whose sources say what this request runs, in the report's order. */
export function targetsOf(view: unknown): Target[] {
	const report = resultOf(view);
	if (!report) return [];
	const v = view as Obj;
	const out: Target[] = [];
	for (const c of list(report.contracts)) {
		if (!isObj(c) || !isObj(c.card) || !isObj(c.call)) continue;
		const signature = str(c.call.signature);
		const card = c.card;
		const address = str(card.address);
		if (!signature || !/^0x[0-9a-fA-F]{40}$/.test(address)) continue;
		const chainId = str(v.chain) || /on chain (\d+)/.exec(str(c.title))?.[1] || '';
		if (!chainId) continue;
		const sourcesFact = list(c.facts).find((f) => isObj(f) && f.label === 'Sources') as
			Obj | undefined;
		const named = /\bon (Sourcify|Blockscout)\b/.exec(str(sourcesFact?.value))?.[1];
		const proxy = isObj(card.proxy) ? card.proxy : null;
		const implementation = proxy && str(proxy.implementation);
		if (implementation && /^0x[0-9a-fA-F]{40}$/.test(implementation)) {
			const s = proxy.implementation_source;
			const channel = kind(s) === 'ChannelSays' && isObj(s) ? str(s.channel) : named || 'Sourcify';
			if (kind(s) === 'ChannelSays' || kind(s) === 'Reproduced') {
				out.push({
					address: implementation,
					via: address,
					chainId,
					signature,
					channel,
					standing: standingOf(s, channel),
					name: isObj(proxy.implementation_name) ? str(proxy.implementation_name.name) : ''
				});
				continue;
			}
		}
		const s = card.source;
		if (kind(s) === 'NotFound') {
			// No channel has its source: said, not fetched.
			out.push({
				address,
				via: null,
				chainId,
				signature,
				channel: '',
				standing: 'no verified source on the channels asked',
				name: isObj(card.name) ? str(card.name.name) : ''
			});
			continue;
		}
		if (kind(s) !== 'ChannelSays' && kind(s) !== 'Reproduced') continue;
		const channel = isObj(s) && str(s.channel) ? str(s.channel) : named || 'Sourcify';
		out.push({
			address,
			via: null,
			chainId,
			signature,
			channel,
			standing: standingOf(s, channel),
			name: isObj(card.name) ? str(card.name.name) : ''
		});
	}
	const seen = new Set<string>();
	return out.filter((t) => {
		const k = `${t.address.toLowerCase()}:${t.signature}`;
		if (seen.has(k)) return false;
		seen.add(k);
		return true;
	});
}

/** The run's revert: a custom error's selector or an Error(string) reason, from the Outcome fact. */
export function revertOf(view: unknown): { selector?: string; reason?: string } | undefined {
	const report = resultOf(view);
	const sim = report && isObj(report.simulation) ? report.simulation : null;
	const outcome = list(sim?.facts).find((f) => isObj(f) && f.label === 'Outcome') as
		Obj | undefined;
	const text = str(outcome?.value);
	if (!/^reverts/.test(text)) return undefined;
	// "custom error 0x969bf728", or decoded: "custom error NothingToClaim() (0x969bf728, …)".
	const custom = /custom error (?:[A-Za-z_]\w*\([^)]*\)\s*\()?(0x[0-9a-fA-F]{8})/.exec(text)?.[1];
	if (custom) return { selector: custom.toLowerCase() };
	const reason = /Error\("((?:[^"\\]|\\.)*)"\)/.exec(text)?.[1];
	return reason ? { reason } : undefined;
}

async function sourceOf(
	t: Target,
	o: SourceOptions,
	signal: AbortSignal,
	counter: { n: number }
): Promise<Fetched> {
	if (!t.channel)
		return { ok: false, reason: 'no channel the report asked has verified sources for it' };
	const key = keys.source(t.chainId, t.address, t.channel);
	const cached = await o.store?.get<ContractSource>(key);
	if (cached) return { ok: true, source: cached };
	counter.n++;
	const got = await fetchSource(t.chainId, t.address, t.channel, o.fetch, signal);
	// Sources can be re-verified: an hour, then fetched again.
	if (got.ok) await o.store?.put(key, got.source, 3600_000);
	return got;
}

/** Fetch, slice and number the sources a report's calls run. Never throws. */
export async function sourceContextFor(view: unknown, o: SourceOptions): Promise<SourceContext> {
	const started = Date.now();
	const targets = targetsOf(view).slice(0, o.maxContracts ?? 3);
	const revert = revertOf(view);
	const signal = AbortSignal.timeout(o.timeoutMs ?? 8_000);
	const counter = { n: 0 };
	const fetched = await Promise.all(
		targets.map((t) =>
			sourceOf(t, o, signal, counter).catch((): Fetched => ({
				ok: false,
				reason: 'could not be read'
			}))
		)
	);
	const direct = directOf(view);
	const items: EvidenceItem[] = [];
	const sections: SourceSection[] = [];
	let n = 0;
	const sid = () => `S${++n}`;
	for (const [k, t] of targets.entries()) {
		const got = fetched[k];
		const where = `${t.name || 'contract'} at ${t.address}${t.via ? ` (the implementation behind the proxy ${t.via})` : ''}`;
		const section: SourceSection = {
			address: t.address,
			via: t.via,
			chainId: t.chainId,
			signature: t.signature,
			channel: t.channel,
			standing: t.standing,
			name: t.name,
			target: '',
			matchId: '',
			slice: null,
			error: null,
			pieces: [],
			reading: null
		};
		sections.push(section);
		if (!got.ok) {
			section.error = got.reason;
			items.push({
				id: sid(),
				group: 'source',
				section: `Source: ${where}`,
				label: 'Source not available',
				text: t.channel
					? `The source code of ${where} could not be had from ${t.channel}: ${got.reason}.`
					: `The source code of ${where} is not known: ${got.reason}.`,
				basis: 'Inconclusive',
				basisDetail: got.reason
			});
			continue;
		}
		const src = got.source;
		section.name = src.name || t.name;
		section.target = src.target;
		section.matchId = src.matchId;
		// The revert is looked for in every contract (the first that defines it shows its sites).
		const slice = sliceSource(src, {
			signature: t.signature,
			revert,
			budgetTokens: o.budgetTokens ?? 20_000,
			maxDepth: o.maxDepth ?? 3
		});
		section.slice = slice;
		const head = `Source: ${section.name || 'contract'} at ${t.address}${t.via ? ` (behind the proxy ${t.via})` : ''}, ${src.target || src.name}, ${t.standing}`;
		if (slice.revertError) {
			const e = slice.revertError;
			items.push({
				id: sid(),
				group: 'source',
				section: head,
				label: 'The revert, decoded',
				text:
					e.selector === '0x08c379a0'
						? `The run's revert reason "${e.name}" is raised at ${e.sites} site(s) in these sources.`
						: `The run's revert data ${e.selector} is the selector of ${e.signature}: computed here (keccak-256) from the errors of the ABI ${t.channel} serves; ${e.sites} site(s) in these sources revert with it.`,
				basis: 'Inference',
				basisDetail: `selector computed here; the ABI is ${t.channel}'s`
			});
		}
		for (const p of slice.pieces) {
			const id = sid();
			const range = rangeOf(p);
			section.pieces.push({ id, range, what: p.what, rank: p.rank });
			items.push({
				id,
				group: 'source',
				section: head,
				label: `${p.what} — ${range}`,
				text: render(src, p),
				basis: 'Inference',
				basisDetail: `a reading of source code ${t.standing}`
			});
		}
		// A transaction straight to this contract: its caller is the signer.
		if (direct && (t.via ?? t.address).toLowerCase() === direct.to) {
			items.push({
				id: sid(),
				group: 'source',
				section: head,
				label: 'Who calls it',
				text: `The request is a transaction from ${direct.from} (the signer) to ${direct.to} itself, so msg.sender in the called function is the signer.`,
				basis: 'Inference',
				basisDetail: "from the request's From and To"
			});
		}
		const gaps = [
			slice.notFound,
			slice.cut.length ? `left out for length or depth: ${slice.cut.join('; ')}` : '',
			slice.unresolved.length
				? `calls not resolved within these sources (external contracts or interfaces, not read): ${slice.unresolved.join(', ')}`
				: ''
		].filter(Boolean);
		if (gaps.length) {
			items.push({
				id: sid(),
				group: 'source',
				section: head,
				label: 'What this slice does not show',
				text: gaps.join('. '),
				basis: 'Inconclusive',
				basisDetail: 'not read here'
			});
		}
		const reading = await o.store?.get<Reading>(
			keys.reading(t.chainId, t.address, src.matchId, t.signature)
		);
		if (reading) section.reading = reading;
	}
	return {
		items,
		sections,
		ms: Date.now() - started,
		sent: targets.map((t) => `${t.channel}: chain ${t.chainId}, ${t.address}`),
		fetched: counter.n
	};
}

/** A reading's ranges as this request's S-ids (the piece holding each range's first line). */
export function readingCites(section: SourceSection, ranges: string[]): string[] {
	const ids = new Set<string>();
	for (const r of ranges) {
		const m = /^(.*):(\d+)/.exec(r);
		if (!m) continue;
		const [, file, line] = m;
		for (const p of section.pieces) {
			const pm = /^(.*):(.*)$/.exec(p.range);
			if (!pm || pm[1] !== file) continue;
			const holds = pm[2].split(',').some((run) => {
				const [a, b] = run.split('-').map(Number);
				return Number(line) >= a && Number(line) <= (b || a);
			});
			if (holds) ids.add(p.id);
		}
	}
	return [...ids];
}

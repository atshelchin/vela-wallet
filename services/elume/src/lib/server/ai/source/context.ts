/**
 * The `[SOURCE]` context of an explanation: for the contracts a report says
 * were called (the implementation behind a proxy), their verified sources
 * fetched from the channel the report names, sliced to what the call runs, as
 * evidence items S1, S2… a line can cite. Only addresses the report names; at
 * most three contracts; one deadline for every fetch. A source that cannot be
 * had is an item saying why, and the explanation goes on without it.
 */
import type { EvidenceItem } from '#lib/explain/types.ts';
import { literal } from '#lib/explain/regex.ts';
import {
	answersOf,
	calledContractsOf,
	readableCallsOf,
	T4_WHAT,
	TOPIC_OPAQUE,
	TOPIC_POWER
} from '#lib/explain/skip.ts';
import { overviewOf } from '#lib/explain/evidence.ts';
import { fetchSource, type ContractSource, type Fetched } from './fetch.ts';
import { keccak256, selectorOf } from './keccak.ts';
import {
	fallbackDelegateOf,
	rangeOf,
	render,
	sliceSource,
	type SliceRequest,
	type SourceSlice
} from './slice.ts';
import { parseSources } from './solidity.ts';
import { callerChecks, storedCallerChecks } from '../topics.ts';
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
	/**
	 * An `eth_call` on the request's chain (the server's own RPC), for the one read a source
	 * cannot answer: where a fallback hands calls on (a public immutable such as Compound III's
	 * `extensionDelegate()`). Returns the 32-byte result, or null. Absent: not followed.
	 */
	rpc?: (chainId: string, call: { to: string; data: string }) => Promise<string | null>;
	/** Also read the code a grant or a handover gives power to (T3), and a typed-data verifier (T4). Default true. */
	parties?: boolean;
}

/**
 * Why a section was read: the contract the request calls, the extension its fallback hands
 * the call to, the party a grant or handover gives power to (T3), or the contract that
 * verifies a typed-data signature (T4).
 */
export type SectionRole = 'called' | 'extension' | 'party' | 'verifying';

/** A request-independent, verified reading of what a function does, cites as source ranges. */
export interface Reading {
	sentences: { text: string; ranges: string[] }[];
	model: string;
}

export interface SourceSection {
	/** Why it was read; absent (a recording made before roles): the called contract. */
	role?: SectionRole;
	/**
	 * A party whose code will run AS an account (a delegatecall target, a new implementation,
	 * a 7702 delegate): the assets it moves are that account's, its storage is that account's.
	 */
	runsAs?: { account: string; kind: 'Safe' | 'account' };
	/** A party's caller checks (`msg.sender == x`) in its slice, and whether x is stored (not fixed in the code). */
	callers?: { checked: boolean; stored: boolean };
	/** In a batch of calls: the calls (1-based) that run this code; absent: not a batch. */
	calls?: number[];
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
	role: SectionRole;
	/** In a batch of calls: the calls (1-based) that run this code. */
	calls?: number[];
	runsAs?: SourceSection['runsAs'];
	/** No call to look up: the entry points to slice instead (a party's, a verifier's). */
	entries?: SliceRequest['entries'];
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
	const batch = isObj(report.overview) && list((report.overview as Obj).calls).length > 0;
	for (const c of list(report.contracts)) {
		if (!isObj(c) || !isObj(c.card) || !isObj(c.call)) continue;
		const signature = str(c.call.signature);
		const card = c.card;
		const address = str(card.address);
		if (!signature || !/^0x[0-9a-fA-F]{40}$/.test(address)) continue;
		const chainId = str(v.chain) || /on chain (\d+)/.exec(str(c.title))?.[1] || '';
		if (!chainId) continue;
		// In a batch of calls, which call this is (1-based).
		const k =
			typeof c.batch_call === 'number'
				? c.batch_call
				: Number(/(?:^Call |› call )(\d+)\b/.exec(str(c.title))?.[1] ?? NaN);
		const inBatch = batch && Number.isFinite(k) ? { calls: [k] } : {};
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
					role: 'called',
					...inBatch,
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
				role: 'called',
				...inBatch,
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
			role: 'called',
			...inBatch,
			address,
			via: null,
			chainId,
			signature,
			channel,
			standing: standingOf(s, channel),
			name: isObj(card.name) ? str(card.name.name) : ''
		});
	}
	// The same code run by several calls of a batch: read once, for each of them.
	const seen = new Map<string, Target>();
	const unique = out.filter((t) => {
		const k = `${t.address.toLowerCase()}:${t.signature}`;
		const first = seen.get(k);
		if (first) {
			if (t.calls) first.calls = [...new Set([...(first.calls ?? []), ...t.calls])];
			return false;
		}
		seen.set(k, t);
		return true;
	});
	if (!batch) return unique;
	// A batch: the calls a line can be about first (no reading on the card, then any whose source
	// says more than the card's token reading), the standard token calls last; the cap
	// (`maxContracts`) keeps the first.
	const o = overviewOf(view as never);
	const answers = o ? answersOf(o) : [];
	const readable = new Set(
		o ? readableCallsOf(view, o).flatMap((c) => (c.call === null ? [] : [c.call])) : []
	);
	const rank = (t: Target) => {
		const ks = t.calls ?? [];
		if (ks.some((k) => TOPIC_OPAQUE.has(answers[k - 1]?.line.id ?? ''))) return 0;
		if (ks.some((k) => readable.has(k))) return 1;
		return 2;
	};
	return unique
		.map((t, i) => ({ t, i, r: rank(t) }))
		.sort((a, b) => a.r - b.r || a.i - b.i)
		.map(({ t }) => t);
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

/** The report's chain id (the view's, else the report's own `chain`). */
const chainOf = (view: unknown): string => {
	const v = view as Obj;
	const report = resultOf(view);
	return str(v?.chain) || (isObj(report?.chain) ? str(report.chain.id) : '');
};

/** A card's verified source as a target (the implementation behind a proxy), or null. */
function targetOfCard(
	card: Obj,
	chainId: string,
	role: SectionRole,
	extra: Partial<Target> = {}
): Target | null {
	const address = str(card.address);
	if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return null;
	const proxy = isObj(card.proxy) ? card.proxy : null;
	const implementation = proxy && str(proxy.implementation);
	if (implementation && /^0x[0-9a-fA-F]{40}$/.test(implementation)) {
		const s = proxy.implementation_source;
		if (kind(s) === 'ChannelSays' || kind(s) === 'Reproduced') {
			const channel = isObj(s) && str(s.channel) ? str(s.channel) : 'Sourcify';
			return {
				role,
				address: implementation,
				via: address,
				chainId,
				signature: '',
				channel,
				standing: standingOf(s, channel),
				name: isObj(proxy.implementation_name) ? str(proxy.implementation_name.name) : '',
				...extra
			};
		}
	}
	const s = card.source;
	if (kind(s) !== 'ChannelSays' && kind(s) !== 'Reproduced') return null;
	const channel = isObj(s) && str(s.channel) ? str(s.channel) : 'Sourcify';
	return {
		role,
		address,
		via: null,
		chainId,
		signature: '',
		channel,
		standing: standingOf(s, channel),
		name: isObj(card.name) ? str(card.name.name) : '',
		...extra
	};
}

/** Code that moves another account's assets or runs arbitrary calls: a party's entry points. */
const POWERFUL =
	/\b(?:safeTransferFrom|transferFrom|permitTransferFrom|permitWitnessTransferFrom)\s*\(|\.\s*(?:call|delegatecall)\s*[({]|\bdelegatecall\s*\(|\bselfdestruct\s*\(|\.\s*transfer\s*\(|\bsafeTransfer\s*\(/;

/** Roles of a party whose code decides what it can then do (T3), in the order looked at. */
const PARTY_ROLES = ['Spender', 'Operator', 'Delegate', 'Controller', 'Target'];

/**
 * The one party a grant or handover gives power to, named by the card's `later` answer (or
 * its point): a contract whose source a channel may have; never a protocol elume lists (its
 * behaviour is the card's own `role_note`), an account without code, or a contract already
 * read as called.
 */
export function partyTargetOf(view: unknown, taken: string[]): Target | null {
	const report = resultOf(view);
	const o = report && isObj(report.overview) ? report.overview : null;
	if (!report || !o) return null;
	const what = isObj(o.what) ? kind(o.what.id) : '';
	// A batch: the first call that hands power over, whose own answer names the party.
	const calls = list(o.calls).filter(isObj);
	const k = calls.findIndex((c) => TOPIC_POWER.has(kind(c.id)));
	if (!TOPIC_POWER.has(what) && k < 0) return null;
	const later = isObj(o.later) ? o.later : null;
	const answers = (
		k >= 0 && !TOPIC_POWER.has(what)
			? [isObj(o.what) ? o.what : null, calls[k]]
			: [isObj(o.what) ? o.what : null, later, isObj(later?.point) ? (later!.point as Obj) : null]
	).filter(isObj);
	const inBatch = k >= 0 && !TOPIC_POWER.has(what) ? { calls: [k + 1] } : {};
	const slots = answers
		.slice(1)
		.flatMap((l) => list(l.slots))
		.filter((x): x is Obj => isObj(x) && x.kind === 'Party' && isObj(x.party));
	// Code that will run as an account (its code replaced, a delegatecall, a 7702 delegate):
	// whose assets and storage it then works with.
	const account = answers
		.flatMap((l) => list(l.slots))
		.find((x): x is Obj => isObj(x) && x.kind === 'Account' && isObj(x.account))?.account as
		Obj | undefined;
	const runsAsAccount =
		['RunCodeAs', 'DelegateAccount'].includes(what) ||
		(later ? kind(later.id) === 'MayRunAsAccount' : false);
	const chainId = chainOf(view);
	if (!chainId) return null;
	const cards = list(report.contracts)
		.filter(isObj)
		.map((c) => (isObj(c.card) ? c.card : {}));
	const lowerTaken = taken.map((a) => a.toLowerCase());
	for (const role of PARTY_ROLES) {
		const slot = slots.find((x) => kind(x.role) === role);
		if (!slot) continue;
		const party = slot.party as Obj;
		const address = str(party.address);
		if (!/^0x[0-9a-fA-F]{40}$/.test(address)) return null;
		const identity = isObj(party.identity) ? party.identity : null;
		// A listed protocol's well-known contract: the card already states what it does.
		if (identity && kind(identity.kind) === 'KnownProtocol') return null;
		if (party.is_contract === false) return null;
		if (lowerTaken.includes(address.toLowerCase())) return null;
		const entries: SliceRequest['entries'] = {
			test: (body) => POWERFUL.test(body),
			what: (name) => `function ${name} (what ${role.toLowerCase()} code can call)`,
			max: 4
		};
		const runsAs: SourceSection['runsAs'] =
			runsAsAccount || role === 'Delegate'
				? {
						account: str(account?.address),
						kind: kind(account?.kind) === 'Safe' ? 'Safe' : 'account'
					}
				: undefined;
		const card = cards.find((c) => str(c.address).toLowerCase() === address.toLowerCase());
		const fromCard =
			card &&
			targetOfCard(card, chainId, 'party', { entries, ...(runsAs && { runsAs }), ...inBatch });
		if (fromCard) return fromCard;
		// Not a card of the report: asked of Sourcify, which has it or says it does not.
		return {
			role: 'party',
			...inBatch,
			entries,
			...(runsAs && { runsAs }),
			address,
			via: null,
			chainId,
			signature: '',
			channel: str(isObj(party.source) ? party.source.channel : '') || 'Sourcify',
			standing: 'as Sourcify serves it, not reproduced here',
			name: str(party.name) || (identity ? str(identity.name) : '')
		};
	}
	return null;
}

/** The typed data's primary type (the request's own fact), when the request is typed data. */
const primaryTypeOf = (report: Obj): string =>
	str(
		(list(report.facts).find((f) => isObj(f) && f.label === 'Primary type') as Obj | undefined)
			?.value
	);

/**
 * T4's contract: the verifying contract of typed data the core has no model for (`what`
 * SignMessage or Unclear), when a channel has its verified source. Its entry points are the
 * functions that hash the message's struct (by its typehash) and those that call them.
 */
export function verifyingTargetOf(view: unknown): Target | null {
	const report = resultOf(view);
	const o = report && isObj(report.overview) ? report.overview : null;
	if (!report || !o || !/^eth_signTypedData/.test(str(report.method))) return null;
	if (!T4_WHAT.has(isObj(o.what) ? kind(o.what.id) : '')) return null;
	const primary = primaryTypeOf(report);
	if (!/^[A-Za-z_]\w*$/.test(primary)) return null;
	const contract = list(report.contracts).find(
		(c) => isObj(c) && /^Verifying contract/.test(str(c.title)) && isObj(c.card)
	) as Obj | undefined;
	const chainId = chainOf(view);
	if (!contract || !chainId) return null;
	return targetOfCard(contract.card as Obj, chainId, 'verifying', {
		signature: `${primary} (typed data)`
	});
}

/**
 * The struct's typehash in the sources: a type string `Primary(…)` written there (in a
 * `keccak256("…")` or a comment), and the constant holding it (its keccak written as a hex
 * literal, or the `keccak256("…")` expression itself). Null when the sources name no such type.
 */
export function typehashOf(
	source: ContractSource,
	primary: string
): { name: string; type: string; hash: string } | null {
	const all = Object.values(source.files).join('\n');
	const types = [
		...all.matchAll(new RegExp(`${literal(primary)}\\(([^()"]*(?:\\([^()"]*\\)[^()"]*)*)\\)`, 'g'))
	].map(
		(m) =>
			`${primary}(${m[1]
				.replace(/\s+/g, ' ')
				.replace(/\s*,\s*/g, ',')
				.trim()})`
	);
	const defs = parseSources(source.files);
	const constants = defs
		.flatMap((d) => d.members)
		.filter((m) => m.kind === 'variable' && /\bbytes32\b/.test(m.raw));
	for (const type of new Set(types)) {
		const hash = `0x${keccak256(type)}`;
		const hit = constants.find(
			(c) =>
				c.raw.toLowerCase().includes(hash.toLowerCase()) ||
				c.raw.replace(/\s+/g, ' ').includes(`"${type}"`) ||
				c.raw.replace(/\s+/g, '').includes(`"${type.replace(/\s+/g, '')}"`)
		);
		if (hit) return { name: hit.name, type, hash };
	}
	return null;
}

/** Entry points for T4: what uses the typehash, and the public functions that call those. */
function typehashEntries(source: ContractSource, constant: string): SliceRequest['entries'] {
	const defs = parseSources(source.files);
	const word = (n: string) => new RegExp(`(?<![A-Za-z0-9_])${literal(n)}(?![A-Za-z0-9_])`);
	const users = new Set(
		defs
			.flatMap((d) => d.members)
			.filter((m) => m.kind === 'function' && word(constant).test(m.masked))
			.map((m) => m.name)
	);
	return {
		test: (body) =>
			word(constant).test(body) ||
			[...users].some((u) => new RegExp(`(?<![A-Za-z0-9_.])${literal(u)}\\s*\\(`).test(body)),
		what: (name) => `function ${name} (accepts the signed message)`,
		max: 4
	};
}

/**
 * The declarations, with line numbers, of the variables these pieces compare the caller with
 * (`msg.sender == owner`), from the whole source: whether each is fixed in the code shows there.
 */
function callerDeclarations(shown: string[], src: ContractSource): string | null {
	const code = shown.join('\n').replace(/^\s*\d+\|/gm, '');
	const names = [
		...new Set(
			[
				...code.matchAll(/msg\.sender\s*==\s*([A-Za-z_]\w*)|([A-Za-z_]\w*)\s*==\s*msg\.sender/g)
			].map((m) => m[1] ?? m[2])
		)
	];
	const out: string[] = [];
	for (const [file, text] of Object.entries(src.files)) {
		text.split('\n').forEach((line, i) => {
			if (
				names.some((n) =>
					new RegExp(`\\b(?:address|bytes32|u?int\\d*)\\b[^;]*\\b${literal(n)}\\s*[;=]`).test(line)
				)
			)
				out.push(`${file}:${i + 1}| ${line.trim()}`);
		});
	}
	return out.length ? out.slice(0, 4).join('\n') : null;
}

/** The 32-byte word an `eth_call` returned, as an address (the low 20 bytes), or null. */
const addressOfWord = (word: string | null): string | null => {
	const hex = (word ?? '').replace(/^0x/, '');
	if (!/^[0-9a-fA-F]{64}$/.test(hex) || !/^0{24}/.test(hex)) return null;
	const a = `0x${hex.slice(24)}`;
	return /^0x0{40}$/.test(a) ? null : a;
};

/** Fetch, slice and number the sources a report's calls run. Never throws. */
export async function sourceContextFor(view: unknown, o: SourceOptions): Promise<SourceContext> {
	const started = Date.now();
	const targets = targetsOf(view).slice(0, o.maxContracts ?? 3);
	const revert = revertOf(view);
	const signal = AbortSignal.timeout(o.timeoutMs ?? 8_000);
	const counter = { n: 0 };
	const sent: string[] = [];
	const get = (t: Target) => {
		sent.push(`${t.channel || 'none'}: chain ${t.chainId}, ${t.address}`);
		return sourceOf(t, o, signal, counter).catch((): Fetched => ({
			ok: false,
			reason: 'could not be read'
		}));
	};
	const fetched = await Promise.all(targets.map(get));
	const direct = directOf(view);
	const items: EvidenceItem[] = [];
	const sections: SourceSection[] = [];
	let n = 0;
	const sid = () => `S${++n}`;

	const add = async (t: Target, got: Fetched, before: EvidenceItem[] = []) => {
		const where = `${t.name || 'contract'} at ${t.address}${t.via ? ` (the implementation behind the proxy ${t.via})` : ''}`;
		const section: SourceSection = {
			role: t.role,
			...(t.runsAs && { runsAs: t.runsAs }),
			...(t.calls && { calls: t.calls }),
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
		for (const b of before) items.push({ ...b, id: sid() });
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
			return null;
		}
		const src = got.source;
		section.name = src.name || t.name;
		section.target = src.target;
		section.matchId = src.matchId;
		// T4: the struct's typehash, found in the sources by the primary type's name.
		let entries = t.entries;
		const head = `Source: ${section.name || 'contract'} at ${t.address}${t.via ? ` (behind the proxy ${t.via})` : ''}, ${src.target || src.name}, ${t.standing}`;
		if (t.role === 'verifying') {
			const primary = t.signature.replace(/ \(typed data\)$/, '');
			const th = typehashOf(src, primary);
			if (!th) {
				section.error = `the sources name no ${primary} type`;
				items.push({
					id: sid(),
					group: 'source',
					section: head,
					label: 'What this slice does not show',
					text: `${section.name || 'The contract'}'s source (as read) defines no typehash for ${primary}: what it does with this signature is not read here.`,
					basis: 'Inconclusive',
					basisDetail: 'not read here'
				});
				return null;
			}
			entries = typehashEntries(src, th.name);
			items.push({
				id: sid(),
				group: 'source',
				section: head,
				label: 'The signed struct, found',
				text: `${th.name} is the typehash of ${th.type} (keccak-256 ${th.hash.slice(0, 18)}…, computed here): the request's primary type ${primary}, so the functions using ${th.name} are the ones that accept this signature.`,
				basis: 'Inference',
				basisDetail: 'typehash computed here (keccak-256) from the type string in the sources'
			});
		}
		// The revert is looked for in every contract (the first that defines it shows its sites).
		const slice = sliceSource(src, {
			signature: t.role === 'called' || t.role === 'extension' ? t.signature : '',
			...(entries && { entries }),
			revert,
			budgetTokens: o.budgetTokens ?? 20_000,
			maxDepth: o.maxDepth ?? 3
		});
		section.slice = slice;
		if (t.role === 'party') {
			// Judged against the whole source's declarations: a modifier's variable may not be sliced.
			const shown = slice.pieces.map((p) => render(src, p));
			section.callers = {
				checked: callerChecks(shown),
				stored: storedCallerChecks(shown, Object.values(src.files).join('\n'))
			};
			// What the line rests on beyond the functions: whose context the code runs in, and
			// the declaration of the caller it checks (a modifier's variable is not always sliced).
			if (t.runsAs) {
				const who =
					t.runsAs.kind === 'Safe'
						? `the Safe ${t.runsAs.account}`
						: `your account ${t.runsAs.account}`;
				items.push({
					id: sid(),
					group: 'source',
					section: head,
					label: 'Runs as the account',
					text: `Per the card, this code will run as ${who} (its code is replaced by it, or delegated to): inside it, address(this), its balance and its storage are ${t.runsAs.kind === 'Safe' ? "the Safe's" : "your account's"}, so what it moves is ${t.runsAs.kind === 'Safe' ? "the Safe's" : 'yours'}, not this code's own.`,
					basis: 'Inference',
					basisDetail: "from the card's answer and how delegatecall and account code work"
				});
			}
			const declared = callerDeclarations(shown, src);
			if (declared) {
				items.push({
					id: sid(),
					group: 'source',
					section: head,
					label: 'The caller it checks, declared',
					text: declared,
					basis: 'Inference',
					basisDetail: `a reading of source code ${t.standing}`
				});
			}
		}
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
		if (t.role !== 'party' && direct && (t.via ?? t.address).toLowerCase() === direct.to) {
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
		return src;
	};

	const read: { t: Target; src: ContractSource | null }[] = [];
	for (const [k, t] of targets.entries()) read.push({ t, src: await add(t, fetched[k]) });

	// One hop: a called function this code does not define, handed by the fallback to code the
	// contract names (an immutable, a constant): that code is read instead.
	// Only where T1 can use it: a call the core has no reading for.
	const ov = overviewOf(view as never);
	const hopping = (t: Target) =>
		!!ov &&
		(answersOf(ov).some(
			({ call, line }) =>
				TOPIC_OPAQUE.has(line.id) && (call === null || !t.calls || t.calls.includes(call))
		) ||
			calledContractsOf(view, ov).some(
				(c) =>
					c.source &&
					!c.standard &&
					c.signature === t.signature &&
					[t.address, t.via ?? ''].some((a) => a.toLowerCase() === c.address.toLowerCase())
			));
	for (const { t, src } of read.filter((x) => hopping(x.t))) {
		if (!src) continue;
		const section = sections.find((x) => x.role === 'called' && x.address === t.address);
		if (!section?.slice || section.slice.called || !t.signature) continue;
		const delegate = fallbackDelegateOf(src);
		if (!delegate) continue;
		const front = t.via ?? t.address;
		let address = delegate.literal;
		let how = `the constant ${delegate.name} in its source`;
		const getter = src.abi.some(
			(a) =>
				a.type === 'function' &&
				a.name === delegate.name &&
				!(a.inputs ?? []).length &&
				(a.outputs ?? []).length === 1
		);
		if (!address && getter && o.rpc) {
			const word = await o
				.rpc(t.chainId, { to: front, data: selectorOf(`${delegate.name}()`) })
				.catch(() => null);
			address = addressOfWord(word);
			how = `${delegate.name}() of ${front}, read by eth_call at the latest block through elume's RPC (not proven)`;
		}
		if (!address) continue;
		const ext: Target = {
			role: 'extension',
			...(t.calls && { calls: t.calls }),
			address,
			via: front,
			chainId: t.chainId,
			signature: t.signature,
			channel: t.channel || 'Sourcify',
			standing: `as ${t.channel || 'Sourcify'} serves it, not reproduced here`,
			name: ''
		};
		const fact: EvidenceItem = {
			id: '',
			group: 'source',
			section: `Source: ${section.name || 'contract'} at ${t.address}`,
			label: 'Where the fallback hands the call',
			text: `${section.name || 'The contract'}'s fallback hands calls it does not define, by delegatecall, to ${delegate.name}: ${address} (${how}). That code is read below for ${t.signature}.`,
			basis: delegate.literal ? 'Inference' : 'Rpc',
			basisDetail: delegate.literal ? 'read from the source' : how
		};
		await add(ext, await get(ext), [fact]);
		break;
	}

	// The power a grant or handover gives (T3), and a typed-data verifier (T4): one each.
	if (o.parties !== false) {
		const party = partyTargetOf(
			view,
			targets.flatMap((t) => [t.address, t.via ?? ''])
		);
		if (party) await add(party, await get(party));
		const verifying = verifyingTargetOf(view);
		if (verifying) await add(verifying, await get(verifying));
	}
	return {
		items,
		sections,
		ms: Date.now() - started,
		sent,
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

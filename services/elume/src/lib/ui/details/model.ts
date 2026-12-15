/**
 * What the details page arranges, read from the report's structured data
 * only (the gist, the simulation's rows, which sections ran). Nothing here
 * parses a statement's words; where a structured field is not there yet,
 * the row is left out rather than guessed.
 */
import { checksum } from '#lib/format/keccak.ts';
import { groupInteger } from '#lib/format/amount.ts';
import type { Basis, Report } from '#lib/core/inspect.ts';
import { CHAIN_NAMES } from '#lib/identity/name.ts';
import {
	gistOf,
	kindOf,
	roleOf,
	sourceOf,
	type GistIdentity,
	type GistItem,
	type Source
} from '../gist/types.ts';

export type InvolvedRole =
	| 'Recipient'
	| 'Sender'
	| 'Spender'
	| 'Operator'
	| 'Delegate'
	| 'Verifier'
	| 'Target'
	| 'Site'
	| 'Controller'
	| 'Via'
	| 'Token'
	| 'Account'
	| 'Hook';

type Variant = string | { kind: string; [field: string]: unknown };
const kindOf_ = (v: Variant | null | undefined) =>
	v ? (typeof v === 'string' ? v : v.kind) : null;

/**
 * What the core says about an address in play: `Report.accounts`
 * (AccountCard) and each contract check's `card` (ContractCard). Read
 * defensively: a field that is not there gives no chip.
 */
export interface AccountCard {
	address: string;
	/** Code at the address; `null`: not checked. */
	is_contract?: boolean | null;
	code_basis?: Basis | null;
	identity?: GistIdentity | null;
	/** ContractCard's name. */
	name?: GistIdentity | null;
	/** ContractCard: Reproduced | ChannelSays { channel } | NotFound | NotChecked { why }. */
	source?: Variant | null;
	source_basis?: Basis | null;
	proxy?: { upgradeable?: boolean | null; implementation?: string | null } | null;
	basis?: Basis;
	/** An explorer's word on the address (being added): Blockscout's claims. */
	profile?: Record<string, unknown> | null;
}

export interface Involved {
	address: string;
	roles: InvolvedRole[];
	identity: GistIdentity | null;
	/** A token's symbol, when it is one. */
	symbol: string | null;
	cards: AccountCard[];
}

const lower = (a: string) => a.toLowerCase();

/** The core's account cards, wherever it puts them. */
export function cardsOf(report: Report): AccountCard[] {
	const r = report as Report & { accounts?: unknown };
	const list: unknown[] = Array.isArray(r.accounts) ? [...r.accounts] : [];
	for (const c of report.contracts as unknown as { card?: unknown }[]) {
		if (c.card) list.push(c.card);
	}
	return list.filter(
		(c): c is AccountCard =>
			!!c && typeof c === 'object' && typeof (c as AccountCard).address === 'string'
	);
}

export type ChipKey =
	| 'contract'
	| 'wallet'
	| 'notChecked'
	| 'reproduced'
	| 'sourcify'
	| 'blockscout'
	| 'channel'
	| 'notFound'
	| 'proxy';
export interface Chip {
	key: ChipKey;
	/** The channel a "verified per" chip names. */
	channel?: string;
}

/** Up to four small facts about an address, from its cards (several may cover it). */
export function cardChips(cards: AccountCard[]): Chip[] {
	const chips: Chip[] = [];
	// No card (the core did not cover this address, or predates cards): no chip, not "not checked".
	if (cards.length === 0) return chips;
	const has = (key: ChipKey) => chips.some((c) => c.key === key);
	const code = cards.map((c) => c.is_contract).find((v) => typeof v === 'boolean');
	chips.push({ key: code === true ? 'contract' : code === false ? 'wallet' : 'notChecked' });
	for (const card of cards) {
		const source = kindOf_(card.source);
		if (source === 'Reproduced' && !has('reproduced')) chips.push({ key: 'reproduced' });
		else if (source === 'ChannelSays') {
			const channel = String((card.source as { channel?: unknown }).channel ?? '');
			const key = /sourcify/i.test(channel)
				? 'sourcify'
				: /blockscout/i.test(channel)
					? 'blockscout'
					: 'channel';
			if (!has(key)) chips.push({ key, channel });
		} else if (source === 'NotFound' && !has('notFound')) chips.push({ key: 'notFound' });
		if (card.proxy?.upgradeable === true && !has('proxy')) chips.push({ key: 'proxy' });
	}
	return chips.slice(0, 4);
}

/** Every address the gist puts in play, once, with what it is in the request. */
export function involvedOf(report: Report): Involved[] {
	const gist = gistOf(report);
	const cards = cardsOf(report);
	const out = new Map<string, Involved>();
	const add = (
		address: string | null | undefined,
		role: InvolvedRole,
		extra: Partial<Involved> = {}
	) => {
		if (!address || !/^0x[0-9a-fA-F]{40}$/.test(address)) return;
		const key = lower(address);
		const mine = cards.filter((c) => lower(c.address) === key);
		const hit =
			out.get(key) ??
			({ address, roles: [], identity: null, symbol: null, cards: mine } as Involved);
		if (!hit.roles.includes(role)) hit.roles.push(role);
		hit.identity ??=
			extra.identity ?? mine.map((c) => c.identity ?? c.name).find((i) => !!i) ?? null;
		hit.symbol ??= extra.symbol ?? null;
		out.set(key, hit);
	};
	for (const item of gist?.items ?? []) {
		if (item.party) add(item.party.address, roleOf(item.party), { identity: item.party.identity });
		if (item.asset?.address) add(item.asset.address, 'Token', { symbol: item.asset.symbol });
		if (item.counter?.asset?.address) {
			add(item.counter.asset.address, 'Token', { symbol: item.counter.asset.symbol });
		}
		if (item.counter?.party) add(item.counter.party.address, roleOf(item.counter.party));
		if (item.account) add(item.account, 'Account');
		if (item.via) add(item.via.target, 'Hook');
	}
	for (const card of cards) {
		if (!out.has(lower(card.address))) {
			add(card.address, 'Target', { identity: card.identity ?? card.name });
		}
	}
	return [...out.values()];
}

/** The items the "what it does" list shows: everything but "nothing moves" (said under the list). */
export const doesOf = (items: GistItem[]) => items.filter((i) => kindOf(i) !== 'NoMovement');

export interface SimRun {
	/** The core's one position (`StatePosition`), as numbers. */
	position: Position | null;
	/** The hash of the block whose state every read was pinned to. */
	hash: string | null;
	rpc: string | null;
}

/** Where a state was read: just before transaction `index` (0-based) of `block`, or after `parent`. */
export interface Position {
	block: string;
	index: number | null;
	parent: string;
	hash: string;
}

/** The core's `StatePosition`, read as numbers (one vocabulary for every place a position is said). */
export function positionOf(pos: unknown): Position | null {
	if (!pos || typeof pos !== 'object') return null;
	const p = pos as {
		parent_block?: { number?: unknown; hash?: unknown };
		block?: unknown;
		index?: unknown;
	};
	if (p.parent_block?.number == null || p.block == null) return null;
	return {
		block: String(p.block),
		index: p.index == null ? null : Number(p.index),
		parent: String(p.parent_block.number),
		hash: typeof p.parent_block.hash === 'string' ? p.parent_block.hash : ''
	};
}

/** The simulation's position and the RPC it read. */
export function simRunOf(report: Report): SimRun | null {
	const sim = report.simulation;
	if (!sim || sim.status.kind !== 'Done') return null;
	const at = sim.facts.find((f) => f.label === 'State read at');
	const rpc = at && at.basis.kind === 'Rpc' ? at.basis.rpc : null;
	const position = positionOf((sim as { position?: unknown }).position);
	return { position, hash: position?.hash || null, rpc };
}

export type SourceKind = 'request' | 'simulation' | 'contracts' | 'registry' | 'chain' | 'appData';

/** Which sources this report drew on: sections that ran and finished. */
export function sourcesOf(report: Report): SourceKind[] {
	const out: SourceKind[] = ['request'];
	if (report.simulation?.status.kind === 'Done') out.push('simulation');
	if (report.contracts.some((c) => c.status.kind === 'Done')) out.push('contracts');
	if (report.readable.some((r) => r.status.kind === 'Done' && r.display)) out.push('registry');
	const sig = report.signature;
	if (sig?.chain && !sig.chain.skipped && sig.chain.status.kind === 'Done') out.push('chain');
	if (sig?.app_data && sig.app_data.status.kind === 'Done') out.push('appData');
	return out;
}

/** The text a message request signs, as the request's facts state it (a personal_sign "Text"). */
export function messageOf(report: Report): string | null {
	return report.facts.find((f) => f.label === 'Text')?.value ?? null;
}

/** A statement as the report states it: a finding (title, detail) or a fact (label, value). */
export interface Stated {
	title: string;
	detail: string;
	basis: Basis;
}

const asFinding = (f: { title: string; detail: string; basis: Basis }): Stated => f;
const asFact = (f: { label: string; value: string; basis: Basis }): Stated => ({
	title: f.label,
	detail: f.value,
	basis: f.basis
});

/** The statement a gist item restates, found by its source (section and title). */
export function statedOf(report: Report, item: GistItem): Stated | null {
	return statedAt(report, sourceOf(item), item.basis);
}

/** The statement at a place in the report (a gist item's source, a note's). */
export function statedAt(report: Report, source: Source, fallback?: Basis): Stated | null {
	const sim = report.simulation;
	const sig = report.signature;
	const byTitle = (list: { title: string; detail: string; basis: Basis }[] | undefined) =>
		list?.find((f) => f.title === source.title);
	const byLabel = (list: { label: string; value: string; basis: Basis }[] | undefined) =>
		list?.find((f) => f.label === source.title);
	let hit: Stated | undefined;
	switch (source.section) {
		case 'Facts':
			hit = mapOr(byLabel(report.facts), asFact);
			break;
		case 'Risks':
			hit = byTitle(report.risks);
			break;
		case 'Effects':
			hit = byTitle(report.effects);
			break;
		case 'Inferences':
			hit = byTitle(report.inferences);
			break;
		case 'SimulationHeuristics':
			hit = byTitle(sim?.heuristics);
			break;
		case 'SimulationRisks':
			hit = byTitle(sim?.risks);
			break;
		case 'SimulationFacts':
			hit = mapOr(byLabel(sim?.facts), asFact);
			break;
		case 'SignatureGrants': {
			const grant = sig?.grants.find((g) => g.title === source.title);
			hit = grant ? asFinding(grant.meaning) : undefined;
			break;
		}
		case 'SignatureRisks':
			hit = byTitle(sig?.risks);
			break;
		case 'SignatureEffects':
			hit = byTitle(sig?.effects);
			break;
		case 'AppDataFacts':
			hit = mapOr(byLabel(sig?.app_data?.facts), asFact);
			break;
		case 'AppDataHooks':
			hit = sig?.app_data?.hooks.flatMap((h) => h.findings).find((f) => f.title === source.title);
			break;
		case 'ContractRisks':
		case 'ContractInferences': {
			const c = report.contracts.find((x) => x.title === source.within);
			const list = source.section === 'ContractRisks' ? c?.risks : c?.inferences;
			hit = byTitle(list ?? report.contracts.flatMap((x) => [...x.risks, ...x.inferences]));
			break;
		}
		case 'ChainFindings':
			hit = byTitle(sig?.chain?.findings);
			break;
		case 'AppDataRisks':
			hit = byTitle(sig?.app_data?.risks);
			break;
		case 'ContractCall': {
			const c = report.contracts.find((x) => x.title === source.title);
			hit =
				c && fallback
					? { title: c.title, detail: c.call?.signature ?? '', basis: fallback }
					: undefined;
			break;
		}
		default:
			hit = undefined;
	}
	return hit ?? null;
}

const mapOr = <A, B>(v: A | undefined, f: (a: A) => B): B | undefined =>
	v === undefined ? undefined : f(v);

/** The contract checks that cover an address (by their card). */
export function contractsAt(report: Report, address: string | null | undefined) {
	if (!address) return [];
	const key = address.toLowerCase();
	return report.contracts
		.map((contract, index) => ({ contract, index }))
		.filter(({ contract }) => contract.card?.address.toLowerCase() === key);
}

export type CompareKey =
	| 'network'
	| 'from'
	| 'to'
	| 'value'
	| 'calldata'
	| 'selector'
	| 'verifying'
	| 'domain'
	| 'primaryType'
	| 'separator'
	| 'messageHash'
	| 'digest'
	| 'digestPrefixed'
	| 'digestRaw'
	| 'entryPoint'
	| 'nonce'
	| 'data'
	| 'callTo'
	| 'callValue';

/**
 * The values the request's typed envelope (`Report.request`) gives, in order; the request's
 * own fields, read from the request (a fact).
 */
const ENVELOPE_KEYS: CompareKey[] = ['network', 'from', 'to', 'value', 'calldata'];
const REQUEST: Basis = { kind: 'Verified', how: 'read from the request' } as Basis;

/** Which facts (by the core's label) give each value the envelope does not type (a signature's, a user operation's). */
const COMPARE: [CompareKey, string[]][] = [
	['from', ['Signer']],
	['selector', ['Function selector', 'Selector']],
	['verifying', ['Verifying contract']],
	['domain', ['Domain name']],
	['primaryType', ['Primary type']],
	['separator', ['Domain separator']],
	['messageHash', ['Message hash']],
	['digest', ['Signing digest', 'Signing digest (EIP-191)']],
	// eth_sign: which digest the wallet shows depends on whether it adds the prefix.
	['digestPrefixed', ['Digest if the wallet adds the message prefix']],
	['digestRaw', ['Digest if the wallet signs the bytes as they are']],
	['entryPoint', ['EntryPoint']],
	// A user operation's nonce (its envelope's `nonce` is a transaction's).
	['nonce', ['Nonce']],
	['data', ['Data']]
];

export interface CompareRow {
	key: CompareKey;
	/**
	 * What the wallet should show: the request's own value (an address, a
	 * hash, a chain id) or, where the report types it, the value itself
	 * rather than the core's sentence about it — a network as "name · id",
	 * an amount as its number and the chain's coin.
	 */
	value: string;
	basis: Basis;
	/** The calldata's length in bytes, from the request's raw view (written in the page's words). */
	bytes?: number;
	/** A batch's call (from 1) the row is about (`callTo`, `callValue`). */
	n?: number;
}

/** A chain the view knows (`ViewModel.chains`): its name and native coin. */
export interface CompareChain {
	id: string | number | bigint;
	name: string;
	native_symbol?: string | null;
	native_decimals?: number | null;
}

/** The request's own fields, typed (absent in reports recorded before the core typed them). */
export function requestOf(report: Report): Report['request'] | null {
	return (report as { request?: Report['request'] | null }).request ?? null;
}

/**
 * The chain's native coin: the report's own typed chain (`Report.chain.native`) when it is this
 * chain, else the view's chain list (`ChainOption.native_symbol` / `native_decimals`).
 */
export function nativeCoinOf(
	report: Report,
	chainId: string | null,
	chains: readonly CompareChain[] = []
): { symbol: string | null; decimals: number | null } {
	const own = reportChainOf(report, chainId)?.native;
	const option = chainId ? chains.find((c) => String(c.id) === chainId) : undefined;
	return {
		symbol: own?.symbol ?? option?.native_symbol ?? null,
		decimals:
			own?.decimals != null
				? Number(own.decimals)
				: option?.native_decimals != null
					? Number(option.native_decimals)
					: null
	};
}

/** A raw integer in `decimals` units, written out (no rounding: every digit kept). */
export function units(raw: string, decimals: number): string | null {
	if (!/^\d+$/.test(raw)) return null;
	if (!decimals) return raw.replace(/^0+(?=\d)/, '');
	const s = raw.padStart(decimals + 1, '0');
	const int = s.slice(0, -decimals).replace(/^0+(?=\d)/, '');
	const frac = s.slice(-decimals).replace(/0+$/, '');
	return frac ? `${int}.${frac}` : int;
}

/** A network said as "name · id" (the id alone when no name is known): the report's own name first. */
const networkOf = (id: string, chains: readonly CompareChain[], report?: Report) => {
	const name =
		reportChainOf(report, id)?.name ??
		chains.find((c) => String(c.id) === id)?.name ??
		CHAIN_NAMES[id];
	return name ? `${name} · ${id}` : id;
};

/** The report's own typed chain (`Report.chain`: id, name, native coin), when it is this id. */
export function reportChainOf(report: Report | undefined, id: string | null) {
	const c = (report as { chain?: Report['chain'] | null } | undefined)?.chain;
	return c && id && String(c.id) === id ? c : null;
}

/**
 * The exact values to find in the wallet before confirming there, as the
 * report states them (the request's facts, the signature's). Nothing here
 * is computed by the interface beyond writing a typed value out: a value
 * the core does not state is absent.
 */
/** A compared value the report could not determine (its row says so). */
export const UNDETERMINED = '\u0000undetermined';

export function compareOf(
	report: Report,
	chosenChain: string | null = null,
	chains: readonly CompareChain[] = []
): CompareRow[] {
	const facts = [...report.facts, ...(report.signature?.facts ?? [])];
	const envelope = requestOf(report);
	const method = envelope?.method?.kind ?? null;
	const rows = new Map<CompareKey, CompareRow>();
	// The network: the request's chain id, else the one chosen here (never "not set" then); a
	// request that could name one and does not says so. A message signs for no chain.
	const chainId =
		envelope?.chain_id != null ? String(envelope.chain_id) : chosenChain ? chosenChain : null;
	if (chainId)
		rows.set('network', {
			key: 'network',
			value: networkOf(chainId, chains, report),
			basis: envelope?.chain_id != null ? REQUEST : ({ kind: 'Inference' } as Basis)
		});
	else if (envelope && method !== 'PersonalSign' && method !== 'EthSign')
		rows.set('network', { key: 'network', value: 'not set', basis: REQUEST });
	if (envelope?.from) rows.set('from', { key: 'from', value: envelope.from, basis: REQUEST });
	if (envelope?.to) rows.set('to', { key: 'to', value: envelope.to, basis: REQUEST });
	// The amount from the request's own wei, in the coin's typed decimals (every digit); without
	// them, the wei themselves (never the core's sentence about it).
	if (envelope?.value_wei != null && /^\d+$/.test(String(envelope.value_wei))) {
		const wei = String(envelope.value_wei);
		const coin = nativeCoinOf(report, chainId, chains);
		const amount =
			BigInt(wei) === 0n ? '0' : coin.decimals != null ? units(wei, coin.decimals) : null;
		rows.set('value', {
			key: 'value',
			value: amount !== null ? (coin.symbol ? `${amount} ${coin.symbol}` : amount) : `${wei} wei`,
			basis: REQUEST
		});
	}
	// The calldata's length, typed; a transaction without data has none (0 bytes).
	const sends = method === 'EthSendTransaction' || method === 'EthSignTransaction';
	if (envelope?.data_len != null || (sends && envelope?.to))
		rows.set('calldata', {
			key: 'calldata',
			value: String(envelope?.data_len ?? 0),
			basis: REQUEST,
			bytes: Number(envelope?.data_len ?? 0)
		});
	if (envelope?.nonce) rows.set('nonce', { key: 'nonce', value: envelope.nonce, basis: REQUEST });
	// What the envelope does not type: a signature's fields, a user operation's nonce.
	for (const [key, labels] of COMPARE) {
		if (rows.has(key)) continue;
		const fact = labels.map((l) => facts.find((f) => f.label === l)).find((f) => !!f);
		if (fact && fact.value.trim()) rows.set(key, { key, value: fact.value, basis: fact.basis });
	}
	const ORDER: CompareKey[] = [...ENVELOPE_KEYS, ...COMPARE.map(([k]) => k)];
	const out = ORDER.filter((k, i) => ORDER.indexOf(k) === i)
		.map((k) => rows.get(k))
		.filter((r): r is CompareRow => !!r);
	// A hash the core's digests restate (the domain hash, the message hash, the signing digest):
	// said once, as the digest (step ⑤ lists them with what to compare them with).
	const hashes = new Set(compareDigestsOf(report).rows.map((d) => d.digest.toLowerCase()));
	for (const key of ['separator', 'messageHash', 'digest'] as CompareKey[]) {
		const at = out.findIndex((r) => r.key === key && hashes.has(r.value.toLowerCase()));
		if (at >= 0) out.splice(at, 1);
	}
	// A batch of calls (EIP-5792): each call's recipient and value, in order, as a wallet that lists
	// a batch's calls shows them. Typed: the recipient from the call's digest row (its message's
	// `to` slot) or its own gist item's party; the value as the "Call N value" fact states it.
	const calls = Number(envelope?.calls ?? 0);
	if (calls > 1) {
		type Slot = { name?: string; value?: { kind?: string; address?: string; n?: unknown } };
		const covers = (
			(
				report as {
					digests?: { rows?: { covers_msg?: { id?: { kind?: string }; slots?: Slot[] } | null }[] };
				}
			).digests?.rows ?? []
		)
			.map((r) => r.covers_msg)
			.filter((m) => m?.id?.kind === 'CoversCallTo');
		const own =
			(
				report.gist as {
					calls?: { call?: number | null; party?: { address?: string | null } | null }[];
				}
			).calls ?? [];
		for (let n = 1; n <= calls; n++) {
			const slot = (m: (typeof covers)[number], name: string) =>
				m?.slots?.find((x) => x.name === name)?.value;
			const digest = covers.find((m) => Number(slot(m, 'n')?.n) === n);
			const to =
				slot(digest, 'to')?.address ??
				own.find((i) => Number(i.call) === n && i.party?.address)?.party?.address ??
				null;
			if (to && /^0x[0-9a-fA-F]{40}$/.test(to))
				out.push({ key: 'callTo', value: checksum(to) ?? to, basis: REQUEST, n });
			const value = facts.find((x) => x.label === `Call ${n} value`);
			if (value) out.push({ key: 'callValue', value: value.value, basis: value.basis, n });
		}
	}
	// A Safe export that names no Safe or chain: the digest owners sign cannot be computed.
	// Said as undetermined, never left out (a wallet shows one, and it must not seem to match).
	const what = report.signature?.unknowns.find((u) => u.title === 'What is signed');
	if (what && !out.some((r) => r.key === 'digest')) {
		out.push({ key: 'digest', value: UNDETERMINED, basis: what.basis });
	}
	return out;
}

export interface ProfileRow {
	key: 'created' | 'creator' | 'txs' | 'status';
	value: string;
	address?: string;
}

/** An address's profile (creation, creator, transaction count) as its cards state it; absent fields stay absent. */
export function profileRows(cards: AccountCard[], intl = 'en'): ProfileRow[] {
	const profile = cards.map((c) => c.profile).find((p) => p && typeof p === 'object');
	if (!profile) return [];
	const pick = (...keys: string[]) =>
		keys
			.map((k) => profile[k])
			.find((v) => typeof v === 'string' || typeof v === 'number' || typeof v === 'bigint');
	const status = profile.status as { kind?: string; why?: string } | undefined;
	if (status?.kind === 'Pending') return [{ key: 'status', value: 'pending' }];
	// Not answered (or timed out): said inside the card only; not asked: nothing at all.
	if (status?.kind === 'NotAnswered') return [{ key: 'status', value: 'notAnswered' }];
	if (status?.kind === 'NotAsked') return [];
	const rows: ProfileRow[] = [];
	const block = pick('creation_block', 'created_block', 'block');
	const time = pick('creation_time', 'created_at', 'time');
	if (block !== undefined || time !== undefined) {
		rows.push({
			key: 'created',
			value: [block !== undefined ? `#${block}` : '', time ?? ''].filter(Boolean).join(' · ')
		});
	}
	const creator = pick('creator', 'deployer');
	if (typeof creator === 'string') rows.push({ key: 'creator', value: creator, address: creator });
	const txs = pick('tx_count', 'transactions', 'transaction_count');
	if (txs !== undefined) rows.push({ key: 'txs', value: groupInteger(Number(txs), intl) });
	return rows;
}

/** A digest term of `Report.digests` (ERC-8213; EIP-712's three; ERC-191's). */
export type DigestTerm =
	'calldata' | 'eip712' | 'domain' | 'message' | 'erc191' | 'userOpHash' | 'authorization';

const TERMS: Record<string, DigestTerm> = {
	'Calldata Digest': 'calldata',
	'EIP-712 Digest': 'eip712',
	'Domain Hash': 'domain',
	'Message Hash': 'message',
	'ERC-191 Digest': 'erc191',
	// An ERC-4337 user operation's hash, as its EntryPoint computes it.
	userOpHash: 'userOpHash',
	// A bare EIP-7702 authorization's hash (core round 21c): what a wallet signs.
	'EIP-7702 authorization hash': 'authorization'
};

export interface CompareDigest {
	term: DigestTerm;
	/** The core's term, as ERC-8213 names it. */
	name: string;
	digest: string;
	/** The call it covers (in a batch), 0-based; null for a signature's. */
	call: number | null;
	basis: Basis;
}

export interface CompareDigestGap {
	term: DigestTerm | null;
	name: string;
	/** Why it could not be computed, in the core's words. */
	why: string;
}

/** The request's digests (`Report.digests`), typed: each with its term, and the ones not computed with why. */
export function compareDigestsOf(report: Report): {
	rows: CompareDigest[];
	gaps: CompareDigestGap[];
} {
	const d = (report as { digests?: Report['digests'] | null }).digests;
	if (!d) return { rows: [], gaps: [] };
	const rows: CompareDigest[] = [];
	for (const r of d.rows ?? []) {
		const term = TERMS[r.term];
		if (!term || !/^0x[0-9a-fA-F]{64}$/.test(r.digest)) continue;
		rows.push({
			term,
			name: r.term,
			digest: r.digest,
			call: r.call == null ? null : Number(r.call),
			basis: r.basis
		});
	}
	const gaps = (d.gaps ?? []).map((g) => ({
		term: TERMS[g.term] ?? null,
		name: g.term,
		why: g.why
	}));
	return { rows, gaps };
}

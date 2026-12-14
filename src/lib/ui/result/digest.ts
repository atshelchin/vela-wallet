/**
 * Contract 7: each step's digest — label left, value right, values are
 * things (a network's name and id, an address with its icon, a function's
 * signature and its arguments, an amount with its token, a block). Built
 * only from the report's typed fields (the request envelope and the chain's
 * identity, the gist's decoded call, the contract cards, the simulation's
 * outcome, gas and position, the readable sections' basis, the sections'
 * statuses, the claimants of the core's layers) and the view's chain list.
 * No statement's text is read for meaning: where a value exists only as the
 * core's sentence, the row is left out (the statement itself stays in the
 * step's "all statements").
 *
 * A statement is picked by its key (the core's title, CORE_TITLES) only for
 * what the envelope does not type — a signature's signer, verifying
 * contract and primary type, a lone call's selector — to take the machine
 * value it carries and the basis it rests on; every row's grade is its
 * datum's own basis, never stronger than the weakest it rests on.
 */
import type { Perspective } from './perspective.ts';
import type {
	ArgNote,
	AttemptedMovement,
	BalanceChange,
	EventBalanceDifference,
	Basis,
	GoPlusKind,
	Report,
	RevertKind
} from '#lib/core/inspect.ts';
import { tag } from '#lib/brief/index.ts';
import { unhandled } from '#lib/brief/never.ts';
import { CHAIN_NAMES } from '#lib/identity/name.ts';
import {
	nativeCoinOf,
	positionOf,
	reportChainOf,
	requestOf,
	units,
	type Position
} from '../details/model.ts';
import { amountShown, type AmountLike } from '#lib/format/gist-amount.ts';
import { gather } from '../report/gather.ts';
import { gradeOfCore, keyOf, reportPower } from './overview.ts';
import { answeredOf, type Answered } from './layers.ts';
import { gradeOf, type Grade } from './words.ts';
import { ownClaim } from './claims.ts';
import { pick, say } from '#lib/locale/text/say.ts';
import type { LangKey } from '#lib/locale/registry.ts';
import { keyOfIntl } from './source.ts';
import { INFERRED } from './inferred.ts';

export type StepKey = 'facts' | 'simulation' | 'declarations' | 'interpretation';

/** A digest row's label (worded by LAYER_WORDS.digest.label). */
export type DigestLabel =
	| 'network'
	| 'from'
	| 'signer'
	/** A transaction entered by its hash: the account that sent it (third person). */
	| 'sender'
	/** A user operation's account. */
	| 'smartAccount'
	| 'to'
	| 'verifying'
	| 'amount'
	| 'primaryType'
	| 'safeVersion'
	| 'attempted'
	| 'eventDiff'
	| 'code'
	| 'source'
	| 'proxy'
	| 'delegate'
	| 'function'
	| 'outcome'
	| 'gas'
	| 'changes'
	| 'state'
	| 'erc7730'
	| 'token'
	| 'fnName'
	| 'contractName'
	| 'selector'
	| 'compiler'
	/** The signer's own account runs a delegate's code (EIP-7702). */
	| 'signerDelegated'
	/** A signed message's terms (step ④): what an order gives, gets, pays others; an allowance. */
	| 'orderGives'
	| 'orderGets'
	| 'orderToOthers'
	| 'allowance'
	| 'spender'
	/** Another account's changes in the run (named by its first value, the account). */
	| 'otherChanges'
	/** The request's signer, when the run's own account is another (a Safe): never "another account" (u23 F11). */
	| 'signerChanges';

/** A fixed word in a value (worded by LAYER_WORDS.digest.word). */
export type DigestWord =
	| 'delegateCode'
	| 'reachedThenReverted'
	| 'safeBySingletonAtSlot0'
	| 'safeByVersionCall'
	| 'safeByGetOwners'
	| 'safeByRequestTypeOnly'
	| 'rawUnits'
	| 'contractReason'
	| 'to'
	| 'completed'
	| 'notCompleted'
	| 'chosen'
	| 'hasCode'
	| 'noCode'
	| 'reproduced'
	| 'channelSays'
	| 'notFound'
	| 'notChecked'
	| 'noProxy'
	| 'proxy'
	| 'upgradeable'
	| 'succeeds'
	| 'reverts'
	| 'panic'
	| 'halt'
	| 'noData'
	| 'refused'
	| 'inconclusive'
	| 'notRun'
	| 'noChain'
	| 'skipped'
	| 'noRunSignature'
	| 'noChange'
	/** No change, on a request that leaves a standing power: said of this transaction only (D1). */
	| 'noChangePower'
	| 'wei'
	| 'descriptor'
	| 'attested'
	| 'notAttested'
	| 'registryOfficial'
	| 'viaImplementation'
	| 'noDescriptor'
	| 'pending'
	| 'notAnswered'
	| 'sourceServed'
	| 'sourceServedReproduced'
	| 'chainNamed'
	| 'listed'
	| 'codeMatches'
	| 'codeDiffers'
	| 'selfDeclared'
	| 'logos'
	| 'byReproduced'
	| 'byChannel'
	| 'byDatabase'
	| 'byListedCode'
	| 'nameFromSources'
	| 'nameFromChannel'
	| 'nameListed'
	| 'nameEns'
	| 'nameSelf';

export type DigestValue =
	/** `joined`: read on with the value before it (no separator: "0x63c0…E32B 的代码"). */
	| { kind: 'word'; word: DigestWord; channel?: string | null; joined?: boolean }
	/** The core's identifier, as it is: a signature, a type name, an error. */
	| { kind: 'code'; text: string }
	/** A contract's own words (a revert reason): verbatim, quoted, never translated. */
	| { kind: 'quote'; text: string }
	/** A token's event and its balance change differ (round 20): each amount, and by how much. */
	| {
			kind: 'eventDiff';
			event: string;
			balance: string;
			difference: string;
			symbol: string | null;
			token: string;
			rounding: boolean;
			/** The symbol is the token's own claim (`ownClaim`). */
			claim?: boolean;
	  }
	/** A name (a contract's, an implementation's), with the identity kind it has. */
	| { kind: 'name'; text: string; identity?: string | null }
	| {
			kind: 'address';
			address: string;
			you?: boolean;
			name?: string | null;
			identity?: string | null;
	  }
	/** An amount: the core's number, signed when it is a change; the token by its address. */
	| {
			kind: 'amount';
			text: string;
			symbol: string | null;
			token: string | null;
			signed?: boolean;
			/** The request's own amount: every digit. */
			exact?: boolean;
			/**
			 * The core's typed amount (`GistAmount`): said by the shared formatter with every flag
			 * (raw units, at least / at most, an increase; `near` only as "about").
			 */
			amount?: AmountLike;
			/** A change's direction (`ChangeSign`), before the typed amount. */
			sign?: '+' | '−';
			/** The symbol is the token's own claim (its `symbol()`), not a list's. */
			claim?: boolean;
			/** What the core cleaned or cut of the symbol shown (`RunToken.symbol_cleaning`, round 23). */
			cleaning?: { removed: string[]; cut_from?: number | null } | null;
	  }
	| { kind: 'number'; text: string }
	| { kind: 'block'; position: Position }
	| { kind: 'network'; id: string; name: string | null }
	| { kind: 'count'; n: number; of: 'statements' | 'items' }
	/** A long list: its first `shown`, then "另有 N 个" opening the rest in place. */
	| { kind: 'list'; items: DigestValue[]; shown: number }
	| { kind: 'created'; block: string | null; at: string | null }
	| { kind: 'txs'; n: string }
	/** Who deployed it, as the explorer answers. */
	| { kind: 'creator'; address: string };

export interface DigestArg {
	name: string;
	ty: string;
	value: string;
	/** The core's typed note: the signer, a name, a UTC time. */
	you?: boolean;
	named?: string | null;
	utc?: string | null;
	/** An integer whose low 160 bits are the sender's address (an interpretation of the number). */
	lowBitsSender?: boolean;
	/**
	 * The least-return argument read in the unit of the token the run paid out (core round 21c,
	 * `ArgNote::InferredAmount`): an interpretation; the raw integer stays the argument's value.
	 */
	inferred?: InferredArg | null;
}

/** An argument the core reads as an amount of one token (`ArgNote::InferredAmount`). */
export interface InferredArg {
	amount: AmountLike;
	symbol: string | null;
	/** The token, by address (said when its units are not known). */
	token: string | null;
	/** Why (core round 21d): the run moved exactly this amount (out / in), or the least-return comparison. */
	because: 'out' | 'in' | 'least';
}

/**
 * An inferred amount, said: "至少 128.812731 USDT" (a least return), "1 USDC" (moved exactly);
 * in raw units, through the shared formatter's raw mode, with the token by its address and its
 * decimals said not determined — never as if the unit were known.
 */
export function inferredText(x: InferredArg, intl: string): string {
	const n = amountShown(
		{ ...x.amount, at_least: x.because === 'least' || x.amount.at_least },
		intl
	);
	if (!x.amount.raw) return `${n}${x.symbol ? ` ${x.symbol}` : ''}`;
	const code = keyOfIntl(intl);
	const at = x.token ? short(x.token) : null;
	return say(code, INFERRED[code].raw, { n, at: !!at, token: at ?? undefined });
}
const short = (a: string) =>
	/^0x[0-9a-fA-F]{40}$/.test(a) ? `${a.slice(0, 6)}…${a.slice(-4)}` : a;

/** Why an argument is read as that amount, said (the argument table's note on it). */
export function inferredBecause(
	x: InferredArg,
	code: LangKey,
	perspective: Perspective = 'signer'
): string {
	const w = INFERRED[code].because;
	return say(code, x.because === 'out' ? w.out : x.because === 'in' ? w.in : w.least, {
		who: pick(perspective)
	});
}

/** An argument's typed note (`ArgNote`), as the digest's fields: every variant, by its kind. */
export function argNoteOf(
	note: ArgNote | null | undefined
): Omit<DigestArg, 'name' | 'ty' | 'value'> {
	if (!note) return {};
	switch (note.kind) {
		case 'TheSender':
			return { you: true };
		case 'LowBitsAreTheSender':
			return { lowBitsSender: true };
		case 'Named':
			return { named: note.name };
		case 'UtcTime':
			return { utc: note.text_utc };
		// A bytes32 shown shortened: the value itself is shown whole in the step.
		case 'Bytes32':
			return {};
		case 'InferredAmount': {
			const b = note.because;
			return {
				inferred: {
					amount: note.amount,
					symbol: note.asset.symbol ?? note.asset.identity?.name ?? null,
					token: note.asset.address ?? null,
					because:
						b.kind === 'LeastReturnCompared'
							? 'least'
							: b.kind === 'RunMovedExactly'
								? tag(b.sign) === 'In'
									? 'in'
									: 'out'
								: unhandled(b, 'least')
				}
			};
		}
		default:
			return unhandled(note, {});
	}
}

export interface DigestRow {
	id: string;
	/** A fixed label, or a third party's own name (a channel, a host). */
	label:
		| { word: DigestLabel }
		| { party: string }
		| { claimant: string }
		/** Whose assets a run's changes are when not the signer's (a Safe's): named, never "yours". */
		| { owner: { address: string; safe: boolean } };
	values: DigestValue[];
	grade: Grade | null;
	/** A fact as an RPC returned it (not proven). */
	asRpc?: boolean;
	/** The arguments table under the row (a function's). */
	args?: DigestArg[];
	/** The statements (their keys' titles) it summarises: highlighted with them. */
	keys?: string[];
	/** Still being checked. */
	pending?: boolean;
	/** The arguments are shown in the call's views (step ①'s ABI view), not under this row. */
	argsInView?: boolean;
	/** The call views it belongs to (`Report.views`, by index). */
	view?: number | null;
	/** Where in step ① it belongs when its grade is a fact (a group's id). */
	home?: string;
	/** The datum is a third party's claim (its basis is a Claim): step ③ when it is not a fact. */
	claim?: boolean;
	/** The basis its grade comes from, where the row stays put whatever it is (a function's ABI). */
	basis?: Basis | null;
}

export interface DigestGroup {
	id: string;
	/** request · contract (with its address and name) · function · run · claims · inferred. */
	kind: 'request' | 'contract' | 'function' | 'run' | 'claims' | 'inferred';
	address?: string;
	name?: string | null;
	identity?: string | null;
	/**
	 * A generic proxy named by its implementation (round 20): the name the proxy's own sources give
	 * (`ContractCard.proxy_name`), said beside the implementation's.
	 */
	proxyName?: string | null;
	rows: DigestRow[];
	/** The call's three views (`Report.views`, by index), shown under a function group. */
	view?: number | null;
}

export type Digest = Record<StepKey, DigestGroup[]>;

/** A chain the view knows (ViewModel.chains): its name and native coin, and whether the name is the directory's. */
export interface ChainInfo {
	id: string | number | bigint;
	name: string;
	native_symbol?: string | null;
	native_decimals?: number | null;
	per_directory?: boolean;
}

export interface DigestContext {
	/** The chain the report is on (the request's, else the chosen one). */
	chainId: string;
	/** The network was chosen here (the request names none). */
	chosen: boolean;
	chains?: readonly ChainInfo[];
	/** The data service's host (the chain directory, the token list). */
	dataHost: string;
	/** Logos from the data service's token list are drawn on this page. */
	listed?: boolean;
	/** Whom the words address (`perspectiveOf(report)`; default: the signer). */
	perspective?: Perspective;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;
const lower = (a: string | null | undefined) => (a ?? '').toLowerCase();

type Card = NonNullable<Report['contracts'][number]['card']>;
type Identity = NonNullable<Card['name']>;
type Profile = NonNullable<Card['profile']>;
type CoreRef = Report['layers']['facts']['generic'][number];

/** A datum's grade by its basis; an inconclusive one states nothing, so it has none. */
const gradeOfBasis = (b: Basis | null | undefined): Grade | null =>
	b && tag(b) !== 'Inconclusive' ? gradeOf(b) : null;
/**
 * A datum's grade by its basis, or `fallback` when it carries none (an older report); an
 * inconclusive basis never falls back: it has no grade.
 */
const gradeOr = (b: Basis | null | undefined, fallback: Grade): Grade | null =>
	tag(b) === 'Inconclusive' ? null : (gradeOfBasis(b) ?? fallback);

/** A digest amount as shown: the typed amount by the shared formatter (every flag said), signed. */
export function shownAmount(
	v: Extract<DigestValue, { kind: 'amount' }>,
	intl: string,
	code: LangKey
): string | null {
	if (!v.amount) return null;
	return `${v.sign ?? ''}${amountShown(v.amount, intl, code)}`;
}
const rpc = (b: Basis | null | undefined) => tag(b) === 'Rpc';

/** The chain's name: the view's list, else the shared table. */
export function chainName(id: string, chains: readonly ChainInfo[] = []): string | null {
	return chains.find((c) => String(c.id) === id)?.name ?? CHAIN_NAMES[id] ?? null;
}

/** The steps whose parts are still being checked (gather's pending sections, a profile still asked). */
export function pendingSteps(report: Report): Set<StepKey> {
	const out = new Set<StepKey>();
	for (const p of gather(report).pending) {
		switch (p.origin.name) {
			case 'simulation':
				out.add('simulation');
				break;
			case 'contract':
				// The ABI the call is named by comes with the contract's check.
				out.add('facts');
				out.add('interpretation');
				break;
			case 'readable':
			case 'appData':
				out.add('declarations');
				break;
			default:
				out.add('facts');
		}
	}
	const profiles = [
		...report.contracts.flatMap((c) => [c.card?.profile, c.delegate_card?.profile]),
		...(report.accounts ?? []).map((a) => a.profile)
	];
	if (profiles.some((p) => tag(p?.status) === 'Pending')) out.add('declarations');
	return out;
}

/** Every statement of the core's layers, flat (absent in reports recorded before them). */
function refsOf(report: Report): { ref: CoreRef; step: string; subject: unknown }[] {
	const layers = (report as { layers?: Report['layers'] | null }).layers;
	if (!layers || typeof layers !== 'object') return [];
	const out: { ref: CoreRef; step: string; subject: unknown }[] = [];
	for (const [step, L] of Object.entries(layers)) {
		for (const g of L?.groups ?? [])
			for (const ref of [...(g.essential ?? []), ...(g.more ?? [])])
				out.push({ ref, step, subject: g.subject });
		for (const ref of L?.generic ?? []) out.push({ ref, step, subject: null });
	}
	return out;
}

/**
 * Whose the run's "signer-side" changes are, when the card says they are another account's (the
 * overview's `AssetsBelongTo`, a Safe executing a batch): that account, named; null when yours.
 * The same ownership data the card uses, so the card and step ② never disagree.
 */
export function assetsOwnerOf(
	report: Report,
	changes: readonly { account: string }[]
): { owner: { address: string; safe: boolean } } | null {
	const what = (report as { overview?: { what?: { conditions?: unknown[] } } | null }).overview
		?.what;
	const belongs = (what?.conditions ?? []).find((c) => tag(c) === 'AssetsBelongTo') as
		{ account?: { address?: string | null; kind?: unknown; is_signer?: boolean } } | undefined;
	const a = belongs?.account;
	if (!a?.address || a.is_signer) return null;
	const owner = a.address.toLowerCase();
	// Only when the changes are that account's (each of them): else they are said as they are.
	if (changes.length && !changes.every((c) => lower(c.account) === owner)) return null;
	return { owner: { address: a.address, safe: tag(a.kind) === 'Safe' } };
}

/**
 * A signed message's terms from the overview's typed slots (an order's Gives, Get, consideration
 * counts; an allowance's members and spender), for step ④ in the reader's words.
 */
function signedTerms(report: Report, addressValue: (address: string) => DigestValue): DigestRow[] {
	if (!report.signature) return [];
	const what = (report as { overview?: { what?: { slots?: unknown[]; grade?: unknown } } | null })
		.overview?.what;
	if (!what) return [];
	type S = { kind: string; role?: unknown };
	const slots = (what.slots ?? []) as S[];
	const find = <T>(kind: string, role?: string) =>
		slots.find((x) => x.kind === kind && (!role || tag(x.role) === role)) as (S & T) | undefined;
	const grade = gradeOfCore(what.grade);
	type Asset = {
		address?: string | null;
		symbol?: string | null;
		native?: boolean;
		symbol_is_claim?: boolean;
		identity?: { name?: string | null } | null;
	};
	type Amt = { text?: string; value?: string | null; unlimited?: boolean };
	const amount = (asset: Asset, a: Amt | null | undefined, count?: number): DigestValue => {
		const symbol = asset.symbol ?? (asset.native ? 'ETH' : (asset.identity?.name ?? null)) ?? null;
		const token = asset.address ?? null;
		const claim = ownClaim(report, token, !!asset.symbol && asset.symbol_is_claim);
		// The typed amount, said by the shared formatter (no limit, at least…); a count of NFTs as is.
		if (a)
			return {
				kind: 'amount',
				text: a.value ?? a.text ?? '',
				symbol,
				token,
				claim,
				amount: a as AmountLike
			};
		return {
			kind: 'amount',
			text: count != null ? String(count) : '',
			symbol,
			token,
			claim,
			exact: true
		};
	};
	const rows: DigestRow[] = [];
	const row = (id: string, word: DigestLabel, values: DigestValue[]) =>
		rows.push({ id: `signed:${id}`, label: { word }, values, grade, keys: [] });
	const gives = find<{ items: { asset: Asset; count: number; amount?: Amt | null }[] }>('Gives');
	if (gives?.items.length) {
		const total = find<{ count: number }>('Count', 'Items')?.count;
		const items = [...gives.items]
			.sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
			.map((i) => amount(i.asset, i.amount, i.amount ? undefined : i.count));
		row('gives', 'orderGives', [
			...(total ? [{ kind: 'count', n: total, of: 'items' } as DigestValue] : []),
			{ kind: 'list', items, shown: 3 }
		]);
	} else {
		const asset = find<{ asset: Asset }>('Asset', 'Give');
		if (asset)
			row('gives', 'orderGives', [
				amount(asset.asset, find<{ amount: Amt }>('Amount', 'Give')?.amount)
			]);
	}
	const get = find<{ asset: Asset }>('Asset', 'Get');
	if (get)
		row('gets', 'orderGets', [amount(get.asset, find<{ amount: Amt }>('Amount', 'Get')?.amount)]);
	const others = find<{ count: number }>('Count', 'ConsiderationToOthers')?.count;
	if (others) row('others', 'orderToOthers', [{ kind: 'count', n: others, of: 'items' }]);
	const members = find<{ members: { asset: Asset; amount?: Amt | null }[] }>('Allowances');
	const permitted = slots.filter((x) => x.kind === 'Asset' && tag(x.role) === 'Permitted') as (S & {
		asset: Asset;
	})[];
	const allowances = members?.members.length
		? members.members.map((m) => amount(m.asset, m.amount))
		: permitted.length === 1
			? [amount(permitted[0].asset, find<{ amount: Amt }>('Amount', 'Permitted')?.amount)]
			: [];
	if (allowances.length)
		row('allowances', 'allowance', [{ kind: 'list', items: allowances, shown: 3 }]);
	const spender = find<{ party: { address?: string | null } }>('Party', 'Spender')?.party.address;
	if (allowances.length && spender && ADDRESS.test(spender))
		row('spender', 'spender', [addressValue(spender)]);
	return rows;
}

/** The core's fact that the signer's account is delegated (EIP-7702), by its label. */
export const SIGNER_DELEGATED = "The signer's account is delegated (EIP-7702)";

/**
 * Whose code the signer's own account runs (EIP-7702), a fact read from its code on chain: the
 * core's typed `Overview.signer_delegation` (round 23), its grade from its basis. A report from
 * before that slot existed (no `signer_delegation` key at all: the showcase's older recordings)
 * falls back to the fact `SIGNER_DELEGATED`, its addresses only (no words are read); a report
 * that has the slot and says none (`null`) has none.
 */
export function signerDelegationOf(
	report: Report
): { account: string; delegate: string; grade: Grade | null; block: string | null } | null {
	const ov = (report as unknown as { overview?: Record<string, unknown> | null }).overview;
	if (ov && 'signer_delegation' in ov) {
		const d = ov.signer_delegation as
			{ account?: string; delegate?: string; block?: unknown; basis?: Basis } | null | undefined;
		if (!d?.account || !d.delegate) return null;
		return {
			account: d.account,
			delegate: d.delegate,
			grade: (d.basis ? gradeOfBasis(d.basis) : null) ?? 'fact',
			block: d.block != null ? String(d.block) : null
		};
	}
	const f = report.facts.find((x) => x.label === SIGNER_DELEGATED);
	if (!f) return null;
	const found = f.value.match(/0x[0-9a-fA-F]{40}/g) ?? [];
	const from = requestOf(report)?.from?.toLowerCase();
	const account = found.find((a) => a.toLowerCase() === from) ?? found[0];
	const delegate = found.find((a) => a.toLowerCase() !== account?.toLowerCase());
	if (!account || !delegate) return null;
	return { account, delegate, grade: gradeOfBasis(f.basis) ?? 'fact', block: null };
}

/**
 * The block an address profile was read at is not today's (`AddressProfile.at_time`, core round
 * 23: the block's own time): its ages are counted from that block, so they read "before this
 * block", never "ago" (a case recorded in 2025 is not "deployed 2 days ago" today).
 */
export function readBeforeToday(
	p: { at_time?: unknown } | null | undefined,
	now = Date.now() / 1000
): boolean {
	const t = p?.at_time == null ? NaN : Number(p.at_time);
	return Number.isFinite(t) && now - t > 86_400;
}

/** The step digests of one report. */
export function digestOf(report: Report, ctx: DigestContext): Digest {
	const pending = pendingSteps(report);
	const facts = [...report.facts, ...(report.signature?.facts ?? [])];
	const fact = (...titles: string[]) =>
		titles.map((t) => facts.find((f) => f.label === t)).find((f) => !!f) ?? null;
	const gist = report.gist;
	const items = gist?.items ?? [];
	const refs = refsOf(report);

	// Everything the report names an address by: the contract cards, the account cards, the gist's parties.
	const named = new Map<string, Identity>();
	const cards: Card[] = [];
	for (const c of report.contracts ?? []) {
		for (const card of [c.card, c.delegate_card]) {
			if (!card) continue;
			if (!cards.some((x) => lower(x.address) === lower(card.address))) cards.push(card);
			if (card.name) named.set(lower(card.address), card.name);
		}
	}
	for (const a of report.accounts ?? []) if (a.identity) named.set(lower(a.address), a.identity);
	for (const i of items) {
		if (i.party?.address && i.party.identity && !named.has(lower(i.party.address)))
			named.set(lower(i.party.address), i.party.identity);
	}
	const addressValue = (address: string, you = false): DigestValue => {
		const id = named.get(lower(address));
		return {
			kind: 'address',
			address,
			you,
			name: id?.name ?? null,
			identity: id ? tag(id.kind) : null
		};
	};

	// ① The request: its own fields, typed (`Report.request`), each read from the request.
	const request: DigestRow[] = [];
	const envelope = requestOf(report);
	if (ctx.chainId) {
		const fromRequest = !ctx.chosen && envelope?.chain_id != null;
		request.push({
			id: 'network',
			label: { word: 'network' },
			values: [
				{
					kind: 'network',
					id: ctx.chainId,
					name:
						reportChainOf(report, ctx.chainId)?.name ?? chainName(ctx.chainId, ctx.chains) ?? null
				},
				...(ctx.chosen ? [{ kind: 'word', word: 'chosen' } as DigestValue] : [])
			],
			grade: fromRequest ? 'fact' : null,
			keys: ['Chain ID', 'Domain chain ID', 'Chain']
		});
	}
	const signature = !!report.signature;
	// The account the request names to sign it (the envelope's typed `signer`), one name per
	// perspective: 签名者 / Signer (智能账户 for a user operation), or 发送方 / Sender for a
	// transaction entered by its hash.
	const signerOf = (envelope as { signer?: string | null } | null)?.signer ?? null;
	if (signerOf && ADDRESS.test(signerOf)) {
		const method = envelope?.method ? tag(envelope.method) : '';
		request.push({
			id: 'from',
			label: {
				word:
					ctx.perspective === 'observer'
						? 'sender'
						: method === 'EthSendUserOperation'
							? 'smartAccount'
							: 'signer'
			},
			values: [addressValue(signerOf, true)],
			grade: 'fact',
			keys: ['From', 'Signer', 'Sender (smart account)']
		});
	}
	// The signer's own account runs a delegate's code (EIP-7702): who it runs, a fact read on chain.
	const ownCode = signerDelegationOf(report);
	if (ownCode)
		request.push({
			id: 'signerDelegated',
			label: { word: 'signerDelegated' },
			values: [
				addressValue(ownCode.delegate),
				{ kind: 'word', word: 'delegateCode', joined: true }
			],
			grade: ownCode.grade,
			keys: [SIGNER_DELEGATED]
		});
	if (envelope?.to && ADDRESS.test(envelope.to)) {
		request.push({
			id: 'to',
			label: { word: 'to' },
			values: [addressValue(envelope.to)],
			grade: 'fact',
			keys: ['To']
		});
	}
	const verifying = fact('Verifying contract');
	if (verifying && ADDRESS.test(verifying.value)) {
		request.push({
			id: 'verifying',
			label: { word: 'verifying' },
			values: [addressValue(verifying.value)],
			grade: gradeOfBasis(verifying.basis),
			keys: ['Verifying contract']
		});
	}
	const wei = envelope?.value_wei;
	if (wei != null && /^\d+$/.test(String(wei))) {
		const coin = nativeCoinOf(report, ctx.chainId, ctx.chains);
		// Written out from the wei in the coin's typed decimals, every digit; else the wei themselves.
		const text = coin.decimals != null ? units(String(wei), coin.decimals) : null;
		const value: DigestValue[] =
			BigInt(wei) === 0n
				? [{ kind: 'amount', text: '0', symbol: coin.symbol, token: null, exact: true }]
				: text !== null
					? [{ kind: 'amount', text, symbol: coin.symbol, token: null, exact: true }]
					: [
							{ kind: 'number', text: String(wei) },
							{ kind: 'word', word: 'wei' }
						];
		request.push({
			id: 'amount',
			label: { word: 'amount' },
			values: value,
			grade: 'fact',
			keys: ['Value', 'Value (wei, hex)']
		});
	}
	const primary = fact('Primary type');
	if (signature && primary && /^[A-Za-z_][A-Za-z0-9_]*$/.test(primary.value)) {
		request.push({
			id: 'primaryType',
			label: { word: 'primaryType' },
			values: [{ kind: 'code', text: primary.value }],
			grade: gradeOfBasis(primary.basis),
			keys: ['Primary type']
		});
	}

	// A SafeTx's Safe by its version, and what that rests on (round 19, the Facts headline's slot).
	const safeVersion = (
		(
			(report as unknown as { layers?: { facts?: { headline?: { slots?: unknown[] } | null } } })
				.layers?.facts?.headline?.slots ?? []
		).find((x) => (x as { kind?: string }).kind === 'SafeVersion') as
			{ safe: { version?: string | null; rests_on: unknown; basis: Basis } } | undefined
	)?.safe;
	if (safeVersion)
		request.push({
			id: 'safeVersion',
			label: { word: 'safeVersion' },
			values: [
				{ kind: 'name', text: `Safe${safeVersion.version ? ` ${safeVersion.version}` : ''}` },
				{ kind: 'word', word: `safeBy${tag(safeVersion.rests_on)}` as DigestWord }
			],
			grade: gradeOfBasis(safeVersion.basis),
			keys: ['Safe version']
		});

	// ① Each contract once: its code, its source, a proxy, a delegation; then its function and arguments.
	const factsGroups: DigestGroup[] = [];
	if (request.length) factsGroups.push({ id: 'request', kind: 'request', rows: request });
	const contractPending = pending.has('facts');
	for (const card of cards) {
		const rows: DigestRow[] = [];
		const a = card.address;
		if (typeof card.is_contract === 'boolean')
			rows.push({
				id: `${a}:code`,
				label: { word: 'code' },
				values: [{ kind: 'word', word: card.is_contract ? 'hasCode' : 'noCode' }],
				grade: gradeOfBasis(card.code_basis),
				asRpc: rpc(card.code_basis),
				keys: ['Bytecode', 'code']
			});
		if (card.is_contract !== false) {
			const s = card.source;
			const k = tag(s);
			// A channel's word on the sources is its claim: step ③ says it (one row per channel).
			const word: DigestWord | null =
				k === 'Reproduced'
					? 'reproduced'
					: k === 'NotFound'
						? 'notFound'
						: k === 'NotChecked'
							? 'notChecked'
							: null;
			if (word)
				rows.push({
					id: `${a}:source`,
					label: { word: 'source' },
					values: [
						{
							kind: 'word',
							word,
							// Reproduced here from the sources a channel served: which one.
							channel: s.kind === 'Reproduced' ? s.channel : null
						}
					],
					grade: gradeOfBasis(card.source_basis),
					// Its mark: the channels' own answer ("not found" included) is their claim.
					basis: card.source_basis,
					keys: ['Sources', 'Local compile', 'source']
				});
			// The compiler its sources name (reproduced: the one run here; else the channel's word).
			if (card.compiler && k !== 'NotFound')
				rows.push({
					id: `${a}:compiler`,
					label: { word: 'compiler' },
					values: [{ kind: 'code', text: card.compiler }],
					grade: gradeOfBasis(card.source_basis),
					keys: ['Sources', 'Local compile', 'source'],
					claim: tag(card.source_basis) === 'Claim'
				});
		}
		const proxy = card.proxy;
		if (proxy) {
			const values: DigestValue[] = [{ kind: 'word', word: 'proxy' }];
			if (proxy.implementation && ADDRESS.test(proxy.implementation)) {
				if (proxy.implementation_name)
					named.set(lower(proxy.implementation), proxy.implementation_name);
				values.push(addressValue(proxy.implementation));
			}
			if (proxy.upgradeable === true) values.push({ kind: 'word', word: 'upgradeable' });
			rows.push({
				id: `${a}:proxy`,
				label: { word: 'proxy' },
				values,
				grade: gradeOfBasis(proxy.basis),
				asRpc: rpc(proxy.basis),
				keys: ['Proxy'],
				claim: tag(proxy.basis) === 'Claim'
			});
		} else if (card.delegatecall === false) {
			// No DELEGATECALL in the code that was read: it runs only its own code.
			rows.push({
				id: `${a}:proxy`,
				label: { word: 'proxy' },
				values: [{ kind: 'word', word: 'noProxy' }],
				grade: gradeOfBasis(card.code_basis),
				asRpc: rpc(card.code_basis),
				keys: ['Proxy']
			});
		}
		if (card.delegated_to && ADDRESS.test(card.delegated_to))
			rows.push({
				id: `${a}:delegate`,
				label: { word: 'delegate' },
				values: [addressValue(card.delegated_to)],
				grade: gradeOfBasis(card.code_basis),
				asRpc: rpc(card.code_basis),
				keys: ['Delegation (EIP-7702)']
			});
		if (!rows.length && contractPending)
			rows.push({
				id: `${a}:pending`,
				label: { word: 'code' },
				values: [{ kind: 'word', word: 'pending' }],
				grade: null,
				pending: true
			});
		factsGroups.push({
			id: `contract:${lower(a)}`,
			kind: 'contract',
			address: a,
			name: card.name?.name ?? null,
			identity: card.name ? tag(card.name.kind) : null,
			proxyName: (card as { proxy_name?: { name?: string } | null }).proxy_name?.name ?? null,
			rows
		});
	}
	// Each call's function: in ① when its ABI is a fact (sources reproduced here), with what
	// it rests on; otherwise ① keeps the selector (read from the request) and the signature,
	// named by a channel's ABI, a listing or a database, goes to ④ with its arguments.
	const fnInferred: DigestRow[] = [];
	for (const [n, c] of (report.contracts ?? []).entries()) {
		const call = c.call;
		const decoded = items
			.map((i) => i.decoded_call)
			.find((d) => d && d.source?.title === c.title && d.signature);
		const signatureText = decoded?.signature ?? call?.signature;
		const view = viewIndexOf(report, c.title, n);
		const raw = view !== null ? report.views[view].raw : null;
		const card = c.card ?? c.delegate_card;
		if (!signatureText) {
			// Not named by any ABI: the request's own selector, and its views.
			if (raw?.selector)
				factsGroups.push({
					id: `function:${c.title}`,
					kind: 'function',
					address: card?.address,
					view,
					rows: [
						{
							id: `${c.title}:selector`,
							label: { word: 'selector' },
							values: [{ kind: 'code', text: raw.selector }],
							grade: gradeOfBasis(raw.basis),
							keys: ['Function selector', 'Selector']
						}
					]
				});
			continue;
		}
		const standing = tag(decoded?.abi ?? call?.standing);
		const basis = (
			standing === 'Reproduced'
				? { kind: 'Verified', how: '' }
				: standing === 'Database'
					? { kind: 'Inference' }
					: { kind: 'Claim', source: '' }
		) as Basis;
		const args: DigestArg[] = decoded
			? decoded.args.map((g) => ({
					name: g.name,
					ty: g.ty,
					value: g.value,
					...argNoteOf(g.note)
				}))
			: (call?.rows ?? [])
					.filter((r) => r.depth === 0)
					.map((r) => ({ name: r.name, ty: r.ty, value: r.value }));
		const channel =
			tag(card?.source) === 'ChannelSays' ? (card!.source as { channel: string }).channel : null;
		const by = byWord(standing);
		const fnRow: DigestRow = {
			id: `${c.title}:function`,
			label: { word: 'function' },
			values: [
				{ kind: 'code', text: signatureText },
				...(by
					? [
							{
								kind: 'word',
								word: by,
								channel: by === 'byChannel' ? channel : null
							} as DigestValue
						]
					: [])
			],
			grade: gradeOf(basis),
			// Its mark: a channel's ABI is a claim, a selector database's guess an inference.
			basis,
			args,
			argsInView: view !== null,
			view,
			keys: [c.title, 'Called function', 'Arguments', 'ABI']
		};
		if (standing === 'Reproduced') {
			factsGroups.push({
				id: `function:${c.title}`,
				kind: 'function',
				address: card?.address,
				view,
				rows: [fnRow]
			});
			continue;
		}
		fnInferred.push(fnRow);
		// ① keeps what the request itself says: the selector.
		const selector =
			raw?.selector ??
			(report.contracts.length === 1 ? fact('Function selector', 'Selector') : null)?.value ??
			null;
		const selectorBasis =
			raw?.basis ??
			(report.contracts.length === 1 ? fact('Function selector', 'Selector')?.basis : null);
		if (selector && /^0x[0-9a-fA-F]{8}$/.test(selector))
			factsGroups.push({
				id: `function:${c.title}`,
				kind: 'function',
				address: card?.address,
				view,
				rows: [
					{
						id: `${c.title}:selector`,
						label: { word: 'selector' },
						values: [{ kind: 'code', text: selector }],
						grade: gradeOfBasis(selectorBasis),
						keys: ['Function selector', 'Selector']
					}
				]
			});
	}
	// A contract's function sits right under the contract it calls.
	const ordered: DigestGroup[] = [];
	for (const g of factsGroups) {
		if (g.kind === 'function') continue;
		ordered.push(g);
		if (g.kind === 'contract')
			ordered.push(
				...factsGroups.filter((f) => f.kind === 'function' && lower(f.address) === lower(g.address))
			);
	}
	ordered.push(...factsGroups.filter((f) => f.kind === 'function' && !ordered.includes(f)));

	// ② The run.
	const run: DigestRow[] = [];
	const sim = report.simulation;
	const simPending = pending.has('simulation');
	const outcome = outcomeOf(report);
	if (simPending) {
		run.push({
			id: 'outcome',
			label: { word: 'outcome' },
			values: [{ kind: 'word', word: 'pending' }],
			grade: null,
			pending: true
		});
	} else if (outcome) run.push(outcome);
	// A failing run: the transfers its calls attempted before the failure (round 19), each with its
	// token, amount (in the token's typed decimals, else its raw units), parties and whether it completed.
	const attempted = ((sim as { attempted?: AttemptedMovement[] } | null)?.attempted ??
		[]) as AttemptedMovement[];
	// The run's own reads of a token (core round 21d/e): its symbol and decimals.
	const runTokens = (
		sim as {
			tokens?: {
				token: string;
				symbol?: string | null;
				decimals?: unknown;
				symbol_cleaning?: { removed: string[]; cut_from?: number | null } | null;
			}[];
		} | null
	)?.tokens;
	const reverted = ['Reverts', 'Halted'].includes(tag(sim?.outcome));
	attempted.forEach((m, i) => {
		const t = tokenOf(report, m.token);
		const read = runTokens?.find((x) => x.token.toLowerCase() === m.token.toLowerCase());
		// The movement's own (core: `AttemptedMovement.symbol` / `decimals`), else the report's.
		const dec = m.decimals ?? t?.decimals ?? read?.decimals;
		const decimals = dec == null ? null : Number(dec);
		const text = decimals != null ? units(m.amount_raw, decimals) : null;
		run.push({
			id: `attempted:${i}`,
			label: { word: 'attempted' },
			values: [
				{
					kind: 'amount',
					text: text ?? m.amount_raw,
					// Exact in the steps (every significant decimal); raw units when no decimals.
					amount:
						text != null
							? { value: text, text }
							: { value: m.amount_raw, text: m.amount_raw, raw: true },
					symbol: m.symbol ?? t?.symbol ?? read?.symbol ?? null,
					token: m.token,
					// The run's own read of the symbol, cleaned where it entered: said beside it.
					cleaning:
						m.symbol == null && t?.symbol == null && read?.symbol != null
							? (read.symbol_cleaning ?? null)
							: null,
					// From whichever source gave the symbol shown: the movement's or the run's own read
					// (the token's answer), else the report's naming of it.
					claim: ownClaim(
						report,
						m.token,
						m.symbol != null ? true : t?.symbol != null ? t.claim === true : read?.symbol != null
					)
				},
				{ kind: 'address', address: m.from },
				{ kind: 'word', word: 'to' },
				{ kind: 'address', address: m.to },
				// A transfer that ran before the whole call reverted is undone with it: never "done".
				{
					kind: 'word',
					word: !m.transfer_completed
						? 'notCompleted'
						: reverted
							? 'reachedThenReverted'
							: 'completed'
				}
			],
			grade: gradeOr(m.basis, 'simulation')
		});
	});
	if (sim && tag(sim.status) === 'Done' && !sim.skipped) {
		if (sim.gas_used != null)
			run.push({
				id: 'gas',
				label: { word: 'gas' },
				values: [{ kind: 'number', text: String(sim.gas_used) }],
				grade: 'simulation',
				keys: ['Gas used (simulated)']
			});
		// The run's balance and ownership changes, typed (core round 19, `Overview.changes`), by
		// account: the signer's under "your assets", every other account in a row of its own, named
		// (never an unlabelled change); the statements' prose (`observed`) only on older reports.
		const shown = ((report as { overview?: { changes?: BalanceChange[] } | null }).overview
			?.changes ?? []) as BalanceChange[];
		const changeValue = (c: BalanceChange): DigestValue => {
			const out = tag(c.sign) === 'Out';
			const sym =
				c.asset.symbol ??
				(c.asset.native ? nativeCoinOf(report, ctx.chainId, ctx.chains).symbol : null) ??
				c.asset.identity?.name ??
				null;
			return c.token_id != null || !c.amount
				? {
						kind: 'name',
						text: `${out ? '−' : '+'}${sym ?? c.asset.address ?? ''}${c.token_id != null ? ` #${c.token_id}` : ''}`
					}
				: {
						kind: 'amount',
						text: `${out ? '-' : '+'}${c.amount.value ?? c.amount.text}`,
						symbol: sym,
						token: c.asset.address ?? null,
						signed: true,
						amount: c.amount,
						sign: out ? '−' : '+',
						claim: ownClaim(report, c.asset.address, !!c.asset.symbol && c.asset.symbol_is_claim)
					};
		};
		// A row's grade: the weakest of its changes' (an inconclusive one: none).
		const changesGrade = (list: BalanceChange[]): Grade | null => {
			const grades = list.map((c) => gradeOr(c.basis, 'simulation'));
			return grades.includes(null) ? null : grades.reduce((a, b) => weaker(a, b), grades[0]);
		};
		if (shown.length) {
			const mineTyped = shown.filter((c) => c.is_signer);
			run.push({
				id: 'changes',
				label: assetsOwnerOf(report, mineTyped) ?? { word: 'changes' },
				values: mineTyped.length
					? mineTyped.map(changeValue)
					: [{ kind: 'word', word: reportPower(report) ? 'noChangePower' : 'noChange' }],
				grade: mineTyped.length ? changesGrade(mineTyped) : 'simulation',
				keys: mineTyped.length ? mineTyped.map((c) => keyOf(c.source)) : ['Balances']
			});
			const accounts = new Map<string, BalanceChange[]>();
			for (const c of shown) {
				if (c.is_signer) continue;
				const k = lower(c.account);
				accounts.set(k, [...(accounts.get(k) ?? []), c]);
			}
			// The request's signer (who the card calls "you") is never "another account" (u23 F11).
			const signer = lower(
				String((report as { request?: { signer?: string | null } }).request?.signer ?? '')
			);
			for (const [k, list] of accounts)
				run.push({
					id: `changes:${k}`,
					label: { word: signer && k === signer ? 'signerChanges' : 'otherChanges' },
					values: [
						ADDRESS.test(list[0].account)
							? addressValue(list[0].account)
							: { kind: 'code', text: list[0].account },
						...list.map(changeValue)
					],
					grade: changesGrade(list),
					keys: list.map((c) => keyOf(c.source))
				});
		}
		// A token's events and its balance change differ (typed, round 20): each, by how much.
		const diffs = ((sim as { event_differences?: EventBalanceDifference[] }).event_differences ??
			[]) as EventBalanceDifference[];
		diffs.forEach((d, i) =>
			run.push({
				id: `eventDiff:${i}`,
				label: { word: 'eventDiff' },
				values: [
					{
						kind: 'eventDiff',
						event: d.event_amount,
						balance: /^[+\-−]/.test(d.balance_change) ? d.balance_change : `+${d.balance_change}`,
						difference: d.difference,
						symbol: tokenOf(report, d.token)?.symbol ?? null,
						token: d.token,
						claim: ownClaim(report, d.token, tokenOf(report, d.token)?.claim === true),
						rounding: d.rounding
					}
				],
				grade: gradeOr(d.basis, 'simulation'),
				keys: [
					"A token's events and its balance differ by rounding",
					"A token's events and its balances disagree"
				]
			})
		);
		const mine = shown.length ? [] : (sim.observed ?? []).filter((c) => c.signer);
		if (!shown.length)
			run.push({
				id: 'changes',
				label: { word: 'changes' },
				values: mine.length
					? mine.map((c) => ({
							kind: 'amount' as const,
							text: c.change,
							symbol: c.asset,
							token: c.token ?? null,
							signed: true
						}))
					: [{ kind: 'word', word: reportPower(report) ? 'noChangePower' : 'noChange' }],
				grade: mine.length ? gradeOfBasis(mine[0].basis) : 'simulation',
				keys: mine.length ? mine.map((c) => c.asset) : ['Balances']
			});
		const position = positionOf((sim as { position?: unknown }).position);
		if (position)
			run.push({
				id: 'state',
				label: { word: 'state' },
				values: [{ kind: 'block', position }],
				grade: null,
				keys: ['State read at', 'Run in']
			});
	}

	// ③ Who says what: one row per third party.
	const claims: DigestRow[] = [];
	const cardsAll = [...cards];
	const source = new Map<string, DigestRow>();
	// Each channel that served sources: the address, and whether they were reproduced here
	// (`SourceStanding::Reproduced { channel }`); one row per channel.
	const served = (
		address: string,
		standing: Card['source'] | null | undefined,
		basis: Basis | null | undefined
	) => {
		if (standing?.kind !== 'ChannelSays' && standing?.kind !== 'Reproduced') return;
		const channel = standing.channel;
		const row = source.get(channel) ?? {
			id: `source:${channel}`,
			label: { party: channel },
			values: [] as DigestValue[],
			// A channel's word is its claim; sources reproduced here are what was compiled.
			grade: gradeOr(basis, 'interpretation'),
			keys: ['Source channels', 'Sources', 'Local compile']
		};
		row.values.push(addressValue(address), {
			kind: 'word',
			word: standing.kind === 'Reproduced' ? 'sourceServedReproduced' : 'sourceServed'
		});
		source.set(channel, row);
	};
	for (const card of cardsAll) {
		served(card.address, card.source, card.source_basis);
		const impl = card.proxy?.implementation;
		// The implementation's sources: a channel's word unless reproduced (no basis of their own).
		if (impl)
			served(
				impl,
				card.proxy?.implementation_source,
				card.proxy?.implementation_source?.kind === 'Reproduced'
					? card.source_basis
					: ({ kind: 'Claim', source: '' } as Basis)
			);
	}
	claims.push(...source.values());
	// ERC-7730: a descriptor for the request, or none (the registry checked); graded by the
	// rendering's own basis (`ReadableSection.basis`, a descriptor's claim).
	const readable = report.readable ?? [];
	const rendering = readable.find((r) => r.basis && tag(r.claimant) === 'Erc7730Descriptor');
	if (readable.length) {
		const has = readable.some((r) => !!r.display);
		const waiting = readable.some((r) => tag(r.status) === 'Pending');
		const done = readable.some((r) => tag(r.status) === 'Done');
		// The descriptor a described call rests on (core round 21): who published it, where, attested.
		const described = (
			(report.overview?.what?.slots ?? []) as { kind: string; call?: unknown }[]
		).find((x) => x.kind === 'Described')?.call as
			| {
					provenance: {
						owner?: string | null;
						legal_name?: string | null;
						url?: string | null;
						path: string;
						attested: boolean;
						file?: string | null;
						registry?: { kind: string } | null;
						via_implementation?: boolean;
					};
			  }
			| undefined;
		const p = described?.provenance;
		if (has || waiting || done)
			claims.push({
				id: 'erc7730',
				label: { word: 'erc7730' },
				values: [
					{
						kind: 'word',
						word: has ? 'descriptor' : waiting ? 'pending' : 'noDescriptor'
					},
					...(p
						? ([
								...(p.owner ? [{ kind: 'name', text: p.owner }] : []),
								...(p.legal_name && p.legal_name !== p.owner
									? [{ kind: 'name', text: p.legal_name }]
									: []),
								...(p.url ? [{ kind: 'code', text: p.url }] : []),
								// The registry's file (core round 21c), in the registry it is from.
								...(p.file ? [{ kind: 'code', text: p.file }] : []),
								...(p.registry?.kind === 'Official'
									? [{ kind: 'word', word: 'registryOfficial' }]
									: []),
								// For the implementation the proxy runs, not the proxy's own code.
								...(p.via_implementation ? [{ kind: 'word', word: 'viaImplementation' }] : []),
								{ kind: 'word', word: p.attested ? 'attested' : 'notAttested' }
							] as DigestValue[])
						: [])
				],
				grade: has ? gradeOfBasis(rendering?.basis) : null,
				pending: !has && waiting,
				keys: ['ERC-7730 descriptor']
			});
	}
	// The network's name from the chain directory (`Report.chain.source`, else the view's list): its claim.
	const info = ctx.chains?.find((c) => String(c.id) === ctx.chainId);
	const own = reportChainOf(report, ctx.chainId);
	const byDirectory = own ? own.source?.kind === 'Directory' : !!info?.per_directory;
	if (ctx.chainId && byDirectory) {
		claims.push({
			id: 'chain-directory',
			label: { party: ctx.dataHost },
			values: [
				{ kind: 'network', id: ctx.chainId, name: own?.name ?? info?.name ?? null },
				{ kind: 'word', word: 'chainNamed' }
			],
			grade: 'interpretation',
			keys: ['Chain']
		});
	}
	// Elume's own list: the protocols it names, and whether the code on chain is the listed one.
	const listed = new Map<string, Identity>();
	for (const [address, id] of named) if (tag(id.kind) === 'KnownProtocol') listed.set(address, id);
	for (const [address, id] of listed) {
		const code = tag(id.code);
		const values: DigestValue[] = [
			{ ...(addressValue(address) as Extract<DigestValue, { kind: 'address' }>) },
			{ kind: 'word', word: 'listed' }
		];
		if (code === 'Matches') values.push({ kind: 'word', word: 'codeMatches' });
		else if (code === 'Differs') values.push({ kind: 'word', word: 'codeDiffers' });
		claims.push({
			id: `listed:${address}`,
			label: { party: 'Elume' },
			values,
			grade: gradeOfBasis(id.basis)
		});
	}
	// An explorer's word on an address (created, transactions), as it answered.
	const profiled = new Set<string>();
	const profiles: { address: string; profile: Profile }[] = [
		...cards.map((c) => ({ address: c.address, profile: c.profile })),
		...(report.accounts ?? []).map((a) => ({ address: a.address, profile: a.profile }))
	].filter((p): p is { address: string; profile: Profile } => !!p.profile);
	for (const { address, profile } of profiles) {
		if (profiled.has(lower(address))) continue;
		profiled.add(lower(address));
		const st = profile.status;
		const k = tag(st);
		if (k !== 'Answered' && k !== 'Pending' && k !== 'NotAnswered') continue;
		const url = (st as { url?: string }).url ?? '';
		const host = URL.canParse(url) ? new URL(url).host : '';
		if (!host) continue;
		const values: DigestValue[] = [addressValue(address)];
		if (k === 'Pending') values.push({ kind: 'word', word: 'pending' });
		else if (k === 'NotAnswered') values.push({ kind: 'word', word: 'notAnswered' });
		else {
			const block = profile.created_block != null ? String(profile.created_block) : null;
			if (block || profile.created_at)
				values.push({ kind: 'created', block, at: profile.created_at ?? null });
			if (profile.transactions != null)
				values.push({ kind: 'txs', n: String(profile.transactions) });
			if (profile.creator && ADDRESS.test(profile.creator))
				values.push({ kind: 'creator', address: profile.creator });
			if (values.length === 1) continue;
		}
		claims.push({
			id: `profile:${lower(address)}`,
			label: { party: host },
			values,
			grade: gradeOfBasis(profile.basis),
			pending: k === 'Pending'
		});
	}
	// A token's own symbol (it says so itself).
	const tokens = new Map<string, { symbol: string; basis: Basis | null }>();
	for (const i of items) {
		for (const asset of [i.asset, i.counter?.asset]) {
			if (
				asset?.address &&
				asset.symbol &&
				asset.symbol_is_claim &&
				!tokens.has(lower(asset.address))
			)
				tokens.set(lower(asset.address), {
					symbol: asset.symbol,
					basis: asset.identity?.basis ?? null
				});
		}
	}
	for (const [address, t] of tokens)
		claims.push({
			id: `token:${address}`,
			label: { word: 'token' },
			values: [
				{ kind: 'amount', text: '', symbol: t.symbol, token: address },
				{ kind: 'word', word: 'selfDeclared' }
			],
			grade: gradeOr(t.basis, 'interpretation')
		});
	if (ctx.listed)
		claims.push({
			id: 'logos',
			label: { party: ctx.dataHost },
			values: [{ kind: 'word', word: 'logos' }],
			grade: 'interpretation'
		});
	// Any other third party the core's layers name: who, and how many statements.
	const COVERED = new Set([
		'Sourcify',
		'Blockscout',
		'Etherscan',
		'SourceChannel',
		'Erc7730Descriptor',
		'ChainDirectory',
		'ElumeList',
		'ExplorerProfile',
		'TheToken',
		'ElumeInference'
	]);
	const others = new Map<string, { n: number; grade: Grade | null }>();
	for (const { ref, step } of refs) {
		const k = tag(ref.claimant);
		if (step !== 'declarations' || !k || COVERED.has(k)) continue;
		const o = others.get(k) ?? { n: 0, grade: refGrade(ref) };
		o.n++;
		others.set(k, o);
	}
	for (const [k, o] of others)
		claims.push({
			id: `claimant:${k}`,
			label: { claimant: k },
			values: [{ kind: 'count', n: o.n, of: 'statements' }],
			grade: o.grade
		});

	// ④ What is inferred, and from what: how the function and the contract are named.
	const inferred: DigestRow[] = [];
	inferred.push(...fnInferred);
	for (const card of cards) {
		const id = card.name;
		if (!id) continue;
		const k = tag(id.kind);
		const fromClaim = tag(id.basis) === 'Claim';
		const channel =
			tag(card.source) === 'ChannelSays' ? (card.source as { channel: string }).channel : null;
		const word: DigestWord =
			k === 'KnownProtocol'
				? 'nameListed'
				: k === 'Ens'
					? 'nameEns'
					: k === 'SelfDeclared'
						? 'nameSelf'
						: fromClaim
							? 'nameFromChannel'
							: 'nameFromSources';
		inferred.push({
			id: `${card.address}:name`,
			label: { word: 'contractName' },
			values: [
				// Whose name it is: the address (step ④ lists several contracts' rows together).
				{ kind: 'address', address: card.address },
				{ kind: 'name', text: id.name, identity: k },
				{ kind: 'word', word, channel }
			],
			grade: gradeOfBasis(id.basis),
			keys: ['name'],
			home: `contract:${lower(card.address)}`,
			claim: fromClaim
		});
	}

	// ④ A signed message's own terms, typed (the overview's slots): what an order gives and gets,
	// what an allowance grants and to whom; the core's sentences about them stay in the log.
	inferred.push(...signedTerms(report, addressValue));

	return placeByGrade({
		facts: ordered,
		simulation: run.length ? [{ id: 'run', kind: 'run', rows: run }] : [],
		declarations: claims.length ? [{ id: 'claims', kind: 'claims', rows: claims }] : [],
		interpretation: inferred.length ? [{ id: 'inferred', kind: 'inferred', rows: inferred }] : []
	});
}

/**
 * A row goes in the step its grade says: a fact (sources reproduced here, a datum verified or
 * read) in ①, under the group it belongs to; an interpretation in ① — a third party's claim —
 * in ③, any other (an ABI from a channel, an inference) in ④.
 */
/** A row moved out of its contract's group, its address first (never a bare "源码 未找到"). */
const whose = (r: DigestRow, address: string): DigestRow =>
	r.values.some((v) => v.kind === 'address' && lower(v.address) === lower(address))
		? r
		: { ...r, values: [{ kind: 'address', address }, ...r.values] };

export function placeByGrade(d: Digest): Digest {
	const facts = d.facts.map((g) => ({ ...g, rows: [...g.rows] }));
	const toClaims: DigestRow[] = [];
	const toInferred: DigestRow[] = [];
	for (const g of facts) {
		const keep: DigestRow[] = [];
		for (const r of g.rows) {
			if (r.grade !== 'interpretation') keep.push(r);
			// Out of its contract's group, a row says whose it is: the contract's address first.
			else
				(r.claim ? toClaims : toInferred).push(
					g.kind === 'contract' && g.address ? whose(r, g.address) : r
				);
		}
		g.rows = keep;
	}
	const inferred: DigestRow[] = [];
	for (const g of d.interpretation)
		for (const r of g.rows) {
			if (r.grade !== 'fact') {
				inferred.push(r);
				continue;
			}
			const home = facts.find((x) => x.id === r.home);
			if (home) home.rows.push(r);
			else facts.push({ id: `placed:${r.id}`, kind: 'inferred', rows: [r] });
		}
	inferred.push(...toInferred);
	const claims = [...d.declarations.flatMap((g) => g.rows), ...toClaims];
	return {
		// A group left with nothing to show (its rows placed elsewhere) goes, unless it is a
		// contract's (its head names the contract) or carries the call's views.
		facts: facts.filter((g) => g.rows.length || g.kind === 'contract' || g.view != null),
		simulation: d.simulation,
		declarations: claims.length ? [{ id: 'claims', kind: 'claims', rows: claims }] : [],
		interpretation: inferred.length ? [{ id: 'inferred', kind: 'inferred', rows: inferred }] : []
	};
}

/** How a call's function is named, as a word: by its ABI's standing. */
function byWord(standing: string): DigestWord | null {
	return standing === 'Reproduced'
		? 'byReproduced'
		: standing === 'Channel'
			? 'byChannel'
			: standing === 'Database'
				? 'byDatabase'
				: standing === 'ListedCode'
					? 'byListedCode'
					: null;
}

/** The call views (`Report.views`) of a contract section, by its title (as the core pairs them), else by its place. */
export function viewIndexOf(report: Report, title: string, n: number): number | null {
	const views = (report as { views?: Report['views'] | null }).views;
	if (!Array.isArray(views) || !views.length) return null;
	const k = views.findIndex((v) => title === v.label || title.startsWith(`${v.label}: `));
	if (k >= 0) {
		// Several calls with one label: the n-th of them.
		const same = views
			.map((v, i) => ({ v, i }))
			.filter(({ v }) => title === v.label || title.startsWith(`${v.label}: `));
		if (same.length === 1) return k;
		const sections = report.contracts.filter(
			(c) => c.title === views[k].label || c.title.startsWith(`${views[k].label}: `)
		);
		const at = sections.findIndex((c) => c.title === title);
		return same[at]?.i ?? null;
	}
	return report.contracts.length === views.length ? n : null;
}

/** The weaker of two grades (a fact is the strongest, an interpretation the weakest). */
const RANK: Record<Grade, number> = { fact: 2, simulation: 1, interpretation: 0 };
export function weaker(a: Grade | null, b: Grade | null): Grade | null {
	if (!a) return b;
	if (!b) return a;
	return RANK[a] <= RANK[b] ? a : b;
}

/** A layers' statement's grade: the core's, never stronger than the other basis it rests on. */
function refGrade(ref: CoreRef): Grade | null {
	const own = gradeOfCore(ref.grade) ?? gradeOfBasis(ref.basis);
	return weaker(own, gradeOfBasis(ref.also_rests_on));
}

/** What a revert is, as values: the decoded custom error by its signature, else its kind. */
function revertValues(r: RevertKind, text: string): DigestValue[] {
	const values: DigestValue[] = [
		{ kind: 'word', word: r.kind === 'Validation' ? 'refused' : 'reverts' }
	];
	switch (r.kind) {
		case 'CustomError': {
			const shown = r.decoded?.signature || r.decoded?.name || text;
			if (shown) values.push({ kind: 'code', text: shown });
			break;
		}
		// The contract's own reason (`Error(string)`): its words verbatim, quoted, in mono.
		case 'ErrorString': {
			const reason = /^Error\("([\s\S]*)"\)$/.exec(text)?.[1] ?? text;
			if (reason)
				values.push({ kind: 'word', word: 'contractReason' }, { kind: 'quote', text: reason });
			break;
		}
		case 'Other':
			if (text) values.push({ kind: 'code', text });
			break;
		case 'Panic':
			values.push({ kind: 'word', word: 'panic' });
			if (text) values.push({ kind: 'code', text });
			break;
		case 'Halt':
			values.push({ kind: 'word', word: 'halt' });
			break;
		case 'NoData':
			values.push({ kind: 'word', word: 'noData' });
			break;
		// Refused before it runs: the "refused" word above says it.
		case 'Validation':
			break;
		default:
			unhandled(r, undefined);
	}
	return values;
}

/**
 * The run's outcome (`SimulationSection.outcome`). A custom error decoded with an ABI rests on
 * that ABI too: the row is graded by the weaker of the two (a channel's ABI is a claim).
 */
function outcomeOf(report: Report): DigestRow | null {
	const sim = report.simulation;
	const KEYS = ['Outcome', 'Revert, decoded', 'The request fails in simulation'];
	const row = (values: DigestValue[], grade: Grade | null): DigestRow => ({
		id: 'outcome',
		label: { word: 'outcome' },
		values,
		grade,
		keys: KEYS
	});
	const o = sim?.outcome;
	if (o) {
		switch (o.kind) {
			case 'Succeeds':
				return row([{ kind: 'word', word: 'succeeds' }], 'simulation');
			case 'Reverts': {
				const abi = o.revert.kind === 'CustomError' ? o.revert.decoded?.basis : null;
				return row(revertValues(o.revert, o.text), weaker('simulation', gradeOfBasis(abi)));
			}
			case 'Halted':
				return row(
					[
						{ kind: 'word', word: 'reverts' },
						{ kind: 'word', word: 'halt' }
					],
					'simulation'
				);
			case 'Refused':
				return row([{ kind: 'word', word: 'refused' }], 'simulation');
			case 'Inconclusive':
				return row([{ kind: 'word', word: 'inconclusive' }], null);
			default:
				unhandled(o, undefined);
		}
	}
	// No outcome: why nothing ran.
	if (!sim) return report.signature ? row([{ kind: 'word', word: 'noRunSignature' }], null) : null;
	if (tag(sim.status) === 'NoChain') return row([{ kind: 'word', word: 'noChain' }], null);
	if (sim.skipped) return row([{ kind: 'word', word: 'skipped' }], null);
	if (tag(sim.status) === 'Done') return row([{ kind: 'word', word: 'notRun' }], null);
	return null;
}

// --- Parties: the core's tags and address profiles (step ①) -------------------------------

type PartyContext = NonNullable<Card['context']>;
export type PartyTag = PartyContext['tags'][number];
type AddressProfile = NonNullable<PartyContext['profile']>;
type ListAnswer = NonNullable<PartyContext['lists']>;

/** A profile line's label (worded by LAYER_WORDS.party.label), in Onay's order. */
export type ProfileKey =
	| 'kind'
	| 'age'
	| 'deployer'
	| 'activity'
	| 'balance'
	| 'holdings'
	| 'name'
	| 'mark'
	| 'goplus'
	| 'lists'
	| 'differences';

/** A fixed word in a profile line (worded by LAYER_WORDS.party.word). */
export type ProfileWord =
	| 'contract'
	| 'noCode'
	| 'noCodeAtBlock'
	| 'deployerSender'
	| 'creatorInTx'
	| 'deployerPerSourcify'
	| 'creatorPerBlockscout'
	| 'delegatedTo'
	| 'goplusOff'
	| 'goplusPending'
	| 'goplusNoFlag'
	| 'goplusNoData'
	| 'onNoList'
	| 'notOnLoaded'
	| 'noListEnabled'
	| 'listsLoading'
	| 'moreTokens'
	| 'atLeast';

export type ProfileValue =
	| { kind: 'word'; word: ProfileWord }
	| { kind: 'address'; address: string }
	| { kind: 'bytes'; n: string }
	| { kind: 'days'; days: string; block: string }
	| { kind: 'tx'; hash: string }
	| { kind: 'block'; n: string }
	| { kind: 'time'; utc: string }
	| { kind: 'nonce'; n: string }
	| { kind: 'txs'; n: string; atLeast: boolean }
	| { kind: 'firstSeen'; block: string | null; time: string | null; hash: string }
	/**
	 * An amount in a coin or token: the number written out from its raw units in its typed
	 * decimals; `raw` when they are not known (the raw count, said as raw units).
	 */
	| {
			kind: 'amount';
			text: string;
			symbol: string | null;
			token: string | null;
			raw?: boolean;
			/** Its symbol is like a listed token's at another address: what was compared (no verdict). */
			like?: LikeListed | null;
	  }
	/** Holdings on no token list loaded for the chain: one line with how many, each on asking. */
	| { kind: 'unlisted'; tokens: ProfileValue[] }
	/** A GoPlus flag: its kind (`GoPlusKind`; null: the count of malicious contracts), field and answer. */
	| { kind: 'flag'; flag: GoPlusKind | null; field: string; answer: string }
	/** A list that names the address: its kind, title, publisher and its label there. */
	| {
			kind: 'list';
			list: 'BlockList' | 'AllowList' | 'TokenList';
			title: string;
			publisher: string;
			label: string | null;
	  }
	/** The lists that could not be read: each title, and why (the core's words). */
	| { kind: 'notLoaded'; lists: { title: string; why: string }[] }
	/** A list and Elume's table disagree on a field: the list, the field, each one's value. */
	| { kind: 'disagree'; list: string; field: string; elume: string; listed: string }
	/** The core's own words (a reason, a provider's name, a statement), shown as they are. */
	| { kind: 'core'; text: string };

/** A held token whose symbol is like a listed token's (`HoldingMarker::LikeListed`). */
export type LikeListed = Omit<Extract<HoldingMarker, { kind: 'LikeListed' }>, 'kind'>;
type HoldingMarker = NonNullable<
	NonNullable<NonNullable<Card['context']>['profile']>['tokens']
>[number]['markers'][number];

export interface ProfileLine {
	key: ProfileKey;
	values: ProfileValue[];
	/** Its datum's grade (the profile row's basis); none for a gap. */
	grade: Grade | null;
	/** Who says so, when it is a provider's claim (the basis's source). */
	/** Who says so, when it is a provider's claim: GoPlus, or the explorer (Blockscout) at its host. */
	claimBy?: ClaimBy | null;
	/** The provider's host ("据 Blockscout（explorer.testnet.arc.io）"). */
	claimHost?: string | null;
	/** Not determined: why, in the core's words. */
	gap?: string | null;
	/** A provider's or a list's answer on an inspection of a past block: asked today, not then. */
	answered?: Answered | null;
}

export interface PartyProfile {
	/** The block the profile read state at. */
	atBlock: string | null;
	lines: ProfileLine[];
	/** The deployer's own short profile: its address, nonce and first transaction. */
	deployer: { address: string; lines: ProfileLine[] } | null;
}

export interface PartyView {
	address: string;
	/** A contract card's (① has its group) or an account's. */
	of: 'contract' | 'account';
	name: string | null;
	identity: string | null;
	/** The core's tags, in its order. */
	tags: PartyTag[];
	profile: PartyProfile | null;
	/** No profile: why, from the typed data (the explorer's status); null when the core gives none. */
	/** No profile: why, as its typed reason (`GapReason`), or still being read. */
	noProfile: { why: string | null; pending: boolean } | null;
	/** What the lists say of it (and where a list and elume's table disagree). */
	lists: ProfileLine | null;
	/** When its lists and its providers answered, on an inspection of a past block (its rows'). */
	answered: { lists: Answered | null; profile: Answered | null };
	/** Its state was read at a pinned past block (its lists or providers answered after it). */
	pinned: boolean;
	/** The titles of the lists asked about it (the lists answer's `asked`, by the report's lists). */
	asked: string[];
}

/** A party profile's lines in groups: its own (read here), then one per provider, said once. */
export interface ProfileGroup {
	by: ClaimBy | null;
	host: string | null;
	/** The provider's answer on a past block: when it answered (said once, at the group's head). */
	answered: Answered | null;
	lines: ProfileLine[];
}

/**
 * A profile's lines grouped by who says them: the lines read here first (in Onay's order), then
 * each provider's (by its typed `claimBy` and host), in the order they first appear; the
 * provider and when it answered are said once, at its group's head, not on every line.
 */
export function profileGroups(lines: ProfileLine[]): ProfileGroup[] {
	const own: ProfileGroup = { by: null, host: null, answered: null, lines: [] };
	const out: ProfileGroup[] = [own];
	for (const l of lines) {
		if (!l.claimBy) {
			own.lines.push(l);
			continue;
		}
		const host = l.claimHost ?? null;
		let g = out.find((x) => x.by === l.claimBy && x.host === host);
		if (!g) out.push((g = { by: l.claimBy, host, answered: null, lines: [] }));
		g.answered ??= l.answered ?? null;
		g.lines.push(l);
	}
	return out.filter((g) => g.lines.length);
}

const str = (v: unknown) => (v == null ? null : String(v));

export { units };

/** A profile's lines in Onay's order: each with its datum's grade, or the gap with its reason. */
/** A URL's host; null when it is not one. */
function hostOf(url: unknown): string | null {
	if (typeof url !== 'string' || !url) return null;
	try {
		return new URL(url).host;
	} catch {
		return null;
	}
}

/**
 * The host a provider answered from for an address, from its statements' typed provenance
 * (`StatementRef.provenance`, core round 19): the first of that provider's rows of its card.
 */
export function providerHost(
	report: Report,
	address: string | null | undefined,
	provider: string
): string | null {
	const own = (report as unknown as { layers?: Record<string, unknown> | null }).layers;
	if (!own || !address) return null;
	const key = address.toLowerCase();
	type Ref = {
		key?: { within?: unknown };
		provenance?: { provider?: unknown; host?: string | null } | null;
	};
	for (const L of Object.values(own) as {
		groups?: { essential: Ref[]; more: Ref[] }[];
		generic?: Ref[];
	}[]) {
		const refs = [
			...(L?.groups ?? []).flatMap((g) => [...g.essential, ...g.more]),
			...(L?.generic ?? [])
		];
		for (const r of refs)
			if (
				r.provenance?.host &&
				tag(r.provenance.provider) === provider &&
				String(r.key?.within ?? '')
					.toLowerCase()
					.includes(key)
			)
				return r.provenance.host;
	}
	return null;
}

/** A profile datum's provider, from its typed field: GoPlus's own, else the explorer's (Blockscout). */
export type ClaimBy = 'GoPlus' | 'Blockscout';
const claimByOf = (row: { field: unknown; basis: Basis } | undefined): ClaimBy | null =>
	!row || tag(row.basis) !== 'Claim' ? null : tag(row.field) === 'GoPlus' ? 'GoPlus' : 'Blockscout';

function profileLines(
	p: AddressProfile,
	native: string | null,
	deep: boolean,
	decimals: number | null = null,
	host: string | null = null,
	goplusHost: string | null = null
): ProfileLine[] {
	const rowOf = (...fields: string[]) => p.rows.find((r) => fields.includes(tag(r.field)));
	// Why a datum is missing, as its typed reason (round 19); the core's prose stays in the raw rows.
	const gapOf = (...fields: string[]) => {
		const g = p.gaps.find((x) => fields.includes(tag(x.field)));
		return g ? tag((g as { reason?: unknown }).reason) || 'NotRead' : null;
	};
	const out: ProfileLine[] = [];
	const line = (key: ProfileKey, values: ProfileValue[], fields: string[]) => {
		const row = rowOf(...fields);
		if (values.length) {
			out.push({
				key,
				values,
				grade: gradeOfBasis(row?.basis),
				claimBy: claimByOf(row),
				claimHost: claimByOf(row) === 'GoPlus' ? goplusHost : host
			});
			return;
		}
		const why = gapOf(...fields);
		if (why) out.push({ key, values: [], grade: null, gap: why });
	};
	// Kind: code, its size, a delegation.
	const kind: ProfileValue[] = [];
	// The core's typed kind (round 19): an EOA, no code yet, delegated, a contract; older
	// reports by their code alone (no code: only "none at that block").
	const ak = tag((p as { address_kind?: unknown }).address_kind);
	if (ak === 'Delegated' || (!ak && p.delegated_to)) {
		kind.push({ kind: 'word', word: 'delegatedTo' });
		if (p.delegated_to) kind.push({ kind: 'address', address: p.delegated_to });
	} else if (ak === 'Contract' || (!ak && p.is_contract === true)) {
		kind.push({ kind: 'word', word: 'contract' });
		if (p.code_size != null) kind.push({ kind: 'bytes', n: String(p.code_size) });
	} else if (ak === 'Eoa') kind.push({ kind: 'word', word: 'noCode' });
	else if (ak === 'NoCodeYet' || p.is_contract === false)
		kind.push({ kind: 'word', word: 'noCodeAtBlock' });
	line('kind', kind, ['Code']);
	// Age and the creation transaction.
	const age: ProfileValue[] = [];
	if (p.age) age.push({ kind: 'days', days: String(p.age.days), block: String(p.age.at_block) });
	if (p.creation) {
		if (p.creation.block != null) age.push({ kind: 'block', n: String(p.creation.block) });
		if (p.creation.time_utc) age.push({ kind: 'time', utc: p.creation.time_utc });
		age.push({ kind: 'tx', hash: p.creation.transaction });
	}
	line('age', age, ['Age', 'Creation']);
	if (age.length) {
		// The age known but its creation not: both reasons said.
		const why = !p.creation ? gapOf('Creation') : !p.age ? gapOf('Age') : null;
		if (why) out[out.length - 1].gap = why;
	}
	// The deployer.
	const deployer = p.deployer ?? p.creation?.sender ?? p.creation?.creator ?? null;
	if (deep)
		line('deployer', deployer ? [{ kind: 'address', address: deployer }] : [], ['Deployer']);
	// Activity: the nonce (RPC), the explorer's count and first transaction.
	const activity: ProfileValue[] = [];
	if (p.nonce != null) activity.push({ kind: 'nonce', n: String(p.nonce) });
	if (p.transactions != null)
		activity.push({ kind: 'txs', n: String(p.transactions), atLeast: !!p.transactions_at_least });
	if (p.first_transaction)
		activity.push({
			kind: 'firstSeen',
			block: str(p.first_transaction.block),
			time: p.first_transaction.time ?? null,
			hash: p.first_transaction.hash
		});
	if (activity.length) {
		const row = rowOf('Transactions', 'FirstTransaction') ?? rowOf('Nonce');
		const why = gapOf('Transactions', 'FirstTransaction');
		out.push({
			key: 'activity',
			values: activity,
			grade: gradeOfBasis(row?.basis),
			claimBy: claimByOf(row),
			claimHost: claimByOf(row) === 'GoPlus' ? goplusHost : host,
			gap: p.transactions == null ? why : null
		});
	} else {
		const why = gapOf('Nonce', 'Transactions', 'FirstTransaction');
		if (why) out.push({ key: 'activity', values: [], grade: null, gap: why });
	}
	// The coin balance (RPC), then the tokens an explorer lists (its claim), each in its typed
	// decimals (the coin's: `Report.chain`, `ChainOption`); without them, its raw units, said so.
	const amountOf = (raw: string, d: number | null, symbol: string | null, token: string | null) => {
		const text = d != null ? units(raw, d) : null;
		return text != null
			? ({ kind: 'amount', text, symbol, token } as const)
			: ({ kind: 'amount', text: raw, symbol, token, raw: true } as const);
	};
	line('balance', p.balance != null ? [amountOf(String(p.balance), decimals, native, null)] : [], [
		'Balance'
	]);
	if (deep) {
		// Tokens a loaded list knows first; those on no list under one line with how many (core
		// round 21); a symbol like a listed token's carries what was compared.
		const listed: ProfileValue[] = [];
		const unlisted: ProfileValue[] = [];
		for (const t of p.tokens ?? []) {
			const markers = (t as { markers?: HoldingMarker[] }).markers ?? [];
			const like = markers.find((m) => m.kind === 'LikeListed') as
				Extract<HoldingMarker, { kind: 'LikeListed' }> | undefined;
			const v = {
				...amountOf(
					t.raw,
					t.decimals != null ? Number(t.decimals) : null,
					t.symbol ?? null,
					t.token
				),
				like: like
					? {
							held_symbol: like.held_symbol,
							listed_symbol: like.listed_symbol,
							listed_token: like.listed_token,
							list: like.list,
							likeness: like.likeness
						}
					: null
			};
			(markers.some((m) => m.kind === 'OnNoList') ? unlisted : listed).push(v);
		}
		const tokens: ProfileValue[] = [
			...listed,
			...(unlisted.length ? [{ kind: 'unlisted' as const, tokens: unlisted }] : [])
		];
		if (p.more_tokens) tokens.push({ kind: 'word', word: 'moreTokens' });
		line('holdings', tokens, ['Tokens']);
		line('name', p.name ? [{ kind: 'core', text: p.name }] : [], ['Name']);
		if (p.explorer_mark) line('mark', [{ kind: 'core', text: p.explorer_mark }], ['ExplorerMark']);
		// GoPlus, as it answered.
		const g = p.goplus;
		const gk = tag(g);
		const gv: ProfileValue[] = [];
		if (gk === 'Off') gv.push({ kind: 'word', word: 'goplusOff' });
		else if (gk === 'NoData') gv.push({ kind: 'word', word: 'goplusNoData' });
		else if (gk === 'Answered') {
			const a = g as Extract<AddressProfile['goplus'], { kind: 'Answered' }>;
			for (const f of a.flags)
				gv.push({ kind: 'flag', flag: f.kind, field: f.field, answer: f.answer });
			if (a.number_of_malicious_contracts_created != null)
				gv.push({
					kind: 'flag',
					flag: null,
					field: 'number_of_malicious_contracts_created',
					answer: String(a.number_of_malicious_contracts_created)
				});
			if (!gv.length) gv.push({ kind: 'word', word: 'goplusNoFlag' });
		}
		if (gv.length) line('goplus', gv, ['GoPlus']);
		else {
			const why = gapOf('GoPlus');
			if (why) out.push({ key: 'goplus', values: [], grade: null, gap: why });
			else if (gk === 'Pending')
				out.push({ key: 'goplus', values: [{ kind: 'word', word: 'goplusPending' }], grade: null });
		}
	}
	// Who deployed it, where the creation's two typed addresses differ: the creation transaction's
	// sender and the address that executed the creation in it (the core's prose stays in the rows).
	// Core round 19: `creator_difference` (the deployer per Sourcify, the creator per Blockscout).
	const typed = (p as { creator_difference?: { deployer: string; creator: string } | null })
		.creator_difference;
	const sender = typed?.deployer ?? p.creation?.sender ?? null;
	const creator = typed?.creator ?? p.creation?.creator ?? null;
	if (sender && creator && sender.toLowerCase() !== creator.toLowerCase())
		out.push({
			key: 'differences',
			values: [
				{ kind: 'word', word: typed ? 'deployerPerSourcify' : 'deployerSender' },
				{ kind: 'address', address: sender },
				{ kind: 'word', word: typed ? 'creatorPerBlockscout' : 'creatorInTx' },
				{ kind: 'address', address: creator }
			],
			grade: 'interpretation'
		});
	return out;
}

/** What the lists say of an address: each hit, or on none (and which could not be read). */
function listsLine(l: ListAnswer, differences: PartyContext['list_differences']): ProfileLine {
	const values: ProfileValue[] = [];
	// Block lists first: a fact about the list, never hidden.
	const hits = [...l.hits].sort(
		(a, b) => Number(tag(b.kind) === 'BlockList') - Number(tag(a.kind) === 'BlockList')
	);
	for (const h of hits)
		values.push({
			kind: 'list',
			list: tag(h.kind) as 'BlockList' | 'AllowList' | 'TokenList',
			title: h.title,
			publisher: h.publisher,
			label: tag(h.kind) === 'TokenList' ? (h.entry.symbol ?? h.entry.label) : h.entry.label || null
		});
	const c = tag(l.coverage);
	if (!hits.length) {
		if (c === 'OnNoList') values.push({ kind: 'word', word: 'onNoList' });
		else if (c === 'NoListEnabled') values.push({ kind: 'word', word: 'noListEnabled' });
		else if (c === 'NotOnLoadedLists' && l.asked.length)
			values.push({ kind: 'word', word: 'notOnLoaded' });
	}
	if (l.not_loaded.length)
		values.push({
			kind: 'notLoaded',
			lists: l.not_loaded.map((n) => ({ title: n.title, why: n.why }))
		});
	for (const d of differences)
		values.push({
			kind: 'disagree',
			list: d.list,
			field: d.field,
			elume: d.elume,
			listed: d.listed
		});
	const basis = hits[0]?.basis;
	return {
		key: 'lists',
		values,
		// A list's word (or its silence) is its publisher's claim; nothing read, no grade.
		grade: hits.length ? gradeOfBasis(basis) : l.asked.length ? 'interpretation' : null,
		claimBy: null
	};
}

/**
 * Every party with a card (each contract card, each account card), once: the core's tags in
 * its order, its address profile in Onay's order, and what the lists say. Typed data only.
 */
export function partiesOf(
	report: Report,
	ctx: { chainId: string; chains?: readonly ChainInfo[] }
): PartyView[] {
	const coin = nativeCoinOf(report, ctx.chainId, ctx.chains);
	const native = coin.symbol;
	const out: PartyView[] = [];
	const seen = new Set<string>();
	const titles = new Map(
		(
			(report as { lists?: { lists?: { id: string; title: string }[] } | null }).lists?.lists ?? []
		).map((l) => [l.id, l.title] as const)
	);
	type AnyCard = {
		address: string;
		context?: PartyContext | null;
		profile?: Profile | null;
		name?: Identity | null;
		identity?: Identity | null;
	};
	const add = (card: AnyCard, of: PartyView['of']) => {
		const key = lower(card.address);
		if (seen.has(key)) return;
		seen.add(key);
		const x = card.context ?? null;
		const id = card.name ?? card.identity ?? null;
		const p = x?.profile ?? null;
		const status = card.profile?.status;
		const sk = tag(status);
		const deployer = x?.deployer ?? null;
		const answered = answeredOf(report, card.address);
		// The explorer's host, for its attribution: the rows' typed provenance (round 19), else the
		// profile's status URL.
		const host =
			providerHost(report, card.address, 'Blockscout') ??
			hostOf((status as { url?: unknown } | null | undefined)?.url);
		// A provider's datum (its basis a claim) was asked today, not at the block read.
		const asked = (lines: ProfileLine[]) =>
			lines.map((l) => (l.claimBy && answered.profile ? { ...l, answered: answered.profile } : l));
		const lists = x?.lists ? listsLine(x.lists, x.list_differences ?? []) : null;
		const why =
			sk === 'NotAsked' || sk === 'NotAnswered'
				? tag((status as { reason?: unknown }).reason) || 'NotRead'
				: null;
		out.push({
			address: card.address,
			of,
			name: id?.name ?? null,
			identity: id ? tag(id.kind) : null,
			tags: x?.tags ?? [],
			profile: p
				? {
						atBlock: str(p.at_block),
						lines: asked(
							profileLines(
								p,
								native,
								true,
								coin.decimals,
								host,
								providerHost(report, card.address, 'GoPlus')
							)
						),
						deployer: deployer
							? {
									address: deployer.address,
									lines: asked(
										profileLines(deployer, native, false, coin.decimals, host).filter(
											(l) => l.key === 'activity' || l.key === 'kind'
										)
									)
								}
							: null
					}
				: null,
			// No profile and no reason for it: nothing to say (the group is left out).
			noProfile: x && !p && (why || sk === 'Pending') ? { why, pending: sk === 'Pending' } : null,
			lists: lists && answered.lists ? { ...lists, answered: answered.lists } : lists,
			answered,
			pinned: !!(answered.lists || answered.profile) || readBeforeToday(p),
			// The lists asked, by their titles (the report's typed lists), else their ids.
			asked: (x?.lists?.asked ?? []).map((id) => titles.get(id) ?? id)
		});
	};
	for (const c of report.contracts ?? [])
		for (const card of [c.card, c.delegate_card]) if (card) add(card as AnyCard, 'contract');
	for (const a of report.accounts ?? []) add(a as AnyCard, 'account');
	return out;
}

// --- Call views: Descriptor / ABI / Raw ------------------------------------------------

export type ViewKey = 'descriptor' | 'abi' | 'raw';
export type CallViews = Report['views'][number];

/** Which of a call's three views exist, and the one shown first (in that order). */
export function viewChoices(v: CallViews): { present: Record<ViewKey, boolean>; first: ViewKey } {
	const d = tag(v.descriptor);
	const present = {
		descriptor: d === 'Registry' || d === 'SelectorTemplate' || d === 'ListedToken',
		abi: !!v.abi?.decoded,
		raw: !!v.raw
	};
	const first: ViewKey = present.descriptor ? 'descriptor' : present.abi ? 'abi' : 'raw';
	return { present, first };
}

/**
 * A token the report names by address: its symbol and typed decimals, from the overview's and the
 * brief's assets (the core's own); null when it names it nowhere.
 */
export function tokenOf(
	report: Report,
	address: string
): { symbol: string | null; decimals: number | null; claim?: boolean } | null {
	const key = address.toLowerCase();
	let found: { symbol: string | null; decimals: number | null; claim?: boolean } | null = null;
	const visit = (x: unknown) => {
		if (found || !x || typeof x !== 'object') return;
		if (Array.isArray(x)) return x.forEach(visit);
		const o = x as Record<string, unknown>;
		if (
			typeof o.address === 'string' &&
			o.address.toLowerCase() === key &&
			('decimals' in o || 'symbol' in o) &&
			!('is_contract' in o)
		) {
			found = {
				symbol: typeof o.symbol === 'string' ? o.symbol : null,
				decimals: typeof o.decimals === 'number' ? o.decimals : null,
				// Its symbol is the token's own answer (`symbol()`), not a list's.
				claim: o.symbol_is_claim === true
			};
			return;
		}
		for (const v of Object.values(o)) visit(v);
	};
	const r = report as unknown as { overview?: unknown; brief?: unknown };
	visit(r.overview);
	visit(r.brief);
	return found;
}

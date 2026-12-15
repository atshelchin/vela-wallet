/**
 * Simple mode renders `Report.brief` and nothing else: each line by its
 * `BriefId`'s template, every slot placed (what a template leaves is said by
 * its role's phrase), every condition said. An id of BRIEF_TABLE,
 * OVERVIEW_TABLE or HEAD_TABLE without words is a failing test
 * (brief.spec.ts), not a rendered string; only an id the core adds after
 * this build falls back to the core's own statement (its sources' titles),
 * marked as such: never nothing.
 */
import type {
	Brief,
	BriefAccount,
	BriefLine,
	BriefSlot,
	Declaration,
	GistAmount,
	GistAsset,
	GistParty,
	Inference,
	OverviewLine
} from '#lib/core/inspect.ts';
import { displayName } from '#lib/identity/name.ts';
import { localTime } from '#lib/format/time.ts';
import { plainOf } from './plain/index.ts';
import type { PlainValues } from './plain/types.ts';
import { OBSERVER_EN } from './titles/index.ts';
import { short4, shortAddress } from '#lib/format/address.ts';
import { groupInteger, readable } from '#lib/format/amount.ts';
import { integerArg, longInteger } from '#lib/format/integer.ts';
import { amountShown } from '#lib/format/gist-amount.ts';

/** An integer argument as a sentence says it: grouped, or a long one by its type and length. */
const integerText = (v: string, ty: string, f: { intl: string; code: string }) => {
	const n = integerArg(v, f.intl);
	return n.kind === 'long' ? longInteger(ty, n.digits, keyOf(f.code)) : n.text;
};
import { tidyZh } from './tidy.ts';
import { briefWords, type Perspective } from './variants.ts';
import { unhandled } from './never.ts';
import { langKeyOf, rowOfKey, type LangKey } from '#lib/locale/registry.ts';
import {
	CONDITIONS,
	CONTROL_EVENT_SHAPE,
	type AllowanceSaid,
	type Bag,
	type DescribedSaid,
	type OverviewIdName,
	type BriefIdName,
	type BriefWords,
	type ConditionName,
	type ConditionValues,
	type ControlEventName,
	type ControlWriteSaid,
	type PartyKnowledge,
	type NoteName,
	type SlotKey,
	type Template
} from './types.ts';

/** Every served locale's brief words, for the signer (`wordsOf` gives an observer's too). */
export const BRIEF_WORDS: Record<LangKey, BriefWords> = {
	en: briefWords('en'),
	zh: briefWords('zh'),
	vi: briefWords('vi'),
	ko: briefWords('ko'),
	ja: briefWords('ja'),
	it: briefWords('it'),
	tr: briefWords('tr'),
	'es-MX': briefWords('es-MX'),
	fr: briefWords('fr'),
	de: briefWords('de'),
	id: briefWords('id'),
	'pt-BR': briefWords('pt-BR'),
	'zh-HK': briefWords('zh-HK'),
	ru: briefWords('ru'),
	'zh-TW': briefWords('zh-TW')
};
/** A served locale's key, or an error: a locale without brief words is never shown another's. */
const keyOf = langKeyOf;
/** The brief's words in a served locale, said to the signer or of a sent transaction. */
export const wordsOf = (code: string, perspective: Perspective = 'signer'): BriefWords =>
	briefWords(keyOf(code), perspective);
/** The locale's own typography for a finished line: Chinese spacing where its row has it. */
const tidyFor = (code: string) => (rowOfKey(keyOf(code)).cjkSpacing ? tidyZh : (t: string) => t);
export { CONDITIONS, type BriefIdName, type SlotKey };

/** The ids that say what the request does (a permission, a transfer, control): never folded away. */
export const NEVER_FOLD = new Set<string>([
	'AllowUnlimited',
	'AllowUpTo',
	'AllowAll',
	'AllowOnce',
	'Revoke',
	'SendAsset',
	'ReceiveAsset',
	'Swap',
	'Order',
	'OrderMany',
	'HandControl',
	'NameDelegate',
	'DelegateAccount',
	'RunCodeAs',
	'Hook'
]);
/** The ids that say the request's outcome overrides what it would do. */
export const OUTCOMES = new Set<string>([
	'Reverts',
	'Refused',
	'SkippedAuthorization',
	'Expired',
	'NonceUsed'
]);
/**
 * The ids whose text is a finding's title (localised by the plain catalogue): the only
 * table ids that may render the core's words (`verbatim`), when a title has no plain gloss
 * yet (counted as `unglossed`; Simple opens Pro for it). brief.spec.ts holds every other id
 * of the three tables to its locale's template.
 */
export const TITLED: ReadonlySet<string> = new Set([
	'MinimumBelowRun',
	'BadChecksum',
	'Finding',
	'Unknown'
]);

export interface Rendered {
	id: string;
	/** The sentence: the action, amount, asset and party only. */
	text: string;
	/** What it holds under, and the values the sentence leaves out: one short caption line each. */
	notes: string[];
	/** The headline without its parties' tags (when it would not fit two lines with them). */
	plain: string;
	/** The parties' tags as caption lines ("对方：Elume 不认识这个地址"), for `plain`. */
	tags: string[];
	/** Short addresses in the sentence, and the full ones they stand for (identicon, copy, aria). */
	addresses: Record<string, string>;
	/** The core's own (English) words, not this interface's. */
	verbatim: boolean;
	/** A finding with no plain wording yet: Simple counts it and opens Pro instead of showing a bare title. */
	unglossed: boolean;
	/** The plain catalogue's longer explanation of a finding, when it has one. */
	means: string | null;
	line: BriefLine;
}

export interface BriefFormat {
	code: string;
	intl: string;
	/** The chain's coin as the locale says it ("ETH"). */
	native: string;
	/** Checks still run: a token not yet named holds its place. */
	checking: boolean;
	/** The request's asset symbol (for a protocol's role note). */
	asset?: string;
	/** Tests: every slot role a template asks for is recorded here. */
	reads?: Set<string>;
	/** The headline: its parties carry how Elume knows them ("〔已收录的协议〕"). */
	tag?: boolean;
	/** Conditions said once for the whole card or block (by `conditionKey`): not repeated here. */
	said?: Set<string>;
	/** No network is set: the chain's coin is "主币", explained in a caption. */
	nativeUnset?: boolean;
	/** The native coin named on its own when no network is set (no amount before it). */
	nativeAlone?: string;
	/** What an order gives was already listed above (the overview's `what`): said as "上述资产". */
	givesAbove?: boolean;
	/**
	 * `later`'s batch of allowances is the same as `what`'s (the same tokens, amounts, expiries):
	 * how many, said as "上面这 N 种代币" rather than listed again.
	 */
	allowancesAbove?: number;
	/** The brief's own conditions (`Brief.conditions`): whose assets every line is about, when it says. */
	shared?: readonly unknown[];
	/**
	 * Whom the words address (`Report.perspective`): the signer (default), or a reader of a
	 * transaction entered by its hash, for whom each line is said of the transaction and its
	 * sender (each template's `{@who|signer:…|observer:…}` selector).
	 */
	perspective?: 'signer' | 'observer';
	/**
	 * The request leaves a standing power over the signer's assets or account (`standingPower`,
	 * ui/result/overview.ts): a run that moves nothing is said of this transaction only, never as
	 * "no change to your balances" on its own.
	 */
	power?: boolean;
	/** An off-chain signature (u23 F2): "until it is revoked" is not how its power ends. */
	signature?: boolean;
}

/** Marks a party's tag in the headline, so it can move to the caption when the headline is too long. */
const TAG_OPEN = '\ue000';
const TAG_CLOSE = '\ue001';
/** "0x9Eb5…8881": the headline's short form (the 6+6 form stays in captions and Pro). */
export { short4 };

/** How far `exact` is from `near`, in the token's smallest units ("1 wei less"); null when unknown or equal. */
function nearDiff(
	near: string,
	exact: string,
	decimals: number | null | undefined,
	w: BriefWords
): string | null {
	const dec = (x: string) => /^\d+(\.\d+)?$/.test(x);
	if (!dec(near) || !dec(exact)) return null;
	const scale = Math.max(
		decimals ?? 0,
		(near.split('.')[1] ?? '').length,
		(exact.split('.')[1] ?? '').length
	);
	const units = (x: string) => {
		const [i, fr = ''] = x.split('.');
		return BigInt(i + fr.padEnd(scale, '0'));
	};
	const d = units(exact) - units(near);
	if (d === 0n) return null;
	const n = d < 0n ? -d : d;
	// In the token's own smallest unit only when its decimals are known and cover the scale.
	if (decimals == null || scale !== decimals) return null;
	return w.nearDiff(d < 0n, n.toString(), decimals === 18);
}

/** Conditions an id's sentence already says, in both locales: not repeated as a caption. */
const SAID_BY_SENTENCE: Partial<Record<string, string[]>> = {
	NoCodeNow: ['NoCodeAtThisBlock'],
	// An EIP-3009 authorization's sentence says until when it is usable.
	MayTransferWithSignature: ['UsableUntil'],
	AuthorizeTransfer: ['UsableUntil'],
	// The token's own event: the sentence says whose account it is.
	RunEmitsApproval: ['PerTokenEvent']
};

/** A condition's identity, for saying it once: its name and values. */
export const conditionKey = (c: unknown) =>
	JSON.stringify(c, (_, v) => (typeof v === 'bigint' ? String(v) : v));

/** An enum's variant name, whatever its wire shape. */
export const tag = (x: unknown): string =>
	typeof x === 'string'
		? x
		: x && typeof x === 'object' && 'kind' in x && typeof (x as { kind: unknown }).kind === 'string'
			? (x as { kind: string }).kind
			: '';

/**
 * A token with no symbol and no name (`GistAsset.unnamed`, core round 20): said by its address;
 * a report from before the flag, by the same rule (not native, no symbol, no identity).
 */
export const isUnnamed = (a: GistAsset) =>
	typeof (a as { unnamed?: unknown }).unnamed === 'boolean'
		? (a as { unnamed: boolean }).unnamed
		: !(a.symbol || a.native || a.identity?.name);

/** A condition's name. */
const conditionName = (c: unknown): string => tag(c);

const accountText = (a: BriefAccount | null | undefined, w: BriefWords) => {
	if (!a?.address || a.is_signer) return undefined;
	const short = shortAddress(a.address);
	return tag(a.kind) === 'Safe' ? w.safe(short) : short;
};

/**
 * A party's name as said: an explorer's name for it (`IdentityKind::ExplorerName`, core round 23)
 * is that explorer's claim, said as such, never as the party's own name.
 */
export const nameOfParty = (name: string, code: string, kind: string | null) =>
	kind === 'ExplorerName' ? wordsOf(code).explorerName(name) : displayName(name, keyOf(code), kind);

const partyText = (p: GistParty, code: string) => {
	const name = p.identity?.name ?? p.name;
	if (name) return nameOfParty(name, code, p.identity ? tag(p.identity.kind) : null);
	return p.address ? shortAddress(p.address) : '';
};

const knowledge = (p: GistParty): PartyKnowledge => {
	const k = p.known as {
		kind?: string;
		code?: unknown;
		reproduced?: boolean;
		lists?: string[];
		publishers?: string[];
	} | null;
	const how = tag(k);
	const note = p.identity?.role_note;
	return {
		how:
			how === 'Listed' || how === 'NamedBySource' || how === 'OnList' || how === 'Unnamed'
				? how
				: null,
		code: ((k && tag(k.code)) || null) as PartyKnowledge['code'],
		reproduced: !!k?.reproduced,
		lists: k?.lists ?? [],
		publishers: k?.publishers ?? [],
		note: note
			? {
					id: tag(note.id) as NoteName,
					text: note.text,
					source: note.source,
					codeBasis: note.code_basis ? tag(note.code_basis) : null
				}
			: null
	};
};

/** How many payments of a group, and groups of what an order gives, a line lists by name. */
const SHOWN_PAYMENTS = 5;
const SHOWN_GIVES = 3;

/**
 * What an order gives, in the order a reader weighs it: amounts of a token first, then the
 * largest groups; the core's order otherwise (the sort is stable).
 */
export function givesInOrder<T extends { count: number; amount?: unknown }>(
	items: readonly T[]
): T[] {
	return [...items].sort((a, b) => (b.amount ? 1 : 0) - (a.amount ? 1 : 0) || b.count - a.count);
}

/** The asset an amount of this role is counted in (the first present). */
const PAIR: Record<string, SlotKey[]> = {
	'Amount.Give': ['Asset.Give'],
	'Amount.Get': ['Asset.Get'],
	'Amount.Permitted': ['Asset.Permitted'],
	'Amount.Min': ['Asset.Get'],
	'Amount.Quoted': ['Asset.Get'],
	'Amount.Max': ['Asset.Give'],
	'Amount.Total': ['Asset.Permitted', 'Asset.Give', 'Asset.Get']
};

interface Entry {
	key: SlotKey;
	/** An authorization nonce's state (`AuthorizationNonce.used`). */
	used?: boolean | null;
	/** A time's unix seconds (`Bag.unix`). */
	unix?: number;
	/** Said as the role's phrase when no template took it. */
	value: string;
	said: boolean;
	symbol?: string;
	/** An asset with no symbol or name: its short address (`Bag.unnamed`). */
	at?: string;
	owner?: string;
	unlimited?: boolean;
	/** In the token's raw units: never beside a symbol as if it were tokens. */
	raw?: boolean;
	amount?: string;
	party?: GistParty;
	/** A reason slot's variant (RevertKind, SkipReason, NotYetReason, ProtocolNoteId). */
	variant?: string;
	/** A headline's declaration or inference, as the core types it. */
	declared?: Declaration;
	inferred?: Inference;
	/** A run's control write, its values said. */
	write?: ControlWriteSaid;
	/** A batch of allowances, each member said. */
	allowances?: AllowanceSaid[];
	/** A descriptor-driven call, its words attributed. */
	described?: DescribedSaid;
}

/**
 * A failing run's least-return argument beside what the run gave (`Compared`, core round 21):
 * in the asset's decimals when known ("127.937824 USDT"), else as raw units, said so.
 */
export function comparedText(
	c: Extract<BriefSlot, { kind: 'Compared' }>['compared'],
	f: Pick<BriefFormat, 'code' | 'intl' | 'native' | 'checking'>
): string {
	const w = wordsOf(f.code);
	const say = comparedSay(c, f);
	return w.compared({
		argument: c.argument,
		received: say(c.received_raw),
		least: say(c.argument_raw),
		short: c.short_by_raw ? say(c.short_by_raw, false) : null,
		raw: c.asset.decimals == null,
		rawLeast: /^\d+$/.test(c.argument_raw)
			? groupInteger(BigInt(c.argument_raw), f.intl)
			: c.argument_raw,
		ifSameToken: (c as { unit?: { kind?: string } }).unit?.kind === 'IfSameToken'
	});
}

/** A compared value said in the asset's decimals ("127.937824 USDT"), else as raw units. */
function comparedSay(
	c: Extract<BriefSlot, { kind: 'Compared' }>['compared'],
	f: Pick<BriefFormat, 'code' | 'intl' | 'native' | 'checking'>
) {
	const w = wordsOf(f.code);
	const d = c.asset.decimals == null ? null : Number(c.asset.decimals);
	const sym =
		c.asset.symbol ??
		(c.asset.native
			? f.native
			: c.asset.address
				? w.tokenAt(shortAddress(c.asset.address))
				: undefined);
	return (raw: string, withSymbol = true) => {
		const v = d == null ? null : scaled(raw, d);
		const s2 = withSymbol ? sym : undefined;
		return v == null ? w.raw(raw, s2) : w.leg(readable(v, f.intl).full, s2);
	};
}

/** The values a finding's plain gloss fills in from its line (a swap's least return and its run's). */
function plainValues(line: BriefLine, f: BriefFormat, bag: Bag): Omit<PlainValues, 'args'> {
	const c = (line.slots ?? []).find((s) => tag(s) === 'Compared') as
		Extract<BriefSlot, { kind: 'Compared' }> | undefined;
	if (!c) return {};
	// Said in the sentence now: not again as a caption.
	bag.take('Compared');
	const say = comparedSay(c.compared, f);
	return {
		min: say(c.compared.argument_raw),
		got: say(c.compared.received_raw),
		assumed: (c.compared as { unit?: { kind?: string } }).unit?.kind === 'IfSameToken'
	};
}

/** A raw integer in `decimals` (exact, no rounding): "127937824", 6 → "127.937824". */
export function scaled(raw: string, decimals: number): string | null {
	if (!/^\d+$/.test(raw) || !Number.isInteger(decimals) || decimals < 0) return null;
	const s = raw.replace(/^0+(?=\d)/, '').padStart(decimals + 1, '0');
	const int = s.slice(0, s.length - decimals);
	const frac = s.slice(s.length - decimals).replace(/0+$/, '');
	return frac ? `${int}.${frac}` : int;
}

type DescribedCallSlot = Extract<BriefSlot, { kind: 'Described' }>['call'];
type FieldValue = Extract<BriefSlot, { kind: 'Fields' }>['fields'][number]['value'];

/** A descriptor field's value as said: amounts typed (never raw unless unresolved), addresses short. */
function fieldValueText(
	v: FieldValue,
	symbol: (a: GistAsset) => string,
	amountText: (a: GistAmount, sym?: string) => string,
	w: BriefWords
): string {
	switch (v.kind) {
		case 'Amount':
			return amountText(v.amount, symbol(v.asset));
		case 'AmountUnresolved':
			return w.unresolved(v.raw);
		case 'Address':
			return tag(v.note) === 'TheSender' ? w.you : shortAddress(v.address);
		case 'Rendered':
			return v.text;
		default:
			return unhandled(v, '');
	}
}

/**
 * A descriptor's sentence (`DescribedCall`): its parts where the core splits it (round 23), the
 * publisher's words as they wrote them and each value in this interface's formatting; else the
 * core's joined sentence, else the intent.
 */
export function interpolatedTitle(c: DescribedCallSlot, value: (v: FieldValue) => string): string {
	const parts = (c as { interpolated_parts?: DescribedCallSlot['interpolated_parts'] })
		.interpolated_parts;
	if (parts?.length)
		return parts.map((p) => (p.kind === 'Literal' ? p.text.text : value(p.field.value))).join('');
	return (c.interpolated ?? c.intent).text;
}

/** The values of a line's slots, for its template. */
export function bagOf(
	line: BriefLine,
	f: BriefFormat
): {
	bag: Bag;
	rest: () => Entry[];
	notes: string[];
	means: { text: string | null };
	tags: string[];
	addresses: Record<string, string>;
	/** The `PerChannelAbi` condition's channel was said in the sentence. */
	channelSaid: { value: boolean };
} {
	const notes: string[] = [];
	const channelSaid = { value: false };
	const tags: string[] = [];
	const addresses: Record<string, string> = {};
	// The account the card's top line names: not repeated as an address in the sentence.
	const sharedAccount = (
		(f.shared ?? []).find((c) => tag(c) === 'AssetsBelongTo') as
			{ account?: BriefAccount } | undefined
	)?.account;
	const isShared = (a: BriefAccount | null | undefined) =>
		!!a?.address &&
		!a.is_signer &&
		a.address.toLowerCase() === sharedAccount?.address?.toLowerCase();
	const means = { text: null as string | null };
	const w = wordsOf(f.code, f.perspective);
	const entries: Entry[] = [];
	// The source channel whose ABI the line's decoding rests on, when it says.
	const abiChannel = (
		(line.conditions ?? []).find((c) => tag(c) === 'PerChannelAbi') as
			{ channel?: unknown } | undefined
	)?.channel;
	const channelOf = typeof abiChannel === 'string' && abiChannel ? abiChannel : undefined;
	const symbol = (a: GistAsset) =>
		a.symbol ??
		(a.native
			? f.native
			: (a.identity?.name ??
				(a.address ? (f.checking ? w.tokenPending : w.tokenAt(shortAddress(a.address))) : '')));
	// An amount as read: unlimited, raw units, or readable; with its asset's symbol when given.
	const amountText = (a: GistAmount, sym?: string) =>
		a.unlimited
			? w.unlimited
			: a.raw
				? w.raw(a.value ?? a.text, sym)
				: w.leg(readable(a.value ?? a.text, f.intl).text, sym);
	// The asset a group of payments is in (the line's given asset).
	const giveSymbol = () => {
		const a = ((line.slots ?? []) as BriefSlot[]).find(
			(x) => x.kind === 'Asset' && tag(x.role) === 'Give'
		) as Extract<BriefSlot, { kind: 'Asset' }> | undefined;
		return a ? symbol(a.asset) : undefined;
	};
	for (const s of (line.slots ?? []) as BriefSlot[]) {
		const key = ('role' in s ? `${s.kind}.${tag(s.role)}` : s.kind) as SlotKey;
		switch (s.kind) {
			case 'Asset': {
				const sym = `${s.asset.native && f.nativeUnset && f.nativeAlone ? f.nativeAlone : symbol(s.asset)}${s.asset.token_id ? ` #${s.asset.token_id.length > 8 ? `${s.asset.token_id.slice(0, 6)}…` : s.asset.token_id}` : ''}`;
				const owner = isShared(s.owner)
					? w.thisAccount(tag(s.owner.kind) || null)
					: accountText(s.owner, w);
				// Whose it is, by address: short like every address (the identicon with it).
				if (owner && s.owner?.address && !isShared(s.owner))
					addresses[shortAddress(s.owner.address)] = s.owner.address;
				if (s.asset.native && f.nativeUnset) notes.push(w.nativeNote);
				// A token without a name is "the token at 0x…": never "your 0x…".
				const named = !isUnnamed(s.asset);
				const value = !named
					? sym
					: owner
						? w.owned(owner, sym)
						: s.owner?.is_signer
							? w.yours(sym)
							: sym;
				const at =
					!named && s.asset.address && !f.checking ? shortAddress(s.asset.address) : undefined;
				entries.push({ key, value, said: false, symbol: sym, at, owner });
				break;
			}
			case 'Amount': {
				const a = s.amount as GistAmount;
				// The core's rounded value for reading ("0.1"), with how far the exact one is from it.
				const near = (a as { near?: string | null }).near;
				const role = tag(s.role);
				const decimals = (
					(line.slots as BriefSlot[]).find((x) => x.kind === 'Asset' && tag(x.role) === role) as
						Extract<BriefSlot, { kind: 'Asset' }> | undefined
				)?.asset.decimals;
				const text = a.unlimited
					? w.unlimited
					: a.raw
						? (a.value ?? a.text)
						: near
							? w.near(readable(near, f.intl).text, nearDiff(near, a.value ?? a.text, decimals, w))
							: readable(a.value ?? a.text, f.intl).text;
				entries.push({
					key,
					value: text,
					said: false,
					unlimited: a.unlimited,
					raw: a.raw,
					amount: text
				});
				break;
			}
			case 'Party': {
				const value = partyText(s.party, f.code);
				if (s.party.address && value === shortAddress(s.party.address))
					addresses[value] = s.party.address;
				entries.push({ key, value, said: false, party: s.party });
				break;
			}
			case 'Account':
				if (!s.account.is_signer && s.account.address)
					addresses[shortAddress(s.account.address)] = s.account.address;
				entries.push({
					key,
					// The signer's own account is "你的账户"; anyone else's by its address.
					value: s.account.is_signer
						? w.yourAccount
						: (accountText(s.account, w) ?? shortAddress(s.account.address ?? '')),
					said: false
				});
				break;
			case 'Time': {
				const unix = s.unix === null || s.unix === undefined ? null : Number(s.unix);
				entries.push({
					key,
					value: unix !== null ? localTime(unix, f.intl) : s.text_utc,
					said: false,
					...(unix !== null && Number.isFinite(unix) ? { unix } : {})
				});
				break;
			}
			// A count of blocks is a number like every number on the card ("1,072"): grouped.
			case 'Count':
				entries.push({
					key,
					value:
						tag(s.role) === 'FirstSeenBlocks'
							? readable(String(s.count), f.intl).full
							: String(s.count),
					said: false
				});
				break;
			case 'Text': {
				const role = tag(s.role);
				// A fact's English prose inside a Chinese sentence is marked as the core's own.
				const prose =
					role !== 'DelegatedTo' && role !== 'Change' && /[A-Za-z]{2,}\s+[A-Za-z]{2,}/.test(s.text);
				entries.push({
					key,
					value:
						role === 'DelegatedTo'
							? shortAddress(s.text)
							: role === 'Change'
								? // A balance change ("-0.10537917339163679 ETH"): its number read like every amount;
									// a token named by its address ("-NFT of 0x60E4…"): the address short, with its identicon.
									s.text
										.replace(/^([+\-−]?)(\d[\d,]*(?:\.\d+)?)/, (_, sign: string, n: string) => {
											const r = readable(n.replace(/,/g, ''), f.intl).text;
											return `${sign === '-' ? '−' : sign}${r}`;
										})
										.replace(/^-/, '−')
										.replace(/0x[0-9a-fA-F]{40}/g, (a) => {
											addresses[shortAddress(a)] = a;
											return shortAddress(a);
										})
								: prose && role !== 'Title' && role !== 'Change'
									? w.prose(s.text)
									: s.text,
					said: false
				});
				break;
			}
			// Reasons as data: said in the locale's words by their variant.
			case 'Revert': {
				const v = tag(s.revert) as keyof BriefWords['revertKind'];
				// Refused before it runs: why, in words (InsufficientFunds…), not the node's text.
				const why =
					v === 'Validation'
						? (w.validation[
								tag(
									(s.revert as { validation?: unknown }).validation
								) as keyof BriefWords['validation']
							] ?? w.validation.Other)
						: null;
				// A custom error the reverting contract's interface names (core round 16).
				// Decoded with the defining contract's ABI: said by its signature ("NothingToClaim()").
				const decoded = (s.revert as { decoded?: { name?: unknown; signature?: unknown } | null })
					.decoded;
				const sig =
					typeof decoded?.signature === 'string' && decoded.signature
						? decoded.signature
						: typeof decoded?.name === 'string' && decoded.name
							? `${decoded.name}()`
							: null;
				const custom = sig ? w.customError(sig, sig, null) : null;
				entries.push({
					key,
					value: why ?? custom ?? (w.revertKind[v] ?? w.revertKind.Other)(s.text),
					said: false,
					variant: v
				});
				break;
			}
			case 'Skip': {
				const v = tag(s.skip) as keyof BriefWords['skip'];
				entries.push({ key, value: w.skip[v] ?? w.skip.Other, said: false, variant: v });
				break;
			}
			case 'NotYet': {
				const v = tag(s.not_yet) as keyof BriefWords['notYet'];
				entries.push({ key, value: w.notYet[v] ?? v, said: false, variant: v });
				break;
			}
			case 'Args': {
				const list = ((s.args ?? []) as { name?: string; ty?: string; value?: string }[])
					.slice(0, 3)
					.map((a) => {
						const v = String(a.value ?? '');
						const shown = /^0x[0-9a-fA-F]{40}$/.test(v)
							? ((addresses[shortAddress(v)] = v), shortAddress(v))
							: /^\d{5,}$/.test(v)
								? integerText(v, a.ty ?? '', f)
								: v.length > 24
									? `${v.slice(0, 10)}…${v.slice(-6)}`
									: v;
						return a.name ? `${a.name} = ${shown}` : shown;
					});
				entries.push({ key, value: list.length ? w.args(list) : '', said: !list.length });
				break;
			}
			case 'Abi': {
				const v = tag(s.by);
				// The channel the condition names, said here once (the condition is then not repeated).
				const withChannel = v === 'ChannelAbi' && channelOf;
				if (withChannel) channelSaid.value = true;
				entries.push({
					key,
					value: withChannel ? w.namedByChannel(channelOf) : (w.namedBy[v] ?? v),
					said: false,
					variant: v
				});
				break;
			}
			case 'NotRun': {
				const v = tag(s.why) as keyof BriefWords['notRun'];
				entries.push({ key, value: w.notRun[v] ?? v, said: false, variant: v });
				break;
			}
			case 'Source': {
				const st = s.standing as { kind?: string; channel?: string };
				entries.push({
					key,
					value: w.source(tag(st), typeof st.channel === 'string' ? st.channel : null),
					said: false,
					variant: tag(st)
				});
				break;
			}
			case 'Note': {
				const v = tag(s.note) as keyof BriefWords['note'];
				entries.push({
					key,
					value: (w.noteShort[v] ?? (() => v))(f.asset ?? w.tokens),
					said: false,
					variant: v
				});
				break;
			}
			case 'Declared':
				entries.push({
					key,
					value: w.declaration(s.what),
					said: false,
					variant: tag(s.what),
					declared: s.what
				});
				break;
			case 'Inferred':
				entries.push({
					key,
					value: w.inference(s.what, channelOf),
					said: false,
					variant: tag(s.what),
					inferred: s.what
				});
				break;
			// A group's payments: each amount (in the group's asset) and its recipient, the signer as "you".
			case 'Payments': {
				const sym = giveSymbol();
				const shown = s.payments.slice(0, SHOWN_PAYMENTS).map((p) => {
					const to = p.to_signer ? w.you : partyText(p.to, f.code);
					if (!p.to_signer && p.to.address && to === shortAddress(p.to.address))
						addresses[to] = p.to.address;
					return w.payment(amountText(p.amount, sym), to);
				});
				entries.push({
					key,
					value: w.payments(shown, Math.max(0, s.payments.length - SHOWN_PAYMENTS)),
					said: false
				});
				break;
			}
			// Where an order's proceeds go (round 19): each amount, to whom, its share when stated.
			case 'Proceeds': {
				const list = s.items.map((i) => {
					const to = partyText(i.to, f.code);
					if (i.to.address && to === shortAddress(i.to.address)) addresses[to] = i.to.address;
					const share =
						i.share_ppm != null
							? `${readable(String(Number(i.share_ppm) / 10000), f.intl).text}%`
							: i.share_bps != null
								? `${readable(String(Number(i.share_bps) / 100), f.intl).text}%`
								: null;
					return w.proceed(amountText(i.amount, symbol(i.asset)), to, share);
				});
				entries.push({ key, value: w.proceeds(list), said: false });
				break;
			}
			// What an order gives, group by group: the first few (the largest), then how many more groups.
			case 'Gives': {
				if (f.givesAbove) {
					entries.push({ key, value: w.itemsAbove, said: false });
					break;
				}
				const shown = givesInOrder(s.items)
					.slice(0, SHOWN_GIVES)
					.map((i) =>
						w.giveItem(
							symbol(i.asset),
							i.count,
							i.amount ? amountText(i.amount, symbol(i.asset)) : null
						)
					);
				entries.push({
					key,
					value: w.gives(shown, Math.max(0, s.items.length - SHOWN_GIVES)),
					said: false
				});
				break;
			}
			case 'Control': {
				const v = tag(s.control) as keyof BriefWords['control'];
				entries.push({ key, value: w.control[v] ?? v, said: false, variant: v });
				break;
			}
			// A control change (a slot write, an event, or both): whose (as Account.Owner names it,
			// when the same account), which, from, to; what is absent is not said.
			case 'ControlWrite': {
				const cw = s.write;
				const owner = ((line.slots ?? []) as BriefSlot[]).find(
					(x) => x.kind === 'Account' && tag(x.role) === 'Owner'
				) as Extract<BriefSlot, { kind: 'Account' }> | undefined;
				const same =
					!!owner?.account.address &&
					owner.account.address.toLowerCase() === cw.account.toLowerCase();
				const account =
					same && owner.account.is_signer
						? w.yourAccount
						: ((same ? accountText(owner.account, w) : undefined) ?? shortAddress(cw.account));
				const value = (v: string | null | undefined) => {
					if (v == null || v === '') return null;
					if (/^0x[0-9a-fA-F]{40}$/.test(v)) {
						addresses[shortAddress(v)] = v;
						return shortAddress(v);
					}
					return /^0x[0-9a-fA-F]{20,}$/.test(v) ? `${v.slice(0, 10)}…` : v;
				};
				value(cw.account);
				const slot = cw.slot ? tag(cw.slot) : null;
				const event = cw.event ? (tag(cw.event) as ControlEventName) : null;
				const said: ControlWriteSaid = {
					account,
					slot: slot
						? (w.controlSlot[slot as keyof BriefWords['controlSlot']] ?? slot)
						: event
							? (w.controlEvent[event] ?? event)
							: w.controlAny,
					slotKind: slot ?? event ?? 'Any',
					before: value(cw.before),
					after: value(cw.after),
					role: value(cw.role),
					shape: (event && CONTROL_EVENT_SHAPE[event]) || 'change',
					byEvent: !slot && !!event
				};
				entries.push({ key, value: w.controlWrite(said), said: false, write: said });
				break;
			}
			// One balance change of the run, typed (its asset as `what` names it): signed amount and asset.
			case 'Balance': {
				const c = s.change;
				const sym = `${symbol(c.asset)}${c.token_id != null ? ` #${c.token_id}` : ''}`;
				const sign = tag(c.sign) === 'Out' ? '−' : '+';
				const amount = c.amount ? amountShown(c.amount, f.intl, keyOf(f.code)) : null;
				if (c.asset.address && !c.asset.symbol && !c.asset.identity?.name)
					addresses[shortAddress(c.asset.address)] = c.asset.address;
				entries.push({ key, value: `${sign}${amount ? `${amount} ` : ''}${sym}`, said: false });
				break;
			}
			// A token whose balance could not be read: its change is not known (never "no change").
			case 'BalanceUnread': {
				const t = /^0x[0-9a-fA-F]{40}$/.test(s.token)
					? ((addresses[shortAddress(s.token)] = s.token), shortAddress(s.token))
					: s.token;
				entries.push({ key, value: t, said: false });
				break;
			}
			// A SafeTx's Safe, by its version (round 19); its evidence is step ①'s.
			case 'SafeVersion': {
				entries.push({ key, value: w.safeVersion(s.safe.version ?? null), said: false });
				break;
			}
			// A Safe transaction's inner call: CALL or DELEGATECALL, to whom, which function and how named.
			case 'InnerCall': {
				const c = s.call;
				const target = partyText(c.target, f.code);
				if (c.target.address && target === shortAddress(c.target.address))
					addresses[target] = c.target.address;
				const by = c.by ? tag(c.by) : null;
				entries.push({
					key,
					value: w.innerCall({
						delegate: tag(c.operation) === 'DelegateCall',
						target,
						name: c.name ?? null,
						bySelector: by === 'SignatureDatabase' || by === 'ElumeTable'
					}),
					said: false
				});
				break;
			}
			// A batch of allowances (a Permit2 batch): each member with its own amount and its own
			// expiry, paired in the core (never another member's).
			case 'Allowances': {
				const members: AllowanceSaid[] = s.members.map((m) => {
					const named = !isUnnamed(m.asset);
					const sym = symbol(m.asset);
					const at = !named && m.asset.address ? shortAddress(m.asset.address) : undefined;
					if (at && m.asset.address) addresses[at] = m.asset.address;
					return {
						symbol: sym,
						at,
						// Its amount alone: the member says its token beside it.
						amount: m.amount ? amountText(m.amount) : null,
						unlimited: !!m.amount?.unlimited,
						expired: m.expired_at ? timeOf(m.expired_at, f.intl) : null,
						until: m.until && !m.until.never ? timeOf(m.until.text, f.intl) : null,
						never: !!m.until?.never
					};
				});
				entries.push({
					key,
					value: w.allowanceList(members.map((m) => w.allowance(m))),
					said: !members.length,
					allowances: members
				});
				break;
			}
			// A call one registry ERC-7730 descriptor renders (core round 21): the publisher's words.
			case 'Described': {
				const c = s.call;
				// The publisher's sentence with its values in this locale's formatting (core round 23).
				const title = interpolatedTitle(c, (v) => fieldValueText(v, symbol, amountText, w));
				entries.push({
					key,
					value: title,
					said: false,
					described: {
						title,
						owner: c.provenance.owner ?? c.intent.author.owner ?? null,
						attested: c.provenance.attested,
						functionName: c.function_name
					}
				});
				break;
			}
			// The descriptor's fields: its labels, the values typed (amounts never raw unless unresolved).
			case 'Fields': {
				const list = s.fields.map((x) => {
					const v = x.value;
					if (v.kind === 'Address' && tag(v.note) !== 'TheSender')
						addresses[shortAddress(v.address)] = v.address;
					return w.field(x.label, fieldValueText(v, symbol, amountText, w));
				});
				entries.push({ key, value: w.args(list), said: !list.length });
				break;
			}
			case 'Undisplayed': {
				const names = s.args.map((a) => a.arg.name || a.arg.ty);
				entries.push({ key, value: w.undisplayed(names), said: !names.length });
				break;
			}
			// A failing run's least-return argument beside what the run gave (core round 21).
			case 'Compared':
				entries.push({ key, value: comparedText(s.compared, f), said: false });
				break;
			// A run that does not take effect now, by the `now` it agrees with (core round 21).
			case 'Outcome': {
				const v = tag(s.now) as OverviewIdName;
				entries.push({ key, value: w.outcome[v] ?? w.notEffective, said: false, variant: v });
				break;
			}
			// An address with no code at the block read (beside `NoCodeAtThisBlock`).
			case 'NoCode': {
				const a = s.address;
				const shown = /^0x[0-9a-fA-F]{40}$/.test(a) ? shortAddress(a) : a;
				if (shown !== a) addresses[shown] = a;
				entries.push({ key, value: shown, said: false });
				break;
			}
			// A precompile (new in the core): its name and short address.
			case 'Precompile':
				entries.push({ key, value: `${s.name} ${shortAddress(s.address)}`, said: false });
				break;
			// An EIP-3009 authorization's nonce (new in the core: said as its value, and whether used).
			case 'AuthorizationNonce':
				entries.push({
					key,
					value: /^0x[0-9a-fA-F]{20,}$/.test(s.nonce)
						? `${s.nonce.slice(0, 6)}…${s.nonce.slice(-4)}`
						: s.nonce,
					said: false,
					used: s.used ?? null
				});
				break;
			// A Safe's current nonce at the block read, beside a nonce already used.
			case 'CurrentNonce':
				entries.push({
					key,
					value: /^\d+$/.test(s.nonce) ? readable(s.nonce, f.intl).full : s.nonce,
					said: false
				});
				break;
			default:
				unhandled(s, undefined);
		}
	}
	const read = (key: SlotKey) => f.reads?.add(key);
	const first = (key: SlotKey) =>
		entries.find((e) => e.key === key && !e.said) ?? entries.find((e) => e.key === key);
	const leg = (e: Entry) => {
		const paired = (PAIR[e.key] ?? [])
			.map((k) => entries.find((x) => x.key === k))
			.find((x) => !!x);
		// An amount of the same role says its asset too.
		if (paired && paired.key.split('.')[1] === e.key.split('.')[1]) paired.said = true;
		if (e.unlimited) return e.value;
		const raw = e.raw || (line.conditions ?? []).some((c) => conditionName(c) === 'RawUnits');
		return raw ? w.raw(e.value, paired?.symbol) : w.leg(e.value, paired?.symbol);
	};
	// Whose assets the line is about, when the core says they are not the signer's.
	const belongs = (line.conditions ?? []).find((c) => conditionName(c) === 'AssetsBelongTo') as
		{ account?: BriefAccount } | undefined;
	// …else the brief's own (hoisted to the card): "Safe 0x… 没有资产转出", never "你的钱包".
	const shared = (f.shared ?? []).find((c) => conditionName(c) === 'AssetsBelongTo') as
		{ account?: BriefAccount } | undefined;
	// The card's own account (named in its top line) reads "这个 Safe" here, not its address again.
	const lineOwner = isShared(belongs?.account)
		? w.thisAccount(tag(belongs?.account?.kind) || null)
		: (accountText(belongs?.account, w) ??
			(shared?.account?.address && !shared.account.is_signer
				? w.thisAccount(tag(shared.account.kind) || null)
				: undefined));
	const bag: Bag = {
		has: (key) => (read(key), entries.some((e) => e.key === key)),
		nonceUsed: () => entries.find((e) => e.key === 'AuthorizationNonce')?.used,
		unix: (key) => (read(key), first(key)?.unix),
		take: (key) => {
			read(key);
			const e = first(key);
			if (!e) return undefined;
			e.said = true;
			return e.key.startsWith('Amount.') ? leg(e) : e.value;
		},
		all: (key) => {
			read(key);
			const found = entries.filter((e) => e.key === key);
			for (const e of found) e.said = true;
			return found.map((e) => e.value);
		},
		sym: (key) => {
			read(key);
			const e = first(key);
			if (!e) return undefined;
			e.said = true;
			return e.symbol ?? e.value;
		},
		unnamed: (key) => {
			read(key);
			const e = first(key);
			if (!e?.at) return undefined;
			e.said = true;
			return e.at;
		},
		syms: (key) => {
			read(key);
			const found = entries.filter((e) => e.key === key);
			for (const e of found) e.said = true;
			return found.map((e) => (e.at ? w.tokensAt(e.at) : (e.symbol ?? e.value)));
		},
		described: () => {
			read('Described');
			const e = entries.find((x) => x.key === 'Described' && x.described);
			if (!e) return undefined;
			e.said = true;
			return e.described;
		},
		unnamedCount: (key) => (read(key), entries.filter((e) => e.key === key && e.at).length),
		allowances: () => {
			read('Allowances');
			const found = entries.find((e) => e.key === 'Allowances' && e.allowances);
			if (!found) return [];
			// The members are the line's assets and amounts: said with them, once.
			for (const e of entries)
				if (e === found || e.key === 'Asset.Permitted' || e.key === 'Amount.Permitted')
					e.said = true;
			return found.allowances!;
		},
		owner: (key) => (read(key), first(key)?.owner ?? lineOwner),
		kind: (key) => {
			read(key);
			const e = first(key);
			if (!e) return undefined;
			e.said = true;
			return e.variant;
		},
		unlimited: (key) => (read(key), !!first(key)?.unlimited),
		party: (...keys) => {
			for (const k of keys) {
				read(k);
				const e = entries.find((x) => x.key === k && !x.said);
				if (e) {
					e.said = true;
					if (!f.tag || !e.party) return e.value;
					// The headline: an address-only party in its short 4+4 form, with how Elume knows it.
					const p = e.party;
					const named = p.identity?.name ?? p.name;
					const shown = named ? e.value : p.address ? short4(p.address) : e.value;
					if (!named && p.address) addresses[shown] = p.address;
					const k = knowledge(p);
					const t = w.tag(k);
					const note = w.tagNote(k);
					if (note) tags.push(note);
					return t ? `${shown}${TAG_OPEN}${w.tagged(t)}${TAG_CLOSE}` : shown;
				}
			}
			return undefined;
		},
		note: (text) => {
			if (text && !notes.includes(text)) notes.push(text);
		},
		explain: (text) => {
			means.text = text;
		},
		known: (key) => {
			read(key);
			const e = first(key);
			return e?.party ? knowledge(e.party) : undefined;
		},
		declared: () => {
			read('Declared');
			const found = entries.filter((e) => e.key === 'Declared' && e.declared);
			for (const e of found) e.said = true;
			return found.map((e) => e.declared!);
		},
		inferred: () => {
			read('Inferred');
			const found = entries.filter((e) => e.key === 'Inferred' && e.inferred);
			for (const e of found) e.said = true;
			return found.map((e) => e.inferred!);
		},
		writes: () => {
			read('ControlWrite');
			const found = entries.filter((e) => e.key === 'ControlWrite' && e.write);
			for (const e of found) e.said = true;
			return found.map((e) => e.write!);
		},
		abiChannel: () => {
			if (channelOf) channelSaid.value = true;
			return channelOf;
		},
		asset: f.asset,
		above: f.allowancesAbove,
		power: !!f.power,
		signature: !!f.signature,
		account: lineOwner
	};
	return {
		bag,
		notes,
		means,
		tags,
		addresses,
		channelSaid,
		rest: () =>
			entries
				.filter((e) => !e.said)
				.map((e) => (e.key.startsWith('Amount.') ? { ...e, value: leg(e) } : e))
	};
}

function conditionValues(
	c: Record<string, unknown>,
	f: BriefFormat,
	w: BriefWords
): ConditionValues {
	return {
		account: accountText(c.account as BriefAccount, w),
		kind: c.account_kind ? tag(c.account_kind) : undefined,
		reason: c.reason
			? (w.notYet[tag(c.reason) as keyof BriefWords['notYet']] ?? undefined)
			: undefined,
		block:
			c.block !== undefined && c.block !== null ? groupInteger(Number(c.block), f.intl) : undefined,
		zone:
			typeof c.zone === 'string'
				? /^0x[0-9a-fA-F]{40}$/.test(c.zone)
					? shortAddress(c.zone)
					: c.zone
				: undefined,
		time: typeof c.text_utc === 'string' ? timeOf(c.text_utc, f.intl) : undefined,
		channel: typeof c.channel === 'string' ? c.channel : undefined,
		at: typeof c.at === 'string' ? c.at : undefined,
		token:
			typeof c.token === 'string' && /^0x[0-9a-fA-F]{40}$/.test(c.token)
				? shortAddress(c.token)
				: typeof c.token === 'string'
					? c.token
					: undefined,
		delegate:
			typeof c.delegate === 'string' && /^0x[0-9a-fA-F]{40}$/.test(c.delegate)
				? shortAddress(c.delegate)
				: typeof c.delegate === 'string'
					? c.delegate
					: undefined,
		// The core's flag, else its text ("never …", "…: never, in practice").
		never: c.never === true || (typeof c.text_utc === 'string' && /\bnever\b/i.test(c.text_utc))
	};
}
/** The core's "… UTC (seconds)" in the locale's one convention. */
export function timeOf(text: string, intl: string) {
	const m = /\((\d{1,12})\)/.exec(text);
	return m ? localTime(Number(m[1]), intl) : text;
}

/** Which of the locale's template sets a line is rendered with. */
export type LineKind = 'line' | 'overview' | 'head';
const templatesOf = (w: BriefWords, kind: LineKind) =>
	(kind === 'line' ? w.line : kind === 'overview' ? w.overview : w.head) as Record<
		string,
		Template
	>;
const isCondition = (c: string): c is ConditionName =>
	(CONDITIONS as readonly string[]).includes(c);

/** One line in this locale. */
export function renderLine(line: BriefLine, f: BriefFormat, kind: LineKind = 'line'): Rendered {
	const w = wordsOf(f.code, f.perspective);
	const id = tag(line.id);
	const own = (line.sources ?? []).map((s) => s.title).join(' · ');
	// Each template says its line to the signer or of a sent transaction (its perspective
	// selector), capitalised where it starts a sentence; the locale's typography is all that is left.
	const tidy = tidyFor(f.code);
	const out = (text: string, extra: Partial<Rendered> = {}): Rendered => ({
		id,
		// Tags inline (the headline's party tags), or out (the plain text).
		text: tidy(text.replace(/[\ue000\ue001]/g, '')),
		plain: tidy(text.replace(/\ue000[^\ue001]*\ue001/g, '')),
		tags: [],
		addresses: {},
		notes: [],
		verbatim: false,
		unglossed: false,
		means: null,
		line,
		...extra
	});
	const templates = templatesOf(w, kind);
	// Only an id newer than this build: every id of the three tables has a template (brief.spec.ts).
	if (!(id in templates)) return out(w.sentence(w.verbatim(own || id)), { verbatim: true });
	const { bag, rest, notes, means, tags, addresses, channelSaid } = bagOf(line, f);
	let text: string;
	if (TITLED.has(id)) {
		const title = bag.take('Text.Title') ?? own;
		const plain = plainOf(title, f.code, f.intl, plainValues(line, f, bag), f.perspective);
		// Without a gloss the title is the core's; what else the line carries (its proceeds) is still said.
		// Without a gloss the title is the core's own English (in the third person for an
		// observer: the English observer table).
		const shown = f.perspective === 'observer' ? (OBSERVER_EN[title] ?? title) : title;
		if (!plain.glossed)
			return out(w.sentence(shown), {
				verbatim: true,
				unglossed: true,
				notes: rest().map((e) => w.role[e.key]?.(e.value) ?? e.value),
				addresses
			});
		text = plain.say;
		means.text = plain.means;
	} else text = templates[id](bag);
	// What the sentence leaves out, and what it holds under: caption lines, never brackets in it.
	for (const e of rest()) notes.push(w.role[e.key]?.(e.value) ?? e.value);
	// Whose assets the line is about is the signer's own (the payer of an EIP-3009 transfer).
	const ownerIsSigner = (
		(line.slots ?? []) as { kind?: string; role?: unknown; account?: { is_signer?: boolean } }[]
	).some((s) => s.kind === 'Account' && tag(s.role) === 'Owner' && s.account?.is_signer === true);
	for (const c of line.conditions ?? []) {
		if (f.said?.has(conditionKey(c))) continue;
		// The sentence itself says it (NoCodeNow: code can still be deployed there later).
		if (SAID_BY_SENTENCE[id]?.includes(conditionName(c))) continue;
		// The sentence already named whose ABI it reads with.
		if (channelSaid.value && conditionName(c) === 'PerChannelAbi') continue;
		// "Unlimited" has no decimals to apply: the raw-units caption would only confuse (u23 F18).
		if (conditionName(c) === 'RawUnits' && unlimitedOnly(line)) continue;
		notes.push(conditionText(c, f, ownerIsSigner));
	}
	const said = [text, ...notes].join(' ');
	return out(text, {
		means: means.text,
		notes: [...new Set(notes.map(tidy))],
		tags: [...new Set(tags)],
		// Only the addresses the sentence or its captions actually show.
		addresses: Object.fromEntries(Object.entries(addresses).filter(([k]) => said.includes(k)))
	});
}

/** Every amount the line states is unlimited (the largest value): no unit applies to it. */
function unlimitedOnly(line: BriefLine): boolean {
	const amounts = (
		(line.slots ?? []) as { kind?: string; amount?: { unlimited?: boolean } }[]
	).filter((s) => s.kind === 'Amount');
	return amounts.length > 0 && amounts.every((s) => s.amount?.unlimited === true);
}

/**
 * One answer of the core's overview (`Report.overview.what` / `now` / `later`), in this locale:
 * its line by the overview templates, and — when the core says it does not happen
 * (`happens: false`) and no condition of the line says so — that, as its first caption.
 */
export function renderOverview(line: OverviewLine, f: BriefFormat): Rendered {
	const r = renderLine(line as unknown as BriefLine, f, 'overview');
	const said = conditionText({ kind: 'NotOnThisState' }, f);
	if (line.happens !== false || tag(line.id) === 'NotSimulated' || r.notes.includes(said)) return r;
	return { ...r, notes: [wordsOf(f.code, f.perspective).notHappening, ...r.notes] };
}

/** One condition as a caption phrase. */
export function conditionText(c: unknown, f: BriefFormat, you = false): string {
	const w = wordsOf(f.code, f.perspective);
	const name = conditionName(c);
	return isCondition(name)
		? w.condition[name]({ ...conditionValues(c as Record<string, unknown>, f, w), you })
		: w.verbatim(name);
}

/** The brief, if the core sent one. */
export function briefOf(report: unknown): Brief | null {
	const b = (report as { brief?: Brief | null } | null)?.brief;
	return b && typeof b === 'object' && 'when' in b ? b : null;
}

/** The request's first asset symbol (for a protocol's role note). */
export function assetOfBrief(brief: Brief, f: Omit<BriefFormat, 'asset'>): string | undefined {
	for (const l of [brief.lead, ...brief.also, ...brief.watch]) {
		const a = l?.slots.find((s) => s.kind === 'Asset') as
			Extract<BriefSlot, { kind: 'Asset' }> | undefined;
		if (a) return a.asset.symbol ?? (a.asset.native ? f.native : undefined);
	}
	return undefined;
}

/**
 * One group of a many-item order, compact: its asset and how many ("BLOCKS ×25").
 * The lead says what they sell for, and where; each group is a member, not a sentence.
 */
export function orderMember(
	line: BriefLine,
	f: BriefFormat
): { symbol: string; count: number; address: string | null } {
	const a = (line.slots as BriefSlot[]).find((s) => s.kind === 'Asset') as
		Extract<BriefSlot, { kind: 'Asset' }> | undefined;
	const n = (line.slots as BriefSlot[]).find((s) => s.kind === 'Count') as
		Extract<BriefSlot, { kind: 'Count' }> | undefined;
	const asset = a?.asset;
	const symbol = asset
		? `${asset.symbol ?? (asset.native ? f.native : (asset.identity?.name ?? (asset.address ? shortAddress(asset.address) : '')))}${asset.token_id ? ` #${asset.token_id}` : ''}`
		: '';
	return { symbol, count: n ? Number(n.count) : 1, address: asset?.address ?? null };
}

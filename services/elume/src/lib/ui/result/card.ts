/**
 * Contract 7: the card's things, from the overview's lines — Rabby's shape
 * (one title, label left, value right; values are things, not sentences) on
 * the core's data. Nothing here is worded beyond the action word and the
 * short tags: amounts, symbols, names and addresses are the slots' own.
 */
import { perspectiveOf, type Perspective } from './perspective.ts';
import { own, pick, say } from '#lib/locale/text/say.ts';
import { parse } from '#lib/locale/text/template.ts';
import { rowOfKey, type LangKey } from '#lib/locale/registry.ts';
import { quotedIn } from '#lib/locale/text/typeset.ts';
import { boundTables, num, type Raw, type Spec } from './bind.ts';
import { CARD_EN } from './card.en.ts';
import { keyOfIntl } from './source.ts';
import { CARD_ZH } from './card.zh.ts';
import { CARD_VI } from './card.vi.ts';
import { CARD_KO } from './card.ko.ts';
import { CARD_JA } from './card.ja.ts';
import { CARD_IT } from './card.it.ts';
import { CARD_TR } from './card.tr.ts';
import { CARD_ES_MX } from './card.es-MX.ts';
import { CARD_FR } from './card.fr.ts';
import { CARD_DE } from './card.de.ts';
import { CARD_ID } from './card.id.ts';
import { CARD_PT_BR } from './card.pt-BR.ts';
import { CARD_ZH_HK } from './card.zh-HK.ts';
import { CARD_RU } from './card.ru.ts';
import { CARD_ZH_TW } from './card.zh-TW.ts';
import { readable } from '#lib/format/amount.ts';
import { integerArg, longInteger } from '#lib/format/integer.ts';
import { amountShown } from '#lib/format/gist-amount.ts';
import {
	comparedText,
	givesInOrder,
	interpolatedTitle,
	nameOfParty,
	short4,
	tag,
	timeOf,
	wordsOf
} from '#lib/brief/index.ts';
import { unhandled } from '#lib/brief/never.ts';
import { CONTROL_EVENT_SHAPE, type ControlEventName, type ControlShape } from '#lib/brief/types.ts';
import { displayName } from '#lib/identity/name.ts';
import type {
	BalanceChange,
	BriefAccount,
	BriefSlot,
	GistAmount,
	GistAsset,
	Report,
	RunConfirmation
} from '#lib/core/inspect.ts';
import { sameAllowances, type Answer, type Overview } from './overview.ts';
import {
	argNoteOf,
	inferredText,
	readBeforeToday,
	signerDelegationOf,
	tokenOf,
	type PartyTag
} from './digest.ts';
import { answeredOf, type Answered } from './layers.ts';
import { ownClaim } from './claims.ts';
import { msgText } from '../msg/render.ts';
import { msgOf } from '../msg/types.ts';

export interface AssetThing {
	kind: 'asset';
	/** "−" given, "+" received, "" permitted. */
	sign: '' | '−' | '+';
	amount: string | null;
	symbol: string;
	address: string | null;
	native: boolean;
	/** The symbol is the token's own claim (`symbol_is_claim`): marked beside it. */
	claim?: boolean;
	/** Its amount is in raw units (the token's decimals not applied). */
	raw?: boolean;
}
export interface PartyThing {
	kind: 'party';
	address: string | null;
	name: string | null;
	short: string;
	/** The core's tags for it (its card's `context.tags`): a block list's first, at most three. */
	tags: PartyTag[];
	/** When its lists and providers answered, on an inspection of a past block (its rows'). */
	answered: { lists: Answered | null; profile: Answered | null };
	/**
	 * Its ages are counted from a block that is not today's: its lists or providers answered after
	 * it, or the block read is older than a day (`AddressProfile.at_time`, core round 23).
	 */
	pinned: boolean;
	/**
	 * Its creation not found: how many blocks before the block read it was first seen (a point's
	 * `Count.FirstSeenBlocks`), said as a bound.
	 */
	firstSeen: string | null;
	/** The slot role the line names it by ("Spender", "Via"): its caption is this row's. */
	role: string;
	/** It has code (its slot's `is_contract`, else its contract card's): a contract. */
	contract: boolean;
	/**
	 * Its role in words before its chip ("被授权方" / "Spender"), where no row label says it: in a
	 * batch call's row. The single card says it in the row's label instead.
	 */
	roleWord?: string;
}
export interface TextThing {
	kind: 'text';
	text: string;
	lang?: string;
	/** A contract's own words (a revert reason): verbatim, in mono. */
	mono?: boolean;
}
/** An argument the core picked for the card: its name and value ("months 1", "beneficiary 你"). */
export interface ArgThing {
	kind: 'arg';
	name: string;
	value: string;
	address: string | null;
	/** The address is a token the report names: its symbol (a chip with its disc). */
	symbol: string | null;
	/** A long integer (over 24 digits), said by type and length: it opens step ①'s table. */
	long?: boolean;
	/** Its value is the core's reading of it (an amount in a token's unit), graded as interpretation. */
	inferred?: boolean;
	/** The amount's symbol is the token's own claim: marked beside it. */
	symbolClaim?: boolean;
	/** The token whose symbol is shown, when it is not `address` (an inferred amount's). */
	claimToken?: string | null;
	/** The value is the sender itself (said as "你的地址…"). */
	you?: boolean;
}
/** One payment of a group: its amount, and to whom (the signer marked). */
export interface PaymentItem {
	amount: string;
	symbol: string;
	token: string | null;
	native: boolean;
	to: string | null;
	name: string | null;
	short: string;
	/** The payment is to the signer ("你" / "you"). */
	you: boolean;
	/** The run did not confirm it as stated (`Payment.confirmed`): why, said; null when it did. */
	unconfirmed: string | null;
	/** The symbol is the token's own claim (`ownClaim`). */
	claim?: boolean;
}
/** A group of payments (`Payments`): how many, the total out, and each one (opened in place). */
export interface PaymentsThing {
	kind: 'payments';
	count: number;
	total: AssetThing | null;
	items: PaymentItem[];
}
/** One group of what an order gives: a collection and how many of it, or an amount of a token. */
export interface GiveGroup {
	symbol: string;
	/**
	 * A symbol with no letter or digit ("☵"): beside it, the collection's name from its contract
	 * card, else its short address.
	 */
	aside: string | null;
	/** The run did not confirm it as stated (`GiveItem.confirmed`): why, said; null when it did. */
	unconfirmed: string | null;
	address: string | null;
	native: boolean;
	count: number;
	amount: string | null;
	/** The symbol is the token's own claim (`ownClaim`). */
	claim?: boolean;
}
/** What an order gives (`Gives`), by group, the largest first; how many items in all (`Count.Items`). */
export interface GivesThing {
	kind: 'gives';
	items: number | null;
	groups: GiveGroup[];
}
/** A run's control change (`ControlWrite`: a slot write, an event, or both): whose, which, from, to. */
export interface WriteThing {
	kind: 'write';
	/** "Safe 的实现合约" / "The Safe’s implementation" (an event's: "按合约发出的事件：…"). */
	what: string;
	/**
	 * Then the change, in order: words, and the values there are (an address with its identicon;
	 * the line's own account labelled, "Safe"). Absent values are not shown, nor words for them.
	 */
	parts: WritePart[];
}
export type WritePart = { text: string } | { address: string; label: string | null };
/** Assets under a short label ("收到 0.000975 ETH"), on their own line. */
export interface LabelledThing {
	kind: 'labelled';
	label: string;
	assets: AssetThing[];
}
/** A short link in a row ("4 个参数 ›"): it opens the step where the thing is. */
export interface LinkThing {
	kind: 'link';
	text: string;
}
/**
 * A batch of allowances (`Allowances`, a Permit2 batch), one member per line: its token with its
 * own amount, and its own expiry ("WETH · 无上限 · 已过期（时间）", "USDT · 1 · 永不过期").
 */
export interface AllowancesThing {
	kind: 'allowances';
	members: { asset: AssetThing; expiry: string | null; expired: boolean }[];
}
/**
 * A line the card says on a row beside its things, from a typed condition (the delegation that
 * stays when the call fails; a grant to an address with no code): words and addresses.
 */
export interface SaidThing {
	kind: 'said';
	/** Its test id ("delegation-stays", "no-code", "compared"). */
	id: 'delegation-stays' | 'no-code' | 'compared';
	parts: WritePart[];
}
/** One field of a descriptor-driven call: its label (the publisher's words) and its typed value. */
export interface FieldRow {
	label: string;
	value:
		| { kind: 'asset'; asset: AssetThing }
		| { kind: 'address'; address: string; you: boolean }
		| { kind: 'text'; text: string }
		/** An amount whose units are not determined: its raw integer, said as raw. */
		| { kind: 'raw'; raw: string; symbol: string | null };
	/** The formatter's warning on it, in this interface's words. */
	warning: string | null;
}
/** 内容 of a descriptor-driven call (`DescribedCall`): the function, then its fields one per line. */
export interface FieldsThing {
	kind: 'fields';
	fn: string | null;
	rows: FieldRow[];
}
export type Thing =
	| FieldsThing
	| AllowancesThing
	| SaidThing
	| LinkThing
	| LabelledThing
	| AssetThing
	| PartyThing
	| TextThing
	| ArgThing
	| PaymentsThing
	| GivesThing
	| WriteThing;

export interface CardWords {
	title: Record<string, string>;
	/** A batch of calls (EIP-5792): its title, by how many calls ("依次执行 2 个调用"). */
	batchTitle: (n: number) => string;
	/** A batch's call, as its row is labelled ("调用 1" / "Call 1"). */
	callN: (n: number) => string;
	/** A title that names whose account (`Account.Owner`) when it is not the signer's: a Safe, or another account. */
	titleAs: Partial<Record<string, (safe: boolean) => string>>;
	/** "3 笔付款" / "3 payments". */
	payments: (n: number) => string;
	/** Before a group's total ("合计" / "total"). */
	total: string;
	/** What an order gives, before its groups ("给出 41 件" / "Gives 41 items"). */
	gives: (items: number | null) => string;
	/** What it gets back, before the assets ("收到" / "Gets"). */
	gets: string;
	/** The groups not shown, as the control that shows them ("+6 个系列"; `tokens`: some are tokens). */
	moreGroups: (n: number, tokens: boolean) => string;
	/** The members of a group, opened in place ("明细" / "each"), and closed again. */
	details: string;
	less: string;
	/** Whose control slot a run writes: the Safe's, the signer's, another account's ("0x1Db9…FCF4"). */
	whose: (who: { safe: boolean; you: boolean; short: string }, slot: string) => string;
	/** Before a change known from the contract's event only. */
	byEvent: string;
	/** 模拟 when the run's answer restates 内容 (`restates_what`): one short confirmation. */
	agrees: string;
	/** The run says what the lead line says (the 内容 row is not shown: the lead says it). */
	agreesLead: string;
	/** A signature's usable-until time is already before the time the page is read (D2). */
	deadlinePassed: string;
	/** A sign-in message that states no expiration time (the core's `SignInNoExpiry` finding). */
	signInNoExpiry: string;
	/** A sign-in's domain is the message's own claim (`SiweDomainIsClaim`): only the wallet sees the site. */
	signInDomain: string;
	/** Step ⑤'s first rows (D8): what a wallet's confirmation screen shows, by its labels. */
	walletAmount: string;
	walletToken: string;
	/** Another account's loss on a sent transaction (u23 F8): "0xb0b8…40c7 loses". */
	otherLoses: (account: string) => string;
	/** The run never executed the call (no outcome): "Fails" would assert a run (u23 F9). */
	notExecuted: string;
	/** A node refuses the transaction before running it: it cannot be sent, and costs nothing (F10). */
	cannotSend: string;
	/** Above a message to sign: whose words they are (u23 F4). */
	messageFrame: string;
	/** The request's text has hidden or direction-changing characters (u23 F4). */
	hiddenChars: string;
	/** Before a contract's own revert reason ("失败：合约给出的原因"). */
	failsReason: string;
	/** A call's arguments the line does not list, as the link to step ①'s table ("4 个参数 ›"). */
	argCount: (n: number) => string;
	/**
	 * The words around a control change's values, by its shape and the values present (A: before,
	 * B: after): "从 A 换成 B", "从 A 转给 B", "加入 B"…
	 */
	change: (shape: ControlShape, before: boolean, after: boolean) => (string | 'A' | 'B')[];
	/** The tokens a sentence did not name, as the control that shows them all. */
	moreTokens: (n: number) => string;
	/** A long list's members beyond the first three, as the control that shows them ("另有 7 个"). */
	moreMembers: (n: number) => string;
	/** A token whose balance the run could not read ("0xA0b8… 余额没能读到"). */
	balanceUnread: (token: string) => string;
	/** A member the run did not show (`RunConfirmation::NotObserved`). */
	notObserved: string;
	/** A member the run showed with another amount (`RunConfirmation::Differently`). */
	observed: (amount: string) => string;
	/** A delegate (EIP-7702: the code the account runs), as the card's row label. */
	delegate: string;
	/** A counterparty first seen N blocks before the block read, its creation not found: a bound. */
	firstSeen: (blocks: string) => string;
	unlimited: string;
	labels: { content: string; party: string; sim: string; later: string };
	/**
	 * A party's role in words (by its typed `PartyRole`): the 对方 row's label, and the word before
	 * its chip in a batch call's row. `Target` is `contract` when it has code, else `to`; a role
	 * not here keeps the plain label (`labels.party`).
	 */
	role: {
		Spender: string;
		Operator: string;
		Recipient: string;
		Via: string;
		Site: string;
		contract: string;
		to: string;
	};
	/** The account that acts, on the card's head: its label by the kind of request. */
	sender: Record<SenderRole, string>;
	/** The request names no such account: one quiet line in place of the address. */
	noSender: Record<SenderRole, string>;
	/** 内容 of a call no interface names. */
	unknownCall: string;
	/** 内容 while the core is still reading what the call does. */
	identifying: string;
	/** The title of a decoded call: the action and the function's name. */
	call: (fn: string) => string;
	/** An argument that is the sender itself. */
	you: string;
	/** A batch member's own allowance has already expired: when. */
	expired: (time: string) => string;
	/** A batch member's own allowance never expires. */
	neverExpires: string;
	/** A batch member's own allowance ends then. */
	until: (time: string) => string;
	/**
	 * 模拟 of a reverting EIP-7702 transaction (`DelegationStays`): the delegation still takes
	 * effect; the words before and after the delegate's address.
	 */
	delegationStays: [before: string, after: string, alone: string];
	/** 以后 of a grant to (or through) an address with no code on that chain (`NoCodeAtThisBlock`). */
	laterNoCode: string;
	/** The title of a call whose target is not known to be a contract (no code read yet, no chain). */
	callPlain: string;
	/** A descriptor's field label: its publisher's words, untranslated (on hover / to a reader). */
	authored: string;
	/** A user operation Elume cannot read: a call to its smart account (by its function when named). */
	callAccount: (fn: string | null) => string;
	/** Beside a symbol that is the token's own claim (its `symbol()`), and what that means on hover. */
	claimMark: string;
	claimTitle: string;
	/** The own-claim mark, explained on tap (its first occurrence on the card). */
	claimSay: string;
	/**
	 * The point of a call that switches an account's implementation (a Safe's, by DELEGATECALL): the
	 * account, and the implementation it runs after (the controller), so the two addresses read as
	 * two roles.
	 */
	implementationPoint: (account: string, implementation: string) => string;
	/** The signer's own account runs a delegate's code (EIP-7702): the words around its address. */
	signerDelegated: [string, string];
	/** A transaction whose run fails: what sending it anyway means (a fact of transactions). */
	failFee: string;
	/** An argument whose low 160 bits are the sender (`ArgNote::LowBitsSender`). */
	lowBitsYou: string;
	/** A raw amount before any network is chosen: which token it is, not known yet. */
	amountPending: string;
	/** 模拟 of a run that was refused and not graded (`When::NotDetermined`): not determined. */
	refusedUndetermined: string;
	/** The counterparty is a precompile (`StatementDetail::Precompile`): what that means. */
	precompile: (address: string, name: string) => string;
	/** 以后's no-code line after the address it names (`NoCode`). */
	laterNoCodeAt: string;
	/** An amount of a descriptor field whose units are not determined. */
	unresolved: (raw: string) => string;
	/** A descriptor field's warning (`RowWarning`), by its kind. */
	fieldWarning: (w: RowWarning) => string;
	/**
	 * Third-party text the core cleaned or cut where it entered: the characters removed (joined
	 * by `charSep`), the length it was cut from, and between the two `sep`.
	 */
	cleaning: { removed: string; cut: string; charSep: string; sep: string };
}

type RowWarning = NonNullable<Extract<BriefSlot, { kind: 'Fields' }>['fields'][number]['warning']>;

interface Slot {
	kind: string;
	role?: unknown;
	asset?: {
		symbol?: string | null;
		native?: boolean;
		address?: string | null;
		token_id?: string | null;
		identity?: { name?: string } | null;
	};
	amount?: { text?: string; value?: string | null; unlimited?: boolean; near?: string | null };
	party?: {
		address?: string | null;
		name?: string | null;
		identity?: { name?: string; kind?: unknown } | null;
	};
	text?: string;
}

const PARTY_ORDER = [
	'Spender',
	'Operator',
	'Recipient',
	'Delegate',
	'Controller',
	'Via',
	'Target',
	'Site',
	'Verifier'
];

/** The assets a line names, each with its amount: what is given, received or permitted. */
export function assetsOf(
	a: Answer | null,
	native: string,
	intl: string,
	// Kept for callers; the shared formatter words amounts (unlimited too).
	// eslint-disable-next-line @typescript-eslint/no-unused-vars
	_w?: CardWords
): AssetThing[] {
	if (!a) return [];
	const slots = a.slots as Slot[];
	const out: AssetThing[] = [];
	// The k-th asset of a role is counted by the k-th amount of that role (a line of several
	// tokens carries each one's own): never the first amount for every token.
	const seen: Record<string, number> = {};
	for (const s of slots) {
		if (s.kind !== 'Asset' || !s.asset) continue;
		const role = tag(s.role);
		const k = (seen[role] = (seen[role] ?? -1) + 1);
		const amounts = slots.filter((x) => x.kind === 'Amount' && tag(x.role) === role);
		// One amount for several assets (every member unlimited, said once): each one's.
		const amt = (amounts.length === 1 ? amounts[0] : amounts[k])?.amount;
		const sym =
			s.asset.symbol ??
			(s.asset.native ? native : (s.asset.identity?.name ?? short4(s.asset.address ?? '')));
		out.push({
			kind: 'asset',
			sign: role === 'Give' ? '−' : role === 'Get' ? '+' : '',
			amount: amt ? amountShown(amt, intl) : null,
			symbol: `${sym}${s.asset.token_id ? ` #${s.asset.token_id.slice(0, 8)}` : ''}`,
			address: s.asset.address ?? null,
			native: !!s.asset.native,
			claim: (s.asset as { symbol_is_claim?: boolean }).symbol_is_claim === true,
			raw: (amt as { raw?: boolean } | undefined)?.raw === true
		});
	}
	return out;
}

/**
 * The core's tags for an address, from its card (a contract's, a delegate's or an account's
 * `context.tags`), matched by address: in the core's order, except that a block list's come
 * first (never cut); at most three in all.
 */
export function cardTagsOf(report: Report, address: string | null): PartyTag[] {
	if (!address) return [];
	const key = address.toLowerCase();
	type AnyCard = { address: string; context?: { tags?: PartyTag[] } | null };
	const cards: AnyCard[] = [
		...(report.contracts ?? []).flatMap((c) => [c.card, c.delegate_card]),
		...(report.accounts ?? [])
	].filter((c): c is NonNullable<typeof c> => !!c) as unknown as AnyCard[];
	const tags = cards.find((c) => c.address.toLowerCase() === key)?.context?.tags ?? [];
	// The card shows only positive list hits and providers' flags (step ① has the rest, "on no
	// list" worded in full there); a block list's hit and a provider's flag first, never cut.
	const heavy = (t: PartyTag) => t.kind === 'OnBlockList' || t.kind === 'ProviderFlag';
	const listHit = (t: PartyTag) => t.kind === 'OnAllowList' || t.kind === 'OnTokenList';
	const block = tags.filter(heavy);
	const rest = tags.filter(listHit);
	return [...block, ...rest.slice(0, Math.max(0, 3 - block.length))];
}

/** The counterparty: the first party a line names, with the core's tags for it. */
export function partyOf(
	a: Answer | null,
	report: Report,
	lang = 'en',
	roles: readonly string[] = PARTY_ORDER
): PartyThing | null {
	if (!a) return null;
	const parties = (a.slots as Slot[]).filter(
		(s) => s.kind === 'Party' && s.party && roles.includes(tag(s.role))
	);
	parties.sort((x, y) => roles.indexOf(tag(x.role)) - roles.indexOf(tag(y.role)));
	const p = parties[0]?.party;
	if (!p) return null;
	const n = p.identity?.name ?? p.name;
	const answered = answeredOf(report, p.address);
	const flagged = (p as { is_contract?: boolean | null }).is_contract;
	return {
		kind: 'party',
		address: p.address ?? null,
		name: n ? nameOfParty(n, lang, p.identity ? tag(p.identity.kind) : null) : null,
		short: p.address ? short4(p.address) : '',
		tags: cardTagsOf(report, p.address ?? null),
		answered,
		pinned: !!(answered.lists || answered.profile) || readBeforeToday(profileAt(report, p.address)),
		firstSeen: null,
		role: tag(parties[0].role),
		contract: flagged ?? contractAt(report, p.address)
	};
}

/** Whether the report's contract cards read code at this address. */
function contractAt(report: Report, address: string | null | undefined): boolean {
	if (!address) return false;
	const key = address.toLowerCase();
	return (report.contracts ?? []).some((c) =>
		[c.card, c.delegate_card].some(
			(k) => k?.address?.toLowerCase() === key && k.is_contract === true
		)
	);
}

/** A party's role in words (`CardWords.role`), or null when its role has no word of its own. */
export function roleWordOf(p: PartyThing, w: CardWords): string | null {
	switch (p.role) {
		case 'Spender':
		case 'Operator':
		case 'Recipient':
		case 'Via':
		case 'Site':
			return w.role[p.role];
		case 'Target':
			return p.contract ? w.role.contract : w.role.to;
		default:
			return null;
	}
}

/**
 * The account that acts, by the kind of request: the signer (a transaction, a batch of calls, a
 * message, an EIP-7702 authorization: the glossary's 签名者 / Signer), or a user operation's smart
 * account (there the account that acts is not the key that signs).
 */
export type SenderRole = 'signer' | 'smartAccount';

/** The request's method (`RequestEnvelope.method`, typed) to whose account acts. */
const SENDER_ROLE: Record<string, SenderRole> = {
	EthSendTransaction: 'signer',
	EthSignTransaction: 'signer',
	WalletSendCalls: 'signer',
	EthSendUserOperation: 'smartAccount',
	PersonalSign: 'signer',
	EthSign: 'signer',
	EthSignTypedData: 'signer',
	EthSignTypedDataV3: 'signer',
	EthSignTypedDataV4: 'signer',
	WalletSignAuthorization: 'signer'
};

export interface CardSender {
	role: SenderRole;
	/** Null when the request names none ("the request names no sender": never left out). */
	address: string | null;
	name: string | null;
}

const ADDRESS = /^0x[0-9a-fA-F]{40}$/;

/**
 * The account that acts on this request. Its kind from the request's typed method (a user
 * operation's smart account; any other, or none, its signer). Its address from the typed
 * envelope (`RequestEnvelope.signer`: the account the request names to sign it, a transaction's or
 * batch's sender, a user operation's account, the address beside typed data or a message).
 */
export function senderOf(report: Report): CardSender {
	const req = (report as { request?: { method?: unknown; signer?: string | null } | null }).request;
	const method = req?.method ? tag(req.method) : '';
	const role: SenderRole = SENDER_ROLE[method] ?? 'signer';
	const address = req?.signer && ADDRESS.test(req.signer) ? req.signer : null;
	return { role, address, name: address ? cardNameOf(report, address) : null };
}

/** The address's own profile in the report (its card's or account's `context.profile`). */
function profileAt(report: Report, address: string | null | undefined) {
	if (!address) return null;
	const key = address.toLowerCase();
	const cards = [
		...(report.contracts ?? []).flatMap((c) => [c.card, c.delegate_card]),
		...(report.accounts ?? [])
	] as ({ address?: string; context?: { profile?: { at_time?: unknown } | null } | null } | null)[];
	return cards.find((c) => c?.address?.toLowerCase() === key)?.context?.profile ?? null;
}

/** The function a call line names (when there is no asset to show). */
export const functionOf = (a: Answer | null): string | null =>
	((a?.slots ?? []) as Slot[]).find((s) => s.kind === 'Text' && tag(s.role) === 'Function')?.text ??
	null;

const SPEC = {
	titleAs: {
		RunCodeAs: (safe: boolean) => ({ safe: !!safe }),
		CallAs: (safe: boolean) => ({ safe: !!safe })
	},
	payments: (n: number) => ({ n: num(n) }),
	gives: (items: number | null) => ({ some: !!items, n: items ? num(items) : undefined }),
	moreGroups: (n: number, tokens: boolean) => ({ n: num(n), tokens: !!tokens }),
	whose: (who: { safe: boolean; you: boolean; short: string }, slot: string) => ({
		whose: pick(who.safe ? 'safe' : who.you ? 'you' : 'other'),
		short: who.short,
		slot: own(slot)
	}),
	argCount: (n: number) => ({ n: num(n) }),
	moreTokens: (n: number) => ({ n: num(n) }),
	moreMembers: (n: number) => ({ n: num(n) }),
	balanceUnread: (token: string) => ({ token }),
	observed: (amount: string) => ({ amount }),
	firstSeen: (blocks: string) => ({ n: num(blocks) }),
	call: (fn: string) => ({ fn }),
	batchTitle: (n: number) => ({ n: num(n) }),
	callN: (n: number) => ({ n: num(n) }),
	expired: (time: string) => ({ time }),
	until: (time: string) => ({ time }),
	callAccount: (fn: string | null) => ({ named: !!fn, fn: fn ?? undefined }),
	implementationPoint: (account: string, implementation: string) => ({ account, implementation }),
	precompile: (address: string, name: string) => ({ address, name }),
	otherLoses: (account: string) => ({ account }),
	unresolved: (raw: string) => ({ raw }),
	fieldWarning: (w: RowWarning) => ({
		kind: pick(w.kind),
		code: w.kind === 'Other' ? w.code : undefined,
		raw: w.kind
	})
} satisfies Spec;

/** The words around a control change's values (`{before}`, `{after}`; `{value}`: the one present). */
type ChangeWords = Record<'add' | 'remove' | 'grant' | 'revoke', string> &
	Record<'change' | 'transfer', Record<'both' | 'after' | 'before' | 'none', string>>;

/** Each locale's card templates (`card.<key>.ts`). */
export type CardTemplates = Omit<Raw<CardWords, typeof SPEC>, 'titleAs' | 'change'> & {
	titleAs: Record<keyof typeof SPEC.titleAs, string>;
	change: ChangeWords;
};

const RAW = {
	en: CARD_EN,
	zh: CARD_ZH,
	vi: CARD_VI,
	ko: CARD_KO,
	ja: CARD_JA,
	it: CARD_IT,
	tr: CARD_TR,
	'es-MX': CARD_ES_MX,
	fr: CARD_FR,
	de: CARD_DE,
	id: CARD_ID,
	'pt-BR': CARD_PT_BR,
	'zh-HK': CARD_ZH_HK,
	ru: CARD_RU,
	'zh-TW': CARD_ZH_TW
} satisfies Record<LangKey, CardTemplates>;
const bound = boundTables<Omit<CardWords, 'change'> & { change: ChangeWords }>(RAW, SPEC);

/**
 * A change's pieces from its template: the words, and `A` / `B` where the value before and after
 * go (each piece glued to its chip by `glue`).
 */
function changeOf(c: ChangeWords): CardWords['change'] {
	return (shape, before, after) => {
		const t =
			shape === 'add' || shape === 'remove' || shape === 'grant' || shape === 'revoke'
				? c[shape]
				: c[shape === 'transfer' ? 'transfer' : 'change'][
						before && after ? 'both' : after ? 'after' : before ? 'before' : 'none'
					];
		return parse(t)
			.map((n) =>
				'text' in n
					? n.text
					: n.slot === 'before'
						? 'A'
						: n.slot === 'after'
							? 'B'
							: after
								? 'B'
								: 'A'
			)
			.filter((p) => p !== '');
	};
}

const CARD_BOUND = new Map<string, CardWords>();

/** The card's words in `code`, for `perspective` (default: the signer's). */
export const cardWordsOf = (code: LangKey, perspective: Perspective = 'signer'): CardWords => {
	const id = `${code}\u0000${perspective}`;
	let w = CARD_BOUND.get(id);
	if (!w) {
		const b = bound(code, perspective);
		CARD_BOUND.set(id, (w = { ...b, change: changeOf(b.change) }));
	}
	return w;
};

/** The signer's card words, per locale. */
export const CARD_WORDS: Record<LangKey, CardWords> = {
	en: cardWordsOf('en'),
	zh: cardWordsOf('zh'),
	vi: cardWordsOf('vi'),
	ko: cardWordsOf('ko'),
	ja: cardWordsOf('ja'),
	it: cardWordsOf('it'),
	tr: cardWordsOf('tr'),
	'es-MX': cardWordsOf('es-MX'),
	fr: cardWordsOf('fr'),
	de: cardWordsOf('de'),
	id: cardWordsOf('id'),
	'pt-BR': cardWordsOf('pt-BR'),
	'zh-HK': cardWordsOf('zh-HK'),
	ru: cardWordsOf('ru'),
	'zh-TW': cardWordsOf('zh-TW')
};

/**
 * The arguments a call line carries (the core picks at most three): chips of name and value.
 * An integer is said in full with separators and no unit (the core attaches none); an address
 * the report names as a token carries its symbol (typed: the report's own asset). A value is
 * shown as the core types it (an address packed in a uint stays an integer).
 */
export function argsOf(
	a: Answer | null,
	intl: string,
	w: CardWords,
	report: Report | null = null
): ArgThing[] {
	const slot = ((a?.slots ?? []) as { kind: string; args?: unknown[] }[]).find(
		(s) => s.kind === 'Args'
	);
	const code = keyOfIntl(intl);
	return (
		(slot?.args ?? []) as { name?: string; ty?: string; value?: string; note?: unknown }[]
	).map((x) => {
		const v = String(x.value ?? '');
		// The least-return argument in the paid token's unit (core round 21c): said, as a reading.
		const inf = argNoteOf(x.note as never).inferred;
		if (inf)
			return {
				kind: 'arg',
				name: x.name ?? '',
				value: inferredText(inf, intl),
				address: null,
				symbol: null,
				inferred: true,
				symbolClaim:
					!inf.amount.raw &&
					(x.note as { asset?: { symbol_is_claim?: boolean } }).asset?.symbol_is_claim === true,
				claimToken: (x.note as { asset?: { address?: string | null } }).asset?.address ?? null
			};
		// The sender in the low 160 bits of a uint (a router's packed `receiver`): said as you.
		if (argNoteOf(x.note as never).lowBitsSender)
			return {
				kind: 'arg',
				name: x.name ?? '',
				value: w.lowBitsYou,
				address: null,
				symbol: null,
				you: true
			};
		const sender = tag(x.note) === 'TheSender';
		const address = /^0x[0-9a-fA-F]{40}$/.test(v) ? v : null;
		const token = address && report ? tokenOf(report, address) : null;
		const n = /^\d{4,}$/.test(v) ? integerArg(v, intl) : null;
		return {
			kind: 'arg',
			name: x.name ?? '',
			value: sender
				? w.you
				: address
					? short4(address)
					: n?.kind === 'long'
						? `${longInteger(x.ty ?? '', n.digits, code)} ›`
						: n?.kind === 'grouped'
							? n.text
							: v.length > 18
								? `${v.slice(0, 8)}…${v.slice(-6)}`
								: v,
			address: sender ? null : address,
			symbol: token?.symbol ?? null,
			symbolClaim: !!token?.symbol && token.claim === true,
			long: n?.kind === 'long'
		};
	});
}

/** A function's name, from the signature the call line carries ("subscribe(bytes32,…)" → "subscribe"). */
export const functionName = (fn: string | null) => (fn ? fn.split('(')[0] : null);

type SlotOf<K extends BriefSlot['kind']> = Extract<BriefSlot, { kind: K }>;
const slotsOf = (a: Answer | null) => (a?.slots ?? []) as BriefSlot[];
const countOf = (a: Answer | null, role: string) =>
	(
		slotsOf(a).find((s) => s.kind === 'Count' && tag(s.role) === role) as
			SlotOf<'Count'> | undefined
	)?.count;

const symbolOf = (x: GistAsset, native: string) =>
	x.symbol ?? (x.native ? native : (x.identity?.name ?? short4(x.address ?? '')));
/** An amount by the one shared formatter (exact value; raw units, bounds and `near` said). */
const amountOf = (x: GistAmount, intl: string, w: CardWords) =>
	x.unlimited ? w.unlimited : amountShown(x, intl);

/**
 * Whose account a line is about: its `Account.Owner`, else its `AssetsBelongTo` condition's
 * account (never the signer's when the request acts for a Safe or another owner).
 */
export function ownerOf(a: Answer | null): BriefAccount | null {
	const own = slotsOf(a).find((s) => s.kind === 'Account' && tag(s.role) === 'Owner') as
		SlotOf<'Account'> | undefined;
	if (own) return own.account;
	const c = (a?.conditions ?? []).find((x) => tag(x) === 'AssetsBelongTo') as
		{ account?: BriefAccount } | undefined;
	return c?.account ?? null;
}

/** The card's title: the action word, naming whose account when it is a Safe's or another's. */
export function titleOf(id: string, owner: BriefAccount | null, w: CardWords): string | undefined {
	const as = w.titleAs[id];
	if (as && owner && !owner.is_signer && owner.address) return as(tag(owner.kind) === 'Safe');
	return w.title[id];
}

/** A group of payments (`Payments`, `Amount.Total`, `Count.Members`): the card's 内容. */
export function paymentsOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords
): PaymentsThing | null {
	const slots = slotsOf(a);
	const pays = slots.find((s) => s.kind === 'Payments') as SlotOf<'Payments'> | undefined;
	if (!pays?.payments.length) return null;
	const asset = (
		slots.find((s) => s.kind === 'Asset' && tag(s.role) === 'Give') as SlotOf<'Asset'> | undefined
	)?.asset;
	const total = (
		slots.find((s) => s.kind === 'Amount' && tag(s.role) === 'Total') as
			SlotOf<'Amount'> | undefined
	)?.amount;
	const symbol = asset ? symbolOf(asset, native) : '';
	return {
		kind: 'payments',
		count: countOf(a, 'Members') ?? pays.payments.length,
		total: total
			? {
					kind: 'asset',
					sign: '−',
					amount: amountOf(total, intl, w),
					symbol,
					address: asset?.address ?? null,
					native: !!asset?.native,
					claim: asset?.symbol_is_claim === true
				}
			: null,
		items: pays.payments.map((p) => {
			const n = p.to.identity?.name ?? p.to.name;
			return {
				amount: amountOf(p.amount, intl, w),
				symbol,
				token: asset?.address ?? null,
				native: !!asset?.native,
				claim: asset?.symbol_is_claim === true,
				to: p.to.address ?? null,
				name: n ? displayName(n, 'en', p.to.identity ? tag(p.to.identity.kind) : null) : null,
				short: p.to.address ? short4(p.to.address) : '',
				you: p.to_signer,
				unconfirmed: unconfirmedOf((p as { confirmed?: RunConfirmation | null }).confirmed, intl, w)
			};
		})
	};
}

/** A symbol with no letter or digit in it ("☵"): it names nothing a reader can say. */
const unreadable = (symbol: string) => !/[\p{L}\p{N}]/u.test(symbol);

/** An address's name on its contract card (a contract's, a delegate's or an account's), if any. */
function cardNameOf(report: Report | null, address: string | null | undefined): string | null {
	if (!report || !address) return null;
	const key = address.toLowerCase();
	type Named = { address: string; name?: { name?: string } | null };
	const cards = [
		...(report.contracts ?? []).flatMap((c) => [c.card, c.delegate_card]),
		...(report.accounts ?? [])
	].filter((c): c is NonNullable<typeof c> => !!c) as unknown as Named[];
	const n = cards.find((c) => c.address.toLowerCase() === key)?.name?.name;
	return n && !unreadable(n) ? n : null;
}

/** What an order gives (`Gives`, `Count.Items`), the largest groups first. */
export function givesOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords,
	report: Report | null = null
): GivesThing | null {
	const g = slotsOf(a).find((s) => s.kind === 'Gives') as SlotOf<'Gives'> | undefined;
	if (!g?.items.length) return null;
	return {
		kind: 'gives',
		items: countOf(a, 'Items') ?? null,
		groups: givesInOrder(g.items).map((i) => ({
			symbol: symbolOf(i.asset, native),
			aside: unreadable(symbolOf(i.asset, native))
				? (cardNameOf(report, i.asset.address) ??
					(i.asset.address ? short4(i.asset.address) : null))
				: null,
			address: i.asset.address ?? null,
			native: !!i.asset.native,
			count: i.count,
			amount: i.amount ? amountOf(i.amount, intl, w) : null,
			claim: i.asset.symbol_is_claim === true,
			unconfirmed: unconfirmedOf((i as { confirmed?: RunConfirmation | null }).confirmed, intl, w)
		}))
	};
}

/**
 * A member the run did not confirm as stated (core round 19): not seen in the run, or seen with
 * another amount; nothing when as stated, or when there was no run (the 模拟 row says so).
 */
function unconfirmedOf(c: RunConfirmation | null | undefined, intl: string, w: CardWords) {
	if (!c) return null;
	if (c.kind === 'NotObserved') return w.notObserved;
	if (c.kind === 'Differently') return w.observed(amountOf(c.observed, intl, w));
	return null;
}

/** A run's control changes (`ControlWrite`): whose (as `Account.Owner` names it), which, from, to. */
export function writesOf(a: Answer | null, code: string, w: CardWords): WriteThing[] {
	const owner = ownerOf(a);
	const bw = wordsOf(code);
	return slotsOf(a)
		.filter((s): s is SlotOf<'ControlWrite'> => s.kind === 'ControlWrite')
		.map(({ write: x }) => {
			const same = !!owner?.address && owner.address.toLowerCase() === x.account.toLowerCase();
			const slot = x.slot ? (tag(x.slot) as keyof typeof bw.controlSlot) : null;
			const event = x.event ? (tag(x.event) as ControlEventName) : null;
			const noun = slot
				? (bw.controlSlot[slot] ?? slot)
				: event
					? (bw.controlEvent[event] ?? event)
					: bw.controlAny;
			const byEvent = !slot && !!event;
			const shape = (event && CONTROL_EVENT_SHAPE[event]) || 'change';
			// The line's own account, where a value is it: "Safe" (or "你") before its address.
			const valueOf = (v: string): WritePart =>
				/^0x[0-9a-fA-F]{40}$/.test(v)
					? {
							address: v,
							label:
								owner?.address && owner.address.toLowerCase() === v.toLowerCase()
									? owner.is_signer
										? w.you
										: tag(owner.kind) === 'Safe'
											? 'Safe'
											: null
									: null
						}
					: { text: v };
			const before = x.before || null;
			const after = x.after || null;
			return {
				kind: 'write',
				what: `${byEvent ? w.byEvent : ''}${w.whose(
					{
						safe: same && tag(owner?.kind) === 'Safe',
						you: same && !!owner?.is_signer,
						short: short4(x.account)
					},
					noun
				)}`,
				parts: w
					.change(shape, !!before, !!after)
					.map((p) => (p === 'A' ? valueOf(before!) : p === 'B' ? valueOf(after!) : { text: p }))
			};
		});
}

/**
 * The run's changes to the signer, typed (`Overview.changes`, round 19): each asset with its
 * signed amount (an NFT by its id); all of them, as the 模拟 row's things.
 */
export function changesOf(report: Report, native: string, intl: string): AssetThing[] {
	const all = ((report as { overview?: { changes?: BalanceChange[] } | null }).overview?.changes ??
		[]) as BalanceChange[];
	return all
		.filter((c) => c.is_signer)
		.map((c) => ({
			kind: 'asset',
			sign: tag(c.sign) === 'Out' ? '−' : '+',
			amount: c.amount ? amountShown(c.amount, intl) : null,
			symbol: `${symbolOf(c.asset, native)}${c.token_id != null ? ` #${c.token_id}` : ''}`,
			address: c.asset.address ?? null,
			native: !!c.asset.native,
			claim: c.asset.symbol_is_claim === true
		}));
}

/**
 * 模拟: the run's changes as the `now` line types them (`Balance`, one per change; the asset by
 * address, its symbol the token's own claim unless listed), and each token whose balance could
 * not be read (`BalanceUnread`) said so — never "no change".
 */
export function balancesOf(a: Answer | null, native: string, intl: string, w: CardWords): Thing[] {
	const out: Thing[] = [];
	for (const s of slotsOf(a)) {
		if (s.kind === 'Balance') {
			const c = s.change;
			out.push({
				kind: 'asset',
				sign: tag(c.sign) === 'Out' ? '−' : '+',
				amount: c.amount ? amountShown(c.amount, intl) : null,
				symbol: `${symbolOf(c.asset, native)}${c.token_id != null ? ` #${c.token_id}` : ''}`,
				address: c.asset.address ?? null,
				native: !!c.asset.native,
				claim: c.asset.symbol_is_claim === true
			});
		} else if (s.kind === 'BalanceUnread')
			out.push({
				kind: 'text',
				text: w.balanceUnread(/^0x[0-9a-fA-F]{40}$/.test(s.token) ? short4(s.token) : s.token)
			});
	}
	return out;
}

/** The slots a row's things show, by key ("Payments", "Amount.Total"): their captions are not said again. */
export function shownKeys(list: readonly Thing[] | null): string[] {
	const keys = new Set<string>();
	const add = (...k: string[]) => k.forEach((x) => keys.add(x));
	for (const x of list ?? []) {
		if (x.kind === 'payments')
			add('Payments', 'Asset.Give', 'Amount.Give', 'Amount.Total', 'Count.Members');
		if (x.kind === 'gives')
			add('Gives', 'Count.Items', 'Count.Collections', 'Asset.Give', 'Amount.Give');
		if (x.kind === 'write') add('ControlWrite', 'Account.Owner');
		if (x.kind === 'allowances')
			add('Allowances', 'Asset.Permitted', 'Amount.Permitted', 'Count.Members');
		if (x.kind === 'said')
			add(
				...(x.id === 'no-code'
					? ['condition:NoCodeAtThisBlock', 'NoCode']
					: x.id === 'compared'
						? ['Compared']
						: ['condition:DelegationStays'])
			);
		if (x.kind === 'fields')
			add('Described', 'Fields', 'Undisplayed', 'Text.Function', 'Args', 'Count.Args');
	}
	return [...keys];
}

/**
 * A counterparty's age as a bound: the overview's `NewUnlistedCounterparty` point for that
 * address, its creation not found (`Count.FirstSeenBlocks`, no `Count.AgeDays`).
 */
export function firstSeenOf(
	points: readonly (Answer['point'] | undefined)[],
	address: string | null,
	intl: string
): string | null {
	if (!address) return null;
	for (const p of points) {
		if (!p || p.id !== 'NewUnlistedCounterparty') continue;
		const slots = p.slots as BriefSlot[];
		const who = slots.find((s) => s.kind === 'Party' && tag(s.role) === 'Subject') as
			SlotOf<'Party'> | undefined;
		if (who?.party.address?.toLowerCase() !== address.toLowerCase()) continue;
		if (slots.some((s) => s.kind === 'Count' && tag(s.role) === 'AgeDays')) continue;
		const n = slots.find((s) => s.kind === 'Count' && tag(s.role) === 'FirstSeenBlocks') as
			SlotOf<'Count'> | undefined;
		if (n) return readable(String(n.count), intl).full;
	}
	return null;
}

/**
 * 内容 of a batch of allowances (`Allowances`, core round 20): each member on its own line, its
 * token with its own amount and its own expiry (the signature's deadline is the row's caption).
 */
export function allowancesOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords
): AllowancesThing | null {
	const slot = slotsOf(a).find((s) => s.kind === 'Allowances') as SlotOf<'Allowances'> | undefined;
	if (!slot?.members.length) return null;
	return {
		kind: 'allowances',
		members: slot.members.map((m) => ({
			asset: {
				kind: 'asset',
				sign: '',
				amount: m.amount ? amountOf(m.amount, intl, w) : null,
				symbol: symbolOf(m.asset, native),
				address: m.asset.address ?? null,
				native: !!m.asset.native,
				claim: m.asset.symbol_is_claim === true
			},
			expired: !!m.expired_at,
			expiry: m.expired_at
				? w.expired(timeOf(m.expired_at, intl))
				: m.until?.never
					? w.neverExpires
					: m.until
						? w.until(timeOf(m.until.text, intl))
						: null
		}))
	};
}

/** A typed condition of the line, by its kind. */
const conditionOf = (a: Answer | null, kind: string) =>
	(a?.conditions ?? []).find((c) => tag(c) === kind) as Record<string, unknown> | undefined;

/** 模拟 of a reverting EIP-7702 transaction: the delegation still takes effect (`DelegationStays`). */
export function delegationStaysOf(a: Answer | null, w: CardWords): SaidThing | null {
	const c = conditionOf(a, 'DelegationStays');
	if (!c) return null;
	const d = typeof c.delegate === 'string' ? c.delegate : null;
	return {
		kind: 'said',
		id: 'delegation-stays',
		parts: d
			? [
					{ text: w.delegationStays[0] },
					{ address: d, label: null },
					{ text: w.delegationStays[1] }
				]
			: // No delegate address given: the whole sentence, never its first half.
				[{ text: w.delegationStays[2] }]
	};
}

/** 以后 of a grant to (or through) an address with no code on that chain (`NoCodeAtThisBlock`). */
export function laterNoCodeOf(a: Answer | null, w: CardWords): SaidThing | null {
	if (!conditionOf(a, 'NoCodeAtThisBlock')) return null;
	// The address it names (`NoCode`, core round 21), else the general words.
	const at = slotsOf(a).find((s) => s.kind === 'NoCode') as SlotOf<'NoCode'> | undefined;
	return {
		kind: 'said',
		id: 'no-code',
		parts: at
			? [{ address: at.address, label: null }, { text: w.laterNoCodeAt }]
			: [{ text: w.laterNoCode }]
	};
}

/** 模拟 of a failing run: what it gave beside the least the request asks (`Compared`). */
export function comparedOf(
	a: Answer | null,
	f: { code: string; intl: string; native: string }
): SaidThing | null {
	const c = slotsOf(a).find((s) => s.kind === 'Compared') as SlotOf<'Compared'> | undefined;
	return c
		? {
				kind: 'said',
				id: 'compared',
				parts: [{ text: comparedText(c.compared, { ...f, checking: false }) }]
			}
		: null;
}

/** A descriptor-driven call (`Described`): its words, whose, and whether attested. */
export function describedOf(a: Answer | null, native = 'ETH', intl = 'en', w?: CardWords) {
	const d = slotsOf(a).find((s) => s.kind === 'Described') as SlotOf<'Described'> | undefined;
	if (!d) return null;
	const c = d.call;
	// The publisher's words as written; each value in this interface's own formatting.
	const value = (v: Parameters<Parameters<typeof interpolatedTitle>[1]>[0]): string => {
		switch (v.kind) {
			case 'Amount':
				return w
					? `${amountOf(v.amount, intl, w)} ${symbolOf(v.asset, native)}`
					: `${v.amount.text} ${symbolOf(v.asset, native)}`;
			case 'AmountUnresolved':
				return v.raw;
			case 'Address':
				return short4(v.address);
			case 'Rendered':
				return v.text;
			default:
				return unhandled(v, '');
		}
	};
	return {
		title: interpolatedTitle(c, value),
		owner: c.provenance.owner ?? c.intent.author.owner ?? null,
		attested: c.provenance.attested,
		/** The descriptor is the implementation's (a proxy's), not the called address's own. */
		viaImplementation:
			(c.provenance as { via_implementation?: unknown }).via_implementation === true,
		functionName: c.function_name
	};
}

/** 内容 of a descriptor-driven call: the function and the fields, typed. */
export function fieldsOf(
	a: Answer | null,
	native: string,
	intl: string,
	w: CardWords
): FieldsThing | null {
	const fs = slotsOf(a).find((s) => s.kind === 'Fields') as SlotOf<'Fields'> | undefined;
	const d = describedOf(a, native, intl, w);
	if (!fs && !d) return null;
	return {
		kind: 'fields',
		fn: d?.functionName ?? null,
		rows: (fs?.fields ?? []).map((x) => {
			const v = x.value;
			const value: FieldRow['value'] =
				v.kind === 'Amount'
					? {
							kind: 'asset',
							asset: {
								kind: 'asset',
								sign: '',
								amount: amountOf(v.amount, intl, w),
								symbol: symbolOf(v.asset, native),
								address: v.asset.address ?? null,
								native: !!v.asset.native,
								claim: v.asset.symbol_is_claim === true
							}
						}
					: v.kind === 'AmountUnresolved'
						? { kind: 'raw', raw: v.raw, symbol: v.asset ? symbolOf(v.asset, native) : null }
						: v.kind === 'Address'
							? { kind: 'address', address: v.address, you: tag(v.note) === 'TheSender' }
							: v.kind === 'Rendered'
								? { kind: 'text', text: v.text }
								: unhandled(v, { kind: 'text', text: '' });
			return { label: x.label, value, warning: x.warning ? w.fieldWarning(x.warning) : null };
		})
	};
}

/**
 * A rendering's sentence (`DisplayView`) in parts, from its template (`interpolated_template`,
 * core round 23: "Stake {@.value}"): the publisher's words as written (`said: false`) and each
 * value from its row's typed value in this interface's formatting (`said: true`). Null when the
 * template is absent or names a path no row carries (the core's joined sentence is shown then).
 */
export function displayIntentParts(
	display: {
		interpolated_template?: string | null;
		rows: readonly { path?: string | null; value: string; typed?: unknown }[];
	},
	intl: string
): { text: string; value: boolean }[] | null {
	const t = display.interpolated_template;
	if (!t) return null;
	const out: { text: string; value: boolean }[] = [];
	const re = /\{([^{}]+)\}/g;
	let last = 0;
	for (let m = re.exec(t); m; m = re.exec(t)) {
		if (m.index > last) out.push({ text: t.slice(last, m.index), value: false });
		const row = display.rows.find((r) => r.path === m![1]);
		if (!row) return null;
		const v = row.typed as
			| { kind: 'Amount'; decimal: string; symbol: string }
			| { kind: 'AmountUnresolved'; raw: string }
			| { kind: 'Address'; address: string }
			| null
			| undefined;
		const text =
			v?.kind === 'Amount'
				? `${readable(v.decimal, intl).full} ${v.symbol}`
				: v?.kind === 'Address'
					? short4(v.address)
					: row.value;
		out.push({ text, value: true });
		last = m.index + m[0].length;
	}
	if (last < t.length) out.push({ text: t.slice(last), value: false });
	return out;
}

/**
 * Third-party text the core cleaned or cut where it entered (`TextCleaning`, core round 23): said
 * briefly next to the text, in the locale.
 */
export function cleaningText(
	c: { removed: readonly string[]; cut_from?: number | null } | null | undefined,
	code: LangKey,
	intl: string
): string | null {
	if (!c || (!c.removed.length && c.cut_from == null)) return null;
	const w = cardWordsOf(code).cleaning;
	const parts = [
		c.removed.length ? say(code, w.removed, { chars: c.removed.join(w.charSep) }) : null,
		c.cut_from != null ? say(code, w.cut, { n: readable(String(c.cut_from), intl).full }) : null
	].filter(Boolean);
	return parts.join(w.sep);
}

/** The decoded arguments the descriptor does not show (`Undisplayed`), by name. */
export function undisplayedOf(a: Answer | null): string[] {
	const u = slotsOf(a).find((s) => s.kind === 'Undisplayed') as SlotOf<'Undisplayed'> | undefined;
	return (u?.args ?? []).map((x) => x.arg.name || x.arg.ty);
}

export type RowKey = 'what' | 'party' | 'delegate' | 'now' | 'later' | 'call';

/** One row of the card: its label, the answer it shows, its things (null: the sentence), its captions. */
export interface CardRow {
	key: RowKey;
	/** A batch's call row: which call, from 1. */
	n?: number;
	label: string;
	answer: Answer;
	things: Thing[] | null;
	/** Said on the row after its things (or its sentence): from a typed condition of the line. */
	extra: Thing[];
	/** The captions, less what the row's things already show (by slot key, never by text). */
	notes: string[];
}

export interface Card {
	/** The action word; one short sentence when no word carries it. */
	title: string;
	/**
	 * The title is a descriptor's own words (`DescribedCall`, core round 21), shown untranslated and
	 * attributed: whose they are and whether attested (a caption in this interface's words), and
	 * the grade of the line they come from.
	 */
	attribution: {
		caption: string;
		grade: Answer['grade'];
		layer: Answer['layer'];
		sources: string[];
	} | null;
	/**
	 * The account that acts (`senderOf`), one quiet line in the head; null when a row already is
	 * that account (not shown twice).
	 */
	sender: CardSender | null;
	/** What the core says to read first, under the title (a block-list hit, where proceeds go…). */
	points: NonNullable<Answer['pointSaid']>[];
	rows: CardRow[];
	/**
	 * The lead line (D2, round u23): the request's one-sentence brief (`what`, the line the 内容 row
	 * holds things of), above the rows, graded as that line, with its captions. The 内容 row is left
	 * out when the lead says all it would show (its sentence, or one permitted asset in full).
	 */
	lead: { answer: Answer; notes: string[] } | null;
	/** 以后 of several tokens: all of them (the sentence names three), opened in place. */
	laterTokens: AssetThing[];
	/** Still reading what the call does: 内容 says so, the title is neutral. */
	identifying: boolean;
	/**
	 * The signer's own account runs a delegate's code (EIP-7702): one quiet line attached to "你",
	 * with the fact's grade and the step it opens.
	 */
	signerDelegate: { address: string; name: string | null; grade: Answer['grade'] } | null;
	/**
	 * A transaction whose run reverts: what sending it anyway means (it fails and still costs the
	 * fee), a fact of how transactions work; never for an off-chain signature or a user operation.
	 */
	failNote: string | null;
	/** The counterparty is a precompile (typed `StatementDetail::Precompile`): one quiet line. */
	precompile: string | null;
	/**
	 * What a wallet's confirmation screen shows of this request (D8, round u23): the counterparty
	 * in its role, each amount and its token's contract, in full; step ⑤ leads with them.
	 */
	wallet: { label: string; value: string; address: string | null }[];
}

export interface CardFormat {
	code: LangKey;
	intl: string;
	native: string;
	/** Checks still run. */
	checking: boolean;
	/** The request's kind in words (the title while still identifying). */
	kindName: string;
	/** The time the page is read (ms since 1970): a signature's deadline before it is said to have passed. */
	now?: number;
	/** The title when nothing names the action. */
	notReduced: string;
	/** Whom the words address (`perspectiveOf(report)`): the signer, or a reader of a mined one. */
	perspective?: Perspective;
	/** No network is known yet (calldata alone): a raw amount's token is not known. */
	noNetwork?: boolean;
	/**
	 * One call of a batch, as its row: titled as the finished row is ("调用"), never by the
	 * request's kind ("一批调用" is the batch's, not the call's), even while still identifying.
	 */
	inBatch?: boolean;
}

/** `what` lines with no sentence of their own to lead with: the title and the rows say them. */
const LEADLESS: ReadonlySet<string> = new Set([
	'CallFunction',
	'CallUnknown',
	'Unclear',
	'DescribedCall',
	'Batch'
]);
/** One permitted asset the lead says in full (all of it, unlimited, or revoked): its chip adds nothing. */
const LEAD_SAYS_ALL: ReadonlySet<string> = new Set(['AllowUnlimited', 'AllowAll', 'Revoke']);

/**
 * Contract 7's card, from the core's overview: the title, the point line, and the rows 内容 /
 * 对方 / (委托) / 模拟 / 以后, each with its things and its captions. Every decision is by slot
 * key or condition kind (typed), never by matching rendered text.
 */
export function cardOf(report: Report, ov: Overview, f: CardFormat): Card {
	const w = cardWordsOf(f.code, f.perspective ?? perspectiveOf(report));
	const { native, intl } = f;
	const what = ov.what;
	const assets = assetsOf(what, native, intl, w);
	const firstParty = partyOf(what, report, f.code);
	const party = firstParty
		? {
				...firstParty,
				firstSeen: firstSeenOf(
					[ov.what.point, ov.now?.point, ov.later?.point],
					firstParty.address,
					intl
				)
			}
		: null;
	const d = partyOf(what, report, f.code, ['Delegate']);
	const delegate = d && d.address !== party?.address ? d : null;
	const fn = functionOf(what);
	const args = argsOf(what, intl, w, report);
	const pays = paymentsOf(what, native, intl, w);
	const gives = givesOf(what, native, intl, w, report);
	const allowances = allowancesOf(what, native, intl, w);
	// A call one registry descriptor renders: its function and fields; the arguments it does not
	// show, as one quiet line that opens step ①'s table.
	const described = describedOf(what, native, intl, w);
	const fields = described ? fieldsOf(what, native, intl, w) : null;
	const hidden = described ? undisplayedOf(what) : [];
	const gets = assets.filter((x) => x.sign === '+').map((x) => ({ ...x, sign: '' as const }));
	const identifying = f.checking && (what.id === 'CallUnknown' || what.id === 'Unclear');
	const argCount = args.length
		? 0
		: Number(
				((what.slots ?? []) as { kind?: string; role?: unknown; count?: number }[]).find(
					(x) => x.kind === 'Count' && tag(x.role) === 'Args'
				)?.count ?? 0
			);
	const content: Thing[] | null = fields
		? [
				fields,
				...(hidden.length
					? [{ kind: 'link' as const, text: wordsOf(f.code).undisplayed(hidden) }]
					: [])
			]
		: pays
			? [pays]
			: gives
				? [
						gives,
						...(gets.length ? [{ kind: 'labelled' as const, label: w.gets, assets: gets }] : [])
					]
				: allowances
					? [allowances]
					: assets.length
						? assets
						: args.length
							? args
							: argCount
								? [{ kind: 'link', text: w.argCount(argCount) }]
								: fn
									? [{ kind: 'text', text: fn, lang: 'en' }]
									: identifying
										? [{ kind: 'text', text: w.identifying }]
										: what.id === 'CallUnknown'
											? [{ kind: 'text', text: w.unknownCall }]
											: null;
	// The lead line (D2): the request's one sentence, above the rows, for every kind that has one
	// (a call read only by its function, a descriptor's words or a batch are titled, not said).
	const batchHere = what.id === 'Batch' && ov.calls.length > 0;
	const lead = !f.inBatch && !batchHere && !identifying && !LEADLESS.has(what.id) && !!what.text;
	// Its own-claim marks first: a row whose symbol is a token's own claim is kept for its mark.
	content?.forEach((x) => claimsOf(report, x));
	const dropContent =
		lead &&
		(content === null ||
			(content.length === 1 &&
				content[0].kind === 'asset' &&
				!content[0].claim &&
				LEAD_SAYS_ALL.has(what.id)));
	const now = ov.now;
	const writes = now ? writesOf(now, f.code, w) : [];
	// 模拟: the assets the run moves, when the core types every change it lists.
	const moved = (() => {
		if (!now) return [];
		const n = (now.slots as { kind?: string; role?: unknown }[]).filter(
			(x) => x.kind === 'Text' && tag(x.role) === 'Change'
		).length;
		const list = assetsOf(now, native, intl, w).filter((x) => x.sign);
		return list.length >= n ? list : [];
	})();
	const typed = now ? balancesOf(now, native, intl, w) : [];
	const changes = typed.length ? typed : changesOf(report, native, intl);
	// A run that fails with the contract's own reason (`Error(string)`): its words, verbatim.
	const reason = (() => {
		if (now?.id !== 'Reverts') return null;
		const r = (now.slots as { kind?: string; revert?: unknown; text?: string }[]).find(
			(x) => x.kind === 'Revert'
		);
		return r && tag(r.revert) === 'ErrorString' && r.text ? r.text : null;
	})();
	// A refused run the core does not grade (`When::NotDetermined`): said as not determined.
	const undetermined = now?.id === 'Refused' && now.grade == null;
	// How the run ended (u23 F9, F10): executed and reverted, refused before running (a node would
	// not accept it: no fee), or never executed at all (no outcome: "Fails" would assert a run).
	const revertSlot = (now?.slots as Slot[] | undefined)?.find((x) => x.kind === 'Revert') as
		{ revert?: unknown } | undefined;
	const simOutcome = (report.simulation as { outcome?: { kind?: string } | null } | null)?.outcome;
	const refusedBeforeRun =
		now?.id === 'Reverts' &&
		(tag(revertSlot?.revert) === 'Validation' || simOutcome?.kind === 'Refused');
	const notExecuted = now?.id === 'Reverts' && !revertSlot && !simOutcome;
	const nowThings: Thing[] | null = undetermined
		? [{ kind: 'text', text: w.refusedUndetermined }]
		: notExecuted
			? [{ kind: 'text', text: w.notExecuted }]
			: ov.nowRestatesWhat
				? [{ kind: 'text', text: dropContent ? w.agreesLead : w.agrees }]
				: reason
					? [
							{ kind: 'text', text: w.failsReason },
							// The contract's words, in the page's quotation marks.
							{ kind: 'text', text: quotedIn(rowOfKey(f.code), reason), lang: 'en', mono: true }
						]
					: writes.length
						? writes
						: changes.length
							? changes
							: moved.length
								? moved
								: null;
	const stays = delegationStaysOf(now, w);
	const noCode = laterNoCodeOf(ov.later, w);
	/** A row's captions, less what another row (or its own things) already shows. */
	const notesOf = (a: Answer, list: Thing[] | null, extra: Thing[]) =>
		a.notesWithout([
			...shownKeys([...(list ?? []), ...extra]),
			// The 对方 row is the counterparty itself ("经由 X" / "through X" is not said again).
			...((a === what || a === now) && party?.role ? [`Party.${party.role}`] : []),
			// An off-chain signature's run answer carries the grant 内容 shows: not said again.
			...(a === now && a.id === 'OffChainSignature' ? ['Asset.Permitted', 'Amount.Permitted'] : []),
			// The chips (or the count's link) are the arguments; their count is step ①'s.
			...(a === what && (args.length || argCount) ? ['Args', 'Count.Args'] : []),
			// A swap's minimum: its unit caveat is step ①'s (by the condition's kind).
			...(a === what ? ['condition:IfUnitIsReceivedToken'] : []),
			...(a === what && delegate ? ['Party.Delegate'] : []),
			...(a.id === 'RunGrants' || a.id === 'RunRevokes' ? ['Text.Title'] : []),
			// An authorization's nonce state is said once, on 内容 (by slot, not by text).
			...(a === ov.later && slotsOf(what).some((x) => x.kind === 'AuthorizationNonce')
				? ['AuthorizationNonce']
				: []),
			...(a === now && reason ? ['Revert'] : []),
			// The run's moved assets shown as things: their changes are not said again.
			...(a === now && (moved.length || changes.length)
				? [
						'Text.Change',
						'Balance',
						'BalanceUnread',
						'Count.Changes',
						'Asset.Give',
						'Asset.Get',
						'Amount.Give',
						'Amount.Get'
					]
				: [])
		]);
	// A batch of calls (EIP-5792): one row per call, in order, each as its own card would say it
	// (its title, its content, its counterparty); no 内容 row of its own.
	const batch = what.id === 'Batch' && ov.calls.length > 0;
	const rows: CardRow[] = batch
		? ov.calls.map((a, i) => {
				const sub = cardOf(
					report,
					{ ...ov, what: a, now: null, later: null, calls: [] },
					{ ...f, inBatch: true }
				);
				const own = (k: RowKey) => sub.rows.find((r) => r.key === k);
				// Its party with its role in words ("被授权方 Sub3Checkout"): no row label says it here.
				const parties = (own('party')?.things ?? []).map((x) =>
					x.kind === 'party' ? { ...x, roleWord: roleWordOf(x, w) ?? undefined } : x
				);
				const content = own('what')?.things ?? [];
				// What is called comes before what it is called with: a call's contract right after
				// its function, before the arguments; anything else (an amount) first, then the party.
				const called = content.some((x) => x.kind === 'arg' || x.kind === 'link');
				const things: Thing[] = [
					{ kind: 'text', text: sub.title },
					...(called ? [...parties, ...content] : [...content, ...parties])
				];
				return {
					key: 'call' as const,
					n: i + 1,
					label: w.callN(i + 1),
					answer: a,
					things,
					extra: [],
					notes: own('what')?.notes ?? []
				};
			})
		: [
				{
					key: 'what',
					label: w.labels.content,
					answer: what,
					things: content,
					extra: [],
					notes: []
				}
			];
	// The 内容 row's captions go under the lead when there is one (said once, with the sentence).
	const leadNotes =
		!batch && lead ? [...notesOf(what, content, []), ...leadFactsOf(report, what, f, w)] : [];
	if (!batch && !lead) rows[0].notes = notesOf(what, content, []);
	if (dropContent) rows.splice(0, 1);
	if (party && !batch)
		rows.push({
			key: 'party',
			// The row says the party's role ("被授权方", "合约"), the plain "对方" only when none fits.
			label: roleWordOf(party, w) ?? w.labels.party,
			answer: what,
			things: [party],
			extra: [],
			notes: []
		});
	if (delegate)
		rows.push({
			key: 'delegate',
			label: w.delegate,
			answer: what,
			things: [delegate],
			extra: [],
			notes: []
		});
	if (now) {
		// A failing run's least-return comparison, graded as the run (simulation).
		const compared = comparedOf(now, f);
		const lost =
			(f.perspective ?? perspectiveOf(report)) === 'observer' ? otherLossOf(report, f, w) : null;
		const extra = [
			...(stays ? [stays] : []),
			...(compared ? [compared] : []),
			...(lost ? [lost] : [])
		];
		rows.push({
			key: 'now',
			label: w.labels.sim,
			answer: now,
			things: nowThings,
			extra,
			notes: ov.nowRestatesWhat ? [] : notesOf(now, nowThings, extra)
		});
	}
	if (ov.later) {
		// Allowances granted together: the members still usable, each with its own amount and expiry;
		// the same ones as 内容 lists are referred to there ("上面这 N 种代币"), not listed again.
		const same = sameAllowances(what, ov.later) > 0;
		const members = same ? null : allowancesOf(ov.later, native, intl, w);
		const extra = [...(members ? [members] : []), ...(noCode ? [noCode] : [])];
		// A delegate: what a delegate may do there, as the core's statement scopes it (D2).
		const scope = ov.later.id === 'MayActAsDelegate' ? delegateScopeOf(report, ov.later, f) : null;
		rows.push({
			key: 'later',
			label: w.labels.later,
			answer: ov.later,
			things: null,
			extra,
			notes: [...(scope ? [scope] : []), ...notesOf(ov.later, null, extra)]
		});
	}
	// "Contract call" only once the target is known to have code (`is_contract`): before any code
	// is read (no chain), it is a call to an address.
	const target = (what.slots as Slot[]).find((x) => x.kind === 'Party' && tag(x.role) === 'Target')
		?.party as { is_contract?: boolean | null } | undefined;
	const plainCall =
		(what.id === 'CallUnknown' || what.id === 'CallFunction') && target?.is_contract !== true;
	// A user operation Elume cannot read is a call to its own smart account (core round 21c).
	const userOp =
		report.kind === 'ERC-4337 user operation' &&
		(what.id === 'CallUnknown' || what.id === 'CallFunction');
	const title = batch
		? w.batchTitle(ov.calls.length)
		: identifying && !f.inBatch
			? f.kindName
			: userOp
				? w.callAccount(functionName(fn))
				: described
					? described.title
					: what.id === 'CallFunction' && functionName(fn)
						? w.call(functionName(fn)!)
						: plainCall
							? w.callPlain
							: (titleOf(what.id, ownerOf(what), w) ?? (what.text || f.notReduced));
	// The own-claim mark, by one rule (`ownClaim`): from the source of the symbol shown, never for an
	// address a consulted list names anywhere in the report.
	const marked = (list: Thing[] | null) => list?.forEach((x) => claimsOf(report, x));
	for (const r of rows) {
		marked(r.things);
		marked(r.extra);
		// Before a network is chosen, a raw amount of an unknown token is not an amount yet.
		if (f.noNetwork)
			for (const x of r.things ?? [])
				if (x.kind === 'asset' && x.raw && !x.native) {
					x.amount = w.amountPending;
					x.sign = '';
				}
	}
	// The account that acts, once: not when a row's party already is that account.
	const sender = senderOf(report);
	const inRow =
		!!sender.address &&
		rows.some((r) =>
			[...(r.things ?? []), ...r.extra].some(
				(x) => x.kind === 'party' && x.address?.toLowerCase() === sender.address!.toLowerCase()
			)
		);
	return {
		title,
		sender: inRow ? null : sender,
		attribution: described
			? {
					caption: wordsOf(f.code).describedBy(
						described.owner,
						described.attested,
						described.viaImplementation
					),
					grade: what.grade,
					layer: what.layer,
					sources: what.sources
				}
			: null,
		lead: lead ? { answer: what, notes: leadNotes } : null,
		wallet: batch
			? []
			: [
					...(party?.address
						? [
								{
									label: roleWordOf(party, w) ?? w.labels.party,
									value: party.address,
									address: party.address
								}
							]
						: []),
					...assets.flatMap((x) => [
						{
							label: w.walletAmount,
							value: [x.sign, x.amount, x.symbol]
								.filter(Boolean)
								.join(' ')
								.replace(/^([−+]) /, '$1'),
							address: null
						},
						...(x.address && !x.native
							? [{ label: w.walletToken, value: x.address, address: x.address }]
							: [])
					])
				],
		points: [ov.what, ov.now, ov.later].flatMap((a) =>
			a?.pointSaid ? [implementationSaid(a, ov.now, w) ?? a.pointSaid] : []
		),
		rows,
		// Several tokens the sentence names three of, unless a batch's members are listed (or above).
		laterTokens:
			ov.later && !slotsOf(ov.later).some((s) => s.kind === 'Allowances')
				? assetsOf(ov.later, native, intl, w)
				: [],
		identifying,
		// The point already says it when value is sent there (`ValueToPrecompile`): not twice.
		precompile: [ov.what, ov.now, ov.later].some((x) => x?.point?.id === 'ValueToPrecompile')
			? null
			: precompileOf(report, party?.address ?? null, w),
		// The fee line only for a run that executed and reverted; a transaction a node refuses before
		// running cannot be sent and costs nothing (u23 F10); a run that never executed says neither.
		failNote:
			now?.id === 'Reverts' && !report.signature && report.kind !== 'ERC-4337 user operation'
				? refusedBeforeRun
					? w.cannotSend
					: notExecuted
						? null
						: w.failFee
				: null,
		signerDelegate: (() => {
			const own = signerDelegationOf(report);
			// 内容 already names it as the delegate it replaces (`Party.PreviousDelegate`): not twice.
			const replaced = (what.slots as Slot[]).some(
				(x) =>
					x.kind === 'Party' &&
					tag(x.role) === 'PreviousDelegate' &&
					x.party?.address?.toLowerCase() === own?.delegate.toLowerCase()
			);
			return own && !replaced
				? { address: own.delegate, name: cardNameOf(report, own.delegate), grade: own.grade }
				: null;
		})()
	};
}

/**
 * A sent transaction (observer) in which another account gives up assets the sender does not
 * receive (u23 F8: a drain, an order filled against its owner): the account that loses the most
 * kinds of assets, and what it loses, from the run's own changes (`overview.changes`). The core
 * is adding the statement; until it does, the card says it from the typed changes.
 */
export function otherLossOf(report: Report, f: CardFormat, w: CardWords): LabelledThing | null {
	const all = ((report as { overview?: { changes?: BalanceChange[] } | null }).overview?.changes ??
		[]) as BalanceChange[];
	const key = (c: BalanceChange) =>
		(c.asset.address ?? (c.asset.native ? 'native' : '')).toLowerCase();
	const senderGets = new Set(all.filter((c) => c.is_signer && tag(c.sign) === 'In').map(key));
	const out = new Map<string, BalanceChange[]>();
	for (const c of all)
		if (!c.is_signer && tag(c.sign) === 'Out' && !senderGets.has(key(c)))
			out.set(c.account.toLowerCase(), [...(out.get(c.account.toLowerCase()) ?? []), c]);
	const [account, list] = [...out.entries()].sort((a, b) => b[1].length - a[1].length)[0] ?? [];
	if (!account || !list) return null;
	return {
		kind: 'labelled',
		label: w.otherLoses(short4(list[0].account)),
		assets: list.map((c) => ({
			kind: 'asset',
			sign: '−',
			amount: c.amount ? amountShown(c.amount, f.intl) : null,
			symbol: `${symbolOf(c.asset, f.native)}${c.token_id != null ? ` #${c.token_id}` : ''}`,
			address: c.asset.address ?? null,
			native: !!c.asset.native,
			claim: c.asset.symbol_is_claim === true
		}))
	};
}

/**
 * What the lead must not hide (D2, round u23), from typed conditions and findings only: a
 * signature's usable-until time already past when the page is read; a sign-in that states no end,
 * and whose site name is only the message's claim.
 */
function leadFactsOf(report: Report, what: Answer, f: CardFormat, w: CardWords): string[] {
	const out: string[] = [];
	if (f.now !== undefined) {
		const passed = (
			what.conditions as { kind?: string; never?: boolean; text_utc_msg?: unknown }[]
		).some((c) => {
			if (c.kind !== 'UsableUntil' || c.never) return false;
			const t = (
				c.text_utc_msg as {
					slots?: { name?: string; value?: { kind?: string; unix?: string } }[];
				} | null
			)?.slots?.find((x) => x.value?.kind === 'Time')?.value?.unix;
			return !!t && Number(t) * 1000 < f.now!;
		});
		if (passed) out.push(w.deadlinePassed);
	}
	if (what.id === 'SignIn') {
		const r = report as {
			risks?: { typed?: { kind?: string } | null }[];
			inferences?: { msg?: { id?: unknown } | null }[];
		};
		if ((r.risks ?? []).some((x) => x.typed?.kind === 'SignInNoExpiry')) out.push(w.signInNoExpiry);
		if ((r.inferences ?? []).some((x) => tag(x.msg?.id) === 'SiweDomainIsClaim'))
			out.push(w.signInDomain);
	}
	return out;
}

/**
 * What a named delegate may do where it acts (D2, round u23): the scope the core's own statement
 * gives it (`GrantsDelegate`'s `scope`: Aave's credit delegation, Morpho's authorization, Comet's
 * permission, or "up to its code"), found by the delegate's address in the report's typed messages,
 * worded in this locale. Null when no statement scopes it.
 */
export function delegateScopeOf(report: Report, later: Answer, f: CardFormat): string | null {
	const who = (
		(later.slots as Slot[]).find((x) => x.kind === 'Party' && tag(x.role) === 'Controller')
			?.party as { address?: string | null } | undefined
	)?.address?.toLowerCase();
	if (!who) return null;
	type M = {
		id?: unknown;
		slots?: { name?: string; value?: { kind?: string; address?: string; msg?: M } }[];
	};
	let found: M | null = null;
	const visit = (m: M | null | undefined) => {
		if (!m || found) return;
		if (tag(m.id) === 'GrantsDelegate') {
			const of = (n: string) => m.slots?.find((x) => x.name === n)?.value;
			if (of('who')?.address?.toLowerCase() === who && of('scope')?.msg) found = of('scope')!.msg!;
		}
		for (const x of m.slots ?? []) if (x.value?.kind === 'Nested') visit(x.value.msg);
	};
	const r = report as { risks?: { msg?: M | null }[]; inferences?: { msg?: M | null }[] };
	for (const st of [...(r.risks ?? []), ...(r.inferences ?? [])]) visit(st.msg);
	const m = found ? msgOf({ msg: found }) : null;
	return m ? msgText(m, f.code, f.intl) : null;
}

/** The counterparty as a precompile, from the typed detail of a statement about it (round 22). */
function precompileOf(report: Report, address: string | null, w: CardWords): string | null {
	if (!address) return null;
	let found: { address: string; name: string } | null = null;
	JSON.stringify((report as { layers?: unknown }).layers ?? null, (_, v) => {
		const d = v as { kind?: string; address?: string; name?: string } | null;
		if (
			!found &&
			d?.kind === 'Precompile' &&
			typeof d.address === 'string' &&
			typeof d.name === 'string' &&
			d.address.toLowerCase() === address.toLowerCase()
		)
			found = { address: d.address, name: d.name };
		return typeof v === 'bigint' ? String(v) : v;
	});
	const f = found as { address: string; name: string } | null;
	return f ? w.precompile(short4(f.address), f.name) : null;
}

/** Applies `ownClaim` to every symbol a thing shows (assets, payments, gives, chips, fields). */
function claimsOf(report: Report, x: Thing): void {
	const asset = (a: AssetThing) => (a.claim = ownClaim(report, a.address, a.claim));
	switch (x.kind) {
		case 'asset':
			return void asset(x);
		case 'payments':
			if (x.total) asset(x.total);
			for (const p of x.items) p.claim = ownClaim(report, p.token, p.claim);
			return;
		case 'gives':
			for (const g of x.groups) g.claim = ownClaim(report, g.address, g.claim);
			return;
		case 'labelled':
			return x.assets.forEach(asset);
		case 'allowances':
			return x.members.forEach((m) => asset(m.asset));
		case 'arg':
			x.symbolClaim = ownClaim(report, x.claimToken ?? x.address, x.symbolClaim);
			return;
		case 'fields':
			for (const r of x.rows) if (r.value.kind === 'asset') asset(r.value.asset);
			return;
		default:
			return;
	}
}

/**
 * A point that hands an account's control to an address the run writes as its implementation (a
 * Safe switched by DELEGATECALL, bybit): said as the switch, so "控制权交给 B" and "A 的代码…运行"
 * read as two roles (the code this call runs, the implementation it installs). Typed: the point's
 * `HandControl` controller is the run's `ControlWrite.after` of an implementation slot.
 */
export function implementationSaid(
	a: Answer,
	now: Answer | null,
	w: CardWords
): NonNullable<Answer['pointSaid']> | null {
	const said = a.pointSaid;
	if (!said || a.point?.id !== 'HandControl' || !now) return null;
	const controller = (a.point.slots as Slot[]).find(
		(x) => x.kind === 'Party' && tag(x.role) === 'Controller'
	)?.party as { address?: string | null } | undefined;
	const write = (now.slots as BriefSlot[])
		.filter((x): x is SlotOf<'ControlWrite'> => x.kind === 'ControlWrite')
		.map((x) => x.write)
		.find(
			(x) =>
				(tag(x.slot) === 'SafeImplementation' || tag(x.slot) === 'Eip1967Implementation') &&
				!!x.after &&
				x.after.toLowerCase() === controller?.address?.toLowerCase()
		);
	if (!write?.after) return null;
	const safe = tag(write.slot) === 'SafeImplementation';
	const account = `${safe ? 'Safe ' : ''}${short4(write.account)}`;
	return { ...said, text: w.implementationPoint(account, short4(write.after)), verbatim: false };
}

/** A piece of a sentence or a change: words, or an address chip with what is glued to it. */
export type Glued =
	| { text: string; address: null }
	| { text: string; address: string; label: string | null; suffix: string };

/** A possessive ("’s") or a closing mark that belongs to the address before it. */
const GLUED = /^(’s|'s|[。，；：、！？）」』.,;:!?)])/u;
/**
 * The particles a locale writes right after a value (only the invariant ones: docs/locales.md
 * §4.5), glued into the chip as a closing mark is: never a gap, never a line that starts with one.
 * Longest first.
 */
const PARTICLES: Partial<Record<LangKey, RegExp>> = {
	ko: /^(에게서|에서는|에게는|에게|에서|에는|에도|까지|부터|에|의|도|만)(?=$|[\s\p{P}]|[가-힣])/u,
	ja: /^(からの|までの|への|との|では|には|から|まで|より|の|に|へ|が|を|は|で|と|も|や)/u
};
const HAN = /\p{Script=Han}/u;

/**
 * One rule for words around address chips, in one place: what belongs to an address (an English
 * possessive, a closing mark) is glued inside its chip — never "0x9622…7242 ’s", never a space
 * before "。" — and in Chinese a chip (or its label, "Safe") is spaced from the characters next
 * to it, as the rest of the interface writes Latin inside Chinese ("从 Safe 0x111C…").
 */
export function glue(
	pieces: readonly { text: string; address: string | null; label?: string | null }[],
	code: LangKey
): Glued[] {
	// The locale's house style spaces Latin inside Han text (zh-*): its registry row says so.
	const cjk = rowOfKey(code).cjkSpacing;
	const out: Glued[] = [];
	for (const p of pieces) {
		const prev = out[out.length - 1];
		if (p.address) {
			// Chinese right before a chip: one space between them.
			if (cjk && prev && prev.address === null && HAN.test(prev.text.slice(-1))) prev.text += ' ';
			out.push({ text: p.text, address: p.address, label: p.label ?? null, suffix: '' });
			continue;
		}
		let t = p.text;
		if (prev && prev.address !== null) {
			const m = GLUED.exec(t) ?? PARTICLES[code]?.exec(t);
			if (m) {
				prev.suffix += m[1];
				t = t.slice(m[1].length);
				// A closing mark after the particle ("…の）") stays with it.
				const c = GLUED.exec(t);
				if (c && !/^(’s|'s)/.test(c[1])) {
					prev.suffix += c[1];
					t = t.slice(c[1].length);
				}
			}
			// A chip right before Chinese: one space between them.
			if (cjk && !prev.suffix && HAN.test(t.charAt(0))) t = ` ${t}`;
		}
		if (t) out.push({ text: t, address: null });
	}
	return out;
}

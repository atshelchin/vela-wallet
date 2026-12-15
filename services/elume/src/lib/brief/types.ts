/**
 * Simple mode's words for `Report.brief`, typed against the core's generated
 * types: one template per `BriefId`, one phrase per slot role (`Kind.Role`)
 * and per condition. A record over every id, role and condition: a new one
 * in the core is a type error here until it has words. `brief.spec.ts` then
 * feeds every role and condition `BRIEF_TABLE` declares for each id as
 * markers and fails if a template drops one.
 */
import type {
	BriefCondition,
	BriefId,
	BriefSlot,
	ControlEventKind,
	ControlKind,
	ControlSlot,
	Declaration,
	HeadId,
	Inference,
	NotRunReason,
	OverviewId,
	NotYetReason,
	ProtocolNoteId,
	RevertKind,
	SkipReason,
	ValidationReason
} from '#lib/core/inspect.ts';

export type BriefIdName = BriefId['kind'];
export type OverviewIdName = OverviewId['kind'];
export type HeadIdName = HeadId['kind'];
export type NotRunName = NotRunReason['kind'];

type Roled = Extract<BriefSlot, { role: unknown }>['kind'];
type RoleOf<K extends Roled> = Extract<BriefSlot, { kind: K }>['role']['kind'];
/** A slot by kind and role, as `BRIEF_TABLE` writes it: "Party.Spender"; a slot without a role by its kind: "Revert". */
export type SlotKey =
	{ [K in Roled]: `${K}.${RoleOf<K>}` }[Roled] | Exclude<BriefSlot['kind'], Roled>;

export type RevertKindName = RevertKind['kind'];
export type SkipReasonName = SkipReason['kind'];
export type NotYetReasonName = NotYetReason['kind'];
export type NoteName = ProtocolNoteId['kind'];
export type ValidationName = ValidationReason['kind'];
export type ControlKindName = ControlKind['kind'];
export type ControlSlotName = ControlSlot['kind'];
export type ControlEventName = ControlEventKind['kind'];

/** A descriptor-driven call (`Described`, core round 21): the publisher's words, attributed. */
export interface DescribedSaid {
	/** The intent with its values (`interpolated`), else the intent: the publisher's own words. */
	title: string;
	/** The descriptor's publisher (its `owner`), when it names one. */
	owner: string | null;
	attested: boolean;
	functionName: string;
}

/** A failing run's least-return comparison (`Compared`), its values said. */
export interface ComparedSaid {
	/** The argument's name ("minReturn"). */
	argument: string;
	/** What the run gave, what the argument asks at least, and by how much it falls short. */
	received: string;
	least: string;
	short: string | null;
	/** The asset's decimals are not known: the values are raw units. */
	raw: boolean;
	/** The argument's own number, grouped ("128,812,731"): the same value as `least`, unscaled (u23 D8). */
	rawLeast: string;
	/**
	 * Core round 24: the call names no output token, so the comparison holds only if the argument
	 * is in the token the run delivered (an inference, said with its condition).
	 */
	ifSameToken: boolean;
}

/** How a control change reads: a value replaced, a member added or removed, a role granted or revoked. */
export type ControlShape = 'change' | 'transfer' | 'add' | 'remove' | 'grant' | 'revoke';

/**
 * The shape of each control event (core round 18): table-driven, so a renamed or new event is
 * one line here (a missing one is a type error).
 */
export const CONTROL_EVENT_SHAPE: Record<ControlEventName, ControlShape> = {
	OwnershipTransferred: 'transfer',
	OwnershipTransferStarted: 'change',
	AdminChanged: 'change',
	Upgraded: 'change',
	BeaconUpgraded: 'change',
	RoleGranted: 'grant',
	RoleRevoked: 'revoke',
	AddedOwner: 'add',
	RemovedOwner: 'remove',
	ChangedThreshold: 'change',
	ChangedMasterCopy: 'change',
	EnabledModule: 'add',
	DisabledModule: 'remove',
	ChangedGuard: 'change',
	ChangedFallbackHandler: 'change'
};

/**
 * A run's control change (`ControlWrite`: a slot write, an event, or both), its values said:
 * whose, which, from, to. Absent values are null, never said.
 */
export interface ControlWriteSaid {
	/** The account written: named as `Account.Owner` names it when that is the same account. */
	account: string;
	/** Which control ("implementation", "owner"), in the locale's words. */
	slot: string;
	/**
	 * Which control, by the core's id (its slot's, else its event's; `Any` when neither): a
	 * template selects on it for the word's gender and number (`{slot|Owners:ai proprietari|…}`).
	 */
	slotKind: string;
	before: string | null;
	after: string | null;
	/** A role an event grants or revokes (its id, short). */
	role: string | null;
	shape: ControlShape;
	/** Known from the event the contract emitted only (no slot write confirms it). */
	byEvent: boolean;
}

/** A Safe transaction's inner call (`InnerCall`), its values said. */
export interface InnerCallSaid {
	/** DELEGATECALL: the target's code runs as the Safe. */
	delegate: boolean;
	target: string;
	/** The function, as named (null: not named). */
	name: string | null;
	/** Named by its selector only (a signature database, elume's table): a guess, said as one. */
	bySelector: boolean;
}

/** The conditions' names (each one the core can send; the type checks the list against it). */
export const CONDITIONS = [
	'InThisSimulation',
	'NotOnThisState',
	'IfUnitIsReceivedToken',
	'AssetsBelongTo',
	'OnlyOnceExecuted',
	'AsOfBlock',
	'NoCodeAtThisBlock',
	'RawUnits',
	'PerElumeList',
	'OnlyWithZoneApproval',
	'NotStatedWhetherSent',
	'UsableUntil',
	'AmountsDiffer',
	'OnlyIfItBecomesEffective',
	'AcceptsAnyAmount',
	'FeesAside',
	'PerChannelAbi',
	'PerChainDirectory',
	'DelegationStays',
	'AlreadyExpired',
	'AmountIsWholeBalance',
	'PerTokenEvent',
	'SignInNoExpiration',
	'SignInDomainNotChecked',
	'SignInAccountNotSigner'
] as const satisfies readonly BriefCondition['kind'][];
// And no condition is missing from the list.
type Missing = Exclude<BriefCondition['kind'], (typeof CONDITIONS)[number]>;
export const NONE_MISSING: Missing extends never ? true : Missing = true;
export type ConditionName = (typeof CONDITIONS)[number];

/** A condition's values, formatted. */
export interface ConditionValues {
	account?: string;
	/** The account kind ("Safe"). */
	kind?: string;
	block?: string;
	zone?: string;
	time?: string;
	/** The time is "never" (the largest value): no limit. */
	never?: boolean;
	/** Why a signature would only take effect later (`NotYetReason`), in words. */
	reason?: string;
	/** The source channel whose ABI a decoding rests on. */
	channel?: string;
	/** An EIP-7702 delegate whose code the account runs (`DelegationStays`), short. */
	delegate?: string;
	/** When an allowance expired (`AlreadyExpired.at`), as the core states it. */
	at?: string;
	/** The token whose own event a line rests on (`PerTokenEvent`), short. */
	token?: string;
	/** The line's assets are the signer's own (its `Account.Owner` is the signer). */
	you?: boolean;
}

/**
 * One allowance of several granted together (`Allowances`, a Permit2 batch), its values said:
 * its own token, its own amount and its own expiry — never another member's.
 */
export interface AllowanceSaid {
	/** The token's symbol (or "the token at 0x…" when it has none). */
	symbol: string;
	/** The token has no symbol or name: its short address. */
	at: string | undefined;
	/** Its amount, said with its symbol ("1 USDT"); null where the line states none. */
	amount: string | null;
	unlimited: boolean;
	/** Its own allowance has already expired: when (local time). */
	expired: string | null;
	/** When its own allowance ends (local time); null when never, or not stated. */
	until: string | null;
	/** Its own allowance never expires. */
	never: boolean;
}

/**
 * A line's slots, formatted, for its template: `take` places one (and marks
 * it said); what a template does not take is said after it by its role's
 * phrase, so no slot is ever dropped.
 */
export interface Bag {
	has(key: SlotKey): boolean;
	/** An EIP-3009 authorization's nonce state (`AuthorizationNonce.used`): undefined when none. */
	nonceUsed(): boolean | null | undefined;
	/** A time slot's unix seconds, when the core gives them (not taken: its text is said with `take`). */
	unix(key: SlotKey): number | undefined;
	/**
	 * The slot's value, said (an asset with whose it is: "你的 USDC"; an amount
	 * with its asset's symbol: "5 USDC", which says that asset too).
	 */
	take(key: SlotKey): string | undefined;
	/** Every value of this role, said (a line may carry several reasons). */
	all(key: SlotKey): string[];
	/** An asset's symbol alone, said (its owner is asked with `owner`). */
	sym(key: SlotKey): string | undefined;
	/**
	 * An asset with no symbol or name (said "the token at 0x…" alone): its short address,
	 * for a template's own words about a balance of it ("all of your tokens at 0x…"); taken.
	 * Undefined when the asset is named (or absent).
	 */
	unnamed(key: SlotKey): string | undefined;
	/**
	 * Every asset of this role by its symbol alone, said ("HashAI", "VIRTUAL"…); one with no
	 * symbol or name as the locale's `tokensAt` ("tokens at 0x…"), so a list never reads
	 * "all your the token at 0x…".
	 */
	syms(key: SlotKey): string[];
	/**
	 * The members of a batch of allowances (`Allowances`), each with its own amount and expiry;
	 * taken with the line's `Asset.Permitted` and `Amount.Permitted` (the same members).
	 */
	allowances(): AllowanceSaid[];
	/** The descriptor-driven call the line carries (`Described`), taken; undefined when none. */
	described(): DescribedSaid | undefined;
	/** How many assets of this role have no symbol or name (each said "the token at 0x…" in a list). */
	unnamedCount(key: SlotKey): number;
	/** Whose an asset is when not the signer's ("Safe 0x…", else the line's account); undefined: the signer's. */
	owner(key: SlotKey): string | undefined;
	/** The amount is unlimited (said by the template's own words). */
	unlimited(key: SlotKey): boolean;
	/** A reason slot's variant (Revert, Skip, NotYet, Note), said; its text with `take`. */
	kind(key: SlotKey): string | undefined;
	/** The first of these parties present, taken. */
	party(...keys: SlotKey[]): string | undefined;
	/** How a party is known (for the counterparty lines). */
	known(key: SlotKey): PartyKnowledge | undefined;
	/** What third parties declare (a `Declared` headline's slots), in order; each said. */
	declared(): Declaration[];
	/** What Elume infers, by kind (an `Inferred` headline's slots), in order; each said. */
	inferred(): Inference[];
	/** The run's writes to control slots (`ControlWrite`), in order; each said. */
	writes(): ControlWriteSaid[];
	/**
	 * The source channel whose ABI the line's decoding rests on (its `PerChannelAbi`
	 * condition), said in the sentence: the condition is then not repeated as a caption.
	 */
	abiChannel(): string | undefined;
	/** Whose assets the line is about when its `AssetsBelongTo` condition names them ("Safe 0x…"). */
	readonly account: string | undefined;
	/** The request's asset symbol, for a protocol's role note ("…动用你的 USDT"). */
	readonly asset: string | undefined;
	/** `later`'s allowances are the ones listed above (`what`'s): how many; undefined otherwise. */
	readonly above: number | undefined;
	/**
	 * The request leaves a standing power (an allowance, a delegate, control, code that runs as the
	 * account, a signature usable later: `BriefFormat.power`): a run that moves nothing says so of
	 * this transaction only, and points at what it permits afterwards.
	 */
	readonly power: boolean;
	/**
	 * The request is an off-chain signature (`BriefFormat.signature`): a standing power it grants
	 * ends when the signature expires or its nonce is used up; revoking an allowance does not
	 * cancel it before it is used (u23 F2).
	 */
	readonly signature: boolean;
	/** A short caption line under the sentence (never brackets inside it). */
	note(text: string): void;
	/** What the line means, said when it is opened ("这意味着什么"). */
	explain(text: string): void;
}

/** How the core knows a party: listed (its code compared), named by its source or by a list, or unnamed. */
export interface PartyKnowledge {
	how: 'Listed' | 'NamedBySource' | 'OnList' | 'Unnamed' | null;
	code: 'Matches' | 'Differs' | 'NotRead' | 'NoHashOnFile' | null;
	reproduced: boolean;
	/** `OnList`: the lists that name it, and their publishers (whose claim it is). */
	lists: string[];
	publishers: string[];
	/** A listed protocol's fixed note: its id (localised here), the core's text and its source. */
	note: { id: NoteName; text: string; source: string; codeBasis: string | null } | null;
}

export type Template = (b: Bag) => string;

/** A listed protocol's fixed role note, by its id: the localised words (with the asset). */
export type NoteWords = Record<NoteName, (asset: string) => string>;

export interface BriefWords {
	line: Record<BriefIdName, Template>;
	/** The overview's sentences (Contract 6): what / now / later, per `OVERVIEW_TABLE`. */
	overview: Record<OverviewIdName, Template>;
	/** The layers' headlines, per `HEAD_TABLE`. */
	head: Record<HeadIdName, Template>;
	notRun: Record<NotRunName, string>;
	/** How a function's name is known (`NamedBy`). */
	namedBy: Record<string, string>;
	/** `NamedBy::ChannelAbi` when the line names the channel (`PerChannelAbi`): said once. */
	namedByChannel: (channel: string) => string;
	/** A contract's source standing, said. */
	source: (standing: string, channel: string | null) => string;
	/** One thing a third party declares (`Declaration`), as a clause of the ③ headline. */
	declaration: (d: Declaration) => string;
	/** One kind of thing Elume infers (`Inference`), as a clause of the ④ headline. */
	inference: (i: Inference, channel: string | undefined) => string;
	/** A decoded call's arguments the overview names ("name = value"). */
	args: (list: string[]) => string;
	/** A slot a template did not place, said by its role. */
	role: Record<SlotKey, (value: string) => string>;
	condition: Record<ConditionName, (v: ConditionValues) => string>;
	/** How Elume knows a party, as a tag beside it in the headline ("〔已收录的协议〕"); null: none. */
	tag: (k: PartyKnowledge) => string | null;
	/** The same, as the first caption line when the headline is too long for it ("对方：Elume 不认识这个地址"). */
	tagNote: (k: PartyKnowledge) => string | null;
	/** The account the card's top line already names ("这个 Safe"), by its kind. */
	thisAccount: (kind: string | null) => string;
	/** The chain's coin when no network is set: its caption ("主币：这条链的原生代币（未指定网络）"). */
	nativeNote: string;
	/** A value in the core's English (a fact's prose) inside a sentence of this locale: marked. */
	prose: (text: string) => string;
	/** Caption phrases joined on one line. */
	sep: string;
	/** An outcome's "what it contains" line, said once for every line under it. */
	contains: string;
	/** An overview answer the core marks as not happening (`happens: false`): its first caption. */
	notHappening: string;
	/** The signer's own account ("你的账户"). */
	yourAccount: string;
	/** "代币" / "tokens": an asset not named. */
	tokens: string;
	/** Listed protocols' fixed notes (`ProtocolNote.id`): what the protocol does, said when opened. */
	note: NoteWords;
	/** The same, short, for a line's sentence ("只在你另行授权某个应用后，才替它动用你的 USDT"). */
	noteShort: NoteWords;
	/** Why a simulation fails, by `RevertKind`, with the contract's raw reason. */
	revertKind: Record<RevertKindName, (text: string) => string>;
	/**
	 * A custom error the contract's interface names (core round 16): its name verbatim,
	 * glossed only by splitting the identifier ("NothingToClaim" → "Nothing To Claim"), never explained.
	 */
	customError: (name: string, words: string, contract: string | null) => string;
	/** Why the network refuses the transaction before it runs (`RevertKind::Validation`). */
	validation: Record<ValidationName, string>;
	/** How a protocol's code was read (its note's `code_basis`), by basis kind. */
	codeRead: (kind: string) => string | null;
	/** An amount the core rounds for reading (`near`), and by how much it differs. */
	near: (near: string, diff: string | null) => string;
	/** How far the exact value is from `near`: "少 1 wei" / "1 wei less". */
	nearDiff: (less: boolean, units: string, wei: boolean) => string;
	/** Why an authorization is skipped (`SkipReason`). */
	skip: Record<SkipReasonName, string>;
	/** Why a signature does not take effect yet (`NotYetReason`). */
	notYet: Record<NotYetReasonName, string>;
	/** The call of a batch that fails (`Count.CallIndex`). */
	callIndex: (n: string) => string;
	/** How the counterparty is known, by `PartyKnown` and `CodeIdentity`. */
	known: {
		matches: (name: string) => string;
		differs: (name: string) => string;
		notRead: (name: string) => string;
		noHash: (name: string) => string;
		source: (name: string, reproduced: boolean) => string;
		/** Named by an allow or token list: its publishers' claim, never a fact. */
		onList: (name: string, lists: string[], publishers: string[]) => string;
	};
	/** The core's own (English) words, marked. */
	verbatim: (text: string) => string;
	/** Whose assets: "Safe 0x… 的 USDC". */
	owned: (owner: string, asset: string) => string;
	/** The signer's own: "你的 USDC". */
	yours: (asset: string) => string;
	/** An amount and its asset ("5 USDC"). */
	leg: (amount: string, asset?: string) => string;
	/** Raw units: never a symbol beside them. */
	raw: (digits: string, asset?: string) => string;
	unlimited: string;
	/** A Safe as an account. */
	safe: (address: string) => string;
	/** A token whose name is still being read. */
	tokenPending: string;
	/** A token with no name: by its address ("地址 0x… 上的代币"). */
	tokenAt: (address: string) => string;
	/** The same in a list of tokens ("the token at 0x…", "位于 0x… 的代币"). */
	tokensAt: (address: string) => string;
	/** One member of a batch of allowances: "WETH · 无上限 · 已过期（时间）", "USDT · 1 · 永不过期". */
	allowance: (m: AllowanceSaid) => string;
	/** The members, listed. */
	allowanceList: (list: string[]) => string;
	/** Whose descriptor a described call's words are, and whether it is attested (a caption). */
	/** `viaImplementation`: the descriptor is for the implementation the proxy runs, not for the address called. */
	describedBy: (owner: string | null, attested: boolean, viaImplementation?: boolean) => string;
	/** A descriptor field: its label (the publisher's words) and its value. */
	field: (label: string, value: string) => string;
	/** An amount whose units are not determined: its raw integer, said as raw. */
	unresolved: (raw: string) => string;
	/** The arguments the descriptor does not show ("描述未显示的参数：_referral"). */
	undisplayed: (names: string[]) => string;
	/** A failing run's least-return comparison. */
	compared: (c: ComparedSaid) => string;
	/** What a run that does not take effect now (`Outcome`) is, by the `now` it agrees with. */
	outcome: Partial<Record<OverviewIdName, string>>;
	/** The same, for an outcome the table does not word. */
	notEffective: string;
	/**
	 * Someone's balance of a token with no name, by its address: "your tokens at 0x…",
	 * "你在 0x… 这个代币里的余额"; `owner` when not the signer's. `all`: the whole of it.
	 */
	balanceAt: (address: string, owner: string | undefined, all: boolean) => string;
	/** What kind of control a line hands over (`Control`), in plain words. */
	control: Record<ControlKindName, string>;
	/** Which control a storage write changes (`ControlWrite.slot`). */
	controlSlot: Record<ControlSlotName, string>;
	/** Which control an event changes (`ControlWrite.event`, core round 18). */
	controlEvent: Record<ControlEventName, string>;
	/** A control change known by neither slot nor event. */
	controlAny: string;
	/** A SafeTx's Safe by its version ("Safe 1.1.1"; "Safe" when the version is not known). */
	safeVersion: (version: string | null) => string;
	/** A Safe transaction's inner call ("Safe 交易：DELEGATECALL 到 0x9622…"). */
	innerCall: (c: InnerCallSaid) => string;
	/** A control write as one clause ("the Safe 0x…’s implementation changes from A to B"). */
	controlWrite: (w: ControlWriteSaid) => string;
	/** One payment of a group: its amount and to whom ("0.1 ETH to 0x…", "… to you"). */
	payment: (amount: string, to: string) => string;
	/** A group's payments, listed (at most a few; how many more after them). */
	payments: (list: string[], more: number) => string;
	/** One group of what an order gives ("BAYC ×25", "100 USDC"). */
	giveItem: (asset: string, count: number, amount: string | null) => string;
	/** What an order gives, by group (the first few; how many more groups after them). */
	gives: (list: string[], more: number) => string;
	/** One share of an order's proceeds (`Proceed`): its amount, to whom, and its share when stated. */
	proceed: (amount: string, to: string, share: string | null) => string;
	/** Where an order's proceeds go (`Proceeds`), listed. */
	proceeds: (list: string[]) => string;
	/** What an order gives, already listed above it ("上述资产" / "the items above"). */
	itemsAbove: string;
	/** The signer, as a recipient ("你" / "you"). */
	you: string;
	/** A party's name that only an explorer gives it: that explorer's claim, said as such. */
	explorerName: (name: string) => string;
	/** A line's sentence as the locale starts one (English: its first letter capitalised). */
	sentence: (text: string) => string;
	/** How Elume knows a party, as its tag beside it in the headline ("〔已收录的协议〕", " [listed protocol]"). */
	tagged: (tag: string) => string;
}

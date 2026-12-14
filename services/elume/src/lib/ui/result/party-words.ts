/**
 * The words of step ①'s parties (the core's tags, the address profiles, the
 * lists), of the call views (Descriptor / ABI / Raw) and of step ⑤'s digests,
 * in zh and en. Every value they word is typed data; a reason or a name the
 * core gives in its own words is shown as it is, never translated here.
 */
import type { DigestTerm } from '../details/model.ts';
import type { GapReason, GoPlusKind } from '#lib/core/inspect.ts';
import type { ClaimBy, LikeListed, PartyTag, ProfileKey, ProfileWord, ViewKey } from './digest.ts';
import type { Answered } from './layers.ts';
import { localDay, sameLocalDay } from '#lib/format/time.ts';
import { unhandled } from '#lib/brief/never.ts';
import { intlOfKey, type LangKey } from '#lib/locale/registry.ts';
import { own, pick, say, type Arg } from '#lib/locale/text/say.ts';
import { num, typesetEach } from './bind.ts';

/** A day count as the core gives it: grouped as every number on the page ("1.418"), selectable. */
const count = (n: number | string | bigint) => (/^\d+$/.test(String(n)) ? Number(n) : num(n));
import { displayName } from '#lib/identity/name.ts';
import { PARTY_EN } from './party-words.en.ts';
import { PARTY_ZH } from './party-words.zh.ts';
import { PARTY_ID } from './party-words.id.ts';
import { PARTY_VI } from './party-words.vi.ts';
import { PARTY_KO } from './party-words.ko.ts';
import { PARTY_JA } from './party-words.ja.ts';
import { PARTY_IT } from './party-words.it.ts';
import { PARTY_TR } from './party-words.tr.ts';
import { PARTY_ES_MX } from './party-words.es-MX.ts';
import { PARTY_FR } from './party-words.fr.ts';
import { PARTY_DE } from './party-words.de.ts';
import { PARTY_PT_BR } from './party-words.pt-BR.ts';
import { PARTY_ZH_HK } from './party-words.zh-HK.ts';
import { PARTY_RU } from './party-words.ru.ts';
import { PARTY_ZH_TW } from './party-words.zh-TW.ts';

type ListKind = 'BlockList' | 'AllowList' | 'TokenList';

/** Why a profile datum is missing (`GapReason`), by name. */
export type GapReasonName = GapReason['kind'];
/** Every reason the core can send: the type checks this list against it (a new one fails here). */
export const GAP_REASONS = [
	'NotAnsweredYet',
	'NoAnswer',
	'ErrorStatus',
	'RpcNull',
	'NoRecord',
	'ChainNotCovered',
	'SwitchedOff',
	'SkippedForBudget',
	'NotRead',
	'IdentifiedByCodeHash',
	'SignersOwnAccount'
] as const satisfies readonly GapReasonName[];
type MissingReason = Exclude<GapReasonName, (typeof GAP_REASONS)[number]>;
export const GAP_REASONS_COMPLETE: MissingReason extends never ? true : MissingReason = true;

/** Reasons that are not a failure to determine but a choice not to ask: said alone, never after “not determined”. */
const NOT_ASKED = new Set<string>(['IdentifiedByCodeHash', 'SignersOwnAccount']);
/** The reason words, by locale (exported for the completeness test). */
export const GAP_REASON_WORDS = typesetEach({
	en: PARTY_EN.gapReasons,
	zh: PARTY_ZH.gapReasons,
	id: PARTY_ID.gapReasons,
	vi: PARTY_VI.gapReasons,
	ko: PARTY_KO.gapReasons,
	ja: PARTY_JA.gapReasons,
	it: PARTY_IT.gapReasons,
	tr: PARTY_TR.gapReasons,
	'es-MX': PARTY_ES_MX.gapReasons,
	fr: PARTY_FR.gapReasons,
	de: PARTY_DE.gapReasons,
	'pt-BR': PARTY_PT_BR.gapReasons,
	'zh-HK': PARTY_ZH_HK.gapReasons,
	ru: PARTY_RU.gapReasons,
	'zh-TW': PARTY_ZH_TW.gapReasons
} satisfies Record<LangKey, Record<GapReasonName, string>>);

/** GoPlus's flags the core knows (`GoPlusKind`), each with one plain label; `Other` keeps its name. */
export type GoPlusKnown = Exclude<GoPlusKind['kind'], 'Other'>;

/**
 * What a tag's words depend on beyond the tag: the inspection is pinned to a past block (an age
 * is said before that block, not "ago"), it is a recording (an answer is the recording's), and
 * the titles of the lists asked (on no list: which were checked).
 */
export interface TagContext {
	pinned?: boolean;
	recorded?: boolean;
	asked?: readonly string[];
}

export interface PartyWords {
	tag: (t: PartyTag, c?: TagContext) => string;
	/** A tag on the card, beside the party's name (a listed protocol's name is not said twice). */
	cardTag: (t: PartyTag, c?: TagContext) => string;
	/** A tag's longer title (on hover): what it rests on. */
	tagTitle: (t: PartyTag) => string | null;
	profile: string;
	atBlock: (block: string) => string;
	deployerOf: string;
	label: Record<ProfileKey, string>;
	word: Record<ProfileWord, string>;
	/** No profile: why (its typed reason follows), or still being read. */
	noProfile: string;
	/** Not determined: the typed reason follows. */
	gap: string;
	/** A typed reason (`GapReason`), worded; one not in the table (a newer core) said by its name. */
	gapReason: (reason: string) => string;
	/** A missing datum's whole line: “not determined” and its reason, or a choice not to ask, alone. */
	gapLine: (reason: string) => string;
	/** Who says so: GoPlus (a closed service), or the explorer at its host. */
	claimBy: (who: ClaimBy, host: string | null) => string;
	bytes: (n: string) => string;
	/** An age in days: before the block read when the inspection is pinned to a past one. */
	days: (days: string, pinned?: boolean) => string;
	daysTitle: (block: string) => string;
	block: (n: string) => string;
	nonce: (n: string) => string;
	/** A count of transactions (grouped and its plural chosen by the template). */
	txs: (n: number, atLeast: boolean) => string;
	firstSeen: string;
	list: (kind: ListKind, title: string, publisher: string, label: string | null) => string;
	/** Lists that could not be read: their titles (the reasons open in place). */
	notLoaded: (titles: string) => string;
	/** Between list titles (not a conjunction: "A、B" / "A, B"). */
	listSep: string;
	why: string;
	copy: string;
	/** Before GoPlus's flags, said as its claim ("GoPlus 称：" / "GoPlus says: "). */
	goplusSays: string;
	/** GoPlus's flags, by the core's `GoPlusKind`, in plain words (`Other` shows GoPlus's own name). */
	goplusFlag: Record<GoPlusKnown, string>;
	/** GoPlus's `number_of_malicious_contracts_created`. */
	goplusCreated: (n: string) => string;
	views: {
		label: string;
		key: Record<ViewKey, string>;
		absent: Record<ViewKey, string>;
		/** Why no descriptor renders the call (`NoDescriptorReason`, core round 21b). */
		noDescriptor: Record<'NoneRegistered' | 'NoCodeAtAddress', string>;
		/** "The core says" before its provenance sentence. */
		provenance: string;
		/** Where a view's names come from, from its typed provenance (`AbiProvenance`). */
		from: (p: { from: string; channel: string | null; via: string | null }) => string;
		registry: string;
		/** The descriptor's file is in the official registry. */
		official: string;
		attested: string;
		unattested: string;
		template: string;
		listed: (by: string) => string;
		selector: string;
		length: string;
		hex: string;
		digest: string;
		showAll: (n: number) => string;
	};
	compare: {
		title: string;
		term: Record<DigestTerm, string>;
		hint: Record<DigestTerm, string>;
		call: (n: number) => string;
		notComputed: string;
		bytes: (n: number) => string;
	};
	listsLink: string;
	/** A list and Elume's table disagree: "列表 X 的 symbol 是 A，Elume 收录的是 B". */
	disagree: (list: string, field: string, listed: string, elume: string) => string;
	/** Beside a symbol that is the token's own claim, and what that means on hover. */
	claimMark: string;
	claimTitle: string;
	/** Holdings on no token list loaded for the chain, collapsed: how many. */
	unlisted: (n: number) => string;
	/** A held token's symbol like a listed token's: what was compared (never a verdict). */
	likeListed: (l: LikeListed) => string;
	/** A generic proxy's two names, whose claim each is ("名称来自实现合约：Lido · 代理合约自称 …"). */
	proxyNames: (implementation: string, proxy: string) => string;
	/** Who makes a claim (`Claimant`), by its kind: a source, a provider, "other sources". */
	claimant: (kind: string) => string;
	/**
	 * A provider's or a list's answer on an inspection of a past block: "这是今天查到的结果，不是区块 N 当时的状态"
	 * (its day when it is not today; "when recorded" for a recording that does not say).
	 */
	answered: (a: Answered, intl: string, recorded: boolean) => string;
}

/** Which of a party's answers a tag rests on: a list's tags on its lists, its age on its profile. */
export function tagAnswered(
	t: PartyTag,
	a: { lists: Answered | null; profile: Answered | null } | null | undefined
): Answered | null {
	if (!a) return null;
	switch (t.kind) {
		case 'OnBlockList':
		case 'OnAllowList':
		case 'OnTokenList':
		case 'OnNoList':
			return a.lists;
		case 'DeployedDaysBefore':
			return a.profile;
		// A provider's flag carries its own answer time (round 19).
		case 'ProviderFlag':
			return t.answered_after_block == null
				? null
				: {
						at: t.answered_at == null ? null : Number(t.answered_at),
						after: String(t.answered_after_block)
					};
		// What the card's own rows rest on (its code, its sources): no answer of a list or provider.
		case 'ListedProtocol':
		case 'Contract':
		case 'NoCodeAtBlock':
		case 'DelegatedAccount':
		case 'SourceReproduced':
		case 'SourceByChannel':
		case 'SourceNotFound':
			return null;
		default:
			return unhandled(t, null);
	}
}

type TagKind = PartyTag['kind'];

/**
 * Each locale's party words (`party-words.<key>.ts`): templates in the template language
 * (`#lib/locale/text/template.ts`), chosen by the language-neutral code below; a few entries stay code
 * (`listName`: a list's title as a locale names it; `answered`). A listed protocol's name is the
 * locale's (`identity/name.<key>.ts`, through `displayName`).
 */
export interface PartyText {
	tag: Record<TagKind, string>;
	cardTag: { ListedProtocol: string; OnAllowList: string };
	tagTitle: {
		OnBlockList: string;
		DeployedDaysBefore: string;
		OnNoList: string;
		/** What Elume's table and its code check compare, and what they do not say (D6). */
		ListedProtocol: string;
		/** What a protocol's list of its own contracts says, and what it does not (D6). */
		OnAllowList: string;
	};
	/** A listed protocol's code check (`ListedProtocol.code`), by kind. */
	code: Record<'Matches' | 'Differs' | 'NotRead' | 'NoHashOnFile', string>;
	/** A list's title as the locale names it (`kind`: what it is, where its title says nothing). */
	listName: (title: string, kind: 'block' | 'allow' | 'token' | null) => string;
	/** Between the titles of the lists checked. */
	listSep: string;
	/** When a provider's flag was answered, on an inspection of a past block: a recording's, another day's. */
	flagRecorded: string;
	flagAnswered: string;
	atBlock: string;
	claimBy: string;
	bytes: string;
	days: string;
	daysTitle: string;
	block: string;
	nonce: string;
	txs: string;
	list: Record<ListKind, string>;
	notLoaded: string;
	goplusCreated: string;
	from: { kind: Record<string, string>; none: string; via: string };
	answered: PartyWords['answered'];
	unlisted: string;
	likeListed: string;
	disagree: string;
	gapReasons: Record<GapReasonName, string>;
	gapReason: string;
	proxyNames: string;
	claimant: Record<string, string>;
	profile: string;
	deployerOf: string;
	label: PartyWords['label'];
	word: PartyWords['word'];
	noProfile: string;
	gap: string;
	firstSeen: string;
	why: string;
	copy: string;
	goplusSays: string;
	goplusFlag: PartyWords['goplusFlag'];
	views: Omit<PartyWords['views'], 'from' | 'listed' | 'showAll'> & {
		listed: string;
		showAll: string;
	};
	compare: Omit<PartyWords['compare'], 'call' | 'bytes'> & { call: string; bytes: string };
	claimMark: string;
	claimTitle: string;
	listsLink: string;
}

const RAW = typesetEach({
	en: PARTY_EN,
	zh: PARTY_ZH,
	id: PARTY_ID,
	vi: PARTY_VI,
	ko: PARTY_KO,
	ja: PARTY_JA,
	it: PARTY_IT,
	tr: PARTY_TR,
	'es-MX': PARTY_ES_MX,
	fr: PARTY_FR,
	de: PARTY_DE,
	'pt-BR': PARTY_PT_BR,
	'zh-HK': PARTY_ZH_HK,
	ru: PARTY_RU,
	'zh-TW': PARTY_ZH_TW
} satisfies Record<LangKey, PartyText>);

const LIST_KIND = { BlockList: 'block', AllowList: 'allow', TokenList: 'token' } as const;

/** The party words of one locale: its templates, chosen the same way for every locale. */
function partyWords(key: LangKey, x: PartyText): PartyWords {
	const t = (template: string, args: Readonly<Record<string, Arg | undefined>> = {}) =>
		say(key, template, args);
	const code = (c: { kind: keyof PartyText['code'] } | null | undefined) => ({
		hasCode: !!c,
		code: c ? own(x.code[c.kind]) : undefined
	});
	const intl = intlOfKey(key);
	/** When a provider's flag was answered, on an inspection of a past block; '' on today's state. */
	const flagDay = (p: Extract<PartyTag, { kind: 'ProviderFlag' }>, recorded = false): string => {
		if (p.answered_after_block == null) return '';
		const at = p.answered_at == null ? null : Number(p.answered_at);
		// A recording's answer is the recording's (its day where the data has it), never "today".
		if (recorded)
			return t(x.flagRecorded, {
				dated: at != null,
				day: at != null ? localDay(at, intl) : undefined
			});
		const day = at == null || sameLocalDay(at, Date.now() / 1000, intl) ? null : localDay(at, intl);
		return t(x.flagAnswered, { dated: !!day, day: day ?? undefined });
	};
	const goplus = (flag: GoPlusKind) =>
		flag.kind === 'Other' ? flag.name : x.goplusFlag[flag.kind];
	const gapReason = (r: string) =>
		t(x.gapReason, { reason: own(x.gapReasons[r as GapReasonName] ?? String(r)) });
	const tagOf = (p: PartyTag, c?: TagContext): string => {
		const w = x.tag[p.kind];
		switch (p.kind) {
			case 'ListedProtocol':
				return t(w, { name: displayName(p.name, key, 'KnownProtocol'), ...code(p.code) });
			case 'OnBlockList':
				return t(w, { list: x.listName(p.list, 'block') });
			case 'OnAllowList':
				return t(w, { list: x.listName(p.list, 'allow'), label: p.label });
			case 'OnTokenList':
				return t(w, {
					list: x.listName(p.list, 'token'),
					sym: !!p.symbol,
					symbol: p.symbol ?? undefined
				});
			case 'OnNoList': {
				const asked = c?.asked ?? [];
				return t(w, {
					any: asked.length > 0,
					n: num(asked.length),
					lists: asked.map((l) => x.listName(l, null)).join(x.listSep)
				});
			}
			case 'ProviderFlag':
				return t(w, {
					provider: p.provider,
					day: own(flagDay(p, !!c?.recorded)),
					flag: own(goplus(p.flag))
				});
			case 'DeployedDaysBefore':
				return t(w, { days: count(p.days), pinned: !!c?.pinned });
			case 'SourceByChannel':
				return t(w, { channel: p.channel });
			case 'Contract':
			case 'NoCodeAtBlock':
			case 'DelegatedAccount':
			case 'SourceReproduced':
			case 'SourceNotFound':
				return w;
			default:
				return unhandled(p, '');
		}
	};
	return {
		tag: tagOf,
		cardTag: (p, c) =>
			p.kind === 'ListedProtocol'
				? t(x.cardTag.ListedProtocol, code(p.code))
				: p.kind === 'OnAllowList'
					? t(x.cardTag.OnAllowList, { list: x.listName(p.list, 'allow') })
					: tagOf(p, c),
		tagTitle: (p) =>
			p.kind === 'OnBlockList'
				? t(x.tagTitle.OnBlockList, { publisher: p.publisher })
				: p.kind === 'DeployedDaysBefore'
					? t(x.tagTitle.DeployedDaysBefore, { block: String(p.block) })
					: p.kind === 'OnNoList'
						? x.tagTitle.OnNoList
						: p.kind === 'ListedProtocol'
							? x.tagTitle.ListedProtocol
							: p.kind === 'OnAllowList'
								? x.tagTitle.OnAllowList
								: null,
		profile: x.profile,
		atBlock: (block) => t(x.atBlock, { block }),
		deployerOf: x.deployerOf,
		label: x.label,
		word: x.word,
		noProfile: x.noProfile,
		gap: x.gap,
		gapReason,
		gapLine: (r) =>
			NOT_ASKED.has(r) ? x.gapReasons[r as GapReasonName] : `${x.gap}${gapReason(r)}`,
		claimBy: (who, host) =>
			t(x.claimBy, { by: pick(who), hasHost: !!host, host: host ?? undefined }),
		bytes: (n) => t(x.bytes, { n }),
		days: (d, pinned) => t(x.days, { d: count(d), pinned: !!pinned }),
		daysTitle: (block) => t(x.daysTitle, { block }),
		block: (n) => t(x.block, { n }),
		nonce: (n) => t(x.nonce, { n }),
		txs: (n, atLeast) => t(x.txs, { n, more: !!atLeast }),
		firstSeen: x.firstSeen,
		list: (kind, title, publisher, label) =>
			t(x.list[kind], {
				list: x.listName(title, LIST_KIND[kind]),
				publisher,
				hasLabel: !!label,
				label: label ?? undefined
			}),
		notLoaded: (titles) => t(x.notLoaded, { titles }),
		listSep: x.listSep,
		why: x.why,
		copy: x.copy,
		goplusSays: x.goplusSays,
		goplusFlag: x.goplusFlag,
		goplusCreated: (n) => t(x.goplusCreated, { n: num(n) }),
		views: {
			...x.views,
			from: ({ from, channel, via }) =>
				`${t(x.from.kind[from] ?? x.from.none, { named: !!channel, channel: channel ?? undefined })}${
					via ? t(x.from.via, { via }) : ''
				}`,
			listed: (by) => t(x.views.listed, { by }),
			showAll: (n) => t(x.views.showAll, { n: num(n) })
		},
		compare: {
			...x.compare,
			call: (n) => t(x.compare.call, { n: num(n) }),
			// Grouped the locale's way ("2,624 字节").
			bytes: (n) => t(x.compare.bytes, { n })
		},
		listsLink: x.listsLink,
		disagree: (list, field, listed, elume) => t(x.disagree, { list, field, listed, elume }),
		claimMark: x.claimMark,
		claimTitle: x.claimTitle,
		unlisted: (n) => t(x.unlisted, { n: num(n) }),
		likeListed: (l) =>
			t(x.likeListed, { kind: pick(l.likeness.kind), list: l.list, symbol: l.listed_symbol }),
		proxyNames: (implementation, proxy) => t(x.proxyNames, { impl: implementation, proxy }),
		claimant: (k) => x.claimant[k] ?? k,
		answered: x.answered
	};
}

export const PARTY_WORDS = {
	en: partyWords('en', RAW.en),
	zh: partyWords('zh', RAW.zh),
	id: partyWords('id', RAW.id),
	vi: partyWords('vi', RAW.vi),
	ko: partyWords('ko', RAW.ko),
	ja: partyWords('ja', RAW.ja),
	it: partyWords('it', RAW.it),
	tr: partyWords('tr', RAW.tr),
	'es-MX': partyWords('es-MX', RAW['es-MX']),
	fr: partyWords('fr', RAW.fr),
	de: partyWords('de', RAW.de),
	'pt-BR': partyWords('pt-BR', RAW['pt-BR']),
	'zh-HK': partyWords('zh-HK', RAW['zh-HK']),
	ru: partyWords('ru', RAW.ru),
	'zh-TW': partyWords('zh-TW', RAW['zh-TW'])
} satisfies Record<LangKey, PartyWords>;

export const partyWordsOf = (code: LangKey): PartyWords => PARTY_WORDS[code];

/**
 * A statement's detail in the reader's language (core round 21): where the core types it
 * (`StatementRef.typed`, `Fact.typed`, `Finding.typed`: a `StatementDetail`), from its values;
 * where its detail is fixed text, by its title (`FIXED_DETAILS`, matched on the core's exact
 * English, so a changed sentence shows as the core's again, never a stale translation).
 */
import { DEFAULT_LOCALE, localeOfKey, type LangKey } from '#lib/locale/registry.ts';
import { quote } from '#lib/locale/numbers.ts';
import { perspectiveOf } from './perspective.ts';
import { own, pick, say, word, type Arg } from '#lib/locale/text/say.ts';
import { readsCoreLanguage } from './source.ts';
import { DETAILS_EN } from './details.en.ts';
import { DETAILS_ZH } from './details.zh.ts';
import { DETAILS_VI } from './details.vi.ts';
import { DETAILS_KO } from './details.ko.ts';
import { DETAILS_JA } from './details.ja.ts';
import { DETAILS_IT } from './details.it.ts';
import { DETAILS_TR } from './details.tr.ts';
import { DETAILS_ES_MX } from './details.es-MX.ts';
import { DETAILS_FR } from './details.fr.ts';
import { DETAILS_DE } from './details.de.ts';
import { DETAILS_ID } from './details.id.ts';
import { DETAILS_PT_BR } from './details.pt-BR.ts';
import { DETAILS_ZH_HK } from './details.zh-HK.ts';
import { DETAILS_RU } from './details.ru.ts';
import { DETAILS_ZH_TW } from './details.zh-TW.ts';
import type { Report, StatementDetail } from '#lib/core/generated/inspect/inspect.ts';
import { unhandled } from '#lib/brief/never.ts';
import { scaled } from '#lib/brief/index.ts';
import { exactAmount, readable } from '#lib/format/amount.ts';
import { shortAddress } from '#lib/format/address.ts';
import { localTime, localTimeOf } from '#lib/format/time.ts';
import { tokenOf } from './digest.ts';
import { GAP_REASON_WORDS } from './party-words.ts';
import { msgText } from '../msg/render.ts';
import { coreTitle } from '#lib/brief/titles/index.ts';
import type { Msg } from '../msg/types.ts';
import { typesetEach } from './bind.ts';

export type { StatementDetail };

/**
 * What a typed detail may need beyond its values: the report (a token's decimals and symbol, an
 * address's profile), and the core's own sentence (where the typed form does not carry a part of
 * it: a channel's answer "as the channel has it today" on a pinned inspection).
 */
export interface DetailContext {
	report?: Report | null;
	value?: string | null;
}

const addr = (a: string) => (/^0x[0-9a-fA-F]{40}$/.test(a) ? shortAddress(a) : a);
const num = (n: unknown, intl: string) => readable(String(n), intl).full;
const time = (unix: unknown, intl: string) => {
	const n = Number(unix);
	return Number.isFinite(n) ? localTime(n, intl) : String(unix);
};

/** A hash, shortened like an address (its ends kept). */
const hash = (h: string) =>
	/^0x[0-9a-fA-F]{20,}$/.test(h) ? `${h.slice(0, 10)}…${h.slice(-6)}` : h;
const ZERO = /^0x0{40}$/i;

/**
 * A raw amount of a token in its units, with its symbol, where the report knows its decimals (the
 * zero address: the native coin); else as raw units of the token, said so.
 */
function rawAmount(raw: string, token: string, code: LangKey, intl: string, ctx?: DetailContext) {
	const r = ctx?.report ?? null;
	let symbol: string | null = null;
	let decimals: number | null = null;
	if (ZERO.test(token)) {
		const coin = (
			r as { chain?: { native?: { symbol?: string; decimals?: unknown } | null } } | null
		)?.chain?.native;
		symbol = coin?.symbol ?? 'ETH';
		decimals = coin?.decimals != null ? Number(coin.decimals) : 18;
	} else if (r) {
		const t = tokenOf(r, token);
		symbol = t?.symbol ?? null;
		decimals = t?.decimals ?? null;
		// The first naming of a token may lack its decimals: any typed reading of it that has them
		// (a descriptor row's `token` and `decimals`, a run's read).
		if (decimals == null) {
			const key = token.toLowerCase();
			const visit = (x: unknown) => {
				if (decimals != null || !x || typeof x !== 'object') return;
				if (Array.isArray(x)) return x.forEach(visit);
				const o = x as Record<string, unknown>;
				const at = typeof o.address === 'string' ? o.address : o.token;
				if (typeof at === 'string' && at.toLowerCase() === key && typeof o.decimals === 'number') {
					decimals = o.decimals;
					if (!symbol && typeof o.symbol === 'string') symbol = o.symbol;
					return;
				}
				for (const v of Object.values(o)) visit(v);
			};
			visit(r);
		}
	}
	const v = decimals != null ? scaled(raw, decimals) : null;
	if (v != null) return `${exactAmount(v, intl)} ${symbol ?? addr(token)}`;
	// A count: grouped the locale's way, and its plural chosen by the template.
	return say(code, TEXT[code].rawUnits, {
		n: /^\d+$/.test(raw) ? BigInt(raw) : num(raw, intl),
		token: addr(token)
	});
}

/**
 * A channel's answer on an inspection of a past block is the channel's of today: the core says so
 * in its sentence only (the typed form does not carry it), so the sentence decides.
 */
const today = (ctx: DetailContext | undefined, code: LangKey) =>
	/\(as the channel has it today\)\s*$/.test(ctx?.value ?? '') ? TEXT[code].channelToday : '';

/** A share in basis points, as a percentage ("0.01%"). */
const percent = (bp: number, intl: string) =>
	`${new Intl.NumberFormat(intl, { maximumFractionDigits: 2 }).format(bp / 100)}%`;

type Profile = NonNullable<NonNullable<Report['accounts'][number]['context']>['profile']>;
type ProfileField = Extract<StatementDetail, { kind: 'ProfileRow' }>['field']['kind'];

/** The address profile a profile row is about (its deployer's, with `deployer`), from the report. */
function profileOf(report: Report | null | undefined, address: string, deployer: boolean) {
	if (!report) return null;
	const key = address.toLowerCase();
	let found: Profile | null = null;
	const visit = (x: unknown) => {
		if (found || !x || typeof x !== 'object') return;
		if (Array.isArray(x)) return x.forEach(visit);
		const o = x as Record<string, unknown>;
		if (
			typeof o.address === 'string' &&
			o.address.toLowerCase() === key &&
			Array.isArray(o.rows) &&
			Array.isArray(o.gaps) &&
			((o.role as { kind?: string } | undefined)?.kind === 'Deployer') === deployer
		) {
			found = o as unknown as Profile;
			return;
		}
		for (const v of Object.values(o)) visit(v);
	};
	visit([report.accounts, report.contracts]);
	return found as Profile | null;
}

type RefusalKind = Extract<StatementDetail, { kind: 'EarlierInBlock' }>['refusals'][number]['kind'];
type Standing = Extract<StatementDetail, { kind: 'AuthorizationNonce' }>['standing']['kind'];
type SignerForm = Extract<StatementDetail, { kind: 'AuthorizationSigner' }>['form']['kind'];
type ProxyWhen = Extract<StatementDetail, { kind: 'ProxyReadingsDisagree' }>['when']['kind'];
type ChannelSays = Extract<
	StatementDetail,
	{ kind: 'SourceChannels' }
>['channels'][number]['kind']['kind'];

/**
 * Each locale's detail templates (`details.<key>.ts`), in the template language
 * (`#lib/locale/text/template.ts`); the code below chooses which one and fills it, the same for every locale.
 */
export interface DetailsText {
	/** Between items of a list, clauses, the parts of a creation; a sentence's end. */
	sep: { list: string; clause: string; comma: string; end: string };
	/** A profile field's name (the row says it before its value). */
	field: Record<ProfileField, string>;
	rawUnits: string;
	channelToday: string;
	profile: {
		delegated: string;
		contract: string;
		account: string;
		nonceContract: string;
		nonceAccount: string;
		creationTx: string;
		creationBlock: string;
		creationCalled: string;
		age: string;
		deployer: string;
		transactionsAtLeast: string;
		noFirstTransaction: string;
		firstTransaction: string;
		noTokens: string;
		moreTokens: string;
		goplusSource: string;
		goplusNoFlag: string;
		goplusFlag: string;
		goplus: string;
		row: string;
		gap: string;
		deployerOf: string;
	};
	refusal: Record<RefusalKind['kind'], string>;
	refusalOf: string;
	/** A provider's own message, quoted, on asking (`detailMore`). */
	more: string;
	proxyWhen: Record<ProxyWhen, string>;
	proxyNone: string;
	earlierWhat: string;
	EarlierApplied: string;
	EarlierNotApplied: string;
	nonceAt: string;
	nonceOnChain: string;
	nonceStanding: Record<Standing, string>;
	envOwnHeader: string;
	envShifted: string;
	envEthereums: string;
	ordersNamed: string;
	signerIsSender: string;
	signerNotSender: string;
	signerForm: Record<SignerForm, string>;
	DutchAuctionAt: string;
	proceedsNone: string;
	proceedsSome: string;
	proceedsEach: string;
	ProceedsMaterial: string;
	ProceedsFee: string;
	readHash: string;
	readChain: string;
	ReadAtFirst: string;
	ReadAtApplied: string;
	ReadAtNotApplied: string;
	SignInLongExpiryFromBlock: string;
	ZoneSeaport11: string;
	ZoneSeaport: string;
	channel: Record<ChannelSays, string>;
	channelOf: string;
	calledWhose: { implementation: string; contract: string };
	channelUnnamed: string;
	CalledReproduced: string;
	DecodedReproduced: string;
	Decoded: string;
	/**
	 * Statements whose detail is fixed text (no values of the request), by the core's title; a
	 * locale's is shown only when the core's sentence is exactly `details.en.ts`'s.
	 */
	fixed: Record<string, string>;
	SignInUriHost: string;
	SignInResourceHosts: string;
	SignInNoExpiry: string;
	SignInLongExpiry: string;
	TypedDataOtherChain: string;
	PastDeadline: string;
	DelegatecallTargets: string;
	InitCode: string;
	NoDatabaseNameFits: string;
	ZoneWithoutCode: string;
	AllowanceAtBlock: string;
	ProxyReadingsDisagree: string;
	AuthorizationAllChains: string;
	DelegationAssumed: string;
	OtherEvents: string;
	RegistryUnread: string;
	RunEnvironment: string;
	OrdersRefused: string;
	Precompile: string;
	NoCodeAt: string;
	AuthorizationSigner: string;
	AuthorizationHighS: string;
	SafeSignsMessage: string;
	TrailingBytes: string;
	DutchAuction: string;
	SignerDelegated: string;
	ReadAt: string;
	SourcesFound: string;
	CalledFunction: string;
}

const TEXT = typesetEach({
	en: DETAILS_EN,
	zh: DETAILS_ZH,
	vi: DETAILS_VI,
	ko: DETAILS_KO,
	ja: DETAILS_JA,
	it: DETAILS_IT,
	tr: DETAILS_TR,
	'es-MX': DETAILS_ES_MX,
	fr: DETAILS_FR,
	de: DETAILS_DE,
	id: DETAILS_ID,
	'pt-BR': DETAILS_PT_BR,
	'zh-HK': DETAILS_ZH_HK,
	ru: DETAILS_RU,
	'zh-TW': DETAILS_ZH_TW
} satisfies Record<LangKey, DetailsText>);

type Args = Readonly<Record<string, Arg | undefined>>;
/** A number said in a sentence (a count, a block): grouped the locale's way, its plural readable. */
const count = (n: unknown, intl: string) => ({
	parts: [{ kind: 'text' as const, text: num(n, intl) }],
	count: Number(n)
});

/** One profile field's value, worded from the profile's typed data; null where it holds none. */
function profileValue(
	p: Profile,
	field: ProfileField,
	code: LangKey,
	intl: string,
	ctx?: DetailContext
): string | null {
	const x = TEXT[code];
	const w = x.profile;
	const t = (template: string, args: Args = {}) => say(code, template, args);
	switch (field) {
		case 'Code':
			if (p.delegated_to) return t(w.delegated, { delegate: addr(p.delegated_to) });
			if (p.is_contract === true) return t(w.contract, { bytes: num(p.code_size ?? 0, intl) });
			return p.is_contract === false ? w.account : null;
		case 'Nonce':
			if (p.nonce == null) return null;
			return t(p.is_contract ? w.nonceContract : w.nonceAccount, { n: Number(p.nonce) });
		case 'Balance':
			return p.balance == null
				? null
				: rawAmount(String(p.balance), `0x${'0'.repeat(40)}`, code, intl, ctx);
		case 'Name':
			return p.name ?? null;
		case 'Creation': {
			const c = p.creation;
			if (!c) return null;
			const when =
				c.time != null ? time(c.time, intl) : c.time_utc ? localTimeOf(c.time_utc, intl) : null;
			const parts = [
				t(w.creationTx, { hash: hash(c.transaction) }),
				c.block != null ? t(w.creationBlock, { block: num(c.block, intl) }) : null,
				when,
				c.called ? t(w.creationCalled, { address: addr(c.called) }) : null
			].filter(Boolean);
			return parts.join(x.sep.comma);
		}
		case 'Age':
			return p.age
				? t(w.age, {
						block: num(p.age.at_block, intl),
						days: Number(p.age.days),
						blocks: Number(p.age.blocks)
					})
				: null;
		case 'Deployer':
			return p.deployer ? t(w.deployer, { address: addr(p.deployer) }) : null;
		case 'Transactions':
			return p.transactions == null
				? null
				: p.transactions_at_least
					? t(w.transactionsAtLeast, { n: num(p.transactions, intl) })
					: num(p.transactions, intl);
		case 'FirstTransaction': {
			const f = p.first_transaction;
			if (!f) return w.noFirstTransaction;
			const when = f.time ? localTimeOf(f.time, intl) : null;
			return t(w.firstTransaction, {
				inBlock: f.block != null,
				block: f.block != null ? num(f.block, intl) : undefined,
				hash: hash(f.hash),
				dated: !!when,
				time: when ?? undefined
			});
		}
		case 'Tokens': {
			const tokens = p.tokens;
			if (!tokens) return null;
			if (!tokens.length) return w.noTokens;
			const list = tokens.map((h) => {
				const v = h.decimals != null ? scaled(h.raw, Number(h.decimals)) : null;
				return `${v != null ? exactAmount(v, intl) : num(h.raw, intl)} ${h.symbol ?? addr(h.token)}`;
			});
			return `${list.join(x.sep.list)}${p.more_tokens ? w.moreTokens : ''}`;
		}
		case 'ExplorerMark':
			return p.explorer_mark ? quote(localeOfKey(code) ?? DEFAULT_LOCALE, p.explorer_mark) : null;
		case 'GoPlus': {
			const g = p.goplus as
				| { kind: 'Answered'; flags: { field: string; answer: string }[]; data_source: string[] }
				| { kind: string };
			if (g.kind !== 'Answered' || !('flags' in g)) return null;
			const source = g.data_source.length
				? t(w.goplusSource, { sources: g.data_source.join(x.sep.list) })
				: '';
			if (!g.flags.length) return w.goplusNoFlag;
			const flags = g.flags
				.map((f) =>
					// GoPlus's own answer: quoted in the locale's marks (never by hand in a template).
					t(w.goplusFlag, {
						field: f.field,
						answer: { parts: [{ kind: 'quote', text: f.answer, by: 'GoPlus' }] }
					})
				)
				.join(x.sep.list);
			return t(w.goplus, { flags, source: own(source) });
		}
		default:
			return unhandled(field, null);
	}
}

/**
 * What a typed detail shows only on asking: the providers' own messages, each attributed to its
 * endpoint and quoted — third parties' text, never Elume's sentence.
 */
export function detailMore(d: StatementDetail, code: LangKey): string[] {
	if (d.kind !== 'EarlierInBlock') return [];
	return (d.refusals ?? []).map((r) => {
		// Its JSON-RPC error code, where it gave one (core round 23).
		const c = r.code != null ? String(r.code) : null;
		return say(code, TEXT[code].more, {
			endpoint: r.endpoint,
			coded: c != null,
			code: c ?? undefined,
			message: r.message
		});
	});
}

/** A typed detail, worded: every variant in every locale (a new one is a type error). */
export function detailText(
	d: StatementDetail,
	code: LangKey,
	intl: string,
	ctx?: DetailContext
): string {
	const x = TEXT[code];
	const t = (template: string, args: Args = {}) => say(code, template, args);
	const list = (xs: readonly string[]) => xs.map(addr).join(x.sep.list);
	switch (d.kind) {
		case 'SignInUriHost':
			return t(x.SignInUriHost, { domain: d.domain, uri: d.uri, host: d.uri_host });
		case 'SignInResourceHosts':
			return t(x.SignInResourceHosts, { domain: d.domain, hosts: list(d.hosts) });
		case 'SignInNoExpiry':
			return x.SignInNoExpiry;
		case 'SignInLongExpiry': {
			const b = d.expires_unix != null ? time(d.expires_unix, intl) : d.expires_at;
			// No Issued At (core round 23): the span is measured from the block read and its time.
			if (!d.issued_at && d.from_block != null)
				return t(x.SignInLongExpiryFromBlock, {
					block: num(d.from_block, intl),
					dated: d.from_block_unix != null,
					time: d.from_block_unix != null ? time(d.from_block_unix, intl) : undefined,
					expires: String(b)
				});
			const a = d.issued_unix != null ? time(d.issued_unix, intl) : d.issued_at;
			return t(x.SignInLongExpiry, { issued: String(a), expires: String(b) });
		}
		case 'TypedDataOtherChain':
			return t(x.TypedDataOtherChain, {
				request: String(d.request_chain),
				domain: String(d.domain_chain)
			});
		case 'PastDeadline':
			return t(x.PastDeadline, {
				forToken: !!d.token,
				token: d.token ? addr(d.token) : undefined,
				deadline: time(d.deadline_unix, intl),
				block: num(d.block, intl),
				blockTime: time(d.block_unix, intl)
			});
		case 'DelegatecallTargets':
			return t(x.DelegatecallTargets, { targets: list(d.targets) });
		case 'InitCode':
			return t(x.InitCode, { bytes: num(d.bytes, intl) });
		case 'NoDatabaseNameFits':
			return t(x.NoDatabaseNameFits, {
				n: count(d.candidates, intl),
				selector: d.selector
			});
		case 'ZoneWithoutCode': {
			const head = t(x.ZoneWithoutCode, { zone: addr(d.zone), block: num(d.block, intl) });
			// Worded per Seaport version (core round 23): 1.1 exempts the offerer, 1.4 and later only
			// the zone calling itself (their published code).
			const v = d.seaport;
			if (!v) return head;
			return v === '1.1'
				? t(x.ZoneSeaport11, { head: own(head) })
				: t(x.ZoneSeaport, { head: own(head), version: v });
		}
		case 'AllowanceAtBlock': {
			// Who may spend: a name or the core's word for it (its message), else an address.
			const m = (d as { spender_msg?: Msg | null }).spender_msg;
			const spender = m ? own(msgText(m, code, intl)) : addr(d.spender);
			return t(x.AllowanceAtBlock, {
				block: num(d.block, intl),
				spender,
				token: addr(d.token),
				amount: num(d.amount_raw, intl),
				expires: d.expiration_unix != null,
				time: d.expiration_unix != null ? time(d.expiration_unix, intl) : undefined
			});
		}
		case 'ProxyReadingsDisagree':
			return t(x.ProxyReadingsDisagree, {
				channel: d.channel,
				kind: d.channel_kind,
				implementations: list(d.channel_implementations),
				own: d.elume_implementation ? addr(d.elume_implementation) : own(x.proxyNone),
				atBlock: d.elume_block != null,
				block: d.elume_block != null ? num(d.elume_block, intl) : undefined,
				when: own(x.proxyWhen[d.when.kind] ?? '')
			}).trim();
		case 'EarlierInBlock': {
			// Typed refusals (core round 21d): each endpoint and what it refused, in this locale's
			// words; the provider's own message only on asking (`detailMore`).
			const refused = (d.refusals ?? [])
				.map((r) =>
					t(x.refusalOf, {
						endpoint: r.endpoint,
						refusal: own(x.refusal[r.kind.kind] ?? r.kind.kind)
					})
				)
				.join(x.sep.clause);
			const what =
				d.accounts != null || d.storage_slots != null
					? t(x.earlierWhat, {
							accounts: Number(d.accounts ?? 0),
							slots: Number(d.storage_slots ?? 0)
						})
					: '';
			const n = num(d.transactions, intl);
			const block = num(d.block, intl);
			return d.applied
				? t(x.EarlierApplied, { block, n, what: own(what) })
				: t(x.EarlierNotApplied, {
						block,
						n,
						why: pick(refused ? 'refused' : d.why_not ? 'node' : 'none'),
						refused: refused ? own(refused) : undefined,
						node: d.why_not ?? undefined
					});
		}
		// Core round 21b: a bare EIP-7702 authorization, assumed delegations, other logs, the registry.
		case 'AuthorizationAllChains':
			return t(x.AuthorizationAllChains, { delegate: addr(d.delegate) });
		case 'AuthorizationNonce': {
			const at = d.block != null ? t(x.nonceAt, { block: num(d.block, intl) }) : '';
			const current = d.current != null ? num(d.current, intl) : String(null);
			// The tuple's nonce as signed (hex in the request): its decimal value.
			const signed = /^0x[0-9a-fA-F]+$/.test(d.signed)
				? num(BigInt(d.signed).toString(), intl)
				: num(d.signed, intl);
			// A chain-0 authorization (core round 23): its standing holds on the chain read only.
			const chain = d.on_chain != null ? t(x.nonceOnChain, { chain: num(d.on_chain, intl) }) : '';
			const standing = x.nonceStanding[d.standing.kind];
			const said =
				standing != null ? t(standing, { signed, atBlock: !!at, at: own(at), current }) : signed;
			return `${said}${chain}`;
		}
		case 'DelegationAssumed':
			return t(x.DelegationAssumed, { delegate: addr(d.delegate) });
		case 'OtherEvents':
			return t(x.OtherEvents, { n: count(d.logs, intl) });
		case 'RegistryUnread':
			return t(x.RegistryUnread, { reason: d.reason });
		// Core round 21c: what the run does not model (fees, nonce, block), and a delegate probed.
		case 'RunEnvironment': {
			const header = d.own_header
				? x.envOwnHeader
				: t(x.envShifted, { seconds: num(d.time_shift_seconds ?? 0, intl) });
			// The hard fork's name, as an identifier: "Prague".
			const rules = d.rules.charAt(0).toUpperCase() + d.rules.slice(1).toLowerCase();
			const other = d.rules_are_ethereums ? t(x.envEthereums, { chain: String(d.chain) }) : '';
			return t(x.RunEnvironment, { header: own(header), rules, other: own(other) });
		}
		case 'OrdersRefused': {
			// The addresses the delegate's code names are always tried too. `named_controllers_tried`
			// (the core's name): they were, and the account refused every one of them: "nor for the
			// n addresses …". When it did obey one of them, that is a finding of its own, and this
			// refusal is said of other addresses only.
			const named =
				d.named_controllers > 0 && d.named_controllers_tried
					? t(x.ordersNamed, { n: count(d.named_controllers, intl) })
					: '';
			return t(x.OrdersRefused, { tried: d.tried.join(x.sep.list), named: own(named) });
		}
		// New in the core (ui22, minimal words): a precompile at the address.
		case 'Precompile':
			return t(x.Precompile, { address: addr(d.address), name: d.name });
		case 'NoCodeAt':
			return t(x.NoCodeAt, {
				address: addr(d.address),
				block: num(d.block, intl),
				// The role in the locale's words (its message, else the titles' table): never the core's
				// English word inside another language's sentence.
				role: own(
					(d as { role_msg?: Msg | null }).role_msg
						? msgText((d as { role_msg: Msg }).role_msg, code, intl)
						: coreTitle(d.role, code, intl).text
				)
			});
		// Core round 23: who signed an EIP-7702 authorization, and in what form.
		case 'AuthorizationSigner': {
			const who =
				d.is_sender === true ? x.signerIsSender : d.is_sender === false ? x.signerNotSender : '';
			const form = x.signerForm[d.form.kind];
			return t(x.AuthorizationSigner, {
				signer: addr(d.signer),
				who: own(who),
				form: own(form != null ? t(form, { v: 'v' in d.form ? String(d.form.v) : '' }) : '')
			});
		}
		case 'AuthorizationHighS':
			return t(x.AuthorizationHighS, {
				index: String(d.index),
				signer: addr(d.signer),
				given: !!d.in_transaction
			});
		case 'SafeSignsMessage':
			return t(x.SafeSignsMessage, {
				safe: addr(d.safe),
				bytes: num(d.message_bytes, intl),
				hash: hash(d.message_hash),
				mayBeHash: !!d.may_be_hash
			});
		case 'TrailingBytes':
			return t(x.TrailingBytes, { bytes: num(d.bytes, intl) });
		case 'DutchAuction': {
			const amt = (raw: string) => rawAmount(raw, d.token, code, intl, ctx);
			const span = {
				start: time(d.start_unix, intl),
				end: time(d.end_unix, intl),
				startAmount: amt(d.start_raw),
				endAmount: amt(d.end_raw),
				zero: !!d.falls_to_zero
			};
			// The chain view: the amount at the block read.
			if (d.at_block != null && d.now_raw != null)
				return t(x.DutchAuctionAt, {
					...span,
					now: amt(d.now_raw),
					block: num(d.at_block, intl),
					dated: d.block_unix != null,
					time: d.block_unix != null ? time(d.block_unix, intl) : undefined
				});
			return t(x.DutchAuction, { ...span, item: String(d.item) });
		}
		case 'ProceedsShare': {
			// The signer's share, said to the signer; of a mined order, the sender's.
			const who = pick(perspectiveOf(ctx?.report));
			const each = d.outputs.map((o) => {
				const mine =
					o.to_signer_raw === '0'
						? t(x.proceedsNone, { who })
						: t(x.proceedsSome, {
								who,
								amount: rawAmount(o.to_signer_raw, o.token, code, intl, ctx)
							});
				return t(x.proceedsEach, {
					other: rawAmount(o.to_other_raw, o.token, code, intl, ctx),
					recipient: addr(o.recipient),
					share: percent(o.basis_points, intl),
					mine: own(mine)
				});
			});
			const listed = own(each.join(x.sep.clause));
			return t(d.material ? x.ProceedsMaterial : x.ProceedsFee, { list: listed, who });
		}
		case 'SignerDelegated':
			return t(x.SignerDelegated, {
				account: addr(d.account),
				delegate: addr(d.delegate),
				atBlock: d.block != null,
				block: d.block != null ? num(d.block, intl) : undefined
			});
		case 'ProfileRow':
		case 'ProfileGap': {
			const p = profileOf(ctx?.report, d.address, d.deployer);
			const field = d.field.kind;
			const name = own(x.field[field]);
			const whose = own(d.deployer ? t(x.profile.deployerOf, { address: addr(d.address) }) : '');
			if (d.kind === 'ProfileGap') {
				const gap = p?.gaps.find((g) => g.field.kind === field);
				const why = gap ? GAP_REASON_WORDS[code][gap.reason.kind] : null;
				// Without its profile (a report without it): the core's sentence.
				if (!why) return '';
				return t(x.profile.gap, { whose, name, why: own(why) });
			}
			const v = p ? profileValue(p, field, code, intl, ctx) : null;
			if (v == null) return '';
			// The age and the deployer have rows of their own, titled by them: not said twice.
			const titled = field === 'Age' || field === 'Deployer';
			return titled && !d.deployer ? v : t(x.profile.row, { whose, name, value: own(v) });
		}
		case 'ReadAt': {
			const block = num(d.block, intl);
			const h = own(d.hash ? t(x.readHash, { hash: hash(d.hash) }) : '');
			const chain = own(d.chain != null ? t(x.readChain, { chain: num(d.chain, intl) }) : '');
			if (d.before_tx) {
				const tx = hash(d.before_tx);
				const i = d.tx_index != null ? Number(d.tx_index) : null;
				const next = num(Number(d.block) + 1, intl);
				// The transaction's place in its block: its index, or (`nth`) its count from one.
				const position = word({
					base: num(i ?? 0, intl),
					forms: { nth: num((i ?? 0) + 1, intl) }
				});
				if (i === 0) return t(x.ReadAtFirst, { block, h, chain, tx });
				if (d.earlier_applied === true)
					return t(x.ReadAtApplied, { tx, next, position, chain, block });
				return t(x.ReadAtNotApplied, {
					block,
					h,
					chain,
					tx,
					next,
					position,
					indexed: i != null,
					index: i != null ? num(i, intl) : undefined
				});
			}
			return t(x.ReadAt, { block, h, chain, latest: !!d.latest });
		}
		case 'SourceChannels': {
			const said = d.channels.map((c) => {
				const w = x.channel[c.kind.kind];
				const what = w != null ? t(w, { said: !!c.text, text: c.text ?? undefined }) : c.kind.kind;
				return t(x.channelOf, { channel: c.channel, what: own(what) });
			});
			return `${said.join(' · ')}${today(ctx, code)}`;
		}
		case 'SourcesFound':
			return t(x.SourcesFound, {
				channel: d.channel,
				contract: d.contract,
				language: d.language,
				compiler: d.compiler,
				today: own(today(ctx, code))
			});
		case 'CalledFunction': {
			const whose = own(
				d.in_implementation ? x.calledWhose.implementation : x.calledWhose.contract
			);
			if (d.reproduced) return t(x.CalledReproduced, { signature: d.signature, whose });
			return t(x.CalledFunction, {
				signature: d.signature,
				whose,
				selector: d.selector,
				channel: d.channel ?? own(x.channelUnnamed)
			});
		}
		case 'ArgumentsDecoded':
			if (d.reproduced) return x.DecodedReproduced;
			return t(x.Decoded, { channel: d.channel ?? own(x.channelUnnamed) });
		default:
			return unhandled(d, '');
	}
}

/**
 * Statements whose detail is fixed text (no values of the request), per locale by title (each
 * locale's `fixed`); the core's English (`details.en.ts`) is what a sentence is matched against.
 */
export const FIXED_DETAILS: Record<string, Record<LangKey, string>> = Object.fromEntries(
	Object.keys(DETAILS_EN.fixed).map((title) => [
		title,
		Object.fromEntries(
			(Object.keys(TEXT) as LangKey[]).map((k) => [
				k,
				(TEXT[k].fixed as Record<string, string>)[title]
			])
		) as Record<LangKey, string>
	])
);
// The same finding about a proxy's implementation ("Implementation: No verified sources").
FIXED_DETAILS['Implementation: No verified sources'] = FIXED_DETAILS['No verified sources'];

/** A statement's detail in this locale: typed, else a fixed one by title, else null (the core's). */
export function detailOf(
	title: string,
	value: string | null,
	typed: StatementDetail | null | undefined,
	code: LangKey,
	intl: string,
	report?: Report | null
): string | null {
	// A typed detail the shell cannot word without what it points to (a profile not in the report)
	// is the core's sentence ('').
	if (typed) return detailText(typed, code, intl, { report, value }) || null;
	// The core's own language: its sentence as it is.
	if (readsCoreLanguage(code)) return null;
	const fixed = FIXED_DETAILS[title];
	// The core writes "'" or "’" in its sentences: compared without that difference.
	const same = (a: string, b: string) => a.replace(/[’']/g, "'") === b.replace(/[’']/g, "'");
	return fixed && value && same(fixed.en, value) ? (fixed[code] ?? null) : null;
}

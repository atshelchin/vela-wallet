/**
 * The brief's sentences, language-neutral: for each line, caption and condition, which template
 * of the locale's table (`words.<key>.ts`) says it and with which values (the `Bag`'s, taken in
 * the same order for every locale, so every locale's captions are the same captions). The locale's
 * templates choose the words, the word order and the grammar; this code never builds a sentence
 * of any language. A template with a perspective selector (`{@who|signer:…|observer:…}`) says it
 * to the one about to sign or of a transaction already sent; no text is rewritten afterwards.
 *
 * Adding a locale needs nothing here: a `words.<key>.ts` of the same shape (`templates.ts`).
 */
import type { Declaration, Inference } from '#lib/core/inspect.ts';
import { cite, own, pick, say, type Arg } from '#lib/locale/text/say.ts';
import type { Filled } from '#lib/locale/text/template.ts';
import { intlOfKey, rowOfKey, type LangKey } from '#lib/locale/registry.ts';
import { punctuated } from '#lib/locale/text/typeset.ts';
import { coreTitle } from './titles/index.ts';
import { leadOf, onNoList } from './declared.ts';
import { unhandled, wordOf } from './never.ts';
import { BRIEF_TEMPLATES, type BriefTemplates } from './templates.ts';
import type {
	AllowanceSaid,
	Bag,
	BriefWords,
	ComparedSaid,
	ControlWriteSaid,
	InnerCallSaid,
	Template
} from './types.ts';

export type Perspective = 'signer' | 'observer';

type Args = Readonly<Record<string, Arg | undefined>>;

/** A count as the bag holds it ("3", "1,697"): shown as it is, selected by its number. */
const num = (v: string | number): Filled => ({
	parts: [{ kind: 'text', text: String(v) }],
	count: Number(String(v).replace(/[^\d.-]/g, ''))
});

const cache = new Map<string, BriefWords>();

/** A short address as the brief shows it ("0x1234…abcd"), alone or inside a phrase. */
const SHORT_ADDRESS = /^0x[0-9a-fA-F]{2,10}…[0-9a-fA-F]{2,10}$/;
const HAS_ADDRESS = /0x[0-9a-fA-F]{2,10}…[0-9a-fA-F]{2,10}/;

/** The brief's words in a served locale, for the signer or for an observer of a sent transaction. */
export function briefWords(key: LangKey, perspective: Perspective = 'signer'): BriefWords {
	const id = `${key}|${perspective}`;
	let w = cache.get(id);
	if (!w) cache.set(id, (w = build(key, perspective)));
	return w;
}

function build(key: LangKey, perspective: Perspective): BriefWords {
	const T: BriefTemplates = BRIEF_TEMPLATES[key];
	const intl = intlOfKey(key);
	const jpan = rowOfKey(key).script === 'Jpan';
	const who = pick(perspective);
	/** A template, said: the perspective always given (a template selects on it or not). */
	const s = (t: string, a: Args = {}): string => say(key, t, { who, ...a });
	/** A third party's words, as the renderer quotes them (the locale's marks). */
	const quoted = (text: string, by: string) => ({ parts: [{ kind: 'quote' as const, text, by }] });
	/**
	 * What kind of party a value is, for a template to select on (`{to|address:…|you:…|other:…}`):
	 * a bare short address, an account named with its own head noun ("the Safe 0x…"), the signer
	 * ("you"), a phrase that names no one ("an address the request does not name"), else a name
	 * (a protocol's, an ENS name). Each locale puts the head noun its grammar needs, or none.
	 */
	const partyKind = (t: string): string =>
		t === youWord || t === yourAccount
			? 'you'
			: SHORT_ADDRESS.test(t)
				? 'address'
				: HAS_ADDRESS.test(t)
					? 'account'
					: t === noone || t === thisSafe || t === thisAccountWord
						? 'phrase'
						: 'name';
	/** A value the locale's own words made (a phrase of this table): may start a sentence. */
	const o = (t: string | undefined | null): Filled | undefined =>
		t == null ? undefined : { ...own(t), key: partyKind(t) };
	/** The locale's own words standing for a party it does not name ("a site", "another address"). */
	const phrase = (t: string): Filled => ({ ...own(t), key: 'phrase' });
	/** A list's title in the locale's words, where its table names the list. */
	const listName = (title: string) =>
		(T.listNames as Readonly<Record<string, string>>)[title] ?? title;
	const knownList = (title: string) => Object.prototype.hasOwnProperty.call(T.listNames, title);
	const noone = s(T.w.noone);
	const tokens = s(T.w.tokens);
	const youWord = s(T.w.you);
	const yourAccount = s(T.w.yourAccount);
	const thisSafe = s(T.w.thisAccount, { safe: true });
	const thisAccountWord = s(T.w.thisAccount, { safe: false });
	/** A party, or "an address the request does not state" (the locale's own words). */
	const party = (v: string | undefined): Filled =>
		v === undefined ? { ...own(noone), key: 'phrase' } : { ...cite(v), key: partyKind(v) };
	/**
	 * Names joined as the locale joins a list of nouns (`Intl.ListFormat`: "a, b and c", "a、b和c",
	 * Spanish "a e i…" before an i- sound).
	 */
	const and = (list: string[]): string =>
		list.length > 1
			? new Intl.ListFormat(intl, { type: 'conjunction' }).format(list)
			: (list[0] ?? '');
	/** Items joined by the locale's separator for this kind of list. */
	/** A separator as the page shows it (French: a narrow no-break space before `;`). */
	const sepText = (x: string) => {
		const before = rowOfKey(key).spaceBefore;
		return Object.keys(before).length ? punctuated(x, before) : x;
	};
	const join = (list: string[], sep: string | { sep: string; last: string }) =>
		typeof sep === 'string'
			? list.join(sepText(sep))
			: list.length > 1
				? s(sep.last, { head: o(list.slice(0, -1).join(sep.sep)), last: o(list.at(-1)!) })
				: (list[0] ?? '');
	/** About how long between two unix times ("4 hours", "3 days"): `Intl`'s unit, the locale's spacing. */
	const span = (from?: number, to?: number): string | undefined => {
		if (from == null || to == null || to < from) return undefined;
		const m = Math.round((to - from) / 60);
		const h = Math.round(m / 60);
		const [n, unit] =
			m < 60 ? [Math.max(m, 1), 'minute'] : h < 48 ? [h, 'hour'] : [Math.round(h / 24), 'day'];
		const parts = new Intl.NumberFormat(intl, {
			style: 'unit',
			unit,
			unitDisplay: 'long',
			useGrouping: 'always'
		})
			.formatToParts(n)
			// Japanese writes a number against its unit ("4時間"); Intl puts a space between.
			.filter((p) => p.value && !(jpan && p.type === 'literal' && /^\s+$/.test(p.value)))
			.map((p) => ({ kind: 'text' as const, text: p.value }));
		return s('{d}', { d: { parts } });
	};
	const give = (b: Bag, total = true) =>
		b.take('Amount.Give') ?? (total ? b.take('Amount.Total') : undefined) ?? b.take('Asset.Give');
	const get = (b: Bag, total = false) =>
		b.take('Amount.Get') ?? (total ? b.take('Amount.Total') : undefined) ?? b.take('Asset.Get');
	/** Whose an asset is: the account named, else the signer ("you", "your"). */
	const ownerArgs = (b: Bag, k: Parameters<Bag['owner']>[0]) => {
		const ow = b.owner(k);
		return { owned: ow !== undefined, owner: o(ow ?? '') };
	};

	const balanceAt = (a: string, ow: string | undefined, all: boolean) =>
		s(T.w.balanceAt, { at: a, owned: ow !== undefined, owner: o(ow ?? ''), all });

	const allow = (
		b: Bag,
		how: 'unlimited' | 'upTo' | 'all' | 'once' | 'revoke',
		sp: string | undefined
	) => {
		const t = T.allow;
		const whom = party(sp);
		const unl = b.unlimited('Amount.Permitted');
		const amt = b.take('Amount.Permitted');
		// "All" only where the grant is unlimited: an `upTo` grant with no amount stated is not.
		const all = how !== 'upTo' || (!!amt && unl);
		// A token with no name: "all of your tokens at 0x…", never "all the token at 0x…".
		const at = b.unnamed('Asset.Permitted');
		const sym = b.sym('Asset.Permitted');
		const said = b.take('Asset.Permitted');
		const asset = o(said ?? tokens);
		const ow = b.owner('Asset.Permitted');
		const balance = at ? o(balanceAt(at, ow, all)) : undefined;
		// The asset's symbol alone and whose it is, for a template that puts its own words between
		// them ("tous vos USDT", "tutti i tuoi USDT"): `{asset}` already carries its owner.
		const whose =
			ow !== undefined ? 'owned' : said !== undefined && said !== sym ? 'yours' : 'none';
		const a = {
			whom,
			asset,
			sym: o(sym ?? tokens),
			whose: pick(whose),
			owned: ow !== undefined,
			owner: o(ow ?? ''),
			unnamed: !!at,
			balance,
			amount: amt
		};
		switch (how) {
			case 'unlimited':
			case 'upTo':
				// `unlimitedCapped`: the core names the grant unlimited (AllowUnlimited) but its amount
				// carries a cap (not flagged unlimited): an unlimited amount in effect, up to that cap.
				// (The core picks AllowUnlimited from the same amount's flag, so this is rare.)
				return amt && !unl
					? s(how === 'upTo' ? t.upToCapped : t.unlimitedCapped, {
							...a,
							...ownerArgs(b, 'Asset.Permitted')
						})
					: s(how === 'upTo' ? t.upToAll : t.unlimitedAll, { ...a, hasAmount: !!amt });
			case 'all':
				if (amt && !unl) b.note(s(t.allNote, a));
				return s(t.all, a);
			case 'once':
				return amt
					? unl
						? s(t.onceAny, a)
						: s(t.onceUpTo, { ...a, ...ownerArgs(b, 'Asset.Permitted') })
					: s(t.once, a);
			case 'revoke':
				if (amt) b.note(s(t.revokeNote, a));
				return s(t.revoke, a);
		}
	};

	/** Whose account a control line is about: the core's Account.Owner, else the line's AssetsBelongTo. */
	const whoseAccount = (b: Bag) => b.take('Account.Owner') ?? b.account;
	/** An overview's control line: its account as `Account.Owner` names it (never "your account" for a Safe). */
	const owned =
		(t: Template): Template =>
		(b) =>
			t({ ...b, account: whoseAccount(b) });

	/** The run's changes, as the line types them, else the core's `Text.Change`. */
	const changeList = (b: Bag) => {
		const bal = b.all('Balance');
		const unread = b.all('BalanceUnread').map((x) => s(T.run.unread, { token: x }));
		if (!bal.length && !unread.length) return b.all('Text.Change');
		b.all('Text.Change');
		return [...bal, ...unread];
	};
	/** The run's balance changes, as captions. */
	const balances = (b: Bag) => {
		const c = changeList(b);
		const n = b.take('Count.Changes');
		if (c.length) b.note(s(T.run.balances, { list: o(join(c, T.join.changes)) }));
		if (n && n !== '0' && Number(n) > c.length) b.note(s(T.run.changesInAll, { n: num(n) }));
	};
	/** "the Safe 0x…’s implementation changes from A to B": whose from Account.Owner. */
	const controlChanges = (b: Bag) => {
		const ws = b.writes();
		const ow = b.take('Account.Owner');
		if (ow && !ws.some((x) => x.account === ow)) b.note(s(T.run.changesIn, { owner: o(ow) }));
		balances(b);
		return ws.length
			? join(
					ws.map((x) => w.controlWrite(x)),
					T.join.writes
				)
			: s(T.run.controlAny);
	};
	/** "grant in effect: unlimited USDC to 0x9Eb5…". */
	const grant = (b: Bag) => {
		const sp = b.party('Party.Spender', 'Party.Operator');
		const unl = b.unlimited('Amount.Permitted');
		const at = b.unnamed('Asset.Permitted');
		const sym = at ? w.tokensAt(at) : b.sym('Asset.Permitted');
		const amt = b.take('Amount.Permitted');
		const n = b.take('Count.Members');
		if (n) b.note(s(T.run.grants, { n: num(n) }));
		balances(b);
		return s(T.run.grant, {
			unlimited: unl,
			unnamed: !!at,
			symbol: o(sym ?? ''),
			hasSymbol: sym !== undefined,
			amount: o(amt ?? ''),
			hasAmount: amt !== undefined,
			spender: sp,
			hasSpender: !!sp
		});
	};
	/** "Allowance revoked: 0x8787… can no longer spend LBTC"; the allowance read back in a caption. */
	const revoked = (b: Bag) => {
		const sp = b.party('Party.Spender', 'Party.Operator');
		const sym = b.sym('Asset.Permitted') ?? b.sym('Asset.Give');
		const amt = b.take('Amount.Permitted');
		if (amt) b.note(s(T.run.readBack, { amount: amt }));
		const n = b.take('Count.Members');
		if (n) b.note(s(T.run.revocations, { n: num(n) }));
		balances(b);
		return s(T.run.revoked, {
			spender: sp ?? undefined,
			hasSpender: !!sp,
			symbol: sym,
			hasSymbol: !!sym
		});
	};
	/** An EIP-3009 authorization's nonce state, as a caption: unused, already used, or not determined. */
	const nonceState = (b: Bag) => {
		const n = b.take('AuthorizationNonce');
		const used = b.nonceUsed();
		if (n !== undefined)
			b.note(
				s(T.run.nonce, { n, used: pick(used === true ? 'yes' : used === false ? 'no' : 'unknown') })
			);
	};
	/** Who pays whom when an order is filled: some to the signer, the rest elsewhere. */
	const consideration = (b: Bag) => {
		const n = b.take('Count.Consideration');
		const toYou = b.take('Count.ConsiderationToOfferer');
		const toOthers = b.take('Count.ConsiderationToOthers');
		const split = [
			toYou && s(T.order.toYou, { n: num(toYou) }),
			toOthers && s(T.order.toOthers, { n: num(toOthers) })
		]
			.filter(Boolean)
			.join(s(T.join.split));
		if (n) b.note(s(T.order.pays, { n: num(n), split: o(split), hasSplit: !!split }));
		else if (split) b.note(s(T.order.paysSplit, { split: o(split) }));
	};

	/** The signer's words: what a line means, when opened, is said in one voice for every reader. */
	const sw = (): BriefWords => (perspective === 'signer' ? w : briefWords(key, 'signer'));
	const L = T.line;
	const line: BriefWords['line'] = {
		AllowUnlimited: (b) => allow(b, 'unlimited', b.party('Party.Spender')),
		AllowUpTo: (b) => allow(b, 'upTo', b.party('Party.Spender')),
		AllowAll: (b) => allow(b, 'all', b.party('Party.Operator')),
		AllowOnce: (b) => allow(b, 'once', b.party('Party.Spender')),
		Revoke: (b) => allow(b, 'revoke', b.party('Party.Spender', 'Party.Operator')),
		SendAsset: (b) => {
			const ow = b.owner('Asset.Give');
			const what = o(give(b) ?? s(T.w.assets));
			const to = party(b.party('Party.Recipient'));
			return s(L.SendAsset, { owned: ow !== undefined, owner: o(ow ?? ''), what, to });
		},
		ReceiveAsset: (b) => {
			const what = o(get(b, true) ?? s(T.w.assets));
			const from = b.party('Party.Sender');
			return s(L.ReceiveAsset, { what, from, hasFrom: !!from });
		},
		Swap: (b) => {
			const g = o(give(b, false) ?? s(T.w.assets));
			const r = o(get(b) ?? s(L.SwapOther));
			const via = b.party('Party.Via');
			if (via) b.note(s(L.SwapVia, { via }));
			return s(L.Swap, { give: g, get: r });
		},
		Order: (b) => {
			const g = o(give(b) ?? s(T.w.assets));
			const r = get(b);
			return s(L.Order, { give: g, get: o(r ?? ''), hasGet: !!r });
		},
		OrderMany: (b) => {
			const items = b.take('Count.Items');
			const kinds = b.take('Count.Collections');
			const what =
				items && kinds
					? s(L.OrderManyItemsFrom, { items: num(items), kinds: num(kinds) })
					: items
						? s(L.OrderManyItems, { items: num(items) })
						: (give(b) ?? s(T.w.assets));
			if (items) {
				const among = b.take('Asset.Give');
				if (among) b.note(s(L.OrderManyAmong, { asset: o(among) }));
			}
			const r = get(b);
			return s(L.OrderMany, { what: o(what), get: o(r ?? ''), hasGet: !!r });
		},
		// Whose control: the account the line names, else the contract it hands over (`Party.Target`,
		// the Radiant shape), never the signing account by default (core round 26).
		HandControl: (b) => {
			const whose = b.take('Account.Owner') ?? b.party('Party.Target') ?? b.account;
			return s(L.HandControl, {
				whose: o(whose ?? ''),
				hasWhose: whose !== undefined,
				to: party(b.party('Party.Controller'))
			});
		},
		NameDelegate: (b) => {
			// A signed grant (core round 23): whose account (`Account.Owner`), and an Aave credit
			// delegation's amount (raw units of the debt token: its `RawUnits` condition says so).
			const whose = b.take('Account.Owner') ?? b.account;
			const amt = b.take('Amount.Give');
			const c = party(b.party('Party.Controller'));
			const scope = b.take('Party.Scope');
			return s(L.NameDelegate, {
				controller: c,
				whose: o(whose ?? ''),
				hasWhose: whose !== undefined,
				scope: o(scope ?? ''),
				hasScope: scope !== undefined,
				amount: amt,
				hasAmount: !!amt
			});
		},
		DelegateAccount: (b) => {
			const whose = o(b.take('Account.Owner') ?? b.account ?? s(L.DelegateAccountThis));
			// The delegate it replaces (core round 23): the account runs that code until then.
			const before = b.party('Party.PreviousDelegate');
			const delegate = party(b.party('Party.Delegate'));
			const n = b.take('Count.Members');
			return s(L.DelegateAccount, {
				whose,
				delegate,
				n: n === undefined ? undefined : num(n),
				hasN: !!n,
				before,
				hasBefore: !!before
			});
		},
		// EIP-3009: a signed transfer authorization, and its cancellation.
		AuthorizeTransfer: (b) => {
			const g = give(b, false);
			const to = party(b.party('Party.Recipient'));
			const ow = b.take('Account.Owner');
			const until = b.take('Time.UsableUntil');
			const by = b.party('Party.Caller');
			nonceState(b);
			return s(L.AuthorizeTransfer, {
				give: o(g ?? ''),
				hasGive: !!g,
				owner: o(ow ?? ''),
				hasOwner: !!ow,
				to,
				until,
				ends: !!(until && !/never/i.test(until)),
				by,
				hasBy: !!by
			});
		},
		CancelAuthorization: (b) => {
			nonceState(b);
			return s(L.CancelAuthorization);
		},
		// Typed data Elume has no reading for, to a contract with code: what is known, no more.
		SignForContract: (b) => {
			const t = b.take('Text.PrimaryType');
			const v = b.party('Party.Verifier', 'Party.Target');
			return s(L.SignForContract, { type: t, hasType: !!t, verifier: v, hasVerifier: !!v });
		},
		// A Safe's SafeMessage: once enough owners sign, the Safe answers for it (ERC-1271).
		ApproveSafeMessage: (b) => {
			const v = b.party('Party.Verifier', 'Party.Target');
			const t = b.take('Count.Threshold');
			const n = b.take('Count.Owners');
			const pt = b.take('Text.PrimaryType');
			return s(L.ApproveSafeMessage, {
				safe: v,
				named: !!(v && v !== 'Safe'),
				type: pt,
				hasType: !!(pt && pt !== 'SafeMessage'),
				threshold: t === undefined ? undefined : num(t),
				hasThreshold: !!t,
				owners: n === undefined ? undefined : num(n),
				hasOwners: !!n
			});
		},
		DescribedMessage: (b) => {
			const d = b.described();
			const v = b.party('Party.Verifier', 'Party.Target');
			const pt = b.take('Text.PrimaryType');
			const a = { verifier: v, hasVerifier: !!v, type: pt, hasType: !!pt };
			if (!d) return s(L.DescribedMessageUnread, a);
			b.note(w.describedBy(d.owner, d.attested));
			if (pt) b.note(s(L.PrimaryTypeNote, a));
			return s(L.DescribedMessage, { ...a, title: d.title });
		},
		// Value sent to a precompile (core round 23): the point, with what is sent.
		ValueToPrecompile: (b) => {
			const what = o(give(b, false) ?? s(L.ValueWord));
			return s(L.ValueToPrecompile, { what, precompile: party(b.take('Precompile')) });
		},
		Precompile: (b) => s(L.Precompile, { precompile: party(b.take('Precompile')) }),
		RunCodeAs: (b) => {
			// Read in the same order for every locale: the account, the code, what is sent with it.
			const whose = b.account;
			const code = party(b.party('Party.Target'));
			const g = give(b, false);
			if (g) b.note(s(L.RunCodeAsWithNote, { give: o(g) }));
			return s(L.RunCodeAs, {
				whose: o(whose ?? ''),
				hasWhose: whose !== undefined,
				code,
				give: o(g ?? ''),
				hasGive: !!g
			});
		},
		CallAs: (b) => {
			const whose = b.account;
			const to = party(b.party('Party.Target'));
			const g = give(b, false);
			return s(L.CallAs, {
				whose: o(whose ?? ''),
				hasWhose: !!whose,
				to,
				give: o(g ?? ''),
				hasGive: !!g
			});
		},
		CallUnknown: (b) => s(L.CallUnknown, { to: party(b.party('Party.Target')) }),
		CallFunction: (b) => {
			const fn = b.take('Text.Function');
			const to = party(b.party('Party.Target'));
			return s(L.CallFunction, { fn, hasFn: !!fn, to });
		},
		Deploy: (b) => {
			const p = b.party('Party.Target');
			return s(L.Deploy, { target: p, hasTarget: !!p });
		},
		// A sign-in whose URI is on another host: both named (the domain shown, the session's host).
		SignIn: (b) => {
			const site = b.party('Party.Site');
			const host = b.take('Text.UriHost');
			return s(L.SignIn, {
				site: site ?? phrase(s(L.SignInSite)),
				host,
				hasHost: !!host
			});
		},
		SignMessage: (b) => {
			// Never "it moves nothing": a contract (a Safe, an ERC-1271 account) may accept it.
			b.note(s(L.SignMessageNote));
			const p = b.party('Party.Verifier', 'Party.Target');
			return s(L.SignMessage, { verifier: p, hasVerifier: !!p });
		},
		SignRawHash: (b) => {
			b.note(s(L.SignRawHashNote));
			return s(L.SignRawHash);
		},
		Hook: (b) => s(L.Hook, { target: party(b.party('Party.Target')) }),
		NothingMoves: (b) =>
			s(L.NothingMoves, { account: o(b.account ?? ''), hasAccount: b.account !== undefined }),
		Reverts: (b) => {
			const why = b.take('Revert');
			const n = b.take('Count.CallIndex');
			if (n) b.note(s(L.RevertsCall, { n: num(n) }));
			const short = !!why && why.length <= T.limits.inlineReason;
			if (why && !short) b.note(why);
			return s(L.Reverts, { why: o(why ?? ''), short });
		},
		Refused: () => s(L.Refused),
		SkippedAuthorization: (b) => {
			const by = b.take('Account.Owner');
			const r = b.take('Skip');
			return s(L.SkippedAuthorization, {
				by: o(by ?? ''),
				hasBy: !!by,
				reason: o(r ?? ''),
				hasReason: !!r
			});
		},
		Expired: (b) => {
			const t = b.take('Time.Expires');
			if (t) b.note(s(L.ExpiredNote, { time: t }));
			return s(L.Expired);
		},
		DomainMismatch: () => s(L.DomainMismatch),
		NonceUsed: () => s(L.NonceUsed),
		NotYetEffective: (b) => {
			const r = b.take('NotYet');
			return s(L.NotYetEffective, { reason: o(r ?? ''), hasReason: !!r });
		},
		CanMoveOnlyAs: (b) => {
			const sp = party(b.party('Party.Spender'));
			b.sym('Asset.Permitted');
			const unl = b.unlimited('Amount.Permitted');
			const amt = b.take('Amount.Permitted');
			if (amt && !unl) b.note(s(L.CanMoveOnlyAsNote, { amount: amt }));
			const id = b.kind('Note') as keyof typeof T.note | undefined;
			const asset = b.asset ?? tokens;
			if (id && T.note[id]) {
				const read = b.known('Party.Spender')?.note?.codeBasis;
				// What it means, when opened: said as to the signer (the opened text has one voice).
				b.explain(
					[sw().note[id](asset), read ? sw().codeRead(read) : null].filter(Boolean).join(' ')
				);
			}
			return s(L.CanMoveOnlyAs, {
				spender: sp,
				role: o(id && T.noteShort[id] ? w.noteShort[id](asset) : ''),
				hasRole: !!(id && T.noteShort[id])
			});
		},
		CanTakeAllUntilRevoked: (b) => {
			const sp = party(b.party('Party.Spender'));
			const at = b.unnamed('Asset.Permitted');
			if (at)
				return s(L.CanTakeAllUntilRevokedAt, {
					spender: sp,
					balance: o(balanceAt(at, b.owner('Asset.Permitted'), true)),
					sig: b.signature
				});
			return s(L.CanTakeAllUntilRevoked, {
				spender: sp,
				...ownerArgs(b, 'Asset.Permitted'),
				symbol: o(b.sym('Asset.Permitted') ?? tokens),
				sig: b.signature
			});
		},
		CanTakeUpToUntil: (b) => {
			const sp = party(b.party('Party.Spender'));
			const ow = ownerArgs(b, 'Asset.Permitted');
			const what = o(b.take('Amount.Permitted') ?? b.sym('Asset.Permitted') ?? tokens);
			return s(L.CanTakeUpToUntil, { spender: sp, ...ow, what });
		},
		RevokedCannotMove: (b) => {
			const whom = party(b.party('Party.Spender', 'Party.Operator'));
			const at = b.unnamed('Asset.Permitted');
			if (at)
				return s(L.RevokedCannotMoveAt, {
					whom,
					balance: o(balanceAt(at, b.owner('Asset.Permitted'), false))
				});
			return s(L.RevokedCannotMove, {
				whom,
				...ownerArgs(b, 'Asset.Permitted'),
				symbol: o(b.sym('Asset.Permitted') ?? tokens)
			});
		},
		CounterpartyListed: (b) => {
			const k = b.known('Party.Subject');
			const name = b.take('Party.Subject') ?? noone;
			const note = k?.note && k.code === 'Matches' ? sw().note[k.note.id] : undefined;
			// The note, and how the protocol's code was read (`code_basis`), when opened.
			if (note) {
				const read = k?.note?.codeBasis ? w.codeRead(k.note.codeBasis) : null;
				b.explain([note(b.asset ?? tokens), read].filter(Boolean).join(' '));
			}
			return k?.code === 'Differs'
				? w.known.differs(name)
				: k?.code === 'NotRead'
					? w.known.notRead(name)
					: k?.code === 'NoHashOnFile'
						? w.known.noHash(name)
						: w.known.matches(name);
		},
		CounterpartyOnList: (b) => {
			const k = b.known('Party.Subject');
			return w.known.onList(b.take('Party.Subject') ?? noone, k?.lists ?? [], k?.publishers ?? []);
		},
		CounterpartyNamedBySource: (b) =>
			w.known.source(b.take('Party.Subject') ?? noone, !!b.known('Party.Subject')?.reproduced),
		CounterpartyUnnamed: (b) =>
			s(L.CounterpartyUnnamed, { subject: party(b.take('Party.Subject')) }),
		NoCodeNow: (b) => {
			// The addresses with no code are the subjects themselves: said once.
			b.all('NoCode');
			const subjects = b.all('Party.Subject');
			if (subjects.length > 1) {
				b.explain(join(subjects, T.join.subjects));
				return s(L.NoCodeNowMany, { n: subjects.length });
			}
			return s(L.NoCodeNow, { subject: party(subjects[0]) });
		},
		NewUnlistedCounterparty: (b) => {
			const subject = party(b.take('Party.Subject'));
			const d = b.take('Count.AgeDays');
			// Its creation not found: the core's bound, blocks since the first transaction seen.
			const seen = d === undefined ? b.take('Count.FirstSeenBlocks') : undefined;
			// "On no list" is the sentence's own: the lists' same answer is not said again.
			for (const x of b.declared()) if (!onNoList(x)) b.note(w.declaration(x));
			// The two blocks' times (core round 23): the bound as an approximate time, and both times.
			const about = span(b.unix('Time.FirstSeen'), b.unix('Time.BlockRead'));
			const first = b.take('Time.FirstSeen');
			const read = b.take('Time.BlockRead');
			if (first || read)
				b.note(
					join(
						[
							first && s(L.FirstSeenAt, { time: first }),
							read && s(L.BlockReadAt, { time: read })
						].filter((x): x is string => !!x),
						T.join.times
					)
				);
			if (d === undefined && seen)
				return s(L.NewUnlistedSeen, {
					subject,
					blocks: num(seen),
					about: o(about ?? ''),
					hasAbout: !!about
				});
			return s(L.NewUnlisted, {
				subject,
				age: d === undefined ? pick('unknown') : d === '0' ? pick('zero') : pick('days'),
				days: d === undefined ? undefined : num(d)
			});
		},
		DelegatedAccount: (b) => {
			const subject = party(b.take('Party.Subject'));
			const to = b.take('Text.DelegatedTo');
			return s(L.DelegatedAccount, { subject, to: to ?? phrase(s(L.DelegatedAccountOther)) });
		},
		MinimumBelowRun: (b) => b.take('Text.Title') ?? '',
		BadChecksum: (b) => b.take('Text.Title') ?? '',
		Finding: (b) => b.take('Text.Title') ?? '',
		Unknown: (b) => b.take('Text.Title') ?? ''
	};

	/** A value said in a caption by its role ("allowance 5 USDC", "3 calls"): its text, and its number. */
	const val = (v: string): Filled => ({
		parts: [{ kind: 'text', text: v }],
		count: Number(v.replace(/[^\d.-]/g, '') || NaN)
	});
	const role = Object.fromEntries(
		Object.entries(T.role).map(([k, t]) => [k, (v: string) => s(t, { v: val(v) })])
	) as BriefWords['role'];
	// A finding's title in a caption: the core's titles in the locale's words where the table has them.
	role['Text.Title'] = (v) => coreTitle(v, key, intl, perspective).text;

	const condition = Object.fromEntries(
		Object.entries(T.condition).map(([k, t]) => [
			k,
			(v: Parameters<BriefWords['condition']['InThisSimulation']>[0]) =>
				s(t, {
					account: o(v.account ?? ''),
					hasAccount: v.account != null,
					// The account kind ("Safe"), keyed by itself: a locale puts its article (`{kind|Safe:il Safe|…}`).
					kind: { ...own(v.kind ?? ''), key: v.kind ?? 'other' },
					hasKind: v.kind != null,
					block: v.block,
					hasBlock: !!v.block,
					zone: v.zone,
					hasZone: !!v.zone,
					time: v.time,
					never: !!v.never,
					reason: o(v.reason ?? ''),
					hasReason: !!v.reason,
					channel: v.channel,
					hasChannel: v.channel != null,
					delegate: v.delegate,
					hasDelegate: v.delegate != null,
					at: v.at,
					hasAt: !!v.at,
					token: v.token,
					hasToken: !!v.token,
					you: !!v.you
				})
		])
	) as BriefWords['condition'];

	const byAsset = <K extends string>(table: Record<K, string>) =>
		Object.fromEntries(
			Object.entries(table).map(([k, t]) => [k, (a: string) => s(t as string, { asset: o(a) })])
		) as Record<K, (asset: string) => string>;
	const said = <K extends string>(table: Record<K, string>) =>
		Object.fromEntries(Object.entries(table).map(([k, t]) => [k, s(t as string)])) as Record<
			K,
			string
		>;

	const knownName = (name: string) => ({ name: name === noone ? own(name) : name });
	const C = T.controlWrite;
	const w: BriefWords = {
		line,
		get overview() {
			return overview;
		},
		head: {} as BriefWords['head'],
		notRun: said(T.notRun),
		namedBy: said(T.namedBy),
		namedByChannel: (channel) => s(T.namedByChannel, { channel }),
		source: (standing, channel) =>
			s(T.source, { standing: pick(standing), channel: channel ?? o(s(T.w.aSource)) }),
		declaration: (d) => declaration(d),
		inference: (i, channel) => inference(i, channel),
		args: (list) => join(list, T.join.args),
		role,
		condition,
		tag: (k) => (k.how ? s(T.tag[k.how], { matches: k.code === 'Matches' }) : null),
		tagNote: (k) =>
			k.how
				? s(T.tagNote[k.how], {
						matches: k.code === 'Matches',
						lists: o(and(k.lists.map(listName))),
						hasLists: k.lists.length > 0,
						// Every list is one the locale names itself ("OFAC 制裁名单"): its name says "list".
						named: k.lists.length > 0 && k.lists.every(knownList)
					})
				: null,
		thisAccount: (kind) => s(T.w.thisAccount, { safe: kind === 'Safe' }),
		nativeNote: s(T.w.nativeNote),
		prose: (text) => s(T.w.prose, { text }),
		sep: T.w.sep,
		contains: s(T.w.contains),
		notHappening: s(T.w.notHappening),
		yourAccount,
		tokens,
		note: byAsset(T.note),
		noteShort: byAsset(T.noteShort),
		revertKind: Object.fromEntries(
			Object.entries(T.revertKind).map(([k, t]) => [
				k,
				// The contract's own reason is its words: quoted in the locale's marks, never by hand.
				(x: string) => s(t, { t: k === 'ErrorString' ? quoted(x, 'Contract') : x })
			])
		) as BriefWords['revertKind'],
		customError: (name) => s(T.w.customError, { name }),
		validation: said(T.validation),
		codeRead: (k) => (k in T.codeRead ? s(T.codeRead[k as keyof typeof T.codeRead]) : null),
		near: (n, d) => s(T.w.near, { near: n, diff: o(d ?? ''), hasDiff: !!d }),
		// A count where it is one (a template may agree with it), else the digits as they are.
		nearDiff: (less, units, wei) =>
			s(T.w.nearDiff, { less, units: /^\d{1,15}$/.test(units) ? Number(units) : units, wei }),
		skip: said(T.skip),
		notYet: said(T.notYet),
		callIndex: (n) => s(T.w.callIndex, { n: num(n) }),
		known: {
			matches: (n) => s(T.known.matches, knownName(n)),
			differs: (n) => s(T.known.differs, knownName(n)),
			notRead: (n) => s(T.known.notRead, knownName(n)),
			noHash: (n) => s(T.known.noHash, knownName(n)),
			source: (n, reproduced) => s(T.known.source, { ...knownName(n), reproduced }),
			onList: (n, lists, pubs) =>
				s(T.known.onList, {
					...knownName(n),
					lists: lists.length,
					names: o(and(lists.map(listName))),
					named: lists.length > 0 && lists.every(knownList),
					pubs: o(and(pubs)),
					hasPubs: pubs.length > 0
				})
		},
		verbatim: (text) => s(T.w.verbatim, { text }),
		owned: (ow, asset) => s(T.w.owned, { owner: o(ow), asset: o(asset) }),
		yours: (asset) => s(T.w.yours, { asset: o(asset) }),
		leg: (amount, asset) => s(T.w.leg, { amount, asset, hasAsset: !!asset }),
		raw: (digits, asset) => s(T.w.raw, { digits, asset, hasAsset: !!asset }),
		unlimited: s(T.w.unlimited),
		safe: (address) => s(T.w.safe, { address }),
		tokenPending: s(T.w.tokenPending),
		tokenAt: (address) => s(T.w.tokenAt, { address }),
		tokensAt: (address) => s(T.w.tokensAt, { address }),
		allowance: (m: AllowanceSaid) =>
			[
				s(T.allowance.token, { unnamed: !!m.at, at: m.at, symbol: o(m.symbol) }),
				m.amount,
				m.expired
					? s(T.allowance.expired, { time: m.expired })
					: m.never
						? s(T.allowance.never)
						: m.until
							? s(T.allowance.until, { time: m.until })
							: null
			]
				.filter(Boolean)
				.join(sepText(T.w.sep)),
		allowanceList: (list) => join(list, T.join.allowances),
		describedBy: (ow, attested, via) =>
			s(T.w.describedBy, { owner: o(ow ?? ''), hasOwner: ow != null, attested, via: !!via }),
		field: (label, value) => s(T.w.field, { label, value }),
		unresolved: (raw) => s(T.w.unresolved, { raw }),
		undisplayed: (names) => s(T.w.undisplayed, { names: o(join(names, T.join.names)) }),
		compared: (c: ComparedSaid) =>
			s(c.ifSameToken ? T.compared.same : T.compared.other, {
				received: c.received,
				least: c.least,
				short: c.short ?? undefined,
				hasShort: !!c.short,
				argument: c.argument,
				rawLeast: c.rawLeast,
				scaled: !c.raw
			}),
		outcome: said(T.outcome),
		notEffective: s(T.w.notEffective),
		balanceAt,
		control: said(T.control),
		controlSlot: said(T.controlSlot),
		controlEvent: said(T.controlEvent),
		controlAny: s(T.w.controlAny),
		// Only the values there are: nothing absent is said, no empty arrow.
		controlWrite: (x: ControlWriteSaid) => {
			const v = x.after ?? x.before;
			const a = {
				byEvent: x.byEvent,
				account: o(x.account),
				yours: x.account === yourAccount,
				// The word, keyed by the core's id: a template selects its gender and number on it.
				slot: { ...own(x.slot), key: x.slotKind },
				v: v ?? undefined,
				hasV: !!v,
				before: x.before ?? undefined,
				after: x.after ?? undefined,
				state: pick(
					x.before && x.after ? 'both' : x.after ? 'after' : x.before ? 'before' : 'none'
				),
				role: x.role ?? undefined,
				hasRole: !!x.role
			};
			const full = {
				...a,
				lead: o(s(C.lead, a)),
				of: o(s(C.of, a)),
				role: o(s(C.role, a))
			};
			switch (x.shape) {
				case 'add':
					return s(C.add, full);
				case 'remove':
					return s(C.remove, full);
				case 'transfer':
					return s(C.transfer, full);
				case 'grant':
					return s(C.grant, full);
				case 'revoke':
					return s(C.revoke, full);
				default:
					return s(C.change, full);
			}
		},
		// Under DELEGATECALL a name read by selector is not said: the inference says it is only a match.
		safeVersion: (version) =>
			s(T.w.safeVersion, { version: version ?? undefined, hasVersion: !!version }),
		innerCall: (c: InnerCallSaid) =>
			s(T.w.innerCall, {
				how: pick(
					c.delegate
						? 'delegate'
						: c.name && !c.bySelector
							? 'named'
							: c.name
								? 'selector'
								: 'plain'
				),
				named: !!(c.name && !c.bySelector),
				target: c.target,
				name: c.name ?? undefined
			}),
		payment: (amount, to) => s(T.w.payment, { amount, to: to === youWord ? own(to) : to }),
		payments: (list, more) =>
			s(T.w.payments, { list: o(join(list, T.join.payments)), more, hasMore: !!more }),
		giveItem: (asset, n, amount) => amount ?? (n > 1 ? s(T.w.giveMany, { asset, n }) : asset),
		gives: (list, more) => s(T.w.gives, { list: o(join(list, T.join.gives)), more }),
		proceed: (amount, to, share) =>
			s(T.w.proceed, { amount, to, share: share ?? undefined, hasShare: !!share }),
		proceeds: (list) => join(list, T.join.proceeds),
		itemsAbove: s(T.w.itemsAbove),
		you: youWord,
		explorerName: (name: string) => s(T.w.explorerName, { name: quoted(name, 'Explorer') }),
		tagged: (t: string) => s(T.w.tagged, { tag: o(t) }),
		sentence: (x: string) => s(T.w.sentence, { x: o(x) })
	};

	const D = T.declaration;

	/** One declaration, as a clause ("the list Uniswap Labs Default names it"). */
	function declaration(d: Declaration): string {
		switch (d.kind) {
			case 'Descriptor': {
				const st = d.standing;
				switch (st.kind) {
					case 'Registry':
						return s(D.descriptorRegistry, { attested: st.attested });
					case 'SelectorTemplate':
						return s(D.descriptorTemplate);
					case 'ListedToken':
						return s(D.descriptorListedToken);
					case 'NoneRegistered':
						return s(D.descriptorNone);
					case 'NotRendered':
						return s(D.descriptorNotRead);
					default:
						return unhandled(st, s(D.descriptor));
				}
			}
			case 'Sources': {
				const st = d.standing;
				switch (st.kind) {
					case 'Reproduced':
						return s(D.sourceReproduced, { channel: st.channel });
					case 'ChannelSays':
						return s(D.sourceChannel, { channel: st.channel });
					case 'NotFound':
						return s(D.sourceNotFound);
					case 'NotChecked':
						return s(D.sourceNotChecked);
					default:
						return unhandled(st, s(D.source));
				}
			}
			case 'Name':
				return s(wordOf(d.identity.kind, D.name) ?? D.nameOther, { name: d.name });
			case 'Lists': {
				if (d.blocked.length)
					return s(D.listsBlocked, {
						n: d.blocked.length,
						names: o(and(d.blocked.map(listName)))
					});
				if (d.on.length) {
					const names = and(d.on.map(listName));
					return s(D.listsOn, { n: d.on.length, names: o(names), latinEnd: /[\w)]$/.test(names) });
				}
				return s(wordOf(d.coverage.kind, D.coverage) ?? D.coverageOther);
			}
			case 'TokensNameThemselves':
				return s(D.tokensNameThemselves, { n: num(d.count) });
			case 'ExplorerProfiles':
				return s(D.explorerProfiles, { n: num(d.parties) });
			// Third parties' statements none of the above sums up (a provider's flag, a list's).
			case 'Claims':
				return s(D.claims, { n: num(d.count) });
			default:
				return unhandled(d, s(D.other));
		}
	}
	/** "Sourcify serves its source, which names it TetherToken". */
	function sourceNamed(d: Extract<Declaration, { kind: 'Sources' }>, name: string): string {
		const st = d.standing;
		return st.kind === 'Reproduced'
			? s(D.namedReproduced, { channel: st.channel, name })
			: st.kind === 'ChannelSays'
				? s(D.namedChannel, { channel: st.channel, name })
				: s(D.namedOther, { clause: o(declaration(d)), name });
	}
	const I = T.inference;
	/** One kind of inference, as a clause ("the call is read as approve, with the ABI Sourcify serves"). */
	function inference(i: Inference, channel: string | undefined): string {
		switch (i.kind) {
			case 'CallNamed': {
				// In a batch, which call; else "the call".
				const which = o(s(I.which, { call: i.call ?? undefined, hasCall: i.call != null }));
				return s(wordOf(i.by.kind, I.callNamed) ?? I.callNamedOther, {
					which,
					name: i.name,
					channel: channel ?? o(s(I.aChannel))
				});
			}
			case 'SelectorUnderDelegatecall':
				return s(I.selectorUnderDelegatecall, { signature: i.signature });
			case 'ReadFromSelector':
				return s(I.readFromSelector);
			case 'RequestKind':
				return s(I.requestKind);
			case 'RunReading':
				return s(I.runReading);
			case 'Other':
				return s(I.other, { n: num(i.count) });
			default:
				return unhandled(i, s(I.own));
		}
	}

	const H = T.head;
	/** A headline, capitalised where the locale's sentences start with a capital (`{x^}`). */
	const sentence = (x: string) => s(T.w.sentence, { x: o(x) });
	const head: BriefWords['head'] = {
		CallsFunction: (b) => {
			const fn = b.take('Text.Function');
			// No target named (nothing read yet, no chain): never "a contract" — its code is not known.
			const to = b.party('Party.Target');
			return s(H.CallsFunction, { fn, hasFn: !!fn, to: fn ? to : party(to), hasTo: !!to });
		},
		CallsUnnamed: (b) => {
			const sel = b.take('Text.Selector');
			const to = b.party('Party.Target');
			return s(H.CallsUnnamed, { sel, hasSel: !!sel, to, hasTo: !!to });
		},
		SendsValue: (b) => s(H.SendsValue, { to: party(b.party('Party.Recipient')) }),
		SignsTypedData: (b) => {
			const t = b.take('Text.PrimaryType');
			const inner = b.take('InnerCall');
			// The Safe by its version when known ("Safe 1.1.1 · DELEGATECALL 到 0x9622…").
			const safe = b.take('SafeVersion');
			if ((safe || t) && inner) {
				if (safe && t) b.note(t);
				return s(H.SignsTypedDataInner, { what: safe ?? t, inner: o(inner) });
			}
			const v = b.party('Party.Verifier');
			return s(H.SignsTypedData, {
				type: t,
				hasType: !!t,
				verifier: v,
				hasVerifier: !!v,
				inner: o(inner ?? ''),
				hasInner: !!inner
			});
		},
		SignsMessage: () => s(H.SignsMessage),
		SignsRawHash: () => s(H.SignsRawHash),
		FactsOnly: () => s(H.FactsOnly),
		RunReverts: (b) => {
			const why = b.take('Revert');
			return s(H.RunReverts, { why: o(why ?? ''), hasWhy: !!why });
		},
		RunSucceeds: (b) => {
			const c = changeList(b);
			const ow = b.take('Account.Owner');
			const n = b.take('Count.Members');
			if (n) b.note(s(H.RunSucceedsPays, { n: num(n) }));
			const other = !!(ow && ow !== yourAccount);
			const list = o(join(c, T.join.changes));
			if (!c.length) return s(H.RunSucceedsNone, { other, owner: o(ow ?? ''), power: b.power });
			if (other) return s(H.RunSucceedsOther, { owner: o(ow!), list });
			if (ow) b.note(s(T.run.changesIn, { owner: o(ow) }));
			return s(H.RunSucceedsList, { list });
		},
		RunChangesControl: (b) => sentence(controlChanges(b)),
		RunGrants: (b) => grant(b),
		RunRevokes: (b) => revoked(b),
		// It ran but stopped partway (a built-in Elume does not run…): not the same as never run.
		RunNotRun: (b) => {
			const stopped = b.kind('NotRun') === 'Inconclusive';
			const why = b.take('NotRun');
			return s(H.RunNotRun, { stopped, why: o(why ?? ''), hasWhy: !!why });
		},
		NoRunForSignature: () => s(H.NoRunForSignature),
		// A run that does nothing now (a nonce used, expired…): what the card's 模拟 says.
		NotEffectiveNow: (b) => {
			const k = b.kind('Outcome');
			const why = b.take('Outcome');
			return s(H.NotEffectiveNow, {
				full: !!(k && why !== w.notEffective),
				why: o(why ?? ''),
				x: o(w.notEffective)
			});
		},
		// ③ and ④ state conclusions: what is declared, what is inferred (their counts are the UI's).
		Declared: (b) =>
			sentence(
				leadOf(b.declared(), declaration, sourceNamed, b).join(s(T.join.lead)) ||
					s(H.DeclaredDefault)
			),
		NothingDeclared: () => s(H.NothingDeclared),
		Inferred: (b) => {
			const ch = b.abiChannel();
			const all = b.inferred();
			const first =
				all.find((i) => i.kind === 'CallNamed') ?? all.find((i) => i.kind !== 'Other') ?? all[0];
			// A selector matched under DELEGATECALL is said with the lead, never only in a caption.
			const sel = all.find((i) => i.kind === 'SelectorUnderDelegatecall' && i !== first);
			for (const i of all) if (i !== first && i !== sel) b.note(inference(i, ch));
			// Only uncounted kinds: what they are is in the rows (their number, the UI's).
			if (!first || first.kind === 'Other') {
				if (first) b.note(inference(first, ch));
				return sentence(sel ? inference(sel, ch) : s(I.own));
			}
			return sentence(
				sel ? [inference(first, ch), inference(sel, ch)].join(s(T.join.lead)) : inference(first, ch)
			);
		},
		NothingInferred: () => s(H.NothingInferred),
		SpecificUnknowns: (b) => {
			const sp = b.take('Count.Specific');
			if (sp) b.note(s(H.SpecificNote, { n: num(sp) }));
			const g = b.take('Count.Generic');
			if (g && g !== '0') b.note(s(H.GenericNote, { n: num(g) }));
			return s(H.SpecificUnknowns);
		},
		NothingSpecific: (b) => {
			const g = b.take('Count.Generic');
			if (g && g !== '0') b.note(s(H.GenericNote, { n: num(g) }));
			return s(H.NothingSpecific);
		},
		NothingUnknown: () => s(H.NothingUnknown)
	};
	w.head = head;

	const V = T.overview;
	const l = line;
	const many = (b: Bag, unlimited: boolean) => {
		const whom = party(b.party('Party.Spender'));
		const ow = b.owner('Asset.Permitted');
		// Each token with its own amount and its own expiry (never another token's), under it.
		const each = b.allowances();
		if (each.length)
			b.note(s(V.each, { list: o(w.allowanceList(each.map((m) => w.allowance(m)))) }));
		// A token with no name is "the token at 0x…": the list is then of balances, never
		// "all your the token at 0x…".
		const at = b.unnamedCount('Asset.Permitted') > 0;
		const assets = b.syms('Asset.Permitted');
		const list =
			assets.length > 3
				? s(V.manyMore, {
						first: o(join(assets.slice(0, 3), T.join.syms)),
						more: assets.length - 3,
						total: assets.length
					})
				: and(assets);
		const of = s(V.manyOf, {
			at,
			owned: ow !== undefined,
			owner: o(ow ?? ''),
			list: o(list),
			hasList: !!list
		});
		return s(V.many, { whom, unlimited, at, of: o(of) });
	};
	const changes = (b: Bag, t: string) => {
		const c = changeList(b);
		// No change: the count says nothing more (a zero is not said).
		const n = b.take('Count.Changes');
		if (!c.length && n && n !== '0') return s(t, { state: pick('count'), n: num(n) });
		// More changes than the sentence lists: how many in all, in its caption.
		if (c.length && n && Number(n) > c.length) b.note(s(V.changesInAll, { n: num(n) }));
		return c.length
			? s(t, { state: pick('list'), list: o(join(c, T.join.changes)) })
			: s(t, { state: pick(b.power ? 'power' : 'none') });
	};
	const overview: BriefWords['overview'] = {
		AllowUnlimited: l.AllowUnlimited,
		AllowUpTo: l.AllowUpTo,
		AllowAll: l.AllowAll,
		AllowOnce: l.AllowOnce,
		AllowMany: (b) => many(b, false),
		AllowManyUnlimited: (b) => many(b, true),
		Revoke: l.Revoke,
		SendAsset: l.SendAsset,
		SendMany: (b) => {
			const total = b.take('Amount.Total');
			const n = b.take('Count.Members');
			// The payments, each with its recipient, when the core lists them; else the amounts alone.
			const pays = b.take('Payments');
			const each = pays ? [] : b.all('Amount.Give');
			if (pays) b.note(s(V.SendManyPays, { pays: o(pays) }));
			else if (each.length && each.length <= 3)
				b.note(s(V.SendManyEach, { list: o(join(each, T.join.each)) }));
			const recipient = b.party('Party.Recipient');
			const to = recipient ?? (pays ? undefined : noone);
			const asset = total ? undefined : b.take('Asset.Give');
			return s(V.SendMany, {
				total,
				hasTotal: !!total,
				asset: o(asset ?? s(T.w.assets)),
				n: n === undefined ? undefined : num(n),
				hasN: !!n,
				to: recipient === undefined ? o(to ?? '') : recipient,
				hasTo: to !== undefined
			});
		},
		ReceiveAsset: l.ReceiveAsset,
		Swap: l.Swap,
		Order: l.Order,
		OrderMany: (b) => {
			const text = l.OrderMany(b);
			consideration(b);
			return text;
		},
		// Control of a contract (its ownership…): who hands it, what, to whom.
		HandControl: (b) => {
			const whose = whoseAccount(b);
			const t = b.party('Party.Target');
			if (!t) return l.HandControl({ ...b, account: whose });
			const c = party(b.party('Party.Controller'));
			const k = b.take('Control');
			return s(V.HandControl, {
				by: pick(!whose ? 'none' : whose === yourAccount ? 'yours' : 'other'),
				whose: o(whose ?? ''),
				target: t,
				to: c,
				control: o(k ?? ''),
				hasControl: !!k
			});
		},
		NameDelegate: owned(l.NameDelegate),
		DelegateAccount: l.DelegateAccount,
		RunCodeAs: owned(l.RunCodeAs),
		CallAs: owned(l.CallAs),
		CallFunction: l.CallFunction,
		CallUnknown: l.CallUnknown,
		AuthorizeTransfer: l.AuthorizeTransfer,
		CancelAuthorization: l.CancelAuthorization,
		// Typed data: the brief's lead and the overview's line are the same sentence (core round 23).
		SignForContract: l.SignForContract,
		ApproveSafeMessage: l.ApproveSafeMessage,
		DescribedMessage: l.DescribedMessage,
		// The token's own event in the run (its account, not a read): what it records, whose.
		RunEmitsApproval: (b) => {
			const t = b.party('Party.Target');
			const sp = b.party('Party.Spender', 'Party.Operator');
			const unl = b.unlimited('Amount.Permitted');
			const amt = b.take('Amount.Permitted');
			const at = b.sym('Asset.Permitted');
			return s(V.RunEmitsApproval, {
				symbol: o(at ?? ''),
				hasSymbol: !!at,
				target: t,
				hasTarget: !!t,
				size: pick(unl ? 'unlimited' : amt ? 'amount' : 'none'),
				amount: amt,
				spender: party(sp)
			});
		},
		Deploy: l.Deploy,
		SignIn: l.SignIn,
		SignMessage: l.SignMessage,
		SignRawHash: l.SignRawHash,
		Hook: l.Hook,
		Unclear: () => s(V.Unclear),
		// A batch of calls (EIP-5792): its calls are listed after it, in order.
		Batch: (b) => {
			const n = b.take('Count.Calls');
			return s(V.Batch, { n: n === undefined ? undefined : num(n), hasN: !!n });
		},
		// A call one registry descriptor renders: its publisher's words, attributed (never translated).
		DescribedCall: (b) => {
			const d = b.described();
			if (!d) return l.CallFunction(b);
			const fn = b.take('Text.Function');
			const to = b.party('Party.Target');
			b.note(w.describedBy(d.owner, d.attested));
			return s(V.DescribedCall, { title: d.title, fn, hasFn: !!fn, to, hasTo: !!to });
		},
		RunSucceeds: (b) => changes(b, V.RunSucceeds),
		Reverts: (b) => {
			const why = b.take('Revert');
			return s(V.Reverts, { why: o(why ?? ''), hasWhy: why !== undefined });
		},
		Refused: l.Refused,
		Skipped: l.SkippedAuthorization,
		Expired: l.Expired,
		NonceUsed: l.NonceUsed,
		DomainMismatch: l.DomainMismatch,
		NotYetEffective: l.NotYetEffective,
		OffChainSignature: (b) => {
			const sp = b.party('Party.Spender', 'Party.Via');
			return s(V.OffChainSignature, { spender: sp, hasSpender: !!sp });
		},
		WhenExecuted: (b) => changes(b, V.WhenExecuted),
		RunChangesControl: (b) => s(V.Sentence, { x: o(controlChanges(b)) }),
		RunGrants: (b) => s(V.Sentence, { x: o(grant(b)) }),
		RunRevokes: (b) => s(V.Sentence, { x: o(revoked(b)) }),
		NotSimulated: (b) => {
			const k = b.kind('NotRun');
			if (k === 'Pending') return s(V.NotSimulated, { state: pick('Pending') });
			return s(V.NotSimulated, {
				state: pick(k === 'Inconclusive' ? 'Inconclusive' : 'other'),
				why: o(b.take('NotRun') ?? '')
			});
		},
		// Several tokens: the first three and how many (the card opens the rest in place).
		MaySpendAllUntilRevoked: (b) => {
			// The same allowances as listed above: who can take them and until when, not the list again.
			if (b.above) {
				b.allowances();
				b.syms('Asset.Permitted');
				b.take('Count.Members');
				const sp = party(b.party('Party.Spender'));
				return s(V.MaySpendAllAbove, {
					spender: sp,
					...ownerArgs(b, 'Asset.Permitted'),
					above: b.above,
					sig: b.signature
				});
			}
			const n = b.syms('Asset.Permitted');
			if (n.length < 2) return l.CanTakeAllUntilRevoked({ ...b, sym: () => n[0] });
			const sp = party(b.party('Party.Spender'));
			const ow = ownerArgs(b, 'Asset.Permitted');
			const at = b.unnamedCount('Asset.Permitted') > 0;
			const total = b.take('Count.Members') ?? String(n.length);
			const list =
				n.length > 3
					? s(V.MaySpendAllMore, { first: o(join(n.slice(0, 3), T.join.syms)), total: num(total) })
					: and(n);
			return s(V.MaySpendAllUntilRevoked, {
				spender: sp,
				...ow,
				at,
				list: o(list),
				sig: b.signature
			});
		},
		MaySpendUpTo: (b) => {
			if (!b.above) return l.CanTakeUpToUntil(b);
			b.allowances();
			b.syms('Asset.Permitted');
			b.all('Amount.Permitted');
			b.take('Count.Members');
			const sp = party(b.party('Party.Spender'));
			return s(V.MaySpendUpToAbove, {
				spender: sp,
				above: b.above,
				...ownerArgs(b, 'Asset.Permitted')
			});
		},
		MayMoveOnlyAs: l.CanMoveOnlyAs,
		NoLongerMay: l.RevokedCannotMove,
		MayControl: (b) => {
			const c = party(b.party('Party.Controller'));
			const target = b.party('Party.Target', 'Party.Scope');
			const t = target ?? whoseAccount(b);
			// What is handed over (its ownership…), and by whom, said in the sentence.
			const k = b.take('Control');
			const ow = target && k ? b.take('Account.Owner') : undefined;
			return s(V.MayControl, {
				controller: c,
				t: target ?? o(t ?? ''),
				hasT: !!t,
				target,
				handed: !!(k && target),
				control: o(k ?? ''),
				hasControl: !!k,
				owner: o(ow ?? ''),
				hasOwner: !!ow
			});
		},
		MayActAsDelegate: (b) => {
			const c = party(b.party('Party.Controller'));
			const where = b.party('Party.Scope', 'Party.Target');
			const whose = whoseAccount(b);
			return s(V.MayActAsDelegate, {
				controller: c,
				whose: o(whose ?? ''),
				hasWhose: !!whose,
				where,
				hasWhere: !!where
			});
		},
		MayRunAsAccount: (b) => {
			// The code a call runs as the account (a Safe's DELEGATECALL): this call's, when executed;
			// a delegate's (EIP-7702): from then on.
			const called = !b.has('Party.Delegate') && b.has('Party.Target');
			const d = party(b.party('Party.Delegate', 'Party.Target'));
			const ow = b.take('Account.Owner');
			return s(V.MayRunAsAccount, { called, code: d, owner: o(ow ?? ''), hasOwner: !!ow });
		},
		// What can be taken, and until when: the order's groups and its end.
		MayFill: (b) => {
			const v = b.party('Party.Via', 'Party.Recipient');
			const until = b.take('Time.UsableUntil');
			const gives = b.take('Gives') ?? b.take('Asset.Give');
			// The validity first (seen without scrolling on a phone).
			return s(V.MayFill, {
				until,
				hasUntil: !!until,
				via: v,
				hasVia: !!v,
				gives: o(gives ?? ''),
				hasGives: !!gives
			});
		},
		MayUseSignature: (b) => {
			const signer = b.take('Account.Signer');
			return s(V.MayUseSignature, { signer: o(signer ?? ''), hasSigner: !!signer });
		},
		// setApprovalForAll(true) (core round 31): every token of the collection, later ones too.
		MayMoveEveryToken: (b) => {
			const op = party(b.party('Party.Operator'));
			const sym = b.sym('Asset.Permitted');
			b.take('Asset.Permitted');
			const ow = b.take('Account.Owner');
			return s(V.MayMoveEveryToken, {
				operator: op,
				collection: o(sym ?? tokens),
				owner: o(ow ?? ''),
				hasOwner: !!ow
			});
		},
		// EIP-3009: who may submit it, from and until when, what moves to whom; once.
		MayTransferWithSignature: (b) => {
			const amt = b.take('Amount.Give');
			const sym = b.sym('Asset.Give');
			const to = b.party('Party.Recipient');
			const by = b.party('Party.Caller');
			const from = b.take('Time.UsableFrom');
			const until = b.take('Time.UsableUntil');
			const never = !until || /never/i.test(until);
			const ow = b.take('Account.Owner');
			nonceState(b);
			const what = amt ?? sym;
			return s(V.MayTransferWithSignature, {
				by: pick(by ? (by === to ? 'payee' : 'caller') : 'anyone'),
				caller: by,
				what: o(what ?? ''),
				hasWhat: !!what,
				owner: o(ow ?? ''),
				hasOwner: !!ow,
				to: party(to),
				from,
				hasFrom: !!from,
				until,
				never
			});
		}
	};

	return w;
}

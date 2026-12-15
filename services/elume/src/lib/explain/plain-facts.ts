/**
 * The plain paragraph ("In plain words", 大白话): what it may rest on and the checks it must pass.
 * Pure (no server imports): the server's writer and verifier get the same sheet the checks use.
 *
 * It is the inverse of the supplement lines' rule. A supplement line must add what the card does
 * not say; the paragraph must say nothing the card's typed facts do not support. So:
 * - `plainSheetOf`: the typed facts (each answer's action, party, asset, amount, function and
 *   arguments; the run's outcome and movements; what stays in force), the relations those facts
 *   license (order, the same party, the same amount, where the assets go, what remains, why it
 *   fails), and the glossary entries the request's terms need. Nothing parsed from sentences.
 * - `plainProblems`: every check that is mechanical, fail closed. Support (every name, number,
 *   count and concept is the sheet's), relations (a connective only with the relation it needs),
 *   grades (a failing run said as failing, an undetermined one as undetermined), no verdict or
 *   reassurance, the tone both readers accept (no opener, metaphor, exclamation, question,
 *   filler or lecture), length, one gloss at most, the action's own term kept.
 */
import { claimsOf, type Concept } from './repeats.ts';
import { amountsIn } from './amounts.ts';
import { readable } from '#lib/format/amount.ts';
import { cardShortsOf } from '#lib/format/address.ts';
import { unixTimesIn, utcTime } from '#lib/format/time.ts';
import { intlOfKey } from '#lib/locale/registry.ts';
import { verdictIn } from './validate.ts';
import { sentenceLength } from './plain.ts';
import { answersOf, calledContractsOf } from './skip.ts';
import { evidenceOf, overviewOf, type OverviewPoint, type OverviewView } from './evidence.ts';
import { PLAIN_GLOSSARY, type PlainGloss } from './plain-glossary.ts';
import type { PlainShape } from './plain-gold.ts';
import type { ExplainLocaleCode } from './locales.ts';
import {
	byLang,
	CANONICAL,
	lengthUnit,
	localeOfLang,
	numbersIn as localeNumbers,
	type ExplainKey
} from '#lib/explain/lang.ts';

type Obj = Record<string, unknown>;
const isObj = (x: unknown): x is Obj => !!x && typeof x === 'object' && !Array.isArray(x);
const str = (x: unknown) => (typeof x === 'string' ? x : typeof x === 'number' ? String(x) : '');
const kindOf = (x: unknown) => (isObj(x) ? str(x.kind) : str(x));
const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

/** One typed fact the paragraph may rest on (`P1`, `P2`…), in plain English for both models. */
export interface PlainFact {
	id: string;
	text: string;
}

/**
 * A relation between facts that makes the request one story, licensed only by typed evidence:
 * - `order`: a batch's calls run in this order (and all or none, when the request requires it);
 * - `same_party`: the party a call allows is the contract a later call calls;
 * - `same_amount`: the amount allowed equals what the run takes from the signer, in that asset;
 * - `destination`: where the run's assets go (each recipient and its part);
 * - `remains`: what stays in force once it is done (the card's "later" answer);
 * - `fails_with`: the run fails with the error the simulation decoded.
 * - `in_call` (core round 25): which call of a batch a balance change of the run happens in;
 * - `allowance_used`: who took the signer's tokens with an allowance, how much, and where that
 *   allowance came from (granted in call N, there before the request, set by a signature);
 * - `allowance_used_up`: an allowance granted in the request and taken whole: nothing is left;
 * - `allowance_left`: what each allowance the request or the run touched holds after the run
 *   (undetermined where the token does not answer, never zero);
 * - `debt`: a lending market's debt token minted to the signer: a debt the signer owes.
 */
export type RelationKind =
	| 'order'
	| 'same_party'
	| 'same_amount'
	| 'destination'
	| 'remains'
	| 'fails_with'
	| 'control_change'
	| 'in_call'
	| 'allowance_used'
	| 'allowance_used_up'
	| 'allowance_left'
	| 'debt';
export interface PlainRelation {
	kind: RelationKind;
	text: string;
}

export interface PlainSheet {
	facts: PlainFact[];
	relations: PlainRelation[];
	/** The glossary entries this request's terms need (at most one is used). */
	glossary: PlainGloss[];
	/**
	 * Whom the paragraph addresses: the signer as 你 / you (the card's `Signer` perspective), or,
	 * when the reader is not the one signing (`Report.perspective` Observer), "the signer".
	 */
	subject: 'signer' | 'observer';
	/** Who acts, said in the third person for an observer: the sender of a transaction, the signer of a message. */
	actor: Record<ExplainKey, string>;
	/** Past only where the report says the transaction is mined (`Report.mined`); else present. */
	tense: 'present' | 'past';
	/** A mined transaction's outcome on chain (its receipt), when the report has one. */
	mined?: 'Succeeded' | 'Failed';
	/** The card's figures as it shows them ("≈0.0670312", "at least 5,009.01"), by the typed figure. */
	/** `approx`: its qualifier is "≈" (else a bound, when `qualified`). */
	figures: { full: string; display: string; qualified: boolean; approx?: boolean; sym: string }[];
	/** The signature's own deadline (a permit's "usable until"), when the card has one. */
	deadline: string | null;
	/** The instants the card's answers name (seconds): a time is said only as `utcTime` writes it. */
	times?: number[];
	/** The request has a reading on the card (not a call the core cannot read): lead with its outcome. */
	reading: boolean;
	/** The run fails (Reverts, Refused, or will not apply: expired, nonce used…). */
	fails: boolean;
	/** The run's result is not determined (not simulated). */
	undetermined: boolean;
	/** Only a signature: nothing happens on chain by signing. */
	offChain: boolean;
	batch: boolean;
	/** The main action's own term (授权 / approve…), which the paragraph keeps, per locale. */
	term: (Record<ExplainKey, RegExp> & { say: Record<ExplainKey, string> }) | null;
	/** Raw-unit argument values (never read out as an amount of a token). */
	raw: string[];
	/** Distinct accounts that receive assets in the run (for a count such as "two addresses"). */
	recipients: number;
	/** Each party once: how the paragraph names it (its name if the card has one, else its short address). */
	parties: { address: string; name: string; designator: string }[];
	/** The request's shape (for the examples the writer sees). */
	shape: PlainShape;
	/**
	 * Whether saying the run adds anything: it fails, is undetermined, or moved what the request does
	 * not state (another recipient, another amount, what comes back, the actual figure beside a
	 * minimum). Else the paragraph never mentions the run.
	 */
	runAdds: boolean;
	/** A second sentence is warranted: something stays in force, the run fails, or is undetermined. */
	second: boolean;
	/** The assets the request names (to say a long list by its count). */
	symbols: string[];
	/** Names a person does not use for these contracts (a token's implementation name: FiatTokenV2_2). */
	unnamed: string[];
	/** An order's settlement contract (Seaport): the assets never go "to" it. */
	via: string[];
	/** Standard token functions the card reads by its template (approve, transfer): never the point. */
	standardFns: string[];
	/** Who gives what to whom, as typed (flow and balance changes): addresses lower case, '' unknown. */
	moves: { sym: string; from: string; to: string; fromYou: boolean; toYou: boolean }[];
	/** The request's assets with a name (a symbol, an NFT's collection): never named by their address. */
	assets: { address: string; name: string }[];
}

/** Undetermined `now` answers: the run gave no result to say. */
const UNDETERMINED = new Set(['NotSimulated', 'Undetermined', 'Inconclusive']);
/** A run that does not take effect as asked. */
const FAILING = new Set([
	'Reverts',
	'Refused',
	'Skipped',
	'Expired',
	'NonceUsed',
	'NotYetEffective',
	'DomainMismatch',
	'NotOnThisState'
]);

/** The action's term the paragraph keeps, by the answer's id. */
const TERMS: Record<string, NonNullable<PlainSheet['term']>> = (() => {
	// The card itself says "allow" / "允许": either is the term, carried by plain words.
	const allow = {
		en: /\b(?:approv\w*|allow\w*|let\w*\s+\S+\s+(?:move|take|spend))\b/i,
		zh: /授权|允许/,
		'zh-TW': /授權|允許/,
		say: { en: 'approve / allowance', zh: '授权', 'zh-TW': '授權' }
	};
	return {
		AllowUnlimited: allow,
		AllowUpTo: allow,
		AllowAll: allow,
		AllowOnce: allow,
		AllowMany: allow,
		AllowManyUnlimited: allow,
		// zh-TW：Elume 的說法固定是「撤銷授權」，句子裡只說「收回」不算保留了這個詞。
		Revoke: {
			en: /\brevok\w*/i,
			zh: /撤销|收回/,
			'zh-TW': /撤銷/,
			say: { en: 'revoke', zh: '撤销', 'zh-TW': '撤銷授權' }
		},
		Swap: {
			en: /\bswap\w*/i,
			zh: /兑换/,
			'zh-TW': /兌換/,
			say: { en: 'swap', zh: '兑换', 'zh-TW': '兌換' }
		},
		NameDelegate: {
			en: /\bdelegat\w*|\bact\w* for\b/i,
			zh: /委托|代你/,
			'zh-TW': /委託|代你/,
			say: { en: 'delegate', zh: '委托', 'zh-TW': '委託' }
		},
		DelegateAccount: {
			en: /\bdelegat\w*|\bEIP-7702\b/i,
			zh: /委托|EIP-7702/,
			'zh-TW': /委託|EIP-7702/,
			say: { en: 'delegate (EIP-7702)', zh: '委托（EIP-7702）', 'zh-TW': '委託（EIP-7702）' }
		},
		SignIn: {
			en: /\bsign(?:s|ing)? in\b/i,
			zh: /登录/,
			'zh-TW': /登入/,
			say: { en: 'sign in', zh: '登录', 'zh-TW': '登入' }
		},
		Order: {
			en: /\border\b/i,
			zh: /订单|挂单/,
			'zh-TW': /訂單|掛單|賣單|買單/,
			say: { en: 'order', zh: '订单', 'zh-TW': '訂單' }
		},
		OrderMany: {
			en: /\borders?\b/i,
			zh: /订单|挂单/,
			'zh-TW': /訂單|掛單|賣單|買單/,
			say: { en: 'order', zh: '订单', 'zh-TW': '訂單' }
		},
		HandControl: {
			en: /\b(?:control\w*|owner\w*)\b/i,
			zh: /控制权|所有者|管理权/,
			'zh-TW': /控制權|擁有者|管理權/,
			say: { en: 'control / owner', zh: '控制权', 'zh-TW': '控制權' }
		},
		RunCodeAs: {
			en: /\bcode\b/i,
			zh: /代码/,
			'zh-TW': /程式碼/,
			say: { en: 'code', zh: '代码', 'zh-TW': '程式碼' }
		}
	};
})();

/** Answers whose id alone does not say it in words (for the concepts a paragraph may use). */
const SAID: Record<string, string> = {
	OffChainSignature: 'signing is an off-chain signature: it sends nothing to the chain by itself',
	WhenExecuted: 'signing changes nothing by itself; it takes effect once the account executes it',
	NotSimulated: 'it was not simulated: no result is determined',
	Reverts: 'the run reverts (fails): none of it takes effect',
	Refused: 'the run is refused (fails): none of it takes effect',
	// A signature past its deadline: it can no longer be used (round 11: a sentence said an
	// expired permit was "usable until" its past deadline).
	Expired: 'the signature has expired: it can no longer be submitted, so none of it takes effect',
	NonceUsed: 'the signature can no longer be used: its nonce is already used',
	MaySpendAllUntilRevoked:
		'afterwards the party may spend all of that token of yours until it is revoked',
	MaySpendUpTo: 'afterwards the party may spend up to the amount',
	MayMoveOnlyAs: 'afterwards the party may move the tokens only as its code allows',
	NoLongerMay: 'afterwards the party may no longer move the tokens',
	MayActAsDelegate: 'afterwards the delegate may act for you there',
	NameDelegate: 'you make the party your delegate there: it may act for your account',
	MayControl: 'afterwards the party may control the account',
	MayRunAsAccount: 'afterwards that code may run as the account',
	MayFill: 'afterwards the order can be filled by whoever its terms allow',
	MayUseSignature: 'afterwards whoever holds the signature may submit it'
};

/** The glossary keys a request's answers need. */
const GLOSS_OF: Record<string, string[]> = {
	AllowUnlimited: ['allowance', 'unlimited'],
	AllowManyUnlimited: ['allowance', 'unlimited'],
	AllowUpTo: ['allowance'],
	AllowAll: ['allowance'],
	AllowOnce: ['allowance'],
	AllowMany: ['allowance'],
	Revoke: ['revoke'],
	NameDelegate: ['delegate'],
	DelegateAccount: ['eip7702'],
	Order: ['order'],
	OrderMany: ['order'],
	OffChainSignature: ['signature']
};

/** A party's name as the card gives it (its identity's, else its own), or ''. */
const nameOf = (p: Obj): string =>
	(isObj(p.identity) ? str((p.identity as Obj).name) : '') || str(p.name) || str(p.label);

const ZERO = /^0x0{40}$/i;

/**
 * An amount at the precision the card shows it: the card's own shortening (`readable`, "≈" when
 * digits were cut: 0.0670312065 → "≈0.0670312", 50.000002 → "≈50"); the typed figure otherwise.
 */
export function shown(text: string): string {
	const t = text.replace(/,/g, '').trim();
	if (!/^\d+(?:\.\d+)?$/.test(t)) return text;
	return readable(t, 'en-US').text;
}

/**
 * A bound (a minimum, a maximum) at the card's precision without "≈": cut toward what keeps the
 * bound true (a minimum down, a maximum up): "at least 5009.013824" is "at least 5,009.01".
 */
export function bound(text: string, toward: 'down' | 'up'): string {
	// The card's own figure, exactly as its content row shows it (format/gist-amount.ts
	// `amountShown`: the exact value, grouped). Round 11 (expert blind test F18): rounded "up" to the
	// headline's precision, an at-most bound read "22,662.8" where the card says 22,662.707394.
	void toward;
	const t = text.replace(/,/g, '').trim();
	if (!/^\d+(?:\.\d+)?$/.test(t)) return text;
	return readable(t, 'en-US').full;
}

/**
 * What a control write changes, in words (the core's \`ControlSlot\`): a Safe's implementation is
 * the code the Safe runs, which decides who controls it and what it holds.
 */
const controlWhat = (w: Obj, of: string): string => {
	switch (kindOf(w.slot)) {
		case 'SafeImplementation':
			return `the implementation of the Safe ${of.replace(/^the Safe /, '')} (the code the Safe runs, which decides who controls it and what it holds)`;
		case 'Eip1967Implementation':
			return `the implementation of ${of} (the code it runs)`;
		case 'Eip1967Admin':
			return `the admin of ${of} (who may replace its code)`;
		case 'Eip1967Beacon':
			return `the beacon of ${of} (where it reads which code to run)`;
		default:
			return `control of ${of}`;
	}
};

/** An asset as a person names it: its symbol, an NFT by its collection and number. */
const assetNameOf = (a: Obj, short: (address: string) => string): string => {
	const id = str(a.token_id);
	const name = str(a.symbol) || (isObj(a.identity) ? str((a.identity as Obj).name) : '');
	if (id) return `${name || short(str(a.address))} #${id}`;
	return name || short(str(a.address));
};

/** The raw report value (`Classified`), or null. */
const reportOf = (view: unknown): Obj | null => {
	const v = view as Obj;
	const r = (isObj(v) && 'result' in v ? v.result : v) as Obj;
	return isObj(r) && kindOf(r) === 'Classified' && isObj(r.value) ? (r.value as Obj) : null;
};

/** The signer's address (lower case), from the request's typed envelope or its From fact. */
const signerOf = (report: Obj): string => {
	const req = isObj(report.request) ? (report.request as Obj) : null;
	const from = str(req?.from);
	if (/^0x[0-9a-fA-F]{40}$/.test(from)) return from.toLowerCase();
	const fact = list(report.facts).find(
		(f) => isObj(f) && ['From', 'Signer'].includes(str(f.label))
	) as Obj | undefined;
	return str(fact?.value).toLowerCase();
};

/** An amount's text, comparable ("1,000.5" → "1000.5"). */
const num = (t: string) => t.replace(/,/g, '').replace(/^[≈~]/, '').trim();

/** The request's shape, from its typed answers (for the writer's examples). */
function shapeOf(o: OverviewView, isSafe: boolean, method: string): PlainShape {
	const what = o.what?.id ?? '';
	const now = o.now?.id ?? '';
	const calls = o.calls ?? [];
	if (calls.length) return FAILING.has(now) ? 'batch_fails' : 'batch';
	if (FAILING.has(now)) return 'fails';
	if (what === 'SignIn') return 'sign_in';
	if (what === 'Order') return 'order';
	if (what === 'OrderMany') return 'order_many';
	if (what === 'DelegateAccount') return 'eip7702';
	if (what === 'NameDelegate') return 'delegate';
	if (isSafe || now === 'WhenExecuted') {
		if (what === 'Revoke') return 'safe_revoke';
		if (what === 'HandControl') return 'safe_control';
		if (what === 'RunCodeAs') return 'safe_code';
		return 'safe_send';
	}
	if (/^Allow/.test(what))
		return now === 'OffChainSignature' ? 'permit' : /Many/.test(what) ? 'approve_many' : 'approve';
	if (what === 'Swap') return 'swap';
	if (what === 'SendAsset' || what === 'SendMany')
		return o.what?.slots.some((sl) => sl.kind === 'Asset' && /#\d/.test(sl.value))
			? 'send_nft'
			: 'send';
	if (what === 'DescribedCall')
		return (o.what?.slots ?? []).some((sl) => /borrow/i.test(sl.value)) ? 'borrow' : 'deposit';
	void method;
	return 'call';
}

/** The sheet for this report: its facts, its licensed relations, its glossary. Null: none. */
export function plainSheetOf(view: unknown, o: OverviewView | null = null): PlainSheet | null {
	const report = reportOf(view);
	const ov = report && isObj(report.overview) ? (report.overview as Obj) : null;
	const view_ = o ?? overviewOf(view as never);
	if (!report || !ov || !view_?.what) return null;
	const signer = signerOf(report);
	// An address as the card beside the sentence shortens it (format/address.ts): one form for both.
	const short = cardShortsOf(ov);
	const assetName = (a: Obj) => assetNameOf(a, short);
	// The card's perspective (the core's `Report.perspective`): absent or Signer, the reader signs.
	const observer = kindOf(report.perspective) === 'Observer';
	const facts: PlainFact[] = [];
	const add = (text: string) => facts.push({ id: `P${facts.length + 1}`, text });
	const calls = list(ov.calls).filter(isObj);
	const batch = calls.length > 0;
	const method = str(report.method);
	const what = kindOf((ov.what as Obj).id);
	const now = view_.now?.id ?? '';

	// Each party once, named as the card names it: its name, else its short address.
	const parties = new Map<string, { address: string; name: string; designator: string }>();
	const called = calledContractsOf(view, view_);
	/** Token contracts the request names by symbol: never by their implementation's name. */
	const tokens = new Map<string, string>();
	const unnamed: string[] = [];
	const remember = (address: string, name: string) => {
		const a = address.toLowerCase();
		if (!/^0x[0-9a-f]{40}$/.test(a) || a === signer) return;
		const known = parties.get(a);
		const n = known?.name || name;
		parties.set(a, { address: a, name: n, designator: n || short(address) });
	};
	const answerLines: Obj[] = [ov.what as Obj, ...calls, ov.now as Obj, ov.later as Obj].filter(
		isObj
	);
	for (const l of answerLines)
		for (const sl of [
			...list(l.slots),
			...(isObj(l.point) ? list((l.point as Obj).slots) : [])
		].filter(isObj)) {
			if (kindOf(sl) === 'Party' && isObj(sl.party))
				remember(str((sl.party as Obj).address), nameOf(sl.party as Obj));
			if (kindOf(sl) === 'Asset' && isObj(sl.asset)) {
				const a = sl.asset as Obj;
				if (str(a.address) && str(a.symbol))
					tokens.set(str(a.address).toLowerCase(), str(a.symbol));
			}
		}
	for (const c of called) {
		const sym = tokens.get(c.address.toLowerCase());
		if (sym) {
			// A token is its symbol ("the USDC token"), not "FiatTokenV2_2".
			if (c.name && c.name !== sym) unnamed.push(c.name);
			parties.set(c.address.toLowerCase(), {
				address: c.address.toLowerCase(),
				name: `the ${sym} token`,
				designator: `the ${sym} token`
			});
		} else remember(c.address, c.name);
	}
	const who = (address: string, isSigner = false) => {
		const a = address.toLowerCase();
		if (isSigner || a === signer) return 'you';
		if (ZERO.test(a)) return 'the zero address (a mint)';
		return parties.get(a)?.designator ?? short(address);
	};
	// Accounts the report reads as contracts (their cards' `is_contract`): said "the contract",
	// never "the account", where the core types the slot as an account.
	const contractsAt = new Set(
		list(report.contracts).flatMap((c) =>
			isObj(c) && isObj(c.card) && (c.card as Obj).is_contract === true
				? [str((c.card as Obj).address).toLowerCase()]
				: []
		)
	);
	const isContractAt = (a: unknown) => contractsAt.has(str(a).toLowerCase());
	/** An answer's words; what is controlled is "the contract" when the line's account is one. */
	const saidOf = (line: Obj): string | null | undefined => {
		// "Only as its code allows" says nothing checkable: what the party's published source
		// lets it do instead (its role note, where its code matches), else nothing at all.
		if (kindOf(line.id) === 'MayMoveOnlyAs') return movesOnlyAs(line);
		const said = SAID[kindOf(line.id)];
		const ofContract = list(line.slots).some(
			(sl) =>
				isObj(sl) &&
				kindOf(sl.kind) === 'Account' &&
				isObj(sl.account) &&
				kindOf((sl.account as Obj).kind) !== 'Safe' &&
				isContractAt((sl.account as Obj).address)
		);
		// Control handed over: said with its subject and its object, as the slots name them
		// ("afterwards 0x57ba… may control LendingPoolAddressesProvider"), never "the party …
		// the account" (round 8: "it may control the account", of a contract).
		if (said && kindOf(line.id) === 'MayControl') {
			const parts = slotFacts(line);
			const of = (k: string) =>
				parts.find((x) => x.startsWith(`${k}: `))?.slice(k.length + 2) ?? null;
			const ctl = of('Controller');
			// The controlled contract: its Target slot, or (as the core types it since round 10)
			// the contract in the Owner role ("contract (Owner): LendingPoolAddressesProvider").
			const target = of('Target') ?? of('contract (Owner)');
			return said
				.replace(/\bthe party\b/, ctl ?? 'the party')
				.replace(/\bthe account\b/, target ?? (ofContract ? 'the contract' : 'the account'));
		}
		return said && ofContract ? said.replace(/\bthe account\b/, 'the contract') : said;
	};
	/** A listed party's own rule for moving tokens, from its published source (its role note). */
	const movesOnlyAs = (line: Obj): string | null => {
		const slots = list(line.slots).filter(isObj);
		const party = slots.find((sl) => kindOf(sl.kind) === 'Party' && isObj(sl.party));
		const p = party ? (party.party as Obj) : null;
		const id = p && isObj(p.identity) ? (p.identity as Obj) : null;
		const note = id && isObj(id.role_note) ? (id.role_note as Obj) : null;
		if (!p || !note || note.code_matches !== true) return null;
		const asset = slots
			.filter((sl) => kindOf(sl.kind) === 'Asset' && isObj(sl.asset))
			.map((sl) => assetName(sl.asset as Obj))[0];
		const name = who(str(p.address));
		const tokens = asset ? `your ${asset}` : 'your tokens';
		switch (kindOf(note.id)) {
			case 'Permit2MovesOnlyWhatOwnersGrant':
				return `afterwards ${name} moves ${tokens} only for a spender you approve inside Permit2, or with a further permit you sign (its published source)`;
			// Whom the router pulls from (its caller) says nothing about what the signer allowed: the
			// card's own row (it may take the token through Permit2) is the sentence's, nothing more.
			// The router's own rule bounds what the allowance can be used for: it pulls through Permit2
			// only from the account that calls it, inside that account's own trade, what the trade asks
			// for. The card's "later" row says so; a sentence saying the amount alone ("may take your
			// FIONA with no limit") contradicted it (round 11, permit2-signature): the fact is shown.
			case 'UniversalRouterPaysFromCaller':
				return `afterwards ${name} can spend ${tokens} only inside a trade you send yourself, and only what that trade asks for (its published source; it pulls only from the account that calls it)`;
			default:
				return str(note.text) ? `afterwards: ${str(note.text)} (its published source)` : null;
		}
	};
	// A Safe transaction the signer signs: the Safe executes it later (its target is a card of the report).
	const isSafe = list(report.contracts).some(
		(c) => isObj(c) && /^Safe transaction target/.test(str(c.title))
	);
	const shape = shapeOf(view_, isSafe, method);

	// What kind of thing is signed.
	add(
		batch
			? `a batch of ${calls.length} calls you send, run in this order${/Atomic/.test(JSON.stringify(report.facts ?? '')) ? ', all or none' : ''}`
			: now === 'OffChainSignature'
				? `an off-chain signature: signing sends nothing to the chain by itself`
				: now === 'WhenExecuted' || isSafe
					? `a ${isSafe ? 'Safe ' : ''}transaction you sign: it takes effect only once ${isSafe ? 'the Safe' : 'the account'} executes it`
					: method === 'eth_sendUserOperation'
						? 'a user operation your smart account sends'
						: /^eth_send|^wallet_sendCalls/.test(method)
							? 'a transaction you send'
							: `a request (${method})`
	);

	/** One answer's slots, said as facts, each party by its one designator. */
	/** The asset of a bound's role in the same answer (" USDT"), so the bound reads as an amount. */
	const boundAsset = (line: Obj, role: string): string => {
		// A minimum is of what you get, a maximum of what you give, when no asset has its own role.
		const of = (r: string) =>
			list(line.slots).find(
				(x) => isObj(x) && kindOf(x) === 'Asset' && kindOf(x.role) === r && isObj(x.asset)
			) as Obj | undefined;
		const a = of(role) ?? (role === 'Min' ? of('Get') : role === 'Max' ? of('Give') : undefined);
		const sym = a ? str((a.asset as Obj).symbol) : '';
		return sym ? ` ${sym}` : '';
	};
	const slotFacts = (line: Obj): string[] => {
		const out: string[] = [];
		for (const sl of list(line.slots).filter(isObj)) {
			const role = kindOf(sl.role);
			switch (kindOf(sl)) {
				case 'Party': {
					const p = isObj(sl.party) ? (sl.party as Obj) : {};
					out.push(
						// Whether it has code is the card's point to raise, not a word of the paragraph.
						// A party with no address (a sign-in's site) is said by its name.
						`${role || 'party'}: ${str(p.address) ? who(str(p.address)) : str(p.name)}`
					);
					break;
				}
				case 'Asset': {
					const a = isObj(sl.asset) ? (sl.asset as Obj) : {};
					const owner = isObj(sl.owner) ? (sl.owner as Obj) : null;
					out.push(
						`asset (${role}): ${assetName(a)}${owner && owner.is_signer !== true ? `, held by ${who(str(owner.address))}` : ''}`
					);
					break;
				}
				case 'Amount': {
					const m = isObj(sl.amount) ? (sl.amount as Obj) : {};
					out.push(
						m.unlimited === true
							? `amount (${role}): unlimited`
							: m.raw === true
								? `amount (${role}): ${str(m.text)} raw units (not a token amount)`
								: m.at_least === true || m.at_most === true
									? // A bound is the request's own exact figure: at the card's precision, no "≈".
										`amount (${role}): ${m.at_most === true ? 'at most' : 'at least'} ${bound(str(m.text), m.at_most === true ? 'up' : 'down')}${boundAsset(line, role)}`
									: `amount (${role}): ${shown(str(m.text))}`
					);
					break;
				}
				case 'Args': {
					for (const a of list(sl.args).filter(isObj)) {
						const v = str(a.value);
						// A raw count too long to read: said to be one, so the writer never turns it into
						// tokens (round 11: "1 token" for 10^18, six drafts in a row).
						if (/^\d[\d,]{12,}$/.test(v)) {
							out.push(
								`argument ${str(a.name)} = a raw number (its token's decimals are not given: never said, never converted into tokens)`
							);
							continue;
						}
						out.push(
							`argument ${str(a.name)} = ${/^0x[0-9a-fA-F]{40}$/.test(v) ? who(v) : v}${/^\d{4,}$/.test(v.replace(/,/g, '')) ? ' (a raw number, not an amount of a token)' : ''}`
						);
					}
					break;
				}
				case 'Described': {
					const c = isObj(sl.call) ? (sl.call as Obj) : {};
					const title =
						str(isObj(c.interpolated) ? (c.interpolated as Obj).text : '') ||
						str(isObj(c.intent) ? (c.intent as Obj).text : '');
					if (title) out.push(`its descriptor (its publisher's words) reads it as "${title}"`);
					break;
				}
				case 'Fields': {
					// A described call's arguments, as its descriptor lays them out (the card's rows): each
					// by its argument's name and its value, as the Args of an undescribed call are.
					for (const f of list(sl.fields).filter(isObj)) {
						const v = isObj(f.value) ? (f.value as Obj) : {};
						const address = str(v.address);
						const named = isObj(v.note) ? str((v.note as Obj).name).replace(/\s*\(.*$/, '') : '';
						const value = /^0x[0-9a-fA-F]{40}$/.test(address)
							? parties.has(address.toLowerCase()) || !named
								? who(address)
								: named
							: str(v.text) || str(v.value);
						const name = str(f.path).split('.').pop() || str(f.label);
						if (!value || !name || /^\d[\d,]{12,}$/.test(value)) continue;
						out.push(
							`argument ${name} = ${value}${/^\d{4,}$/.test(value.replace(/,/g, '')) ? ' (a raw number, not an amount of a token)' : ''}`
						);
					}
					break;
				}
				case 'Time':
					out.push(
						/Usable/.test(role)
							? `the signature can be used until ${str(sl.text_utc)} (a deadline for submitting the signature, not an end of what it allows)`
							: /Expir|Until|Valid/.test(role)
								? `what it allows ends at ${str(sl.text_utc)}`
								: `time (${role}): ${str(sl.text_utc)}`
					);
					break;
				case 'Count':
					if (role !== 'Args' && role !== 'Changes') out.push(`count (${role}): ${str(sl.count)}`);
					break;
				case 'Revert':
					out.push(`error: "${str(sl.text)}"`);
					break;
				case 'Compared': {
					const c = isObj(sl.compared) ? (sl.compared as Obj) : {};
					const a = isObj(c.asset) ? (c.asset as Obj) : {};
					const d = typeof a.decimals === 'number' ? a.decimals : null;
					const fmt = (raw: string) => {
						if (d === null || !/^\d+$/.test(raw)) return raw;
						const pad = raw.padStart(d + 1, '0');
						return `${pad.slice(0, pad.length - d)}.${pad.slice(pad.length - d)}`.replace(
							/\.?0+$/,
							''
						);
					};
					out.push(
						`the run received ${fmt(str(c.received_raw))} ${str(a.symbol)}, short of the ${fmt(str(c.argument_raw))} ${str(a.symbol)} minimum the call asks for (${str(c.argument)})`
					);
					break;
				}
				case 'Text':
					if (role === 'Function') out.push(`function: ${str(sl.text)}`);
					break;
				case 'ControlWrite': {
					const w = isObj(sl.write) ? (sl.write as Obj) : {};
					out.push(
						`control changes (simulated): ${controlWhat(w, who(str(w.account)))}, ${who(str(w.before))} → ${who(str(w.after))}`
					);
					break;
				}
				case 'Account': {
					const a = isObj(sl.account) ? (sl.account as Obj) : {};
					out.push(
						kindOf(a.kind) !== 'Safe' && isContractAt(a.address)
							? `contract (${role}): ${who(str(a.address))}`
							: `account (${role}): ${kindOf(a.kind) === 'Safe' ? 'the Safe ' : ''}${who(str(a.address))}`
					);
					break;
				}
				default:
					break;
			}
		}
		return out;
	};
	const lines: { label: string; line: Obj }[] = [
		{ label: batch ? 'the batch' : 'what you sign', line: ov.what as Obj },
		...calls.map((line, i) => ({ label: `call ${i + 1}`, line })),
		...(isObj(ov.now) ? [{ label: 'the run (simulation)', line: ov.now as Obj }] : []),
		...(isObj(ov.later) ? [{ label: 'afterwards (later)', line: ov.later as Obj }] : [])
	];
	for (const { label, line } of lines) {
		if (!isObj(line)) continue;
		const said = saidOf(line);
		// An answer that says nothing checkable is left out (the card still shows it).
		if (said === null) continue;
		const parts = slotFacts(line);
		add(`${label}: ${said ?? kindOf(line.id)}${parts.length ? `; ${parts.join('; ')}` : ''}`);
		// The core's point under an answer, when it is part of the action (a control handed over);
		// a finding about a party (new, unlisted) stays on the card.
		if (
			isObj(line.point) &&
			/^(?:Hand|Run|Allow|Send|May|Name|Delegate)/.test(kindOf((line.point as Obj).id))
		) {
			const pp = slotFacts(line.point as Obj);
			if (pp.length) add(`${label}, also: ${pp.join('; ')}`);
		}
	}
	// The functions called, by call (a token's standard function is the card's template: left out).
	const standardFns: string[] = [];
	for (const c of called) {
		const fn = /^(\w+)\(/.exec(c.signature)?.[1];
		if (!fn) continue;
		if (c.standard) {
			standardFns.push(fn);
			continue;
		}
		add(`${c.call ? `call ${c.call}: ` : ''}you call ${fn} on ${who(c.address)}`);
	}

	// Who gives and gets what, as the core's flow types it: the verb is the flow's, never a guess.
	const order = /^Order/.test(what);
	const via = order
		? [...parties.values()]
				.filter((p) =>
					list((ov.what as Obj).slots).some(
						(sl) =>
							isObj(sl) &&
							kindOf(sl.role) === 'Via' &&
							isObj(sl.party) &&
							str((sl.party as Obj).address).toLowerCase() === p.address
					)
				)
				.map((p) => p.designator)
		: [];
	const recipients = new Set<string>();
	/** Who gives what to whom, as typed (the flow, and the balance changes): direction is checked against it. */
	const moves: PlainSheet['moves'] = [];
	const changes = list(ov.changes).filter(isObj);
	for (const e of list(ov.flow).filter(isObj)) {
		const from = isObj(e.from) ? (e.from as Obj) : {};
		const to = isObj(e.to) ? (e.to as Obj) : {};
		const a = isObj(e.asset) ? (e.asset as Obj) : {};
		const m = isObj(e.amount) ? (e.amount as Obj) : {};
		const amt = (str(a.token_id) ? assetName(a) : `${shown(str(m.text))} ${assetName(a)}`).trim();
		moves.push({
			sym: str(a.symbol) || assetName(a),
			from: str(from.address).toLowerCase(),
			to: str(to.address).toLowerCase(),
			fromYou: from.is_signer === true,
			toYou: to.is_signer === true
		});
		const f = who(str(from.address), from.is_signer === true);
		const t = who(str(to.address), to.is_signer === true);
		const k = kindOf(e.kind);
		// An order: the settlement contract only carries it; what you give goes to whoever fills it.
		if (order) continue;
		if (to.is_signer !== true && str(to.address) && !changes.length)
			recipients.add(str(to.address).toLowerCase());
		const not = e.happens === false ? ' (not in this run)' : '';
		add(
			k === 'Permits'
				? `you allow ${t} to move up to ${amt}${not}`
				: k === 'Controls'
					? `${t} gets control${not}`
					: f === 'you'
						? `you give ${amt} to ${t}${not}`
						: t === 'you'
							? `you get ${amt} from ${f}${ZERO.test(str(from.address)) ? ' (minted to you)' : ''}${not}`
							: `${f} sends ${amt} to ${t}${not}`
		);
	}
	if (order) {
		add(
			'what you give goes to whoever fills the order (the settlement contract only carries it); you get what the order says you get'
		);
	}
	// The run's balance changes (simulated), each account once.
	const seen = new Set<string>();
	for (const c of changes) {
		const a = isObj(c.asset) ? (c.asset as Obj) : {};
		const m = isObj(c.amount) ? (c.amount as Obj) : {};
		const w = who(str(c.account), c.is_signer === true && !isSafe); // (a Safe transaction acts as the Safe)
		const text = `in the simulation, ${w} ${kindOf(c.sign) === 'Out' ? (w === 'you' ? 'send out' : 'sends out') : w === 'you' ? 'receive' : 'receives'} ${str(c.token_id) || str(a.token_id) ? assetName(a) : `${shown(str(m.text))} ${assetName(a)}`}`;
		moves.push(
			kindOf(c.sign) === 'In'
				? {
						sym: str(a.symbol) || assetName(a),
						from: '',
						to: str(c.account).toLowerCase(),
						fromYou: false,
						toYou: c.is_signer === true
					}
				: {
						sym: str(a.symbol) || assetName(a),
						from: str(c.account).toLowerCase(),
						to: '',
						fromYou: c.is_signer === true,
						toYou: false
					}
		);
		if (c.is_signer !== true && kindOf(c.sign) === 'In' && str(c.account))
			recipients.add(str(c.account).toLowerCase());
		if (!seen.has(text)) add(text);
		seen.add(text);
	}
	// In a batch, the path of the tokens (the token's own events): who takes them from you.
	if (batch)
		for (const i of evidenceOf(view as never)) {
			if (i.section !== 'Simulation' || !i.label.startsWith('Token event Transfer')) continue;
			const sym = /^Token event Transfer: (\S+)/.exec(i.label)?.[1] ?? '';
			const m = /^from (0x[0-9a-fA-F]{40}) to (0x[0-9a-fA-F]{40}), amount ([\d.,]+)/.exec(i.text);
			if (m)
				add(
					`in the simulation (the token's own event): ${m[3]} ${sym} moves from ${who(m[1])} to ${who(m[2])}`
				);
		}

	// Relations, each from typed evidence only.
	const relations: PlainRelation[] = [];
	if (batch)
		relations.push({ kind: 'order', text: 'the calls run in this order (first … then …)' });
	const answers = answersOf(view_);
	const partyAddr = (l: OverviewPoint, roles?: string[]) =>
		l.slots
			.filter((sl) => sl.kind === 'Party' && (!roles || roles.includes(sl.role)))
			.map((sl) => (sl.address ?? sl.value).toLowerCase());
	answers.forEach(({ call, line }) => {
		if (!/^Allow/.test(line.id)) return;
		const spender = partyAddr(line, ['Spender', 'Operator'])[0];
		if (!spender) return;
		for (const later of answers) {
			if (call === null || later.call === null || later.call <= call) continue;
			const target =
				partyAddr(later.line).includes(spender) ||
				called.some((c) => c.call === later.call && c.address.toLowerCase() === spender);
			if (target)
				relations.push({
					kind: 'same_party',
					text: `the party allowed in call ${call} (${who(spender)}) is the contract call ${later.call} calls`
				});
		}
		const amount = line.slots.find((sl) => sl.kind === 'Amount')?.value ?? '';
		const asset = line.slots.find((sl) => sl.kind === 'Asset');
		const out = changes.find(
			(c) =>
				c.is_signer === true &&
				kindOf(c.sign) === 'Out' &&
				isObj(c.asset) &&
				str((c.asset as Obj).address).toLowerCase() === (asset?.address ?? '').toLowerCase()
		);
		const taken = out && isObj(out.amount) ? str((out.amount as Obj).text) : '';
		if (amount && taken && num(amount) === num(taken))
			relations.push({
				kind: 'same_amount',
				text: `the amount allowed${call ? ` in call ${call}` : ''} (${amount} ${asset?.value ?? ''}) is the amount the run takes from you`
			});
	});
	if (recipients.size)
		relations.push({
			kind: 'destination',
			text: `the run's assets go to ${recipients.size} account${recipients.size > 1 ? 's' : ''}: ${[...recipients].map((r) => who(r)).join(', ')}`
		});
	if (isObj(ov.later) && saidOf(ov.later as Obj) !== null)
		relations.push({
			kind: 'remains',
			text: `afterwards: ${saidOf(ov.later as Obj) ?? kindOf((ov.later as Obj).id)}`
		});
	// What the run changes in control (an implementation, an owner), as the core types it.
	for (const sl of list(isObj(ov.now) ? (ov.now as Obj).slots : []).filter(isObj))
		if (kindOf(sl) === 'ControlWrite' && isObj(sl.write)) {
			const w = sl.write as Obj;
			relations.push({
				kind: 'control_change',
				text: /Implementation$/.test(kindOf(w.slot))
					? `signing this (once executed) replaces ${controlWhat(w, who(str(w.account)))}: from then on it is the code at ${who(str(w.after))} (before: ${who(str(w.before))})`
					: `signing this (once executed) changes ${controlWhat(w, who(str(w.account)))} from ${who(str(w.before))} to ${who(str(w.after))}`
			});
		}
	// Core round 25: which call each balance change happens in, the allowances the run draws on and
	// what is left of them, a debt the run opens. Each from the core's typed rows only.
	const units = (raw: string, decimals: unknown) => {
		const d = typeof decimals === 'number' ? decimals : null;
		if (d === null || !/^\d+$/.test(raw)) return `${raw} raw units`;
		const pad = raw.padStart(d + 1, '0');
		const whole = pad.slice(0, pad.length - d);
		const frac = pad.slice(pad.length - d).replace(/0+$/, '');
		return frac ? `${whole}.${frac}` : whole;
	};
	const run = isObj(report.simulation) ? (report.simulation as Obj) : {};
	const symOf = (row: Obj) => str(row.symbol) || `the token at ${short(str(row.token))}`;
	const callWord = (n: unknown) => (typeof n === 'number' ? `call ${n}` : '');
	if (batch)
		for (const c of changes) {
			const ns = list(c.calls).filter((n): n is number => typeof n === 'number');
			if (!ns.length) continue;
			const a = isObj(c.asset) ? (c.asset as Obj) : {};
			const w = who(str(c.account), c.is_signer === true && !isSafe); // (a Safe transaction acts as the Safe)
			const out = kindOf(c.sign) === 'Out';
			// Neutral, as the card says it (减少 / 增加): no verdict word ("lose") for a check to excuse.
			const whose = w === 'you' ? 'your' : `${w}'s`;
			relations.push({
				kind: 'in_call',
				text: `in the simulation, ${str(a.symbol) || assetName(a)} ${out ? 'leaves' : 'arrives in'} ${whose} account during ${ns.map((n) => `call ${n}`).join(' and ')}`
			});
		}
	for (const u of list(run.allowance_uses).filter(isObj)) {
		const src = isObj(u.source) ? (u.source as Obj) : { kind: str(u.source) };
		const from =
			kindOf(src) === 'Granted'
				? typeof src.call === 'number'
					? `the allowance granted in call ${src.call}`
					: 'an allowance granted earlier in this same transaction'
				: kindOf(src) === 'Signature'
					? `an allowance a ${src.permit2 === true ? 'Permit2 ' : ''}signature set${typeof src.call === 'number' ? ` in call ${src.call}` : ''}`
					: 'an allowance that was there before this request';
		const at = callWord(u.call);
		relations.push({
			kind: 'allowance_used',
			text: `in the simulation${at ? `, during ${at}` : ''}, ${who(str(u.spender))} takes ${units(str(u.amount_raw), u.decimals)} ${symOf(u)} from ${who(str(u.owner))}${u.through_permit2 === true ? ' through Permit2' : ''}, using ${from}`
		});
	}
	for (const l of list(run.allowances_left).filter(isObj)) {
		const owner = who(str(l.owner));
		const spender = who(str(l.spender));
		const what = `${spender}'s allowance over ${owner === 'you' ? 'your' : `${owner}'s`} ${symOf(l)}${l.through_permit2 === true ? ' (through Permit2)' : ''}`;
		const amount = str(l.amount_raw);
		if (!amount) {
			relations.push({
				kind: 'allowance_left',
				text: `after the run, what is left of ${what} is not determined (the token does not answer)`
			});
			continue;
		}
		if (amount === '0' && l.used === true && l.set_in_run === true)
			relations.push({
				kind: 'allowance_used_up',
				text: `${what}, granted in this request, is used up in the run: nothing is left`
			});
		relations.push({
			kind: 'allowance_left',
			text: `after the run, ${what} is ${amount === '0' ? 'zero: nothing is left' : l.unlimited === true ? 'unlimited' : units(amount, l.decimals)}`
		});
	}
	for (const d of list(run.debt_tokens).filter(isObj))
		relations.push({
			kind: 'debt',
			text: `in the simulation, ${who(str(d.holder))} ${who(str(d.holder)) === 'you' ? 'are' : 'is'} given ${units(str(d.minted_raw), d.decimals)} ${symOf(d)}, a debt token: it records a debt ${who(str(d.holder)) === 'you' ? 'you owe' : 'it owes'}${d.confirmed_by_pool === true ? '' : ' (as the token itself says; its pool does not confirm it)'}`
		});
	const revert = view_.now?.slots.find((sl) => sl.kind === 'Revert')?.value;
	if (FAILING.has(now) && revert)
		relations.push({ kind: 'fails_with', text: `the run fails with "${revert}"` });

	// Does saying the run add anything? Not when it only moves what the request already states.
	const stated = new Set<string>();
	for (const l of answers.map((a) => a.line))
		for (const sl of l.slots) if (sl.kind === 'Amount' && sl.value) stated.add(num(sl.value));
	const statedAssets = new Set(
		answers.flatMap(({ line }) =>
			line.slots.filter((sl) => sl.kind === 'Asset').map((sl) => (sl.address ?? '').toLowerCase())
		)
	);
	const extra = changes.some((c) => {
		const m = isObj(c.amount) ? str((c.amount as Obj).text) : '';
		const asset = isObj(c.asset) ? str((c.asset as Obj).address).toLowerCase() : '';
		const nft = !!str(c.token_id) || (isObj(c.asset) && !!str((c.asset as Obj).token_id));
		if (nft && statedAssets.has(asset)) return false;
		if (c.is_signer === true && kindOf(c.sign) === 'Out') return !stated.has(num(m));
		if (c.is_signer === true) return true; // what comes back is not in the request
		// Another account: a stated recipient of a stated amount adds nothing.
		const named = parties.has(str(c.account).toLowerCase());
		return !(named && stated.has(num(m)));
	});
	const minimum = answers.some(({ line }) => line.slots.some((sl) => /at least|≈/.test(sl.value)));
	// A control change the run shows (an implementation, an owner): the request does not state it.
	const controls = view_.now?.slots.some((sl) => sl.kind === 'ControlWrite') ?? false;
	const runAdds =
		FAILING.has(now) ||
		UNDETERMINED.has(now) ||
		extra ||
		controls ||
		(minimum && changes.length > 0);

	// The action's term, and the glossary its terms need.
	const ids = [view_.what.id, ...answers.map((a) => a.line.id), now];
	const termId = ids.find((id) => TERMS[id]);
	const keys = new Set(ids.flatMap((id) => GLOSS_OF[id] ?? []));
	const hay = facts.map((f) => f.text).join('\n');
	if (/\bPermit2\b/.test(hay)) keys.add('permit2');
	if (isSafe) keys.add('safe');
	if (method === 'eth_sendUserOperation') keys.add('userOperation');
	const raw = [
		...new Set(
			[
				...hay.matchAll(/= (\d[\d,]{3,}) \(a raw number/g),
				...hay.matchAll(/(\d[\d,]*) raw units/g)
			].map((m) => num(m[1]))
		)
	];
	const symbols = [
		...new Set(
			answers.flatMap(({ line }) =>
				line.slots.filter((sl) => sl.kind === 'Asset').map((sl) => sl.value)
			)
		)
	];
	if (symbols.length > 3)
		add(`the request names ${symbols.length} tokens: say "${symbols.length} tokens", not each one`);
	// A run that adds nothing is not shown to the writer at all: it is not to be said.
	if (!runAdds)
		for (let k = facts.length - 1; k >= 0; k--)
			if (
				/^the run \(simulation\): (?:RunSucceeds|RunGrants|RunRevokes)\b|^in the simulation\b/.test(
					facts[k].text
				)
			)
				facts.splice(k, 1);
	// The reader is not the signer: the facts never call the signer "you".
	// The reader is not the one acting: the facts say who does it, in the third person.
	const message =
		now === 'OffChainSignature' ||
		now === 'WhenExecuted' ||
		what === 'SignIn' ||
		/^(?:eth_sign|personal_sign)/.test(method);
	const actor = message
		? { en: 'the signer', zh: '签名者', 'zh-TW': '簽署者' }
		: { en: 'the sender', zh: '发送方', 'zh-TW': '發送方' };
	const mined = isObj(report.mined) ? kindOf((report.mined as Obj).status) : '';
	const past = mined === 'Succeeded' || mined === 'Failed';
	if (observer)
		for (const f of facts) {
			// What the transaction itself did is its receipt's (past, once mined); what a run shows
			// is the simulation's, said as it shows it.
			const run = /^(?:the run \(simulation\)|in the simulation\b|afterwards\b)/.test(f.text);
			f.text = f.text
				.replace(
					/\(?"?\byou\b"?\)?(?: \(the signer\))?(?: ([a-z]+)\b)?/g,
					(_, verb: string | undefined) =>
						verb ? `${actor.en} ${conjugated(verb, past && !run)}` : actor.en
				)
				.replace(/\byour\b/g, `${actor.en}'s`);
		}
	// A mined transaction that failed: its receipt's outcome is a fact of its own (the card's mined
	// section). One that succeeded adds nothing to say, as a run that succeeds does not.
	if (mined === 'Failed')
		facts.push({
			// After the facts left out above: a fresh id, never one in use.
			id: `P${Math.max(0, ...facts.map((f) => Number(f.id.slice(1)) || 0)) + 1}`,
			text: 'on chain (its receipt): the transaction failed (reverted)'
		});
	// Every typed figure, and how the card shows it.
	const figures: PlainSheet['figures'] = [];
	for (const l of answerLines)
		for (const sl of list(l.slots).filter(isObj)) {
			if (kindOf(sl) !== 'Amount' || !isObj(sl.amount)) continue;
			const m = sl.amount as Obj;
			if (m.unlimited === true || m.raw === true) continue;
			const full = num(str(m.text));
			// A bound is said as the facts say it: its exact figure at the card's precision, no "≈".
			const d =
				m.at_least === true || m.at_most === true
					? bound(full, m.at_most === true ? 'up' : 'down')
					: shown(full);
			// The asset of the same role in the same answer.
			const asset = list(l.slots).find(
				(x) => isObj(x) && kindOf(x) === 'Asset' && kindOf(x.role) === kindOf(sl.role)
			) as Obj | undefined;
			figures.push({
				full,
				display: num(d.replace(/^≈/, '')),
				qualified: d.startsWith('≈') || m.at_least === true || m.at_most === true,
				approx: d.startsWith('≈'),
				sym: isObj(asset?.asset) ? str((asset!.asset as Obj).symbol) : ''
			});
		}
	for (const c of changes) {
		const full = isObj(c.amount) ? num(str((c.amount as Obj).text)) : '';
		if (!full) continue;
		const d = shown(full);
		figures.push({
			full,
			display: num(d.replace(/^≈/, '')),
			qualified: d.startsWith('≈'),
			approx: d.startsWith('≈'),
			sym: isObj(c.asset) ? str((c.asset as Obj).symbol) : ''
		});
	}
	// Expired: its deadline is a time that has passed, never one it "can be used until".
	if (now === 'Expired')
		for (const f of facts)
			f.text = f.text.replace(
				/the signature can be used until (.+?) \(a deadline[^)]*\)/,
				'the signature could be used only until $1, and that time has passed (it has expired)'
			);
	const deadlineFact = facts.find((f) =>
		/the signature can be used until (.+?) \(a deadline/.test(f.text)
	);
	const deadline = deadlineFact
		? (/the signature can be used until (.+?) \(a deadline/.exec(deadlineFact.text)?.[1] ?? null)
		: null;
	return {
		facts,
		relations,
		glossary: PLAIN_GLOSSARY.filter((g) => keys.has(g.key)),
		subject: observer ? 'observer' : 'signer',
		actor,
		tense: past ? 'past' : 'present',
		...(past && { mined: mined as 'Succeeded' | 'Failed' }),
		figures,
		deadline,
		times: unixTimesIn([ov.what, ov.now, ov.later, ov.calls ?? null]),
		reading: !answers.some(({ line }) =>
			['CallFunction', 'CallUnknown', 'CallAs', 'Unclear'].includes(line.id)
		),
		fails: FAILING.has(now),
		undetermined: UNDETERMINED.has(now),
		offChain: now === 'OffChainSignature',
		batch,
		term: termId ? TERMS[termId] : null,
		raw,
		recipients: recipients.size,
		parties: [...parties.values()],
		shape,
		runAdds,
		second: isObj(ov.later) || FAILING.has(now) || UNDETERMINED.has(now),
		symbols,
		unnamed,
		via,
		standardFns,
		moves,
		assets: answerLines
			.flatMap((l) => list(l.slots).filter(isObj))
			.filter((sl) => kindOf(sl) === 'Asset' && isObj(sl.asset) && str((sl.asset as Obj).address))
			.map((sl) => ({
				address: str((sl.asset as Obj).address).toLowerCase(),
				name: assetName(sl.asset as Obj)
			}))
			.filter((a) => !/^0x/.test(a.name))
	};
}

/** The sheet as the writer and the verifier read it. */
export function sheetText(sheet: PlainSheet, card: string[], tag: ExplainLocaleCode): string {
	return [
		'[CARD] (what the screen shows, in the page’s language)',
		...card.map((c) => `- ${c}`),
		'',
		'[FACTS] (typed, from the report; every claim must rest on these)',
		...sheet.facts.map((f) => `${f.id}: ${f.text}`),
		'',
		'[RELATIONS] (the only connections between facts you may state; none listed: plain sequence or none)',
		...(sheet.relations.length ? sheet.relations.map((r) => `${r.kind}: ${r.text}`) : ['(none)']),
		'',
		...(sheet.term ? [`[TERM] keep the request's own term: ${sheet.term.say[tag]}`, ''] : []),
		// One moment, one form on the page: the card shows it in the reader's zone, from this form.
		...(sheet.times?.length
			? [
					'[TIMES] (a time is written only in this form, exactly as here; never another zone or form)',
					...sheet.times.map((t) => `- ${utcTime(t, intlOfKey(tag))}`),
					''
				]
			: []),
		'[GLOSSARY] (at most one gloss, paraphrased from these; never another definition)',
		...(sheet.glossary.length
			? sheet.glossary.map((g) => `${g.key}: ${g.term[tag]} — ${g.gloss[tag]}`)
			: ['(none needed)'])
	].join('\n');
}

// ---------------------------------------------------------------------------
// The checks
// ---------------------------------------------------------------------------

export type PlainRule =
	| 'plain_verdict'
	| 'plain_tone'
	| 'plain_length'
	| 'plain_unsupported'
	| 'plain_relation'
	| 'plain_grade'
	| 'plain_term'
	| 'plain_gloss'
	| 'plain_raw'
	| 'plain_address'
	| 'plain_subject'
	| 'plain_point'
	| 'plain_party'
	| 'plain_direction'
	| 'plain_padded';
export interface PlainProblem {
	rule: PlainRule;
	message: string;
}

/** Verdicts and reassurance beyond the shared lexicon (`locales.ts`): what the paragraph never says. */
const PLAIN_VERDICTS: RegExp[] = [
	/常见|很常见|标准(?:的)?(?:操作|流程|做法|用法)|普通(?:的)?操作|很正常|放心|没问题|风险(?:低|小|不大)|可信|正规|建议|不建议|可以签|能签|放心签|无需担心|不用担心|只是(?:一次|一个)?(?:普通|简单)/,
	// 繁體中文（台灣）：安撫或背書的說法。
	/常見|很常見|很普遍|標準(?:的)?(?:操作|流程|做法|用法)|一般(?:的)?(?:操作|交易|授權|做法)|普通(?:的)?操作|很正常|放心|沒問題|沒什麼問題|沒什麼好擔心|風險(?:低|小|不大)|可信|值得信賴|正規|建議|不建議|可以簽|能簽|放心簽|無需擔心|無須擔心|不用擔心|不必擔心|只是(?:一次|一個)?(?:普通|簡單|一般)/,
	/\b(?:common(?:ly)?|standard (?:practice|procedure|operation|flow)|typical(?:ly)?|usual(?:ly)?|routine|harmless|nothing unusual|nothing to worry|you can sign|should sign|no need to worry|just a (?:simple|normal|regular))\b/i
];
/** Openers, metaphors, lectures and filler: the tone a professional reader rejects. */
const METAPHOR = 'a metaphor or an analogy';
/** `word` stands in `ref` as a word of its own (a name the facts give), the same case. */
const namedIn = (word: string, ref: string) =>
	new RegExp(
		`(?<![\\p{L}\\p{N}_])${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}_])`,
		'u'
	).test(ref);
const TONE: { re: RegExp; what: string }[] = [
	{
		re: /简单来说|简单地说|简单讲|通俗地讲|通俗来说|通俗地说|说白了|总的来说|换句话说|基本上|其实就是|大白话/,
		what: 'an opener ("简单来说" and the like)'
	},
	{
		re: /\b(?:in simple terms|simply put|put simply|basically|in short|in plain (?:words|terms|english)|essentially|in a nutshell|long story short|in other words)\b/i,
		what: 'an opener ("In simple terms" and the like)'
	},
	{
		re: /银行卡|钥匙|门卫|保险箱|保险柜|就像|好比|相当于|如同|仿佛|打个比方|比如说/,
		what: METAPHOR
	},
	{
		re: /\b(?:like a|as if|think of it|imagine|akin to|similar to|a key to|bank card|gatekeeper|vault|blank cheque|blank check)\b/i,
		what: METAPHOR
	},
	{ re: /[!！]/, what: 'an exclamation mark' },
	{ re: /[?？]/, what: 'a question' },
	{ re: /\p{Extended_Pictographic}/u, what: 'an emoji' },
	{
		re: /这笔交易|这个请求|这笔请求|本次交易|值得注意的是|需要注意的是|请注意|要注意/,
		what: 'filler ("这笔交易", "需要注意的是")'
	},
	{
		re: /\b(?:this (?:transaction|request)|it is worth noting|note that|please note|keep in mind|be aware)\b/i,
		what: 'filler ("this transaction", "note that")'
	},
	{
		re: /区块链是|以太坊是|钱包是|交易是|智能合约是/,
		what: 'a lecture on what a blockchain, wallet or transaction is'
	},
	{
		re: /\b(?:a blockchain is|a wallet is|a transaction is|smart contracts are|on the blockchain)\b/i,
		what: 'a lecture on what a blockchain, wallet or transaction is'
	},
	{ re: /您/, what: '您 (the page says 你)' },
	// 繁體中文（台灣）：開場白、比喻、贅詞、說教。
	{
		re: /簡單來說|簡單地說|簡單講|簡言之|通俗地講|通俗來說|通俗地說|說白了|講白了|白話來說|總的來說|總而言之|換句話說|基本上|其實就是|大白話/,
		what: 'an opener ("簡單來說" and the like)'
	},
	{
		re: /銀行卡|提款卡|鑰匙|門衛|警衛|保險箱|保險櫃|金庫|就像|好比|相當於|如同|彷彿|仿佛|打個比方|比如說|譬如/,
		what: METAPHOR
	},
	{
		re: /這筆交易|這個請求|這筆請求|本次交易|值得注意的是|需要注意的是|要注意的是|請注意|要注意|提醒你/,
		what: 'filler ("這筆交易", "需要注意的是")'
	},
	{
		re: /區塊鏈是|以太坊是|錢包是|交易是|智能合約是|智慧合約是/,
		what: 'a lecture on what a blockchain, wallet or transaction is'
	}
];

/** The facts' verbs said of a third person: "sends", or, of a mined transaction, "sent". */
const PAST: Record<string, string> = {
	give: 'gave',
	get: 'got',
	send: 'sent',
	sign: 'signed',
	call: 'called',
	allow: 'allowed',
	approve: 'approved',
	revoke: 'revoked',
	owe: 'owed',
	make: 'made',
	pay: 'paid',
	name: 'named',
	swap: 'swapped',
	borrow: 'borrowed',
	deposit: 'deposited',
	receive: 'received',
	let: 'let',
	may: 'could',
	can: 'could'
};
const MODAL = new Set(['may', 'can', 'must', 'will', 'would', 'could', 'should']);
export function conjugated(verb: string, past: boolean): string {
	if (!(verb in PAST)) return verb;
	if (past) return PAST[verb];
	if (MODAL.has(verb)) return verb;
	return /(?:s|sh|ch|x|z|o)$/.test(verb) ? `${verb}es` : `${verb}s`;
}

/** A mined transaction's deed said in the present ("the sender sends"): per language, null where tense is not on the verb. */
const PRESENT_DEED: Record<ExplainLocaleCode, RegExp | null> = {
	en: /\b(?:the sender|the signer|this transaction|the transaction)\s+(?:sends|gives|calls|signs|approves|allows|swaps|pays|gets|receives|borrows|deposits|transfers|moves|names|revokes|lets)\b/i,
	zh: null,
	'zh-TW': null
};

/** Connectives and the relation each needs. `null`: never licensed by today's typed evidence. */
const CONNECTIVES: {
	re: Record<ExplainLocaleCode, RegExp>;
	needs: RelationKind | null;
	what: string;
}[] = [
	{
		re: {
			// "from then on" says when a change holds, not an order of calls.
			en: /\b(?:first\b[^.]*\bthen|(?<!\bfrom )then|after that|followed by)\b/i,
			zh: /先[^。]*再|然后|随后|接着|再调用|再把/,
			'zh-TW': /先[^。]*再|然後|隨後|接著|再呼叫|再把/
		},
		needs: 'order',
		what: 'an order (first … then …)'
	},
	{
		re: {
			en: /\b(?:the same (?:contract|address|party)|that same|that very)\b/i,
			zh: /正是|同一个|就是这个合约|就是它/,
			'zh-TW': /正是|同一個|就是這個合約|就是它/
		},
		needs: 'same_party',
		what: 'the same party'
	},
	{
		re: {
			en: /\bexactly the (?:amount|sum)\b|\bthe amount you (?:allow|approv)\w*/i,
			zh: /正好是|恰好是|就是这笔|这笔额度正好/,
			'zh-TW': /正好是|恰好是|剛好是|就是這筆|這筆額度正好/
		},
		needs: 'same_amount',
		what: 'the same amount'
	},
	{
		re: {
			en: /\b(?:stays? in (?:force|effect|place)|remains? (?:in (?:force|effect|place)|valid|active)|still (?:valid|active|in force))\b/i,
			zh: /一直有效|仍然有效|仍有效|继续有效|保持有效|还会留着|仍可/,
			'zh-TW': /一直有效|仍然有效|仍有效|依然有效|繼續有效|保持有效|還會留著|仍可/
		},
		needs: 'remains',
		what: 'what stays in force'
	},
	{
		re: {
			en: /\b(?:uses? (?:it|that|this|the allowance) up|used up|nothing (?:is )?left of)\b/i,
			zh: /用掉|用完|耗尽|用光/,
			'zh-TW': /用掉|用完|耗盡|用光/
		},
		needs: 'allowance_used_up',
		what: 'the allowance used up (only where the run shows nothing left of one the request granted)'
	},
	{
		re: {
			en: /\b(?:spends? (?:the|that|this) allowance|consum\w*|draws? on (?:the|that|this) allowance|(?:using|with|through) (?:the|that|this) allowance)\b/i,
			zh: /花掉|消耗|凭这笔授权|用这笔授权|动用了?(?:这笔)?授权/,
			'zh-TW': /花掉|消耗|憑這筆授權|用這筆授權|動用了?(?:這筆)?授權/
		},
		needs: 'allowance_used',
		what: 'an allowance used (only where the run shows who took the tokens with it)'
	},
	{
		re: {
			en: /\b(?:so that|in order to|so it can|which lets it|to let it|thanks to|for the purchase|to pay for)\b/i,
			zh: /以便|为了|好让|用来|用于|从而|这样它就/,
			'zh-TW': /以便|為了|好讓|用來|用於|從而|藉此|這樣它就/
		},
		needs: null,
		what: 'a purpose (no typed evidence of what one call does with another)'
	},
	{
		re: { en: /\b(?:because|since|due to)\b/i, zh: /因为|由于/, 'zh-TW': /因為|由於/ },
		needs: 'fails_with',
		what: 'a cause'
	}
];

/** The card's data labels: overview ids (CallFunction, RunCodeAs, AllowUpTo…). */
const ID_LABELS =
	/^(?:Call|Run|Allow|Send|Receive|Sign|May|Hand|Name|Delegate|Described|Off|When|Not|No|Batch|Order|Revoke|Swap|Reverts|Refused|Recipient)[A-Z]\w*$/;

/** Words that state an undetermined result as undetermined. */
const UNDETERMINED_SAID: Record<ExplainLocaleCode, RegExp> = {
	en: /\b(?:not simulated|could not be simulated|no (?:simulated )?result|not determined|undetermined|did not (?:give|reach) a (?:result|conclusion))\b/i,
	zh: /没有得出结论|没能模拟|没有(?:做)?模拟|没做模拟|无法模拟|未(?:做)?模拟|无法确定|没有结果/,
	'zh-TW':
		/沒有得出結論|沒能模擬|沒有(?:做)?模擬|沒做模擬|無法模擬|未(?:做|能)?模擬|未納入模擬|無法確定|未能確定|尚未確定|沒有結果/
};

/** Number words a count is said with ("two addresses", "两个地址"), as digits. */
const COUNT_WORDS: Record<ExplainLocaleCode, { re: RegExp; of: (w: string) => number }> = {
	en: {
		re: /\b(two|three|four|five|six|seven|eight|nine|ten)\b(?=\s+(?:addresses|accounts|recipients|calls|contracts|parts|tokens))/gi,
		of: (w) =>
			['two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'].indexOf(
				w.toLowerCase()
			) + 2
	},
	zh: {
		re: /([两二三四五六七八九十])\s*(?:个|笔|份)(?=地址|账户|收款|调用|合约|代币|部分)/g,
		of: (w) => '一两三四五六七八九十'.indexOf(w === '二' ? '两' : w) + 1
	},
	'zh-TW': {
		re: /([兩二三四五六七八九十])\s*(?:個|筆|份)(?=地址|帳戶|收款|呼叫|合約|代幣|部分)/g,
		of: (w) => '一兩三四五六七八九十'.indexOf(w === '二' ? '兩' : w) + 1
	}
};

/** The first glossary term with a gloss right after it (a bracket or a marker), per term. */
function glossesIn(text: string, sheet: PlainSheet, tag: ExplainLocaleCode): string[] {
	return PLAIN_GLOSSARY.filter((g) =>
		g.forms[tag].some((f) =>
			new RegExp(
				`${f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*(?:[（(]|——|—|, i\\.e\\.|, that is|, meaning|，即|，也就是)`,
				byLang(tag, { en: 'i', zh: '', 'zh-TW': '' })
			).test(text)
		)
	).map((g) => g.key);
}

/** The text with its one gloss taken out (what the glossary says, not a claim of this request). */
const withoutGloss = (text: string): string =>
	text
		.replace(/[（(][^（）()]{2,80}[）)]/g, ' ')
		.replace(/(?:——|—)[^，。；,.;—]{2,60}(?:——|—)?/g, ' ');

/**
 * Numbers written as numbers (never a digit inside an address or a word), as plain decimals
 * ("1234.5"), read the way `tag`'s locale writes them ("1,234.5"; "1.234,5" de; "1 234,5" ru;
 * "1.5万" zh): the facts are the canonical language's (en), the sentence its page's.
 */
const numbersIn = (text: string, tag: ExplainKey = CANONICAL): string[] =>
	localeNumbers(text, localeOfLang(tag)).map((n) => n.value);

/** Sentences of the paragraph. */
const sentencesOf = (text: string): string[] =>
	text
		.split(/(?<=[。！？!?])|(?<=\.)\s+(?=[A-Z])/)
		.map((x) => x.trim())
		.filter(Boolean);

/** Ceilings: per sentence (CJK characters plus other words, or words), and the first's target. */
const PLAIN_CEILINGS = {
	zh: { target: 40, max: 60 },
	'zh-TW': { target: 40, max: 60 },
	en: { target: 30, max: 45 }
} as const satisfies Record<ExplainKey, { target: number; max: number }>;
export const PLAIN_LIMITS = { sentences: 2, ...PLAIN_CEILINGS } as const;

/** The figure of an amount the paragraph writes, and whether a qualifier stands right before it. */
const QUALIFIER: Record<ExplainLocaleCode, RegExp> = {
	en: /(?:≈|~|\babout|\baround|\broughly|\bat least|\bat most|\bup to|\bminimum(?: of)?|\bno less than)\s*$/i,
	zh: /(?:≈|约|大约|(?:至少|最多|最少|不低于|不超过)(?:收到|换回|换到|卖出|给出|付出|拿到|得到|能收到)?|上限)\s*$/,
	'zh-TW':
		/(?:≈|約|大約|(?:至少|最多|最少|不低於|不超過)(?:收到|換回|換到|賣出|給出|付出|拿到|得到|能收到|可收到)?|上限)\s*$/
};

/**
 * Round 3's factual and tone rules: direction for generic nouns and no pool in a swap, the card's
 * precision and qualifiers kept, a permit's deadline said as the signature's, the outcome first
 * when the card has a reading, the padding that remained, and the whole paragraph's ceilings.
 */
function roundThreeProblems(
	text: string,
	sheet: PlainSheet,
	card: string[],
	tag: ExplainLocaleCode
): PlainProblem[] {
	const out: PlainProblem[] = [];
	const shortOf = (address: string) => (to: string) =>
		address.slice(2).startsWith(to.slice(2, 6)) && address.endsWith(to.split('…')[1] ?? '\u0000');
	// (a) "the assets / 资产 / 这笔钱 … to X": every typed move into X, none out of it.
	const generic = byLang(tag, {
		zh: /(?:资产|资金|这笔钱|这些钱|代币|这些代币)[^。；，]{0,10}?(?:转给|转至|转到|转入|给|到|付给)\s*(0x[0-9a-fA-F]{4,8}…[0-9a-fA-F]{4,8})/g,
		'zh-TW':
			/(?:資產|資金|這筆錢|這些錢|代幣|這些代幣)[^。；，]{0,10}?(?:轉給|轉至|轉到|轉入|給|到|付給)\s*(0x[0-9a-fA-F]{4,8}…[0-9a-fA-F]{4,8})/g,
		en: /\b(?:assets?|funds|tokens|the money|it all)\b[^.;,]{0,20}?\b(?:go(?:es)?|sent|moves?|to)\s+(?:to\s+)?(0x[0-9a-fA-F]{4,8}…[0-9a-fA-F]{4,8})/gi
	});
	for (const m of text.matchAll(generic)) {
		const is = shortOf;
		const into = sheet.moves.filter((mv) => mv.to && is(mv.to)(m[1].toLowerCase()));
		const outof = sheet.moves.filter((mv) => mv.from && is(mv.from)(m[1].toLowerCase()));
		if (!into.length || outof.length)
			out.push({
				rule: 'plain_direction',
				message: `"${m[0]}": not everything goes to ${m[1]}; name each asset and where the facts say it goes.`
			});
	}
	// "0x0000…0000" reads as the zero address: a party is said by its card form (0x00008C…e90000).
	if (/0x0{4,}(?:…|\.\.\.)0{4,}(?![0-9a-fA-F])/.test(text))
		out.push({
			rule: 'plain_address',
			message:
				'An address shortened to zeros reads as the zero address: use its short form from the facts.'
		});
	// In a swap, the pool or router is not a destination worth saying: what you give, what you get.
	if (sheet.shape === 'swap') {
		const named = new Set(sheet.parties.map((p) => p.address));
		for (const m of text.matchAll(/0x([0-9a-fA-F]{4,8})(?:…|\.\.\.)([0-9a-fA-F]{4,8})/g)) {
			const hit = [...named].some((a) => shortOf(a)(m[0].toLowerCase()));
			if (!hit)
				out.push({
					rule: 'plain_padded',
					message: `${m[0]}: in a swap, say what you give and what you get, not where the pool is.`
				});
		}
	}
	// (b) The card's precision and qualifiers: "≈", "at least", "at most" stay; never more digits.
	// Numbers read the page language's way (registry: decimal mark and grouping).
	for (const m of localeNumbers(text, localeOfLang(tag))) {
		const n = m.value;
		const before = text.slice(Math.max(0, m.index - 14), m.index);
		const unit =
			/^\s*([A-Za-z][A-Za-z0-9]{1,24})/.exec(text.slice(m.index + m.raw.length))?.[1] ?? '';
		const same = sheet.figures.filter((x) => x.full === n || x.display === n);
		const f =
			same.find((x) => unit && x.sym === unit) ??
			(unit ? undefined : same[0]) ??
			same.find((x) => !x.sym);
		if (!f) continue;
		// (A bound's own figure is its exact one: never "more digits" than the card shows.)
		const asShown = same.some((x) => x.display === n && (!unit || !x.sym || x.sym === unit));
		if (!asShown && f.full === n && f.display !== n && n.replace(/^0\.0*/, '').length > 7)
			out.push({
				rule: 'plain_raw',
				message: `${n}: say it as the card shows it (≈${f.display}).`
			});
		else if (f.qualified && f.display === n && !QUALIFIER[tag].test(before))
			out.push({
				rule: 'plain_unsupported',
				message: f.approx
					? `${n}: the card shows it as "≈${n}"; keep the "≈".`
					: `${n}: the card shows it with "≈" or a bound; keep it ("≈${n}", "at least …").`
			});
	}
	// (c) A permit's date is the signature's deadline: said of the signature, in its clause.
	const deadline =
		sheet.deadline ??
		card
			.map((c) =>
				/signature usable until ([^;)]+)|签名在\s*([^；）]+?)前可用|簽名(?:可用至|在)\s*([^；）。]+?)(?:前可用|$|[；）。])/.exec(
					c
				)
			)
			.find(Boolean)?.[0] ??
		null;
	if (deadline) {
		const year = /\b(20\d{2})\b|(20\d{2})年/.exec(deadline)?.slice(1).find(Boolean);
		if (year)
			for (const m of text.matchAll(new RegExp(year, 'g'))) {
				// The words just before the date say whose deadline it is.
				const before = text.slice(Math.max(0, m.index - 70), m.index);
				const clause = before.split(/[;；。]/).pop() ?? '';
				if (!/signature|签名|簽名/i.test(clause))
					out.push({
						rule: 'plain_unsupported',
						message: `The date is when the signature can last be used, not when the allowance ends: say it of the signature.`
					});
			}
	}
	// Lead with the outcome where the card has a reading (never "you call borrow on …").
	if (
		sheet.reading &&
		!sheet.batch &&
		byLang(tag, {
			zh: /^(?:你|发送方|签名者)(?:要)?调用/,
			'zh-TW': /^(?:你|發送方|簽署者)(?:要)?(?:呼叫|調用)/,
			en: /^(?:You|The (?:sender|signer)) calls?\b/
		}).test(text.trim())
	)
		out.push({
			rule: 'plain_point',
			message:
				'The card reads this call: lead with what it does (what you give and get), the function after it if at all.'
		});
	// The signer makes every call: a contract never "calls" the request's function.
	const actorWrong = byLang(tag, {
		zh: /(?:由它|它再|再由它|由该合约|由合约)调用/,
		'zh-TW': /(?:由它|它再|再由它|由該合約|由合約)(?:呼叫|調用)/,
		en: /\b(?:then )?it (?:then )?calls\b|\bwhich (?:then )?calls\b/i
	});
	const aw = actorWrong.exec(text);
	if (aw)
		out.push({
			rule: 'plain_direction',
			message: `"${aw[0]}": the signer makes the call, not the contract.`
		});
	// The padding that remained.
	const pads: [RegExp, string][] = byLang(tag, {
		zh: [
			[
				/没有代码的账户|不是合约账户|普通账户/,
				'whether it has code is the card’s point, not this sentence’s'
			],
			[
				/对方收到后|你这边的?\S{0,6}(?:同样)?减少|收到的正是/,
				'the recipient receiving it restates the send'
			],
			[
				/(?=[\s\S]*执行后才?生效)[\s\S]*签名本身不(?:改变|会改变)/,
				'“签名本身不改变任何东西” beside “执行后才生效” says it twice'
			]
		],
		'zh-TW': [
			[
				/沒有程式碼的帳戶|不是合約帳戶|普通帳戶|一般帳戶/,
				'whether it has code is the card’s point, not this sentence’s'
			],
			[
				/對方收到後|你這邊的?\S{0,6}(?:同樣)?減少|收到的正是/,
				'the recipient receiving it restates the send'
			],
			[
				/(?=[\s\S]*執行後才?(?:會)?生效)[\s\S]*(?:(?:簽名|簽署)本身不(?:會)?(?:改變|變動)|光是簽署)/,
				'「光是簽署，鏈上不會有任何變動」 beside 「執行後才會生效」 says it twice'
			]
		],
		en: [
			[
				/\b(?:an? )?account without code\b|\bnot a contract\b/i,
				'whether it has code is the card’s point, not this sentence’s'
			],
			[
				/\b(?:arrives?|arriving|reaches|reaching)\b|\bthe recipient (?:gets|receives)\b/i,
				'the recipient receiving it restates the send'
			],
			[
				/(?=[\s\S]*\bonce (?:the Safe|it is|the account) execute)[\s\S]*\bsigning changes nothing\b/i,
				'"signing changes nothing" beside "once the Safe executes it" says it twice'
			]
		]
	});
	for (const [re, why] of pads) {
		const m = re.exec(text);
		if (
			m &&
			!(
				why.includes('receiving') &&
				sheet.runAdds &&
				sheet.shape !== 'send' &&
				sheet.shape !== 'send_nft'
			)
		)
			out.push({ rule: 'plain_padded', message: `"${m[0]}": ${why}; cut it.` });
	}
	// English only: ", so …" (a consequence said again); Chinese has its own padding table above.
	if (byLang(tag, { en: true, zh: false, 'zh-TW': false }) && !sheet.fails) {
		const so = /,\s*so\b[^.;]*/.exec(text);
		if (so)
			out.push({
				rule: 'plain_padded',
				message: `"${so[0]}": a consequence the facts already say; cut it.`
			});
	}
	// The second sentence may not restate the first.
	const ss = sentencesOf(text);
	if (ss.length === 2) {
		const a = claimsOf(ss[0], tag);
		const b = claimsOf(ss[1], tag);
		const names = b.names.every((n) => a.names.includes(n));
		const concepts = [...b.concepts].every((c) => a.concepts.has(c));
		// What stays in force afterwards, as a party's own published rule bounds it ("only inside a
		// trade you send"): a point of its own, which names and concepts cannot see (round 11).
		const bound =
			/\(its published source/.test(sheet.facts.map((f) => f.text).join('\n')) &&
			/\bonly\b|只|僅|仅/i.test(ss[1]) &&
			!/\bonly\b|只|僅|仅/i.test(ss[0]);
		if (names && concepts && !bound)
			out.push({
				rule: 'plain_padded',
				message: 'The second sentence says nothing the first does not: cut it.'
			});
	}
	// The whole paragraph's ceilings, and a list of recipients by its count.
	const total = sentenceLength(text, tag);
	const max = byLang(tag, { zh: 90, 'zh-TW': 90, en: 60 });
	if (total > max)
		out.push({
			rule: 'plain_length',
			message: `${total} ${lengthUnit(tag)} in all: at most ${max}.`
		});
	const addresses = new Set(
		[...text.matchAll(/0x([0-9a-fA-F]{4,8})(?:…|\.\.\.)/g)].map((m) =>
			m[1].slice(0, 4).toLowerCase()
		)
	);
	if (sheet.recipients > 2 && addresses.size > 2)
		out.push({
			rule: 'plain_padded',
			message: `${sheet.recipients} recipients: say how many and the total, not each one.`
		});
	void card;
	return out;
}

/** Everything a paragraph's claims may rest on, as text. */
const refTextOf = (sheet: PlainSheet, card: string[]) =>
	[...sheet.facts.map((f) => f.text), ...card, ...sheet.relations.map((r) => r.text)].join('\n');

/** Every mechanical problem of a paragraph against its sheet; [] when it passes. */
export function plainProblems(
	text: string,
	sheet: PlainSheet,
	card: string[],
	tag: ExplainLocaleCode
): PlainProblem[] {
	const out: PlainProblem[] = [];
	const ref = [...sheet.facts.map((f) => f.text), ...card, ...sheet.relations.map((r) => r.text)];
	const glossRef = sheet.glossary.flatMap((g) => [
		...Object.values(g.gloss),
		...Object.values(g.forms).flat()
	]);
	const refText = [...ref, ...glossRef].join('\n');
	// No verdict, no reassurance, no advice: direct or implied.
	const verdict =
		verdictIn(text, refText) ??
		PLAIN_VERDICTS.map((re) => re.exec(text)?.[0] ?? null).find(Boolean) ??
		null;
	if (verdict)
		out.push({
			rule: 'plain_verdict',
			message: `"${verdict}" is a verdict or a reassurance: say what signing does, never whether it is fine.`
		});
	for (const t of TONE) {
		const m = t.re.exec(text);
		// A metaphor's word that is a party's own name in the facts ("Vault", Balancer's) is a name.
		if (m && t.what === METAPHOR && namedIn(m[0], ref.join('\n'))) continue;
		if (m)
			out.push({
				rule: 'plain_tone',
				message: `${t.what}: "${m[0]}". Say the facts in plain, exact words.`
			});
	}
	// The card's data labels (CallFunction, RunCodeAs…) are never words of the paragraph.
	const ids = new Set(
		[...refText.matchAll(/\b[A-Z][a-z]+(?:[A-Z][a-z0-9]*)+\b/g)].map((m) => m[0])
	);
	const labels = [...text.matchAll(/\b[A-Z][a-z]+(?:[A-Z][a-z0-9]*)+\b/g)]
		.map((m) => m[0])
		.filter((w) => ids.has(w) && ID_LABELS.test(w));
	if (labels.length)
		out.push({
			rule: 'plain_tone',
			message: `${labels.join(', ')}: a label of the card's data, not a word. Say what it means.`
		});
	// The same number said again is padding (twice only for "the same amount").
	const counted = new Map<string, number>();
	// (A date's or a time's digits are not amounts.)
	const undated = text.replace(
		/\b\d{4}-\d{2}-\d{2}(?:[ T]\d{2}:\d{2}(?::\d{2})?)?(?:\s*UTC)?|\b\d{1,2}:\d{2}(?::\d{2})?\b|\d{4}\s*年\s*\d{1,2}\s*月\s*\d{1,2}\s*日/g,
		' '
	);
	// (An amount is its number and its asset: 50 USDT and ≈50 variableDebtEthUSDT are two.)
	for (const m of localeNumbers(undated, localeOfLang(tag))) {
		const unit = /^\s*([A-Za-z][A-Za-z0-9]{1,24})/.exec(undated.slice(m.index + m.raw.length));
		const k = `${m.value}${unit?.[1] ?? ''}`;
		counted.set(k, (counted.get(k) ?? 0) + 1);
	}
	const same = sheet.relations.some((r) => r.kind === 'same_amount');
	const padded = [...counted].filter(([n, c]) => n.length > 1 && (c > 2 || (c === 2 && !same)));
	if (padded.length)
		out.push({
			rule: 'plain_tone',
			message: `${padded.map(([n]) => n).join(', ')} said more than once: say each amount once.`
		});
	// A gloss explains the term: never the term again in brackets.
	for (const g of sheet.glossary) {
		for (const f of g.forms[tag]) {
			const esc = f.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
			if (new RegExp(`[（(]\\s*(?:an?\\s+)?${esc}\\s*[）)]`, 'i').test(text))
				out.push({
					rule: 'plain_gloss',
					message: `"(${f})" repeats the term: a gloss says what it lets happen, or nothing.`
				});
		}
	}
	// Length: at most two sentences, each within the ceiling.
	const ss = sentencesOf(text);
	if (ss.length > PLAIN_LIMITS.sentences)
		out.push({ rule: 'plain_length', message: `${ss.length} sentences: one, two at most.` });
	ss.forEach((s, i) => {
		const n = sentenceLength(s, tag);
		// The hard ceiling (the target, about 30 words / 40 characters, is the writer's).
		const max = PLAIN_LIMITS[tag].max;
		void i;
		if (n > max)
			out.push({
				rule: 'plain_length',
				message: `${i === 0 ? 'The first sentence' : 'A sentence'} has ${n} ${lengthUnit(tag)}: at most ${max}; cut what the reader does not need.`
			});
	});
	// Addresses: never in full; each party at most once.
	if (/0x[0-9a-fA-F]{40}/.test(text))
		out.push({
			rule: 'plain_address',
			message: 'A full address: name the party, or its short address once.'
		});
	const shorts = [...text.matchAll(/0x([0-9a-fA-F]{4,})/g)].map((m) =>
		m[1].slice(0, 4).toLowerCase()
	);
	if (new Set(shorts).size < shorts.length)
		out.push({ rule: 'plain_address', message: 'The same address twice: say it once, then "it".' });
	// A short address names one known account: its start and its end both match.
	const known = [
		...sheet.parties.map((p) => p.address),
		...[...refTextOf(sheet, card).matchAll(/0x[0-9a-fA-F]{40}/g)].map((m) => m[0].toLowerCase())
	];
	const refShorts = [
		...refTextOf(sheet, card).matchAll(/0x([0-9a-fA-F]{4,8})…([0-9a-fA-F]{4,8})/g)
	].map((m) => [m[1].toLowerCase(), m[2].toLowerCase()] as const);
	for (const m of text.matchAll(/0x([0-9a-fA-F]{4,8})(?:…|\.\.\.)([0-9a-fA-F]{4,8})/g)) {
		const [head, tail] = [m[1].toLowerCase(), m[2].toLowerCase()];
		const ok =
			known.some((a) => a.slice(2).startsWith(head) && a.endsWith(tail)) ||
			refShorts.some(
				([h, t]) =>
					(h.startsWith(head) || head.startsWith(h)) && (t.endsWith(tail) || tail.endsWith(t))
			);
		if (!ok)
			out.push({
				rule: 'plain_unsupported',
				message: `${m[0]}: no account of the card starts and ends so.`
			});
	}
	// One designator per party: its name, or its short address, never both as if two parties.
	for (const p of sheet.parties) {
		if (!p.name || /^the \S+ token$/.test(p.name)) continue;
		const named = text.includes(p.name);
		const addressed = new RegExp(`0x${p.address.slice(2, 6)}[0-9a-f]*(?:…|\\.\\.\\.)`, 'i').test(
			text
		);
		if (named && addressed)
			out.push({
				rule: 'plain_party',
				message: `${p.name} is named and given its address: one name per party ("${p.designator}").`
			});
	}
	// An asset with a name is never named by its contract's address.
	for (const a of sheet.assets) {
		if (new RegExp(`0x${a.address.slice(2, 6)}[0-9a-f]*(?:…|\\.\\.\\.)`, 'i').test(text))
			out.push({
				rule: 'plain_party',
				message: `Name the asset as the card does (${a.name}), not by its contract's address.`
			});
	}
	// How a person names a token: its symbol, never its implementation's contract name.
	// (A contract named like a plain word, "token", is not caught: only a real implementation name.)
	for (const n of sheet.unnamed)
		if (
			n &&
			/[A-Z0-9_]/.test(n) &&
			new RegExp(`(?<![\\w])${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\w])`).test(text)
		)
			out.push({
				rule: 'plain_party',
				message: `"${n}" is the token contract's own name: say the token's symbol.`
			});
	// The point first: what you give or allow, and to whom; never the mechanics as the subject.
	const meta = byLang(tag, {
		zh: /^你(?:依次|一共|先后)?执行(?:了)?\s*(?:\d+|两|二|三|几|多)\s*个调用|发送一笔交易|发一笔交易|这次调用(?:在|会)|调用\s*\S*\s*的\s*(?:approve|transfer\w*|setApprovalForAll)\b/,
		'zh-TW':
			/^你(?:依次|依序|一共|先後)?執行(?:了)?\s*(?:\d+|兩|二|三|幾|多)\s*個呼叫|發送一筆交易|發一筆交易|送出一筆交易|這次呼叫(?:在|會)|(?:呼叫|調用)\s*\S*\s*的\s*(?:approve|transfer\w*|setApprovalForAll)\b/,
		en: /^You (?:run|execute|make|send) (?:\d+|two|three|several) calls\b|\b(?:send|sign) a transaction that\b|\bthe call runs\b|\b(?:calls?|calling|runs?|running) (?:approve|transfer\w*|setApprovalForAll)\b|\b(?:approve|transfer\w*) on\b/i
	});
	const mm = meta.exec(text);
	if (mm)
		out.push({
			rule: 'plain_point',
			message: `"${mm[0]}": lead with what you give or allow and to whom, not with the mechanics.`
		});
	for (const fn of sheet.standardFns) {
		if (
			new RegExp(`\\b${fn}\\b`).test(text) &&
			!(
				fn === 'approve' &&
				byLang(tag, { en: true, zh: false, 'zh-TW': false }) &&
				!/\bapprove\s+(?:on|call|function)\b/.test(text) &&
				/\b[Yy]ou approve\b/.test(text)
			)
		)
			out.push({
				rule: 'plain_point',
				message: `${fn} is the token's standard function, which the card already reads: say what it does, not its name.`
			});
	}
	// Direction comes from the typed flow: nothing is "sent back" unless the same asset went out and came in.
	const back = byLang(tag, {
		zh: /退回|返还|退还|还给你|送回|拿回/,
		'zh-TW': /退回|返還|退還|還給你|退給你|送回|拿回/,
		en: /\b(?:back to you|you back|sends? (?:it )?back|sending (?:it )?back|returns? (?:it )?to you|returns?\b[^;]{0,40}?\bto you)\b|\b(?:get|gets|getting|receive|receives|asking for)\b[^;:]{0,60}?\bback\b/i
	});
	const bm = back.exec(text);
	if (bm)
		out.push({
			rule: 'plain_direction',
			message: `"${bm[0]}": nothing comes back; say what you get, as the facts say ("you get …").`
		});
	// Direction against the typed moves: "SYM … to X" needs a move of SYM to X.
	const designatorOf = (address: string) =>
		sheet.parties.find((p) => p.address === address)?.designator ?? '';
	const syms = [...new Set(sheet.moves.map((mv) => mv.sym))]
		.filter((x) => /^[A-Za-z][A-Za-z0-9]{1,11}$/.test(x))
		.map((x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
	const symGroup = syms.length ? `(${syms.join('|')})` : '(\\u0000)';
	const target = String.raw`(0x[0-9a-fA-F]{4,8}…[0-9a-fA-F]{4,8}|[A-Z][\w’'.]{2,30})`;
	const toX = byLang(tag, {
		zh: new RegExp(
			`${symGroup}(?![A-Za-z0-9])[^。；，]{0,16}?(?:转给|转至|转到|转入|给|到|付给)\\s*${target}`,
			'g'
		),
		'zh-TW': new RegExp(
			`${symGroup}(?![A-Za-z0-9])[^。；，]{0,16}?(?:轉給|轉至|轉到|轉入|給|到|付給)\\s*${target}`,
			'g'
		),
		en: new RegExp(
			`\\b${symGroup}\\b[^.;,]{0,24}?\\b(?:goes|go|going|sent|sends|moves|moving|moved|to)\\s+(?:to\\s+)?${target}`,
			'g'
		)
	});
	for (const m of text.matchAll(toX)) {
		const sym = m[1];
		const to = m[2].trim().toLowerCase();
		if (!sheet.moves.some((mv) => mv.sym.toLowerCase() === sym.toLowerCase())) continue;
		const matches = (address: string) =>
			!!address &&
			(to.startsWith('0x')
				? address.slice(2).startsWith(to.slice(2, 6)) &&
					address.endsWith(to.split('…')[1] ?? '\u0000')
				: designatorOf(address).toLowerCase().startsWith(to.slice(0, 6)));
		const ok = sheet.moves.some(
			(mv) => mv.sym.toLowerCase() === sym.toLowerCase() && matches(mv.to)
		);
		const wrong = sheet.moves.some(
			(mv) => mv.sym.toLowerCase() === sym.toLowerCase() && matches(mv.from)
		);
		void wrong;
		if (!ok)
			out.push({
				rule: 'plain_direction',
				message: `${sym} does not go to ${m[2].trim()}: say where the facts say it goes.`
			});
	}
	// An order's assets go to whoever fills it, never to the settlement contract.
	for (const v of sheet.via) {
		const esc = v.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
		const re = byLang(tag, {
			zh: new RegExp(`(?:归|交给|转给|给|到)\\s*(?:了\\s*)?${esc}`),
			'zh-TW': new RegExp(`(?:歸|交給|轉給|給|到)\\s*(?:了\\s*)?${esc}`),
			en: new RegExp(`\\b(?:to|go(?:es)? to|for) ${esc}`, 'i')
		});
		if (re.test(text))
			out.push({
				rule: 'plain_direction',
				message: `${v} only settles the order: what you give goes to whoever fills it.`
			});
	}
	// A long list is said by its count.
	const listed = sheet.symbols.filter((sym) =>
		new RegExp(`(?<![A-Za-z0-9])${sym.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![A-Za-z0-9])`).test(
			text
		)
	);
	if (sheet.symbols.length > 3 && listed.length > 3)
		out.push({
			rule: 'plain_padded',
			message: `${listed.length} token symbols listed: say "${sheet.symbols.length} tokens".`
		});
	// The run only when it adds something (it fails, is undetermined, or moved what the request does not state).
	const runSaid = byLang(tag, {
		zh: /模拟|运行中|这次运行|执行结果/,
		'zh-TW': /模擬|試跑|執行中|運行中|這次執行|這次運行|執行結果/,
		en: /\bsimulat\w*|\bthe run\b|\bin the run\b|\btest run\b/i
	});
	if (!sheet.runAdds && runSaid.test(text))
		out.push({
			rule: 'plain_padded',
			message: 'The run only confirms what the request says: leave it out.'
		});
	// "It succeeds" adds nothing beside what the run moved; a failure is said, success never.
	const success = byLang(tag, {
		zh: /(?:模拟|运行)[^，。；]{0,8}成功|成功执行|会成功|执行成功|整批成功|全部成功|都成功/,
		'zh-TW':
			/(?:模擬|執行|運行)[^，。；]{0,8}成功|成功執行|會成功|執行成功|整批成功|全部成功|都成功|順利完成/,
		en: /\b(?:the (?:run|simulation|transfer|call)|it) (?:succeeds|succeeded|goes through)\b|\bsucceeding\b|\bthe (?:run|simulation) confirms\b/i
	});
	const sm = success.exec(text);
	if (sm && !sheet.fails)
		out.push({
			rule: 'plain_padded',
			message: `"${sm[0]}": success adds nothing; say what it moved, or nothing.`
		});
	// One sentence, a second only for what stays in force, a failure or an undetermined result.
	if (sentencesOf(text).length > 1 && !sheet.second && !sheet.runAdds)
		out.push({ rule: 'plain_padded', message: 'One sentence: nothing here needs a second.' });
	// Support: every name and number is the sheet's or the card's.
	const own = claimsOf(text, tag);
	const refClaims = claimsOf(refText, 'en');
	const refZh = claimsOf(refText, 'zh');
	const refTag = claimsOf(refText, tag);
	const refNames = new Set([...refClaims.names, ...refZh.names, ...refTag.names]);
	const lowRef = refText.toLowerCase().replace(/,/g, '');
	const shortRef = lowRef.replace(/0x([0-9a-f]{4})[0-9a-f]*(?:…[0-9a-f]+)?/g, '0x$1');
	const refNumbers = new Set(numbersIn(refText));
	const unsupported = [
		...own.names.filter((n) => {
			const k = n.replace(/,/g, '');
			if (/^\d/.test(k)) return false;
			if (refNames.has(n) || lowRef.includes(k)) return false;
			if (/^0x[0-9a-f]{4,}/.test(k) && shortRef.includes(k.slice(0, 6))) return false;
			return true;
		}),
		...numbersIn(text, tag).filter((n) => !refNumbers.has(n))
	];
	// A name written as a word (Uniswap, Disperse): a capitalised word in English (a sentence's
	// first word aside), any Latin word in Chinese, is the facts' or the glossary's.
	const words = byLang(tag, {
		zh: [...text.matchAll(/[A-Za-z][A-Za-z0-9-]*/g)].map((m) => m[0]),
		'zh-TW': [...text.matchAll(/[A-Za-z][A-Za-z0-9-]*/g)].map((m) => m[0]),
		en: sentencesOf(text).flatMap((sentence) =>
			[...sentence.matchAll(/(?<=\s|["“(（])[A-Z][A-Za-z0-9-]+/g)].map((m) => m[0])
		)
	});
	for (const w of words) {
		if (!lowRef.includes(w.toLowerCase()) && !unsupported.includes(w)) unsupported.push(w);
	}
	// An amount of an asset: that very amount of that asset among the facts.
	const refAmounts = amountsIn(refText).filter((x) => x.unit);
	for (const x of amountsIn(text, '', localeOfLang(tag)).filter(
		(a) => a.unit && /^[A-Za-z]/.test(a.unit)
	)) {
		const same = refAmounts.some(
			(r) =>
				r.unit!.toLowerCase() === x.unit!.toLowerCase() &&
				r.value.replace(/,/g, '') === x.value.replace(/,/g, '')
		);
		const named = refAmounts.some((r) => r.unit!.toLowerCase() === x.unit!.toLowerCase());
		if (named && !same) unsupported.push(`${x.value} ${x.unit}`);
	}
	if (unsupported.length)
		out.push({
			rule: 'plain_unsupported',
			message: `${unsupported.join(', ')}: not among the card's facts. Use only the names and numbers the facts give.${
				// A raw-unit argument is no amount of a token (round 11: "1 个 token" for 10^18, four times).
				unsupported.some((u) => /^\d/.test(u)) &&
				/raw number|raw units|(?<![\d.,])\d[\d,]{12,}(?![\d.])/.test(refText)
					? ' A figure the facts give only as a raw number (no token amount) is never converted: leave the amount out.'
					: ''
			}`
		});
	// Concepts (pays, grants, swaps, fails…): only those the facts state, the gloss aside.
	// "全部调用都不生效": all of the calls, not all of an asset.
	const mine = claimsOf(
		withoutGloss(text)
			.replace(
				// (Also "全部 Seaport 挂单": all of the orders or signatures, not all of an asset.)
				/全部(?=调用|呼叫|都|撤销|撤銷|失败|失敗|不|生效)|全部(?:的)?(?=\s*[A-Za-z0-9.\- ]{0,24}\s*(?:挂单|订单|掛單|訂單|签名|簽名|请求|請求))|\ball (?:of )?(?:the )?calls\b/g,
				' '
			)
			// "由 A 换成 B": one value replaced by another, not a swap of assets.
			.replace(/由\s*\S{1,40}?\s*[换換]成/g, ' '),
		tag
	).concepts;
	const theirs = new Set<Concept>([...refClaims.concepts, ...refZh.concepts, ...refTag.concepts]);
	// "Until you revoke it" says a revocation is possible: the facts' "until revoked".
	if (theirs.has('no_expiry')) theirs.add('revokes');
	const stray = [...mine].filter((c) => !theirs.has(c) && c !== 'likely_before');
	if (stray.length)
		out.push({
			rule: 'plain_unsupported',
			message: `It says ${stray.join(', ')}, which the card's facts do not state.`
		});
	// Counts said in words ("two addresses"): the sheet's own count.
	const counts = COUNT_WORDS[tag];
	for (const m of text.matchAll(counts.re)) {
		const n = counts.of(m[1]);
		const ok = n === sheet.recipients || new RegExp(`\\b${n}\\b`).test(refText);
		if (!ok)
			out.push({
				rule: 'plain_unsupported',
				message: `"${m[0]}": the facts give no count of ${n}.`
			});
	}
	// Raw units are never an amount of a token.
	const flat = text.replace(/(?<=\d),(?=\d{3})/g, '');
	// A number this long is unreadable: a raw argument stays on the card.
	// (An amount with decimals is the card's own figure: 0.999999999999999999 stETH.)
	const huge = numbersIn(text, tag).filter((n) => !n.includes('.') && n.length > 12);
	if (huge.length)
		out.push({
			rule: 'plain_raw',
			message: `${huge[0]}: a raw value nobody can read; leave arguments on the card.`
		});
	for (const r of sheet.raw) {
		if (new RegExp(`(?<![\\d.,])${r}(?![\\d.,])`).test(flat)) {
			out.push({
				rule: 'plain_raw',
				message: `${r} is a raw argument: leave it on the card; say the figure the facts give in its token.`
			});
			continue;
		}
		const shown = new RegExp(
			`(?<![\\d.])${r}\\s*(?:[A-Z][A-Za-z0-9]{1,9}|[个個]?(?:代币|代幣|美元|美金))`
		);
		if (shown.test(flat))
			out.push({
				rule: 'plain_raw',
				message: `${r} is a raw argument, not an amount of a token: say it as the argument, or leave it out.`
			});
	}
	// Relations: a connective only with the typed relation it needs.
	const bare = withoutGloss(text);
	const licensed = new Set(sheet.relations.map((r) => r.kind));
	for (const c of CONNECTIVES) {
		const m = c.re[tag].exec(bare);
		if (m && (c.needs === null || !licensed.has(c.needs)))
			out.push({
				rule: 'plain_relation',
				message: `"${m[0]}" states ${c.what}, which the facts do not support here: say the facts in sequence, without it.`
			});
	}
	// Grades: a failing run is said as failing, an undetermined one as undetermined.
	if (sheet.fails && !own.concepts.has('fails') && !own.concepts.has('nothing_changes'))
		out.push({
			rule: 'plain_grade',
			message: 'The run fails: say that it fails (and so what does not happen).'
		});
	// A transaction signed for an account to execute later: said as taking effect once executed.
	if (
		/takes effect only once/.test(sheet.facts[0]?.text ?? '') &&
		!byLang(tag, {
			zh: /执行(?:后|时|之后)/,
			'zh-TW': /執行(?:後|時|之後)/,
			en: /\b(?:once|when|after)\b[^.;]{0,30}\bexecut/i
		}).test(text)
	)
		out.push({
			rule: 'plain_grade',
			message:
				'It takes effect only once the account executes it: say so ("Safe 执行后才生效", "once the Safe executes it").'
		});
	// A mined transaction that failed on chain: that is its outcome, and it is said.
	if (sheet.mined === 'Failed' && !own.concepts.has('fails'))
		out.push({
			rule: 'plain_grade',
			message: 'It failed on chain (its receipt): say so ("it failed on chain", "链上已失败").'
		});
	// (A mined transaction that failed: its receipt is the outcome, said instead.)
	if (sheet.undetermined && sheet.mined !== 'Failed' && !UNDETERMINED_SAID[tag].test(text))
		out.push({
			rule: 'plain_grade',
			message:
				'The simulation gave no result: say so ("the simulation reached no result"), never that nothing happens.'
		});
	// Not the reader's request: never "you".
	if (
		sheet.subject === 'observer' &&
		byLang(tag, { zh: /你/, 'zh-TW': /你|您/, en: /\byou(?:r|rs)?\b/i }).test(text)
	)
		out.push({
			rule: 'plain_subject',
			message: `The reader is not the one acting: say "${sheet.actor[tag]}", never "you".`
		});
	// Already mined: what the sender did is past ("the sender sent", not "sends"). Chinese marks
	// no tense on the verb: its writer is told (了, 已), nothing to check mechanically.
	const present = sheet.tense === 'past' ? PRESENT_DEED[tag]?.exec(text) : null;
	if (present)
		out.push({
			rule: 'plain_subject',
			message: `"${present[0]}": the transaction is already mined; say what it did in the past ("the sender sent", "it failed on chain").`
		});
	out.push(...roundThreeProblems(text, sheet, card, tag));
	// The action's own term stays, carried by plain words.
	if (sheet.term && !sheet.term[tag].test(text))
		out.push({
			rule: 'plain_term',
			message: `Keep the term "${sheet.term.say[tag]}" in the sentence, with plain words around it.`
		});
	// One gloss at most, and only of a term the glossary has for this request.
	const glossed = glossesIn(text, sheet, tag);
	if (glossed.length > 1)
		out.push({ rule: 'plain_gloss', message: `Glosses for ${glossed.join(', ')}: one at most.` });
	return out;
}

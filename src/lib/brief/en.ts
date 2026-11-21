/**
 * Simple mode in English: one sentence per BriefId with the action, amount,
 * asset and party only; every other slot and every condition is a short
 * caption line under it (never brackets inside the sentence). A slot a
 * template does not place is said by its role's phrase, never dropped
 * (brief.spec.ts checks). A failing request says so first; an address
 * without code is never "an ordinary account"; assets that are not the
 * signer's are never "your".
 */
import type { Declaration, Inference } from '#lib/core/inspect.ts';
import { leadOf, onNoList } from './declared.ts';
import { unhandled, wordOf } from './never.ts';
import type { Bag, BriefWords, SlotKey, Template } from './types.ts';

const NOONE = 'an address the request does not state';
const opt = (v: string | undefined, f: (v: string) => string) => (v ? f(v) : '');
/** A count and its noun, singular for one ("1 statement", "3 statements"). */
const count = (n: string | number, one: string, many: string) =>
	`${n} ${String(n) === '1' ? one : many}`;
/** "a", "a and b", "a, b and c". */
const and = (list: string[]) =>
	list.length > 1
		? `${list.slice(0, -1).join(', ')} and ${list[list.length - 1]}`
		: (list[0] ?? '');
const from = (b: Bag, key: SlotKey) => b.owner(key) ?? 'you';
const whose = (b: Bag, key: SlotKey) => {
	const o = b.owner(key);
	return o ? `${o}’s` : 'your';
};
const give = (b: Bag, total = true) =>
	b.take('Amount.Give') ?? (total ? b.take('Amount.Total') : undefined) ?? b.take('Asset.Give');
const get = (b: Bag, total = false) =>
	b.take('Amount.Get') ?? (total ? b.take('Amount.Total') : undefined) ?? b.take('Asset.Get');

const allow = (
	b: Bag,
	how: 'unlimited' | 'upTo' | 'all' | 'once' | 'revoke',
	sp: string | undefined
) => {
	const who = sp ?? NOONE;
	// A token with no name: "all of your tokens at 0x…", never "all the token at 0x…".
	const at = b.unnamed('Asset.Permitted');
	const asset = b.take('Asset.Permitted') ?? 'tokens';
	const all = at ? briefEn.balanceAt(at, b.owner('Asset.Permitted'), true) : `all ${asset}`;
	const unl = b.unlimited('Amount.Permitted');
	const amt = b.take('Amount.Permitted');
	// "up to 1,000 USDC of yours" / "… from the Safe 0x…": whose, once (the amount says its asset).
	const ofWhom = () => {
		const o = b.owner('Asset.Permitted');
		return o ? `from ${o}` : 'of yours';
	};
	switch (how) {
		case 'unlimited':
		case 'upTo':
			return amt && !unl
				? `You allow ${who} to spend up to ${amt} ${ofWhom()}.`
				: `You allow ${who} to spend ${all}.`;
		case 'all':
			if (amt && !unl) b.note(`amount ${amt}`);
			return `You allow ${who} to move ${all}.`;
		case 'once':
			return amt
				? unl
					? `You let ${who} take any amount of ${asset}, once.`
					: `You let ${who} take up to ${amt} ${ofWhom()}, once.`
				: `You let ${who} take ${asset}, once.`;
		case 'revoke':
			if (amt) b.note(`allowance set to ${amt}`);
			return `You revoke ${who}’s access to ${asset}.`;
	}
};

/** Whose account a control line is about: the core's Account.Owner, else the line's AssetsBelongTo ("your account" when the signer's). */
const whoseAccount = (b: Bag) => b.take('Account.Owner') ?? b.account;
/** An overview's control line: its account as `Account.Owner` names it (never "your account" for a Safe). */
const owned =
	(t: Template): Template =>
	(b) =>
		t({ ...b, account: whoseAccount(b) });

/**
 * The run's changes, as the line types them (`Balance`, `BalanceUnread`; core round 21: an NFT by
 * its collection and token id), else the core's `Text.Change`.
 */
const changeList = (b: Bag) => {
	const bal = b.all('Balance');
	const unread = b.all('BalanceUnread').map((t) => `balance of ${t} not read`);
	if (!bal.length && !unread.length) return b.all('Text.Change');
	b.all('Text.Change');
	return [...bal, ...unread];
};
/** The run's balance changes, as captions (a headline or answer about something else says them under it). */
const balances = (b: Bag) => {
	const c = changeList(b);
	const n = b.take('Count.Changes');
	if (c.length) b.note(`balances: ${c.join(', ')}`);
	if (n && n !== '0' && Number(n) > c.length) b.note(`${count(n, 'change', 'changes')} in all`);
};
/** "the Safe 0x…’s implementation changes from A to B": whose from Account.Owner. */
const controlChanges = (b: Bag) => {
	const ws = b.writes();
	const owner = b.take('Account.Owner');
	if (owner && !ws.some((x) => x.account === owner)) b.note(`the changes are in ${owner}`);
	balances(b);
	return ws.length
		? and(ws.map((x) => briefEn.controlWrite(x)))
		: 'it changes which code an account runs, or who administers it';
};
/** "grant in effect: unlimited USDC to 0x9Eb5…". */
const grant = (b: Bag) => {
	const sp = b.party('Party.Spender', 'Party.Operator');
	const unl = b.unlimited('Amount.Permitted');
	const at = b.unnamed('Asset.Permitted');
	const sym = at ? briefEn.tokensAt(at) : b.sym('Asset.Permitted');
	const amt = b.take('Amount.Permitted');
	const n = b.take('Count.Members');
	if (n) b.note(count(n, 'grant', 'grants'));
	balances(b);
	const what = unl
		? at
			? `no limit on ${sym}`
			: `unlimited ${sym ?? 'tokens'}`
		: (amt ?? sym ?? 'an allowance');
	return `grant in effect: ${what}${sp ? ` to ${sp}` : ''}`;
};

/** "Allowance revoked: 0x8787… can no longer spend LBTC"; the allowance read back in a caption. */
const revoked = (b: Bag) => {
	const sp = b.party('Party.Spender', 'Party.Operator');
	const sym = b.sym('Asset.Permitted') ?? b.sym('Asset.Give');
	const amt = b.take('Amount.Permitted');
	if (amt) b.note(`allowance read back: ${amt}`);
	const n = b.take('Count.Members');
	if (n) b.note(`${count(n, 'revocation', 'revocations')} in all`);
	balances(b);
	return `allowance revoked: ${sp ?? 'the spender'} can no longer spend ${sym ?? 'the token'}`;
};
/** "43 items asked to be paid: 1 to you, 42 to others": the count and its split, said together. */
const consideration = (b: Bag) => {
	const n = b.take('Count.Consideration');
	const split = [
		opt(b.take('Count.ConsiderationToOfferer'), (m) => `${m} to you`),
		opt(b.take('Count.ConsiderationToOthers'), (k) => `${k} to others`)
	]
		.filter(Boolean)
		.join(', ');
	if (n) b.note(`${count(n, 'item', 'items')} asked to be paid${split ? `: ${split}` : ''}`);
	else if (split) b.note(`asked to be paid: ${split}`);
};

export const briefEn: BriefWords = {
	line: {
		AllowUnlimited: (b) => allow(b, 'unlimited', b.party('Party.Spender')),
		AllowUpTo: (b) => allow(b, 'upTo', b.party('Party.Spender')),
		AllowAll: (b) => allow(b, 'all', b.party('Party.Operator')),
		AllowOnce: (b) => allow(b, 'once', b.party('Party.Spender')),
		Revoke: (b) => allow(b, 'revoke', b.party('Party.Spender', 'Party.Operator')),
		SendAsset: (b) => {
			const o = b.owner('Asset.Give');
			const what = give(b) ?? 'assets';
			return `${o ? `${o} sends` : 'You send'} ${what} to ${b.party('Party.Recipient') ?? NOONE}.`;
		},
		ReceiveAsset: (b) =>
			`You receive ${get(b, true) ?? 'assets'}${opt(b.party('Party.Sender'), (f) => ` from ${f}`)}.`,
		Swap: (b) => {
			const g = give(b, false) ?? 'assets';
			const r = get(b) ?? 'another token';
			const via = b.party('Party.Via');
			if (via) b.note(`through ${via}`);
			return `You swap ${g} for ${r}.`;
		},
		Order: (b) => {
			const g = give(b) ?? 'assets';
			return `You place an order: sell ${g}${opt(get(b), (x) => `, get ${x}`)}.`;
		},
		OrderMany: (b) => {
			const items = b.take('Count.Items');
			const kinds = b.take('Count.Collections');
			const what =
				items && kinds
					? `${count(items, 'item', 'items')} from ${count(kinds, 'collection', 'collections')}`
					: items
						? count(items, 'item', 'items')
						: (give(b) ?? 'assets');
			if (items) b.note(opt(b.take('Asset.Give'), (x) => `among them ${x}`));
			return `You place an order: sell ${what} at once${opt(get(b), (x) => `, getting back ${x} in all`)}.`;
		},
		HandControl: (b) =>
			`You hand control of ${b.take('Account.Owner') ?? b.account ?? 'the account'} to ${b.party('Party.Controller') ?? NOONE}.`,
		NameDelegate: (b) => {
			const who = b.account;
			return `You let ${b.party('Party.Controller') ?? NOONE} act for ${who ?? 'you'} in ${b.take('Party.Scope') ?? 'a contract'}.`;
		},
		DelegateAccount: (b) => {
			const who = b.take('Account.Owner') ?? b.account ?? 'this account';
			return `You hand control of ${who} to the code at ${b.party('Party.Delegate') ?? NOONE}${opt(b.take('Count.Members'), (n) => ` (${n} of them)`)}.`;
		},
		RunCodeAs: (b) => {
			const who = b.account;
			return `You have ${who ?? 'your account'} run ${b.party('Party.Target') ?? NOONE}’s code as itself${opt(give(b, false), (g) => `, with ${g}`)}.`;
		},
		CallAs: (b) => {
			const who = b.account;
			return `${who ? `You have ${who} call` : 'You call'} ${b.party('Party.Target') ?? NOONE}${opt(give(b, false), (g) => `, with ${g}`)}.`;
		},
		CallUnknown: (b) =>
			`You call ${b.party('Party.Target') ?? NOONE}; Elume could not tell what it does.`,
		CallFunction: (b) => {
			const fn = b.take('Text.Function');
			const to = b.party('Party.Target') ?? NOONE;
			return fn ? `You call ${fn} on ${to}.` : `You call ${to}.`;
		},
		Deploy: (b) => `You deploy a new contract${opt(b.party('Party.Target'), (p) => `: ${p}`)}.`,
		SignIn: (b) => `You sign in to ${b.party('Party.Site') ?? 'a site'}.`,
		SignMessage: (b) => {
			b.note(
				'signing it moves no assets by itself; who accepts it, and what they do with it, Elume cannot tell'
			);
			return `You sign a message${opt(b.party('Party.Verifier', 'Party.Target'), (p) => ` for ${p}`)}.`;
		},
		SignRawHash: (b) => {
			b.note(
				'it may be the hash of a transaction or a Safe transaction: signing it may approve that transaction'
			);
			return 'You sign 32 bytes of raw data.';
		},
		Hook: (b) => `When it is filled, a call to ${b.party('Party.Target') ?? NOONE} also runs.`,
		NothingMoves: (b) => `Nothing leaves ${b.account ?? 'your wallet'}.`,
		Reverts: (b) => {
			const why = b.take('Revert');
			const n = b.take('Count.CallIndex');
			if (n) b.note(`call ${n} fails`);
			if (why && why.length > 40) b.note(why);
			return `Simulated on the current chain state, this transaction fails${why && why.length <= 40 ? `: ${why}` : ''}.`;
		},
		Refused: () => 'On the current chain state, the EntryPoint refuses this operation.',
		SkippedAuthorization: (b) => {
			const by = b.take('Account.Owner');
			return `The network skips this authorization${opt(by, (o) => ` signed by ${o}`)}: it does not take effect${opt(b.take('Skip'), (r) => ` (${r})`)}.`;
		},
		Expired: (b) => {
			const t = b.take('Time.Expires');
			if (t) b.note(`expired ${t}`);
			return 'This signature has expired and cannot be used.';
		},
		DomainMismatch: () =>
			'This token will not accept this signature: its domain separator is not the one signed.',
		NonceUsed: () =>
			'This signature’s nonce has already been used: on the current chain state, the signature cannot be used.',
		NotYetEffective: (b) =>
			`This signature does not take effect yet${opt(b.take('NotYet'), (r) => `: ${r}`)}.`,
		CanMoveOnlyAs: (b) => {
			const sp = b.party('Party.Spender') ?? NOONE;
			b.sym('Asset.Permitted');
			const unl = b.unlimited('Amount.Permitted');
			const amt = b.take('Amount.Permitted');
			if (amt && !unl) b.note(`allowance ${amt}`);
			const id = b.kind('Note') as keyof typeof briefEn.note | undefined;
			if (id && briefEn.note[id]) {
				const read = b.known('Party.Spender')?.note?.codeBasis;
				b.explain(
					[briefEn.note[id](b.asset ?? 'tokens'), read ? briefEn.codeRead(read) : null]
						.filter(Boolean)
						.join(' ')
				);
			}
			return `${sp} ${id ? briefEn.noteShort[id](b.asset ?? 'tokens') : 'does not move your assets on its own'}.`;
		},
		CanTakeAllUntilRevoked: (b) => {
			const sp = b.party('Party.Spender') ?? NOONE;
			const at = b.unnamed('Asset.Permitted');
			const what = at
				? briefEn.balanceAt(at, b.owner('Asset.Permitted'), true)
				: `all ${whose(b, 'Asset.Permitted')} ${b.sym('Asset.Permitted') ?? 'tokens'}`;
			return `${sp} can take ${what} at any time, until it is revoked.`;
		},
		CanTakeUpToUntil: (b) => {
			const sp = b.party('Party.Spender') ?? NOONE;
			const owner = from(b, 'Asset.Permitted');
			const what = b.take('Amount.Permitted') ?? b.sym('Asset.Permitted') ?? 'tokens';
			return `${sp} can take up to ${what} from ${owner}.`;
		},
		RevokedCannotMove: (b) => {
			const who = b.party('Party.Spender', 'Party.Operator') ?? NOONE;
			const at = b.unnamed('Asset.Permitted');
			const what = at
				? briefEn.balanceAt(at, b.owner('Asset.Permitted'), false)
				: `${whose(b, 'Asset.Permitted')} ${b.sym('Asset.Permitted') ?? 'tokens'}`;
			return `Once revoked, ${who} can no longer move ${what}.`;
		},
		CounterpartyListed: (b) => {
			const k = b.known('Party.Subject');
			const name = b.take('Party.Subject') ?? NOONE;
			const note = k?.note && k.code === 'Matches' ? briefEn.note[k.note.id] : undefined;
			// The note, and how the protocol's code was read (`code_basis`), when opened.
			if (note) {
				const read = k?.note?.codeBasis ? briefEn.codeRead(k.note.codeBasis) : null;
				b.explain([note(b.asset ?? 'tokens'), read].filter(Boolean).join(' '));
			}
			return k?.code === 'Differs'
				? briefEn.known.differs(name)
				: k?.code === 'NotRead'
					? briefEn.known.notRead(name)
					: k?.code === 'NoHashOnFile'
						? briefEn.known.noHash(name)
						: briefEn.known.matches(name);
		},
		CounterpartyOnList: (b) => {
			const k = b.known('Party.Subject');
			return briefEn.known.onList(
				b.take('Party.Subject') ?? NOONE,
				k?.lists ?? [],
				k?.publishers ?? []
			);
		},
		CounterpartyNamedBySource: (b) =>
			briefEn.known.source(
				b.take('Party.Subject') ?? NOONE,
				!!b.known('Party.Subject')?.reproduced
			),
		CounterpartyUnnamed: (b) =>
			`Elume does not know ${b.take('Party.Subject') ?? NOONE}: it has no name.`,
		NoCodeNow: (b) => {
			// The addresses with no code are the subjects themselves: said once.
			b.all('NoCode');
			const who = b.all('Party.Subject');
			if (who.length > 1) {
				b.explain(who.join(', '));
				return `${who.length} addresses have no contract code at this block; code can still be deployed there later, and Elume cannot know what it will be.`;
			}
			return `${who[0] ?? NOONE} has no contract code at this block; code can still be deployed there later, and Elume cannot know what it will be.`;
		},
		NewUnlistedCounterparty: (b) => {
			const who = b.take('Party.Subject') ?? NOONE;
			const d = b.take('Count.AgeDays');
			// Its creation not found: the core's bound, blocks since the first transaction seen.
			const seen = d === undefined ? b.take('Count.FirstSeenBlocks') : undefined;
			// "On no list" is the sentence's own: the lists' same answer is not said again.
			for (const x of b.declared()) if (!onNoList(x)) b.note(declarationEn(x));
			if (d === undefined && seen)
				return `The counterparty, ${who}, is on no list; first seen ${count(seen, 'block', 'blocks')} before this block, its creation not found.`;
			const when =
				d === undefined
					? 'shortly before this block'
					: d === '0'
						? 'less than a day before this block'
						: `${count(d, 'day', 'days')} before this block`;
			return `The counterparty, ${who}, was deployed ${when} and is on no list.`;
		},
		DelegatedAccount: (b) =>
			`${b.take('Party.Subject') ?? NOONE} is an account that has delegated its code to ${b.take('Text.DelegatedTo') ?? 'another address'}.`,
		MinimumBelowRun: (b) => b.take('Text.Title') ?? '',
		BadChecksum: (b) => b.take('Text.Title') ?? '',
		Finding: (b) => b.take('Text.Title') ?? '',
		Unknown: (b) => b.take('Text.Title') ?? ''
	},
	role: {
		'Amount.Give': (v) => `giving ${v}`,
		'Amount.Get': (v) => `getting ${v}`,
		'Amount.Permitted': (v) => `allowance ${v}`,
		'Amount.Min': (v) => `at least ${v} (the contract’s minimum-received argument)`,
		'Amount.Max': (v) => `at most ${v} paid`,
		'Amount.Quoted': (v) => `quoted ${v}`,
		'Amount.Total': (v) => `${v} in all`,
		'Asset.Give': (v) => `giving ${v}`,
		'Asset.Get': (v) => `getting ${v}`,
		'Asset.Permitted': (v) => `about ${v}`,
		'Party.Spender': (v) => `spender ${v}`,
		'Party.Recipient': (v) => `recipient ${v}`,
		'Party.Sender': (v) => `sender ${v}`,
		'Party.Operator': (v) => `operator ${v}`,
		'Party.Delegate': (v) => `delegate ${v}`,
		'Party.Controller': (v) => `gaining control: ${v}`,
		'Party.Target': (v) => `calling ${v}`,
		'Party.Via': (v) => `through ${v}`,
		'Party.Verifier': (v) => `checked by ${v}`,
		'Party.Site': (v) => `site ${v}`,
		'Party.Scope': (v) => `in ${v}`,
		'Party.Subject': (v) => `about ${v}`,
		'Account.Owner': (v) => `account: ${v}`,
		'Account.Signer': (v) => `signer ${v}`,
		'Time.Expires': (v) => `expires ${v}`,
		'Time.UsableUntil': (v) => `signature usable until ${v}`,
		'Time.ReadAt': (v) => `read at ${v}`,
		'Count.Members': (v) => `${v} of them`,
		'Count.Items': (v) => count(v, 'item', 'items'),
		'Count.Collections': (v) => count(v, 'collection', 'collections'),
		'Text.Reason': (v) => `reason: ${v}`,
		'Text.Title': (v) => v,
		'Text.DelegatedTo': (v) => `delegated to ${v}`,
		'Text.EventAmount': (v) => `the event records ${v}`,
		'Count.CallIndex': (v) => `call ${v}`,
		Revert: (v) => v,
		Skip: (v) => v,
		NotYet: (v) => v,
		Note: (v) => v,
		Args: (v) => `arguments: ${v}`,
		NotRun: (v) => `not simulated: ${v}`,
		Source: (v) => v,
		Declared: (v) => v,
		Inferred: (v) => v,
		'Count.Args': (v) => count(v, 'argument', 'arguments'),
		'Count.Changes': (v) => count(v, 'change', 'changes'),
		'Count.CodeRead': (v) => `code read for ${count(v, 'contract', 'contracts')}`,
		'Count.Calls': (v) => count(v, 'call', 'calls'),
		'Count.Statements': (v) => count(v, 'statement', 'statements'),
		'Count.Descriptors': (v) => count(v, 'ERC-7730 descriptor', 'ERC-7730 descriptors'),
		'Count.Specific': (v) =>
			v === '0'
				? 'no unknowns specific to this request'
				: `${count(v, 'unknown', 'unknowns')} specific to this request`,
		'Count.Generic': (v) => `${count(v, 'limit', 'limits')} true of every run`,
		'Count.Others': (v) => `${count(v, 'other action', 'other actions')}, in the layers below`,
		Proceeds: (v) => `proceeds: ${v}`,
		'Text.Function': (v) => `function ${v}`,
		'Text.Change': (v) => `change ${v}`,
		'Text.Selector': (v) => `selector ${v}`,
		Abi: (v) => v,
		'Count.TokenClaims': (v) => count(v, 'token self-description', 'token self-descriptions'),
		'Count.Cited': (v) =>
			v === '0' ? 'none of them cited by the overview' : `${v} of them cited by the overview`,
		'Count.Consideration': (v) => `${count(v, 'item', 'items')} asked to be paid`,
		'Count.ConsiderationToOfferer': (v) => `${v} of them to you`,
		'Count.ConsiderationToOthers': (v) => `${v} of them to others`,
		'Count.FirstSeenBlocks': (v) =>
			`first seen ${count(v, 'block', 'blocks')} before; creation not found`,
		'Text.PrimaryType': (v) => `primary type ${v}`,
		InnerCall: (v) => `Safe transaction: ${v}`,
		SafeVersion: (v) => v,
		Balance: (v) => `balance change: ${v}`,
		BalanceUnread: (v) => `balance of ${v} could not be read`,
		'Count.AgeDays': (v) => `deployed ${count(v, 'day', 'days')} before this block`,
		Payments: (v) => `payments: ${v}`,
		Gives: (v) => `giving ${v}`,
		Control: (v) => `control of ${v}`,
		ControlWrite: (v) => v,
		Allowances: (v) => `each: ${v}`,
		Described: (v) => `per the descriptor: ${v}`,
		Fields: (v) => v,
		Undisplayed: (v) => v,
		Compared: (v) => v,
		Outcome: (v) => v,
		NoCode: (v) => `${v} has no code at this block`,
		CurrentNonce: (v) => `the Safe is at nonce ${v}`
	},
	condition: {
		InThisSimulation: () => 'in this simulation',
		NotOnThisState: () => 'does not happen on the current chain state',
		IfUnitIsReceivedToken: () =>
			'the minimum is read in the received token’s units: that holds only if the contract’s parameter is in them',
		AssetsBelongTo: (v) => `these assets are ${v.account ?? 'another account'}’s, not yours`,
		OnlyOnceExecuted: (v) =>
			`signing changes nothing by itself; it takes effect once the ${v.kind ?? 'account'} executes it`,
		AsOfBlock: (v) => `at block ${v.block}`,
		NoCodeAtThisBlock: () => 'code can still be deployed there later',
		RawUnits: () => 'raw units: the token’s decimals are not applied',
		PerElumeList: () => 'name and decimals from Elume’s token list; the token itself not read yet',
		OnlyWithZoneApproval: (v) =>
			`only the offerer, or someone ${v.zone || 'the zone'} approves, can fill it`,
		NotStatedWhetherSent: () => 'the pasted object does not say whether it is sent or only signed',
		UsableUntil: (v) =>
			v.never ? 'the signature never expires' : `signature usable until ${v.time}`,
		AmountsDiffer: () => 'what leaves differs slightly from the amount asked',
		OnlyIfItBecomesEffective: (v) =>
			`only once the signature takes effect${v.reason ? ` (now: ${v.reason})` : ''}`,
		AcceptsAnyAmount: () => 'the least it accepts is zero: any amount back',
		FeesAside: () => 'fees aside',
		PerChannelAbi: (v) => `read with the ABI ${v.channel ?? 'a source'} serves`,
		PerChainDirectory: () => 'the network’s name and coin are a chain directory’s word',
		DelegationStays: (v) =>
			`the call fails, but the delegation still takes effect: the account runs ${v.delegate ?? 'the delegate'}’s code from then on`
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant: (a) =>
			`Permit2 is an approval contract many apps share: it moves your ${a} for an app only within an allowance or a signed permit you gave that app, earlier ones included.`,
		UniversalRouterPaysFromCaller: () =>
			'The Universal Router is Uniswap’s trade router: it pays, from you, only what a trade you send asks for.',
		MultiSendCallOnlyCallsOnly: () =>
			'MultiSendCallOnly is Safe’s batch tool: it only makes these calls in order, and runs no other code as the Safe.',
		CowRelayerOnlyForSettlement: (a) =>
			`This is CoW Protocol’s vault relayer: it moves your ${a} only when CoW settles an order you signed.`
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant: (a) =>
			`moves your ${a} for an app only within an allowance or permit you gave that app`,
		UniversalRouterPaysFromCaller: () => 'pays, from you, only what a trade you send asks for',
		MultiSendCallOnlyCallsOnly: () =>
			'only makes these calls in order, and runs no other code as the Safe',
		CowRelayerOnlyForSettlement: (a) => `moves your ${a} only when CoW settles an order you signed`
	},
	revertKind: {
		// The contract's own words: verbatim, quoted, never translated.
		ErrorString: (t) => `the contract’s reason “${t}”`,
		CustomError: (t) => `the contract reverts with the custom error ${t}`,
		Panic: (t) => `the contract panics (${t})`,
		Halt: (t) => `execution halts (${t})`,
		NoData: () => 'the contract reverts without a reason',

		Validation: (t) => t,
		Other: (t) => t
	},
	customError: (n) => `custom error ${n}`,
	validation: {
		InsufficientFunds: 'the sender cannot pay for it',
		Nonce: 'its nonce does not match',
		GasLimit: 'its gas limit is too low',
		Other: 'the network refuses it before it runs'
	},
	codeRead: (k) =>
		k === 'Verified'
			? 'code checked: as this protocol published it'
			: k === 'Rpc'
				? 'code read from the chain'
				: k === 'Claim'
					? 'code as a third party says it is'
					: null,
	near: (n, d) => (d ? `${n} (${d})` : n),
	nearDiff: (less, u, wei) => `${u} ${wei ? 'wei' : 'base units'} ${less ? 'less' : 'more'}`,
	skip: {
		BadSignature: 'its signature recovers to no key',
		WrongNonce: 'its nonce does not match',
		WrongChain: 'its chain does not match',
		NonceOrCode: 'its nonce does not match, or the signing account already has other code',
		NotDetermined: 'why was not determined',
		Other: 'see Pro for why'
	},
	notYet: {
		NoApprovalToPermit2: 'you have not approved Permit2 for this token yet',
		NoApprovalToConduit: 'what is sold is not approved to the settlement contract yet',
		NotOwner: 'the signing address does not own these',
		EarlierNonce: 'a signature with an earlier nonce is still unused'
	},
	callIndex: (n) => `call ${n}`,
	tokens: 'tokens',
	yourAccount: 'your account',
	known: {
		matches: (n) => `The other side is ${n} · code as published`,
		differs: (n) =>
			`Elume lists this address as ${n}, but the code read here differs from what is on record.`,
		notRead: (n) => `The other side is ${n} on Elume’s list · its code was not checked this time`,
		noHash: (n) => `The other side is ${n} on Elume’s list · no code on record to compare`,
		source: (n, r) =>
			`The other side calls itself ${n} · name from its source code (${r ? 'reproduced here' : 'per Sourcify'})`,
		onList: (n, lists, pubs) =>
			`The other side is ${n} · named by ${lists.length ? `${lists.length > 1 ? 'the lists' : 'the list'} ${and(lists)}` : 'a list'}, ${pubs.length ? `${and(pubs)}’s` : 'its publisher’s'} claim`
	},
	tag: (k) =>
		k.how === 'Listed'
			? `[${k.code === 'Matches' ? 'listed protocol' : 'listed, code differs'}]`
			: k.how === 'NamedBySource'
				? '[name from its source]'
				: k.how === 'OnList'
					? '[named by a list]'
					: k.how === 'Unnamed'
						? '[unknown to Elume]'
						: null,
	tagNote: (k) =>
		k.how === 'Listed'
			? k.code === 'Matches'
				? 'other side: a protocol Elume lists'
				: 'other side: listed, but its code differs'
			: k.how === 'NamedBySource'
				? 'other side: name from its source code'
				: k.how === 'OnList'
					? `other side: named by ${k.lists.length ? and(k.lists) : 'a list'} (its publisher’s claim)`
					: k.how === 'Unnamed'
						? 'other side: an address Elume does not know'
						: null,
	thisAccount: (kind) => (kind === 'Safe' ? 'the Safe' : 'that account'),
	nativeNote: 'native coin: this chain’s own (no network set)',
	prose: (text) => text,
	sep: ' · ',
	contains: 'What it contains (none of it happens):',
	notHappening: 'what the request tries to do; in this simulation it does not happen',
	verbatim: (text) => `${text} (Elume’s own wording)`,
	owned: (o, a) => `${o}’s ${a}`,
	yours: (a) => `your ${a}`,
	leg: (amount, asset) => (asset ? `${amount} ${asset}` : amount),
	raw: (digits, asset) => `${digits} raw units${asset ? ` of ${asset}` : ''}`,
	unlimited: 'no limit',
	safe: (a) => `the Safe ${a}`,
	tokenPending: 'a token (reading its name)',
	tokenAt: (a) => `the token at ${a}`,
	tokensAt: (a) => `the token at ${a}`,
	allowance: (m) =>
		[
			m.at ? `the token at ${m.at}` : m.symbol,
			m.amount,
			m.expired
				? `expired (${m.expired})`
				: m.never
					? 'never expires'
					: m.until
						? `until ${m.until}`
						: null
		]
			.filter(Boolean)
			.join(' · '),
	allowanceList: (list) => list.join('; '),
	describedBy: (o, attested) =>
		`per the ERC-7730 descriptor published by ${o ?? 'a publisher it does not name'} · ${attested ? 'attested' : 'not attested'}`,
	field: (label, value) => `${label}: ${value}`,
	unresolved: (raw) => `units not determined (raw ${raw})`,
	undisplayed: (names) => `arguments the descriptor does not show: ${names.join(', ')}`,
	compared: (c) =>
		`the run received ${c.received}, less than the least the request asks, ${c.least}${c.short ? ` (short by ${c.short})` : ''}`,
	outcome: {
		NonceUsed: 'its nonce is already used',
		Expired: 'the signature has expired',
		Skipped: 'the authorization is skipped',
		DomainMismatch: 'its domain separator is not the one signed',
		NotYetEffective: 'it does not take effect yet',
		Refused: 'the EntryPoint refuses it',
		Reverts: 'it fails'
	},
	notEffective: 'does not take effect now',
	balanceAt: (a, o, all) => `${all ? 'all of ' : ''}${o ? `${o}’s` : 'your'} tokens at ${a}`,
	control: {
		Implementation: 'the code it runs',
		Owner: 'its ownership',
		Owners: 'its owners',
		Threshold: 'its signing threshold',
		Module: 'its modules',
		Guard: 'its guard',
		FallbackHandler: 'its fallback handler',
		Delegate: 'a delegate’s rights',
		Admin: 'its admin rights',
		Role: 'a role',
		Assets: 'its assets',
		Settings: 'its settings'
	},
	controlSlot: {
		SafeImplementation: 'implementation',
		Eip1967Implementation: 'implementation',
		Eip1967Admin: 'admin',
		Eip1967Beacon: 'beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'ownership',
		OwnershipTransferStarted: 'pending owner',
		AdminChanged: 'admin',
		Upgraded: 'implementation',
		BeaconUpgraded: 'beacon',
		RoleGranted: 'role',
		RoleRevoked: 'role',
		AddedOwner: 'owners',
		RemovedOwner: 'owners',
		ChangedThreshold: 'threshold',
		ChangedMasterCopy: 'implementation',
		EnabledModule: 'modules',
		DisabledModule: 'modules',
		ChangedGuard: 'guard',
		ChangedFallbackHandler: 'fallback handler'
	},
	controlAny: 'control settings',
	// Only the values there are: nothing absent is said, no empty arrow.
	controlWrite: (x) => {
		const lead = x.byEvent ? 'by the event the contract emitted: ' : '';
		const of = `${x.account === 'your account' ? 'your account’s' : `${x.account}’s`} ${x.slot}`;
		const v = x.after ?? x.before;
		const role = x.role ? `role ${x.role}` : 'a role';
		switch (x.shape) {
			case 'add':
				return `${lead}${v ? `${x.account} adds ${v} to its ${x.slot}` : `${of} gain a member`}`;
			case 'remove':
				return `${lead}${v ? `${x.account} removes ${v} from its ${x.slot}` : `${of} lose a member`}`;
			case 'transfer':
				return `${lead}${of} ${
					x.before && x.after
						? `passes from ${x.before} to ${x.after}`
						: x.after
							? `passes to ${x.after}`
							: x.before
								? `no longer belongs to ${x.before}`
								: 'is transferred'
				}`;
			case 'grant':
				return `${lead}${x.account} grants ${role}${v ? ` to ${v}` : ''}`;
			case 'revoke':
				return `${lead}${x.account} revokes ${role}${v ? ` from ${v}` : ''}`;
			default:
				return `${lead}${of} ${
					x.before && x.after
						? `changes from ${x.before} to ${x.after}`
						: x.after
							? `becomes ${x.after}`
							: x.before
								? `is no longer ${x.before}`
								: 'changes'
				}`;
		}
	},
	// Under DELEGATECALL a name read by selector is not said: the inference says it is only a match.
	safeVersion: (v) => (v ? `Safe ${v}` : 'Safe'),
	innerCall: (c) =>
		c.delegate
			? `DELEGATECALL to ${c.target}${c.name && !c.bySelector ? `, ${c.name}` : ''}`
			: c.name && !c.bySelector
				? `call ${c.name} on ${c.target}`
				: `call ${c.target}${c.name ? `, read by selector as ${c.name}` : ''}`,
	payment: (a, to) => `${a} to ${to}`,
	payments: (list, more) => `${list.join('; ')}${more ? `; +${more} more` : ''}`,
	giveItem: (asset, n, amount) => amount ?? (n > 1 ? `${asset} ×${n}` : asset),
	gives: (list, more) =>
		`${list.join(', ')}${more ? `, +${more} more ${more === 1 ? 'group' : 'groups'}` : ''}`,
	proceed: (amount, to, share) => `${amount} to ${to}${share ? ` (${share})` : ''}`,
	proceeds: (list) => list.join('; '),
	itemsAbove: 'the items above',
	you: 'you',
	notRun: {
		NoNetwork: 'no network chosen',
		Pending: 'still running',
		Failed: 'it could not be made (a read failed, a check gave up)',
		NotRunnable: 'this is not a call that can run',
		Inconclusive: 'its outcome could not be established'
	},
	namedBy: {
		ElumeTable: 'function and arguments read with Elume’s table',
		SignatureDatabase: 'function name guessed from a public signature database',
		ChannelAbi: 'function and arguments read with the ABI a source serves',
		ReproducedAbi: 'function and arguments read with the source reproduced here',
		ListedCode: 'function and arguments read with a contract Elume lists'
	},
	namedByChannel: (c) => `function and arguments read with the ABI ${c} serves`,
	source: (s, c) =>
		s === 'Reproduced'
			? `source from ${c ?? 'a source'}, reproduced here`
			: s === 'ChannelSays'
				? `source from ${c ?? 'a source'}`
				: s === 'NotFound'
					? 'no source found'
					: 'source not checked',
	args: (l) => l.join(', '),
	declaration: (d) => declarationEn(d),
	inference: (i, channel) => inferenceEn(i, channel),
	get overview() {
		return overviewEn(this.line);
	},
	head: {
		CallsFunction: (b) => {
			const fn = b.take('Text.Function');
			// No target named (nothing read yet, no chain): never "a contract" — its code is not known.
			const to = b.party('Party.Target');
			return fn ? `calls ${fn}${to ? ` on ${to}` : ''}` : `calls ${to ?? NOONE}`;
		},
		CallsUnnamed: (b) =>
			`calls an unnamed function${opt(b.take('Text.Selector'), (s) => ` ${s}`)}${opt(b.party('Party.Target'), (t) => ` on ${t}`)}`,
		SendsValue: (b) => `sends the native coin to ${b.party('Party.Recipient') ?? NOONE}`,
		// A count is the layer's small number (the UI's); the headline says what it is.
		// Its primary type and verifying contract; a Safe transaction's inner call (a name by
		// selector under DELEGATECALL said as a guess).
		SignsTypedData: (b) => {
			const t = b.take('Text.PrimaryType');
			const inner = b.take('InnerCall');
			// The Safe by its version when known ("Safe 1.1.1 · DELEGATECALL 到 0x9622…").
			const safe = b.take('SafeVersion');
			if ((safe || t) && inner) {
				if (safe && t) b.note(t);
				return `${safe ?? t} · ${inner}`;
			}
			const v = b.party('Party.Verifier');
			return `you sign typed data${t ? ` ${t}` : ''}${v ? ` for ${v}` : ''}${inner ? `; Safe transaction: ${inner}` : ''}`;
		},
		SignsMessage: () => 'you sign a message',
		SignsRawHash: () => 'you sign a raw 32-byte hash',
		FactsOnly: () => 'what the request states, read or computed',
		RunReverts: (b) => `fails${opt(b.take('Revert'), (r) => `: ${r}`)}`,
		RunSucceeds: (b) => {
			const c = changeList(b);
			const owner = b.take('Account.Owner');
			const n = b.take('Count.Members');
			if (n) b.note(`it pays ${count(n, 'other party', 'other parties')}`);
			const whose = owner && owner !== briefEn.yourAccount ? `${owner}’s` : 'your';
			if (!c.length) return `succeeds; no change to ${whose} balances`;
			if (owner && owner !== briefEn.yourAccount) return `succeeds; ${owner}: ${c.join(', ')}`;
			if (owner) b.note(`the changes are in ${owner}`);
			return `succeeds: ${c.join(', ')}`;
		},
		RunChangesControl: (b) => controlChanges(b),
		RunGrants: (b) => grant(b),
		RunRevokes: (b) => revoked(b),
		RunNotRun: (b) => `not run${opt(b.take('NotRun'), (r) => `: ${r}`)}`,
		NoRunForSignature: () => 'a signature is not simulated',
		// A run that does nothing now (a nonce used, expired…): what the card's 模拟 says.
		NotEffectiveNow: (b) => {
			const k = b.kind('Outcome');
			const why = b.take('Outcome');
			return k && why !== briefEn.notEffective
				? `does not take effect now: ${why}`
				: briefEn.notEffective;
		},
		// ③ and ④ state conclusions: what is declared, what is inferred (their counts are the UI's).
		Declared: (b) =>
			leadOf(b.declared(), declarationEn, sourceNamed, b).join('; ') ||
			'third parties state things about it',
		NothingDeclared: () => 'no third party states anything about it',
		Inferred: (b) => {
			const ch = b.abiChannel();
			const all = b.inferred();
			const first =
				all.find((i) => i.kind === 'CallNamed') ?? all.find((i) => i.kind !== 'Other') ?? all[0];
			// A selector matched under DELEGATECALL is said with the lead, never only in a caption.
			const sel = all.find((i) => i.kind === 'SelectorUnderDelegatecall' && i !== first);
			for (const i of all) if (i !== first && i !== sel) b.note(inferenceEn(i, ch));
			// Only uncounted kinds: what they are is in the rows (their number, the UI's).
			if (!first || first.kind === 'Other') {
				if (first) b.note(inferenceEn(first, ch));
				return sel ? inferenceEn(sel, ch) : 'Elume’s own reading of the request';
			}
			return sel ? `${inferenceEn(first, ch)}; ${inferenceEn(sel, ch)}` : inferenceEn(first, ch);
		},
		NothingInferred: () => 'Elume infers nothing here',
		SpecificUnknowns: (b) => {
			const s = b.take('Count.Specific');
			if (s) b.note(`${count(s, 'thing', 'things')} specific to this request`);
			const g = b.take('Count.Generic');
			if (g && g !== '0') b.note(`${count(g, 'limit', 'limits')} true of every run`);
			return 'some of what this request does is not determined';
		},
		NothingSpecific: (b) => {
			const g = b.take('Count.Generic');
			if (g && g !== '0') b.note(`${count(g, 'limit', 'limits')} true of every run`);
			return 'nothing specific to this request is unknown';
		},
		NothingUnknown: () => 'nothing is unknown'
	}
};

/** "Sourcify serves its source, which names it TetherToken". */
function sourceNamed(d: Extract<Declaration, { kind: 'Sources' }>, name: string): string {
	const s = d.standing;
	return s.kind === 'Reproduced'
		? `its source, from ${s.channel} and reproduced here, names it ${name}`
		: s.kind === 'ChannelSays'
			? `${s.channel} serves its source, which names it ${name}`
			: `${declarationEn(d)}; its source names it ${name}`;
}

/** One declaration, as a clause ("the list Uniswap Labs Default names it"). */
function declarationEn(d: Declaration): string {
	switch (d.kind) {
		case 'Descriptor': {
			const s = d.standing;
			switch (s.kind) {
				case 'Registry':
					return s.attested
						? 'an attested ERC-7730 descriptor describes the call'
						: 'an ERC-7730 descriptor from the registry, not attested, describes the call';
				case 'SelectorTemplate':
					return 'the ERC-20 template reads the call by its selector';
				case 'ListedToken':
					return 'a token list names the token, and the ERC-20 template reads the call';
				case 'NoneRegistered':
					return 'no ERC-7730 descriptor is registered for it';
				case 'NotRendered':
					return 'no ERC-7730 descriptor was read';
				default:
					return unhandled(s, 'an ERC-7730 descriptor');
			}
		}
		case 'Sources': {
			const s = d.standing;
			switch (s.kind) {
				case 'Reproduced':
					return `its source, from ${s.channel}, is reproduced here`;
				case 'ChannelSays':
					return `${s.channel} serves its source`;
				case 'NotFound':
					return 'no source is published for it';
				case 'NotChecked':
					return 'its source was not checked';
				default:
					return unhandled(s, 'its source');
			}
		}
		case 'Name':
			return (
				wordOf(d.identity.kind, {
					ContractName: `its source names it ${d.name}`,
					SelfDeclared: `it calls itself ${d.name}`,
					Ens: `its ENS name is ${d.name}`,
					KnownProtocol: `it is named ${d.name}`
				}) ?? `it is named ${d.name}`
			);
		case 'Lists': {
			const named = (lists: string[], block: boolean) =>
				`${lists.length > 1 ? 'the lists' : 'the list'} ${and(lists)}${block ? ' (block lists)' : ''} ${lists.length > 1 ? 'name' : 'names'} it`;
			if (d.blocked.length) return named(d.blocked, true);
			if (d.on.length) return named(d.on, false);
			return (
				wordOf(d.coverage.kind, {
					OnNoList: 'no list names it',
					NotOnLoadedLists: 'the lists that loaded do not name it',
					NoListEnabled: 'no list is enabled',
					Listed: 'a list names it'
				}) ?? 'a list names it'
			);
		}
		case 'TokensNameThemselves':
			return d.count === 1 ? 'a token names itself' : `${d.count} tokens name themselves`;
		case 'ExplorerProfiles':
			return `an explorer profiles ${d.parties === 1 ? 'one address' : `${d.parties} addresses`}`;
		// Third parties' statements none of the above sums up (a provider's flag, a list's).
		case 'Claims':
			return d.count === 1
				? 'a third party states one thing about it'
				: `third parties state ${d.count} things about it`;
		default:
			return unhandled(d, 'third parties state things about it');
	}
}

/** One kind of inference, as a clause ("the call is read as approve, with the ABI Sourcify serves"). */
function inferenceEn(i: Inference, channel: string | undefined): string {
	switch (i.kind) {
		case 'CallNamed': {
			return (
				wordOf(i.by.kind, {
					ElumeTable: `the call is read as ${i.name}, with Elume’s function table`,
					SignatureDatabase: `the call is taken to be ${i.name}, a guess from a public signature database`,
					ChannelAbi: `the call is read as ${i.name}, with the ABI ${channel ?? 'a source channel'} serves`,
					ReproducedAbi: `the call is read as ${i.name}, with the source reproduced here`,
					ListedCode: `the call is read as ${i.name}, with the ABI of a contract Elume lists`
				}) ?? `the call is read as ${i.name}`
			);
		}
		case 'SelectorUnderDelegatecall':
			return `the selector is the same as ${i.signature}’s; the code that actually runs is the target address’s`;
		case 'ReadFromSelector':
			return 'what the call does is read from its 4-byte selector';
		case 'RequestKind':
			return 'the request’s kind is read from its fields';
		case 'RunReading':
			return 'the run’s events and changes are read by rules of thumb';
		case 'Other':
			return count(i.count, 'other inference', 'other inferences');
		default:
			return unhandled(i, 'Elume’s own reading of the request');
	}
}

/** The overview's sentences: the brief's where an id restates one, the rest here. */
function overviewEn(l: BriefWords['line']): BriefWords['overview'] {
	const many = (b: Bag, unlimited: boolean) => {
		const who = b.party('Party.Spender') ?? NOONE;
		const o = b.owner('Asset.Permitted');
		// Each token with its own amount and its own expiry (never another token's), under it.
		const each = b.allowances();
		if (each.length)
			b.note(`each: ${briefEn.allowanceList(each.map((m) => briefEn.allowance(m)))}`);
		// A token with no name is "the token at 0x…": the list is then of balances ("your balance
		// of WETH and the token at 0x…"), never "all your the token at 0x…".
		const at = b.unnamedCount('Asset.Permitted') > 0;
		const assets = b.syms('Asset.Permitted');
		const list =
			assets.length > 3
				? `${assets.slice(0, 3).join(', ')} and ${assets.length - 3} more`
				: and(assets);
		const whose = o ? `${o}’s` : 'your';
		const of = at ? `${whose} balance of ${list}` : `${whose} ${list || 'tokens'}`;
		return unlimited
			? `You allow ${who} to spend all ${at ? 'of ' : ''}${of}.`
			: `You allow ${who} to spend ${of}.`;
	};
	const changes = (b: Bag, lead: string, none: string) => {
		const c = changeList(b);
		// No change: the count says nothing more (a zero is not said).
		const n = b.take('Count.Changes');
		if (!c.length && n && n !== '0') return `${lead}${count(n, 'change', 'changes')}`;
		// More changes than the sentence lists: how many in all, in its caption.
		if (c.length && n && Number(n) > c.length) b.note(`${n} changes in all`);
		return c.length ? `${lead}${c.join(', ')}` : none;
	};
	return {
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
			if (pays) b.note(pays);
			else if (each.length && each.length <= 3) b.note(`each: ${each.join(', ')}`);
			const to = b.party('Party.Recipient') ?? (pays ? undefined : NOONE);
			return `You send ${total ?? b.take('Asset.Give') ?? 'assets'}${n ? ` in ${count(n, 'payment', 'payments')}` : ''}${opt(to, (x) => ` to ${x}`)}.`;
		},
		ReceiveAsset: l.ReceiveAsset,
		Swap: l.Swap,
		Order: l.Order,
		OrderMany: (b) => {
			const said = l.OrderMany(b);
			consideration(b);
			return said;
		},
		// Control of a contract (its ownership…): who hands it, what, to whom.
		HandControl: (b) => {
			const who = whoseAccount(b);
			const t = b.party('Party.Target');
			if (!t) return l.HandControl({ ...b, account: who });
			const c = b.party('Party.Controller') ?? NOONE;
			const k = b.take('Control');
			const tail = `${t} over to ${c}${k ? `: ${k}` : ''}.`;
			return !who
				? `You hand ${tail}`
				: who === briefEn.yourAccount
					? `From ${who}, you hand ${tail}`
					: `You have ${who} hand ${tail}`;
		},
		NameDelegate: owned(l.NameDelegate),
		DelegateAccount: l.DelegateAccount,
		RunCodeAs: owned(l.RunCodeAs),
		CallAs: owned(l.CallAs),
		CallFunction: l.CallFunction,
		CallUnknown: l.CallUnknown,
		Deploy: l.Deploy,
		SignIn: l.SignIn,
		SignMessage: l.SignMessage,
		SignRawHash: l.SignRawHash,
		Hook: l.Hook,
		Unclear: () => 'Nothing in this request states what it does.',
		// A call one registry descriptor renders: its publisher's words, attributed (never translated).
		DescribedCall: (b) => {
			const d = b.described();
			if (!d) return l.CallFunction(b);
			const fn = b.take('Text.Function');
			const to = b.party('Party.Target');
			b.note(briefEn.describedBy(d.owner, d.attested));
			return `The descriptor reads it as “${d.title}”${fn ? ` (${fn})` : ''}${to ? `, a call to ${to}` : ''}.`;
		},
		RunSucceeds: (b) => changes(b, 'Your wallet: ', 'It succeeds; no change to your balances.'),
		Reverts: (b) => `Fails: ${b.take('Revert') ?? 'the contract reverts'}`,
		Refused: l.Refused,
		Skipped: l.SkippedAuthorization,
		Expired: l.Expired,
		NonceUsed: l.NonceUsed,
		DomainMismatch: l.DomainMismatch,
		NotYetEffective: l.NotYetEffective,
		OffChainSignature: (b) => {
			const sp = b.party('Party.Spender', 'Party.Via');
			return `Signing changes nothing on chain${sp ? `; ${sp} can use the signature later` : ''}.`;
		},
		WhenExecuted: (b) => changes(b, 'Once executed: ', 'Once executed, no balance change is read.'),
		RunChangesControl: (b) => `${controlChanges(b)}.`,
		RunGrants: (b) => `${grant(b)}.`,
		RunRevokes: (b) => `${revoked(b)}.`,
		NotSimulated: (b) =>
			b.kind('NotRun') === 'Pending' ? 'Simulating…' : `Not simulated: ${b.take('NotRun') ?? ''}`,
		// Several tokens: the first three and how many (the card opens the rest in place).
		MaySpendAllUntilRevoked: (b) => {
			// The same allowances as listed above: who can take them and until when, not the list again.
			if (b.above) {
				b.allowances();
				b.syms('Asset.Permitted');
				b.take('Count.Members');
				const sp = b.party('Party.Spender') ?? NOONE;
				return `${sp} can take all ${whose(b, 'Asset.Permitted')} balance of the ${b.above} tokens above at any time, until it is revoked.`;
			}
			const n = b.syms('Asset.Permitted');
			if (n.length < 2) return l.CanTakeAllUntilRevoked({ ...b, sym: () => n[0] });
			const sp = b.party('Party.Spender') ?? NOONE;
			const who = whose(b, 'Asset.Permitted');
			const at = b.unnamedCount('Asset.Permitted') > 0;
			const total = b.take('Count.Members') ?? String(n.length);
			const list =
				n.length > 3 ? `${n.slice(0, 3).join(', ')} and others, ${total} tokens in all` : and(n);
			// With a token that has no name: "all of your balance of WETH and the token at 0x…".
			return `${sp} can take all ${at ? `of ${who} balance of` : who} ${list} at any time, until it is revoked.`;
		},
		MaySpendUpTo: (b) => {
			if (!b.above) return l.CanTakeUpToUntil(b);
			b.allowances();
			b.syms('Asset.Permitted');
			b.all('Amount.Permitted');
			b.take('Count.Members');
			const sp = b.party('Party.Spender') ?? NOONE;
			return `${sp} can take up to each allowance above (${b.above} tokens) from ${from(b, 'Asset.Permitted')}.`;
		},
		MayMoveOnlyAs: l.CanMoveOnlyAs,
		NoLongerMay: l.RevokedCannotMove,
		MayControl: (b) => {
			const c = b.party('Party.Controller') ?? NOONE;
			const target = b.party('Party.Target', 'Party.Scope');
			const t = target ?? whoseAccount(b);
			// What is handed over (its ownership…), and by whom, said in the sentence.
			const k = b.take('Control');
			const o = target && k ? b.take('Account.Owner') : undefined;
			return `${o ? `Once ${o} hands it over, ` : ''}${c} may control ${t ?? 'your account'} from then on${k ? `: ${k}` : ''}.`;
		},
		MayActAsDelegate: (b) => {
			const c = b.party('Party.Controller') ?? NOONE;
			const where = b.party('Party.Scope', 'Party.Target');
			const who = whoseAccount(b);
			return `${c} may act for ${who ?? 'you'}${where ? ` in ${where}` : ''} from then on.`;
		},
		MayRunAsAccount: (b) => {
			const d = b.party('Party.Delegate', 'Party.Target') ?? NOONE;
			const o = b.take('Account.Owner');
			return `${d}’s code may run as ${o ?? 'your account'}.`;
		},
		// What can be taken, and until when: the order's groups and its end.
		MayFill: (b) => {
			const v = b.party('Party.Via', 'Party.Recipient');
			const until = b.take('Time.UsableUntil');
			const gives = b.take('Gives') ?? b.take('Asset.Give');
			// The validity first (seen without scrolling on a phone).
			return `${until ? `Valid until ${until}: this order` : 'This order'} can be filled${v ? ` through ${v}` : ''}${gives ? `; filling it takes ${gives}` : ''}.`;
		},
		MayUseSignature: (b) =>
			`The signature from ${b.take('Account.Signer') ?? 'you'} may be used later.`
	};
}

/**
 * English: the source of truth. Every other locale must have exactly these
 * keys (`Messages` below; a missing or extra key is a type error, and
 * i18n.spec.ts checks it at run time too). Anything with a number, a plural
 * or a value is a function, so components never concatenate words.
 *
 * The core's own statements (titles, details, basis texts) are not here:
 * they are shown verbatim, in English, marked as such in other locales.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('en');
const d = dateFor('en');

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];
export interface TemplateWords {
	amount: (amount: NonNullable<GistItem['amount']>) => string;
	until: (until: NonNullable<GistItem['until']>) => string;
	/** The direction word before the other party ("to", "from", "at"). */
	role: (party: NonNullable<GistItem['party']>) => string;
	/** Before whose account it is, when not the signer's. */
	fromAccount: string;
	/** The hook an item comes from, by its phase. */
	hook: (phase: string) => string;
	/** Until when a signature can be submitted, when what it grants has no end of its own. */
	usable: (until: NonNullable<GistItem['until']>) => string;
}

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** An amount and its asset, the core's own values; qualifiers as words. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'at least' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'up to' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'raw units' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: a balance change reads as one ("− 1 ETH", "+ 207.48 USDC"). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** One leg as a label–value row: the amount and asset, with no lead word (the label says it). */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'raw units' }]
							: [])
					]
				}
			]
		: [];

/** A swap's bound (least return, quote) as a row; `*` when its unit is assumed. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('Send', '−'),
	Receive: simple('Receive', '+'),
	Allow: simple('Approve'),
	AllowOnce: simple('Approve once'),
	AllowAll: simple('Approve all'),
	Revoke: simple('Revoke'),
	Order: (i, w) => [
		action('Trade'),
		...rowLine(i.amount?.at_most ? 'Give up to' : 'Give', i, w),
		...(i.counter
			? rowLine(
					`${i.counter.amount?.at_least ? 'Get at least' : 'Get'}${i.counter_for_all ? ', in all' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Hand over account control'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Hand over control'),
		...accountLine(i, w, 'of'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Run'),
	Deploy: simple('Deploy a contract'),
	SignMessage: simple('Sign message'),
	SignIn: (i, w) => simple('Sign in')(signInUntil(i), w),
	Call: simple('Call'),
	NoMovement: simple('Nothing moves'),
	Hook: simple('Run a call'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Swap'),
		...rowLine('Pay', i, w),
		...(i.counter ? rowLine('Get', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'as simulated on current state' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'At least', w),
		...boundRow(i, i.counter_quoted, 'Quoted', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* assuming the value is in ${i.counter?.asset?.symbol ?? ''} units`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** The direction word before the other party. */
const roles: Record<GistRole, string> = {
	Recipient: 'to',
	Sender: 'from',
	Spender: 'to',
	Operator: 'to',
	Delegate: 'to',
	Verifier: 'at',
	Target: 'at',
	Site: 'at',
	Controller: 'to',
	Via: 'via'
};

export const en = {
	meta: {
		/** Shown on a block of the core's own English text in other locales. */
		originalShort: 'Original',
		original: 'Original (English)',
		language: 'Language',
		/**
		 * The one line offering a page in this language, to a reader whose browser prefers it (shown
		 * on a page in another language, in this one: #lib/ui/LocaleOffer.svelte).
		 */
		offer: 'Read this page in English',
		offerDismiss: 'No, thanks'
	},
	common: {
		copy: (what: string) => `Copy ${what}`,
		copied: (what: string) => `${what} copied`,
		copyFailed: 'Could not copy: the browser refused clipboard access',
		value: 'value',
		address: 'address',
		token: 'token',
		account: 'account',
		callData: 'call data',
		hookTarget: 'hook target',
		slot: 'slot',
		code: 'code',
		link: 'Link',
		none: 'None.',
		/** An identicon's button and its panel. */
		enlargeIcon: 'Enlarge the icon',
		close: 'Close',
		/** A third party's long text, cut: the button that shows all of it, and hides it again. */
		whole: 'all',
		less: 'less',
		/** Beside a third party's text whose invisible characters are shown as escapes. */
		escapes: 'invisible characters shown as escapes',
		/** A run of empty lines or spaces in a third party's text, collapsed to this mark (u23 F4). */
		blankLines: (n: number) => `[${n} empty lines collapsed]`,
		blankSpaces: (n: number) => `[${n} spaces collapsed]`,
		/** Raw node answers folded in a sentence (u23 D8): the phrase, and the toggle that opens them. */
		foldedAttempts: 'none of the nodes asked managed it',
		foldedDetail: 'technical detail',
		/** The signer, named in a table of a call's arguments ("to: you"). */
		you: 'you'
	},
	nav: {
		skip: 'Skip to content',
		home: 'Elume, home',
		main: 'Main',
		inspect: 'Inspect',
		docs: 'Developers',
		account: 'Account',
		accountOf: 'Account:',
		theme: (which: 'system' | 'light' | 'dark') => `Theme: ${which}. Change theme`,
		footer: 'Footer',
		principle: 'Explain what you sign. Show what it does.'
	},
	basis: {
		tag: {
			Verified: 'verified',
			Rpc: 'RPC, not proven',
			Claim: 'claim',
			Simulated: 'simulated',
			Inference: 'inference',
			Inconclusive: 'inconclusive'
		},
		/** One quiet word for the summary's marks. */
		short: {
			Inconclusive: 'not certain'
		},
		meaning: {
			Verified:
				'Computed or checked here, from the request itself or from data that was checked (a hash, a decoding, a compile).',
			Rpc: 'What a node answered about the chain. Not proven: a node can be wrong, or lie.',
			Claim:
				"A third party's statement: a source channel, a descriptor registry, a token's own event. Taken on its word.",
			Simulated:
				'Observed by running the request in revm on a stated block’s state. A result under those conditions, not a promise.',
			Inference:
				'Elume’s reading, by shape, selector or convention. Uncertain by nature, and said so.',
			Inconclusive: 'Could not be determined here, with the reason. Never the same as “none”.'
		}
	},
	kind: {
		Transaction: 'Transaction',
		'Batch of calls (EIP-5792)': 'Batch of calls',
		'Typed data (EIP-712)': 'Typed data',
		'Message (personal_sign)': 'Message',
		'Raw signature (eth_sign)': 'Raw signature',
		'ERC-4337 user operation': 'User operation',
		'EIP-7702 authorization': 'EIP-7702 authorization'
	} as Record<string, string>,
	chain: (id: string) => `chain ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Unlimited',
		never: 'Never expires',
		usable: (when: string) => `usable until ${when}`,
		until: (when: string) => `until ${when}`,
		native: 'native coin',
		fromAccount: 'from account',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Via a hook, before the trade'
				: phase === 'post'
					? 'Via a hook, after the trade'
					: 'Via a hook'
	},
	ticket: {
		notReduced: 'Elume could not reduce this to a simple action',
		editRequest: 'Edit request',
		copyAddress: (address: string) => `Copy address ${address}`
	},
	amount: {
		what: 'amount',
		copy: (value: string) => `Copy ${value}`
	},
	identity: {
		KnownProtocol: 'An address Elume lists under this name',
		ContractName: 'The contract’s own name, from its verified source',
		Ens: 'An ENS name the address resolves to',
		SelfDeclared: 'A name it gives itself: anyone can use any name',
		ExplorerName: 'A block explorer’s name for it: its claim, not checked here',
		unnamed: 'unnamed'
	},
	details: {
		compare: 'Compare with your wallet',
		compareLede:
			'The wallet’s confirmation screen should show exactly these values. A page can show Elume one request and the wallet another: a value that differs gives it away.',
		compareTechnical:
			'If the wallet also shows the technical fields (an advanced view such as MetaMask’s advanced details or Rabby’s View Raw, or a hardware wallet’s screen), these must match too:',
		compareKey: {
			network: 'Network',
			from: 'Signer',
			to: 'To',
			value: 'Value',
			calldata: 'Call data',
			selector: 'Function selector',
			verifying: 'Verifying contract',
			domain: 'Domain name',
			primaryType: 'Primary type',
			separator: 'Domain separator',
			messageHash: 'Message hash',
			digest: 'Signing digest',
			digestPrefixed: 'Digest, if the wallet adds the message prefix',
			digestRaw: 'Digest, if the wallet signs the bytes as they are',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Data signed',
			callTo: 'To',
			callValue: 'Value'
		},
		/** A batch's call, before its row's label ("Call 2 · To"). */
		compareCall: (n: number) => `Call ${n}`,
		/** Under a batch's rows: what a wallet's upgrade prompt means. */
		compareUpgrade:
			'If your wallet says it will switch your account to a smart account, that is how it runs this batch: a separate change to your account, not part of this request.',
		notSet: 'not set'
	},
	report: {
		stale:
			'The request or the settings changed after this result was produced. Inspect again to update it.',
		classification: 'Classification',
		classificationPrefix: 'Classification: ',
		copyLink: 'Copy link',
		linkCopied: 'Link copied',
		atBlock: (n: string) => `Simulated at historical block ${p.number(Number(n))}`,
		atTx: (hash: string) =>
			`Simulated just before transaction ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Clear the historical block and run again on the latest state',
		sections: 'Report sections',
		part: {
			signing: 'What you are signing',
			/** The same part on a transaction already sent (its sender signed it, not the reader). */
			sent: 'What was sent',
			now: 'What it does now',
			later: 'What it lets others do later',
			unknown: 'What remains unknown',
			evidence: 'Evidence'
		},
		nextShare: (n: number) => `The next ${n}:`,
		stillChecking: (sections: string[]) =>
			`Still checking: ${sections.join(' · ')}. Sections fill in as their answers arrive.`,
		factsFromRequest: 'Facts read from the request',
		whatIsSigned: 'What is signed',
		notComputed: 'Not computed (see below).',
		descriptorSays: 'What its ERC-7730 descriptor says',
		noRendering: 'No rendering.',
		seeWhy: 'See why, in the evidence',
		inferences: 'Inferences (uncertain)',
		effects: 'Effects (what the request does)',
		simulation: 'Simulation',
		nowEmpty:
			'This report lists no effect and has no simulation for this request. That is not a finding that it does nothing: see what remains unknown.',
		permissions: 'Permissions granted',
		noneInterpreted: 'None interpreted: see what cannot be determined below.',
		chainShows: 'What the chain shows about this signature',
		hooks: "Hooks the order's app data names",
		hookBefore: 'Before the trades:',
		hookAfter: 'After the trades:',
		hookLine: (gas: string) => `Gas limit ${gas}; call data`,
		hookFrom: (dapp: string) => `; from ${dapp}`,
		risks: 'Potential risks',
		noRisks: 'None found at this stage. That is not a finding that the request is safe.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'No potential risk is listed so far.',
				notFinished.length ? `Not finished: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Not checked: ${notChecked.join('; ')}.` : '',
				'That is not a finding that the request is safe.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Everything the report could not establish, gathered from every section. Each item also stays in its place in the evidence.',
		notFinished: 'Not finished yet',
		notCheckedHeading: 'Not checked',
		undetermined: 'Undetermined, inconclusive, or not modelled',
		nothingUnknown:
			'No section of this report marks anything undetermined or inconclusive. That is not a finding that everything is known: read the scope.',
		evidenceLede:
			'Every section of the report in full, as the core produced it. Every statement above comes from one of these.',
		expandAll: 'Expand all',
		collapseAll: 'Collapse all',
		request: 'The request',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				p.count(facts, { one: 'fact', other: 'facts' }),
				risks > 0 ? p.count(risks, { one: 'potential risk', other: 'potential risks' }) : '',
				effects > 0 ? p.count(effects, { one: 'effect', other: 'effects' }) : '',
				p.count(inferences, { one: 'inference', other: 'inferences' })
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Show in the evidence: ',
		notRun: {
			noChainChecked: 'Not checked: the request names no chain.',
			noChainRendered: 'Not rendered: the request names no chain.',
			noChainSimulated: 'Not simulated: the request names no chain.',
			noChainRead: 'Not read: the request names no chain.',
			skippedSimulation: (why: string) => `Not simulated: ${why}.`,
			skippedChain: (why: string) => `Not read: ${why}.`,
			hint: 'Enter a chain ID above and inspect again.',
			hintEmbed: 'Pass a chain ID with the request.'
		},
		panel: {
			signature: 'What this signature permits',
			simulation: 'Simulation',
			chain: 'Read from the chain',
			appData: "The order's app data",
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Potential risks',
		noRisks: 'None found at this stage. That is not a finding that the request is safe.',
		effects: 'Effects (what the request does)',
		inferences: 'Inferences (uncertain)',
		factsContract: 'Facts established for this contract',
		factsDescriptor: 'Facts about the descriptor',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				p.count(facts, { one: 'fact', other: 'facts' }),
				risks > 0 ? p.count(risks, { one: 'potential risk', other: 'potential risks' }) : '',
				inferences > 0 ? p.count(inferences, { one: 'inference', other: 'inferences' }) : ''
			].filter(Boolean),
		notCheckedContract:
			'Not checked: the request names no chain. Enter a chain ID above and inspect again.',
		notRenderedReadable:
			'Not rendered: the request names no chain. Enter a chain ID above and inspect again.',
		readableMeta: (intent: string) => `“${intent}” · the descriptor’s account`,
		noRendering: 'No rendering'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'What is signed',
				grants > 0 ? p.count(grants, { one: 'permission', other: 'permissions' }) : '',
				chain ? 'read from the chain' : '',
				appData ? "the order's app data" : '',
				unknowns ? 'what cannot be determined' : ''
			].filter(Boolean),
		signed: 'What is signed',
		notComputed: 'Not computed (see below).',
		grants: 'Permissions granted',
		noneInterpreted: 'None interpreted: see what cannot be determined below.',
		risks: 'Potential risks (read from the message)',
		noRisks: 'None found in the message. That is not a finding that signing it is safe.',
		chain: 'Read from the chain (not proven)',
		notRead: (why: string) => `Not read: ${why}.`,
		chainFindings: 'What the chain shows about this signature',
		nothingStops: 'Nothing that stops it from being used.',
		appData: "The order's app data (what its signed appData hash names)",
		askedOutside: 'Asked outside for it',
		before: 'Before the trades',
		after: 'After the trades',
		appRisks: 'Potential risks (read from the app data)',
		undetermined: 'Undetermined',
		effects: 'Effects of the approved call (what it does, not a risk in itself)',
		unknowns: 'What cannot be determined here',
		nothingListed: 'Nothing listed.'
	},
	simulation: {
		notSimulated: 'Not simulated',
		notSimulatedNoChain: 'Not simulated: no chain',
		skipped: (why: string) => `Not simulated: ${why}.`,
		noChain: 'Not simulated: the request names no chain. Enter a chain ID above and inspect again.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'How it ran',
				p.count(observed, { one: 'balance change', other: 'balance changes' }),
				p.count(movements, { one: 'token event', other: 'token events' }),
				storage > 0 ? p.count(storage, { one: 'storage change', other: 'storage changes' }) : '',
				created > 0 ? p.count(created, { one: 'contract created', other: 'contracts created' }) : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'How it ran',
		problems: 'Problems observed',
		noProblems: 'None observed in this run.',
		observed: 'Balance changes (observed in the simulated state)',
		noObserved: 'No balance changes observed.',
		movements: "Token movements (as the tokens' events report them)",
		noMovements: 'No standard token events.',
		storage: 'Storage changes (in the simulated state)',
		created: 'Contracts created (as the simulation ran them)',
		heuristics: 'Heuristics (patterns worth a look, not findings)',
		noHeuristics: 'No pattern matched. That is not a finding that the request is safe.',
		unsupported: 'Not simulated, or approximated',
		noUnsupported: 'Nothing beyond the limits stated below.',
		inferences: 'Assumptions, and what a simulation cannot promise',
		col: {
			account: 'Account',
			asset: 'Asset',
			change: 'Change',
			readFrom: 'Read from',
			event: 'Event',
			from: 'From',
			to: 'To',
			amount: 'Amount',
			slot: 'Slot',
			before: 'Before',
			after: 'After',
			holds: 'What it holds',
			address: 'Address',
			how: 'How',
			result: 'Result'
		},
		you: '(you)',
		notKnown: 'not known',
		notDerived: 'not derived',
		token: 'token',
		from: 'from',
		to: 'to',
		more: "Storage changes and contracts created, in the simulation's evidence"
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Arguments, decoded with the reproduced ABI',
				note: 'The bytes as the contract’s own types read them. What the call does is its code.'
			},
			Channel: {
				label: 'Arguments, decoded with the source channel’s ABI (not reproduced)',
				note: 'The types and names are the channel’s claim.'
			},
			Database: {
				label: 'Arguments, if the function is this database signature',
				note: 'From 4byte, without names: the selector may belong to another signature.'
			},
			ListedCode: {
				label: 'Arguments, decoded with the interface of the protocol Elume lists at this address',
				note: 'The code here is the one on file for that protocol, so its interface applies.'
			}
		},
		none: 'No arguments.',
		name: 'Name',
		type: 'Type',
		value: 'Value'
	},
	rendering: {
		standing: {
			Attested: {
				label: "Descriptor's account, attested by an auditor you trust",
				note: 'The attestation vouches for the descriptor, not for this request or its outcome.'
			},
			Unattested: {
				label: "Preview: descriptor's account, not attested by an auditor you trust",
				note: 'Anyone can submit a descriptor to the registry. Read it as a claim.'
			},
			Template: {
				label: 'Inference: Elume’s ERC-20 template, chosen by the function selector',
				note: 'The contract was not confirmed to behave like a standard token.'
			}
		}
	},
	form: {
		request: 'A transaction, a signing request or an EIP-7702 authorization copied out of a wallet',
		placeholder:
			'Paste what your wallet asks you to sign (a transaction, a signature request, an EIP-7702 authorization), or a transaction hash or explorer link',
		local:
			'No wallet connection, no keys. Inspect sends the request’s addresses and call to the services listed',
		examplesLink: 'See examples →',
		/**
		 * How to copy the request out of a wallet (verified in each wallet's source, 21 Nov 2026):
		 * the wallets' own labels verbatim; at most four steps each; what the copy leaves out.
		 */
		guide: {
			ask: 'How do I copy the request from my wallet?',
			/** A transaction already sent: by its hash or link, no copy from the wallet. */
			sent: 'Already sent? Paste its transaction hash, or its page on a block explorer (Etherscan, Blockscout, OKLink…): Elume reads it from the chain and explains it just before it was mined, or as if sent now.',
			hide: 'Hide',
			pick: 'Your wallet',
			transaction: 'A transaction',
			signature: 'A signature',
			missing: 'Not in the copy:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Click the sliders icon at the top right (“Show advanced details”); it stays on for later confirmations.',
						'Scroll to the “Data” section.',
						'Click the copy icon on the “Data” row: it copies the full calldata (a call MetaMask cannot decode shows it under “Hex”). Paste it here.',
						'The address it is sent to: under “Interacting with”, click the address, then “Copy address to clipboard”.'
					],
					sig: [
						'Click the copy icon on the “Message” row (shown even when it is collapsed).',
						'Typed data: it copies the whole EIP-712 object (domain, types, primaryType, message). Paste it here.',
						'A plain message (personal_sign): it copies the decoded text, invisible characters written as \\uXXXX, so not always the exact bytes. A “Sign-in request” copies its parsed fields (JSON), not the original text.'
					],
					missing:
						'A transaction’s copy is its calldata only. The address it is sent to and the network are not in it: Elume asks for the address (step 4 copies it), then the network. The amount of the native coin sent with it is not in it either, and has no field here: read it off the wallet’s screen. A batched (EIP-7702) transaction has no top-level “Data”: each call has its own.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Tap the “Advanced details” row.',
						'In the “Advanced details” sheet, tap the copy icon on the “Data” row. Paste it here.'
					],
					sig: [
						'Tap the “Message” row.',
						'Tap the copy icon at the top of the “Message” sheet: typed data is copied as the site sent it. Paste it here.'
					],
					missing:
						'A transaction’s copy is its calldata only: Elume asks for the address it is sent to and the network; the amount of the native coin sent with it is not in it, and has no field here. An EIP-7702 transaction has no “Data” row; a batch shows each call’s “Data”.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Click “View Raw >” at the top right of the action card.',
						'The DATA tab is the whole transaction (chainId, from, to, value, data, and the nonce and gas Rabby set); HEX is the calldata only.',
						'There is no copy button in the popup: select the text of DATA, copy it, and paste it here.'
					],
					sig: [
						'Typed data: click the copy icon next to the “Sign Typed Data” heading; it copies what the site sent, exactly.',
						'Text: the copy icon next to “Sign Text” copies the decoded text; “View Raw >” → DATA shows the raw parameter (usually hex).',
						'Paste it here.'
					],
					missing:
						'DATA leaves nothing out (the nonce and gas are the ones Rabby set). HEX alone is the calldata: Elume then asks for the address it is sent to and the network, and the amount is not in it.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Tap “View Raw”.',
						'Tap the copy icon on DATA (the whole transaction; HEX is the calldata only) and paste it here.'
					],
					sig: [
						'The request is headed “Sign Typed Data” or “Sign Text”.',
						'Tap “View Raw”, then the copy icon on DATA, and paste it here.'
					],
					missing:
						'DATA leaves nothing out (the nonce and gas are the ones Rabby set). HEX alone is the calldata: Elume then asks for the address it is sent to and the network, and the amount is not in it.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Open the transaction in the queue (or at “Review details”) and expand “Transaction details”.',
						'The “JSON” tab has the SafeTx fields with a copy button: copy them and paste them here.',
						'The “Data” tab lists To, Value, Data (with a copy button), Operation (“0 (call)” / “1 (delegate call)”) and Nonce.',
						'The “Hashes” tab has “Domain hash”, “Message hash” and “safeTxHash”, each copyable: compare them in step ⑤.'
					],
					sig: [
						'An off-chain message: the copy button by “Message:”. Paste it here.',
						'“SafeMessage details” shows “SafeMessage hash”, “Domain hash” and “Message hash”: compare them in step ⑤.'
					],
					missing:
						'The JSON is the SafeTx fields only: the Safe’s address and the network are not in it.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Open the “Data” tab (of “Overview / Details / Data”).',
						'Click “Copy”: it copies the calldata. Paste it here.'
					],
					sig: [
						'Extension: click the copy button on “Overview”.',
						'Mobile: the “Message” card has “Copy”. Paste it here.'
					],
					missing:
						'A transaction’s copy is its calldata only: Elume asks for the address it is sent to and the network; the amount of the native coin sent with it is not in it, and has no field here. Rainbow Mobile has no raw calldata view for transactions.'
				}
			},
			other: {
				name: 'Another wallet',
				says: [
					'This guide covers only the wallets above, whose copy buttons were checked in their own code. If your wallet gives you no way to copy a request, Elume cannot read it before you sign.',
					'What still works: once a transaction is sent, paste its hash or its page on a block explorer here.',
					'Never paste code into your browser’s console because a site or a person tells you to: that is how many wallet drains begin.'
				],
				docs: 'For developers: capturing a request on your own machine'
			}
		},
		advanced: 'Advanced settings',
		set: {
			chain: (id: string) => `chain ${id}`,
			at: 'state at a set point',
			rpc: 'your RPC',
			trust: 'trusting source channels',
			auditors: 'trusted auditors',
			appData: 'order app data'
		},
		contractChecks: 'Contract checks',
		at: 'State at a block, or just before a transaction (optional; empty: the latest)',
		atPlaceholder: 'latest, a block number, or a transaction hash',
		/** The input names a transaction (its hash, a link): the moment above the report sets the state. */
		atByMoment:
			'Not used for a transaction entered by its hash: the moment above its report sets the state.',
		rpc: "Your RPC for the request's chain (optional)",
		verify: 'Verify sources',
		verifyBrowser: 'by compiling them in this browser',
		verifyTrust: "no: trust Sourcify's or Blockscout's verification",
		descriptors: 'ERC-7730 descriptors',
		auditors: 'Auditors you trust (addresses, optional; ERC-8176)',
		auditorsHint:
			'No auditor is trusted by default. Without one, every descriptor is shown as a preview.',
		appDataLegend: 'A CoW order’s app data (the document it carries)',
		appData: 'The app data document, if the page that asks for the signature shows it (optional)',
		appDataHint:
			"Used only if its keccak256 is the order's signed appData. Otherwise CoW's API is asked, with that hash alone, and its answer is used only if it hashes to the same.",
		inspect: 'Inspect',
		clear: 'Clear'
	},
	inspect: {
		title: 'Inspect a signature request',
		metaTitle: 'Inspect a signature request · Elume',
		badLink:
			'This link’s request could not be read: the part after #r= is damaged or cut short. Paste the request itself instead.',
		description:
			'Paste a signature request and see what it does, what it lets others do, and what remains unknown, each statement labelled with how it is known.'
	},
	privacy: {
		metaTitle: 'Where your data goes · Elume',
		title: 'Where your data goes',
		description:
			'What stays in your browser when you inspect a request, and every service the page or the server contacts, with exactly what is sent.',
		lede: 'Elume never connects to your wallet and never needs your keys. What you paste stays in this page until you press Inspect; then what it names is sent to read the chain, the contracts and the lists. Who receives what:',
		summary: (data: string) => [
			'Before Inspect, Elume’s page statistics (tj.appsdata.org): a page view for each page you open (its address without the part after #, title, referrer, language, screen size), never what you paste. Switch below.',
			'On Inspect, Elume’s relay (this site, which forwards to Alchemy): the chain reads for the addresses involved, and the whole transaction (from, to, value, call data) for the simulation; for a transaction hash, the hash.',
			'On Inspect, Sourcify and Blockscout: the addresses involved (contract sources, names, address profiles); GoPlus: at most four addresses the report names, while its switch is on.',
			`On Inspect, ${data}: the chain ID and token addresses (names, logos); the lists you keep on (GitHub, Uniswap) are fetched whole, at most once a day, with nothing of the request.`,
			'Only when you ask: the AI explanation (openrouter.ai, through Elume’s server) and sign-in (sub3.dev). The full list of hosts is at the end of this page.'
		],
		analytics:
			'The statistics (Rybbit, at `tj.appsdata.org`) load only on elume.dev, never in `/embed`, and are set to count page views only: Elume checks that setting before loading them, and does not load them otherwise. Session recording is turned off in the script tag and blocked by the page’s security policy. The script keeps a random visitor id in this browser (localStorage `rybbit-visitor-id`). Nothing is loaded when your browser sends Global Privacy Control or Do Not Track; to opt out in this browser otherwise, turn off the switch below.',
		countViews: 'Count my page views in Elume’s statistics (this browser)',
		countViewsOff: 'Off: this browser sends no page views from now on.',
		staysTitle: 'What stays in the page',
		stays: [
			'The report is worked out in this browser. What you paste is kept in this tab only (it survives a reload, not closing the tab).',
			'A report link (`/inspect#r=…`) carries the request after the `#`: browsers never send that part to a server.',
			'Elume never needs your private key or recovery phrase, and inspecting asks your wallet for nothing. Signing in (optional) signs one message.',
			'This browser keeps your time zone in a cookie (`elume.tz`, its name only, such as `Europe/Berlin`), sent with each page request so that the times the server writes are in your zone. A language you pick is kept in localStorage (`elume.lang`), only so that the site stops offering another one.'
		],
		rpcTitle: 'Reading the chain',
		rpc: 'To read the chain, the page sends the call (sender, recipient, value, call data) to an RPC node: Elume’s relay by default; if you set your own under Advanced settings it is asked first, and if it fails, Elume’s relay and then public nodes are asked.',
		ownRpc: 'Ask your own RPC node first',
		listsTitle: 'Address lists and GoPlus',
		listsLede:
			'These switches apply to every inspection in this browser and are kept in it (localStorage). A list is fetched whole, at most once a day: its host sees your IP address, and nothing about the request; a list turned off is not fetched, and the report does not check addresses against it.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Token list, by Uniswap Labs: names tokens (symbol, decimals). From tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Allow list, by Safe: the addresses of Safe’s own contracts. From GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Allow list, by Uniswap Labs: Uniswap’s contracts on each chain. From GitHub, the chain ID in the file name.'
			},
			ofac: {
				name: 'OFAC sanctions',
				what: 'Block list, by 0xB10C: sanctioned addresses, generated each night from the US Treasury’s list. From GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Block list, by ScamSniffer: reported scam addresses; the file has not changed since February 2024. From GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus address security',
			what: 'A closed service that answers without a key; its answer is shown as GoPlus’s claim. On by default.',
			sent: 'While on, each profiled address is sent to GoPlus at api.gopluslabs.io, with the chain ID: the addresses the report’s summary names and a restricted Seaport order’s zone, at most four per inspection; never the signer’s own account, and never a contract’s deployer.'
		},
		tokenList: {
			label: 'Your own token list',
			hint: 'An https URL to a list in Uniswap Token Lists format. Your browser fetches it at most once a day; its host sees your IP address, nothing about the request.',
			invalid: 'Not saved: the URL must start with https:// and name a host.',
			save: 'Save',
			remove: 'Remove'
		},
		profiles:
			'Address profiles have no switch: each profiled address goes to the chain’s Blockscout instance, and each profiled contract to Sourcify (see the table below).',
		saved: 'Saved. Applies from the next inspection.',
		hostsTitle: 'Every service the site or an inspection can contact',
		hosts:
			'The same list the server publishes at `/api/v1/config`: kept once in the code, and tested against the hosts the engine actually contacts.',
		cols: { host: 'Host', use: 'What for', sends: 'What is sent', when: 'When, and from where' },
		side: {
			browser: 'your browser',
			server: 'Elume’s server',
			both: 'your browser or Elume’s server'
		} as Record<string, string>,
		aiTitle: '“Explain in plain language”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Explain in plain language” sends the report, which includes your address and the call data, to Elume’s server, which passes it through ${provider} to the model that writes the explanation (${writer}) and the model that checks it (${verifier}).`,
		aiOff: 'This server does not offer plain-language explanations.',
		aiUnknown:
			'The server’s settings could not be fetched, so this page cannot say which models “Explain in plain language” uses.',
		aiCache:
			'Verified explanation lines are cached on the server for up to 7 days, keyed by a hash of the evidence, with no account identity.',
		csp: 'The page’s content security policy does not restrict connections to these hosts: this says what the page does, not what it is prevented from doing.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Unlimited token approval',
				blurb:
					'The USDC approve signed during the Curve front-end hijack (August 2022), simulated on the chain’s current state.'
			},
			'permit2-approve': {
				title: 'Permit2 approve to an unknown address',
				blurb: 'Permit2.approve for USDC: the largest amount, never expiring, to a test address.'
			},
			'uniswapx-order': {
				title: 'UniswapX order',
				blurb: 'A real V2 Dutch order, signed through Permit2 and filled on mainnet.'
			},
			'cow-hooks': {
				title: 'CoW order with hooks',
				blurb:
					'A real CoW Protocol order whose app data names hooks; the document is fetched by its hash.'
			},
			eip7702: {
				title: 'EIP-7702 delegation',
				blurb:
					'An account delegating its code to a 29-byte contract, simulated at the transaction’s own position.'
			},
			userop: {
				title: 'ERC-4337 user operation',
				blurb: 'A smart account sending USDC, with a signature its account does not accept.'
			},
			'safe-multisend': {
				title: 'Safe transaction',
				blurb:
					'A real Safe{Wallet} batch (MultiSend) as an owner signs it, rebuilt from its execution on mainnet.'
			},
			'personal-sign': {
				title: 'Sign-In with Ethereum',
				blurb: 'A personal_sign login message (EIP-4361 format).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Understand what you sign',
		description:
			'Elume explains Ethereum signature requests with evidence-labelled statements: what you sign, what it lets others do, and what remains unknown. It never says whether to sign.',
		title: 'Understand what you sign.'
	},
	ai: {
		auto: 'Explain automatically',
		/** Beside an automatic result until answered once: it ran by itself, and what it costs. */
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Explained automatically' : 'The AI explanation ran automatically'}${billed && n ? `; it uses ${n === 1 ? '1 point' : `${p.number(n)} points`} only when an explanation is made` : ''}`,
		askEachTime: 'Ask me each time instead',
		dismiss: 'Keep explaining automatically (hide this note)',
		no: 'No',
		/** The pre-sign-in panel: one line, one button, details on asking. */
		gate: {
			line: (n: number | null) =>
				n
					? `AI explanation needs sign-in · ${n === 1 ? '1 point' : `${p.number(n)} points`} a request`
					: 'AI explanation needs sign-in',
			go: 'Sign in and explain',
			details: 'Details',
			points: [
				'You sign a sign-in message on sub3.dev with your wallet; it costs nothing',
				'This report (your address in it) is sent to Elume and the AI models',
				'Everything else in the browser is free, no sign-in'
			],
			privacy: 'Where your data goes'
		},
		/** What the explain button costs, on the button. */
		costTag: (n: number) => (n === 1 ? '1 point' : `${p.number(n)} points`),
		/** Who receives the report, and what is in it: the one place this is said. */
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`What is sent: this report, which contains your address and the call data (never your keys). It goes to Elume’s server, which passes it ${ai?.provider ? `through ${ai.provider} ` : ''}to ${ai?.writer ? `the model that writes the explanation (${ai.writer})` : 'the model that writes the explanation'} and ${ai?.verifier ? `the model that checks it (${ai.verifier})` : 'the model that checks it'}.`,
		sendGo: 'Send and explain',
		signin: {
			what: 'Sign-in is through sub3.dev, the sign-in and payment service Elume uses: your wallet shows one sign-in message to sign (a signature you can paste here and inspect first). Signing in costs nothing.',
			window:
				'The button opens a new window on sub3.dev. After signing in you come back here and the explanation starts.',
			cost: (n: number) =>
				`A plain-language explanation of a request uses ${n === 1 ? '1 point' : `${p.number(n)} points`} (a plan gives you points); nothing is used when none is made.`,
			free: 'Inspecting in the browser is free and needs no sign-in.',
			go: 'Sign in with sub3 and explain',
			back: 'Signed in with sub3: explaining now.'
		},
		cancel: 'Cancel',
		waiting: 'Waiting for the report to finish…',
		/** A 402: a plan is active and no points are left. */
		noPoints: 'No points left. Buy a point pack, or wait for your plan’s next cycle.',
		/** A 402: no active plan (points are spent with one; packs only top it up). */
		noPlan: (frozen: number) =>
			`No active plan: points are used with a plan, so subscribe first.${frozen > 0 ? ` Your ${frozen === 1 ? '1 point becomes' : `${p.number(frozen)} points become`} usable again then.` : ''}`,
		subscribe: (price: string) => `Subscribe · ${price} a month`,
		buy: (price: string) => `Buy a point pack · ${price}`,
		yourAccount: 'Your account',
		tooMany: (seconds?: number) =>
			seconds
				? `Too many requests. Try again in ${p.number(seconds)} s.`
				: 'Too many requests. Try again in a moment.',
		notConfigured: 'Plain-language explanations are not available on this server right now.',
		noAnswer: 'No answer from Elume’s server. Check the connection.',
		retry: 'Try again',
		ownWording: 'the report’s own wording',
		recorded: 'This AI explanation was recorded with the case',
		cost: (n: number) =>
			`An explanation of a request uses ${n === 1 ? '1 point' : `${p.number(n)} points`}; none when no explanation is made. Looking at the same request again within a day shows the last result and uses no point.`,
		/** What this run took (`charged`). */
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'This request was already counted in the past 24 hours: no point used.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `Used ${c.points === 1 ? '1 point' : `${p.number(c.points)} points`}${c.kind === 'plan' ? ' of your plan' : ' from a point pack'}${typeof c.left === 'number' ? `; ${c.left === 1 ? '1 point' : `${p.number(c.left)} points`} left` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox — test money',
		hint: "Billing runs against sub3's sandbox: test USDC on Arc Testnet"
	},
	account: {
		metaTitle: 'Account · Elume',
		title: 'Account',
		lede: 'Inspecting in the browser is free and needs no account: pasting a request, the full report, the simulation, the evidence, deep links and the embed. An account is only for the plain-language explanation and the HTTP API.',
		yours: 'Your account',
		unavailableTitle: 'Not available here',
		unavailable: 'Accounts are not configured on this server. Inspecting needs none:',
		inspectLink: 'inspect a request',
		offTitle: 'Billing is off on this server',
		off: 'A local development setup: the API and explanations are open, under a fixed development identity.',
		signInTitle: 'Sign in',
		signInText:
			'sub3 is the sign-in and payment service Elume uses. Signing in there is itself a signature: your wallet shows one sign-in message, which you can paste here and inspect first. No transaction, no cost, and Elume never sees a key. The session is kept in this browser for up to seven days.',
		signIn: 'Sign in with sub3',
		freeNote:
			'Inspecting in your browser is free, without signing in; an AI explanation and inspecting through the API use points.',
		signedIn: 'Signed in',
		confirming: 'Confirming the address with the server…',
		validUntil: (when: number) => `Session valid until ${d.time(when)}.`,
		refresh: 'Refresh',
		signOut: 'Sign out',
		plan: 'Plan and points',
		activeUntil: (end: number) => `active until ${d.day(end)}`,
		ended: (end: number) => `ended ${d.day(end)}`,
		noPlan: 'No plan.',
		/** The one balance: what can be spent now. */
		balance: (n: number) => (n === 1 ? '1 point left' : `${p.number(n)} points left`),
		/** Shown only when both kinds exist: how many expire with the cycle, and when. */
		planPart: (n: number, end: number | null) =>
			`${n === 1 ? '1 of them is' : `${p.number(n)} of them are`} this cycle’s plan points${end ? `, expiring ${d.day(end)}` : ', expiring with the cycle'}.`,
		/** Pack points held without an active plan. */
		frozen: (n: number) =>
			`${n === 1 ? '1 more point becomes' : `${p.number(n)} more points become`} usable with a plan.`,
		/** The one rule: what a point buys. */
		rule: (n: number) =>
			`Inspecting in your browser uses no points. An AI explanation of a request uses ${n === 1 ? '1 point' : `${p.number(n)} points`}, and so does inspecting a request through the API. Looking at the same request again within a day gives you the last result and uses no point; working it out again uses ${n === 1 ? '1 more point' : `${p.number(n)} more points`}. Nothing is used when it fails.`,
		/** "Explain automatically" (moved here from the AI block). */
		autoExplain: (n: number) =>
			`Explain automatically with AI when a report opens (${n === 1 ? '1 point' : `${p.number(n)} points`} a request)`,
		pending: 'A payment is still confirming.',
		buyTitle: 'Plan and point packs',
		buyText: (sandbox: boolean) =>
			`Paid with USDC through sub3’s hosted checkout${sandbox ? ', on a test network with test USDC' : ''}. Elume adds the points once the payment is confirmed on chain.`,
		planEyebrow: 'Plan',
		/** What a plan gives per cycle. */
		planPoints: (n: number) => `${p.number(n)} points a cycle`,
		packEyebrow: 'Point pack',
		perMonth: 'a month',
		/** A pack's title by its points (the provider's own title on hover). */
		packTitle: (n: string) => (n === '1' ? '1 point' : `${n} points`),
		/** On a pack card without an active plan. */
		packNeedsPlan: 'Point packs top up a plan: subscribe first.',
		renew: 'Renew',
		subscribe: 'Subscribe',
		buy: 'Buy',
		freeTitle: 'Free, without an account',
		free: [
			'The full report for any request: classification, contracts and sources, arguments, ERC-7730 descriptors, chain reads, the simulation, every unknown.',
			'Deep links to a report (`/inspect#r=…`), and the embeddable report (`/embed`) for wallets and dapps.',
			'The report is worked out in your browser, reading the chain through an RPC node. See the docs for the API.'
		],
		docsLink: 'the developer docs',
		/** A failed call to Elume's server (`apiErrorText`): by its code, else its status. */
		apiError: {
			invalid_request: 'The server did not accept the request.',
			sign_in: 'Sign in again.',
			payment_required: 'This needs points.',
			not_found: 'Not available on this server.',
			too_large: 'The report is too large to send.',
			rate_limited: 'Too many requests. Try again in a moment.',
			not_configured: 'Not available on this server.',
			upstream: 'A service the server relies on did not answer. Try again in a moment.',
			network: 'No answer from the server.',
			other: (status: number) => `The server answered with an error (HTTP ${status}).`,
			saidBy: { server: 'the server’s own words', browser: 'the browser’s own words' }
		},
		notice: {
			expired: 'Your session has expired or is no longer valid. Sign in again.',
			explainExpired: 'Your session has expired. Sign in again to explain.',
			invalid: 'Session invalid, please sign in again.',
			mismatch: 'The sign-in could not be confirmed for this address. Sign in again.',
			notConfigured: 'Sign-in is not configured on this server.',
			wrongSite: 'That link does not lead to this server’s sub3 site.',
			confirmed: 'Payment confirmed.',
			confirming: 'Payment received, waiting for confirmation…',
			stillConfirming:
				'Still confirming. Refresh in a minute: the payment shows here once it is confirmed.',
			closed: 'The sub3 window was closed before it finished.',
			cancelled: 'Cancelled.',
			ignored: 'A sign-in or checkout result that this page did not ask for was ignored.',
			/** sub3 gave a reason of its own: this, then its words quoted (`sub3By`). */
			sub3: 'sub3 stopped before it finished.',
			sub3By: 'sub3’s own words',
			audience: (origin: string, audience: string) =>
				`This address (${origin}) is not where this site signs in; open it from ${audience} to sign in`
		}
	},
	embed: {
		metaTitle: 'Elume report',
		open: 'Open in Elume',
		waiting: 'Waiting for a request.',
		waitingHint:
			"Pass one in the URL fragment (`#r=…`) or with `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Explain what you sign. Show what it does.'
	},
	docs: {
		metaTitle: 'Developers · Elume',
		description:
			'Elume for agents and app developers: the HTTP API, x402 point packs, the embeddable report, deep links and the evidence model.',
		eyebrow: 'For agents and app developers',
		title: 'Developers',
		lede: 'One engine, two ways in: the free report in a browser (also as an embed and by deep link), and an HTTP API for agents and backends. Agents can read everything below in one fetch at `/llms.txt`, and the machine-readable schema at `/api/v1/openapi.json`.',
		shortcut: 'On the Inspect page, press ⌘/Ctrl + Enter to inspect.',
		server: 'This server',
		billing: 'billing',
		billingMode: { live: 'live', sandbox: 'sandbox', off: 'off', unconfigured: 'not set up' },
		/** Between a label and its value ("billing: sandbox"). */
		colon: ': ',
		/** Between two sentences ("…configuration. Paid endpoints…"). */
		sentenceGap: ' ',
		aiAvailable: 'AI explanation',
		available: 'available',
		notConfigured: 'not configured',
		prices: (n: number) => `price: ${n === 1 ? '1 point' : `${p.number(n)} points`} a request`,
		notAvailable: 'paid API not available here: ',
		onPage: 'On this page',
		toc: {
			evidence: 'The evidence model',
			deepLink: 'Deep links',
			capture: 'Capturing a request (developers)',
			embed: 'Embed the report',
			api: 'HTTP API',
			x402: 'Paying as an agent (x402)',
			errors: 'Errors'
		},
		evidenceText:
			'A report is a set of statements: facts (a label and a value) and findings (a title and a detail), filed as facts, effects, potential risks, inferences, unknowns. Every one of them carries a `basis`: how it is known. There is no safety verdict in any field; do not derive one.',
		evidencePoints: [
			'Strongest to weakest: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. A statement built on several is worth the weakest.',
			'A section still running is pending; pending, skipped or unchecked parts are undetermined, never “none”.',
			'Every report also carries a `gist`: the core’s own short list of what the request does and permits, each item restating a statement of the report, with that statement’s basis.',
			'And a `brief`: the plain reading as data, each line an id with role-tagged slots and conditions. Render every condition of a line, or do not render the line. Each id’s slots and conditions: `/api/v1/brief-table.json`.',
			'The AI explanation is a restatement: each sentence cites evidence ids (`E1`, `E2`, …, from `evidence`), carries the weakest basis among them, and is dropped if it cites nothing or gives a verdict.'
		],
		deepLinkText:
			'Link straight to a report: `/inspect#r=<base64url JSON>`, with `{ request, chain?, at?, appData? }`. The fragment itself is never sent to a server; the visitor’s browser works out the report, and to read the chain it sends the call and addresses to an RPC node (Elume’s relay by default) and to public registries. Start the path with a language’s prefix to pick it (`/zh-hans/inspect#r=…` for Simplified Chinese). “Copy link” on a report makes one.',
		deepLinkCode: 'Build a deep link',
		captureText:
			'For developers testing their own site on their own machine, with a wallet that cannot copy a request: in that page’s developer console, before clicking the site’s button, run the line below. Each request the site makes of the wallet is then logged as JSON; paste the line with eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 or personal_sign into Elume. Do this only on a site you control, and never run code someone else sends you.',
		captureCode: 'Log what a page asks the wallet',
		captureCaveats: [
			'It shows what the site sent, not what the wallet will sign: the wallet may change the nonce and gas.',
			'Nothing logged: the site uses another provider object (EIP-6963).',
			'The Network tab does not show wallet requests (they go through in-page messaging): an eth_estimateGas or eth_call there is only the site’s own estimate.'
		],
		embedText:
			'`/embed` is the report without the site around it, for an iframe in a wallet or a dapp. It works out the report in the end user’s browser (reading the chain through an RPC node, Elume’s relay by default) and is free. Pass the request by fragment (as above, `/embed#r=…`) or by message:',
		embedCode: 'Embed and talk to it',
		embedTable: {
			message: 'Message',
			direction: 'Direction',
			body: 'Body',
			toFrame: 'to the frame',
			fromFrame: 'from the frame',
			inspect: '`request` (object or exact text), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'it is listening',
			report: '`report`: the core’s result as plain JSON, when every section has finished',
			resize: '`height` in CSS pixels'
		},
		embedNote:
			'Only messages from the embedding window are read; the first one fixes its origin, and `elume:report` and `elume:resize` go only to that origin. A request passed only in the fragment is shown, but no report is posted. Add `?theme=light` or `?theme=dark` to fix the theme, `?lang=zh` for the language.',
		apiText:
			'JSON in and out, CORS open, big integers as decimal strings. The server runs the same engine as the browser, with two differences it states in `meta`: it runs on the server (`ranOn`), and it never compiles contract sources: verification is the source channel’s (`sources: "trusted-channel"`).',
		configNoteStrong: 'Depends on server configuration.',
		configNote:
			'The paid endpoints need sub3 billing to be configured (live or sandbox); otherwise they answer `503 not_configured`. With billing off (local development only) they are open. The explanation also needs a language model configured (`ai` in `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpoint',
			auth: 'Auth',
			what: 'What it does',
			public: 'public',
			bearerOrX402: 'Bearer (x402 point packs)',
			bearer: 'Bearer',
			config: 'Billing mode, sub3 site and product, whether AI is available, prices.',
			inspect:
				'A report for one request; with `explain: true`, also an explanation, at the same price.',
			explain:
				'An explanation of a report (from the browser or from inspect). Evidence is recomputed on the server.',
			account: 'Plan, points, and buy links.',
			openapi: 'The schema.'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'Optional fields: `chain` (if the request names none), `at` (`"latest"`, a block number, or a transaction hash: the state just before it), `rpc` (https only), `appData` (a CoW order’s document, exact bytes), `auditors` (ERC-8176 auditor addresses), `explain`, `locale`.',
		request: 'Request',
		deadline:
			'A deadline that cuts the run still answers 200, with `meta.complete: false` and the unfinished sections in `meta.pending`: those are undetermined, not absent.',
		explainTitle: 'Explain',
		signInTitle: 'Sign-in',
		signInText:
			'Identity is a sub3 session token (an EdDSA JWT whose audience is this origin), sent as `Authorization: Bearer`. People get one from sub3’s hosted login (the account page does this); agents with only a wallet key follow the headless sign-in in `/llms.txt`.',
		x402Cost: (n: number) =>
			`Cost: ${n === 1 ? '1 point' : `${p.number(n)} points`} a request (inspect, with or without \`explain\`; or explain). A plan’s points are used first, then point packs, which top up a plan and are usable only while one is active. Nothing is used for a run that fails or produces nothing. The same request sent again within a day returns the result stored last time (\`meta.stored\`) and uses no point; to work it out again, send \`fresh: true\`, for ${n === 1 ? '1 more point' : `${p.number(n)} more points`}.`,
		x402Steps: [
			'Call the API. Out of points, it answers `402 payment_required`: with `reason: "no_points"` and `purchase` links (sub3’s x402 resources for point packs) and a hosted `checkout`; or, without an active plan, `reason: "no_plan"` and the plan’s hosted `subscribe` page, for a person.',
			'If `pending` > 0, a payment is still confirming: wait and retry; do not pay again.',
			'Otherwise GET one `purchase[].url` with an x402 client (scheme `exact`). sub3 settles it and answers with the order.',
			'Repeat the same request (an `Idempotency-Key` keeps it to one charge). Elume reads the order from sub3 and adds its points exactly once.'
		],
		x402More: 'The exact steps, headers and retry rules are in `/llms.txt`.',
		errorsShape: '`{ "error": "<for people>", "code": "<for programs>" }`',
		errorCols: { status: 'Status', code: 'Code', meaning: 'Meaning' },
		errors: {
			invalid_request: 'The body is not a request this API reads.',
			sign_in: 'The token is missing, expired, or for another origin.',
			payment_required:
				'No points to use: none left (`no_points`), or no active plan (`no_plan`); what to buy is included.',
			too_large: 'The body is too large.',
			conflict:
				'The same request is already running for this account; try again when it has finished.',
			rate_limited:
				'Too many requests from this account or address in a short time (inspect and explain alike); wait the seconds `Retry-After` says.',
			unfaithful: 'No explanation survived the evidence check. No point used.',
			not_configured:
				'Not set up here, or sub3 / the model did not answer: unknown, never “unpaid”.'
		}
	},
	/** The error page (+error.svelte): an address with no page, or a page that failed. */
	error: {
		notFoundTitle: 'Page not found',
		notFound: 'There is no page at this address.',
		noCase: 'There is no case at this address.',
		failedTitle: 'This page could not be shown',
		failed: 'Something went wrong while showing it. Reloading may help.',
		status: (code: number) => `Error ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Inspect a request',
		cases: 'Browse the cases'
	}
};

export type Messages = typeof en;

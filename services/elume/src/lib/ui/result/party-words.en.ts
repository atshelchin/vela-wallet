/**
 * The words of step ①'s parties, the call views and step ⑤'s digests, in English (templates;
 * `party-words.ts` chooses each sentence with the same language-neutral code for every locale).
 * `listName` and `answered` stay code (a listed protocol's name comes from `identity/name.en.ts`). The English writer's file (docs/locales.md).
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_EN = {
	tag: {
		ListedProtocol: 'Elume’s table names it {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'on the {list} list',
		OnAllowList: 'named in the {list} list as {label}',
		OnTokenList: 'on the {list} token list{sym|true: as {symbol}|false:}',
		OnNoList: '{any|false:on no list|true:on none of the {n} lists checked: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'contract',
		NoCodeAtBlock: 'no code at the block',
		DelegatedAccount: 'delegated account (EIP-7702)',
		DeployedDaysBefore:
			'deployed {days} {days|one:day|other:days} {pinned|true:before this block|false:ago}',
		SourceReproduced: 'source reproduced here',
		SourceByChannel: 'source from {channel}',
		SourceNotFound: 'no source found'
	},
	cardTag: {
		ListedProtocol: 'named in Elume’s table{hasCode|true: · {code}|false:}',
		OnAllowList: 'named in the {list} list'
	},
	tagTitle: {
		OnBlockList: 'a block list published by {publisher}: a fact about the list',
		DeployedDaysBefore: 'before block {block}, where the profile was read',
		OnNoList: 'on none of the enabled lists',
		ListedProtocol:
			'Elume’s table records this address under this name on this chain, and the code check compares its code with the code on file: this says which contract it is, not what it will do with what you sign.',
		OnAllowList:
			'A protocol’s published list of its own contracts: it says which contract this is, not what it will do with what you sign.'
	},
	code: {
		Matches: 'code as on file',
		Differs: 'code differs',
		NotRead: 'code not read',
		NoHashOnFile: 'no hash on file'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (answered when recorded{dated|true:, {day}|false:})',
	flagAnswered: ' (answered {dated|true:on {day}|false:today})',
	atBlock: 'read at block {block}',
	claimBy:
		'{by|GoPlus:per GoPlus ({hasHost|true:{host}, |false:}a closed service)|other:per Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} bytes',
	days: '{d} {d|one:day|other:days} {pinned|true:before this block|false:ago}',
	daysTitle: 'before block {block}',
	block: 'block {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:{n} or more transactions|false:{n|one:{n} transaction|other:{n} transactions}}',
	list: {
		BlockList: 'on the {list} list (published by {publisher})',
		AllowList: 'named in the {list} list{hasLabel|true: as {label}|false:}',
		TokenList: 'on the {list} token list{hasLabel|true: as {label}|false:}'
	},
	notLoaded: 'could not read {titles}',
	goplusCreated: 'created {n} malicious {n|one:contract|other:contracts}',
	from: {
		kind: {
			Descriptor: 'an ERC-7730 descriptor',
			TokenList: 'a token list, with the ERC-20 template',
			SelectorTemplate: 'the ERC-20 template, by the selector',
			AbiReproduced: 'source reproduced here{named|true: ({channel})|false:}',
			Reproduced: 'source reproduced here{named|true: ({channel})|false:}',
			AbiByChannel:
				'the ABI {named|true:{channel}|false:a source channel} serves, not compiled here',
			ChannelWord:
				'the ABI {named|true:{channel}|false:a source channel} serves, not compiled here',
			ListedCode: 'the ABI of a contract Elume lists',
			SignatureDatabase:
				'a public signature database matching the selector: no parameter names, and another function can share it'
		},
		none: 'nothing names it',
		via: '; via the implementation {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'when recorded'
				: recorded
					? `when recorded (${d})`
					: d === 'today'
						? 'today'
						: `on ${d}`;
		return `answered ${when}, not at block ${readable(a.after, intl).full}`;
	},
	unlisted: '{n} more {n|one:token|other:tokens} on no list',
	likeListed:
		'{kind|Same:same symbol as {symbol} on the {list} list, another address|CaseDiffers:symbol differs from {symbol} on the {list} list only in case, another address|HiddenCharacters:symbol is {symbol} on the {list} list once invisible characters are removed, another address|LookAlike:symbol looks like {symbol} on the {list} list, another address|other:symbol like {symbol} on the {list} list, another address}',
	disagree: '{list} gives {field} {listed}; Elume’s table has {elume}',
	gapReasons: {
		NotAnsweredYet: 'not answered yet',
		NoAnswer: 'the provider did not answer',
		ErrorStatus: 'an error status came back',
		RpcNull: 'the RPC returned nothing',
		NoRecord: 'the provider has no record of it',
		ChainNotCovered: 'this chain is outside the provider’s coverage',
		SwitchedOff: 'switched off in the settings',
		SkippedForBudget: 'skipped to keep the number of requests down',
		NotRead: 'not read',
		IdentifiedByCodeHash: 'not asked (identified by its code hash)',
		SignersOwnAccount: 'not asked (this is the signer’s own account)'
	},
	gapReason: ': {reason}',
	proxyNames: 'named by its implementation: {impl} · the proxy calls itself {proxy}',
	claimant: {
		Erc7730Descriptor: 'ERC-7730 descriptor',
		Attestation: 'Attestation (ERC-8176)',
		SourceChannel: 'Source channel',
		TheToken: 'The token itself',
		ExplorerProfile: 'Explorer profile',
		ElumeList: 'Elume’s lists',
		ChainDirectory: 'Chain directory',
		CowApi: 'CoW’s API',
		ListPublisher: 'List publisher',
		GoPlus: 'GoPlus',
		ElumeInference: 'Elume’s inference',
		Other: 'Other sources'
	},
	profile: 'Address profile',
	deployerOf: 'The deployer’s profile',
	label: {
		kind: 'Kind',
		age: 'Deployed',
		deployer: 'Deployer',
		activity: 'Activity',
		balance: 'Balance',
		holdings: 'Holdings',
		name: 'Explorer name',
		mark: 'Explorer mark',
		goplus: 'GoPlus',
		lists: 'Lists',
		differences: 'The two sources define it differently'
	},
	word: {
		contract: 'contract',
		noCode: 'no code (an account)',
		noCodeAtBlock: 'no code at that block',
		deployerSender: 'deployer (the creation transaction’s sender)',
		creatorInTx: 'creator (the address that ran the creation in it)',
		deployerPerSourcify: 'Sourcify: deployer (the creation transaction’s sender)',
		creatorPerBlockscout: 'Blockscout: creator (the address that ran the creation)',
		delegatedTo: 'delegated to',
		goplusOff: 'turned off in the settings',
		goplusPending: 'asking…',
		goplusNoFlag: 'none of its flags in its answer (it flags only what it has a record of)',
		goplusNoData: 'no data on this chain',
		onNoList: 'on none of the enabled lists',
		notOnLoaded: 'on none of the lists read',
		noListEnabled: 'no list enabled',
		listsLoading: 'loading the lists…',
		moreTokens: 'and more',
		atLeast: 'or more'
	},
	noProfile: 'No address profile',
	gap: 'not determined',
	firstSeen: 'first transaction',
	why: 'why',
	copy: 'Copy',
	goplusSays: 'GoPlus says: ',
	goplusFlag: {
		Cybercrime: 'involved in cybercrime',
		MoneyLaundering: 'involved in money laundering',
		FinancialCrime: 'involved in financial crime',
		DarkwebTransactions: 'has dark-web transactions',
		PhishingActivities: 'involved in phishing',
		StealingAttack: 'involved in stealing attacks',
		BlackmailActivities: 'involved in blackmail',
		Sanctioned: 'sanctioned',
		Mixer: 'a mixer',
		FakeKyc: 'involved in fake KYC',
		FakeToken: 'involved in fake tokens',
		FakeStandardInterface: 'fakes a standard interface',
		HoneypotRelatedAddress: 'related to honeypots (tokens that can be bought but not sold)',
		MaliciousMiningActivities: 'involved in malicious mining',
		GasAbuse: 'abuses gas',
		Reinit: 'involved in re-initialisation (reinit)',
		BlacklistDoubt: 'suspected of malicious behaviour'
	},
	views: {
		label: 'Three readings of the same calldata',
		key: { descriptor: 'Descriptor', abi: 'ABI', raw: 'Raw' },
		absent: {
			descriptor: 'no descriptor',
			abi: 'no ABI to decode with',
			raw: 'no calldata'
		},
		noDescriptor: {
			NoneRegistered: 'no descriptor is registered for it',
			NoCodeAtAddress: 'no code at this address on this chain: no descriptor applies'
		},
		provenance: 'Names from: ',
		registry: 'ERC-7730 registry',
		official: 'the official registry',
		attested: 'attested',
		unattested: 'not attested',
		template: 'by a selector template',
		listed: "by {by}'s token list and the ERC-20 template",
		selector: 'Selector',
		length: 'Length',
		hex: 'Data',
		digest: 'Calldata digest',
		showAll: 'Show all {n} bytes'
	},
	compare: {
		title: 'Digests',
		term: {
			calldata: 'Calldata Digest (ERC-8213)',
			eip712: 'EIP-712 Digest',
			domain: 'Domain Hash',
			message: 'Message Hash',
			erc191: 'Signing digest (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'EIP-7702 authorization hash'
		},
		hint: {
			calldata:
				'A wallet or hardware wallet that supports ERC-8213 shows this digest of the calldata when blind signing; it must match exactly',
			eip712: 'The hash actually signed; a wallet that shows a single hash should show this one',
			domain: 'Hardware wallets blind-signing typed data show it as “Domain hash”; it must match',
			message: 'Hardware wallets blind-signing typed data show it as “Message hash”; it must match',
			erc191:
				'The hash actually signed, with the EIP-191 prefix; a wallet that shows a hash should show this one',
			userOpHash:
				'The hash the EntryPoint computes for this user operation; a wallet or bundler that shows the userOpHash should show this one',
			authorization:
				'The hash actually signed for this authorization; a wallet or hardware wallet that shows an authorization hash should show this one'
		},
		call: 'call {n}',
		notComputed: 'not computed',
		bytes: '{n} bytes'
	},
	claimMark: 'own claim',
	claimTitle: 'the token’s own symbol (its symbol()), not a list’s',
	listsLink: 'Lists and sources'
} satisfies PartyText;

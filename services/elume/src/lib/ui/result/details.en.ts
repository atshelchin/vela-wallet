/**
 * A statement's detail in English (templates: `details.ts` chooses each sentence with the same
 * language-neutral code for every locale and fills it). `fixed` is the core's own English for
 * each title, the text every locale's fixed detail is matched against. The English writer's file
 * (docs/locales.md).
 */
import type { DetailsText } from './details.ts';

export const DETAILS_EN = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Code',
		Nonce: 'Nonce',
		Balance: 'Native balance',
		Name: 'Name',
		Creation: 'Created',
		Age: 'Age',
		Deployer: 'Deployer',
		Transactions: 'Transactions',
		FirstTransaction: 'First transaction',
		Tokens: 'Token holdings',
		ExplorerMark: 'Explorer mark',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{n|one:{n} raw unit|other:{n} raw units} of the token {token}',
	channelToday: ' (as the channel has it today)',
	profile: {
		delegated: 'runs {delegate}’s code (EIP-7702 delegation)',
		contract: 'a contract ({bytes} bytes of code)',
		account: 'no code at this block: an account',
		nonceContract: '{n} (for a contract: the contracts it created, plus one)',
		nonceAccount: '{n|one:{n} transaction sent|other:{n} transactions sent}',
		creationTx: 'in transaction {hash}',
		creationBlock: 'block {block}',
		creationCalled: 'a transaction to {address}',
		age: 'created {days|one:{days} day|other:{days} days} ({blocks|one:{blocks} block|other:{blocks} blocks}) before block {block}',
		deployer: '{address} sent the creation transaction',
		transactionsAtLeast: '{n} or more (Blockscout’s first page)',
		noFirstTransaction: 'none listed',
		firstTransaction: '{hash}{inBlock|true: in block {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'no ERC-20 tokens',
		moreTokens: ', and more',
		goplusSource: ' (its data_source: {sources})',
		goplusNoFlag:
			'GoPlus’s answer sets none of its flag fields for this address; GoPlus flags only addresses it has a record of',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus answers {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} not known: {why}',
		deployerOf: 'the deployer {address}: '
	},
	refusal: {
		UsageLimit: 'usage limit reached',
		MethodNotOffered: 'does not offer the method',
		StatePruned: 'state pruned',
		AnswerTooLarge: 'answer too large',
		Timeout: 'timed out',
		Other: 'refused'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} answered{coded|true: (error code {code})|false:} (verbatim): “{message}”',
	SignInUriHost:
		'The message names {domain} as the site, and its URI {uri} is on {host}: the session it signs into is {host}’s, not {domain}’s.',
	SignInResourceHosts: 'Besides its domain {domain}, the message grants resources on {hosts}.',
	SignInNoExpiry:
		'The message states no Expiration Time, so the session it starts has no stated end.',
	SignInLongExpiryFromBlock:
		'The message states no Issued At; counted from the block read, {block}{dated|true: ({time})|false:}, it expires at {expires}: the session it signs into can stay valid for a year or more.',
	SignInLongExpiry:
		'Issued at {issued}, it expires at {expires}: the session it signs into can stay valid for a year or more.',
	TypedDataOtherChain:
		'The request states chain {request} beside the typed data; its domain names chain {domain}. The signature is checked on chain {domain}, whatever chain the wallet is on.',
	PastDeadline:
		'{forToken|true:For the token {token}, the|false:The} time {deadline} is before block {block}’s ({blockTime}).',
	DelegatecallTargets:
		'The batch DELEGATECALLs {targets}: that code runs as the Safe itself, with control of its storage and assets.',
	InitCode: 'The contract creation’s init code, {bytes} bytes.',
	NoDatabaseNameFits:
		'The signature database has {n} {n|one:name|other:names} for {selector}, but none whose arguments fit the calldata’s length: the function is not identified.',
	ZoneWithoutCode: 'The order’s zone {zone} has no code at block {block}.',
	ZoneSeaport11:
		'{head} By Seaport 1.1’s published code, a restricted order’s zone must approve any fulfiller other than the offerer and the zone itself; an account with no code approves none, so only the offerer or whoever holds the zone’s key can fulfil it (until code is deployed there).',
	ZoneSeaport:
		'{head} By Seaport {version}’s published code, a restricted order’s zone must approve every fulfilment it does not send itself, the offerer’s included; an account with no code approves none, so only whoever holds the zone’s key, sending as the zone, can fulfil it (until code is deployed there).',
	AllowanceAtBlock:
		'At block {block}, {spender}’s allowance of the token {token} is {amount} raw units{expires|true:, expiring {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: 'The channel answered today; Elume read the block asked for.',
		BothNow: 'Both are readings of now.',
		Unknown: ''
	},
	proxyNone: 'none',
	ProxyReadingsDisagree:
		'{channel} gives its proxy kind as {kind}, with implementation {implementations}; Elume read {own}{atBlock|true: (block {block})|false:}. {when}',
	earlierWhat:
		' ({accounts|one:{accounts} account|other:{accounts} accounts}, {slots|one:{slots} storage slot|other:{slots} storage slots})',
	EarlierApplied: 'The {n} transactions before it in block {block} are applied{what}.',
	EarlierNotApplied:
		'The {n} transactions before it in block {block} are not applied.{why|refused: {refused}|node: The nodes answered (verbatim): “{node}”|other:}',
	AuthorizationAllChains:
		'This authorization’s chainId is 0: it is valid on every chain, and on any of them delegates the account to {delegate}’s code.',
	nonceAt: ' (block {block})',
	nonceOnChain:
		' This is on chain {chain}; the authorization is valid on every chain, and on another chain it may stand otherwise.',
	nonceStanding: {
		AlreadyUsed:
			'Its nonce is {signed}; the account’s nonce{atBlock|true:{at}|false:} is {current}: already used, it will not take effect.',
		UsableNow:
			'Its nonce is {signed}, the account’s nonce{atBlock|true:{at}|false:}: it can take effect now when someone else sends it.',
		UsableInOwnTransaction:
			'Its nonce is {signed}, one above the account’s nonce{at} {current}: it can take effect in a transaction the account sends itself.',
		LaterNonce:
			'Its nonce is {signed}, later than the account’s nonce{at} {current}: it can take effect only once the nonces before it are used.',
		NotDetermined:
			'Its nonce is {signed}; the account’s nonce is not determined (its signer is not known, or its nonce was not read), so whether it can take effect is not known.'
	},
	DelegationAssumed:
		'The request is read as if the account ran {delegate}’s code (assumed, not read).',
	OtherEvents:
		'{n} {n|one:log is|other:logs are} no standard token event; what {n|one:it|other:they} may report is not shown.',
	RegistryUnread:
		'The ERC-7730 registry could not be read ({reason}): nothing here is rendered as a descriptor describes it.',
	envOwnHeader: 'the block’s time, coinbase and randomness are its own header’s',
	envShifted:
		'the block’s time (+{seconds} s), coinbase and randomness are taken from the block the state was read at',
	envEthereums: ' (Ethereum’s; chain {chain}’s own may differ)',
	RunEnvironment:
		'No gas fee is charged (GASPRICE and BASEFEE read 0), so the real request also pays for gas; the sender’s account nonce is not checked; {header}. Rules: {rules}{other}.',
	ordersNamed: '; nor for the {n} {n|one:address|other:addresses} its delegate’s code names',
	OrdersRefused:
		'Refused: asked by an address that is not the account to send it 1 wei, through {tried}, the account does not{named} (probed; other functions and callers are not tried).',
	Precompile:
		'{address} is a precompile ({name}): built-in code runs there, nothing can be deployed there, and value sent to it cannot be recovered.',
	NoCodeAt: '{role^} {address} has no code at block {block}.',
	signerIsSender: ', the sender',
	signerNotSender: ', not the sender: it delegates that account, not the sender’s',
	signerForm: {
		YParity: '',
		LegacyV: ' (given with the legacy v = {v}, read as parity v − 27)',
		HighS:
			' (its s is in the upper half: refused as written, valid once s is flipped to its low form)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'Authorization {index} is signed with a high s. The protocol refuses it as written (EIP-2), but anyone holding it can flip s to its low form, and that is {signer}’s valid authorization: the delegation can still follow.{given|true: In this transaction it is given as written, so this one is skipped.|false:}',
	SafeSignsMessage:
		'Executed, this makes the Safe {safe} mark a {bytes}-byte message (SafeMessage hash {hash}) as signed: from then on its ERC-1271 check accepts that message as the Safe’s signature, with no owner signing again.{mayBeHash|true: The message is 32 bytes: it may be the hash of anything, so what the Safe accepts cannot be read from it.|false:}',
	TrailingBytes:
		'{bytes} bytes of the calldata come after every argument shown: the code at the address can read them, and nothing here shows what they hold.',
	DutchAuctionAt:
		'{now} at the time of block {block}{dated|true: ({time})|false:}; it moves from {startAmount} at {start} to {endAmount} at {end}{zero|true:, where it is zero|false:}.',
	DutchAuction:
		'Consideration item {item} falls from {startAmount} to {endAmount} between {start} and {end}{zero|true:: filled near its end, it pays (almost) nothing|false:}.',
	proceedsNone: '{@who|signer:you are|observer:the sender is} paid none of it',
	proceedsSome: '{@who|signer:you get|observer:the sender gets} at least {amount}',
	proceedsEach:
		'at least {other} goes to {recipient}, {share} of what the order pays in that token ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1% or less, the rest paid to {@who|signer:you|observer:the sender}, so a fee, not a share of the proceeds.',
	SignerDelegated: '{account} runs {delegate}’s code{atBlock|true: at block {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' on chain {chain}',
	ReadAtFirst:
		'Block {block}{h}{chain}, the parent of transaction {tx}’s block: the state the simulation starts from (the transaction is its block’s first).',
	ReadAtApplied:
		'Just before transaction {tx} (index {position} of block {next}){chain}: the state after block {block}, with the block’s earlier transactions applied.',
	ReadAtNotApplied:
		'The state after block {block}{h}{chain}, not just before transaction {tx} (index {position} of block {next}): the{indexed|true: {index}|false:} transactions before it in that block are not applied.',
	ReadAt: 'block {block}{h}{chain}{latest|true:, the latest when the inspection started|false:}',
	channel: {
		SaysVerified: 'says verified{said|true: ({text})|false:}',
		NotVerified: 'not verified',
		NoAnswer: 'no usable answer{said|true: ({text})|false:}',
		NotForThisChain: 'does not cover this chain',
		NotAsked: 'not asked'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} on {channel}, {language}, compiler {compiler}{today}',
	calledWhose: { implementation: 'the implementation’s', contract: 'the contract’s' },
	channelUnnamed: 'the channel',
	CalledReproduced: '{signature} (hashed here from {whose} reproduced ABI)',
	CalledFunction:
		'{signature}, from {whose} ABI. The signature does hash to {selector}, but the ABI it comes from is {channel}’s claim, not reproduced here.',
	DecodedReproduced:
		'decoded here with the ABI of the sources that reproduce the code on chain (names from those sources)',
	Decoded:
		'Decoded here with the ABI {channel} serves, which was not reproduced here: the parameter types and names are its claim.',
	fixed: {
		'No verified sources':
			'No channel that answered has sources for this code, so what it does cannot be read.',
		'What a simulation cannot promise':
			'The chain can change before the request is included (balances, prices, allowances, other transactions first), so the outcome can differ even where every number above is exact for the state it was run on.',
		"Events are the tokens' own account":
			'Token events are what the token contracts chose to emit, and balanceOf, symbol() and decimals() are their own code too: a contract can emit or answer anything. Native-coin changes come from the simulated state itself.',
		'Upgradeable proxy':
			'The code that runs is stored in the proxy, so whoever controls it can switch it to other code at any time. What follows describes it as it is now.',
		'Delegates the account (EIP-7702)':
			'The transaction carries EIP-7702 authorizations: each one the protocol applies sets its signer’s account code to the listed contract, which then controls everything that account holds. Whether each applies is stated with it.',
		'What the signed authorization does':
			"Signed, this tuple is a permission anyone holding it can include in an EIP-7702 transaction (type 4), sent by any account: the protocol then sets the signer's account code to the delegate's, and that code controls everything the account holds, until another authorization replaces it.",
		'Transaction type: not stated': 'No type and no type-specific fields: the wallet decides.',
		'Names shown for addresses':
			"Token names and symbols come from the tokens' own contracts, and ENS names from reverse records checked forward: a contract can call itself anything. The address is shown next to each name.",
		'What the items are worth':
			'Prices are not known here: compare what the order gives with what comes back to the offerer.',
		'Who the spender is':
			"Whether the spender is a known contract, or someone's account, is not checked here.",
		'What accepts this signature':
			'A message signature is checked by whatever code or service it is handed to; the request does not say which, so what it is accepted as is not determined.',
		'Where this signature is used':
			'Nothing in a message signature binds it to a site, contract or chain unless its text does; where it will be used is not determined from the request.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'The first line has the sign-in format. The domain it names has not been checked against the site asking for the signature, and the rest of the message has not been parsed.'
	}
} satisfies DetailsText;

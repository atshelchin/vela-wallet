/**
 * The brief's English: every sentence, caption and condition of Simple mode as a template
 * (src/lib/locale/text/template.ts), chosen and filled by `variants.ts`. A perspective selector
 * (`{@who|signer:…|observer:…}`) says a line to the one about to sign, or of a transaction
 * already sent. The English writer's file alone (docs/locales.md).
 */
export const BRIEF_EN = {
	w: {
		noone: 'an address this line does not name (see step ①)',
		tokens: 'tokens',
		you: '{@who|signer:you|observer:the sender}',
		yourAccount: '{@who|signer:your account|observer:the sender’s account}',
		balanceAt:
			'{@who|signer:{all|true:all of |false:}{owned|true:{owner}’s|false:your} tokens at {at}|observer:{all|true:all of |false:}{owned|true:{owner}’s|false:the sender’s} tokens at {at}}',
		assets: 'assets',
		thisAccount: '{safe|true:the Safe|false:that account}',
		nativeNote: 'native coin: this chain’s own (no network set)',
		prose: '{text}',
		sep: ' · ',
		contains: 'What it contains (none of it happens):',
		notHappening: 'what the request tries to do; in this simulation it does not happen',
		customError: 'custom error {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{units} {wei|true:wei|false:base units} {less|true:less|false:more}',
		callIndex: 'call {n}',
		verbatim: '{text} (Elume’s own wording)',
		owned: '{owner}’s {asset}',
		yours: '{@who|signer:your {asset}|observer:the sender’s {asset}}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} raw units{hasAsset|true: of {asset}|false:}',
		unlimited: 'unlimited',
		safe: 'the Safe {address}',
		tokenPending: 'a token (reading its name)',
		tokenAt: 'the token at {address}',
		tokensAt: 'the token at {address}',
		describedBy:
			'per the ERC-7730 descriptor published by {hasOwner|true:{owner}|false:a publisher it does not name}{via|true: for the implementation this proxy runs|false:} · {attested|true:attested|false:not attested}',
		field: '{label}: {value}',
		unresolved: 'units not determined (raw {raw})',
		undisplayed: 'arguments the descriptor does not show: {names}',
		notEffective: 'does not take effect now',
		controlAny: 'control settings',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL to {target}{named|true:, {name}|false:}|named:call {name} on {target}|selector:call {target}, read by selector as {name}|other:call {target}}',
		payment: '{amount} to {to}',
		payments: '{list}{hasMore|true:; +{more} more|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|one:, +{more} more group|other:, +{more} more groups}',
		proceed: '{amount} to {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'the items above',
		aSource: 'a source',
		explorerName: '{name} (an explorer’s name for it)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} and {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:You allow {whom} to spend an unlimited amount in effect: up to {amount} {owned|true:from {owner}|false:of yours}.|observer:This transaction allows {whom} to spend an unlimited amount in effect: up to {amount} {owned|true:from {owner}|false:of the sender’s}.}',
		upToCapped:
			'{@who|signer:You allow {whom} to spend up to {amount} {owned|true:from {owner}|false:of yours}.|observer:This transaction allows {whom} to spend up to {amount} {owned|true:from {owner}|false:of the sender’s}.}',
		unlimitedAll:
			'{@who|signer:You allow {whom} to spend {unnamed|true:{balance}|false:all {asset}}.|observer:This transaction allows {whom} to spend {unnamed|true:{balance}|false:all {asset}}.}',
		upToAll:
			'{@who|signer:You allow {whom} to spend {unnamed|true:{balance}|false:{hasAmount|true:all |false:}{asset}}.|observer:This transaction allows {whom} to spend {unnamed|true:{balance}|false:{hasAmount|true:all |false:}{asset}}.}',
		allNote: 'amount {amount}',
		all: '{@who|signer:You allow {whom} to move {unnamed|true:{balance}|false:all {asset}}.|observer:This transaction allows {whom} to move {unnamed|true:{balance}|false:all {asset}}.}',
		onceAny:
			'{@who|signer:You let {whom} take any amount of {asset}, once.|observer:This transaction lets {whom} take any amount of {asset}, once.}',
		onceUpTo:
			'{@who|signer:You let {whom} take up to {amount} {owned|true:from {owner}|false:of yours}, once.|observer:This transaction lets {whom} take up to {amount} {owned|true:from {owner}|false:of the sender’s}, once.}',
		once: '{@who|signer:You let {whom} take {asset}, once.|observer:This transaction lets {whom} take {asset}, once.}',
		revokeNote: 'allowance set to {amount}',
		revoke:
			'{@who|signer:You revoke {whom}’s access to {asset}.|observer:This transaction revokes {whom}’s access to {asset}.}'
	},
	run: {
		unread: 'balance of {token} not read',
		balances: 'balances: {list}',
		changesInAll: '{n|one:{n} change|other:{n} changes} in all',
		changesIn: 'the changes are in {owner}',
		controlAny: 'it changes which code an account runs, or who administers it',
		grants: '{n|one:{n} grant|other:{n} grants}',
		grant:
			'Grant in effect: {unlimited|true:{unnamed|true:an unlimited amount of {symbol}|false:unlimited {hasSymbol|true:{symbol}|false:tokens}}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:an allowance}}}{hasSpender|true: to {spender}|false:}',
		readBack: 'allowance read back: {amount}',
		revocations: '{n|one:{n} revocation|other:{n} revocations} in all',
		revoked:
			'Allowance revoked: {hasSpender|true:{spender}|false:the spender} can no longer spend {hasSymbol|true:{symbol}|false:the token}',
		nonce:
			'authorization nonce {n}: {used|yes:already used (this signature cannot be used)|no:not used yet|other:not determined whether used}'
	},
	order: {
		toYou: '{@who|signer:{n} to you|observer:{n} to the sender}',
		toOthers: '{n} to other addresses',
		pays: 'whoever fills it pays {n|one:{n} item|other:{n} items}{hasSplit|true:: {split}|false:}',
		paysSplit: 'whoever fills it pays: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} sends|false:You send} {what} to {to}.|observer:{owned|true:{owner^} sends|false:This transaction sends} {what} to {to}.}',
		ReceiveAsset:
			'{@who|signer:You receive {what}{hasFrom|true: from {from}|false:}.|observer:This transaction receives {what}{hasFrom|true: from {from}|false:}.}',
		SwapOther: 'another token',
		SwapVia: 'through {via}',
		Swap: '{@who|signer:You swap {give} for {get}.|observer:This transaction swaps {give} for {get}.}',
		Order:
			'{@who|signer:You place an order: sell {give}{hasGet|true:, get {get}|false:}.|observer:This transaction places an order: sell {give}{hasGet|true:, get {get}|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} item|other:{items} items} from {kinds|one:{kinds} collection|other:{kinds} collections}',
		OrderManyItems: '{items|one:{items} item|other:{items} items}',
		OrderManyAmong: 'among them {asset}',
		OrderMany:
			'{@who|signer:You place an order: sell {what} at once{hasGet|true:, getting back {get} in all|false:}.|observer:This transaction places an order: sell {what} at once{hasGet|true:, getting back {get} in all|false:}.}',
		HandControl:
			'{@who|signer:You hand control of {hasWhose|true:{whose}|false:the account} to {to}.|observer:This transaction hands control of {hasWhose|true:{whose}|false:the account} to {to}.}',
		NameDelegate:
			'{@who|signer:You let {controller} act for {hasWhose|true:{whose}|false:you} in {hasScope|true:{scope}|false:a contract}{hasAmount|true:, up to {amount}|false:}.|observer:This transaction lets {controller} act for {hasWhose|true:{whose}|false:the sender} in {hasScope|true:{scope}|false:a contract}{hasAmount|true:, up to {amount}|false:}.}',
		DelegateAccountThis: 'this account',
		DelegateAccount:
			'{@who|signer:You hand control of {whose} to the code at {delegate}{hasN|true: (in {n|one:{n} authorization|other:{n} authorizations})|false:}{hasBefore|true: instead of {before}’s, which it runs now|false:}.|observer:This transaction hands control of {whose} to the code at {delegate}{hasN|true: (in {n|one:{n} authorization|other:{n} authorizations})|false:}{hasBefore|true: instead of {before}’s, which it runs now|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:You sign a transfer authorization{hasGive|true: for {give}|false:}{hasOwner|true: from {owner}|false:} to {to}, usable once{ends|true:, valid only before {until}|false:, never expiring}{hasBy|true:, only by {by}|false:} (EIP-3009).|observer:The signer signs a transfer authorization{hasGive|true: for {give}|false:}{hasOwner|true: from {owner}|false:} to {to}, usable once{ends|true:, valid only before {until}|false:, never expiring}{hasBy|true:, only by {by}|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:You sign the cancellation of an unused transfer authorization (EIP-3009): once cancelled, it cannot be used.|observer:The signer signs the cancellation of an unused transfer authorization (EIP-3009): once cancelled, it cannot be used.}',
		SignForContract:
			'This is a signature for {hasVerifier|true:{verifier}|false:a contract}{hasType|true: (its type: {type})|false:}; what that contract does with the signature once it has it is not read here.',
		ApproveSafeMessage:
			'{named|true:The Safe {safe}|false:The Safe} will treat this {hasType|true:{type} |false:}message as signed{hasThreshold|true: (threshold {threshold}{hasOwners|true: of {owners|one:{owners} owner|other:{owners} owners}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:You sign a {hasType|true:{type} |false:}message{hasVerifier|true: for {verifier}|false:}; what accepts it, and what it does then, Elume cannot tell.|observer:The signer signs a {hasType|true:{type} |false:}message{hasVerifier|true: for {verifier}|false:}; what accepts it, and what it does then, Elume cannot tell.}',
		PrimaryTypeNote: 'primary type {type}',
		DescribedMessage:
			'The descriptor reads this signature as “{title}”{hasVerifier|true:, for {verifier}|false:}.',
		ValueWord: 'value',
		ValueToPrecompile:
			'{@who|signer:You send {what} to the precompile {precompile}: built-in code runs there, nothing can be deployed there, and what is sent to it cannot be recovered.|observer:This transaction sends {what} to the precompile {precompile}: built-in code runs there, nothing can be deployed there, and what is sent to it cannot be recovered.}',
		Precompile:
			'The counterparty is the precompile {precompile}: built-in code runs there, nothing can be deployed there, and value sent to it cannot be recovered.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:You let {hasWhose|true:{whose}|false:your account} run the code at {code} as itself{hasGive|true:, with {give}|false:}.|observer:This transaction lets {hasWhose|true:{whose}|false:the sender’s account} run the code at {code} as itself{hasGive|true:, with {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:You have {whose} call|false:You call} {to}{hasGive|true:, with {give}|false:}.|observer:{hasWhose|true:This transaction has {whose} call|false:This transaction calls} {to}{hasGive|true:, with {give}|false:}.}',
		CallUnknown:
			'{@who|signer:You call {to}; Elume could not tell what it does.|observer:This transaction calls {to}; Elume could not tell what it does.}',
		CallFunction:
			'{@who|signer:{hasFn|true:You call {fn} on {to}.|false:You call {to}.}|observer:{hasFn|true:This transaction calls {fn} on {to}.|false:This transaction calls {to}.}}',
		Deploy:
			'{@who|signer:You deploy a new contract{hasTarget|true:: {target}|false:}.|observer:This transaction deploys a new contract{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'a site',
		SignIn:
			'{@who|signer:{hasHost|true:You sign in to {site}, but the message’s URI is on {host}: the session is {host}’s.|false:You sign in to {site}.}|observer:{hasHost|true:The signer signs in to {site}, but the message’s URI is on {host}: the session is {host}’s.|false:The signer signs in to {site}.}}',
		SignMessageNote: 'who accepts this signature, and what they do with it, Elume cannot tell',
		SignMessage:
			'{@who|signer:You sign a message{hasVerifier|true: for {verifier}|false:}.|observer:The signer signs a message{hasVerifier|true: for {verifier}|false:}.}',
		SignRawHashNote:
			'it may be the hash of a transaction or a Safe transaction: signing it may approve that transaction',
		SignRawHash:
			'{@who|signer:You sign 32 bytes of raw data.|observer:The signer signs 32 bytes of raw data.}',
		Hook: 'When it is filled, a call to {target} also runs.',
		NothingMoves:
			'{@who|signer:Nothing leaves {hasAccount|true:{account}|false:your wallet}.|observer:Nothing leaves {hasAccount|true:{account}|false:the sender’s wallet}.}',
		RevertsCall: 'call {n} fails',
		Reverts:
			'Simulated on the current chain state, this transaction fails{short|true:: {why}|false:}.',
		Refused: 'On the current chain state, the EntryPoint refuses this operation.',
		SkippedAuthorization:
			'The network skips this authorization{hasBy|true: signed by {by}|false:}: it does not take effect{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'expired {time}',
		Expired: 'This signature has expired and cannot be used.',
		DomainMismatch:
			'This token will not accept this signature: its domain separator is not the one signed.',
		NonceUsed:
			'This signature’s nonce has already been used: on the current chain state, the signature cannot be used.',
		NotYetEffective: 'This signature does not take effect yet{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'allowance {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^} {hasRole|true:{role}|false:does not move your assets on its own}.|observer:{spender^} {hasRole|true:{role}|false:does not move the sender’s assets on its own}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^} can take {balance} at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^} can take all {owned|true:{owner}’s|false:your} {symbol} at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.|observer:{spender^} can take all {owned|true:{owner}’s|false:the sender’s} {symbol} at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.}',
		CanTakeUpToUntil:
			'{@who|signer:{spender^} can take up to {what} from {owned|true:{owner}|false:you} while the allowance lasts.|observer:{spender^} can take up to {what} from {owned|true:{owner}|false:the sender} while the allowance lasts.}',
		RevokedCannotMoveAt: 'Once revoked, {whom} can no longer move {balance}.',
		RevokedCannotMove:
			'{@who|signer:Once revoked, {whom} can no longer move {owned|true:{owner}’s|false:your} {symbol}.|observer:Once revoked, {whom} can no longer move {owned|true:{owner}’s|false:the sender’s} {symbol}.}',
		CounterpartyUnnamed: 'Elume does not know {subject}: it has no name for it.',
		NoCodeNowMany:
			'{n} addresses have no contract code at this block; code can still be deployed there later, and Elume cannot know what it will be.',
		NoCodeNow:
			'{subject^} has no contract code at this block; code can still be deployed there later, and Elume cannot know what it will be.',
		FirstSeenAt: 'first seen {time}',
		BlockReadAt: 'this block: {time}',
		NewUnlistedSeen:
			'The counterparty, {subject}, is on no list; first seen {blocks|one:{blocks} block|other:{blocks} blocks}{hasAbout|true: (about {about})|false:} before this block, its creation not found.',
		NewUnlisted:
			'The counterparty, {subject}, was deployed {age|unknown:shortly before this block|zero:less than a day before this block|other:{days|one:{days} day|other:{days} days} before this block} and is on no list.',
		DelegatedAccountOther: 'another address',
		DelegatedAccount: '{subject^} is an account that has delegated its code to {to}.'
	},
	role: {
		'Amount.Give': 'giving {v}',
		'Amount.Get': 'getting {v}',
		'Amount.Permitted': 'allowance {v}',
		'Amount.Min': 'at least {v} (the contract’s minimum-received argument)',
		'Amount.Max': 'at most {v} paid',
		'Amount.Quoted': 'quoted {v}',
		'Amount.Total': '{v} in all',
		'Asset.Give': 'giving {v}',
		'Asset.Get': 'getting {v}',
		'Asset.Permitted': 'about {v}',
		'Party.Spender': 'spender {v}',
		'Party.Recipient': 'recipient {v}',
		'Party.Sender': 'sender {v}',
		'Party.Operator': 'operator {v}',
		'Party.Delegate': 'delegate {v}',
		'Party.Controller': 'gaining control: {v}',
		'Party.Target': 'calling {v}',
		'Party.Via': 'through {v}',
		'Party.Verifier': 'checked by {v}',
		'Party.Site': 'site {v}',
		'Party.Scope': 'in {v}',
		'Party.Subject': 'about {v}',
		'Party.PreviousDelegate': 'replacing the current delegate {v}',
		'Account.Owner': 'account: {v}',
		'Account.Signer': 'signer {v}',
		'Time.Expires': 'expires {v}',
		'Time.UsableUntil': 'signature usable until {v}',
		'Time.ReadAt': 'read at {v}',
		'Time.FirstSeen': 'first seen {v}',
		'Time.BlockRead': 'this block: {v}',
		'Count.Members': '{v} of them',
		'Count.Items': '{v|one:{v} item|other:{v} items}',
		'Count.Collections': '{v|one:{v} collection|other:{v} collections}',
		'Text.Reason': 'reason: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'delegated to {v}',
		'Text.EventAmount': 'the event records {v}',
		'Count.CallIndex': 'call {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'arguments: {v}',
		NotRun: 'not simulated: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v|one:{v} argument|other:{v} arguments}',
		'Count.Changes': '{v|one:{v} change|other:{v} changes}',
		'Count.CodeRead': 'code read for {v|one:{v} contract|other:{v} contracts}',
		'Count.Calls': '{v|one:{v} call|other:{v} calls}',
		'Count.Statements': '{v|one:{v} statement|other:{v} statements}',
		'Count.Descriptors': '{v|one:{v} ERC-7730 descriptor|other:{v} ERC-7730 descriptors}',
		'Count.Generic': '{v|one:{v} limit|other:{v} limits} true of every run',
		'Count.Others': '{v|one:{v} other action|other:{v} other actions}, in the steps below',
		Proceeds: 'proceeds: {v}',
		'Text.Function': 'function {v}',
		'Text.Change': 'change {v}',
		'Text.Selector': 'selector {v}',
		Abi: '{v}',
		'Count.TokenClaims': '{v|one:{v} token self-description|other:{v} token self-descriptions}',
		'Count.Consideration': '{v|one:{v} item|other:{v} items} asked to be paid',
		'Count.ConsiderationToOfferer':
			'{@who|signer:{v} of them to you|observer:{v} of them to the sender}',
		'Count.ConsiderationToOthers': '{v} of them to others',
		'Count.FirstSeenBlocks':
			'first seen {v|one:{v} block|other:{v} blocks} before; creation not found',
		'Text.PrimaryType': 'primary type {v}',
		InnerCall: 'Safe transaction: {v}',
		SafeVersion: '{v}',
		Balance: 'balance change: {v}',
		BalanceUnread: 'balance of {v} could not be read',
		'Count.AgeDays': 'deployed {v|one:{v} day|other:{v} days} before this block',
		Payments: 'payments: {v}',
		Gives: 'giving {v}',
		Control: 'control of {v}',
		ControlWrite: '{v}',
		Allowances: 'each: {v}',
		Described: 'per the descriptor: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} has no code at this block',
		CurrentNonce: 'the Safe is at nonce {v}',
		AuthorizationNonce: 'authorization nonce {v}',
		'Party.Caller': 'only {v} can submit it',
		'Time.UsableFrom': 'usable from {v}',
		'Count.Contracts': '{v} contracts',
		Precompile: 'precompile {v}',
		'Text.UriHost': 'its URI is on {v}',
		'Count.Threshold': '{v} signatures needed',
		'Count.Owners': '{v} owners',
		'Count.Specific':
			'{v|=0:no unknowns specific to this request|one:{v} unknown specific to this request|other:{v} unknowns specific to this request}',
		'Count.Cited':
			'{v|=0:none of them cited by the overview|one:{v} of them cited by the overview|other:{v} of them cited by the overview}'
	},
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
	validation: {
		InsufficientFunds: 'the sender cannot pay for it',
		Nonce: 'its nonce does not match',
		GasLimit: 'its gas limit is too low',
		Other: 'the network refuses it before it runs'
	},
	skip: {
		BadSignature: 'its signature recovers to no key',
		WrongNonce: 'its nonce does not match',
		WrongChain: 'its chain does not match',
		NonceOrCode: 'its nonce does not match, or the signing account already has other code',
		NotDetermined: 'why was not determined',
		Other: 'see Pro for why'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:you have not approved Permit2 for this token yet|observer:the sender has not approved Permit2 for this token yet}',
		NoApprovalToConduit: 'what is sold is not approved to Seaport or its conduit yet',
		NotOwner: 'the signing address does not own these',
		EarlierNonce: 'a signature with an earlier nonce is still unused'
	},
	outcome: {
		NonceUsed: 'its nonce is already used',
		Expired: 'the signature has expired',
		Skipped: 'the authorization is skipped',
		DomainMismatch: 'its domain separator is not the one signed',
		NotYetEffective: 'it does not take effect yet',
		Refused: 'the EntryPoint refuses it',
		Reverts: 'it fails'
	},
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
	condition: {
		InThisSimulation: 'in this simulation',
		NotOnThisState: 'does not happen on the current chain state',
		IfUnitIsReceivedToken:
			'the minimum is read in the received token’s units: that holds only if the contract’s parameter is in them',
		AssetsBelongTo:
			'{@who|signer:these assets belong to {hasAccount|true:{account}|false:another account}, not to you|observer:these assets belong to {hasAccount|true:{account}|false:another account}, not to the sender}',
		OnlyOnceExecuted:
			'signing changes nothing by itself; it takes effect once the {hasKind|true:{kind}|false:account} executes it',
		AsOfBlock: 'at block {block}',
		NoCodeAtThisBlock: 'code can still be deployed there later',
		RawUnits: 'raw units: the token’s decimals are not applied',
		PerElumeList: 'name and decimals from Elume’s token list; the token itself not read yet',
		OnlyWithZoneApproval:
			'only the offerer, or someone {hasZone|true:{zone}|false:the zone} approves, can fill it',
		NotStatedWhetherSent: 'the pasted object does not say whether it is sent or only signed',
		UsableUntil: '{never|true:the signature never expires|false:signature usable until {time}}',
		AmountsDiffer: 'what leaves differs slightly from the amount asked',
		OnlyIfItBecomesEffective:
			'only once the signature takes effect{hasReason|true: (now: {reason})|false:}',
		AcceptsAnyAmount: 'the least it accepts is zero: any amount back',
		FeesAside: 'fees aside',
		PerChannelAbi: 'read with the ABI {hasChannel|true:{channel}|false:a source} serves',
		PerChainDirectory: 'the network’s name and coin are a chain directory’s word',
		DelegationStays:
			'the call fails, but the delegation still takes effect: the account runs {hasDelegate|true:{delegate}|false:the delegate}’s code from then on',
		AlreadyExpired:
			'this allowance has already expired{hasAt|true: ({at})|false:}: it cannot be used',
		AmountIsWholeBalance:
			'{@who|signer:this is {you|true:your|false:the payer’s} whole balance at the time{hasBlock|true: (block {block})|false:}|observer:this is {you|true:the sender’s|false:the payer’s} whole balance at the time{hasBlock|true: (block {block})|false:}}',
		PerTokenEvent:
			'per the token{hasToken|true: {token}|false:}’s own event, not a read of its state',
		SignInNoExpiration: 'the message states no expiration time: the session has no end it states',
		SignInDomainNotChecked:
			'the site it names is only the message’s claim: only the wallet sees which site is asking',
		SignInAccountNotSigner:
			'{@who|signer:the message names {account} as the account signing in, not you|observer:the message names {account} as the account signing in, not the sender}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 is an approval contract many apps share: it moves your {asset} for an app only within an allowance or a signed permit you gave that app, earlier ones included.|observer:Permit2 is an approval contract many apps share: it moves the sender’s {asset} for an app only within an allowance or a signed permit the sender gave that app, earlier ones included.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:The Universal Router is Uniswap’s trade router: it can spend your tokens only inside a trade you send, and only what that trade asks for.|observer:The Universal Router is Uniswap’s trade router: it can spend the sender’s tokens only inside a trade the sender sends, and only what that trade asks for.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly is Safe’s batch tool: it only makes these calls in order, and runs no other code as the Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:This is CoW Protocol’s vault relayer: it moves your {asset} only when CoW settles an order you signed.|observer:This is CoW Protocol’s vault relayer: it moves the sender’s {asset} only when CoW settles an order the sender signed.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:does not take your {asset} on its own: it moves it only for an app you also approve inside Permit2 (an allowance or a signed permit), up to what you approve there|observer:does not take the sender’s {asset} on its own: it moves it only for an app the sender also approves inside Permit2 (an allowance or a signed permit), up to what the sender approves there}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:can spend your tokens only inside a trade you send, and only what that trade asks for|observer:can spend the sender’s tokens only inside a trade the sender sends, and only what that trade asks for}',
		MultiSendCallOnlyCallsOnly:
			'only makes these calls in order, and runs no other code as the Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:moves your {asset} only when CoW settles an order you signed|observer:moves the sender’s {asset} only when CoW settles an order the sender signed}'
	},
	revertKind: {
		ErrorString: 'the contract’s reason {t}',
		CustomError: 'the contract reverts with the custom error {t}',
		Panic: 'the contract panics ({t})',
		Halt: 'execution halts ({t})',
		NoData: 'the contract reverts without a reason',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'code checked: as this protocol published it',
		Rpc: 'code read from the chain',
		Claim: 'code as a third party says it is'
	},
	known: {
		matches: 'The other side is {name} · code as published',
		differs:
			'Elume lists this address as {name}, but the code read here differs from what is on record.',
		notRead: 'The other side is {name} on Elume’s list · its code was not checked this time',
		noHash: 'The other side is {name} on Elume’s list · no code on record to compare',
		source:
			'The other side calls itself {name} · name from its source code ({reproduced|true:reproduced here|false:per Sourcify})',
		onList:
			'The other side is {name} · named by {lists|=0:a list|one:the list {names}|other:the lists {names}}, {hasPubs|true:{pubs}’s|false:its publisher’s} claim'
	},
	tag: {
		Listed: '{matches|true:[listed protocol]|false:[listed, code differs]}',
		NamedBySource: '[name from its source]',
		OnList: '[named by a list]',
		Unnamed: '[unknown to Elume]'
	},
	tagNote: {
		Listed:
			'{matches|true:other side: a protocol Elume lists|false:other side: listed, but its code differs}',
		NamedBySource: 'other side: name from its source code',
		OnList: 'other side: named by {hasLists|true:{lists}|false:a list} (its publisher’s claim)',
		Unnamed: 'other side: an address Elume does not know'
	},
	namedByChannel: 'function and arguments read with the ABI {channel} serves',
	source:
		'{standing|Reproduced:source from {channel}, reproduced here|ChannelSays:source from {channel}|NotFound:no source found|other:source not checked}',
	allowance: {
		token: '{unnamed|true:the token at {at}|false:{symbol}}',
		expired: 'expired ({time})',
		never: 'never expires',
		until: 'until {time}'
	},
	compared: {
		same: 'Inference: the run delivered {received}; if {argument} is in that token, it asks for at least {least}{scaled|true: ({argument} {rawLeast} is the same number in the token’s smallest units)|false:}{hasShort|true:, which would leave it short by {short}|false:}',
		other:
			'the run received {received}: {hasShort|true:{short} short of the {least} minimum|false:less than the {least} minimum} the request asks for{scaled|true: ({argument} {rawLeast} is the same number in the token’s smallest units)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:by the event the contract emitted: |false:}',
		of: '{@who|signer:{yours|true:your account’s|false:{account}’s} {slot}|observer:{yours|true:the sender’s account’s|false:{account}’s} {slot}}',
		add: '{lead}{hasV|true:{account} adds {v} to its {slot}|false:{of} gain a member}',
		remove: '{lead}{hasV|true:{account} removes {v} from its {slot}|false:{of} lose a member}',
		transfer:
			'{lead}{of} {state|both:passes from {before} to {after}|after:passes to {after}|before:no longer belongs to {before}|other:is transferred}',
		grant: '{lead}{account} grants {role}{hasV|true: to {v}|false:}',
		revoke: '{lead}{account} revokes {role}{hasV|true: from {v}|false:}',
		change:
			'{lead}{of} {state|both:changes from {before} to {after}|after:becomes {after}|before:is no longer {before}|other:changes}',
		role: '{hasRole|true:role {role}|false:a role}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:an attested ERC-7730 descriptor describes the call|false:an ERC-7730 descriptor from the registry, not attested, describes the call}',
		descriptorTemplate: 'the ERC-20 template reads the call by its selector',
		descriptorListedToken: 'a token list names the token, and the ERC-20 template reads the call',
		descriptorNone: 'no ERC-7730 descriptor is registered for it',
		descriptorNotRead: 'no ERC-7730 descriptor was read',
		descriptor: 'an ERC-7730 descriptor',
		sourceReproduced: 'its source, from {channel}, is reproduced here',
		sourceChannel: '{channel} serves its source',
		sourceNotFound: 'no source is published for it',
		sourceNotChecked: 'its source was not checked',
		source: 'its source',
		name: {
			ContractName: 'its source names it {name}',
			SelfDeclared: 'it calls itself {name}',
			Ens: 'its ENS name is {name}',
			KnownProtocol: 'it is named {name}',
			ExplorerName: 'an explorer names it {name} (its claim, not checked)'
		},
		nameOther: 'it is named {name}',
		listsBlocked:
			'{n|one:the list {names} (block lists) names it|other:the lists {names} (block lists) name it}',
		listsOn: '{n|one:the list {names} names it|other:the lists {names} name it}',
		coverage: {
			OnNoList: 'no list names it',
			NotOnLoadedLists: 'the lists that loaded do not name it',
			NoListEnabled: 'no list is enabled',
			Listed: 'a list names it'
		},
		coverageOther: 'a list names it',
		tokensNameThemselves:
			'{n|one:one token’s name comes only from the token itself|other:{n} tokens’ names come only from the tokens themselves}',
		explorerProfiles: 'an explorer profiles {n|one:one address|other:{n} addresses}',
		claims: '{n|one:one claim from a third party|other:{n} claims from third parties}',
		other: 'third parties state things about it',
		namedReproduced: 'its source, from {channel} and reproduced here, names it {name}',
		namedChannel: '{channel} serves its source, which names it {name}',
		namedOther: '{clause}; its source names it {name}'
	},
	inference: {
		which: '{hasCall|true:call {call}|false:the call}',
		callNamed: {
			ElumeTable: '{which} is read as {name}, with Elume’s function table',
			SignatureDatabase: '{which} is taken to be {name}, a guess from a public signature database',
			ChannelAbi: '{which} is read as {name}, with the ABI {channel} serves',
			ReproducedAbi: '{which} is read as {name}, with the source reproduced here',
			ListedCode: '{which} is read as {name}, with the ABI of a contract Elume lists'
		},
		callNamedOther: '{which} is read as {name}',
		aChannel: 'a source channel',
		selectorUnderDelegatecall:
			'the selector is the same as {signature}’s; the code that actually runs is the target address’s',
		readFromSelector: 'what the call does is read from its 4-byte selector',
		requestKind: 'the request’s kind is read from its fields',
		runReading: 'the run’s events and changes are read by rules of thumb',
		other: '{n|one:{n} other inference|other:{n} other inferences}',
		own: 'Elume’s own reading of the request'
	},
	head: {
		CallsFunction: '{hasFn|true:Calls {fn}{hasTo|true: on {to}|false:}|false:Calls {to}}',
		CallsUnnamed:
			'Calls an unnamed function{hasSel|true: {sel}|false:}{hasTo|true: on {to}|false:}',
		SendsValue: 'Sends the native coin to {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:You sign typed data{hasType|true: {type}|false:}{hasVerifier|true: for {verifier}|false:}{hasInner|true:; Safe transaction: {inner}|false:}|observer:The signer signs typed data{hasType|true: {type}|false:}{hasVerifier|true: for {verifier}|false:}{hasInner|true:; Safe transaction: {inner}|false:}}',
		SignsMessage: '{@who|signer:You sign a message|observer:The signer signs a message}',
		SignsRawHash:
			'{@who|signer:You sign a raw 32-byte hash|observer:The signer signs a raw 32-byte hash}',
		FactsOnly: 'What the request states, read or computed',
		RunReverts: 'Fails{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: 'it pays {n|one:{n} other party|other:{n} other parties}',
		RunSucceedsNone:
			'{power|true:No assets move in this transaction itself; what it permits afterwards is under “Later” on the card|false:{@who|signer:Succeeds; no change to {other|true:{owner}’s|false:your} balances|observer:Succeeds; no change to {other|true:{owner}’s|false:the sender’s} balances}}',
		RunSucceedsOther: 'Succeeds; {owner}: {list}',
		RunSucceedsList: 'Succeeds: {list}',
		RunNotRun: '{stopped|true:Stopped partway|false:Not run}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'A signature is not simulated',
		NotEffectiveNow: '{full|true:Does not take effect now: {why}|false:{x^}}',
		DeclaredDefault: 'third parties state things about it',
		NothingDeclared: 'No third party states anything about it',
		NothingInferred: 'Elume infers nothing here',
		SpecificNote: '{n|one:{n} thing|other:{n} things} specific to this request',
		GenericNote: '{n|one:{n} limit|other:{n} limits} true of every run',
		SpecificUnknowns: 'Some of what this request does is not determined',
		NothingSpecific: 'Nothing specific to this request is unknown',
		NothingUnknown: 'Nothing is unknown'
	},
	overview: {
		each: 'each: {list}',
		manyMore: '{first} and {more} more',
		manyOf:
			'{@who|signer:{at|true:{owned|true:{owner}’s|false:your} balance of {list}|false:{owned|true:{owner}’s|false:your} {hasList|true:{list}|false:tokens}}|observer:{at|true:{owned|true:{owner}’s|false:the sender’s} balance of {list}|false:{owned|true:{owner}’s|false:the sender’s} {hasList|true:{list}|false:tokens}}}',
		many: '{@who|signer:{unlimited|true:You allow {whom} to spend all {at|true:of |false:}{of}.|false:You allow {whom} to spend {of}.}|observer:{unlimited|true:This transaction allows {whom} to spend all {at|true:of |false:}{of}.|false:This transaction allows {whom} to spend {of}.}}',
		changesInAll: '{n} changes in all',
		SendManyPays: '{pays}',
		SendManyEach: 'each: {list}',
		SendMany:
			'{@who|signer:You send {hasTotal|true:{total}|false:{asset}}{hasN|true: in {n|one:{n} payment|other:{n} payments}|false:}{hasTo|true: to {to}|false:}.|observer:This transaction sends {hasTotal|true:{total}|false:{asset}}{hasN|true: in {n|one:{n} payment|other:{n} payments}|false:}{hasTo|true: to {to}|false:}.}',
		HandControl:
			'{@who|signer:{by|none:You hand|yours:From {whose}, you hand|other:You have {whose} hand} {target} over to {to}{hasControl|true:: {control}|false:}.|observer:{by|none:This transaction hands|yours:From {whose}, the sender hands|other:This transaction has {whose} hand} {target} over to {to}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:In the run, the token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:}’s own event records your {size|unlimited:unlimited |amount:{amount} |other:}allowance to {spender}.|observer:In the run, the token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:}’s own event records the sender’s {size|unlimited:unlimited |amount:{amount} |other:}allowance to {spender}.}',
		Unclear: 'Nothing in this request states what it does.',
		Batch: '{hasN|true:{n|one:{n} call|other:{n} calls}|false:Several calls}, in this order:',
		DescribedCall:
			'The descriptor reads it as “{title}”{hasFn|true: ({fn})|false:}{hasTo|true:, a call to {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Your wallet: {n|one:{n} change|other:{n} changes}|list:Your wallet: {list}|power:In this transaction itself no assets move; what it permits afterwards is under “Later”.|other:It succeeds; no change to your balances.}|observer:{state|count:The sender’s wallet: {n|one:{n} change|other:{n} changes}|list:The sender’s wallet: {list}|power:In this transaction itself no assets move; what it permits afterwards is under “Later”.|other:It succeeds; no change to the sender’s balances.}}',
		WhenExecuted:
			'{state|count:Once executed: {n|one:{n} change|other:{n} changes}|list:Once executed: {list}|power:Once executed, no assets move in this transaction itself; what it permits afterwards is under “Later”.|other:Once executed, no balance change is read.}',
		Reverts: '{hasWhy|true:Fails: {why}|false:Fails: the contract reverts}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:A signature is not run or sent to the chain when you sign; {spender} can use it afterwards (see “Later”).|false:A signature is not run or sent to the chain when you sign.}|observer:{hasSpender|true:A signature is not run or sent to the chain when it is signed; {spender} can use it afterwards (see “Later”).|false:A signature is not run or sent to the chain when it is signed.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simulating…|Inconclusive:The run stopped partway: {why}|other:Not simulated: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^} can take all {owned|true:{owner}’s|false:your} balance of the {above} tokens above at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.|observer:{spender^} can take all {owned|true:{owner}’s|false:the sender’s} balance of the {above} tokens above at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.}',
		MaySpendAllMore: '{first} and others ({total} tokens in all)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender^} can take all {at|true:of {owned|true:{owner}’s|false:your} balance of|false:{owned|true:{owner}’s|false:your}} {list} at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.|observer:{spender^} can take all {at|true:of {owned|true:{owner}’s|false:the sender’s} balance of|false:{owned|true:{owner}’s|false:the sender’s}} {list} at any time{sig|true:: revoking does not cancel this signature before it is used; it stops being usable only when it expires or its nonce is used up|false:, until it is revoked}.}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^} can take up to each allowance above ({above} tokens) from {owned|true:{owner}|false:you}.|observer:{spender^} can take up to each allowance above ({above} tokens) from {owned|true:{owner}|false:the sender}.}',
		MayControl:
			'{@who|signer:{hasOwner|true:Once {owner} hands it over, {controller} may control {hasT|true:{t}|false:your account} from then on{hasControl|true:: {control}|false:}.|false:{controller^} may control {hasT|true:{t}|false:your account} from then on{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Once {owner} hands it over, {controller} may control {hasT|true:{t}|false:the sender’s account} from then on{hasControl|true:: {control}|false:}.|false:{controller^} may control {hasT|true:{t}|false:the sender’s account} from then on{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:{controller^} may act for {hasWhose|true:{whose}|false:you}{hasWhere|true: in {where}|false:} from then on.|observer:{controller^} may act for {hasWhose|true:{whose}|false:the sender}{hasWhere|true: in {where}|false:} from then on.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:When executed, the code at {code} runs as {hasOwner|true:{owner}|false:your account}: it can do whatever that account can, including moving everything it holds.|false:The code at {code} may run as {hasOwner|true:{owner}|false:your account}: it can do whatever that account can, including moving everything it holds.}|observer:{called|true:When executed, the code at {code} runs as {hasOwner|true:{owner}|false:the sender’s account}: it can do whatever that account can, including moving everything it holds.|false:The code at {code} may run as {hasOwner|true:{owner}|false:the sender’s account}: it can do whatever that account can, including moving everything it holds.}}',
		MayFill:
			'{hasUntil|true:Valid until {until}: this order|false:This order} can be filled{hasVia|true: through {via}|false:}{hasGives|true:; filling it takes {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:The signature from {hasSigner|true:{signer}|false:you} may be used later.|observer:The signature from {hasSigner|true:{signer}|false:the sender} may be used later.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} may move every {collection} token {hasOwner|true:{owner} holds|false:your account holds}, including ones it receives later, until the approval is revoked.|observer:{operator^} may move every {collection} token {hasOwner|true:{owner} holds|false:the sender’s account holds}, including ones it receives later, until the approval is revoked.}',
		MayTransferWithSignature:
			'{by|payee:Only the payee {caller} can submit it, moving|caller:Only {caller} can submit it, moving|other:Anyone holding this signature can move} {hasWhat|true:{what}|false:the tokens}{hasOwner|true: from {owner}|false:} to {to}{hasFrom|true: after {from}|false:}{never|true:|false: before {until}}, once{never|true: (it never expires)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'OFAC sanctions',
		'Safe deployments': 'Safe deployments',
		'Uniswap deployments': 'Uniswap deployments'
	}
};

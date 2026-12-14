/**
 * The core's messages, rows: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_ROWS = {
	ElumeTokenList: 'Elume’s token list ({issuer})',
	TemplateUnlimitedInEffect: 'unlimited in effect ({amount})',
	TemplateUsesOwn: 'the amounts use the token’s own decimals',
	TemplateUsesListed: 'the amounts use the list’s (the token’s own decimals are not known)',
	TemplateSymbolDiffers:
		'{per} gives the token’s symbol as {listed}; the token’s own symbol() answers {own}. Both stand; {uses}.',
	TemplateDecimalsDiffers:
		'{per} gives the token’s decimals as {listed}; the token’s own decimals() answers {own}. Both stand; {uses}.',
	UnixTimeRaw: 'unix time {n}',
	TemplateSend: 'send {amount} to {to}',
	TemplateSendFrom: 'send {amount} from {from} to {to}',
	TemplateAllow: 'allow {spender} to spend {amount}',
	TemplateRaise: "raise {spender}'s allowance by {amount}",
	TemplateLower: "lower {spender}'s allowance by {amount}",
	TemplatePermit:
		'submit {owner}’s permit letting {spender} spend {amount}; {deadline|TimeNeverLargest:it can be submitted at any time (deadline: {deadline})|other:it can be submitted up to and including {deadline}}',
	TemplateSentence: 'per {per}: {action}',
	TokenTemplateSays:
		'{sentence}. The list names the token; the ERC-20 standard names the function. The token’s code decides what the call really does.',
	TokenTemplateSaysDiffers:
		'{sentence}. The list names the token; the ERC-20 standard names the function. The token’s code decides what the call really does; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify names {deployer} as the deployer (the creation transaction’s sender); Blockscout names {creator} as the creator (the address that ran the creation, which the transaction called)',
	CreatorDiffersInside:
		'Sourcify names {deployer} as the deployer (the creation transaction’s sender); Blockscout names {creator} as the creator (the address that ran the creation, inside the transaction)',
	ProfileOfDeployer: 'the deployer {address}: {says}',
	DecodedWithRouterSignature:
		'decoded with Uniswap’s published {signature}: the code here is the Universal Router {version} code Elume has on file for this address',
	NoCandidateSignatureFits:
		'None of the database’s signatures for this selector reads these bytes, so the arguments cannot be shown.',
	SeveralSignaturesFit:
		'{signatures} each decode this calldata, differently. Which one the contract has is not known; the first is shown.',
	DecodedWithDatabaseSignature:
		'Decoded with a signature from 4byte.sourcify.dev, which has no parameter names. A 4-byte selector can belong to other signatures that read the same bytes differently.',
	BytesAfterArguments:
		'{n} bytes follow the arguments: they change no decoded argument, and the called contract can read them (interfaces commonly append a referral tag or an ERC-2771 sender)',
	RouterCommandsV2:
		'Read with Uniswap’s command table because the verified sources name the contract UniversalRouter; its ABI shows router v2 or later. Whether its code handles commands as Uniswap’s does is not checked here.',
	RouterCommandsUnknownVersion:
		'Read with Uniswap’s command table because the verified sources name the contract UniversalRouter; the router version is not established, so only the commands every version shares are read. Whether its code handles commands as Uniswap’s does is not checked here.',
	ForwardingRestsOnSignature:
		'{schema^}. This rests on the contract doing what its signature says: its code decides what really runs.',
	ForwardedDelegatecall:
		'Call {n} delegatecalls {target}: that code runs with this contract’s storage and funds, so it can do anything this contract can.',
	ForwardedDelegatecallItself:
		'Call {n} delegatecalls the contract itself: that code runs with this contract’s storage and funds, so it can do anything this contract can.',
	V4ActionsByNameOnly: '{number}. {name}: the actions’ parameters are not decoded here.',
	RouterCommandByte: 'command {byte}',
	SchemaMulticall: 'multicall: each item is a call to the contract itself',
	SchemaMulticallDeadline: 'multicall with a deadline: each item is a call to the contract itself',
	SchemaMulticallBlockHash:
		'multicall with a block-hash check: each item is a call to the contract itself',
	SchemaAggregate: 'Multicall aggregate: each item is a call to its target',
	SchemaTryAggregate: 'Multicall tryAggregate: each item is a call to its target',
	SchemaAggregate3: 'Multicall3 aggregate3: each item is a call to its target',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: each item is a call to its target, with value',
	SchemaExecute: 'smart-account execute: one call to the target, with value',
	SchemaExecuteBatch: 'smart-account executeBatch: one call per target',
	SchemaExecuteBatchValue: 'smart-account executeBatch: one call per target, with value',
	SchemaExecuteBatchItems: 'smart-account executeBatch: one call per item, with value',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute: calls by execution mode',
	SchemaSafeModule: 'Safe module execution: one call by the Safe, on a module’s authority',
	SchemaMultiSend: 'Safe MultiSend: packed calls, run one after another',
	SchemaSafeExec:
		'Safe execTransaction: one call by the Safe, once its owners’ signatures check out',
	RequestText: '{text}',
	MessageMentions:
		'The text mentions {what}. A message signature moves nothing by itself; what a verifier does with it is not known from the request.',
	MentionsAddress: 'an address',
	MentionsAmount: 'an amount',
	MentionsWording: 'transfer or approval wording',
	SiweFieldsRead:
		'The message has the sign-in format; its fields are read below, in the order EIP-4361 lays them out. The domain it names has not been checked against the site asking for the signature (only the wallet sees that site).',
	SiweFieldsNotRead:
		'The first line has the sign-in format, but the lines after it are not in the order EIP-4361 lays out (the account on line 2, a blank line 3, then “URI: ” on line 4, or after a one-line statement and a blank line, on line 6), so its fields are not read. The domain it names has not been checked against the site asking for the signature.',
	SiweDomainIsClaim:
		'The message says {domain} asks for the signature. A wallet checks that against the site actually asking (EIP-4361); Elume cannot see that site, so the domain is only what the message states.',
	AppDataNoDocumentZero: 'none: no document hashes to zero',
	AppDataZeroIsEmpty:
		'No document to read: CoW’s services treat a zero appData as an empty document, by their own convention (not something this order’s signature shows).',
	AppDataNotAtApi:
		'CoW’s API does not have this document. An order’s app data usually reaches the API with the order, after it is signed; the page asking for the signature holds it. It can be pasted above (the app data field) and is used if it hashes to the signed appData.',
	AppDataNoneAvailable:
		'No document that hashes to the signed appData was available. It can be pasted above (the app data field) and is used if it hashes to the signed appData.',
	AppDataHooksUndetermined:
		'{why} Until a document that hashes to the signed appData is read, hooks (calls run around the settlement) and a partner fee are undetermined: not absent.',
	AmountLargest: 'unlimited (the largest uint{bits})',
	AmountUnlimitedInEffect: '{n}: unlimited in effect (2^128 raw units or more)',
	AmountRawUnread: '{n} (raw units; the token’s decimals are not read here)',
	AmountInTokenUnits:
		'{amount} ({raw} raw {raw|one:unit|other:units}; decimals {decimals} as the token’s contract answers)',
	TokenPerList:
		'{symbol}, {decimals} decimals: per Elume’s token list ({issuer}) until the token is read',
	TokenSymbolDiffersFromList:
		'{address} answers {own} as its symbol; Elume’s token list ({issuer}) has {symbol} for this address on this chain.',
	AcceptsLessThanReturned:
		'The call’s {name} accepts as little as {least}, if it is in the received token’s units; this run returned {returned}.',
	GrantNotNamed: 'not named',
	GrantFromTheStart: 'from the start (validAfter 0)',
	GrantBytes: '{n} bytes',
	GrantTheSigner: 'the signer',
	GrantYes: 'yes',
	GrantNoRevoked: 'no: revoked',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'never: expiry 0 means no expiry',
	GrantExpirationZero: 'at the end of the block it is set in (expiration 0)',
	GrantAddressTheSigner: '{address} (the signer)',
	GrantUniswapXReactor: '{address} (UniswapX’s {reactor})',
	GrantOfToken: '{amount} of token {token}',
	GrantGivesAtFirstDecay:
		'{n}, then moving along its decay curve and with the base fee, never above the most',
	GrantGivesAtFirstRising: '{n}, rising to the most as the auction runs',
	GrantOutput: 'at least {amount} of token {token} to {to}',
	GrantOutputStarting: 'at least {amount} of token {token} to {to} (starting at {start})',
	GrantAuction: 'from {from} to {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}, alone; the exclusivity ends: {until}|other:{filler}, alone, until {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}; the exclusivity ends: {until}; others may fill only paying every output {bps} basis points more|other:{filler} until {until}; others may fill before then only paying every output {bps} basis points more}',
	GrantCosigner:
		'{cosigner}: when the order is filled, it sets when the auction runs and who may fill first, and may improve the amounts; none of that is signed here',
	GrantGasAdjustment: 'amounts move with the base fee, from {wei} wei, within the bounds above',
	GrantValidationContract: '{address}, asked before each fill: it can refuse one, not move tokens',
	GrantSignedTransfer: 'up to {amount} of token {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} bytes, function selector {selector}',
	SafeDataShort: '{n} bytes (shorter than a selector)',
	SafeOperationInvalid: '{n}: not a valid operation (0 is CALL, 1 is DELEGATECALL)',
	WhoeverExecutesIt: 'whoever executes it',
	RefundAtLeastEth:
		'at least baseGas × gas price = {wei} wei (if the executor pays that gas price; it is capped by theirs), plus the gas the execution uses × gas price, in ETH',
	RefundAtLeastToken:
		'at least baseGas × gas price = {n} raw units of token {token}, plus the gas the execution uses × gas price (not capped by the executor’s gas price)',
	SafeRefundPaidTo: 'paid by the Safe to {receiver}: {refund}',
	SafePaysRefund:
		'Executing it pays {receiver} from the Safe’s funds, {refund}; it is paid even if the call fails.',
	SafePaysRefundNamed:
		'Executing it pays {receiver} from the Safe’s funds, {refund}; it is paid even if the call fails. The receiver is named in the transaction, so the payment goes there whoever executes it.',
	PaymentsToOthers:
		'{n} consideration {n|one:item goes|other:items go} to {to} rather than the offerer (fees and royalties look like this; so does a diversion).',
	RecipientOfItems: '{address} ({n} items)',
	AllowanceEmptyReturn: 'not determined: {token} answers no allowance (an empty return)',
	BatchCall: '{op} to {to}',
	BatchCallWithValue: '{op} to {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, no data',
	BatchCallData: '{call}, {n} bytes of data (selector {selector})',
	BatchCallDelegate:
		"{call}, {n} bytes of data (selector {selector}): {to}'s code runs as the Safe itself (DELEGATECALL), with full control of its storage and assets; what its selector names in a token’s ABI does not apply",
	BatchCallDataSays: '{call}, {n} bytes of data (selector {selector}): {effects}',
	SeaportFullOpen: 'full fills only, anyone can fulfil',
	SeaportPartialOpen: 'partial fills, anyone can fulfil',
	SeaportFullRestrictedOfferer:
		'full fills only, restricted: fulfilled by the offerer, or with the zone’s approval (a zone can approve anyone)',
	SeaportPartialRestrictedOfferer:
		'partial fills, restricted: fulfilled by the offerer, or with the zone’s approval (a zone can approve anyone)',
	SeaportFullRestrictedZone:
		'full fills only, restricted: fulfilled by the zone itself, or with its approval, the offerer’s fulfilments included (a zone can approve anyone)',
	SeaportPartialRestrictedZone:
		'partial fills, restricted: fulfilled by the zone itself, or with its approval, the offerer’s fulfilments included (a zone can approve anyone)',
	SeaportContractOrder: 'contract order',
	SeaportUnknownOrderType: 'unknown',
	SeaportNoConduit: 'none: Seaport transfers the items itself',
	SeaportThroughConduit: '{key}: items move through that conduit',
	SeaportItemNative: 'native coin (ETH on Ethereum)',
	SeaportItemCriteria: '{standard}, any id matching a criteria root',
	SeaportItemUnknown: 'an unknown item type',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} at the start, moving to {end} at the end',
	SeaportItem: '{kind}, token {token}, amount {amount}',
	SeaportItemId: '{kind}, token {token}, id or criteria {id}, amount {amount}',
	SeaportItemTo: '{kind}, token {token}, amount {amount}, to {to}',
	SeaportItemIdTo: '{kind}, token {token}, id or criteria {id}, amount {amount}, to {to}',
	CowSell: 'sell',
	CowBuy: 'buy',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'the order’s owner (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} of {asset}',
	OneInchProceedsMaker: 'the maker (receiver 0)',
	OneInchNeverExpires: 'never (expiration 0)',
	OneInchAnyoneFills: 'anyone',
	OneInchOnlySuffix: 'only an address ending in {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'no partial fills',
	OneInchMultipleFills: 'multiple fills allowed',
	OneInchPreInteraction: 'pre-interaction call',
	OneInchPostInteraction: 'post-interaction call',
	OneInchEpochManager: 'epoch manager check',
	OneInchHasExtension: 'has an extension',
	OneInchUsesPermit2: 'uses Permit2',
	OneInchUnwrapsWeth: 'unwraps WETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'stays in the account: 1 ETH sent to it by another address is still there after the call (probed)',
	EthRefusedByAccount:
		'is refused: a plain transfer of 1 ETH to the account fails once it runs the delegate’s code (probed)',
	EthForwardedGone:
		"1 ETH another address sends the account, once it runs {delegate}'s code, does not stay: it is gone from the account. That is what a sweeper does; whoever controls where it goes gets what the account receives (probed).",
	EthForwardedTo:
		"1 ETH another address sends the account, once it runs {delegate}'s code, does not stay: it goes to {to}. That is what a sweeper does; whoever controls where it goes gets what the account receives (probed).",
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'another address',
	TokensLeaveAccount:
		"With the account holding some USDC, USDT and WETH (assumed), {symbols} left it when {callers} called it, once it runs {delegate}'s code: what it holds can be taken without its key (probed).",
	ControllerNamedByCode:
		"{controller}, which {delegate}'s code names, made the account send ETH through {through}, with no signature from the account: once it runs {delegate}'s code, whoever controls that address controls what the account holds (probed).",
	ControllerIsOwner:
		"{controller}, which the account names as its owner, made the account send ETH through {through}, with no signature from the account: once it runs {delegate}'s code, whoever controls that address controls what the account holds (probed).",
	OrdersRefused:
		'refused: asked by an address that is not the account to send it 1 wei, through {tried}, the account does not (probed; other functions and callers are not tried)',
	OrdersRefusedNamed:
		'refused: asked by an address that is not the account to send it 1 wei, through {tried}, the account does not; nor for the {n} {n|one:address|other:addresses} its delegate’s code names (probed; other functions and callers are not tried)',
	AnyoneMakesSend:
		'An address that is not the account, with no key or signature, made it send ETH through {through}: once delegated to {delegate}, its assets are anyone’s to take (probed).',
	BatchChangesSafe:
		'{n|one:A call in the batch is|other:Calls in the batch are} to the Safe’s own {names}: {n|one:it changes|other:they change} who controls the Safe or what can act for it.'
} satisfies Partial<Record<MsgKey, Template>>;

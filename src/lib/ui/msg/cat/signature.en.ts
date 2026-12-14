/**
 * The core's messages, signature: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'It is not valid JSON.',
	SigWhoSignsIt:
		'The request does not name its signer, so whether the signer is the one whose tokens or order this is, and whether proceeds go to the signer, is not determined here.',
	SigNoPracticalDeadline: 'The signature can be submitted at any time until its nonce is used.',
	SigWhichTokenThisIs: 'Its name, symbol and decimals are not read here; amounts are in raw units.',
	SigWhetherTheNonceIsCurrent:
		'The signature is usable only while the owner’s nonce at the token equals the signed one; it is not read here.',
	SigWhoTheSpenderIs:
		'Whether the spender is a known contract, or someone’s account, is not checked here.',
	SigNoPracticalDeadline2:
		'The authorization can be submitted at any time until it is used or cancelled.',
	SigWhetherTheTokenHonoursThis:
		'Whether the contract at the verifying address implements EIP-3009 as specified is decided by its code.',
	SigDataMayBeAHash:
		'The inner message is 32 bytes: it may be the hash of anything (a transaction, another message), which the request does not show.',
	SigWhatTheInnerMessageIs:
		'Its bytes are shown above; their meaning is the requester’s and is not interpreted here.',
	SigNoDeadline: 'Expiry 0: the signature can be submitted at any time until its nonce is used.',
	SigWhichTokenThisIs2: 'Its name and symbol are not read here.',
	SigWhetherTheNonceIsCurrent2: 'The holder’s nonce at the token is not read here.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 can transfer a token only if the signer has approved Permit2 on that token (an ERC-20 allowance); that is not read here.',
	SigWhetherTheNoncesAreCurrent:
		"Each signed nonce must equal Permit2's current nonce for this owner, token and spender; not read here.",
	SigWhichTokensTheseAre:
		'Names, symbols and decimals are not read here; amounts are in raw units.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 can transfer a token only if the signer has approved Permit2 on that token; not read here.',
	SigWhetherTheNonceIsUnused:
		"Permit2's nonces are single use, in any order; whether this one is used is not read here.",
	SigNothingGuaranteedInReturn:
		'Every output to the signer has a minimum of 0: a fill can pay the signer nothing.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 can transfer a token only if the swapper has approved Permit2 on that token; not read here.',
	SigWhoOwnsTheSafe: 'Whether the signer is an owner, and the Safe’s threshold, are not read here.',
	SigWhetherTheNonceIsCurrent3:
		'The Safe’s current nonce is not read here; a future nonce stays usable later.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'Code run by DELEGATECALL acts as the Safe itself. The simulation runs it once, on one block’s state; what that code does in other states, or later through what it changed, is not known.',
	SigNothingComesBackToTheOfferer:
		'No consideration item is paid to the offerer: whoever fulfils the order takes the offered items, and any payment goes to others.',
	SigWhatTheItemsAreWorth:
		'Prices are not known here: compare what the order gives with what comes back to the offerer.',
	SigWhichTokenIdsACriteriaItemCovers:
		'A criteria item matches any id under a Merkle root (or any id, for root 0); which ids is not determined here.',
	SigWhetherTheCounterIsCurrent:
		'The offerer’s counter at Seaport is not read here; raising it cancels the order.',
	SigWhetherTheItemsCanMove:
		'Seaport (or the conduit) needs the offerer’s approval for each offered token; not read here.',
	SigWhatTheAppDataSays:
		'App data is the hash of a document kept off chain; it can carry hooks run around the settlement and a partner fee. What it says is read only from a document whose hash, computed here, is the signed one (see the app data section).',
	SigWhetherTheTokensCanMove:
		'Settlement needs the owner’s approval for the sell token (to CoW Protocol’s vault relayer); not read here.',
	SigTheOrderNeverExpires: 'Its maker traits set no expiration.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'The order carries an extension or interaction calls (committed in its salt); what they do is not interpreted here.',
	SigWhetherTheTokensCanMove2:
		'The router needs the maker’s approval for the maker asset; not read here.',
	UnlimitedPermit2Allowance:
		'{spender} could transfer all of token {token} the signer holds, until the allowance expires.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:The allowance for token {token} does not expire. Expiration: {until}.|other:The allowance for token {token} lasts until {until}.}',
	SpenderCouldTakeAllOwners: '{spender} could transfer all of the owner’s tokens, now and later.',
	SpenderCouldTakeAllHolders: '{spender} could transfer all of the holder’s tokens, now and later.',
	DelegatecallRunsAsSafe:
		'The code at {to} would run as the Safe itself, with full control of its storage and assets.',
	DelegatecallReadsAsTokenCall:
		"The data is {name}, which reads as an ordinary token call, but with DELEGATECALL it is {to}'s own code that runs, as the Safe: whatever that code does with the name {name}, it can rewrite the Safe’s storage (its owners, its implementation) or move its assets.",
	ChangesTheSafeItself:
		'The transaction calls the Safe’s own {name}: it changes who controls the Safe or what can act for it.',
	OneOwnerAlone:
		'The call sets the Safe’s threshold to 1: from then on any single owner can execute anything from the Safe alone.',
	OneOwnerAloneAdded:
		'The call sets the Safe’s threshold to 1: from then on any single owner, including the one it adds ({added}), can execute anything from the Safe alone.',
	TokenSymbolDecimals: '{symbol}, {decimals} decimals',
	TokenSymbolNoDecimals: '{symbol} (no decimals reported)',
	TokenNoSymbolDecimals: 'no symbol reported, {decimals} decimals',
	TokenAnswersNeither: 'answers neither symbol() nor decimals(): maybe not a token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'unlimited',
	RawUnitsParen: '{n} (raw units)',
	AmountAtBlock: '{amount} at block {block}',
	SignedIsWholeBalance:
		'the signed amount equals the payer’s whole balance of this token at block {block}',
	BalanceUndetermined: 'not determined: the token answers no balanceOf',
	AuthorizationStateUnused:
		'unused at block {block}: authorizationState is false, so the token would accept it once',
	AuthorizationStateUsed:
		'authorizationState is true at block {block}: this nonce was used or cancelled, so the token no longer accepts this signature.',
	AuthorizationStateUnanswered:
		'The contract does not answer authorizationState(authorizer, nonce): whether this authorization was used is not determined, and the contract may not implement EIP-3009.',
	TokenNonceCurrent: 'current: {nonce} is the next the token expects',
	TokenNonceUsed:
		'The token expects nonce {nonce}; this signature’s nonce {signed} was used already, so it can no longer be submitted.',
	TokenNonceLater:
		'The token expects nonce {nonce}; this signature (nonce {signed}) becomes usable only after the earlier ones are used.',
	TokenNonceUnanswered:
		'The contract does not answer nonces(owner): it may not implement this permit.',
	DomainMatches:
		'matches the contract’s own {getter}: the domain the request signs is the one this contract checks (whether it binds a chain is the domain’s own, stated above)',
	DomainDiffers:
		'The contract’s {getter} is {theirs}, not the {computed} computed from the request: a signature over this request would not verify there (the name, version, chain or contract differ).',
	DomainUnanswered: 'The contract does not answer {getter}.',
	Permit2NotApproved:
		'The signer has not approved Permit2 on {token}: until an approval of Permit2 on that token is sent, the signature cannot move it.',
	NonceCurrent: 'current: {nonce}',
	NonceUnused: 'unused',
	Permit2NonceUsed:
		'{who} expects nonce {nonce} for this token and spender; the signed nonce {signed} can no longer be used.',
	Permit2NonceLater: '{who} expects nonce {nonce}; the signed nonce {signed} is not usable yet.',
	Permit2NonceMarkedUsed:
		'{who} has marked this signature’s nonce as used: it can no longer be used.',
	SignerNotSafeOwner:
		'{signer} is not among the Safe’s owners: the Safe does not count this signature.',
	NoGetOwners: 'The verifying contract does not answer getOwners().',
	SafeThresholdNeeded: '{n|one:{n} signature needed|other:{n} signatures needed}',
	SafeNonceCurrent: 'current: {nonce}, the next transaction to execute',
	SafeNonceAlreadyUsed:
		'The Safe’s nonce is {nonce}: a transaction with nonce {signed} was executed already, so this one can no longer be.',
	SafeNonceLater:
		'The Safe’s nonce is {nonce}: this transaction (nonce {signed}) can execute only after the ones before it.',
	NftNotOfferers:
		'{collection} #{id} belongs to {owner}, not the offerer: the order cannot be filled while it does.',
	OperatorMayMoveItems: '{operator} may move the offerer’s items of this collection',
	OperatorNotApproved:
		'The offerer has not approved {operator} on {collection}: the offered items cannot move until it does, so the order cannot be filled as it stands.',
	OperatorUnanswered:
		'{collection} does not answer isApprovedForAll: whether the items can move is not known.',
	SeaportCancelled:
		'The offerer’s counter is {counter}, not the signed {signed}: Seaport no longer accepts this order.',
	NoGetCounter: 'The verifying contract does not answer getCounter().',
	PartyNoCode: '{address}: no code at block {block}',
	PartyNoCodeSigner: '{address}: no code at block {block} (the signer)',
	PartyDelegated: '{address}: an account delegated (EIP-7702) to {delegate}',
	PartyContract: '{address}: a contract ({bytes} bytes of code)',
	CodeIsPublishedHere:
		'{name}: its code is that of the published {kind} deployment ({address}), and this is that address',
	CodeIsPublishedElsewhere:
		'{name}: its code is that of the published {kind} deployment ({address}), deployed again here',
	DeadlineInDays:
		'about {days|one:{days} day|other:{days} days} from the time of block {block} ({time}), read on chain',
	DeadlineUnderADay: 'less than a day from the time of block {block} ({time}), read on chain',
	WhatIsSignedUndetermined:
		'Not determined: the export does not say which Safe on which chain ({fields} not given), and the digest the owners sign is computed over both.',
	FieldsNotSigned:
		'{fields} {n|one:is a field|other:are fields} no type declares, so {n|one:it is|other:they are} not part of what is signed, though a page could display {n|one:it|other:them}.',
	FormatNotRecognized:
		'What this signature permits is decided by the code at {contract}: the message’s fields are shown above, but their meaning is not interpreted here.',
	FormatNotRecognizedNoContract:
		'What this signature permits is decided by the code at the contract that checks it: the message’s fields are shown above, but their meaning is not interpreted here.',
	DomainNoChainId:
		'The domain has no chainId, so the same signature is valid on every chain where the verifying contract accepts this domain.',
	DomainChainNotSigned:
		'The domain names a chain, but its type does not include chainId, so it is not signed: the same signature is valid on every chain where the verifying contract accepts this domain.',
	OrderBuysPaidElsewhere: 'What the order buys is paid to {receiver}, not to the signer.',
	OrderReceivesPaidElsewhere: 'What the order receives is paid to {receiver}, not to the signer.',
	LibraryMultiSendCallOnly:
		'The target’s code is {name} (its hash is the one safe-deployments publishes): a library Safe publishes to be DELEGATECALLed, which runs the batch’s calls one after another, each from the Safe, and refuses the whole batch if any of them is a DELEGATECALL. It runs as the Safe, so what it does is done by the Safe itself.',
	LibraryMultiSend:
		'The target’s code is {name} (its hash is the one safe-deployments publishes): a library Safe publishes to be DELEGATECALLed, which runs the batch’s calls one after another, each from the Safe. It runs as the Safe, so what it does is done by the Safe itself.',
	LibrarySignMessageLib:
		'The target’s code is {name} (its hash is the one safe-deployments publishes): a library Safe publishes to be DELEGATECALLed, which marks a message as signed by the Safe (for EIP-1271 checks), in the Safe’s storage. It runs as the Safe, so what it does is done by the Safe itself.',
	LibraryCreateCall:
		'The target’s code is {name} (its hash is the one safe-deployments publishes): a library Safe publishes to be DELEGATECALLed, which deploys a contract, with the Safe as its deployer. It runs as the Safe, so what it does is done by the Safe itself.',
	LibrarySafeMigration:
		'The target’s code is {name} (its hash is the one safe-deployments publishes): a library Safe publishes to be DELEGATECALLed, which switches the Safe to another published Safe singleton, and may set its fallback handler. It runs as the Safe, so what it does is done by the Safe itself.',
	LibrarySafeToL2Migration:
		'The target’s code is {name} (its hash is the one safe-deployments publishes): a library Safe publishes to be DELEGATECALLed, which switches the Safe to the L2 version of its singleton. It runs as the Safe, so what it does is done by the Safe itself.',
	LibraryWithBatch:
		'{library} The batch holds {n} {n|one:call|other:calls}, none a DELEGATECALL; the simulation shows what they do.',
	UnlimitedPermit2Expired:
		'The signature grants an unlimited allowance of token {token}, but that allowance expired at {at}, before the block read: nobody can transfer anything with it.',
	GrantHolds: '{meaning} This holds if {rests}.',
	GrantMeansPermit:
		'Anyone holding this signature can submit it to the token. That sets {spender}’s allowance over {owner}’s tokens to {unlimited|true:an unlimited amount|false:{amount}} (replacing any current allowance), and the spender can then transfer up to that much, at any time: the allowance itself does not expire, the deadline only limits when the signature can be submitted.',
	GrantMeansTransferAuth:
		'{receive|true:Only {to} (the payee, as the caller of receiveWithAuthorization)|false:Anyone holding it} can submit this signature to the token, which then moves {unlimited|true:an unlimited amount|false:{amount}} of its tokens from {from} to {to}, once: the nonce is then used. It can be submitted only after the “usable after” time and before the “usable before” time.',
	GrantMeansSafeMessage:
		'Once as many owners of the Safe at {safe} as its threshold sign this, the Safe answers ERC-1271 isValidSignature for the inner message as signed by the Safe: any contract that accepts the Safe’s signature of that message then acts on it. What the inner message means is not stated by it.',
	GrantMeansAuthority:
		'Anyone holding this signature can submit it to {at} ({function}), which then lets {who} act for {signer|true:the signer|false:{owner}} there: {scope}',
	GrantMeansAuthorityRevoked:
		'Anyone holding this signature can submit it to {at} ({function}), which then takes {who}’s right to act for {signer|true:the signer|false:{owner}} there away.',
	ScopeComet:
		'in Compound III (Comet; allowBySig lives in its CometExt extension) a manager may withdraw and transfer the account’s base asset and collateral, and borrow against the account (Comet’s hasPermission).',
	ScopeMorpho:
		'in Morpho Blue an authorized address may withdraw, borrow and withdraw collateral for the account (Morpho’s _isSenderAuthorized).',
	ScopeAave:
		'in Aave V3 the delegatee may borrow on the delegator’s credit, up to the amount signed (credit delegation): the debt is the delegator’s.',
	GrantMeansCancelAuth:
		'Anyone holding this signature can submit it to the token, which then marks {authorizer}’s authorization with this nonce used: it can no longer be submitted.',
	GrantMeansDaiAllowed:
		'Anyone holding this signature can submit it to the token. That sets {spender}’s allowance over {holder}’s tokens to the largest uint256 (unlimited), which the spender can use at any time.',
	GrantMeansDaiRevoked:
		'Anyone holding this signature can submit it to set {spender}’s allowance over {holder}’s tokens to 0.',
	GrantMeansPermit2Allowance:
		'Anyone holding this signature can submit it to Permit2 until the signature’s deadline. Permit2 then lets {spender} transfer up to {unlimited|true:an unlimited amount|false:{amount}} of token {token} from the signer, through Permit2, until the allowance expires; each transfer reduces it{largest|true:, except that an unlimited one is never reduced|false:}.',
	GrantMeansPermit2Transfer:
		'Only {spender} can use this signature, once, until the deadline, to transfer up to {unlimited|true:an unlimited amount|false:{amount}} of token {token} from the signer to an address it chooses: the recipient is not part of what is signed.',
	GrantMeansUniswapXRejected:
		'The reactor rejects this order as signed: {reasons}. It cannot use this signature, so nothing is transferred with it.',
	GrantMeansUniswapX:
		'Until the order’s deadline, a filler can have the reactor fill it, once: the reactor takes up to {unlimited|true:an unlimited amount|false:{amount}} of token {token} from {swapper} through Permit2 and gives it to the filler, who must, in the same transaction, pay {pays}; if any output falls short, the whole fill reverts. Within these bounds the amounts depend on when it is filled{cosigner|true: and on the cosigner|false:}.',
	UniswapXPays:
		'{unlimited|true:an unlimited amount|false:at least {amount}} of token {token} to {to}',
	UniswapXPaysNothing: 'nothing (the order has no outputs)',
	UxRejectInputAbove: 'its input’s start amount is above its end amount (IncorrectAmounts)',
	UxRejectOutputBelow: 'an output’s start amount is below its end amount (IncorrectAmounts)',
	UxRejectBothDecay: 'both its input and an output decay (InputAndOutputDecay)',
	UxRejectEndBeforeStart: 'its decay ends before it starts (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd: 'its deadline is before its decay ends (DeadlineBeforeEndTime)',
	UxRejectCurve: 'a decay curve has more than 16 points (InvalidDecayCurve)',
	UxRejectReactor: 'the order names {reactor} as its reactor, not the spender (InvalidReactor)',
	UxRejectToken: 'the signed transfer is of token {signed}, not the order’s input {input}',
	UxRejectAmount: 'the signed transfer is up to {signed}, not the order’s largest input {input}',
	UxRejectNonce: 'the signed nonce is not the order’s',
	UxRejectDeadline: 'the signed deadline is not the order’s',
	UxRejectedNotFillable:
		'{reasons^}. What the order shows is not what can execute: the reactor builds the transfer from the order and checks it, so this signature cannot be used for it.',
	GrantMeansSafeTx:
		'This signature is one owner’s approval of this exact transaction (this nonce). Once enough owners have approved it (the Safe’s threshold), anyone can execute it, and the Safe {delegate|true:delegatecalls|false:calls} {to}{data|true: with the data above|false:}{paid|true:, then pays {receiver} a gas refund: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:The offerer|false:The zone itself}, or whoever the zone {zone} approves, may fulfil the order while it is valid (a restricted order, as Seaport defines FULL_RESTRICTED and PARTIAL_RESTRICTED) and receives every offered item from the offerer, provided each consideration item is paid to its recipient in the same fulfilment.',
	GrantMeansSeaportOpen:
		'Whoever fulfils the order while it is valid (anyone: the order type does not restrict it) receives every offered item from the offerer, provided each consideration item is paid to its recipient in the same fulfilment.',
	GrantMeansCowSell:
		'Solvers can settle this order until it expires: up to {sell_amount} of {sell} (plus up to {fee} fee) is sold for at least {buy_amount} of {buy}, paid to {owner|true:the owner|false:{to}}.',
	GrantMeansCowBuy:
		'Solvers can settle this order until it expires: exactly {buy_amount} of {buy} is bought, paid to {owner|true:the owner|false:{to}}, for at most {sell_amount} of {sell} (plus up to {fee} fee).',
	GrantMeansCowKindUnknown:
		'The order’s kind is {kind}, neither sell nor buy: the settlement contract rejects it.',
	GrantMeansOneInchExtension:
		'Whoever may fill the order (see above) can, until it expires, take the maker’s asset in exchange for the taker’s; the order has an extension, which can change the amounts, so the signed rate is not a bound (see below).',
	GrantMeansOneInch:
		'Whoever may fill the order (see above) can, until it expires, take the maker’s asset in exchange for the taker’s, at the signed rate; partial fills take a proportional part unless the order forbids them.',
	RestsEip2612: 'the token implements EIP-2612 as the EIP specifies',
	RestsEip3009: 'the token implements EIP-3009 as the EIP specifies',
	RestsSafeFallbackHandler:
		'the Safe’s fallback handler is Safe’s CompatibilityFallbackHandler, as Safe publishes it',
	RestsPublishedSource: 'the contract implements this as its published source does',
	RestsDaiPermit:
		'the token implements DAI’s permit (allowed: the largest uint256, else 0; expiry 0: no expiry)',
	RestsPermit2Allowance: 'the verifying contract is Permit2, as published (AllowanceTransfer)',
	RestsPermit2Signature: 'the verifying contract is Permit2, as published (SignatureTransfer)',
	RestsNotPermit2:
		'the verifying contract behaves as Permit2 does, which is not the case here (see the risks)',
	RestsUniswapX:
		'the spender is UniswapX’s {reactor} as published, at the address UniswapX lists for chain {chain} (Elume’s list; that the code there is this reactor is not checked here){canonical|true:|false:, and the verifying contract behaves as Permit2 does, which is not the case here (see the risks)}',
	RestsSafeVersion: 'the Safe at the verifying address is a Safe 1.1.1 or later, as published',
	RestsSeaport: 'the verifying contract is Seaport, as published',
	RestsNotSeaport:
		'the verifying contract behaves as Seaport does, which is not the case here (see the risks)',
	RestsCow:
		'the verifying contract is CoW Protocol’s settlement contract, as published (GPv2Order)',
	RestsNotCow:
		'the verifying contract behaves as CoW Protocol’s settlement contract does, which is not the case here (see the risks)',
	RestsOneInch:
		'the verifying contract is 1inch’s router and its maker traits are laid out as the protocol’s published MakerTraitsLib says (read from its source, not checked against the deployed code)',
	RestsNotOneInch:
		'the verifying contract behaves as 1inch’s router does, which is not the case here (see the risks)',
	OrderPaysTheOfferer:
		'For the {n} {n|one:item|other:items} it gives, the order pays the offerer {back}, as signed. Prices are not known here: compare what the items are worth with that.',
	SigDeadlineFarOff:
		'The signature’s deadline is {time}: until then it can be submitted at any time, until its nonce is used.',
	CancelPermitNonce:
		'Until it is submitted, this signature can be used up to its deadline. Setting the allowance to 0 does not cancel it: that leaves the owner’s permit nonce as it is, and the signature can still be submitted afterwards. Only using that nonce up cancels it: submitting another permit of the owner for the same nonce (EIP-2612 and DAI define no function that cancels a permit).',
	CancelPermit2Allowance:
		'Until it is submitted, this signature can be used up to its deadline. Revoking the Permit2 allowance (approve to 0, or lockdown) does not cancel it: neither changes the nonce it is signed for, and submitting it afterwards sets the allowance again. Permit2’s {function}, sent from the signer’s account, cancels it by moving that nonce on.',
	CancelPermit2Unordered:
		'Until it is used, this signature can be used up to its deadline, whatever allowance is revoked. Permit2’s {function}, sent from the signer’s account, cancels it by marking its nonce used.',
	SafeModuleActsAlone:
		'The call enables {module} as a module of the Safe: from then on that address can execute any transaction from the Safe (execTransactionFromModule), moving anything it holds, without any owner’s signature, until the module is disabled.',
	UxEveryOutputToOthers: 'Every output pays another address, none the signer: {outputs}.',
	UxOutputTo: 'at least {amount} of token {token} to {to}',
	FormatNotContractDetail:
		'The message has {what}’s format, but its domain names {at}, not {what}’s canonical contract. Only the code at {at} decides what this signature does there.',
	RecipientNotSigned:
		'The spender ({spender}) decides where the tokens go when it uses the signature.',
	WitnessSigned: 'a {kind}, shown in the message above',
	WitnessNotInterpreted:
		'The witness ({kind}) is signed along with the transfer; what it commits to (an order, its outputs, its recipients) is decided by the spender’s code and is not interpreted here.'
} satisfies Partial<Record<MsgKey, Template>>;

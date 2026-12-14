/**
 * The shell's English for each message id (core round 24): the reader's English, with the shell's
 * own formats for the slots (`render.ts`). It keeps the core template's meaning exactly — what was
 * read, what was not checked, whose claim it is, what is undetermined — and names the same slots
 * (`msg.spec.ts` compares them). A quote slot is shown in quotation marks by the renderer: a
 * template does not add its own.
 */
import type { Templates } from './types.ts';
import { EN_CONTRACTS } from './cat/contracts.en.ts';
import { EN_SIMULATION } from './cat/simulation.en.ts';
import { EN_REPORT } from './cat/report.en.ts';
import { EN_BASIS } from './cat/basis.en.ts';
import { EN_TITLES } from './cat/titles.en.ts';
import { EN_ROWS } from './cat/rows.en.ts';
import { EN_SIGNATURE } from './cat/signature.en.ts';
import { EN_FIELDS } from './cat/fields.en.ts';

export const EN = {
	...EN_CONTRACTS,
	...EN_SIMULATION,
	...EN_REPORT,
	...EN_SIGNATURE,
	...EN_ROWS,
	...EN_BASIS,
	...EN_TITLES,
	...EN_FIELDS,
	// --- The request ---
	MethodNotStated: 'not stated: the request has no JSON-RPC envelope',
	EnvelopeReadAsBatch:
		'none: read as the parameters of wallet_sendCalls (a batch of calls, EIP-5792), because it has {fields}',
	UnknownObjectFields:
		'The object has no "method", and it is neither a transaction ({{"to", "data", "value", …}}), a batch of calls (wallet_sendCalls: {{"calls", …}}), EIP-712 typed data ({{"types", "primaryType", "domain", "message"}}), an ERC-4337 user operation ({{"sender", "nonce", "callData", …}}) nor a Safe transaction as Safe exports it. Its fields: {fields}.',
	ChosenChainDiffers:
		'The request names chain {request}; you chose chain {chosen}. It is read and simulated on chain {request}, where the wallet would send it.',
	// --- Batches of calls (EIP-5792) ---
	BatchNoCalls: 'The batch has no calls: “calls” is empty.',
	BatchCallsNotList: '“calls” must be a list of calls.',
	BatchCallNotObject: 'Call {call} is not an object with “to”, “data” or “value”.',
	BatchCallEmpty:
		'Call {call} has neither a recipient (“to”) nor data (“data”): there is nothing to send.',
	BatchAtomicNotBool: '“atomicRequired” must be true or false.',
	BatchChainsDiffer:
		'The calls name different chains ({first} and {second}); one request is sent on one chain.',
	BatchUnknownField:
		'It has “calls”, like a batch of calls (wallet_sendCalls), but also “{field}”, which a batch does not have.',
	BatchPreparedCalls:
		'It has “calls” and “key”: that is ERC-7836’s wallet_prepareCalls, which prepares calls to be signed later; Elume does not read it yet.',
	BatchAtomic:
		'The wallet must run all {n} calls together: either all take effect or none does, with nothing else in between.',
	BatchNotAtomic:
		'The wallet may send the {n} calls one by one: if one fails, the ones before it may already have taken effect.',
	BatchAtomicityNotStated: 'The request does not say whether the calls must run together.',
	BatchExecutionUndetermined:
		'How the wallet runs the batch (as one transaction through the account’s own code, or as several transactions) is up to the wallet and the account, not this request.',
	BatchVersionUnknown:
		'{version}: not a version Elume knows (1.0, 2.0.0); its fields are read as in 2.0.0',
	CapabilityPaymaster:
		'Someone else may pay the fee: the request asks the wallet to use the paymaster at {host} (ERC-7677). Who pays, and on what terms, is between the wallet and that service; it is not simulated.',
	CapabilityPaymasterNoHost:
		'Someone else may pay the fee: the request asks the wallet to use a paymaster (ERC-7677). Who pays, and on what terms, is between the wallet and that service; it is not simulated.',
	CapabilityOptional:
		'The request asks for the wallet feature {name}, marked optional: a wallet without it may ignore it.',
	CapabilityRequired:
		'The request requires the wallet feature {name}: a wallet that does not support it must refuse the whole request (EIP-5792). What the feature does is not modelled here.',
	BatchRunInOrder: 'The calls are simulated in order; each sees what the ones before it changed.',
	BatchRunAccountNoCode:
		'Run as {n} transactions sent by the account, in order; in each call the sender (msg.sender) is the account. To run them together, a wallet has to upgrade this account first (EIP-7702); that upgrade is not in this request and is not simulated.',
	BatchRunAccountDelegated:
		'The account runs code delegated to {delegate}. The calls are run as sent by the account directly; that code, which the wallet would run them through, is not run and can add checks or effects not shown here.',
	BatchRunAccountContract:
		'The account is a contract (a smart account). The calls are run as if it sent each one itself; in reality its own code runs them and can add checks, fees or effects not shown here.',
	BatchRunAccountNotRead:
		'Each call is run as sent by the account itself, in order (msg.sender and tx.origin are the account). Whether the account is a plain account, a delegated one or a contract was not read: a smart account, or a wallet using EIP-7702, runs a batch through code that can add checks or effects not shown here.',
	BatchCapabilitiesNotRun: 'The wallet features the request asks for ({names}) are not run.',
	RunStoppedInBuiltin:
		'The run stopped inside {address}, whose code on this network stands in for a built-in function Elume does not run. Neither a success nor a failure can be shown, so no effects are.',
	RunStoppedInNamedBuiltin:
		'The run stopped inside {address}, which on this network is {builtin}: a built-in function Elume does not run. Neither a success nor a failure can be shown, so no effects are.',
	RunStoppedAtReservedAddress:
		'The run called {address}, which has no code and is no Ethereum precompile: on this network it may be a built-in function, which Elume does not run. Neither a success nor a failure can be shown, so no effects are.',
	RunUsedAbsentOpcode:
		'The run executed {opcode}, which this network does not have; Elume ran it as Ethereum does. Neither a success nor a failure can be shown, so no effects are.',
	RunReadUnknownValue:
		'The run read {opcode}, whose value on this network Elume does not know. Neither a success nor a failure can be shown, so no effects are.',
	RunOutcomeInconclusive: 'inconclusive: neither a success nor a failure',
	RunOutcomeNotRun: 'not run: an earlier call did not succeed',
	RunOutcomeSucceeds: 'succeeds',
	RunUsedOpcodeNotModelled:
		'The run executed {opcode} with value, which this network checks and logs its own way; Elume does not model that. Neither a success nor a failure can be shown, so no effects are.',
	RunReadL1BlockHash:
		'The run read BLOCKHASH, which on this network answers with Ethereum’s block hashes as ArbOS keeps them; Elume does not model that. Neither a success nor a failure can be shown, so no effects are.',
	RunUsedMissingNativeCoin:
		'The run moves or reads native coin, which this network does not have: it refuses value transfers and reads every balance as 0. Neither a success nor a failure can be shown, so no effects are.',
	RunPrecompileInputTooLarge:
		'The run gave precompile {address} {length} bytes of input, more than this network accepts there ({max} bytes): it may fail on chain where Elume’s run does not. Neither a success nor a failure can be shown, so no effects are.',
	RunValueRefused:
		'The run moves native USDC to or from {address}, which this network refuses (address zero, or an account on its blocklist). Neither a success nor a failure can be shown, so no effects are.',
	RunBelowReserve:
		'The run leaves {address} with less than 10 MON after spending its MON, which Monad’s reserve-balance rule can revert. Neither a success nor a failure can be shown, so no effects are.',
	RunGasAboveUnconfirmedCap:
		'The request gives {gas} gas, more than the {cap} Elume assumes this network allows in one transaction, a limit not confirmed against its sources: whether the network refuses it is not known. Neither a success nor a failure can be shown, so no effects are.',
	NetworkRules:
		'{network}’s own rules at this block, as Elume’s table has them: {fork}, on Ethereum’s {spec} rules. Not modelled here: {gaps}.',
	NetworkRulesComplete:
		'{network}’s own rules at this block, as Elume’s table has them: {fork}, on Ethereum’s {spec} rules. Nothing the table lists as different is left out.',
	NetworkRulesReplayed:
		'{network}’s own rules at this block, as Elume’s table has them: {fork}, on Ethereum’s {spec} rules. {n} sampled transactions of the network’s, replayed against its own traces (November 2026), each gave the chain’s status, execution gas, logs and state changes, fees aside. Not modelled here: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'{network}’s own rules at this block, as Elume’s table has them: {fork}, on Ethereum’s {spec} rules, with the network’s native-coin built-ins run here. {n} of its transactions (whole blocks, sampled in November 2026), replayed against the chain’s receipts, each gave the chain’s status, gas used and logs, and every account’s native balance at the end of its block matched, fees aside. Not modelled here: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'{network}’s own rules at this block, as Elume’s table has them: {fork}, on Ethereum’s {spec} rules, with the network’s native-coin built-ins run here by the code replayed against the testnet’s receipts only, not this network’s. Not modelled here: {gaps}.',
	NetworkRulesUnknown:
		'Ethereum’s current rules ({fork}, on {spec}): Elume does not know the rules of chain {chain}, so where they differ (gas costs, fees, built-in functions, what block values read) the outcome shown may not be what that network does.',
	NetworkRulesUnknownAtBlock:
		'Ethereum’s current rules ({fork}, on {spec}): Elume’s table has {network}’s rules only from a later block, so where they differ the outcome shown may not be what that network did.',
	RulesUnconfirmed:
		'Not confirmed against {network}’s own sources, so the run may differ from the chain in: {items}.',
	// --- Pieces other sentences embed ---
	InCode: '{ident}',
	// --- ERC-7730 rendering ---
	DescriptorInRegistry: '{path} in the official registry',
	DescriptorInRegistryViaImplementation:
		'{path} in the official registry, bound to the proxy’s implementation (see the contract check)',
	DescriptorNoneFoundNoReason: 'none found',
	DescriptorNoneForAddress: 'none found: no descriptor for chain {chain} and address {address}',
	DescriptorNoneUnsupportedDomain:
		'not looked up: descriptors are looked up only for EIP-712 messages whose domain has chainId and verifyingContract',
	RenderedWithErc20Template:
		'The registry has no descriptor for this contract, but the function selector is an ERC-20 one, so the arguments are shown as an ERC-20 call. A selector is only 4 bytes: whether this contract behaves like a standard token is not confirmed.',
	TemplateSaysWithFields:
		'“{intent}”, with the fields below: the arguments decoded as the ERC-20 function the selector names. The contract’s code decides what the call really does.',
	TemplateSays:
		'“{intent}”: the arguments decoded as the ERC-20 function the selector names. The contract’s code decides what the call really does.',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”, with the fields below. This is the descriptor author’s account, mapped onto the request’s arguments; it is not derived from the contract’s code, though an auditor you trust attested the descriptor.',
	DescriptorSaysAttested:
		'“{intent}”. This is the descriptor author’s account, mapped onto the request’s arguments; it is not derived from the contract’s code, though an auditor you trust attested the descriptor.',
	DescriptorSaysWithFields:
		'“{intent}”, with the fields below. This is the descriptor author’s account, mapped onto the request’s arguments; it is not derived from the contract’s code and no auditor you trust has attested it.',
	DescriptorSays:
		'“{intent}”. This is the descriptor author’s account, mapped onto the request’s arguments; it is not derived from the contract’s code and no auditor you trust has attested it.',
	NamesShownForAddresses:
		'Token names and symbols come from the tokens’ own contracts, and ENS names from reverse records checked forward: a contract can call itself anything. The address is shown next to each name.',
	DescriptorAttested:
		'{auditor} attested this descriptor (UID {uid}): the signature recovers to the auditor, covers the hash of the descriptor as rendered here, and is not revoked on EAS',
	NoTrustedAuditors:
		'No auditor is set in your settings, so whether anyone vouches for this descriptor was not checked. Treat the rendering as a preview: add an auditor’s address to check its attestations.',
	DescriptorKeyDiffers:
		'Its format key is {key}, the verified ABI’s function is {abi}: the same selector with other types, so the descriptor shows these bytes as something they are not.',
	RenderingMisreads:
		'{path}: the descriptor engine read {shown}, a strict decoding reads {strict}.',
	UnshownArgumentsInMessage:
		'{paths} {n|one:is|other:are} in the message but neither shown nor marked hidden by the descriptor.',
	UnshownArgumentsInCall:
		'{paths} {n|one:is|other:are} in the call but neither shown nor marked hidden by the descriptor; the decoded arguments in the contract check show every one.',
	CoverageButTrailing:
		'every argument of the {whole} is shown or marked hidden by the descriptor; the {bytes} bytes after them are shown by no rendering',
	TrailingBytesNoRendering:
		'{bytes} bytes of the calldata follow every argument the rendering reads: the code at the address can read them, and nothing here shows what they hold.',
	CoverageComplete: 'every argument of the {whole} is shown or marked hidden by the descriptor',
	HiddenOnPurpose:
		'{paths}: marked never visible by the descriptor’s author, who judged them not worth showing.',
	// --- Cards: code, sources, names, profiles ---
	CardHasCode: '{address}: has code',
	CardNoCode: '{address}: no code',
	HasCode: 'has code',
	NoCode: 'no code',
	SourcesReproduced: 'sources reproduced here',
	ChannelServesSources: '{channel} serves verified sources',
	NoVerifiedSources: 'no verified sources found',
	SourcesNotCheckedNoCode: 'sources not checked: no code at the address',
	SourcesNotCheckedUnreadable: 'sources not checked: the code could not be read',
	SourcesNotCheckedDelegated:
		'sources not checked: an account delegated to {delegate} (its code is the delegation designator 0xef0100…): the delegate’s sources are on its own card',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'not asked: Elume knows no explorer for this chain',
	ProfileAskedNoAnswerYet: 'asked ({url}), no answer yet',
	ProfileAnswered: 'answered ({url})',
	ProfileAskedNoUsableAnswer: 'asked ({url}), no usable answer',
	ProfileAskedHttp: 'asked ({url}), no usable answer: HTTP {status}',
	// --- Lists ---
	OnBlockList:
		'this address is on {title}, a block list published by {publisher} (its entry: {entry})',
	TokenListNamesTokenWithDecimals:
		'{publisher}’s list {title} names this address as the token {token} ({decimals} decimals)',
	TokenListNamesTokenWithDecimalsS:
		'{publisher}’ list {title} names this address as the token {token} ({decimals} decimals)',
	TokenListNamesToken: '{publisher}’s list {title} names this address as the token {token}',
	TokenListNamesTokenS: '{publisher}’ list {title} names this address as the token {token}',
	AllowListNames: '{publisher}’s list {title} names this address as {entry}',
	AllowListNamesS: '{publisher}’ list {title} names this address as {entry}',
	OnNoList: 'not on any list',
	ListNotLoaded: 'not checked: {title} could not be loaded ({why})',
	ListNotFetchedYet: 'not fetched yet',
	ListNotFetchedForChain: 'not fetched for chain {chain}',
	ListTooManyEntries: 'more than {n} entries',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: over the size cap',
	ListFileNotJson: '{file}: not JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Digests ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo: 'the calldata (to {to}), {bytes} bytes',
	CoversCalldataCreation: 'the calldata (a contract creation), {bytes} bytes',
	CoversCallTo: 'call {n} (to {to}), {bytes} bytes',
	CoversCallCreation: 'call {n} (a contract creation), {bytes} bytes',
	CoversTypedData: 'the typed data',
	CoversMessage: 'the message, {bytes} bytes',
	// --- Times ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate: '{time} ({unix}, the largest uint{bits}: a date, not never)',
	TimeNeverLargest: 'never (the largest uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): never, in practice',
	TimeBeyond9999: '{n}, beyond the year 9999: never, in practice',
	// --- What a call grants, by its selector ---
	RawUnitsUnlimitedInEffect: '{n}, unlimited in effect (2^128 raw units or more)',
	RawUnits: '{n} raw units',
	ExpiresEndOfBlock: 'the end of the block it is set in (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At: '{address} (with Permit2’s functions, but not Permit2’s canonical address)',
	DelegateScopeComet:
		'in Compound III (Comet; allow lives in its CometExt extension) a manager may withdraw and transfer the account’s base asset and collateral, and borrow against the account (Comet’s hasPermission).',
	DelegateScopeMorpho:
		'in Morpho Blue an authorized address may withdraw, borrow and withdraw collateral for the account (Morpho’s _isSenderAuthorized).',
	DelegateScopeAave:
		'in Aave V3 the delegatee may borrow on the delegator’s credit, up to the amount signed (credit delegation): the debt is the delegator’s.',
	DelegateScopeUnknown:
		'what a delegate may do there (borrow, redeem, move positions) is up to its code.',
	SetsAllowance:
		'Sets the allowance of {spender} over the sender’s tokens at {contract} to {amount}: it can then transfer them, at any time, until the allowance is spent or revoked.',
	RaisesAllowance:
		'Raises the allowance of {spender} over the sender’s tokens at {contract} by {amount}: it can then transfer them, at any time, until the allowance is spent or revoked.',
	ApprovesCollection:
		'Lets {operator} transfer every token the sender holds at {contract}, now and later, until revoked.',
	MakesOwner:
		'Makes {owner} the owner of {contract}: whatever the owner may do there (upgrade it, set its parameters, move what it holds) is up to its code.',
	PointsAtNewCode:
		'Points {contract} at new code, {code}: from then on that code decides what {contract} does.',
	MakesAdmin: 'Makes {admin} the admin of {contract}, who can upgrade it.',
	CreditDelegation:
		'Lets {delegatee} borrow up to {amount} of this debt token’s asset on the sender’s credit (Aave V3 credit delegation, approveDelegation on {contract}, as Aave’s DebtTokenBase defines it): the debt is the sender’s, the borrowed assets go to the delegatee.',
	SubmitsDelegateSignature:
		'Submits {owner}’s signature letting {who} act for that account at {contract} ({function}): {scope}',
	GrantsDelegate: 'Lets {who} act for the sender at {contract} ({function}): {scope}',
	GrantsRole: 'Gives {who} the role {role} at {contract}: what the role allows is up to its code.',
	SendsRawUnits: 'Sends {n} raw units of the token at {contract} to {recipient}.',
	SetsAllowanceByPermit:
		'Sets the allowance of {spender} over {senders|true:the sender’s|false:{owner}’s (not the sender’s)} tokens at {contract} to {amount}, with a permit {owner} signed ({usable}): it can then transfer them, at any time, until the allowance is spent or revoked.',
	SetsAllowanceByDaiPermit:
		'Sets the allowance of {spender} over {senders|true:the sender’s|false:{owner}’s (not the sender’s)} tokens at {contract} to {amount}, with a permit {owner} signed ({usable}; DAI’s allowed permit, unlimited): it can then transfer them, at any time, until the allowance is spent or revoked.',
	UsableAnyTimeDai: 'usable at any time: DAI’s expiry 0 never expires',
	UsableUntil: 'usable until {time}',
	SelfPermit:
		'Has {contract} submit the sender’s signed permit (selfPermit) to the token at {token}: {contract}’s allowance over the sender’s tokens there becomes {amount}, until spent or revoked.',
	SelfPermitIfNecessary:
		'Has {contract} submit the sender’s signed permit (selfPermit) to the token at {token}: {contract}’s allowance over the sender’s tokens there becomes {amount}, until spent or revoked (IfNecessary: only if the allowance is below that already; otherwise nothing is submitted and the allowance stays as it is).',
	Permit2Approves:
		'Lets {spender} move up to {amount} of the sender’s tokens at {token} through {permit2}{until|TimeNeverLargest:; expiration: {until}|other:, until {until}}. Permit2 moves a token only where the sender has approved Permit2 on it.',
	Permit2SubmitsPermit:
		'Submits a permit {owner} signed ({deadline|TimeNeverLargest:expiration: {deadline}|other:usable until {deadline}}) to {permit2}: {spender} may then move, of {senders|true:the sender’s|false:{owner}’s (not the sender’s)} tokens, {allowances}. Permit2 moves a token only where its owner has approved Permit2 on it.',
	UpToAtUntil:
		'up to {amount} at {token}{until|TimeNeverLargest:; expiration: {until}|other: until {until}}',
	Permit2MovesUnderAllowances:
		'Has {permit2} move {moves}, under the allowances Permit2 holds for the caller.',
	Permit2MovesBySignature: 'Has {permit2} move {moves}, with a signature its owner signed.',
	MovesFromSender: '{amount} of the token at {token} from the sender to {to}',
	MovesFrom: '{amount} of the token at {token} from {from} to {to}',
	MovesAt: 'Moves {what} from {from} to {to} at {contract}.',
	AmountOfTokenId: '{n} of token id {id}',
	TokenId: 'token id {id}',
	RawUnitsOrTokenId: '{id} raw units (or token id {id})',
	BySelector:
		'{what} The function is identified by its 4-byte selector as {signature}; another function could share it, and its contract’s code decides what it does.',
	InCallsBySelector:
		'In {path}: {what} The function is identified by its 4-byte selector as {signature}; another function could share it, and its contract’s code decides what it does.',
	InnerCall: 'inner call {n} ({signature})',
	// --- The request's shape ---
	AddressIfIncluded: '{address} (if the transaction is included)',
	CreateAddressNoSender: 'unknown: the request names no sender',
	CreateAddressNoNonce: 'unknown: it depends on the nonce, which the request leaves to the wallet',
	PlainTransferByShape:
		'There is no calldata, so no function is named. If the recipient is a contract, its receive or fallback code still runs; this has not been checked.',
	CallsFunctionOn:
		'Calls function {selector} on {to}. The contract check below identifies the function and decodes its arguments where it can; the ERC-7730 section shows how a descriptor describes them, where one exists.',
	CallsFunctionOnRecipient:
		'Calls function {selector} on the recipient. The contract check below identifies the function and decodes its arguments where it can; the ERC-7730 section shows how a descriptor describes them, where one exists.',
	CallWithoutSelector:
		'The calldata is shorter than 4 bytes, so it names no function; the recipient’s fallback code would receive it.',
	DeploymentInitCode:
		'There is no recipient, so the calldata is used as init code for a new contract. What that contract does has not been examined.',
	// --- The summary ---
	NotReducedToItems:
		'It is not reduced to the summary’s items: the full report below says what is known about it.',
	ItemsFromRequestData:
		'The simulation does not show it, so the items here are what the request’s data names, not what running it shows.',
	BackNotSplitPerItem:
		'The order gives {given} items together for one item paid to the offerer: what comes back is not split between what is given, so it is listed in the order above, not with each item here.',
	// --- Signatures ---
	TokenHonoursPermitUnchecked:
		'Whether the contract at the verifying address implements EIP-2612 as specified is not checked; its code decides.',
	// --- Allowances a run draws on ---
	OnlyLosesAssets:
		'In the observed state {account} only loses assets (gas aside). A payment or a gift looks like this, and so does a request that sends them somewhere the signer did not mean them to go: check where they go.',
	AllowanceLeftNotDetermined:
		"{owner} gave {spender} an allowance over {token} in this run, and {spender} then moved those tokens: what is left of it is not determined, as the token's allowance() does not answer after the calls.",
	// --- Contract checks ---
	SelectorNotInAbi:
		'Selector {selector} is not in the ABI above. The call may reach code this check did not identify (a custom proxy, or a fallback function).',
	NotAContract:
		'The RPC returned no code at this address at the block read: no function runs there now and the calldata is only data; code can still be deployed there later. Nothing else was looked up.',
	// --- What the simulation does not model ---
	SafeExecViaExecTransaction:
		'Run as the signer calling the Safe’s execTransaction, so the Safe’s own code makes the call as on chain (msg.sender is the Safe; a DELEGATECALL runs the target’s code in the Safe’s own context). The signer stands in for whoever executes it: tx.origin and execTransaction’s caller are the signer here, and a guard that restricts executors can decide differently for another one. It sends no ETH along: an executor who does adds to what the Safe holds for the call.',
	ApprovalsAsApprovedHashes:
		'The owners’ approvals are supplied as Safe’s approved-hash signatures (v = 1); the real transaction carries their own signatures. The Safe’s checks treat both alike; a guard that inspects the signature bytes sees different bytes here.',
	SafeExecDirect:
		'Run as the Safe calling the target directly: msg.sender is the Safe, as on chain; tx.origin is the Safe here rather than whoever executes it. Not run: the owners’ signatures and the threshold, the nonce check, a guard’s checks before and after the call, and any gas refund (gasPrice). The Safe’s code itself is not run either; the call is made as Safe 1.3.0 and 1.4.1 make it (their published source).',
	NewContractNotExamined:
		'Its code is shown by size only: what it does, and whether it matches any published source, is not checked here.',
	UserOpExecutionContext:
		'The account is called by the EntryPoint (msg.sender, as for a real operation), but tx.origin is the EntryPoint here rather than the bundler, and callGasLimit is not applied.',
	RunThroughEntryPoint:
		'Sent as a bundler sends it: handleOps with this one operation, from a stand-in bundler that is also its beneficiary, so the EntryPoint’s validation (signature, nonce, prefund, paymaster), execution and postOp run as on chain. Gas is priced with no base fee here, so the fees it pays differ; a bundler’s other operations in the same bundle are not run.',
	RefusedThenRunDirectly:
		'The EntryPoint refused this operation (see Validation): sent as it is, it would not execute, unless what failed here is something only a bundler supplies. What is shown is the account’s call run directly, without validateUserOp, prefund or paymaster: what the call would do if it were executed, not what sending this operation does.',
	FailingOperationStillIncluded:
		'When the account’s call reverts, the EntryPoint still includes the operation and the account (or its paymaster) still pays its fees; only the call’s effects are undone.',
	// --- A transaction entered by its hash or a link ---
	RpcYours: 'the custom RPC ({host})',
	RpcRelay: 'Elume’s relay',
	RpcPublic: 'the public RPC {host}',
	NetworkById: 'chain {id}',
	LinkTestnet:
		'{host} is {network}, a test network Elume does not run. Its transactions are not looked up on any other network.',
	LinkUserOperation:
		'{host} links to an ERC-4337 user operation: its hash is not a transaction’s, and Elume does not look up user operations yet. To explain the bundle that carried it, paste that transaction’s hash.',
	LinkSafeTransaction:
		'{host} links to a Safe transaction: its hash is Safe’s own, not a transaction on chain, and Elume does not look these up yet. Paste the request to sign it, or the hash of the transaction that executed it.',
	LinkNetworkNotRun: '{host} names chain {chain}, a network Elume does not run.',
	LinkNotATransaction:
		'{host} is an explorer Elume knows, but this page is not a transaction’s: paste a link to one transaction (…/tx/0x…), or its hash.',
	LinkHostUnknown:
		'The link’s site, {host}, is not one Elume knows: its network is not taken from it.',
	LinkNamesNoNetwork: 'The link ({host}) names no network.',
	LinkUnknownNetwork:
		'The link ({host}) names the network {name}, which Elume does not know by that name: its network is not taken from it.',
	TxProbing:
		'Looking up transaction {hash} through Elume’s relay on the {n} networks it serves ({answered} answered so far)…',
	TxFetching: 'Looking up transaction {hash} on {network}…',
	TxNotFound:
		'No transaction with hash {hash} on {network}: {rpc} answered that it has none. It may be on another network, not yet seen by this node, dropped or replaced (a mempool’s view, which no node keeps as a fact), or not a transaction’s hash at all: a user operation’s, a Safe transaction’s, a message’s or a block’s.',
	TxNotFoundMaybeUserOperation:
		'{host} also shows ERC-4337 user operations by their hash on its transaction pages: this may be one, and Elume does not look user operations up yet.',
	TxIsBlockHash: 'This is the hash of block {block} on {network}, not of a transaction.',
	TxNotOnRelay:
		'Elume’s relay found no transaction with this hash on the {n} networks it serves ({networks}). Choose the network to look on: it is asked there, by its RPCs.',
	TxRelayIncomplete:
		'Elume’s relay answered for {answered} of the {n} networks it serves and found no transaction with this hash on those; {unanswered} did not answer. Choose the network to look on.',
	TxOnSeveral:
		'A transaction with this hash is on {n} networks: {networks}. The same hash can really be on several (a transaction signed without a chain ID, replayed; a keyless deployment): choose which one to explain.',
	TxLookupFailed: 'Transaction {hash} could not be read on {network}: {why}',
	TxNotRequestDeposit:
		'A deposit the chain made from L1 (type {kind}): no one signed it on this chain, so there is no request to explain. Only its receipt is shown.',
	TxNotRequestSystem:
		'A transaction the chain made itself (type {kind}): no one signed it, so there is no request to explain. Only its receipt is shown.',
	TxNotRequestTempo:
		'A Tempo transaction (type 0x76: a batch of calls with its own fee rules), which Elume does not rebuild yet: only its receipt is shown.',
	TxNotRequestUnknown:
		'A transaction of type {kind}, which Elume does not rebuild: only its receipt is shown.',
	TxNotRebuilt: 'The transaction as {rpc} returned it cannot be rebuilt into a request: {why}',
	MinedSucceeded: 'Succeeded: in block {block}, transaction {position} of {count}, at {time}.',
	MinedFailed:
		'Failed (reverted): in block {block}, transaction {position} of {count}, at {time}. A reverted transaction changes nothing but the sender’s nonce and balance (the fee).',
	MinedReceiptUnread:
		'In block {block}, transaction {position} of {count}, at {time}; its receipt could not be read, so whether it succeeded is not known: {why}',
	MinedPending:
		'Not in a block yet, as {rpc} answered (its latest block {head}). It is explained as if sent now.',
	MinedFee: 'Fee paid: {fee} ({gas} gas at {price} per gas).',
	MinedFeeL1: 'Fee paid: {fee} ({gas} gas at {price} per gas, and an L1 data fee of {l1}).',
	MinedConfirmations: '{n} blocks after it, as of block {head}.',
	MinedFrom: 'As {rpc} answered: the transaction and its receipt.',
	MinedSenderIsCoinbase:
		'The sender {sender} is also this block’s fee recipient (its coinbase), per the block’s header.',
	MinedPre155:
		'Signed without a chain ID (before EIP-155): it is valid on any network that accepts it; this is the network it was found on.',
	MinedRebuilt:
		'The request below is rebuilt from transaction {hash} as {rpc} returned it: its sender, recipient, value, data, gas limit and nonce, and its access list, blob hashes and authorizations where it has them.',
	MinedArbitrumGas:
		'The rebuilt gas limit is the transaction’s {limit} less the {l1} gas the receipt says went to L1 data: what execution had.',
	MinedBundle:
		'This transaction is a bundle of {n} user operations (ERC-4337 handleOps): what is explained below is the bundler’s call. To explain one operation, its own request is needed; looking one up by its hash is not supported yet.',
	MinedFeeNotIncluded: 'The re-run’s balances leave out the fee: the fee paid is the receipt’s.',
	MinedFeeNotIncludedBlob:
		'The re-run’s balances leave out the gas fee (the fee paid is the receipt’s), but include the blob fee, which the run charges.',
	MinedLaterNotChecked:
		'What it left in place is the re-run’s, just before it was mined; whether it is still in force today is not checked here.',
	MomentBeforeApplied:
		'Re-run just before this transaction: the state after block {parent}, with the {n} transactions before it in block {block} applied, from {rpc}’s trace of the block.',
	MomentBeforeFirst:
		'Re-run just before this transaction, the first in block {block}: the state after block {parent}, with nothing before it to apply.',
	MomentBeforeNotApplied:
		'Re-run at the start of block {block}, not just before this transaction: what the {n} transactions before it in that block changed is not applied ({why}).',
	MomentBeforeUnread: 'The state just before this transaction could not be read: {why}',
	MomentNow: 'Re-run on the latest state (block {block}) as if the same call were sent now.',
	NowPreface:
		'This transaction is already mined (block {block}; on chain it {status}). Its nonce {nonce} is used, so it cannot be sent again as it is; this run ignores the nonce and runs only its call. A call that worked once can fail when repeated: an order already filled, a signature or nonce already used, a deadline or block time passed.',
	NowPrefaceNext:
		'This transaction is already mined (block {block}; on chain it {status}). Its nonce {nonce} is used (the sender’s next is {next}), so it cannot be sent again as it is; this run ignores the nonce and runs only its call. A call that worked once can fail when repeated: an order already filled, a signature or nonce already used, a deadline or block time passed.',
	NowAuthorizations:
		'Its {n} authorizations were signed for nonces now used: the protocol skips such authorizations, so the run does not apply them as the original did.',
	MinedOriginal: 'The original {status} on chain (receipt).',
	RerunAgrees: 'The re-run {status}, as the transaction did on chain (receipt).',
	RerunNotReproduced:
		'On chain it {chain}; the re-run here {run}: the re-run does not reproduce this transaction, so what it moved is not shown as what happened.',
	RerunGasSame: 'Gas {gas}, the same as the receipt’s.',
	RerunGasDiffers:
		'Gas differs: {run} here, {chain} on chain. The state or the rules here are not exactly the chain’s, so the re-run is not exact.',
	RerunGasNotCompared: 'The gas is not compared with the receipt’s: {why}.',
	NetworkByIdListed: 'chain {id}',
	ListNoEntriesForChain:
		'loaded, with no entries for chain {chain}: nothing on it is checked there',
	DelegateScopeVenus:
		'in Venus an approved delegate may borrow for the account, the debt the account’s and the funds paid to the delegate (borrowBehalf), and redeem the account’s supplied assets, paid to the delegate (redeemBehalf, redeemUnderlyingBehalf): it can take the collateral and leave the account the debt (Venus’s market code checks comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;

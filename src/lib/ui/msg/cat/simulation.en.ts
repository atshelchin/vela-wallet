/**
 * The core's messages, simulation: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_SIMULATION = {
	RunOutcomeReverts: 'reverts: {reason}',
	RunOutcomeHalts: 'halts ({reason}), using all its gas',
	RunOutcomeRefused: 'refused before it runs: {reason}',
	RunOutcomeApproximated: '{outcome} (in the approximation)',
	ThroughEntryPointSucceeds:
		'handleOps runs it: validation passes (the account’s, and any paymaster’s, with the operation’s own signatures) and the account’s call succeeds',
	ThroughEntryPointReverts: 'handleOps runs it: validation passes, but the account’s call reverts',
	ThroughEntryPointRevertsBecause:
		'handleOps runs it: validation passes, but the account’s call reverts: {reason}',
	OperationCallFails:
		'The EntryPoint validates it, so it is included and pays its fees, but the account’s call reverts: its effects are undone.',
	OperationCallFailsBecause:
		'The EntryPoint validates it, so it is included and pays its fees, but the account’s call reverts ({reason}): its effects are undone.',
	ValidationFailsHere:
		'does not pass here: {why}. The account’s call below runs without it, as an approximation (a validation can fail here for want of what the bundler supplies: a paymaster, funds, an aggregator)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:empty|one:{n} item|other:{n} items}',
	SimBlockUnread: 'block {block} could not be read: {why}',
	SimLatestBlockUnread: 'the latest block could not be read: {why}',
	SimTheBlockUnread: 'the block could not be read: {why}',
	SimParentBlockUnread: 'the parent block could not be read: {why}',
	SimNotRun: 'not run',
	SimTooManyRounds:
		'it still needed more state after {n} rounds of reads, so it is incomplete; the calls touch too much to simulate here',
	SimTooManyReads:
		'it needs more than {n} state reads, so it is incomplete; too much to simulate here',
	RpcAnsweredNotJson: '{method} answered something that is not JSON',
	RpcAnsweredNull: '{method} answered null: the node does not have it',
	FieldNotHexQuantity: '{what} is not a hex quantity',
	FieldTooLarge: '{what} is too large',
	FieldNotNBytes: '{what} is not {n} bytes',
	SimCodeNotHex: 'code is not hex',
	SimStorageWordTooLong: 'a storage word is longer than 32 bytes',
	SimBlockHashOutOfRange: 'block {block} is outside the 256 blocks BLOCKHASH can read',
	SimAncestorNotChained: 'an ancestor block does not chain to the pinned block',
	TraceNotAddress: '{key} in the trace is not an address',
	TraceNotHex: '{v} in the trace is not hex',
	TraceLongerThanWord: '{v} in the trace is longer than a word',
	TraceNonceNotCount: 'a nonce in the trace is not a count',
	TraceCodeNotHex: 'code in the trace is not hex',
	TraceStorageNotString: 'a storage value in the trace is not a string',
	TraceTxIndex: 'transaction {k}',
	TraceTxIndexHash: 'transaction {k} ({hash})',
	TraceTxNotTraced: 'the node could not trace {tx}: {err}',
	TraceNotPrestateDiff: 'the trace of {tx} is not a prestate diff',
	TraceInconsistentAccount:
		'the trace is not consistent: {tx} starts {key} from a different account than the transactions before it left',
	TraceInconsistentSlot:
		"the trace is not consistent: {tx} starts {key}'s slot {slot} from a different value than the transactions before it left",
	TraceNodeDidNotTrace: 'the node did not trace the block ({why})',
	TraceNotList: 'the block’s trace is not a list',
	TraceIndexTooLarge: 'the index is too large',
	TraceTooShort: 'the block’s trace has {n} transactions, not one at index {index}',
	TraceOtherTxAtIndex: 'the block’s trace has {hash} at index {index}, not this transaction',
	PosTxOnOtherChain: 'transaction {hash} is on chain {chain}, not chain {asked}',
	PosTxUnread: 'transaction {hash} could not be read on chain {chain}: {why}',
	PosTxBlockHashNot32: 'the transaction’s block hash is not 32 bytes',
	PosTxNotInBlockYet: 'transaction {hash} is not in a block yet',
	PosTxBlockUnread: 'the transaction’s block could not be read: {why}',
	PosTxBlockNotRead: 'the transaction’s block is not the block read',
	PosTxBlockNumberMismatch: 'the transaction’s block number is not its block’s',
	PositionJustBefore:
		'just before transaction {tx}, the {nth} transaction (index {index}) of block {block}: the state after block {parent}, with the block’s earlier transactions applied',
	PositionJustBeforeOnChain:
		'just before transaction {tx}, the {nth} transaction (index {index}) of block {block} on chain {chain}: the state after block {parent}, with the block’s earlier transactions applied',
	PositionBlockStart:
		'the state after block {parent}, not just before transaction {tx} (the {nth} transaction, index {index}, of block {block}): without the {index} {index|one:transaction|other:transactions} before it in that block',
	PositionBlockStartOnChain:
		'the state after block {parent} on chain {chain}, not just before transaction {tx} (the {nth} transaction, index {index}, of block {block}): without the {index} {index|one:transaction|other:transactions} before it in that block',
	StateReadAtPosition:
		"{heading}; block {block}'s state (hash {hash}), as returned by {rpc} (not proven); every read is pinned to that hash",
	StateReadAtBlock:
		'block {block} (hash {hash}), as returned by {rpc} (not proven); every read is pinned to that hash',
	EarlierApplied:
		'what the {n} {n|one:transaction|other:transactions} before it changed ({accounts} accounts, {slots} storage slots), laid over that state: from the node’s own trace of block {block} (debug_traceBlockByHash, prestateTracer), each transaction’s starting state checked against what the ones before it left; not run here',
	RoundsPlain: 'after {n} {n|one:round|other:rounds} of reads ({reads} state items)',
	RoundsListed:
		'after {n} {n|one:round|other:rounds} of reads ({reads} state items, {listed} of them read first because an access list for the calls named them (the calls sent for it to {by} only, never to a public RPC))',
	RoundsHinted:
		'after {n} {n|one:round|other:rounds} of reads ({reads} state items, {hinted} read ahead because the request names them)',
	RoundsListedHinted:
		'after {n} {n|one:round|other:rounds} of reads ({reads} state items, {listed} of them read first because an access list for the calls named them (the calls sent for it to {by} only, never to a public RPC), {hinted} read ahead because the request names them)',
	YourRpcOrElumes: 'your RPC or Elume’s',
	RunInBlock: 'block {run}, on the state after block {state} ({time}), {rounds}',
	RunInBlockHeader:
		'block {run}, with its own header (time, gas limit, fee recipient), on {state}, {rounds}',
	TimeSameSecond: 'its time assumed the same second as that block’s',
	TimeSecondsAfter: 'its time assumed {n} {n|one:second|other:seconds} after that block',
	StateEarlierApplied: 'the state with the block’s earlier transactions applied',
	StateEarlierNotApplied:
		'the state after block {block}, the block’s earlier transactions not applied',
	AnRpc: 'an RPC',
	ChainNotRead: '{reason^}. Nothing is shown rather than a partial answer.',
	InconclusiveNoEffects:
		'{reason^}. Neither a success nor a failure can be shown, so no effects are.',
	InconclusiveUserOpCallFails:
		'the account’s call fails in this approximation, but its validation (validateUserOp) was not run, and an account can depend on state its validation sets: on sampled mainnet operations, such accounts failed here although their real operations succeeded',
	InconclusiveFactoryCallFails:
		'the factory’s call fails in this approximation (a real EntryPoint would reject the operation, AA13), but it ran without the operation’s verification gas limit and before any validation, so this does not show the operation fails',
	FactoryReturnedNoAddress:
		'the factory returned no address, where the EntryPoint expects the sender {sender} (AA13 or AA14 on chain, if the factory behaves the same there)',
	FactoryReturnedOther:
		'the factory returned {returned}, not the sender {sender}: a real EntryPoint rejects that (AA14), if the factory behaves the same there',
	FactoryCreatedNone:
		'the factory created no account at the sender {sender} in this run: the account may exist already (a real EntryPoint then rejects the operation, AA10), or the factory deploys it some other way',
	FactoryCreatedNoCode:
		'the factory created the sender {sender} with no code: a real EntryPoint rejects that (AA15)',
	NonceNotCurrent:
		'the request’s nonce {n} is not the sender’s current nonce (as the RPC reports it): the transaction can only run after the sender’s other transactions, or never if nonce {n} is used already, so it was not run on the state it will meet',
	AtSenderCurrentNonce: '{address} (at the sender’s current nonce)',
	CallDoesNotSucceed: 'Call {n} does not succeed (see the facts).',
	RequestDoesNotSucceed: 'The request does not succeed (see the facts).',
	BatchAtomicRevertsWhole:
		'the batch is atomic, so it reverts as a whole: none of its calls takes effect',
	BatchTakenAsAtomic:
		'taken as atomic, so nothing is shown as taking effect (the request does not say)',
	BatchAtomicityNotStatedRun:
		'The request does not say whether the batch must be atomic. Run non-atomically, the calls before the failing one would take effect, and those after might still be sent.',
	BatchNotAtomicCallsAfter:
		'The batch is not atomic: the calls before call {n} take effect (shown), and whether the wallet sends the ones after it is up to the wallet; they are not simulated.',
	SafeExecutionRevertsWhole:
		'the Safe’s execution reverts as a whole (safeTxGas and gasPrice are 0, as Safe 1.3.0 and 1.4.1 rule it: GS013; older Safes may differ): nothing happens, and the nonce stays unused',
	SafeMarksFailed:
		'the Safe marks the transaction failed (ExecutionFailure): the call’s effects are undone, but the nonce is used and any gas refund is still paid',
	SimulationCannotPromise:
		'The chain can change before the request is included (balances, prices, allowances, other transactions first), so the outcome can differ even where every number above is exact for the state it was run on.',
	EventsAreTokensOwn:
		'Token events are what the token contracts chose to emit, and balanceOf, symbol() and decimals() are their own code too: a contract can emit or answer anything. Native-coin changes come from the simulated state itself.',
	BalancesUnchanged:
		'unchanged for {account}: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes',
	EventsDifferByRounding:
		'{token}: the events report {reported} for {holder}, its balanceOf changes by {read} (a difference of {diff}, {units} base units): the rounding of a token that keeps balances as shares.',
	EventsDisagreeWithBalance:
		'{token}: the events report {reported} for {holder}, its balanceOf changes by {read}. Fee-on-transfer and rebasing tokens do this; so does a contract emitting events it does not honour. The observed changes use balanceOf.',
	BalanceOfUnanswered:
		"{token}'s balanceOf for {holder} does not answer a single word, so its events cannot be checked against its state; only the events are shown for it.",
	KnownByAllowanceRead: 'allowance() read after the calls',
	KnownByApprovalEventOnly: 'the Approval event only: allowance() did not answer',
	KnownByOperatorRead: 'isApprovedForAll() read after the calls',
	KnownByOperatorEventOnly: 'the ApprovalForAll event only',
	KnownByPermit2Read: "Permit2's allowance() read after the calls",
	KnownByPermit2EventOnly: "Permit2's event only: its allowance() did not answer",
	MayTransferNft: '{approved} may transfer token #{id} of {token} (the Approval event).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'unlimited (the largest uint256)',
	MoveUnlimitedUint160: 'unlimited (the largest uint160)',
	MoveUnlimitedInEffect: '{amount}: unlimited in effect (2^128 raw units or more)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf: '{n} of #{id}',
	MovePermit2Until: '{amount}{until|TimeNeverLargest:; expiration: {until}|other:, until {until}}',
	MoveAllGranted: 'all tokens: granted',
	MoveAllRevoked: 'all tokens: revoked',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'tokens of {token}',
	MoveAssetNftOf: 'NFT of {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{event} emitted by {emitter}',
	RowControlEventBefore: '{event} emitted by {emitter}, before {before}',
	RowControlEventAfter: '{event} emitted by {emitter}, after {after}',
	RowControlEventBeforeAfter: '{event} emitted by {emitter}, before {before}, after {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'the state of block {block} ({hash}) as {rpc} returned it',
	StateOfBlockAsReturned: "block {block}'s state ({hash}) as {rpc} returned it",
	StateJustBeforeFirst:
		'the state just before transaction {tx}, the first in block {block}: {base}',
	StateJustBeforeApplied:
		'the state just before transaction {tx} in block {block}: {base}, with what the {n} {n|one:transaction|other:transactions} before it changed, from the node’s trace of the block',
	StateAtBlockStart:
		'the state at the start of block {block}, not just before transaction {tx}: {base}, without the {n} {n|one:transaction|other:transactions} before it',
	SafeHashDiffers:
		'The Safe computes {computed} for this transaction; what is signed is {signed}. A signature over it does not authorize this transaction on this Safe (its domain, chain or version differs).',
	SafeNonceUsed:
		'The Safe is at nonce {nonce}; this transaction’s nonce {tx_nonce} is already used, so it can never execute.',
	SafeTooFewOwners: 'The Safe needs {threshold} approvals and has {owners} owners.',
	OwnersThreshold: '{threshold} of {owners} owners must approve: {list}',
	OwnersThresholdVersion: '{threshold} of {owners} owners must approve (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, the signer, standing in for whoever executes it; an owner, so its own approval counts by sending the transaction',
	ExecutorNotOwner:
		'{executor}, the signer, standing in for whoever executes it; not an owner of this Safe',
	SignerNotAnOwner:
		'{executor} is not among the Safe’s owners, so a signature from it does not count toward the threshold. The run below assumes {n} owners approve instead.',
	NoOtherApprovalNeeded:
		'no other approval is needed: the threshold is 1 and the signer is an owner',
	ApprovalsAssumed:
		'The run assumes {owners} approve this exact transaction (its hash, the signing digest): written into the Safe’s approvedHashes for it, nothing else about the Safe changed (a Safe that clears an approval as it uses it does so here too; those writes are not shown as changes). Without enough approvals the Safe does not execute it at all. Which owners approve does not change what it does, unless a guard checks who they are.',
	SafeNonceNext: '{nonce}, the Safe’s next: it can execute now',
	EarlierSafeTxsAssumed:
		'The Safe is at nonce {nonce}; this transaction’s is {n} ahead, so the {n} {n|one:transaction|other:transactions} queued before it must execute first. The run sets the Safe’s nonce to this one’s and assumes nothing else: what those transactions change is not simulated.',
	GuardNoneByVersion: 'none: this Safe version has no guards',
	GuardRuns: '{guard}: its checks before and after the call run in this simulation',
	GuardNoneSet: 'none set',
	GuardNotRead:
		'not read (getStorageAt did not answer); a guard, if any, still runs in this simulation',
	SafeExecutesCallFails:
		'The Safe marks the transaction failed (ExecutionFailure): the call’s effects are undone, but the nonce is used and any gas refund is still paid (shown below).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (not one of the Safe’s own errors: its guard, or the call itself, may have refused it)',
	SafeWouldNotExecute:
		'execTransaction reverts with {why}. Nothing happens, and the nonce stays unused; no effects are shown.',
	SafeExecutionFailsHere:
		'execTransaction reverts with {why}, as run here: executed by the signer, with no ETH sent along (execTransaction is payable, and ETH an executor sends is the Safe’s for the call), on this state. Another executor, ETH sent along, more gas or a later state can make it succeed; nothing is shown as happening.',
	SafeRefusedNothingSimulated: '{why} Nothing was simulated, and no effects are shown.',
	NothingSimulated: ' Nothing was simulated, and no effects are shown.',
	RevocationAssumed:
		'The request carries no signed authorization, so the run assumes the sender signs it, for this chain, with the account’s next nonce: an authorization to the zero address clears the account’s delegation, and it runs no code from then on. A wrong nonce or chain leaves its delegation as it was.',
	SafeRefundAtZeroGasPrice:
		'This transaction sets a gas price, so the Safe pays a gas refund, and its code for that runs here. But GASPRICE reads 0 in this simulation: a refund in ETH (paid at the lower of the signed gas price and the transaction’s) pays nothing here and is shown too low; a refund in a gas token is paid as on chain.',
	DelegatecallEmulated:
		'The target’s code is run as the Safe (its address, storage and balance) by calling the Safe with that code in place of its own, for this one call. Where it differs from the real execution: the caller the code sees is the signer, standing in for whoever executes it; the Safe’s own code, read from inside the call (EXTCODESIZE, EXTCODECOPY of its own address), is the target’s here and the Safe proxy’s on chain; and the Safe’s checks, guard and refund around it are not run.',
	SafeRefundNotSimulated:
		'This transaction sets a gas price, so executing it also makes the Safe pay a gas refund (its minimum and receiver are in the signature section above); that payment is not among the changes shown here.',
	AccountDeploymentApproximated:
		'The factory is called with its data by {caller}, taken to be the EntryPoint’s SenderCreator (its first contract; checked on Ethereum mainnet for the canonical EntryPoints, not on other chains), so tx.origin is that contract and no verification gas limit applies. The EntryPoint’s own checks are applied to the result (the sender must not exist yet, and the factory must create it and return its address); a run that breaks one is inconclusive, not a failure.',
	AccountDeploymentApproximatedUnnamed:
		'The factory is called with its data by a contract, taken to be the EntryPoint’s SenderCreator (its first contract; checked on Ethereum mainnet for the canonical EntryPoints, not on other chains), so tx.origin is that contract and no verification gas limit applies. The EntryPoint’s own checks are applied to the result (the sender must not exist yet, and the factory must create it and return its address); a run that breaks one is inconclusive, not a failure.',
	ExecuteUserOpCalled:
		'The callData starts with executeUserOp, so the account is called with the whole operation and its hash, computed here as the EntryPoint does; its signature field is the request’s (empty for an operation still to be signed).',
	ValidationNotRun:
		'The account’s validateUserOp (signature, nonce) and its prefund to the EntryPoint are not run, nor is any paymaster: the prefund is a balance change not shown, and an operation that fails validation never executes at all.',
	BalancesTruncated:
		'More token holders moved than the {n} balanceOf reads a simulation makes; the rest are shown by their events only.',
	AddressPublishedOf: '{address} (the published address of {name})',
	OwnersAdded: 'adds {owners}',
	OwnersRemoved: 'removes {owners}',
	OwnersCountChanges: 'from {from} to {to} owners',
	ThresholdChanges: 'from {from} to {to} owner approvals',
	ModulesEnabled:
		'enables {modules}: a module can execute any transaction from the Safe without the owners’ approvals',
	ModulesDisabled: 'disables {modules}',
	ModulesDuringRun:
		'enables {modules} and disables {n|one:it|other:them} again before the end (the Safe’s EnabledModule and DisabledModule events): while this transaction runs, {n|one:it|other:they} can act for the Safe without the owners’ approvals; afterwards it cannot',
	GuardChanges:
		'from {from} to {to}: a guard checks every transaction the owners execute, before and after it runs, and can refuse it',
	FallbackHandlerChanges:
		'from {from} to {to}: the contract that answers calls the Safe does not implement itself (EIP-1271 signature checks among them)',
	SingletonAtPublished: '{address} ({name}, at its published address)',
	SafeImplementationToSingleton:
		"from {from} to {to}: its code is {name}'s, by its hash. From then on the Safe runs that version of Safe’s own code; its owners, threshold and modules stay as its storage says.",
	SafeImplementationChanges:
		'Slot 0, where a Safe proxy keeps its implementation, goes from {from} to {to}: from then on the Safe runs that address’s code, which decides who controls the Safe and what it holds. {what}',
	NewCodeNotSingleton:
		"Its code is {name}'s, which is not a Safe singleton: the Safe would no longer run as a Safe.",
	NewCodeNone:
		'That address has no code: the Safe would run nothing from then on, and calls to it would do nothing.',
	NewCodeUnknown:
		'Its code ({bytes} bytes) is none of Safe’s published singletons (safe-deployments, by code hash).',
	NewCodeUnread: 'Its code could not be read ({why}).',
	NewCodeNotRead: 'Its code was not read.',
	SafeStateUnread:
		'The Safe’s state could not be read, so its own execTransaction was not run: {reason}. The call is emulated instead (see below): the Safe’s checks are not part of it.',
	NotRunAsSafe:
		'{account} is not run as a Safe: it {check|SafeCheckOwners:does not return its owners as a Safe does (getOwners)|SafeCheckThreshold:does not return a threshold as a Safe does (getThreshold)|SafeCheckNonce:does not return a nonce as a Safe does (nonce)|SafeCheckHash:does not compute a transaction hash as a Safe does (getTransactionHash)}. The call is emulated instead (see below).',
	AccountNotASafe:
		'{account} {check|SafeCheckOwners:does not return its owners as a Safe does (getOwners)|SafeCheckThreshold:does not return a threshold as a Safe does (getThreshold)|SafeCheckNonce:does not return a nonce as a Safe does (nonce)|SafeCheckHash:does not compute a transaction hash as a Safe does (getTransactionHash)}. A Safe transaction signed for it executes only if it is a Safe, or works like one: the effects below are the call emulated as if a Safe made it, not shown to happen.',
	SimulationIncomplete: '{reason^}. Nothing is shown rather than a partial result.',
	EarlierNotApplied:
		'not applied: the {n} {n|one:transaction|other:transactions} before it in block {block} are missing from this state ({reason}); whatever they changed, this does not see',
	HandleOpsRunIncomplete: 'the run did not complete ({why})',
	HandleOpsNoUserOperationEvent: 'handleOps emitted no UserOperationEvent for the operation',
	EntryPointRefuses: 'the EntryPoint refuses it: {reason}',
	EntryPointRefusesWithRevert: 'the EntryPoint refuses it: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'the EntryPoint refuses it: {reason} (BundlerNotAllowed: the paymaster takes operations only from bundlers it allows, and the stand-in bundler here is not one)',
	HandleOpsReverts: 'handleOps reverts ({reason})',
	HandleOpsDidNotComplete: 'handleOps did not complete ({outcome})',
	HandleOpsDidNotRun: 'handleOps did not run',
	RevertDecodedChannel:
		'reverts: custom error {signature} ({selector}, as the ABI a source channel serves of {contract} defines it)',
	RevertDecodedChannelArgs:
		'reverts: custom error {signature} ({selector}, as the ABI a source channel serves of {contract} defines it): {args}',
	RevertDecodedReproduced:
		'reverts: custom error {signature} ({selector}, as the ABI of the reproduced sources of {contract} defines it)',
	RevertDecodedReproducedArgs:
		'reverts: custom error {signature} ({selector}, as the ABI of the reproduced sources of {contract} defines it): {args}',
	DecodedCustomError: '{signature}: a custom error of {contract}, as its ABI defines it',
	DecodedCustomErrorArgs:
		'{signature} ({args}): a custom error of {contract}, as its ABI defines it',
	RevertedIn: '{address}, at call depth {depth} (1: the called contract itself)',
	RevertedInRunning:
		'{address} running the code of {code}, at call depth {depth} (1: the called contract itself)',
	RevertNoReason: 'no reason given',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom: "custom error {error} ({selector}, {whose}'s), {bytes} bytes",
	RevertCustom: 'custom error {selector} ({bytes} bytes)',
	RevertNotAnError: '{bytes} bytes that are not an error',
	CreatedNoCode: 'created, with no code',
	CreatedWithCode: 'created: {bytes} bytes of code',
	CreatedThenDestroyed:
		'destroyed: created, then removed by its own SELFDESTRUCT in the same transaction',
	CreatedThenUndone: 'undone: created, then reverted by a caller',
	NotCreatedReverts: 'not created: the init code reverts',
	NotCreatedHalts: 'not created: the init code halts ({reason})',
	NotCreatedCollision: 'not created: the address already has code or a nonce (a collision)',
	NotCreatedNeverRuns: 'not created: it never runs ({reason})',
	NotEveryCreationListed: 'The calls attempt {n} creations; the first {max} are listed.',
	AccountCreatedWithImplementation:
		'the account is created in this run, its EIP-1967 implementation slot set to {implementation} (from nothing: its first initialisation, not a change of control)',
	AccountImplementationChanges:
		'Its EIP-1967 implementation slot goes from {from} to {to}: from then on the account runs that address’s code, which decides who controls the account and what it holds.',
	ModuleBecomesValidator:
		'{module} becomes a validator (ERC-7579): it can authorize operations for the account, as its owner’s key does.',
	ModuleBecomesExecutor:
		'{module} becomes an executor (ERC-7579): it can make the account call anything, without the owner.',
	ModuleInstalledFallback:
		'{module}, a fallback handler (ERC-7579): it answers calls the account does not implement',
	ModuleInstalledHook:
		'{module}, a hook (ERC-7579): it runs before and after the account’s calls, and can refuse them',
	ModuleInstalledOther:
		'{module}, a module (ERC-7579): what it may do is its type’s, which is not one ERC-7579 defines',
	ModuleRemovedValidator: '{module}, a validator (ERC-7579)',
	ModuleRemovedExecutor: '{module}, an executor (ERC-7579)',
	ModuleRemovedFallback: '{module}, a fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, a hook (ERC-7579)',
	ModuleRemovedOther: '{module}, a module (ERC-7579)',
	AccountOwnerChanges:
		'The account reports its owner changing from {from} to {to} (OwnershipTransferred): the new owner controls it.',
	AuthorizationAppliedCleared:
		"applied: {who}'s delegation is cleared (its nonce and code allowed it at the block)",
	AuthorizationApplied:
		"applied: {who} runs {to}'s code from then on (its nonce and code allowed it at the block)",
	AuthorizationNonceSender:
		'its nonce is {nonce}, and {who} (the sender) has nonce {n} at the block, raised to {next} by its own transaction before authorizations apply, so only nonce {next} is accepted',
	AuthorizationNonceOther: 'its nonce is {nonce}, and {who} has nonce {n} at the block',
	AuthorizationNonceUnread:
		"its nonce ({nonce}) is not {who}'s nonce at the block, or {who} holds code other than a delegation (the run shows no delegation applied; that account’s nonce is not read out here)",
	AuthorizationSkipped:
		'The authorization to {to}, signed by {who}, is skipped by the protocol in this run: {why}. The account is not delegated by it, and the run shows it so.',
	MaySpend:
		'{spender} may then spend {unlimited|true:{largest|true:an unlimited amount (the largest uint{bits}) of|false:an unlimited amount in effect (up to {amount}: 2^128 raw units or more) of}|false:up to {amount} of} {whose|AccountYours:your|AccountTheSenders:the sender’s|other:the Safe’s} {token} at any time, until {whose|AccountYours:you revoke|AccountTheSenders:the sender revokes|other:the Safe revokes} it ({known}).',
	BecomesOperator:
		'{operator} becomes an operator of every token {whose|AccountYours:you hold|AccountTheSenders:the sender holds|other:the Safe holds} in {token}, now and later ({known}).',
	MayMoveThroughPermit2:
		'{spender} may then move {unlimited|true:{largest|true:an unlimited amount (the largest uint{bits}) of|false:an unlimited amount in effect (up to {amount}: 2^128 raw units or more) of}|false:up to {amount} of} {whose|AccountYours:your|AccountTheSenders:the sender’s|other:the Safe’s} {token} through Permit2{until|TimeNeverLargest: (expiration: {until}), until|other:, until {until}, or until} {whose|AccountYours:you revoke|AccountTheSenders:the sender revokes|other:the Safe revokes} it ({known}). Permit2 moves a token only where {whose|AccountYours:your account has|AccountTheSenders:the sender’s account has|other:the Safe has} approved Permit2 on it.',
	StorageSafeSingleton:
		'the Safe proxy’s implementation (masterCopy), its first storage variable in the published source',
	StorageSafeNonce: 'the Safe’s nonce (Safe 1.1.1 to 1.4.1 keep it in slot 5)'
} satisfies Partial<Record<MsgKey, Template>>;

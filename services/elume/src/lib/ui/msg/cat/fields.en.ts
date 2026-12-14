/**
 * The core's messages, fields: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_FIELDS = {
	StatePosFirst:
		'just before the first transaction (index 0) of block {block}: the state after block {parent} ({hash})',
	StatePosApplied:
		'just before the {nth} transaction (index {index}) of block {block}: the state after block {parent} ({hash}) with the block’s {index} earlier {index|one:transaction|other:transactions} applied',
	StatePosNotApplied:
		'the state after block {parent} ({hash}), without the {index} earlier {index|one:transaction|other:transactions} of block {block} (the {nth} transaction, index {index})',
	StatePosRunIn: 'the state after block {parent} ({hash}), run in block {block}',
	StatePosAfter: 'the state after block {parent} ({hash})',
	AbiNamesReproduced:
		'The function and parameter names come from the ABI of sources fetched from {channel}, compiled here and matched to the code on the chain, not from a Clear Signing descriptor.',
	AbiNamesReproducedVia:
		'The function and parameter names come from the ABI (the ABI of its implementation {implementation}) of sources fetched from {channel}, compiled here and matched to the code on the chain, not from a Clear Signing descriptor.',
	AbiNamesChannel:
		'The function and parameter names come from the ABI that {channel} serves, taken on {channel}’s word (not compiled here), not from a Clear Signing descriptor.',
	AbiNamesChannelVia:
		'The function and parameter names come from the ABI (the ABI of its implementation {implementation}) that {channel} serves, taken on {channel}’s word (not compiled here), not from a Clear Signing descriptor.',
	AbiTypesFromDatabase:
		'The function’s types come from a signature database (4byte) matching the selector: no parameter names, and another function can share the selector.',
	AbiFromListedCode:
		'The function comes from the published signature of a contract Elume lists, whose code here matches the code on file for it.',
	AbiNotDecodedBecause: 'The call is not decoded: {why}.',
	NotDecodedCheckRunning: 'the contract check is still running',
	NotDecodedNoChain: 'no chain to look the contract up on',
	NotCheckedNoChain: 'no chain to look on',
	SourcesNotCheckedBecause: 'sources not checked: {why}',
	NotCheckedNoCode: 'no code at the address',
	NotCheckedUnreadable: 'the code could not be read',
	NotCheckedDelegated:
		'an account delegated to {delegate} (its code is the delegation designator 0xef0100…): the delegate’s sources are on its own card',
	NoDescriptorNoCode:
		'the address has no code at the block read: no function runs there, so no descriptor reads the call',
	NoDescriptorNoneRegistered: 'no descriptor is registered for this contract',
	ReportScope:
		'This is a classification, not a safety check. It identifies what kind of signature is requested, what the request literally contains, where called code’s sources and ABI come from, what the call’s arguments are under that ABI, how an ERC-7730 descriptor describes the request where the registry has one, and what running it on current state changes where it can be simulated. A simulation shows that state at that block, not the chain the request will meet, so an empty risk list does not mean the request is safe.',
	ListLicenceNoneStated: 'none stated',
	ListLicenceNotStated: 'not stated',
	ListNoteFileNoLicence: 'the list file states no licence',
	ListNoteRepoNoLicence: 'the repository names no licence',
	ListNoteOfacNightly: 'generated each night from the list of the US Treasury',
	ListNoteFrozenSince: 'the address file is frozen since {month}',
	ListNoteUserAdded: 'added in your settings',
	ListNoneEnabled: 'no list is enabled',
	ListsNoneOfLoaded: 'on none of the loaded lists; not checked: {missing}',
	ListCouldNotLoad: '{title} could not be loaded ({why})',
	BasisTheChannel: 'the channel',
	BasisCanonicalAddress:
		'the domain’s verifying contract, read from the request, is {name}’s canonical address (Elume’s list; that the contract at this address on this chain is {name} is not checked here)',
	BasisSafeTargetCode:
		'the target’s code, read on chain, hashed here and found among Safe’s published deployments (safe-deployments, each checked against mainnet); the call’s operation read from the signed message',
	BasisPrecompileTable:
		"Elume’s table of each network’s rules (simulate/chains.rs): the precompiles of the network’s latest fork there, Ethereum’s from the execution specs as that fork has them (0x01–0x0a, EIP-2537's BLS12-381 0x0b–0x11, P256VERIFY 0x100) with the network’s own changes; on a network the table lacks, only the original nine",
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'the authorization to delegate to {delegate} on chain {chain}, nonce {nonce}',
	CoversUserOperation: 'the user operation, for its EntryPoint {entry_point} on chain {chain}',
	DigestGapNoCalldata:
		'the call carries no calldata (a plain value transfer): ERC-8213 defines a Calldata Digest for non-empty calldata only',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'the largest uint{bits}',
	ArgBytes: '{n} bytes',
	ArgBytesMaybeCall:
		'{n} bytes; they begin with {selector}, which may be a function selector: this may be a call, not decoded here',
	ArgBytesReadBelow: '{n} bytes; read below',
	SchemaRouterPlan: 'Universal Router plan: commands run in order',
	ItemParts: '{parts}',
	ItemCallTo: 'call to {target}',
	ItemDelegatecallTo: 'delegatecall to {target}',
	ItemStaticcallTo: 'staticcall to {target}',
	ItemTheContractItself: 'the contract itself',
	ItemValueWei: 'value {wei} wei',
	ItemNoCalldata: 'no calldata: a plain transfer',
	ItemCalldataTooShort: '{n} bytes of calldata, too short to name a function',
	ItemCallsSeeSection: 'calls {selector}; see the section “{section} › call {n}”',
	ItemMayFail: 'allowed to fail without reverting the rest',
	ItemInputDecoded: 'input decoded with the command’s layout',
	ItemSubPlan: 'a sub-plan of {n} commands, listed as {number}.n',
	ItemV4Actions: 'V4 actions: {actions}',
	ItemPositionManagerCall: 'calldata the router sends to its position manager, function {selector}',
	ItemPositionManagerData: 'calldata the router sends to its position manager',
	ItemNotInterpreted: 'not interpreted',
	ItemDoesNotDecode: 'the input does not decode',
	RowWarnAddressName: 'Address name could not be resolved',
	RowWarnToken: 'Token could not be resolved',
	RowWarnChain: 'Chain info could not be resolved',
	RowWarnTimestamp: 'Failed to parse timestamp value',
	RowWarnNftCollection: 'NFT collection name could not be resolved',
	RowWarnBlockTimestamp: 'Block timestamp could not be resolved',
	UntilAllowanceSpentOrRevoked: 'until the allowance is spent or revoked',
	UntilRevoked: 'until revoked',
	UntilSpentOrRevoked: 'until spent or revoked',
	UntilAllowanceDoesNotExpire: 'the allowance itself does not expire',
	UntilAnyTime: 'at any time',
	UntilNowAndLater: 'now and later',
	UntilRevokedBy:
		'{whose|AccountYours:until you revoke it|AccountTheSenders:until the sender revokes it|other:until the Safe revokes it}',
	ExplorerNotKnown: 'Elume knows no explorer for this chain',
	NotStated: 'not stated',
	ChainSkippedFormat: 'the format is not one Elume interprets, or its digest could not be computed',
	ChainSkippedNoSigner: 'the request does not name its signer, whose state these reads are about',
	ChainSkippedNoChain: 'the request names no chain: enter a chain ID above and inspect again',
	CreateByTheTransaction: 'CREATE by the transaction itself, from {creator}',
	CreateBy: 'CREATE by {creator}',
	Create2By: 'CREATE2 by {creator}, salt {salt}',
	CreationHow: '{scheme}; init code {n} bytes, keccak {hash}',
	CreationHowSends: '{scheme}; init code {n} bytes, keccak {hash}; sends {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;

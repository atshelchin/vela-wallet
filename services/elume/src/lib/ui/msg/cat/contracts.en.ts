/**
 * The core's messages, contracts: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_CONTRACTS = {
	ValueNone: 'none',
	ValueUnknown: 'unknown',
	ItemList: '{items}',
	RpcNameUser: 'your RPC ({host})',
	RpcNamePrivate: 'Elume’s RPC service',
	RpcNamePublic: 'public RPC ({host})',
	RpcAttemptError: '{rpc}: error {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'no RPC is known for chain {chain}: add one',
	LatestBlockReadDropped: 'the latest block’s read was dropped',
	NoRpcAnswered: 'no RPC answered',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'the transaction is not in a block',
	PinTxInGenesis: 'the transaction is in the genesis block',
	PinNoBlock: 'the node returned no block',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode did not return a string',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} bytes, as returned by {rpc} (not proven)',
	BytecodeNone: 'none, as returned by {rpc} (not proven)',
	DelegationRunsCodeOf:
		'the account runs the code of {delegate}: {bytes} bytes, as returned by {rpc} (not proven)',
	CheckedThroughDelegate:
		'The sources and ABI below are the delegate’s. The account can change its delegation later; this describes it as it is now.',
	CodeNotReadByAnyRpc:
		'No RPC returned the code ({attempts}), so nothing could be compared with it. Add an RPC for this chain to check it.',
	LocalCompileExact:
		'solc {version} in the browser reproduced the code on chain: exact match, metadata included',
	LocalCompilePartial:
		'solc {version} in the browser reproduced the code on chain: match, except the metadata',
	FilledLibraryAddresses: 'library addresses {addresses}',
	FilledImmutables: '{n} immutable {n|one:value|other:values}',
	FilledMetadataSections:
		'{n} metadata sections, located by a second compile (it embeds other contracts)',
	PartialMatchSourcesMayDiffer:
		'The code is the same, but the sources may differ from the ones deployed in parts that do not change it: comments, names, file layout.',
	SourcesDoNotReproduce:
		'{channel} says these sources are verified, but solc {version} in the browser compiled them into other code ({reason}). Its ABI is only a claim.',
	SourcesDoNotReproduceNoChannel:
		'the channel says these sources are verified, but solc {version} in the browser compiled them into other code ({reason}). Its ABI is only a claim.',
	SourcesNotCompiled:
		'The sources could not be compiled here: {reason}. {channel}’s ABI is only a claim.',
	SourcesNotCompiledNoChannel:
		'The sources could not be compiled here: {reason}. The channel’s ABI is only a claim.',
	NotCompiledTakenOnWord:
		'{reason}: {channel}’s verification ({claim}) and ABI are taken on its word, not reproduced here.',
	AbiFromLocalCompile: 'from the local compile ({n} functions)',
	AbiAsChannelServes: 'as {channel} serves it, not reproduced ({n} functions)',
	AbiAsTheChannelServes: 'as the channel serves it, not reproduced ({n} functions)',
	CompileUnavailable: 'solc could not run in the browser: {reason}',
	CompileSecondFailed: 'the second compile, which locates embedded metadata, failed: {reason}',
	CompileNoSources: 'the standard JSON input has no sources',
	CompileInputNotObject: 'the standard JSON input is not an object',
	CompileSettingsNotObject: 'the standard JSON settings are not an object',
	CompileOutputNotJson: 'the compiler output is not JSON',
	CompileOutputNotObject: 'the compiler output is not an object',
	CompileReportedErrors: 'the compiler reported errors: {errors}',
	CompileOutputNoContracts: 'the compiler output has no contracts',
	CompileOutputNoContract: 'the compiler output has no contract {name}',
	CompileNoDeployedBytecode: '{name} has no deployed bytecode in the output',
	CompileNoBytecodeObject: '{name} has no bytecode object',
	CompileReferenceListUnreadable: 'a reference list does not read',
	CompileSourcesNotInput: 'the channel’s sources do not form a compiler input',
	CompileEditedOtherMetadata: 'the edited compile has other metadata sections',
	MismatchLength: 'the recompiled code is {compiled} bytes, the code on chain {on_chain}',
	MismatchBytes: 'the recompiled code differs from the code on chain',
	MismatchBadOutput: 'the compiler output is not usable: {reason}',
	BadOutputLibraryNot20: 'a library reference is not 20 bytes',
	BadOutputOutsideCode: 'a reference points outside the code',
	BadOutputTruncatedPlaceholder: 'a truncated library placeholder',
	BadOutputNotHex: 'the bytecode is not hex',
	GetCodeNotHex: 'eth_getCode did not return hex bytes',
	NotAttemptedTrustChannel: 'Elume is set to trust the channel’s verification instead of compiling',
	NotAttemptedNotSolidity: 'Only Solidity sources are compiled locally',
	NotAttemptedNotRelease: 'The compiler is not a Solidity release build',
	NotAttemptedNoCode: 'The code on chain could not be read, so there is nothing to compare with',
	ProxyNoDelegatecall: 'no: the code has no DELEGATECALL, so it runs only its own code',
	ProxyUnrecognized:
		'The code can delegate calls, but none of the standard proxy layouts matched (EIP-1167, EIP-7511, EIP-1967, EIP-1967 beacon, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). A custom proxy, or code that delegates to libraries, looks like this. Where its delegate calls lead is not followed here (a simulation shows the ones its run makes).',
	ProxyNotRead: 'Whether this is a proxy could not be read: {reason}.',
	ProxyRunsCodeOf: '{kind}: runs the code of {implementation}',
	ProxyKindBeacon: 'EIP-1967 beacon proxy (beacon {beacon})',
	ProxyDiamondFacet: 'EIP-2535 diamond: the facet for {selector} is {implementation}',
	ProxyDiamondFacetThisCall: 'EIP-2535 diamond: the facet for this call is {implementation}',
	ProxyEvidenceEmbedded: 'the address is embedded in the proxy’s code',
	ProxyEvidenceSlot: 'storage slot {name} ({value}…), as returned by {rpc} (not proven)',
	ProxyEvidenceBeacon: '{slot}, then implementation() on the beacon {beacon}',
	ProxyEvidenceFacet: 'facetAddress({selector}) on the diamond, as returned by {rpc} (not proven)',
	ProxyEvidenceGetter: 'the contract’s own {getter} answer, as returned by {rpc} (not proven)',
	ProxyBeaconNoImplementation: 'the beacon {beacon} gave no implementation()',
	ProxyCodeNotRead: 'the code on chain could not be read',
	UpgradeableProxyAtBlock:
		'The proxy stores the address of the code that runs (its implementation), so whoever controls the proxy can point it at other code at any time. What follows describes it as it was at the block read.',
	UpgradeableProxyNow:
		'The proxy stores the address of the code that runs (its implementation), so whoever controls the proxy can point it at other code at any time. What follows describes it as it is now.',
	ProxyDetectionAgrees: 'agrees ({kind})',
	NoVerifiedSourcesFound:
		'No channel that answered has sources for this code, so what it does cannot be read.',
	NoVerifiedSourcesSomeNotAsked:
		'No channel that answered has sources for this code, so what it does cannot be read. Not every channel could be asked: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'No source channel covers this chain.',
	NoChannelUsableAnswer:
		'No channel gave a usable answer: {channels}. Whether verified sources exist is unknown.',
	ChannelRateLimited: 'rate limited',
	ChannelAnswerUnreadable: 'an answer that does not read',
	ChannelInstanceRefused: 'the instance refused the request',
	ChannelNoAnswer: 'no answer',
	CalledFunctionCandidates:
		'From the 4byte.sourcify.dev signature database: {list}. Each hashes to {selector} (checked here), but different functions can share a selector, and nothing ties this contract to any of them.',
	SignatureSeenVerified: '{signature} (seen in verified contracts)',
	FourByteKnowsNone: '4byte.sourcify.dev knows no signature for this selector',
	FourByteNotAsked: '4byte.sourcify.dev could not be asked: {reason}',
	FunctionNoVerifiedSources: 'no verified sources',
	FunctionNoCodeAtAddress: 'there is no contract code at this address',
	ReadAtLatestNotPosition:
		'The block of the position asked for could not be read ({reason}), so this contract’s code, slots and calls were read at the latest block: they may differ from the state the simulation runs on.',
	NoCodeAtListedAddress:
		'Elume’s table lists this address as {name}, but there is no code at it on this chain: it is not that contract here, and no protocol name is given to it.',
	CodeOnFile: 'the code here is the published {name} code (its hash, {hash}, is the one on file)',
	CodeNotTheOneOnFile:
		'Elume’s table lists this address as {name}, but the code here hashes to {hash}, not {expected}: it is not the code Elume has on file for that contract on this chain.',
	ImplementationHasNoCode:
		'The proxy points to {implementation}, where there is no code: calls to the proxy would do nothing, or revert.',
	StepReadingCode: 'Reading the code on chain…',
	StepAskingChannel: 'Asking {channel} for verified sources…',
	StepAskingChannelImplementation: 'Asking {channel} for verified sources for the implementation…',
	StepCompiling:
		'Compiling {contract}, as {channel} serves its sources, with solc {version} in the browser…',
	StepCompilingImplementation:
		'Compiling {contract}, as {channel} serves its sources, with solc {version} in the browser for the implementation…',
	StepResolvingProxy: 'Checking whether it is a proxy…',
	StepReadingImplementation: 'Reading the implementation’s code…',
	StepLookingUpSignature: 'Looking up the selector on 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;

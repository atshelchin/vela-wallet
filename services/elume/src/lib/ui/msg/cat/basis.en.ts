/**
 * The core's messages, basis: each id's English template (the core's own, its apostrophes and
 * code marks typeset). Spread into `EN` (`../en.ts`), whose `satisfies Templates` keeps every id
 * worded. This file is the English writer's alone (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const EN_BASIS = {
	BasisReadFromRequest: 'read from the request',
	BasisSimulatedOn: '{how}, on {on}',
	BasisByContractEvent: '{on}; by the event the contract emitted (its own statement about itself)',
	BasisByApprovalEvent: '{on}; by the token’s own Approval event (its own account of a grant)',
	ReadOnChainAt: '{what}, read on chain {chain} at {at} ({rpc})',
	AtBlockN: 'block {block}',
	AtLatestBlock: 'the latest block',
	TheRpc: 'the RPC',
	ProfileReadCode: 'its code',
	ProfileReadNonce: 'its nonce (eth_getTransactionCount)',
	ProfileReadBalance: 'its balance (eth_getBalance)',
	ProfileReadCodeNonce: 'its code and nonce',
	ProfileReadCreationTx: 'the creation transaction (eth_getTransactionByHash)',
	ProfileReadTimes: 'the creation block’s and this block’s times',
	BlockscoutAnswerFor: 'Blockscout’s answer for the address ({url})',
	RpcTraceOfBlock: '{rpc}, its trace of block {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'decoded with the ABI of sources compiled here and matched to the code on the chain',
	BasisDecodedWithThePublishedSignatureOfThe:
		'decoded with the published signature of the listed code that runs here',
	BasisTheTokenSOwnTransferEventIn:
		'the token’s own Transfer event, in the spender’s frame of the run; the allowance read after the calls is unlimited and unchanged',
	BasisTheAllowanceWasNotReadAfterThe: 'the allowance was not read after the calls',
	BasisDecodedWithTheABIASourceChannel:
		'decoded with the ABI a source channel serves, not reproduced here',
	BasisTheABIASourceChannelServes: 'the ABI a source channel serves',
	BasisAListSPublisher: 'a list’s publisher',
	BasisTheExplorerSNameForTheAddress:
		'the explorer’s name for the address (Blockscout), not checked here',
	BasisTheReRunComparedWithTheReceipt: 'the re-run, compared with the receipt',
	BasisTheReRunDoesNotReproduceThe: 'the re-run does not reproduce the receipt’s status',
	BasisTheGasIsNotCompared: 'the gas is not compared',
	BasisStillLooking: 'still looking',
	BasisDecodedStrictlyHereWithTheReproducedABI: 'decoded strictly here, with the reproduced ABI',
	BasisEachCandidateDecodedStrictlyHere: 'each candidate decoded strictly here',
	BasisReadFromTheCalldataHere: 'read from the calldata here',
	BasisReadHereFromTheDecodedArgumentsBy:
		'read here from the decoded arguments, by the forwarding schema',
	BasisDecodedStrictlyHereFromTheRequestS: 'decoded strictly here, from the request’s bytes',
	BasisTheCodeSHashReadAtThe:
		'the code’s hash, read at the block, is the one on file; the signature is Uniswap’s own',
	BasisTheOfficialERC7730Registry: 'the official ERC-7730 registry',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'checked here, the request against the descriptor',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'signature and hash checked here; EAS revocation as an RPC returned it',
	BasisNoAuditorIsTrusted: 'no auditor is trusted',
	BasisEachTrustedAuditorSAttestationCheckedHere: 'each trusted auditor’s attestation checked here',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'cross-checked here against a strict decoding of the request',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'the token’s own UNDERLYING_ASSET_ADDRESS(), POOL() and borrowAllowance() answers after the calls',
	BasisNotModelledByThisSimulation: 'not modelled by this simulation',
	BasisTheAccountSAnswersToASafe: 'the account’s answers to a Safe’s view functions',
	BasisThisSimulationSOwnSetting: 'this simulation’s own setting',
	SimHowReceiptStyleGasUsedRefundsApplied: 'receipt-style gas used, refunds applied',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'the EntryPoint’s UserOperationEvent and UserOperationRevertReason in the run',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps on the EntryPoint, from a stand-in bundler, with the operation as signed',
	SimHowThisCallSResultApproximatedTheAccount:
		'this call’s result, approximated: the account’s validation was not run',
	SimHowThisCallSResult: 'this call’s result',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'not confirmed against the network’s own sources',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'the failing call, and atomicRequired as the request states it',
	SimHowTheAccountSBalance: 'the account’s balance',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'the token’s balanceOf, before and after (the token’s own code answers it)',
	BasisTheTokenSOwnEvent: 'the token’s own event',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'the account’s balance, and balanceOf for each token an event of the run names',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'the token’s balanceOf against its events',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf does not answer a single word',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'the token’s allowance() does not answer after the calls, and the run drew on the allowance',
	SimHowAllowanceReadAfterTheCalls: 'allowance() read after the calls',
	BasisTheTokenSOwnApprovalEvent: 'the token’s own Approval event',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() read after the calls',
	BasisTheTokenSOwnApprovalForAllEvent: 'the token’s own ApprovalForAll event',
	SimHowPermit2SAllowanceReadAfterTheCalls: "Permit2's allowance() read after the calls",
	BasisPermit2SOwnApprovalOrPermitEvent: "Permit2's own Approval or Permit event",
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE at the sender’s current nonce, as the RPC reports it; the wallet sets the nonce, and any transaction from the sender included first moves the contract to another address',
	BasisTheEngineSAddressDiffersFromCREATE2:
		"the engine’s address differs from CREATE2's definition, recomputed here from the creator, salt and init code hash",
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'this creation; its CREATE2 address is recomputed here from the creator, salt and init code hash, and depends on no nonce',
	SimHowThisCreationAtTheSenderSNonce:
		'this creation, at the sender’s nonce this simulation used (see the contract address fact)',
	SimHowTheSafeSStorageAfterTheCall: 'the Safe’s storage after the call',
	SimHowTheAccountSStorageAfterTheCall: 'the account’s storage after the call',
	SimHowTheAccountSStorageAfterTheCalls: 'the account’s storage after the calls',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'the account’s own ModuleInstalled / ModuleUninstalled event in the run',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'the account’s own OwnershipTransferred event in the run',
	SimHowTheSafeSStorageAfterTheCall2:
		'the Safe’s storage after the call, read with Safe’s published storage layout',
	SimHowTheSafeSOwnEventsInThe: 'the Safe’s own events in the run',
	BasisTheGuardSlotCouldNotBeRead: 'the guard slot could not be read',
	SimHowExecTransactionSReturnValue: 'execTransaction’s return value',
	SimHowExecTransactionSResult: 'execTransaction’s result',
	SimHowTheAccountSCodeAndNonceAfter: 'the account’s code and nonce after the run',
	BasisTheRequestDoesNotSayWhetherIt: 'the request does not say whether it is sent or only signed',
	BasisCREATESAddressFollowsFromTheSender: 'CREATE’s address follows from the sender and its nonce',
	BasisCREATESAddressFollowsFromTheSender2:
		'CREATE’s address follows from the sender’s nonce when the transaction is included; the simulation below shows it at the current nonce',
	BasisRecoveredHereFromTheTupleSSignature:
		'recovered here from the tuple’s signature over keccak(0x05 ‖ rlp([chain_id, address, nonce])), as EIP-7702 defines it',
	BasisNotDeterminedFromTheRequest: 'not determined from the request',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 leaves it to the wallet and the account',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'computed here: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ message), as personal_sign defines it',
	BasisReadHereFromTheMessageSText: 'read here from the message’s text',
	BasisReadFromTheMessageSOwnLines: 'read from the message’s own lines, as EIP-4361 lays them out',
	BasisTheMessageSOwnFirstLine: 'the message’s own first line',
	BasisComputedHereKeccak2560x05RlpChainId:
		'computed here: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), as EIP-7702 defines it',
	BasisRecoveredHereFromTheTupleSSignature2:
		'recovered here from the tuple’s signature and its s-flipped twin over keccak(0x05 ‖ rlp([chain_id, address, nonce])), as EIP-7702 defines it',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'computed here: keccak256("\\x19Ethereum Signed Message:\\n" ‖ length ‖ bytes), as EIP-191 and geth define it',
	BasisThe32BytesThemselvesAsTheRequest: 'the 32 bytes themselves, as the request carries them',
	BasisTheCaseOfEachLetterComparedHere:
		'the case of each letter compared here with the EIP-55 checksum',
	BasisReadHereFromTheRequestSJSON: 'read here from the request’s JSON text',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'whether the wallet prepends the message prefix is not determined from the request',
	BasisTheAddressIsOneElumeSOwn:
		'the address is one Elume’s own table lists under this name on this chain',
	BasisElumeSOwnDescriptionOfAListed:
		'Elume’s own description of a listed contract, from its published source',
	BasisTheContractNameInTheSourcesA:
		'the contract name in the sources a local compile reproduced the code on chain from',
	BasisTheTokenSOwnSymbol: 'the token’s own symbol()',
	BasisNotAsked: 'not asked',
	BasisNotAnsweredYet: 'not answered yet',
	BasisTheRevertDataDecodedWithTheError:
		'the revert data, decoded with the error entries of the ABI of the reproduced sources',
	BasisTheRevertDataDecodedWithTheError2:
		'the revert data, decoded with the error entries of the ABI a source channel serves, not reproduced',
	BasisTheABIASourceChannelServesNot: 'the ABI a source channel serves, not reproduced here',
	BasisTheABIOfTheCodeSReproduced: 'the ABI of the code’s reproduced or published sources',
	BasisNoOutcomeFact: 'no outcome fact',
	ChainDirectoryAt: 'the chain directory at {host}',
	BasisStillRunning: 'still running',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'computed here from the request: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), as EIP-712 defines',
	BasisComputedHereHashStructMessage: 'computed here: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'compared here with the request’s own types',
	BasisReadFromTheSignedMessage: 'read from the signed message',
	BasisTheRequestSDomainTypeReadHere: 'the request’s domain type, read here',
	BasisTheRequestSDomainComparedHereWith:
		'the request’s domain, compared here with the canonical address',
	BasisTheDomainNamesNone: 'the domain names none',
	BasisNamedByTheDomainButNotPart: 'named by the domain, but not part of what is signed',
	BasisTheRequestSSpenderAndChainCompared:
		'the request’s spender and chain, compared here with Elume’s list',
	BasisNotReducedToTheSummarySItems: 'not reduced to the summary’s items',
	BasisTheTokenSOwnSymbolAndDecimals: 'the token’s own symbol() and decimals(), read on chain',
	BasisTheSafeSOwnVERSIONReadOn: 'the Safe’s own VERSION(), read on chain',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'the code’s keccak256, computed here, equals the hash safe-deployments publishes for that deployment (each checked against its code on Ethereum mainnet, November 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'computed here from the signed amounts and times as Seaport’s _locateCurrentAmount does, at the block’s time read on chain',
	BasisTheSimulationDoesNotShowTheRequest: 'the simulation does not show the request’s effects',
	BasisTheAppDataHasNotBeenRead: 'the app data has not been read yet',
	BasisElumeSTokenList: 'Elume’s token list',
	BasisTheTokenSOwnSymbolComparedHere:
		'the token’s own symbol(), compared here with Elume’s token list',
	BasisDecodedWithTheABIOfTheCode:
		'decoded with the ABI of the code’s own reproduced or published sources',
	BasisElumeSTablesOrTheReportS: 'Elume’s tables or the report’s cards',
	BasisComparedHereWithTheRequest: 'compared here with the request',
	BasisTheSignedAppDataIsZero: 'the signed appData is zero',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'keccak256 of the supplied text, computed here',
	BasisNoRequestWasMade: 'no request was made',
	BasisKeccak256OfTheReturnedBytesComputedHere: 'keccak256 of the returned bytes, computed here',
	BasisTheRequestMadeFromThisBrowserIt:
		'the request made from this browser: it sent the signed appData hash and nothing else (no address, no order)',
	BasisNoVerifiedAppDataDocument: 'no verified app data document',
	BasisReadFromTheVerifiedDocument: 'read from the verified document',
	BasisTheDocumentIsNotJSON: 'the document is not JSON',
	BasisTheAppSOwnNameForItself: 'the app’s own name for itself, in the document',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'read from the verified document; not interpreted here',
	BasisAnAnomalousEncoding: 'an anomalous encoding',
	BasisNotInCoWSHookFormat: 'not in CoW’s hook format',
	BasisReadFromTheVerifiedDocumentHowIt:
		'read from the verified document; how it is charged is CoW’s off-chain rule',
	BasisCompiledHereAndComparedWithTheCode:
		'compiled here and compared with the code the RPC returned',
	BasisNoRPCReturnedTheCode: 'no RPC returned the code',
	BasisEachChannelSOwnAnswer: 'each channel’s own answer',
	BasisNotCheckedYet: 'not checked yet',
	BasisTheBlockThePositionNamesAsThe:
		'the block the position names, as the node identified it; every read below is pinned to its hash',
	BasisTheLatestBlockAsTheNodeIdentified:
		'the latest block as the node identified it, the one the simulation runs on; every read below is pinned to its hash',
	BasisScannedHereInTheCodeTheRPC: 'scanned here, in the code the RPC returned',
	BasisHashedHereFromTheReproducedABI: 'hashed here from the reproduced ABI',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'from sources compiled here that reproduce the code',
	BasisNoABIWasFound: 'no ABI was found',
	BasisNoReport: 'no report',
	BasisTheERC7730DescriptorSRendering: 'the ERC-7730 descriptor’s rendering',
	BasisNoItemStatesWhatTheRequestDoes: 'no item states what the request does',
	BasisTheListsAsked: 'the lists asked',
	BasisTheCodeReadHasNoBasis: 'the code read has no basis',
	BasisReadFromTheMessageSOwnLines2:
		'read from the message’s own lines, as EIP-4361 lays them out, against the block’s time an RPC returned',
	BasisTheSignerSNonceWasNotRead: 'the signer’s nonce was not read',
	BasisTheSignerOrItsNonceIsNot: 'the signer or its nonce is not known',
	BasisComputedHereFromTheOperationSFields:
		'computed here from the operation’s fields, as its EntryPoint’s getUserOpHash defines it',
	BasisTheTokenSOwnSymbolAndDecimals2: 'the token’s own symbol() and decimals()',
	BasisSourcifyAndBlockscout: 'Sourcify and Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'computed here from the request’s own bytes, as ERC-8213 defines it',
	BasisGoPlusSAddressSecurityAPIAClosed: 'GoPlus’s address security API (a closed service)',
	AnswerNotJson: 'the answer is not JSON',
	SourcesNotCompiledBasis: 'the sources could not be compiled here: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'the token’s own symbol() and decimals(), read on chain over RPC',
	NoAbiHasSelector: 'no ABI has a function with this selector',
	NotDecoded: 'not decoded',
	CalldataNoSelector: 'the calldata has no selector',
	DescriptorAttestedRendering:
		'the ERC-7730 descriptor, attested by an auditor you trust (checked here)',
	AbiChannelServes: 'the ABI {channel} serves',
	DebtTokenConfirmedByPool:
		'the pool’s getReserveData() after the calls names the token as the reserve’s debt token',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'the token’s Transfer from the owner in the spender’s frame, and allowance() read before and after the calls falling by what it moved',
	Permit2AllowanceReadAfter: "Permit2's allowance() read after the calls",
	TokenAllowanceReadAfter: 'the token’s allowance() read after the calls',
	Permit2AllowanceNoAnswer:
		"Permit2's allowance() did not answer three words in range after the calls",
	TokenAllowanceNoAnswer: 'the token’s allowance() did not answer a single word after the calls',
	BasisChannel: '{channel}',
	CodeReadHashed: 'its code, read on chain {chain} at block {block}, hashed here',
	CodeReadAt: 'its code, read on chain {chain} at block {block}',
	RegistryUnreadable: '{why}. Without it nothing here is rendered as a descriptor describes it.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, and the ERC-20 standard’s meaning of {signature}',
	ListNamesAddressAs: "{publisher}'s list {title} naming this address as {symbol}",
	ListNamesAddressAsS: "{publisher}' list {title} naming this address as {symbol}",
	ElumeListNamesAddressAs: 'Elume’s token list ({issuer}) naming this address as {symbol}',
	SimHowSafeStorageAnd: 'the Safe’s storage after the call; {how}',
	NewImplementationFound:
		'the new implementation’s code hashed here and found among Safe’s published deployments (safe-deployments, each checked against mainnet)',
	NewImplementationCompared:
		'the new implementation’s code compared with Safe’s published deployments',
	ImplementationNameReproduced:
		'the implementation’s contract name, in sources reproduced here; the proxy’s own sources name it {proxy}',
	ImplementationNameChannel:
		'the implementation’s contract name, in the sources a channel serves; the proxy’s own sources name it {proxy}',
	SafeReadRunOn: '{what}, run on {on}',
	SafeReadOwnersThreshold: 'the Safe’s getOwners and getThreshold',
	SafeReadOwners: 'the Safe’s getOwners',
	SafeReadNonce: 'the Safe’s nonce()',
	SafeReadVersion: 'the Safe’s VERSION()',
	SafeReadGuardSlot: 'the Safe’s guard slot',
	SafeReadViewFunctions: 'the Safe’s own view functions',
	SimHowYourObservedChanges: 'your observed balance changes',
	SimHowSendersObservedChanges: 'the sender’s observed balance changes',
	SimHowSafesObservedChanges: 'the Safe’s observed balance changes',
	DomainHashTyped: 'computed here: hashStruct of the domain, typed {ty}',
	VerifyingContractSigned: 'the domain’s verifying contract, signed: {role}',
	RoleTokenChecksPermit: 'the token that checks this permit',
	RoleTokenChecksAuthorization: 'the token that checks this authorization',
	RoleTokenChecksCancellation: 'the token that checks this cancellation',
	RoleContractChecksAuthorization: 'the contract that checks this authorization',
	RoleSafeOwnersSignMessage: 'the Safe whose owners sign this message',
	RoleSafeOwnersSign: 'the Safe whose owners sign',
	FormatCheckedPublished:
		'its type is exactly this format’s, as {source} defines its typehash (read November 2026; not checked against deployed code)',
	FormatCheckedUniswapX:
		"its type is exactly this format’s: Permit2's fixed start (found in Permit2's deployed code), then the witness type UniswapX’s {reactor} passes Permit2; swappers’ signatures over exactly this type were recovered from orders that reactor filled on {on} (checked November 2026)",
	FilledOnArbitrumOnly: 'Arbitrum (it has filled none on Ethereum mainnet)',
	FormatCheckedIn:
		'its type is exactly this format’s; that typehash was found in {place} on Ethereum mainnet (checked November 2026)',
	CheckedInEip2612: 'USDC’s, UNI’s and AAVE’s deployed code',
	CheckedInDai: 'DAI’s deployed code',
	CheckedInPermit2: "Permit2's deployed code",
	CheckedInPermit2Witness:
		"Permit2's deployed code (the type’s fixed start; the witness type is the spender’s)",
	CheckedInSafeTx: 'the Safe 1.1.1, 1.3.0 and 1.4.1 singletons’ deployed code',
	CheckedInSeaport: "Seaport 1.1's, 1.4's, 1.5's and 1.6's deployed code",
	CheckedInCow: 'CoW Protocol’s settlement contract’s deployed code',
	CheckedInOneInch: "1inch’s AggregationRouterV6's deployed code",
	CheckedInFiatToken: 'USDC’s FiatTokenV2_2 deployed code',
	CheckedInSafeMessage: 'Safe’s CompatibilityFallbackHandler 1.3.0 and 1.4.1 deployed code',
	CheckedInComet: 'Compound III’s CometExt',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: "Aave V3's debt tokens",
	ProbesRunOn:
		'probes run after the request, on {on}, with the delegation and the prober’s ETH assumed',
	ChannelContractName: '{channel}: the contract name in the sources it serves, not reproduced here',
	WellKnownDeployment:
		'the address is one Elume’s own table of well-known deployments lists under this name on this chain, after the protocol’s published deployments ({url})',
	GapNoExplorerForChain: 'no Blockscout instance Elume knows covers chain {chain}',
	GapSignersOwnAccount: 'not asked: the signer’s own account (only its on-chain state is read)',
	GapBlockscoutUnknownAddress: 'Blockscout does not know the address',
	GapBlockscoutNoName: 'Blockscout gives it no name',
	GapIdentifiedByCodeHash:
		'not asked: identified by its code hash as {name} (the code read here is the code on Elume’s file for it)',
	GapSourcifyNotAnswered: 'Sourcify not answered yet',
	GapSourcifyNoRecord: 'Sourcify has no deployment record for it',
	GapBlockscoutNotAskedSigner: 'Blockscout not asked (the signer’s own account)',
	GapBlockscoutNoCreation: 'Blockscout names no creation transaction',
	GapBlockscoutUnknown: 'Blockscout does not know it',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus is switched off in the settings',
	GapBlockTimesNotRead: 'the block times are not read',
	ChainReadOnState:
		'read on chain {chain} on {on}, every read pinned to that hash; calls run in revm as eth_call would; not proven',
	ChainReadAtBlock:
		'read on chain {chain} at block {block} ({hash}) from {rpc}, every read pinned to that hash; calls run in revm as eth_call would; not proven',
	BasisRpcAnswerAboutTx: '{rpc}, its answer about transaction {hash}',
	BasisRpcHeaderOfBlock: '{rpc}, the header of block {block}',
	BasisRpcTraceOfBlock: '{rpc}, its trace of block {block}',
	BasisTheRpcAsked: 'the RPC asked'
} satisfies Partial<Record<MsgKey, Template>>;

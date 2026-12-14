/**
 * Die Meldungen des Kerns, Grundlagen: woher bekannt ist, was eine Aussage sagt. Kurze Angaben in
 * Kleinschreibung: was gelesen wurde, wo, von wem und ob es hier geprüft ist. Wird in `DE`
 * (`../de.ts`) eingefügt. Diese Datei bearbeitet nur, wer die deutsche Fassung schreibt
 * (docs/locales.md).
 *
 * Eingebettete Angaben (`{on}` ein Zustand, `{rpc}` ein RPC, `{what}` eine Abfrage) stehen im
 * Nominativ; die Vorlagen setzen sie deshalb nach einem Doppelpunkt oder in Klammern
 * („Grundlage: {on}“, „Quelle: {rpc}“).
 */
import type { MsgKey, Template } from '../types.ts';

export const DE_BASIS = {
	BasisReadFromRequest: 'aus der Anfrage gelesen',
	BasisSimulatedOn: '{how}; Grundlage: {on}',
	BasisByContractEvent:
		'{on}; laut dem Event, das der Smart Contract ausgegeben hat (seine eigene Angabe über sich selbst)',
	BasisByApprovalEvent:
		'{on}; laut dem eigenen Approval-Event des Tokens (seine eigene Angabe über eine Genehmigung)',
	ReadOnChainAt: '{what}, gelesen im Netzwerk {chain} {at} ({rpc})',
	AtBlockN: 'in Block {block}',
	AtLatestBlock: 'im letzten Block',
	TheRpc: 'der RPC',
	ProfileReadCode: 'der Code',
	ProfileReadNonce: 'die Nonce (eth_getTransactionCount)',
	ProfileReadBalance: 'das Guthaben (eth_getBalance)',
	ProfileReadCodeNonce: 'Code und Nonce',
	ProfileReadCreationTx: 'die Erstellungstransaktion (eth_getTransactionByHash)',
	ProfileReadTimes: 'die Zeitstempel des Erstellungsblocks und dieses Blocks',
	BlockscoutAnswerFor: 'Antwort von Blockscout zur Adresse ({url})',
	RpcTraceOfBlock: '{rpc}, Trace von Block {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'dekodiert mit der ABI des Quellcodes, der hier kompiliert und mit dem Code on-chain abgeglichen wurde',
	BasisDecodedWithThePublishedSignatureOfThe:
		'dekodiert mit der veröffentlichten Funktionssignatur des gelisteten Codes, der hier läuft',
	BasisTheTokenSOwnTransferEventIn:
		'das eigene Transfer-Event des Tokens im Aufrufrahmen der berechtigten Adresse in der Simulation; die nach den Aufrufen gelesene Genehmigung ist unbegrenzt und unverändert',
	BasisTheAllowanceWasNotReadAfterThe: 'die Genehmigung wurde nach den Aufrufen nicht gelesen',
	BasisDecodedWithTheABIASourceChannel:
		'dekodiert mit der ABI, die eine Quelle liefert, hier nicht reproduziert',
	BasisTheABIASourceChannelServes: 'die ABI, die eine Quelle liefert',
	BasisAListSPublisher: 'der Herausgeber einer Liste',
	BasisTheExplorerSNameForTheAddress:
		'der Name, den der Explorer (Blockscout) der Adresse gibt, hier nicht geprüft',
	BasisTheReRunComparedWithTheReceipt: 'die Wiederholung, mit dem Beleg verglichen',
	BasisTheReRunDoesNotReproduceThe: 'die Wiederholung bildet den Status des Belegs nicht nach',
	BasisTheGasIsNotCompared: 'das Gas wird nicht verglichen',
	BasisStillLooking: 'Suche läuft noch',
	BasisDecodedStrictlyHereWithTheReproducedABI: 'hier strikt dekodiert, mit der reproduzierten ABI',
	BasisEachCandidateDecodedStrictlyHere: 'jeder Kandidat hier strikt dekodiert',
	BasisReadFromTheCalldataHere: 'hier aus den Aufrufdaten gelesen',
	BasisReadHereFromTheDecodedArgumentsBy:
		'hier aus den dekodierten Argumenten gelesen, nach dem Weiterleitungsschema',
	BasisDecodedStrictlyHereFromTheRequestS: 'hier strikt dekodiert, aus den Bytes der Anfrage',
	BasisTheCodeSHashReadAtThe:
		'der im Block gelesene Hash des Codes ist der hinterlegte; die Signatur ist die von Uniswap selbst',
	BasisTheOfficialERC7730Registry: 'das offizielle ERC-7730-Register',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'die Anfrage, hier mit der Beschreibung abgeglichen',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'Signatur und Hash hier geprüft; Widerruf auf EAS so, wie ein RPC ihn geliefert hat',
	BasisNoAuditorIsTrusted: 'in Ihren Einstellungen ist kein Auditor hinterlegt',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'die Attestierung jedes Auditors, dem Sie vertrauen, hier geprüft',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'hier mit einer strikten Dekodierung der Anfrage abgeglichen',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'die eigenen Antworten des Tokens auf UNDERLYING_ASSET_ADDRESS(), POOL() und borrowAllowance() nach den Aufrufen',
	BasisNotModelledByThisSimulation: 'von dieser Simulation nicht modelliert',
	BasisTheAccountSAnswersToASafe: 'die Antworten des Kontos auf die View-Funktionen eines Safe',
	BasisThisSimulationSOwnSetting: 'eigene Einstellung dieser Simulation',
	SimHowReceiptStyleGasUsedRefundsApplied:
		'verbrauchtes Gas wie im Beleg, Erstattungen eingerechnet',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'UserOperationEvent und UserOperationRevertReason des EntryPoint in der Simulation',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps am EntryPoint, aufgerufen von einem Ersatz-Bundler, mit der Operation so, wie sie signiert wurde',
	SimHowThisCallSResultApproximatedTheAccount:
		'das Ergebnis dieses Aufrufs, näherungsweise: Die Validierung des Kontos wurde nicht ausgeführt',
	SimHowThisCallSResult: 'das Ergebnis dieses Aufrufs',
	BasisNotConfirmedAgainstTheNetworkSOwn:
		'nicht anhand der eigenen Quellen des Netzwerks bestätigt',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'der fehlschlagende Aufruf und atomicRequired, wie die Anfrage es angibt',
	SimHowTheAccountSBalance: 'das Guthaben des Kontos',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf des Tokens, vorher und nachher (beantwortet vom eigenen Code des Tokens)',
	BasisTheTokenSOwnEvent: 'das eigene Event des Tokens',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'das Guthaben des Kontos und balanceOf für jeden Token, den ein Event der Simulation nennt',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'balanceOf des Tokens, abgeglichen mit seinen Events',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf liefert kein einzelnes Wort',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'allowance() des Tokens antwortet nach den Aufrufen nicht, und die Simulation hat die Genehmigung in Anspruch genommen',
	SimHowAllowanceReadAfterTheCalls: 'allowance() nach den Aufrufen gelesen',
	BasisTheTokenSOwnApprovalEvent: 'das eigene Approval-Event des Tokens',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() nach den Aufrufen gelesen',
	BasisTheTokenSOwnApprovalForAllEvent: 'das eigene ApprovalForAll-Event des Tokens',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'allowance() von Permit2 nach den Aufrufen gelesen',
	BasisPermit2SOwnApprovalOrPermitEvent: 'das eigene Approval- oder Permit-Event von Permit2',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE bei der aktuellen Nonce des Absenders, wie der RPC sie meldet; die Nonce setzt die Wallet, und jede Transaktion des Absenders, die zuvor aufgenommen wird, verschiebt den Smart Contract an eine andere Adresse',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'die Adresse der Engine weicht von der Definition von CREATE2 ab, hier neu berechnet aus Ersteller, Salt und Init-Code-Hash',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'diese Erstellung; ihre CREATE2-Adresse wird hier aus Ersteller, Salt und Init-Code-Hash neu berechnet und hängt von keiner Nonce ab',
	SimHowThisCreationAtTheSenderSNonce:
		'diese Erstellung, bei der Nonce des Absenders, die diese Simulation verwendet hat (siehe den Fakt zur Smart-Contract-Adresse)',
	SimHowTheSafeSStorageAfterTheCall: 'der Speicher des Safe nach dem Aufruf',
	SimHowTheAccountSStorageAfterTheCall: 'der Speicher des Kontos nach dem Aufruf',
	SimHowTheAccountSStorageAfterTheCalls: 'der Speicher des Kontos nach den Aufrufen',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'das eigene ModuleInstalled-/ModuleUninstalled-Event des Kontos in der Simulation',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'das eigene OwnershipTransferred-Event des Kontos in der Simulation',
	SimHowTheSafeSStorageAfterTheCall2:
		'der Speicher des Safe nach dem Aufruf, gelesen mit dem veröffentlichten Speicherlayout von Safe',
	SimHowTheSafeSOwnEventsInThe: 'die eigenen Events des Safe in der Simulation',
	BasisTheGuardSlotCouldNotBeRead: 'der Guard-Slot ließ sich nicht lesen',
	SimHowExecTransactionSReturnValue: 'der Rückgabewert von execTransaction',
	SimHowExecTransactionSResult: 'das Ergebnis von execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'Code und Nonce des Kontos nach der Simulation',
	BasisTheRequestDoesNotSayWhetherIt:
		'die Anfrage sagt nicht, ob sie gesendet oder nur signiert wird',
	BasisCREATESAddressFollowsFromTheSender:
		'die Adresse von CREATE ergibt sich aus dem Absender und seiner Nonce',
	BasisCREATESAddressFollowsFromTheSender2:
		'die Adresse von CREATE ergibt sich aus der Nonce des Absenders zum Zeitpunkt, an dem die Transaktion aufgenommen wird; die Simulation unten zeigt sie bei der aktuellen Nonce',
	BasisRecoveredHereFromTheTupleSSignature:
		'hier aus der Signatur des Tupels über keccak(0x05 ‖ rlp([chain_id, address, nonce])) wiederhergestellt, wie EIP-7702 es definiert',
	BasisNotDeterminedFromTheRequest: 'aus der Anfrage nicht ermittelt',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 überlässt das der Wallet und dem Konto',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'hier berechnet: keccak256("\\x19Ethereum Signed Message:\\n" ‖ Länge ‖ Nachricht), wie personal_sign es definiert',
	BasisReadHereFromTheMessageSText: 'hier aus dem Text der Nachricht gelesen',
	BasisReadFromTheMessageSOwnLines:
		'aus den eigenen Zeilen der Nachricht gelesen, wie EIP-4361 sie anordnet',
	BasisTheMessageSOwnFirstLine: 'die eigene erste Zeile der Nachricht',
	BasisComputedHereKeccak2560x05RlpChainId:
		'hier berechnet: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), wie EIP-7702 es definiert',
	BasisRecoveredHereFromTheTupleSSignature2:
		'hier aus der Signatur des Tupels und ihrem Gegenstück mit gespiegeltem s über keccak(0x05 ‖ rlp([chain_id, address, nonce])) wiederhergestellt, wie EIP-7702 es definiert',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'hier berechnet: keccak256("\\x19Ethereum Signed Message:\\n" ‖ Länge ‖ Bytes), wie EIP-191 und geth es definieren',
	BasisThe32BytesThemselvesAsTheRequest: 'die 32 Bytes selbst, so wie die Anfrage sie enthält',
	BasisTheCaseOfEachLetterComparedHere:
		'die Groß- und Kleinschreibung jedes Buchstabens, hier mit der EIP-55-Prüfsumme verglichen',
	BasisReadHereFromTheRequestSJSON: 'hier aus dem JSON-Text der Anfrage gelesen',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'ob die Wallet das Nachrichtenpräfix voranstellt, ist aus der Anfrage nicht ermittelt',
	BasisTheAddressIsOneElumeSOwn:
		'die Adresse steht in Elumes eigener Tabelle unter diesem Namen für diese Chain',
	BasisElumeSOwnDescriptionOfAListed:
		'Elumes eigene Beschreibung eines gelisteten Smart Contracts, nach seinem veröffentlichten Quellcode',
	BasisTheContractNameInTheSourcesA:
		'der Name des Smart Contracts im Quellcode, aus dem eine lokale Kompilierung den Code on-chain reproduziert hat',
	BasisTheTokenSOwnSymbol: 'das eigene symbol() des Tokens',
	BasisNotAsked: 'nicht abgefragt',
	BasisNotAnsweredYet: 'noch nicht beantwortet',
	BasisTheRevertDataDecodedWithTheError:
		'die Revert-Daten, dekodiert mit den Fehlereinträgen der ABI des reproduzierten Quellcodes',
	BasisTheRevertDataDecodedWithTheError2:
		'die Revert-Daten, dekodiert mit den Fehlereinträgen der ABI, die eine Quelle liefert, nicht reproduziert',
	BasisTheABIASourceChannelServesNot: 'die ABI, die eine Quelle liefert, hier nicht reproduziert',
	BasisTheABIOfTheCodeSReproduced:
		'die ABI des reproduzierten oder veröffentlichten Quellcodes zu diesem Code',
	BasisNoOutcomeFact: 'kein Fakt zum Ergebnis',
	ChainDirectoryAt: 'das Chain-Verzeichnis unter {host}',
	BasisStillRunning: 'läuft noch',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'hier aus der Anfrage berechnet: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), wie EIP-712 es definiert',
	BasisComputedHereHashStructMessage: 'hier berechnet: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'hier mit den eigenen Typen der Anfrage verglichen',
	BasisReadFromTheSignedMessage: 'aus der signierten Nachricht gelesen',
	BasisTheRequestSDomainTypeReadHere: 'der Domain-Typ der Anfrage, hier gelesen',
	BasisTheRequestSDomainComparedHereWith:
		'die Domain der Anfrage, hier mit der kanonischen Adresse verglichen',
	BasisTheDomainNamesNone: 'die Domain nennt keinen',
	BasisNamedByTheDomainButNotPart: 'von der Domain genannt, aber nicht Teil der signierten Daten',
	BasisTheRequestSSpenderAndChainCompared:
		'berechtigte Adresse und Chain der Anfrage, hier mit Elumes Liste verglichen',
	BasisNotReducedToTheSummarySItems: 'nicht auf die Einträge der Zusammenfassung reduziert',
	BasisTheTokenSOwnSymbolAndDecimals:
		'die eigenen symbol() und decimals() des Tokens, on-chain gelesen',
	BasisTheSafeSOwnVERSIONReadOn: 'das eigene VERSION() des Safe, on-chain gelesen',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'der hier berechnete keccak256 des Codes entspricht dem Hash, den safe-deployments für diese Bereitstellung veröffentlicht (jede am Code im Ethereum-Mainnet geprüft, November 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'hier aus den signierten Beträgen und Zeiten berechnet, wie es _locateCurrentAmount von Seaport tut, zur on-chain gelesenen Zeit des Blocks',
	BasisTheSimulationDoesNotShowTheRequest:
		'die Simulation zeigt die Auswirkungen der Anfrage nicht',
	BasisTheAppDataHasNotBeenRead: 'die App-Daten wurden noch nicht gelesen',
	BasisElumeSTokenList: 'Elumes Token-Liste',
	BasisTheTokenSOwnSymbolComparedHere:
		'das eigene symbol() des Tokens, hier mit Elumes Token-Liste verglichen',
	BasisDecodedWithTheABIOfTheCode:
		'dekodiert mit der ABI des eigenen reproduzierten oder veröffentlichten Quellcodes zu diesem Code',
	BasisElumeSTablesOrTheReportS: 'Elumes Tabellen oder die Karten des Berichts',
	BasisComparedHereWithTheRequest: 'hier mit der Anfrage verglichen',
	BasisTheSignedAppDataIsZero: 'das signierte appData ist null',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'keccak256 des gelieferten Texts, hier berechnet',
	BasisNoRequestWasMade: 'es wurde keine Anfrage gestellt',
	BasisKeccak256OfTheReturnedBytesComputedHere:
		'keccak256 der zurückgegebenen Bytes, hier berechnet',
	BasisTheRequestMadeFromThisBrowserIt:
		'die Anfrage aus diesem Browser: Gesendet wurde der signierte appData-Hash und sonst nichts (keine Adresse, keine Order)',
	BasisNoVerifiedAppDataDocument: 'kein verifiziertes App-Daten-Dokument',
	BasisReadFromTheVerifiedDocument: 'aus dem verifizierten Dokument gelesen',
	BasisTheDocumentIsNotJSON: 'das Dokument ist kein JSON',
	BasisTheAppSOwnNameForItself: 'der eigene Name der App, im Dokument',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'aus dem verifizierten Dokument gelesen; hier nicht ausgewertet',
	BasisAnAnomalousEncoding: 'eine ungewöhnliche Kodierung',
	BasisNotInCoWSHookFormat: 'nicht im Hook-Format von CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'aus dem verifizierten Dokument gelesen; wie es berechnet wird, regelt CoW off-chain',
	BasisCompiledHereAndComparedWithTheCode:
		'hier kompiliert und mit dem Code verglichen, den der RPC geliefert hat',
	BasisNoRPCReturnedTheCode: 'kein RPC hat den Code geliefert',
	BasisEachChannelSOwnAnswer: 'die eigene Antwort jeder Quelle',
	BasisNotCheckedYet: 'noch nicht geprüft',
	BasisTheBlockThePositionNamesAsThe:
		'der Block, den die Position nennt, wie der Knoten ihn identifiziert hat; jede Abfrage unten ist an seinen Hash gebunden',
	BasisTheLatestBlockAsTheNodeIdentified:
		'der letzte Block, wie der Knoten ihn identifiziert hat, also der, auf dem die Simulation läuft; jede Abfrage unten ist an seinen Hash gebunden',
	BasisScannedHereInTheCodeTheRPC: 'hier im Code durchsucht, den der RPC geliefert hat',
	BasisHashedHereFromTheReproducedABI: 'hier aus der reproduzierten ABI gehasht',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'aus hier kompiliertem Quellcode, der den Code reproduziert',
	BasisNoABIWasFound: 'keine ABI gefunden',
	BasisNoReport: 'kein Bericht',
	BasisTheERC7730DescriptorSRendering: 'die Darstellung der ERC-7730-Beschreibung',
	BasisNoItemStatesWhatTheRequestDoes: 'kein Eintrag sagt, was die Anfrage bewirkt',
	BasisTheListsAsked: 'die abgefragten Listen',
	BasisTheCodeReadHasNoBasis: 'der gelesene Code hat keine Grundlage',
	BasisReadFromTheMessageSOwnLines2:
		'aus den eigenen Zeilen der Nachricht gelesen, wie EIP-4361 sie anordnet, verglichen mit der Blockzeit, die ein RPC geliefert hat',
	BasisTheSignerSNonceWasNotRead: 'die Nonce des Unterzeichners wurde nicht gelesen',
	BasisTheSignerOrItsNonceIsNot: 'der Unterzeichner oder seine Nonce ist nicht bekannt',
	BasisComputedHereFromTheOperationSFields:
		'hier aus den Feldern der Operation berechnet, wie getUserOpHash ihres EntryPoint es definiert',
	BasisTheTokenSOwnSymbolAndDecimals2: 'die eigenen symbol() und decimals() des Tokens',
	BasisSourcifyAndBlockscout: 'Sourcify und Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'hier aus den eigenen Bytes der Anfrage berechnet, wie ERC-8213 es definiert',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'die Address-Security-API von GoPlus (ein nicht quelloffener Dienst)',
	AnswerNotJson: 'die Antwort ist kein JSON',
	SourcesNotCompiledBasis: 'der Quellcode ließ sich hier nicht kompilieren: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'die eigenen symbol() und decimals() des Tokens, on-chain per RPC gelesen',
	NoAbiHasSelector: 'keine ABI hat eine Funktion mit diesem Selektor',
	NotDecoded: 'nicht dekodiert',
	CalldataNoSelector: 'die Aufrufdaten haben keinen Selektor',
	DescriptorAttestedRendering:
		'die ERC-7730-Beschreibung, attestiert von einem Auditor, dem Sie vertrauen (hier geprüft)',
	AbiChannelServes: 'die von {channel} gelieferte ABI',
	DebtTokenConfirmedByPool:
		'getReserveData() des Pools nennt den Token nach den Aufrufen als Schuldtoken der Reserve',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'das Transfer-Event des Tokens vom Inhaber im Aufrufrahmen der berechtigten Adresse; dazu allowance(), vor und nach den Aufrufen gelesen: Die Genehmigung sinkt um den übertragenen Betrag',
	Permit2AllowanceReadAfter: 'allowance() von Permit2 nach den Aufrufen gelesen',
	TokenAllowanceReadAfter: 'allowance() des Tokens nach den Aufrufen gelesen',
	Permit2AllowanceNoAnswer:
		'allowance() von Permit2 hat nach den Aufrufen keine drei Wörter im gültigen Bereich geliefert',
	TokenAllowanceNoAnswer:
		'allowance() des Tokens hat nach den Aufrufen kein einzelnes Wort geliefert',
	BasisChannel: '{channel}',
	CodeReadHashed: 'der Code, gelesen im Netzwerk {chain} in Block {block}, hier gehasht',
	CodeReadAt: 'der Code, gelesen im Netzwerk {chain} in Block {block}',
	RegistryUnreadable:
		'{why}. Ohne das Register wird hier nichts so dargestellt, wie eine Beschreibung es vorsieht.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named} und die Bedeutung von {signature} laut ERC-20-Standard',
	ListNamesAddressAs: 'die Liste {title} von {publisher}, die diese Adresse als {symbol} führt',
	ListNamesAddressAsS: 'die Liste {title} von {publisher}, die diese Adresse als {symbol} führt',
	ElumeListNamesAddressAs: 'Elumes Token-Liste ({issuer}), die diese Adresse als {symbol} führt',
	SimHowSafeStorageAnd: 'der Speicher des Safe nach dem Aufruf; {how}',
	NewImplementationFound:
		'der Code der neuen Implementierung, hier gehasht und unter den veröffentlichten Bereitstellungen von Safe gefunden (safe-deployments, jede gegen das Mainnet geprüft)',
	NewImplementationCompared:
		'der Code der neuen Implementierung, mit den veröffentlichten Bereitstellungen von Safe verglichen',
	ImplementationNameReproduced:
		'der Name des Smart Contracts der Implementierung im hier reproduzierten Quellcode; der eigene Quellcode des Proxys nennt ihn {proxy}',
	ImplementationNameChannel:
		'der Name des Smart Contracts der Implementierung im Quellcode, den eine Quelle liefert; der eigene Quellcode des Proxys nennt ihn {proxy}',
	SafeReadRunOn: '{what}, ausgeführt; Grundlage: {on}',
	SafeReadOwnersThreshold: 'getOwners und getThreshold des Safe',
	SafeReadOwners: 'getOwners des Safe',
	SafeReadNonce: 'nonce() des Safe',
	SafeReadVersion: 'VERSION() des Safe',
	SafeReadGuardSlot: 'der Guard-Slot des Safe',
	SafeReadViewFunctions: 'die eigenen View-Funktionen des Safe',
	SimHowYourObservedChanges: 'die beobachteten Änderungen Ihrer Guthaben',
	SimHowSendersObservedChanges: 'die beobachteten Änderungen der Guthaben des Absenders',
	SimHowSafesObservedChanges: 'die beobachteten Änderungen der Guthaben des Safe',
	DomainHashTyped: 'hier berechnet: hashStruct der Domain, Typ {ty}',
	VerifyingContractSigned: 'der prüfende Smart Contract der Domain, signiert: {role}',
	RoleTokenChecksPermit: 'der Token, der diese Permit-Signatur prüft',
	RoleTokenChecksAuthorization: 'der Token, der diese Autorisierung prüft',
	RoleTokenChecksCancellation: 'der Token, der diese Annullierung prüft',
	RoleContractChecksAuthorization: 'der Smart Contract, der diese Autorisierung prüft',
	RoleSafeOwnersSignMessage: 'der Safe, dessen Inhaber diese Nachricht signieren',
	RoleSafeOwnersSign: 'der Safe, dessen Inhaber signieren',
	FormatCheckedPublished:
		'der Typ entspricht genau diesem Format, wie {source} dessen Typehash definiert (gelesen im November 2026; nicht gegen bereitgestellten Code geprüft)',
	FormatCheckedUniswapX:
		'der Typ entspricht genau diesem Format: der feste Anfang von Permit2 (im bereitgestellten Code von Permit2 gefunden), dann der Witness-Typ, den der Reactor {reactor} von UniswapX an Permit2 übergibt; Signaturen von Tauschenden über genau diesen Typ wurden aus Orders wiederhergestellt, die dieser Reactor im Netzwerk {on} ausgeführt hat (geprüft im November 2026)',
	FilledOnArbitrumOnly: 'Arbitrum (im Ethereum-Mainnet hat er keine ausgeführt)',
	FormatCheckedIn:
		'der Typ entspricht genau diesem Format; dieser Typehash wurde im Ethereum-Mainnet in {place} gefunden (geprüft im November 2026)',
	CheckedInEip2612: 'dem bereitgestellten Code von USDC, UNI und AAVE',
	CheckedInDai: 'dem bereitgestellten Code von DAI',
	CheckedInPermit2: 'dem bereitgestellten Code von Permit2',
	CheckedInPermit2Witness:
		'dem bereitgestellten Code von Permit2 (fester Anfang des Typs; der Witness-Typ ist der der berechtigten Adresse)',
	CheckedInSafeTx: 'dem bereitgestellten Code der Singletons von Safe 1.1.1, 1.3.0 und 1.4.1',
	CheckedInSeaport: 'dem bereitgestellten Code von Seaport 1.1, 1.4, 1.5 und 1.6',
	CheckedInCow: 'dem bereitgestellten Code des Abwicklungs-Smart-Contracts von CoW Protocol',
	CheckedInOneInch: 'dem bereitgestellten Code des AggregationRouterV6 von 1inch',
	CheckedInFiatToken: 'dem bereitgestellten Code von FiatTokenV2_2 (USDC)',
	CheckedInSafeMessage:
		'dem bereitgestellten Code des CompatibilityFallbackHandler 1.3.0 und 1.4.1 von Safe',
	CheckedInComet: 'CometExt von Compound III',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'den Schuldtoken von Aave V3',
	ProbesRunOn:
		'Testaufrufe nach der Anfrage, Grundlage: {on}, unter der Annahme, dass die Delegierung gilt und das Testkonto ETH hat',
	ChannelContractName:
		'{channel}: der Name des Smart Contracts im Quellcode, den diese Quelle liefert, hier nicht reproduziert',
	WellKnownDeployment:
		'die Adresse steht in Elumes eigener Tabelle bekannter Bereitstellungen unter diesem Namen für diese Chain, nach den veröffentlichten Bereitstellungen des Protokolls ({url})',
	GapNoExplorerForChain: 'keine Blockscout-Instanz, die Elume kennt, deckt das Netzwerk {chain} ab',
	GapSignersOwnAccount:
		'nicht abgefragt: das eigene Konto des Unterzeichners (nur sein Zustand on-chain wird gelesen)',
	GapBlockscoutUnknownAddress: 'Blockscout kennt die Adresse nicht',
	GapBlockscoutNoName: 'Blockscout gibt ihr keinen Namen',
	GapIdentifiedByCodeHash:
		'nicht abgefragt: anhand des Code-Hashes als {name} identifiziert (der hier gelesene Code ist der, den Elume dafür hinterlegt hat)',
	GapSourcifyNotAnswered: 'Sourcify hat noch nicht geantwortet',
	GapSourcifyNoRecord: 'Sourcify hat keinen Bereitstellungseintrag dafür',
	GapBlockscoutNotAskedSigner: 'Blockscout nicht abgefragt (das eigene Konto des Unterzeichners)',
	GapBlockscoutNoCreation: 'Blockscout nennt keine Erstellungstransaktion',
	GapBlockscoutUnknown: 'Blockscout kennt die Adresse nicht',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus ist in den Einstellungen ausgeschaltet',
	GapBlockTimesNotRead: 'die Blockzeiten werden nicht gelesen',
	ChainReadOnState:
		'gelesen im Netzwerk {chain}, Grundlage: {on}; jede Abfrage an diesen Hash gebunden; Aufrufe laufen in revm wie bei eth_call; nicht bewiesen',
	ChainReadAtBlock:
		'gelesen im Netzwerk {chain} in Block {block} ({hash}), Quelle: {rpc}; jede Abfrage an diesen Hash gebunden; Aufrufe laufen in revm wie bei eth_call; nicht bewiesen',
	BasisRpcAnswerAboutTx: '{rpc}, Antwort zur Transaktion {hash}',
	BasisRpcHeaderOfBlock: '{rpc}, Header von Block {block}',
	BasisRpcTraceOfBlock: '{rpc}, Trace von Block {block}',
	BasisTheRpcAsked: 'der angefragte RPC'
} satisfies Partial<Record<MsgKey, Template>>;

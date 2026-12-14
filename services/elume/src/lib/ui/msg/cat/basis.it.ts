/**
 * Messaggi del core, basi: come si sa ciò che un’affermazione dice. Frammenti brevi con l’iniziale
 * minuscola: che cosa è stato letto, dove, da chi, e se è stato controllato qui. Confluisce in `IT`
 * (`../it.ts`). Lo stato di una simulazione (`{on}`) è una frase con il suo articolo: i modelli lo
 * mettono dopo i due punti («stato di partenza: {on}»). I nomi degli RPC (`{rpc}`) hanno il loro
 * articolo: soggetto, dopo un verbo, dopo «tramite» o «secondo», mai dopo «di», «da», «a».
 */
import type { MsgKey, Template } from '../types.ts';

export const IT_BASIS = {
	BasisReadFromRequest: 'letto dalla richiesta',
	BasisSimulatedOn: '{how}; stato di partenza: {on}',
	BasisByContractEvent:
		'{on}; in base all’evento emesso dal contratto (una dichiarazione del contratto su sé stesso)',
	BasisByApprovalEvent:
		'{on}; in base all’evento Approval del token stesso (il resoconto del token su un’autorizzazione)',
	ReadOnChainAt: '{what}: lettura sulla rete con chain ID {chain} {at} ({rpc})',
	AtBlockN: 'al blocco {block}',
	AtLatestBlock: 'all’ultimo blocco',
	TheRpc: 'l’RPC',
	ProfileReadCode: 'il codice dell’indirizzo',
	ProfileReadNonce: 'il nonce dell’indirizzo (eth_getTransactionCount)',
	ProfileReadBalance: 'il saldo dell’indirizzo (eth_getBalance)',
	ProfileReadCodeNonce: 'il codice e il nonce dell’indirizzo',
	ProfileReadCreationTx: 'la transazione di creazione (eth_getTransactionByHash)',
	ProfileReadTimes: 'l’orario del blocco di creazione e quello di questo blocco',
	BlockscoutAnswerFor: 'la risposta di Blockscout per l’indirizzo ({url})',
	RpcTraceOfBlock: '{rpc}: traccia del blocco {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'decodificato con l’ABI del codice sorgente compilato qui, che corrisponde al codice sulla blockchain',
	BasisDecodedWithThePublishedSignatureOfThe:
		'decodificato con la firma di funzione pubblicata per il codice in elenco, che è quello eseguito qui',
	BasisTheTokenSOwnTransferEventIn:
		'l’evento Transfer del token stesso, nel contesto di chiamata dell’indirizzo autorizzato durante l’esecuzione; l’autorizzazione di spesa letta dopo le chiamate è senza limite e invariata',
	BasisTheAllowanceWasNotReadAfterThe:
		'l’autorizzazione di spesa non è stata letta dopo le chiamate',
	BasisDecodedWithTheABIASourceChannel:
		'decodificato con l’ABI fornita da un canale del codice sorgente, non riprodotta qui',
	BasisTheABIASourceChannelServes: 'l’ABI fornita da un canale del codice sorgente',
	BasisAListSPublisher: 'chi pubblica una lista',
	BasisTheExplorerSNameForTheAddress:
		'il nome che l’explorer (Blockscout) dà all’indirizzo, non controllato qui',
	BasisTheReRunComparedWithTheReceipt: 'la riesecuzione, confrontata con la ricevuta',
	BasisTheReRunDoesNotReproduceThe: 'la riesecuzione non riproduce l’esito della ricevuta',
	BasisTheGasIsNotCompared: 'il gas non viene confrontato',
	BasisStillLooking: 'ricerca in corso',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'decodificato qui in modo rigoroso, con l’ABI riprodotta',
	BasisEachCandidateDecodedStrictlyHere: 'ogni candidato decodificato qui in modo rigoroso',
	BasisReadFromTheCalldataHere: 'letto qui dai dati della chiamata',
	BasisReadHereFromTheDecodedArgumentsBy:
		'letto qui dagli argomenti decodificati, secondo lo schema di inoltro',
	BasisDecodedStrictlyHereFromTheRequestS:
		'decodificato qui in modo rigoroso, dai byte della richiesta',
	BasisTheCodeSHashReadAtThe:
		'l’hash del codice, letto al blocco, è quello in archivio; la firma di funzione è quella di Uniswap',
	BasisTheOfficialERC7730Registry: 'il registro ufficiale ERC-7730',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'controllato qui: la richiesta confrontata con il descrittore',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'firma e hash controllati qui; la revoca su EAS così come l’ha restituita un RPC',
	BasisNoAuditorIsTrusted: 'non hai indicato auditor di cui ti fidi',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'l’attestazione di ogni auditor di cui ti fidi, controllata qui',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'confrontato qui con una decodifica rigorosa della richiesta',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'le risposte del token stesso a UNDERLYING_ASSET_ADDRESS(), POOL() e borrowAllowance() dopo le chiamate',
	BasisNotModelledByThisSimulation: 'non modellato da questa simulazione',
	BasisTheAccountSAnswersToASafe: 'le risposte dell’account alle funzioni view di un Safe',
	BasisThisSimulationSOwnSetting: 'un’impostazione di questa simulazione',
	SimHowReceiptStyleGasUsedRefundsApplied:
		'il gas usato come in una ricevuta, con i rimborsi applicati',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'UserOperationEvent e UserOperationRevertReason dell’EntryPoint durante l’esecuzione',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps sull’EntryPoint, da un bundler sostitutivo, con l’operazione così come è firmata',
	SimHowThisCallSResultApproximatedTheAccount:
		'il risultato di questa chiamata, approssimato: la validazione dell’account non è stata eseguita',
	SimHowThisCallSResult: 'il risultato di questa chiamata',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'non confermato dalle fonti della rete stessa',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'la chiamata che fallisce, e atomicRequired come lo indica la richiesta',
	SimHowTheAccountSBalance: 'il saldo dell’account',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf del token, prima e dopo (risponde il codice del token stesso)',
	BasisTheTokenSOwnEvent: 'l’evento del token stesso',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'il saldo dell’account, e balanceOf per ogni token indicato da un evento dell’esecuzione',
	SimHowTheTokenSBalanceOfAgainstItsEvents:
		'balanceOf del token, confrontato con gli eventi del token',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf non risponde con una sola parola di 32 byte',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'allowance() del token non risponde dopo le chiamate, e l’esecuzione ha attinto all’autorizzazione di spesa',
	SimHowAllowanceReadAfterTheCalls: 'allowance() letta dopo le chiamate',
	BasisTheTokenSOwnApprovalEvent: 'l’evento Approval del token stesso',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() letta dopo le chiamate',
	BasisTheTokenSOwnApprovalForAllEvent: 'l’evento ApprovalForAll del token stesso',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'allowance() di Permit2 letta dopo le chiamate',
	BasisPermit2SOwnApprovalOrPermitEvent: 'l’evento Approval o Permit di Permit2 stesso',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE al nonce attuale del mittente, come lo riporta l’RPC; il nonce lo imposta il wallet, e qualsiasi transazione del mittente inclusa prima sposta il contratto a un altro indirizzo',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'l’indirizzo dato dal motore di esecuzione è diverso da quello definito da CREATE2, ricalcolato qui da creatore, salt e hash dell’init code',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'questa creazione; il suo indirizzo CREATE2 è ricalcolato qui da creatore, salt e hash dell’init code, e non dipende da alcun nonce',
	SimHowThisCreationAtTheSenderSNonce:
		'questa creazione, al nonce del mittente usato da questa simulazione (vedi il fatto sull’indirizzo del contratto)',
	SimHowTheSafeSStorageAfterTheCall: 'lo storage del Safe dopo la chiamata',
	SimHowTheAccountSStorageAfterTheCall: 'lo storage dell’account dopo la chiamata',
	SimHowTheAccountSStorageAfterTheCalls: 'lo storage dell’account dopo le chiamate',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'l’evento ModuleInstalled / ModuleUninstalled dell’account stesso durante l’esecuzione',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'l’evento OwnershipTransferred dell’account stesso durante l’esecuzione',
	SimHowTheSafeSStorageAfterTheCall2:
		'lo storage del Safe dopo la chiamata, letto con lo schema di storage pubblicato da Safe',
	SimHowTheSafeSOwnEventsInThe: 'gli eventi del Safe stesso durante l’esecuzione',
	BasisTheGuardSlotCouldNotBeRead: 'non è stato possibile leggere lo slot del guard',
	SimHowExecTransactionSReturnValue: 'il valore restituito da execTransaction',
	SimHowExecTransactionSResult: 'il risultato di execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'il codice e il nonce dell’account dopo l’esecuzione',
	BasisTheRequestDoesNotSayWhetherIt: 'la richiesta non dice se viene inviata o soltanto firmata',
	BasisCREATESAddressFollowsFromTheSender:
		'l’indirizzo di CREATE deriva dal mittente e dal suo nonce',
	BasisCREATESAddressFollowsFromTheSender2:
		'l’indirizzo di CREATE deriva dal nonce del mittente nel momento in cui la transazione viene inclusa; la simulazione qui sotto lo mostra al nonce attuale',
	BasisRecoveredHereFromTheTupleSSignature:
		'recuperato qui dalla firma della tupla su keccak(0x05 ‖ rlp([chain_id, address, nonce])), come lo definisce EIP-7702',
	BasisNotDeterminedFromTheRequest: 'non determinato dalla richiesta',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 lo lascia decidere al wallet e all’account',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'calcolato qui: keccak256("\\x19Ethereum Signed Message:\\n" ‖ lunghezza ‖ messaggio), come lo definisce personal_sign',
	BasisReadHereFromTheMessageSText: 'letto qui dal testo del messaggio',
	BasisReadFromTheMessageSOwnLines:
		'letto dalle righe del messaggio stesso, nell’ordine stabilito da EIP-4361',
	BasisTheMessageSOwnFirstLine: 'la prima riga del messaggio stesso',
	BasisComputedHereKeccak2560x05RlpChainId:
		'calcolato qui: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), come lo definisce EIP-7702',
	BasisRecoveredHereFromTheTupleSSignature2:
		'recuperato qui dalla firma della tupla e dalla sua gemella con s ribaltato, su keccak(0x05 ‖ rlp([chain_id, address, nonce])), come lo definisce EIP-7702',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'calcolato qui: keccak256("\\x19Ethereum Signed Message:\\n" ‖ lunghezza ‖ byte), come lo definiscono EIP-191 e geth',
	BasisThe32BytesThemselvesAsTheRequest: 'i 32 byte stessi, così come li porta la richiesta',
	BasisTheCaseOfEachLetterComparedHere:
		'maiuscole e minuscole di ogni lettera, confrontate qui con il checksum EIP-55',
	BasisReadHereFromTheRequestSJSON: 'letto qui dal testo JSON della richiesta',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'se il wallet antepone il prefisso dei messaggi non è determinato dalla richiesta',
	BasisTheAddressIsOneElumeSOwn:
		'l’indirizzo è tra quelli che la tabella di Elume elenca con questo nome su questa rete',
	BasisElumeSOwnDescriptionOfAListed:
		'la descrizione di Elume di un contratto elencato, ricavata dal suo codice sorgente pubblicato',
	BasisTheContractNameInTheSourcesA:
		'il nome del contratto nel codice sorgente da cui una compilazione locale ha riprodotto il codice sulla blockchain',
	BasisTheTokenSOwnSymbol: 'symbol() del token stesso',
	BasisNotAsked: 'non interpellato',
	BasisNotAnsweredYet: 'risposta non ancora arrivata',
	BasisTheRevertDataDecodedWithTheError:
		'i dati del revert, decodificati con le voci di errore dell’ABI del codice sorgente riprodotto',
	BasisTheRevertDataDecodedWithTheError2:
		'i dati del revert, decodificati con le voci di errore dell’ABI fornita da un canale del codice sorgente, non riprodotta',
	BasisTheABIASourceChannelServesNot:
		'l’ABI fornita da un canale del codice sorgente, non riprodotta qui',
	BasisTheABIOfTheCodeSReproduced: 'l’ABI del codice sorgente, riprodotto o pubblicato',
	BasisNoOutcomeFact: 'nessun fatto sull’esito',
	ChainDirectoryAt: 'l’elenco delle reti su {host}',
	BasisStillRunning: 'ancora in corso',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'calcolato qui dalla richiesta: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), come lo definisce EIP-712',
	BasisComputedHereHashStructMessage: 'calcolato qui: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'confrontato qui con i tipi della richiesta stessa',
	BasisReadFromTheSignedMessage: 'letto dal messaggio firmato',
	BasisTheRequestSDomainTypeReadHere: 'il tipo del dominio della richiesta, letto qui',
	BasisTheRequestSDomainComparedHereWith:
		'il dominio della richiesta, confrontato qui con l’indirizzo canonico',
	BasisTheDomainNamesNone: 'il dominio non ne indica nessuno',
	BasisNamedByTheDomainButNotPart: 'indicato dal dominio, ma escluso da ciò che si firma',
	BasisTheRequestSSpenderAndChainCompared:
		'l’indirizzo autorizzato e la rete della richiesta, confrontati qui con la lista di Elume',
	BasisNotReducedToTheSummarySItems: 'non ridotto alle voci del riepilogo',
	BasisTheTokenSOwnSymbolAndDecimals:
		'symbol() e decimals() del token stesso, letti sulla blockchain',
	BasisTheSafeSOwnVERSIONReadOn: 'VERSION() del Safe stesso, letta sulla blockchain',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'il keccak256 del codice, calcolato qui, è uguale all’hash che safe-deployments pubblica per quel contratto (ognuno controllato con il suo codice sulla mainnet di Ethereum, novembre 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'calcolato qui dagli importi e dagli orari firmati, come fa _locateCurrentAmount di Seaport, all’orario del blocco letto sulla blockchain',
	BasisTheSimulationDoesNotShowTheRequest: 'la simulazione non mostra gli effetti della richiesta',
	BasisTheAppDataHasNotBeenRead: 'gli app data non sono ancora stati letti',
	BasisElumeSTokenList: 'la lista di token di Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'symbol() del token stesso, confrontato qui con la lista di token di Elume',
	BasisDecodedWithTheABIOfTheCode:
		'decodificato con l’ABI del codice sorgente stesso, riprodotto o pubblicato',
	BasisElumeSTablesOrTheReportS: 'le tabelle di Elume o le schede del report',
	BasisComparedHereWithTheRequest: 'confrontato qui con la richiesta',
	BasisTheSignedAppDataIsZero: 'l’appData firmato è zero',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'keccak256 del testo fornito, calcolato qui',
	BasisNoRequestWasMade: 'non è stata fatta nessuna richiesta',
	BasisKeccak256OfTheReturnedBytesComputedHere: 'keccak256 dei byte restituiti, calcolato qui',
	BasisTheRequestMadeFromThisBrowserIt:
		'la richiesta fatta da questo browser: ha inviato l’hash dell’appData firmato e nient’altro (nessun indirizzo, nessun ordine)',
	BasisNoVerifiedAppDataDocument: 'nessun documento di app data con hash controllato',
	BasisReadFromTheVerifiedDocument: 'letto dal documento controllato',
	BasisTheDocumentIsNotJSON: 'il documento non è JSON',
	BasisTheAppSOwnNameForItself: 'il nome che l’app dà a sé stessa, nel documento',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'letto dal documento controllato; non interpretato qui',
	BasisAnAnomalousEncoding: 'una codifica anomala',
	BasisNotInCoWSHookFormat: 'non nel formato degli hook di CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'letto dal documento controllato; come viene addebitato lo stabilisce una regola off-chain di CoW',
	BasisCompiledHereAndComparedWithTheCode:
		'compilato qui e confrontato con il codice restituito dall’RPC',
	BasisNoRPCReturnedTheCode: 'nessun RPC ha restituito il codice',
	BasisEachChannelSOwnAnswer: 'la risposta di ciascun canale',
	BasisNotCheckedYet: 'non ancora controllato',
	BasisTheBlockThePositionNamesAsThe:
		'il blocco indicato dalla posizione, come lo ha identificato il nodo; ogni lettura qui sotto è vincolata al suo hash',
	BasisTheLatestBlockAsTheNodeIdentified:
		'l’ultimo blocco come lo ha identificato il nodo, quello su cui gira la simulazione; ogni lettura qui sotto è vincolata al suo hash',
	BasisScannedHereInTheCodeTheRPC: 'analizzato qui, nel codice restituito dall’RPC',
	BasisHashedHereFromTheReproducedABI: 'hash calcolato qui dall’ABI riprodotta',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'da codice sorgente compilato qui che riproduce il codice',
	BasisNoABIWasFound: 'non è stata trovata nessuna ABI',
	BasisNoReport: 'nessun report',
	BasisTheERC7730DescriptorSRendering: 'la visualizzazione del descrittore ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes: 'nessuna voce dice che cosa fa la richiesta',
	BasisTheListsAsked: 'le liste consultate',
	BasisTheCodeReadHasNoBasis: 'la lettura del codice non ha una base',
	BasisReadFromTheMessageSOwnLines2:
		'letto dalle righe del messaggio stesso, nell’ordine stabilito da EIP-4361, confrontato con l’orario del blocco restituito da un RPC',
	BasisTheSignerSNonceWasNotRead: 'il nonce del firmatario non è stato letto',
	BasisTheSignerOrItsNonceIsNot: 'il firmatario o il suo nonce non sono noti',
	BasisComputedHereFromTheOperationSFields:
		'calcolato qui dai campi dell’operazione, come lo definisce getUserOpHash del suo EntryPoint',
	BasisTheTokenSOwnSymbolAndDecimals2: 'symbol() e decimals() del token stesso',
	BasisSourcifyAndBlockscout: 'Sourcify e Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'calcolato qui dai byte della richiesta stessa, come lo definisce ERC-8213',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'l’API Address Security di GoPlus (un servizio a codice chiuso)',
	AnswerNotJson: 'la risposta non è JSON',
	SourcesNotCompiledBasis: 'non è stato possibile compilare qui il codice sorgente: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers: 'symbol() e decimals() del token stesso, letti sulla blockchain via RPC',
	NoAbiHasSelector: 'nessuna ABI ha una funzione con questo selettore',
	NotDecoded: 'non decodificato',
	CalldataNoSelector: 'i dati della chiamata non hanno un selettore',
	DescriptorAttestedRendering:
		'il descrittore ERC-7730, attestato da un auditor di cui ti fidi (controllato qui)',
	AbiChannelServes: 'l’ABI fornita da {channel}',
	DebtTokenConfirmedByPool:
		'getReserveData() del pool, dopo le chiamate, indica il token come token di debito della riserva',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'il Transfer del token dal proprietario nel contesto di chiamata dell’indirizzo autorizzato, e allowance() letta prima e dopo le chiamate, scesa di quanto è stato spostato',
	Permit2AllowanceReadAfter: 'allowance() di Permit2 letta dopo le chiamate',
	TokenAllowanceReadAfter: 'allowance() del token letta dopo le chiamate',
	Permit2AllowanceNoAnswer:
		'allowance() di Permit2 non ha risposto con tre parole nei limiti previsti dopo le chiamate',
	TokenAllowanceNoAnswer:
		'allowance() del token non ha risposto con una sola parola di 32 byte dopo le chiamate',
	BasisChannel: '{channel}',
	CodeReadHashed:
		'il codice, letto sulla rete con chain ID {chain} al blocco {block}, con l’hash calcolato qui',
	CodeReadAt: 'il codice, letto sulla rete con chain ID {chain} al blocco {block}',
	RegistryUnreadable:
		'{why^}. Senza il registro, qui niente viene mostrato come lo descrive un descrittore.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, e il significato di {signature} secondo lo standard ERC-20',
	ListNamesAddressAs: 'la lista {title} di {publisher}, che indica questo indirizzo come {symbol}',
	ListNamesAddressAsS: 'la lista {title} di {publisher}, che indica questo indirizzo come {symbol}',
	ElumeListNamesAddressAs:
		'la lista di token di Elume ({issuer}), che indica questo indirizzo come {symbol}',
	SimHowSafeStorageAnd: 'lo storage del Safe dopo la chiamata; {how}',
	NewImplementationFound:
		'il codice della nuova implementazione, con l’hash calcolato qui e trovato tra i contratti pubblicati da Safe (safe-deployments, ognuno controllato sulla mainnet)',
	NewImplementationCompared:
		'il codice della nuova implementazione, confrontato con i contratti pubblicati da Safe',
	ImplementationNameReproduced:
		'il nome del contratto di implementazione, nel codice sorgente riprodotto qui; il codice sorgente del proxy stesso lo chiama {proxy}',
	ImplementationNameChannel:
		'il nome del contratto di implementazione, nel codice sorgente fornito da un canale; il codice sorgente del proxy stesso lo chiama {proxy}',
	SafeReadRunOn: '{what}; stato di partenza: {on}',
	SafeReadOwnersThreshold: 'getOwners e getThreshold del Safe',
	SafeReadOwners: 'getOwners del Safe',
	SafeReadNonce: 'nonce() del Safe',
	SafeReadVersion: 'VERSION() del Safe',
	SafeReadGuardSlot: 'lo slot del guard del Safe',
	SafeReadViewFunctions: 'le funzioni view del Safe stesso',
	SimHowYourObservedChanges: 'le variazioni di saldo osservate sul tuo account',
	SimHowSendersObservedChanges: 'le variazioni di saldo osservate sull’account del mittente',
	SimHowSafesObservedChanges: 'le variazioni di saldo osservate sul Safe',
	DomainHashTyped: 'calcolato qui: hashStruct del dominio, con il tipo {ty}',
	VerifyingContractSigned: 'il contratto di verifica del dominio, firmato: {role}',
	RoleTokenChecksPermit: 'il token che controlla questa firma Permit',
	RoleTokenChecksAuthorization: 'il token che controlla questa autorizzazione',
	RoleTokenChecksCancellation: 'il token che controlla questo annullamento',
	RoleContractChecksAuthorization: 'il contratto che controlla questa autorizzazione',
	RoleSafeOwnersSignMessage: 'il Safe i cui proprietari firmano questo messaggio',
	RoleSafeOwnersSign: 'il Safe i cui proprietari firmano',
	FormatCheckedPublished:
		'il suo tipo è esattamente quello di questo formato, con il typehash definito da {source} (letto a novembre 2026; non controllato sul codice pubblicato sulla blockchain)',
	FormatCheckedUniswapX:
		'il suo tipo è esattamente quello di questo formato: l’inizio fisso di Permit2 (trovato nel codice di Permit2 sulla blockchain), poi il tipo witness che il reactor {reactor} di UniswapX passa a Permit2; da ordini che quel reactor ha eseguito sulla rete {on} sono state recuperate firme di chi scambia proprio su questo tipo (controllato a novembre 2026)',
	FilledOnArbitrumOnly: 'Arbitrum (non ne ha eseguito nessuno sulla mainnet di Ethereum)',
	FormatCheckedIn:
		'il suo tipo è esattamente quello di questo formato; quel typehash è stato trovato {place} sulla mainnet di Ethereum (controllato a novembre 2026)',
	CheckedInEip2612: 'nel codice di USDC, UNI e AAVE',
	CheckedInDai: 'nel codice di DAI',
	CheckedInPermit2: 'nel codice di Permit2',
	CheckedInPermit2Witness:
		'nel codice di Permit2 (l’inizio fisso del tipo; il tipo witness lo definisce l’indirizzo autorizzato)',
	CheckedInSafeTx: 'nel codice dei singleton Safe 1.1.1, 1.3.0 e 1.4.1',
	CheckedInSeaport: 'nel codice di Seaport 1.1, 1.4, 1.5 e 1.6',
	CheckedInCow: 'nel codice del contratto di regolamento di CoW Protocol',
	CheckedInOneInch: 'nel codice di AggregationRouterV6 di 1inch',
	CheckedInFiatToken: 'nel codice di FiatTokenV2_2 di USDC',
	CheckedInSafeMessage: 'nel codice di CompatibilityFallbackHandler 1.3.0 e 1.4.1 di Safe',
	CheckedInComet: 'in CometExt di Compound III',
	CheckedInMorpho: 'in Morpho Blue',
	CheckedInAave: 'nei token di debito di Aave V3',
	ProbesRunOn:
		'chiamate di prova eseguite dopo la richiesta, presupponendo la delega e gli ETH di chi le esegue; stato di partenza: {on}',
	ChannelContractName:
		'{channel}: il nome del contratto nel codice sorgente che fornisce, non riprodotto qui',
	WellKnownDeployment:
		'l’indirizzo è tra quelli che la tabella di Elume dei contratti noti elenca con questo nome su questa rete, in base agli indirizzi pubblicati dal protocollo ({url})',
	GapNoExplorerForChain:
		'nessuna istanza di Blockscout nota a Elume copre la rete con chain ID {chain}',
	GapSignersOwnAccount:
		'non interpellato: è l’account del firmatario (se ne legge solo lo stato sulla blockchain)',
	GapBlockscoutUnknownAddress: 'Blockscout non conosce l’indirizzo',
	GapBlockscoutNoName: 'Blockscout non gli dà un nome',
	GapIdentifiedByCodeHash:
		'non interpellato: identificato dall’hash del codice come {name} (il codice letto qui è quello che Elume ha in archivio per questo contratto)',
	GapSourcifyNotAnswered: 'Sourcify non ha ancora risposto',
	GapSourcifyNoRecord: 'Sourcify non ha dati di creazione per questo contratto',
	GapBlockscoutNotAskedSigner: 'Blockscout non interpellato (è l’account del firmatario)',
	GapBlockscoutNoCreation: 'Blockscout non indica una transazione di creazione',
	GapBlockscoutUnknown: 'Blockscout non lo conosce',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus è disattivato nelle impostazioni',
	GapBlockTimesNotRead: 'gli orari dei blocchi non vengono letti',
	ChainReadOnState:
		'letto sulla rete con chain ID {chain}, stato di partenza: {on}; ogni lettura è vincolata a quell’hash; le chiamate sono eseguite in revm come farebbe eth_call; non dimostrato',
	ChainReadAtBlock:
		'letto sulla rete con chain ID {chain} al blocco {block} ({hash}) tramite {rpc}, con ogni lettura vincolata a quell’hash; le chiamate sono eseguite in revm come farebbe eth_call; non dimostrato',
	BasisRpcAnswerAboutTx: '{rpc}: risposta sulla transazione {hash}',
	BasisRpcHeaderOfBlock: '{rpc}: intestazione del blocco {block}',
	BasisRpcTraceOfBlock: '{rpc}: traccia del blocco {block}',
	BasisTheRpcAsked: 'l’RPC interpellato'
} satisfies Partial<Record<MsgKey, Template>>;

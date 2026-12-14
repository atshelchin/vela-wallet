/**
 * Les messages du cœur, fondements : comment chaque affirmation est connue (« lu dans la demande »,
 * « décodé ici… », « selon le RPC »). Des groupes nominaux en minuscules, cités après un libellé.
 * Répartis dans `FR` (`../fr.ts`). Le fichier de l’auteur français (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const FR_BASIS = {
	BasisReadFromRequest: 'lu dans la demande',
	BasisSimulatedOn: '{how}, sur {on}',
	BasisByContractEvent:
		'{on}; d’après l’événement émis par le contrat (ce que le contrat déclare de lui-même)',
	BasisByApprovalEvent:
		'{on}; d’après l’événement Approval du jeton lui-même (ce que le jeton déclare de l’autorisation)',
	ReadOnChainAt: '{what}: lecture sur la chaîne {chain} {at} ({rpc})',
	AtBlockN: 'au bloc {block}',
	AtLatestBlock: 'au dernier bloc',
	TheRpc: 'le RPC',
	ProfileReadCode: 'son code',
	ProfileReadNonce: 'son nonce (eth_getTransactionCount)',
	ProfileReadBalance: 'son solde (eth_getBalance)',
	ProfileReadCodeNonce: 'son code et son nonce',
	ProfileReadCreationTx: 'la transaction de création (eth_getTransactionByHash)',
	ProfileReadTimes: 'l’heure du bloc de création et celle de ce bloc',
	BlockscoutAnswerFor: 'la réponse de Blockscout pour l’adresse ({url})',
	RpcTraceOfBlock: '{rpc}, sa trace du bloc {block}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'décodé avec l’ABI de sources compilées ici et rapprochées du code présent sur la blockchain',
	BasisDecodedWithThePublishedSignatureOfThe:
		'décodé avec la signature publiée du code répertorié qui s’exécute ici',
	BasisTheTokenSOwnTransferEventIn:
		'l’événement Transfer du jeton lui-même, dans le cadre d’exécution du bénéficiaire; l’autorisation lue après les appels est illimitée et inchangée',
	BasisTheAllowanceWasNotReadAfterThe: 'l’autorisation n’a pas été lue après les appels',
	BasisDecodedWithTheABIASourceChannel:
		'décodé avec l’ABI que fournit une plateforme de sources, non reproduite ici',
	BasisTheABIASourceChannelServes: 'l’ABI que fournit une plateforme de sources',
	BasisAListSPublisher: 'l’éditeur d’une liste',
	BasisTheExplorerSNameForTheAddress:
		'le nom que l’explorateur donne à l’adresse (Blockscout), non vérifié ici',
	BasisTheReRunComparedWithTheReceipt: 'la réexécution, comparée au reçu',
	BasisTheReRunDoesNotReproduceThe: 'la réexécution ne reproduit pas le statut du reçu',
	BasisTheGasIsNotCompared: 'le gas n’est pas comparé',
	BasisStillLooking: 'recherche en cours',
	BasisDecodedStrictlyHereWithTheReproducedABI: 'décodé strictement ici, avec l’ABI reproduite',
	BasisEachCandidateDecodedStrictlyHere: 'chaque candidat décodé strictement ici',
	BasisReadFromTheCalldataHere: 'lu ici dans les données d’appel',
	BasisReadHereFromTheDecodedArgumentsBy:
		'lu ici dans les arguments décodés, selon le schéma de transmission',
	BasisDecodedStrictlyHereFromTheRequestS: 'décodé strictement ici, à partir des octets de la demande',
	BasisTheCodeSHashReadAtThe:
		'le hash du code, lu au bloc, est celui qui est répertorié; la signature est celle d’Uniswap',
	BasisTheOfficialERC7730Registry: 'le registre officiel ERC-7730',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'vérifié ici: la demande confrontée au descripteur',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'signature et hash vérifiés ici; révocation EAS telle qu’un RPC l’a renvoyée',
	BasisNoAuditorIsTrusted: 'aucun auditeur dans votre liste',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'l’attestation de chaque auditeur de votre liste, vérifiée ici',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'recoupé ici avec un décodage strict de la demande',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'les réponses du jeton lui-même à UNDERLYING_ASSET_ADDRESS(), POOL() et borrowAllowance() après les appels',
	BasisNotModelledByThisSimulation: 'non modélisé par cette simulation',
	BasisTheAccountSAnswersToASafe: 'les réponses du compte aux fonctions de lecture d’un Safe',
	BasisThisSimulationSOwnSetting: 'un réglage propre à cette simulation',
	SimHowReceiptStyleGasUsedRefundsApplied: 'gas consommé au sens du reçu, remboursements déduits',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'les événements UserOperationEvent et UserOperationRevertReason de l’EntryPoint dans l’exécution simulée',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps sur l’EntryPoint, depuis un bundler de substitution, avec l’opération telle que signée',
	SimHowThisCallSResultApproximatedTheAccount:
		'le résultat de cet appel, approximatif: la validation du compte n’a pas été exécutée',
	SimHowThisCallSResult: 'le résultat de cet appel',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'non vérifié auprès des sources propres au réseau',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'l’appel qui échoue, et atomicRequired tel que la demande l’indique',
	SimHowTheAccountSBalance: 'le solde du compte',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf du jeton, avant et après (c’est le code du jeton lui-même qui répond)',
	BasisTheTokenSOwnEvent: 'l’événement du jeton lui-même',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'le solde du compte, et balanceOf pour chaque jeton que nomme un événement de l’exécution simulée',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'balanceOf du jeton, confronté à ses événements',
	BasisBalanceOfDoesNotAnswerASingleWord: 'balanceOf ne renvoie pas exactement un mot de 32 octets',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'la fonction allowance() du jeton ne répond pas après les appels, et l’exécution simulée a puisé dans l’autorisation',
	SimHowAllowanceReadAfterTheCalls: 'allowance() lue après les appels',
	BasisTheTokenSOwnApprovalEvent: 'l’événement Approval du jeton lui-même',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() lue après les appels',
	BasisTheTokenSOwnApprovalForAllEvent: 'l’événement ApprovalForAll du jeton lui-même',
	SimHowPermit2SAllowanceReadAfterTheCalls: 'allowance() de Permit2 lue après les appels',
	BasisPermit2SOwnApprovalOrPermitEvent: 'l’événement Approval ou Permit de Permit2 lui-même',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE au nonce actuel de l’expéditeur, tel que le RPC l’indique; c’est le portefeuille qui fixe le nonce, et toute transaction de l’expéditeur incluse avant celle-ci place le contrat à une autre adresse',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'l’adresse donnée par le moteur de simulation diffère de celle que définit CREATE2, recalculée ici à partir du créateur, du sel et du hash du code d’initialisation',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'cette création; son adresse CREATE2 est recalculée ici à partir du créateur, du sel et du hash du code d’initialisation, et ne dépend d’aucun nonce',
	SimHowThisCreationAtTheSenderSNonce:
		'cette création, au nonce de l’expéditeur qu’a utilisé cette simulation (voir le constat sur l’adresse du contrat)',
	SimHowTheSafeSStorageAfterTheCall: 'le stockage du Safe après l’appel',
	SimHowTheAccountSStorageAfterTheCall: 'le stockage du compte après l’appel',
	SimHowTheAccountSStorageAfterTheCalls: 'le stockage du compte après les appels',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'l’événement ModuleInstalled / ModuleUninstalled du compte lui-même dans l’exécution simulée',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'l’événement OwnershipTransferred du compte lui-même dans l’exécution simulée',
	SimHowTheSafeSStorageAfterTheCall2:
		'le stockage du Safe après l’appel, lu selon la disposition de stockage publiée par Safe',
	SimHowTheSafeSOwnEventsInThe: 'les événements du Safe lui-même dans l’exécution simulée',
	BasisTheGuardSlotCouldNotBeRead: 'l’emplacement du guard n’a pas pu être lu',
	SimHowExecTransactionSReturnValue: 'la valeur de retour d’execTransaction',
	SimHowExecTransactionSResult: 'le résultat d’execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'le code et le nonce du compte après l’exécution simulée',
	BasisTheRequestDoesNotSayWhetherIt:
		'la demande n’indique pas si elle est envoyée ou seulement signée',
	BasisCREATESAddressFollowsFromTheSender:
		'l’adresse CREATE découle de l’expéditeur et de son nonce',
	BasisCREATESAddressFollowsFromTheSender2:
		'l’adresse CREATE découle du nonce de l’expéditeur au moment où la transaction est incluse; la simulation ci-dessous la calcule avec le nonce actuel',
	BasisRecoveredHereFromTheTupleSSignature:
		'récupéré ici à partir de la signature du tuple sur keccak(0x05 ‖ rlp([chain_id, address, nonce])), comme le définit EIP-7702',
	BasisNotDeterminedFromTheRequest: 'non déterminé à partir de la demande',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 le laisse au portefeuille et au compte',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'calculé ici: keccak256("\\x19Ethereum Signed Message:\\n" ‖ longueur ‖ message), comme le définit personal_sign',
	BasisReadHereFromTheMessageSText: 'lu ici dans le texte du message',
	BasisReadFromTheMessageSOwnLines:
		'lu dans les lignes du message lui-même, telles qu’EIP-4361 les organise',
	BasisTheMessageSOwnFirstLine: 'la première ligne du message lui-même',
	BasisComputedHereKeccak2560x05RlpChainId:
		'calculé ici: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), comme le définit EIP-7702',
	BasisRecoveredHereFromTheTupleSSignature2:
		'récupéré ici à partir de la signature du tuple et de sa jumelle à s inversé sur keccak(0x05 ‖ rlp([chain_id, address, nonce])), comme le définit EIP-7702',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'calculé ici: keccak256("\\x19Ethereum Signed Message:\\n" ‖ longueur ‖ octets), comme le définissent EIP-191 et geth',
	BasisThe32BytesThemselvesAsTheRequest:
		'les 32 octets eux-mêmes, tels que la demande les contient',
	BasisTheCaseOfEachLetterComparedHere:
		'la casse de chaque lettre, comparée ici à la somme de contrôle EIP-55',
	BasisReadHereFromTheRequestSJSON: 'lu ici dans le texte JSON de la demande',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'l’ajout du préfixe de message par le portefeuille n’est pas déterminé à partir de la demande',
	BasisTheAddressIsOneElumeSOwn:
		'l’adresse figure sous ce nom, sur cette chaîne, dans la table interne d’Elume',
	BasisElumeSOwnDescriptionOfAListed:
		'la description par Elume d’un contrat répertorié, d’après sa source publiée',
	BasisTheContractNameInTheSourcesA:
		'le nom du contrat dans les sources à partir desquelles une compilation locale a reproduit le code présent sur la blockchain',
	BasisTheTokenSOwnSymbol: 'symbol() du jeton lui-même',
	BasisNotAsked: 'non consulté',
	BasisNotAnsweredYet: 'pas encore de réponse',
	BasisTheRevertDataDecodedWithTheError:
		'les données d’échec (revert), décodées avec les entrées d’erreur de l’ABI des sources reproduites',
	BasisTheRevertDataDecodedWithTheError2:
		'les données d’échec (revert), décodées avec les entrées d’erreur de l’ABI que fournit une plateforme de sources, non reproduite',
	BasisTheABIASourceChannelServesNot:
		'l’ABI que fournit une plateforme de sources, non reproduite ici',
	BasisTheABIOfTheCodeSReproduced: 'l’ABI des sources reproduites ou publiées du code',
	BasisNoOutcomeFact: 'aucun constat de résultat',
	ChainDirectoryAt: 'l’annuaire de chaînes du site {host}',
	BasisStillRunning: 'en cours d’exécution',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'calculé ici à partir de la demande: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), comme le définit EIP-712',
	BasisComputedHereHashStructMessage: 'calculé ici: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'comparé ici aux types de la demande elle-même',
	BasisReadFromTheSignedMessage: 'lu dans le message signé',
	BasisTheRequestSDomainTypeReadHere: 'le type de domaine de la demande, lu ici',
	BasisTheRequestSDomainComparedHereWith:
		'le domaine de la demande, comparé ici à l’adresse canonique',
	BasisTheDomainNamesNone: 'le domaine n’en indique aucun',
	BasisNamedByTheDomainButNotPart: 'indiqué par le domaine, mais hors de ce qui est signé',
	BasisTheRequestSSpenderAndChainCompared:
		'le bénéficiaire et la chaîne de la demande, comparés ici à la liste d’Elume',
	BasisNotReducedToTheSummarySItems: 'non ramené aux éléments du résumé',
	BasisTheTokenSOwnSymbolAndDecimals:
		'symbol() et decimals() du jeton lui-même, lus sur la blockchain',
	BasisTheSafeSOwnVERSIONReadOn: 'VERSION() du Safe lui-même, lue sur la blockchain',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'le keccak256 du code, calculé ici, est égal au hash que safe-deployments publie pour ce déploiement (chacun vérifié par rapport à son code sur le réseau principal Ethereum, novembre 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'calculé ici à partir des montants et des heures signés, comme le fait _locateCurrentAmount de Seaport, à l’heure du bloc lue sur la blockchain',
	BasisTheSimulationDoesNotShowTheRequest:
		'la simulation ne montre pas les effets de la demande',
	BasisTheAppDataHasNotBeenRead: 'les données d’application (app data) n’ont pas encore été lues',
	BasisElumeSTokenList: 'la liste de jetons d’Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'symbol() du jeton lui-même, comparé ici à la liste de jetons d’Elume',
	BasisDecodedWithTheABIOfTheCode:
		'décodé avec l’ABI des sources reproduites ou publiées du code lui-même',
	BasisElumeSTablesOrTheReportS: 'les tables d’Elume ou les cartes du rapport',
	BasisComparedHereWithTheRequest: 'comparé ici à la demande',
	BasisTheSignedAppDataIsZero: 'l’appData signé vaut zéro',
	BasisKeccak256OfTheSuppliedTextComputedHere: 'keccak256 du texte fourni, calculé ici',
	BasisNoRequestWasMade: 'aucune requête n’a été envoyée',
	BasisKeccak256OfTheReturnedBytesComputedHere: 'keccak256 des octets renvoyés, calculé ici',
	BasisTheRequestMadeFromThisBrowserIt:
		'la requête envoyée depuis ce navigateur: elle a transmis le hash de l’appData signé et rien d’autre (ni adresse, ni ordre)',
	BasisNoVerifiedAppDataDocument: 'aucun document app data vérifié',
	BasisReadFromTheVerifiedDocument: 'lu dans le document vérifié',
	BasisTheDocumentIsNotJSON: 'le document n’est pas du JSON',
	BasisTheAppSOwnNameForItself:
		'le nom que l’application se donne elle-même, dans le document',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'lu dans le document vérifié; non interprété ici',
	BasisAnAnomalousEncoding: 'un encodage anormal',
	BasisNotInCoWSHookFormat: 'pas au format de hook de CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'lu dans le document vérifié; la façon dont il est facturé relève d’une règle de CoW hors blockchain',
	BasisCompiledHereAndComparedWithTheCode:
		'compilé ici et comparé au code renvoyé par le RPC',
	BasisNoRPCReturnedTheCode: 'aucun RPC n’a renvoyé le code',
	BasisEachChannelSOwnAnswer: 'la réponse propre à chaque plateforme',
	BasisNotCheckedYet: 'pas encore vérifié',
	BasisTheBlockThePositionNamesAsThe:
		'le bloc qu’indique la position, tel que le nœud l’a identifié; chaque lecture ci-dessous est liée à son hash',
	BasisTheLatestBlockAsTheNodeIdentified:
		'le dernier bloc tel que le nœud l’a identifié, celui sur lequel s’exécute la simulation; chaque lecture ci-dessous est liée à son hash',
	BasisScannedHereInTheCodeTheRPC: 'recherché ici, dans le code renvoyé par le RPC',
	BasisHashedHereFromTheReproducedABI: 'hash calculé ici à partir de l’ABI reproduite',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'd’après des sources compilées ici qui reproduisent le code',
	BasisNoABIWasFound: 'aucune ABI trouvée',
	BasisNoReport: 'aucun rapport',
	BasisTheERC7730DescriptorSRendering: 'le rendu du descripteur ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes: 'aucun élément n’indique ce que fait la demande',
	BasisTheListsAsked: 'les listes consultées',
	BasisTheCodeReadHasNoBasis: 'aucune source n’établit le code lu',
	BasisReadFromTheMessageSOwnLines2:
		'lu dans les lignes du message lui-même, telles qu’EIP-4361 les organise, au regard de l’heure du bloc renvoyée par un RPC',
	BasisTheSignerSNonceWasNotRead: 'le nonce du signataire n’a pas été lu',
	BasisTheSignerOrItsNonceIsNot: 'le signataire ou son nonce est inconnu',
	BasisComputedHereFromTheOperationSFields:
		'calculé ici à partir des champs de l’opération, comme le définit getUserOpHash de son EntryPoint',
	BasisTheTokenSOwnSymbolAndDecimals2: 'symbol() et decimals() du jeton lui-même',
	BasisSourcifyAndBlockscout: 'Sourcify et Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'calculé ici à partir des octets de la demande elle-même, comme le définit ERC-8213',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'l’API d’analyse d’adresses de GoPlus (un service propriétaire, au fonctionnement non public)',
	AnswerNotJson: 'la réponse n’est pas du JSON',
	SourcesNotCompiledBasis: 'les sources n’ont pas pu être compilées ici: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers:
		'symbol() et decimals() du jeton lui-même, lus sur la blockchain par RPC',
	NoAbiHasSelector: 'aucune ABI n’a de fonction avec ce sélecteur',
	NotDecoded: 'non décodé',
	CalldataNoSelector: 'les données d’appel n’ont pas de sélecteur',
	DescriptorAttestedRendering:
		'le descripteur ERC-7730, attesté par un auditeur de votre liste (vérifié ici)',
	AbiChannelServes: 'l’ABI que fournit la plateforme {channel}',
	DebtTokenConfirmedByPool:
		'getReserveData() du pool, après les appels, désigne ce jeton comme le jeton de dette de la réserve',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'l’événement Transfer du jeton depuis le propriétaire, dans le cadre d’exécution du bénéficiaire, et allowance() lue avant et après les appels, en baisse de ce qui a été transféré',
	Permit2AllowanceReadAfter: 'allowance() de Permit2 lue après les appels',
	TokenAllowanceReadAfter: 'allowance() du jeton lue après les appels',
	Permit2AllowanceNoAnswer:
		'après les appels, allowance() de Permit2 n’a pas renvoyé trois mots aux valeurs admissibles',
	TokenAllowanceNoAnswer: 'allowance() du jeton n’a pas renvoyé exactement un mot de 32 octets après les appels',
	BasisChannel: '{channel}',
	CodeReadHashed: 'son code, lu sur la chaîne {chain} au bloc {block}, hash calculé ici',
	CodeReadAt: 'son code, lu sur la chaîne {chain} au bloc {block}',
	RegistryUnreadable:
		'{why}. Sans le registre, rien n’est présenté ici comme un descripteur le décrirait.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, et le sens que donne la norme ERC-20 à {signature}',
	ListNamesAddressAs:
		'la liste {title}, publiée par {publisher}, qui désigne cette adresse comme {symbol}',
	ListNamesAddressAsS:
		'la liste {title}, publiée par {publisher}, qui désigne cette adresse comme {symbol}',
	ElumeListNamesAddressAs:
		'la liste de jetons d’Elume ({issuer}), qui désigne cette adresse comme {symbol}',
	SimHowSafeStorageAnd: 'le stockage du Safe après l’appel; {how}',
	NewImplementationFound:
		'le code de la nouvelle implémentation, haché ici et trouvé parmi les déploiements publiés par Safe (safe-deployments, chacun vérifié sur le réseau principal)',
	NewImplementationCompared:
		'le code de la nouvelle implémentation, comparé aux déploiements publiés par Safe',
	ImplementationNameReproduced:
		'le nom du contrat d’implémentation, dans des sources reproduites ici; les sources du proxy lui-même le nomment {proxy}',
	ImplementationNameChannel:
		'le nom du contrat d’implémentation, dans les sources que fournit une plateforme; les sources du proxy lui-même le nomment {proxy}',
	SafeReadRunOn: '{what}: exécution sur {on}',
	SafeReadOwnersThreshold: 'getOwners et getThreshold du Safe',
	SafeReadOwners: 'getOwners du Safe',
	SafeReadNonce: 'nonce() du Safe',
	SafeReadVersion: 'VERSION() du Safe',
	SafeReadGuardSlot: 'l’emplacement du guard du Safe',
	SafeReadViewFunctions: 'les fonctions de lecture du Safe lui-même',
	SimHowYourObservedChanges: 'les variations de solde observées sur votre compte',
	SimHowSendersObservedChanges: 'les variations de solde observées sur le compte de l’expéditeur',
	SimHowSafesObservedChanges: 'les variations de solde observées sur le Safe',
	DomainHashTyped: 'calculé ici: hashStruct du domaine, de type {ty}',
	VerifyingContractSigned: 'le contrat de vérification indiqué dans le domaine signé: {role}',
	RoleTokenChecksPermit: 'le jeton qui vérifie cette signature Permit',
	RoleTokenChecksAuthorization: 'le jeton qui vérifie cette autorisation',
	RoleTokenChecksCancellation: 'le jeton qui vérifie cette annulation',
	RoleContractChecksAuthorization: 'le contrat qui vérifie cette autorisation',
	RoleSafeOwnersSignMessage: 'le Safe dont les propriétaires signent ce message',
	RoleSafeOwnersSign: 'le Safe dont les propriétaires signent',
	FormatCheckedPublished:
		'son type est exactement celui de ce format, d’après le typehash tel que le définit {source} (lu en novembre 2026; non vérifié par rapport au code déployé)',
	FormatCheckedUniswapX:
		'son type est exactement celui de ce format: le début fixe de Permit2 (trouvé dans le code déployé de Permit2), puis le type witness que le reactor {reactor} d’UniswapX transmet à Permit2; des signatures d’utilisateurs portant exactement sur ce type ont été récupérées à partir d’ordres que ce reactor a exécutés sur {on} (vérifié en novembre 2026)',
	FilledOnArbitrumOnly: 'Arbitrum (il n’en a exécuté aucun sur le réseau principal Ethereum)',
	FormatCheckedIn:
		'son type est exactement celui de ce format; ce typehash a été trouvé dans {place} sur le réseau principal Ethereum (vérifié en novembre 2026)',
	CheckedInEip2612: 'le code déployé d’USDC, d’UNI et d’AAVE',
	CheckedInDai: 'le code déployé de DAI',
	CheckedInPermit2: 'le code déployé de Permit2',
	CheckedInPermit2Witness:
		'le code déployé de Permit2 (le début fixe du type; le type witness est celui du bénéficiaire)',
	CheckedInSafeTx: 'le code déployé des singletons Safe 1.1.1, 1.3.0 et 1.4.1',
	CheckedInSeaport: 'le code déployé de Seaport 1.1, 1.4, 1.5 et 1.6',
	CheckedInCow: 'le code déployé du contrat de règlement de CoW Protocol',
	CheckedInOneInch: 'le code déployé d’AggregationRouterV6 de 1inch',
	CheckedInFiatToken: 'le code déployé de FiatTokenV2_2 d’USDC',
	CheckedInSafeMessage:
		'le code déployé de CompatibilityFallbackHandler 1.3.0 et 1.4.1 de Safe',
	CheckedInComet: 'CometExt de Compound III',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'les jetons de dette d’Aave V3',
	ProbesRunOn:
		'sondes exécutées après la demande, sur {on}, en supposant la délégation en place et l’ETH fourni à la sonde',
	ChannelContractName:
		'{channel}: le nom du contrat dans les sources qu’il fournit, non reproduites ici',
	WellKnownDeployment:
		'l’adresse figure sous ce nom, sur cette chaîne, dans la table interne d’Elume des déploiements connus, d’après les déploiements publiés par le protocole ({url})',
	GapNoExplorerForChain: 'aucune instance Blockscout connue d’Elume ne couvre la chaîne {chain}',
	GapSignersOwnAccount:
		'non consulté: le compte du signataire lui-même (seul son état sur la blockchain est lu)',
	GapBlockscoutUnknownAddress: 'Blockscout ne connaît pas l’adresse',
	GapBlockscoutNoName: 'Blockscout ne lui donne aucun nom',
	GapIdentifiedByCodeHash:
		'non consulté: identifié par le hash de son code comme {name} (le code lu ici est celui qu’Elume a répertorié pour lui)',
	GapSourcifyNotAnswered: 'pas encore de réponse de Sourcify',
	GapSourcifyNoRecord: 'Sourcify n’a aucune trace de son déploiement',
	GapBlockscoutNotAskedSigner: 'Blockscout non consulté (le compte du signataire lui-même)',
	GapBlockscoutNoCreation: 'Blockscout n’indique aucune transaction de création',
	GapBlockscoutUnknown: 'Blockscout ne le connaît pas',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus est désactivé dans les paramètres',
	GapBlockTimesNotRead: 'les heures de bloc ne sont pas lues',
	ChainReadOnState:
		'lu sur la chaîne {chain}, sur l’état suivant: {on}; chaque lecture liée à ce hash; appels exécutés dans revm comme le ferait eth_call; non prouvé',
	ChainReadAtBlock:
		'lu sur la chaîne {chain} au bloc {block} ({hash}) selon {rpc}, chaque lecture liée à ce hash; appels exécutés dans revm comme le ferait eth_call; non prouvé',
	BasisRpcAnswerAboutTx: '{rpc}, sa réponse sur la transaction {hash}',
	BasisRpcHeaderOfBlock: '{rpc}, l’en-tête du bloc {block}',
	BasisRpcTraceOfBlock: '{rpc}, sa trace du bloc {block}',
	BasisTheRpcAsked: 'le RPC consulté'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * Les mots français des ensembles fermés du cœur (`MsgWord`), les attributions de citation
 * (`QuoteBy`), les séparateurs (`MsgSep`) et les ordinaux. Chaque mot est donné dans la forme que
 * ses gabarits emploient (docs/locales.md §4.3) :
 *
 * - les noms de réseau sont des noms propres, cités après un nom français (« sur le réseau
 *   {network} », « les règles propres au réseau {network} ») ;
 * - Spender (`{spender:a}` : « accordée au bénéficiaire de l’autorisation »), Subject
 *   (`{who:de}` : « nonce du contrat de vérification ») et Rendered (`{whole:de}` : « de l’appel »,
 *   « du message ») ont les formes contractées dont leurs gabarits ont besoin ;
 * - Field porte son genre (m, f, mp : « les frais de base ») pour l’accord (« trop grand / trop
 *   grande / trop grands ») ;
 * - Status* est dit d’une transaction confirmée, au passé composé (« elle a réussi »), Run*Word
 *   d’une réexécution, au présent (« la réexécution échoue ») ;
 * - Account* commence par son déterminant (« votre compte », « le compte de l’expéditeur »,
 *   « le Safe ») : ses gabarits le placent en sujet ou après « pour », jamais après « de » ni « à ».
 */
import type { LocaleWords } from './words.ts';

const de = (base: string, deForm: string, a: string, gender = 'm') => ({
	base,
	gender,
	forms: { de: deForm, a }
});

export const WORDS_FR = {
	words: {
		SpenderTheSpender: de(
			'le bénéficiaire de l’autorisation',
			'du bénéficiaire de l’autorisation',
			'au bénéficiaire de l’autorisation'
		),
		Spender1inchRouter: de('le routeur 1inch', 'du routeur 1inch', 'au routeur 1inch'),
		SpenderNotCanonicalPermit2: de(
			'le contrat de vérification (qui n’est pas à l’adresse canonique de Permit2)',
			'du contrat de vérification (qui n’est pas à l’adresse canonique de Permit2)',
			'au contrat de vérification (qui n’est pas à l’adresse canonique de Permit2)'
		),
		SignInUri: 'URI',
		SignInVersion: 'version',
		SignInChainId: 'ID de chaîne',
		SignInNonce: 'nonce',
		SignInIssuedAt: 'date d’émission',
		SignInExpirationTime: 'date d’expiration',
		SignInNotBefore: 'début de validité',
		SignInRequestId: 'ID de demande',
		NotSet: 'non défini',
		FormatEip2612: 'Signature Permit EIP-2612 (une autorisation de dépense de jetons)',
		FormatDai: 'Signature Permit de type DAI (une autorisation de dépense de jetons)',
		FormatPermit2Single: 'Autorisation Permit2 (PermitSingle)',
		FormatPermit2Batch: 'Autorisations Permit2 (PermitBatch)',
		FormatPermit2Transfer: 'Transfert ponctuel par Permit2 (PermitTransferFrom)',
		FormatPermit2BatchTransfer:
			'Transferts ponctuels groupés par Permit2 (PermitBatchTransferFrom)',
		FormatPermit2Witness:
			'Transfert ponctuel par Permit2 avec données witness (PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'Ordre UniswapX (ExclusiveDutchOrder, signé via Permit2)',
		FormatUniswapXV2: 'Ordre UniswapX (V2DutchOrder, signé via Permit2)',
		FormatUniswapXV3: 'Ordre UniswapX (V3DutchOrder, signé via Permit2)',
		FormatSafeTx: 'Transaction Safe (SafeTx, Safe 1.1.1 et versions ultérieures)',
		FormatSeaport: 'Ordre Seaport (OrderComponents)',
		FormatCow: 'Ordre CoW Protocol',
		FormatOneInch: 'Ordre à cours limité 1inch (v4)',
		FormatTransferAuthorization: 'Transfert signé (EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'Transfert signé, exécuté par son destinataire (EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization: 'Annulation d’un transfert signé (EIP-3009 CancelAuthorization)',
		FormatSafeMessage: 'Message Safe (SafeMessage, ERC-1271 via le fallback handler du Safe)',
		FormatCometAuthorization: 'Désignation d’un gestionnaire Compound III (Comet allowBySig)',
		FormatMorphoAuthorization: 'Autorisation Morpho Blue (setAuthorizationWithSig)',
		FormatAaveDelegation: 'Délégation de crédit Aave V3 (DelegationWithSig)',
		SubjectPermit2: { base: 'Permit2', gender: 'm', forms: { de: 'de Permit2', a: 'à Permit2' } },
		SubjectVerifyingContract: de(
			'Le contrat de vérification',
			'du contrat de vérification',
			'au contrat de vérification'
		),
		FieldBlockNumber: { base: 'le numéro de bloc', gender: 'm' },
		FieldBlockHash: { base: 'le hash du bloc', gender: 'm' },
		FieldParentHash: { base: 'le hash du bloc parent', gender: 'm' },
		FieldTimestamp: { base: 'l’horodatage du bloc', gender: 'm' },
		FieldGasLimit: { base: 'la limite de gas du bloc', gender: 'f' },
		FieldMiner: { base: 'le mineur du bloc', gender: 'm' },
		FieldMixHash: { base: 'le mixHash du bloc', gender: 'm' },
		FieldBaseFee: { base: 'les frais de base', gender: 'mp' },
		FieldDifficulty: { base: 'la difficulté du bloc', gender: 'f' },
		FieldExcessBlobGas: { base: 'l’excédent de blob gas', gender: 'm' },
		FieldBlobGasUsed: { base: 'le blob gas consommé', gender: 'm' },
		FieldL1BlockNumber: { base: 'le numéro de bloc L1', gender: 'm' },
		FieldBalance: { base: 'un solde', gender: 'm' },
		FieldNonce: { base: 'un nonce', gender: 'm' },
		FieldStorageWord: { base: 'un mot de stockage', gender: 'm' },
		FieldTraceNonce: { base: 'un nonce de la trace', gender: 'm' },
		FieldTraceBalance: { base: 'un solde de la trace', gender: 'm' },
		FieldTxIndex: { base: 'l’index de la transaction', gender: 'm' },
		FieldTxBlockNumber: { base: 'le numéro de bloc de la transaction', gender: 'm' },
		PanicAssert: 'une assertion a échoué',
		PanicOverflow: 'dépassement de capacité arithmétique (overflow ou underflow)',
		PanicDivisionByZero: 'division ou modulo par zéro',
		PanicInvalidEnum: 'valeur d’énumération invalide',
		PanicCorruptStorage: 'tableau d’octets corrompu dans le stockage',
		PanicPopEmpty: 'pop sur un tableau vide',
		PanicOutOfBounds: 'index de tableau hors limites',
		PanicTooMuchMemory: 'trop de mémoire allouée',
		PanicUninitializedFunction: 'appel d’une fonction non initialisée',
		PanicUnknown: 'code de panique inconnu',
		SafeGs010: 'pas assez de gas pour la transaction Safe (son safeTxGas)',
		SafeGs011: 'le remboursement du gas n’a pas pu être payé en ETH',
		SafeGs012: 'le remboursement du gas n’a pas pu être payé dans le jeton de gas',
		SafeGs013: 'l’appel a échoué et, avec safeTxGas et gasPrice à 0, toute l’exécution est annulée',
		SafeGs020: 'les signatures sont trop courtes pour le seuil',
		SafeGs021: 'la signature d’un propriétaire qui est un contrat n’est pas valide',
		SafeGs025: 'il manque l’approbation de ce hash par un propriétaire',
		SafeGs026:
			'un signataire n’est pas propriétaire du Safe, ou les signataires ne sont pas dans l’ordre croissant',
		SafeGs001: 'aucun seuil n’est défini pour le Safe',
		ProxyEip1167: 'Proxy minimal EIP-1167',
		ProxyEip7511: 'Proxy minimal EIP-7511',
		ProxyEip1967: 'Proxy EIP-1967',
		ProxyEip1822: 'Proxy EIP-1822 (UUPS)',
		ProxyZeppelinOs: 'Proxy ZeppelinOS',
		ProxyEip2535: 'Diamond EIP-2535',
		ProxySafe: 'Proxy Safe',
		ProxyEip897: 'Proxy EIP-897',
		ProxyCompoundUnitroller: 'Unitroller de type Compound (comptrollerImplementation)',
		Message: {
			base: 'message',
			gender: 'm',
			forms: { de: 'du message', a: 'au message', le: 'le message' }
		},
		Call: {
			base: 'appel',
			gender: 'm',
			forms: { de: 'de l’appel', a: 'à l’appel', le: 'l’appel' }
		},
		TemplateSend: 'Envoyer',
		TemplateSendFrom: 'Envoyer depuis',
		TemplateApprove: 'Autoriser',
		TemplateIncreaseAllowance: 'Augmenter l’autorisation',
		TemplateDecreaseAllowance: 'Réduire l’autorisation',
		NetEthereum: 'Ethereum',
		NetSepolia: 'Sepolia',
		NetHoodi: 'Hoodi',
		NetBnbChain: 'BNB Chain',
		NetPolygon: 'Polygon',
		NetAvalanche: 'Avalanche C-Chain',
		NetGnosis: 'Gnosis',
		NetArbitrumOne: 'Arbitrum One',
		NetArbitrumNova: 'Arbitrum Nova',
		NetRobinhood: 'Robinhood Chain',
		NetOptimism: 'OP Mainnet',
		NetBase: 'Base',
		NetWorldChain: 'World Chain',
		NetUnichain: 'Unichain',
		NetInk: 'Ink',
		NetSoneium: 'Soneium',
		NetMantle: 'Mantle',
		NetCelo: 'Celo',
		NetXLayer: 'X Layer',
		NetArc: 'Arc',
		NetArcTestnet: 'Arc Testnet',
		NetTempo: 'Tempo',
		NetTempoModerato: 'Tempo Moderato',
		NetMonad: 'Monad',
		NetKaia: 'Kaia',
		NetKaiaKairos: 'Kaia Kairos',
		GapL1DataFee: 'les frais de données L1, facturés en plus du gas',
		GapOperatorFee: 'les frais d’opérateur',
		GapArbitrumL1Gas:
			'le gas facturé pour les données L1, qui s’impute sur la limite de gas (l’exécution simulée dispose ici de toute la limite)',
		GapFeeRecipient: 'la destination des frais (Ethereum brûle les frais de base)',
		GapSystemTransactions: 'les transactions système propres au réseau',
		GapNoRefunds:
			'le fait que le réseau ne rembourse pas de gas (le gas indiqué ici est inférieur)',
		GapHalfLimitCharged: 'le fait que le réseau facture au moins la moitié de la limite de gas',
		GapGasLimitCharged: 'le fait que le réseau facture la totalité de la limite de gas',
		GapPip88Gas:
			'les coûts en gas de Polygon (PIP-88) pour le stockage et certains précompilés (le gas indiqué ici est inférieur; une limite de gas serrée peut être dépassée sur la blockchain)',
		GapMonadGas:
			'les coûts en gas propres à Monad pour les accès à froid, le stockage, la mémoire et les précompilés (une limite de gas serrée peut être dépassée sur la blockchain)',
		GapTempoGas:
			'le gas de Tempo pour la création d’état, 250 000 par nouvel emplacement de stockage ou nouveau compte (une limite de gas serrée peut être dépassée sur la blockchain)',
		GapMantleTokenRatio:
			'la mise à l’échelle du gas par le ratio de jeton de Mantle, avant la mise à niveau Arsia',
		GapKaiaComputationCost:
			'la limite de coût de calcul de Kaia, qui peut arrêter une transaction à laquelle il reste du gas',
		GapFeeToken: 'les frais payés dans un jeton plutôt que dans la monnaie native',
		GapArcTransferLogs: 'l’événement Transfer qu’Arc émet à chaque mouvement d’USDC natif',
		GapSubsecondBlocks:
			'la seconde à laquelle le prochain bloc est horodaté: Base produit un bloc toutes les 200 ms et en horodate cinq à la même seconde; l’exécution simulée reprend donc la seconde du dernier bloc, alors que le suivant peut porter la seconde d’après',
		GapMonadDelegatedLimits: 'ce que Monad refuse à un compte délégué par EIP-7702',
		UnconfirmedTxGasCap: 'la limite de gas par transaction',
		UnconfirmedCodeSize: 'les limites de taille des contrats',
		UnconfirmedPrecompileLimits: 'les limites d’entrée des précompilés',
		UnconfirmedP256Price: 'le prix en gas de P256VERIFY',
		UnconfirmedCalldataFloor: 'l’application ou non du plancher de données d’appel d’EIP-7623',
		UnconfirmedGenesisRules: 'les règles d’Ethereum avec lesquelles le réseau a démarré',
		UnconfirmedRevmAmsterdam:
			'la question de savoir si les règles Amsterdam de revm couvrent toutes celles du réseau',
		AccountYours: 'votre compte',
		AccountTheSenders: 'le compte de l’expéditeur',
		AccountTheSafe: 'le Safe',
		BuiltinArbitrumPrecompile: 'l’un des précompilés d’Arbitrum (ArbSys et apparentés)',
		BuiltinArbitrumNodeInterface: 'NodeInterface d’Arbitrum, auquel seul un nœud répond',
		BuiltinArbOs: 'le compte système d’ArbOS',
		BuiltinStylusProgram: 'un programme Stylus (WebAssembly)',
		BuiltinBnbPrecompile: 'l’un des précompilés propres à BNB Chain',
		BuiltinCas20Token: 'un jeton CAS20 (jetons natifs de BNB Chain, BEP-702)',
		BuiltinCas20System: 'la factory CAS20 ou l’un de ses registres',
		BuiltinB20Token: 'un jeton B20 (jetons natifs de Base)',
		BuiltinBaseSystem:
			'l’un des précompilés système de Base (factory et registres B20, contexte de transaction, gestionnaire de nonces)',
		BuiltinCeloTransfer: 'le précompilé de transfert de Celo, qu’utilise le jeton CELO',
		BuiltinAvalancheNativeAsset: 'l’un des précompilés d’actifs natifs d’Avalanche',
		BuiltinAvalancheWarp: 'la messagerie Warp d’Avalanche',
		BuiltinArcNativeCoin:
			'l’un des précompilés de la monnaie native d’Arc (l’USDC comme monnaie de gas)',
		BuiltinTip20Token: 'un jeton TIP-20 (stablecoins de Tempo)',
		BuiltinTempoSystem: 'l’un des précompilés système de Tempo (frais, échange, registres, clés)',
		BuiltinMonadStaking: 'le précompilé de staking de Monad',
		BuiltinMonadReserve: 'le précompilé de solde de réserve de Monad',
		BuiltinKaiaPrecompile: 'l’un des précompilés propres à Kaia',
		BuiltinKaiaLegacyPrecompile:
			'une adresse qui est un précompilé propre à Kaia pour les contrats déployés avant son fork Istanbul',
		StatusSucceeded: 'a réussi',
		StatusFailed: 'a échoué',
		RunSucceedsWord: 'réussit',
		RunFailsWord: 'échoue',
		TraceRefused: 'les RPC interrogés n’ont pas fourni la trace du bloc',
		TraceTooLarge: 'la trace du bloc était trop volumineuse pour être récupérée',
		TraceInconsistent: 'la trace du bloc se contredisait: aucune partie n’en a été utilisée',
		TraceOther: 'la trace du bloc n’a pas pu être utilisée',
		GasNetworkRules:
			'les règles de gas de ce réseau ne sont pas modélisées ici: les chiffres ne sont pas comparables',
		GasArbitrumNoL1: 'le reçu n’indique pas quelle part du gas est allée aux données L1',
		GasRunInconclusive: 'la réexécution n’est pas allée à son terme',
		SpenderPermit2: { base: 'Permit2', gender: 'm', forms: { de: 'de Permit2', a: 'à Permit2' } },
		NetEthereumMainnet: 'Ethereum Mainnet',
		HookPre: 'avant l’échange',
		HookPost: 'après l’échange',
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: 'déclaration',
		SignInResources: 'ressources'
	},
	/** À qui sont les mots d’une citation (`QuoteBy`), comme le dit le titre d’une citation. */
	quoteBy: {
		Node: 'le texte d’origine du nœud',
		Contract: 'le texte d’origine du contrat',
		Channel: 'le texte d’origine de la plateforme de sources',
		Descriptor: 'le texte d’origine de l’auteur du descripteur',
		List: 'le texte d’origine de la liste de jetons',
		Provider: 'le texte d’origine du fournisseur',
		Request: 'le texte même de la demande',
		Tool: 'le texte d’origine de l’outil',
		Template: 'le modèle ERC-20 d’Elume',
		Transport: 'le texte d’origine de la requête réseau'
	},
	/**
	 * La jonction d’une liste qui n’est pas une liste de noms (propositions, phrases, libellés et
	 * valeurs) ; une liste de noms est jointe par `Intl.ListFormat` (« A, B et C »). Les espaces
	 * insécables avant « ; » et « : » sont posées par la passe typographique.
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: ' et ',
		Colon: ': ',
		Space: ' '
	},
	/**
	 * Un rang : « 168e », et « 1re » pour 1. Le cœur ne l’emploie que pour une transaction
	 * (« 168e transaction du bloc »), donc au féminin ; les gabarits le placent en apposition, sans
	 * article (« la transaction 0x…, 168e transaction du bloc 123 »).
	 */
	ordinal: (n: number, intl: string) => (n === 1 ? '1re' : `${n.toLocaleString(intl)}e`)
} satisfies LocaleWords;

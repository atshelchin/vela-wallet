/**
 * Les messages du cœur, contrats : code, sources, compilation, proxy, signatures de fonction.
 * Répartis dans `FR` (`../fr.ts`). Les noms de RPC (`RpcName*`) portent leur article (« votre RPC »,
 * « le RPC public ») : les gabarits les placent après « par », « selon » ou en sujet.
 */
import type { MsgKey, Template } from '../types.ts';

const TAKEN_AS_RETURNED = 'd’après {rpc} (non prouvé)';
const UPGRADEABLE =
	'Le proxy enregistre l’adresse du code qui s’exécute (son implémentation): celui qui contrôle le proxy peut donc le faire pointer vers un autre code à tout moment.';

export const FR_CONTRACTS = {
	ValueNone: 'aucun',
	ValueUnknown: 'inconnu',
	ItemList: '{items}',
	RpcNameUser: 'votre RPC ({host})',
	RpcNamePrivate: 'le service RPC d’Elume',
	RpcNamePublic: 'le RPC public ({host})',
	RpcAttemptError: '{rpc}: erreur {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'aucun RPC connu pour la chaîne {chain}: ajoutez-en un',
	LatestBlockReadDropped: 'la lecture du dernier bloc a été abandonnée',
	NoRpcAnswered: 'aucun RPC n’a répondu',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'la transaction n’est pas dans un bloc',
	PinTxInGenesis: 'la transaction est dans le bloc genesis',
	PinNoBlock: 'le nœud n’a renvoyé aucun bloc',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode n’a pas renvoyé une chaîne',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: `{bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}, ${TAKEN_AS_RETURNED}`,
	BytecodeNone: `aucun, ${TAKEN_AS_RETURNED}`,
	DelegationRunsCodeOf: `le compte exécute le code de l’adresse {delegate}: {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}, ${TAKEN_AS_RETURNED}`,
	CheckedThroughDelegate:
		'Les sources et l’ABI ci-dessous sont celles du délégué. Le compte peut changer de délégation plus tard; cette description vaut pour son état actuel.',
	CodeNotReadByAnyRpc:
		'Aucun RPC n’a renvoyé le code ({attempts}): rien n’a donc pu lui être comparé. Ajoutez un RPC pour cette chaîne afin de le vérifier.',
	LocalCompileExact:
		'solc {version} dans le navigateur a reproduit le code présent sur la blockchain: correspondance exacte, métadonnées comprises',
	LocalCompilePartial:
		'solc {version} dans le navigateur a reproduit le code présent sur la blockchain: correspondance, à l’exception des métadonnées',
	FilledLibraryAddresses: 'adresses de bibliothèques {addresses}',
	FilledImmutables:
		'{n|one:{n} valeur immuable (immutable)|many:{n} de valeurs immuables (immutable)|other:{n} valeurs immuables (immutable)}',
	FilledMetadataSections:
		'{n|one:{n} section de métadonnées, localisée|many:{n} de sections de métadonnées, localisées|other:{n} sections de métadonnées, localisées} par une seconde compilation (le contrat en intègre d’autres)',
	PartialMatchSourcesMayDiffer:
		'Le code est identique, mais les sources peuvent différer de celles déployées sur des points qui ne le modifient pas: commentaires, noms, organisation des fichiers.',
	SourcesDoNotReproduce:
		'{channel} indique que ces sources sont vérifiées, mais solc {version} dans le navigateur les a compilées en un autre code ({reason}). L’ABI ainsi fournie n’est donc qu’une déclaration.',
	SourcesDoNotReproduceNoChannel:
		'La plateforme indique que ces sources sont vérifiées, mais solc {version} dans le navigateur les a compilées en un autre code ({reason}). L’ABI qu’elle fournit n’est donc qu’une déclaration.',
	SourcesNotCompiled:
		'Les sources n’ont pas pu être compilées ici: {reason}. L’ABI fournie par {channel} n’est qu’une déclaration.',
	SourcesNotCompiledNoChannel:
		'Les sources n’ont pas pu être compilées ici: {reason}. L’ABI de la plateforme n’est qu’une déclaration.',
	NotCompiledTakenOnWord:
		'{reason}: la vérification ({claim}) et l’ABI fournies par {channel} sont acceptées sur parole, sans être reproduites ici.',
	AbiFromLocalCompile:
		'issue de la compilation locale ({n|one:{n} fonction|many:{n} de fonctions|other:{n} fonctions})',
	AbiAsChannelServes:
		'telle que la fournit {channel}, non reproduite ({n|one:{n} fonction|many:{n} de fonctions|other:{n} fonctions})',
	AbiAsTheChannelServes:
		'telle que la fournit la plateforme, non reproduite ({n|one:{n} fonction|many:{n} de fonctions|other:{n} fonctions})',
	CompileUnavailable: 'solc n’a pas pu s’exécuter dans le navigateur: {reason}',
	CompileSecondFailed:
		'la seconde compilation, qui localise les métadonnées intégrées, a échoué: {reason}',
	CompileNoSources: 'l’entrée au format Standard JSON ne contient aucune source',
	CompileInputNotObject: 'l’entrée au format Standard JSON n’est pas un objet',
	CompileSettingsNotObject: 'les paramètres de l’entrée Standard JSON ne sont pas un objet',
	CompileOutputNotJson: 'la sortie du compilateur n’est pas du JSON',
	CompileOutputNotObject: 'la sortie du compilateur n’est pas un objet',
	CompileReportedErrors: 'le compilateur a signalé des erreurs: {errors}',
	CompileOutputNoContracts: 'la sortie du compilateur ne contient aucun contrat',
	CompileOutputNoContract: 'la sortie du compilateur ne contient pas le contrat {name}',
	CompileNoDeployedBytecode: 'le contrat {name} n’a pas de bytecode déployé dans la sortie',
	CompileNoBytecodeObject: 'le contrat {name} n’a pas d’objet bytecode',
	CompileReferenceListUnreadable: 'une liste de références est illisible',
	CompileSourcesNotInput: 'les sources de la plateforme ne forment pas une entrée de compilateur',
	CompileEditedOtherMetadata: 'la compilation modifiée a d’autres sections de métadonnées',
	MismatchLength:
		'le code recompilé fait {compiled} octets, le code présent sur la blockchain {on_chain}',
	MismatchBytes: 'le code recompilé diffère du code présent sur la blockchain',
	MismatchBadOutput: 'la sortie du compilateur est inexploitable: {reason}',
	BadOutputLibraryNot20: 'une référence de bibliothèque ne fait pas 20 octets',
	BadOutputOutsideCode: 'une référence pointe hors du code',
	BadOutputTruncatedPlaceholder: 'un espace réservé de bibliothèque tronqué',
	BadOutputNotHex: 'le bytecode n’est pas en hexadécimal',
	GetCodeNotHex: 'la réponse d’eth_getCode n’est pas en hexadécimal',
	NotAttemptedTrustChannel:
		'Elume est configuré pour se fier à la vérification de la plateforme plutôt que de compiler',
	NotAttemptedNotSolidity: 'Seules les sources Solidity sont compilées localement',
	NotAttemptedNotRelease: 'Le compilateur n’est pas une version publiée de Solidity',
	NotAttemptedNoCode:
		'Le code présent sur la blockchain n’a pas pu être lu: il n’y a donc rien à comparer',
	ProxyNoDelegatecall:
		'non: le code ne contient pas de DELEGATECALL, il n’exécute donc que son propre code',
	ProxyUnrecognized:
		'Le code peut déléguer des appels, mais aucune des structures de proxy standard ne correspond (EIP-1167, EIP-7511, EIP-1967, beacon EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Cela peut être un proxy personnalisé, ou un code qui délègue à des bibliothèques. La destination de ses appels délégués n’est pas suivie ici (une simulation montre ceux que fait son exécution).',
	ProxyNotRead: 'Impossible de déterminer s’il s’agit d’un proxy: {reason}.',
	ProxyRunsCodeOf: '{kind}: exécute le code de l’adresse {implementation}',
	ProxyKindBeacon: 'Proxy beacon EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet:
		'Diamond EIP-2535: la facette pour le sélecteur {selector} est à l’adresse {implementation}',
	ProxyDiamondFacetThisCall:
		'Diamond EIP-2535: la facette pour cet appel est à l’adresse {implementation}',
	ProxyEvidenceEmbedded: 'l’adresse est inscrite dans le code du proxy',
	ProxyEvidenceSlot: `emplacement de stockage {name} ({value}…), ${TAKEN_AS_RETURNED}`,
	ProxyEvidenceBeacon: '{slot}, puis implementation() sur le beacon {beacon}',
	ProxyEvidenceFacet: `facetAddress({selector}) sur le diamond, ${TAKEN_AS_RETURNED}`,
	ProxyEvidenceGetter: 'la réponse du contrat lui-même à {getter}, d’après {rpc} (non prouvé)',
	ProxyBeaconNoImplementation: 'implementation() sur le beacon {beacon} n’a renvoyé aucune adresse',
	ProxyCodeNotRead: 'le code présent sur la blockchain n’a pas pu être lu',
	UpgradeableProxyAtBlock: `${UPGRADEABLE} Ce qui suit le décrit tel qu’il était au bloc lu.`,
	UpgradeableProxyNow: `${UPGRADEABLE} Ce qui suit le décrit tel qu’il est maintenant.`,
	ProxyDetectionAgrees: 'concorde ({kind})',
	NoVerifiedSourcesFound:
		'Aucune des plateformes qui ont répondu n’a de sources pour ce code: ce qu’il fait ne peut donc pas être lu.',
	NoVerifiedSourcesSomeNotAsked:
		'Aucune des plateformes qui ont répondu n’a de sources pour ce code: ce qu’il fait ne peut donc pas être lu. Certaines plateformes n’ont pas pu être consultées: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Aucune plateforme de sources ne couvre cette chaîne.',
	NoChannelUsableAnswer:
		'Aucune plateforme n’a donné de réponse exploitable: {channels}. On ne sait pas s’il existe des sources vérifiées.',
	ChannelRateLimited: 'limite de requêtes atteinte',
	ChannelAnswerUnreadable: 'une réponse illisible',
	ChannelInstanceRefused: 'l’instance a refusé la requête',
	ChannelNoAnswer: 'pas de réponse',
	CalledFunctionCandidates:
		'D’après la base de signatures 4byte.sourcify.dev: {list}. Chacune donne le sélecteur {selector} (vérifié ici), mais des fonctions différentes peuvent partager un sélecteur, et rien ne relie ce contrat à l’une d’elles.',
	SignatureSeenVerified: '{signature} (vue dans des contrats vérifiés)',
	FourByteKnowsNone: '4byte.sourcify.dev ne connaît aucune signature pour ce sélecteur',
	FourByteNotAsked: '4byte.sourcify.dev n’a pas pu être consulté: {reason}',
	FunctionNoVerifiedSources: 'pas de sources vérifiées',
	FunctionNoCodeAtAddress: 'il n’y a pas de code de contrat à cette adresse',
	ReadAtLatestNotPosition:
		'Le bloc de la position demandée n’a pas pu être lu ({reason}): le code, les emplacements et les appels de ce contrat ont donc été lus au dernier bloc; ils peuvent différer de l’état sur lequel s’exécute la simulation.',
	NoCodeAtListedAddress:
		'La table d’Elume répertorie cette adresse sous le nom {name}, mais il n’y a pas de code à cette adresse sur cette chaîne: ce contrat n’y est donc pas déployé, et aucun nom de protocole n’est attribué à l’adresse.',
	CodeOnFile:
		'le code présent ici est le code publié du contrat {name} (son hash, {hash}, est celui qui est répertorié)',
	CodeNotTheOneOnFile:
		'La table d’Elume répertorie cette adresse sous le nom {name}, mais le hash du code présent ici est {hash}, et non {expected}: ce n’est pas le code qu’Elume a répertorié pour ce contrat sur cette chaîne.',
	ImplementationHasNoCode:
		'Le proxy pointe vers l’adresse {implementation}, où il n’y a pas de code: les appels au proxy n’auraient aucun effet, ou échoueraient.',
	StepReadingCode: 'Lecture du code présent sur la blockchain…',
	StepAskingChannel: 'Demande de sources vérifiées à {channel}…',
	StepAskingChannelImplementation:
		'Demande à {channel} des sources vérifiées de l’implémentation…',
	StepCompiling:
		'Compilation du contrat {contract}, d’après les sources fournies par {channel}, avec solc {version} dans le navigateur…',
	StepCompilingImplementation:
		'Compilation du contrat {contract}, d’après les sources fournies par {channel}, avec solc {version} dans le navigateur, pour l’implémentation…',
	StepResolvingProxy: 'Recherche d’un éventuel proxy…',
	StepReadingImplementation: 'Lecture du code de l’implémentation…',
	StepLookingUpSignature: 'Recherche du sélecteur sur 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;

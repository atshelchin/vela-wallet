/**
 * Les messages du cœur, champs : positions d’état, provenance des noms d’ABI, listes, éléments de
 * plan, durées d’une autorisation, créations de contrat. Répartis dans `FR` (`../fr.ts`).
 * `{nth}` est un rang au féminin (« 168e », « 1re ») dit d’une transaction, en apposition.
 */
import type { MsgKey, Template } from '../types.ts';

const NOT_DESCRIPTOR = 'et non d’un descripteur Clear Signing';

export const FR_FIELDS = {
	StatePosFirst:
		'juste avant la première transaction (index 0) du bloc {block}: l’état après le bloc {parent} ({hash})',
	StatePosApplied:
		'juste avant la transaction d’index {index} ({nth} du bloc {block}): l’état après le bloc {parent} ({hash}), avec {index|one:la transaction antérieure du bloc appliquée|many:les {index} de transactions antérieures du bloc appliquées|other:les {index} transactions antérieures du bloc appliquées}',
	StatePosNotApplied:
		'l’état après le bloc {parent} ({hash}), sans {index|one:la transaction antérieure|many:les {index} de transactions antérieures|other:les {index} transactions antérieures} du bloc {block} (transaction d’index {index}, {nth} du bloc)',
	StatePosRunIn: 'l’état après le bloc {parent} ({hash}), exécution dans le contexte du bloc {block}',
	StatePosAfter: 'l’état après le bloc {parent} ({hash})',
	AbiNamesReproduced: `Les noms de la fonction et des paramètres proviennent de l’ABI de sources obtenues via {channel}, compilées ici et rapprochées du code présent sur la blockchain, ${NOT_DESCRIPTOR}.`,
	AbiNamesReproducedVia: `Les noms de la fonction et des paramètres proviennent de l’ABI (celle de son implémentation, à l’adresse {implementation}) de sources obtenues via {channel}, compilées ici et rapprochées du code présent sur la blockchain, ${NOT_DESCRIPTOR}.`,
	AbiNamesChannel: `Les noms de la fonction et des paramètres proviennent de l’ABI que fournit {channel}, acceptée sur parole (non compilée ici), ${NOT_DESCRIPTOR}.`,
	AbiNamesChannelVia: `Les noms de la fonction et des paramètres proviennent de l’ABI (celle de son implémentation, à l’adresse {implementation}) que fournit {channel}, acceptée sur parole (non compilée ici), ${NOT_DESCRIPTOR}.`,
	AbiTypesFromDatabase:
		'Les types de la fonction proviennent d’une base de signatures (4byte), d’après le sélecteur: pas de noms de paramètres, et une autre fonction peut avoir le même sélecteur.',
	AbiFromListedCode:
		'La fonction provient de la signature publiée d’un contrat répertorié par Elume, dont le code ici correspond au code répertorié pour lui.',
	AbiNotDecodedBecause: 'L’appel n’est pas décodé: {why}.',
	NotDecodedCheckRunning: 'la vérification du contrat est encore en cours',
	NotDecodedNoChain: 'aucune chaîne sur laquelle rechercher le contrat',
	NotCheckedNoChain: 'aucune chaîne où chercher',
	SourcesNotCheckedBecause: 'sources non vérifiées: {why}',
	NotCheckedNoCode: 'pas de code à cette adresse',
	NotCheckedUnreadable: 'le code n’a pas pu être lu',
	NotCheckedDelegated:
		'un compte délégué à l’adresse {delegate} (son code est le désignateur de délégation 0xef0100…): les sources du délégué figurent sur sa propre carte',
	NoDescriptorNoCode:
		'l’adresse n’a pas de code au bloc lu: aucune fonction ne s’y exécute, et aucun descripteur ne lit donc l’appel',
	NoDescriptorNoneRegistered: 'aucun descripteur n’est enregistré pour ce contrat',
	ReportScope:
		'Il s’agit d’une classification, pas d’un contrôle de sécurité. Elle identifie le type de signature demandé, ce que contient littéralement la demande, l’origine des sources et de l’ABI du code appelé, les arguments de l’appel selon cette ABI, la façon dont un descripteur ERC-7730 décrit la demande quand le registre en a un, et ce que modifie son exécution sur l’état actuel quand elle peut être simulée. Une simulation montre l’état à ce bloc, pas celui que la demande rencontrera sur la blockchain; c’est pourquoi une liste de risques vide signifie seulement que rien n’a été relevé ici, pas qu’il n’y a rien à relever.',
	ListLicenceNoneStated: 'aucune indiquée',
	ListLicenceNotStated: 'non indiquée',
	ListNoteFileNoLicence: 'le fichier de la liste n’indique aucune licence',
	ListNoteRepoNoLicence: 'le dépôt ne mentionne aucune licence',
	ListNoteOfacNightly: 'générée chaque nuit à partir de la liste du Trésor américain',
	ListNoteFrozenSince: 'le fichier d’adresses n’a pas changé depuis {month}',
	ListNoteUserAdded: 'ajoutée dans vos paramètres',
	ListNoneEnabled: 'aucune liste n’est activée',
	ListsNoneOfLoaded: 'ne figure sur aucune des listes chargées; non vérifié: {missing}',
	ListCouldNotLoad: 'la liste {title} n’a pas pu être chargée ({why})',
	BasisTheChannel: 'la plateforme',
	BasisCanonicalAddress:
		'le contrat de vérification du domaine, lu dans la demande, est l’adresse canonique du contrat {name} (liste d’Elume; que le contrat à cette adresse sur cette chaîne soit bien {name} n’est pas vérifié ici)',
	BasisSafeTargetCode:
		'le code de la cible, lu sur la blockchain, haché ici et trouvé parmi les déploiements publiés par Safe (safe-deployments, chacun vérifié sur le réseau principal); le type d’opération de l’appel, lu dans le message signé',
	BasisPrecompileTable:
		'la table d’Elume des règles de chaque réseau (simulate/chains.rs): les précompilés du dernier fork du réseau qui y figure, ceux d’Ethereum d’après les spécifications d’exécution de ce fork (0x01–0x0a, BLS12-381 d’EIP-2537 en 0x0b–0x11, P256VERIFY en 0x100), avec les modifications propres au réseau; sur un réseau absent de la table, seuls les neuf d’origine',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'l’autorisation de délégation vers l’adresse {delegate} sur la chaîne {chain}, nonce {nonce}',
	CoversUserOperation:
		'l’opération utilisateur, pour son EntryPoint {entry_point} sur la chaîne {chain}',
	DigestGapNoCalldata:
		'l’appel ne transporte pas de données d’appel (un simple transfert de valeur): ERC-8213 ne définit un Calldata Digest que pour des données d’appel non vides',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'le plus grand uint{bits}',
	ArgBytes: '{n|one:{n} octet|many:{n} d’octets|other:{n} octets}',
	ArgBytesMaybeCall:
		'{n|one:{n} octet|many:{n} d’octets|other:{n} octets}; ils commencent par {selector}, qui peut être un sélecteur de fonction: il peut s’agir d’un appel, non décodé ici',
	ArgBytesReadBelow: '{n|one:{n} octet|many:{n} d’octets|other:{n} octets}; lus ci-dessous',
	SchemaRouterPlan: 'Plan du Universal Router: commandes exécutées dans l’ordre',
	ItemParts: '{parts}',
	ItemCallTo: 'appel vers {target}',
	ItemDelegatecallTo: 'delegatecall vers {target}',
	ItemStaticcallTo: 'staticcall vers {target}',
	ItemTheContractItself: 'le contrat lui-même',
	ItemValueWei: 'valeur {wei} wei',
	ItemNoCalldata: 'pas de données d’appel: un simple transfert',
	ItemCalldataTooShort:
		'{n|one:{n} octet|many:{n} d’octets|other:{n} octets} de données d’appel: trop peu pour désigner une fonction',
	ItemCallsSeeSection:
		'appelle {selector}; voir la section « {section} › appel {n} »',
	ItemMayFail: 'peut échouer sans faire échouer le reste',
	ItemInputDecoded: 'entrée décodée selon la structure de la commande',
	ItemSubPlan:
		'un sous-plan de {n|one:{n} commande, numérotée|many:{n} de commandes, numérotées|other:{n} commandes, numérotées} {number}.n',
	ItemV4Actions: 'actions V4: {actions}',
	ItemPositionManagerCall:
		'données d’appel que le routeur envoie à son gestionnaire de positions, fonction {selector}',
	ItemPositionManagerData:
		'données d’appel que le routeur envoie à son gestionnaire de positions',
	ItemNotInterpreted: 'non interprété',
	ItemDoesNotDecode: 'l’entrée ne se décode pas',
	RowWarnAddressName: 'Le nom de l’adresse n’a pas pu être résolu',
	RowWarnToken: 'Le jeton n’a pas pu être identifié',
	RowWarnChain: 'Les informations de la chaîne n’ont pas pu être obtenues',
	RowWarnTimestamp: 'Impossible de lire la valeur d’horodatage',
	RowWarnNftCollection: 'Le nom de la collection NFT n’a pas pu être trouvé',
	RowWarnBlockTimestamp: 'L’horodatage du bloc n’a pas pu être lu',
	UntilAllowanceSpentOrRevoked: 'jusqu’à ce que l’autorisation soit épuisée ou révoquée',
	UntilRevoked: 'jusqu’à révocation',
	UntilSpentOrRevoked: 'jusqu’à épuisement ou révocation',
	UntilAllowanceDoesNotExpire: 'l’autorisation elle-même n’expire pas',
	UntilAnyTime: 'à tout moment',
	UntilNowAndLater: 'maintenant et plus tard',
	UntilRevokedBy:
		'{whose|AccountYours:jusqu’à ce que vous la révoquiez|AccountTheSenders:jusqu’à ce que l’expéditeur la révoque|other:jusqu’à ce que le Safe la révoque}',
	ExplorerNotKnown: 'Elume ne connaît pas d’explorateur pour cette chaîne',
	NotStated: 'non indiqué',
	ChainSkippedFormat:
		'le format n’est pas de ceux qu’Elume interprète, ou son hash n’a pas pu être calculé',
	ChainSkippedNoSigner:
		'la demande n’indique pas son signataire, dont l’état fait l’objet de ces lectures',
	ChainSkippedNoChain:
		'la demande n’indique aucune chaîne: saisissez un ID de chaîne ci-dessus et relancez l’analyse',
	CreateByTheTransaction: 'CREATE par la transaction elle-même, depuis {creator}',
	CreateBy: 'CREATE par {creator}',
	Create2By: 'CREATE2 par {creator}, sel {salt}',
	CreationHow:
		'{scheme}; code d’initialisation de {n|one:{n} octet|many:{n} d’octets|other:{n} octets}, keccak {hash}',
	CreationHowSends:
		'{scheme}; code d’initialisation de {n|one:{n} octet|many:{n} d’octets|other:{n} octets}, keccak {hash}; envoie {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * Le français de chaque id de message du cœur (core round 24) : pour un lecteur qui utilise un
 * portefeuille crypto, avec les mots du glossaire de la locale (W/glossary.md). Le sens est celui du
 * gabarit anglais du cœur : ce qui a été lu, ce qui n’a pas été vérifié, de qui viennent les mots,
 * ce qui reste non déterminé — ni plus fort, ni plus faible. Les emplacements sont les mêmes
 * (`msg.spec.ts` les compare). Une citation reçoit ses guillemets du moteur de rendu ; un gabarit
 * n’en ajoute pas.
 *
 * Une valeur insérée n’est jamais précédée d’un article, d’une élision ni d’une contraction : un nom
 * français la précède (« sur le réseau {network} », « le contrat {contract} », « à l’adresse
 * {address} »), ou elle suit « à », « par », « pour », « sur », un verbe ou deux-points. Les espaces
 * insécables avant « : ; ! ? » sont posées par la passe typographique.
 */
import type { Templates } from './types.ts';
import { FR_CONTRACTS } from './cat/contracts.fr.ts';
import { FR_SIMULATION } from './cat/simulation.fr.ts';
import { FR_REPORT } from './cat/report.fr.ts';
import { FR_BASIS } from './cat/basis.fr.ts';
import { FR_TITLES } from './cat/titles.fr.ts';
import { FR_ROWS } from './cat/rows.fr.ts';
import { FR_SIGNATURE } from './cat/signature.fr.ts';
import { FR_FIELDS } from './cat/fields.fr.ts';

const NO_EFFECTS = 'On ne peut établir ni réussite ni échec: aucun effet n’est donc affiché.';
const DESCRIPTOR_NOT_ATTESTED =
	'C’est la lecture qu’en propose l’auteur du descripteur, appliquée aux arguments de la demande; elle n’est pas tirée du code du contrat, et aucun auditeur de votre liste ne l’a attestée.';
const DESCRIPTOR_ATTESTED =
	'C’est la lecture qu’en propose l’auteur du descripteur, appliquée aux arguments de la demande; elle n’est pas tirée du code du contrat, mais un auditeur de votre liste a attesté le descripteur.';
const DECIDES = 'C’est le code du contrat qui décide de ce que fait réellement l’appel.';
const SELECTOR_ONLY =
	'La fonction est identifiée par son sélecteur de 4 octets comme {signature}; une autre fonction pourrait avoir le même, et c’est le code de son contrat qui décide de ce qu’elle fait.';
const NOW_TAIL =
	'Un appel qui a fonctionné une fois peut échouer s’il est répété: ordre déjà exécuté, signature ou nonce déjà utilisés, date limite ou heure de bloc dépassées.';

export const FR = {
	...FR_CONTRACTS,
	...FR_SIMULATION,
	...FR_REPORT,
	...FR_SIGNATURE,
	...FR_ROWS,
	...FR_BASIS,
	...FR_TITLES,
	...FR_FIELDS,
	// --- La demande ---
	MethodNotStated: 'non indiquée: la demande n’a pas d’enveloppe JSON-RPC',
	EnvelopeReadAsBatch:
		'aucune: lue comme les paramètres de wallet_sendCalls (un lot d’appels, EIP-5792), car elle contient {fields}',
	UnknownObjectFields:
		'L’objet n’a pas de champ « method », et ce n’est ni une transaction ({{"to", "data", "value", …}}), ni un lot d’appels (wallet_sendCalls: {{"calls", …}}), ni un message structuré EIP-712 ({{"types", "primaryType", "domain", "message"}}), ni une opération utilisateur ERC-4337 ({{"sender", "nonce", "callData", …}}), ni une transaction Safe telle que Safe l’exporte. Ses champs: {fields}.',
	ChosenChainDiffers:
		'La demande indique la chaîne {request}; vous avez choisi la chaîne {chosen}. Elle est lue et simulée sur la chaîne {request}, celle où le portefeuille l’enverrait.',
	// --- Lots d’appels (EIP-5792) ---
	BatchNoCalls: 'Le lot ne contient aucun appel: « calls » est vide.',
	BatchCallsNotList: '« calls » doit être une liste d’appels.',
	BatchCallNotObject: 'L’appel {call} n’est pas un objet avec « to », « data » ou « value ».',
	BatchCallEmpty:
		'L’appel {call} n’a ni destinataire (« to ») ni données (« data »): il n’y a rien à envoyer.',
	BatchAtomicNotBool: '« atomicRequired » doit valoir true ou false.',
	BatchChainsDiffer:
		'Les appels indiquent des chaînes différentes ({first} et {second}); une demande est envoyée sur une seule chaîne.',
	BatchUnknownField:
		'L’objet contient « calls », comme un lot d’appels (wallet_sendCalls), mais aussi « {field} », qu’un lot n’a pas.',
	BatchPreparedCalls:
		'L’objet contient « calls » et « key »: c’est wallet_prepareCalls (ERC-7836), qui prépare des appels à signer plus tard; Elume ne le lit pas encore.',
	BatchAtomic:
		'Le portefeuille doit exécuter {n|one:l’appel d’un seul tenant, sans rien d’autre entre-temps|many:les {n} d’appels ensemble: soit tous prennent effet, soit aucun, sans rien d’autre entre eux|other:les {n} appels ensemble: soit tous prennent effet, soit aucun, sans rien d’autre entre eux}.',
	BatchNotAtomic:
		'{n|one:Le portefeuille peut envoyer l’appel séparément.|many:Le portefeuille peut envoyer les {n} d’appels un par un: si l’un échoue, ceux qui le précèdent peuvent déjà avoir pris effet.|other:Le portefeuille peut envoyer les {n} appels un par un: si l’un échoue, ceux qui le précèdent peuvent déjà avoir pris effet.}',
	BatchAtomicityNotStated: 'La demande n’indique pas si les appels doivent s’exécuter ensemble.',
	BatchExecutionUndetermined:
		'La façon dont le portefeuille exécute le lot (en une seule transaction par le code propre du compte, ou en plusieurs transactions) dépend du portefeuille et du compte, pas de cette demande.',
	BatchVersionUnknown:
		'{version}: version qu’Elume ne connaît pas (versions connues: 1.0, 2.0.0); ses champs sont lus comme en 2.0.0',
	CapabilityPaymaster:
		'Les frais peuvent être payés par quelqu’un d’autre: la demande invite le portefeuille à utiliser le paymaster du service {host} (ERC-7677). Qui paie, et à quelles conditions, se règle entre le portefeuille et ce service; ce n’est pas simulé.',
	CapabilityPaymasterNoHost:
		'Les frais peuvent être payés par quelqu’un d’autre: la demande invite le portefeuille à utiliser un paymaster (ERC-7677). Qui paie, et à quelles conditions, se règle entre le portefeuille et ce service; ce n’est pas simulé.',
	CapabilityOptional:
		'La demande fait appel à la fonctionnalité de portefeuille {name}, marquée comme facultative: un portefeuille qui ne la prend pas en charge peut l’ignorer.',
	CapabilityRequired:
		'La demande exige la fonctionnalité de portefeuille {name}: un portefeuille qui ne la prend pas en charge doit refuser toute la demande (EIP-5792). Ce que fait cette fonctionnalité n’est pas modélisé ici.',
	BatchRunInOrder:
		'Les appels sont simulés dans l’ordre; chacun voit ce que les précédents ont modifié.',
	BatchRunAccountNoCode:
		'{n|one:Exécuté comme une transaction envoyée par le compte|many:Exécutés comme {n} de transactions envoyées par le compte, dans l’ordre|other:Exécutés comme {n} transactions envoyées par le compte, dans l’ordre}; dans chaque appel, l’expéditeur (msg.sender) est le compte. Pour les exécuter ensemble, un portefeuille doit d’abord déléguer ce compte à un code (EIP-7702); cette délégation ne fait pas partie de la demande et n’est pas simulée.',
	BatchRunAccountDelegated:
		'Le compte est délégué à l’adresse {delegate}, dont il exécute le code. Les appels sont exécutés comme si le compte les envoyait directement; ce code, par lequel le portefeuille les ferait passer, n’est pas exécuté et peut ajouter des vérifications ou des effets qui ne figurent pas ici.',
	BatchRunAccountContract:
		'Le compte est un contrat (un compte intelligent). Les appels sont exécutés comme s’il envoyait lui-même chacun d’eux; en réalité, son propre code les exécute et peut ajouter des vérifications, des frais ou des effets qui ne figurent pas ici.',
	BatchRunAccountNotRead:
		'Chaque appel est exécuté comme envoyé par le compte lui-même, dans l’ordre (msg.sender et tx.origin sont le compte). Le type de compte (compte ordinaire, compte délégué ou contrat) n’a pas été lu: un compte intelligent, ou un portefeuille qui utilise EIP-7702, exécute un lot par un code qui peut ajouter des vérifications ou des effets qui ne figurent pas ici.',
	BatchCapabilitiesNotRun:
		'Les fonctionnalités de portefeuille demandées ({names}) ne sont pas exécutées.',
	RunStoppedInBuiltin: `L’exécution simulée s’est arrêtée à l’adresse {address}, dont le code tient lieu, sur ce réseau, d’une fonction intégrée qu’Elume n’exécute pas. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `L’exécution simulée s’est arrêtée à l’adresse {address}, qui correspond sur ce réseau à {builtin}: une fonction intégrée qu’Elume n’exécute pas. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `L’exécution simulée a appelé l’adresse {address}, qui n’a pas de code et n’est pas un précompilé d’Ethereum: sur ce réseau, il peut s’agir d’une fonction intégrée, qu’Elume n’exécute pas. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `L’exécution simulée a rencontré l’opcode {opcode}, qui n’existe pas sur ce réseau; Elume l’a exécuté comme le fait Ethereum. ${NO_EFFECTS}`,
	RunReadUnknownValue: `L’exécution simulée a utilisé l’opcode {opcode}, dont Elume ne connaît pas la valeur renvoyée sur ce réseau. ${NO_EFFECTS}`,
	RunOutcomeInconclusive: 'non concluant: ni une réussite ni un échec',
	RunOutcomeNotRun: 'non exécuté: un appel précédent n’a pas réussi',
	RunOutcomeSucceeds: 'réussit',
	RunUsedOpcodeNotModelled: `L’exécution simulée a utilisé l’opcode {opcode} avec une valeur, ce que ce réseau vérifie et consigne à sa façon; Elume ne le modélise pas. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `L’exécution simulée a lu BLOCKHASH, qui sur ce réseau renvoie les hash de blocs d’Ethereum tels qu’ArbOS les conserve; Elume ne le modélise pas. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `L’exécution simulée transfère ou lit de la monnaie native, que ce réseau n’a pas: il refuse les transferts de valeur et renvoie 0 pour tout solde. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `L’exécution simulée a fourni au précompilé {address} une entrée de {length} octets, plus que ce que ce réseau accepte à cet endroit ({max} octets): elle peut échouer sur la blockchain là où l’exécution simulée par Elume n’échoue pas. ${NO_EFFECTS}`,
	RunValueRefused: `L’exécution simulée transfère de l’USDC natif depuis ou vers l’adresse {address}, ce que ce réseau refuse (adresse zéro, ou compte sur sa liste de blocage). ${NO_EFFECTS}`,
	RunBelowReserve: `L’exécution simulée laisse à l’adresse {address} moins de 10 MON après avoir dépensé ses MON, ce qui peut faire échouer la transaction en vertu de la règle de solde de réserve de Monad. ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `La demande prévoit {gas} unités de gas, au-delà des {cap} qu’Elume suppose autorisées par ce réseau dans une transaction, une limite non vérifiée auprès de ses sources: on ne sait pas si le réseau refuserait cette transaction. ${NO_EFFECTS}`,
	NetworkRules:
		'Les règles propres au réseau {network} à ce bloc, selon la table d’Elume: {fork}, qui repose sur les règles {spec} d’Ethereum. Non modélisé ici: {gaps}.',
	NetworkRulesComplete:
		'Les règles propres au réseau {network} à ce bloc, selon la table d’Elume: {fork}, qui repose sur les règles {spec} d’Ethereum. Rien de ce que la table indique comme différent n’est laissé de côté.',
	NetworkRulesReplayed:
		'Les règles propres au réseau {network} à ce bloc, selon la table d’Elume: {fork}, qui repose sur les règles {spec} d’Ethereum. {n|one:{n} transaction du réseau, échantillonnée, rejouée et comparée|many:{n} de transactions du réseau, échantillonnées, rejouées et comparées|other:{n} transactions du réseau, échantillonnées, rejouées et comparées} à ses propres traces (novembre 2026), {n|one:a|many:ont chacune|other:ont chacune} donné le même statut, le même gas d’exécution, les mêmes événements et les mêmes changements d’état que la blockchain, frais mis à part. Non modélisé ici: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'Les règles propres au réseau {network} à ce bloc, selon la table d’Elume: {fork}, qui repose sur les règles {spec} d’Ethereum, avec les fonctions intégrées de monnaie native du réseau exécutées ici. {n|one:{n} de ses transactions (blocs entiers, échantillonnés en novembre 2026), rejouée et comparée|many:{n} de ses transactions (blocs entiers, échantillonnés en novembre 2026), rejouées et comparées|other:{n} de ses transactions (blocs entiers, échantillonnés en novembre 2026), rejouées et comparées} aux reçus de la blockchain, {n|one:a|many:ont chacune|other:ont chacune} donné le même statut, le même gas consommé et les mêmes événements, et le solde natif de chaque compte à la fin de son bloc concordait, frais mis à part. Non modélisé ici: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'Les règles propres au réseau {network} à ce bloc, selon la table d’Elume: {fork}, qui repose sur les règles {spec} d’Ethereum, avec les fonctions intégrées de monnaie native du réseau exécutées ici par un code vérifié uniquement par rejeu sur le réseau de test (comparaison avec ses reçus), pas sur ce réseau. Non modélisé ici: {gaps}.',
	NetworkRulesUnknown:
		'Les règles actuelles d’Ethereum ({fork}, sur {spec}): Elume ne connaît pas les règles de la chaîne {chain}; là où elles diffèrent (coûts en gas, frais, fonctions intégrées, valeurs lues dans le bloc), le résultat affiché peut ne pas être ce que fait ce réseau.',
	NetworkRulesUnknownAtBlock:
		'Les règles actuelles d’Ethereum ({fork}, sur {spec}): la table d’Elume n’a les règles du réseau {network} qu’à partir d’un bloc ultérieur; là où elles diffèrent, le résultat affiché peut ne pas être ce qu’a fait ce réseau.',
	RulesUnconfirmed:
		'Faute de vérification auprès des sources propres au réseau {network}, l’exécution simulée peut différer de la blockchain sur les points suivants: {items}.',
	// --- Éléments que d’autres phrases intègrent ---
	InCode: '{ident}',
	// --- Rendu ERC-7730 ---
	DescriptorInRegistry: '{path} dans le registre officiel',
	DescriptorInRegistryViaImplementation:
		'{path} dans le registre officiel, rattaché à l’implémentation du proxy (voir la vérification du contrat)',
	DescriptorNoneFoundNoReason: 'aucun trouvé',
	DescriptorNoneForAddress:
		'aucun trouvé: pas de descripteur pour la chaîne {chain} et l’adresse {address}',
	DescriptorNoneUnsupportedDomain:
		'non recherché: les descripteurs ne sont recherchés que pour les messages EIP-712 dont le domaine a un chainId et un verifyingContract',
	RenderedWithErc20Template:
		'Le registre n’a pas de descripteur pour ce contrat, mais le sélecteur de fonction est celui d’une fonction ERC-20: les arguments sont donc présentés comme ceux d’un appel ERC-20. Un sélecteur ne fait que 4 octets: rien ne confirme que ce contrat se comporte comme un jeton standard.',
	TemplateSaysWithFields: `«\u202f{intent}\u202f», avec les champs ci-dessous: les arguments décodés selon la fonction ERC-20 que désigne le sélecteur. ${DECIDES}`,
	TemplateSays: `«\u202f{intent}\u202f»: les arguments décodés selon la fonction ERC-20 que désigne le sélecteur. ${DECIDES}`,
	DescriptorSaysWithFieldsAttested: `«\u202f{intent}\u202f», avec les champs ci-dessous. ${DESCRIPTOR_ATTESTED}`,
	DescriptorSaysAttested: `«\u202f{intent}\u202f». ${DESCRIPTOR_ATTESTED}`,
	DescriptorSaysWithFields: `«\u202f{intent}\u202f», avec les champs ci-dessous. ${DESCRIPTOR_NOT_ATTESTED}`,
	DescriptorSays: `«\u202f{intent}\u202f». ${DESCRIPTOR_NOT_ATTESTED}`,
	NamesShownForAddresses:
		'Les noms et symboles des jetons proviennent des contrats des jetons eux-mêmes, et les noms ENS d’enregistrements inverses confirmés par la résolution directe: un contrat peut se donner n’importe quel nom. L’adresse est affichée à côté de chaque nom.',
	DescriptorAttested:
		'{auditor} a attesté ce descripteur (UID {uid}): la signature correspond à l’auditeur, couvre le hash du descripteur tel qu’il est rendu ici et n’a pas été révoquée sur EAS',
	NoTrustedAuditors:
		'Aucun auditeur n’est défini dans vos paramètres: Elume n’a donc pas vérifié si quelqu’un se porte garant de ce descripteur. Considérez ce rendu comme un aperçu; ajoutez l’adresse d’un auditeur pour vérifier ses attestations.',
	DescriptorKeyDiffers:
		'Sa clé de format est {key}, la fonction de l’ABI vérifiée est {abi}: le même sélecteur avec d’autres types, si bien que le descripteur présente ces octets comme ce qu’ils ne sont pas.',
	RenderingMisreads:
		'{path}: le moteur de descripteurs a lu {shown}, un décodage strict lit {strict}.',
	UnshownArgumentsInMessage:
		'{paths}: {n|one:figure dans le message mais n’est ni affiché ni marqué comme masqué|many:figurent dans le message mais ne sont ni affichés ni marqués comme masqués|other:figurent dans le message mais ne sont ni affichés ni marqués comme masqués} par le descripteur.',
	UnshownArgumentsInCall:
		'{paths}: {n|one:figure dans l’appel mais n’est ni affiché ni marqué comme masqué|many:figurent dans l’appel mais ne sont ni affichés ni marqués comme masqués|other:figurent dans l’appel mais ne sont ni affichés ni marqués comme masqués} par le descripteur; les arguments décodés dans la vérification du contrat les montrent tous.',
	CoverageButTrailing:
		'chaque argument {whole:de} est affiché ou marqué comme masqué par le descripteur; {bytes|one:l’octet qui les suit n’est affiché|many:les {bytes} d’octets qui les suivent ne sont affichés|other:les {bytes} octets qui les suivent ne sont affichés} par aucun rendu',
	TrailingBytesNoRendering:
		'{bytes|one:{bytes} octet des données d’appel suit|many:{bytes} d’octets des données d’appel suivent|other:{bytes} octets des données d’appel suivent} tous les arguments que lit le rendu: le code à cette adresse peut les lire, et rien ici ne montre ce qu’ils contiennent.',
	CoverageComplete:
		'chaque argument {whole:de} est affiché ou marqué comme masqué par le descripteur',
	HiddenOnPurpose:
		'{paths}: marqués comme jamais visibles par l’auteur du descripteur, qui a jugé inutile de les afficher.',
	// --- Cartes: code, sources, noms, profils ---
	CardHasCode: '{address}: a du code',
	CardNoCode: '{address}: pas de code',
	HasCode: 'a du code',
	NoCode: 'pas de code',
	SourcesReproduced: 'sources reproduites ici',
	ChannelServesSources: '{channel} fournit des sources vérifiées',
	NoVerifiedSources: 'aucune source vérifiée trouvée',
	SourcesNotCheckedNoCode: 'sources non vérifiées: pas de code à cette adresse',
	SourcesNotCheckedUnreadable: 'sources non vérifiées: le code n’a pas pu être lu',
	SourcesNotCheckedDelegated:
		'sources non vérifiées: compte délégué à l’adresse {delegate} (son code est le désignateur de délégation 0xef0100…); les sources du délégué figurent sur sa propre carte',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'non consulté: Elume ne connaît pas d’explorateur pour cette chaîne',
	ProfileAskedNoAnswerYet: 'consulté ({url}), pas encore de réponse',
	ProfileAnswered: 'a répondu ({url})',
	ProfileAskedNoUsableAnswer: 'consulté ({url}), pas de réponse exploitable',
	ProfileAskedHttp: 'consulté ({url}), pas de réponse exploitable: HTTP {status}',
	// --- Listes ---
	OnBlockList:
		'cette adresse figure sur {title}, une liste de blocage publiée par {publisher} (son entrée: {entry})',
	TokenListNamesTokenWithDecimals:
		'la liste {title}, publiée par {publisher}, désigne cette adresse comme le jeton {token} ({decimals} décimales)',
	TokenListNamesTokenWithDecimalsS:
		'la liste {title}, publiée par {publisher}, désigne cette adresse comme le jeton {token} ({decimals} décimales)',
	TokenListNamesToken:
		'la liste {title}, publiée par {publisher}, désigne cette adresse comme le jeton {token}',
	TokenListNamesTokenS:
		'la liste {title}, publiée par {publisher}, désigne cette adresse comme le jeton {token}',
	AllowListNames:
		'la liste {title}, publiée par {publisher}, désigne cette adresse sous le nom {entry}',
	AllowListNamesS:
		'la liste {title}, publiée par {publisher}, désigne cette adresse sous le nom {entry}',
	OnNoList: 'ne figure sur aucune liste',
	ListNotLoaded: 'non vérifié: la liste {title} n’a pas pu être chargée ({why})',
	ListNotFetchedYet: 'pas encore récupérée',
	ListNotFetchedForChain: 'non récupérée pour la chaîne {chain}',
	ListTooManyEntries: 'plus de {n} entrées',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: dépasse la taille maximale',
	ListFileNotJson: '{file}: pas du JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Hash ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo:
		'les données d’appel (vers {to}), {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}',
	CoversCalldataCreation:
		'les données d’appel (une création de contrat), {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}',
	CoversCallTo:
		'l’appel {n} (vers {to}), {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}',
	CoversCallCreation:
		'l’appel {n} (une création de contrat), {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}',
	CoversTypedData: 'le message structuré',
	CoversMessage: 'le message, {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}',
	// --- Dates ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate: '{time} ({unix}, le plus grand uint{bits}: une date, pas « jamais »)',
	TimeNeverLargest: 'jamais (le plus grand uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): jamais, en pratique',
	TimeBeyond9999: '{n}, au-delà de l’an 9999: jamais, en pratique',
	// --- Ce qu’accorde un appel, d’après son sélecteur ---
	RawUnitsUnlimitedInEffect: '{n}, illimité de fait (2^128 unités brutes ou plus)',
	RawUnits: '{n} unités brutes',
	ExpiresEndOfBlock: 'la fin du bloc où elle est définie (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At:
		'{address} (avec les fonctions de Permit2, mais pas à l’adresse canonique de Permit2)',
	DelegateScopeComet:
		'dans Compound III (Comet; allow se trouve dans son extension CometExt), un gestionnaire peut retirer et transférer l’actif de base et le collatéral du compte, et emprunter sur le compte (hasPermission de Comet).',
	DelegateScopeMorpho:
		'dans Morpho Blue, une adresse autorisée peut retirer des actifs, emprunter et retirer du collatéral au nom du compte (_isSenderAuthorized de Morpho).',
	DelegateScopeAave:
		'dans Aave V3, le délégataire peut emprunter sur le crédit du délégant, jusqu’au montant signé (délégation de crédit): la dette est celle du délégant.',
	DelegateScopeUnknown:
		'ce qu’un délégué peut y faire (emprunter, racheter, déplacer des positions) dépend de son code.',
	SetsAllowance:
		'Fixe à {amount} l’autorisation de dépense accordée à {spender} sur les jetons du contrat {contract} que détient l’expéditeur: le bénéficiaire peut alors les transférer à tout moment, jusqu’à ce que l’autorisation soit épuisée ou révoquée.',
	RaisesAllowance:
		'Augmente de {amount} l’autorisation de dépense accordée à {spender} sur les jetons du contrat {contract} que détient l’expéditeur: le bénéficiaire peut alors les transférer à tout moment, jusqu’à ce que l’autorisation soit épuisée ou révoquée.',
	ApprovesCollection:
		'Permet à {operator} de transférer tous les jetons du contrat {contract} que détient l’expéditeur, maintenant et plus tard, jusqu’à révocation.',
	MakesOwner:
		'Désigne {owner} comme propriétaire du contrat {contract}: ce que le propriétaire peut y faire (en remplacer le code, en régler les paramètres, transférer ce qu’il détient) dépend de son code.',
	PointsAtNewCode:
		'Fait pointer le contrat {contract} vers un nouveau code, {code}: dès lors, c’est ce code qui décide de ce que fait le contrat.',
	MakesAdmin:
		'Désigne {admin} comme administrateur du contrat {contract}: l’administrateur peut en remplacer le code.',
	CreditDelegation:
		'Permet à {delegatee} d’emprunter jusqu’à {amount} de l’actif de ce jeton de dette sur le crédit de l’expéditeur (délégation de crédit Aave V3, approveDelegation sur le contrat {contract}, telle que la définit DebtTokenBase d’Aave): la dette est celle de l’expéditeur, les actifs empruntés vont au délégataire.',
	SubmitsDelegateSignature:
		'Soumet la signature par laquelle {owner} permet à {who} d’agir au nom de ce compte dans le contrat {contract} ({function}): {scope}',
	GrantsDelegate:
		'Permet à {who} d’agir au nom de l’expéditeur dans le contrat {contract} ({function}): {scope}',
	GrantsRole:
		'Donne à {who} le rôle {role} dans le contrat {contract}: ce que permet ce rôle dépend du code du contrat.',
	SendsRawUnits: 'Envoie à {recipient} {n} unités brutes du jeton du contrat {contract}.',
	SetsAllowanceByPermit:
		'Fixe à {amount} l’autorisation de dépense accordée à {spender} sur les jetons du contrat {contract} {senders|true:que détient l’expéditeur|false:que détient {owner} (et non l’expéditeur)}, au moyen d’une signature Permit émise par {owner} ({usable}): le bénéficiaire peut alors les transférer à tout moment, jusqu’à ce que l’autorisation soit épuisée ou révoquée.',
	SetsAllowanceByDaiPermit:
		'Fixe à {amount} l’autorisation de dépense accordée à {spender} sur les jetons du contrat {contract} {senders|true:que détient l’expéditeur|false:que détient {owner} (et non l’expéditeur)}, au moyen d’une signature Permit émise par {owner} ({usable}; le permit allowed de DAI, illimité): le bénéficiaire peut alors les transférer à tout moment, jusqu’à ce que l’autorisation soit épuisée ou révoquée.',
	UsableAnyTimeDai:
		'utilisable à tout moment: chez DAI, une expiration à 0 signifie qu’il n’y a pas d’échéance',
	UsableUntil: 'utilisable jusqu’au {time}',
	SelfPermit:
		'Le contrat {contract} transmet au jeton à l’adresse {token} la signature Permit de l’expéditeur (selfPermit): l’autorisation de dépense dont dispose le contrat {contract} sur ces jetons de l’expéditeur passe à {amount}, jusqu’à ce qu’elle soit épuisée ou révoquée.',
	SelfPermitIfNecessary:
		'Le contrat {contract} transmet au jeton à l’adresse {token} la signature Permit de l’expéditeur (selfPermit): l’autorisation de dépense dont dispose le contrat {contract} sur ces jetons de l’expéditeur passe à {amount}, jusqu’à ce qu’elle soit épuisée ou révoquée (IfNecessary: seulement si l’autorisation existante est inférieure à ce montant; sinon, rien n’est transmis et l’autorisation reste telle quelle).',
	Permit2Approves:
		'Permet à {spender} de transférer jusqu’à {amount} des jetons de l’expéditeur à l’adresse {token} via {permit2}, {until|TimeNeverLargest:échéance: {until}|other:jusqu’au {until}}. Permit2 ne transfère un jeton que si l’expéditeur a autorisé Permit2 sur ce jeton.',
	Permit2SubmitsPermit:
		'Soumet à {permit2} une signature Permit émise par {owner} ({deadline|TimeNeverLargest:échéance: {deadline}|other:utilisable jusqu’au {deadline}}): {spender} peut alors transférer, sur les jetons {senders|true:de l’expéditeur|false:que détient {owner} (et non l’expéditeur)}, {allowances}. Permit2 ne transfère un jeton que si son propriétaire a autorisé Permit2 sur ce jeton.',
	UpToAtUntil:
		'jusqu’à {amount} du jeton à l’adresse {token}, {until|TimeNeverLargest:échéance: {until}|other:jusqu’au {until}}',
	Permit2MovesUnderAllowances:
		'Fait transférer par {permit2} {moves}, dans le cadre des autorisations que Permit2 détient pour l’appelant.',
	Permit2MovesBySignature:
		'Fait transférer par {permit2} {moves}, avec une signature de leur propriétaire.',
	MovesFromSender: '{amount} du jeton à l’adresse {token}, de l’expéditeur vers {to}',
	MovesFrom: '{amount} du jeton à l’adresse {token}, depuis {from} vers {to}',
	MovesAt: 'Transfère {what} depuis {from} vers {to} au contrat {contract}.',
	AmountOfTokenId: '{n} unités du jeton d’ID {id}',
	TokenId: 'jeton d’ID {id}',
	RawUnitsOrTokenId: '{id} unités brutes (ou jeton d’ID {id})',
	BySelector: `{what} ${SELECTOR_ONLY}`,
	InCallsBySelector: `Dans {path}: {what} ${SELECTOR_ONLY}`,
	InnerCall: 'appel interne {n} ({signature})',
	// --- La forme de la demande ---
	AddressIfIncluded: '{address} (si la transaction est incluse)',
	CreateAddressNoSender: 'inconnue: la demande n’indique pas d’expéditeur',
	CreateAddressNoNonce: 'inconnue: elle dépend du nonce, que la demande laisse au portefeuille',
	PlainTransferByShape:
		'Il n’y a pas de données d’appel: aucune fonction n’est donc désignée. Si le destinataire est un contrat, son code receive ou fallback s’exécute quand même; cela n’a pas été vérifié.',
	CallsFunctionOn:
		'Appelle la fonction {selector} sur {to}. La vérification du contrat ci-dessous identifie la fonction et décode ses arguments quand elle le peut; la section ERC-7730 montre comment un descripteur les décrit, s’il en existe un.',
	CallsFunctionOnRecipient:
		'Appelle la fonction {selector} sur le destinataire. La vérification du contrat ci-dessous identifie la fonction et décode ses arguments quand elle le peut; la section ERC-7730 montre comment un descripteur les décrit, s’il en existe un.',
	CallWithoutSelector:
		'Les données d’appel font moins de 4 octets: elles ne désignent donc aucune fonction; c’est le code fallback du destinataire qui les recevrait.',
	DeploymentInitCode:
		'Il n’y a pas de destinataire: les données d’appel servent donc de code d’initialisation à un nouveau contrat. Ce que fait ce contrat n’a pas été examiné.',
	// --- Le résumé ---
	NotReducedToItems:
		'Elle n’est pas ramenée aux éléments du résumé: le rapport complet ci-dessous dit ce que l’on en sait.',
	ItemsFromRequestData:
		'La simulation ne le montre pas: les éléments indiqués ici sont donc ceux que nomment les données de la demande, pas ce que montre son exécution.',
	BackNotSplitPerItem:
		'L’ordre cède {given} éléments en bloc contre un seul élément versé à son auteur: la contrepartie n’est pas ventilée entre les éléments cédés; elle figure donc dans l’ordre ci-dessus, et non en regard de chaque élément.',
	// --- Signatures ---
	TokenHonoursPermitUnchecked:
		'Rien ne vérifie ici que le contrat à l’adresse de vérification (verifyingContract) mette en œuvre EIP-2612 conformément à la spécification; c’est son code qui décide.',
	// --- Autorisations sur lesquelles s’appuie une exécution ---
	OnlyLosesAssets:
		'Dans l’état observé, {account} ne fait que perdre des actifs (gas mis à part). Cela peut correspondre à un paiement ou à un don, mais aussi à une demande qui les envoie ailleurs que là où le signataire le voulait: regardez où ils vont.',
	AllowanceLeftNotDetermined:
		'{owner} a accordé à {spender} une autorisation de dépense sur le jeton {token} dans cette simulation, puis {spender} a transféré ces jetons: ce qu’il en reste n’est pas déterminé, car la fonction allowance() du jeton ne répond pas après les appels.',
	// --- Vérifications de contrat ---
	SelectorNotInAbi:
		'Le sélecteur {selector} ne figure pas dans l’ABI ci-dessus. L’appel peut atteindre un code que cette vérification n’a pas identifié (un proxy personnalisé, ou une fonction fallback).',
	NotAContract:
		'Le RPC n’a renvoyé aucun code à cette adresse au bloc lu: aucune fonction ne s’y exécute pour l’instant et les données d’appel ne sont que des données; du code peut encore y être déployé plus tard. Rien d’autre n’a été consulté.',
	// --- Ce que la simulation ne modélise pas ---
	SafeExecViaExecTransaction:
		'Exécuté comme si le signataire appelait execTransaction du Safe: le code propre du Safe effectue donc l’appel comme sur la blockchain (msg.sender est le Safe; un DELEGATECALL exécute le code de la cible dans le contexte propre du Safe). Le signataire tient lieu de celui qui l’exécute: tx.origin et l’appelant d’execTransaction sont ici le signataire, et un guard qui restreint les exécutants peut en décider autrement pour quelqu’un d’autre. Aucun ETH n’est envoyé avec l’appel: si un exécutant en envoie, cet ETH s’ajoute à ce que le Safe détient pour l’appel.',
	ApprovalsAsApprovedHashes:
		'Les approbations des propriétaires sont fournies sous forme de signatures approved-hash du Safe (v = 1); la vraie transaction porte leurs propres signatures. Les vérifications du Safe traitent les deux de la même façon; un guard qui inspecte les octets des signatures voit ici d’autres octets.',
	SafeExecDirect:
		'Exécuté comme si le Safe appelait directement la cible: msg.sender est le Safe, comme sur la blockchain; tx.origin est ici le Safe plutôt que celui qui l’exécute. Non exécutés: les signatures des propriétaires et le seuil, la vérification du nonce, les vérifications d’un guard avant et après l’appel, et tout remboursement de gas (gasPrice). Le code du Safe lui-même n’est pas exécuté non plus; l’appel est effectué comme le font Safe 1.3.0 et 1.4.1 (d’après leur source publiée).',
	NewContractNotExamined:
		'Son code n’est indiqué que par sa taille: ce qu’il fait, et s’il correspond à une source publiée, n’est pas vérifié ici.',
	UserOpExecutionContext:
		'Le compte est appelé par l’EntryPoint (msg.sender, comme pour une vraie opération), mais tx.origin est ici l’EntryPoint plutôt que le bundler, et callGasLimit n’est pas appliqué.',
	RunThroughEntryPoint:
		'Envoyée comme un bundler l’envoie: handleOps avec cette seule opération, depuis un bundler de substitution qui en est aussi le bénéficiaire; la validation de l’EntryPoint (signature, nonce, préfinancement, paymaster), l’exécution et postOp se déroulent donc comme sur la blockchain. Le gas est tarifé ici sans frais de base: les frais payés diffèrent donc; les autres opérations d’un bundler dans le même lot ne sont pas exécutées.',
	RefusedThenRunDirectly:
		'L’EntryPoint a refusé cette opération (voir Validation): envoyée telle quelle, elle ne s’exécuterait pas, sauf si ce qui a échoué ici est quelque chose que seul un bundler fournit. Ce qui est affiché est l’appel du compte exécuté directement, sans validateUserOp, préfinancement ni paymaster: ce que ferait l’appel s’il était exécuté, pas ce que fait l’envoi de cette opération.',
	FailingOperationStillIncluded:
		'Quand l’appel du compte échoue (revert), l’EntryPoint inclut quand même l’opération, et le compte (ou son paymaster) en paie quand même les frais; seuls les effets de l’appel sont annulés.',
	// --- Une transaction saisie par son hash ou un lien ---
	RpcYours: 'votre RPC personnalisé ({host})',
	RpcRelay: 'le relais d’Elume',
	RpcPublic: 'le RPC public {host}',
	NetworkById: 'chaîne {id}',
	LinkTestnet:
		'{host} correspond au réseau {network}, un réseau de test qu’Elume ne prend pas en charge. Ses transactions ne sont recherchées sur aucun autre réseau.',
	LinkUserOperation:
		'{host} renvoie vers une opération utilisateur ERC-4337: son hash n’est pas celui d’une transaction, et Elume ne recherche pas encore les opérations utilisateur. Pour expliquer le lot qui l’a incluse, collez le hash de la transaction de ce lot.',
	LinkSafeTransaction:
		'{host} renvoie vers une transaction Safe: son hash est propre à Safe, ce n’est pas une transaction sur la blockchain, et Elume ne les recherche pas encore. Collez la demande à signer, ou le hash de la transaction qui l’a exécutée.',
	LinkNetworkNotRun: '{host} désigne la chaîne {chain}, un réseau qu’Elume ne prend pas en charge.',
	LinkNotATransaction:
		'{host} est un explorateur qu’Elume connaît, mais cette page n’est pas celle d’une transaction: collez le lien d’une transaction (…/tx/0x…), ou son hash.',
	LinkHostUnknown:
		'Le site du lien, {host}, ne fait pas partie de ceux qu’Elume connaît: le réseau n’en est pas déduit.',
	LinkNamesNoNetwork: 'Le lien ({host}) n’indique aucun réseau.',
	LinkUnknownNetwork:
		'Le lien ({host}) indique le réseau {name}, qu’Elume ne connaît pas sous ce nom: le réseau n’en est pas déduit.',
	TxProbing:
		'Recherche de la transaction {hash} par le relais d’Elume sur les {n} réseaux qu’il dessert ({answered} {answered|one:réponse|many:de réponses|other:réponses} pour l’instant)…',
	TxFetching: 'Recherche de la transaction {hash} sur le réseau {network}…',
	TxNotFound:
		'Aucune transaction avec le hash {hash} sur le réseau {network}: {rpc} a répondu qu’il n’en a pas. Elle peut se trouver sur un autre réseau, ne pas encore avoir été vue par ce nœud, avoir été abandonnée ou remplacée (ce que montre la mempool est éphémère: aucun nœud n’en garde trace), ou ne pas être du tout le hash d’une transaction: celui d’une opération utilisateur, d’une transaction Safe, d’un message ou d’un bloc.',
	TxNotFoundMaybeUserOperation:
		'{host} affiche aussi les opérations utilisateur ERC-4337 par leur hash sur ses pages de transaction: il peut s’agir de l’une d’elles, et Elume ne recherche pas encore les opérations utilisateur.',
	TxIsBlockHash:
		'C’est le hash du bloc {block} sur le réseau {network}, pas celui d’une transaction.',
	TxNotOnRelay:
		'Le relais d’Elume n’a trouvé aucune transaction avec ce hash sur les {n} réseaux qu’il dessert ({networks}). Choisissez le réseau où chercher: la recherche passera par les RPC de ce réseau.',
	TxRelayIncomplete:
		'Le relais d’Elume a obtenu une réponse pour {answered} des {n} réseaux qu’il dessert et n’y a trouvé aucune transaction avec ce hash; sans réponse: {unanswered}. Choisissez le réseau où chercher.',
	TxOnSeveral:
		'Une transaction avec ce hash existe sur {n} réseaux: {networks}. Le même hash peut réellement exister sur plusieurs réseaux (une transaction signée sans ID de chaîne, puis rejouée; un déploiement sans clé): choisissez celle à expliquer.',
	TxLookupFailed: 'La transaction {hash} n’a pas pu être lue sur le réseau {network}: {why}',
	TxNotRequestDeposit:
		'Un dépôt effectué par la chaîne depuis L1 (type {kind}): personne ne l’a signé sur cette chaîne, il n’y a donc pas de demande à expliquer. Seul son reçu est affiché.',
	TxNotRequestSystem:
		'Une transaction effectuée par la chaîne elle-même (type {kind}): personne ne l’a signée, il n’y a donc pas de demande à expliquer. Seul son reçu est affiché.',
	TxNotRequestTempo:
		'Une transaction Tempo (type 0x76: un lot d’appels avec ses propres règles de frais), qu’Elume ne sait pas encore reconstituer: seul son reçu est affiché.',
	TxNotRequestUnknown:
		'Une transaction de type {kind}, qu’Elume ne reconstitue pas: seul son reçu est affiché.',
	TxNotRebuilt:
		'La transaction telle que l’a renvoyée {rpc} ne peut pas être reconstituée en demande: {why}',
	MinedSucceeded: 'Réussie: dans le bloc {block}, transaction {position} sur {count}, le {time}.',
	MinedFailed:
		'Échouée (revert): dans le bloc {block}, transaction {position} sur {count}, le {time}. Une transaction échouée ne modifie rien d’autre que le nonce et le solde de l’expéditeur (les frais).',
	MinedReceiptUnread:
		'Dans le bloc {block}, transaction {position} sur {count}, le {time}; son reçu n’a pas pu être lu ({why}): on ne sait donc pas si elle a réussi.',
	MinedPending:
		'Pas encore dans un bloc, selon {rpc} (son dernier bloc: {head}). Elle est expliquée comme si elle était envoyée maintenant.',
	MinedFee: 'Frais payés: {fee} ({gas} unités de gas à {price} l’unité).',
	MinedFeeL1:
		'Frais payés: {fee} ({gas} unités de gas à {price} l’unité, plus des frais de données L1 de {l1}).',
	MinedConfirmations:
		'{n|one:{n} bloc après elle|many:{n} de blocs après elle|other:{n} blocs après elle}, au bloc {head}.',
	MinedFrom: 'Selon {rpc}: la transaction et son reçu.',
	MinedSenderIsCoinbase:
		'L’expéditeur {sender} est aussi le destinataire des frais de ce bloc (son coinbase), d’après l’en-tête du bloc.',
	MinedPre155:
		'Signée sans ID de chaîne (avant EIP-155): elle est valable sur tout réseau qui l’accepte; voici le réseau sur lequel elle a été trouvée.',
	MinedRebuilt:
		'La demande ci-dessous est reconstituée à partir de la transaction {hash} telle que l’a renvoyée {rpc}: son expéditeur, son destinataire, sa valeur, ses données, sa limite de gas et son nonce, ainsi que sa liste d’accès, ses hash de blobs et ses autorisations EIP-7702 quand elle en a.',
	MinedArbitrumGas:
		'La limite de gas reconstituée est celle de la transaction, {limit}, moins les {l1} de gas que le reçu attribue aux données L1: ce dont l’exécution disposait.',
	MinedBundle:
		'Cette transaction est un lot de {n} opérations utilisateur (handleOps ERC-4337): ce qui est expliqué ci-dessous est l’appel du bundler. Pour expliquer une opération, il faut sa propre demande; la recherche d’une opération par son hash n’est pas encore prise en charge.',
	MinedFeeNotIncluded:
		'Les soldes de la réexécution ne comptent pas les frais: les frais payés sont ceux du reçu.',
	MinedFeeNotIncludedBlob:
		'Les soldes de la réexécution ne comptent pas les frais de gas (les frais payés sont ceux du reçu), mais comptent les frais de blob, que la simulation facture.',
	MinedLaterNotChecked:
		'Ce qu’elle a laissé en place correspond à ce que montre la réexécution, juste avant sa confirmation; rien ne vérifie ici que ce soit toujours en vigueur.',
	MomentBeforeApplied:
		'Réexécutée sur l’état qui précède immédiatement cette transaction: l’état après le bloc {parent}, avec {n|one:la transaction qui la précède|many:les {n} de transactions qui la précèdent|other:les {n} transactions qui la précèdent} dans le bloc {block} appliquée{n|one:|many:s|other:s}, d’après la trace du bloc fournie par {rpc}.',
	MomentBeforeFirst:
		'Réexécutée sur l’état qui précède immédiatement cette transaction, la première du bloc {block}: l’état après le bloc {parent}, sans rien à appliquer avant elle.',
	MomentBeforeNotApplied:
		'Réexécutée au début du bloc {block}, pas juste avant cette transaction: les modifications apportées par {n|one:la transaction qui la précède|many:les {n} de transactions qui la précèdent|other:les {n} transactions qui la précèdent} dans ce bloc ne sont pas appliquées ({why}).',
	MomentBeforeUnread: 'L’état juste avant cette transaction n’a pas pu être lu: {why}',
	MomentNow:
		'Réexécutée sur l’état le plus récent (bloc {block}), comme si le même appel était envoyé maintenant.',
	NowPreface: `Cette transaction est déjà confirmée (bloc {block}; sur la blockchain, elle {status}). Son nonce {nonce} est déjà utilisé: elle ne peut donc pas être renvoyée telle quelle; cette exécution ignore le nonce et n’exécute que son appel. ${NOW_TAIL}`,
	NowPrefaceNext: `Cette transaction est déjà confirmée (bloc {block}; sur la blockchain, elle {status}). Son nonce {nonce} est déjà utilisé (le prochain de l’expéditeur est {next}): elle ne peut donc pas être renvoyée telle quelle; cette exécution ignore le nonce et n’exécute que son appel. ${NOW_TAIL}`,
	NowAuthorizations:
		'{n|one:Son autorisation EIP-7702 a été signée pour un nonce déjà utilisé: le protocole l’ignore, et l’exécution ne l’applique donc pas comme l’a fait l’originale|many:Ses {n} d’autorisations EIP-7702 ont été signées pour des nonces déjà utilisés: le protocole les ignore, et l’exécution ne les applique donc pas comme l’a fait l’originale|other:Ses {n} autorisations EIP-7702 ont été signées pour des nonces déjà utilisés: le protocole les ignore, et l’exécution ne les applique donc pas comme l’a fait l’originale}.',
	MinedOriginal: 'La transaction d’origine {status} sur la blockchain (reçu).',
	RerunAgrees: 'La réexécution {status}, comme la transaction sur la blockchain (reçu).',
	RerunNotReproduced:
		'Sur la blockchain, elle {chain}; ici, la réexécution {run}: la réexécution ne reproduit pas cette transaction, et ce qu’elle a transféré n’est donc pas présenté comme ce qui s’est passé.',
	RerunGasSame: 'Gas: {gas}, identique à celui du reçu.',
	RerunGasDiffers:
		'Le gas diffère: {run} ici, {chain} sur la blockchain. L’état ou les règles appliqués ici ne sont pas exactement ceux de la blockchain: la réexécution n’est donc pas exacte.',
	RerunGasNotCompared: 'Le gas n’est pas comparé à celui du reçu: {why}.',
	NetworkByIdListed: 'chaîne {id}',
	ListNoEntriesForChain:
		'chargée, sans aucune entrée pour la chaîne {chain}: elle n’y vérifie rien',
	DelegateScopeVenus:
		'dans Venus, un délégué approuvé peut emprunter pour le compte, la dette restant au compte et les fonds versés au délégué (borrowBehalf), et racheter les actifs déposés par le compte, versés au délégué (redeemBehalf, redeemUnderlyingBehalf): il peut emporter le collatéral et laisser la dette au compte (le code des marchés Venus vérifie comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;

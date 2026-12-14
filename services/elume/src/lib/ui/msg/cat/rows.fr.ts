/**
 * Les messages du cœur, lignes : modèles ERC-20 et listes de jetons, décodage par signature, schémas
 * de transmission, messages de connexion, app data de CoW, montants, champs des autorisations et des
 * ordres (UniswapX, Seaport, CoW, 1inch), lots Safe, sondes EIP-7702. Répartis dans `FR` (`../fr.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

const TOKEN_CODE_DECIDES =
	'La liste nomme le jeton; la norme ERC-20 nomme la fonction. C’est le code du jeton qui décide de ce que fait réellement l’appel';
const SEAPORT_ZONE = '(une zone peut donner son accord à n’importe qui)';
export const FR_ROWS = {
	ElumeTokenList: 'la liste de jetons d’Elume ({issuer})',
	TemplateUnlimitedInEffect: 'illimité de fait ({amount})',
	TemplateUsesOwn: 'les montants sont calculés avec les décimales indiquées par le jeton lui-même',
	TemplateUsesListed:
		'les montants sont calculés avec celles de la liste (les décimales propres au jeton ne sont pas connues)',
	TemplateSymbolDiffers:
		'Selon {per}, le symbole du jeton est {listed}; la fonction symbol() du jeton lui-même renvoie {own}. Les deux valeurs sont conservées; {uses}.',
	TemplateDecimalsDiffers:
		'Selon {per}, le jeton a {listed} décimales; la fonction decimals() du jeton lui-même renvoie {own}. Les deux valeurs sont conservées; {uses}.',
	UnixTimeRaw: 'horodatage Unix {n}',
	TemplateSend: 'envoyer {amount} à {to}',
	TemplateSendFrom: 'envoyer {amount} depuis {from} vers {to}',
	TemplateAllow: 'autoriser {spender} à dépenser {amount}',
	TemplateRaise: 'augmenter de {amount} l’autorisation de dépense accordée à {spender}',
	TemplateLower: 'réduire de {amount} l’autorisation de dépense accordée à {spender}',
	TemplatePermit:
		'soumettre la signature Permit par laquelle {owner} autorise {spender} à dépenser {amount}; {deadline|TimeNeverLargest:elle peut être soumise à tout moment (date limite: {deadline})|other:elle peut être soumise jusqu’à la date limite incluse: {deadline}}',
	TemplateSentence: 'selon {per}: {action}',
	TokenTemplateSays: `{sentence}. ${TOKEN_CODE_DECIDES}.`,
	TokenTemplateSaysDiffers: `{sentence}. ${TOKEN_CODE_DECIDES}; {disagreements}`,
	CreatorDiffersCalled:
		'Sourcify désigne {deployer} comme déployeur (l’expéditeur de la transaction de création); Blockscout désigne {creator} comme créateur (l’adresse, appelée par la transaction, qui a effectué la création)',
	CreatorDiffersInside:
		'Sourcify désigne {deployer} comme déployeur (l’expéditeur de la transaction de création); Blockscout désigne {creator} comme créateur (l’adresse qui a effectué la création, à l’intérieur de la transaction)',
	ProfileOfDeployer: 'le déployeur {address}: {says}',
	DecodedWithRouterSignature:
		'décodé avec la signature {signature} publiée par Uniswap: le code déployé à cette adresse est celui du Universal Router {version} qu’Elume y a répertorié',
	NoCandidateSignatureFits:
		'Aucune des signatures de la base pour ce sélecteur ne permet de lire ces octets: les arguments ne peuvent donc pas être affichés.',
	SeveralSignaturesFit:
		'Les signatures {signatures} décodent toutes ces données d’appel, chacune différemment. On ne sait pas laquelle est celle du contrat; la première est affichée.',
	DecodedWithDatabaseSignature:
		'Décodé avec une signature issue de 4byte.sourcify.dev, sans noms de paramètres. Un même sélecteur de 4 octets peut correspondre à d’autres signatures, qui liraient ces octets autrement.',
	BytesAfterArguments:
		'{n|one:{n} octet suit|many:{n} d’octets suivent|other:{n} octets suivent} les arguments. Ces données supplémentaires ne modifient aucun argument décodé, mais le contrat appelé peut les lire (les interfaces y ajoutent souvent un identifiant de parrainage ou un expéditeur ERC-2771)',
	RouterCommandsV2:
		'Lu avec la table de commandes d’Uniswap, car les sources vérifiées nomment le contrat UniversalRouter; son ABI indique un routeur v2 ou ultérieur. Il n’est pas vérifié ici que son code traite les commandes comme celui d’Uniswap.',
	RouterCommandsUnknownVersion:
		'Lu avec la table de commandes d’Uniswap, car les sources vérifiées nomment le contrat UniversalRouter; la version du routeur n’est pas établie: seules les commandes communes à toutes les versions sont donc lues. Il n’est pas vérifié ici que son code traite les commandes comme celui d’Uniswap.',
	ForwardingRestsOnSignature:
		'{schema^}. Cela suppose que le contrat fait ce que dit sa signature: c’est son code qui décide de ce qui s’exécute réellement.',
	ForwardedDelegatecall:
		'L’appel {n} fait un delegatecall vers {target}: le code de cette adresse s’exécute avec le stockage et les fonds du contrat appelant, et peut donc faire tout ce que ce dernier peut faire.',
	ForwardedDelegatecallItself:
		'L’appel {n} fait un delegatecall vers le contrat lui-même: ce code s’exécute avec le stockage et les fonds de ce contrat, et peut donc faire tout ce que ce contrat peut faire.',
	V4ActionsByNameOnly: '{number}. {name}: les paramètres des actions ne sont pas décodés ici.',
	RouterCommandByte: 'commande {byte}',
	SchemaMulticall: 'multicall: chaque élément est un appel au contrat lui-même',
	SchemaMulticallDeadline:
		'multicall avec date limite: chaque élément est un appel au contrat lui-même',
	SchemaMulticallBlockHash:
		'multicall avec vérification du hash de bloc: chaque élément est un appel au contrat lui-même',
	SchemaAggregate: 'aggregate de Multicall: chaque élément est un appel à sa cible',
	SchemaTryAggregate: 'tryAggregate de Multicall: chaque élément est un appel à sa cible',
	SchemaAggregate3: 'aggregate3 de Multicall3: chaque élément est un appel à sa cible',
	SchemaAggregate3Value:
		'aggregate3Value de Multicall3: chaque élément est un appel à sa cible, avec une valeur',
	SchemaExecute: 'execute d’un compte intelligent: un appel à la cible, avec une valeur',
	SchemaExecuteBatch: 'executeBatch d’un compte intelligent: un appel par cible',
	SchemaExecuteBatchValue:
		'executeBatch d’un compte intelligent: un appel par cible, avec une valeur',
	SchemaExecuteBatchItems:
		'executeBatch d’un compte intelligent: un appel par élément, avec une valeur',
	SchemaErc7579: 'execute ERC-7579 / ERC-7821: appels selon le mode d’exécution',
	SchemaSafeModule:
		'exécution par un module Safe: un appel effectué par le Safe à l’initiative d’un module',
	SchemaMultiSend: 'MultiSend de Safe: appels concaténés, exécutés l’un après l’autre',
	SchemaSafeExec:
		'execTransaction de Safe: un appel effectué par le Safe, une fois les signatures de ses propriétaires vérifiées',
	RequestText: '{text}',
	MessageMentions:
		'Le texte mentionne {what}. Une signature de message ne transfère rien par elle-même; la demande ne permet pas de savoir ce qu’en fera celui qui la vérifie.',
	MentionsAddress: 'une adresse',
	MentionsAmount: 'un montant',
	MentionsWording: 'des termes de transfert ou d’autorisation',
	SiweFieldsRead:
		'Le message a le format d’une demande de connexion; ses champs sont lus ci-dessous, dans l’ordre fixé par l’EIP-4361. Le domaine qu’il indique n’a pas été comparé au site qui demande la signature (seul le portefeuille voit ce site).',
	SiweFieldsNotRead:
		'La première ligne a le format d’une demande de connexion, mais les lignes suivantes ne sont pas dans l’ordre fixé par l’EIP-4361 (le compte en ligne 2, une ligne 3 vide, puis « URI: » en ligne 4, ou, après un énoncé d’une ligne et une ligne vide, en ligne 6): les champs du message ne sont donc pas lus. Le domaine qu’il indique n’a pas été comparé au site qui demande la signature.',
	SiweDomainIsClaim:
		'Selon le message, la signature est demandée par {domain}. Un portefeuille compare cette indication au site qui la demande réellement (EIP-4361); Elume ne peut pas voir ce site: ce domaine n’est donc qu’une affirmation du message.',
	AppDataNoDocumentZero: 'aucun: aucun document n’a un hash nul',
	AppDataZeroIsEmpty:
		'Aucun document à lire: les services de CoW traitent un appData nul comme un document vide, par leur propre convention (la signature de cet ordre ne l’indique pas).',
	AppDataNotAtApi:
		'L’API de CoW n’a pas ce document. Les app data d’un ordre parviennent généralement à l’API avec l’ordre, après sa signature; c’est la page qui demande la signature qui les détient. Collez le document ci-dessus (champ app data): il sera utilisé si son hash correspond à l’appData signé.',
	AppDataNoneAvailable:
		'Aucun document dont le hash correspond à l’appData signé n’était disponible. Collez-le ci-dessus (champ app data): il sera utilisé si son hash correspond à l’appData signé.',
	AppDataHooksUndetermined:
		'{why} Tant qu’aucun document dont le hash correspond à l’appData signé n’a été lu, les hooks (des appels exécutés autour du règlement) et les éventuels frais de partenaire sont non déterminés, et non absents.',
	AmountLargest: 'illimité (valeur maximale d’un uint{bits})',
	AmountUnlimitedInEffect: '{n}: illimité de fait (2^128 unités brutes ou plus)',
	AmountRawUnread: '{n} (unités brutes; les décimales du jeton ne sont pas lues ici)',
	AmountInTokenUnits:
		'{amount} ({raw} {raw|one:unité brute|many:d’unités brutes|other:unités brutes}; {decimals} décimales selon le contrat du jeton)',
	TokenPerList:
		'{symbol}, {decimals} décimales: selon la liste de jetons d’Elume ({issuer}), en attendant la lecture du jeton',
	TokenSymbolDiffersFromList:
		'À l’adresse {address}, le jeton renvoie le symbole {own}; la liste de jetons d’Elume ({issuer}) indique {symbol} pour cette adresse sur cette chaîne.',
	AcceptsLessThanReturned:
		'Le paramètre {name} de l’appel fixe un minimum de {least} (si ce montant est exprimé en unités du jeton reçu); la simulation a renvoyé {returned}.',
	GrantNotNamed: 'non désigné',
	GrantFromTheStart: 'dès le début (validAfter 0)',
	GrantBytes: '{n|one:{n} octet|many:{n} d’octets|other:{n} octets}',
	GrantTheSigner: 'le signataire',
	GrantYes: 'oui',
	GrantNoRevoked: 'non: révoquée',
	GrantTrue: 'vrai',
	GrantFalse: 'faux',
	GrantExpiryZero: 'jamais: une expiration à 0 signifie qu’il n’y en a pas',
	GrantExpirationZero: 'à la fin du bloc où elle est définie (expiration 0)',
	GrantAddressTheSigner: '{address} (le signataire)',
	GrantUniswapXReactor: '{address} (le reactor {reactor} d’UniswapX)',
	GrantOfToken: '{amount} du jeton {token}',
	GrantGivesAtFirstDecay:
		'{n}, puis évolue selon sa courbe de décroissance et avec les frais de base, sans jamais dépasser le maximum',
	GrantGivesAtFirstRising: '{n}, puis augmente jusqu’au maximum au fil de l’enchère',
	GrantOutput: 'au moins {amount} du jeton {token}, vers {to}',
	GrantOutputStarting: 'au moins {amount} du jeton {token}, vers {to} (en partant de {start})',
	GrantAuction: '{from} → {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}, seul; fin de l’exclusivité: {until}|other:{filler}, seul, jusqu’au {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}; fin de l’exclusivité: {until}; d’autres ne peuvent exécuter l’ordre qu’en versant chaque sortie majorée de {bps} points de base|other:{filler} jusqu’au {until}; avant cette date, d’autres ne peuvent exécuter l’ordre qu’en versant chaque sortie majorée de {bps} points de base}',
	GrantCosigner:
		'{cosigner}: lors de l’exécution de l’ordre, il fixe le moment de l’enchère et qui peut exécuter l’ordre en premier, et peut améliorer les montants; rien de cela n’est signé ici',
	GrantGasAdjustment:
		'les montants varient avec les frais de base, à partir de {wei} wei, dans les limites ci-dessus',
	GrantValidationContract:
		'{address}, consulté avant chaque exécution: il peut en refuser une, mais pas transférer de jetons',
	GrantSignedTransfer: 'jusqu’à {amount} du jeton {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector:
		'{n|one:{n} octet|many:{n} d’octets|other:{n} octets}, sélecteur de fonction {selector}',
	SafeDataShort: '{n|one:{n} octet|many:{n} d’octets|other:{n} octets} (moins qu’un sélecteur)',
	SafeOperationInvalid: '{n}: opération non valide (0 = CALL, 1 = DELEGATECALL)',
	WhoeverExecutesIt: 'celui qui l’exécute',
	RefundAtLeastEth:
		'au moins baseGas × prix du gas = {wei} wei (si l’exécutant paie au moins ce prix du gas; sinon, c’est son propre prix du gas qui s’applique), plus le gas consommé par l’exécution × prix du gas, en ETH',
	RefundAtLeastToken:
		'au moins baseGas × prix du gas = {n} unités brutes du jeton {token}, plus le gas consommé par l’exécution × prix du gas (non plafonné par le prix du gas de l’exécutant)',
	SafeRefundPaidTo: 'payé par le Safe à {receiver}: {refund}',
	SafePaysRefund:
		'Son exécution verse à {receiver}, sur les fonds du Safe, {refund}; ce montant est versé même si l’appel échoue.',
	SafePaysRefundNamed:
		'Son exécution verse à {receiver}, sur les fonds du Safe, {refund}; ce montant est versé même si l’appel échoue. Le destinataire est désigné dans la transaction: le paiement lui revient quel que soit l’exécutant.',
	PaymentsToOthers:
		'{n|one:{n} élément de contrepartie va|many:{n} d’éléments de contrepartie vont|other:{n} éléments de contrepartie vont} à {to} plutôt qu’à l’auteur de l’ordre (c’est ainsi que se présentent des frais ou des redevances, mais aussi un détournement).',
	RecipientOfItems: '{address} ({n|one:{n} élément|many:{n} d’éléments|other:{n} éléments})',
	AllowanceEmptyReturn:
		'non déterminé: la fonction allowance du jeton {token} renvoie une réponse vide',
	BatchCall: '{op} vers {to}',
	BatchCallWithValue: '{op} vers {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, sans données',
	BatchCallData:
		'{call}, {n|one:{n} octet|many:{n} d’octets|other:{n} octets} de données (sélecteur {selector})',
	BatchCallDelegate:
		'{call}, {n|one:{n} octet|many:{n} d’octets|other:{n} octets} de données (sélecteur {selector}): le code de l’adresse {to} s’exécute comme s’il était le Safe lui-même (DELEGATECALL), avec un contrôle total sur son stockage et ses actifs; le sens de ce sélecteur dans l’ABI d’un jeton ne s’applique pas',
	BatchCallDataSays:
		'{call}, {n|one:{n} octet|many:{n} d’octets|other:{n} octets} de données (sélecteur {selector}): {effects}',
	SeaportFullOpen: 'exécution totale uniquement, par n’importe qui',
	SeaportPartialOpen: 'exécution partielle possible, par n’importe qui',
	SeaportFullRestrictedOfferer: `exécution totale uniquement, restreinte: par l’auteur de l’ordre, ou avec l’accord de la zone ${SEAPORT_ZONE}`,
	SeaportPartialRestrictedOfferer: `exécution partielle possible, restreinte: par l’auteur de l’ordre, ou avec l’accord de la zone ${SEAPORT_ZONE}`,
	SeaportFullRestrictedZone: `exécution totale uniquement, restreinte: par la zone elle-même, ou avec son accord, y compris pour les exécutions par l’auteur de l’ordre ${SEAPORT_ZONE}`,
	SeaportPartialRestrictedZone: `exécution partielle possible, restreinte: par la zone elle-même, ou avec son accord, y compris pour les exécutions par l’auteur de l’ordre ${SEAPORT_ZONE}`,
	SeaportContractOrder: 'ordre de contrat',
	SeaportUnknownOrderType: 'inconnu',
	SeaportNoConduit: 'aucun: Seaport transfère lui-même les éléments',
	SeaportThroughConduit: '{key}: les éléments passent par ce conduit',
	SeaportItemNative: 'monnaie native (ETH sur Ethereum)',
	SeaportItemCriteria: '{standard}, tout ID correspondant à une racine de critères',
	SeaportItemUnknown: 'un type d’élément inconnu',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} au début, puis évolue progressivement vers {end} à la fin',
	SeaportItem: '{kind}, jeton {token}, montant {amount}',
	SeaportItemId: '{kind}, jeton {token}, ID ou critères {id}, montant {amount}',
	SeaportItemTo: '{kind}, jeton {token}, montant {amount}, vers {to}',
	SeaportItemIdTo: '{kind}, jeton {token}, ID ou critères {id}, montant {amount}, vers {to}',
	CowSell: 'vente',
	CowBuy: 'achat',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'l’auteur de l’ordre (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} en {asset}',
	OneInchProceedsMaker: 'l’auteur de l’ordre (receiver 0)',
	OneInchNeverExpires: 'jamais (expiration 0)',
	OneInchAnyoneFills: 'n’importe qui',
	OneInchOnlySuffix: 'uniquement une adresse se terminant par {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'pas d’exécution partielle',
	OneInchMultipleFills: 'exécutions multiples autorisées',
	OneInchPreInteraction: 'appel de pré-interaction',
	OneInchPostInteraction: 'appel de post-interaction',
	OneInchEpochManager: 'vérification par le gestionnaire d’époques',
	OneInchHasExtension: 'a une extension',
	OneInchUsesPermit2: 'utilise Permit2',
	OneInchUnwrapsWeth: 'convertit le WETH en ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'reste sur le compte: 1 ETH envoyé par une autre adresse s’y trouve toujours après l’appel (vérifié par essai)',
	EthRefusedByAccount:
		'est refusé: un simple transfert de 1 ETH vers le compte échoue dès lors que le compte exécute le code du délégué (vérifié par essai)',
	EthForwardedGone:
		'1 ETH envoyé au compte par une autre adresse, dès lors que le compte exécute le code de l’adresse {delegate}, n’y reste pas: il en repart. C’est le fonctionnement d’un sweeper: celui qui contrôle la destination reçoit tout ce que reçoit le compte (vérifié par essai).',
	EthForwardedTo:
		'1 ETH envoyé au compte par une autre adresse, dès lors que le compte exécute le code de l’adresse {delegate}, n’y reste pas: il part vers {to}. C’est le fonctionnement d’un sweeper: celui qui contrôle la destination reçoit tout ce que reçoit le compte (vérifié par essai).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'une autre adresse',
	TokensLeaveAccount:
		'En supposant que le compte détienne un peu d’USDC, d’USDT et de WETH, et dès lors qu’il exécute le code de l’adresse {delegate}: {symbols} en sont sortis quand le compte a été appelé par {callers}. Ce qu’il détient peut donc être pris sans sa clé (vérifié par essai).',
	ControllerNamedByCode:
		'{controller}, que désigne le code de l’adresse {delegate}, a amené le compte à envoyer de l’ETH via {through}, sans aucune signature du compte: dès lors que le compte exécute ce code, celui qui contrôle cette adresse contrôle ce qu’il détient (vérifié par essai).',
	ControllerIsOwner:
		'{controller}, que le compte désigne comme son propriétaire, a amené le compte à envoyer de l’ETH via {through}, sans aucune signature du compte: dès lors qu’il exécute le code de l’adresse {delegate}, celui qui contrôle cette adresse contrôle ce que détient le compte (vérifié par essai).',
	OrdersRefused:
		'refusé: quand une autre adresse lui demande, via {tried}, de lui envoyer 1 wei, le compte ne le fait pas (vérifié par essai; d’autres fonctions et d’autres appelants n’ont pas été essayés)',
	OrdersRefusedNamed:
		'refusé: quand une autre adresse lui demande, via {tried}, de lui envoyer 1 wei, le compte ne le fait pas, pas plus que lorsque la demande vient de {n|one:l’adresse|many:l’une des {n} adresses|other:l’une des {n} adresses} que désigne le code de son délégué (vérifié par essai; d’autres fonctions et d’autres appelants n’ont pas été essayés)',
	AnyoneMakesSend:
		'Une adresse autre que le compte, sans clé ni signature, a amené le compte à envoyer de l’ETH via {through}: dès lors que le compte est délégué à l’adresse {delegate}, n’importe qui peut prendre ses actifs (vérifié par essai).',
	BatchChangesSafe:
		'{n|one:Un appel du lot vise la fonction propre du Safe|many:Des appels du lot visent des fonctions propres du Safe|other:Des appels du lot visent des fonctions propres du Safe} {names}: {n|one:il modifie|many:ils modifient|other:ils modifient} qui contrôle le Safe ou ce qui peut agir en son nom.'
} satisfies Partial<Record<MsgKey, Template>>;

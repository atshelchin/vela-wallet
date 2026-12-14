/**
 * Les messages du cœur, signatures : ce qu’une signature (Permit, Permit2, EIP-3009, Safe, Seaport,
 * CoW, 1inch) laisse non déterminé, ce que permet une autorisation, l’état lu sur la blockchain
 * (nonces, domaines, approbations). Répartis dans `FR` (`../fr.ts`). « Illimité » porte sur le
 * montant, jamais sur la durée.
 */
import type { MsgKey, Template } from '../types.ts';

const BY_DELEGATECALL =
	'(son hash est celui que publie safe-deployments): une bibliothèque publiée par Safe, conçue pour être appelée par DELEGATECALL, qui';
const AS_THE_SAFE =
	'Elle s’exécute comme si elle était le Safe: tout ce qu’elle fait, c’est le Safe lui-même qui le fait.';
const ANY_CHAIN =
	'la même signature est valable sur toutes les chaînes où le contrat de vérification accepte ce domaine.';

export const FR_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Ce n’est pas du JSON valide.',
	SigWhoSignsIt:
		'La demande n’indique pas son signataire: on ne peut donc pas déterminer ici si le signataire est celui à qui appartiennent ces jetons ou cet ordre, ni si le produit de l’opération lui revient.',
	SigNoPracticalDeadline:
		'La signature peut être soumise à tout moment, tant que son nonce n’est pas utilisé.',
	SigWhichTokenThisIs:
		'Son nom, son symbole et ses décimales ne sont pas lus ici; les montants sont en unités brutes.',
	SigWhetherTheNonceIsCurrent:
		'La signature n’est utilisable que tant que le nonce du propriétaire auprès du jeton est égal au nonce signé; ce nonce n’est pas lu ici.',
	SigWhoTheSpenderIs:
		'Elume ne vérifie pas ici si le bénéficiaire est un contrat connu ou le compte d’une personne.',
	SigNoPracticalDeadline2:
		'L’autorisation peut être soumise à tout moment, tant qu’elle n’est ni utilisée ni annulée.',
	SigWhetherTheTokenHonoursThis:
		'C’est le code du contrat de vérification qui détermine s’il applique réellement l’EIP-3009 tel que spécifié.',
	SigDataMayBeAHash:
		'Le message interne fait 32 octets: il peut s’agir du hash de n’importe quoi (une transaction, un autre message); la demande ne dit pas de quoi.',
	SigWhatTheInnerMessageIs:
		'Ses octets sont affichés ci-dessus; leur sens est celui que leur prête le demandeur, et Elume ne l’interprète pas.',
	SigNoDeadline:
		'Expiration à 0: la signature peut être soumise à tout moment, tant que son nonce n’est pas utilisé.',
	SigWhichTokenThisIs2: 'Son nom et son symbole ne sont pas lus ici.',
	SigWhetherTheNonceIsCurrent2: 'Le nonce du détenteur auprès du jeton n’est pas lu ici.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 ne peut transférer un jeton que si le signataire l’a autorisé à dépenser ce jeton (autorisation ERC-20); ce point n’est pas lu ici.',
	SigWhetherTheNoncesAreCurrent:
		'Chaque nonce signé doit être égal au nonce actuel de Permit2 pour ce propriétaire, ce jeton et ce bénéficiaire; ces nonces ne sont pas lus ici.',
	SigWhichTokensTheseAre:
		'Les noms, symboles et décimales ne sont pas lus ici; les montants sont en unités brutes.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 ne peut transférer un jeton que si le signataire l’a autorisé à dépenser ce jeton; ce point n’est pas lu ici.',
	SigWhetherTheNonceIsUnused:
		'Les nonces de Permit2 sont à usage unique et utilisables dans n’importe quel ordre; Elume ne vérifie pas ici si celui-ci a déjà servi.',
	SigNothingGuaranteedInReturn:
		'Chaque sortie destinée au signataire a un minimum de 0: une exécution peut ne rien verser au signataire.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 ne peut transférer un jeton que si l’auteur de l’échange l’a autorisé à dépenser ce jeton; ce point n’est pas lu ici.',
	SigWhoOwnsTheSafe:
		'Il n’est pas lu ici si le signataire est l’un des propriétaires, ni quel est le seuil du Safe.',
	SigWhetherTheNonceIsCurrent3:
		'Le nonce actuel du Safe n’est pas lu ici; un nonce futur reste utilisable plus tard.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'Le code exécuté par DELEGATECALL agit comme s’il était le Safe lui-même. La simulation l’exécute une fois, sur l’état d’un seul bloc; ce que fait ce code dans d’autres états, ou plus tard du fait de ce qu’il a modifié, n’est pas connu.',
	SigNothingComesBackToTheOfferer:
		'Aucun élément de contrepartie n’est versé à l’auteur de l’ordre: celui qui exécute l’ordre prend les éléments offerts, et tout paiement va à d’autres.',
	SigWhatTheItemsAreWorth:
		'Les prix ne sont pas connus ici: comparez ce que donne l’ordre avec ce qui revient à son auteur.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Un élément à critères correspond à tout ID sous une racine de Merkle (ou à tout ID, pour la racine 0); les ID concernés ne sont pas déterminés ici.',
	SigWhetherTheCounterIsCurrent:
		'Le compteur de l’auteur de l’ordre auprès de Seaport n’est pas lu ici; l’augmenter annule l’ordre.',
	SigWhetherTheItemsCanMove:
		'Seaport (ou le conduit) a besoin de l’autorisation de l’auteur de l’ordre pour chaque jeton offert; ce point n’est pas lu ici.',
	SigWhatTheAppDataSays:
		'Le champ appData contient le hash d’un document conservé hors de la blockchain; ce document peut contenir des hooks exécutés autour du règlement et des frais de partenaire. Son contenu n’est lu que dans un document dont le hash, calculé ici, correspond à celui qui est signé (voir la section app data).',
	SigWhetherTheTokensCanMove:
		'Le règlement exige que l’auteur de l’ordre ait autorisé le vault relayer de CoW Protocol à dépenser le jeton vendu; ce point n’est pas lu ici.',
	SigTheOrderNeverExpires:
		'Les paramètres de l’auteur de l’ordre (maker traits) ne fixent aucune expiration.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'L’ordre contient une extension ou des appels d’interaction (dont l’empreinte est incluse dans son sel); ce qu’ils font n’est pas interprété ici.',
	SigWhetherTheTokensCanMove2:
		'Le routeur a besoin de l’autorisation de l’auteur de l’ordre sur l’actif qu’il cède; ce point n’est pas lu ici.',
	UnlimitedPermit2Allowance:
		'{spender} pourrait transférer la totalité des jetons {token} que détient le signataire, jusqu’à l’expiration de l’autorisation.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:L’autorisation sur le jeton {token} n’expire pas (expiration indiquée: {until}).|other:L’autorisation sur le jeton {token} reste valable jusqu’au {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} pourrait transférer la totalité des jetons du propriétaire, dès maintenant et à l’avenir.',
	SpenderCouldTakeAllHolders:
		'{spender} pourrait transférer la totalité des jetons du détenteur, dès maintenant et à l’avenir.',
	DelegatecallRunsAsSafe:
		'Le code à l’adresse {to} s’exécuterait comme s’il était le Safe lui-même, avec un contrôle total sur son stockage et ses actifs.',
	DelegatecallReadsAsTokenCall:
		'Les données sont {name}, ce qui se lit comme un appel de jeton ordinaire; mais avec DELEGATECALL, c’est le code de l’adresse {to} lui-même qui s’exécute, comme s’il était le Safe: quoi que fasse ce code sous le nom {name}, il peut réécrire le stockage du Safe (ses propriétaires, son implémentation) ou transférer ses actifs.',
	ChangesTheSafeItself:
		'La transaction appelle la fonction propre du Safe {name}: elle modifie qui contrôle le Safe ou ce qui peut agir en son nom.',
	OneOwnerAlone:
		'L’appel fixe le seuil du Safe à 1: dès lors, n’importe quel propriétaire peut, à lui seul, tout exécuter depuis le Safe.',
	OneOwnerAloneAdded:
		'L’appel fixe le seuil du Safe à 1: dès lors, n’importe quel propriétaire, y compris celui qu’il ajoute ({added}), peut, à lui seul, tout exécuter depuis le Safe.',
	TokenSymbolDecimals: '{symbol}, {decimals} décimales',
	TokenSymbolNoDecimals: '{symbol} (aucune décimale indiquée)',
	TokenNoSymbolDecimals: 'aucun symbole indiqué, {decimals} décimales',
	TokenAnswersNeither: 'ne répond ni à symbol() ni à decimals(): ce n’est peut-être pas un jeton',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'illimité',
	RawUnitsParen: '{n} (unités brutes)',
	AmountAtBlock: '{amount} au bloc {block}',
	SignedIsWholeBalance:
		'le montant signé est égal à la totalité du solde de ce jeton que détient le payeur au bloc {block}',
	BalanceUndetermined: 'non déterminé: le jeton ne répond pas à balanceOf',
	AuthorizationStateUnused:
		'inutilisée au bloc {block}: authorizationState vaut false, le jeton l’accepterait donc une fois',
	AuthorizationStateUsed:
		'authorizationState vaut true au bloc {block}: ce nonce a été utilisé ou annulé, le jeton n’accepte donc plus cette signature.',
	AuthorizationStateUnanswered:
		'Le contrat ne répond pas à authorizationState(authorizer, nonce): il n’est pas déterminé si cette autorisation a été utilisée, et le contrat n’applique peut-être pas l’EIP-3009.',
	TokenNonceCurrent: 'actuel: {nonce} est le prochain qu’attend le jeton',
	TokenNonceUsed:
		'Le jeton attend le nonce {nonce}; le nonce {signed} de cette signature a déjà été utilisé: elle ne peut donc plus être soumise.',
	TokenNonceLater:
		'Le jeton attend le nonce {nonce}; cette signature (nonce {signed}) ne devient utilisable qu’une fois les précédentes utilisées.',
	TokenNonceUnanswered:
		'Le contrat ne répond pas à nonces(owner): il ne prend peut-être pas en charge cette fonction permit.',
	DomainMatches:
		'correspond à {getter} du contrat lui-même: le domaine que signe la demande est celui que vérifie ce contrat (son rattachement à une chaîne dépend du domaine lui-même, indiqué ci-dessus)',
	DomainDiffers:
		'{getter} du contrat vaut {theirs}, et non {computed}, la valeur calculée à partir de la demande: une signature de cette demande ne serait pas valide pour ce contrat (le nom, la version, la chaîne ou le contrat diffèrent).',
	DomainUnanswered: 'Le contrat ne répond pas à {getter}.',
	Permit2NotApproved:
		'Le signataire n’a pas autorisé Permit2 à dépenser le jeton {token}: tant que ce n’est pas fait, la signature ne permet pas de le transférer.',
	NonceCurrent: 'actuel: {nonce}',
	NonceUnused: 'inutilisé',
	Permit2NonceUsed:
		'{who^} attend le nonce {nonce} pour ce jeton et ce bénéficiaire; le nonce signé {signed} ne peut plus être utilisé.',
	Permit2NonceLater:
		'{who^} attend le nonce {nonce}; le nonce signé {signed} n’est pas encore utilisable.',
	Permit2NonceMarkedUsed:
		'{who^} a marqué le nonce de cette signature comme utilisé: elle ne peut plus servir.',
	SignerNotSafeOwner:
		'{signer} ne fait pas partie des propriétaires du Safe: le Safe ne prend pas en compte cette signature.',
	NoGetOwners: 'Le contrat de vérification ne répond pas à getOwners().',
	SafeThresholdNeeded:
		'{n|one:{n} signature nécessaire|many:{n} de signatures nécessaires|other:{n} signatures nécessaires}',
	SafeNonceCurrent: 'actuel: {nonce}, celui de la prochaine transaction à exécuter',
	SafeNonceAlreadyUsed:
		'Le nonce du Safe vaut {nonce}: une transaction de nonce {signed} a déjà été exécutée, celle-ci ne peut donc plus l’être.',
	SafeNonceLater:
		'Le nonce du Safe vaut {nonce}: cette transaction (nonce {signed}) ne peut s’exécuter qu’après celles qui la précèdent.',
	NftNotOfferers:
		'{collection} #{id} appartient à {owner}, et non à l’auteur de l’ordre: l’ordre ne peut pas être exécuté tant que c’est le cas.',
	OperatorMayMoveItems:
		'{operator} peut transférer les éléments de cette collection appartenant à l’auteur de l’ordre',
	OperatorNotApproved:
		'L’auteur de l’ordre n’a pas autorisé {operator} à transférer les éléments de la collection {collection}: tant que ce n’est pas fait, les éléments offerts ne peuvent pas être transférés; l’ordre ne peut donc pas être exécuté en l’état.',
	OperatorUnanswered:
		'La collection {collection} ne répond pas à isApprovedForAll: on ne sait pas si les éléments peuvent être transférés.',
	SeaportCancelled:
		'Le compteur de l’auteur de l’ordre vaut {counter}, et non {signed} comme signé: Seaport n’accepte plus cet ordre.',
	NoGetCounter: 'Le contrat de vérification ne répond pas à getCounter().',
	PartyNoCode: '{address}: pas de code au bloc {block}',
	PartyNoCodeSigner: '{address}: pas de code au bloc {block} (le signataire)',
	PartyDelegated: '{address}: un compte délégué (EIP-7702) à l’adresse {delegate}',
	PartyContract:
		'{address}: un contrat ({bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets} de code)',
	CodeIsPublishedHere:
		'{name}: son code est celui du déploiement publié {kind}, à cette même adresse ({address})',
	CodeIsPublishedElsewhere:
		'{name}: son code est celui du déploiement publié {kind} ({address}), redéployé à cette adresse',
	DeadlineInDays:
		'environ {days} {days|one:jour|many:de jours|other:jours} après l’heure du bloc {block} ({time}), lue sur la blockchain',
	DeadlineUnderADay:
		'moins d’un jour après l’heure du bloc {block} ({time}), lue sur la blockchain',
	WhatIsSignedUndetermined:
		'Non déterminé: l’export n’indique pas de quel Safe ni de quelle chaîne il s’agit ({fields} non fournis), or le hash que signent les propriétaires est calculé à partir de ces deux éléments.',
	FieldsNotSigned:
		'{fields}: {n|one:aucun type ne déclare ce champ, qui ne fait donc pas partie de ce qui est signé, bien qu’une page puisse l’afficher|many:aucun type ne déclare ces champs, qui ne font donc pas partie de ce qui est signé, bien qu’une page puisse les afficher|other:aucun type ne déclare ces champs, qui ne font donc pas partie de ce qui est signé, bien qu’une page puisse les afficher}.',
	FormatNotRecognized:
		'C’est le code à l’adresse {contract} qui détermine ce que permet cette signature: les champs du message sont affichés ci-dessus, mais leur sens n’est pas interprété ici.',
	FormatNotRecognizedNoContract:
		'C’est le code du contrat qui la vérifie qui détermine ce que permet cette signature: les champs du message sont affichés ci-dessus, mais leur sens n’est pas interprété ici.',
	DomainNoChainId: `Le domaine n’a pas de chainId: ${ANY_CHAIN}`,
	DomainChainNotSigned: `Le domaine indique une chaîne, mais son type n’inclut pas chainId: elle n’est donc pas signée, et ${ANY_CHAIN}`,
	OrderBuysPaidElsewhere: 'Ce qu’achète l’ordre est versé à {receiver}, et non au signataire.',
	OrderReceivesPaidElsewhere: 'Ce que reçoit l’ordre est versé à {receiver}, et non au signataire.',
	LibraryMultiSendCallOnly: `Le code de la cible est {name} ${BY_DELEGATECALL} exécute les appels du lot l’un après l’autre, chacun depuis le Safe, et refuse tout le lot si l’un d’eux est un DELEGATECALL. ${AS_THE_SAFE}`,
	LibraryMultiSend: `Le code de la cible est {name} ${BY_DELEGATECALL} exécute les appels du lot l’un après l’autre, chacun depuis le Safe. ${AS_THE_SAFE}`,
	LibrarySignMessageLib: `Le code de la cible est {name} ${BY_DELEGATECALL} marque un message comme signé par le Safe (pour les vérifications EIP-1271), dans le stockage du Safe. ${AS_THE_SAFE}`,
	LibraryCreateCall: `Le code de la cible est {name} ${BY_DELEGATECALL} déploie un contrat, avec le Safe comme déployeur. ${AS_THE_SAFE}`,
	LibrarySafeMigration: `Le code de la cible est {name} ${BY_DELEGATECALL} fait passer le Safe à un autre singleton Safe publié, et peut définir son fallback handler. ${AS_THE_SAFE}`,
	LibrarySafeToL2Migration: `Le code de la cible est {name} ${BY_DELEGATECALL} fait passer le Safe à la version L2 de son singleton. ${AS_THE_SAFE}`,
	LibraryWithBatch:
		'{library} Le lot contient {n|one:{n} appel, qui n’est pas un DELEGATECALL|many:{n} d’appels, dont aucun n’est un DELEGATECALL|other:{n} appels, dont aucun n’est un DELEGATECALL}; la simulation montre ce que fait le lot.',
	UnlimitedPermit2Expired:
		'La signature accorde une autorisation illimitée sur le jeton {token}, mais cette autorisation a expiré le {at}, avant le bloc lu: personne ne peut rien transférer avec elle.',
	GrantHolds: '{meaning} Cela vaut si {rests}.',
	GrantMeansPermit:
		'Quiconque détient cette signature peut la soumettre au jeton. L’autorisation de dépense accordée à {spender} sur les jetons détenus par {owner} est alors fixée à {unlimited|true:un montant illimité|false:{amount} (en unités brutes)} (en remplacement de toute autorisation existante), et le bénéficiaire peut ensuite transférer jusqu’à ce montant, à tout moment: l’autorisation elle-même n’expire pas, la date limite ne fait que borner le moment où la signature peut être soumise.',
	GrantMeansTransferAuth:
		'{receive|true:Seule l’adresse {to} (le destinataire, en tant qu’appelant de receiveWithAuthorization) peut soumettre cette signature au jeton|false:Quiconque détient cette signature peut la soumettre au jeton}, qui transfère alors {unlimited|true:un montant illimité|false:{amount} (en unités brutes)} de ses jetons depuis l’adresse {from} vers l’adresse {to}, une seule fois: le nonce est ensuite consommé. Elle ne peut être soumise qu’après l’heure « Utilisable après » et avant l’heure « Utilisable avant ».',
	GrantMeansSafeMessage:
		'Dès que ce message est signé par autant de propriétaires du Safe {safe|GrantNotNamed:(adresse non désignée)|other:à l’adresse {safe}} que l’exige son seuil, le Safe répond à isValidSignature (ERC-1271) pour le message interne comme si le Safe l’avait signé: tout contrat qui accepte la signature de ce message par le Safe agit alors en conséquence. Le message interne ne dit pas lui-même ce qu’il signifie.',
	GrantMeansAuthority:
		'Quiconque détient cette signature peut la soumettre {at|GrantNotNamed:à un contrat non désigné|other:au contrat {at}} ({function}), ce qui permet alors à {who} d’agir pour le compte {signer|true:du signataire|false:de l’adresse {owner}} sur ce contrat: {scope}',
	GrantMeansAuthorityRevoked:
		'Quiconque détient cette signature peut la soumettre {at|GrantNotNamed:à un contrat non désigné|other:au contrat {at}} ({function}), ce qui retire alors à {who} le droit d’agir pour le compte {signer|true:du signataire|false:de l’adresse {owner}} sur ce contrat.',
	ScopeComet:
		'dans Compound III (Comet; allowBySig se trouve dans son extension CometExt), un gestionnaire (manager) peut retirer et transférer l’actif de base et le collatéral du compte, et emprunter sur ce compte (hasPermission de Comet).',
	ScopeMorpho:
		'dans Morpho Blue, une adresse autorisée peut retirer, emprunter et retirer du collatéral pour le compte (_isSenderAuthorized de Morpho).',
	ScopeAave:
		'dans Aave V3, le délégataire peut emprunter sur le crédit du délégant, jusqu’au montant signé (délégation de crédit): la dette est celle du délégant.',
	GrantMeansCancelAuth:
		'Quiconque détient cette signature peut la soumettre au jeton, qui marque alors comme utilisée l’autorisation émise par {authorizer} avec ce nonce: elle ne peut plus être soumise.',
	GrantMeansDaiAllowed:
		'Quiconque détient cette signature peut la soumettre au jeton. L’autorisation de dépense accordée à {spender} sur les jetons détenus par {holder} est alors fixée au plus grand uint256 (illimitée), et le bénéficiaire peut l’utiliser à tout moment.',
	GrantMeansDaiRevoked:
		'Quiconque détient cette signature peut la soumettre pour ramener à 0 l’autorisation de dépense accordée à {spender} sur les jetons détenus par {holder}.',
	GrantMeansPermit2Allowance:
		'Quiconque détient cette signature peut la soumettre à Permit2 jusqu’à la date limite de la signature. Permit2 permet alors à {spender} de transférer depuis le compte du signataire, via Permit2, jusqu’à {unlimited|true:un montant illimité|false:{amount} (en unités brutes)} du jeton {token}, tant que l’autorisation n’a pas expiré; chaque transfert la réduit{largest|true:, sauf qu’une autorisation illimitée n’est jamais réduite|false:}.',
	GrantMeansPermit2Transfer:
		'Seule l’adresse {spender} peut utiliser cette signature, une seule fois et jusqu’à la date limite, pour transférer jusqu’à {unlimited|true:un montant illimité|false:{amount} (en unités brutes)} du jeton {token} depuis le compte du signataire vers une adresse de son choix: le destinataire ne fait pas partie de ce qui est signé.',
	GrantMeansUniswapXRejected:
		'Le reactor rejette cet ordre tel qu’il est signé: {reasons}. Il ne peut pas utiliser cette signature, donc rien n’est transféré avec elle.',
	GrantMeansUniswapX:
		'Jusqu’à la date limite de l’ordre, un exécutant peut le faire exécuter par le reactor, une seule fois: le reactor prélève via Permit2 jusqu’à {unlimited|true:un montant illimité|false:{amount} (en unités brutes)} du jeton {token} sur l’adresse {swapper} pour les remettre à l’exécutant, qui doit, dans la même transaction, verser {pays}; si une sortie est insuffisante, toute l’exécution échoue. Dans ces limites, les montants dépendent du moment de l’exécution{cosigner|true: et du cosignataire|false:}.',
	UniswapXPays:
		'{unlimited|true:un montant illimité|false:au moins {amount} (en unités brutes)} du jeton {token} à {to}',
	UniswapXPaysNothing: 'rien (l’ordre n’a aucune sortie)',
	UxRejectInputAbove:
		'le montant de départ de l’entrée dépasse son montant final (IncorrectAmounts)',
	UxRejectOutputBelow:
		'le montant de départ d’une sortie est inférieur à son montant final (IncorrectAmounts)',
	UxRejectBothDecay:
		'l’entrée et une sortie évoluent toutes deux dans le temps (InputAndOutputDecay)',
	UxRejectEndBeforeStart:
		'la décroissance se termine avant de commencer (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'la date limite précède la fin de la décroissance (DeadlineBeforeEndTime)',
	UxRejectCurve: 'une courbe de décroissance compte plus de 16 points (InvalidDecayCurve)',
	UxRejectReactor:
		'l’ordre désigne l’adresse {reactor} comme son reactor, et non le bénéficiaire de l’autorisation (InvalidReactor)',
	UxRejectToken:
		'le transfert signé porte sur le jeton {signed}, et non sur le jeton d’entrée de l’ordre, {input}',
	UxRejectAmount:
		'le transfert signé va jusqu’à {signed} (en unités brutes), et non jusqu’à l’entrée maximale de l’ordre, {input}',
	UxRejectNonce: 'le nonce signé n’est pas celui de l’ordre',
	UxRejectDeadline: 'la date limite signée n’est pas celle de l’ordre',
	UxRejectedNotFillable:
		'{reasons^}. Ce que montre l’ordre n’est pas ce qui peut s’exécuter: le reactor construit le transfert à partir de l’ordre et le vérifie, donc cette signature ne peut pas servir pour cet ordre.',
	GrantMeansSafeTx:
		'Cette signature est l’approbation, par un propriétaire, de cette transaction précise (ce nonce). Une fois qu’assez de propriétaires l’ont approuvée (le seuil du Safe), n’importe qui peut l’exécuter, et le Safe {delegate|true:effectue un DELEGATECALL vers {to}|false:appelle {to}}{data|true: avec les données ci-dessus|false:}{paid|true:, puis verse à {receiver} un remboursement de gas: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:L’auteur de l’ordre|false:La zone elle-même}, ou toute adresse qu’approuve la zone {zone}, peut exécuter l’ordre tant qu’il est valide (un ordre restreint, au sens où Seaport définit FULL_RESTRICTED et PARTIAL_RESTRICTED) et reçoit de l’auteur de l’ordre chacun des éléments offerts, à condition que chaque élément de contrepartie soit versé à son destinataire lors de la même exécution.',
	GrantMeansSeaportOpen:
		'Quiconque exécute l’ordre tant qu’il est valide (n’importe qui: le type d’ordre ne le restreint pas) reçoit de l’auteur de l’ordre chacun des éléments offerts, à condition que chaque élément de contrepartie soit versé à son destinataire lors de la même exécution.',
	GrantMeansCowSell:
		'Des solveurs peuvent régler cet ordre jusqu’à son expiration: ils vendent jusqu’à {sell_amount} (en unités brutes) du jeton {sell} (plus des frais allant jusqu’à {fee}) contre au moins {buy_amount} (en unités brutes) du jeton {buy}, et le produit est versé à {owner|true:l’auteur de l’ordre|false:{to}}.',
	GrantMeansCowBuy:
		'Des solveurs peuvent régler cet ordre jusqu’à son expiration: ils achètent exactement {buy_amount} (en unités brutes) du jeton {buy}, versés à {owner|true:l’auteur de l’ordre|false:{to}}, contre au plus {sell_amount} (en unités brutes) du jeton {sell} (plus des frais allant jusqu’à {fee}).',
	GrantMeansCowKindUnknown:
		'Le type de l’ordre est {kind}, ni sell ni buy: le contrat de règlement le rejette.',
	GrantMeansOneInchExtension:
		'Quiconque peut exécuter l’ordre (voir ci-dessus) peut, jusqu’à son expiration, prendre l’actif de l’auteur de l’ordre en échange de celui de l’exécutant; l’ordre a une extension, qui peut modifier les montants, donc le taux signé ne constitue pas une limite (voir ci-dessous).',
	GrantMeansOneInch:
		'Quiconque peut exécuter l’ordre (voir ci-dessus) peut, jusqu’à son expiration, prendre l’actif de l’auteur de l’ordre en échange de celui de l’exécutant, au taux signé; les exécutions partielles prennent une part proportionnelle, sauf si l’ordre les interdit.',
	RestsEip2612: 'le jeton implémente EIP-2612 conformément à sa spécification',
	RestsEip3009: 'le jeton implémente EIP-3009 conformément à sa spécification',
	RestsSafeFallbackHandler:
		'le fallback handler du Safe est le CompatibilityFallbackHandler tel que Safe le publie',
	RestsPublishedSource: 'le contrat implémente ceci comme le fait son code source publié',
	RestsDaiPermit:
		'le jeton implémente le permit de DAI (allowed: le plus grand uint256, sinon 0; expiry 0: pas d’expiration)',
	RestsPermit2Allowance:
		'le contrat de vérification est Permit2, tel que publié (AllowanceTransfer)',
	RestsPermit2Signature:
		'le contrat de vérification est Permit2, tel que publié (SignatureTransfer)',
	RestsNotPermit2:
		'le contrat de vérification se comporte comme Permit2, ce qui n’est pas le cas ici (voir les risques)',
	RestsUniswapX:
		'le bénéficiaire de l’autorisation est le reactor {reactor} d’UniswapX tel que publié, à l’adresse qu’UniswapX indique pour l’ID de chaîne {chain} (liste d’Elume; que le code à cette adresse soit bien ce reactor n’est pas vérifié ici){canonical|true:|false:, et le contrat de vérification se comporte comme Permit2, ce qui n’est pas le cas ici (voir les risques)}',
	RestsSafeVersion:
		'le Safe à l’adresse de vérification est un Safe 1.1.1 ou ultérieur, tel que publié',
	RestsSeaport: 'le contrat de vérification est Seaport, tel que publié',
	RestsNotSeaport:
		'le contrat de vérification se comporte comme Seaport, ce qui n’est pas le cas ici (voir les risques)',
	RestsCow:
		'le contrat de vérification est le contrat de règlement de CoW Protocol, tel que publié (GPv2Order)',
	RestsNotCow:
		'le contrat de vérification se comporte comme le contrat de règlement de CoW Protocol, ce qui n’est pas le cas ici (voir les risques)',
	RestsOneInch:
		'le contrat de vérification est le routeur de 1inch et les maker traits de l’ordre sont disposés comme le décrit la MakerTraitsLib publiée par le protocole (lu dans son code source, non comparé au code déployé)',
	RestsNotOneInch:
		'le contrat de vérification se comporte comme le routeur de 1inch, ce qui n’est pas le cas ici (voir les risques)',
	OrderPaysTheOfferer:
		'Pour {n|one:l’élément|many:les {n} éléments|other:les {n} éléments} qu’il cède, l’ordre verse à son auteur {back}, tel que signé. Les prix ne sont pas connus ici: comparez la valeur de ces éléments avec ce montant.',
	SigDeadlineFarOff:
		'L’échéance de la signature est {time}: d’ici là, elle peut être soumise à tout moment, tant que son nonce n’est pas utilisé.',
	CancelPermitNonce:
		'Tant qu’elle n’est pas soumise, cette signature reste utilisable jusqu’à son échéance. Ramener l’allocation à 0 ne l’annule pas: le nonce de permit du propriétaire reste tel quel, et la signature peut encore être soumise ensuite. Seul l’épuisement de ce nonce l’annule: soumettre un autre permit du propriétaire pour le même nonce (EIP-2612 et DAI ne définissent aucune fonction d’annulation d’un permit).',
	CancelPermit2Allowance:
		'Tant qu’elle n’est pas soumise, cette signature reste utilisable jusqu’à son échéance. Révoquer l’allocation Permit2 (approve à 0, ou lockdown) ne l’annule pas: ni l’un ni l’autre ne change le nonce pour lequel elle est signée, et la soumettre ensuite rétablit l’allocation. {function} de Permit2, envoyé depuis le compte du signataire, l’annule en faisant avancer ce nonce.',
	CancelPermit2Unordered:
		'Tant qu’elle n’est pas utilisée, cette signature reste utilisable jusqu’à son échéance, quelle que soit l’allocation révoquée. {function} de Permit2, envoyé depuis le compte du signataire, l’annule en marquant son nonce comme utilisé.',
	SafeModuleActsAlone:
		'L’appel active {module} comme module du Safe: dès lors, cette adresse peut exécuter n’importe quelle transaction depuis le Safe (execTransactionFromModule), et déplacer tout ce qu’il détient, sans la signature d’aucun propriétaire, jusqu’à ce que le module soit désactivé.',
	UxEveryOutputToOthers: 'Chaque sortie paie une autre adresse, aucune le signataire: {outputs}.',
	UxOutputTo: 'au moins {amount} du jeton {token} à {to}',
	FormatNotContractDetail:
		'Le message a le format de {what}, mais son domaine désigne {at}, et non le contrat canonique de {what}. Seul le code à {at} décide de ce que cette signature y fait.',
	RecipientNotSigned:
		'Le spender ({spender}) décide où vont les jetons quand il utilise la signature.',
	WitnessSigned: 'type {kind}, affiché dans le message ci-dessus',
	WitnessNotInterpreted:
		'Le witness ({kind}) est signé avec le transfert; ce à quoi il engage (un ordre, ses sorties, ses destinataires) est décidé par le code du spender et n’est pas interprété ici.'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * Les messages du cœur, simulation : issue de l’exécution simulée, lectures d’état, positions dans un
 * bloc, traces, Safe, opérations utilisateur, échecs (revert) décodés, créations, modules, autorisations
 * EIP-7702 et ce qu’une autorisation de dépense permet ensuite. Répartis dans `FR` (`../fr.ts`).
 * « Illimité » porte sur le montant, jamais sur la durée ; « jusqu’à {amount} » est un plafond de
 * montant, « jusqu’au {until} » une date.
 */
import type { MsgKey, Template } from '../types.ts';

const TAKEN_AS_RETURNED =
	'tel que renvoyé par {rpc} (non prouvé); chaque lecture est liée à ce hash';
const LIBRARY_GAS_LIMIT =
	'(le premier contrat que déploie l’EntryPoint; vérifié sur le réseau principal Ethereum pour les EntryPoint canoniques, pas sur les autres chaînes): tx.origin est donc ce contrat, et aucune limite de gas de vérification ne s’applique. Les vérifications propres à l’EntryPoint sont appliquées au résultat (l’expéditeur ne doit pas encore exister, et la factory doit le créer et renvoyer son adresse); une exécution qui en enfreint une est jugée non concluante, et non en échec.';
const ERC7579_AT = '(ERC-7579)';

export const FR_SIMULATION = {
	RunOutcomeReverts: 'échoue (revert): {reason}',
	RunOutcomeHalts: 's’arrête ({reason}), en consommant tout son gas',
	RunOutcomeRefused: 'refusée avant de s’exécuter: {reason}',
	RunOutcomeApproximated: '{outcome} (dans l’approximation)',
	ThroughEntryPointSucceeds:
		'handleOps l’exécute: la validation réussit (celle du compte, et celle d’un éventuel paymaster, avec les signatures propres à l’opération) et l’appel du compte réussit',
	ThroughEntryPointReverts:
		'handleOps l’exécute: la validation réussit, mais l’appel du compte échoue (revert)',
	ThroughEntryPointRevertsBecause:
		'handleOps l’exécute: la validation réussit, mais l’appel du compte échoue (revert): {reason}',
	OperationCallFails:
		'L’EntryPoint la valide: elle est donc incluse et paie ses frais, mais l’appel du compte échoue (revert): ses effets sont annulés.',
	OperationCallFailsBecause:
		'L’EntryPoint la valide: elle est donc incluse et paie ses frais, mais l’appel du compte échoue ({reason}): ses effets sont annulés.',
	ValidationFailsHere:
		'ne réussit pas ici: {why}. L’appel du compte ci-dessous s’exécute sans elle, par approximation (une validation peut échouer ici faute de ce que fournit le bundler: un paymaster, des fonds, un agrégateur)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:vide|one:{n} élément|many:{n} d’éléments|other:{n} éléments}',
	SimBlockUnread: 'le bloc {block} n’a pas pu être lu: {why}',
	SimLatestBlockUnread: 'le dernier bloc n’a pas pu être lu: {why}',
	SimTheBlockUnread: 'le bloc n’a pas pu être lu: {why}',
	SimParentBlockUnread: 'le bloc parent n’a pas pu être lu: {why}',
	SimNotRun: 'non exécutée',
	SimTooManyRounds:
		'elle avait encore besoin de données d’état après {n|one:{n} série|many:{n} de séries|other:{n} séries} de lectures: elle est donc incomplète; les appels sollicitent trop d’état pour être simulés ici',
	SimTooManyReads:
		'elle nécessite plus de {n} lectures d’état: elle est donc incomplète; c’est trop pour une simulation ici',
	RpcAnsweredNotJson: '{method} a renvoyé une réponse qui n’est pas du JSON',
	RpcAnsweredNull: '{method} a renvoyé null: le nœud ne dispose pas de cette donnée',
	FieldNotHexQuantity:
		'{what^} {what|mp:ne sont pas des quantités hexadécimales|other:n’est pas une quantité hexadécimale}',
	FieldTooLarge: '{what^} {what|f:est trop grande|mp:sont trop grands|other:est trop grand}',
	FieldNotNBytes:
		'{what^} {what|mp:ne font pas|other:ne fait pas} {n|one:{n} octet|many:{n} d’octets|other:{n} octets}',
	SimCodeNotHex: 'le code n’est pas en hexadécimal',
	SimStorageWordTooLong: 'un mot de stockage dépasse 32 octets',
	SimBlockHashOutOfRange: 'le bloc {block} est hors des 256 blocs que BLOCKHASH peut lire',
	SimAncestorNotChained: 'un bloc ancêtre ne se rattache pas au bloc de référence',
	TraceNotAddress: '{key} dans la trace n’est pas une adresse',
	TraceNotHex: '{v} dans la trace n’est pas en hexadécimal',
	TraceLongerThanWord: '{v} dans la trace dépasse la taille d’un mot',
	TraceNonceNotCount: 'un nonce de la trace n’est pas un nombre',
	TraceCodeNotHex: 'un code de la trace n’est pas en hexadécimal',
	TraceStorageNotString: 'une valeur de stockage de la trace n’est pas une chaîne',
	TraceTxIndex: 'la transaction {k}',
	TraceTxIndexHash: 'la transaction {k} ({hash})',
	TraceTxNotTraced: 'le nœud n’a pas pu tracer {tx}: {err}',
	TraceNotPrestateDiff: 'la trace obtenue pour {tx} n’est pas un diff de prestate',
	TraceInconsistentAccount:
		'la trace n’est pas cohérente: pour {tx}, l’état de départ du compte {key} diffère de celui qu’ont laissé les transactions précédentes',
	TraceInconsistentSlot:
		'la trace n’est pas cohérente: pour {tx}, la valeur de départ de l’emplacement {slot} du compte {key} diffère de celle qu’ont laissée les transactions précédentes',
	TraceNodeDidNotTrace: 'le nœud n’a pas tracé le bloc ({why})',
	TraceNotList: 'la trace du bloc n’est pas une liste',
	TraceIndexTooLarge: 'l’index est trop grand',
	TraceTooShort:
		'la trace du bloc compte {n|one:{n} transaction|many:{n} de transactions|other:{n} transactions}, et aucune à l’index {index}',
	TraceOtherTxAtIndex: 'la trace du bloc place {hash} à l’index {index}, et non cette transaction',
	PosTxOnOtherChain:
		'la transaction {hash} est sur la chaîne {chain}, et non sur la chaîne {asked}',
	PosTxUnread: 'la transaction {hash} n’a pas pu être lue sur la chaîne {chain}: {why}',
	PosTxBlockHashNot32: 'le hash du bloc de la transaction ne fait pas 32 octets',
	PosTxNotInBlockYet: 'la transaction {hash} n’est pas encore dans un bloc',
	PosTxBlockUnread: 'le bloc de la transaction n’a pas pu être lu: {why}',
	PosTxBlockNotRead: 'le bloc de la transaction n’est pas le bloc lu',
	PosTxBlockNumberMismatch: 'le numéro de bloc de la transaction n’est pas celui de son bloc',
	PositionJustBefore:
		'juste avant la transaction {tx}, {nth} transaction (index {index}) du bloc {block}: l’état après le bloc {parent}, auquel sont appliquées les transactions antérieures du bloc',
	PositionJustBeforeOnChain:
		'juste avant la transaction {tx}, {nth} transaction (index {index}) du bloc {block} sur la chaîne {chain}: l’état après le bloc {parent}, auquel sont appliquées les transactions antérieures du bloc',
	PositionBlockStart:
		'l’état après le bloc {parent}, et non juste avant la transaction {tx} ({nth} transaction, index {index}, du bloc {block}): sans {index|one:la transaction qui la précède|many:les {index} de transactions qui la précèdent|other:les {index} transactions qui la précèdent} dans ce bloc',
	PositionBlockStartOnChain:
		'l’état après le bloc {parent} sur la chaîne {chain}, et non juste avant la transaction {tx} ({nth} transaction, index {index}, du bloc {block}): sans {index|one:la transaction qui la précède|many:les {index} de transactions qui la précèdent|other:les {index} transactions qui la précèdent} dans ce bloc',
	StateReadAtPosition: `{heading}; l’état du bloc {block} (hash {hash}), ${TAKEN_AS_RETURNED}`,
	StateReadAtBlock: `bloc {block} (hash {hash}), ${TAKEN_AS_RETURNED}`,
	EarlierApplied:
		'les modifications apportées par {n|one:la transaction qui la précède|many:les {n} de transactions qui la précèdent|other:les {n} transactions qui la précèdent} (comptes: {accounts}, emplacements de stockage: {slots}), appliquées sur cet état: d’après la trace du bloc {block} fournie par le nœud lui-même (debug_traceBlockByHash, prestateTracer), l’état de départ de chaque transaction étant vérifié par rapport à ce qu’ont laissé les précédentes; ces transactions ne sont pas exécutées ici',
	RoundsPlain:
		'après {n|one:{n} série|many:{n} de séries|other:{n} séries} de lectures (éléments d’état lus: {reads})',
	RoundsListed:
		'après {n|one:{n} série|many:{n} de séries|other:{n} séries} de lectures (éléments d’état lus: {reads}, dont {listed} lus en premier parce qu’ils figuraient dans une liste d’accès établie pour les appels; ces appels n’ont été envoyés qu’à {by}, jamais à un RPC public)',
	RoundsHinted:
		'après {n|one:{n} série|many:{n} de séries|other:{n} séries} de lectures (éléments d’état lus: {reads}, dont {hinted} lus par anticipation parce que la demande les désigne)',
	RoundsListedHinted:
		'après {n|one:{n} série|many:{n} de séries|other:{n} séries} de lectures (éléments d’état lus: {reads}, dont {listed} lus en premier parce qu’ils figuraient dans une liste d’accès établie pour les appels, et {hinted} lus par anticipation parce que la demande les désigne; les appels de la liste d’accès n’ont été envoyés qu’à {by}, jamais à un RPC public)',
	YourRpcOrElumes: 'votre RPC ou celui d’Elume',
	RunInBlock: 'bloc {run}, sur l’état après le bloc {state} ({time}), {rounds}',
	RunInBlockHeader:
		'bloc {run}, avec son propre en-tête (heure, limite de gas, destinataire des frais), sur {state}, {rounds}',
	TimeSameSecond: 'son heure supposée identique, à la seconde près, à celle de ce bloc',
	TimeSecondsAfter:
		'son heure étant supposée postérieure de {n|one:{n} seconde|many:{n} de secondes|other:{n} secondes} à celle de ce bloc',
	StateEarlierApplied: 'l’état incluant les transactions antérieures du bloc',
	StateEarlierNotApplied:
		'l’état après le bloc {block}, sans appliquer les transactions antérieures du bloc',
	AnRpc: 'un RPC',
	ChainNotRead: '{reason^}. Plutôt qu’une réponse partielle, rien n’est affiché.',
	InconclusiveNoEffects:
		'{reason^}. Ni une réussite ni un échec ne peuvent être établis: aucun effet n’est donc affiché.',
	InconclusiveUserOpCallFails:
		'l’appel du compte échoue dans cette approximation, mais sa validation (validateUserOp) n’a pas été exécutée, et un compte peut dépendre d’un état que fixe sa validation: sur un échantillon d’opérations du réseau principal, de tels comptes ont échoué ici alors que leurs opérations réelles avaient réussi',
	InconclusiveFactoryCallFails:
		'l’appel de la factory échoue dans cette approximation (un vrai EntryPoint rejetterait l’opération, AA13), mais il s’est exécuté sans la limite de gas de vérification de l’opération et avant toute validation: cela ne montre donc pas que l’opération échoue',
	FactoryReturnedNoAddress:
		'la factory n’a renvoyé aucune adresse, là où l’EntryPoint attend l’expéditeur {sender} (AA13 ou AA14 sur la blockchain, si la factory s’y comporte de la même façon)',
	FactoryReturnedOther:
		'la factory a renvoyé {returned}, et non l’expéditeur {sender}: un EntryPoint réel rejetterait l’opération (AA14), si la factory s’y comporte de la même façon',
	FactoryCreatedNone:
		'la factory n’a créé aucun compte à l’adresse de l’expéditeur {sender} dans cette exécution: le compte existe peut-être déjà (un vrai EntryPoint rejette alors l’opération, AA10), ou la factory le déploie autrement',
	FactoryCreatedNoCode:
		'la factory a créé l’expéditeur {sender} sans code: un EntryPoint réel rejetterait l’opération (AA15)',
	NonceNotCurrent:
		'le nonce {n} de la demande n’est pas le nonce actuel de l’expéditeur (tel que le RPC l’indique): la transaction ne peut s’exécuter qu’après les autres transactions de l’expéditeur, ou jamais si le nonce {n} est déjà utilisé; la simulation ne porte donc pas sur l’état dans lequel elle s’exécutera',
	AtSenderCurrentNonce: '{address} (au nonce actuel de l’expéditeur)',
	CallDoesNotSucceed: 'L’appel {n} ne réussit pas (voir les constats).',
	RequestDoesNotSucceed: 'La demande ne réussit pas (voir les constats).',
	BatchAtomicRevertsWhole:
		'le lot est atomique: il échoue donc en entier, et aucun de ses appels ne prend effet',
	BatchTakenAsAtomic:
		'considéré comme atomique: rien n’est donc présenté comme prenant effet (la demande ne le précise pas)',
	BatchAtomicityNotStatedRun:
		'La demande n’indique pas si le lot doit être atomique. Exécutés de façon non atomique, les appels précédant celui qui échoue prendraient effet, et ceux qui le suivent pourraient encore être envoyés.',
	BatchNotAtomicCallsAfter:
		'Le lot n’est pas atomique: les appels qui précèdent l’appel {n} prennent effet (affichés), et l’envoi de ceux qui le suivent dépend du portefeuille; ils ne sont pas simulés.',
	SafeExecutionRevertsWhole:
		'l’exécution du Safe échoue en entier (safeTxGas et gasPrice valent 0, selon la règle de Safe 1.3.0 et 1.4.1: GS013; les Safe plus anciens peuvent différer): rien ne se passe, et le nonce reste inutilisé',
	SafeMarksFailed:
		'le Safe marque la transaction comme échouée (ExecutionFailure): les effets de l’appel sont annulés, mais le nonce est utilisé et un éventuel remboursement de gas est quand même versé',
	SimulationCannotPromise:
		'La blockchain peut changer avant l’inclusion de la demande (soldes, prix, autorisations, transactions passées entre-temps): le résultat peut donc différer, même si chaque chiffre ci-dessus est exact pour l’état sur lequel la simulation a été exécutée.',
	EventsAreTokensOwn:
		'Les événements de jetons sont ce que les contrats de jetons ont choisi d’émettre, et balanceOf, symbol() et decimals() relèvent aussi de leur propre code: un contrat peut émettre n’importe quel événement et renvoyer n’importe quelle valeur. Les variations de monnaie native proviennent de l’état simulé lui-même.',
	BalancesUnchanged:
		'inchangés pour {account}: dans cette simulation, ni son solde natif ni aucun solde de jeton lu (chaque jeton que nomme un événement de l’exécution) ne varie',
	EventsDifferByRounding:
		'{token}: les événements indiquent {reported} pour {holder}, alors que son balanceOf varie de {read} (écart de {diff}, en unités brutes: {units}): un arrondi typique d’un jeton qui comptabilise les soldes en parts.',
	EventsDisagreeWithBalance:
		'{token}: les événements indiquent {reported} pour {holder}, alors que son balanceOf varie de {read}. C’est le cas des jetons à frais de transfert et des jetons à rebasage, mais aussi d’un contrat dont les événements ne reflètent pas ses opérations réelles. Les variations affichées reposent sur balanceOf.',
	BalanceOfUnanswered:
		'Le balanceOf du jeton {token} pour {holder} ne renvoie pas un unique mot de 32 octets: ses événements ne peuvent donc pas être confrontés à son état; pour ce jeton, seuls les événements sont affichés.',
	KnownByAllowanceRead: 'allowance() lue après les appels',
	KnownByApprovalEventOnly: 'l’événement Approval seulement: allowance() n’a pas répondu',
	KnownByOperatorRead: 'isApprovedForAll() lue après les appels',
	KnownByOperatorEventOnly: 'l’événement ApprovalForAll seulement',
	KnownByPermit2Read: 'allowance() de Permit2 lue après les appels',
	KnownByPermit2EventOnly: 'l’événement de Permit2 seulement: son allowance() n’a pas répondu',
	MayTransferNft:
		'{approved} peut transférer le jeton #{id} du contrat {token} (d’après l’événement Approval).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'illimité (valeur maximale d’un uint256)',
	MoveUnlimitedUint160: 'illimité (valeur maximale d’un uint160)',
	MoveUnlimitedInEffect: '{amount}: illimité de fait (2^128 unités brutes ou plus)',
	MoveNftToken: 'jeton #{id}',
	MoveMultiOf: '{n} × jeton #{id}',
	MovePermit2Until:
		'{amount}{until|TimeNeverLargest:; expiration: {until}|other:, jusqu’au {until}}',
	MoveAllGranted: 'tous les jetons: autorisé',
	MoveAllRevoked: 'tous les jetons: révoqué',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'jetons du contrat {token}',
	MoveAssetNftOf: 'NFT du contrat {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{event} émis par {emitter}',
	RowControlEventBefore: '{event} émis par {emitter}, avant: {before}',
	RowControlEventAfter: '{event} émis par {emitter}, après: {after}',
	RowControlEventBeforeAfter: '{event} émis par {emitter}, avant: {before}, après: {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'l’état du bloc {block} ({hash}) tel que l’a renvoyé {rpc}',
	StateOfBlockAsReturned: 'l’état du bloc {block} ({hash}) tel que l’a renvoyé {rpc}',
	StateJustBeforeFirst:
		'l’état juste avant la transaction {tx}, la première du bloc {block}: {base}',
	StateJustBeforeApplied:
		'l’état juste avant la transaction {tx} dans le bloc {block}: {base}, avec les modifications apportées par {n|one:la transaction qui la précède|many:les {n} transactions qui la précèdent|other:les {n} transactions qui la précèdent}, d’après la trace du bloc fournie par le nœud',
	StateAtBlockStart:
		'l’état au début du bloc {block}, et non juste avant la transaction {tx}: {base}, sans {n|one:la transaction qui la précède|many:les {n} transactions qui la précèdent|other:les {n} transactions qui la précèdent}',
	SafeHashDiffers:
		'Le Safe calcule {computed} pour cette transaction; ce qui est signé est {signed}. Une signature sur ce hash n’autorise pas cette transaction sur ce Safe (son domaine, sa chaîne ou sa version diffèrent).',
	SafeNonceUsed:
		'Le nonce du Safe est {nonce}; le nonce {tx_nonce} de cette transaction est déjà utilisé: elle ne pourra donc jamais s’exécuter.',
	SafeTooFewOwners:
		'Le seuil du Safe ({threshold}) dépasse son nombre de propriétaires ({owners}).',
	OwnersThreshold: 'Seuil de {threshold} sur {owners} propriétaires: {list}',
	OwnersThresholdVersion:
		'Seuil de {threshold} sur {owners} propriétaires (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, le signataire, pris ici comme exécutant; c’est un propriétaire: son approbation est donc acquise du seul fait qu’il envoie la transaction',
	ExecutorNotOwner:
		'{executor}, le signataire, pris ici comme exécutant; il ne fait pas partie des propriétaires de ce Safe',
	SignerNotAnOwner:
		'{executor} ne fait pas partie des propriétaires du Safe: une signature de sa part n’est donc pas prise en compte dans le seuil. La simulation ci-dessous suppose à la place l’approbation d’un nombre suffisant de propriétaires ({n}).',
	NoOtherApprovalNeeded:
		'aucune autre approbation n’est nécessaire: le seuil est de 1 et le signataire est un propriétaire',
	ApprovalsAssumed:
		'La simulation suppose que cette transaction précise (son hash, c’est-à-dire l’empreinte signée) est approuvée par {owners}: l’approbation est inscrite dans approvedHashes du Safe, sans autre modification du Safe (si le Safe efface une approbation en l’utilisant, il le fait aussi ici; ces écritures ne sont pas présentées comme des modifications). Sans approbations suffisantes, le Safe ne l’exécute pas du tout. Le choix des propriétaires approbateurs ne change rien à ce qu’elle fait, sauf si un guard vérifie leur identité.',
	SafeNonceNext:
		'{nonce}, le prochain nonce attendu par le Safe: elle peut être exécutée dès maintenant',
	EarlierSafeTxsAssumed:
		'Le nonce du Safe est {nonce}; celui de cette transaction le dépasse de {n}: {n|one:la transaction en attente avant elle doit|many:les {n} de transactions en attente avant elle doivent|other:les {n} transactions en attente avant elle doivent} donc s’exécuter d’abord. La simulation fixe le nonce du Safe à celui de la transaction et ne suppose rien d’autre: ce que modifient ces transactions n’est pas simulé.',
	GuardNoneByVersion: 'aucun: cette version de Safe n’a pas de guard',
	GuardRuns:
		'{guard}: ses vérifications avant et après l’appel sont exécutées dans cette simulation',
	GuardNoneSet: 'aucun défini',
	GuardNotRead:
		'non lu (getStorageAt n’a pas répondu); un éventuel guard s’exécute quand même dans cette simulation',
	SafeExecutesCallFails:
		'Le Safe marque la transaction comme échouée (ExecutionFailure): les effets de l’appel sont annulés, mais le nonce est utilisé et un éventuel remboursement de gas est quand même versé (indiqué ci-dessous).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (il ne s’agit pas d’une erreur propre au Safe: le refus vient peut-être de son guard ou de l’appel lui-même)',
	SafeWouldNotExecute:
		'execTransaction échoue (revert) avec {why}. Rien ne se passe, et le nonce reste inutilisé; aucun effet n’est affiché.',
	SafeExecutionFailsHere:
		'execTransaction échoue (revert) avec {why}, dans les conditions de cette simulation: exécuté par le signataire, sans ETH joint à l’appel (execTransaction est payable, et l’ETH joint par un exécutant revient au Safe pour l’appel), sur cet état. Un autre exécutant, de l’ETH joint à l’appel, davantage de gas ou un état ultérieur pourraient le faire réussir; aucun effet n’est présenté comme réel.',
	SafeRefusedNothingSimulated: '{why} Rien n’a été simulé, et aucun effet n’est affiché.',
	NothingSimulated: ' Rien n’a été simulé, et aucun effet n’est affiché.',
	RevocationAssumed:
		'La demande ne contient aucune autorisation signée: la simulation suppose donc que l’expéditeur la signe, pour cette chaîne, avec le prochain nonce du compte. Une autorisation désignant l’adresse zéro supprime la délégation du compte, qui n’exécute dès lors plus aucun code. Un nonce ou une chaîne erronés laissent sa délégation telle quelle.',
	SafeRefundAtZeroGasPrice:
		'Cette transaction fixe un prix du gas: le Safe verse donc un remboursement de gas, et le code correspondant s’exécute ici. Mais GASPRICE vaut 0 dans cette simulation: un remboursement en ETH (calculé sur le plus bas des deux prix, celui signé et celui de la transaction) est nul ici, donc sous-estimé; un remboursement dans un jeton de gas est versé comme sur la blockchain.',
	DelegatecallEmulated:
		'Le code de la cible est exécuté comme s’il était le Safe (son adresse, son stockage et son solde) en appelant le Safe avec ce code à la place du sien, pour ce seul appel. Différences avec l’exécution réelle: l’appelant que voit le code est le signataire, pris ici comme exécutant; le propre code du Safe, lu depuis l’appel (EXTCODESIZE, EXTCODECOPY de sa propre adresse), est ici celui de la cible et, sur la blockchain, celui du proxy Safe; et les vérifications, le guard et le remboursement du Safe autour de l’appel ne sont pas exécutés.',
	SafeRefundNotSimulated:
		'Cette transaction fixe un prix du gas: lors de son exécution, le Safe verse donc aussi un remboursement de gas (son minimum et son destinataire figurent dans la section signature ci-dessus); ce paiement ne fait pas partie des modifications affichées ici.',
	AccountDeploymentApproximated: `La factory est appelée avec ses données par {caller}, considéré comme le SenderCreator de l’EntryPoint ${LIBRARY_GAS_LIMIT}`,
	AccountDeploymentApproximatedUnnamed: `La factory est appelée avec ses données par un contrat, considéré comme le SenderCreator de l’EntryPoint ${LIBRARY_GAS_LIMIT}`,
	ExecuteUserOpCalled:
		'Le callData commence par executeUserOp: le compte est donc appelé avec l’opération entière et son hash, calculé ici comme le fait l’EntryPoint; son champ signature est celui de la demande (vide pour une opération encore à signer).',
	ValidationNotRun:
		'validateUserOp du compte (signature, nonce) et son préfinancement envers l’EntryPoint ne sont pas exécutés, pas plus qu’un éventuel paymaster: le préfinancement est une variation de solde non affichée, et une opération dont la validation échoue ne s’exécute jamais.',
	BalancesTruncated:
		'Les soldes de plus de {n} détenteurs de jetons ont varié, alors qu’une simulation se limite à {n} lectures de balanceOf; pour les autres, seuls leurs événements sont indiqués.',
	AddressPublishedOf: '{address} (l’adresse publiée du contrat {name})',
	OwnersAdded: 'ajoute {owners}',
	OwnersRemoved: 'retire {owners}',
	OwnersCountChanges: 'de {from} à {to} propriétaires',
	ThresholdChanges: 'de {from} à {to} (approbations de propriétaires requises)',
	ModulesEnabled:
		'active {modules}: un module peut exécuter n’importe quelle transaction depuis le Safe sans l’approbation des propriétaires',
	ModulesDisabled: 'désactive {modules}',
	ModulesDuringRun:
		'active {modules} puis {n|one:le désactive|many:les désactive|other:les désactive} avant la fin (événements EnabledModule et DisabledModule du Safe): pendant l’exécution de cette transaction, {n|one:il peut|many:ils peuvent|other:ils peuvent} agir pour le Safe sans l’approbation des propriétaires; ce n’est plus le cas ensuite',
	GuardChanges:
		'passe de {from} à {to}: un guard vérifie chaque transaction qu’exécutent les propriétaires, avant et après son exécution, et peut la refuser',
	FallbackHandlerChanges:
		'passe de {from} à {to}: le contrat qui répond aux appels de fonctions que le Safe ne prend pas lui-même en charge (dont les vérifications de signature EIP-1271)',
	SingletonAtPublished: '{address} ({name}, à son adresse publiée)',
	SafeImplementationToSingleton:
		'passe de {from} à {to}: d’après son hash, son code est celui du singleton {name}. Dès lors, le Safe exécute cette version du code publié par Safe; ses propriétaires, son seuil et ses modules restent tels que l’indique son stockage.',
	SafeImplementationChanges:
		'L’emplacement 0, où un proxy Safe conserve son implémentation, passe de {from} à {to}: dès lors, le Safe exécute le code de cette adresse, qui détermine qui contrôle le Safe et ce qu’il détient. {what}',
	NewCodeNotSingleton:
		'Son code est celui du contrat {name}, qui n’est pas un singleton Safe: le Safe ne fonctionnerait plus comme un Safe.',
	NewCodeNone:
		'Cette adresse n’a pas de code: le Safe n’exécuterait dès lors plus rien, et les appels qui lui sont adressés n’auraient aucun effet.',
	NewCodeUnknown:
		'Son code ({bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}) ne correspond à aucun des singletons publiés par Safe (safe-deployments, par hash de code).',
	NewCodeUnread: 'Son code n’a pas pu être lu ({why}).',
	NewCodeNotRead: 'Son code n’a pas été lu.',
	SafeStateUnread:
		'L’état du Safe n’a pas pu être lu ({reason}); son execTransaction n’a donc pas été exécuté. L’appel est émulé à la place (voir ci-dessous), sans les vérifications du Safe.',
	NotRunAsSafe:
		'Le compte {account} n’est pas traité comme un Safe: il {check|SafeCheckOwners:ne renvoie pas ses propriétaires comme le fait un Safe (getOwners)|SafeCheckThreshold:ne renvoie pas de seuil comme le fait un Safe (getThreshold)|SafeCheckNonce:ne renvoie pas de nonce comme le fait un Safe (nonce)|SafeCheckHash:ne calcule pas de hash de transaction comme le fait un Safe (getTransactionHash)}. L’appel est émulé à la place (voir ci-dessous).',
	AccountNotASafe:
		'Le compte {account} {check|SafeCheckOwners:ne renvoie pas ses propriétaires comme le fait un Safe (getOwners)|SafeCheckThreshold:ne renvoie pas de seuil comme le fait un Safe (getThreshold)|SafeCheckNonce:ne renvoie pas de nonce comme le fait un Safe (nonce)|SafeCheckHash:ne calcule pas de hash de transaction comme le fait un Safe (getTransactionHash)}. Une transaction Safe signée pour ce compte ne s’exécute que s’il est un Safe, ou fonctionne comme tel: les effets ci-dessous sont ceux de l’appel émulé comme si un Safe l’effectuait, et ne sont pas présentés comme réels.',
	SimulationIncomplete: '{reason^}. Plutôt qu’un résultat partiel, rien n’est affiché.',
	EarlierNotApplied:
		'non appliqué: {n|one:la transaction qui la précède|many:les {n} de transactions qui la précèdent|other:les {n} transactions qui la précèdent} dans le bloc {block} {n|one:manque|many:manquent|other:manquent} dans cet état ({reason}); cette exécution ne voit pas {n|one:ce qu’elle a pu modifier|many:ce qu’elles ont pu modifier|other:ce qu’elles ont pu modifier}',
	HandleOpsRunIncomplete: 'l’exécution ne s’est pas terminée ({why})',
	HandleOpsNoUserOperationEvent: 'handleOps n’a émis aucun UserOperationEvent pour l’opération',
	EntryPointRefuses: 'l’EntryPoint la refuse: {reason}',
	EntryPointRefusesWithRevert: 'l’EntryPoint la refuse: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'l’EntryPoint la refuse: {reason} (BundlerNotAllowed: le paymaster n’accepte d’opérations que des bundlers qu’il autorise, et le bundler de substitution utilisé ici n’en fait pas partie)',
	HandleOpsReverts: 'handleOps échoue (revert) ({reason})',
	HandleOpsDidNotComplete: 'handleOps ne s’est pas terminé ({outcome})',
	HandleOpsDidNotRun: 'handleOps ne s’est pas exécuté',
	RevertDecodedChannel:
		'échoue (revert): erreur personnalisée {signature} ({selector}, telle que la définit l’ABI du contrat {contract} fournie par une plateforme de sources)',
	RevertDecodedChannelArgs:
		'échoue (revert): erreur personnalisée {signature} ({selector}, telle que la définit l’ABI du contrat {contract} fournie par une plateforme de sources): {args}',
	RevertDecodedReproduced:
		'échoue (revert): erreur personnalisée {signature} ({selector}, telle que la définit l’ABI des sources reproduites du contrat {contract})',
	RevertDecodedReproducedArgs:
		'échoue (revert): erreur personnalisée {signature} ({selector}, telle que la définit l’ABI des sources reproduites du contrat {contract}): {args}',
	DecodedCustomError:
		'{signature}: une erreur personnalisée du contrat {contract}, telle que la définit son ABI',
	DecodedCustomErrorArgs:
		'{signature} ({args}): une erreur personnalisée du contrat {contract}, telle que la définit son ABI',
	RevertedIn: '{address}, à la profondeur d’appel {depth} (1: le contrat appelé lui-même)',
	RevertedInRunning:
		'{address}, qui exécute le code de l’adresse {code}, à la profondeur d’appel {depth} (1: le contrat appelé lui-même)',
	RevertNoReason: 'aucun motif indiqué',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom:
		'erreur personnalisée {error} ({selector}, définie par {whose}), {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets}',
	RevertCustom:
		'erreur personnalisée {selector} ({bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets})',
	RevertNotAnError:
		'{bytes|one:{bytes} octet qui ne forme pas|many:{bytes} d’octets qui ne forment pas|other:{bytes} octets qui ne forment pas} une erreur',
	CreatedNoCode: 'créé, sans code',
	CreatedWithCode:
		'créé: {bytes|one:{bytes} octet|many:{bytes} d’octets|other:{bytes} octets} de code',
	CreatedThenDestroyed:
		'détruit: créé, puis supprimé par son propre SELFDESTRUCT dans la même transaction',
	CreatedThenUndone: 'annulé: créé, puis effacé par l’échec d’un appel englobant',
	NotCreatedReverts: 'non créé: le code d’initialisation échoue (revert)',
	NotCreatedHalts: 'non créé: le code d’initialisation s’arrête ({reason})',
	NotCreatedCollision: 'non créé: l’adresse a déjà du code ou un nonce (une collision)',
	NotCreatedNeverRuns: 'non créé: il ne s’exécute jamais ({reason})',
	NotEveryCreationListed: 'Les appels tentent {n} créations; les {max} premières sont listées.',
	AccountCreatedWithImplementation:
		'le compte est créé dans cette exécution, avec son emplacement d’implémentation EIP-1967 fixé à {implementation} (il s’agit de sa première initialisation, non d’un changement de contrôle)',
	AccountImplementationChanges:
		'Son emplacement d’implémentation EIP-1967 passe de {from} à {to}: dès lors, le compte exécute le code de cette adresse, qui détermine qui contrôle le compte et ce qu’il détient.',
	ModuleBecomesValidator: `{module} devient un validateur ${ERC7579_AT}: il peut autoriser des opérations pour le compte, comme le fait la clé de son propriétaire.`,
	ModuleBecomesExecutor:
		'{module} devient un exécuteur (ERC-7579): il peut faire exécuter n’importe quel appel par le compte, sans l’accord du propriétaire.',
	ModuleInstalledFallback:
		'{module}, un fallback handler (ERC-7579): il répond aux appels de fonctions que le compte ne prend pas lui-même en charge',
	ModuleInstalledHook: `{module}, un hook ${ERC7579_AT}: il s’exécute avant et après les appels du compte, et peut les refuser`,
	ModuleInstalledOther: `{module}, un module ${ERC7579_AT}: ce qu’il peut faire dépend de son type, qui ne fait pas partie de ceux que définit ERC-7579`,
	ModuleRemovedValidator: `{module}, un validateur ${ERC7579_AT}`,
	ModuleRemovedExecutor: `{module}, un exécuteur ${ERC7579_AT}`,
	ModuleRemovedFallback: `{module}, un fallback handler ${ERC7579_AT}`,
	ModuleRemovedHook: `{module}, un hook ${ERC7579_AT}`,
	ModuleRemovedOther: `{module}, un module ${ERC7579_AT}`,
	AccountOwnerChanges:
		'Le compte indique que son propriétaire passe de {from} à {to} (OwnershipTransferred): le nouveau propriétaire le contrôle.',
	AuthorizationAppliedCleared:
		'appliquée: la délégation du compte {who} est supprimée (son nonce et son code le permettaient au bloc)',
	AuthorizationApplied:
		'appliquée: {who} exécute dès lors le code de l’adresse {to} (son nonce et son code le permettaient au bloc)',
	AuthorizationNonceSender:
		'son nonce est {nonce}, et {who} (l’expéditeur) a le nonce {n} au bloc, porté à {next} par sa propre transaction avant l’application des autorisations: seul le nonce {next} est donc accepté',
	AuthorizationNonceOther: 'son nonce est {nonce}, et {who} a le nonce {n} au bloc',
	AuthorizationNonceUnread:
		'son nonce ({nonce}) n’est pas celui du compte {who} au bloc, ou {who} détient un code autre qu’une délégation (l’exécution ne montre aucune délégation appliquée; le nonce de ce compte n’est pas affiché ici)',
	AuthorizationSkipped:
		'L’autorisation vers l’adresse {to}, signée par {who}, est ignorée par le protocole dans cette exécution: {why}. Elle ne délègue donc pas le compte, et la simulation en tient compte.',
	MaySpend:
		'{spender} peut alors dépenser {unlimited|true:{largest|true:un montant illimité (valeur maximale d’un uint{bits})|false:un montant illimité de fait (jusqu’à {amount}: 2^128 unités brutes ou plus)}|false:jusqu’à {amount}} {whose|AccountYours:de vos jetons {token}|AccountTheSenders:des jetons {token} de l’expéditeur|other:des jetons {token} du Safe} à tout moment, {whose|AccountYours:tant que vous n’avez pas révoqué|AccountTheSenders:tant que l’expéditeur n’a pas révoqué|other:tant que le Safe n’a pas révoqué} cette autorisation ({known}).',
	BecomesOperator:
		'{operator} devient opérateur de tous les jetons du contrat {token} {whose|AccountYours:que vous détenez|AccountTheSenders:que détient l’expéditeur|other:que détient le Safe}, présents et futurs ({known}).',
	MayMoveThroughPermit2:
		'{spender} peut alors transférer {unlimited|true:{largest|true:un montant illimité (valeur maximale d’un uint{bits})|false:un montant illimité de fait (jusqu’à {amount}: 2^128 unités brutes ou plus)}|false:jusqu’à {amount}} {whose|AccountYours:de vos jetons {token}|AccountTheSenders:des jetons {token} de l’expéditeur|other:des jetons {token} du Safe} via Permit2, {until|TimeNeverLargest:(expiration: {until}), |other:jusqu’au {until}, et }{whose|AccountYours:tant que vous n’avez pas révoqué|AccountTheSenders:tant que l’expéditeur n’a pas révoqué|other:tant que le Safe n’a pas révoqué} cette autorisation ({known}). Permit2 ne transfère un jeton que si {whose|AccountYours:votre compte a|AccountTheSenders:le compte de l’expéditeur a|other:le Safe a} autorisé Permit2 à dépenser ce jeton.',
	StorageSafeSingleton:
		'l’implémentation du proxy Safe (masterCopy), sa première variable de stockage dans la source publiée',
	StorageSafeNonce: 'le nonce du Safe (Safe 1.1.1 à 1.4.1 le conservent dans l’emplacement 5)'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * Les phrases détaillées des étapes en français (gabarits que `details.ts` lie). Une valeur ne
 * reçoit ni article ni élision du gabarit : un nom français la précède (« l’adresse {delegate} »,
 * « le jeton {token} », « le site {host} »), ou elle suit « à », « par », « sur », « vers ».
 */
import type { DetailsText } from './details.ts';

const UNTIL_CODE = '(tant que du code n’y est pas déployé)';
const AUTH_ANY_CHAIN = 'l’autorisation est valable sur toutes les chaînes';

export const DETAILS_FR = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Code',
		Nonce: 'Nonce',
		Balance: 'Solde natif',
		Name: 'Nom',
		Creation: 'Création',
		Age: 'Ancienneté',
		Deployer: 'Déployeur',
		Transactions: 'Transactions',
		FirstTransaction: 'Première transaction',
		Tokens: 'Jetons détenus',
		ExplorerMark: 'Étiquette de l’explorateur',
		GoPlus: 'GoPlus'
	},
	rawUnits:
		'{n|one:{n} unité brute|many:{n} d’unités brutes|other:{n} unités brutes} du jeton {token}',
	channelToday: ' (selon la plateforme, à ce jour)',
	profile: {
		delegated: 'exécute le code de l’adresse {delegate} (délégation EIP-7702)',
		contract: 'un contrat ({bytes} {bytes|one:octet|many:d’octets|other:octets} de code)',
		account: 'pas de code à ce bloc (c’est un compte)',
		nonceContract: '{n} (pour un contrat: le nombre de contrats qu’il a créés, plus un)',
		nonceAccount:
			'{n} {n|one:transaction envoyée|many:de transactions envoyées|other:transactions envoyées}',
		creationTx: 'dans la transaction {hash}',
		creationBlock: 'bloc {block}',
		creationCalled: 'une transaction vers {address}',
		age: 'créé {days} {days|one:jour|many:de jours|other:jours} ({blocks} {blocks|one:bloc|many:de blocs|other:blocs}) avant le bloc {block}',
		deployer: '{address} a envoyé la transaction de création',
		transactionsAtLeast: '{n} ou plus (première page de Blockscout)',
		noFirstTransaction: 'aucune listée',
		firstTransaction:
			'{hash}{inBlock|true: dans le bloc {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'aucun jeton ERC-20',
		moreTokens: ', et d’autres',
		goplusSource: ' (sa source de données, data_source: {sources})',
		goplusNoFlag:
			'la réponse de GoPlus ne renseigne aucun de ses champs de signalement pour cette adresse; GoPlus ne signale que les adresses dont il a une trace',
		goplusFlag: '{field}: {answer}',
		goplus: 'réponse de GoPlus: {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name}: pas d’information ({why})',
		deployerOf: 'le déployeur {address}: '
	},
	refusal: {
		UsageLimit: 'limite d’utilisation atteinte',
		MethodNotOffered: 'ne propose pas cette méthode',
		StatePruned: 'état élagué (pruned)',
		AnswerTooLarge: 'réponse trop volumineuse',
		Timeout: 'délai dépassé',
		Other: 'refusé'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} a répondu{coded|true: avec le code d’erreur {code}|false:}, texte d’origine: « {message} »',
	SignInUriHost:
		'Le message indique {domain} comme site, et son URI {uri} se trouve sur {host}: la session qu’il ouvre est celle du site {host}, pas celle du site {domain}.',
	SignInResourceHosts:
		'Outre son domaine {domain}, le message donne accès à des ressources sur {hosts}.',
	SignInNoExpiry:
		'Le message n’indique aucune date d’expiration (Expiration Time): la session qu’il ouvre n’a donc aucune date de fin.',
	SignInLongExpiryFromBlock:
		'Le message n’indique aucune date d’émission (Issued At) et expire le {expires}, soit un an ou plus après le bloc lu, {block}{dated|true: ({time})|false:}: la session qu’il ouvre peut rester valable aussi longtemps.',
	SignInLongExpiry:
		'Le message porte la date d’émission {issued} et expire le {expires}: la session qu’il ouvre peut rester valable un an ou plus.',
	TypedDataOtherChain:
		'En plus du message structuré, la demande indique la chaîne {request}; le domaine du message, lui, désigne la chaîne {domain}. La signature est vérifiée sur la chaîne {domain}, quelle que soit la chaîne du portefeuille.',
	PastDeadline:
		'{forToken|true:Pour le jeton {token}, la|false:La} date {deadline} est antérieure à celle du bloc {block} ({blockTime}).',
	DelegatecallTargets:
		'Le lot fait un DELEGATECALL vers {targets}: ce code s’exécute comme s’il était le Safe lui-même, avec la maîtrise de son stockage et de ses actifs.',
	InitCode:
		'Le code d’initialisation du contrat créé: {bytes} {bytes|one:octet|many:d’octets|other:octets}.',
	NoDatabaseNameFits:
		'La base de signatures contient {n} {n|one:nom|many:de noms|other:noms} pour le sélecteur {selector}, mais aucun dont les arguments correspondent à la longueur des données d’appel: la fonction n’est pas identifiée.',
	ZoneWithoutCode: 'La zone de l’ordre, {zone}, n’a pas de code au bloc {block}.',
	ZoneSeaport11: `{head} Selon le code publié de Seaport 1.1, la zone d’un ordre restreint doit donner son accord à tout exécutant autre que l’auteur de l’ordre et la zone elle-même; un compte sans code ne donne aucun accord: seul l’auteur de l’ordre, ou celui qui détient la clé de la zone, peut donc l’exécuter ${UNTIL_CODE}.`,
	ZoneSeaport: `{head} Selon le code publié de Seaport {version}, la zone d’un ordre restreint doit donner son accord à toute exécution qu’elle n’envoie pas elle-même, y compris celles de l’auteur de l’ordre; un compte sans code ne donne aucun accord: seul celui qui détient la clé de la zone, en envoyant lui-même la transaction depuis la zone, peut donc l’exécuter ${UNTIL_CODE}.`,
	AllowanceAtBlock:
		'Au bloc {block}, l’autorisation accordée à {spender} sur le jeton {token} s’élève à {amount} unités brutes{expires|true: (expiration: {time})|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'La plateforme a répondu aujourd’hui; Elume a lu le bloc demandé.',
		BothNow: 'Les deux sont des lectures de l’état actuel.',
		Unknown: ''
	},
	proxyNone: 'aucune',
	ProxyReadingsDisagree:
		'Selon {channel}, il s’agit d’un proxy de type {kind}, avec l’implémentation {implementations}; lecture d’Elume{atBlock|true: (bloc {block})|false:}: {own}. {when}',
	earlierWhat:
		' ({accounts} {accounts|one:compte|many:de comptes|other:comptes}, {slots} {slots|one:emplacement de stockage|many:d’emplacements de stockage|other:emplacements de stockage})',
	EarlierApplied:
		'{n|one:La transaction qui la précède dans le bloc {block} est appliquée|many:Les {n} transactions qui la précèdent dans le bloc {block} sont appliquées|other:Les {n} transactions qui la précèdent dans le bloc {block} sont appliquées}{what}.',
	EarlierNotApplied:
		'{n|one:La transaction qui la précède dans le bloc {block} n’est pas appliquée.|many:Les {n} transactions qui la précèdent dans le bloc {block} ne sont pas appliquées.|other:Les {n} transactions qui la précèdent dans le bloc {block} ne sont pas appliquées.}{why|refused: {refused}|node: Texte d’origine des nœuds: « {node} »|other:}',
	AuthorizationAllChains:
		'Le chainId de cette autorisation vaut 0: elle est valable sur toutes les chaînes, et sur chacune d’elles elle délègue le compte au code de l’adresse {delegate}.',
	nonceAt: ' (bloc {block})',
	nonceOnChain: ` Cela vaut pour la chaîne {chain}; ${AUTH_ANY_CHAIN}, et sur une autre chaîne la situation peut être différente.`,
	nonceStanding: {
		AlreadyUsed:
			'Son nonce est {signed}; le nonce du compte{atBlock|true:{at}|false:} est {current}: déjà utilisée, elle ne prendra pas effet.',
		UsableNow:
			'Son nonce est {signed}, égal à celui du compte{atBlock|true:{at}|false:}: elle peut prendre effet dès maintenant si quelqu’un d’autre l’envoie.',
		UsableInOwnTransaction:
			'Son nonce est {signed}, un de plus que le nonce du compte{at}, {current}: elle peut prendre effet dans une transaction que le compte envoie lui-même.',
		LaterNonce:
			'Son nonce est {signed}, supérieur au nonce du compte{at}, {current}: elle ne peut prendre effet qu’une fois les nonces précédents utilisés.',
		NotDetermined:
			'Son nonce est {signed}; le nonce du compte n’est pas déterminé (son signataire n’est pas connu, ou son nonce n’a pas été lu): on ne sait donc pas si elle peut prendre effet.'
	},
	DelegationAssumed:
		'La demande est analysée en supposant que le compte exécute le code de l’adresse {delegate} (hypothèse, non lue sur la blockchain).',
	OtherEvents:
		'{n|one:{n} événement n’est pas un événement de jeton standard; son contenu n’est pas affiché.|many:{n} d’événements ne sont pas des événements de jeton standard; leur contenu n’est pas affiché.|other:{n} événements ne sont pas des événements de jeton standard; leur contenu n’est pas affiché.}',
	RegistryUnread:
		'Le registre ERC-7730 n’a pas pu être lu ({reason}): aucun élément n’est donc présenté ici selon un descripteur.',
	envOwnHeader: 'l’heure, le coinbase et l’aléa du bloc sont ceux de son propre en-tête',
	envShifted:
		'l’heure du bloc (+{seconds} s), le coinbase et l’aléa sont repris du bloc auquel l’état a été lu',
	envEthereums: ' (celles d’Ethereum; celles propres à la chaîne {chain} peuvent différer)',
	RunEnvironment:
		'Le gas n’est pas facturé (GASPRICE et BASEFEE valent 0), alors qu’en réalité la demande en paie; le nonce du compte de l’expéditeur n’est pas vérifié; {header}. Règles: {rules}{other}.',
	ordersNamed:
		'; pas plus que pour {n|one:l’adresse|many:les {n} adresses|other:les {n} adresses} que désigne le code de son délégué',
	OrdersRefused:
		'Refusé: lorsqu’une adresse autre que le compte lui demande, par {tried}, d’envoyer 1 wei, le compte ne le fait pas{named} (vérifié par essai; d’autres fonctions et d’autres appelants n’ont pas été essayés).',
	Precompile:
		'L’adresse {address} est un précompilé ({name}): du code intégré s’y exécute, rien ne peut y être déployé, et la valeur qui lui est envoyée ne peut pas être récupérée.',
	NoCodeAt: '{role^} {address} n’a pas de code au bloc {block}.',
	signerIsSender: ', l’expéditeur',
	signerNotSender: ', et non l’expéditeur: elle délègue ce compte-là, pas celui de l’expéditeur',
	signerForm: {
		YParity: '',
		LegacyV: ' (fournie avec l’ancien v = {v}, lu comme la parité v − 27)',
		HighS:
			' (son s est dans la moitié supérieure: refusée telle qu’écrite, valide une fois s ramené à sa forme basse)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'L’autorisation {index} est signée avec un s élevé. Le protocole la refuse telle qu’écrite (EIP-2), mais quiconque la détient peut ramener s à sa forme basse, et c’est alors une autorisation valide de l’adresse {signer}: la délégation peut quand même avoir lieu.{given|true: Dans cette transaction, elle est fournie telle qu’écrite: elle y est donc ignorée.|false:}',
	SafeSignsMessage:
		'Une fois exécutée, cette transaction amène le Safe {safe} à marquer comme signé un message de {bytes} octets (hash SafeMessage {hash}): dès lors, sa vérification ERC-1271 accepte ce message comme la signature du Safe, sans qu’aucun propriétaire ne signe à nouveau.{mayBeHash|true: Le message fait 32 octets: ce peut être le hash de n’importe quoi, et on ne peut donc pas y lire ce que le Safe accepte.|false:}',
	TrailingBytes:
		'{bytes|one:{bytes} octet des données d’appel suit|many:{bytes} d’octets des données d’appel suivent|other:{bytes} octets des données d’appel suivent} tous les arguments affichés: le code à cette adresse peut les lire, et rien ici ne montre ce qu’ils contiennent.',
	DutchAuctionAt:
		'{now} à l’heure du bloc {block}{dated|true: ({time})|false:}; évolution: {startAmount} ({start}) → {endAmount} ({end}){zero|true:, montant nul à la fin|false:}.',
	DutchAuction:
		'L’élément de contrepartie {item} baisse entre {start} et {end}: {startAmount} → {endAmount}{zero|true:; exécuté vers la fin, il ne rapporte (presque) rien|false:}.',
	proceedsNone:
		'{@who|signer:rien ne vous en est versé|observer:rien n’en est versé à l’expéditeur}',
	proceedsSome:
		'{@who|signer:vous recevez au moins {amount}|observer:l’expéditeur reçoit au moins {amount}}',
	proceedsEach:
		'au moins {other} va à {recipient}, soit {share} de ce que l’ordre verse dans ce jeton ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1 % ou moins, {@who|signer:le reste vous étant versé|observer:le reste étant versé à l’expéditeur}; ce sont donc des frais, pas une part du produit.',
	SignerDelegated:
		'{account} exécute le code de l’adresse {delegate}{atBlock|true: au bloc {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' sur la chaîne {chain}',
	ReadAtFirst:
		'Bloc {block}{h}{chain}, parent du bloc de la transaction {tx}: l’état dont part la simulation (la transaction est la première de son bloc).',
	ReadAtApplied:
		'Juste avant la transaction {tx} (index {position} du bloc {next}){chain}: l’état après le bloc {block}, avec les transactions antérieures du bloc appliquées.',
	ReadAtNotApplied:
		'L’état après le bloc {block}{h}{chain}, et non juste avant la transaction {tx} (index {position} du bloc {next}): {indexed|true:les {index} transactions qui la précèdent|false:les transactions qui la précèdent} dans ce bloc ne sont pas appliquées.',
	ReadAt: 'bloc {block}{h}{chain}{latest|true:, le dernier au début de l’analyse|false:}',
	channel: {
		SaysVerified: 'indique: vérifié{said|true: ({text})|false:}',
		NotVerified: 'non vérifié',
		NoAnswer: 'pas de réponse exploitable{said|true: ({text})|false:}',
		NotForThisChain: 'ne couvre pas cette chaîne',
		NotAsked: 'non consulté'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} sur {channel}, {language}, compilateur {compiler}{today}',
	calledWhose: { implementation: 'de l’implémentation', contract: 'du contrat' },
	channelUnnamed: 'la plateforme',
	CalledReproduced: '{signature} (haché ici à partir de l’ABI reproduite {whose})',
	CalledFunction:
		'{signature}, d’après l’ABI {whose}. La signature a bien pour hash {selector}, mais l’ABI dont elle provient est une déclaration de la plateforme {channel}, non reproduite ici.',
	DecodedReproduced:
		'décodé ici avec l’ABI des sources qui reproduisent le code présent sur la blockchain (noms tirés de ces sources)',
	Decoded:
		'Décodé ici avec l’ABI que fournit {channel}, qui n’a pas été reproduite ici: les types et les noms des paramètres reposent sur sa seule déclaration.',
	fixed: {
		'No verified sources':
			'Aucune des plateformes qui ont répondu n’a de sources pour ce code: ce qu’il fait ne peut donc pas être lu.',
		'What a simulation cannot promise':
			'La blockchain peut changer avant l’inclusion de la demande (soldes, prix, autorisations, autres transactions incluses avant elle): le résultat peut donc différer, même si chaque chiffre ci-dessus est exact pour l’état sur lequel la simulation a été exécutée.',
		"Events are the tokens' own account":
			'Les événements de jetons sont ce que les contrats de jetons ont choisi d’émettre, et balanceOf, symbol() et decimals() relèvent aussi de leur propre code: un contrat peut émettre ou répondre n’importe quoi. Les variations de monnaie native proviennent de l’état simulé lui-même.',
		'Upgradeable proxy':
			'Le code qui s’exécute est enregistré dans le proxy: celui qui le contrôle peut donc le remplacer par un autre code à tout moment. Ce qui suit le décrit tel qu’il est maintenant.',
		'Delegates the account (EIP-7702)':
			'La transaction contient des autorisations EIP-7702: chacune de celles que le protocole applique remplace le code du compte de son signataire par le contrat indiqué, qui contrôle alors tout ce que détient ce compte. Pour chacune, il est indiqué si elle s’applique.',
		'What the signed authorization does':
			'Une fois signé, ce tuple est une permission que quiconque la détient peut inclure dans une transaction EIP-7702 (type 4), envoyée par n’importe quel compte: le protocole remplace alors le code du compte du signataire par celui du délégué, et ce code contrôle tout ce que détient le compte, jusqu’à ce qu’une autre autorisation le remplace.',
		'Transaction type: not stated':
			'Pas de type ni de champ propre à un type: le portefeuille décide.',
		'Names shown for addresses':
			'Les noms et symboles des jetons proviennent des contrats des jetons eux-mêmes, et les noms ENS d’enregistrements inverses confirmés par une résolution directe: un contrat peut se donner n’importe quel nom. L’adresse est affichée à côté de chaque nom.',
		'What the items are worth':
			'Les prix ne sont pas connus ici: comparez ce que donne l’ordre avec ce qui revient à son auteur.',
		'Who the spender is':
			'Il n’est pas vérifié ici si le bénéficiaire est un contrat connu ou le compte de quelqu’un.',
		'What accepts this signature':
			'Une signature de message est vérifiée par le code ou le service, quel qu’il soit, auquel elle est remise; la demande ne dit pas lequel: ce à quoi elle donnera accès n’est donc pas déterminé.',
		'Where this signature is used':
			'Rien dans une signature de message ne la lie à un site, un contrat ou une chaîne, sauf si son texte le fait; l’endroit où elle sera utilisée n’est pas déterminé à partir de la demande.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'La première ligne a le format d’une connexion. Le domaine qu’elle indique n’a pas été comparé au site qui demande la signature, et le reste du message n’a pas été analysé.'
	}
} satisfies DetailsText;

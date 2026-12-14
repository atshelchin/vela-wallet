/**
 * Les titres des constats du cœur en clair (français) : une phrase sur ce que c’est, une ligne sur
 * ce que cela signifie (affichée d’un appui). Seulement ce que c’est et ce que cela permet ; jamais
 * de jugement sur le caractère risqué ou non de la demande, jamais de conseil. « Non déterminé »
 * ne devient jamais « aucun ». Les titres dynamiques sont indexés par leur motif CORE_TITLES (`{}`),
 * les valeurs dans `v.args` ; une valeur suit un nom français (« la fonction {x} », « le code de
 * l’adresse {x} ») et ne reçoit jamais d’article qui dépendrait de son genre ou de sa première
 * lettre. Texte affiché tel quel : les espaces insécables avant « : ; ! ? » sont dans le texte.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'Le code qu’exécute réellement ce proxy n’a pas de code source publié et vérifiable.',
	'Partial match':
		'Le code qu’exécute réellement ce proxy correspond à son code source publié, sans être identique mot pour mot.',
	Verified: 'Le code qu’exécute réellement ce proxy a un code source publié et vérifiable.',
	'Code on chain not read':
		'Le code qu’exécute réellement ce proxy n’a pas été lu sur la blockchain cette fois-ci.',
	'The sources do not reproduce the code':
		'Le code qu’exécute réellement ce proxy ne correspond pas à ce que donne la compilation de son code source publié.',
	'Not verified locally':
		'Le code qu’exécute réellement ce proxy n’a pas été vérifié à nouveau dans votre navigateur.',
	'Not compiled locally':
		'Le code source du code qu’exécute réellement ce proxy n’a pas été recompilé dans votre navigateur pour le vérifier.',
	'Sources could not be looked up':
		'Le code source du code qu’exécute réellement ce proxy n’a pas pu être consulté cette fois-ci.'
};

/** Le contrat dont il est question, quand le code le nomme ; sinon « Ce contrat ». */
const it = (s: string | undefined) => s ?? 'Ce contrat';
/** Le même, en milieu de phrase (« le contrat du jeton USDC »). */
const itInside = (s: string | undefined) =>
	s ? s.replace(/^(Le|La|Les|L’|Ce|Cette|Ces) ?/, (m) => m.toLowerCase()) : 'ce contrat';

const TX_TYPE = 'Le type détermine la façon dont sont renseignés les frais et les champs associés.';
const OUTFLOW =
	'Cela peut correspondre à un paiement ou à un don, mais aussi à des actifs prélevés par quelqu’un d’autre\u202f; seule leur destination permet de faire la différence.';

export const plainFr: Catalogue = {
	'What the signed authorization does': {
		say: 'En signant cette autorisation, vous permettez au code du délégué de s’exécuter comme s’il était votre compte, dans toute transaction qui inclut cette autorisation.',
		observer:
			'En signant cette autorisation, le signataire permet au code du délégué de s’exécuter comme s’il était le compte de l’expéditeur, dans toute transaction qui inclut cette autorisation.',
		means:
			'Quiconque détient le tuple signé peut l’inclure dans une transaction EIP-7702 envoyée par n’importe quel compte\u202f; le compte exécute alors le code du délégué, qui contrôle tout ce que détient le compte, jusqu’à ce qu’une autre autorisation le remplace.'
	},
	"The authorization's nonce is already used": {
		say: 'Le nonce de cette autorisation a déjà été utilisé\u00a0: elle ne prendra pas effet.',
		means:
			'Le nonce du compte a dépassé celui qui a été signé\u202f; le protocole ignore une autorisation dont le nonce ne correspond pas.'
	},
	'The authorization is for a later nonce': {
		say: 'Cette autorisation est signée pour un nonce ultérieur à celui du compte.',
		means: 'Elle ne peut prendre effet qu’une fois que le compte a utilisé les nonces précédents.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Elume n’a pas pu déterminer si le nonce de cette autorisation est le nonce actuel.',
		means:
			'Faute de compte connu (un tuple non signé n’en désigne aucun), son nonce n’a pas pu être lu\u00a0: on ne sait donc pas si le protocole appliquerait l’autorisation.'
	},
	"The signature is another account's": {
		say: 'La signature correspond à un autre compte que celui qui est invité à signer.',
		means:
			'Le tuple est signé par une autre clé\u00a0: il déléguerait ce compte-là, et non celui qui est désigné.'
	},
	"The order's zone has no code": {
		say: 'L’ordre désigne une zone qui n’a pas de code au bloc lu.',
		means:
			'Un ordre restreint n’est exécuté que par son auteur ou avec l’accord de la zone\u202f; à cette adresse, il n’y a pas de code de contrat pour donner cet accord.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'Un vérificateur qui contrôle les signatures selon ERC-1271 interroge le code qu’exécute le compte de l’expéditeur (EIP-7702), et c’est ce code qui décide de ce qu’il accepte.',
		say: 'Votre compte exécute un code délégué\u00a0: cette signature peut donc être vérifiée par ce code.',
		observer:
			'Le compte de l’expéditeur exécute un code délégué\u00a0: cette signature peut donc être vérifiée par ce code.',
		means:
			'Un vérificateur qui contrôle les signatures selon ERC-1271 interroge le code qu’exécute votre compte (EIP-7702), et c’est ce code qui décide de ce qu’il accepte.'
	},
	// Test à l’aveugle 4 (cœur) : l’expiration propre d’un élément d’un lot, une autre chaîne, un DELEGATECALL dans un lot, la connexion.
	'An allowance has already expired': {
		say: 'L’une des autorisations de cette signature a déjà expiré.',
		means:
			'Dans un lot, chaque jeton a sa propre date d’expiration. Celle de cette autorisation est passée\u00a0: elle seule ne peut plus servir\u202f; les autres gardent leur propre échéance.'
	},
	'The typed data is for another chain': {
		say: 'Le message structuré désigne une autre chaîne que celle indiquée à côté.',
		means:
			'Une signature est vérifiée sur la chaîne que désigne son domaine, quelle que soit la chaîne sur laquelle se trouve le portefeuille.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Un appel du lot est un DELEGATECALL.',
		means:
			'Ce code s’exécute comme s’il était le Safe lui-même, avec la maîtrise de son stockage et de ses actifs\u202f; l’étape ① indique l’adresse.'
	},
	'Data may be a hash': {
		say: 'Le message fait 32 octets\u00a0: il peut s’agir du hash de n’importe quelles données.',
		means:
			'Signer un hash revient à signer ce qu’il représente (une transaction, une transaction Safe, un message), et les 32 octets ne montrent pas de quoi il s’agit.'
	},
	'A key appears twice in the typed data': {
		say: 'Une clé apparaît deux fois dans le message structuré.',
		means:
			'Selon le programme qui le lit, ce message peut donner des valeurs différentes\u00a0: ce qu’affiche le portefeuille et ce que vérifie le contrat peuvent différer.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'Le message contient des caractères invisibles ou qui inversent le sens de lecture du texte.',
		means:
			'Le texte affiché peut différer de ce qui est signé\u202f; Elume affiche ces caractères sous forme de codes d’échappement.'
	},
	'One owner can act alone': {
		say: 'Après cette modification, la signature d’un seul propriétaire suffit pour agir au nom de ce Safe.',
		means:
			'Le seuil est de 1\u00a0: n’importe quel propriétaire peut, à lui seul, disposer de tout ce que détient le Safe.'
	},
	'What the inner message is': {
		say: 'La nature du message interne ne peut pas être déterminée ici.',
		means:
			'Les données qu’enveloppe le message Safe n’ont pas de format lisible\u00a0: Elume en indique la longueur et les octets.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'L’URI du message de connexion pointe vers un autre hôte que le domaine qu’il indique.',
		means:
			'La session ouverte appartient à l’hôte de l’URI, et non au domaine qu’indique le message.'
	},
	'Sign-in resources on other hosts': {
		say: 'Le message de connexion donne aussi accès à des ressources sur d’autres hôtes.',
		means:
			'Outre son propre domaine, le message énumère des ressources situées sur d’autres sites\u202f; l’étape ① les indique.'
	},
	'The sign-in has no expiration time': {
		say: 'Le message de connexion n’indique aucune date d’expiration.',
		means: 'Le message ne fixe aucune fin à la session qu’il ouvre.'
	},
	'The sign-in expires far in the future': {
		say: 'La connexion peut rester valable un an ou plus.',
		means: 'Sa date d’expiration est fixée un an ou plus après son émission.'
	},
	"The sign-in domain is the message's claim": {
		say: 'Le site indiqué dans le message de connexion n’est qu’une affirmation de ce message.',
		means:
			'Un portefeuille le compare au site qui fait réellement la demande, mais Elume ne voit pas ce site\u00a0: le domaine reste donc une simple déclaration du message.'
	},
	'Called function: no database name fits': {
		say: 'Aucun nom de la base de signatures ne correspond à cet appel.',
		means:
			'La base connaît des noms pour ce sélecteur, mais aucun dont les arguments correspondent aux données d’appel\u00a0: la fonction n’est pas identifiée.'
	},
	'On a block list': {
		say: 'L’autre partie figure sur une liste de blocage.',
		means:
			'L’éditeur d’une liste classe cette adresse parmi celles à refuser\u202f; c’est un constat sur la liste, pas un jugement d’Elume. L’étape ① indique la liste.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Les événements du jeton et la variation de son solde diffèrent par un arrondi.',
		means:
			'Le montant indiqué par les événements du jeton et la variation de son solde diffèrent d’environ une unité, comme le fait un jeton qui arrondit ses soldes tenus en parts.'
	},
	"A token's events and its balances disagree": {
		say: 'Les événements du jeton et la variation de son solde diffèrent.',
		means:
			'Le montant indiqué par les événements du jeton lui-même n’est pas celui dont ses soldes ont réellement varié dans cette simulation (un jeton qui tient ses soldes en parts peut différer d’une unité en arrondissant).'
	},
	'The request fails in simulation': {
		say: 'Dans cette simulation, la demande échoue\u00a0: le contrat l’arrête, et rien de ce qu’elle ferait ne se produit.',
		means:
			'La simulation l’a exécutée sur l’état qu’elle a lu\u202f; sur cet état, l’appel échoue (revert). L’étape ② en donne le motif, tel que le contrat l’a fourni.'
	},
	'The calldata is not encoded canonically': {
		say: 'Les données d’appel contiennent des octets en trop ou placés de façon inhabituelle par rapport à ce que lit la fonction.',
		means:
			'Un portefeuille qui les décode peut afficher autre chose que ce qu’exécute le contrat\u202f; les octets en trop (remplissage, données finales) sont ignorés par la fonction mais tout de même signés.'
	},
	"A router command's input is not encoded canonically": {
		say: 'L’une des commandes du routeur contient des octets en trop ou placés de façon inhabituelle.',
		means:
			'Ce qu’affiche un portefeuille pour cette commande peut différer de ce qu’exécute le routeur.'
	},
	'The calldata does not fit the function': {
		say: 'Les données d’appel n’ont pas la forme qu’attend la fonction.',
		means:
			'Elume n’a pas pu lire ses arguments comme le ferait la fonction\u202f; ce qu’elle fait n’est pas déterminé.'
	},
	'No candidate signature fits the calldata': {
		say: 'Aucune des signatures de fonction connues ne correspond à ces octets.',
		means: 'Elume n’a pas pu établir quelle fonction est appelée ni avec quels arguments.'
	},
	'More than one signature fits these bytes': {
		say: 'Plusieurs fonctions connues correspondent à ces octets.',
		means: 'Les octets seuls ne permettent pas de savoir de quelle fonction il s’agit.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'La description lisible repose sur des octets qui ne se décodent pas proprement.',
		means: 'Ce qu’elle affiche peut ne pas être exactement ce que lit le contrat.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'La description lisible affiche une valeur qui ne figure pas dans les octets signés.',
		means:
			'Les valeurs qu’Elume a décodées ici sont lues dans les octets de la demande\u202f; la description est une déclaration de son auteur.'
	},
	// Autorisations et signatures
	'Grants an allowance': {
		observerMeans:
			'Une fois l’autorisation accordée, l’autre partie peut transférer des jetons dans la limite fixée sans redemander l’accord de l’expéditeur.',
		say: 'Cette autorisation permet à l’autre partie de dépenser vos jetons jusqu’à ce que vous révoquiez l’autorisation.',
		observer:
			'Cette autorisation permet à l’autre partie de dépenser les jetons de l’expéditeur jusqu’à ce que l’expéditeur révoque l’autorisation.',
		means:
			'Une fois l’autorisation accordée, l’autre partie peut transférer des jetons dans la limite fixée sans vous redemander votre accord.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Tant que l’autorisation n’est pas épuisée ou révoquée par l’expéditeur, l’autre partie peut transférer ces jetons à tout moment.',
		say: 'Cette autorisation permet à l’autre partie de dépenser un montant fixé de vos jetons.',
		observer:
			'Cette autorisation permet à l’autre partie de dépenser un montant fixé des jetons de l’expéditeur.',
		means:
			'Tant que l’autorisation n’est pas épuisée ou que vous ne l’avez pas révoquée, l’autre partie peut transférer ces jetons à tout moment.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Une autorisation illimitée couvre aussi ce que l’expéditeur recevra plus tard de ce jeton, jusqu’à ce qu’il la révoque.',
		say: 'Cette autorisation permet à l’autre partie de dépenser n’importe quel montant de ce jeton que vous détenez.',
		observer:
			'Cette autorisation permet à l’autre partie de dépenser n’importe quel montant de ce jeton que détient l’expéditeur.',
		means:
			'Une autorisation illimitée couvre aussi ce que vous recevrez plus tard de ce jeton, jusqu’à ce que vous la révoquiez.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Cette signature permet à l’autre partie de dépenser n’importe quel montant de ce jeton, sans aucune transaction de votre part.',
		observer:
			'Cette signature permet à l’autre partie de dépenser n’importe quel montant de ce jeton, sans aucune transaction de l’expéditeur.',
		means:
			'N’importe qui peut soumettre une telle signature Permit\u202f; une fois soumise, elle fonctionne comme une autorisation illimitée.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Dans la limite du montant et de la durée qu’elle fixe, l’autre partie peut transférer les jetons de l’expéditeur via Permit2 sans redemander son accord.',
		say: 'Cette autorisation permet à l’autre partie de transférer vos jetons via Permit2.',
		observer:
			'Cette autorisation permet à l’autre partie de transférer les jetons de l’expéditeur via Permit2.',
		means:
			'Dans la limite du montant et de la durée qu’elle fixe, l’autre partie peut transférer vos jetons via Permit2 sans vous redemander votre accord.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Tout ce que l’expéditeur détient de ce jeton peut être transféré via Permit2 jusqu’à l’expiration ou la révocation de l’autorisation.',
		say: 'Cette autorisation permet à l’autre partie de transférer n’importe quel montant de ce jeton via Permit2.',
		means:
			'Tout ce que vous détenez de ce jeton peut être transféré via Permit2 jusqu’à l’expiration ou la révocation de l’autorisation.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'Il n’y a pas de plafond de montant\u00a0: tout ce que le portefeuille de l’expéditeur contient de ce jeton peut être transféré jusqu’à l’expiration.',
		say: 'L’autre partie peut transférer, via Permit2, tout ce que vous détenez de ce jeton.',
		observer:
			'L’autre partie peut transférer, via Permit2, tout ce que l’expéditeur détient de ce jeton.',
		means:
			'Il n’y a pas de plafond de montant\u00a0: tout ce que votre portefeuille contient de ce jeton peut être transféré jusqu’à l’expiration.'
	},
	'Unlimited allowance': {
		observerMeans: 'Elle reste en vigueur jusqu’à ce que l’expéditeur la révoque.',
		say: 'L’autre partie peut transférer tout ce que vous détenez de ce jeton, maintenant et plus tard.',
		observer:
			'L’autre partie peut transférer tout ce que l’expéditeur détient de ce jeton, maintenant et plus tard.',
		means: 'Elle reste en vigueur jusqu’à ce que vous la révoquiez.'
	},
	'The allowance never expires': {
		observerMeans:
			'Elle reste valable jusqu’à ce que l’expéditeur la révoque ou qu’elle soit épuisée.',
		say: 'Cette autorisation n’a, dans les faits, aucune date de fin.',
		means: 'Elle reste valable jusqu’à ce que vous la révoquiez ou qu’elle soit épuisée.'
	},
	'No practical deadline': {
		say: 'Cette signature n’a, dans les faits, aucune date limite.',
		means: 'Tant qu’elle n’est pas utilisée, elle peut être soumise à tout moment.'
	},
	'Already expired': {
		say: 'La date limite de cette signature est dépassée.',
		means:
			'Sa date limite est antérieure au dernier bloc\u00a0: la blockchain la refuse, et elle ne peut plus servir.'
	},
	'The nonce is already used': {
		say: 'Le nonce de cette signature a déjà été utilisé.',
		means:
			'Chaque nonce ne sert qu’une fois\u202f; celui-ci a déjà servi\u00a0: la signature ne peut donc plus prendre effet.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Vous n’avez pas autorisé Permit2 sur ce jeton\u00a0: la signature ne peut donc pas encore le transférer.',
		observer:
			'L’expéditeur n’a pas autorisé Permit2 sur ce jeton\u00a0: la signature ne peut donc pas encore le transférer.',
		means:
			'Cette signature ne pourrait servir qu’après une autorisation distincte accordée à Permit2.'
	},
	'The recipient is not signed': {
		say: 'La destination des jetons ne fait pas partie de ce que vous signez.',
		observer: 'La destination des jetons ne fait pas partie de ce que le signataire signe.',
		means: 'C’est celui qui utilise la signature qui choisit où ils vont.'
	},
	'The spender has no code': {
		say: 'L’adresse autorisée n’a pas de code de contrat.',
		means:
			'Ce peut être un compte contrôlé par une clé, ou un contrat qui n’est pas déployé sur cette chaîne.'
	},
	'Who the spender is': {
		say: 'Elume n’a pas recherché qui est le bénéficiaire.',
		means: 'Elume n’a pas vérifié s’il s’agit d’un contrat connu ou du compte de quelqu’un.'
	},
	'What it lets someone do': {
		say: 'Une fois que vous l’avez remise, quelqu’un peut utiliser cette signature pour exécuter ce qu’elle prévoit.',
		observer:
			'Une fois que le signataire l’a remise, quelqu’un peut utiliser cette signature pour exécuter ce qu’elle prévoit.',
		means: 'Qu’elle soit utilisée, et quand, dépend de celui qui la détient.'
	},
	'Grants a delegate': {
		say: 'Cette demande permet à une autre adresse d’agir en votre nom dans un contrat.',
		observer:
			'Cette transaction permet à une autre adresse d’agir au nom de l’expéditeur dans un contrat.',
		means:
			'Ce qu’un délégué peut y faire (emprunter, racheter, déplacer des positions) dépend du code de ce contrat.'
	},
	'Transfers ownership': {
		say: 'Cette opération confie la propriété d’un contrat à une autre adresse.',
		means:
			'Ce que le nouveau propriétaire peut faire (en remplacer le code, modifier ses paramètres, transférer ce qu’il détient) dépend de son code.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Cette délégation fait exécuter à votre compte le code d’un autre contrat (EIP-7702).',
		observer:
			'Cette délégation fait exécuter au compte de l’expéditeur le code d’un autre contrat (EIP-7702).',
		means: 'Une fois en place, ce code peut disposer de tout ce que détient le compte.'
	},
	'Delegation assumed': {
		observerMeans:
			'La demande ne contient aucune délégation signée\u00a0: Elume en suppose une pour cette chaîne et le prochain nonce de l’expéditeur\u202f; une autre délégation changerait le résultat.',
		say: 'Cette vérification suppose que vous signez la délégation.',
		observer: 'Cette vérification suppose que l’expéditeur signe la délégation.',
		means:
			'La demande ne contient aucune délégation signée\u00a0: Elume en suppose une pour cette chaîne et votre prochain nonce\u202f; une autre délégation changerait le résultat.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Après la délégation, l’ETH envoyé à votre compte n’y reste pas\u00a0: il part vers une autre adresse.',
		observer:
			'Après la délégation, l’ETH envoyé au compte de l’expéditeur n’y reste pas\u00a0: il part vers une autre adresse.',
		means:
			'C’est ce qu’a montré la simulation\u00a0: le nouveau code du compte transmet l’ETH qu’il reçoit.'
	},
	'Checked through the delegate': {
		say: 'Ce qui est vérifié ici, c’est le code auquel votre compte délègue.',
		observer: 'Ce qui est vérifié ici, c’est le code auquel délègue le compte de l’expéditeur.',
		means:
			'Le compte peut changer de délégation plus tard\u202f; cette analyse le décrit tel qu’il est actuellement.'
	},
	'Domain has no chain ID': {
		say: 'La demande signée n’indique pas de chaîne.',
		means:
			'Son domaine n’a pas d’ID de chaîne. Que la signature soit aussi acceptée sur une autre chaîne dépend du contrat qui la vérifie\u00a0: il peut, ou non, prendre lui-même la chaîne en compte. Elume ne l’a pas déterminé.'
	},
	'Not bound to a chain': {
		say: 'Cette signature pourrait aussi être acceptée sur d’autres chaînes.',
		means: 'Sur toute autre chaîne où le même contrat l’accepte, elle est valable elle aussi.'
	},
	'Whether the token honours this': {
		say: 'Elume n’a pas vérifié que ce jeton traite ce type de signature comme le prévoit la norme.',
		means: 'Ce que fait réellement le jeton dépend de son propre code.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Il s’agit d’un message pour vous connecter à un site avec votre portefeuille.',
		observer:
			'Il s’agit d’un message pour se connecter à un site avec le portefeuille de l’expéditeur.',
		means: 'Elume n’a pas vérifié que le site qu’il indique est celui qui vous demande de signer.',
		observerMeans:
			'Elume n’a pas vérifié que le site qu’il indique est celui qui a demandé à l’expéditeur de signer.'
	},

	// Ordres
	'Part of the proceeds goes to another address': {
		say: 'Une partie de ce que verse l’ordre va à une autre adresse.',
		means: 'En plus de ce qui vous est versé, l’ordre prévoit un paiement à quelqu’un d’autre.',
		observerMeans:
			'En plus de ce qui est versé à l’expéditeur, l’ordre prévoit un paiement à quelqu’un d’autre.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Cet ordre cède des éléments en échange de presque rien.',
		means:
			'Ce que l’ordre vous verse au total est très faible\u202f; celui qui l’exécute prend ce que vous donnez.',
		observerMeans:
			'Ce que l’ordre verse à l’expéditeur au total est très faible\u202f; celui qui l’exécute prend ce que l’expéditeur donne.'
	},
	'What comes back to the offerer': {
		say: 'Cet ordre indique ce que vous recevez en retour de ce que vous donnez\u202f; les prix ne sont pas connus ici.',
		observer:
			'Cet ordre indique ce que l’expéditeur reçoit en retour de ce qu’il donne\u202f; les prix ne sont pas connus ici.',
		means: 'Elume lit les montants, pas ce que valent les éléments\u00a0: comparez vous-même les deux côtés.'
	},
	'Nothing comes back to the signer': {
		say: 'Vous donnez, et tout ce que verse cet ordre va à d’autres adresses.',
		observer: 'L’expéditeur donne, et tout ce que verse cet ordre va à d’autres adresses.',
		means: 'Celui qui l’exécute prend ce que vous donnez\u202f; rien de ce que l’ordre verse ne vous revient.',
		observerMeans:
			'Celui qui l’exécute prend ce que donne l’expéditeur\u202f; rien de ce que l’ordre verse ne revient à l’expéditeur.'
	},
	'Cancelling it before it is used': {
		say: 'Comment annuler cette signature avant qu’elle soit utilisée\u00a0: par son nonce, et non en révoquant une autorisation.',
		means: 'Révoquer une autorisation laisse la signature utilisable\u202f; seule la consommation de son nonce l’annule.'
	},
	'The sign-in account is not the signer': {
		say: 'Le message connecte un autre compte que celui à qui l’on demande de le signer.',
		means: 'La signature serait la vôtre, sur un message qui désigne un autre compte.',
		observerMeans: 'La signature serait celle de l’expéditeur, sur un message qui désigne un autre compte.'
	},
	'A module can act for the Safe alone': {
		say: 'Cette transaction active un module\u00a0: il pourra ensuite retirer n’importe quoi du Safe sans la signature d’aucun propriétaire.',
		means: 'Tant que le module n’est pas désactivé, le seuil de signatures des propriétaires ne s’applique pas à lui.'
	},
	"Another account's assets move": {
		say: 'Dans cette simulation, des actifs sortent d’un autre compte.',
		means: 'La réexécution montre des actifs qui quittent un compte autre que celui de l’expéditeur.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Les données se lisent comme une autorisation, mais l’adresse appelée n’a pas de code\u00a0: rien ne s’y exécute.',
		means: 'Au bloc lu, l’appel n’accorde ni ne transfère rien\u202f; du code pourrait encore y être déployé plus tard.'
	},
	'Nothing comes back to the offerer': {
		say: 'Cet ordre cède des éléments et ne vous verse rien.',
		observer: 'Cet ordre cède des éléments et ne verse rien à l’expéditeur.',
		means: 'Celui qui l’exécute prend ce que vous donnez\u202f; tout paiement va à d’autres.',
		observerMeans:
			'Celui qui l’exécute prend ce que donne l’expéditeur\u202f; tout paiement va à d’autres.'
	},
	'Payments to others': {
		say: 'Des paiements de cet ordre vont à d’autres adresses que la vôtre.',
		observer: 'Des paiements de cet ordre vont à d’autres adresses que celle de l’expéditeur.',
		means: 'Une partie de ce que verse l’ordre est destinée à quelqu’un d’autre.'
	},
	'What comes back for each item given': {
		say: 'Cet ordre vend plusieurs éléments ensemble\u202f; il n’indique pas ce que rapporte chacun.',
		means: 'Seul le total en retour est indiqué, sans répartition par élément.'
	},
	'What the items are worth': {
		say: 'Elume ne connaît pas la valeur de ces éléments.',
		means: 'Il n’y a pas de prix ici\u00a0: seulement ce qui est donné et ce qui revient.'
	},
	'Whether the items can move': {
		say: 'Elume n’a pas vérifié si ces éléments peuvent être transférés en ce moment.',
		means:
			'L’exécution de l’ordre exige votre autorisation pour Seaport (ou son conduit)\u202f; elle n’a pas été lue.',
		observerMeans:
			'L’exécution de l’ordre exige l’autorisation de l’expéditeur pour Seaport (ou son conduit)\u202f; elle n’a pas été lue.'
	},
	'Whether the tokens can move': {
		say: 'Elume n’a pas vérifié que le jeton que vous vendez est autorisé pour le règlement.',
		observer:
			'Elume n’a pas vérifié que le jeton que vend l’expéditeur est autorisé pour le règlement.',
		means:
			'Un échange CoW exige votre autorisation pour son vault relayer\u202f; elle n’a pas été lue.',
		observerMeans:
			'Un échange CoW exige l’autorisation de l’expéditeur pour son vault relayer\u202f; elle n’a pas été lue.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'Le montant de la signature ne correspond pas à l’ordre\u00a0: l’ordre ne peut donc pas être exécuté tel que signé.',
		means:
			'Le reactor reconstitue le transfert à partir de l’ordre et vérifie la signature\u202f; toute différence entraîne un refus.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Cela a la forme d’un ordre UniswapX, mais l’adresse qui reçoit la signature ne fait pas partie des contrats UniswapX répertoriés par Elume.',
		means:
			'Les ordres UniswapX passent normalement par les contrats reactor publiés par UniswapX\u202f; cette adresse ne figure pas dans cette liste.'
	},
	'What the witness means': {
		say: 'L’ordre joint à la signature est interprété par le contrat de l’autre partie.',
		means: 'Elume n’a pas interprété ce à quoi il engage exactement.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Un hook de cet ordre accorde ou envoie vos jetons à une autre adresse que le vault relayer de CoW.',
		observer:
			'Un hook de cet ordre accorde ou envoie les jetons de l’expéditeur à une autre adresse que le vault relayer de CoW.',
		means:
			'Les hooks s’exécutent automatiquement autour de l’échange\u202f; ce hook-ci se sert de votre signature pour céder l’usage de vos jetons.',
		observerMeans:
			'Les hooks s’exécutent automatiquement autour de l’échange\u202f; ce hook-ci se sert de la signature de l’expéditeur pour céder l’usage de ses jetons.'
	},

	// Échanges
	'Accepts less than this run returned': {
		observerMeans:
			'Si le prix varie ou si quelqu’un passe un échange juste avant, l’expéditeur peut recevoir bien moins que ce qui est affiché maintenant.',
		say: (v) =>
			v.min && v.got
				? `Le minimum qu’accepte cet échange est ${v.min}${v.assumed ? ' (s’il est exprimé en unités du jeton reçu)' : ''}\u202f; cette simulation a obtenu ${v.got}.`
				: 'Le minimum qu’accepte cet échange est inférieur à ce qu’a obtenu cette simulation.',
		means:
			'Si le prix varie ou si quelqu’un passe un échange juste avant le vôtre, vous pouvez recevoir bien moins que ce qui est affiché maintenant.'
	},

	// Contrats
	'Upgradeable proxy': {
		say: (v) =>
			v.subject
				? `${v.subject}\u00a0: son code peut être remplacé par celui qui le gère.`
				: 'Le code de ce contrat peut être remplacé par celui qui le gère.',
		means:
			'Il conserve l’adresse du code qu’il exécute\u00a0: ce qui est affiché est ce code-là aujourd’hui, et celui qui contrôle le proxy peut à tout moment le faire pointer vers un autre code.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			`Deux sources ne concordent pas sur le code qu’exécute réellement ${itInside(v.subject)}.`,
		means:
			'Un proxy confie chaque appel à un autre code\u202f; les sources désignent des codes différents.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			`${it(v.subject)} appelle un autre code, mais pas selon une structure de proxy courante.`,
		means:
			'Ce peut être un proxy personnalisé ou un code qui utilise des bibliothèques\u202f; ce qui s’exécute n’est pas entièrement établi.'
	},
	'No verified sources': {
		say: (v) =>
			v.subject
				? `${v.subject}\u00a0: pas de code source publié et vérifiable.`
				: 'Ce contrat n’a pas de code source publié et vérifiable.',
		means: 'Sans son code source, ce qu’il fait ne peut pas être lu.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `Le code qu’exécute ce proxy\u00a0: ${v.args[0]}.`,
		means:
			'Un proxy confie chaque appel à ce code\u00a0: c’est donc lui qui décide de ce que fait le contrat.'
	},
	'Partial match': {
		say: (v) =>
			v.subject
				? `${v.subject}\u00a0: son code source publié correspond à son code sur la blockchain, sans être identique mot pour mot.`
				: 'Le code source publié de ce contrat correspond à son code sur la blockchain, sans être identique mot pour mot.',
		means:
			'Le code est le même\u202f; seuls les commentaires, les noms ou l’organisation des fichiers peuvent différer.'
	},
	'Function not in the ABI': {
		say: 'La fonction appelée ne figure pas dans l’interface publiée de ce contrat.',
		means:
			'L’appel peut atteindre un code qu’Elume n’a pas identifié, comme un proxy personnalisé ou une fonction fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `La fonction appelée est probablement ${v.args[0]}.`,
		means:
			'Elle a été recherchée d’après son numéro dans une base publique\u202f; des fonctions différentes peuvent avoir le même numéro.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Si la fonction est ${v.args[0]}, ses arguments se lisent ainsi.`,
		means:
			'Faute d’interface propre au contrat, les arguments sont lus d’après la fonction trouvée dans la base.'
	},
	'Not a contract': {
		say: 'Cette adresse n’avait pas de code de contrat au moment de la lecture (du code peut encore y être déployé plus tard).',
		means:
			'Les données qui lui sont envoyées n’exécutent aucun code pour l’instant\u202f; Elume ne peut pas savoir ce qui pourra y être déployé plus tard.'
	},
	'Address profile': {
		say: 'Elume a interrogé un explorateur de blocs au sujet de cette adresse.',
		means:
			'Par exemple qui l’a créée, quand, et combien de transactions elle compte\u202f; ces informations n’engagent que l’explorateur.'
	},
	'EntryPoint {}': {
		say: (v) => `C’est l’adresse standard de l’EntryPoint ${v.args[0]}.`,
		means:
			'L’EntryPoint est le contrat d’entrée commun aux comptes intelligents\u202f; seule son adresse a été vérifiée.'
	},
	'Names shown for addresses': {
		say: 'Les noms sur cette page sont ceux que les jetons et les adresses se donnent eux-mêmes.',
		means:
			'Un contrat peut se donner n’importe quel nom\u00a0: l’adresse est donc affichée à côté de chaque nom.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Cette opération est présentée comme une action de jeton standard.',
		means:
			'Aucun descripteur n’a été trouvé pour ce contrat\u202f; son numéro de fonction est celui d’une fonction de jeton, il est donc lu comme tel. Le contrat peut ne pas se comporter comme un jeton standard.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'Voici l’action telle que la lisent une liste de jetons et le modèle de jeton standard.',
		means:
			'La liste nomme le jeton et la norme nomme la fonction\u202f; c’est le code du jeton lui-même qui décide de ce qui se passe réellement.'
	},
	'What the template says this does': {
		say: 'Voici l’action telle que la lit le modèle de jeton standard.',
		means:
			'Le modèle suit le numéro de fonction\u202f; c’est le code du contrat qui décide de ce qui se passe réellement.'
	},
	'What the descriptor says this does': {
		say: 'Voici l’action telle que la décrit le descripteur pour portefeuilles.',
		means: 'Cette description vient de l’auteur du descripteur, et non du code du contrat.'
	},
	'Descriptor not attested': {
		say: 'Aucun auditeur de votre liste ne se porte garant de ce descripteur.',
		means: 'Ce qu’il affiche n’est donc qu’un aperçu.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans:
			'Ils font toujours partie de ce que le signataire a signé\u202f; simplement, un portefeuille ne les affiche pas.',
		say: 'Le descripteur masque volontairement certains arguments.',
		means:
			'Ils font toujours partie de ce que vous signez\u202f; simplement, un portefeuille ne les affiche pas.'
	},
	'Arguments this rendering does not show': {
		say: 'Certains arguments font partie de ce que vous signez, mais ce rendu ne les affiche pas.',
		observer:
			'Certains arguments font partie de ce que le signataire signe, mais ce rendu ne les affiche pas.',
		means: 'Le descripteur ne les affiche pas et ne les marque pas non plus comme masqués.'
	},
	'The rendering is incomplete': {
		say: 'Le descripteur pour portefeuilles n’a pas pu lire toute cette demande.',
		means: 'Une partie n’a pas de format d’affichage.'
	},
	'contract call': {
		say: 'Il s’agit d’un appel de contrat.',
		means:
			'La transaction appelle une fonction d’un contrat\u202f; ce qui se passe dépend du code du contrat.'
	},
	'plain transfer, by shape': {
		say: 'Cela ressemble à un simple transfert.',
		means:
			'La transaction ne contient pas de données d’appel\u202f; si le destinataire est un contrat, son code peut tout de même s’exécuter.'
	},
	'Transaction type: not stated': {
		say: 'La demande n’indique pas de type de transaction\u202f; le portefeuille décide.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Une telle transaction peut remplacer le code du compte de l’expéditeur par le code d’un contrat.',
		say: 'Cette transaction modifie le code d’un compte (EIP-7702).',
		means: 'Une telle transaction peut remplacer le code de votre compte par le code d’un contrat.'
	},
	'Transaction type: legacy': {
		say: 'Type de transaction\u00a0: legacy.',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Type de transaction\u00a0: liste d’accès (EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Type de transaction\u00a0: frais dynamiques (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Type de transaction\u00a0: blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'Ce qu’exécute le compte intelligent est interprété par le propre code du compte.',
		means:
			'Les comptes intelligents diffèrent les uns des autres\u202f; l’appel n’est présenté que lorsqu’un descripteur existe.'
	},
	'What the call forwards, by its signature': {
		say: 'D’après le nom de sa fonction, cet appel transmet d’autres appels.',
		means: 'C’est déduit du nom\u202f; ce qui s’exécute réellement dépend du code du contrat.'
	},

	// Comptes intelligents et Safe
	'A failing operation is still included': {
		say: 'Même si cette opération échoue, elle est quand même incluse et ses frais sont payés.',
		means: 'Un échec annule seulement ses effets, pas les frais.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'L’EntryPoint a refusé cette opération\u202f; ce qui suit est son exécution directe, sans lui.',
		means:
			'Envoyée telle quelle, elle ne s’exécuterait pas, sauf si l’échec porte sur un élément que seul un bundler fournit.'
	},
	Validation: {
		say: 'Cette opération ne passe pas la vérification de l’EntryPoint.',
		means:
			'Une opération qui échoue à cette vérification ne s’exécute pas\u202f; Elume l’a exécutée sans elle, par approximation.'
	},
	'User operation execution context': {
		say: 'Cette simulation se déroule un peu différemment d’un vrai lot de bundler.',
		means:
			'L’appelant est conforme à celui d’un vrai lot, mais l’expéditeur de la transaction et la limite de gas sont approximatifs.'
	},
	'Safe execution context': {
		say: 'Dans la simulation, c’est le Safe lui-même qui a exécuté cet appel.',
		means: 'Comme sur la blockchain, c’est le Safe qui effectue l’appel.'
	},
	'Approvals assumed': {
		say: 'La simulation suppose que les autres propriétaires ont donné leur approbation.',
		means:
			'Un Safe exige l’approbation d’un nombre suffisant de propriétaires\u202f; ici, elle est supposée, et non vérifiée sur de vraies signatures.'
	},
	'Approvals given as approved hashes': {
		say: 'La simulation fournit les approbations des propriétaires sous une autre forme.',
		means:
			'Pour le Safe, cela revient au même\u202f; un guard qui vérifie les octets des signatures peut voir une différence.'
	},
	DELEGATECALL: {
		say: 'Ce DELEGATECALL exécute un autre code comme s’il était votre Safe.',
		observer: 'Ce DELEGATECALL exécute un autre code comme s’il était le Safe de l’expéditeur.',
		means: 'Ce code obtient un contrôle total sur le stockage et les actifs du Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) =>
			`Ce DELEGATECALL exécute le code de l’adresse ${v.args[0]} comme s’il était votre Safe.`,
		observer: (v) =>
			`Ce DELEGATECALL exécute le code de l’adresse ${v.args[0]} comme s’il était le Safe de l’expéditeur.`,
		means:
			'Un DELEGATECALL exécute le code cible à l’intérieur du Safe, avec les propres droits du Safe.'
	},
	'DELEGATECALL, emulated': {
		say: 'La simulation exécute le code de la cible comme s’il était le Safe, par un moyen de substitution\u00a0: ce n’est pas exactement ce que ferait le Safe.',
		means:
			'Plusieurs éléments peuvent différer de l’exécution réelle\u00a0: l’appelant que voit ce code, le code du Safe tel que l’appel le lit, ainsi que les vérifications, le guard et le remboursement que le Safe effectue autour de l’appel.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Cela ressemble à un transfert de jeton, mais cela exécute un autre code comme s’il était le Safe lui-même.',
		means:
			'Le nom de la fonction n’est qu’un nom\u202f; c’est le code de la cible qui s’exécute, et il peut disposer de tout ce que détient le Safe.'
	},
	'The Safe would not execute it as signed': {
		say: 'Telle que signée, cette transaction ne serait pas exécutée par le Safe.',
		means:
			'Par exemple, son nonce a déjà été utilisé\u202f; rien n’a donc été simulé et aucun effet n’est affiché.'
	},
	"The Safe's implementation changes": {
		say: 'Cette opération remplace le code qu’exécute votre Safe.',
		observer: 'Cette opération remplace le code qu’exécute le Safe de l’expéditeur.',
		means: 'Dès lors, le nouveau code décide de tout ce que fait le Safe.'
	},
	"What the Safe's call does": {
		say: 'Elume n’a pas pu ramener cette transaction Safe à quelques actions claires.',
		means: 'Le rapport complet, dans la vue détaillée, indique ce que l’on en sait.'
	},
	'Whether the nonce is current': {
		say: 'Elume n’a pas vérifié si le nonce de cette transaction Safe est le nonce actuel.',
		means: 'S’il s’agit d’un nonce futur, la signature peut encore être utilisée plus tard.'
	},
	'Who owns the Safe': {
		say: 'Elume n’a pas vérifié si vous êtes propriétaire de ce Safe ni combien de propriétaires doivent signer.',
		observer:
			'Elume n’a pas vérifié si le signataire est propriétaire de ce Safe ni combien de propriétaires doivent signer.',
		means: 'Cela n’a pas été lu sur la blockchain cette fois-ci.'
	},
	'What the delegatecall does beyond one run': {
		say: 'Ce que fait ce code dans d’autres situations, cette simulation ne peut pas le montrer.',
		means: 'La simulation l’a exécuté une fois, sur l’état d’un seul bloc.'
	},
	'Who signs it': {
		say: 'La demande n’indique pas qui la signe.',
		means:
			'On ne peut donc pas savoir ici si le signataire possède les actifs ni s’il reçoit le produit.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'Le contrat qui vérifie cette signature n’est pas à l’adresse standard de Permit2.',
		means:
			'Il utilise le format de Permit2 mais désigne une autre adresse pour la vérification\u202f; c’est le code à cette adresse qui décide de ce que permet la signature.'
	},
	'What is signed': {
		say: 'Elume n’a pas pu déterminer exactement ce qui est signé.',
		means:
			'L’export n’indique pas de quel Safe ni de quelle chaîne il s’agit, alors que le hash que signent les propriétaires dépend des deux.'
	},
	'Not compiled locally': {
		say: 'Le code source du contrat n’a pas été recompilé dans votre navigateur pour le vérifier.',
		means:
			'La vérification de la plateforme de sources est acceptée ici sur parole, sans être reproduite.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `La fonction appelée, telle que la lit l’interface fournie par ${v.args[0]}.`,
		means:
			'L’interface vient de cette plateforme\u00a0: elle n’engage que celle-ci et n’est pas reproduite ici.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Les arguments, tels que les lit l’interface fournie par ${v.args[0]}.`,
		means:
			'Leurs types et leurs noms viennent de cette plateforme\u00a0: ils n’engagent que celle-ci.'
	},
	'Universal Router commands': {
		say: 'Une liste de commandes du routeur Uniswap, lue d’après la table de commandes publiée par Uniswap.',
		means: 'Que le contrat les exécute comme le dit la table dépend de son code.'
	},
	'V4 swap actions are listed by name only': {
		say: 'Les étapes d’échange V4 ne sont listées que par leur nom\u202f; leurs paramètres ne sont pas lus.',
		means: 'Le montant échangé à chaque étape, et pour qui, n’est pas lu ici.'
	},
	'Run through the EntryPoint': {
		say: 'Cette simulation a exécuté l’opération via l’EntryPoint, comme le ferait un bundler.',
		means: 'Les vérifications de l’EntryPoint (signature, frais) ont donc aussi été exécutées.'
	},
	'An authorization would be skipped': {
		say: 'La signature, le nonce ou la chaîne de cette délégation ne correspondent pas\u00a0: le réseau l’ignore, et rien n’est délégué.',
		means:
			'Le réseau n’applique que les autorisations dont la signature, le nonce et la chaîne correspondent tous\u202f; les autres sont ignorées.'
	},
	'An authorization is skipped': {
		say: 'Dans la simulation, le réseau a ignoré cette délégation\u00a0: le compte n’a pas été délégué.',
		means:
			'Une autorisation ignorée ne modifie pas le code du compte\u202f; le reste de la transaction s’exécute.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume n’a pas pu déterminer si cette délégation prend effet.',
		means:
			'Cela dépend de la signature, du nonce du compte au moment voulu et de la chaîne, qui n’ont pas tous été vérifiés ici.'
	},
	'An authorization valid on every chain': {
		say: 'Cette délégation est valable sur toutes les chaînes.',
		means:
			'Son ID de chaîne est 0\u00a0: partout où le nonce du compte correspond, la même signature délègue le compte sur n’importe quelle chaîne EVM.'
	},
	'An address fails its checksum': {
		say: 'Une adresse de la demande ne correspond pas à sa somme de contrôle (majuscules et minuscules).',
		means:
			'Une faute de frappe ou une modification manuelle peut en être la cause\u202f; l’adresse est lue telle qu’écrite, mais on ne sait pas si c’est celle qui était voulue.'
	},
	'The account does not answer as a Safe': {
		say: 'Ce compte ne répond pas comme un Safe.',
		means:
			'Une transaction Safe signée pour ce compte ne s’exécute que s’il est un Safe (ou fonctionne comme tel)\u202f; les effets affichés ici sont émulés comme s’il en était un.'
	},
	'No approval answered': {
		say: 'Elume n’a pas pu vérifier si ces éléments sont autorisés pour l’exécutant.',
		means:
			'Le contrat n’a pas répondu à la requête d’autorisation\u00a0: on ne sait donc pas si les éléments peuvent être transférés.'
	},
	'No code at a listed address': {
		say: 'Cette adresse figure sur la liste d’Elume, mais il n’y a pas de code à cette adresse sur cette chaîne.',
		means: 'Ce n’est pas le contrat répertorié ici\u00a0: aucun nom ne lui est donc attribué.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Ce contrat a été lu au dernier bloc, et non à la position demandée.',
		means:
			'Ce bloc n’a pas pu être lu\u00a0: son code et son état peuvent différer de ce qu’a utilisé la simulation.'
	},
	'The message mentions what a transaction would': {
		say: 'Le texte du message évoque des opérations que seule une transaction peut effectuer (un transfert, une autorisation).',
		means:
			'Signer un message ne transfère rien en soi\u202f; ce que fait de la signature celui qui la détient n’est pas connu.'
	},
	'The order cannot be filled yet': {
		say: 'Seaport (ou son conduit) n’a pas d’autorisation sur ce que donne l’ordre\u00a0: l’ordre ne peut donc pas encore être exécuté.',
		means:
			'Tant que vous ne l’avez pas autorisé, les éléments ne peuvent pas être transférés\u00a0: l’ordre ne peut donc pas être exécuté en l’état.',
		observerMeans:
			'Tant que l’expéditeur ne l’a pas autorisé, les éléments ne peuvent pas être transférés\u00a0: l’ordre ne peut donc pas être exécuté en l’état.'
	},
	'What accepts this signature': {
		say: 'Elume ne peut pas dire qui accepte cette signature.',
		means:
			'Une signature de message est vérifiée par le code ou le service, quel qu’il soit, auquel elle est remise\u202f; la demande ne dit pas lequel.'
	},
	'Where this signature is used': {
		say: 'Elume ne peut pas dire où cette signature sera utilisée.',
		means:
			'Sauf si son texte le précise, une signature de message n’est liée à aucun site, aucun contrat ni aucune chaîne.'
	},
	'The offerer does not own an offered item': {
		say: 'Le signataire ne possède pas l’un des éléments que donne cet ordre.',
		means:
			'Tant qu’il ne le possède pas, cet élément ne peut pas être transféré\u00a0: l’ordre ne peut donc pas être exécuté en l’état.'
	},
	ABI: {
		say: 'Aucune interface (ABI) n’a été trouvée pour ce contrat\u00a0: l’appel ne peut donc pas être lu élément par élément.',
		means:
			'Une ABI liste les fonctions et les arguments d’un contrat\u202f; sans elle, seul le numéro de fonction est disponible.'
	},
	// Simulation
	'Fees, nonce and block': {
		say: 'La simulation ne facture pas de frais et ne vérifie pas le nonce.',
		means:
			'Une vraie transaction paie aussi du gas\u202f; l’heure du bloc et les autres valeurs de ce type viennent du bloc auquel l’état a été lu.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Les soldes, les prix, les autorisations et les transactions passées avant celle-ci peuvent tous le modifier.',
		say: 'La blockchain peut changer avant l’inclusion\u00a0: le résultat peut donc différer.',
		means:
			'Les soldes, les prix, les autorisations et les transactions passées avant la vôtre peuvent tous le modifier.'
	},
	"Events are the tokens' own account": {
		say: 'Les transferts de jetons affichés sont ceux que déclarent les contrats des jetons.',
		means:
			'Un contrat peut déclarer ce qu’il veut\u202f; les variations d’ETH proviennent de la simulation elle-même.'
	},
	'Other events': {
		say: 'La transaction laisse aussi des traces qui ne sont pas des événements de jeton standard.',
		means: 'Ce qu’elles peuvent indiquer n’est pas affiché ici.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Des actifs quittent votre compte et rien ne revient.',
		observer: 'Des actifs quittent le compte de l’expéditeur et rien ne revient.',
		means: OUTFLOW
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Des actifs quittent le compte de l’expéditeur et rien ne revient.',
		means: OUTFLOW
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Des actifs quittent le Safe et rien ne revient.',
		means: OUTFLOW
	},
	'The simulation is incomplete': {
		say: 'La simulation ne s’est pas terminée\u00a0: aucun résultat n’est donc affiché.',
		means: 'Elume n’affiche rien plutôt qu’un résultat à moitié établi.'
	},
	'The chain could not be read': {
		say: 'Elume n’a pas pu lire sur la blockchain les données nécessaires.',
		means: 'Aucune réponse partielle n’est donc affichée.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Aucune simulation n’a été exécutée\u00a0: on ne sait donc pas si des actifs sont transférés.',
		means: 'La demande n’indique aucun réseau, et aucun n’a été choisi.'
	},
	'What the request moves when it runs': {
		say: 'Ce sont les éléments que nomment les données de la demande, et non ce que montre son exécution.',
		means: 'La simulation ne le montre pas\u00a0: seules les données de la demande sont donc lues.'
	},
	'Sends tokens': {
		say: 'Cette opération envoie des jetons à une autre adresse.',
		means:
			'D’après son numéro de fonction, l’opération est reconnue comme un transfert de jeton standard.'
	},
	'Which tokens these are': {
		say: 'Elume n’a pas lu les noms ni les décimales de ces jetons.',
		means: 'Les montants sont donc des nombres bruts, dans la plus petite unité.'
	}
};

/**
 * Les mots de la carte en français (gabarits que `card.ts` lie). Les libellés sont ceux du
 * glossaire : Contenu · Autre partie · Simulation (transaction confirmée : Réexécution) · Par la
 * suite ; Bénéficiaire pour celui qui peut dépenser. Les titres de carte sont des groupes nominaux
 * (jamais un infinitif ni un impératif, qui se liraient comme un conseil). Aucune valeur ne reçoit
 * d’article du gabarit (« de l’adresse {short} », « du contrat … »).
 */
import type { CardTemplates } from './card.ts';

const NO_CODE_TAIL =
	'Un compte sans code peut quand même utiliser cette autorisation si quelqu’un détient sa clé, et du code peut y être déployé plus tard';

export const CARD_FR = {
	titleAs: {
		RunCodeAs:
			'{safe|true:Exécution de code au nom du Safe|false:Exécution de code au nom de ce compte}',
		CallAs: '{safe|true:Appel au nom du Safe|false:Appel au nom de ce compte}'
	},
	payments: '{n} {n|one:paiement|many:de paiements|other:paiements}',
	total: 'total',
	gives: '{some|true:Donne {n} {n|one:élément|many:d’éléments|other:éléments}:|false:Donne:}',
	gets: 'Reçoit',
	moreGroups:
		'{tokens|true:+{n} {n|one:autre|many:d’autres|other:autres}|false:+{n} {n|one:autre collection|many:d’autres collections|other:autres collections}}',
	details: 'chacun',
	less: 'Afficher moins',
	whose:
		'{whose|safe:{slot^} du Safe|you:{@who|signer:{slot^} de votre compte|observer:{slot^} du compte de l’expéditeur}|other:{slot^} de l’adresse {short}}',
	byEvent: 'D’après l’événement émis par le contrat: ',
	agrees: 'Identique à « Contenu » ci-dessus',
	agreesLead: 'L’exécution montre ce que dit la première ligne',
	deadlinePassed: 'cette date est déjà passée',
	signInNoExpiry:
		'le message n’indique aucune date d’expiration: rien dans son contenu ne met fin à cette connexion',
	otherLoses: 'Dans la réexécution, {account} perd:',
	notExecuted: 'Non déterminé: cet appel n’a pas été exécuté (voir l’étape ②)',
	cannotSend:
		'En l’état, un nœud refuse cette transaction avant de l’exécuter: elle ne peut pas être envoyée, et elle ne coûte pas de frais.',
	walletAmount: 'Montant',
	walletToken: 'Contrat du jeton',
	messageFrame: 'Le message à signer, tel que la demande l’a écrit (pas les mots d’Elume):',
	hiddenChars:
		'Ce message contient des caractères cachés ou qui changent le sens d’écriture, affichés ci-dessous sous forme d’échappements \\u….',
	signInDomain:
		'le nom du site n’est que ce qu’indique le message: Elume ne peut pas voir quel site fait la demande (votre portefeuille le peut)',
	failsReason: 'Échoue: le motif donné par le contrat',
	argCount:
		'{n|=0:aucun argument ›|one:{n} argument ›|many:{n} d’arguments ›|other:{n} arguments ›}',
	// Après le nom de ce qui change (« Propriétaires du Safe »), sans accord avec lui : deux-points,
	// puis la modification, valeurs comprises.
	change: {
		add: ': {value} ajouté',
		remove: ': {value} retiré',
		grant: ': accordé à {value}',
		revoke: ': retiré à {value}',
		change: {
			both: ': passe de {before} à {after}',
			after: ': désormais {after}',
			before: ': n’est plus {before}',
			none: ': modifié'
		},
		transfer: {
			both: ': passe à {after} (auparavant {before})',
			after: ': passe à {after}',
			before: ': n’appartient plus à {before}',
			none: ': change de mains'
		}
	},
	delegate: 'Délégué',
	moreTokens: '{n|one:+{n} autre jeton|many:+{n} d’autres jetons|other:+{n} autres jetons}',
	moreMembers: '{n|one:{n} autre|many:{n} d’autres|other:{n} autres}',
	balanceUnread: 'le solde du jeton {token} n’a pas pu être lu',
	notObserved: 'absent de la simulation',
	observed: 'la simulation montre {amount}',
	firstSeen:
		'{n|=0:vu pour la première fois dans ce même bloc|one:vu pour la première fois {n} bloc plus tôt|many:vu pour la première fois {n} de blocs plus tôt|other:vu pour la première fois {n} blocs plus tôt} · création introuvable',
	title: {
		AuthorizeTransfer: 'Autorisation de transfert',
		CancelAuthorization: 'Annulation d’une autorisation de transfert',
		SignForContract: 'Signature pour un contrat',
		ApproveSafeMessage: 'Approbation d’un message Safe',
		AllowUnlimited: 'Autorisation de dépense',
		AllowUpTo: 'Autorisation de dépense',
		AllowAll: 'Autorisation sur toute la collection',
		AllowOnce: 'Autorisation à usage unique',
		AllowMany: 'Autorisations de dépense',
		AllowManyUnlimited: 'Autorisations de dépense',
		Revoke: 'Révocation',
		SendAsset: 'Envoi',
		SendMany: 'Envoi',
		ReceiveAsset: 'Réception',
		Swap: 'Échange',
		Order: 'Ordre',
		OrderMany: 'Ordre',
		HandControl: 'Cession du contrôle',
		NameDelegate: 'Désignation d’un délégué',
		DelegateAccount: 'Délégation du compte',
		RunCodeAs:
			'{@who|signer:Exécution de code en votre nom|observer:Exécution de code au nom de l’expéditeur}',
		CallAs: '{@who|signer:Appel en votre nom|observer:Appel au nom de l’expéditeur}',
		CallFunction: 'Appel de contrat',
		CallUnknown: 'Appel de contrat',
		Deploy: 'Déploiement',
		SignIn: 'Connexion',
		SignMessage: 'Signature d’un message',
		SignRawHash: 'Signature d’un hash brut',
		Hook: 'Hook',
		Unclear: 'Non classé',
		DescribedCall: 'Appel de contrat'
	},
	unlimited: 'sans plafond',
	labels: {
		content: 'Contenu',
		party: 'Autre partie',
		sim: '{@who|signer:Simulation|observer:Réexécution}',
		later: 'Par la suite'
	},
	role: {
		Spender: 'Bénéficiaire',
		Operator: 'Opérateur',
		Recipient: 'Destinataire',
		Via: 'Via',
		Site: 'Site',
		contract: 'Contrat',
		to: 'Vers'
	},
	sender: {
		signer: '{@who|signer:Signataire|observer:Expéditeur}',
		smartAccount: 'Compte intelligent'
	},
	noSender: {
		signer:
			'{@who|signer:La demande n’indique aucun signataire|observer:La demande n’indique aucun expéditeur}',
		smartAccount: 'La demande n’indique aucun compte intelligent'
	},
	unknownCall: 'une fonction non reconnue',
	identifying: 'Identification…',
	call: 'Appel de la fonction {fn}',
	batchTitle: '{n|one:{n} appel|many:{n} d’appels|other:{n} appels}, dans cet ordre',
	callN: 'Appel {n}',
	you: '{@who|signer:vous|observer:l’expéditeur}',
	expired: 'expirée ({time})',
	neverExpires: 'n’expire jamais',
	until: 'jusqu’au {time}',
	delegationStays: [
		'L’appel échoue, mais la délégation prend quand même effet: le compte exécute désormais le code du contrat',
		'',
		'L’appel échoue, mais la délégation prend quand même effet: le compte exécute désormais le code de l’adresse à laquelle il est délégué'
	],
	callPlain: 'Appel',
	authored: 'le texte même de l’auteur du descripteur',
	callAccount:
		'{named|true:Appel de la fonction {fn} du compte intelligent|false:Appel du compte intelligent}',
	claimMark: 'auto-déclaré',
	claimTitle: 'le symbole que le jeton se donne lui-même (son symbol()), pas celui d’une liste',
	claimSay:
		'Auto-déclaré: le contrat du jeton indique lui-même ce symbole (son symbol()); aucune des listes consultées ne contient cette adresse. N’importe quel contrat peut se donner ce symbole.',
	implementationPoint:
		'Une fois la transaction exécutée, {account} remplace son implémentation par {implementation}: dès lors, ce code s’exécute en tant que compte et le contrôle, avec tout ce qu’il détient.',
	signerDelegated: [
		'{@who|signer:Votre compte exécute actuellement le code du contrat|observer:Le compte de l’expéditeur exécute actuellement le code du contrat}',
		'(délégation EIP-7702)'
	],
	failFee:
		'{@who|signer:Envoyée telle quelle, elle échoue, mais ses frais de réseau sont quand même payés|observer:Une nouvelle transaction avec cet appel échouerait, mais ses frais de réseau seraient quand même payés}',
	lowBitsYou:
		'{@who|signer:vous (les 20 derniers octets de ce nombre sont votre adresse)|observer:l’expéditeur (les 20 derniers octets de ce nombre sont son adresse)}',
	amountPending: 'montant en attente: le jeton concerné dépend du réseau',
	refusedUndetermined:
		'Non déterminé: la simulation a refusé cette demande, et rien de ce qui s’est exécuté après le refus n’est pris en compte',
	precompile:
		'L’adresse {address} est le précompilé {name}: du code intégré au protocole s’y exécute, et aucun autre code ne pourra jamais y être déployé',
	laterNoCodeAt: `n’a pas de code sur cette chaîne au bloc lu. ${NO_CODE_TAIL}`,
	unresolved: 'unités non déterminées · valeur brute {raw}',
	fieldWarning:
		'{kind|Other:la note du descripteur: {code}|UnknownAddress:le nom de l’adresse n’a pas été résolu|UnknownToken:le jeton n’a pas été reconnu|UnknownChain:la chaîne n’a pas été reconnue|UnknownEncoding:l’encodage n’a pas été reconnu|UnknownNftCollection:la collection NFT n’a pas été reconnue|UnknownBlock:le bloc n’a pas été reconnu|other:{raw}}',
	laterNoCode: `Une adresse que désigne cette autorisation n’a pas de code sur cette chaîne au bloc lu. ${NO_CODE_TAIL}`,
	cleaning: {
		removed: 'caractères retirés (invisibles ou inversant le sens d’écriture): {chars}',
		cut: 'tronqué après {n} caractères',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;

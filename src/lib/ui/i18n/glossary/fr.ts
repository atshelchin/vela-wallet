/**
 * Le glossaire de la vue simple : un terme est souligné en pointillé là où il apparaît dans la vue
 * simple, et un appui ouvre sur place deux lignes à son sujet. `forms` donne les façons dont il
 * s’écrit dans le texte (les plus longues d’abord, mot entier, sans tenir compte de la casse) ;
 * `say` dit ce que c’est et ce que cela permet, sans jugement ni conseil. Mêmes clés que en.ts.
 */
import type { Glossary } from './types.ts';

export const glossaryFr: Glossary = {
	allowance: {
		forms: [
			'autorisations de dépense',
			'autorisation de dépense',
			'autorisations',
			'autorisation',
			'autorisez',
			'autorise'
		],
		say: 'Permet à une autre adresse de transférer l’un de vos jetons sans vous redemander votre accord. Elle reste valable jusqu’à ce qu’elle soit épuisée, qu’elle expire ou que vous la révoquiez.'
	},
	unlimited: {
		forms: ['sans plafond de montant', 'sans plafond', 'illimitées', 'illimitée', 'illimité'],
		say: 'L’autorisation n’a pas de plafond de montant\u00a0: tout ce que vous détenez de ce jeton, maintenant ou plus tard, peut être transféré.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Un contrat d’Uniswap qui centralise les autorisations. Les applications vous demandent de l’autoriser une fois, puis d’autres peuvent transférer des jetons par son biais avec une signature.'
	},
	signature: {
		forms: ['signatures', 'signature', 'signez', 'signer'],
		say: 'L’approbation d’un contenu par votre clé. Une signature n’a pas besoin d’être publiée sur la blockchain, mais quiconque la détient peut s’en servir pour faire ce qu’elle dit.'
	},
	contract: {
		forms: ['contrats', 'contrat'],
		say: 'Un programme sur la blockchain. Ce qu’il fait dépend de son code\u202f; son nom n’est que celui qu’il se donne.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'Un contrat qui conserve l’adresse d’un autre code et exécute ce code à chaque appel. Celui qui le gère peut changer cette adresse\u00a0: le contrat peut donc se comporter autrement plus tard.'
	},
	hook: {
		forms: ['hooks', 'hook'],
		say: 'Un appel supplémentaire attaché à un ordre CoW, exécuté automatiquement avant ou après l’échange. Ce qu’il fait dépend du contrat qu’il appelle.'
	},
	simulation: {
		forms: ['simulation', 'simulée', 'simulé'],
		say: 'La demande exécutée d’abord sur une copie de l’état actuel de la blockchain, pour voir ce qui se passe. La blockchain peut avoir changé au moment de l’envoi.'
	},
	order: {
		forms: ['ordres', 'ordre'],
		say: 'Une offre d’échange signée\u00a0: ce que vous donnez et le minimum que vous recevez en retour. Quelqu’un d’autre peut l’exécuter jusqu’à sa date limite.'
	},
	settlement: {
		forms: ['contrat de règlement', 'règlement'],
		say: 'Le contrat qui exécute un ordre\u00a0: il prend ce que vous donnez et verse ce que vous recevez en retour.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'Le contrat par lequel UniswapX exécute les ordres. Il déduit les transferts de l’ordre et vérifie votre signature.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Un portefeuille multisignature\u00a0: les actifs sont détenus par un contrat, et un nombre fixé de ses propriétaires doit donner son accord avant tout mouvement.'
	},
	smartAccount: {
		forms: ['comptes intelligents', 'compte intelligent'],
		say: 'Un compte contrôlé par le code d’un contrat. La façon dont il exécute une opération dépend de son propre code.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'Le contrat d’entrée commun aux comptes intelligents. Les bundlers lui remettent des opérations utilisateur\u202f; il vérifie chacune, puis l’exécute.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Exécute le code d’un autre contrat comme l’appelant, avec ses droits et actifs. Un Safe groupe ainsi ses appels via MultiSend\u202f; vers un autre code, il lui donne le contrôle total du Safe.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Une évolution du protocole Ethereum qui permet à un compte ordinaire d’exécuter le code d’un contrat. Une fois en place, ce code peut disposer de ce que le compte détient.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Un numéro à usage unique attaché à chaque signature ou transaction. Un numéro déjà utilisé ne peut pas resservir\u00a0: la même signature ne peut donc pas être rejouée.'
	},
	deadline: {
		forms: ['date limite', 'date de fin'],
		say: 'Le dernier moment où une signature ou un ordre peut être utilisé. Passé ce moment, la blockchain le refuse.'
	},
	minimum: {
		forms: ['minimum accepté', 'minimum'],
		say: 'Le plus petit montant que vous acceptez en retour d’un échange. Si le prix varie, l’échange a quand même lieu tant que vous recevez au moins ce montant.'
	},
	quote: {
		forms: ['cotation', 'coté'],
		say: 'L’estimation de ce que rapportera l’échange, calculée par l’application et inscrite dans la demande. Ce n’est pas une promesse.'
	},
	gas: {
		forms: ['frais de réseau', 'gas', 'frais'],
		say: 'Ce que le réseau facture pour exécuter une transaction, payé en ETH (ou dans la monnaie native du réseau).'
	},
	source: {
		forms: ['code source', 'sources'],
		say: 'Le code d’un contrat tel que ses auteurs l’écrivent. On ne peut lire ce que fait le contrat que si ce code est publié et correspond au code présent sur la blockchain.'
	},
	descriptor: {
		forms: ['descripteur'],
		say: 'Un fichier (ERC-7730) qui décrit comment un portefeuille doit présenter l’appel d’un contrat. C’est la présentation voulue par son auteur, pas une déduction tirée du code.'
	},
	explorer: {
		forms: ['explorateur de blocs', 'explorateur'],
		say: 'Un site qui affiche les adresses, les transactions et les contrats de la blockchain (Etherscan, Blockscout). Ce qu’il indique n’engage que lui.'
	},
	block: {
		forms: ['blocs', 'bloc'],
		say: 'Un lot de transactions ajouté à la blockchain à quelques secondes d’intervalle. Une simulation lit l’état à un bloc donné.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'Le contrat par lequel l’application d’Uniswap fait passer les échanges. Il ne vous prélève que ce que demande l’échange que vous envoyez.'
	},
	implementation: {
		forms: ['contrat d’implémentation', 'implémentation'],
		say: 'Le code qu’exécute un compte proxy (un Safe, un contrat évolutif). Qui le définit décide de ce que fait le compte, avec tout ce qu’il détient.'
	},
	delegate: {
		forms: ['du délégué', 'au délégué', 'le délégué', 'un délégué', 'son délégué', 'Délégué'],
		say: 'Une adresse autorisée à agir pour un compte au sein d’un protocole (emprunter, racheter, déplacer des positions), dans la mesure où le code de ce protocole le permet.'
	},
	attested: {
		forms: ['non attesté', 'attesté'],
		say: 'Attesté\u00a0: un auditeur en qui vous avez confiance cautionne le descripteur par une signature (ERC-8176). Non attesté\u00a0: n’importe qui a pu le publier\u202f; c’est l’affirmation de son auteur.'
	},
	selector: {
		forms: ['sélecteur de fonction', 'sélecteur'],
		say: 'Les 4 premiers octets d’un appel, qui désignent la fonction. Des fonctions différentes peuvent avoir le même\u202f; un nom tiré de lui seul est donc une supposition.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Un service public qui conserve le code source publié des contrats, comparé au code présent sur la blockchain.'
	},
	abi: {
		forms: ['ABI'],
		say: 'La liste des fonctions d’un contrat et de leurs arguments, qui sert à lire un appel. Elle accompagne le code source publié.'
	}
};

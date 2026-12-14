/**
 * La vue simple en français : les légendes autour du schéma, le sélecteur de réseau, les écrans
 * d’erreur et les outils. Les phrases elles-mêmes viennent du résumé du cœur
 * (src/lib/brief/words.fr.ts). Les termes du glossaire (autorisation de dépense, signature,
 * simulation, contrat…) sont ceux de glossary/fr.ts, pour que le soulignement les retrouve.
 * Texte affiché tel quel : les espaces insécables avant « : ; ! ? » et dans « » y sont écrites ;
 * seul `arrayItems` est un gabarit (sayIn), sans espace de ponctuation à la main.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';
import { pluralFor } from '../format.ts';

const p = pluralFor('fr');
/** En français, 0 et 1 sont au singulier : `count` choisit la forme (« 1 000 000 de… » compris). */
const n = (k: number, one: string, other: string, many = `de ${other}`) =>
	p.count(k, { one, many, other });

export const simpleFr: SimpleMessages = {
	code: 'fr',
	mode: { label: 'Vue', simple: 'Simple', pro: 'Détaillée' },
	// Après un nombre : « 0,5 ETH (monnaie native de ce réseau) » ; sans réseau, « 0,5 en monnaie native ».
	native: (s) => (s ? `${s} (monnaie native de ce réseau)` : 'en monnaie native'),
	nativeAlone: 'monnaie native',
	/** An array argument by its length ("3 items"). */
	arrayItems: (k) =>
		sayIn('fr', '{n|=0:vide|one:{n} élément|many:{n} d’éléments|other:{n} éléments}', { n: k }),
	tokenPending: 'un jeton (lecture de son nom en cours)',
	kindPlain: {
		Transaction: 'Transaction',
		'Typed data (EIP-712)': 'Message à signer',
		'Message (personal_sign)': 'Message à signer',
		'Raw signature (eth_sign)': 'Message à signer',
		'ERC-4337 user operation': 'Opération de compte intelligent',
		'Batch of calls (EIP-5792)': 'Lot d’appels',
		'EIP-7702 authorization': 'Autorisation EIP-7702'
	},
	backToSimple: 'Revenir à la vue simple',
	safeLater: {
		revoke:
			'Signer ne change rien en soi\u202f; une fois que le Safe l’exécute, l’autorisation est retirée.',
		grant:
			'Signer ne change rien en soi\u202f; l’autorisation prend effet une fois que le Safe l’exécute.',
		control:
			'Signer ne change rien en soi\u202f; le contrôle est transféré une fois que le Safe l’exécute.',
		moves:
			'Signer ne change rien en soi\u202f; les actifs sont transférés une fois que le Safe l’exécute.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Cette signature a expiré${d ? ` (date limite\u00a0: ${d})` : ''}\u00a0: dans l’état actuel de la blockchain, cette signature ne peut plus servir.`,
		nonceUsed:
			'Le nonce de cette signature a déjà été utilisé\u00a0: dans l’état actuel de la blockchain, cette signature ne peut plus servir.',
		// La raison du cœur est technique : elle est dite, en clair, dans « Points d’attention ».
		notYet: (why) =>
			why
				? `Cette signature ne prend pas encore effet\u00a0: ${why}.`
				: 'Cette signature ne prend pas encore effet.',
		ignored: () =>
			'Le réseau ignorerait cette délégation\u00a0: elle ne prendrait pas effet (la raison figure plus bas).',
		reasons: {
			NoApprovalToPermit2: 'le signataire n’a pas autorisé Permit2 pour ce jeton',
			NoApprovalToConduit: 'ce qu’elle donne n’est pas autorisé pour Seaport (ou son conduit)',
			NotOwner: 'le signataire ne possède pas ces éléments',
			EarlierNonce: 'une signature portant un nonce antérieur n’a pas encore été utilisée'
		},
		was: ' Ce qu’elle dit\u00a0: ',
		ifEffective: ' Si elle prenait effet\u00a0: ',
		caption: {
			Expired: 'expirée\u00a0: ne peut plus être utilisée',
			NonceUsed: 'nonce utilisé\u00a0: ne peut plus être utilisée',
			NotYetEffective: 'ne prend pas encore effet',
			Ignored: 'ignorée par le réseau'
		}
	},
	skipped: (w) =>
		({
			simulated:
				'Aucune simulation n’a été exécutée cette fois (la raison figure dans la vue détaillée).',
			read: 'Rien n’a été lu sur la blockchain cette fois (la raison figure dans la vue détaillée).',
			checked:
				'Le contrat n’a pas été vérifié cette fois (la raison figure dans la vue détaillée).',
			rendered:
				'Aucun descripteur de portefeuille n’a été utilisé cette fois (la raison figure dans la vue détaillée).'
		})[w],
	moreItems: (k) =>
		p.form(k, {
			one: `${p.number(k)} autre élément dans cette demande`,
			many: `${p.number(k)} d’autres éléments dans cette demande`,
			other: `${p.number(k)} autres éléments dans cette demande`
		}),
	fewer: 'Afficher moins',
	watch: 'Points d’attention',
	moreArgs: (k) =>
		p.form(k, {
			one: `${p.number(k)} autre argument`,
			many: `${p.number(k)} d’autres arguments`,
			other: `${p.number(k)} autres arguments`
		}),
	watchMore: (k) => `${p.number(k)} de plus`,
	means: 'Ce que cela signifie',
	unsure: (k) =>
		p.form(k, {
			one: `${p.number(k)} point qu’Elume n’a pas pu déterminer`,
			many: `${p.number(k)} de points qu’Elume n’a pas pu déterminer`,
			other: `${p.number(k)} points qu’Elume n’a pas pu déterminer`
		}),
	checking: 'Vérification en cours\u00a0: ceci peut changer.',
	howKnown: 'Comment Elume le sait-il\u202f?',
	failsCaption: 'N’aura pas lieu',
	unglossedUnknown: (k) =>
		k === 1
			? 'L’un d’eux n’a pas encore de formulation en clair\u00a0: voir la vue détaillée'
			: `${p.number(k)} d’entre eux n’ont pas encore de formulation en clair\u00a0: voir la vue détaillée`,
	signingMovesNothing: 'signer ceci ne transfère, en soi, aucun actif',
	noBrief:
		'Cet enregistrement n’a pas de lecture en clair\u00a0: le moteur n’en produisait pas encore lorsqu’il a été réalisé.',
	unglossed: (k) =>
		p.form(k, {
			one: `${p.number(k)} autre constat qu’Elume ne sait pas encore formuler en clair`,
			many: `${p.number(k)} d’autres constats qu’Elume ne sait pas encore formuler en clair`,
			other: `${p.number(k)} autres constats qu’Elume ne sait pas encore formuler en clair`
		}),
	raw: {
		raw: 'Demande brute',
		reading: 'Lecture d’Elume',
		label: 'Afficher',
		formatted: 'Telle que collée, mise en forme pour la lecture',
		expand: 'Déplier',
		collapse: 'Replier',
		copy: 'Copier la demande',
		typed: 'Message structuré, déplié',
		typedNote:
			'Le même message, seulement réindenté pour la lecture\u00a0: le texte du message structuré contenu dans params, analysé puis réécrit.',
		copyTyped: 'Copier le message structuré'
	},
	legend: {
		solid: 'trait plein\u00a0: se produit quand la transaction est incluse',
		dashed: 'pointillés\u00a0: peut se produire plus tard'
	},
	flow: {
		label: 'Qui reçoit quoi',
		you: 'Vous',
		yourAccount: 'Votre compte',
		yourAsset: (s) => `Vos ${s}`,
		ownedAsset: (o, s) => `${s} du compte ${o}`,
		someone: 'Quelqu’un',
		anyone: 'Quiconque exécute l’ordre',
		newContract: 'Nouveau contrat',
		canUse: 'peut dépenser',
		unlimited: 'illimité',
		upTo: (a) => `jusqu’à ${a}`,
		forever: 'sans date de fin',
		until: (d) => `jusqu’au ${d}`,
		once: 'une fois',
		control: 'contrôle',
		signIn: 'connexion',
		signature: 'signature',
		call: 'appel',
		deploy: 'déploiement',
		revoke: 'accès retiré',
		about: 'environ',
		atLeast: 'au moins',
		nothingMoves: 'Rien ne quitte votre portefeuille quand vous signez.',
		nothingMovesAccount: 'Rien ne quitte ce compte quand la transaction s’exécute.',
		hookBefore: 'avant l’échange',
		hookAfter: 'après l’échange',
		runsCode: 'exécute ce code en son propre nom',
		items: (k, c) =>
			`${n(k, 'élément', 'éléments')}${c ? ` (${n(c, 'collection', 'collections')})` : ''}`,
		knownCaption: {
			listed: 'code conforme à la version publiée',
			differs: 'code différent de celui répertorié',
			source: 'nom tiré de son code source',
			unnamed: 'Elume ne connaît pas cette adresse'
		}
	},
	network: {
		ask: 'Cette demande n’indique aucun réseau\u00a0: choisissez-en un pour la simuler',
		anyChain:
			'Cette autorisation a l’ID de chaîne 0\u00a0: elle est valable sur tous les réseaux où le nonce du compte correspond. Choisissez le réseau sur lequel la simuler',
		more: 'Plus de réseaux',
		fewer: 'Moins',
		other: 'Autre',
		chainId: 'ID de chaîne',
		rpc: 'URL du RPC (facultatif)',
		run: 'Simuler',
		last: (name) => `Dernier utilisé\u00a0: ${name}`,
		useLast: (name) => `Simuler sur le réseau ${name}`,
		change: 'Changer',
		chosen: (name) => `Réseau que vous avez choisi\u00a0: ${name}`,
		linked: (name) => `Réseau défini par le lien que vous avez ouvert\u00a0: ${name}`,
		recorded: (name) => `Réseau enregistré\u00a0: ${name}`,
		badChain: 'L’ID de chaîne doit être un nombre',
		search: 'Rechercher un réseau par nom ou par ID de chaîne',
		noMatch: 'Aucun réseau de ce nom\u202f; saisissez son ID de chaîne ci-dessous',
		notListed:
			'Absent de la liste\u202f? Saisissez l’ID de chaîne du réseau (les paramètres réseau de votre portefeuille l’indiquent).',
		loading:
			'Chargement de la liste complète des réseaux\u202f; les réseaux intégrés à Elume sont déjà disponibles dans la recherche.',
		unreachable:
			'La liste complète des réseaux n’a pas pu être chargée\u00a0: la recherche ne porte donc que sur les réseaux intégrés à Elume. Pour tout autre réseau, saisissez son ID de chaîne ci-dessous.',
		closest: 'Aucun réseau ne porte exactement ce nom\u202f; les plus proches\u00a0:',
		testnet: 'réseau de test',
		notRuled: (name) =>
			`Elume n’a pas de règles propres pour le réseau ${name}\u00a0: la simulation s’exécute selon les règles actuelles d’Ethereum et l’indique.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Cette demande est tronquée ou abîmée',
				body:
					'Elle commence comme une demande copiée depuis un portefeuille, mais elle ne peut pas être lue jusqu’au bout. Copiez-la de nouveau en entier.',
				whole: false
			},
			'Not a request': {
				title: 'Ce n’est pas une demande',
				body: 'Elume lit une transaction ou une demande de signature copiée depuis un portefeuille (au format JSON).',
				whole: false
			},
			'Not a signature request': {
				title: 'Cette méthode ne demande aucune signature',
				body: 'Elle ne vous demande ni de signer ni d’envoyer quoi que ce soit. Elume lit les transactions, les signatures de messages structurés, les messages et les opérations utilisateur.'
			},
			'Malformed parameters': {
				title: 'Les paramètres sont inutilisables',
				body: 'La méthode est reconnue, mais ses paramètres sont incomplets ou mal formés.'
			},
			'Not a request Elume reads': {
				title: 'Elume ne reconnaît pas cet objet',
				body: 'Il n’a pas de «\u202fmethod\u202f» et ne ressemble ni à une transaction, ni à un lot d’appels (wallet_sendCalls), ni à un message structuré EIP-712, ni à une opération utilisateur, ni à une transaction Safe exportée.',
				whole: false
			},
			'This batch of calls cannot be read': {
				title: 'Ce lot d’appels ne peut pas être lu',
				body: 'Il ressemble au lot d’appels d’un portefeuille (wallet_sendCalls), mais l’une de ses parties est incorrecte.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Cet objet peut se lire de plusieurs façons',
				body: 'Il n’indique pas de quel type de demande il s’agit et correspond à plusieurs formats\u00a0: Elume ne devine donc pas. Collez la demande complète, avec sa «\u202fmethod\u202f».'
			},
			'Calldata only': {
				title: 'Ce ne sont que des données d’appel',
				body: 'Il manque le contrat auquel elles sont envoyées. Ajoutez cette adresse et Elume les lit comme une transaction\u202f; ajoutez aussi le signataire pour la simuler.',
				whole: false
			},
			'A raw transaction': {
				title: 'C’est une transaction brute déjà signée',
				body: 'Les transactions brutes signées ne peuvent pas encore être lues. Collez plutôt les données de la transaction copiées depuis le portefeuille (JSON).'
			}
		},
		original: 'Détails (texte d’origine d’Elume)',
		to: 'Envoyé à (adresse du contrat)',
		from: 'Signataire (facultatif, pour simuler)',
		wrap: 'Lire comme une transaction',
		badAddress: 'Une adresse s’écrit 0x suivi de 40 chiffres hexadécimaux',
		example: 'Voir un exemple',
		selector: (s) => `Elles commencent par le sélecteur de fonction ${s}.`,
		arg: (k) => `argument ${p.number(k)}`,
		decoded: (sig, from) =>
			`Selon ${from}, elles se lisent comme ${sig} (sans le contrat auquel elles sont envoyées, ce qu’elles font réellement n’est pas connu)\u00a0:`,
		standing: {
			Reproduced: 'le code source du contrat, reproduit ici',
			Channel: 'l’interface publiée du contrat',
			Database: 'une base de signatures (le même sélecteur peut correspondre à une autre fonction)',
			ListedCode: 'le code d’un protocole répertorié par Elume'
		},
		notRequest: {
			address: {
				title: 'C’est une adresse, pas une demande',
				body: 'Une adresse seule ne contient rien à signer\u00a0: il n’y a donc rien à lire ici.'
			},
			key: {
				title: 'Cela ressemble à une clé privée',
				body: 'Ce sont 64 chiffres hexadécimaux sans 0x, la forme sous laquelle une clé privée s’affiche. Si c’est une clé privée, ne la collez nulle part, ici compris\u00a0: qui la détient contrôle le compte. Elume n’en demande jamais, et n’a envoyé ceci nulle part.',
				lookup: 'C’est un hash de transaction\u00a0: le rechercher'
			},
			oddHex: {
				title: 'Cet hexadécimal est tronqué',
				body: 'Il compte un nombre impair de chiffres hexadécimaux, alors que chaque octet en prend deux\u00a0: une partie manque. Copiez-le de nouveau en entier.'
			},
			text: {
				title: 'C’est du texte, pas une demande copiée depuis un portefeuille',
				body: 'Si un site vous demande de signer ce texte comme message, Elume peut le lire comme ce message.',
				signer: 'Le compte appelé à signer (votre adresse)',
				signerNamed: 'Le texte nomme cette adresse\u202f; changez-la si la signature est demandée à un autre compte.',
				inspect: 'L’analyser comme message à signer',
				developers:
					'Pour les développeurs\u00a0: ce n’est ni du JSON, ni de l’hexadécimal, ni un hash de transaction, ni un lien d’explorateur.'
			},
			reads:
				'Elume lit une demande copiée depuis un portefeuille, un hash de transaction (0x et 64 chiffres hexadécimaux) ou le lien d’une transaction sur un explorateur de blocs.'
		}
	},
	glossary: { close: 'Fermer', terms: 'Termes présents ici\u00a0:' },
	copyJson: 'Copier le JSON du rapport',
	block: (b) => `État après le bloc ${b}`,
	blockBefore: (b, i, parent) =>
		i === 0
			? `État juste avant la première transaction du bloc ${b}${parent ? `\u202f; bloc parent ${parent}` : ''}`
			: `État juste avant la transaction ${p.number(i + 1)} (index ${p.number(i)}) du bloc ${b}${parent ? `\u202f; bloc parent ${parent}` : ''}`,
	jsonCopied: 'Copié',
	jsonWhat: 'le JSON du rapport'
};

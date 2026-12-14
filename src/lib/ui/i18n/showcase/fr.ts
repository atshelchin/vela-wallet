/**
 * Les textes de la vitrine en français : la page d’accueil, /cases, /scan et la fenêtre Lumen Code.
 * Mêmes clés que en.ts (showcase.spec.ts le vérifie). Les faits de chaque incident (ce qui s’est
 * passé, la perte, le nom) ne font que reformuler le texte de l’enregistrement de l’incident
 * (fixture), sans rien ajouter ni retrancher ; rien ici ne juge une demande. Texte affiché tel
 * quel : les espaces insécables avant « : ; ! ? » et dans « » y sont écrites.
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('fr').format(n);
/** Une seule convention horaire pour toute la page (#lib/format/time.ts). */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'fr');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)} ${bytes < 2 ? 'octet' : 'octets'}`
		: `${new Intl.NumberFormat('fr', { maximumFractionDigits: 1 }).format(bytes / 1024)} Kio`;
const plural = (n: number, one: string, other: string) =>
	`${num(n)} ${new Intl.PluralRules('fr').select(n) === 'one' ? one : other}`;

const NO_MODEL =
	'Elume n’a pas de modèle propre pour cet appel\u00a0: la carte emprunte son titre au descripteur ERC-7730 publié par';
const SAID_SO = 'le signale, et affiche la simulation à côté.';

export const showcaseFr: ShowcaseMessages = {
	nav: { cases: 'Cas' },

	landing: {
		what: 'Voir, en clair, ce que votre portefeuille vous demande de signer.',
		scan: 'Scanner',
		scanHint: 'Recevoir une demande affichée sur l’écran d’un autre appareil',
		privacy:
			'Sans connexion au portefeuille ni clé\u202f; Analyser envoie les adresses de la demande pour lire la blockchain',
		dataLink: 'Où vont les données',
		howTitle: 'Comment ça marche',
		steps: [
			'Copiez la demande depuis votre portefeuille',
			'Collez-la ou scannez-la',
			'Voyez ce qu’elle fait'
		],
		principle:
			'Constats, simulations, déclarations et interprétations restent distincts\u202f; aucun verdict sur la sécurité.',
		examplesTitle: 'Exemples',
		examples: [
			['send-usdc', 'Envoyer des USDC'],
			['uniswap-swap', 'Échanger sur Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Tous les cas',
		shelfIncidents: 'Incidents passés',
		shelfEveryday: 'Opérations courantes'
	},

	cases: {
		metaTitle: 'Cas · Elume',
		description:
			'Des incidents de signature connus et des opérations courantes\u00a0: la demande brute en regard de la lecture d’Elume, d’après des rapports enregistrés.',
		title: 'Cas',
		lede: 'De vraies demandes de signature, chacune avec la lecture enregistrée d’Elume. Tout ce qui est fictif est signalé comme exemple.',
		filters: 'Afficher',
		filter: { everyday: 'Courantes', incident: 'Incidents' },
		open: 'Ouvrir',
		example: 'Exemple fictif',
		/** Le nom accessible d’une carte : son titre, le badge d’exemple, sa ligne et sa date, séparés. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}\u00a0: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Tous les cas'
	},

	case: {
		metaTitle: (title: string) => `${title} · Cas Elume`,
		recordingTitle: 'Cet enregistrement',
		rawTitle: 'La demande telle que signée',
		rawSub:
			'Exactement ce qui a été soumis à la signature du portefeuille. La façon dont un portefeuille donné l’a affiché n’est pas enregistrée ici.',
		rawVerbatim: 'Telle que signée',
		rawUnfold: 'Afficher toute la demande',
		rawFold: 'Replier',
		rawUnfolded: 'Message structuré, déplié',
		rawUnfoldedNote:
			'Le même message, seulement réindenté pour la lecture\u00a0: params[1] analysé puis réécrit.',
		elumeTitle: 'Ce que montre Elume',
		elumeSub:
			'Enregistré pour s’ouvrir instantanément\u202f; «\u202fRéexécuter sur le même bloc\u202f» le relance maintenant, en lisant la blockchain en direct.',
		mode: 'Vue',
		simple: 'Simple',
		pro: 'Détaillée',
		sourcesTitle: 'Sources et détails',
		happenedTitle: 'Ce qui s’est passé',
		usedForTitle: 'Sert à\u00a0:',
		/** Après un libellé en gras terminé par deux-points. */
		labelGap: ' ',
		fields: {
			date: 'Date',
			who: 'Incident',
			chain: 'Chaîne',
			loss: 'Perte',
			noLoss: 'Non indiquée dans l’enregistrement de l’incident',
			sources: 'Sources',
			tx: 'Transaction',
			attribution: 'Rattachée à l’incident par'
		},
		attribution: {
			published: 'une source qui a publié la transaction, confirmée sur la blockchain',
			matched:
				'sa date, ses jetons et ses montants, qui correspondent\u202f; aucune source n’a publié cette transaction',
			weak: 'seulement son mois, son jeton, son type et son ordre de grandeur\u202f; aucune source n’a publié cette transaction'
		} as Record<string, string>,
		readingShows: 'La lecture d’Elume montre\u00a0:',
		readingMissing: (titles: string[]) =>
			`Absent de cette lecture enregistrée\u00a0: ${titles.map((t) => `«\u202f${t}\u202f»`).join(', ')}.`,
		readingNote:
			'Ces lignes ont été choisies après coup. Une nouvelle attaque peut reposer sur autre chose, et des demandes ordinaires peuvent afficher les mêmes lignes\u00a0: Elume décrit, il ne juge pas.',
		devTitle: 'Pour les développeurs\u00a0: comment cette demande a été reconstituée',
		rebuild: 'Vérification de la reconstitution',
		signerNote: 'Signataire',
		notKnowable: 'Ce que la demande seule ne permet pas de savoir',
		sourceOf: 'Provenance',
		/** La ligne de provenance de l’enregistrement, dans ces mots (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`corpus de tests d’Elume (${name}${entry ? `, entrée ${entry}` : ''})`,
			examples: (note: string | null) => `exemples d’Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`transaction confirmée ${hash} (bloc ${num(block)}), reconstituée sous la forme de l’appel eth_sendTransaction envoyé par le portefeuille de son expéditeur`,
			permit2: (hash: string, block: number) =>
				`la commande PERMIT2_PERMIT de la transaction Universal Router ${hash} (bloc ${num(block)}), reconstituée sous la forme du message structuré signé par le propriétaire des jetons\u202f; la signature qu’elle contient n’est pas revérifiée ici`,
			filled: (hash: string, block: number, file: string) =>
				`exécuté dans la transaction ${hash} (bloc ${num(block)}), selon ${file}`,
			join: (a: string, b: string) => `${a}\u202f; ${b}`
		},
		constructed:
			'Un exemple construit pour le corpus, et non une demande observée sur la blockchain.',
		recorded: (when: string) => `Enregistré le ${dateTime(when)}`,
		/** « À propos de cet enregistrement », en clair : quand, à quel bloc, et qu’il peut être réexécuté sur le même bloc. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Ce rapport a été enregistré le ${dateTime(when)}${block != null ? `, sur la blockchain telle qu’elle était ${tx ? 'juste avant cette transaction, dans le' : 'au'} bloc ${num(block)}` : ''}. «\u202fRéexécuter sur le même bloc\u202f» vérifie de nouveau la même demande, maintenant, sur ce même bloc.`,
		techTitle: 'Détails techniques',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, exécuté comme sur le serveur (sources non compilées ici\u00a0: la vérification de la plateforme est acceptée sur parole)\u202f; limite de temps ${deadline} s, au plus ${requests} requêtes`,
		stateTx: (block: number, index: number) =>
			`état juste avant cette transaction (position ${num(index)} dans le bloc ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `état au début du bloc ${num(block)}, sans ${missing === 1 ? 'la transaction qui précède celle-ci' : `les ${num(missing)} transactions qui précèdent celle-ci`}`
				: `état au début du bloc ${num(block)}`,
		stateAfter: (block: number) => `état après le bloc ${num(block)}`,
		stateNone: 'aucun état de la blockchain n’a été lu',
		contractsNow:
			'Les détails des contrats dans cette lecture (noms, sources, code qu’exécute un proxy) ont été lus sur la blockchain telle qu’elle est aujourd’hui, et non à ce bloc.',
		notIncidentPosition: 'pas la position propre à l’incident',
		aboutRecording: 'À propos de cet enregistrement',
		whyNoTx: (method: string, chain: string) =>
			`Le nœud interrogé par Elume a répondu null à ${method} pour cette transaction sur la chaîne ${chain}\u00a0: l’état juste avant elle n’a donc pas pu être lu\u202f; le cas a été enregistré sur l’état au début de son bloc.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Les nœuds sollicités pour tracer ce bloc n’ont pas pu le faire${hosts.length ? ` (${hosts.join(', ')})` : ''}\u00a0: ${n === 1 ? 'la transaction antérieure du bloc n’est donc pas appliquée' : `les ${num(n)} transactions antérieures du bloc ne sont donc pas appliquées`} à cet état.`,
		whyOther:
			'La position propre à l’incident n’a pas pu être utilisée\u202f; la raison donnée par le moteur figure ci-dessous.',
		original: 'Texte d’origine du moteur',
		engine: 'Moteur',
		runLive: 'Réexécuter sur le même bloc',
		runLiveHint:
			'Simule de nouveau la même demande, maintenant, en lisant la blockchain en direct au même bloc (juste avant la même transaction), et non à partir de cet enregistrement.',
		showCode: 'Envoyer vers un autre appareil',
		copyRequest: 'Copier la demande',
		copied: 'Copié',
		notRecorded: 'Ce cas n’a pas encore de rapport enregistré.',
		failed: (why: string) => `Le rapport enregistré n’a pas pu être lu\u00a0: ${why}`
	},

	scan: {
		metaTitle: 'Scanner une demande · Elume',
		description:
			'Recevez une demande de signature depuis un autre écran grâce à Lumen Code, puis analysez-la. L’image de la caméra ne quitte jamais cette page.',
		title: 'Scanner une demande',
		back: 'Retour',
		lede: 'Dirigez la caméra vers le code qu’affiche un autre appareil. L’image n’est lue que dans cette page et n’est jamais envoyée.',
		privacyTitle: 'Avant l’ouverture de la caméra',
		privacy: [
			'Votre navigateur va demander l’accès à la caméra. Elume ne s’en sert que pour lire le code sur l’autre écran.',
			'Tout est décodé dans cette page. Aucune image ni aucun octet de la demande n’est envoyé où que ce soit.',
			'Le texte reçu vous est d’abord montré. Rien n’est analysé tant que vous ne l’avez pas demandé.'
		],
		start: 'Ouvrir la caméra',
		fromFile: 'Utiliser un fichier vidéo',
		fromFileHint:
			'Un enregistrement d’écran d’un Lumen Code, ou une vidéo de ce code filmée au téléphone.',
		stop: 'Arrêter',
		again: 'Scanner à nouveau',
		starting: 'Ouverture de la caméra…',
		aim: 'Dirigez la caméra vers le code. Gardez-le entièrement dans le cadre\u202f; approchez-vous plutôt que d’incliner l’appareil.',
		seen: 'Code détecté\u00a0: réception…',
		notSeen: 'Recherche d’un code…',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} paquets sur environ ${num(need)}`
				: `${plural(got, 'paquet', 'paquets')}, taille totale encore inconnue`,
		percent: (p: number) => `${num(p)} %`,
		restarted:
			'Le fichier n’a pas passé la vérification\u00a0: le transfert a donc recommencé de lui-même (c’est rare).',
		stats: (frames: number, ms: number) =>
			`${plural(frames, 'image lue', 'images lues')} · ${num(ms)} ms chacune`,
		denied:
			'L’accès à la caméra n’a pas été autorisé. Autorisez-la dans les paramètres du site de votre navigateur, ou utilisez une vidéo enregistrée.',
		noCamera: 'Aucune caméra n’a été trouvée. Utilisez plutôt une vidéo enregistrée.',
		unsupported:
			'Ce navigateur ne peut pas ouvrir de caméra ici (la page doit être servie en https ou sur localhost). Utilisez plutôt une vidéo enregistrée.',
		failedCamera: (why: string) => `La caméra n’a pas pu être ouverte\u00a0: ${why}`,
		receivedTitle: 'Reçu',
		receivedLede:
			'Voici exactement ce qui a été reçu. Vérifiez qu’il s’agit bien de la demande que vous vouliez envoyer, puis analysez-la.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · envoyé sous le nom «\u202f${name}\u202f»` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `chaîne ${chain}` : '', at ? `état à ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Analyser cette demande',
		refusedTitle: 'Pas une demande de signature',
		problem: {
			empty: 'Rien n’a été reçu.',
			'too-large': (bytes: number) =>
				`L’expéditeur a annoncé ${kib(bytes)}\u202f; une demande ne peut pas dépasser 1 Mio\u00a0: elle n’a donc pas été reçue.`,
			'not-text':
				'Ce qui a été reçu n’est pas du texte UTF-8\u00a0: ce n’est donc pas une requête JSON-RPC.',
			'not-json': 'Ce qui a été reçu est du texte, mais pas du JSON.',
			'not-request':
				'Ce qui a été reçu est du JSON, mais pas une requête JSON-RPC (pas de «\u202fmethod\u202f»).',
			method: (method: string) =>
				`«\u202f${method}\u202f» n’est pas une méthode de signature qu’Elume lit (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'La demande n’a pas de params à lire.'
		},
		helpTitle: 'Comment envoyer une demande ici',
		help: [
			'Sur un autre appareil, ouvrez un cas sur Elume et choisissez «\u202fEnvoyer vers un autre appareil\u202f».',
			'Ou ouvrez lumencode.link/send, collez le texte de la demande et affichez son code.',
			'D’un ordinateur vers un téléphone, le principe est le même\u00a0: affichez le code sur l’ordinateur et ouvrez cette page sur le téléphone.'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'Lumen Code est un protocole ouvert (MIT)\u202f; cette page utilise son récepteur de référence.'
	},

	show: {
		title: 'Afficher en Lumen Code',
		lede: 'Lumen Code transmet des données d’un écran à une caméra sous la forme d’une grille animée de cases colorées. Ouvrez elume.dev/scan sur un autre appareil et dirigez sa caméra ici\u00a0: la demande arrive sans réseau et sans compte.',
		close: 'Fermer',
		paused: 'En pause',
		pause: 'Mettre en pause',
		resume: 'Reprendre',
		size: (bytes: number) => `Envoi de ${kib(bytes)}`,
		reduced:
			'Le code est animé\u00a0: c’est ainsi qu’il transporte les données. L’animation ne tourne que tant que cette fenêtre est ouverte.',
		failed: 'Cette demande est trop volumineuse pour être affichée ici sous forme de code.'
	},

	items: {
		'bybit-2025': {
			title: 'Portefeuille à froid de Bybit',
			verb: 'Transaction Safe',
			asset: 'le Safe lui-même',
			line: 'Une transaction Safe qui fait un DELEGATECALL vers un autre contrat\u00a0: ce code s’exécute alors comme s’il était le Safe.',
			usedFor: null,
			happened:
				'Les signataires ont vu un transfert ordinaire dans une interface Safe{Wallet} compromise et ont signé une SafeTx qui faisait un DELEGATECALL vers un contrat de l’attaquant\u202f; la fonction transfer() de ce contrat a remplacé l’implémentation du Safe, et le portefeuille a été vidé.',
			loss: 'environ 1,4 à 1,5 milliard de dollars',
			name: 'Portefeuille à froid de Bybit',
			cardTitle: 'Le code d’un Safe est remplacé · Bybit 2025',
			cardLine:
				'Les signataires pensaient approuver un transfert ordinaire\u202f; la signature a permis à un autre code de prendre le contrôle de tout le portefeuille multisignature.'
		},
		'curve-dns-approve-2022': {
			title: 'Détournement du site de Curve',
			verb: 'Autoriser',
			asset: 'USDC',
			line: 'Une autorisation illimitée sur l’USDC, demandée par le site détourné du projet.',
			usedFor: null,
			happened: 'Une autorisation illimitée sur l’USDC, accordée au contrat de l’attaquant.',
			loss: 'environ 570\u202f000 dollars',
			name: 'Détournement du site de Curve (autorisation illimitée)',
			cardTitle: 'Un accès illimité à des USDC pour un inconnu · Curve 2022',
			cardLine: 'Un site détourné a demandé une autorisation illimitée.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Signature groupée Permit2 (PEPE, APU)',
			verb: 'Signer une autorisation Permit',
			asset: 'PEPE, APU',
			line: 'Une seule signature hors blockchain\u00a0: des autorisations Permit2 illimitées sur deux jetons, sans expiration.',
			usedFor: null,
			happened:
				'Un PermitBatch Permit2 avec les montants et les expirations maximaux, au profit de l’adresse du drainer. Cette adresse n’avait pas de code avant le bloc 20957741 (celui de la transaction de l’incident) et en a depuis\u00a0: au bloc parent, le rapport lit une absence de code, ce qui est exact pour cet état.',
			loss: 'environ 1,39 million de dollars',
			name: 'Hameçonnage par PermitBatch Permit2 (PEPE, APU)',
			cardTitle: 'Une signature, deux jetons accessibles pour toujours · PEPE 2024',
			cardLine:
				'Une signature hors blockchain permet à une autre adresse de transférer la totalité des deux jetons, sans date de fin.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Ordre Seaport de Kevin Rose',
			verb: 'Signer un ordre',
			asset: '{n} éléments',
			line: 'Un seul ordre Seaport qui cède {n} éléments pour presque rien.',
			usedFor: null,
			happened: 'Un seul ordre Seaport 1.1 proposant 40 NFT et du WETH pour 0,001 ETH au total.',
			loss: 'environ 1,1 à 2 millions de dollars en NFT',
			name: 'Ordre Seaport de Kevin Rose',
			cardTitle: '{n} éléments pour presque rien · Kevin Rose 2023',
			cardLine: 'Un ordre sur une place de marché cède les éléments contre presque rien en retour.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Hameçonnage via l’Instagram de Bored Ape',
			verb: 'Envoyer',
			asset: 'un NFT',
			line: 'Un simple transfert de NFT, signé depuis un lien d’hameçonnage diffusé par le compte Instagram du projet.',
			usedFor: null,
			happened: 'Les victimes ont elles-mêmes envoyé leurs NFT à l’attaquant (safeTransferFrom).',
			loss: 'environ 2,8 millions de dollars',
			name: 'Hameçonnage via l’Instagram de Bored Ape',
			cardTitle: 'Un NFT envoyé directement à un inconnu · BAYC 2022',
			cardLine: 'Un simple transfert, signé depuis un lien d’hameçonnage.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Autorisations groupées via EIP-7702',
			verb: 'Autoriser ×{n}',
			asset: '{n} jetons',
			line: 'Une transaction vers le propre compte délégué du signataire, qui exécute {n} autorisations illimitées.',
			usedFor: null,
			happened:
				'Une transaction vers le propre compte de la victime, délégué via EIP-7702 (le delegator de MetaMask), a exécuté un lot de 10 autorisations illimitées au profit d’un drainer (neuf appels approve et un increaseAllowance, chacun sur un jeton différent).',
			loss: 'environ 146\u202f000 dollars',
			name: 'Hameçonnage par autorisations groupées EIP-7702',
			cardTitle: '{n} autorisations illimitées d’un coup · 2025',
			cardLine:
				'Une transaction vers le propre compte du signataire permet à un inconnu de transférer {n} jetons.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Transaction Safe',
			asset: 'un contrat du protocole',
			line: 'Une transaction Safe qui transfère la propriété du contrat PoolAddressesProvider du pool de prêt.',
			usedFor: null,
			happened:
				'Un logiciel malveillant montrait aux signataires une transaction de routine pendant que leurs portefeuilles matériels signaient une SafeTx transférant la propriété du contrat PoolAddressesProvider du pool de prêt à un contrat de l’attaquant, qui a ensuite remplacé le code du pool.',
			loss: 'environ 50 millions de dollars (BNB Chain comprise)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'La propriété d’un protocole cédée · Radiant 2024',
			cardLine:
				'Signée comme s’il s’agissait d’une transaction Safe de routine, elle cède un contrat à un nouveau propriétaire.'
		},
		'venus-update-delegate-2025': {
			title: 'Utilisateur de Venus (updateDelegate)',
			verb: 'Déléguer',
			asset: 'une position de prêt',
			line: 'Un seul appel qui permet à une autre adresse d’agir sur la position de prêt du signataire.',
			usedFor: null,
			happened:
				'Une application cliente compromise a transformé un rachat (redeem) en updateDelegate(attacker, true), ce qui a permis à l’attaquant d’emprunter sur la position et de la vider.',
			loss: 'environ 13,5 millions de dollars',
			name: 'Utilisateur de Venus (updateDelegate)',
			cardTitle: 'Un inconnu peut agir sur votre prêt · Venus 2025',
			cardLine:
				'Un seul appel permet à une autre adresse d’agir pour vous dans un protocole de prêt.'
		},
		'send-usdc': {
			title: 'Envoyer des USDC',
			verb: 'Envoyer',
			asset: 'USDC',
			line: 'Un transfert de stablecoin vers une autre adresse.',
			usedFor:
				'payer quelqu’un, ou transférer des stablecoins vers une plateforme d’échange ou un autre portefeuille.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Envoyer des ETH',
			verb: 'Envoyer',
			asset: 'ETH',
			line: 'Un simple transfert d’ETH, sans contrat.',
			usedFor: 'payer quelqu’un en ETH, ou approvisionner un autre portefeuille.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Autoriser l’USDT pour Uniswap',
			verb: 'Autoriser',
			asset: 'USDT',
			line: 'Permet au contrat d’autorisation d’Uniswap de transférer plus tard vos USDT.',
			usedFor:
				'autoriser un jeton une fois pour toutes, avant votre premier échange de ce jeton sur Uniswap et les applications similaires.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Échanger sur Uniswap',
			verb: 'Échanger',
			asset: 'USDC → USDT',
			line: 'Un échange entre deux stablecoins sur Uniswap.',
			usedFor: 'échanger un jeton contre un autre au prix du marché.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Staker des ETH avec Lido',
			verb: 'Staker',
			asset: 'ETH → stETH',
			line: 'Remet des ETH à Lido et reçoit des stETH en retour.',
			usedFor: `staker des ETH avec Lido, en recevant en retour des stETH qui représentent la mise. ${NO_MODEL} Lido DAO, ${SAID_SO}`,
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Emprunter des USDT sur Aave',
			verb: 'Emprunter',
			asset: 'USDT',
			line: 'Emprunte des USDT à Aave et enregistre ce que vous devez.',
			usedFor: `emprunter des jetons contre des actifs déposés sur Aave en collatéral. ${NO_MODEL} Aave DAO, ${SAID_SO}`,
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Un échange qui échouerait (routeur OKX)',
			verb: 'Échanger',
			asset: 'jetons',
			line: 'Il rapporterait moins que le minimum que vous avez fixé\u00a0: l’appel échouerait donc en entier.',
			usedFor:
				'échanger un jeton contre un autre par l’intermédiaire d’un contrat d’échange. La simulation montre pourquoi il échoue\u00a0: l’exécution reçoit moins que le minimum qu’exige l’appel.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Un échange qui échouerait (contrat UTB)',
			verb: 'Échanger',
			asset: 'jetons',
			line: 'L’un de ses appels de jeton échoue\u00a0: l’appel échouerait donc en entier.',
			usedFor:
				'échanger un jeton contre un autre par l’intermédiaire d’un contrat d’échange. L’exécution échoue lors d’un transfert de jeton, dont la carte cite l’erreur, et Elume ne détermine pas pourquoi ce transfert échoue.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Une autorisation signée pour Uniswap',
			verb: 'Signer une autorisation Permit',
			asset: 'un jeton',
			line: 'La signature hors blockchain qu’Uniswap demande avant un échange.',
			usedFor:
				'permettre à Uniswap de dépenser un jeton pour cet échange sans transaction d’autorisation séparée.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'Ordre UniswapX',
			verb: 'Signer un ordre',
			asset: 'USDT → WETH',
			line: 'Un ordre signé que quelqu’un d’autre exécute pour vous.',
			usedFor:
				'échanger sans payer soi-même les frais de réseau\u00a0: d’autres se font concurrence pour exécuter l’ordre.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Paiement groupé depuis un Safe',
			verb: 'Transaction Safe',
			asset: 'ETH',
			line: 'La signature d’un propriétaire sur un lot de paiements depuis un compte Safe partagé.',
			usedFor:
				'payer plusieurs personnes à la fois depuis un compte partagé, comme le font les équipes et les DAO.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Se connecter avec Ethereum',
			verb: 'Se connecter',
			asset: 'un site web',
			line: 'Un message de connexion\u00a0: ni transaction, ni jeton.',
			usedFor: 'se connecter à un site web avec son portefeuille plutôt qu’avec un mot de passe.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Révoquer une autorisation de dépense',
			verb: 'Révoquer',
			asset: 'LBTC',
			line: 'Un Safe remet à zéro l’autorisation de dépense d’une application sur un jeton.',
			usedFor:
				'retirer à une application l’autorisation de transférer vos jetons, une fois que vous ne l’utilisez plus.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Paiement depuis un compte intelligent',
			verb: 'Envoyer',
			asset: 'USDC',
			line: 'Un paiement en USDC depuis un compte intelligent.',
			usedFor:
				'envoyer depuis un compte intelligent (clés d’accès, gas pris en charge par un tiers)\u00a0: il envoie une opération de ce type au lieu d’une transaction.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};

/**
 * Les mots des étapes en français (gabarits que `headlines.ts` lie ; `toReadWhat` reçoit les deux
 * premiers éléments et le nombre des autres). Les niveaux : Constat, Simulation, Déclaration,
 * Interprétation ; « non déterminé » n’est jamais « aucun ».
 */
import type { LayerTemplates } from './headlines.ts';

const STILL_CHECKING = '{network|true: Choisissez un réseau pour simuler la demande.|false:}';

export const LAYER_FR = {
	name: {
		facts: 'Constats',
		simulation: 'Simulation',
		declarations: 'Déclarations',
		interpretation: 'Interprétation',
		unknown: 'Non déterminé'
	},
	call: 'appelle {fn} sur le contrat {contract}',
	facts:
		'{n|=0:aucun constat lu ou calculé|one:{n} constat lu ou calculé|many:{n} de constats lus ou calculés|other:{n} constats lus ou calculés}',
	fails: '{known|true:échoue: {why}|false:échoue sur l’état actuel de la blockchain}',
	changes:
		'{n|=0:aucune variation de solde ou d’autorisation|one:{n} variation de solde ou d’autorisation|many:{n} de variations de solde ou d’autorisation|other:{n} variations de solde ou d’autorisation}',
	noChange: 'aucune variation d’actifs',
	notRun: 'non simulée cette fois-ci',
	noSim: 'une signature n’est pas simulée',
	declarations:
		'{n|=0:aucune déclaration de tiers|one:{n} déclaration de tiers|many:{n} de déclarations de tiers|other:{n} déclarations de tiers}',
	interpretation:
		'{n|=0:aucune interprétation|one:{n} interprétation|many:{n} d’interprétations|other:{n} interprétations}',
	unknown:
		'{some|false:{limits|false:aucun point|true:{g} {g|one:limite|many:de limites|other:limites} de toute simulation}|true:{n} {n|one:point non déterminé|many:de points non déterminés|other:points non déterminés} cette fois-ci{limits|true:, {g} {g|one:limite|many:de limites|other:limites} de toute simulation|false:}}',
	none: 'aucun',
	more: 'Afficher plus ({n})',
	generic: 'Limites de toute simulation · {n}',
	legend: {
		rows: 'Le niveau de chaque valeur',
		steps: 'Chaque étape',
		fact: 'Constat: lu directement dans la demande ou sur la blockchain',
		simulation:
			'Simulation: ce qu’a montré une exécution d’essai ici; sur la blockchain, le résultat peut différer',
		claim: 'Déclaration: ce qu’affirme un tiers, transmis tel quel, avec son auteur',
		interpretation:
			'Interprétation: ce qu’Elume ou l’IA conclut des éléments; elle peut être fausse',
		established: 'terminé',
		toRead: 'un point n’a pas été déterminé ici',
		checking: 'vérification en cours; l’affichage se met à jour automatiquement'
	},
	raw: 'Données brutes',
	notable: 'à noter',
	listing: 'Les logos proviennent de la liste de jetons du site {host}',
	legendAsk: 'Ce que signifient les niveaux',
	steps: {
		facts: 'Demande et contrat',
		simulation: 'Simulation',
		declarations: 'Déclarations',
		interpretation: 'Interprétation',
		unknown: 'Non déterminé',
		compare:
			'{@who|signer:À comparer avec votre portefeuille|observer:À comparer avec un portefeuille}'
	},
	established: 'terminé',
	toRead: 'un point n’a pas été déterminé ici',
	toReadWhat:
		'{first}{hasSecond|true:, {second}|false:}{more|=0:|one: et {more} autre|many: et {more} d’autres|other: et {more} autres}',
	toReadCount:
		'{n|one:{n} point non déterminé|many:{n} de points non déterminés|other:{n} points non déterminés}',
	status: `{parts|=0:{network|true:Le reste est terminé; choisissez un réseau pour simuler la demande.|false:{complete|true:Toutes les vérifications sont terminées; ce qui n’a pas pu être déterminé figure dans les étapes.|false:Toutes les vérifications ont été faites, mais le rapport est incomplet{sim|true:: la simulation n’a pas eu lieu|false:{read|true:: certaines lectures n’ont pas eu lieu|false:{open|=0:: voir ce que chaque étape marque ◐|one:: {open} élément n’a pas pu être déterminé (◐ dans les étapes)|many:: {open} d’éléments n’ont pas pu être déterminés (◐ dans les étapes)|other:: {open} éléments n’ont pas pu être déterminés (◐ dans les étapes)}}}.}}|one:{parts} partie du rapport est encore en cours de vérification.${STILL_CHECKING}|many:{parts} de parties du rapport sont encore en cours de vérification.${STILL_CHECKING}|other:{parts} parties du rapport sont encore en cours de vérification.${STILL_CHECKING}}`,
	log: 'Journal',
	compareHead:
		'{@who|signer:{n} {n|one:valeur à comparer|many:de valeurs à comparer|other:valeurs à comparer} avec votre portefeuille|observer:{n} {n|one:valeur à comparer|many:de valeurs à comparer|other:valeurs à comparer} avec ce qu’affiche un portefeuille}',
	asRpc: 'selon un RPC, non prouvé',
	checking: 'Vérification…',
	all: '{n|one:L’affirmation|many:Les {n} affirmations|other:Les {n} affirmations}',
	noDigest:
		'Pas de résumé · {n|one:l’affirmation|many:les {n} affirmations|other:les {n} affirmations}',
	digest: {
		label: {
			network: 'Réseau',
			from: 'De',
			signer: 'Signataire',
			sender: 'Expéditeur',
			smartAccount: 'Compte intelligent',
			to: 'Vers',
			verifying: 'Vérificateur',
			amount: 'Montant',
			primaryType: 'Type',
			safeVersion: 'Version du Safe',
			attempted: 'Transferts tentés avant l’échec',
			eventDiff: 'Événements et solde',
			code: 'Code',
			source: 'Source',
			proxy: 'Proxy',
			delegate: 'Délégué',
			function: 'Fonction',
			outcome: 'Résultat',
			gas: 'Gas',
			changes: '{@who|signer:Vos actifs|observer:Actifs de l’expéditeur}',
			state: 'État lu',
			erc7730: 'ERC-7730',
			token: 'Jeton',
			fnName: 'Fonction',
			contractName: 'Nom',
			selector: 'Sélecteur',
			compiler: 'Compilateur',
			otherChanges: 'Autre compte',
			signerChanges: '{@who|signer:Vous (le signataire)|observer:Le signataire}',
			signerDelegated:
				'{@who|signer:Votre compte exécute|observer:Le compte de l’expéditeur exécute}',
			orderGives: 'Donne',
			orderGets: 'Reçoit en retour',
			orderToOthers: 'Versé à d’autres adresses',
			allowance: 'Autorisation',
			spender: 'Bénéficiaire'
		},
		word: {
			delegateCode: ' (code délégué via EIP-7702)',
			reachedThenReverted: 'atteint (puis tout l’appel a échoué)',
			safeBySingletonAtSlot0:
				'd’après le singleton Safe publié qu’indique l’emplacement 0 du proxy',
			safeByVersionCall: 'd’après VERSION() du contrat',
			safeByGetOwners: 'd’après sa réponse à getOwners()',
			safeByRequestTypeOnly: 'uniquement d’après le type de la demande',
			rawUnits: 'unités brutes',
			contractReason: 'le motif donné par le contrat',
			to: '→',
			completed: 'terminé',
			notCompleted: 'non terminé',
			chosen: 'choisi',
			hasCode: 'a du code',
			noCode: 'pas de code',
			reproduced: '{named|true:via {c}, reproduites ici|false:reproduites ici}',
			channelSays: '{named|true:via {c}|false:via un canal}, non reproduites ici',
			notFound: 'introuvables',
			notChecked: 'non vérifié',
			noProxy: 'non',
			proxy: 'oui',
			upgradeable: 'modifiable',
			succeeds: 'va jusqu’au bout (sans revert)',
			reverts: 'échoue',
			panic: 'erreur Panic',
			halt: 'arrêté',
			noData: 'aucune donnée d’échec',
			refused: 'refusé',
			inconclusive: 'non concluant',
			notRun: 'non exécuté',
			noChain: 'aucun réseau',
			skipped: 'ignoré',
			noRunSignature: 'une signature ne s’exécute pas',
			noChange: 'aucune variation lue',
			noChangePower:
				'aucune dans cette transaction elle-même; ce qu’elle permet ensuite figure sous «\u202fPar la suite\u202f» sur la carte',
			wei: 'wei',
			descriptor: 'a un descripteur',
			attested: 'attesté',
			notAttested: 'non attesté',
			registryOfficial: 'du registre officiel',
			viaImplementation: 'pour l’implémentation qu’exécute le proxy',
			noDescriptor: 'aucun descripteur',
			pending: 'vérification…',
			notAnswered: 'pas de réponse',
			sourceServed: 'fournit les sources',
			sourceServedReproduced: 'fournit les sources, reproduites ici',
			chainNamed: 'nomme le réseau',
			listed: 'répertorié',
			codeMatches: 'le code correspond',
			codeDiffers: 'le code diffère',
			selfDeclared: 'son propre symbole',
			logos: 'logos des jetons',
			byReproduced: 'd’après les sources reproduites ici',
			byChannel: '{named|true:d’après l’ABI fournie par {c}|false:d’après l’ABI d’un canal}',
			byDatabase: 'deviné à partir d’une base de signatures',
			byListedCode: 'd’après le code répertorié par Elume',
			nameFromSources: 'le nom dans les sources reproduites ici',
			nameFromChannel:
				'{named|true:le nom dans les sources fournies par {c}|false:le nom dans les sources d’un canal}',
			nameListed: 'la liste d’Elume',
			nameEns: 'ENS',
			nameSelf: 'sa propre déclaration'
		},
		group: { request: 'Demande', contract: 'Contrat' },
		you: '{@who|signer:vous|observer:l’expéditeur}',
		items: '{n} {n|one:élément|many:d’éléments|other:éléments}',
		bytesOf: '{n} {n|one:octet|many:d’octets|other:octets}',
		moreItems: '{n|one:{n} autre|many:{n} d’autres|other:{n} autres}',
		less: 'moins',
		assetsOf: '{safe|true:Actifs du Safe {short}|false:Actifs de l’adresse {short}}',
		statements: '{n} {n|one:affirmation|many:d’affirmations|other:affirmations}',
		eventDiff:
			'{rounding|true:l’événement indique {event}{sym|true: {symbol}|false:}, le solde a varié de {balance} (écart: {difference} {difference|one:unité de base|many:d’unités de base|other:unités de base}, dû à un arrondi)|false:les événements du jeton et la variation de son solde diffèrent: l’événement indique {event}{sym|true: {symbol}|false:}, le solde a varié de {balance} (écart: {difference})}',
		created:
			'{block|true:créé dans le bloc {b}|false:}{both|true: · |false:}{time|true:date de création: {at}|false:}',
		txs: '{n} {n|one:transaction|many:de transactions|other:transactions}',
		creator: 'créé par',
		copy: 'Copier',
		lowBitsSender:
			'{@who|signer:ses 20 derniers octets sont votre adresse|observer:ses 20 derniers octets sont l’adresse de l’expéditeur}',
		rawValue: 'valeur brute',
		argYou: '{@who|signer:vous, l’expéditeur|observer:l’expéditeur lui-même}'
	},
	subject: {
		request: 'La demande',
		simulation: 'Cette simulation',
		signature: 'La signature',
		chain: 'Lu sur la blockchain',
		gaps: 'Non déterminé',
		listing: 'Logos',
		call: 'Appel'
	}
} satisfies LayerTemplates;

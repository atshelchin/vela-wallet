/**
 * Les mots des parties à l’étape ①, des vues de l’appel et des hash de l’étape ⑤, en français
 * (gabarits ; `party-words.ts` choisit chaque phrase avec le même code pour toutes les locales).
 * Les signalements de GoPlus sont les mots de GoPlus, toujours après « GoPlus signale : », et dits
 * en groupes nominaux (« implication dans de l’hameçonnage ») : aucun accord ne dépend de ce
 * qu’est l’adresse, et rien n’est présenté comme une conclusion d’Elume. « Allow list » se dit
 * « liste d’adresses connues » : « liste d’autorisation » se confondrait avec l’autorisation de
 * dépense.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

const DAYS =
	'{d|=0:moins d’un jour|one:{d} jour|many:{d} de jours|other:{d} jours}';
const AGO =
	'{d|=0:il y a moins d’un jour|one:il y a {d} jour|many:il y a {d} de jours|other:il y a {d} jours}';
const DEPLOYED_DAYS = '{days|one:{days} jour|many:{days} de jours|other:{days} jours}';
const DEPLOYED_ZERO = '{days|=0:moins d’un jour|one:{days} jour|many:{days} de jours|other:{days} jours}';
const MUST_MATCH = 'il doit correspondre exactement';

export const PARTY_FR = {
	tag: {
		ListedProtocol: 'nommé {name} dans la table d’Elume{hasCode|true: · {code}|false:}',
		OnBlockList: 'sur la liste {list}',
		OnAllowList: 'cité dans la liste {list} sous le nom {label}',
		OnTokenList: 'sur la liste de jetons {list}{sym|true:, sous le symbole {symbol}|false:}',
		OnNoList:
			'{any|false:sur aucune liste|true:sur aucune des listes vérifiées ({n}): {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'contrat',
		NoCodeAtBlock: 'pas de code à ce bloc',
		DelegatedAccount: 'compte délégué (EIP-7702)',
		DeployedDaysBefore: `déployé {pinned|true:${DEPLOYED_ZERO} avant ce bloc|false:il y a ${DEPLOYED_ZERO}}`,
		SourceReproduced: 'source reproduite ici',
		SourceByChannel: 'source fournie par {channel}',
		SourceNotFound: 'aucune source trouvée'
	},
	cardTag: {
		ListedProtocol: 'cité dans la table d’Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'cité dans la liste {list}'
	},
	tagTitle: {
		OnBlockList: 'liste de blocage publiée par {publisher}; seul le fait d’y figurer est un constat',
		DeployedDaysBefore: 'avant le bloc {block}, auquel le profil a été lu',
		OnNoList: 'sur aucune des listes activées',
		ListedProtocol:
			'La table d’Elume enregistre cette adresse sous ce nom sur cette chaîne, et la vérification du code compare son code à celui enregistré: cela dit de quel contrat il s’agit, pas ce qu’il fera de ce que vous signez.',
		OnAllowList:
			'La liste qu’un protocole publie de ses propres contrats: elle dit de quel contrat il s’agit, pas ce qu’il fera de ce que vous signez.'
	},
	code: {
		Matches: 'code tel qu’enregistré',
		Differs: 'le code diffère',
		NotRead: 'code non lu',
		NoHashOnFile: 'aucun hash répertorié'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (réponse lors de l’enregistrement{dated|true:, {day}|false:})',
	flagAnswered: ' (réponse: {dated|true:{day}|false:aujourd’hui})',
	atBlock: 'lu au bloc {block}',
	claimBy:
		'{by|GoPlus:selon GoPlus ({hasHost|true:{host}, |false:}un service propriétaire)|other:selon Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} {n|one:octet|many:d’octets|other:octets}',
	days: `{pinned|true:${DAYS} avant ce bloc|false:${AGO}}`,
	daysTitle: 'avant le bloc {block}',
	block: 'bloc {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:{n} transactions ou plus|false:{n|=0:aucune transaction|one:{n} transaction|many:{n} de transactions|other:{n} transactions}}',
	list: {
		BlockList: 'sur la liste {list} (publiée par {publisher})',
		AllowList: 'cité dans la liste {list}{hasLabel|true: sous le nom {label}|false:}',
		TokenList: 'sur la liste de jetons {list}{hasLabel|true:, sous le nom {label}|false:}'
	},
	notLoaded: 'impossible de lire {titles}',
	goplusCreated:
		'création de {n} {n|one:contrat malveillant|many:de contrats malveillants|other:contrats malveillants}',
	from: {
		kind: {
			Descriptor: 'un descripteur ERC-7730',
			TokenList: 'une liste de jetons, avec le modèle ERC-20',
			SelectorTemplate: 'le modèle ERC-20, d’après le sélecteur',
			AbiReproduced: 'source reproduite ici{named|true: ({channel})|false:}',
			Reproduced: 'source reproduite ici{named|true: ({channel})|false:}',
			AbiByChannel:
				'l’ABI que fournit {named|true:{channel}|false:un canal de sources}, non compilée ici',
			ChannelWord:
				'l’ABI que fournit {named|true:{channel}|false:un canal de sources}, non compilée ici',
			ListedCode: 'l’ABI d’un contrat répertorié par Elume',
			SignatureDatabase:
				'une base publique de signatures correspondant au sélecteur: pas de noms de paramètres, et une autre fonction peut avoir le même'
		},
		none: 'rien ne le nomme',
		via: '; via l’implémentation {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'lors de l’enregistrement'
				: recorded
					? `lors de l’enregistrement (${d})`
					: d === 'today'
						? 'aujourd’hui'
						: `le ${d}`;
		return `réponse obtenue ${when}, pas au bloc ${readable(a.after, intl).full}`;
	},
	unlisted:
		'{n|one:{n} autre jeton ne figure|many:{n} d’autres jetons ne figurent|other:{n} autres jetons ne figurent} sur aucune liste',
	likeListed:
		'{kind|Same:symbole identique à {symbol} sur la liste {list}, autre adresse|CaseDiffers:symbole identique à {symbol} sur la liste {list}, à la casse près, autre adresse|HiddenCharacters:symbole identique à {symbol} sur la liste {list} une fois les caractères invisibles retirés, autre adresse|LookAlike:symbole ressemblant à {symbol} sur la liste {list}, autre adresse|other:symbole semblable à {symbol} sur la liste {list}, autre adresse}',
	disagree: 'selon {list}, {field}: {listed}; la table d’Elume indique {elume}',
	gapReasons: {
		NotAnsweredYet: 'pas encore de réponse',
		NoAnswer: 'le fournisseur n’a pas répondu',
		ErrorStatus: 'un statut d’erreur a été renvoyé',
		RpcNull: 'le RPC n’a rien renvoyé',
		NoRecord: 'le fournisseur n’en a aucune trace',
		ChainNotCovered: 'cette chaîne n’est pas couverte par le fournisseur',
		SwitchedOff: 'désactivé dans les paramètres',
		SkippedForBudget: 'ignoré pour limiter le nombre de requêtes',
		NotRead: 'non lu',
		IdentifiedByCodeHash: 'non consulté (identifié par le hash de son code)',
		SignersOwnAccount: 'non consulté (c’est le compte du signataire lui-même)'
	},
	gapReason: ': {reason}',
	proxyNames: 'nommé d’après son implémentation: {impl} · le proxy se nomme lui-même {proxy}',
	claimant: {
		Erc7730Descriptor: 'Descripteur ERC-7730',
		Attestation: 'Attestation (ERC-8176)',
		SourceChannel: 'Canal de sources',
		TheToken: 'Le jeton lui-même',
		ExplorerProfile: 'Profil de l’explorateur',
		ElumeList: 'Listes d’Elume',
		ChainDirectory: 'Annuaire de chaînes',
		CowApi: 'API CoW Protocol',
		ListPublisher: 'Éditeur de la liste',
		GoPlus: 'GoPlus',
		ElumeInference: 'Interprétation d’Elume',
		Other: 'Autres sources'
	},
	profile: 'Profil de l’adresse',
	deployerOf: 'Profil du déployeur',
	label: {
		kind: 'Type',
		age: 'Déployé',
		deployer: 'Déployeur',
		activity: 'Activité',
		balance: 'Solde',
		holdings: 'Avoirs',
		name: 'Nom',
		mark: 'Étiquette',
		goplus: 'GoPlus',
		lists: 'Listes',
		differences: 'Divergences'
	},
	word: {
		contract: 'contrat',
		noCode: 'pas de code (un compte)',
		noCodeAtBlock: 'pas de code à ce bloc',
		deployerSender: 'déployeur (l’expéditeur de la transaction de création)',
		creatorInTx: 'créateur (l’adresse qui y a exécuté la création)',
		deployerPerSourcify: 'Sourcify: déployeur (l’expéditeur de la transaction de création)',
		creatorPerBlockscout: 'Blockscout: créateur (l’adresse qui a exécuté la création)',
		delegatedTo: 'délégué à',
		goplusOff: 'désactivé dans les paramètres',
		goplusPending: 'consultation…',
		goplusNoFlag: 'aucun de ses signalements dans sa réponse (il ne signale que ce dont il a une trace)',
		goplusNoData: 'aucune donnée sur cette chaîne',
		onNoList: 'sur aucune des listes activées',
		notOnLoaded: 'sur aucune des listes lues',
		noListEnabled: 'aucune liste activée',
		listsLoading: 'chargement des listes…',
		moreTokens: 'et d’autres',
		atLeast: 'ou plus'
	},
	noProfile: 'Pas de profil d’adresse',
	gap: 'non déterminé',
	firstSeen: 'première transaction',
	why: 'pourquoi',
	copy: 'Copier',
	goplusSays: 'GoPlus signale: ',
	goplusFlag: {
		Cybercrime: 'implication dans la cybercriminalité',
		MoneyLaundering: 'implication dans du blanchiment d’argent',
		FinancialCrime: 'implication dans des délits financiers',
		DarkwebTransactions: 'transactions sur le dark web',
		PhishingActivities: 'implication dans de l’hameçonnage (phishing)',
		StealingAttack: 'implication dans des attaques visant à voler des fonds',
		BlackmailActivities: 'implication dans du chantage',
		Sanctioned: 'sous sanctions',
		Mixer: 'service de mixage (mixer)',
		FakeKyc: 'implication dans de faux KYC',
		FakeToken: 'implication dans de faux jetons',
		FakeStandardInterface: 'imitation d’une interface standard',
		HoneypotRelatedAddress:
			'lien avec des honeypots (jetons que l’on peut acheter mais pas revendre)',
		MaliciousMiningActivities: 'implication dans du minage malveillant',
		GasAbuse: 'abus de gas',
		Reinit: 'implication dans des réinitialisations (reinit)',
		BlacklistDoubt: 'soupçon de comportement malveillant'
	},
	views: {
		label: 'Trois lectures des mêmes données d’appel',
		key: { descriptor: 'Descripteur', abi: 'ABI', raw: 'Brut' },
		absent: {
			descriptor: 'aucun descripteur',
			abi: 'aucune ABI pour décoder',
			raw: 'pas de données d’appel'
		},
		noDescriptor: {
			NoneRegistered: 'aucun descripteur n’est enregistré pour ce contrat',
			NoCodeAtAddress: 'pas de code à cette adresse sur cette chaîne: aucun descripteur ne s’applique'
		},
		provenance: 'Noms issus de: ',
		registry: 'Registre ERC-7730',
		official: 'le registre officiel',
		attested: 'attesté',
		unattested: 'non attesté',
		template: 'par un modèle de sélecteur',
		listed: 'd’après la liste de jetons publiée par {by} et le modèle ERC-20',
		selector: 'Sélecteur',
		length: 'Longueur',
		hex: 'Données',
		digest: 'Hash des données d’appel',
		showAll: '{n|one:Afficher l’octet|many:Afficher les {n} octets|other:Afficher les {n} octets}'
	},
	compare: {
		title: 'Hash',
		term: {
			calldata: 'Empreinte des données d’appel (Calldata Digest, ERC-8213)',
			eip712: 'Hash EIP-712',
			domain: 'Domain hash',
			message: 'Message hash',
			erc191: 'Hash signé (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Hash de l’autorisation EIP-7702'
		},
		hint: {
			calldata: `Un portefeuille, logiciel ou matériel, compatible ERC-8213 affiche ce hash des données d’appel lors d’une signature à l’aveugle; ${MUST_MATCH}`,
			eip712:
				'Le hash réellement signé; un portefeuille qui affiche un seul hash devrait afficher celui-ci',
			domain: `Les portefeuilles matériels qui signent à l’aveugle un message structuré l’affichent sous le nom « Domain hash »; ${MUST_MATCH}`,
			message: `Les portefeuilles matériels qui signent à l’aveugle un message structuré l’affichent sous le nom « Message hash »; ${MUST_MATCH}`,
			erc191:
				'Le hash réellement signé, avec le préfixe EIP-191; un portefeuille qui affiche un hash devrait afficher celui-ci',
			userOpHash:
				'Le hash que l’EntryPoint calcule pour cette opération utilisateur; un portefeuille ou un bundler qui affiche le userOpHash devrait afficher celui-ci',
			authorization:
				'Le hash réellement signé pour cette autorisation; un portefeuille, logiciel ou matériel, qui affiche un hash d’autorisation devrait afficher celui-ci'
		},
		call: 'appel {n}',
		notComputed: 'non calculé',
		bytes: '{n} {n|one:octet|many:d’octets|other:octets}'
	},
	claimMark: 'auto-déclaré',
	claimTitle: 'le symbole que le jeton se donne lui-même (son symbol()), pas celui d’une liste',
	listsLink: 'Listes et sources'
} satisfies PartyText;

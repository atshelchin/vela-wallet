/**
 * Français. Les clés sont celles de en.ts (le type `Messages` le vérifie). Vouvoiement partout ;
 * boutons et éléments de menu à l’infinitif ; majuscule de phrase. Aucun jugement ni conseil :
 * Elume dit ce qui a été lu et comment on le sait, jamais s’il faut signer. Nombres, dates et
 * pluriels viennent d’`Intl` (`format.ts`) ; en français, 0 et 1 sont au singulier (« one ») et
 * les millions exacts prennent « de » (« many ») : une quantité qui peut être nulle a sa propre
 * formulation (« aucun point »). Table de texte affiché tel quel : les espaces insécables avant
 * « : ; ! ? » et dans « » sont écrites ici (W/typo.mts les pose).
 * Les affirmations du cœur (titres, détails, fondements) ne sont pas traduites ici.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, pluralFor } from './format.ts';

const p = pluralFor('fr');
const d = dateFor('fr');
const NB = ' ';

/** « 1 point », « 2 points », « 1 000 000 de points » ; zéro : « aucun point ». */
const pts = (n: number) =>
	n === 0 ? 'aucun point' : p.count(n, { one: 'point', many: 'de points', other: 'points' }, NB);
/** « 1 point de plus », « 3 points de plus ». */
const morePts = (n: number) => `${pts(n)} de plus`;
/** Un nombre et son nom (« 3 constats », « 1 000 000 de constats »). */
const cnt = (n: number, one: string, other: string, zero?: string) =>
	n === 0 && zero
		? zero
		: p.count(n, { one, many: `${/^[aeiouéèêh]/i.test(other) ? 'd’' : 'de '}${other}`, other }, NB);

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** Un montant et son actif, valeurs du cœur ; les qualificatifs en mots. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'au moins' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'jusqu’à' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'unités brutes' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign` : une variation de solde se lit d’un bloc (« − 1 ETH », « + 207,48 USDC »). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** Une jambe en ligne libellé–valeur : le montant et l’actif, sans mot d’introduction. */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'unités brutes' }]
							: [])
					]
				}
			]
		: [];

/** La borne d’un échange (minimum reçu, cotation) en ligne ; `*` quand son unité est supposée. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

/** Les actions s’énoncent par des noms : une ligne du résumé n’est pas un bouton. */
const templates: Record<GistKind, Template> = {
	Send: simple('Envoi', '−'),
	Receive: simple('Réception', '+'),
	Allow: simple('Autorisation de dépense'),
	AllowOnce: simple('Autorisation à usage unique'),
	AllowAll: simple('Autorisation sur toute la collection'),
	Revoke: simple('Révocation'),
	Order: (i, w) => [
		action('Échange'),
		...rowLine(i.amount?.at_most ? 'Donne au plus' : 'Donne', i, w),
		...(i.counter
			? rowLine(
					`${i.counter.amount?.at_least ? 'Reçoit au moins' : 'Reçoit'}${i.counter_for_all ? ', au total' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Cession du contrôle du compte'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Cession du contrôle'),
		...accountLine(i, w, 'sur'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Exécution'),
	Deploy: simple('Déploiement d’un contrat'),
	SignMessage: simple('Signature d’un message'),
	SignIn: (i, w) => simple('Connexion')(signInUntil(i), w),
	Call: simple('Appel'),
	NoMovement: simple('Aucun mouvement'),
	Hook: simple('Exécution d’un appel'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Échange'),
		...rowLine('Paie', i, w),
		...(i.counter ? rowLine('Reçoit', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'selon la simulation sur l’état actuel' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'Au moins', w),
		...boundRow(i, i.counter_quoted, 'Cotation', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: i.counter?.asset?.symbol
									? `* en supposant que la valeur est exprimée dans l’unité du jeton ${i.counter.asset.symbol}`
									: '* en supposant que la valeur est exprimée dans l’unité du jeton reçu'
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** Le mot de direction devant l’autre partie (jamais « de », qui s’élide selon la valeur). */
const roles: Record<GistRole, string> = {
	Recipient: 'vers',
	Sender: 'depuis',
	Spender: 'à',
	Operator: 'à',
	Delegate: 'à',
	Verifier: 'pour',
	Target: 'sur',
	Site: 'sur',
	Controller: 'à',
	Via: 'via'
};

const THEME = { system: 'système', light: 'clair', dark: 'sombre' } as const;
const NOT_SAFE = 'Cela ne prouve pas l’absence de risque.';

export const fr: Messages = {
	meta: {
		originalShort: 'Original',
		original: 'Original (anglais)',
		language: 'Langue',
		offer: 'Lire cette page en français',
		offerDismiss: 'Non merci'
	},
	common: {
		copy: (what: string) => `Copier ${what}`,
		copied: (what: string) => `Copié dans le presse-papiers\u00a0: ${what}`,
		copyFailed: 'Copie impossible\u00a0: le navigateur a refusé l’accès au presse-papiers',
		value: 'la valeur',
		address: 'l’adresse',
		token: 'le jeton',
		account: 'le compte',
		callData: 'les données d’appel',
		hookTarget: 'la cible du hook',
		slot: 'l’emplacement',
		code: 'le code',
		link: 'Lien',
		none: 'Aucun.',
		enlargeIcon: 'Agrandir l’icône',
		close: 'Fermer',
		whole: 'tout',
		less: 'moins',
		escapes: 'caractères invisibles affichés sous forme d’échappements',
		/** Une suite de lignes vides ou d’espaces dans le texte d’un tiers, repliée sous cette marque (u23 F4). */
		blankLines: (n: number) => `[${cnt(n, 'ligne vide repliée', 'lignes vides repliées')}]`,
		blankSpaces: (n: number) => `[${cnt(n, 'espace replié', 'espaces repliés')}]`,
		/** Réponses brutes des nœuds repliées dans une phrase (u23 D8) : la formule, et le bouton qui les ouvre. */
		foldedAttempts: 'aucun des nœuds interrogés n’y est parvenu',
		foldedDetail: 'détail technique',
		you: 'vous'
	},
	nav: {
		skip: 'Aller au contenu',
		home: 'Elume, accueil',
		main: 'Navigation principale',
		inspect: 'Analyser',
		docs: 'Développeurs',
		account: 'Compte',
		accountOf: 'Compte\u00a0:',
		theme: (which: 'system' | 'light' | 'dark') => `Thème\u00a0: ${THEME[which]}. Changer de thème`,
		footer: 'Pied de page',
		principle: 'Expliquer ce que vous signez. Montrer ce que cela fait.'
	},
	basis: {
		tag: {
			Verified: 'vérifié',
			Rpc: 'RPC, non prouvé',
			Claim: 'déclaration',
			Simulated: 'simulé',
			Inference: 'interprétation',
			Inconclusive: 'non concluant'
		},
		short: {
			Inconclusive: 'incertain'
		},
		meaning: {
			Verified:
				'Calculé ou vérifié ici, à partir de la demande elle-même ou de données vérifiées (un hash, un décodage, une compilation).',
			Rpc: 'Ce qu’un nœud a répondu sur la blockchain. Non prouvé\u00a0: un nœud peut se tromper, ou mentir.',
			Claim:
				'La déclaration d’un tiers\u00a0: une plateforme de sources, un registre de descripteurs, l’événement émis par un jeton lui-même. Acceptée sur parole.',
			Simulated:
				'Observé en exécutant la demande dans revm sur l’état d’un bloc indiqué. Un résultat dans ces conditions, pas une promesse.',
			Inference:
				'La lecture d’Elume, d’après la forme, le sélecteur ou l’usage. Incertaine par nature, et présentée comme telle.',
			Inconclusive:
				'N’a pas pu être déterminé ici, avec la raison. Jamais l’équivalent d’«\u202faucun\u202f».'
		}
	},
	kind: {
		Transaction: 'Transaction',
		'Batch of calls (EIP-5792)': 'Lot d’appels',
		'Typed data (EIP-712)': 'Message structuré',
		'Message (personal_sign)': 'Message',
		'Raw signature (eth_sign)': 'Signature brute',
		'ERC-4337 user operation': 'Opération utilisateur',
		'EIP-7702 authorization': 'Autorisation EIP-7702'
	} as Record<string, string>,
	chain: (id: string) => `chaîne ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${p.number(n)}`,
		unlimited: 'Illimité',
		never: 'N’expire jamais',
		usable: (when: string) => `utilisable jusqu’au ${when}`,
		until: (when: string) => `jusqu’au ${when}`,
		native: 'monnaie native',
		fromAccount: 'depuis le compte',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Par un hook, avant l’échange'
				: phase === 'post'
					? 'Par un hook, après l’échange'
					: 'Par un hook'
	},
	ticket: {
		notReduced: 'Elume n’a pas pu ramener ceci à une action simple',
		editRequest: 'Modifier la demande',
		copyAddress: (address: string) => `Copier l’adresse ${address}`
	},
	amount: {
		what: 'le montant',
		copy: (value: string) => `Copier ${value}`
	},
	identity: {
		KnownProtocol: 'Une adresse qu’Elume répertorie sous ce nom',
		ContractName: 'Le nom que se donne le contrat, d’après sa source vérifiée',
		Ens: 'Un nom ENS vers lequel l’adresse renvoie',
		SelfDeclared:
			'Un nom qu’il se donne lui-même\u00a0: n’importe qui peut prendre n’importe quel nom',
		ExplorerName:
			'Le nom que lui donne un explorateur de blocs\u00a0: sa déclaration, non vérifiée ici',
		unnamed: 'sans nom'
	},
	details: {
		compare: 'Comparer avec votre portefeuille',
		compareLede:
			'L’écran de confirmation du portefeuille doit afficher exactement ces valeurs. Une page peut montrer une demande à Elume et une autre au portefeuille\u00a0: une valeur différente le révèle.',
		compareTechnical:
			'Si le portefeuille affiche aussi les champs techniques (une vue avancée comme les détails avancés de MetaMask ou «\u202fView Raw\u202f» dans Rabby, ou l’écran d’un portefeuille matériel), ceux-ci doivent eux aussi correspondre\u00a0:',
		compareKey: {
			network: 'Réseau',
			from: 'Signataire',
			to: 'Vers',
			value: 'Valeur',
			calldata: 'Données d’appel',
			selector: 'Sélecteur de fonction',
			verifying: 'Contrat de vérification',
			domain: 'Nom du domaine',
			primaryType: 'Type principal',
			separator: 'Séparateur de domaine',
			messageHash: 'Hash du message',
			digest: 'Hash signé',
			digestPrefixed: 'Hash, si le portefeuille ajoute le préfixe de message',
			digestRaw: 'Hash, si le portefeuille signe les octets tels quels',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Données signées',
			callTo: 'Vers',
			callValue: 'Valeur'
		},
		compareCall: (n: number) => `Appel ${p.number(n)}`,
		compareUpgrade:
			'Si votre portefeuille indique qu’il va faire passer votre compte en compte intelligent, c’est ainsi qu’il exécute ce lot\u00a0: une modification distincte de votre compte, qui ne fait pas partie de cette demande.',
		notSet: 'non défini'
	},
	report: {
		stale:
			'La demande ou les paramètres ont changé depuis ce résultat. Relancez l’analyse pour le mettre à jour.',
		classification: 'Classification',
		classificationPrefix: 'Classification\u00a0: ',
		copyLink: 'Copier le lien',
		linkCopied: 'Lien copié',
		atBlock: (n: string) => `Simulé sur l’état du bloc ${p.number(Number(n))}`,
		atTx: (hash: string) =>
			`Simulé juste avant la transaction ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Retirer le bloc choisi et relancer sur l’état le plus récent',
		sections: 'Sections du rapport',
		part: {
			signing: 'Ce que vous signez',
			sent: 'Ce qui a été envoyé',
			now: 'Ce qu’elle fait maintenant',
			later: 'Ce qu’elle permet à d’autres par la suite',
			unknown: 'Ce qui reste inconnu',
			evidence: 'Preuves'
		},
		nextShare: (n: number) => `Les ${p.number(n)} suivants\u00a0:`,
		stillChecking: (sections: string[]) =>
			`Vérification en cours\u00a0: ${sections.join(' · ')}. Les sections se remplissent à mesure que les réponses arrivent.`,
		factsFromRequest: 'Constats lus dans la demande',
		whatIsSigned: 'Ce qui est signé',
		notComputed: 'Non calculé (voir ci-dessous).',
		descriptorSays: 'Ce que dit son descripteur ERC-7730',
		noRendering: 'Aucun rendu.',
		seeWhy: 'Voir pourquoi, dans les preuves',
		inferences: 'Interprétations (incertaines)',
		effects: 'Effets (ce que fait la demande)',
		simulation: 'Simulation',
		nowEmpty:
			'Ce rapport ne liste aucun effet et ne contient pas de simulation pour cette demande. Cela ne signifie pas qu’elle ne fasse rien\u00a0: voir «\u202fCe qui reste inconnu\u202f».',
		permissions: 'Permissions accordées',
		noneInterpreted:
			'Aucune permission interprétée\u00a0: voir ci-dessous ce qui ne peut pas être déterminé.',
		chainShows: 'Ce que la blockchain montre de cette signature',
		hooks: 'Hooks que nomment les app data de l’ordre',
		hookBefore: 'Avant les échanges\u00a0:',
		hookAfter: 'Après les échanges\u00a0:',
		hookLine: (gas: string) => `Limite de gas ${gas}\u202f; données d’appel`,
		hookFrom: (dapp: string) => `\u202f; provenance\u00a0: ${dapp}`,
		risks: 'Risques potentiels',
		noRisks: `Aucun trouvé à ce stade. ${NOT_SAFE}`,
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'La liste des risques potentiels est vide pour l’instant.',
				notFinished.length ? `Non terminé\u00a0: ${notFinished.join('\u202f; ')}.` : '',
				notChecked.length ? `Non vérifié\u00a0: ${notChecked.join('\u202f; ')}.` : '',
				NOT_SAFE
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Tout ce que le rapport n’a pas pu établir, rassemblé depuis chaque section. Chaque élément reste aussi à sa place dans les preuves.',
		notFinished: 'Pas encore terminé',
		notCheckedHeading: 'Non vérifié',
		undetermined: 'Non déterminé, non concluant ou non modélisé',
		nothingUnknown:
			'Aucune section de ce rapport ne signale quoi que ce soit comme non déterminé ou non concluant. Cela ne signifie pas que tout soit connu\u00a0: consultez le périmètre de l’analyse.',
		evidenceLede:
			'Chaque section du rapport en entier, telle que le moteur l’a produite. Chaque affirmation ci-dessus provient de l’une d’elles.',
		expandAll: 'Tout déplier',
		collapseAll: 'Tout replier',
		request: 'La demande',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				cnt(facts, 'constat', 'constats', 'aucun constat'),
				risks > 0 ? cnt(risks, 'risque potentiel', 'risques potentiels') : '',
				effects > 0 ? cnt(effects, 'effet', 'effets') : '',
				cnt(inferences, 'interprétation', 'interprétations', 'aucune interprétation')
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Afficher dans les preuves\u00a0: ',
		notRun: {
			noChainChecked: 'Non vérifié\u00a0: la demande n’indique aucune chaîne.',
			noChainRendered: 'Non rendu\u00a0: la demande n’indique aucune chaîne.',
			noChainSimulated: 'Non simulé\u00a0: la demande n’indique aucune chaîne.',
			noChainRead: 'Non lu\u00a0: la demande n’indique aucune chaîne.',
			skippedSimulation: (why: string) => `Non simulé\u00a0: ${why}.`,
			skippedChain: (why: string) => `Non lu\u00a0: ${why}.`,
			hint: 'Saisissez un ID de chaîne ci-dessus et relancez l’analyse.',
			hintEmbed: 'Transmettez un ID de chaîne avec la demande.'
		},
		panel: {
			signature: 'Ce que permet cette signature',
			simulation: 'Simulation',
			chain: 'Lu sur la blockchain',
			appData: 'Les app data de l’ordre',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Risques potentiels',
		noRisks: `Aucun trouvé à ce stade. ${NOT_SAFE}`,
		effects: 'Effets (ce que fait la demande)',
		inferences: 'Interprétations (incertaines)',
		factsContract: 'Constats établis pour ce contrat',
		factsDescriptor: 'Constats sur le descripteur',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				cnt(facts, 'constat', 'constats', 'aucun constat'),
				risks > 0 ? cnt(risks, 'risque potentiel', 'risques potentiels') : '',
				inferences > 0
					? cnt(inferences, 'interprétation', 'interprétations', 'aucune interprétation')
					: ''
			].filter(Boolean),
		notCheckedContract:
			'Non vérifié\u00a0: la demande n’indique aucune chaîne. Saisissez un ID de chaîne ci-dessus et relancez l’analyse.',
		notRenderedReadable:
			'Non rendu\u00a0: la demande n’indique aucune chaîne. Saisissez un ID de chaîne ci-dessus et relancez l’analyse.',
		readableMeta: (intent: string) => `«\u202f${intent}\u202f» · la version du descripteur`,
		noRendering: 'Aucun rendu'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Ce qui est signé',
				grants > 0 ? cnt(grants, 'permission', 'permissions') : '',
				chain ? 'lu sur la blockchain' : '',
				appData ? 'les app data de l’ordre' : '',
				unknowns ? 'ce qui ne peut pas être déterminé' : ''
			].filter(Boolean),
		signed: 'Ce qui est signé',
		notComputed: 'Non calculé (voir ci-dessous).',
		grants: 'Permissions accordées',
		noneInterpreted:
			'Aucune permission interprétée\u00a0: voir ci-dessous ce qui ne peut pas être déterminé.',
		risks: 'Risques potentiels (lus dans le message)',
		noRisks: 'Aucun trouvé dans le message. Cela ne prouve pas l’absence de risque.',
		chain: 'Lu sur la blockchain (non prouvé)',
		notRead: (why: string) => `Non lu\u00a0: ${why}.`,
		chainFindings: 'Ce que la blockchain montre de cette signature',
		nothingStops: 'Rien n’en empêche l’utilisation.',
		appData: 'Les app data de l’ordre (ce que nomme son hash appData signé)',
		askedOutside: 'Récupérées auprès d’un service externe',
		before: 'Avant les échanges',
		after: 'Après les échanges',
		appRisks: 'Risques potentiels (lus dans les app data)',
		undetermined: 'Non déterminé',
		effects: 'Effets de l’appel autorisé (ce qu’il fait, pas un risque en soi)',
		unknowns: 'Ce qui ne peut pas être déterminé ici',
		nothingListed: 'Rien n’est listé.'
	},
	simulation: {
		notSimulated: 'Non simulé',
		notSimulatedNoChain: 'Non simulé\u00a0: aucune chaîne',
		skipped: (why: string) => `Non simulé\u00a0: ${why}.`,
		noChain:
			'Non simulé\u00a0: la demande n’indique aucune chaîne. Saisissez un ID de chaîne ci-dessus et relancez l’analyse.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Déroulement',
				cnt(observed, 'variation de solde', 'variations de solde', 'aucune variation de solde'),
				cnt(movements, 'événement de jeton', 'événements de jetons', 'aucun événement de jeton'),
				storage > 0 ? cnt(storage, 'modification du stockage', 'modifications du stockage') : '',
				created > 0 ? cnt(created, 'contrat créé', 'contrats créés') : ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Déroulement',
		problems: 'Problèmes observés',
		noProblems: 'Aucun observé dans cette simulation.',
		observed: 'Variations de solde (observées dans l’état simulé)',
		noObserved: 'Aucune variation de solde observée.',
		movements: 'Mouvements de jetons (tels que les rapportent les événements des jetons)',
		noMovements: 'Aucun événement de jeton standard.',
		storage: 'Modifications du stockage (dans l’état simulé)',
		created: 'Contrats créés (tels que la simulation les a exécutés)',
		heuristics: 'Heuristiques (des motifs à examiner, pas des constats)',
		noHeuristics: `Aucun motif ne correspond. ${NOT_SAFE}`,
		unsupported: 'Non simulé, ou approximatif',
		noUnsupported: 'Rien au-delà des limites indiquées ci-dessous.',
		inferences: 'Hypothèses, et ce qu’une simulation ne peut pas promettre',
		col: {
			account: 'Compte',
			asset: 'Actif',
			change: 'Variation',
			readFrom: 'Lu dans',
			event: 'Événement',
			from: 'De',
			to: 'Vers',
			amount: 'Montant',
			slot: 'Emplacement',
			before: 'Avant',
			after: 'Après',
			holds: 'Contenu',
			address: 'Adresse',
			how: 'Comment',
			result: 'Résultat'
		},
		you: '(vous)',
		notKnown: 'inconnu',
		notDerived: 'non déduit',
		token: 'jeton',
		from: 'de',
		to: 'vers',
		more: 'Modifications du stockage et contrats créés, dans les preuves de la simulation'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Arguments, décodés avec l’ABI reproduite',
				note: 'Les octets, lus selon les types déclarés par le contrat lui-même. Ce que fait l’appel dépend de son code.'
			},
			Channel: {
				label: 'Arguments, décodés avec l’ABI du canal de sources (non reproduite)',
				note: 'Les types et les noms reposent sur la seule déclaration de la plateforme.'
			},
			Database: {
				label: 'Arguments, à supposer que la fonction corresponde à cette signature de la base',
				note: 'Issus de 4byte, sans noms\u00a0: le sélecteur peut appartenir à une autre signature.'
			},
			ListedCode: {
				label:
					'Arguments, décodés avec l’interface du protocole qu’Elume répertorie à cette adresse',
				note: 'Le code présent à cette adresse est celui qui est répertorié pour ce protocole\u00a0: son interface s’applique donc.'
			}
		},
		none: 'Aucun argument.',
		name: 'Nom',
		type: 'Type',
		value: 'Valeur'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Version du descripteur, attestée par un auditeur de votre liste',
				note: 'L’attestation porte sur le descripteur, pas sur cette demande ni sur son résultat.'
			},
			Unattested: {
				label: 'Aperçu\u00a0: version du descripteur, non attestée par un auditeur de votre liste',
				note: 'N’importe qui peut soumettre un descripteur au registre. Lisez-le comme une déclaration.'
			},
			Template: {
				label:
					'Interprétation\u00a0: modèle ERC-20 d’Elume, choisi d’après le sélecteur de fonction',
				note: 'Rien ne confirme que le contrat se comporte comme un jeton standard.'
			}
		}
	},
	form: {
		request:
			'Une transaction, une demande de signature ou une autorisation EIP-7702 copiée depuis un portefeuille',
		placeholder:
			'Collez ce que votre portefeuille vous demande de signer (une transaction, une demande de signature, une autorisation EIP-7702), ou bien un hash de transaction ou le lien d’un explorateur de blocs',
		local:
			'Sans connexion au portefeuille ni clé. Analyser envoie les adresses et l’appel de la demande aux services indiqués',
		examplesLink: 'Voir des exemples →',
		guide: {
			ask: 'Comment copier la demande du portefeuille\u202f?',
			sent: 'Déjà envoyée\u202f? Collez son hash de transaction, ou sa page sur un explorateur de blocs (Etherscan, Blockscout, OKLink…)\u00a0: Elume la lit sur la blockchain et l’explique telle qu’elle était juste avant sa confirmation, ou comme si elle était envoyée maintenant.',
			hide: 'Masquer',
			pick: 'Votre portefeuille',
			transaction: 'Une transaction',
			signature: 'Une signature',
			missing: 'Absent de la copie\u00a0:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Cliquez sur l’icône des curseurs en haut à droite («\u202fShow advanced details\u202f»)\u202f; le réglage reste actif pour les confirmations suivantes.',
						'Faites défiler jusqu’à la section «\u202fData\u202f».',
						'Cliquez sur l’icône de copie de la ligne «\u202fData\u202f»\u00a0: elle copie les données d’appel complètes (pour un appel que MetaMask ne sait pas décoder, elles apparaissent sous «\u202fHex\u202f»). Collez-les ici.',
						'L’adresse de destination\u00a0: sous «\u202fInteracting with\u202f», cliquez sur l’adresse, puis sur «\u202fCopy address to clipboard\u202f».'
					],
					sig: [
						'Cliquez sur l’icône de copie de la ligne «\u202fMessage\u202f» (affichée même lorsqu’elle est repliée).',
						'Message structuré\u00a0: elle copie l’objet EIP-712 entier (domain, types, primaryType, message). Collez-le ici.',
						'Message simple (personal_sign)\u00a0: elle copie le texte décodé, les caractères invisibles étant écrits sous la forme \\uXXXX, donc pas toujours les octets exacts. Une «\u202fSign-in request\u202f» copie ses champs analysés (JSON), pas le texte d’origine.'
					],
					missing:
						'La copie d’une transaction ne contient que ses données d’appel. L’adresse de destination et le réseau n’y figurent pas\u00a0: Elume demande l’adresse (l’étape 4 la copie), puis le réseau. Le montant de monnaie native envoyé avec la transaction n’y figure pas non plus et n’a pas de champ ici\u00a0: lisez-le sur l’écran du portefeuille. Une transaction groupée (EIP-7702) n’a pas de «\u202fData\u202f» au premier niveau\u00a0: chaque appel a le sien.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Touchez la ligne «\u202fAdvanced details\u202f».',
						'Dans le panneau «\u202fAdvanced details\u202f», touchez l’icône de copie de la ligne «\u202fData\u202f». Collez les données ici.'
					],
					sig: [
						'Touchez la ligne «\u202fMessage\u202f».',
						'Touchez l’icône de copie en haut du panneau «\u202fMessage\u202f»\u00a0: le message structuré est copié tel que le site l’a envoyé. Collez-le ici.'
					],
					missing:
						'La copie d’une transaction ne contient que ses données d’appel\u00a0: Elume demande l’adresse de destination et le réseau\u202f; le montant de monnaie native envoyé avec la transaction n’y figure pas et n’a pas de champ ici. Une transaction EIP-7702 n’a pas de ligne «\u202fData\u202f»\u202f; un lot affiche la ligne «\u202fData\u202f» de chaque appel.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Cliquez sur «\u202fView Raw >\u202f» en haut à droite de la carte d’action.',
						'L’onglet DATA contient la transaction entière (chainId, from, to, value, data, ainsi que le nonce et le gas fixés par Rabby)\u202f; HEX ne contient que les données d’appel.',
						'La fenêtre n’a pas de bouton de copie\u00a0: sélectionnez le texte de DATA, copiez-le et collez-le ici.'
					],
					sig: [
						'Message structuré\u00a0: cliquez sur l’icône de copie à côté du titre «\u202fSign Typed Data\u202f»\u202f; elle copie exactement ce que le site a envoyé.',
						'Texte\u00a0: l’icône de copie à côté de «\u202fSign Text\u202f» copie le texte décodé\u202f; «\u202fView Raw >\u202f» → DATA affiche le paramètre brut (généralement en hexadécimal).',
						'Collez-le ici.'
					],
					missing:
						'DATA contient tout (le nonce et le gas sont ceux fixés par Rabby). HEX seul correspond aux données d’appel\u00a0: Elume demande alors l’adresse de destination et le réseau, et le montant n’y figure pas.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Touchez «\u202fView Raw\u202f».',
						'Touchez l’icône de copie de DATA (la transaction entière\u202f; HEX ne contient que les données d’appel) et collez-la ici.'
					],
					sig: [
						'La demande a pour titre «\u202fSign Typed Data\u202f» ou «\u202fSign Text\u202f».',
						'Touchez «\u202fView Raw\u202f», puis l’icône de copie de DATA, et collez-la ici.'
					],
					missing:
						'DATA contient tout (le nonce et le gas sont ceux fixés par Rabby). HEX seul correspond aux données d’appel\u00a0: Elume demande alors l’adresse de destination et le réseau, et le montant n’y figure pas.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Ouvrez la transaction dans la file d’attente (ou à l’étape «\u202fReview details\u202f») et dépliez «\u202fTransaction details\u202f».',
						'L’onglet «\u202fJSON\u202f» contient les champs SafeTx avec un bouton de copie\u00a0: copiez-les et collez-les ici.',
						'L’onglet «\u202fData\u202f» liste To, Value, Data (avec un bouton de copie), Operation («\u202f0 (call)\u202f» / «\u202f1 (delegate call)\u202f») et Nonce.',
						'L’onglet «\u202fHashes\u202f» contient «\u202fDomain hash\u202f», «\u202fMessage hash\u202f» et «\u202fsafeTxHash\u202f», chacun copiable\u00a0: comparez-les à l’étape ⑤.'
					],
					sig: [
						'Message hors blockchain\u00a0: cliquez sur le bouton de copie à côté de «\u202fMessage:\u202f», puis collez-le ici.',
						'«\u202fSafeMessage details\u202f» affiche «\u202fSafeMessage hash\u202f», «\u202fDomain hash\u202f» et «\u202fMessage hash\u202f»\u00a0: comparez-les à l’étape ⑤.'
					],
					missing:
						'Le JSON ne contient que les champs SafeTx\u00a0: l’adresse du Safe et le réseau n’y figurent pas.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Ouvrez l’onglet «\u202fData\u202f» (parmi «\u202fOverview / Details / Data\u202f»).',
						'Cliquez sur «\u202fCopy\u202f»\u00a0: les données d’appel sont copiées. Collez-les ici.'
					],
					sig: [
						'Extension\u00a0: cliquez sur le bouton de copie dans «\u202fOverview\u202f».',
						'Mobile\u00a0: la carte «\u202fMessage\u202f» a un bouton «\u202fCopy\u202f». Collez-le ici.'
					],
					missing:
						'La copie d’une transaction ne contient que ses données d’appel\u00a0: Elume demande l’adresse de destination et le réseau\u202f; le montant de monnaie native envoyé avec la transaction n’y figure pas et n’a pas de champ ici. Rainbow Mobile n’affiche pas les données d’appel brutes des transactions.'
				}
			},
			other: {
				name: 'Un autre portefeuille',
				says: [
					'Ce guide ne couvre que les portefeuilles ci-dessus, dont les boutons de copie ont été vérifiés dans leur propre code. Si votre portefeuille ne permet pas de copier une demande, Elume ne peut pas la lire avant que vous signiez.',
					'Ce qui reste possible\u00a0: une fois la transaction envoyée, collez ici son hash ou sa page sur un explorateur de blocs.',
					'Ne collez jamais de code dans la console de votre navigateur parce qu’un site ou une personne vous le demande\u00a0: c’est ainsi que commencent de nombreux vols de fonds.'
				],
				docs: 'Pour les développeurs\u00a0: capturer une demande sur votre propre machine'
			}
		},
		advanced: 'Paramètres avancés',
		set: {
			chain: (id: string) => `chaîne ${id}`,
			at: 'état à un bloc choisi',
			rpc: 'votre RPC',
			trust: 'vérification des plateformes de sources acceptée sur parole',
			auditors: 'auditeurs de votre liste',
			appData: 'app data de l’ordre'
		},
		contractChecks: 'Vérifications des contrats',
		at: 'État à un bloc, ou juste avant une transaction (facultatif\u202f; par défaut\u00a0: le plus récent)',
		atPlaceholder: 'latest, un numéro de bloc ou un hash de transaction',
		atByMoment:
			'Non utilisé pour une transaction saisie par son hash\u00a0: c’est le moment indiqué au-dessus de son rapport qui fixe l’état.',
		rpc: 'Votre RPC pour la chaîne de la demande (facultatif)',
		verify: 'Vérifier les sources',
		verifyBrowser: 'en les compilant dans ce navigateur',
		verifyTrust: 'non\u00a0: reprendre la vérification de Sourcify ou de Blockscout',
		descriptors: 'Descripteurs ERC-7730',
		auditors: 'Auditeurs de votre liste (adresses, facultatif\u202f; ERC-8176)',
		auditorsHint:
			'Aucun auditeur n’est retenu par défaut. Sans auditeur, chaque descripteur est affiché comme un aperçu.',
		appDataLegend: 'Les app data d’un ordre CoW (le document qu’il porte)',
		appData: 'Le document app data, si la page qui demande la signature l’affiche (facultatif)',
		appDataHint:
			'Utilisé uniquement si son keccak256 est l’appData signé de l’ordre. Sinon, l’API de CoW est interrogée avec ce seul hash, et sa réponse n’est utilisée que si son hash est le même.',
		inspect: 'Analyser',
		clear: 'Effacer'
	},
	inspect: {
		title: 'Analyser une demande de signature',
		metaTitle: 'Analyser une demande de signature · Elume',
		badLink:
			'La demande contenue dans ce lien n’a pas pu être lue\u00a0: la partie après #r= est endommagée ou tronquée. Collez plutôt la demande elle-même.',
		description:
			'Collez une demande de signature et voyez ce qu’elle fait, ce qu’elle permet à d’autres et ce qui reste inconnu, chaque affirmation précisant d’où elle vient et ce qui l’établit.'
	},
	privacy: {
		metaTitle: 'Où vont vos données · Elume',
		title: 'Où vont vos données',
		description:
			'Ce qui reste dans votre navigateur lorsque vous analysez une demande, et chaque service que la page ou le serveur contacte, avec exactement ce qui est envoyé.',
		lede:
			'Elume ne se connecte jamais à votre portefeuille et n’a jamais besoin de vos clés. Ce que vous collez reste dans cette page jusqu’à ce que vous appuyiez sur Analyser\u202f; ensuite, ce que la demande nomme est envoyé pour lire la blockchain, les contrats et les listes. Qui reçoit quoi\u00a0:',
		summary: (data: string) => [
			'Avant d’appuyer sur Analyser, les statistiques de pages d’Elume (tj.appsdata.org)\u00a0: une visite pour chaque page que vous ouvrez (son adresse sans la partie après #, son titre, la page de provenance, la langue, la taille d’écran), jamais ce que vous collez. Interrupteur ci-dessous.',
			'Après Analyser, le relais d’Elume (ce site, qui transmet à Alchemy)\u00a0: les lectures de la blockchain pour les adresses concernées, et la transaction entière (from, to, value, données d’appel) pour la simulation\u202f; pour un hash de transaction, le hash.',
			'Après Analyser, Sourcify et Blockscout\u00a0: les adresses concernées (sources des contrats, noms, profils d’adresse)\u202f; GoPlus\u00a0: au plus quatre adresses nommées dans le rapport, tant que son interrupteur est activé.',
			`Après Analyser, ${data}\u00a0: l’ID de chaîne et les adresses des jetons (noms, logos)\u202f; les listes que vous laissez activées (GitHub, Uniswap) sont téléchargées en entier, au plus une fois par jour, sans rien de la demande.`,
			'Seulement si vous le demandez\u00a0: l’explication par IA (openrouter.ai, via le serveur d’Elume) et la connexion (sub3.dev). La liste complète des hôtes figure à la fin de cette page.'
		],
		analytics:
			"Les statistiques (Rybbit, sur `tj.appsdata.org`) ne se chargent que sur elume.dev, jamais dans `/embed`, et sont réglées pour ne compter que les visites de pages\u00a0: Elume vérifie ce réglage avant de les charger, et ne les charge pas sinon. L’enregistrement de session est désactivé dans la balise du script et bloqué par la politique de sécurité de la page. Le script conserve un identifiant de visiteur aléatoire dans ce navigateur (localStorage `rybbit-visitor-id`). Rien n’est chargé lorsque votre navigateur envoie Global Privacy Control ou Do Not Track\u202f; pour refuser autrement dans ce navigateur, désactivez l’interrupteur ci-dessous.",
		countViews: 'Compter mes visites de pages dans les statistiques d’Elume (ce navigateur)',
		countViewsOff: 'Désactivé\u00a0: désormais, ce navigateur n’envoie plus aucune visite de page.',
		staysTitle: 'Ce qui reste dans la page',
		stays: [
			'Le rapport est établi dans ce navigateur. Ce que vous collez n’est conservé que dans cet onglet (cela survit à un rechargement, pas à la fermeture de l’onglet).',
			'Un lien de rapport (`/inspect#r=…`) transporte la demande après le `#`\u00a0: les navigateurs n’envoient jamais cette partie à un serveur.',
			'Elume n’a jamais besoin de votre clé privée ni de votre phrase de récupération, et l’analyse ne demande rien à votre portefeuille. La connexion (facultative) consiste à signer un seul message.',
			'Ce navigateur conserve votre fuseau horaire dans un cookie (`elume.tz`, son nom seulement, par exemple `Europe/Berlin`), envoyé avec chaque requête de page pour que les heures écrites par le serveur soient dans votre fuseau. Une langue que vous choisissez est conservée dans le localStorage (`elume.lang`), uniquement pour que le site cesse d’en proposer une autre.'
		],
		rpcTitle: 'Lecture de la blockchain',
		rpc: 'Pour lire la blockchain, la page envoie l’appel (expéditeur, destinataire, valeur, données d’appel) à un nœud RPC\u00a0: le relais d’Elume par défaut\u202f; si vous définissez le vôtre dans les paramètres avancés, il est interrogé en premier, et s’il échoue, le relais d’Elume puis des nœuds publics sont interrogés.',
		ownRpc: 'Interroger d’abord votre propre nœud RPC',
		listsTitle: 'Listes d’adresses et GoPlus',
		listsLede:
			'Ces réglages s’appliquent à chaque analyse dans ce navigateur et y sont conservés (localStorage). Une liste est récupérée en entier, au plus une fois par jour\u00a0: son hébergeur voit votre adresse IP, et rien de la demande\u202f; une liste désactivée n’est pas récupérée, et le rapport n’y compare pas les adresses.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Liste de jetons, publiée par Uniswap Labs\u00a0: nomme des jetons (symbole, décimales). Depuis tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Liste d’adresses connues, publiée par Safe\u00a0: les adresses des contrats de Safe. Récupérée sur GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Liste d’adresses connues, publiée par Uniswap Labs\u00a0: les contrats d’Uniswap sur chaque chaîne. Récupérée sur GitHub (l’ID de chaîne figure dans le nom du fichier).'
			},
			ofac: {
				name: 'Sanctions de l’OFAC',
				what: 'Liste de blocage, publiée par 0xB10C\u00a0: adresses sanctionnées, générée chaque nuit à partir de la liste du Trésor américain. Récupérée sur GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Liste de blocage, publiée par ScamSniffer\u00a0: adresses signalées pour fraude\u202f; le fichier n’a pas changé depuis février 2024. Récupérée sur GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'Analyse d’adresses GoPlus',
			what: 'Un service propriétaire, interrogeable sans clé d’API\u202f; sa réponse est affichée comme une déclaration de GoPlus. Activé par défaut.',
			sent: 'Tant qu’il est activé, chaque adresse profilée est envoyée à GoPlus sur api.gopluslabs.io, avec l’ID de chaîne\u00a0: les adresses que nomme le résumé du rapport et la zone d’un ordre Seaport restreint, au plus quatre par analyse\u202f; jamais le compte du signataire lui-même, ni le déployeur d’un contrat.'
		},
		tokenList: {
			label: 'Votre propre liste de jetons',
			hint: 'Une URL https vers une liste au format Uniswap Token Lists. Votre navigateur la récupère au plus une fois par jour\u202f; son hébergeur voit votre adresse IP, rien de la demande.',
			invalid: 'Non enregistrée\u00a0: l’URL doit commencer par https:// et indiquer un hôte.',
			save: 'Enregistrer',
			remove: 'Supprimer'
		},
		profiles:
			'Les profils d’adresses n’ont pas de réglage\u00a0: chaque adresse profilée est envoyée à l’instance Blockscout de la chaîne, et chaque contrat profilé à Sourcify (voir le tableau ci-dessous).',
		saved: 'Enregistré. S’applique à partir de la prochaine analyse.',
		hostsTitle: 'Chaque service que le site ou une analyse peut contacter',
		hosts:
			'La liste même que le serveur publie sur `/api/v1/config`\u00a0: définie à un seul endroit du code, et confrontée par des tests aux hôtes que le moteur contacte réellement.',
		cols: {
			host: 'Hôte',
			use: 'Usage',
			sends: 'Ce qui est envoyé',
			when: 'Quand, et depuis où'
		},
		side: {
			browser: 'votre navigateur',
			server: 'le serveur d’Elume',
			both: 'votre navigateur ou le serveur d’Elume'
		} as Record<string, string>,
		aiTitle: '«\u202fExpliquer en langage clair\u202f»',
		ai: (provider: string, writer: string, verifier: string) =>
			`«\u202fExpliquer en langage clair\u202f» envoie le rapport, qui contient votre adresse et les données d’appel, au serveur d’Elume, qui le transmet via ${provider} au modèle qui rédige l’explication (${writer}) et au modèle qui la vérifie (${verifier}).`,
		aiOff: 'Ce serveur ne propose pas d’explications en langage clair.',
		aiUnknown:
			'Les réglages du serveur n’ont pas pu être récupérés\u00a0: cette page ne peut donc pas indiquer quels modèles utilise «\u202fExpliquer en langage clair\u202f».',
		aiCache:
			'Les lignes d’explication vérifiées sont mises en cache sur le serveur pendant 7 jours au plus, indexées par un hash des preuves, sans lien avec votre compte.',
		csp: 'La politique de sécurité du contenu de la page ne restreint pas les connexions à ces hôtes\u00a0: ce tableau décrit ce que fait la page, non ce qui lui est interdit.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Autorisation de dépense illimitée',
				blurb:
					'L’approve USDC signé pendant le détournement de l’interface de Curve (août 2022), simulé sur l’état actuel de la blockchain.'
			},
			'permit2-approve': {
				title: 'Autorisation Permit2 accordée à une adresse inconnue',
				blurb:
					'Permit2.approve pour l’USDC\u00a0: montant maximal, sans expiration, au profit d’une adresse de test.'
			},
			'uniswapx-order': {
				title: 'Ordre UniswapX',
				blurb: 'Un ordre Dutch V2 réel, signé via Permit2 et exécuté sur le réseau principal.'
			},
			'cow-hooks': {
				title: 'Ordre CoW avec hooks',
				blurb:
					'Un vrai ordre CoW Protocol dont les app data nomment des hooks\u202f; le document est récupéré par son hash.'
			},
			eip7702: {
				title: 'Délégation EIP-7702',
				blurb:
					'Un compte qui délègue son code à un contrat de 29 octets, simulé à la position exacte de la transaction dans son bloc.'
			},
			userop: {
				title: 'Opération utilisateur ERC-4337',
				blurb:
					'Un compte intelligent qui envoie de l’USDC, avec une signature que son compte n’accepte pas.'
			},
			'safe-multisend': {
				title: 'Transaction Safe',
				blurb:
					'Un vrai lot Safe{Wallet} (MultiSend) tel qu’un propriétaire le signe, reconstitué à partir de son exécution sur le réseau principal.'
			},
			'personal-sign': {
				title: 'Sign-In with Ethereum',
				blurb: 'Un message de connexion personal_sign (format EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Comprendre ce que vous signez',
		description:
			'Elume explique les demandes de signature Ethereum par des affirmations qui précisent chacune d’où elles viennent\u00a0: ce que vous signez, ce que cela permet à d’autres, et ce qui reste inconnu. Elume ne vous dit jamais s’il faut signer.',
		title: 'Comprendre ce que vous signez.'
	},
	ai: {
		auto: 'Expliquer automatiquement',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Expliqué automatiquement' : 'L’explication par l’IA s’est lancée automatiquement'}${billed && n ? `\u202f; elle utilise ${pts(n)} uniquement lorsqu’une explication est produite` : ''}`,
		askEachTime: 'Me demander à chaque fois',
		dismiss: 'Continuer d’expliquer automatiquement (masquer cette note)',
		no: 'Non',
		gate: {
			line: (n: number | null) =>
				n
					? `L’explication par l’IA nécessite une connexion · ${pts(n)} par demande`
					: 'L’explication par l’IA nécessite une connexion',
			go: 'Se connecter et expliquer',
			details: 'Détails',
			points: [
				'Vous signez un message de connexion sur sub3.dev avec votre portefeuille\u202f; cela ne coûte rien',
				'Ce rapport (qui contient votre adresse) est envoyé à Elume et aux modèles d’IA',
				'Tout le reste dans le navigateur est gratuit, sans connexion'
			],
			privacy: 'Où vont vos données'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Ce qui est envoyé\u00a0: ce rapport, qui contient votre adresse et les données d’appel (jamais vos clés). Il part au serveur d’Elume, qui le transmet ${ai?.provider ? `via ${ai.provider} ` : ''}${ai?.writer ? `au modèle qui rédige l’explication (${ai.writer})` : 'au modèle qui rédige l’explication'} et ${ai?.verifier ? `au modèle qui la vérifie (${ai.verifier})` : 'au modèle qui la vérifie'}.`,
		sendGo: 'Envoyer et expliquer',
		signin: {
			what: 'La connexion passe par sub3.dev, le service de connexion et de paiement qu’utilise Elume\u00a0: votre portefeuille affiche un message de connexion à signer (une signature que vous pouvez d’abord coller ici et analyser). Se connecter ne coûte rien.',
			window:
				'Le bouton ouvre une nouvelle fenêtre sur sub3.dev. Une fois la connexion établie, vous revenez ici et l’explication démarre.',
			cost: (n: number) =>
				`Une explication en langage clair d’une demande utilise ${pts(n)} (un abonnement vous donne des points)\u202f; rien n’est utilisé si aucune n’est produite.`,
			free: 'L’analyse dans le navigateur est gratuite et ne nécessite aucune connexion.',
			go: 'Se connecter avec sub3 et expliquer',
			back: 'Connexion avec sub3 établie\u00a0: explication en cours.'
		},
		cancel: 'Annuler',
		waiting: 'En attente de la fin du rapport…',
		noPoints:
			'Vous n’avez plus de points. Achetez un pack de points, ou attendez le prochain cycle de votre abonnement.',
		noPlan: (frozen: number) =>
			`Aucun abonnement actif\u00a0: les points ne sont utilisables qu’avec un abonnement. Abonnez-vous d’abord.${frozen > 0 ? ` ${frozen === 1 ? 'Votre point redeviendra alors utilisable' : `Vos ${pts(frozen)} redeviendront alors utilisables`}.` : ''}`,
		subscribe: (price: string) => `S’abonner · ${price} par mois`,
		buy: (price: string) => `Acheter un pack de points · ${price}`,
		yourAccount: 'Votre compte',
		tooMany: (seconds?: number) =>
			seconds
				? `Trop de requêtes. Réessayez dans ${p.number(seconds)} s.`
				: 'Trop de requêtes. Réessayez dans un instant.',
		notConfigured:
			'Les explications en langage clair ne sont pas disponibles sur ce serveur pour le moment.',
		noAnswer: 'Pas de réponse du serveur d’Elume. Vérifiez la connexion.',
		retry: 'Réessayer',
		ownWording: 'la formulation du rapport lui-même',
		recorded: 'Cette explication par l’IA a été enregistrée avec le cas',
		cost: (n: number) =>
			`Une explication d’une demande coûte ${pts(n)}\u202f; rien n’est décompté si aucune explication n’est produite. Consulter à nouveau la même demande dans la journée affiche le dernier résultat sans décompter de point.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Cette demande a déjà été comptée au cours des dernières 24 heures\u00a0: aucun point décompté.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${pts(c.points)} ${c.points < 2 ? 'décompté' : 'décomptés'}${c.kind === 'plan' ? ' de votre abonnement' : ' d’un pack de points'}${typeof c.left === 'number' ? `\u202f; ${c.left === 0 ? 'il ne reste aucun point' : `il reste ${pts(c.left)}`}` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Bac à sable — argent de test',
		hint: 'La facturation passe par le bac à sable de sub3\u00a0: de l’USDC de test sur Arc Testnet'
	},
	account: {
		metaTitle: 'Compte · Elume',
		title: 'Compte',
		lede: 'L’analyse dans le navigateur est gratuite et ne demande aucun compte\u00a0: coller une demande, le rapport complet, la simulation, les preuves, les liens directs et l’intégration. Un compte ne sert qu’à l’explication en langage clair et à l’API HTTP.',
		yours: 'Votre compte',
		unavailableTitle: 'Non disponible ici',
		unavailable:
			'Les comptes ne sont pas configurés sur ce serveur. L’analyse n’en nécessite aucun\u00a0:',
		inspectLink: 'analyser une demande',
		offTitle: 'La facturation est désactivée sur ce serveur',
		off: 'Une configuration de développement locale\u00a0: l’API et les explications sont ouvertes, sous une identité de développement fixe.',
		signInTitle: 'Connexion',
		signInText:
			'sub3 est le service de connexion et de paiement qu’utilise Elume. S’y connecter est en soi une signature\u00a0: votre portefeuille affiche un message de connexion, que vous pouvez d’abord coller ici et analyser. Aucune transaction, aucun coût, et Elume ne voit jamais aucune clé. La session est conservée dans ce navigateur pendant sept jours au plus.',
		signIn: 'Se connecter avec sub3',
		freeNote:
			'L’analyse dans votre navigateur est gratuite, sans connexion\u202f; une explication par l’IA et l’analyse par l’API coûtent des points.',
		signedIn: 'Connexion établie',
		confirming: 'Confirmation de l’adresse auprès du serveur…',
		validUntil: (when: number) => `Session valable jusqu’au ${d.time(when)}.`,
		refresh: 'Actualiser',
		signOut: 'Se déconnecter',
		plan: 'Abonnement et points',
		activeUntil: (end: number) => `actif jusqu’au ${d.day(end)}`,
		ended: (end: number) => `terminé le ${d.day(end)}`,
		noPlan: 'Aucun abonnement.',
		balance: (n: number) =>
			n === 0 ? 'Aucun point restant' : `${pts(n)} ${n < 2 ? 'restant' : 'restants'}`,
		planPart: (n: number, end: number | null) =>
			`Dont ${pts(n)} de l’abonnement pour ce cycle${end ? `, ${n < 2 ? 'qui expire' : 'qui expirent'} le ${d.day(end)}` : `, ${n < 2 ? 'qui expire' : 'qui expirent'} avec le cycle`}.`,
		frozen: (n: number) =>
			`${n < 2 ? `${pts(n)} supplémentaire deviendra utilisable` : `${pts(n)} supplémentaires deviendront utilisables`} avec un abonnement.`,
		rule: (n: number) =>
			`L’analyse dans votre navigateur ne coûte aucun point. Expliquer une demande avec l’IA coûte ${pts(n)}, tout comme analyser une demande par l’API. Consulter à nouveau la même demande dans la journée affiche le dernier résultat sans décompter de point\u202f; la recalculer coûte ${morePts(n)}. Rien n’est décompté en cas d’échec.`,
		autoExplain: (n: number) =>
			`Expliquer automatiquement avec l’IA à l’ouverture d’un rapport (${pts(n)} par demande)`,
		pending: 'Un paiement est encore en cours de confirmation.',
		buyTitle: 'Abonnement et packs de points',
		buyText: (sandbox: boolean) =>
			`Payé en USDC via le paiement hébergé de sub3${sandbox ? ', sur un réseau de test avec de l’USDC de test' : ''}. Elume ajoute les points une fois le paiement confirmé sur la blockchain.`,
		planEyebrow: 'Abonnement',
		planPoints: (n: number) => `${pts(n)} par cycle`,
		packEyebrow: 'Pack de points',
		perMonth: 'par mois',
		packTitle: (n: string) => (n === '1' ? '1 point' : `${n} points`),
		packNeedsPlan: 'Les packs de points complètent un abonnement\u00a0: abonnez-vous d’abord.',
		renew: 'Renouveler',
		subscribe: 'S’abonner',
		buy: 'Acheter',
		freeTitle: 'Gratuit, sans compte',
		free: [
			'Le rapport complet pour toute demande\u00a0: classification, contrats et sources, arguments, descripteurs ERC-7730, lectures sur la blockchain, simulation, chaque point non déterminé.',
			'Les liens directs vers un rapport (`/inspect#r=…`), et le rapport intégrable (`/embed`) pour les portefeuilles et les dapps.',
			'Le rapport est établi dans votre navigateur, qui lit la blockchain par un nœud RPC. Voir la documentation pour l’API.'
		],
		docsLink: 'la documentation pour les développeurs',
		apiError: {
			invalid_request: 'Le serveur n’a pas accepté la requête.',
			sign_in: 'Reconnectez-vous.',
			payment_required: 'Cela nécessite des points.',
			not_found: 'Non disponible sur ce serveur.',
			too_large: 'Le rapport est trop volumineux pour être envoyé.',
			rate_limited: 'Trop de requêtes. Réessayez dans un instant.',
			not_configured: 'Non disponible sur ce serveur.',
			upstream: 'Un service dont dépend le serveur n’a pas répondu. Réessayez dans un instant.',
			network: 'Pas de réponse du serveur.',
			other: (status: number) => `Le serveur a répondu par une erreur (HTTP ${status}).`,
			saidBy: { server: 'texte d’origine du serveur', browser: 'texte d’origine du navigateur' }
		},
		notice: {
			expired: 'Votre session a expiré ou n’est plus valable. Reconnectez-vous.',
			explainExpired: 'Votre session a expiré. Reconnectez-vous pour obtenir l’explication.',
			invalid: 'Session non valable, veuillez vous reconnecter.',
			mismatch: 'La connexion n’a pas pu être confirmée pour cette adresse. Reconnectez-vous.',
			notConfigured: 'La connexion n’est pas configurée sur ce serveur.',
			wrongSite: 'Ce lien ne mène pas au site sub3 de ce serveur.',
			confirmed: 'Paiement confirmé.',
			confirming: 'Paiement reçu, en attente de confirmation…',
			stillConfirming:
				'Confirmation toujours en cours. Actualisez dans une minute\u00a0: le paiement s’affichera ici une fois confirmé.',
			closed: 'La fenêtre sub3 a été fermée avant la fin.',
			cancelled: 'Annulé.',
			ignored:
				'Un résultat de connexion ou de paiement que cette page n’avait pas demandé a été ignoré.',
			sub3: 'sub3 s’est arrêté avant la fin.',
			sub3By: 'texte d’origine de sub3',
			audience: (origin: string, audience: string) =>
				`Cette adresse (${origin}) n’est pas celle où ce site gère la connexion\u202f; ouvrez-le depuis ${audience} pour vous connecter`
		}
	},
	embed: {
		metaTitle: 'Rapport Elume',
		open: 'Ouvrir dans Elume',
		waiting: 'En attente d’une demande.',
		waitingHint:
			"Transmettez-en une dans le fragment de l’URL (`#r=…`) ou avec `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Expliquer ce que vous signez. Montrer ce que cela fait.'
	},
	docs: {
		metaTitle: 'Développeurs · Elume',
		description:
			'Elume pour les agents et les développeurs d’applications\u00a0: l’API HTTP, les packs de points x402, le rapport intégrable, les liens directs et le modèle de preuves.',
		eyebrow: 'Pour les agents et les développeurs d’applications',
		title: 'Développeurs',
		lede: 'Un seul moteur, deux accès\u00a0: le rapport gratuit dans un navigateur (aussi en intégration et par lien direct), et une API HTTP pour les agents et les backends. Les agents peuvent lire tout ce qui suit en une seule requête sur `/llms.txt`, et le schéma lisible par machine sur `/api/v1/openapi.json`.',
		shortcut: 'Sur la page Analyser, appuyez sur ⌘/Ctrl + Entrée pour lancer l’analyse.',
		server: 'Ce serveur',
		billing: 'facturation',
		billingMode: {
			live: 'production',
			sandbox: 'bac à sable',
			off: 'désactivée',
			unconfigured: 'non configurée'
		},
		colon: '\u00a0: ',
		sentenceGap: ' ',
		aiAvailable: 'Explication par l’IA',
		available: 'disponible',
		notConfigured: 'non configurée',
		prices: (n: number) => `prix\u00a0: ${pts(n)} par demande`,
		notAvailable: 'API payante non disponible ici\u00a0: ',
		onPage: 'Sur cette page',
		toc: {
			evidence: 'Le modèle de preuves',
			deepLink: 'Liens directs',
			capture: 'Capturer une demande (développeurs)',
			embed: 'Intégrer le rapport',
			api: 'API HTTP',
			x402: 'Payer en tant qu’agent (x402)',
			errors: 'Erreurs'
		},
		evidenceText:
			'Un rapport est un ensemble d’affirmations\u00a0: des faits (un libellé et une valeur) et des observations (un titre et un détail), classés en constats, effets, risques potentiels, interprétations, points non déterminés. Chacune porte une `basis`\u00a0: la façon dont elle est connue. Aucun champ ne contient de verdict sur la sécurité\u202f; n’en déduisez aucun.',
		evidencePoints: [
			'Du plus fort au plus faible\u00a0: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Une affirmation qui repose sur plusieurs fondements prend le plus faible d’entre eux.',
			'Une section encore en cours est en attente (pending)\u202f; les parties en attente, ignorées ou non vérifiées sont non déterminées, jamais «\u202faucune\u202f».',
			'Chaque rapport porte aussi un `gist`\u00a0: la courte liste, établie par le moteur, de ce que fait et permet la demande, chaque élément reprenant une affirmation du rapport, avec le fondement de cette affirmation.',
			'Et un `brief`\u00a0: la lecture en clair sous forme de données, chaque ligne étant un id avec des emplacements étiquetés par rôle et des conditions. Affichez toutes les conditions d’une ligne, ou n’affichez pas la ligne. Les emplacements et conditions de chaque id\u00a0: `/api/v1/brief-table.json`.',
			'L’explication par l’IA est une reformulation\u00a0: chaque phrase cite des id de preuves (`E1`, `E2`, …, tirés de `evidence`), porte le fondement le plus faible parmi eux, et est écartée si elle ne cite rien ou formule un verdict.'
		],
		deepLinkText:
			'Créez un lien direct vers un rapport\u00a0: `/inspect#r=<base64url JSON>`, avec `{ request, chain?, at?, appData? }`. Le fragment lui-même n’est jamais envoyé à un serveur\u202f; le navigateur du visiteur établit le rapport et, pour lire la blockchain, envoie l’appel et les adresses à un nœud RPC (le relais d’Elume par défaut) et à des registres publics. Commencez le chemin par le préfixe d’une langue pour la choisir (`/zh-hans/inspect#r=…` pour le chinois simplifié). «\u202fCopier le lien\u202f» sur un rapport en crée un.',
		deepLinkCode: 'Construire un lien direct',
		captureText:
			'Pour les développeurs qui testent leur propre site sur leur propre machine, avec un portefeuille qui ne sait pas copier une demande\u00a0: dans la console de développement de cette page, avant de cliquer sur le bouton du site, exécutez la ligne ci-dessous. Chaque demande que le site adresse au portefeuille est alors journalisée en JSON\u202f; collez dans Elume la ligne contenant eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 ou personal_sign. Ne le faites que sur un site que vous contrôlez, et n’exécutez jamais du code que quelqu’un d’autre vous envoie.',
		captureCode: 'Journaliser ce qu’une page demande au portefeuille',
		captureCaveats: [
			'Cela montre ce que le site a envoyé, pas ce que le portefeuille signera\u00a0: le portefeuille peut modifier le nonce et le gas.',
			'Si rien n’apparaît dans le journal, le site utilise probablement un autre objet fournisseur (EIP-6963).',
			'L’onglet Réseau (Network) n’affiche pas les demandes adressées au portefeuille (elles passent par une messagerie interne à la page)\u00a0: un eth_estimateGas ou un eth_call qui s’y trouve n’est que l’estimation du site lui-même.'
		],
		embedText:
			'`/embed` est le rapport sans le site autour, pour une iframe dans un portefeuille ou une dapp. Il établit le rapport dans le navigateur de l’utilisateur final (en lisant la blockchain par un nœud RPC, le relais d’Elume par défaut) et il est gratuit. Transmettez la demande par le fragment (comme ci-dessus, `/embed#r=…`) ou par message\u00a0:',
		embedCode: 'Intégrer et communiquer',
		embedTable: {
			message: 'Message',
			direction: 'Sens',
			body: 'Contenu',
			toFrame: 'vers le cadre',
			fromFrame: 'depuis le cadre',
			inspect: '`request` (objet ou texte exact), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'il est à l’écoute',
			report:
				'`report`\u00a0: le résultat du moteur en JSON simple, une fois toutes les sections terminées',
			resize: '`height` en pixels CSS'
		},
		embedNote:
			'Seuls les messages de la fenêtre qui intègre le cadre sont lus\u202f; le premier fixe son origine, et `elume:report` et `elume:resize` ne partent que vers cette origine. Une demande transmise uniquement dans le fragment est affichée, mais aucun rapport n’est envoyé. Ajoutez `?theme=light` ou `?theme=dark` pour fixer le thème, `?lang=zh` pour la langue.',
		apiText:
			'JSON en entrée et en sortie, CORS ouvert, grands entiers en chaînes décimales. Le serveur exécute le même moteur que le navigateur, avec deux différences qu’il indique dans `meta`\u00a0: il s’exécute sur le serveur (`ranOn`), et il ne compile jamais les sources des contrats\u00a0: la vérification est celle du canal de sources (`sources: "trusted-channel"`).',
		configNoteStrong: 'Dépend de la configuration du serveur.',
		configNote:
			'Les points d’accès payants nécessitent que la facturation sub3 soit configurée (production ou bac à sable)\u202f; sinon ils répondent `503 not_configured`. Avec la facturation désactivée (développement local uniquement), ils sont ouverts. L’explication nécessite aussi un modèle de langage configuré (`ai` dans `/api/v1/config`).',
		endpoints: {
			endpoint: 'Point d’accès',
			auth: 'Authentification',
			what: 'Rôle',
			public: 'public',
			bearerOrX402: 'Bearer (packs de points x402)',
			bearer: 'Bearer',
			config: 'Mode de facturation, site et produit sub3, disponibilité de l’IA, prix.',
			inspect:
				'Un rapport pour une demande\u202f; avec `explain: true`, aussi une explication, au même prix.',
			explain:
				'Une explication d’un rapport (issu du navigateur ou d’inspect). Les preuves sont recalculées sur le serveur.',
			account: 'Abonnement, points et liens d’achat.',
			openapi: 'Le schéma.'
		},
		inspectTitle: 'Inspect',
		inspectText:
			'Champs facultatifs\u00a0: `chain` (si la demande n’en indique aucune), `at` (`"latest"`, un numéro de bloc ou un hash de transaction\u00a0: l’état juste avant elle), `rpc` (https uniquement), `appData` (le document d’un ordre CoW, octets exacts), `auditors` (adresses d’auditeurs ERC-8176), `explain`, `locale`.',
		request: 'Requête',
		deadline:
			'Si le délai interrompt l’exécution, la réponse est quand même 200, avec `meta.complete: false` et les sections inachevées dans `meta.pending`\u00a0: celles-ci sont non déterminées, pas absentes.',
		explainTitle: 'Explain',
		signInTitle: 'Connexion',
		signInText:
			'L’identité est un jeton de session sub3 (un JWT EdDSA dont l’audience est cette origine), envoyé comme `Authorization: Bearer`. Les personnes l’obtiennent par la connexion hébergée de sub3 (la page du compte s’en charge)\u202f; les agents qui n’ont qu’une clé de portefeuille suivent la procédure de connexion sans interface décrite dans `/llms.txt`.',
		x402Cost: (n: number) =>
			`Coût\u00a0: ${pts(n)} par demande (inspect, avec ou sans \`explain\`\u202f\u202f; ou explain). Les points d’un abonnement sont décomptés en premier, puis les packs de points, qui complètent un abonnement et ne sont utilisables que tant qu’un abonnement est actif. Rien n’est utilisé pour une exécution qui échoue ou ne produit rien. Si la même demande est renvoyée dans la journée, l’API rend le résultat enregistré la dernière fois (\`meta.stored\`) sans décompter de point\u202f; pour la recalculer, envoyez \`fresh: true\`, pour ${morePts(n)}.`,
		x402Steps: [
			'Appelez l’API. Si vous êtes à court de points, elle répond `402 payment_required`\u00a0: avec `reason: "no_points"` et des liens `purchase` (les ressources x402 de sub3 pour les packs de points) ainsi qu’un `checkout` hébergé\u202f; ou, sans abonnement actif, `reason: "no_plan"` et la page `subscribe` hébergée de l’abonnement, destinée à une personne.',
			'Si `pending` > 0, un paiement est encore en cours de confirmation\u00a0: attendez et réessayez\u202f; ne payez pas une seconde fois.',
			'Sinon, faites un GET sur une `purchase[].url` avec un client x402 (schéma `exact`). sub3 effectue le règlement et renvoie la commande.',
			'Renvoyez la même requête (un `Idempotency-Key` la limite à un seul débit). Elume lit la commande auprès de sub3 et ajoute ses points une seule fois.'
		],
		x402More:
			'Les étapes exactes, les en-têtes et les règles de nouvel essai figurent dans `/llms.txt`.',
		errorsShape: '`{ "error": "<pour les personnes>", "code": "<pour les programmes>" }`',
		errorCols: { status: 'Statut', code: 'Code', meaning: 'Signification' },
		errors: {
			invalid_request: 'Le corps n’est pas une demande que cette API sait lire.',
			sign_in: 'Le jeton est absent, expiré, ou destiné à une autre origine.',
			payment_required:
				'Aucun point à utiliser\u00a0: il n’en reste plus (`no_points`), ou aucun abonnement n’est actif (`no_plan`)\u202f; ce qu’il faut acheter est indiqué.',
			too_large: 'Le corps est trop volumineux.',
			conflict:
				'La même demande est déjà en cours pour ce compte\u202f; réessayez une fois qu’elle est terminée.',
			rate_limited:
				'Trop de requêtes de ce compte ou de cette adresse en peu de temps (inspect comme explain)\u202f; attendez le nombre de secondes qu’indique `Retry-After`.',
			unfaithful: 'Aucune explication n’a passé la vérification des preuves. Aucun point utilisé.',
			not_configured:
				'Non configuré ici, ou sub3 / le modèle n’a pas répondu\u00a0: inconnu, jamais «\u202fimpayé\u202f».'
		}
	},
	error: {
		notFoundTitle: 'Page introuvable',
		notFound: 'Il n’y a pas de page à cette adresse.',
		noCase: 'Il n’y a pas de cas à cette adresse.',
		failedTitle: 'Cette page n’a pas pu être affichée',
		failed: 'Un problème est survenu lors de son affichage. Essayez de recharger la page.',
		status: (code: number) => `Erreur ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Analyser une demande',
		cases: 'Parcourir les cas'
	}
};

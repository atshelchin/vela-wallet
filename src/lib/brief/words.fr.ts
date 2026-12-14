/**
 * La vue simple en français : chaque phrase, légende et condition est un gabarit
 * (src/lib/locale/text/template.ts) que `variants.ts` choisit et remplit. Le sélecteur de
 * perspective (`{@who|signer:…|observer:…}`) s’adresse à celui qui va signer, ou parle d’une
 * transaction déjà envoyée (description au présent, comme l’anglais).
 *
 * Comment les phrases s’emboîtent. `variants.ts` insère certaines phrases de cette table dans
 * d’autres (actif, compte, autre partie), et aucune valeur ne reçoit d’article, de contraction ni
 * d’élision du gabarit :
 * - autre partie (nom, adresse, « une adresse que la demande n’indique pas ») : après « à », « par »,
 *   « pour », « sur », « via », un verbe, ou en sujet ;
 * - compte (« votre compte », « le Safe 0x… », « ce compte », une adresse) : porte son propre
 *   déterminant ; il se place en sujet, après « depuis », « sur », « pour », « par », « que détient »,
 *   ou entre parenthèses, jamais après « de » ni « à » ;
 * - actif : un groupe nominal complet quand il a un propriétaire (« vos USDT », « les USDT de
 *   l’expéditeur », « les USDT que détient 0x… »), sinon un symbole nu ; un symbole qui pourrait
 *   commencer par une voyelle n’est jamais précédé de « de » (« de USDT » / « d’USDT ») : il suit
 *   un deux-points, une parenthèse ou « tous » ;
 * - montant (« 100 USDT », « illimité ») : après « jusqu’à », un verbe, ou entre parenthèses.
 * « Illimité » porte toujours sur le montant, jamais sur la durée ; « avant le {date} » est une
 * échéance, « jusqu’à {montant} » un plafond.
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_FR = {
	w: {
		noone: 'une adresse que cette ligne n’indique pas (voir l’étape ①)',
		tokens: 'jetons',
		you: '{@who|signer:vous|observer:l’expéditeur}',
		yourAccount: '{@who|signer:votre compte|observer:le compte de l’expéditeur}',
		balanceAt:
			'{@who|signer:{all|true:tous |false:}{owned|true:les jetons du contrat {at} que détient {owner}|false:vos jetons du contrat {at}}|observer:{all|true:tous |false:}{owned|true:les jetons du contrat {at} que détient {owner}|false:les jetons du contrat {at} que détient l’expéditeur}}',
		assets: 'des actifs',
		thisAccount: '{safe|true:le Safe|false:ce compte}',
		nativeNote: 'monnaie native: celle du réseau (aucun réseau choisi)',
		prose: '{text}',
		sep: ' · ',
		contains: 'Ce qu’elle contient (rien de tout cela n’a lieu):',
		notHappening: 'ce que la demande tente de faire; dans cette simulation, cela n’a pas lieu',
		customError: 'erreur personnalisée {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{units} {wei|true:wei|false:unités de base} {less|true:de moins|false:de plus}',
		callIndex: 'appel {n}',
		verbatim: '{text} (formulation d’Elume)',
		owned: 'les {asset} que détient {owner}',
		yours: '{@who|signer:vos {asset}|observer:les {asset} de l’expéditeur}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} unités brutes{hasAsset|true: ({asset})|false:}',
		unlimited: 'illimité',
		safe: 'le Safe {address}',
		tokenPending: 'un jeton (nom en cours de lecture)',
		tokenAt: 'le jeton du contrat {address}',
		tokensAt: 'jetons du contrat {address}',
		describedBy:
			'selon le descripteur ERC-7730 publié par {hasOwner|true:{owner}|false:un éditeur qu’il ne nomme pas}{via|true: pour l’implémentation qu’exécute ce proxy|false:} · {attested|true:attesté|false:non attesté}',
		field: '{label}: {value}',
		unresolved: 'unités non déterminées (valeur brute {raw})',
		undisplayed: 'arguments que le descripteur n’affiche pas: {names}',
		notEffective: 'sans effet en l’état',
		controlAny: 'les paramètres de contrôle',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL vers {target}{named|true:, {name}|false:}|named:appel à la fonction {name} sur {target}|selector:appel à {target}; d’après son sélecteur, fonction {name}|other:appel à {target}}',
		payment: '{amount} pour {to}',
		payments: '{list}{hasMore|true:; et {more} de plus|false:}',
		giveMany: '{asset} ×{n}',
		gives:
			'{list}{more|=0:|one:, +{more} autre groupe|many:, +{more} autres groupes|other:, +{more} autres groupes}',
		proceed: '{amount} pour {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'les éléments ci-dessus',
		aSource: 'une source',
		explorerName: '{name} (nom donné par un explorateur)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} et {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Vous autorisez {whom} à dépenser un montant illimité de fait: jusqu’à {amount} {owned|true:depuis {owner}|false:depuis votre compte}.|observer:Cette transaction autorise {whom} à dépenser un montant illimité de fait: jusqu’à {amount} {owned|true:depuis {owner}|false:depuis le compte de l’expéditeur}.}',
		upToCapped:
			'{@who|signer:Vous autorisez {whom} à dépenser jusqu’à {amount} {owned|true:depuis {owner}|false:depuis votre compte}.|observer:Cette transaction autorise {whom} à dépenser jusqu’à {amount} {owned|true:depuis {owner}|false:depuis le compte de l’expéditeur}.}',
		unlimitedAll:
			'{@who|signer:Vous autorisez {whom} à dépenser {unnamed|true:{balance}|false:{whose|yours:tous vos {sym}|owned:tous les {sym} que détient {owner}|other:tous les {sym}}}.|observer:Cette transaction autorise {whom} à dépenser {unnamed|true:{balance}|false:{whose|yours:tous les {sym} de l’expéditeur|owned:tous les {sym} que détient {owner}|other:tous les {sym}}}.}',
		upToAll:
			'{@who|signer:Vous autorisez {whom} à dépenser {unnamed|true:{balance}|false:{hasAmount|true:{whose|yours:tous vos {sym}|owned:tous les {sym} que détient {owner}|other:tous les {sym}}|false:{whose|yours:vos {sym}|owned:les {sym} que détient {owner}|other:des {sym}}}}.|observer:Cette transaction autorise {whom} à dépenser {unnamed|true:{balance}|false:{hasAmount|true:{whose|yours:tous les {sym} de l’expéditeur|owned:tous les {sym} que détient {owner}|other:tous les {sym}}|false:{whose|yours:les {sym} de l’expéditeur|owned:les {sym} que détient {owner}|other:des {sym}}}}.}',
		allNote: 'montant: {amount}',
		all: '{@who|signer:Vous autorisez {whom} à transférer {unnamed|true:{balance}|false:{whose|yours:tous vos {sym}|owned:tous les {sym} que détient {owner}|other:tous les {sym}}}.|observer:Cette transaction autorise {whom} à transférer {unnamed|true:{balance}|false:{whose|yours:tous les {sym} de l’expéditeur|owned:tous les {sym} que détient {owner}|other:tous les {sym}}}.}',
		onceAny:
			'{@who|signer:Vous permettez à {whom} de prélever {whose|yours:de vos {sym}|owned:des {sym} que détient {owner}|other:des {sym}} à hauteur du montant de son choix, en une seule fois.|observer:Cette transaction permet à {whom} de prélever {whose|yours:des {sym} de l’expéditeur|owned:des {sym} que détient {owner}|other:des {sym}} à hauteur du montant de son choix, en une seule fois.}',
		onceUpTo:
			'{@who|signer:Vous permettez à {whom} de prélever jusqu’à {amount} {owned|true:sur {owner}|false:sur votre compte}, une seule fois.|observer:Cette transaction permet à {whom} de prélever jusqu’à {amount} {owned|true:sur {owner}|false:sur le compte de l’expéditeur}, une seule fois.}',
		once: '{@who|signer:Vous permettez à {whom} de prélever {whose|yours:de vos {sym}|owned:des {sym} que détient {owner}|other:des {sym}}, une seule fois.|observer:Cette transaction permet à {whom} de prélever {whose|yours:des {sym} de l’expéditeur|owned:des {sym} que détient {owner}|other:des {sym}}, une seule fois.}',
		revokeNote: 'autorisation fixée à {amount}',
		revoke:
			'{@who|signer:Vous révoquez l’autorisation de dépense accordée à {whom} pour {whose|yours:vos {sym}|owned:les {sym} que détient {owner}|other:les {sym}}.|observer:Cette transaction révoque l’autorisation de dépense accordée à {whom} pour {whose|yours:les {sym} de l’expéditeur|owned:les {sym} que détient {owner}|other:les {sym}}.}'
	},
	run: {
		unread: 'solde du jeton {token} non lu',
		balances: 'soldes: {list}',
		changesInAll:
			'{n|=0:aucune modification|one:{n} modification|many:{n} de modifications|other:{n} modifications} au total',
		changesIn: 'les modifications portent sur {owner}',
		controlAny: 'elle modifie le code qu’exécute un compte, ou l’adresse qui l’administre',
		grants: '{n|one:{n} autorisation|many:{n} d’autorisations|other:{n} autorisations}',
		grant:
			'Autorisation en vigueur{hasSpender|true: pour {spender}|false:}{unlimited|true:: {unnamed|true:{symbol}, montant illimité|false:{hasSymbol|true:{symbol}|false:jetons}, montant illimité}|false:{hasAmount|true:: {amount}|false:{hasSymbol|true:: {symbol}|false:}}}',
		readBack: 'autorisation relue après l’exécution: {amount}',
		revocations: '{n|one:{n} révocation|many:{n} de révocations|other:{n} révocations} au total',
		revoked:
			'Autorisation révoquée{hasSymbol|true: ({symbol})|false:}: {hasSpender|true:{spender}|false:le bénéficiaire} ne peut plus dépenser ce jeton',
		nonce:
			'nonce d’autorisation {n}: {used|yes:déjà utilisé (cette signature ne peut plus servir)|no:pas encore utilisé|other:utilisation non déterminée}'
	},
	order: {
		toYou: '{@who|signer:{n} pour vous|observer:{n} pour l’expéditeur}',
		toOthers: '{n} pour d’autres adresses',
		pays: 'quiconque l’exécute {n|=0:ne remet aucun élément|one:remet {n} élément|many:remet {n} d’éléments|other:remet {n} éléments}{hasSplit|true:: {split}|false:}',
		paysSplit: 'quiconque l’exécute remet: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} envoie|false:Vous envoyez} {what} à {to}.|observer:{owned|true:{owner^} envoie|false:Cette transaction envoie} {what} à {to}.}',
		ReceiveAsset:
			'{@who|signer:Vous recevez {what}{hasFrom|true: (provenance: {from})|false:}.|observer:L’expéditeur reçoit {what}{hasFrom|true: (provenance: {from})|false:}.}',
		SwapOther: 'un autre jeton',
		SwapVia: 'via {via}',
		Swap: '{@who|signer:Vous échangez {give} contre {get}.|observer:Cette transaction échange {give} contre {get}.}',
		Order:
			'{@who|signer:Vous passez un ordre: vendre {give}{hasGet|true: contre {get}|false:}.|observer:Cette transaction passe un ordre: vendre {give}{hasGet|true: contre {get}|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} élément|many:{items} d’éléments|other:{items} éléments} de {kinds|one:{kinds} collection|many:{kinds} de collections|other:{kinds} collections}',
		OrderManyItems: '{items|one:{items} élément|many:{items} d’éléments|other:{items} éléments}',
		OrderManyAmong: 'dont {asset}',
		OrderMany:
			'{@who|signer:Vous passez un ordre: vendre {what} en une seule fois{hasGet|true:, pour recevoir {get} au total|false:}.|observer:Cette transaction passe un ordre: vendre {what} en une seule fois{hasGet|true:, pour recevoir {get} au total|false:}.}',
		HandControl:
			'{@who|signer:Vous confiez à {to} le contrôle {hasWhose|true:sur {whose}|false:du compte}.|observer:Cette transaction confie à {to} le contrôle {hasWhose|true:sur {whose}|false:du compte}.}',
		NameDelegate:
			'{@who|signer:Vous permettez à {controller} d’agir pour {hasWhose|true:{whose}|false:vous} dans {hasScope|true:{scope}|false:un contrat}{hasAmount|true:, jusqu’à {amount}|false:}.|observer:Cette transaction permet à {controller} d’agir pour {hasWhose|true:{whose}|false:l’expéditeur} dans {hasScope|true:{scope}|false:un contrat}{hasAmount|true:, jusqu’à {amount}|false:}.}',
		DelegateAccountThis: 'ce compte',
		DelegateAccount:
			'{@who|signer:Vous confiez le contrôle sur {whose} au code de l’adresse {delegate}{hasN|true: (dans {n|one:{n} autorisation EIP-7702|many:{n} d’autorisations EIP-7702|other:{n} autorisations EIP-7702})|false:}{hasBefore|true:, à la place de son code actuel ({before})|false:}.|observer:Cette transaction confie le contrôle sur {whose} au code de l’adresse {delegate}{hasN|true: (dans {n|one:{n} autorisation EIP-7702|many:{n} d’autorisations EIP-7702|other:{n} autorisations EIP-7702})|false:}{hasBefore|true:, à la place de son code actuel ({before})|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Vous signez une autorisation de transfert{hasGive|true: portant sur {give}|false:}{hasOwner|true: depuis {owner}|false:} vers {to}, utilisable une seule fois{ends|true:, valable uniquement avant le {until}|false:, sans date d’expiration}{hasBy|true:, exécutable uniquement par {by}|false:} (EIP-3009).|observer:Le signataire signe une autorisation de transfert{hasGive|true: portant sur {give}|false:}{hasOwner|true: depuis {owner}|false:} vers {to}, utilisable une seule fois{ends|true:, valable uniquement avant le {until}|false:, sans date d’expiration}{hasBy|true:, exécutable uniquement par {by}|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Vous signez l’annulation d’une autorisation de transfert non utilisée (EIP-3009): une fois annulée, elle ne peut plus servir.|observer:Le signataire signe l’annulation d’une autorisation de transfert non utilisée (EIP-3009): une fois annulée, elle ne peut plus servir.}',
		SignForContract:
			'Il s’agit d’une signature destinée à {hasVerifier|true:{verifier}|false:un contrat}{hasType|true: (son type: {type})|false:}; ce que ce contrat fait de la signature une fois qu’il l’a reçue n’est pas déterminé ici.',
		ApproveSafeMessage:
			'{named|true:Le Safe {safe}|false:Le Safe} considérera ce message{hasType|true: {type}|false:} comme signé{hasThreshold|true: (seuil: {threshold|one:{threshold} signature|many:{threshold} de signatures|other:{threshold} signatures}{hasOwners|true: sur {owners|one:{owners} propriétaire|many:{owners} de propriétaires|other:{owners} propriétaires}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Vous signez un message{hasType|true: {type}|false:}{hasVerifier|true: destiné à {verifier}|false:}; Elume ne peut pas dire qui l’accepte ni ce qui se passe ensuite.|observer:Le signataire signe un message{hasType|true: {type}|false:}{hasVerifier|true: destiné à {verifier}|false:}; Elume ne peut pas dire qui l’accepte ni ce qui se passe ensuite.}',
		PrimaryTypeNote: 'type principal {type}',
		DescribedMessage:
			'Le descripteur interprète cette signature comme « {title} »{hasVerifier|true:, destinée à {verifier}|false:}.',
		ValueWord: 'des fonds',
		ValueToPrecompile:
			'{@who|signer:Vous envoyez {what} au précompilé {precompile}: un précompilé est du code intégré au réseau; aucun contrat ne peut y être déployé, et ce qui lui est envoyé ne peut pas être récupéré.|observer:Cette transaction envoie {what} au précompilé {precompile}: un précompilé est du code intégré au réseau; aucun contrat ne peut y être déployé, et ce qui lui est envoyé ne peut pas être récupéré.}',
		Precompile:
			'L’autre partie est le précompilé {precompile}: un précompilé est du code intégré au réseau; aucun contrat ne peut y être déployé, et les fonds qui lui sont envoyés ne peuvent pas être récupérés.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:Vous laissez {hasWhose|true:{whose}|false:votre compte} exécuter le code de l’adresse {code} comme s’il s’agissait du sien{hasGive|true:, avec {give}|false:}.|observer:Cette transaction laisse {hasWhose|true:{whose}|false:le compte de l’expéditeur} exécuter le code de l’adresse {code} comme s’il s’agissait du sien{hasGive|true:, avec {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Vous faites appeler {to} par {whose}|false:Vous appelez {to}}{hasGive|true:, avec {give}|false:}.|observer:{hasWhose|true:Cette transaction fait appeler {to} par {whose}|false:Cette transaction appelle {to}}{hasGive|true:, avec {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Vous appelez {to}; Elume n’a pas pu déterminer ce que fait cet appel.|observer:Cette transaction appelle {to}; Elume n’a pas pu déterminer ce que fait cet appel.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Vous appelez la fonction {fn} sur {to}.|false:Vous appelez {to}.}|observer:{hasFn|true:Cette transaction appelle la fonction {fn} sur {to}.|false:Cette transaction appelle {to}.}}',
		Deploy:
			'{@who|signer:Vous déployez un nouveau contrat{hasTarget|true:: {target}|false:}.|observer:Cette transaction déploie un nouveau contrat{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'un site',
		SignIn:
			'{@who|signer:{hasHost|true:Vous vous connectez à {site}, mais l’URI du message pointe vers {host}: la session appartient à {host}.|false:Vous vous connectez à {site}.}|observer:{hasHost|true:Le signataire se connecte à {site}, mais l’URI du message pointe vers {host}: la session appartient à {host}.|false:Le signataire se connecte à {site}.}}',
		SignMessageNote: 'Elume ne peut pas dire qui accepte cette signature ni ce qui en est fait',
		SignMessage:
			'{@who|signer:Vous signez un message{hasVerifier|true: destiné à {verifier}|false:}.|observer:Le signataire signe un message{hasVerifier|true: destiné à {verifier}|false:}.}',
		SignRawHashNote:
			'il peut s’agir du hash d’une transaction ou d’une transaction Safe: signer ce hash peut équivaloir à approuver cette transaction',
		SignRawHash:
			'{@who|signer:Vous signez 32 octets de données brutes.|observer:Le signataire signe 32 octets de données brutes.}',
		Hook: 'L’exécution de l’ordre déclenche aussi un appel à {target}.',
		NothingMoves:
			'{@who|signer:Rien ne quitte {hasAccount|true:{account}|false:votre portefeuille}.|observer:Rien ne quitte {hasAccount|true:{account}|false:le portefeuille de l’expéditeur}.}',
		RevertsCall: 'l’appel {n} échoue',
		Reverts:
			'Simulée sur l’état actuel de la blockchain, cette transaction échoue{short|true:: {why}|false:}.',
		Refused: 'Sur l’état actuel de la blockchain, l’EntryPoint refuse cette opération.',
		SkippedAuthorization:
			'Le réseau ignore cette autorisation{hasBy|true: signée par {by}|false:}: elle ne prend pas effet{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'expirée depuis le {time}',
		Expired: 'Cette signature a expiré et ne peut plus être utilisée.',
		DomainMismatch:
			'Ce jeton n’acceptera pas cette signature: son séparateur de domaine n’est pas celui qui a été signé.',
		NonceUsed:
			'Le nonce de cette signature a déjà été utilisé: sur l’état actuel de la blockchain, la signature ne peut plus servir.',
		NotYetEffective: 'Cette signature ne prend pas encore effet{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'autorisation: {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^} {hasRole|true:{role}|false:ne transfère pas vos actifs de sa propre initiative}.|observer:{spender^} {hasRole|true:{role}|false:ne transfère pas les actifs de l’expéditeur de sa propre initiative}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^} peut prélever {balance} à tout moment{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^} peut prélever à tout moment tous {owned|true:les {symbol} que détient {owner}|false:vos {symbol}}{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.|observer:{spender^} peut prélever à tout moment tous {owned|true:les {symbol} que détient {owner}|false:les {symbol} de l’expéditeur}{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.}',
		CanTakeUpToUntil:
			'{@who|signer:{spender^} peut prélever jusqu’à {what} {owned|true:sur {owner}|false:sur votre compte} tant que l’autorisation est en vigueur.|observer:{spender^} peut prélever jusqu’à {what} {owned|true:sur {owner}|false:sur le compte de l’expéditeur} tant que l’autorisation est en vigueur.}',
		RevokedCannotMoveAt:
			'Une fois l’autorisation révoquée, {whom} ne peut plus transférer {balance}.',
		RevokedCannotMove:
			'{@who|signer:Une fois l’autorisation révoquée, {whom} ne peut plus transférer {owned|true:les {symbol} que détient {owner}|false:vos {symbol}}.|observer:Une fois l’autorisation révoquée, {whom} ne peut plus transférer {owned|true:les {symbol} que détient {owner}|false:les {symbol} de l’expéditeur}.}',
		CounterpartyUnnamed: 'Elume ne connaît pas {subject}: Elume n’a aucun nom pour cette adresse.',
		NoCodeNowMany:
			'{n} adresses n’ont aucun code de contrat à ce bloc; du code peut encore y être déployé plus tard, et Elume ne peut pas savoir lequel.',
		NoCodeNow:
			'{subject^} n’a aucun code de contrat à ce bloc; du code peut encore y être déployé plus tard, et Elume ne peut pas savoir lequel.',
		FirstSeenAt: 'première apparition: {time}',
		BlockReadAt: 'ce bloc: {time}',
		NewUnlistedSeen:
			'L’autre partie, {subject}, ne figure sur aucune liste; elle apparaît pour la première fois {blocks|one:{blocks} bloc|many:{blocks} de blocs|other:{blocks} blocs}{hasAbout|true: (environ {about})|false:} avant ce bloc, et sa création n’a pas été trouvée.',
		NewUnlisted:
			'L’autre partie, {subject}, est un contrat déployé {age|unknown:peu avant ce bloc|zero:moins d’un jour avant ce bloc|other:{days|one:{days} jour|many:{days} de jours|other:{days} jours} avant ce bloc}, qui ne figure sur aucune liste.',
		DelegatedAccountOther: 'une autre adresse',
		DelegatedAccount: '{subject^} est un compte qui a délégué son code à {to}.'
	},
	role: {
		'Amount.Give': 'donné: {v}',
		'Amount.Get': 'reçu: {v}',
		'Amount.Permitted': 'autorisation: {v}',
		'Amount.Min': 'au moins {v} (minimum à recevoir, fixé par un argument de l’appel)',
		'Amount.Max': 'au plus {v} à payer',
		'Amount.Quoted': 'cotation: {v}',
		'Amount.Total': '{v} au total',
		'Asset.Give': 'donné: {v}',
		'Asset.Get': 'reçu: {v}',
		'Asset.Permitted': 'porte sur {v}',
		'Party.Spender': 'bénéficiaire: {v}',
		'Party.Recipient': 'destinataire: {v}',
		'Party.Sender': 'expéditeur: {v}',
		'Party.Operator': 'opérateur: {v}',
		'Party.Delegate': 'délégué: {v}',
		'Party.Controller': 'obtient le contrôle: {v}',
		'Party.Target': 'appel à {v}',
		'Party.Via': 'via {v}',
		'Party.Verifier': 'vérifiée par {v}',
		'Party.Site': 'site: {v}',
		'Party.Scope': 'dans {v}',
		'Party.Subject': 'objet: {v}',
		'Party.PreviousDelegate': 'remplace la délégation actuelle: {v}',
		'Account.Owner': 'compte: {v}',
		'Account.Signer': 'signataire: {v}',
		'Time.Expires': 'expire le {v}',
		'Time.UsableUntil': 'signature utilisable jusqu’au {v}',
		'Time.ReadAt': 'lecture: {v}',
		'Time.FirstSeen': 'première apparition: {v}',
		'Time.BlockRead': 'ce bloc: {v}',
		'Count.Members': '{v} au total',
		'Count.Items': '{v|one:{v} élément|many:{v} d’éléments|other:{v} éléments}',
		'Count.Collections': '{v|one:{v} collection|many:{v} de collections|other:{v} collections}',
		'Text.Reason': 'motif: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'délégué à {v}',
		'Text.EventAmount': 'l’événement indique {v}',
		'Count.CallIndex': 'appel {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'arguments: {v}',
		NotRun: 'non simulé: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v|one:{v} argument|many:{v} d’arguments|other:{v} arguments}',
		'Count.Changes':
			'{v|=0:aucune modification|one:{v} modification|many:{v} de modifications|other:{v} modifications}',
		'Count.CodeRead': 'code lu pour {v|one:{v} contrat|many:{v} de contrats|other:{v} contrats}',
		'Count.Calls': '{v|one:{v} appel|many:{v} d’appels|other:{v} appels}',
		'Count.Statements': '{v|one:{v} affirmation|many:{v} d’affirmations|other:{v} affirmations}',
		'Count.Descriptors':
			'{v|one:{v} descripteur ERC-7730|many:{v} de descripteurs ERC-7730|other:{v} descripteurs ERC-7730}',
		'Count.Generic':
			'{v|one:{v} limite commune|many:{v} de limites communes|other:{v} limites communes} à toutes les simulations',
		'Count.Others':
			'{v|one:{v} autre action|many:{v} d’autres actions|other:{v} autres actions}, dans les étapes ci-dessous',
		Proceeds: 'produit de la vente: {v}',
		'Text.Function': 'fonction {v}',
		'Text.Change': 'modification {v}',
		'Text.Selector': 'sélecteur {v}',
		Abi: '{v}',
		'Count.TokenClaims':
			'{v|one:{v} information fournie par le jeton lui-même|many:{v} d’informations fournies par les jetons eux-mêmes|other:{v} informations fournies par les jetons eux-mêmes}',
		'Count.Consideration':
			'{v|one:{v} élément demandé en paiement|many:{v} d’éléments demandés en paiement|other:{v} éléments demandés en paiement}',
		'Count.ConsiderationToOfferer':
			'{@who|signer:dont {v} pour vous|observer:dont {v} pour l’expéditeur}',
		'Count.ConsiderationToOthers': 'dont {v} pour d’autres',
		'Count.FirstSeenBlocks':
			'vu pour la première fois {v|one:{v} bloc|many:{v} de blocs|other:{v} blocs} avant ce bloc; création non trouvée',
		'Text.PrimaryType': 'type principal {v}',
		InnerCall: 'transaction Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'variation de solde: {v}',
		BalanceUnread: 'solde impossible à lire: {v}',
		'Count.AgeDays': 'déployé {v|one:{v} jour|many:{v} de jours|other:{v} jours} avant ce bloc',
		Payments: 'paiements: {v}',
		Gives: 'donné: {v}',
		Control: 'contrôle sur {v}',
		ControlWrite: '{v}',
		Allowances: 'détail: {v}',
		Described: 'selon le descripteur: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v}: aucun code à ce bloc',
		CurrentNonce: 'le Safe en est au nonce {v}',
		AuthorizationNonce: 'nonce d’autorisation {v}',
		'Party.Caller': 'soumission réservée à {v}',
		'Time.UsableFrom': 'utilisable dès le {v}',
		'Count.Contracts': '{v|one:{v} contrat|many:{v} de contrats|other:{v} contrats}',
		Precompile: 'précompilé {v}',
		'Text.UriHost': 'son URI pointe vers {v}',
		'Count.Threshold':
			'{v|one:{v} signature requise|many:{v} de signatures requises|other:{v} signatures requises}',
		'Count.Owners': '{v|one:{v} propriétaire|many:{v} de propriétaires|other:{v} propriétaires}',
		'Count.Specific':
			'{v|=0:aucun point inconnu propre à cette demande|one:{v} point inconnu propre à cette demande|many:{v} de points inconnus propres à cette demande|other:{v} points inconnus propres à cette demande}',
		'Count.Cited':
			'{v|=0:aucun n’est repris dans la vue d’ensemble|one:{v} repris dans la vue d’ensemble|many:{v} repris dans la vue d’ensemble|other:{v} repris dans la vue d’ensemble}'
	},
	notRun: {
		NoNetwork: 'aucun réseau choisi',
		Pending: 'en cours',
		Failed:
			'elle n’a pas pu être effectuée (une lecture a échoué ou une vérification n’a pas abouti)',
		NotRunnable: 'ce n’est pas un appel exécutable',
		Inconclusive: 'son résultat n’a pas pu être établi'
	},
	namedBy: {
		ElumeTable: 'fonction et arguments lus d’après la table d’Elume',
		SignatureDatabase: 'nom de fonction deviné à partir d’une base publique de signatures',
		ChannelAbi: 'fonction et arguments lus d’après l’ABI que fournit une source',
		ReproducedAbi: 'fonction et arguments lus d’après le code source reproduit ici',
		ListedCode: 'fonction et arguments lus d’après un contrat que répertorie Elume'
	},
	validation: {
		InsufficientFunds: 'le solde de l’expéditeur ne suffit pas à la payer',
		Nonce: 'son nonce ne correspond pas',
		GasLimit: 'sa limite de gas est trop basse',
		Other: 'le réseau la refuse avant son exécution'
	},
	skip: {
		BadSignature: 'sa signature ne correspond à aucune clé',
		WrongNonce: 'son nonce ne correspond pas',
		WrongChain: 'son ID de chaîne ne correspond pas',
		NonceOrCode: 'son nonce ne correspond pas, ou le compte signataire a déjà un autre code',
		NotDetermined: 'raison non déterminée',
		Other: 'la raison est dans la vue détaillée'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:vous n’avez pas encore autorisé Permit2 pour ce jeton|observer:l’expéditeur n’a pas encore autorisé Permit2 pour ce jeton}',
		NoApprovalToConduit:
			'Seaport (ou son conduit) n’a pas encore d’autorisation sur ce qui est vendu',
		NotOwner: 'l’adresse signataire ne les détient pas',
		EarlierNonce: 'une signature portant un nonce antérieur n’a pas encore été utilisée'
	},
	outcome: {
		NonceUsed: 'son nonce a déjà été utilisé',
		Expired: 'la signature a expiré',
		Skipped: 'l’autorisation est ignorée',
		DomainMismatch: 'son séparateur de domaine n’est pas celui qui a été signé',
		NotYetEffective: 'elle ne prend pas encore effet',
		Refused: 'l’EntryPoint la refuse',
		Reverts: 'elle échoue'
	},
	control: {
		Implementation: 'le code qu’il exécute',
		Owner: 'son propriétaire',
		Owners: 'ses propriétaires',
		Threshold: 'son seuil de signatures',
		Module: 'ses modules',
		Guard: 'son guard',
		FallbackHandler: 'son fallback handler',
		Delegate: 'les droits d’un délégué',
		Admin: 'ses droits d’administrateur',
		Role: 'un rôle',
		Assets: 'ses actifs',
		Settings: 'ses paramètres'
	},
	controlSlot: {
		SafeImplementation: 'implémentation',
		Eip1967Implementation: 'implémentation',
		Eip1967Admin: 'administrateur',
		Eip1967Beacon: 'beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'propriété',
		OwnershipTransferStarted: 'propriétaire en attente',
		AdminChanged: 'administrateur',
		Upgraded: 'implémentation',
		BeaconUpgraded: 'beacon',
		RoleGranted: 'rôle',
		RoleRevoked: 'rôle',
		AddedOwner: 'propriétaires',
		RemovedOwner: 'propriétaires',
		ChangedThreshold: 'seuil',
		ChangedMasterCopy: 'implémentation',
		EnabledModule: 'modules',
		DisabledModule: 'modules',
		ChangedGuard: 'guard',
		ChangedFallbackHandler: 'fallback handler'
	},
	condition: {
		InThisSimulation: 'dans cette simulation',
		NotOnThisState: 'n’a pas lieu sur l’état actuel de la blockchain',
		IfUnitIsReceivedToken:
			'le minimum est lu dans les unités du jeton reçu: cela ne vaut que si le paramètre du contrat est exprimé dans ces unités',
		AssetsBelongTo:
			'{@who|signer:{hasAccount|true:{account}|false:un autre compte} détient ces actifs, pas vous|observer:{hasAccount|true:{account}|false:un autre compte} détient ces actifs, pas l’expéditeur}',
		OnlyOnceExecuted:
			'la signature, à elle seule, ne modifie rien; elle ne prend effet que lorsque {hasKind|true:{kind|Safe:le Safe|other:le compte {kind}}|false:le compte} l’exécute',
		AsOfBlock: 'au bloc {block}',
		NoCodeAtThisBlock: 'du code peut encore y être déployé plus tard',
		RawUnits: 'unités brutes: les décimales du jeton ne sont pas appliquées',
		PerElumeList:
			'nom et décimales tirés de la liste de jetons d’Elume; le jeton lui-même n’a pas encore été lu',
		OnlyWithZoneApproval:
			'seul l’auteur de l’ordre, ou quelqu’un qu’approuve {hasZone|true:{zone}|false:la zone}, peut l’exécuter',
		NotStatedWhetherSent:
			'les données collées n’indiquent pas si la transaction est envoyée ou seulement signée',
		UsableUntil:
			'{never|true:la signature n’expire jamais|false:signature utilisable jusqu’au {time}}',
		AmountsDiffer: 'le montant débité diffère légèrement du montant demandé',
		OnlyIfItBecomesEffective:
			'seulement une fois que la signature prend effet{hasReason|true: (pour l’instant: {reason})|false:}',
		AcceptsAnyAmount:
			'le minimum accepté est zéro: tout montant reçu en retour est accepté, même nul',
		FeesAside: 'hors frais',
		PerChannelAbi: 'lu d’après l’ABI que fournit {hasChannel|true:{channel}|false:une source}',
		PerChainDirectory: 'le nom du réseau et sa monnaie viennent d’un annuaire de réseaux',
		DelegationStays:
			'l’appel échoue, mais la délégation prend quand même effet: le compte exécute dès lors le code {hasDelegate|true:de l’adresse {delegate}|false:du délégué}',
		AlreadyExpired:
			'cette autorisation a déjà expiré{hasAt|true: ({at})|false:}: elle ne peut plus servir',
		AmountIsWholeBalance:
			'{@who|signer:c’est la totalité du solde {you|true:de votre compte|false:du payeur} à ce moment-là{hasBlock|true: (bloc {block})|false:}|observer:c’est la totalité du solde {you|true:de l’expéditeur|false:du payeur} à ce moment-là{hasBlock|true: (bloc {block})|false:}}',
		PerTokenEvent:
			'selon l’événement émis par le jeton{hasToken|true: {token}|false:} lui-même, et non d’après une lecture de son état',
		SignInNoExpiration:
			'le message n’indique aucune date d’expiration: la session n’a pas de fin indiquée',
		SignInDomainNotChecked:
			'le site qu’il nomme n’est que l’affirmation du message: seul le portefeuille voit quel site demande',
		SignInAccountNotSigner:
			'{@who|signer:le message désigne {account} comme le compte qui se connecte, pas vous|observer:le message désigne {account} comme le compte qui se connecte, pas l’expéditeur}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 est un contrat d’autorisation partagé par de nombreuses applications: il ne transfère vos {asset} pour une application que dans la limite d’une autorisation ou d’une signature Permit que vous avez accordée à cette application, maintenant ou auparavant.|observer:Permit2 est un contrat d’autorisation partagé par de nombreuses applications: il ne transfère les {asset} de l’expéditeur pour une application que dans la limite d’une autorisation ou d’une signature Permit que l’expéditeur a accordée à cette application, maintenant ou auparavant.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Universal Router, le routeur d’échange d’Uniswap, ne peut dépenser vos jetons que dans le cadre d’un échange que vous soumettez, et seulement à hauteur de ce que cet échange requiert.|observer:Universal Router, le routeur d’échange d’Uniswap, ne peut dépenser les jetons de l’expéditeur que dans le cadre d’un échange que l’expéditeur soumet, et seulement à hauteur de ce que cet échange requiert.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly est l’outil de lot d’appels de Safe: il se contente d’effectuer ces appels dans l’ordre et n’exécute aucun autre code au nom du Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Il s’agit du vault relayer de CoW Protocol: il ne transfère vos {asset} que lorsque CoW règle un ordre que vous avez signé.|observer:Il s’agit du vault relayer de CoW Protocol: il ne transfère les {asset} de l’expéditeur que lorsque CoW règle un ordre que l’expéditeur a signé.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:ne prélève pas vos {asset} de lui-même: il ne les transfère que pour une application que vous autorisez aussi dans Permit2 (autorisation de dépense ou signature Permit), et dans la limite de ce que vous y autorisez|observer:ne prélève pas les {asset} de l’expéditeur de lui-même: il ne les transfère que pour une application que l’expéditeur autorise aussi dans Permit2 (autorisation de dépense ou signature Permit), et dans la limite de ce que l’expéditeur y autorise}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:ne peut dépenser vos jetons que dans le cadre d’un échange que vous soumettez, et seulement à hauteur de ce que cet échange requiert|observer:ne peut dépenser les jetons de l’expéditeur que dans le cadre d’un échange que l’expéditeur soumet, et seulement à hauteur de ce que cet échange requiert}',
		MultiSendCallOnlyCallsOnly:
			'se contente d’effectuer ces appels dans l’ordre, et n’exécute aucun autre code au nom du Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:ne transfère vos {asset} que lorsque CoW règle un ordre que vous avez signé|observer:ne transfère les {asset} de l’expéditeur que lorsque CoW règle un ordre que l’expéditeur a signé}'
	},
	revertKind: {
		ErrorString: 'le motif donné par le contrat, {t}',
		CustomError: 'le contrat échoue avec l’erreur personnalisée {t}',
		Panic: 'le contrat s’arrête sur une erreur Panic ({t})',
		Halt: 'l’exécution s’interrompt ({t})',
		NoData: 'le contrat échoue sans donner de motif',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'code vérifié: conforme à la publication de ce protocole',
		Rpc: 'code lu sur la blockchain',
		Claim: 'code tel que le décrit un tiers'
	},
	known: {
		matches: 'L’autre partie est {name} · code conforme à sa publication',
		differs:
			'Elume répertorie cette adresse sous le nom {name}, mais le code lu ici diffère de celui qui est enregistré.',
		notRead:
			'L’autre partie est {name} dans la liste d’Elume · son code n’a pas été vérifié cette fois-ci',
		noHash: 'L’autre partie est {name} dans la liste d’Elume · aucun code enregistré à comparer',
		source:
			'L’autre partie se présente comme {name} · nom tiré de son code source ({reproduced|true:reproduit ici|false:selon Sourcify})',
		onList:
			'L’autre partie est {name} · nommée par {lists|=0:une liste|one:la liste {names}|many:les listes {names}|other:les listes {names}}, selon {hasPubs|true:{pubs}|false:l’éditeur de la liste}'
	},
	tag: {
		Listed: '{matches|true:[protocole répertorié]|false:[répertorié, code différent]}',
		NamedBySource: '[nom tiré du code source]',
		OnList: '[nom donné par une liste]',
		Unnamed: '[adresse inconnue d’Elume]'
	},
	tagNote: {
		Listed:
			'{matches|true:autre partie: un protocole que répertorie Elume|false:autre partie: répertoriée, mais son code diffère}',
		NamedBySource: 'autre partie: nom tiré de son code source',
		OnList:
			'autre partie: nommée par {hasLists|true:{lists}|false:une liste} (selon l’éditeur de la liste)',
		Unnamed: 'autre partie: une adresse qu’Elume ne connaît pas'
	},
	namedByChannel: 'fonction et arguments lus d’après l’ABI que fournit {channel}',
	source:
		'{standing|Reproduced:code source fourni par {channel}, reproduit ici|ChannelSays:code source fourni par {channel}|NotFound:aucun code source trouvé|other:code source non consulté}',
	allowance: {
		token: '{unnamed|true:le jeton du contrat {at}|false:{symbol}}',
		expired: 'expirée ({time})',
		never: 'n’expire jamais',
		until: 'jusqu’au {time}'
	},
	compared: {
		same: 'Interprétation: la simulation a reçu {received}; si {argument} est exprimé dans ce jeton, cela revient à exiger au moins {least}{scaled|true: (dans l’argument {argument}, la valeur {rawLeast} est le même nombre, exprimé dans les plus petites unités du jeton)|false:}{hasShort|true:, et il manquerait alors {short}|false:}',
		other:
			'la simulation a reçu {received}, {hasShort|true:soit {short} de moins que le minimum exigé par la demande ({least})|false:moins que le minimum exigé par la demande ({least})}{scaled|true:; dans l’argument {argument}, la valeur {rawLeast} est le même nombre, exprimé dans les plus petites unités du jeton|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:d’après l’événement émis par le contrat: |false:}',
		of: '{@who|signer:{yours|true:{slot} de votre compte|false:{slot} ({account})}|observer:{yours|true:{slot} du compte de l’expéditeur|false:{slot} ({account})}}',
		add: '{lead}{of}: {hasV|true:nouveau membre {v}|false:un membre ajouté}',
		remove: '{lead}{of}: {hasV|true:membre retiré {v}|false:un membre retiré}',
		transfer:
			'{lead}{of}: {state|both:{after} (auparavant {before})|after:transfert à {after}|before:quitte {before}|other:transfert}',
		grant: '{lead}{account} accorde {role}{hasV|true: à {v}|false:}',
		revoke: '{lead}{account} retire {role}{hasV|true: à {v}|false:}',
		change:
			'{lead}{of}: {state|both:{after} (auparavant {before})|after:désormais {after}|before:auparavant {before}|other:modification}',
		role: '{hasRole|true:le rôle {role}|false:un rôle}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:un descripteur ERC-7730 attesté décrit l’appel|false:un descripteur ERC-7730 du registre, non attesté, décrit l’appel}',
		descriptorTemplate: 'le modèle ERC-20 lit l’appel d’après son sélecteur',
		descriptorListedToken: 'une liste de jetons nomme le jeton, et le modèle ERC-20 lit l’appel',
		descriptorNone: 'aucun descripteur ERC-7730 n’est enregistré pour lui',
		descriptorNotRead: 'aucun descripteur ERC-7730 n’a été lu',
		descriptor: 'un descripteur ERC-7730',
		sourceReproduced: 'son code source, fourni par {channel}, est reproduit ici',
		sourceChannel: '{channel} fournit son code source',
		sourceNotFound: 'aucun code source n’est publié pour lui',
		sourceNotChecked: 'son code source n’a pas été consulté',
		source: 'son code source',
		name: {
			ContractName: 'son code source le nomme {name}',
			SelfDeclared: 'il se présente comme {name}',
			Ens: 'son nom ENS est {name}',
			KnownProtocol: 'il est nommé {name}',
			ExplorerName: 'un explorateur le nomme {name} (sa déclaration, non vérifiée)'
		},
		nameOther: 'il est nommé {name}',
		listsBlocked:
			'{n|one:la liste {names} (liste de blocage) le mentionne|many:les listes {names} (listes de blocage) le mentionnent|other:les listes {names} (listes de blocage) le mentionnent}',
		listsOn:
			'{n|one:la liste {names} le répertorie|many:les listes {names} le répertorient|other:les listes {names} le répertorient}',
		coverage: {
			OnNoList: 'aucune liste ne le répertorie',
			NotOnLoadedLists: 'les listes chargées ne le répertorient pas',
			NoListEnabled: 'aucune liste n’est activée',
			Listed: 'une liste le répertorie'
		},
		coverageOther: 'une liste le répertorie',
		tokensNameThemselves:
			'{n|one:le nom d’un jeton ne vient que du jeton lui-même|many:le nom de {n} jetons ne vient que des jetons eux-mêmes|other:le nom de {n} jetons ne vient que des jetons eux-mêmes}',
		explorerProfiles:
			'un explorateur a une fiche pour {n|one:une adresse|many:{n} d’adresses|other:{n} adresses}',
		claims:
			'{n|one:une déclaration d’un tiers|many:{n} de déclarations de tiers|other:{n} déclarations de tiers}',
		other: 'des tiers font des déclarations à son sujet',
		namedReproduced: 'son code source, fourni par {channel} et reproduit ici, le nomme {name}',
		namedChannel: '{channel} fournit son code source, qui le nomme {name}',
		namedOther: '{clause}; son code source le nomme {name}'
	},
	inference: {
		which: '{hasCall|true:l’appel {call}|false:l’appel}',
		callNamed: {
			ElumeTable: '{which} est interprété comme {name}, d’après la table de fonctions d’Elume',
			SignatureDatabase: '{which} est supposé être {name}, d’après une base publique de signatures',
			ChannelAbi: '{which} est interprété comme {name}, d’après l’ABI que fournit {channel}',
			ReproducedAbi: '{which} est interprété comme {name}, d’après le code source reproduit ici',
			ListedCode:
				'{which} est interprété comme {name}, d’après l’ABI d’un contrat que répertorie Elume'
		},
		callNamedOther: '{which} est interprété comme {name}',
		aChannel: 'une plateforme de sources',
		selectorUnderDelegatecall:
			'le sélecteur correspond à la signature {signature}; le code réellement exécuté est celui de l’adresse cible',
		readFromSelector: 'ce que fait l’appel est déduit de son sélecteur de 4 octets',
		requestKind: 'le type de la demande est déduit de ses champs',
		runReading:
			'les événements et les modifications de la simulation sont interprétés par des règles empiriques',
		other:
			'{n|one:{n} autre interprétation|many:{n} d’autres interprétations|other:{n} autres interprétations}',
		own: 'la lecture qu’Elume fait de la demande'
	},
	head: {
		CallsFunction:
			'{hasFn|true:Appelle la fonction {fn}{hasTo|true: sur {to}|false:}|false:Appelle {to}}',
		CallsUnnamed:
			'Appelle une fonction non nommée{hasSel|true: ({sel})|false:}{hasTo|true: sur {to}|false:}',
		SendsValue: 'Envoie de la monnaie native à {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Vous signez un message structuré{hasType|true: {type}|false:}{hasVerifier|true: destiné à {verifier}|false:}{hasInner|true:; transaction Safe: {inner}|false:}|observer:Le signataire signe un message structuré{hasType|true: {type}|false:}{hasVerifier|true: destiné à {verifier}|false:}{hasInner|true:; transaction Safe: {inner}|false:}}',
		SignsMessage: '{@who|signer:Vous signez un message|observer:Le signataire signe un message}',
		SignsRawHash:
			'{@who|signer:Vous signez un hash brut de 32 octets|observer:Le signataire signe un hash brut de 32 octets}',
		FactsOnly: 'Ce que la demande indique, lu ou calculé',
		RunReverts: 'Échec{hasWhy|true:: {why}|false:}',
		RunSucceedsPays:
			'elle paie {n|one:{n} autre partie|many:{n} d’autres parties|other:{n} autres parties}',
		RunSucceedsNone:
			'{power|true:Cette transaction ne déplace elle-même aucun actif; ce qu’elle permet ensuite figure sous «\u202fPar la suite\u202f» sur la carte|false:{@who|signer:Réussite; {other|true:aucun solde modifié pour {owner}|false:aucun de vos soldes n’est modifié}|observer:Réussite; {other|true:aucun solde modifié pour {owner}|false:aucun solde de l’expéditeur n’est modifié}}}',
		RunSucceedsOther: 'Réussite; {owner}: {list}',
		RunSucceedsList: 'Réussite: {list}',
		RunNotRun:
			'{stopped|true:Interrompue en cours de route|false:Non exécutée}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Pas de simulation pour une signature',
		NotEffectiveNow: '{full|true:Sans effet en l’état: {why}|false:{x^}}',
		DeclaredDefault: 'Des tiers font des déclarations à son sujet',
		NothingDeclared: 'Aucun tiers ne fait de déclaration à son sujet',
		NothingInferred: 'Elume ne fait ici aucune interprétation',
		SpecificNote:
			'{n|one:{n} point propre|many:{n} de points propres|other:{n} points propres} à cette demande',
		GenericNote:
			'{n|one:{n} limite commune|many:{n} de limites communes|other:{n} limites communes} à toutes les simulations',
		SpecificUnknowns: 'Une partie de ce que fait cette demande n’est pas déterminée',
		NothingSpecific: 'Aucun point propre à cette demande ne reste inconnu',
		NothingUnknown: 'Rien ne reste inconnu'
	},
	overview: {
		each: 'détail: {list}',
		manyMore: '{first} et {more} de plus',
		manyOf:
			'{@who|signer:{at|true:{owned|true:ce que détient {owner} en {list}|false:votre solde en {list}}|false:{owned|true:les {hasList|true:{list}|false:jetons} que détient {owner}|false:vos {hasList|true:{list}|false:jetons}}}|observer:{at|true:{owned|true:ce que détient {owner} en {list}|false:le solde de l’expéditeur en {list}}|false:{owned|true:les {hasList|true:{list}|false:jetons} que détient {owner}|false:les {hasList|true:{list}|false:jetons} de l’expéditeur}}}',
		many: '{@who|signer:{unlimited|true:Vous autorisez {whom} à dépenser {at|true:la totalité de |false:tous }{of}.|false:Vous autorisez {whom} à dépenser {of}.}|observer:{unlimited|true:Cette transaction autorise {whom} à dépenser {at|true:la totalité de |false:tous }{of}.|false:Cette transaction autorise {whom} à dépenser {of}.}}',
		changesInAll:
			'{n|=0:aucune modification|one:{n} modification|many:{n} de modifications|other:{n} modifications} au total',
		SendManyPays: '{pays}',
		SendManyEach: 'détail: {list}',
		SendMany:
			'{@who|signer:Vous envoyez {hasTotal|true:{total}|false:{asset}}{hasN|true: en {n|one:{n} paiement|many:{n} de paiements|other:{n} paiements}|false:}{hasTo|true: à {to}|false:}.|observer:Cette transaction envoie {hasTotal|true:{total}|false:{asset}}{hasN|true: en {n|one:{n} paiement|many:{n} de paiements|other:{n} paiements}|false:}{hasTo|true: à {to}|false:}.}',
		HandControl:
			'{@who|signer:{by|none:Vous transférez {target} à {to}|yours:Depuis {whose}, vous transférez {target} à {to}|other:Vous faites transférer {target} à {to} par {whose}}{hasControl|true:: {control}|false:}.|observer:{by|none:Cette transaction transfère {target} à {to}|yours:Depuis {whose}, l’expéditeur transfère {target} à {to}|other:Cette transaction fait transférer {target} à {to} par {whose}}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:Dans la simulation, l’événement émis par le jeton{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} enregistre votre autorisation de dépense{size|unlimited: illimitée|amount: ({amount})|other:}, accordée à {spender}.|observer:Dans la simulation, l’événement émis par le jeton{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} enregistre l’autorisation de dépense de l’expéditeur{size|unlimited: illimitée|amount: ({amount})|other:}, accordée à {spender}.}',
		Unclear: 'Rien dans cette demande n’indique ce qu’elle fait.',
		Batch:
			'{hasN|true:{n|one:{n} appel|many:{n} d’appels|other:{n} appels}|false:Plusieurs appels}, dans cet ordre:',
		DescribedCall:
			'Le descripteur l’interprète comme « {title} »{hasFn|true: ({fn})|false:}{hasTo|true:, un appel à {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Votre portefeuille: {n|=0:aucune modification|one:{n} modification|many:{n} de modifications|other:{n} modifications}|list:Votre portefeuille: {list}|power:Cette transaction ne déplace elle-même aucun actif; ce qu’elle permet ensuite figure sous «\u202fPar la suite\u202f».|other:Réussite; aucun de vos soldes n’est modifié.}|observer:{state|count:Portefeuille de l’expéditeur: {n|=0:aucune modification|one:{n} modification|many:{n} de modifications|other:{n} modifications}|list:Portefeuille de l’expéditeur: {list}|power:Cette transaction ne déplace elle-même aucun actif; ce qu’elle permet ensuite figure sous «\u202fPar la suite\u202f».|other:Réussite; aucun solde de l’expéditeur n’est modifié.}}',
		WhenExecuted:
			'{state|count:Une fois exécutée: {n|=0:aucune modification|one:{n} modification|many:{n} de modifications|other:{n} modifications}|list:Une fois exécutée: {list}|power:Une fois exécutée, cette transaction ne déplace elle-même aucun actif; ce qu’elle permet ensuite figure sous «\u202fPar la suite\u202f».|other:Une fois la transaction exécutée, aucune variation de solde n’est relevée.}',
		Reverts: '{hasWhy|true:Échec: {why}|false:Échec: le contrat interrompt l’exécution (revert)}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:Une signature n’est ni exécutée ni envoyée à la blockchain au moment où vous signez; {spender} peut s’en servir ensuite (voir «\u202fPar la suite\u202f»).|false:Une signature n’est ni exécutée ni envoyée à la blockchain au moment où vous signez.}|observer:{hasSpender|true:Une signature n’est ni exécutée ni envoyée à la blockchain au moment de la signature; {spender} peut s’en servir ensuite (voir «\u202fPar la suite\u202f»).|false:Une signature n’est ni exécutée ni envoyée à la blockchain au moment de la signature.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simulation en cours…|Inconclusive:La simulation s’est arrêtée en cours de route: {why}|other:Non simulée: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^} peut prélever à tout moment la totalité {owned|true:de ce que détient {owner}|false:de vos soldes} pour les {above} jetons ci-dessus{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.|observer:{spender^} peut prélever à tout moment la totalité {owned|true:de ce que détient {owner}|false:des soldes de l’expéditeur} pour les {above} jetons ci-dessus{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.}',
		MaySpendAllMore: '{first} et d’autres ({total} jetons au total)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{spender^} peut prélever à tout moment {at|true:la totalité {owned|true:de ce que détient {owner} en|false:de votre solde en} {list}|false:tous {owned|true:les {list} que détient {owner}|false:vos {list}}}{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.|observer:{spender^} peut prélever à tout moment {at|true:la totalité {owned|true:de ce que détient {owner} en|false:du solde de l’expéditeur en} {list}|false:tous {owned|true:les {list} que détient {owner}|false:les {list} de l’expéditeur}}{sig|true:: une révocation n’annule pas cette signature tant qu’elle n’a pas servi; elle ne cesse d’être utilisable qu’à son expiration ou une fois son nonce consommé|false:, jusqu’à ce que l’autorisation soit révoquée}.}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^} peut prélever, {owned|true:sur {owner}|false:sur votre compte}, jusqu’au montant de chaque autorisation ci-dessus ({above} jetons).|observer:{spender^} peut prélever, {owned|true:sur {owner}|false:sur le compte de l’expéditeur}, jusqu’au montant de chaque autorisation ci-dessus ({above} jetons).}',
		MayControl:
			'{@who|signer:{hasOwner|true:Une fois la cession effectuée par {owner}, {controller} peut contrôler {hasT|true:{t}|false:votre compte}{hasControl|true:: {control}|false:}.|false:{controller^} peut dès lors contrôler {hasT|true:{t}|false:votre compte}{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Une fois la cession effectuée par {owner}, {controller} peut contrôler {hasT|true:{t}|false:le compte de l’expéditeur}{hasControl|true:: {control}|false:}.|false:{controller^} peut dès lors contrôler {hasT|true:{t}|false:le compte de l’expéditeur}{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:{controller^} peut dès lors agir pour {hasWhose|true:{whose}|false:vous}{hasWhere|true: dans {where}|false:}.|observer:{controller^} peut dès lors agir pour {hasWhose|true:{whose}|false:l’expéditeur}{hasWhere|true: dans {where}|false:}.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Lors de l’exécution, le code de l’adresse {code} agit comme s’il était {hasOwner|true:{owner}|false:votre compte}: il peut faire tout ce que ce compte peut faire, y compris transférer tout ce qu’il détient.|false:Le code de l’adresse {code} peut agir comme s’il était {hasOwner|true:{owner}|false:votre compte}: il peut faire tout ce que ce compte peut faire, y compris transférer tout ce qu’il détient.}|observer:{called|true:Lors de l’exécution, le code de l’adresse {code} agit comme s’il était {hasOwner|true:{owner}|false:le compte de l’expéditeur}: il peut faire tout ce que ce compte peut faire, y compris transférer tout ce qu’il détient.|false:Le code de l’adresse {code} peut agir comme s’il était {hasOwner|true:{owner}|false:le compte de l’expéditeur}: il peut faire tout ce que ce compte peut faire, y compris transférer tout ce qu’il détient.}}',
		MayFill:
			'Cet ordre peut être exécuté{hasUntil|true: jusqu’au {until}|false:}{hasVia|true: via {via}|false:}{hasGives|true:; son exécution prélève {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:La signature donnée par {signer}|false:Votre signature} peut être utilisée plus tard.|observer:{hasSigner|true:La signature donnée par {signer}|false:La signature de l’expéditeur} peut être utilisée plus tard.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} peut déplacer chaque jeton {collection} que détient {hasOwner|true:{owner}|false:votre compte}, y compris ceux reçus plus tard, jusqu’à ce que l’approbation soit révoquée.|observer:{operator^} peut déplacer chaque jeton {collection} que détient {hasOwner|true:{owner}|false:le compte de l’expéditeur}, y compris ceux reçus plus tard, jusqu’à ce que l’approbation soit révoquée.}',
		MayTransferWithSignature:
			'{by|payee:La soumission est réservée au destinataire {caller}, qui peut transférer|caller:La soumission est réservée à {caller}, qui peut transférer|other:Quiconque détient cette signature peut transférer} {hasWhat|true:{what}|false:les jetons}{hasOwner|true: depuis {owner}|false:} vers {to}{hasFrom|true:, après le {from}|false:}{never|true:|false:, avant le {until}}, une seule fois{never|true: (elle n’expire jamais)|false:}.'
	},
	listNames: {
		'OFAC sanctions': 'Sanctions de l’OFAC',
		'Safe deployments': 'Déploiements de Safe',
		'Uniswap deployments': 'Déploiements d’Uniswap'
	}
} satisfies BriefTemplates;

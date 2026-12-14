/**
 * Les réponses fixes et les formats de phrase du cœur, en français : la clé est l’anglais du cœur
 * lui-même (`{}` ses valeurs), et chaque valeur est le gabarit que la page affiche (`{v0}`, `{v1}`…
 * les valeurs, dans l’ordre). Une valeur arrive comme texte : aucun accord ne dépend d’elle.
 */
import type { ValueTemplates } from './values.ts';

const NOT_KNOWN = 'Nom inconnu';

export const VALUES_FR = {
	'yes: signed and sent to the network': 'oui: signée et envoyée au réseau',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'non indiqué: un objet de transaction seul n’indique pas s’il est envoyé ou seulement signé',
	succeeds: 'réussit',
	'reverts: Error("{}")': 'échoue (revert): Error("{v0}")',
	none: 'aucun',
	'{} bytes': '{v0} octets',
	'{}': '{v0}',
	'not set': 'non défini',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'non: le code ne contient pas de DELEGATECALL, il n’exécute donc que son propre code',
	'EIP-1967 proxy: runs the code of {}': 'proxy EIP-1967: exécute le code de l’adresse {v0}',
	'Safe proxy: runs the code of {}': 'proxy Safe: exécute le code de l’adresse {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'chaque argument de l’appel est affiché ou marqué comme masqué par le descripteur',
	'every argument of the message is shown or marked hidden by the descriptor':
		'chaque argument du message est affiché ou marqué comme masqué par le descripteur',
	'has code': 'a du code',
	'no code': 'pas de code',
	'{}: has code': '{v0}: a du code',
	'{}: no code': '{v0}: pas de code',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:inchangés pour votre compte: dans cette simulation, ni son solde natif ni aucun solde de jeton lu (chaque jeton que nomme un événement de l’exécution) ne varie|observer:inchangés pour le compte de l’expéditeur: dans cette simulation, ni son solde natif ni aucun solde de jeton lu (chaque jeton que nomme un événement de l’exécution) ne varie}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'inchangés pour le Safe: dans cette simulation, ni son solde natif ni aucun solde de jeton lu (chaque jeton que nomme un événement de l’exécution) ne varie',
	'none: read as a transaction because it has {}':
		'aucune: lue comme une transaction, car elle contient {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'aucune: lue comme une autorisation EIP-7702, car elle contient {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Fixe à {v3} l’autorisation de dépense accordée à {v1} sur les jetons du contrat {v2} que détient l’expéditeur, soit un montant illimité de fait ({v4} unités brutes ou plus): le bénéficiaire peut alors les transférer à tout moment, jusqu’à ce que l’autorisation soit épuisée ou révoquée. La fonction est identifiée comme {v6} par son sélecteur de {v5} octets; une autre fonction pourrait avoir le même, et c’est le code de son contrat qui décide de ce qu’elle fait.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume est configuré pour se fier à la vérification de la plateforme plutôt que de compiler: la vérification ({v1}) et l’ABI fournies par {v0} sont acceptées sur parole, sans être reproduites ici.',
	'not on any list': 'ne figure sur aucune liste',
	'not checked: {} could not be loaded ({}: no list files here)':
		'non vérifié: la liste {v0} n’a pas pu être chargée ({v1}: aucun fichier de liste ici)',
	'{} serves verified sources': '{v0} fournit des sources vérifiées',
	'no verified sources found': 'aucune source vérifiée trouvée',
	'as {} serves it, not reproduced ({} functions)':
		'telle que la fournit {v0}, non reproduite ({v1} fonctions)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} octets, selon le service RPC d’Elume (non prouvé)',
	"none, as returned by Elume's RPC service (not proven)":
		'aucun, selon le service RPC d’Elume (non prouvé)',
	'Deployer: {} sent the creation transaction':
		'Déployeur: {v0} a envoyé la transaction de création',
	'Age: created {} days ({} blocks) before block {}':
		'Ancienneté: créé {v0} jours ({v1} blocs) avant le bloc {v2}',
	'Code: a contract ({} bytes of code)': 'Code: un contrat ({v0} octets de code)',
	'Code: no code at this block: an account': 'Code: pas de code à ce bloc: c’est un compte',
	'Nonce: {} transactions sent': 'Nonce: {v0} transactions envoyées',
	'Native balance: {} wei': 'Solde natif: {v0} wei',
	'Name: {}': 'Nom: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus ne renseigne aucun de ses champs de signalement pour cette adresse',
	'Name not known: Blockscout gives it no name': `${NOT_KNOWN}: Blockscout ne lui donne aucun nom`,
	'Name not known: Blockscout: HTTP {}': `${NOT_KNOWN}: Blockscout: HTTP {v0}`,
	'Name not known: Blockscout: no answer in time': `${NOT_KNOWN}: Blockscout: pas de réponse à temps`,
	'the deployer {}: Name not known: Blockscout gives it no name': `le déployeur {v0}: ${NOT_KNOWN.toLowerCase()}: Blockscout ne lui donne aucun nom`,
	"Transactions: {} or more (Blockscout's first page)":
		'Transactions: {v0} ou plus (première page de Blockscout)',
	'answered ({})': 'a répondu ({v0})',
	'Token holdings: no ERC-20 tokens': 'Jetons détenus: aucun jeton ERC-20',
	'First transaction: {} in block {} ({})': 'Première transaction: {v0} dans le bloc {v1} ({v2})'
} satisfies ValueTemplates;

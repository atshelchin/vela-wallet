/**
 * Les lignes de progression du cœur (« Reading the latest block… ») et quelques valeurs fréquentes,
 * en français : `{}` est la valeur du cœur, placée telle quelle en `{0}`, `{1}`… Les lignes sont
 * affichées telles quelles (les espaces insécables y sont écrites) ; `nativeUnit` est un gabarit.
 * Seul l’auteur de la locale fr modifie ce fichier (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_FR = {
	lines: {
		'Reading the latest block…': 'Lecture du dernier bloc…',
		'Reading the chain…': 'Lecture de la blockchain…',
		'Reading the code on chain…': 'Lecture du code présent sur la blockchain…',
		"Reading the implementation's code…": 'Lecture du code de l’implémentation…',
		'Reading balances…': 'Lecture des soldes…',
		"Reading the moved tokens' balances before and after…":
			'Lecture des soldes des jetons transférés, avant et après…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Lecture du registre ERC-7730 et rendu avec son descripteur…',
		"Asking CoW's API for the app data…": 'Demande des app data à l’API de CoW…',
		'Starting the simulation…': 'Démarrage de la simulation…',
		'Simulating: round {}, {} state reads so far…':
			'Simulation\u00a0: série {0}, {1} lectures d’état pour l’instant…',
		'Reading state: round {}, {} reads so far…':
			'Lecture de l’état\u00a0: série {0}, {1} lectures pour l’instant…',
		'Asking {} for verified sources…': 'Demande de sources vérifiées au service {0}…',
		'Asking {} for verified sources for the implementation…':
			'Demande de sources vérifiées pour l’implémentation au service {0}…',
		'Checking whether it is a proxy…': 'Recherche d’un éventuel proxy…',
		'Looking up the selector on 4byte.sourcify.dev…':
			'Recherche du sélecteur sur 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Recherche de la transaction {0} sur le réseau {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Recherche de la transaction {0} par le relais d’Elume sur les réseaux qu’il dessert (réseaux\u00a0: {1}\u202f\u202f; réponses pour l’instant\u00a0: {2})…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Lecture du profil de l’adresse {0} (la blockchain, un explorateur, les fournisseurs)…',
		'Reading…': 'Lecture…',
		"of the chain's native coin (18 decimals)": 'en monnaie native de la chaîne (18 décimales)',
		none: 'aucun',
		'not set': 'non défini'
	},
	compiling: 'Compilation des sources du contrat dans le navigateur…',
	nativeUnit: '{n} en monnaie native de la chaîne (18 décimales)'
} satisfies StepWords;

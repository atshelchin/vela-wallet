/**
 * Les mots fixes du résumé en français (gabarits que `words.ts` lie). Les niveaux de preuve sont
 * Constat, Simulation, Déclaration et Interprétation ; l’explication par l’IA ne dit jamais s’il
 * faut signer.
 */
import type { OverviewTemplates } from './words.ts';

const NO_POINT = 'Aucun point n’a été décompté.';
const NOTHING_TO_ADD = `La carte et les étapes disent déjà tout; l’IA n’a rien à ajouter ici. ${NO_POINT}`;

export const OVERVIEW_FR = {
	what: '{@who|signer:Ce que vous signez|observer:Ce que demandait cette transaction}',
	now: '{@who|signer:Simulation|observer:Réexécution}',
	later: 'Par la suite',
	grade: {
		fact: 'Constat',
		simulation: 'Simulation',
		claim: 'Déclaration',
		interpretation: 'Interprétation'
	},
	offChain: 'La signature seule ne modifie rien sur la blockchain',
	ai: 'Explication par l’IA',
	aiUnbacked: 'aucun résultat d’exécution auquel la confronter',
	aiRunning: 'Explication en cours…',
	aiRunningFor: 'Explication en cours… {s} s',
	aiEnglish: 'original (anglais)',
	aiUnverified: `Aucune explication n’a pu être vérifiée cette fois-ci. ${NO_POINT}`,
	aiNothingToAdd: NOTHING_TO_ADD,
	aiNoCode: `Cette demande n’appelle aucun contrat: l’IA n’a donc aucun code à lire et rien à ajouter. ${NO_POINT}`,
	aiNoTopic: NOTHING_TO_ADD,
	aiNoSource: `Le code source du contrat {contract} n’est pas disponible: l’IA n’a donc aucun code à vérifier et n’ajoute rien. ${NO_POINT}`,
	aiPlain: 'En clair',
	aiFromSource: 'D’après le code source',
	aiSupplementNone: {
		no_source:
			'Le code source du contrat {contract} n’est pas disponible: rien n’en est donc ajouté.',
		nothing_new: 'L’IA a lu le code source et n’y a rien trouvé que la carte ne dise déjà.'
	},
	aiDisclaimer:
		'Rédigé par une IA, ce texte peut contenir des erreurs. En cas de divergence, la carte fait foi.',
	aiBasis: 'Fondement',
	aiBasisKind: { card: 'Carte', simulation: 'Simulation', source: 'Code source' },
	aiBasisCall: 'Appel {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Rédigé par {model}; un second modèle et un ensemble de règles ont vérifié chaque affirmation.',
	aiAgain:
		'{free|true:Expliquer à nouveau|false:Expliquer à nouveau · {n|one:{n} point|many:{n} de points|other:{n} points}}',
	aiAgainTitle:
		'Relance l’analyse et remplace cette explication par la nouvelle; le point n’est décompté que si une explication est produite.',
	aiExhausted: `Aucune explication n’a pu être produite pour cette demande aujourd’hui; vous pourrez réessayer demain. ${NO_POINT}`,
	aiConflict: 'Ce que l’IA a lu dans le code source diffère de l’interprétation de la carte.',
	aiConflictCard:
		'La ligne ci-dessus est la lecture du code source par l’IA; l’interprétation de la carte est:',
	aiNothingNew: `L’IA a tout lu et n’a rien trouvé à ajouter à la carte et aux étapes. ${NO_POINT}`,
	aiRejected: `Ce qu’a rédigé le modèle n’a pas passé la vérification: ce texte n’est donc pas affiché. ${NO_POINT}`,
	aiNoService: `Le service d’IA n’a pas répondu cette fois-ci: il n’y a donc pas d’explication. ${NO_POINT}`,
	aiRefused: `Le service d’IA a refusé la demande pour l’instant: il n’y a donc pas d’explication. ${NO_POINT}`,
	aiBroken: 'L’explication par l’IA n’a pas pu être affichée; le rapport n’en est pas affecté.',
	explainLink: 'Expliquer en langage clair',
	notHappening: 'ce que la demande tente de faire; dans cette simulation, cela ne se produit pas',
	same: 'réussie, comme ci-dessus',
	recorded: 'enregistré',
	example: 'exemple',
	chainTag: { chosen: 'choisi', link: 'd’après le lien', recorded: 'enregistré' },
	changeNetwork: 'Changer de réseau',
	chainClaim: 'Le nom du réseau provient d’un annuaire de chaînes (déclaration)'
} satisfies OverviewTemplates;

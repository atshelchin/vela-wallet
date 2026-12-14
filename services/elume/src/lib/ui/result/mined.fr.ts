/**
 * Les mots de la page sur une transaction confirmée, en français.
 */
import type { MinedWords } from './mined.ts';

export const MINED_FR = {
	onChain: 'Sur la blockchain',
	moment: 'Moment',
	before: 'Juste avant sa confirmation',
	now: 'Si elle était envoyée maintenant',
	switchLabel: 'État utilisé pour la réexécution',
	lookup: 'Une transaction recherchée par son hash',
	choose: 'Choisissez le réseau où chercher',
	switchExplain:
		'Pour expliquer cette transaction, Elume l’exécute de nouveau: «\u202fJuste avant sa confirmation\u202f» la rejoue sur la blockchain telle qu’elle était alors; «\u202fSi elle était envoyée maintenant\u202f» l’essaie sur la blockchain telle qu’elle est aujourd’hui.',
	nextStep:
		'Pour voir ce que ce compte autorise encore aujourd’hui, ou pour révoquer une autorisation, recherchez son adresse dans la liste des autorisations de votre portefeuille ou sur la page des autorisations de jetons d’un explorateur de blocs.',
	recordedCase: 'Elume conserve un cas enregistré, construit à partir de cette transaction.',
	openCase: 'Ouvrir le cas'
} satisfies MinedWords;

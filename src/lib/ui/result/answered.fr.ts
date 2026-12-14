/**
 * Une affirmation générique à laquelle répond un constat typé, telle que la page française la dit.
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_FR = {
	plainTransfer: {
		noCode:
			'Il n’y a pas de données d’appel: aucune fonction n’est donc désignée. Le destinataire n’a pas de code au bloc lu (c’est un compte): aucun code ne s’exécute à la réception des fonds.',
		contract:
			'Il n’y a pas de données d’appel: aucune fonction n’est donc désignée. Le destinataire est un contrat: à la réception des fonds, son code receive ou fallback s’exécute tout de même; ce code n’a pas été vérifié.',
		unknown:
			'Il n’y a pas de données d’appel: aucune fonction n’est donc désignée. Si le destinataire est un contrat, son code receive ou fallback s’exécute tout de même; cela n’a pas été vérifié.'
	}
} satisfies AnsweredText;

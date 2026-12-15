/**
 * Un argument lu comme un montant (étape ① et la carte), en français : le montant en unités
 * brutes, et la raison de cette lecture.
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_FR = {
	raw: '{n}{at|true: du jeton à l’adresse {token}|false:}; son nombre de décimales n’est pas déterminé',
	because: {
		out: 'la simulation a transféré exactement ce montant de ce jeton depuis {@who|signer:votre compte|observer:le compte de l’expéditeur}',
		in: 'la simulation a transféré exactement ce montant de ce jeton vers {@who|signer:votre compte|observer:le compte de l’expéditeur}',
		least:
			'lu dans l’argument de montant minimal reçu en retour, rapproché de ce que la simulation a reçu'
	}
} satisfies InferredText;

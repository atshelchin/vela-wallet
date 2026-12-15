/**
 * Un argomento letto come importo (passaggio ① e scheda), in italiano: l’importo in unità grezze e
 * perché viene letto così.
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_IT = {
	raw: '{n}{at|true: del token del contratto {token}|false:}; i suoi decimali non sono determinati',
	because: {
		out: 'la simulazione ha spostato esattamente questo importo di quel token {@who|signer:dal tuo account|observer:dall’account del mittente}',
		in: 'la simulazione ha spostato esattamente questo importo di quel token {@who|signer:verso il tuo account|observer:verso l’account del mittente}',
		least:
			'confrontato con l’importo ricevuto nella simulazione (l’argomento del minimo da ricevere)'
	}
} satisfies InferredText;

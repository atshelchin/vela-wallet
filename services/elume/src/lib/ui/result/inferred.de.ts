/**
 * Ein Argument, als Betrag gelesen (Schritt ① und die Karte), auf Deutsch: der Betrag in
 * kleinsten Einheiten, und warum er so gelesen wird. Datei des Autors der deutschen
 * Lokalisierung (docs/locales.md).
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_DE = {
	raw: '{n}{at|true: des Tokens an der Adresse {token}|false:}; die Dezimalstellen des Tokens sind nicht ermittelt',
	because: {
		out: 'die Simulation hat genau diesen Betrag dieses Tokens {@who|signer:von Ihrem Konto|observer:vom Konto des Absenders} übertragen',
		in: 'die Simulation hat genau diesen Betrag dieses Tokens {@who|signer:auf Ihr Konto|observer:auf das Konto des Absenders} übertragen',
		least:
			'im Abgleich mit dem gelesen, was die Simulation erhalten hat (das Argument für den Mindestbetrag)'
	}
} satisfies InferredText;

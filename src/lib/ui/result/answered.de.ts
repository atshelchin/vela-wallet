/**
 * Eine allgemeine Aussage, beantwortet durch einen typisierten Fakt, wie die deutsche Seite sie
 * sagt. Datei des Autors der deutschen Lokalisierung (docs/locales.md).
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_DE = {
	plainTransfer: {
		noCode:
			'Es gibt keine Aufrufdaten, daher wird keine Funktion genannt. Der Empfänger hat im gelesenen Block keinen Code (ein Konto): Beim Empfang läuft kein Code.',
		contract:
			'Es gibt keine Aufrufdaten, daher wird keine Funktion genannt. Der Empfänger ist ein Smart Contract: Beim Empfang läuft trotzdem sein receive- oder fallback-Code; dieser Code wurde nicht geprüft.',
		unknown:
			'Es gibt keine Aufrufdaten, daher wird keine Funktion genannt. Ist der Empfänger ein Smart Contract, läuft trotzdem sein receive- oder fallback-Code; das wurde nicht geprüft.'
	}
} satisfies AnsweredText;

/**
 * Die eigenen Wörter der Karte zu einer bereits bestätigten Transaktion, auf Deutsch (Vorlagen;
 * `mined-card.ts` bindet sie). Der Status steht für sich allein („Erfolgreich“) und im Satz
 * nach einem Doppelpunkt in derselben Form: Die Kleinschreibung (`mid`) würde deutsche Nomen
 * kleinschreiben („beleg nicht gelesen“), daher fragt keine Vorlage danach. Datei des Autors der
 * deutschen Lokalisierung.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_DE = {
	status: {
		Succeeded: 'Erfolgreich',
		Failed: 'Fehlgeschlagen',
		Pending: 'Noch nicht in einem Block',
		NotRead: 'Beleg nicht gelesen'
	},
	fee: 'Gebühr {fee}',
	moment: {
		before: 'auf dem Zustand unmittelbar vor der Aufnahme in den Block',
		blockStart:
			'auf dem Zustand zu Beginn von Block {block} ({n|one:ohne die vorherige Transaktion|other:ohne die vorherigen {n} Transaktionen})',
		unread: 'der Zustand unmittelbar davor konnte nicht gelesen werden',
		now: 'auf dem neuesten Zustand (Block {block})'
	},
	preface:
		'Bereits in Block {block} aufgenommen (Status: {status}); die Nonce {nonce} ist verbraucht, daher lässt sich die Transaktion nicht unverändert erneut senden, und ein wiederholter Aufruf kann fehlschlagen.',
	rerun: {
		matches: 'stimmt mit der Chain überein',
		matchesGasNotCompared: 'dasselbe Ergebnis wie on-chain (Gas nicht verglichen)',
		notReproduced:
			'Die Wiederholung reproduziert das Ergebnis der Chain nicht: Die Änderungen oben stammen aus der Wiederholung und können von dem abweichen, was tatsächlich geschah',
		gasDiffers:
			'Das Gas weicht von der Chain ab: hier {run}, on-chain {chain}; die Wiederholung ist nicht exakt',
		blockStart:
			'Nicht auf dem Zustand unmittelbar davor ausgeführt: Das Ergebnis kann von dem der Chain abweichen',
		notCompared: 'Nicht mit dem Ergebnis der Chain verglichen',
		original: 'Original on-chain: {status}'
	},
	receiptDetails: 'Details des Belegs'
} satisfies MinedCardTemplates;

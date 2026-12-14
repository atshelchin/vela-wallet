/**
 * Die eigenen Wörter der Seite zu einer bereits bestätigten Transaktion, auf Deutsch. Datei des
 * Autors der deutschen Lokalisierung.
 */
import type { MinedWords } from './mined.ts';

export const MINED_DE = {
	onChain: 'On-chain',
	moment: 'Zeitpunkt',
	before: 'Unmittelbar vor der Aufnahme in den Block',
	now: 'Falls jetzt gesendet',
	switchLabel: 'Der Zeitpunkt, den die Wiederholung liest',
	lookup: 'Eine über ihren Hash abgefragte Transaktion',
	choose: 'Netzwerk für die Suche wählen',
	switchExplain:
		'Elume führt diese Transaktion erneut aus, um sie zu erklären: „Unmittelbar vor der Aufnahme in den Block“ spielt sie auf dem damaligen Stand der Chain nach; „Falls jetzt gesendet“ probiert sie auf dem heutigen Stand der Chain aus.',
	nextStep:
		'Um zu sehen, was dieses Konto heute noch erlaubt, oder um eine Genehmigung zu widerrufen, lässt sich seine Adresse in der Genehmigungsliste Ihrer Wallet oder auf der Seite für Token-Genehmigungen eines Block-Explorers nachschlagen.',
	recordedCase:
		'Elume hat ein aufgezeichnetes Fallbeispiel, das aus dieser Transaktion erstellt wurde.',
	openCase: 'Fallbeispiel öffnen'
} satisfies MinedWords;

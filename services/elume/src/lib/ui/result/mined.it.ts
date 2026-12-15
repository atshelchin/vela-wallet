/**
 * Le parole della pagina su una transazione già confermata, in italiano.
 */
import type { MinedWords } from './mined.ts';

export const MINED_IT = {
	onChain: 'Sulla blockchain',
	moment: 'Momento',
	before: 'Subito prima della conferma',
	now: 'Se inviata ora',
	switchLabel: 'Stato usato dalla riesecuzione',
	lookup: 'Una transazione cercata tramite il suo hash',
	choose: 'Scegli la rete in cui cercare',
	switchExplain:
		'Elume riesegue questa transazione per spiegarla: “Subito prima della conferma” la riproduce sulla blockchain com’era allora; “Se inviata ora” la prova sulla blockchain com’è oggi.',
	nextStep:
		'Per vedere che cosa autorizza ancora oggi questo account, o per revocare un’autorizzazione, cerca l’indirizzo dell’account nell’elenco delle autorizzazioni del tuo wallet o nella pagina delle autorizzazioni dei token di un block explorer.',
	recordedCase: 'Elume conserva un caso registrato, costruito a partire da questa transazione.',
	openCase: 'Apri il caso'
} satisfies MinedWords;

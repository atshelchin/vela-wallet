/**
 * Le righe di avanzamento del core («Reading the latest block…») e alcuni valori frequenti, in
 * italiano: `{}` è il valore del core, messo così com’è al posto di `{0}`, `{1}`… Solo chi scrive
 * la lingua italiana modifica questo file (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_IT = {
	lines: {
		'Reading the latest block…': 'Lettura dell’ultimo blocco…',
		'Reading the chain…': 'Lettura della blockchain…',
		'Reading the code on chain…': 'Lettura del codice sulla blockchain…',
		"Reading the implementation's code…": 'Lettura del codice dell’implementazione…',
		'Reading balances…': 'Lettura dei saldi…',
		"Reading the moved tokens' balances before and after…":
			'Lettura dei saldi dei token spostati, prima e dopo…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Lettura del registro ERC-7730 e visualizzazione con il suo descrittore…',
		"Asking CoW's API for the app data…": 'Richiesta dell’app data all’API di CoW…',
		'Starting the simulation…': 'Avvio della simulazione…',
		'Simulating: round {}, {} state reads so far…':
			'Simulazione: ciclo {0}, letture dello stato finora: {1}…',
		'Reading state: round {}, {} reads so far…':
			'Lettura dello stato: ciclo {0}, letture finora: {1}…',
		'Asking {} for verified sources…': 'Richiesta del codice sorgente verificato a {0}…',
		'Asking {} for verified sources for the implementation…':
			'Richiesta a {0} del codice sorgente verificato dell’implementazione…',
		'Checking whether it is a proxy…': 'Controllo se si tratta di un proxy…',
		'Looking up the selector on 4byte.sourcify.dev…':
			'Ricerca del selettore su 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Ricerca della transazione {0} sulla rete {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Ricerca della transazione {0} tramite il relay di Elume su tutte le reti che serve ({1}; finora hanno risposto: {2})…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Lettura del profilo di {0} (la blockchain, un explorer, i provider)…',
		'Reading…': 'Lettura…',
		"of the chain's native coin (18 decimals)": 'nella moneta nativa della rete (18 decimali)',
		none: 'nessuno',
		'not set': 'non impostato'
	},
	compiling: 'Compilazione del codice sorgente del contratto nel browser…',
	nativeUnit: '{n} nella moneta nativa della rete (18 decimali)'
} satisfies StepWords;

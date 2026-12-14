/**
 * Le parole fisse della panoramica in italiano (modelli: li collega `words.ts`).
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_IT = {
	what: '{@who|signer:Cosa stai firmando|observer:Cosa chiedeva questa transazione}',
	now: '{@who|signer:Simulazione|observer:Riesecuzione}',
	later: 'In seguito',
	grade: {
		fact: 'Fatto',
		simulation: 'Simulazione',
		claim: 'Dichiarazione',
		interpretation: 'Inferenza'
	},
	offChain: 'La sola firma non cambia nulla sulla blockchain',
	ai: 'Spiegazione dell’AI',
	aiUnbacked: 'nessun risultato di esecuzione con cui confrontarla',
	aiRunning: 'Spiegazione in corso…',
	aiRunningFor: 'Spiegazione in corso… {s} s',
	aiEnglish: 'originale in inglese',
	aiUnverified:
		'Questa volta non è stato possibile verificare nessuna spiegazione; nessun punto usato.',
	aiNothingToAdd:
		'La scheda e i passaggi dicono già tutto: qui l’AI non ha nulla da aggiungere. Nessun punto usato.',
	aiNoCode:
		'Questa richiesta non chiama nessun contratto, quindi l’AI non ha codice da leggere né nulla da aggiungere. Nessun punto usato.',
	aiNoTopic:
		'La scheda e i passaggi dicono già tutto: qui l’AI non ha nulla da aggiungere. Nessun punto usato.',
	aiNoSource:
		'Il codice sorgente del contratto {contract} non è disponibile, quindi l’AI non ha codice da controllare e non aggiunge nulla. Nessun punto usato.',
	aiPlain: 'In parole semplici',
	aiFromSource: 'Dal codice sorgente',
	aiSupplementNone: {
		no_source:
			'Il codice sorgente del contratto {contract} non è disponibile, quindi non viene aggiunto nulla.',
		nothing_new:
			'L’AI ha letto il codice sorgente e non ha trovato nulla che la scheda non dica già.'
	},
	aiDisclaimer: 'Scritta dall’AI: può sbagliare. Fa fede la scheda.',
	aiBasis: 'Basata su',
	aiBasisKind: { card: 'Scheda', simulation: 'Simulazione', source: 'Codice sorgente' },
	aiBasisCall: 'Chiamata {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Scritta da {model}; un secondo modello e una serie di regole hanno controllato ogni affermazione.',
	aiAgain:
		'{free|true:Spiega di nuovo|false:Spiega di nuovo · {n|one:{n} punto|many:{n} punti|other:{n} punti}}',
	aiAgainTitle:
		'Genera una nuova spiegazione al posto di questa; il punto viene usato solo se la nuova spiegazione viene prodotta.',
	aiExhausted:
		'Oggi non è stato possibile produrre una spiegazione per questa richiesta; puoi riprovare domani. Nessun punto usato.',
	aiConflict:
		'Ciò che l’AI ha letto nel codice sorgente è diverso dall’interpretazione della scheda.',
	aiConflictCard:
		'La riga qui sopra è la lettura del codice sorgente fatta dall’AI; l’interpretazione della scheda è:',
	aiNothingNew:
		'L’AI ha letto tutto e non ha trovato nulla da aggiungere a scheda e passaggi. Nessun punto usato.',
	aiRejected:
		'Ciò che ha scritto il modello non ha superato il controllo, quindi non viene mostrato. Nessun punto usato.',
	aiNoService:
		'Questa volta il servizio di AI non ha risposto, quindi non c’è nessuna spiegazione. Nessun punto usato.',
	aiRefused:
		'Per ora il servizio di AI ha rifiutato la richiesta, quindi non c’è nessuna spiegazione. Nessun punto usato.',
	aiBroken: 'Non è stato possibile mostrare la spiegazione dell’AI; il report non ne risente.',
	explainLink: 'Spiega in parole semplici',
	notHappening: 'ciò che la richiesta tenta di fare; in questa simulazione non avviene',
	same: 'andata a buon fine, come sopra',
	recorded: 'registrata',
	example: 'esempio',
	chainTag: { chosen: 'scelta', link: 'dal link', recorded: 'registrata' },
	changeNetwork: 'Cambia rete',
	chainClaim: 'Il nome della rete è una dichiarazione di un elenco di reti'
} satisfies OverviewTemplates;

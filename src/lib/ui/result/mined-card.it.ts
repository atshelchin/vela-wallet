/**
 * Le parole della scheda per una transazione già confermata, in italiano (modelli: li collega
 * `mined-card.ts`). Lo stato è detto della transazione (femminile).
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_IT = {
	status: {
		Succeeded: 'Andata a buon fine',
		Failed: 'Fallita',
		Pending: 'Non ancora confermata',
		NotRead: 'Ricevuta non letta'
	},
	fee: 'commissione {fee}',
	moment: {
		before: 'sullo stato subito prima della conferma',
		blockStart:
			'sullo stato all’inizio del blocco {block} ({n|one:senza applicare la transazione precedente|many:senza applicare le {n} transazioni precedenti|other:senza applicare le {n} transazioni precedenti})',
		unread: 'non è stato possibile leggere lo stato subito prima',
		now: 'sullo stato più recente (blocco {block})'
	},
	preface:
		'Già confermata nel blocco {block} ({status|Succeeded:andata a buon fine|Failed:fallita|Pending:non ancora confermata|NotRead:ricevuta non letta}); il nonce {nonce} è usato, quindi non si può inviare di nuovo così com’è, e una chiamata ripetuta può fallire.',
	rerun: {
		matches: 'coincide con la blockchain',
		matchesGasNotCompared: 'stesso risultato della blockchain (gas non confrontato)',
		notReproduced:
			'La riesecuzione non riproduce il risultato della blockchain: le modifiche qui sopra sono quelle della riesecuzione e possono differire da ciò che è successo',
		gasDiffers:
			'Il gas è diverso da quello sulla blockchain: qui {run}, sulla blockchain {chain}; la riesecuzione non è esatta',
		blockStart:
			'Non eseguita sullo stato subito prima: il risultato può differire da quello della blockchain',
		notCompared: 'Non confrontata con il risultato della blockchain',
		original:
			'{status|Succeeded:sulla blockchain la transazione originale è andata a buon fine|Failed:sulla blockchain la transazione originale è fallita|Pending:la transazione originale non è ancora confermata|NotRead:la ricevuta della transazione originale non è stata letta}'
	},
	receiptDetails: 'Dettagli della ricevuta'
} satisfies MinedCardTemplates;

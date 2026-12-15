/**
 * Un’affermazione generica a cui risponde un fatto tipizzato, come la dice la pagina in italiano.
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_IT = {
	plainTransfer: {
		noCode:
			'Non ci sono dati della chiamata, quindi non viene indicata nessuna funzione. Il destinatario non ha codice al blocco letto (è un account): quando riceve non viene eseguito nessun codice.',
		contract:
			'Non ci sono dati della chiamata, quindi non viene indicata nessuna funzione. Il destinatario è un contratto: quando riceve, il suo codice receive o fallback viene comunque eseguito; quel codice non è stato controllato.',
		unknown:
			'Non ci sono dati della chiamata, quindi non viene indicata nessuna funzione. Se il destinatario è un contratto, il suo codice receive o fallback viene comunque eseguito; questo non è stato controllato.'
	}
} satisfies AnsweredText;

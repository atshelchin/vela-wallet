/**
 * Le parole italiane dei formattatori comuni (`gist-amount.ts`, `integer.ts`): le precisazioni di
 * un importo e la lunghezza di un intero lungo, come modelli. Un importo è un numero seguito dal suo
 * simbolo, senza abbreviazioni (mila, mln, mld, k): «almeno 1.000 USDT», «circa 0,5 ETH». «Almeno» e
 * «al massimo» non si scambiano mai; «senza limite» riguarda l’importo, mai la durata, e si legge
 * sia da solo in una casella sia in una frase («spendere senza limite»).
 */
import type { FormatWords } from './words.ts';

export const FORMAT_IT = {
	amount: {
		unlimited: 'senza limite',
		raw: '{n} (unità grezze)',
		near: 'circa {n}',
		atLeast: 'almeno {n}',
		atMost: 'al massimo {n}',
		increase: '{n} in più'
	},
	longInteger: '{ty} · {n|one:{n} cifra|many:{n} cifre|other:{n} cifre}'
} satisfies FormatWords;

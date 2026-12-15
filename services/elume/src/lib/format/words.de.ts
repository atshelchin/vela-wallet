/**
 * Deutsche Wörter der gemeinsamen Formatierer (`gist-amount.ts`, `integer.ts`): die Zusätze zu einem
 * Betrag und die Länge einer langen Ganzzahl, als Vorlagen (`#lib/locale/text/template.ts`). Ein Betrag
 * ist Zahl und Symbol, ohne Abkürzungen (Tsd., Mio.): „mindestens 1.000 USDT“, „etwa 0,5 ETH“.
 * „Mindestens“ und „höchstens“ werden nie vertauscht; „unbegrenzt“ sagt etwas über den Betrag, nicht
 * über die Dauer.
 */
import type { FormatWords } from './words.ts';

export const FORMAT_DE = {
	amount: {
		unlimited: 'unbegrenzt',
		raw: '{n} (in kleinsten Einheiten)',
		near: 'etwa {n}',
		atLeast: 'mindestens {n}',
		atMost: 'höchstens {n}',
		increase: 'zusätzlich {n}'
	},
	longInteger: '{ty} · {n} {n|one:Stelle|other:Stellen}'
} satisfies FormatWords;

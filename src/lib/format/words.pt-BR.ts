/**
 * Palavras dos formatadores comuns (`gist-amount.ts`, `integer.ts`) em português do Brasil: os
 * qualificadores de um valor e o tamanho de um inteiro longo. "Pelo menos" e "no máximo" nunca se
 * trocam; "sem limite" é de valor, nunca de prazo; o número vem sempre por extenso (nada de mil,
 * mi, bi).
 */
import type { FormatWords } from './words.ts';

export const FORMAT_PT_BR = {
	amount: {
		unlimited: 'sem limite',
		raw: '{n} (unidades brutas)',
		near: 'cerca de {n}',
		atLeast: 'pelo menos {n}',
		atMost: 'no máximo {n}',
		increase: 'aumento de {n}'
	},
	// O número chega como texto (sem categoria de plural): a forma de rótulo não precisa de uma.
	longInteger: '{ty} · {n} dígitos'
} satisfies FormatWords;

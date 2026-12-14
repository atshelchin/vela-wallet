/**
 * Palabras de los formateadores comunes (`gist-amount.ts`, `integer.ts`) en español de México: los
 * calificativos de un monto y la longitud de un entero largo. "Al menos" y "como máximo" nunca se
 * intercambian; "sin límite" es de monto, nunca de tiempo; el número va siempre completo (nada de
 * mil, M, MM ni k).
 */
import type { FormatWords } from './words.ts';

export const FORMAT_ES_MX = {
	amount: {
		unlimited: 'sin límite',
		raw: '{n} (unidades base)',
		near: 'aprox. {n}',
		atLeast: 'al menos {n}',
		atMost: 'como máximo {n}',
		increase: '{n} más'
	},
	// El número llega como texto (sin categoría de plural): la forma de etiqueta no necesita una.
	longInteger: '{ty} · {n} dígitos'
} satisfies FormatWords;

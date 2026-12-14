/**
 * Una afirmación genérica respondida con un hecho tipado, como la dice la página en español de
 * México.
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_ES_MX = {
	plainTransfer: {
		noCode:
			'No hay datos de la llamada, así que no se nombra ninguna función. El destinatario no tiene código en el bloque leído (es una cuenta externa): al recibir no se ejecuta ningún código.',
		contract:
			'No hay datos de la llamada, así que no se nombra ninguna función. El destinatario es un contrato: al recibir, de todos modos se ejecuta su código receive o fallback, y Elume no revisó ese código.',
		unknown:
			'No hay datos de la llamada, así que no se nombra ninguna función. Si el destinatario es un contrato, al recibir de todos modos se ejecuta su código receive o fallback; Elume no revisó si lo es.'
	}
} satisfies AnsweredText;

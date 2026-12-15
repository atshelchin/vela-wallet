/**
 * Las palabras de la tarjeta para una transacción ya confirmada, en español de México (plantillas
 * que liga `mined-card.ts`). `{status|…}` es la palabra de estado en minúsculas, a mitad de la
 * oración; todas concuerdan con "transacción" (femenino).
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_ES_MX = {
	status: {
		Succeeded: 'Exitosa',
		Failed: 'Fallida',
		Pending: 'Aún sin confirmar',
		NotRead: 'Recibo no leído'
	},
	fee: 'comisión de red: {fee}',
	moment: {
		before: 'sobre el estado justo antes de confirmarse',
		blockStart:
			'sobre el estado al inicio del bloque {block} (sin aplicar {n|one:la transacción anterior|many:las {n} transacciones anteriores|other:las {n} transacciones anteriores})',
		unread: 'no se pudo leer el estado justo antes de confirmarse',
		now: 'sobre el estado más reciente (bloque {block})'
	},
	preface:
		'Ya confirmada en el bloque {block} ({status|Succeeded:exitosa|Failed:fallida|Pending:aún sin confirmar|NotRead:recibo no leído}); el nonce {nonce} ya se usó, así que no se puede volver a enviar tal cual, y repetir la llamada puede fallar.',
	rerun: {
		matches: 'coincide con la cadena',
		matchesGasNotCompared: 'mismo resultado que en la cadena (gas no comparado)',
		notReproduced:
			'La reejecución no reproduce el resultado de la cadena: los cambios de arriba son los de la reejecución y pueden diferir de lo que pasó',
		gasDiffers:
			'El gas no coincide con el de la cadena: {run} aquí, {chain} en la cadena; la reejecución no es exacta',
		blockStart:
			'No se ejecutó sobre el estado justo antes de la transacción: el resultado puede diferir del de la cadena',
		notCompared: 'No se comparó con el resultado de la cadena',
		original:
			'la transacción original en la cadena: {status|Succeeded:exitosa|Failed:fallida|Pending:aún sin confirmar|NotRead:recibo no leído}'
	},
	receiptDetails: 'Detalles del recibo'
} satisfies MinedCardTemplates;

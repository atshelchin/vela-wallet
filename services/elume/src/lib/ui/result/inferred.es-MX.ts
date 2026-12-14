/**
 * Un argumento leído como monto (paso ① y la tarjeta), en español de México: el monto en
 * unidades base y por qué se lee así.
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_ES_MX = {
	raw: '{n}{at|true: del token {token}|false:}; no se determinaron los decimales',
	because: {
		out: 'la ejecución movió exactamente este monto de ese token desde {@who|signer:tu cuenta|observer:la cuenta del remitente}',
		in: 'la ejecución movió exactamente este monto de ese token hacia {@who|signer:tu cuenta|observer:la cuenta del remitente}',
		least: 'se compara con lo que recibió la ejecución (es el argumento del monto mínimo a recibir)'
	}
} satisfies InferredText;

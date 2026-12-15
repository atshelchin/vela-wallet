/**
 * Las palabras de la página sobre una transacción ya confirmada, en español de México.
 */
import type { MinedWords } from './mined.ts';

export const MINED_ES_MX = {
	onChain: 'En la cadena',
	moment: 'Momento',
	before: 'Justo antes de confirmarse',
	now: 'Si se enviara ahora',
	switchLabel: 'El momento que lee la reejecución',
	lookup: 'Una transacción consultada por su hash',
	choose: 'Elige la red donde buscar',
	switchExplain:
		'Elume vuelve a ejecutar esta transacción para explicarla: “Justo antes de confirmarse” la repite sobre la cadena como estaba entonces; “Si se enviara ahora” la prueba sobre la cadena como está hoy.',
	nextStep:
		'Para ver qué sigue permitiendo hoy esta cuenta, o para revocar una aprobación, busca su dirección en la lista de aprobaciones de tu billetera o en la página de aprobaciones de tokens de un explorador de bloques.',
	recordedCase: 'Elume tiene un caso guardado, armado a partir de esta transacción.',
	openCase: 'Abrir el caso'
} satisfies MinedWords;

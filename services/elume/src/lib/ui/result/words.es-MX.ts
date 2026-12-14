/**
 * Las palabras fijas del resumen en español de México (plantillas que liga `words.ts`). Los
 * grados son Hecho · Simulación · Afirmación · Inferencia; la explicación de IA nunca dice si
 * firmar, y cada aviso dice que no se usó ningún punto cuando así fue.
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_ES_MX = {
	what: '{@who|signer:Qué estás firmando|observer:Qué pedía esta transacción}',
	now: '{@who|signer:Simulación|observer:Reejecución}',
	later: 'Después',
	grade: {
		fact: 'Hecho',
		simulation: 'Simulación',
		claim: 'Afirmación',
		interpretation: 'Inferencia'
	},
	offChain: 'Firmar no cambia nada en la cadena por sí solo',
	ai: 'Explicación de IA',
	aiUnbacked: 'no hay un resultado ejecutado con el cual contrastarla',
	aiRunning: 'Explicando…',
	aiRunningFor: 'Explicando… {s} s',
	aiEnglish: 'original en inglés',
	aiUnverified: 'Esta vez no se pudo comprobar ninguna explicación; no se usó ningún punto.',
	aiNothingToAdd:
		'La tarjeta y los pasos ya lo dicen todo; aquí la IA no tiene nada que agregar. No se usó ningún punto.',
	aiNoCode:
		'Esta solicitud no llama a ningún contrato, así que no hay código que la IA pueda leer ni nada que agregar. No se usó ningún punto.',
	aiNoTopic:
		'La tarjeta y los pasos ya lo dicen todo; aquí la IA no tiene nada que agregar. No se usó ningún punto.',
	aiNoSource:
		'El código fuente del contrato {contract} no está disponible, así que la IA no tiene código que revisar y no agrega nada. No se usó ningún punto.',
	aiPlain: 'En palabras sencillas',
	aiFromSource: 'Según el código fuente',
	aiSupplementNone: {
		no_source:
			'El código fuente del contrato {contract} no está disponible, así que no se agrega nada a partir de él.',
		nothing_new: 'La IA leyó el código fuente y no encontró nada que la tarjeta no diga ya.'
	},
	aiDisclaimer: 'Escrito por IA; puede equivocarse. Guíate por la tarjeta.',
	aiBasis: 'Base',
	aiBasisKind: { card: 'Tarjeta', simulation: 'Simulación', source: 'Código fuente' },
	aiBasisCall: 'Llamada {k}',
	aiBasisColon: ': ',
	aiBasisFoot:
		'Escrito por {model}; un segundo modelo y un conjunto de reglas revisaron cada dato que da.',
	aiAgain:
		'{free|true:Explicar de nuevo|false:Explicar de nuevo · {n|one:{n} punto|many:{n} puntos|other:{n} puntos}}',
	aiAgainTitle:
		'Vuelve a analizar la solicitud y reemplaza esta explicación por una nueva; el punto solo se cobra si se genera la explicación.',
	aiExhausted:
		'Hoy no se pudo generar ninguna explicación para esta solicitud; puedes volver a intentarlo mañana. No se usó ningún punto.',
	aiConflict: 'Lo que la IA leyó en el código fuente no coincide con la inferencia de la tarjeta.',
	aiConflictCard:
		'La línea de arriba es la lectura que hace la IA del código fuente; la inferencia de la tarjeta es:',
	aiNothingNew:
		'La IA lo leyó y no encontró nada que agregar a la tarjeta y los pasos. No se usó ningún punto.',
	aiRejected:
		'Lo que escribió el modelo no pasó la revisión, así que no se muestra. No se usó ningún punto.',
	aiNoService:
		'El servicio de IA no respondió esta vez, así que no hay explicación. No se usó ningún punto.',
	aiRefused:
		'El servicio de IA rechazó la consulta por ahora, así que no hay explicación. No se usó ningún punto.',
	aiBroken: 'No se pudo mostrar la explicación de IA; el reporte no se ve afectado.',
	explainLink: 'Explicar en palabras sencillas',
	notHappening: 'lo que intenta hacer la solicitud; en esta simulación no ocurre',
	same: 'tuvo éxito, igual que arriba',
	recorded: 'guardado',
	example: 'ejemplo',
	chainTag: { chosen: 'elegida', link: 'del enlace', recorded: 'guardada' },
	changeNetwork: 'Cambiar la red',
	chainClaim: 'El nombre de la red es lo que afirma un directorio de redes'
} satisfies OverviewTemplates;

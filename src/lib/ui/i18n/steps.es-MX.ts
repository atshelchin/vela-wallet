/**
 * Las líneas de progreso del motor ("Reading the latest block…") y algunos valores frecuentes, en
 * español de México: `{}` es el valor del motor, que se pone tal cual en `{0}`, `{1}`… Solo quien
 * escribe la localidad es-MX edita este archivo (docs/locales.md).
 */
import type { StepWords } from './steps.ts';

export const STEPS_ES_MX = {
	lines: {
		'Reading the latest block…': 'Leyendo el bloque más reciente…',
		'Reading the chain…': 'Leyendo los datos de la red…',
		'Reading the code on chain…': 'Leyendo el código en la cadena…',
		"Reading the implementation's code…": 'Leyendo el código del contrato de implementación…',
		'Reading balances…': 'Leyendo los saldos…',
		"Reading the moved tokens' balances before and after…":
			'Leyendo los saldos de los tokens movidos, antes y después…',
		'Reading the ERC-7730 registry and rendering with its descriptor…':
			'Leyendo el registro ERC-7730 y armando la vista con su descriptor…',
		"Asking CoW's API for the app data…": 'Consultando a la API de CoW el appData…',
		'Starting the simulation…': 'Iniciando la simulación…',
		'Simulating: round {}, {} state reads so far…':
			'Simulando: ronda {0}, lecturas de estado hasta ahora: {1}…',
		'Reading state: round {}, {} reads so far…':
			'Leyendo el estado: ronda {0}, lecturas hasta ahora: {1}…',
		'Asking {} for verified sources…': 'Pidiendo el código fuente verificado al servicio {0}…',
		'Asking {} for verified sources for the implementation…':
			'Pidiendo al servicio {0} el código fuente verificado del contrato de implementación…',
		'Checking whether it is a proxy…': 'Comprobando si es un proxy…',
		'Looking up the selector on 4byte.sourcify.dev…': 'Buscando el selector en 4byte.sourcify.dev…',
		'Looking up transaction {} on {}…': 'Buscando la transacción {0} en la red {1}…',
		"Looking up transaction {} through Elume's relay on the {} networks it serves ({} answered so far)…":
			'Buscando la transacción {0} con el relay de Elume en las redes que atiende (en total: {1}; han respondido: {2})…',
		'Reading the profile of {} (the chain, an explorer, the providers)…':
			'Leyendo el perfil de la dirección {0} (la cadena, un explorador de bloques, los proveedores)…',
		'Reading…': 'Leyendo…',
		"of the chain's native coin (18 decimals)": 'en la moneda nativa de la red (18 decimales)',
		none: 'no hay',
		'not set': 'sin definir'
	},
	compiling: 'Compilando el código fuente del contrato en el navegador…',
	nativeUnit: '{n} en la moneda nativa de la red (18 decimales)'
} satisfies StepWords;

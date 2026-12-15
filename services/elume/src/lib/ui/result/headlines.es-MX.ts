/**
 * Las palabras de los pasos en español de México (plantillas que liga `headlines.ts`;
 * `toReadWhat` es una plantilla, como las demás). Las líneas del reporte son "datos" ("Todos los
 * datos"), nunca "afirmaciones": "Afirmación" es el grado de lo que dice un tercero. Las salvedades
 * de toda ejecución son "salvedades", nunca "límites" (eso es para montos y gas).
 */
import type { LayerTemplates } from './headlines.ts';

export const LAYER_ES_MX = {
	name: {
		facts: 'Hechos',
		simulation: 'Simulación',
		declarations: 'Afirmaciones',
		interpretation: 'Inferencias',
		unknown: 'Sin determinar'
	},
	call: 'llama a {fn} en {contract}',
	facts:
		'{n|one:{n} hecho leído o calculado|many:{n} hechos leídos o calculados|other:{n} hechos leídos o calculados}',
	fails: '{known|true:falla: {why}|false:falla con el estado actual de la cadena}',
	changes:
		'{n|one:{n} cambio de saldo o de límite de gasto|many:{n} cambios de saldo o de límite de gasto|other:{n} cambios de saldo o de límite de gasto}',
	noChange: 'sin cambios en los activos',
	notRun: 'no se simuló esta vez',
	noSim: 'una firma no se simula',
	declarations:
		'{n|=0:ninguna afirmación de terceros|one:{n} afirmación de terceros|many:{n} afirmaciones de terceros|other:{n} afirmaciones de terceros}',
	interpretation:
		'{n|=0:ninguna inferencia|one:{n} inferencia|many:{n} inferencias|other:{n} inferencias}',
	unknown:
		'{some|false:{limits|false:nada|true:{g|one:{g} salvedad común a toda ejecución|many:{g} salvedades comunes a toda ejecución|other:{g} salvedades comunes a toda ejecución}}|true:{n} sin determinar esta vez{limits|true:, {g|one:{g} salvedad común a toda ejecución|many:{g} salvedades comunes a toda ejecución|other:{g} salvedades comunes a toda ejecución}|false:}}',
	none: 'nada',
	more: 'Más ({n})',
	generic: 'Salvedades de toda ejecución · {n}',
	legend: {
		rows: 'El grado de cada valor',
		steps: 'Cada paso',
		fact: 'Hecho: se lee directamente de la solicitud o de la cadena',
		simulation:
			'Simulación: lo que mostró aquí una ejecución de prueba; en la cadena puede ser distinto',
		claim: 'Afirmación: lo que dice un tercero, tal como lo dice y con el nombre de quien lo dice',
		interpretation:
			'Inferencia: lo que Elume o la IA concluyen a partir de la evidencia; puede ser incorrecto',
		established: 'listo',
		toRead: 'aquí hay algo sin determinar',
		checking: 'todavía en revisión; lo que se muestra se actualiza aquí mismo'
	},
	raw: 'Datos sin procesar',
	notable: 'a destacar',
	listing: 'Los logotipos vienen de la lista de tokens de {host}',
	legendAsk: '¿Qué significan los grados?',
	steps: {
		facts: 'Solicitud y contrato',
		simulation: 'Simulación',
		declarations: 'Afirmaciones',
		interpretation: 'Inferencias',
		unknown: 'Sin determinar',
		compare:
			'{@who|signer:Compara con tu billetera|observer:Compara con lo que muestra una billetera}'
	},
	established: 'listo',
	toRead: 'aquí hay algo sin determinar',
	toReadWhat:
		'{first}{hasSecond|true:, {second}|false:}{more|=0:|one: y {more} más|many: y {more} más|other: y {more} más}',
	toReadCount:
		'{n|one:{n} cosa sin determinar|many:{n} cosas sin determinar|other:{n} cosas sin determinar}',
	status:
		'{parts|=0:{network|true:Lo demás está listo; elige una red para simular la solicitud.|false:{complete|true:Todas las revisiones terminaron; lo que no se pudo determinar aparece en los pasos.|false:Todas las revisiones se hicieron, pero el reporte no está completo{sim|true:: la simulación no se ejecutó|false:{read|true:: algunas lecturas no se hicieron|false:{open|=0:: revisa lo que cada paso marca con ◐|one:: {open} elemento no se pudo determinar (◐ en los pasos)|many:: {open} elementos no se pudieron determinar (◐ en los pasos)|other:: {open} elementos no se pudieron determinar (◐ en los pasos)}}}.}}|one:{parts} parte del reporte todavía está en revisión.{network|true: Elige una red para simular la solicitud.|false:}|many:{parts} partes del reporte todavía están en revisión.{network|true: Elige una red para simular la solicitud.|false:}|other:{parts} partes del reporte todavía están en revisión.{network|true: Elige una red para simular la solicitud.|false:}}',
	log: 'Registro',
	compareHead:
		'{@who|signer:{n|one:{n} valor para comparar con tu billetera|many:{n} valores para comparar con tu billetera|other:{n} valores para comparar con tu billetera}|observer:{n|one:{n} valor para comparar con lo que muestra una billetera|many:{n} valores para comparar con lo que muestra una billetera|other:{n} valores para comparar con lo que muestra una billetera}}',
	asRpc: 'tal como lo devolvió un RPC (sin prueba)',
	checking: 'Revisando…',
	all: 'Todos los datos ({n})',
	noDigest: 'Sin resumen · todos los datos ({n})',
	digest: {
		label: {
			network: 'Red',
			from: 'De',
			signer: 'Firmante',
			sender: 'Remitente',
			smartAccount: 'Cuenta inteligente',
			to: 'Para',
			verifying: 'Verificador',
			amount: 'Monto',
			primaryType: 'Tipo',
			safeVersion: 'Versión de Safe',
			attempted: 'Transferencias intentadas antes de la falla',
			eventDiff: 'Eventos y saldo',
			code: 'Código',
			source: 'Código fuente',
			proxy: 'Proxy',
			delegate: 'Delegado',
			function: 'Función',
			outcome: 'Resultado',
			gas: 'Gas',
			changes: '{@who|signer:Tus activos|observer:Los activos del remitente}',
			state: 'Estado en',
			erc7730: 'ERC-7730',
			token: 'Token',
			fnName: 'Función',
			contractName: 'Nombre',
			selector: 'Selector',
			compiler: 'Compilador',
			otherChanges: 'Otra cuenta',
			signerChanges: '{@who|signer:Tú (el firmante)|observer:El firmante}',
			signerDelegated:
				'{@who|signer:Tu cuenta ejecuta el código de|observer:La cuenta del remitente ejecuta el código de}',
			orderGives: 'Entrega',
			orderGets: 'Recibe a cambio',
			orderToOthers: 'Pagado a otras direcciones',
			allowance: 'Límite de gasto',
			spender: 'Dirección autorizada'
		},
		word: {
			delegateCode: ' (delegación EIP-7702)',
			reachedThenReverted: 'se ejecutaron (luego toda la llamada se revirtió)',
			safeBySingletonAtSlot0: 'por el singleton publicado de Safe en el slot 0 del proxy',
			safeByVersionCall: 'por el VERSION() del contrato',
			safeByGetOwners: 'por su respuesta a getOwners()',
			safeByRequestTypeOnly: 'solo por el tipo de la solicitud',
			rawUnits: 'unidades base',
			contractReason: 'el motivo que da el contrato',
			to: '→',
			completed: 'se completó',
			notCompleted: 'no se completó',
			chosen: 'elegida',
			hasCode: 'tiene código',
			noCode: 'sin código',
			reproduced: '{named|true:de {c}, reproducido aquí|false:reproducido aquí}',
			channelSays: 'de {named|true:{c}|false:un servicio}, sin reproducir aquí',
			notFound: 'no se encontró',
			notChecked: 'no se revisó',
			noProxy: 'no',
			proxy: 'sí',
			upgradeable: 'actualizable',
			succeeds: 'llega hasta el final (sin revertir)',
			reverts: 'falla',
			panic: 'panic',
			halt: 'se detuvo',
			noData: 'sin datos de reversión',
			refused: 'se rechazó',
			inconclusive: 'no concluyente',
			notRun: 'no se ejecutó',
			noChain: 'sin red',
			skipped: 'se omitió',
			noRunSignature: 'una firma no se ejecuta',
			noChange: 'la ejecución no muestra cambios',
			noChangePower:
				'ninguno en esta transacción en sí; lo que permite más adelante aparece en “Después”, en la tarjeta',
			wei: 'wei',
			descriptor: 'tiene descriptor',
			attested: 'con atestación',
			notAttested: 'sin atestación',
			registryOfficial: 'del registro oficial',
			viaImplementation: 'para la implementación que ejecuta el proxy',
			noDescriptor: 'sin descriptor',
			pending: 'revisando…',
			notAnswered: 'sin respuesta',
			sourceServed: 'entrega el código fuente',
			sourceServedReproduced: 'entrega el código fuente, reproducido aquí',
			chainNamed: 'nombra la red',
			listed: 'en la lista',
			codeMatches: 'el código coincide',
			codeDiffers: 'el código no coincide',
			selfDeclared: 'su propio símbolo',
			logos: 'logotipos de tokens',
			byReproduced: 'del código fuente reproducido aquí',
			byChannel: '{named|true:de la ABI de {c}|false:de la ABI de un servicio}',
			byDatabase: 'deducido de una base de datos de firmas',
			byListedCode: 'del código de la lista de Elume',
			nameFromSources: 'el nombre en el código fuente reproducido aquí',
			nameFromChannel:
				'{named|true:el nombre en el código fuente de {c}|false:el nombre en el código fuente de un servicio}',
			nameListed: 'la lista de Elume',
			nameEns: 'ENS',
			nameSelf: 'autodeclarado'
		},
		group: { request: 'Solicitud', contract: 'Contrato' },
		you: '{@who|signer:tú|observer:el remitente}',
		items: '{n|one:{n} artículo|many:{n} artículos|other:{n} artículos}',
		bytesOf: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}',
		moreItems: '{n} más',
		less: 'menos',
		assetsOf: '{safe|true:Activos del Safe {short}|false:Activos de {short}}',
		statements: '{n|one:{n} dato|many:{n} datos|other:{n} datos}',
		eventDiff:
			'{rounding|true:el evento dice {event}{sym|true: {symbol}|false:}, el saldo cambió en {balance}: {difference|one:{difference} unidad base|many:{difference} unidades base|other:{difference} unidades base} de diferencia (redondeo)|false:los eventos del token y el cambio de su saldo no coinciden: el evento dice {event}{sym|true: {symbol}|false:}, el saldo cambió en {balance}, una diferencia de {difference}}',
		created:
			'{block|true:creado en el bloque {b}|false:}{both|true: · |false:}{time|true:fecha de creación: {at}|false:}',
		txs: '{n|one:{n} transacción|many:{n} transacciones|other:{n} transacciones}',
		creator: 'creado por',
		copy: 'Copiar',
		lowBitsSender:
			'{@who|signer:sus últimos 20 bytes son tu dirección|observer:sus últimos 20 bytes son la dirección del remitente}',
		rawValue: 'valor sin procesar',
		argYou: '{@who|signer:tú, el remitente|observer:el propio remitente}'
	},
	subject: {
		request: 'La solicitud',
		simulation: 'Esta simulación',
		signature: 'La firma',
		chain: 'Lo leído en la cadena',
		gaps: 'Sin determinar',
		listing: 'Logotipos',
		call: 'Llamada'
	}
} satisfies LayerTemplates;

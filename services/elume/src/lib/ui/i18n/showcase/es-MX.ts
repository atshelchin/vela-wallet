/**
 * Los textos de la vitrina en español de México: la página de inicio, /cases, /scan y la ventana
 * de Lumen Code. Las claves son las mismas de en.ts (showcase.spec.ts lo comprueba). Los hechos
 * de cada incidente (qué pasó, la pérdida, el nombre) solo reescriben el texto del propio registro
 * del incidente (fixture), sin agregar ni quitar nada; nada aquí juzga una solicitud. Los montos
 * en dólares van como "US$" (en México "$" solo se lee como pesos) y "billion" es "mil millones".
 */
import { localTime } from '../../../format/time.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('es-MX').format(n);
/** Una sola convención de hora en toda la página (#lib/format/time.ts): la zona del lector, con su desfase. */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'es-MX');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)} ${bytes === 1 ? 'byte' : 'bytes'}`
		: `${new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;
const list = (items: string[]) =>
	new Intl.ListFormat('es-MX', { style: 'long', type: 'conjunction' }).format(items);

export const showcaseEsMx: ShowcaseMessages = {
	nav: { cases: 'Casos' },

	landing: {
		what: 'Mira en palabras sencillas lo que tu billetera te pide firmar.',
		scan: 'Escanear',
		scanHint: 'Recibe una solicitud que se muestra en la pantalla de otro dispositivo',
		privacy:
			'Sin conectar tu billetera, sin claves; Analizar envía las direcciones de la solicitud para leer la cadena',
		dataLink: 'A dónde van tus datos',
		howTitle: 'Cómo funciona',
		steps: ['Cópiala desde tu billetera', 'Pégala o escanéala', 'Mira qué hace'],
		principle:
			'Hechos, simulaciones, afirmaciones e inferencias, cada uno por separado; Elume no te dice si debes firmar o no.',
		examplesTitle: 'Ejemplos',
		examples: [
			['send-usdc', 'Enviar USDC'],
			['uniswap-swap', 'Intercambiar en Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Todos los casos',
		shelfIncidents: 'Incidentes pasados',
		shelfEveryday: 'Operaciones de todos los días'
	},

	cases: {
		metaTitle: 'Casos · Elume',
		description:
			'Incidentes de firma conocidos y operaciones de todos los días: la solicitud original junto a la lectura de Elume, a partir de reportes guardados.',
		title: 'Casos',
		lede: 'Solicitudes de firma reales, cada una con la lectura de Elume guardada. Lo inventado está marcado como ejemplo.',
		filters: 'Mostrar',
		filter: { everyday: 'Uso cotidiano', incident: 'Incidentes' },
		open: 'Abrir',
		example: 'Ejemplo (inventado)',
		/** El nombre accesible de una tarjeta: su título, la marca de ejemplo, su línea y su fecha, por separado. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Todos los casos'
	},

	case: {
		metaTitle: (title: string) => `${title} · Casos de Elume`,
		recordingTitle: 'Esta copia guardada',
		rawTitle: 'La solicitud tal como se firmó',
		rawSub:
			'Exactamente lo que se le pidió firmar a la billetera. Aquí no queda registrado cómo la mostró una billetera en particular.',
		rawVerbatim: 'Tal como se firmó',
		rawUnfold: 'Mostrar la solicitud completa',
		rawFold: 'Volver a contraer',
		rawUnfolded: 'Mensaje estructurado, expandido',
		rawUnfoldedNote:
			'El mismo mensaje, solo con otra sangría para leerlo: params[1] leído y vuelto a imprimir.',
		elumeTitle: 'Lo que muestra Elume',
		elumeSub:
			'Guardado para que abra al instante; “Volver a ejecutar en el mismo bloque” lo ejecuta de nuevo ahora, leyendo la cadena en tiempo real.',
		mode: 'Vista',
		simple: 'Simple',
		pro: 'Pro',
		sourcesTitle: 'Fuentes y detalles',
		happenedTitle: 'Qué pasó',
		usedForTitle: 'Se usa para:',
		/** Después de una etiqueta en negritas que termina en dos puntos. */
		labelGap: ' ',
		fields: {
			date: 'Fecha',
			who: 'Incidente',
			chain: 'Red',
			loss: 'Pérdida',
			noLoss: 'El registro del incidente no lo indica',
			sources: 'Fuentes',
			tx: 'Transacción',
			attribution: 'Se vincula al incidente por'
		},
		attribution: {
			published: 'una fuente que publicó la transacción, confirmada en la cadena',
			matched:
				'su fecha, sus tokens y sus montos coinciden; ninguna fuente ha publicado esta transacción',
			weak: 'solo su mes, su token, su tipo y su tamaño aproximado; ninguna fuente ha publicado esta transacción'
		} as Record<string, string>,
		readingShows: 'La lectura de Elume muestra:',
		readingMissing: (titles: string[]) =>
			`No aparece en esta lectura guardada: ${list(titles.map((t) => `“${t}”`))}.`,
		readingNote:
			'Estas líneas se eligieron una vez ocurrido el incidente. Un ataque nuevo puede basarse en otra cosa, y solicitudes comunes pueden mostrar las mismas líneas: Elume describe, no juzga.',
		devTitle: 'Para desarrolladores: cómo se reconstruyó esta solicitud',
		rebuild: 'Comprobación de la reconstrucción',
		signerNote: 'Firmante',
		notKnowable: 'Lo que la solicitud por sí sola no puede decir',
		sourceOf: 'Tomado de',
		/** La línea de origen de la grabación, con estas palabras (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`el corpus de pruebas de Elume (${name}${entry ? `, entrada ${entry}` : ''})`,
			examples: (note: string | null) => `los ejemplos de Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`la transacción ya confirmada ${hash} (bloque ${num(block)}), reconstruida como el eth_sendTransaction que envió la billetera de su remitente`,
			permit2: (hash: string, block: number) =>
				`el comando PERMIT2_PERMIT de la transacción de Universal Router ${hash} (bloque ${num(block)}), reconstruido como el mensaje estructurado que firmó el propietario de los tokens; la firma que lleva no se vuelve a comprobar aquí`,
			filled: (hash: string, block: number, file: string) =>
				`se ejecutó en la transacción ${hash} (bloque ${num(block)}), según ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed: 'Un ejemplo construido del corpus, no una solicitud vista en la cadena.',
		recorded: (when: string) => `Guardado el ${dateTime(when)}`,
		/** "Sobre esta grabación", en palabras sencillas: cuándo, en qué bloque y que se puede volver a ejecutar en el mismo bloque. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Este reporte se guardó el ${dateTime(when)}${block != null ? `, con la cadena como estaba ${tx ? 'justo antes de esta transacción en' : 'en'} el bloque ${num(block)}` : ''}. “Volver a ejecutar en el mismo bloque” vuelve a analizar la misma solicitud ahora, en ese mismo bloque.`,
		techTitle: 'Detalles técnicos',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, ejecutado como lo ejecuta el servidor (aquí no se compila el código fuente: se usa la verificación del servicio de código fuente); límite de tiempo de ${deadline} s, como máximo ${requests} consultas`,
		stateTx: (block: number, index: number) =>
			`estado justo antes de esta transacción (la n.º ${num(index)} del bloque ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? missing === 1
					? `estado al inicio del bloque ${num(block)}, sin la transacción anterior a esta`
					: `estado al inicio del bloque ${num(block)}, sin las ${num(missing)} transacciones anteriores a esta`
				: `estado al inicio del bloque ${num(block)}`,
		stateAfter: (block: number) => `estado después del bloque ${num(block)}`,
		stateNone: 'no se leyó ningún estado de la cadena',
		contractsNow:
			'Los detalles de los contratos en esta lectura (nombres, código fuente, qué código ejecuta un proxy) se leyeron en la cadena como está hoy, no en ese bloque.',
		notIncidentPosition: 'no es la posición del propio incidente',
		aboutRecording: 'Sobre esta copia guardada',
		whyNoTx: (method: string, chain: string) =>
			`El nodo que consultó Elume respondió null a ${method} para esta transacción en ${chain}, así que no se pudo leer el estado justo antes de ella; el caso se guardó con el estado al inicio de su bloque.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Los nodos a los que se les pidió la traza de este bloque no pudieron entregarla${hosts.length ? ` (${list(hosts)})` : ''}, así que ${n === 1 ? 'la transacción anterior del bloque no se aplica' : `las ${num(n)} transacciones anteriores del bloque no se aplican`} a este estado.`,
		whyOther:
			'No se pudo usar la posición del propio incidente; el motivo que da el motor está abajo.',
		original: 'En palabras del motor',
		engine: 'Motor',
		runLive: 'Volver a ejecutar en el mismo bloque',
		runLiveHint:
			'Vuelve a simular la misma solicitud ahora, leyendo la cadena en tiempo real en el mismo bloque (justo antes de la misma transacción), no a partir del reporte guardado.',
		showCode: 'Enviar a otro dispositivo',
		copyRequest: 'Copiar solicitud',
		copied: 'Copiado',
		notRecorded: 'Este caso todavía no tiene un reporte guardado.',
		failed: (why: string) => `No se pudo leer el reporte guardado: ${why}`
	},

	scan: {
		metaTitle: 'Escanear una solicitud · Elume',
		description:
			'Recibe una solicitud de firma desde otra pantalla con Lumen Code y luego analízala. La imagen de la cámara nunca sale de esta página.',
		title: 'Escanear una solicitud',
		back: 'Volver',
		lede: 'Apunta la cámara al código que muestra otro dispositivo. La imagen se lee solo en esta página y nunca se sube.',
		privacyTitle: 'Antes de que se abra la cámara',
		privacy: [
			'Tu navegador te va a pedir acceso a la cámara. Elume la usa solo para leer el código de la otra pantalla.',
			'Todo se decodifica dentro de esta página. No se envía a ningún lado ni una imagen ni un byte de la solicitud.',
			'Primero ves el texto recibido. No se analiza nada hasta que tú lo indiques.'
		],
		start: 'Abrir la cámara',
		fromFile: 'Usar un archivo de video',
		fromFileHint: 'Una grabación de pantalla o un video de celular de un Lumen Code.',
		stop: 'Detener',
		again: 'Volver a escanear',
		starting: 'Abriendo la cámara…',
		aim: 'Apunta la cámara al código. Mantenlo completo a la vista; es mejor acercarse que inclinar la cámara.',
		seen: 'Código encontrado: recibiendo…',
		notSeen: 'Buscando un código…',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} de aprox. ${num(need)} paquetes`
				: `${num(got)} ${got === 1 ? 'paquete' : 'paquetes'}, esperando el tamaño`,
		percent: (p: number) => `${p}%`,
		restarted:
			'El archivo no pasó la comprobación, así que la transferencia volvió a empezar sola (es raro).',
		stats: (frames: number, ms: number) =>
			`${num(frames)} ${frames === 1 ? 'cuadro leído' : 'cuadros leídos'} · ${num(ms)} ms cada uno`,
		denied:
			'No se permitió el acceso a la cámara. Puedes permitirlo en la configuración del sitio de tu navegador, o usar un video grabado.',
		noCamera: 'No se encontró ninguna cámara. Puedes usar un video grabado.',
		unsupported:
			'Este navegador no puede abrir una cámara aquí (la página tiene que estar en https o en localhost). Puedes usar un video grabado.',
		failedCamera: (why: string) => `No se pudo abrir la cámara: ${why}`,
		receivedTitle: 'Recibido',
		receivedLede:
			'Esto es exactamente lo que llegó. Revisa que sea la solicitud que querías enviar y luego analízala.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · enviado como “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `red ${chain}` : '', at ? `estado en ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Analizar esta solicitud',
		refusedTitle: 'No es una solicitud de firma',
		problem: {
			empty: 'No se recibió nada.',
			'too-large': (bytes: number) =>
				`El dispositivo que envía anunció ${kib(bytes)}; una solicitud puede pesar como máximo 1 MiB, así que no se recibió.`,
			'not-text': 'Lo que llegó no es texto UTF-8, así que no es una solicitud JSON-RPC.',
			'not-json': 'Lo que llegó es texto, pero no es JSON.',
			'not-request': 'Lo que llegó es JSON, pero no es una solicitud JSON-RPC (no tiene "method").',
			method: (method: string) =>
				`“${method}” no es un método de firma que Elume lea (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'La solicitud no tiene params que leer.'
		},
		helpTitle: 'Cómo enviar una solicitud aquí',
		help: [
			'En otro dispositivo, abre un caso en Elume y elige “Enviar a otro dispositivo”.',
			'O abre lumencode.link/send, pega el texto de la solicitud y muestra su código.',
			'De la computadora al celular funciona igual: muestra el código en la computadora y abre esta página en el celular.'
		],
		sendLink: 'lumencode.link/send',
		protocol: 'Lumen Code es un protocolo abierto (MIT); esta página usa su receptor de referencia.'
	},

	show: {
		title: 'Mostrar como Lumen Code',
		lede: 'Lumen Code pasa datos de una pantalla a una cámara como una cuadrícula animada de celdas de colores. Abre elume.dev/scan en otro dispositivo y apunta su cámara aquí: la solicitud llega sin red y sin cuenta.',
		close: 'Cerrar',
		paused: 'En pausa',
		pause: 'Pausar',
		resume: 'Reanudar',
		size: (bytes: number) => `Enviando ${kib(bytes)}`,
		reduced:
			'El código se mueve: así es como transporta los datos. Solo se anima mientras esta ventana está abierta.',
		failed: 'Esta solicitud es demasiado grande para mostrarla aquí como código.'
	},

	items: {
		'bybit-2025': {
			title: 'Billetera fría de Bybit',
			verb: 'Transacción de Safe',
			asset: 'el propio Safe',
			line: 'Una transacción de Safe que hace DELEGATECALL a otro contrato: ese código se ejecuta entonces como si fuera el Safe.',
			usedFor: null,
			happened:
				'Los firmantes vieron una transferencia común en una interfaz de Safe{Wallet} comprometida y firmaron una SafeTx que hacía DELEGATECALL a un contrato del atacante; la función transfer() de ese contrato sobrescribió la implementación del Safe, y el atacante vació la billetera.',
			loss: 'alrededor de US$1,400 a 1,500 millones',
			name: 'Billetera fría de Bybit',
			cardTitle: 'Cambian el código de un Safe · Bybit 2025',
			cardLine:
				'Creían que aprobaban una transferencia común; la firma dejó que otro código tomara el control de toda la billetera multifirma.'
		},
		'curve-dns-approve-2022': {
			title: 'Secuestro del front-end de Curve',
			verb: 'Aprobar',
			asset: 'USDC',
			line: 'Una aprobación de USDC sin límite de monto, pedida por el sitio secuestrado del proyecto.',
			usedFor: null,
			happened: 'Una aprobación de USDC sin límite de monto al contrato del atacante.',
			loss: 'alrededor de US$570,000',
			name: 'Secuestro del front-end de Curve (aprobación sin límite)',
			cardTitle: 'Acceso sin límite a USDC para un desconocido · Curve 2022',
			cardLine: 'Un sitio secuestrado pidió una aprobación sin límite de monto.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Firma de lote de Permit2 (PEPE, APU)',
			verb: 'Firmar permiso',
			asset: 'PEPE, APU',
			line: 'Una sola firma fuera de la cadena: aprobaciones de Permit2 sin límite de monto sobre dos tokens, que nunca vencen.',
			usedFor: null,
			happened:
				'Un PermitBatch de Permit2 con los montos y los vencimientos más altos posibles a favor de la dirección del drainer. Esa dirección no tenía código antes del bloque 20957741 (el bloque de la transacción del incidente) y tiene un contrato después: lo que el reporte lee en el bloque anterior es que no hay código, y eso es correcto para ese estado.',
			loss: 'alrededor de US$1.39 millones',
			name: 'Phishing con PermitBatch de Permit2 (PEPE, APU)',
			cardTitle: 'Una firma, dos tokens sin límite de monto ni de tiempo · PEPE 2024',
			cardLine:
				'Una firma fuera de la cadena permite que otra dirección mueva todo el saldo de ambos tokens, sin fecha límite.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Orden de Seaport de Kevin Rose',
			verb: 'Firmar orden',
			asset: '{n} artículos',
			line: 'Una sola orden de Seaport que entrega {n} artículos a cambio de casi nada.',
			usedFor: null,
			happened: 'Una sola orden de Seaport 1.1 que ofrecía 40 NFT y WETH por 0.001 ETH en total.',
			loss: 'alrededor de US$1.1 a 2 millones en NFT',
			name: 'Orden de Seaport de Kevin Rose',
			cardTitle: '{n} artículos a cambio de casi nada · Kevin Rose 2023',
			cardLine: 'Una orden de un mercado de NFT entrega los artículos a cambio de casi nada.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Phishing en el Instagram de Bored Ape',
			verb: 'Enviar',
			asset: 'un NFT',
			line: 'Una transferencia simple de un NFT, firmada en un enlace de phishing (la cuenta de Instagram del proyecto).',
			usedFor: null,
			happened: 'Las víctimas enviaron sus NFT al atacante ellas mismas (safeTransferFrom).',
			loss: 'alrededor de US$2.8 millones',
			name: 'Phishing en el Instagram de Bored Ape',
			cardTitle: 'Un NFT enviado directo a un desconocido · BAYC 2022',
			cardLine: 'Una transferencia simple, firmada en un enlace de phishing.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Aprobación por lotes con EIP-7702',
			verb: 'Aprobar ×{n}',
			asset: '{n} tokens',
			line: 'Una sola transacción a la propia cuenta delegada del firmante, que ejecuta {n} aprobaciones sin límite de monto.',
			usedFor: null,
			happened:
				'Una sola transacción a la propia cuenta de la víctima, delegada con EIP-7702 (el delegator de MetaMask), ejecutó un lote de 10 aprobaciones sin límite de monto a favor de un drainer (nueve llamadas a approve y una a increaseAllowance, cada una sobre un token distinto).',
			loss: 'alrededor de US$146,000',
			name: 'Phishing de aprobación por lotes con EIP-7702',
			cardTitle: '{n} aprobaciones sin límite de una vez · 2025',
			cardLine:
				'Una sola transacción a la propia cuenta del firmante permite que un desconocido mueva {n} tokens.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Transacción de Safe',
			asset: 'un contrato del protocolo',
			line: 'Una transacción de Safe que transfiere la propiedad del addresses provider del pool de préstamos.',
			usedFor: null,
			happened:
				'Un malware les mostró a los firmantes una transacción de rutina mientras sus billeteras de hardware firmaban una SafeTx que transfería la propiedad del addresses provider del pool de préstamos a un contrato del atacante, que después actualizó el pool.',
			loss: 'alrededor de US$50 millones (junto con BNB Chain)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'Se entrega la propiedad de un protocolo · Radiant 2024',
			cardLine:
				'Se firma como una transacción de Safe de rutina y le pasa la propiedad de un contrato a otra dirección.'
		},
		'venus-update-delegate-2025': {
			title: 'Usuario de Venus (updateDelegate)',
			verb: 'Delegar',
			asset: 'una posición de préstamo',
			line: 'Una sola llamada que permite que otra dirección actúe sobre la posición de préstamo del firmante.',
			usedFor: null,
			happened:
				'Un cliente comprometido convirtió un redeem en updateDelegate(attacker, true), lo que permitió al atacante pedir prestado con esa posición como respaldo y vaciarla.',
			loss: 'alrededor de US$13.5 millones',
			name: 'Usuario de Venus (updateDelegate)',
			cardTitle: 'Un desconocido puede actuar sobre tu préstamo · Venus 2025',
			cardLine:
				'Una sola llamada permite que otra dirección actúe en tu nombre en un protocolo de préstamos.'
		},
		'send-usdc': {
			title: 'Enviar USDC',
			verb: 'Enviar',
			asset: 'USDC',
			line: 'Una transferencia de stablecoins a otra dirección.',
			usedFor: 'pagarle a alguien, o mover stablecoins a un exchange o a otra billetera.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Enviar ETH',
			verb: 'Enviar',
			asset: 'ETH',
			line: 'Una transferencia simple de ETH, sin ningún contrato de por medio.',
			usedFor: 'pagarle a alguien en ETH, o recargar otra billetera.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Aprobar USDT para Uniswap',
			verb: 'Aprobar',
			asset: 'USDT',
			line: 'Permite que el contrato de aprobaciones de Uniswap mueva tus USDT más adelante.',
			usedFor:
				'aprobar un token una sola vez, antes de tu primer intercambio con él en Uniswap y apps parecidas.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Intercambiar en Uniswap',
			verb: 'Intercambiar',
			asset: 'USDC → USDT',
			line: 'Un intercambio entre dos stablecoins en Uniswap.',
			usedFor: 'cambiar un token por otro al precio del mercado.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Hacer staking de ETH con Lido',
			verb: 'Hacer staking',
			asset: 'ETH → stETH',
			line: 'Le entregas ETH a Lido y recibes stETH a cambio.',
			usedFor:
				'hacer staking de ETH con Lido y recibir stETH, que representa lo depositado en staking. Elume no tiene un modelo propio para esta llamada: la tarjeta toma su título del descriptor ERC-7730 que publica Lido DAO, lo indica y muestra la simulación al lado.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Pedir USDT prestados en Aave',
			verb: 'Pedir prestado',
			asset: 'USDT',
			line: 'Pides USDT prestados a Aave, que registra lo que debes.',
			usedFor:
				'pedir tokens prestados con activos depositados en Aave como respaldo. Elume no tiene un modelo propio para esta llamada: la tarjeta toma su título del descriptor ERC-7730 que publica Aave DAO, lo indica y muestra la simulación al lado.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Un intercambio que fallaría (router de OKX)',
			verb: 'Intercambiar',
			asset: 'tokens',
			line: 'Devolvería menos del mínimo que fijaste, así que toda la llamada se revierte.',
			usedFor:
				'cambiar un token por otro a través de un contrato de intercambio. La simulación muestra por qué falla: la ejecución recibe menos del mínimo que pide la llamada.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Un intercambio que fallaría (contrato UTB)',
			verb: 'Intercambiar',
			asset: 'tokens',
			line: 'Una de sus llamadas a tokens falla, así que toda la llamada se revierte.',
			usedFor:
				'cambiar un token por otro a través de un contrato de intercambio. La ejecución falla en una transferencia de token, cuyo error cita la tarjeta, y Elume no determina por qué falla esa transferencia.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Una aprobación firmada para Uniswap',
			verb: 'Firmar permiso',
			asset: 'un token',
			line: 'La firma fuera de la cadena que pide Uniswap antes de un intercambio.',
			usedFor:
				'permitir que Uniswap gaste un token para este intercambio sin una transacción de aprobación aparte.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'Orden de UniswapX',
			verb: 'Firmar orden',
			asset: 'USDT → WETH',
			line: 'Una orden firmada que otra persona completa por ti.',
			usedFor:
				'intercambiar sin pagar tú la comisión de red: otros compiten por ejecutar la orden.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Pago por lotes desde un Safe',
			verb: 'Transacción de Safe',
			asset: 'ETH',
			line: 'La firma de uno de los propietarios sobre un lote de pagos desde una cuenta Safe compartida.',
			usedFor:
				'pagarles a varias personas a la vez desde una cuenta compartida, como hacen los equipos y las DAO.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Iniciar sesión con Ethereum',
			verb: 'Iniciar sesión',
			asset: 'un sitio web',
			line: 'Un mensaje de inicio de sesión: sin transacción y sin token.',
			usedFor: 'iniciar sesión en un sitio web con tu billetera en lugar de una contraseña.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Revocar la aprobación de un token',
			verb: 'Revocar',
			asset: 'LBTC',
			line: 'Un Safe deja en cero el límite de gasto de una app sobre un token.',
			usedFor: 'quitarle a una app el permiso de mover tus tokens, cuando ya no la usas.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Pago desde una cuenta inteligente',
			verb: 'Enviar',
			asset: 'USDC',
			line: 'Un pago en USDC desde una cuenta inteligente.',
			usedFor:
				'enviar desde una cuenta inteligente (passkeys, gas patrocinado): envía una operación de usuario en lugar de una transacción.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};

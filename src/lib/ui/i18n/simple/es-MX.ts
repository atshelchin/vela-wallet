/**
 * El modo simple en español de México: los textos alrededor del dibujo, el selector de redes, las
 * pantallas de error y las herramientas. Las oraciones vienen del resumen del núcleo
 * (src/lib/brief/words.es-MX.ts). Los términos son los de glossary/es-MX.ts (aprobación, límite de
 * gasto, firma, simulación, contrato…), para que el subrayado los encuentre.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';
import { pluralFor } from '../format.ts';

const p = pluralFor('es-MX');

export const simpleEsMx: SimpleMessages = {
	code: 'es-MX',
	mode: { label: 'Vista', simple: 'Simple', pro: 'Pro' },
	// Después de un número: "0.5 ETH (moneda nativa de esta red)"; sin red, "0.5 en moneda nativa".
	native: (s) => (s ? `${s} (moneda nativa de esta red)` : 'en moneda nativa'),
	nativeAlone: 'moneda nativa',
	/** Un argumento de tipo arreglo, por su longitud ("3 elementos"). */
	arrayItems: (n) => sayIn('es-MX', '{n} {n|one:elemento|many:elementos|other:elementos}', { n }),
	tokenPending: 'un token (leyendo su nombre)',
	kindPlain: {
		Transaction: 'Transacción',
		'Typed data (EIP-712)': 'Mensaje para firmar',
		'Message (personal_sign)': 'Mensaje para firmar',
		'Raw signature (eth_sign)': 'Mensaje para firmar',
		'ERC-4337 user operation': 'Operación de cuenta inteligente',
		'Batch of calls (EIP-5792)': 'Lote de llamadas',
		'EIP-7702 authorization': 'Autorización EIP-7702'
	},
	backToSimple: 'Volver a la vista simple',
	safeLater: {
		revoke:
			'Firmar no cambia nada por sí solo; cuando el Safe ejecute la transacción, se revoca la aprobación.',
		grant:
			'Firmar no cambia nada por sí solo; la aprobación entra en vigor cuando el Safe ejecute la transacción.',
		control:
			'Firmar no cambia nada por sí solo; el control se entrega cuando el Safe ejecute la transacción.',
		moves:
			'Firmar no cambia nada por sí solo; los activos se mueven cuando el Safe ejecute la transacción.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Esta firma ya venció${d ? ` (fecha límite: ${d})` : ''}: con la cadena como está ahora, ya no se puede usar.`,
		nonceUsed:
			'El nonce de esta firma ya se usó: con la cadena como está ahora, ya no se puede usar.',
		// El motivo del núcleo es técnico: se dice en "Para tener en cuenta", en palabras sencillas.
		notYet: (why) =>
			why ? `Esta firma todavía no surte efecto: ${why}.` : 'Esta firma todavía no surte efecto.',
		ignored: () => 'La red ignoraría esta delegación: no surte efecto (el motivo está más abajo).',
		reasons: {
			NoApprovalToPermit2: 'el firmante no ha aprobado Permit2 para este token',
			NoApprovalToConduit: 'lo que entrega la orden no está aprobado para Seaport (o su conduit)',
			NotOwner: 'el firmante no es propietario de estos artículos',
			EarlierNonce: 'una firma con un nonce anterior todavía no se ha usado'
		},
		was: ' Lo que dice: ',
		ifEffective: ' Si surtiera efecto: ',
		caption: {
			Expired: 'vencida: ya no se puede usar',
			NonceUsed: 'nonce usado: ya no se puede usar',
			NotYetEffective: 'todavía no surte efecto',
			Ignored: 'la red la ignora'
		}
	},
	skipped: (w) =>
		({
			simulated: 'Esta vez no se ejecutó ninguna simulación (el motivo está en la vista Pro).',
			read: 'Esta vez no se leyó nada de la cadena (el motivo está en la vista Pro).',
			checked: 'Esta vez no se comprobó el contrato (el motivo está en la vista Pro).',
			rendered:
				'Esta vez no se usó ningún descriptor de billetera (el motivo está en la vista Pro).'
		})[w],
	moreItems: (n) =>
		n === 1 ? '1 elemento más en esta solicitud' : `${p.number(n)} elementos más en esta solicitud`,
	fewer: 'Mostrar menos',
	watch: 'Para tener en cuenta',
	moreArgs: (n) => (n === 1 ? '1 argumento más' : `${p.number(n)} argumentos más`),
	watchMore: (n) => `${p.number(n)} más`,
	means: 'Qué significa esto',
	unsure: (n) =>
		n === 1
			? '1 cosa que Elume no pudo determinar'
			: `${p.number(n)} cosas que Elume no pudo determinar`,
	checking: 'Todavía se está comprobando; esto puede cambiar.',
	howKnown: '¿Cómo lo sabe Elume?',
	failsCaption: 'No va a ocurrir',
	unglossedUnknown: (n) =>
		n === 1
			? 'Uno de ellos todavía no tiene explicación en palabras sencillas: consúltalo en la vista Pro'
			: `${p.number(n)} de ellos todavía no tienen explicación en palabras sencillas: consúltalos en la vista Pro`,
	signingMovesNothing: 'firmar esto no mueve ningún activo por sí solo',
	noBrief:
		'Esta copia guardada no tiene lectura en palabras sencillas: el motor no generó ninguna cuando se hizo.',
	unglossed: (n) =>
		n === 1
			? '1 hallazgo más que Elume todavía no explica en palabras sencillas'
			: `${p.number(n)} hallazgos más que Elume todavía no explica en palabras sencillas`,
	raw: {
		raw: 'Solicitud original',
		reading: 'Lectura de Elume',
		label: 'Mostrar',
		formatted: 'Tal como se pegó, ordenada para leerla',
		expand: 'Expandir',
		collapse: 'Contraer',
		copy: 'Copiar solicitud',
		typed: 'Mensaje estructurado, expandido',
		typedNote:
			'El mismo mensaje, solo con otra sangría para leerlo: el texto del mensaje estructurado en params, leído y vuelto a imprimir.',
		copyTyped: 'Copiar mensaje estructurado'
	},
	legend: {
		solid: 'línea continua: ocurre cuando la transacción se incluye en un bloque',
		dashed: 'línea punteada: puede ocurrir después'
	},
	flow: {
		label: 'Quién recibe qué',
		you: 'Tú',
		yourAccount: 'Tu cuenta',
		yourAsset: (s) => `Tus ${s}`,
		ownedAsset: (o, s) => `${s} de la cuenta ${o}`,
		someone: 'Alguien',
		anyone: 'Quien ejecute la orden',
		newContract: 'Contrato nuevo',
		canUse: 'puede gastar',
		unlimited: 'sin límite de monto',
		upTo: (a) => `hasta ${a}`,
		forever: 'sin fecha límite',
		until: (d) => `hasta ${d}`,
		once: 'una vez',
		control: 'control',
		signIn: 'inicio de sesión',
		signature: 'firma',
		call: 'llamada',
		deploy: 'despliegue',
		revoke: 'aprobación revocada',
		about: 'aprox.',
		atLeast: 'al menos',
		nothingMoves: 'Al firmar, no sale nada de tu billetera.',
		nothingMovesAccount: 'Al ejecutarse, no sale nada de esa cuenta.',
		hookBefore: 'antes del intercambio',
		hookAfter: 'después del intercambio',
		runsCode: 'ejecuta ese código como si fuera la propia cuenta',
		items: (n, k) =>
			`${p.count(n, { one: 'artículo', other: 'artículos' })}${k ? ` (${p.count(k, { one: 'colección', other: 'colecciones' })})` : ''}`,
		knownCaption: {
			listed: 'código igual al registrado',
			differs: 'código distinto del registrado',
			source: 'nombre tomado de su código fuente',
			unnamed: 'Elume no conoce esta dirección'
		}
	},
	network: {
		ask: 'Esta solicitud no indica ninguna red: elige una para simularla',
		anyChain:
			'Esta autorización tiene el ID de cadena 0: es válida en cualquier red donde el nonce de la cuenta coincida. Elige la red en la que quieres simularla',
		more: 'Más',
		fewer: 'Menos',
		other: 'Otra',
		chainId: 'ID de cadena',
		rpc: 'URL del RPC (opcional)',
		run: 'Simular',
		last: (name) => `Última que usaste: ${name}`,
		useLast: (name) => `Simular en ${name}`,
		change: 'Cambiar',
		chosen: (name) => `Red que elegiste: ${name}`,
		linked: (name) => `Red indicada en el enlace que abriste: ${name}`,
		recorded: (name) => `Red de la copia guardada: ${name}`,
		badChain: 'El ID de cadena debe ser un número',
		search: 'Busca una red por nombre o por ID de cadena',
		noMatch: 'No hay ninguna red con ese nombre; escribe su ID de cadena abajo',
		notListed:
			'¿No aparece? Escribe el ID de cadena de la red (lo ves en la configuración de redes de tu billetera).',
		loading:
			'Cargando la lista completa de redes; mientras tanto puedes buscar entre las redes que Elume ya conoce.',
		unreachable:
			'No se pudo cargar la lista completa de redes, así que solo se busca entre las redes que Elume ya conoce. Para cualquier otra, escribe su ID de cadena abajo.',
		closest: 'No hay ninguna red con ese nombre exacto; las más parecidas:',
		testnet: 'red de prueba',
		notRuled: (name) =>
			`Elume no tiene reglas propias para ${name}: la simulación usa las reglas actuales de Ethereum y lo indica.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Esta solicitud está cortada o dañada',
				body:
					'Empieza como una solicitud copiada de una billetera, pero no se puede leer hasta el final. Vuelve a copiarla completa.',
				// El inglés muestra las palabras del núcleo en el idioma de la interfaz; la vista Pro las sigue mostrando.
				whole: false
			},
			'Not a request': {
				title: 'Esto no es una solicitud',
				body: 'Elume lee una transacción o una solicitud de firma copiada de una billetera (un fragmento de JSON).',
				whole: false
			},
			'Not a signature request': {
				title: 'Este método no pide ninguna firma',
				body: 'No te pide firmar ni enviar nada. Elume lee transacciones, firmas de mensajes estructurados, mensajes y operaciones de usuario.'
			},
			'Malformed parameters': {
				title: 'Los parámetros no se pueden usar',
				body: 'Elume reconoce el método, pero sus parámetros están incompletos o no tienen la forma correcta.'
			},
			'Not a request Elume reads': {
				title: 'Elume no reconoce este objeto',
				body: 'No tiene "method" y no parece una transacción, un lote de llamadas (wallet_sendCalls), un mensaje estructurado EIP-712, una operación de usuario ni una transacción exportada de Safe.',
				whole: false
			},
			'This batch of calls cannot be read': {
				title: 'Este lote de llamadas no se puede leer',
				body: 'Parece un lote de llamadas de una billetera (wallet_sendCalls), pero una parte está mal.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Este objeto se puede leer de más de una forma',
				body: 'No dice qué tipo de solicitud es y encaja en varios formatos, así que Elume no adivina. Pega la solicitud completa, con su "method".'
			},
			'Calldata only': {
				title: 'Solo son los datos de la llamada',
				body: 'Falta el contrato al que se envía. Agrega esa dirección y Elume leerá los datos como una transacción; agrega también el firmante para simularla.',
				whole: false
			},
			'A raw transaction': {
				title: 'Esta es una transacción firmada sin formato',
				body: 'Todavía no se pueden leer transacciones firmadas sin formato. Mejor pega los datos de la transacción copiados de la billetera (JSON).'
			}
		},
		original: 'Los detalles, en palabras de Elume',
		to: 'Enviada a (dirección del contrato)',
		from: 'Firmante (opcional, para simular)',
		wrap: 'Leer como transacción',
		badAddress: 'Una dirección debe ser 0x seguido de 40 caracteres hexadecimales',
		example: 'Ver un ejemplo',
		selector: (s) => `Empieza con el número de función ${s}.`,
		arg: (n) => `argumento ${p.number(n)}`,
		decoded: (sig, from) =>
			`Según ${from}, se lee como ${sig} (sin el contrato al que se envía, no se sabe qué hace en realidad):`,
		standing: {
			Reproduced: 'el código fuente del contrato, reproducido aquí',
			Channel: 'la interfaz publicada del contrato',
			Database:
				'una base de datos de firmas de función (el mismo número puede corresponder a otra función)',
			ListedCode: 'el código de un protocolo que Elume tiene registrado'
		},
		notRequest: {
			address: {
				title: 'Esto es una dirección, no una solicitud',
				body: 'Una dirección sola no contiene nada que firmar, así que aquí no hay nada que leer.'
			},
			key: {
				title: 'Esto parece una clave privada',
				body: 'Son 64 dígitos hexadecimales sin 0x, la forma en que se muestra una clave privada. Si es una clave privada, no la pegues en ningún lado, tampoco aquí: quien la tiene controla la cuenta. Elume nunca pide una, y no envió esto a ningún lado.',
				lookup: 'Es un hash de transacción: buscarlo'
			},
			oddHex: {
				title: 'Este hexadecimal está cortado',
				body: 'Tiene un número impar de dígitos hexadecimales, y cada byte ocupa dos: falta una parte. Vuelve a copiarlo completo.'
			},
			text: {
				title: 'Esto es texto, no una solicitud copiada de una billetera',
				body: 'Si un sitio te pide firmar este texto como mensaje, Elume puede leerlo como ese mensaje.',
				signer: 'La cuenta a la que se le pide firmar (tu dirección)',
				signerNamed: 'El texto nombra esta dirección; cámbiala si se le pide firmar a otra cuenta.',
				inspect: 'Analizarlo como mensaje para firmar',
				developers:
					'Para desarrolladores: no es JSON, ni hexadecimal, ni un hash de transacción, ni un enlace de explorador.'
			},
			reads:
				'Elume lee una solicitud copiada de una billetera, un hash de transacción (0x y 64 dígitos hexadecimales) o un enlace a una transacción en un explorador de bloques.'
		}
	},
	glossary: { close: 'Cerrar', terms: 'Términos que aparecen aquí:' },
	copyJson: 'Copiar el JSON del reporte',
	block: (n) => `Estado después del bloque ${n}`,
	blockBefore: (b, i, parent) =>
		i === 0
			? `Estado justo antes de la primera transacción del bloque ${b}${parent ? `; bloque anterior: ${parent}` : ''}`
			: `Estado justo antes de la transacción ${p.number(i + 1)} (índice ${p.number(i)}) del bloque ${b}${parent ? `; bloque anterior: ${parent}` : ''}`,
	jsonCopied: 'Copiado',
	jsonWhat: 'el JSON del reporte'
};

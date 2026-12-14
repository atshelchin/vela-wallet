/**
 * Glosario del modo simple (español de México): el término aparece con subrayado punteado en el
 * modo simple, y al tocarlo se abren ahí mismo dos líneas sobre él. `forms` son las formas en que
 * aparece en el texto (las más largas primero, palabra completa, sin distinguir mayúsculas);
 * `say` dice qué es y qué permite que pase, nunca un juicio ni un consejo.
 *
 * Los términos son los del glosario de la localidad (docs/locales/style/es-MX.md §3): aprobación,
 * límite de gasto, sin límite, firma, contrato, simulación, orden, cuenta inteligente, comisión
 * de red…
 */
import type { Glossary } from './types.ts';

export const glossaryEsMx: Glossary = {
	allowance: {
		forms: ['límites de gasto', 'límite de gasto', 'aprobaciones', 'aprobación'],
		say: 'Permite que otra dirección mueva un token tuyo sin volver a pedirte permiso. Sigue vigente hasta que se agote, venza o la revoques.'
	},
	unlimited: {
		forms: ['cualquier monto', 'sin límite'],
		say: 'La aprobación no tiene tope de monto: la dirección autorizada puede mover todo lo que tengas de ese token, ahora o más adelante.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Un contrato de Uniswap para administrar aprobaciones en un solo lugar. Las apps te piden aprobarlo una vez; luego, con tu firma, otras direcciones pueden mover tus tokens a través de él.'
	},
	signature: {
		forms: ['firmas', 'firma', 'firmar'],
		say: 'Firmar es confirmar un contenido con tu clave privada. Una firma no tiene que ir a la cadena por sí misma, pero quien la tenga puede usarla para hacer lo que dice.'
	},
	contract: {
		forms: ['contratos', 'contrato'],
		say: 'Un programa en la cadena. Lo que hace lo decide su código; su nombre es solo como se llama a sí mismo.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'Un contrato que guarda la dirección de otro código y ejecuta ese código en cada llamada. Quien lo administra puede cambiar esa dirección, así que más adelante puede comportarse distinto.'
	},
	hook: {
		forms: ['hooks', 'hook'],
		say: 'Una llamada adicional unida a una orden de CoW, que se ejecuta automáticamente antes o después del intercambio. Lo que hace depende del contrato al que llama.'
	},
	simulation: {
		forms: ['simulación', 'simulada', 'simulado'],
		say: 'La solicitud se ejecuta primero sobre una copia del estado actual de la cadena para ver qué pasa. Cuando se envíe, la cadena puede haber cambiado.'
	},
	order: {
		forms: ['órdenes', 'orden'],
		say: 'Una oferta firmada para intercambiar: lo que das y lo mínimo que recibes a cambio. Otra persona puede ejecutarla hasta su fecha límite.'
	},
	settlement: {
		forms: ['contrato de liquidación', 'liquidación'],
		say: 'El contrato que ejecuta una orden: toma lo que das y paga lo que recibes a cambio.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'El contrato a través del cual UniswapX ejecuta las órdenes. Calcula las transferencias a partir de la orden y valida tu firma.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Una billetera multifirma: los activos están en un contrato, y cierto número de sus propietarios tiene que estar de acuerdo antes de moverlos.'
	},
	smartAccount: {
		forms: ['cuentas inteligentes', 'cuenta inteligente'],
		say: 'Una cuenta controlada por el código de un contrato. Cómo lleva a cabo una operación depende del código de la propia cuenta.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'El contrato de entrada compartido de las cuentas inteligentes. Los bundlers le entregan operaciones de usuario; valida cada una y luego la ejecuta.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Ejecuta el código de otro contrato como quien llama, con sus permisos y activos. Un Safe agrupa así llamadas vía MultiSend; si apunta a otro código, le da el control total del Safe.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Una actualización de Ethereum que permite que una cuenta normal ejecute el código de un contrato. Una vez que la cuenta delega en ese código, este puede controlar lo que tiene la cuenta.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Un número de un solo uso en cada firma o transacción. Un número ya usado no se puede volver a usar, así que la misma firma no se puede repetir.'
	},
	deadline: {
		forms: ['fecha límite', 'vencimiento'],
		say: 'El último momento en que se puede usar una firma o una orden. Después de esa fecha, la cadena la rechaza.'
	},
	minimum: {
		forms: ['lo mínimo que aceptas', 'mínimo'],
		say: 'El monto más pequeño que aceptas de un intercambio. Si el precio se mueve, el intercambio se ejecuta de todos modos mientras recibas al menos esto.'
	},
	quote: {
		forms: ['cotización', 'cotizado', 'cotizada'],
		say: 'La estimación de la app de lo que devuelve el intercambio, escrita en la solicitud. No es una promesa.'
	},
	gas: {
		forms: ['comisiones de red', 'comisiones', 'gas'],
		say: 'Lo que cobra la red por ejecutar una transacción, pagado en ETH (o en la moneda propia de la red).'
	},
	source: {
		forms: ['código fuente'],
		say: 'El código de un contrato tal como lo escriben las personas. Solo si está publicado y coincide con el código en la cadena puedes leer qué hace el contrato.'
	},
	descriptor: {
		forms: ['descriptor'],
		say: 'Un archivo (ERC-7730) que describe cómo una billetera debe mostrar una llamada a un contrato. Es la versión de su autor, no algo que salga del código.'
	},
	explorer: {
		forms: ['explorador de bloques', 'explorador'],
		say: 'Un sitio web que muestra direcciones, transacciones y contratos en la cadena (Etherscan, Blockscout). Lo que dice es su propia versión.'
	},
	block: {
		forms: ['bloque'],
		say: 'Un grupo de transacciones en la cadena, uno cada pocos segundos. Una simulación lee el estado en un bloque.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'El contrato a través del cual la app de Uniswap hace los intercambios. Solo toma de ti lo que pide el intercambio que envías.'
	},
	implementation: {
		forms: ['contrato de implementación', 'implementación'],
		say: 'El código que ejecuta una cuenta proxy (un Safe, un contrato actualizable). Quien lo define decide qué hace la cuenta, con todo lo que tiene.'
	},
	delegate: {
		forms: ['del delegado', 'al delegado', 'el delegado', 'un delegado', 'su delegado', 'Delegado'],
		say: 'Una dirección con permiso para actuar por una cuenta dentro de un protocolo (pedir prestado, redimir, mover posiciones), hasta donde el código de ese protocolo lo permita.'
	},
	attested: {
		forms: ['sin atestación', 'con atestación'],
		say: 'Con atestación: un auditor en quien confías firmó una declaración que respalda el descriptor (ERC-8176). Sin atestación: cualquiera pudo publicarlo; léelo como lo que afirma su autor.'
	},
	selector: {
		forms: ['selector de función', 'selector'],
		say: 'Los primeros 4 bytes de una llamada, que indican la función. Funciones distintas pueden compartir el mismo, así que un nombre leído solo de él es una suposición.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Un servicio público que guarda el código fuente publicado de los contratos, cotejado con el código en la cadena.'
	},
	abi: {
		forms: ['ABI'],
		say: 'La lista de funciones de un contrato y sus argumentos, que sirve para leer una llamada. Viene con el código fuente publicado.'
	}
};

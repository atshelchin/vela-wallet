/**
 * Los títulos de los hallazgos del núcleo en palabras sencillas (español de México): una oración
 * sobre qué es y una línea sobre qué significa (aparece al tocar). Solo qué es y qué permite que
 * pase; nunca un juicio sobre la solicitud, nunca un consejo. "No determinado" nunca se vuelve
 * "ninguno". Los títulos dinámicos van por su patrón de CORE_TITLES (`{}`), con los valores en
 * `v.args`; un valor entra después de un sustantivo o de una preposición que no se contrae ("la
 * función {x}", "el código en {x}", "según {x}"), nunca con un artículo que dependa de él.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'El código que realmente ejecuta este proxy no tiene código fuente publicado que se pueda comprobar.',
	'Partial match':
		'El código que realmente ejecuta este proxy coincide con su código fuente publicado, aunque no al pie de la letra.',
	Verified:
		'El código que realmente ejecuta este proxy tiene código fuente publicado que se puede comprobar.',
	'Code on chain not read':
		'Esta vez no se leyó en la cadena el código que realmente ejecuta este proxy.',
	'The sources do not reproduce the code':
		'El código que realmente ejecuta este proxy no coincide con lo que se obtiene al compilar su código fuente publicado.',
	'Not verified locally':
		'El código que realmente ejecuta este proxy no se volvió a comprobar en tu navegador.',
	'Not compiled locally':
		'El código fuente del código que realmente ejecuta este proxy no se volvió a compilar en tu navegador para comprobarlo.',
	'Sources could not be looked up':
		'Esta vez no se pudo consultar el código fuente del código que realmente ejecuta este proxy.'
};

/** El contrato del que se habla, cuando el código lo nombra; si no, "este contrato". */
const it = (s: string | undefined) => s ?? 'Este contrato';
/** El mismo, a media oración: su artículo inicial (de Elume, no del valor) en minúscula. */
const mid = (s: string | undefined) =>
	s ? s.replace(/^(El|La|Los|Las) /, (m) => m.toLowerCase()) : 'este contrato';

const TX_TYPE = 'El tipo define cómo se llenan las comisiones y otros campos parecidos.';
const OUTFLOW =
	'Así se ve un pago o un regalo, y también que alguien se lleve los activos; la diferencia está en a dónde van.';

export const plainEsMx: Catalogue = {
	'What the signed authorization does': {
		say: 'Al firmar esto, el código del delegado puede ejecutarse como tu cuenta en cualquier transacción que incluya esta autorización.',
		observer:
			'Con esta firma, el código del delegado puede ejecutarse como la cuenta del remitente en cualquier transacción que incluya esta autorización.',
		means:
			'Cualquiera que tenga la tupla firmada puede incluirla en una transacción EIP-7702 enviada desde cualquier cuenta; a partir de ahí la cuenta ejecuta el código del delegado, y ese código controla todo lo que tiene la cuenta hasta que otra autorización lo reemplace.'
	},
	"The authorization's nonce is already used": {
		say: 'El nonce de esta autorización ya se usó: no va a surtir efecto.',
		means:
			'El nonce de la cuenta ya pasó del que se firmó; el protocolo omite una autorización cuyo nonce no coincide.'
	},
	'The authorization is for a later nonce': {
		say: 'Esta autorización está firmada para un nonce posterior al de la cuenta.',
		means: 'Solo puede surtir efecto cuando la cuenta haya usado los nonces anteriores.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'No se determinó si el nonce de esta autorización es el actual.',
		means:
			'Sin la cuenta (una tupla sin firmar no nombra ninguna), no se pudo leer su nonce, así que no se sabe si el protocolo la aplicaría.'
	},
	"The signature is another account's": {
		say: 'La firma corresponde a una cuenta distinta de la que se pidió que firmara.',
		means: 'La tupla está firmada con otra clave: delegaría esa otra cuenta, no la que se nombra.'
	},
	"The order's zone has no code": {
		say: 'La orden nombra una zona que no tenía código en el bloque que se leyó.',
		means:
			'Una orden restringida solo la ejecuta el oferente o alguien con la aprobación de la zona; en esa dirección no hay código de contrato que pueda darla.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'Un verificador que valida firmas con ERC-1271 le pregunta al código que ejecuta la cuenta del remitente (EIP-7702), y ese código decide qué acepta.',
		say: 'Tu cuenta ejecuta código delegado, así que esta firma la puede validar ese código.',
		observer:
			'La cuenta del remitente ejecuta código delegado, así que esta firma la puede validar ese código.',
		means:
			'Un verificador que valida firmas con ERC-1271 le pregunta al código que ejecuta tu cuenta (EIP-7702), y ese código decide qué acepta.'
	},
	// Blind test 4 (core): a batch item's own expiry, another chain, a DELEGATECALL in a batch, sign-in.
	'An allowance has already expired': {
		say: 'Una de las aprobaciones de esta firma ya venció.',
		means:
			'En un lote, la aprobación de cada token tiene su propio vencimiento; la de este token ya venció, así que solo esa aprobación ya no se puede usar. Las demás conservan su propio vencimiento.'
	},
	'The typed data is for another chain': {
		say: 'El mensaje estructurado nombra una red distinta de la que se indica junto a él.',
		means:
			'Una firma se valida en la red que nombra su dominio, sin importar en qué red esté la billetera.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Una de las llamadas del lote es un DELEGATECALL.',
		means:
			'El código de destino se ejecuta como el propio Safe, con control sobre su almacenamiento y sus activos; el paso ① nombra la dirección.'
	},
	'Data may be a hash': {
		say: 'El mensaje mide 32 bytes: puede ser el hash de cualquier cosa.',
		means:
			'Firmar un hash es firmar lo que representa (una transacción, una transacción de Safe, un mensaje), y los 32 bytes no muestran qué es.'
	},
	'A key appears twice in the typed data': {
		say: 'Una clave aparece dos veces en el mensaje estructurado.',
		means:
			'Distintos programas pueden leer valores distintos para ella: lo que muestra la billetera y lo que valida el contrato pueden no coincidir.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'El mensaje tiene caracteres ocultos o que cambian la dirección del texto.',
		means:
			'El texto en pantalla puede no ser lo que se firma; Elume muestra esos caracteres como secuencias de escape.'
	},
	'One owner can act alone': {
		say: 'Después de esto, basta la firma de un solo propietario para actuar en nombre de este Safe.',
		means:
			'El umbral es 1: cualquier propietario, por sí solo, puede usar todo lo que tiene el Safe.'
	},
	'What the inner message is': {
		say: 'Aquí no se puede determinar qué es el mensaje interno.',
		means:
			'Los datos que envuelve el mensaje de Safe no tienen un formato legible: Elume da su longitud y sus bytes.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'El URI del mensaje de inicio de sesión está en un host distinto del dominio que nombra.',
		means:
			'La sesión que se abre con la firma pertenece al host del URI, no al dominio que nombra el mensaje.'
	},
	'Sign-in resources on other hosts': {
		say: 'El mensaje de inicio de sesión también da acceso a recursos en otros hosts.',
		means:
			'Además de su propio dominio, el mensaje enumera recursos en otros sitios; el paso ① los nombra.'
	},
	'The sign-in has no expiration time': {
		say: 'El mensaje de inicio de sesión no indica fecha de vencimiento.',
		means: 'El mensaje no indica cuándo termina la sesión que abre.'
	},
	'The sign-in expires far in the future': {
		say: 'El inicio de sesión puede seguir vigente un año o más.',
		means: 'Su fecha de vencimiento es un año o más después de su emisión.'
	},
	"The sign-in domain is the message's claim": {
		say: 'El sitio que nombra el mensaje de inicio de sesión es solo una afirmación del propio mensaje.',
		means:
			'Una billetera lo compara con el sitio que de verdad hace la solicitud; Elume no puede ver ese sitio, así que el dominio es una afirmación del mensaje.'
	},
	'Called function: no database name fits': {
		say: 'Ningún nombre de la base de datos de firmas de funciones encaja con esta llamada.',
		means:
			'La base de datos tiene nombres para este selector, pero los argumentos de ninguno encajan con los datos de la llamada: la función no está identificada.'
	},
	'On a block list': {
		say: 'La contraparte está en una lista de bloqueo.',
		means:
			'Quien publica la lista señala esta dirección como una que hay que rechazar; es un dato sobre la lista, no un juicio de Elume. El paso ① nombra la lista.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Los eventos del token y el cambio en su saldo difieren por redondeo.',
		means:
			'El monto que reportan los eventos del token y el monto en que cambió su saldo difieren en una unidad, hacia arriba o hacia abajo, como pasa con un token que lleva cuentas por participaciones (shares) y redondea.'
	},
	"A token's events and its balances disagree": {
		say: 'Los eventos del token y el cambio en su saldo no coinciden.',
		means:
			'El monto que reportan los propios eventos del token no es el monto en que realmente cambiaron sus saldos en esta ejecución (un token que lleva cuentas por participaciones puede diferir en una unidad al redondear).'
	},
	'The request fails in simulation': {
		say: 'En esta simulación la solicitud falla: el contrato la detiene y no pasa nada de lo que haría.',
		means:
			'La simulación la ejecutó sobre el estado que leyó; con ese estado, la llamada revierte. El paso ② dice por qué, tal como lo dio el contrato.'
	},
	'The calldata is not encoded canonically': {
		say: 'Los datos de la llamada traen bytes de más o en posiciones raras, aparte de lo que lee la función.',
		means:
			'Una billetera que los decodifique puede mostrar algo distinto de lo que ejecuta el contrato; la función ignora los bytes de más (relleno, datos al final), pero de todos modos se firman.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Uno de los comandos del router trae bytes de más o en posiciones raras.',
		means: 'Lo que muestra una billetera para ese comando puede no ser lo que ejecuta el router.'
	},
	'The calldata does not fit the function': {
		say: 'Los datos de la llamada no tienen la forma que espera la función.',
		means:
			'Elume no pudo leer sus argumentos como los leería la función; no está determinado qué hace.'
	},
	'No candidate signature fits the calldata': {
		say: 'Ninguna de las firmas de función conocidas encaja con estos bytes.',
		means: 'Elume no pudo saber qué función se llama ni con qué argumentos.'
	},
	'More than one signature fits these bytes': {
		say: 'Más de una función conocida encaja con estos bytes.',
		means: 'Solo con los bytes no se puede saber qué función es.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'La visualización se basa en bytes que no se decodifican de forma estricta.',
		means: 'Lo que muestra puede no ser exactamente lo que lee el contrato.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'La visualización muestra un valor que no está en los bytes firmados.',
		means:
			'Los valores que Elume decodificó aquí se leen de los bytes de la solicitud; la descripción es lo que afirma quien la escribió.'
	},
	// Allowances and signatures
	'Grants an allowance': {
		observerMeans:
			'Con una aprobación, la contraparte puede mover tokens dentro de ese límite sin volver a pedírselo al remitente.',
		say: 'Esto permite que la contraparte gaste tus tokens hasta que revoques la aprobación.',
		observer:
			'Esto permite que la contraparte gaste los tokens del remitente hasta que el remitente revoque la aprobación.',
		means:
			'Con una aprobación, la contraparte puede mover tokens dentro de ese límite sin volver a pedirte permiso.'
	},
	'Grants a token allowance': {
		observerMeans:
			'Hasta que el monto aprobado se agote o el remitente revoque la aprobación, la contraparte puede mover esos tokens en cualquier momento.',
		say: 'Esto permite que la contraparte gaste un monto fijo de tus tokens.',
		observer: 'Esto permite que la contraparte gaste un monto fijo de los tokens del remitente.',
		means:
			'Hasta que el monto aprobado se agote o revoques la aprobación, la contraparte puede mover esos tokens en cualquier momento.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Una aprobación sin límite de monto también cubre lo que el remitente reciba de este token más adelante, hasta que la revoque.',
		say: 'Esto permite que la contraparte gaste cualquier monto que tengas de este token.',
		observer:
			'Esto permite que la contraparte gaste cualquier monto que tenga el remitente de este token.',
		means:
			'Una aprobación sin límite de monto también cubre lo que recibas de este token más adelante, hasta que la revoques.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Esta firma permite que la contraparte gaste cualquier monto que tengas de este token, sin que tengas que enviar ninguna transacción.',
		observer:
			'Esta firma permite que la contraparte gaste cualquier monto que tenga el remitente de este token, sin que el remitente envíe ninguna transacción.',
		means:
			'Cualquiera puede enviar un permit así a la cadena; una vez enviado, funciona como una aprobación sin límite de monto.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'Dentro del monto y el plazo que fija, la contraparte puede mover los tokens del remitente a través de Permit2 sin volver a pedir permiso.',
		say: 'Esto permite que la contraparte mueva tus tokens a través de Permit2.',
		observer: 'Esto permite que la contraparte mueva los tokens del remitente a través de Permit2.',
		means:
			'Dentro del monto y el plazo que fija, la contraparte puede mover tus tokens a través de Permit2 sin volver a pedirte permiso.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'La contraparte puede mover a través de Permit2 todo lo que el remitente tenga de ese token, hasta que la aprobación venza o se revoque.',
		say: 'Esto permite que la contraparte mueva a través de Permit2 cualquier monto que tengas de este token.',
		means:
			'La contraparte puede mover a través de Permit2 todo lo que tengas de ese token, hasta que la aprobación venza o se revoque.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'No hay tope de monto: la contraparte puede mover todo lo que haya de este token en la billetera del remitente hasta que la aprobación venza.',
		say: 'La contraparte puede mover, a través de Permit2, todo lo que tengas de este token.',
		observer:
			'La contraparte puede mover, a través de Permit2, todo lo que el remitente tenga de este token.',
		means:
			'No hay tope de monto: la contraparte puede mover todo lo que haya de este token en tu billetera hasta que la aprobación venza.'
	},
	'Unlimited allowance': {
		observerMeans: 'Sigue vigente hasta que el remitente la revoque.',
		say: 'La contraparte puede mover todo lo que tengas de este token, ahora y más adelante.',
		observer:
			'La contraparte puede mover todo lo que el remitente tenga de este token, ahora y más adelante.',
		means: 'Sigue vigente hasta que la revoques.'
	},
	'The allowance never expires': {
		observerMeans: 'Dura hasta que se agote o hasta que el remitente la revoque.',
		say: 'En la práctica, esta aprobación no tiene fecha de vencimiento.',
		means: 'Dura hasta que la revoques o se agote.'
	},
	'No practical deadline': {
		say: 'En la práctica, esta firma no tiene fecha límite.',
		means: 'Mientras no se use, quien la tenga puede enviarla en cualquier momento.'
	},
	'Already expired': {
		say: 'Esta firma ya pasó su fecha límite.',
		means:
			'Su fecha límite es anterior al último bloque, así que la cadena la rechaza: ya no se puede usar.'
	},
	'The nonce is already used': {
		say: 'El nonce de esta firma ya se usó.',
		means: 'Cada nonce sirve una sola vez; este ya se gastó, así que la firma ya no surte efecto.'
	},
	'Permit2 cannot move this token yet': {
		say: 'No has aprobado Permit2 para este token, así que por ahora la firma no puede moverlo.',
		observer:
			'El remitente no ha aprobado Permit2 para este token, así que por ahora la firma no puede moverlo.',
		means: 'Solo con una aprobación aparte para Permit2 se podría usar esta firma.'
	},
	'The recipient is not signed': {
		say: 'El destinatario de los tokens no forma parte de lo que firmas.',
		observer: 'El destinatario de los tokens no forma parte de lo que firmó el remitente.',
		means: 'Quien use la firma elige a dónde van.'
	},
	'The spender has no code': {
		say: 'La dirección autorizada no tiene código de contrato.',
		means:
			'Puede ser una cuenta controlada por una clave, o un contrato que no está desplegado en esta red.'
	},
	'Who the spender is': {
		say: 'Elume no consultó quién es la dirección autorizada.',
		means: 'No se comprobó si es un contrato conocido o la cuenta de alguien.'
	},
	'What it lets someone do': {
		say: 'En cuanto entregues esta firma, quien la tenga puede usarla para hacer lo que dice.',
		observer:
			'En cuanto el remitente entregue esta firma, quien la tenga puede usarla para hacer lo que dice.',
		means: 'Si se usa y cuándo, lo decide quien la tenga.'
	},
	'Grants a delegate': {
		say: 'Esto permite que otra dirección actúe en tu nombre dentro de un contrato.',
		observer:
			'Esto permite que otra dirección actúe en nombre del remitente dentro de un contrato.',
		means:
			'Lo que un delegado puede hacer ahí (pedir prestado, retirar, mover posiciones) depende del código de ese contrato.'
	},
	'Transfers ownership': {
		say: 'Esto le entrega a otra dirección la propiedad de un contrato.',
		means:
			'Lo que puede hacer el nuevo propietario (actualizar el contrato, cambiar su configuración, mover lo que tiene el contrato) depende del código del contrato.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Esto hace que tu cuenta ejecute el código de otro contrato (EIP-7702).',
		observer:
			'Esto hace que la cuenta del remitente ejecute el código de otro contrato (EIP-7702).',
		means: 'Una vez configurado, ese código puede controlar todo lo que tiene la cuenta.'
	},
	'Delegation assumed': {
		observerMeans:
			'La solicitud no trae una delegación firmada, así que Elume supone una para esta red y el siguiente nonce del remitente; con otra, el resultado cambia.',
		say: 'Esta comprobación supone que firmas la delegación.',
		observer: 'Esta comprobación supone que el remitente firma la delegación.',
		means:
			'La solicitud no trae una delegación firmada, así que Elume supone una para esta red y tu siguiente nonce; con otra, el resultado cambia.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Después de la delegación, el ETH que se envíe a tu cuenta no se queda ahí: se va a otra dirección.',
		observer:
			'Después de la delegación, el ETH que se envíe a la cuenta del remitente no se queda ahí: se va a otra dirección.',
		means:
			'Eso es lo que mostró la simulación: el nuevo código de la cuenta reenvía el ETH que recibe.'
	},
	'Checked through the delegate': {
		say: 'Lo que se comprueba aquí es el código en el que tu cuenta delega.',
		observer: 'Lo que se comprueba aquí es el código en el que delega la cuenta del remitente.',
		means:
			'La cuenta puede cambiar su delegación más adelante; esto la describe tal como está ahora.'
	},
	'Domain has no chain ID': {
		say: 'La solicitud firmada no nombra ninguna red.',
		means:
			'Su dominio no tiene ID de cadena. Si la firma también se acepta en otra red depende de si el contrato que la valida agrega la red por su cuenta; Elume no lo determinó.'
	},
	'Not bound to a chain': {
		say: 'Esta firma también podría usarse en otras redes.',
		means: 'Es válida en cualquier otra red donde el mismo contrato la acepte.'
	},
	'Whether the token honours this': {
		say: 'Elume no comprobó que este token maneje estas firmas como dice el estándar.',
		means: 'Lo que el token hace en realidad depende de su propio código.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Es un mensaje para iniciar sesión en un sitio con tu billetera.',
		observer: 'Es un mensaje para iniciar sesión en un sitio con la billetera del remitente.',
		means: 'Elume no comprobó que el sitio que nombra sea el que te pide la firma.',
		observerMeans:
			'Elume no comprobó que el sitio que nombra sea el que le pidió la firma al remitente.'
	},

	// Orders
	'Part of the proceeds goes to another address': {
		say: 'Parte de lo que paga la orden va a otra dirección.',
		means: 'Además de lo que te pagan a ti, la orden incluye un pago a alguien más.',
		observerMeans: 'Además de lo que le pagan al remitente, la orden incluye un pago a alguien más.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Esta orden entrega activos a cambio de casi nada.',
		means:
			'Lo que la orden te paga en total es muy poco; quien la ejecute se queda con lo que das.',
		observerMeans:
			'Lo que la orden le paga al remitente en total es muy poco; quien la ejecute se queda con lo que da el remitente.'
	},
	'What comes back to the offerer': {
		say: 'Esta orden indica lo que recibes a cambio de lo que das; aquí no se conocen los precios.',
		observer: 'Esta orden indica lo que recibe el remitente a cambio de lo que da; aquí no se conocen los precios.',
		means: 'Elume lee los montos, no lo que valen los activos: compara los dos lados por tu cuenta.'
	},
	'Nothing comes back to the signer': {
		say: 'Tú das, y todo lo que paga esta orden va a otras direcciones.',
		observer: 'El remitente da, y todo lo que paga esta orden va a otras direcciones.',
		means: 'Quien la ejecute se queda con lo que das; nada de lo que paga llega a ti.',
		observerMeans: 'Quien la ejecute se queda con lo que da el remitente; nada de lo que paga llega al remitente.'
	},
	'Cancelling it before it is used': {
		say: 'Cómo se cancela esta firma antes de usarse: con su nonce, no revocando una aprobación.',
		means: 'Revocar una aprobación deja la firma utilizable; solo gastar su nonce la cancela.'
	},
	'The sign-in account is not the signer': {
		say: 'El mensaje inicia sesión con una cuenta distinta de la que debe firmarlo.',
		means: 'La firma sería tuya, sobre un mensaje que nombra otra cuenta.',
		observerMeans: 'La firma sería del remitente, sobre un mensaje que nombra otra cuenta.'
	},
	'A module can act for the Safe alone': {
		say: 'Esto habilita un módulo: desde entonces puede sacar cualquier cosa del Safe sin que firme ningún propietario.',
		means: 'Hasta que se deshabilite el módulo, el umbral de firmas de los propietarios no se le aplica.'
	},
	"Another account's assets move": {
		say: 'En esta ejecución, salen activos de otra cuenta.',
		means: 'La reejecución muestra activos que salen de una cuenta que no es la del remitente.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Los datos parecen una aprobación, pero la dirección llamada no tiene código, así que ahí no se ejecuta nada.',
		means: 'En el bloque leído, la llamada no aprueba ni mueve nada; todavía podría desplegarse código ahí más adelante.'
	},
	'Nothing comes back to the offerer': {
		say: 'Esta orden entrega activos y no te paga nada.',
		observer: 'Esta orden entrega activos y no le paga nada al remitente.',
		means: 'Quien la ejecute se queda con lo que das; cualquier pago va a otras direcciones.',
		observerMeans:
			'Quien la ejecute se queda con lo que da el remitente; cualquier pago va a otras direcciones.'
	},
	'Payments to others': {
		say: 'Los pagos de esta orden van a direcciones distintas de la tuya.',
		observer: 'Los pagos de esta orden van a direcciones distintas de la del remitente.',
		means: 'Parte de lo que paga la orden va a otra dirección.'
	},
	'What comes back for each item given': {
		say: 'Esta orden vende varias cosas juntas; no dice cuánto se recibe por cada una.',
		means: 'Solo se indica el total que se recibe, no cuánto corresponde a cada artículo.'
	},
	'What the items are worth': {
		say: 'Elume no sabe cuánto valen estos artículos.',
		means: 'Aquí no hay precios: solo lo que se da y lo que se recibe a cambio.'
	},
	'Whether the items can move': {
		say: 'Elume no comprobó si estos artículos se pueden mover en este momento.',
		means:
			'Para que la orden se ejecute, hace falta que hayas aprobado a Seaport (o a su conduit); eso no se leyó.',
		observerMeans:
			'Para que la orden se ejecute, hace falta que el remitente haya aprobado a Seaport (o a su conduit); eso no se leyó.'
	},
	'Whether the tokens can move': {
		say: 'Elume no comprobó que el token que vendes esté aprobado para la liquidación.',
		observer:
			'Elume no comprobó que el token que vende el remitente esté aprobado para la liquidación.',
		means: 'Un intercambio en CoW necesita tu aprobación a su vault relayer; eso no se leyó.',
		observerMeans:
			'Un intercambio en CoW necesita la aprobación del remitente a su vault relayer; eso no se leyó.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'El monto de la firma no coincide con la orden, así que no se puede ejecutar tal como está firmada.',
		means:
			'El reactor reconstruye la transferencia a partir de la orden y valida la firma; si no coinciden, la rechaza.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Se lee como una orden de UniswapX, pero la dirección que recibe la firma no es ninguno de los contratos de UniswapX que tiene Elume en su lista.',
		means:
			'Las órdenes de UniswapX normalmente van a sus contratos reactor publicados; esta dirección no está en esa lista.'
	},
	'What the witness means': {
		say: 'La orden que va unida a la firma la interpreta el contrato de la contraparte.',
		means: 'Elume no interpretó a qué compromete exactamente.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Un hook de esta orden aprueba o envía tus tokens a una dirección distinta del relayer de CoW.',
		observer:
			'Un hook de esta orden aprueba o envía los tokens del remitente a una dirección distinta del relayer de CoW.',
		means:
			'Los hooks se ejecutan automáticamente antes o después del intercambio; este usa tu firma para dar acceso a tus tokens.',
		observerMeans:
			'Los hooks se ejecutan automáticamente antes o después del intercambio; este usa la firma del remitente para dar acceso a los tokens del remitente.'
	},

	// Swaps
	'Accepts less than this run returned': {
		observerMeans:
			'Si el precio se mueve o alguien opera antes, el remitente puede recibir mucho menos de lo que se muestra ahora.',
		say: (v) =>
			v.min && v.got
				? `Lo mínimo que acepta este intercambio es ${v.min}${v.assumed ? ' (si está en las unidades del token que se recibe)' : ''}; esta simulación obtuvo ${v.got}.`
				: 'Lo mínimo que acepta este intercambio es menos de lo que obtuvo esta simulación.',
		means:
			'Si el precio se mueve o alguien opera antes, puedes recibir mucho menos de lo que se muestra ahora.'
	},

	// Contracts
	'Upgradeable proxy': {
		say: (v) => `Quien administra ${mid(v.subject)} puede reemplazar su código.`,
		means:
			'Guarda la dirección del código que ejecuta: lo que ves es ese código ahora, y quien controla el proxy puede apuntarlo a otro código en cualquier momento.'
	},
	'Proxy readings disagree': {
		say: (v) => `Dos fuentes no coinciden sobre qué código ejecuta realmente ${mid(v.subject)}.`,
		means: 'Un proxy pasa cada llamada a otro código; las fuentes nombran códigos distintos.'
	},
	'Not a recognized proxy': {
		say: (v) => `${it(v.subject)} llama a otro código, pero no con un esquema de proxy común.`,
		means:
			'Puede ser un proxy hecho a la medida o código que usa bibliotecas; no se sabe con certeza qué se ejecuta.'
	},
	'No verified sources': {
		say: (v) => `${it(v.subject)} no tiene código fuente verificado.`,
		means: 'Sin su código fuente, no se puede leer qué hace.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `El código que ejecuta este proxy: ${v.args[0]}.`,
		means:
			'Un proxy le pasa cada llamada a ese código, así que es ese código el que decide lo que hace el contrato.'
	},
	'Partial match': {
		say: (v) =>
			`${it(v.subject)} tiene código fuente publicado que coincide con su código en la cadena, aunque no al pie de la letra.`,
		means:
			'El código es el mismo; solo pueden cambiar los comentarios, los nombres o la organización de los archivos.'
	},
	'Function not in the ABI': {
		say: 'La función que se llama no está en la interfaz publicada de este contrato.',
		means:
			'La llamada puede llegar a código que Elume no identificó, como un proxy hecho a la medida o una función fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `La función que se llama probablemente es ${v.args[0]}.`,
		means:
			'Se buscó por su número en una base de datos pública; funciones distintas pueden compartir número.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Si la función es ${v.args[0]}, sus argumentos se leen así.`,
		means:
			'Sin la interfaz propia del contrato, los argumentos siguen la función que se encontró en la búsqueda.'
	},
	'Not a contract': {
		say: 'Esta dirección no tenía código de contrato cuando se leyó (más adelante todavía se puede desplegar código ahí).',
		means:
			'Los datos que se le envían no ejecutan ningún código por ahora; Elume no puede saber qué se desplegará ahí más adelante.'
	},
	'Address profile': {
		say: 'Elume le preguntó a un explorador de bloques por esta dirección.',
		means:
			'Datos como quién la creó, cuándo y cuántas transacciones tiene; es lo que dice el explorador.'
	},
	'EntryPoint {}': {
		say: (v) => `Es la dirección estándar del EntryPoint ${v.args[0]}.`,
		means:
			'El EntryPoint es el contrato de entrada compartido de las cuentas inteligentes; solo se comprobó su dirección.'
	},
	'Names shown for addresses': {
		say: 'Los nombres de esta página son los que los tokens y las direcciones dicen de sí mismos.',
		means:
			'Un contrato puede llamarse como quiera, por eso junto a cada nombre se muestra la dirección.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Esto se muestra como una operación estándar de token.',
		means:
			'No se encontró ningún descriptor para este contrato; su número de función es de token, así que se lee como tal. El contrato podría no comportarse como un token estándar.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'Esta es la operación tal como la leen una lista de tokens y la plantilla estándar de token.',
		means:
			'La lista nombra el token y el estándar nombra la función; lo que de verdad pasa lo decide el código del propio token.'
	},
	'What the template says this does': {
		say: 'Esta es la operación tal como la lee la plantilla estándar de token.',
		means:
			'La plantilla sigue el número de función; lo que de verdad pasa lo decide el código del contrato.'
	},
	'What the descriptor says this does': {
		say: 'Esta es la operación según el descriptor para billeteras.',
		means: 'Viene de quien escribió el descriptor, no del código del contrato.'
	},
	'Descriptor not attested': {
		say: 'Ningún auditor en el que confíes respalda este descriptor.',
		means: 'Por eso lo que muestra es solo una vista previa.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans:
			'Siguen siendo parte de lo que firmó el remitente; solo que la billetera no los muestra.',
		say: 'El descriptor oculta algunos argumentos a propósito.',
		means: 'Siguen siendo parte de lo que firmas; solo que la billetera no los muestra.'
	},
	'Arguments this rendering does not show': {
		say: 'Algunos argumentos están en lo que firmas, pero esta visualización no los muestra.',
		observer:
			'Algunos argumentos están en lo que firma el remitente, pero esta visualización no los muestra.',
		means: 'El descriptor ni los muestra ni los marca como ocultos.'
	},
	'The rendering is incomplete': {
		say: 'El descriptor para billeteras no pudo leer toda esta solicitud.',
		means: 'Una parte no tiene formato de visualización.'
	},
	'contract call': {
		say: 'Es una llamada a un contrato.',
		means:
			'La transacción llama a una función de un contrato; lo que pasa depende del código del contrato.'
	},
	'plain transfer, by shape': {
		say: 'Parece una transferencia simple.',
		means:
			'No lleva datos de llamada; si el destinatario es un contrato, su código igual puede ejecutarse.'
	},
	'Transaction type: not stated': {
		say: 'La solicitud no indica el tipo de transacción; lo decide la billetera.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Una transacción así puede hacer que la cuenta del remitente tome el código de un contrato.',
		say: 'Esta transacción cambia el código de una cuenta (EIP-7702).',
		means: 'Una transacción así puede hacer que tu cuenta tome el código de un contrato.'
	},
	'Transaction type: legacy': {
		say: 'Tipo de transacción: legacy (heredado).',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Tipo de transacción: lista de acceso (EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Tipo de transacción: comisión dinámica (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Tipo de transacción: blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'Lo que ejecuta la cuenta inteligente lo interpreta el propio código de la cuenta.',
		means: 'Cada cuenta inteligente es distinta; solo se muestra cuando existe un descriptor.'
	},
	'What the call forwards, by its signature': {
		say: 'Por el nombre de su función, esta llamada reenvía otras llamadas.',
		means: 'Eso se lee del nombre; lo que de verdad se ejecuta depende del código del contrato.'
	},

	// Smart accounts and Safes
	'A failing operation is still included': {
		say: 'Aunque esta operación falle, se incluye de todos modos y se pagan sus comisiones.',
		means: 'Una falla deshace solo sus efectos, no las comisiones.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'El EntryPoint rechazó esta operación; lo que sigue es su ejecución directa, sin pasar por él.',
		means:
			'Enviada tal como está, no se ejecutaría, salvo que lo que falló sea algo que solo aporta un bundler.'
	},
	Validation: {
		say: 'Esta operación no pasa la validación del EntryPoint.',
		means:
			'Una operación que no la pasa no se ejecuta; Elume la ejecutó sin la validación, como aproximación.'
	},
	'User operation execution context': {
		say: 'Esta simulación se ejecuta de forma un poco distinta a la de un bundle real.',
		means:
			'Quien llama coincide con uno real, pero el remitente de la transacción y el límite de gas son aproximados.'
	},
	'Safe execution context': {
		say: 'La simulación lo ejecutó como el propio Safe.',
		means: 'Como en la cadena, el Safe hace la llamada.'
	},
	'Approvals assumed': {
		say: 'La simulación supone que los demás propietarios aprobaron.',
		means:
			'Un Safe necesita que aprueben suficientes propietarios; aquí eso se supone, no se compara con firmas reales.'
	},
	'Approvals given as approved hashes': {
		say: 'La simulación aporta las aprobaciones de los propietarios en otra forma.',
		means:
			'Para el Safe es lo mismo; un guard que revise los bytes de las firmas podría notar la diferencia.'
	},
	DELEGATECALL: {
		say: 'Esto ejecuta otro código como si fuera tu propio Safe.',
		observer: 'Esto ejecuta otro código como si fuera el propio Safe del remitente.',
		means: 'Ese código obtiene control total sobre el almacenamiento y los activos del Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `Esto ejecuta el código de ${v.args[0]} como si fuera tu propio Safe.`,
		observer: (v) =>
			`Esto ejecuta el código de ${v.args[0]} como si fuera el propio Safe del remitente.`,
		means:
			'Un DELEGATECALL ejecuta el código de destino dentro del Safe, con los mismos permisos del Safe.'
	},
	'DELEGATECALL, emulated': {
		say: 'La simulación emula que el Safe ejecuta el código de destino; no es exactamente como lo haría el Safe.',
		means:
			'Puede que no coincidan con la ejecución real: quién aparece como el que llama para ese código, el código del Safe que se lee desde dentro de la llamada, y las validaciones, el guard y el reembolso que el Safe aplica alrededor.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Parece una transferencia de tokens, pero ejecuta otro código como el propio Safe.',
		means:
			'El nombre de la función es solo un nombre; se ejecuta el código de destino, y puede usar todo lo que tiene el Safe.'
	},
	'The Safe would not execute it as signed': {
		say: 'Tal como está firmada, el Safe no ejecutaría esta transacción.',
		means: 'Por ejemplo, su nonce ya se usó; por eso no se simuló nada y no se muestran efectos.'
	},
	"The Safe's implementation changes": {
		say: 'Esto reemplaza el código que ejecuta tu Safe.',
		observer: 'Esto reemplaza el código que ejecuta el Safe del remitente.',
		means: 'A partir de ahí, el nuevo código decide todo lo que hace el Safe.'
	},
	"What the Safe's call does": {
		say: 'Elume no pudo reducir esta transacción de Safe a unas cuantas acciones claras.',
		means: 'El informe completo en la vista Pro enumera lo que se sabe de ella.'
	},
	'Whether the nonce is current': {
		say: 'Elume no comprobó si el nonce de esta transacción de Safe es el actual.',
		means: 'Si es un nonce futuro, la firma todavía podría usarse más adelante.'
	},
	'Who owns the Safe': {
		say: 'Elume no comprobó si eres propietario de este Safe ni cuántos propietarios tienen que firmar.',
		observer:
			'Elume no comprobó si el remitente es propietario de este Safe ni cuántos propietarios tienen que firmar.',
		means: 'Esta vez no se leyó de la cadena.'
	},
	'What the delegatecall does beyond one run': {
		say: 'Lo que hace ese código en otras situaciones no lo puede mostrar esta simulación.',
		means: 'La simulación lo ejecutó una vez, sobre el estado de un bloque.'
	},
	'Who signs it': {
		say: 'La solicitud no dice quién la firma.',
		means:
			'Por eso aquí no se puede saber si el firmante es dueño de los activos o si recibe lo que paga la orden.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'El contrato que valida esta firma no está en la dirección oficial de Permit2.',
		means:
			'Usa el formato de Permit2, pero nombra otra dirección para validarla; el código en esa dirección decide lo que puede hacer la firma.'
	},
	'What is signed': {
		say: 'Elume no pudo determinar exactamente qué se firma.',
		means:
			'La exportación no dice de qué Safe ni en qué red se trata, y el hash que firman los propietarios se calcula a partir de ambos.'
	},
	'Not compiled locally': {
		say: 'El código fuente del contrato no se volvió a compilar en tu navegador para comprobarlo.',
		means: 'Aquí se usa la comprobación que da la plataforma de código fuente, sin repetirla.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `La función que se llama, según la interfaz (ABI) que da ${v.args[0]}.`,
		means:
			'La interfaz viene de esa plataforma: es lo que dice la plataforma, y aquí no se reprodujo.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Los argumentos, según la interfaz (ABI) que da ${v.args[0]}.`,
		means: 'Sus tipos y nombres vienen de esa plataforma: es lo que dice la plataforma.'
	},
	'Universal Router commands': {
		say: 'Una lista de comandos del router de Uniswap, leída con la tabla de comandos que publica Uniswap.',
		means: 'Si el contrato los ejecuta como dice la tabla depende de su código.'
	},
	'V4 swap actions are listed by name only': {
		say: 'Los pasos del intercambio de V4 se enumeran solo por nombre; sus parámetros no se leen.',
		means: 'Aquí no se lee cuánto intercambia cada paso ni para quién.'
	},
	'Run through the EntryPoint': {
		say: 'Esta simulación ejecutó la operación a través del EntryPoint, como lo haría un bundler.',
		means: 'Así que también se ejecutaron las validaciones del EntryPoint (firma, comisiones).'
	},
	'An authorization would be skipped': {
		say: 'La firma, el nonce o la red de esta delegación no coinciden: la red la omite y no se delega nada.',
		means:
			'La red solo aplica las autorizaciones cuya firma, nonce y red coinciden; cualquier otra se omite.'
	},
	'An authorization is skipped': {
		say: 'En la simulación, la red omitió esta delegación: la cuenta no quedó delegada.',
		means:
			'Una autorización omitida no cambia el código de la cuenta; el resto de la transacción se ejecuta.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume no pudo determinar si esta delegación surte efecto.',
		means:
			'Depende de la firma, del nonce que tenga la cuenta en ese momento y de la red, y no todo se comprobó aquí.'
	},
	'An authorization valid on every chain': {
		say: 'Esta delegación es válida en todas las redes.',
		means:
			'Su ID de cadena es 0: donde el nonce de la cuenta coincida, la misma firma delega la cuenta en cualquier red EVM.'
	},
	'An address fails its checksum': {
		say: 'Una dirección de la solicitud no pasa su checksum de mayúsculas y minúsculas.',
		means:
			'Un error de dedo o una edición a mano pueden causarlo; la dirección se lee tal como está escrita, pero no se sabe si es la que se quería.'
	},
	'The account does not answer as a Safe': {
		say: 'Esta cuenta no responde como un Safe.',
		means:
			'Una transacción de Safe firmada para ella solo se ejecuta si es un Safe (o funciona como uno); los efectos que se ven aquí se emulan como si lo fuera.'
	},
	'No approval answered': {
		say: 'Elume no pudo leer si estos artículos están aprobados para quien ejecute la orden.',
		means:
			'El contrato no respondió a la consulta de aprobación, así que no se sabe si los artículos se pueden mover.'
	},
	'No code at a listed address': {
		say: 'Esta dirección está en la lista de Elume, pero en esta red no tiene código.',
		means: 'En esta red no es el contrato de la lista, así que no se le da el nombre de la lista.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Este contrato se leyó en el bloque más reciente, no en la posición que se pidió.',
		means:
			'Ese bloque no se pudo leer, así que su código y su estado pueden no ser los que usó la simulación.'
	},
	'The message mentions what a transaction would': {
		say: 'El texto del mensaje menciona cosas que solo hace una transacción (una transferencia, una aprobación).',
		means:
			'Firmar un mensaje no mueve nada por sí mismo; no se sabe qué hará con la firma quien la tenga.'
	},
	'The order cannot be filled yet': {
		say: 'Lo que entrega la orden no está aprobado para Seaport (o su conduit), así que todavía no se puede ejecutar.',
		means:
			'Mientras no lo apruebes, los artículos no se pueden mover, así que, tal como están las cosas, la orden no se puede ejecutar.',
		observerMeans:
			'Mientras el remitente no lo apruebe, los artículos no se pueden mover, así que, tal como están las cosas, la orden no se puede ejecutar.'
	},
	'What accepts this signature': {
		say: 'Elume no puede saber qué acepta esta firma.',
		means:
			'La firma de un mensaje la valida el código o el servicio al que se le entregue; la solicitud no dice cuál.'
	},
	'Where this signature is used': {
		say: 'Elume no puede saber dónde se va a usar esta firma.',
		means:
			'A menos que su texto lo diga, la firma de un mensaje no queda ligada a ningún sitio, contrato ni red.'
	},
	'The offerer does not own an offered item': {
		say: 'El firmante no es dueño de uno de los artículos que entrega esta orden.',
		means:
			'Mientras no lo tenga, ese artículo no se puede mover, así que, tal como están las cosas, la orden no se puede ejecutar.'
	},
	ABI: {
		say: 'No se encontró ninguna interfaz (ABI) para este contrato, así que la llamada no se puede leer parte por parte.',
		means:
			'Una ABI enumera las funciones y los argumentos de un contrato; sin ella, solo se cuenta con el número de la función.'
	},
	// Simulation
	'Fees, nonce and block': {
		say: 'La simulación no cobra comisiones ni comprueba el nonce.',
		means:
			'Una transacción real también paga gas; la hora del bloque y datos similares vienen del bloque en el que se leyó el estado.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Los saldos, los precios, las aprobaciones y las transacciones que van antes que esta pueden cambiarlo.',
		say: 'La cadena puede cambiar antes de que esto se incluya, así que el resultado puede ser distinto.',
		means:
			'Los saldos, los precios, las aprobaciones y las transacciones que van antes que la tuya pueden cambiarlo.'
	},
	"Events are the tokens' own account": {
		say: 'Las transferencias de tokens que se muestran son las que reportan los contratos de los tokens.',
		means:
			'Un contrato puede reportar lo que sea; los cambios de ETH salen de la propia simulación.'
	},
	'Other events': {
		say: 'La transacción también deja registros que no son eventos estándar de tokens.',
		means: 'Aquí no se muestra lo que puedan reportar.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Salen activos de tu cuenta y no regresa nada.',
		observer: 'Salen activos de la cuenta del remitente y no regresa nada.',
		means: OUTFLOW
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Salen activos de la cuenta del remitente y no regresa nada.',
		means: OUTFLOW
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Salen activos del Safe y no regresa nada.',
		means: OUTFLOW
	},
	'The simulation is incomplete': {
		say: 'La simulación no terminó, así que no se muestra ningún resultado.',
		means: 'Elume prefiere no mostrar nada antes que medio resultado.'
	},
	'The chain could not be read': {
		say: 'Elume no pudo leer de la cadena lo que necesitaba.',
		means: 'Por eso no se muestra una respuesta parcial.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'No se ejecutó ninguna simulación, así que no se sabe si se mueven activos.',
		means: 'La solicitud no nombra ninguna red, y no se eligió ninguna.'
	},
	'What the request moves when it runs': {
		say: 'Esto es lo que nombran los datos de la solicitud, no lo que muestra su ejecución.',
		means: 'La simulación no lo muestra, así que solo se leen los datos de la solicitud.'
	},
	'Sends tokens': {
		say: 'Esto envía tokens a otra dirección.',
		means: 'Se reconoció por su número de función como una transferencia estándar de tokens.'
	},
	'Which tokens these are': {
		say: 'Elume no leyó los nombres ni los decimales de estos tokens.',
		means: 'Por eso los montos son números sin formato, en la unidad más pequeña.'
	}
};

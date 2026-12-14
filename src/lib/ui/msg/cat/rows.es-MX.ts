/**
 * Mensajes del núcleo, filas: la plantilla en español de México de cada id. Se esparce en `ES_MX`
 * (`../es-MX.ts`), cuyo `satisfies Templates` asegura que cada id tenga texto. Este archivo es solo
 * del autor de la localidad es-MX (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_ROWS = {
	ElumeTokenList: 'la lista de tokens de Elume ({issuer})',
	TemplateUnlimitedInEffect: 'sin límite en la práctica ({amount})',
	TemplateUsesOwn: 'los montos usan los decimales del propio token',
	TemplateUsesListed:
		'los montos usan los decimales de la lista (no se conocen los del propio token)',
	TemplateSymbolDiffers:
		'Según {per}, el símbolo del token es {listed}; el symbol() del propio token responde {own}. Se conservan los dos; {uses}.',
	TemplateDecimalsDiffers:
		'Según {per}, el token tiene {listed} decimales; el decimals() del propio token responde {own}. Se conservan los dos; {uses}.',
	UnixTimeRaw: 'marca de tiempo Unix {n}',
	TemplateSend: 'enviar {amount} a {to}',
	TemplateSendFrom: 'enviar {amount} desde {from} a {to}',
	TemplateAllow: 'permitir que {spender} gaste {amount}',
	TemplateRaise: 'aumentar en {amount} el límite de gasto para {spender}',
	TemplateLower: 'reducir en {amount} el límite de gasto para {spender}',
	TemplatePermit:
		'enviar el permit firmado por {owner} que permite que {spender} gaste {amount}; {deadline|TimeNeverLargest:se puede enviar en cualquier momento (fecha límite: {deadline})|other:se puede enviar hasta el {deadline}, inclusive}',
	TemplateSentence: 'según {per}: {action}',
	TokenTemplateSays:
		'{sentence^}. La lista da el nombre del token; el estándar ERC-20, el de la función. Lo que la llamada hace en realidad lo decide el código del token.',
	TokenTemplateSaysDiffers:
		'{sentence^}. La lista da el nombre del token; el estándar ERC-20, el de la función. Lo que la llamada hace en realidad lo decide el código del token; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify indica que {deployer} desplegó el contrato (es el remitente de la transacción de creación); Blockscout indica que {creator} lo creó (la dirección que ejecutó la creación, a la que llamó la transacción)',
	CreatorDiffersInside:
		'Sourcify indica que {deployer} desplegó el contrato (es el remitente de la transacción de creación); Blockscout indica que {creator} lo creó (la dirección que ejecutó la creación, dentro de la transacción)',
	ProfileOfDeployer: 'quien desplegó el contrato ({address}): {says}',
	DecodedWithRouterSignature:
		'decodificado con {signature}, la firma de función que publica Uniswap: el código aquí es el del Universal Router {version} que Elume tiene registrado para esta dirección',
	NoCandidateSignatureFits:
		'Ninguna de las firmas de función que tiene la base de datos para este selector lee estos bytes, así que no se pueden mostrar los argumentos.',
	SeveralSignaturesFit:
		'Varias firmas de función decodifican estos datos de la llamada, cada una de otra forma: {signatures}. No se sabe cuál usa el contrato; se muestra la primera.',
	DecodedWithDatabaseSignature:
		'Decodificado con una firma de función de 4byte.sourcify.dev, que no trae nombres de parámetros. Un selector de 4 bytes puede corresponder a otras firmas que leen los mismos bytes de otra manera.',
	BytesAfterArguments:
		'{n|one:después de los argumentos hay {n} byte más: no cambia ningún argumento decodificado, y el contrato llamado puede leerlo|many:después de los argumentos hay {n} bytes más: no cambian ningún argumento decodificado, y el contrato llamado puede leerlos|other:después de los argumentos hay {n} bytes más: no cambian ningún argumento decodificado, y el contrato llamado puede leerlos} (las interfaces suelen agregar una etiqueta de referido o un remitente ERC-2771)',
	RouterCommandsV2:
		'Se lee con la tabla de comandos de Uniswap porque el código fuente verificado nombra al contrato UniversalRouter; su ABI corresponde a la versión 2 del router o posterior. Aquí no se comprueba si su código maneja los comandos como el de Uniswap.',
	RouterCommandsUnknownVersion:
		'Se lee con la tabla de comandos de Uniswap porque el código fuente verificado nombra al contrato UniversalRouter; no se sabe la versión del router, así que solo se leen los comandos que todas las versiones comparten. Aquí no se comprueba si su código maneja los comandos como el de Uniswap.',
	ForwardingRestsOnSignature:
		'{schema^}. Esto depende de que el contrato haga lo que dice su firma de función: lo que de verdad se ejecuta lo decide su código.',
	ForwardedDelegatecall:
		'La llamada {n} hace DELEGATECALL a {target}: ese código se ejecuta con el almacenamiento y los fondos de este contrato, así que puede hacer todo lo que este contrato puede hacer.',
	ForwardedDelegatecallItself:
		'La llamada {n} hace DELEGATECALL al propio contrato: ese código se ejecuta con el almacenamiento y los fondos de este contrato, así que puede hacer todo lo que este contrato puede hacer.',
	V4ActionsByNameOnly: '{number}. {name}: aquí no se decodifican los parámetros de las acciones.',
	RouterCommandByte: 'comando {byte}',
	SchemaMulticall: 'multicall: cada elemento es una llamada al propio contrato',
	SchemaMulticallDeadline:
		'multicall con fecha límite: cada elemento es una llamada al propio contrato',
	SchemaMulticallBlockHash:
		'multicall con comprobación del hash de bloque: cada elemento es una llamada al propio contrato',
	SchemaAggregate: 'aggregate de Multicall: cada elemento es una llamada a su destino',
	SchemaTryAggregate: 'tryAggregate de Multicall: cada elemento es una llamada a su destino',
	SchemaAggregate3: 'aggregate3 de Multicall3: cada elemento es una llamada a su destino',
	SchemaAggregate3Value:
		'aggregate3Value de Multicall3: cada elemento es una llamada a su destino, con valor',
	SchemaExecute: 'execute de una cuenta inteligente: una llamada al destino, con valor',
	SchemaExecuteBatch: 'executeBatch de una cuenta inteligente: una llamada por destino',
	SchemaExecuteBatchValue:
		'executeBatch de una cuenta inteligente: una llamada por destino, con valor',
	SchemaExecuteBatchItems:
		'executeBatch de una cuenta inteligente: una llamada por elemento, con valor',
	SchemaErc7579: 'execute de ERC-7579 / ERC-7821: llamadas según el modo de ejecución',
	SchemaSafeModule:
		'ejecución desde un módulo de Safe: una llamada del Safe, con la autoridad de un módulo',
	SchemaMultiSend: 'MultiSend de Safe: llamadas empaquetadas que se ejecutan una tras otra',
	SchemaSafeExec:
		'execTransaction de Safe: una llamada del Safe, cuando las firmas de sus propietarios resultan válidas',
	RequestText: '{text}',
	MessageMentions:
		'El texto menciona {what}. Una firma de mensaje no mueve nada por sí misma; la solicitud no dice qué hará con ella quien la valide.',
	MentionsAddress: 'una dirección',
	MentionsAmount: 'un monto',
	MentionsWording: 'palabras de transferencia o de aprobación',
	SiweFieldsRead:
		'El mensaje tiene el formato de inicio de sesión; sus campos se leen abajo, en el orden que define EIP-4361. El dominio que nombra no se ha cotejado con el sitio que pide la firma (solo la billetera ve ese sitio).',
	SiweFieldsNotRead:
		'La primera línea tiene el formato de inicio de sesión, pero las siguientes no están en el orden que define EIP-4361 (la cuenta en la línea 2, la línea 3 vacía y luego “URI: ” en la línea 4, o en la línea 6 si antes hay un texto de una línea y una línea vacía), así que sus campos no se leen. El dominio que nombra no se ha cotejado con el sitio que pide la firma.',
	SiweDomainIsClaim:
		'El mensaje dice que {domain} pide la firma. Una billetera lo compara con el sitio que de verdad la pide (EIP-4361); Elume no puede ver ese sitio, así que el dominio es solo lo que dice el mensaje.',
	AppDataNoDocumentZero: 'no hay: ningún documento tiene hash cero',
	AppDataZeroIsEmpty:
		'No hay documento que leer: por convención propia, los servicios de CoW tratan un appData en cero como un documento vacío (no es algo que muestre la firma de esta orden).',
	AppDataNotAtApi:
		'La API de CoW no tiene este documento. El appData de una orden suele llegar a la API junto con la orden, después de que se firma; lo tiene la página que pide la firma. Puedes pegarlo arriba (en el campo appData) y se usa si su hash coincide con el appData firmado.',
	AppDataNoneAvailable:
		'No había ningún documento cuyo hash coincidiera con el appData firmado. Puedes pegarlo arriba (en el campo appData) y se usa si su hash coincide con el appData firmado.',
	AppDataHooksUndetermined:
		'{why} Mientras no se lea un documento cuyo hash coincida con el appData firmado, los hooks (llamadas que se ejecutan alrededor de la liquidación) y una comisión de socio quedan sin determinar: eso no quiere decir que no existan.',
	AmountLargest: 'sin límite (el valor máximo de uint{bits})',
	AmountUnlimitedInEffect: '{n}: sin límite en la práctica (2^128 unidades base o más)',
	AmountRawUnread: '{n} (unidades base; aquí no se leen los decimales del token)',
	AmountInTokenUnits:
		'{amount} ({raw} {raw|one:unidad base|many:unidades base|other:unidades base}; {decimals} decimales, según responde el contrato del token)',
	TokenPerList:
		'{symbol}, {decimals} decimales: según la lista de tokens de Elume ({issuer}), mientras no se lea el token',
	TokenSymbolDiffersFromList:
		'{address} responde {own} como su símbolo; la lista de tokens de Elume ({issuer}) tiene {symbol} para esta dirección en esta red.',
	AcceptsLessThanReturned:
		'Con el parámetro {name}, la llamada acepta recibir apenas {least} (si ese valor está en unidades del token recibido); esta ejecución devolvió {returned}.',
	GrantNotNamed: 'no se indica',
	GrantFromTheStart: 'desde el principio (validAfter 0)',
	GrantBytes: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	GrantTheSigner: 'el firmante',
	GrantYes: 'sí',
	GrantNoRevoked: 'no: se revoca la aprobación',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'nunca: un vencimiento en 0 significa que no vence',
	GrantExpirationZero: 'al final del bloque en que se configura (expiration 0)',
	GrantAddressTheSigner: '{address} (el firmante)',
	GrantUniswapXReactor: '{address} ({reactor} de UniswapX)',
	GrantOfToken: '{amount} del token {token}',
	GrantGivesAtFirstDecay:
		'{n}; después cambia según su curva de decaimiento y con la comisión base, nunca por encima del máximo',
	GrantGivesAtFirstRising: '{n}, y sube hasta el máximo conforme avanza la subasta',
	GrantOutput: 'al menos {amount} del token {token} para {to}',
	GrantOutputStarting: 'al menos {amount} del token {token} para {to} (empieza en {start})',
	GrantAuction: 'desde {from} hasta {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:{filler}, en exclusiva; fin de la exclusividad: {until}|other:{filler}, en exclusiva, hasta el {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}, en exclusiva; fin de la exclusividad: {until}; otros solo pueden ejecutarla si pagan cada salida con {bps} puntos básicos más|other:{filler} hasta el {until}; antes de eso, otros solo pueden ejecutarla si pagan cada salida con {bps} puntos básicos más}',
	GrantCosigner:
		'{cosigner}: al ejecutarse la orden, fija cuándo corre la subasta y quién puede ejecutarla primero, y puede mejorar los montos; nada de eso se firma aquí',
	GrantGasAdjustment:
		'los montos se ajustan con la comisión base, a partir de {wei} wei, dentro de los límites de arriba',
	GrantValidationContract:
		'{address}, que se consulta antes de cada ejecución: puede rechazar una, pero no mover tokens',
	GrantSignedTransfer: 'hasta {amount} del token {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector:
		'{n|one:{n} byte|many:{n} bytes|other:{n} bytes}, selector de función {selector}',
	SafeDataShort: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes} (menos que un selector)',
	SafeOperationInvalid: '{n}: no es una operación válida (0 es CALL, 1 es DELEGATECALL)',
	WhoeverExecutesIt: 'quien la ejecute',
	RefundAtLeastEth:
		'al menos baseGas × precio del gas = {wei} wei (si quien la ejecuta paga ese precio del gas; el precio queda limitado por el suyo), más el gas que use la ejecución × precio del gas, en ETH',
	RefundAtLeastToken:
		'al menos baseGas × precio del gas = {n} unidades base del token {token}, más el gas que use la ejecución × precio del gas (sin el límite del precio del gas de quien la ejecuta)',
	SafeRefundPaidTo: 'lo paga el Safe a {receiver}: {refund}',
	SafePaysRefund:
		'Al ejecutarla, el Safe le paga a {receiver}, con sus propios fondos, {refund}; se paga aunque la llamada falle.',
	SafePaysRefundNamed:
		'Al ejecutarla, el Safe le paga a {receiver}, con sus propios fondos, {refund}; se paga aunque la llamada falle. La transacción indica quién recibe el pago, así que va a esa dirección sin importar quién la ejecute.',
	PaymentsToOthers:
		'{n|one:{n} artículo de contraprestación va|many:{n} artículos de contraprestación van|other:{n} artículos de contraprestación van} a {to} y no al oferente (así se ven las comisiones y las regalías, pero también un desvío de pagos).',
	RecipientOfItems: '{address} ({n|one:{n} artículo|many:{n} artículos|other:{n} artículos})',
	AllowanceEmptyReturn:
		'sin determinar: {token} no responde con ningún límite de gasto (devuelve vacío)',
	BatchCall: '{op} a {to}',
	BatchCallWithValue: '{op} a {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, sin datos',
	BatchCallData:
		'{call}, {n|one:{n} byte|many:{n} bytes|other:{n} bytes} de datos (selector {selector})',
	BatchCallDelegate:
		'{call}, {n|one:{n} byte|many:{n} bytes|other:{n} bytes} de datos (selector {selector}): el código de {to} se ejecuta como el propio Safe (DELEGATECALL), con control total del almacenamiento y los activos del Safe; lo que ese selector significa en la ABI de un token aquí no aplica',
	BatchCallDataSays:
		'{call}, {n|one:{n} byte|many:{n} bytes|other:{n} bytes} de datos (selector {selector}): {effects}',
	SeaportFullOpen: 'solo ejecuciones completas; cualquiera puede ejecutarla',
	SeaportPartialOpen: 'ejecuciones parciales; cualquiera puede ejecutarla',
	SeaportFullRestrictedOfferer:
		'solo ejecuciones completas, restringida: la ejecuta el oferente, o alguien con la aprobación de la zona (una zona puede aprobar a cualquiera)',
	SeaportPartialRestrictedOfferer:
		'ejecuciones parciales, restringida: la ejecuta el oferente, o alguien con la aprobación de la zona (una zona puede aprobar a cualquiera)',
	SeaportFullRestrictedZone:
		'solo ejecuciones completas, restringida: la ejecuta la propia zona, o alguien con su aprobación, incluidas las ejecuciones del oferente (una zona puede aprobar a cualquiera)',
	SeaportPartialRestrictedZone:
		'ejecuciones parciales, restringida: la ejecuta la propia zona, o alguien con su aprobación, incluidas las ejecuciones del oferente (una zona puede aprobar a cualquiera)',
	SeaportContractOrder: 'orden de contrato',
	SeaportUnknownOrderType: 'desconocido',
	SeaportNoConduit: 'ninguno: Seaport transfiere los artículos por sí mismo',
	SeaportThroughConduit: '{key}: los artículos se mueven a través de ese conduit',
	SeaportItemNative: 'moneda nativa (ETH en Ethereum)',
	SeaportItemCriteria: '{standard}, cualquier id incluido en una raíz de criterios',
	SeaportItemUnknown: 'un tipo de artículo desconocido',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} al inicio, y cambia hasta llegar a {end} al final',
	SeaportItem: '{kind}, token {token}, monto {amount}',
	SeaportItemId: '{kind}, token {token}, id o criterio {id}, monto {amount}',
	SeaportItemTo: '{kind}, token {token}, monto {amount}, para {to}',
	SeaportItemIdTo: '{kind}, token {token}, id o criterio {id}, monto {amount}, para {to}',
	CowSell: 'venta',
	CowBuy: 'compra',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'el propietario de la orden (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} de {asset}',
	OneInchProceedsMaker: 'quien creó la orden (receiver 0)',
	OneInchNeverExpires: 'nunca (expiration 0)',
	OneInchAnyoneFills: 'cualquiera',
	OneInchOnlySuffix: 'solo una dirección que termine en {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'sin ejecuciones parciales',
	OneInchMultipleFills: 'se permiten varias ejecuciones',
	OneInchPreInteraction: 'llamada previa a la interacción (pre-interaction)',
	OneInchPostInteraction: 'llamada posterior a la interacción (post-interaction)',
	OneInchEpochManager: 'comprobación del administrador de épocas',
	OneInchHasExtension: 'tiene una extensión',
	OneInchUsesPermit2: 'usa Permit2',
	OneInchUnwrapsWeth: 'convierte WETH en ETH (unwrap)',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'se queda en la cuenta: 1 ETH que otra dirección le envía sigue ahí después de la llamada (comprobado con un sondeo)',
	EthRefusedByAccount:
		'se rechaza: una transferencia simple de 1 ETH a la cuenta falla una vez que la cuenta ejecuta el código del delegado (comprobado con un sondeo)',
	EthForwardedGone:
		'1 ETH que otra dirección le envíe a la cuenta, una vez que esta ejecute el código de {delegate}, no se queda: desaparece de la cuenta. Eso es lo que hace un sweeper; quien controle a dónde va se queda con lo que reciba la cuenta (comprobado con un sondeo).',
	EthForwardedTo:
		'1 ETH que otra dirección le envíe a la cuenta, una vez que esta ejecute el código de {delegate}, no se queda: va a {to}. Eso es lo que hace un sweeper; quien controle a dónde va se queda con lo que reciba la cuenta (comprobado con un sondeo).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'otra dirección',
	TokensLeaveAccount:
		'Suponiendo que la cuenta tiene algo de USDC, USDT y WETH: en el sondeo, una vez que la cuenta ejecuta el código de {delegate}, {symbols} salieron de ella con llamadas de {callers}. Lo que tiene la cuenta se puede tomar sin su clave (comprobado con un sondeo).',
	ControllerNamedByCode:
		'{controller}, que el código de {delegate} nombra, hizo que la cuenta enviara ETH a través de {through}, sin ninguna firma de la cuenta: una vez que la cuenta ejecuta el código de {delegate}, quien controle esa dirección controla lo que tiene la cuenta (comprobado con un sondeo).',
	ControllerIsOwner:
		'{controller}, que la cuenta declara como su propietario, hizo que la cuenta enviara ETH a través de {through}, sin ninguna firma de la cuenta: una vez que la cuenta ejecuta el código de {delegate}, quien controle esa dirección controla lo que tiene la cuenta (comprobado con un sondeo).',
	OrdersRefused:
		'se rechaza: si una dirección que no es la cuenta le pide que le envíe 1 wei a través de {tried}, la cuenta no lo hace (comprobado con un sondeo; no se intentan otras funciones ni otras direcciones que la llamen)',
	OrdersRefusedNamed:
		'se rechaza: si una dirección que no es la cuenta le pide que le envíe 1 wei a través de {tried}, la cuenta no lo hace; tampoco si se lo pide{n|one: la única dirección|many:n las {n} direcciones|other:n las {n} direcciones} que nombra el código del delegado de la cuenta (comprobado con un sondeo; no se intentan otras funciones ni otras direcciones que la llamen)',
	AnyoneMakesSend:
		'Una dirección que no es la cuenta, sin clave ni firma, hizo que la cuenta enviara ETH a través de {through}: una vez delegada a {delegate}, cualquiera puede tomar los activos de la cuenta (comprobado con un sondeo).',
	BatchChangesSafe:
		'{n|one:Una llamada del lote llama|many:{n} llamadas del lote llaman|other:{n} llamadas del lote llaman} a funciones del propio Safe ({names}): {n|one:cambia|many:cambian|other:cambian} quién controla el Safe o qué puede actuar en su nombre.'
} satisfies Partial<Record<MsgKey, Template>>;

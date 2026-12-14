/**
 * El texto en español de México de cada id de mensaje del núcleo (core round 24): escrito para
 * quien usa una billetera en México y el resto de Latinoamérica, con tú y con los términos del
 * glosario de la localidad. El sentido es exactamente el de la plantilla del núcleo: lo que se
 * leyó, lo que no se comprobó, de quién es la afirmación, lo que no se determinó; nada más fuerte
 * ni más débil. Los espacios tienen los mismos nombres (`msg.spec.ts` los compara). Un valor
 * citado nunca recibe artículo ni contracción de la plantilla: va detrás de un sustantivo
 * español ("en la cadena {chain}", "el token en {token}") o donde el español no pide artículo.
 * Las comillas de una cita las pone el renderizador; la plantilla no agrega las suyas.
 */
import type { Templates } from './types.ts';
import { ES_MX_CONTRACTS } from './cat/contracts.es-MX.ts';
import { ES_MX_SIMULATION } from './cat/simulation.es-MX.ts';
import { ES_MX_REPORT } from './cat/report.es-MX.ts';
import { ES_MX_BASIS } from './cat/basis.es-MX.ts';
import { ES_MX_TITLES } from './cat/titles.es-MX.ts';
import { ES_MX_ROWS } from './cat/rows.es-MX.ts';
import { ES_MX_SIGNATURE } from './cat/signature.es-MX.ts';
import { ES_MX_FIELDS } from './cat/fields.es-MX.ts';

/** Lo que se repite al final de cada ejecución que no se puede mostrar. */
const NO_OUTCOME =
	'No se puede mostrar si tendría éxito o fallaría, así que no se muestra ningún efecto.';

export const ES_MX = {
	...ES_MX_CONTRACTS,
	...ES_MX_SIMULATION,
	...ES_MX_REPORT,
	...ES_MX_SIGNATURE,
	...ES_MX_ROWS,
	...ES_MX_BASIS,
	...ES_MX_TITLES,
	...ES_MX_FIELDS,
	// --- La solicitud ---
	MethodNotStated: 'no se indica: la solicitud no tiene envoltura JSON-RPC',
	EnvelopeReadAsBatch:
		'no hay: se lee como los parámetros de wallet_sendCalls (un lote de llamadas, EIP-5792), porque tiene {fields}',
	UnknownObjectFields:
		'El objeto no tiene “method” y no es una transacción ({{"to", "data", "value", …}}), ni un lote de llamadas (wallet_sendCalls: {{"calls", …}}), ni un mensaje estructurado EIP-712 ({{"types", "primaryType", "domain", "message"}}), ni una operación de usuario ERC-4337 ({{"sender", "nonce", "callData", …}}), ni una transacción de Safe tal como la exporta Safe. Sus campos: {fields}.',
	ChosenChainDiffers:
		'La solicitud indica la red {request}; elegiste la red {chosen}. Se lee y se simula en la red {request}, que es donde la billetera la enviaría.',
	// --- Lotes de llamadas (EIP-5792) ---
	BatchNoCalls: 'El lote no tiene llamadas: “calls” está vacío.',
	BatchCallsNotList: '“calls” tiene que ser una lista de llamadas.',
	BatchCallNotObject: 'La llamada {call} no es un objeto con “to”, “data” o “value”.',
	BatchCallEmpty:
		'La llamada {call} no tiene destinatario (“to”) ni datos (“data”): no hay nada que enviar.',
	BatchAtomicNotBool: '“atomicRequired” tiene que ser true o false.',
	BatchChainsDiffer:
		'Las llamadas indican cadenas distintas ({first} y {second}); una solicitud se envía en una sola cadena.',
	BatchUnknownField:
		'Tiene “calls”, como un lote de llamadas (wallet_sendCalls), pero también el campo {field}, que un lote no tiene.',
	BatchPreparedCalls:
		'Tiene “calls” y “key”: es wallet_prepareCalls de ERC-7836, que prepara llamadas para firmarlas después; Elume todavía no lo lee.',
	BatchAtomic:
		'{n|one:La billetera debe ejecutar la llamada sin que nada más se ejecute en medio.|many:La billetera debe ejecutar las {n} llamadas de una sola vez: o todas surten efecto o ninguna, sin nada más en medio.|other:La billetera debe ejecutar las {n} llamadas de una sola vez: o todas surten efecto o ninguna, sin nada más en medio.}',
	BatchNotAtomic:
		'{n|one:La billetera puede enviar la llamada por separado.|many:La billetera puede enviar las {n} llamadas una por una: si una falla, las anteriores ya pueden haber surtido efecto.|other:La billetera puede enviar las {n} llamadas una por una: si una falla, las anteriores ya pueden haber surtido efecto.}',
	BatchAtomicityNotStated:
		'La solicitud no dice si las llamadas tienen que ejecutarse de una sola vez.',
	BatchExecutionUndetermined:
		'Cómo ejecuta la billetera el lote (como una sola transacción a través del código de la propia cuenta, o como varias transacciones) lo deciden la billetera y la cuenta, no esta solicitud.',
	BatchVersionUnknown:
		'{version}: no es una versión que Elume conozca (1.0, 2.0.0); sus campos se leen como en la 2.0.0',
	CapabilityPaymaster:
		'Alguien más puede pagar la comisión: la solicitud le pide a la billetera usar el paymaster de {host} (ERC-7677). Quién paga, y en qué condiciones, es algo entre la billetera y ese servicio; no se simula.',
	CapabilityPaymasterNoHost:
		'Alguien más puede pagar la comisión: la solicitud le pide a la billetera usar un paymaster (ERC-7677). Quién paga, y en qué condiciones, es algo entre la billetera y ese servicio; no se simula.',
	CapabilityOptional:
		'La solicitud pide la capacidad de billetera {name}, marcada como opcional: una billetera que no la tenga puede ignorarla.',
	CapabilityRequired:
		'La solicitud exige la capacidad de billetera {name}: una billetera que no la admita debe rechazar toda la solicitud (EIP-5792). Lo que hace esa capacidad no está modelado aquí.',
	BatchRunInOrder: 'Las llamadas se simulan en orden; cada una ve lo que cambiaron las anteriores.',
	BatchRunAccountNoCode:
		'{n|one:Se ejecuta como {n} transacción enviada por la cuenta|many:Se ejecuta como {n} transacciones enviadas por la cuenta, en orden|other:Se ejecuta como {n} transacciones enviadas por la cuenta, en orden}; en cada llamada, el remitente (msg.sender) es la cuenta. Para ejecutarlas de una sola vez, una billetera primero tiene que actualizar esta cuenta (EIP-7702); esa actualización no está en esta solicitud y no se simula.',
	BatchRunAccountDelegated:
		'La cuenta ejecuta código delegado a la dirección {delegate}. Las llamadas se ejecutan como si la cuenta las enviara directamente; ese código, a través del cual la billetera las ejecutaría, no se ejecuta y puede agregar validaciones o efectos que no se muestran aquí.',
	BatchRunAccountContract:
		'La cuenta es un contrato (una cuenta inteligente). Las llamadas se ejecutan como si la cuenta enviara cada una por sí misma; en realidad las ejecuta su propio código, que puede agregar validaciones, comisiones o efectos que no se muestran aquí.',
	BatchRunAccountNotRead:
		'Cada llamada se ejecuta como si la enviara la propia cuenta, en orden (msg.sender y tx.origin son la cuenta). No se leyó si la cuenta es una cuenta normal, una cuenta delegada o un contrato: una cuenta inteligente, o una billetera que usa EIP-7702, ejecuta un lote a través de código que puede agregar validaciones o efectos que no se muestran aquí.',
	BatchCapabilitiesNotRun:
		'Las capacidades de billetera que pide la solicitud ({names}) no se ejecutan.',
	RunStoppedInBuiltin: `La ejecución se detuvo dentro de {address}, cuyo código en esta red sustituye a una función integrada que Elume no ejecuta. ${NO_OUTCOME}`,
	RunStoppedInNamedBuiltin: `La ejecución se detuvo dentro de {address}, que en esta red es {builtin}: una función integrada que Elume no ejecuta. ${NO_OUTCOME}`,
	RunStoppedAtReservedAddress: `La ejecución llamó a {address}, que no tiene código y no es un precompilado de Ethereum: en esta red puede ser una función integrada, y Elume no la ejecuta. ${NO_OUTCOME}`,
	RunUsedAbsentOpcode: `La ejecución usó {opcode}, que esta red no tiene; Elume lo ejecutó como lo hace Ethereum. ${NO_OUTCOME}`,
	RunReadUnknownValue: `La ejecución leyó {opcode}, cuyo valor en esta red Elume no conoce. ${NO_OUTCOME}`,
	RunOutcomeInconclusive: 'no concluyente: ni un éxito ni una falla',
	RunOutcomeNotRun: 'no se ejecutó: una llamada anterior no tuvo éxito',
	RunOutcomeSucceeds: 'tiene éxito',
	RunUsedOpcodeNotModelled: `La ejecución usó {opcode} con valor, que esta red valida y registra a su manera; Elume no modela eso. ${NO_OUTCOME}`,
	RunReadL1BlockHash: `La ejecución leyó BLOCKHASH, que en esta red responde con los hashes de bloque de Ethereum tal como los guarda ArbOS; Elume no modela eso. ${NO_OUTCOME}`,
	RunUsedMissingNativeCoin: `La ejecución mueve o lee moneda nativa, que esta red no tiene: rechaza las transferencias de valor y lee todos los saldos como 0. ${NO_OUTCOME}`,
	RunPrecompileInputTooLarge: `La ejecución le pasó al precompilado {address} {length} bytes de entrada, más de lo que esta red acepta ahí ({max} bytes): puede fallar en la cadena aunque en la ejecución de Elume no falle. ${NO_OUTCOME}`,
	RunValueRefused: `La ejecución mueve USDC nativo hacia o desde {address}, lo que esta red rechaza (la dirección cero, o una cuenta de su lista de bloqueo). ${NO_OUTCOME}`,
	RunBelowReserve: `La ejecución deja a {address} con menos de 10 MON después de gastar sus MON, algo que la regla de saldo de reserva de Monad puede revertir. ${NO_OUTCOME}`,
	RunGasAboveUnconfirmedCap: `La solicitud da {gas} de gas, más de los {cap} que Elume supone que esta red permite en una transacción, un límite que no se confirmó con las fuentes de la red: no se sabe si la red lo rechaza. ${NO_OUTCOME}`,
	NetworkRules:
		'Reglas propias de {network} en este bloque, según la tabla de Elume: {fork}, sobre las reglas {spec} de Ethereum. No se modela aquí: {gaps}.',
	NetworkRulesComplete:
		'Reglas propias de {network} en este bloque, según la tabla de Elume: {fork}, sobre las reglas {spec} de Ethereum. No falta nada de lo que la tabla registra como distinto.',
	NetworkRulesReplayed:
		'Reglas propias de {network} en este bloque, según la tabla de Elume: {fork}, sobre las reglas {spec} de Ethereum. {n|one:Se volvió a ejecutar {n} transacción de muestra de la red y, cotejada con sus propias trazas (noviembre de 2026), coincidió|many:Se volvieron a ejecutar {n} transacciones de muestra de la red y, cotejadas con sus propias trazas (noviembre de 2026), cada una coincidió|other:Se volvieron a ejecutar {n} transacciones de muestra de la red y, cotejadas con sus propias trazas (noviembre de 2026), cada una coincidió} con la cadena en estado, gas de ejecución, logs y cambios de estado, sin contar las comisiones. No se modela aquí: {gaps}.',
	NetworkRulesBuiltinsReplayed:
		'Reglas propias de {network} en este bloque, según la tabla de Elume: {fork}, sobre las reglas {spec} de Ethereum, con las funciones integradas de moneda nativa de la red ejecutadas aquí. {n|one:Se volvió a ejecutar {n} de sus transacciones (bloques completos, muestreados en noviembre de 2026) y, cotejada con los recibos de la cadena, coincidió|many:Se volvieron a ejecutar {n} de sus transacciones (bloques completos, muestreados en noviembre de 2026) y, cotejadas con los recibos de la cadena, cada una coincidió|other:Se volvieron a ejecutar {n} de sus transacciones (bloques completos, muestreados en noviembre de 2026) y, cotejadas con los recibos de la cadena, cada una coincidió} con la cadena en estado, gas usado y logs, y el saldo nativo de cada cuenta al final de su bloque también coincidió, sin contar las comisiones. No se modela aquí: {gaps}.',
	NetworkRulesBuiltinsUnreplayed:
		'Reglas propias de {network} en este bloque, según la tabla de Elume: {fork}, sobre las reglas {spec} de Ethereum, con las funciones integradas de moneda nativa de la red ejecutadas aquí por un código cotejado solo con los recibos de la red de prueba, no con los de esta red. No se modela aquí: {gaps}.',
	NetworkRulesUnknown:
		'Reglas actuales de Ethereum ({fork}, sobre {spec}): Elume no conoce las reglas de la cadena {chain}, así que donde difieran (costos de gas, comisiones, funciones integradas, los valores que se leen del bloque) el resultado que se muestra puede no ser lo que hace esa red.',
	NetworkRulesUnknownAtBlock:
		'Reglas actuales de Ethereum ({fork}, sobre {spec}): la tabla de Elume tiene las reglas de {network} solo a partir de un bloque posterior, así que donde difieran el resultado que se muestra puede no ser lo que hizo esa red.',
	RulesUnconfirmed:
		'No se confirmó con las fuentes propias de {network}, así que la ejecución puede diferir de la cadena en: {items}.',
	// --- Piezas que otras oraciones incluyen ---
	InCode: '{ident}',
	// --- Representación ERC-7730 ---
	DescriptorInRegistry: '{path} en el registro oficial',
	DescriptorInRegistryViaImplementation:
		'{path} en el registro oficial, vinculado a la implementación del proxy (consulta la revisión del contrato)',
	DescriptorNoneFoundNoReason: 'no se encontró ninguno',
	DescriptorNoneForAddress:
		'no se encontró ninguno: no hay descriptor para la cadena {chain} y la dirección {address}',
	DescriptorNoneUnsupportedDomain:
		'no se consultó: los descriptores solo se consultan para mensajes EIP-712 cuyo dominio tiene chainId y verifyingContract',
	RenderedWithErc20Template:
		'El registro no tiene descriptor para este contrato, pero el selector de la función es de ERC-20, así que los argumentos se muestran como una llamada ERC-20. Un selector mide solo 4 bytes: no está confirmado que este contrato se comporte como un token estándar.',
	TemplateSaysWithFields:
		'“{intent}”, con los campos de abajo: los argumentos decodificados como la función ERC-20 que indica el selector. Lo que de verdad hace la llamada lo decide el código del contrato.',
	TemplateSays:
		'“{intent}”: los argumentos decodificados como la función ERC-20 que indica el selector. Lo que de verdad hace la llamada lo decide el código del contrato.',
	DescriptorSaysWithFieldsAttested:
		'“{intent}”, con los campos de abajo. Es la versión de quien escribió el descriptor, aplicada a los argumentos de la solicitud; no sale del código del contrato, aunque un auditor en quien confías emitió una atestación del descriptor.',
	DescriptorSaysAttested:
		'“{intent}”. Es la versión de quien escribió el descriptor, aplicada a los argumentos de la solicitud; no sale del código del contrato, aunque un auditor en quien confías emitió una atestación del descriptor.',
	DescriptorSaysWithFields:
		'“{intent}”, con los campos de abajo. Es la versión de quien escribió el descriptor, aplicada a los argumentos de la solicitud; no sale del código del contrato y ningún auditor en quien confías ha emitido una atestación de él.',
	DescriptorSays:
		'“{intent}”. Es la versión de quien escribió el descriptor, aplicada a los argumentos de la solicitud; no sale del código del contrato y ningún auditor en quien confías ha emitido una atestación de él.',
	NamesShownForAddresses:
		'Los nombres y símbolos de los tokens vienen de los propios contratos de los tokens, y los nombres ENS de registros inversos comprobados en sentido directo: un contrato puede llamarse como quiera. Junto a cada nombre se muestra la dirección.',
	DescriptorAttested:
		'{auditor} emitió una atestación de este descriptor (UID {uid}): la firma corresponde al auditor, cubre el hash del descriptor tal como se visualiza aquí y no está revocada en EAS',
	NoTrustedAuditors:
		'No hay ningún auditor en tu configuración, así que no se comprobó si alguien respalda este descriptor. Toma la visualización como una vista previa: agrega la dirección de un auditor para comprobar sus atestaciones.',
	DescriptorKeyDiffers:
		'Su clave de formato es {key} y la función de la ABI verificada es {abi}: el mismo selector con otros tipos, así que el descriptor muestra estos bytes como algo que no son.',
	RenderingMisreads:
		'{path}: el motor de descriptores leyó {shown}; una decodificación estricta lee {strict}.',
	UnshownArgumentsInMessage:
		'{paths} {n|one:está en el mensaje, pero el descriptor ni lo muestra ni lo marca como oculto|many:están en el mensaje, pero el descriptor ni los muestra ni los marca como ocultos|other:están en el mensaje, pero el descriptor ni los muestra ni los marca como ocultos}.',
	UnshownArgumentsInCall:
		'{paths} {n|one:está en la llamada, pero el descriptor ni lo muestra ni lo marca como oculto|many:están en la llamada, pero el descriptor ni los muestra ni los marca como ocultos|other:están en la llamada, pero el descriptor ni los muestra ni los marca como ocultos}; los argumentos decodificados en la revisión del contrato los muestran todos.',
	CoverageButTrailing:
		'el descriptor muestra o marca como oculto cada argumento {whole:de}; {bytes|one:el byte que viene después no lo muestra|many:los {bytes} bytes que vienen después no los muestra|other:los {bytes} bytes que vienen después no los muestra} ninguna visualización',
	TrailingBytesNoRendering:
		'{bytes|one:Después de todos los argumentos que lee la visualización viene {bytes} byte de los datos de la llamada|many:Después de todos los argumentos que lee la visualización vienen {bytes} bytes de los datos de la llamada|other:Después de todos los argumentos que lee la visualización vienen {bytes} bytes de los datos de la llamada}: el código en la dirección puede leerlos, y nada aquí muestra lo que contienen.',
	CoverageComplete: 'el descriptor muestra o marca como oculto cada argumento {whole:de}',
	HiddenOnPurpose:
		'{paths}: quien escribió el descriptor marcó estos campos como nunca visibles, por considerar que no valía la pena mostrarlos.',
	// --- Tarjetas: código, código fuente, nombres, perfiles ---
	CardHasCode: '{address}: tiene código',
	CardNoCode: '{address}: no tiene código',
	HasCode: 'tiene código',
	NoCode: 'no tiene código',
	SourcesReproduced: 'código fuente reproducido aquí',
	ChannelServesSources: '{channel} ofrece código fuente verificado',
	NoVerifiedSources: 'no se encontró código fuente verificado',
	SourcesNotCheckedNoCode: 'código fuente no comprobado: no hay código en la dirección',
	SourcesNotCheckedUnreadable: 'código fuente no comprobado: no se pudo leer el código',
	SourcesNotCheckedDelegated:
		'código fuente no comprobado: es una cuenta delegada a la dirección {delegate} (su código es el designador de delegación 0xef0100…): el código fuente del delegado está en su propia tarjeta',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'no se consultó: Elume no conoce un explorador para esta red',
	ProfileAskedNoAnswerYet: 'consultado ({url}), todavía sin respuesta',
	ProfileAnswered: 'respondió ({url})',
	ProfileAskedNoUsableAnswer: 'consultado ({url}), sin una respuesta utilizable',
	ProfileAskedHttp: 'consultado ({url}), sin una respuesta utilizable: HTTP {status}',
	// --- Listas ---
	OnBlockList:
		'esta dirección está en {title}, una lista de bloqueo que publica {publisher} (entrada: {entry})',
	TokenListNamesTokenWithDecimals:
		'la lista {title} de {publisher} registra esta dirección como el token {token} ({decimals|one:{decimals} decimal|many:{decimals} decimales|other:{decimals} decimales})',
	TokenListNamesTokenWithDecimalsS:
		'la lista {title} de {publisher} registra esta dirección como el token {token} ({decimals|one:{decimals} decimal|many:{decimals} decimales|other:{decimals} decimales})',
	TokenListNamesToken:
		'la lista {title} de {publisher} registra esta dirección como el token {token}',
	TokenListNamesTokenS:
		'la lista {title} de {publisher} registra esta dirección como el token {token}',
	AllowListNames: 'la lista {title} de {publisher} registra esta dirección como {entry}',
	AllowListNamesS: 'la lista {title} de {publisher} registra esta dirección como {entry}',
	OnNoList: 'no está en ninguna de las listas consultadas',
	ListNotLoaded: 'no comprobado: no se pudo cargar {title} ({why})',
	ListNotFetchedYet: 'todavía no se descargó',
	ListNotFetchedForChain: 'no se descargó para la cadena {chain}',
	ListTooManyEntries: 'más de {n} entradas',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: supera el tamaño máximo',
	ListFileNotJson: '{file}: no es JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Resúmenes (digests) ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo:
		'los datos de la llamada (hacia {to}), {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	CoversCalldataCreation:
		'los datos de la llamada (creación de un contrato), {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	CoversCallTo:
		'la llamada {n} (hacia {to}), {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	CoversCallCreation:
		'la llamada {n} (creación de un contrato), {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	CoversTypedData: 'el mensaje estructurado',
	CoversMessage: 'el mensaje, {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	// --- Fechas ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate: '{time} ({unix}, el mayor uint{bits}: es una fecha, no “nunca”)',
	TimeNeverLargest: 'nunca (el mayor uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): en la práctica, nunca',
	TimeBeyond9999: '{n}, después del año 9999: en la práctica, nunca',
	// --- Lo que otorga una llamada, según su selector ---
	RawUnitsUnlimitedInEffect: '{n}, en la práctica sin límite de monto (2^128 unidades base o más)',
	RawUnits: '{n} unidades base',
	ExpiresEndOfBlock: 'el final del bloque en el que se fija (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At:
		'{address} (con las funciones de Permit2, pero no en la dirección oficial de Permit2)',
	DelegateScopeComet:
		'en Compound III (Comet; allow está en su extensión CometExt), un administrador puede retirar y transferir el activo base y el colateral de la cuenta, y pedir prestado a cargo de la cuenta (hasPermission de Comet).',
	DelegateScopeMorpho:
		'en Morpho Blue, una dirección autorizada puede retirar, pedir prestado y retirar colateral en nombre de la cuenta (_isSenderAuthorized de Morpho).',
	DelegateScopeAave:
		'en Aave V3, el delegado puede pedir prestado con el crédito de quien delega, hasta el monto firmado (delegación de crédito): la deuda es de quien delega.',
	DelegateScopeUnknown:
		'lo que un delegado puede hacer ahí (pedir prestado, retirar, mover posiciones) lo decide su código.',
	SetsAllowance:
		'Fija en {amount} el límite de gasto de {spender} sobre los tokens del remitente en {contract}: a partir de ahí puede transferirlos en cualquier momento, hasta que la aprobación se agote o se revoque.',
	RaisesAllowance:
		'Aumenta en {amount} el límite de gasto de {spender} sobre los tokens del remitente en {contract}: a partir de ahí puede transferirlos en cualquier momento, hasta que la aprobación se agote o se revoque.',
	ApprovesCollection:
		'Permite que {operator} transfiera todos los tokens que el remitente tiene en {contract}, ahora y más adelante, hasta que se revoque.',
	MakesOwner:
		'Convierte a {owner} en propietario de {contract}: lo que el propietario pueda hacer ahí (actualizarlo, cambiar sus parámetros, mover lo que tiene el contrato) lo decide su código.',
	PointsAtNewCode:
		'Hace que {contract} apunte a código nuevo, {code}: desde ese momento, ese código decide lo que hace {contract}.',
	MakesAdmin:
		'Convierte a {admin} en administrador de {contract}, con la facultad de actualizarlo.',
	CreditDelegation:
		'Permite que {delegatee} pida prestado hasta {amount} del activo de este token de deuda con el crédito del remitente (delegación de crédito de Aave V3, approveDelegation en {contract}, como la define DebtTokenBase de Aave): la deuda es del remitente y los activos prestados van para {delegatee}.',
	SubmitsDelegateSignature:
		'Envía la firma de {owner} que permite que {who} actúe en nombre de esa cuenta en {contract} ({function}): {scope}',
	GrantsDelegate:
		'Permite que {who} actúe en nombre del remitente en {contract} ({function}): {scope}',
	GrantsRole:
		'Le da a {who} el rol {role} en {contract}: lo que permite ese rol lo decide el código del contrato.',
	SendsRawUnits: 'Envía {n} unidades base del token en {contract} a {recipient}.',
	SetsAllowanceByPermit:
		'Fija en {amount} el límite de gasto de {spender} sobre los tokens {senders|true:del remitente|false:de {owner} (no del remitente)} en {contract}, con un permit que firmó {owner} ({usable}): a partir de ahí puede transferirlos en cualquier momento, hasta que la aprobación se agote o se revoque.',
	SetsAllowanceByDaiPermit:
		'Fija en {amount} el límite de gasto de {spender} sobre los tokens {senders|true:del remitente|false:de {owner} (no del remitente)} en {contract}, con un permit que firmó {owner} ({usable}; el permit de DAI con allowed, sin límite de monto): a partir de ahí puede transferirlos en cualquier momento, hasta que la aprobación se agote o se revoque.',
	UsableAnyTimeDai: 'se puede usar en cualquier momento: en DAI, un vencimiento 0 nunca vence',
	UsableUntil: 'se puede usar hasta el {time}',
	SelfPermit:
		'Hace que {contract} envíe el permit firmado del remitente (selfPermit) al token en {token}: el límite de gasto de {contract} sobre los tokens del remitente en ese token pasa a {amount}, hasta que se agote o se revoque.',
	SelfPermitIfNecessary:
		'Hace que {contract} envíe el permit firmado del remitente (selfPermit) al token en {token}: el límite de gasto de {contract} sobre los tokens del remitente en ese token pasa a {amount}, hasta que se agote o se revoque (IfNecessary: solo si el límite de gasto ya está por debajo de ese monto; si no, no se envía nada y el límite de gasto se queda como está).',
	Permit2Approves:
		'Permite que {spender} mueva hasta {amount} de los tokens del remitente en {token} a través de {permit2}, {until|TimeNeverLargest:vencimiento: {until}|other:con vigencia hasta el {until}}. Permit2 solo mueve un token si el remitente aprobó a Permit2 para ese token.',
	Permit2SubmitsPermit:
		'Envía a {permit2} un permit que firmó {owner} ({deadline|TimeNeverLargest:fecha límite: {deadline}|other:se puede usar hasta el {deadline}}): a partir de ahí, {spender} puede mover, de los tokens {senders|true:del remitente|false:de {owner} (no del remitente)}, {allowances}. Permit2 solo mueve un token si el propietario de los tokens aprobó a Permit2 para ese token.',
	UpToAtUntil:
		'hasta {amount} del token en {token}, {until|TimeNeverLargest:vencimiento: {until}|other:con vigencia hasta el {until}}',
	Permit2MovesUnderAllowances:
		'Hace que {permit2} mueva {moves}, con las aprobaciones que Permit2 tiene registradas para quien hace la llamada.',
	Permit2MovesBySignature:
		'Hace que {permit2} mueva {moves}, con una firma del propietario de los tokens.',
	MovesFromSender: '{amount} del token en {token}, del remitente a {to}',
	MovesFrom: '{amount} del token en {token}, de {from} a {to}',
	MovesAt: 'Mueve {what} de {from} a {to} en {contract}.',
	AmountOfTokenId: '{n} del token con ID {id}',
	TokenId: 'el token con ID {id}',
	RawUnitsOrTokenId: '{id} unidades base (o el token con ID {id})',
	BySelector:
		'{what} La función se identifica por su selector de 4 bytes como {signature}; otra función podría tener el mismo, y lo que hace lo decide el código del contrato.',
	InCallsBySelector:
		'En {path}: {what} La función se identifica por su selector de 4 bytes como {signature}; otra función podría tener el mismo, y lo que hace lo decide el código del contrato.',
	InnerCall: 'llamada interna {n} ({signature})',
	// --- La forma de la solicitud ---
	AddressIfIncluded: '{address} (si la transacción se incluye)',
	CreateAddressNoSender: 'desconocida: la solicitud no indica remitente',
	CreateAddressNoNonce: 'desconocida: depende del nonce, que la solicitud deja a la billetera',
	PlainTransferByShape:
		'No hay datos de la llamada, así que no se indica ninguna función. Si el destinatario es un contrato, su código receive o fallback se ejecuta de todos modos; esto no se comprobó.',
	CallsFunctionOn:
		'Llama a la función {selector} en {to}. La revisión del contrato, más abajo, identifica la función y decodifica sus argumentos cuando puede; la sección ERC-7730 muestra cómo los describe un descriptor, si lo hay.',
	CallsFunctionOnRecipient:
		'Llama a la función {selector} en el destinatario. La revisión del contrato, más abajo, identifica la función y decodifica sus argumentos cuando puede; la sección ERC-7730 muestra cómo los describe un descriptor, si lo hay.',
	CallWithoutSelector:
		'Los datos de la llamada miden menos de 4 bytes, así que no indican ninguna función; los recibiría el código fallback del destinatario.',
	DeploymentInitCode:
		'No hay destinatario, así que los datos de la llamada se usan como código de inicialización de un contrato nuevo. No se examinó qué hace ese contrato.',
	// --- El resumen ---
	NotReducedToItems:
		'No se reduce a los elementos del resumen: el reporte completo, más abajo, dice lo que se sabe de esto.',
	ItemsFromRequestData:
		'La simulación no lo muestra, así que los elementos de aquí son lo que indican los datos de la solicitud, no lo que muestra ejecutarla.',
	BackNotSplitPerItem:
		'La orden entrega {given|one:{given} artículo|many:{given} artículos juntos|other:{given} artículos juntos} a cambio de un solo artículo que se le paga al oferente: lo que se recibe a cambio no se reparte entre lo entregado, así que aparece en la orden de arriba y no junto a cada artículo.',
	// --- Firmas ---
	TokenHonoursPermitUnchecked:
		'No se comprobó si el contrato verificador implementa EIP-2612 tal como está especificado; lo decide su código.',
	// --- Aprobaciones que usa una ejecución ---
	OnlyLosesAssets:
		'En el estado observado, {account} solo pierde activos (sin contar el gas). Así se ve un pago o un regalo, y también una solicitud que los manda a donde el firmante no quería que fueran: revisa a dónde van.',
	AllowanceLeftNotDetermined:
		'{owner} le dio a {spender} una aprobación sobre {token} en esta ejecución, y luego {spender} movió esos tokens: no se determinó cuánto queda de esa aprobación, porque el token no responde a allowance() después de las llamadas.',
	// --- Revisiones de contratos ---
	SelectorNotInAbi:
		'El selector {selector} no está en la ABI de arriba. La llamada puede llegar a código que esta revisión no identificó (un proxy personalizado o una función fallback).',
	NotAContract:
		'El RPC no devolvió código en esta dirección en el bloque leído: por ahora ahí no se ejecuta ninguna función y los datos de la llamada son solo datos; más adelante todavía se puede desplegar código ahí. No se consultó nada más.',
	// --- Lo que la simulación no modela ---
	SafeExecViaExecTransaction:
		'Se ejecuta como si el firmante llamara a execTransaction del Safe, así que el propio código del Safe hace la llamada como en la cadena (msg.sender es el Safe; un DELEGATECALL ejecuta el código del destino en el contexto del propio Safe). El firmante ocupa el lugar de quien la ejecute: aquí tx.origin y quien llama a execTransaction son el firmante, y un guard que restringe quién puede ejecutar puede decidir distinto con otra persona. No envía ETH junto con la llamada: si quien la ejecuta lo hace, eso se suma a lo que el Safe tiene para la llamada.',
	ApprovalsAsApprovedHashes:
		'Las aprobaciones de los propietarios se pasan como firmas de hash aprobado de Safe (v = 1); la transacción real lleva sus propias firmas. Las validaciones del Safe tratan ambas igual; un guard que revise los bytes de las firmas ve aquí bytes distintos.',
	SafeExecDirect:
		'Se ejecuta como si el Safe llamara directamente al destino: msg.sender es el Safe, como en la cadena; aquí tx.origin es el Safe y no quien la ejecute. No se ejecutan las validaciones de las firmas de los propietarios y del umbral, la del nonce, las de un guard antes y después de la llamada, ni ningún reembolso de gas (gasPrice). Tampoco se ejecuta el código del propio Safe; la llamada se hace como la hacen Safe 1.3.0 y 1.4.1 (según su código fuente publicado).',
	NewContractNotExamined:
		'Su código solo se muestra por tamaño: aquí no se comprueba qué hace ni si coincide con algún código fuente publicado.',
	UserOpExecutionContext:
		'A la cuenta la llama el EntryPoint (msg.sender, como en una operación real), pero aquí tx.origin es el EntryPoint y no el bundler, y no se aplica callGasLimit.',
	RunThroughEntryPoint:
		'Se envía como lo envía un bundler: handleOps con esta sola operación, desde un bundler de reemplazo que también es su beneficiario, así que la validación del EntryPoint (firma, nonce, depósito previo, paymaster), la ejecución y postOp corren como en la cadena. Aquí el gas se cobra sin comisión base, así que las comisiones que paga son distintas; no se ejecutan otras operaciones que un bundler incluya en el mismo bundle.',
	RefusedThenRunDirectly:
		'El EntryPoint rechazó esta operación (consulta la sección Validación): enviada tal cual, no se ejecutaría, a menos que lo que falló aquí sea algo que solo aporta un bundler. Lo que se muestra es la llamada de la cuenta ejecutada directamente, sin validateUserOp, depósito previo ni paymaster: lo que haría la llamada si se ejecutara, no lo que hace enviar esta operación.',
	FailingOperationStillIncluded:
		'Cuando la llamada de la cuenta se revierte, el EntryPoint incluye la operación de todos modos y la cuenta (o su paymaster) paga igual sus comisiones; solo se deshacen los efectos de la llamada.',
	// --- Una transacción ingresada por su hash o un enlace ---
	RpcYours: 'tu RPC ({host})',
	RpcRelay: 'el relay de Elume',
	RpcPublic: 'el RPC público {host}',
	NetworkById: 'la cadena {id}',
	LinkTestnet:
		'{host} es {network}, una red de prueba que Elume no ejecuta. Sus transacciones no se buscan en ninguna otra red.',
	LinkUserOperation:
		'{host} lleva a una operación de usuario ERC-4337: su hash no es el de una transacción, y Elume todavía no busca operaciones de usuario. Para explicar el bundle que la incluyó, pega el hash de esa transacción.',
	LinkSafeTransaction:
		'{host} lleva a una transacción de Safe: su hash es propio de Safe, no el de una transacción en la cadena, y Elume todavía no busca este tipo de hash. Pega la solicitud de firma, o el hash de la transacción que la ejecutó.',
	LinkNetworkNotRun: '{host} indica la cadena {chain}, una red que Elume no ejecuta.',
	LinkNotATransaction:
		'{host} es un explorador que Elume conoce, pero esta página no es la de una transacción: pega el enlace de una sola transacción (…/tx/0x…) o su hash.',
	LinkHostUnknown:
		'El sitio del enlace, {host}, no es uno que Elume conozca: no se toma de ahí la red.',
	LinkNamesNoNetwork: 'El enlace ({host}) no indica ninguna red.',
	LinkUnknownNetwork:
		'El enlace ({host}) indica la red {name}, que Elume no conoce con ese nombre: no se toma de ahí la red.',
	TxProbing:
		'Buscando la transacción {hash} a través del relay de Elume en las {n} redes que atiende ({answered|=0:todavía no responde ninguna|one:hasta ahora respondió {answered}|many:hasta ahora respondieron {answered}|other:hasta ahora respondieron {answered}})…',
	TxFetching: 'Buscando la transacción {hash} en {network}…',
	TxNotFound:
		'No hay ninguna transacción con el hash {hash} en {network}: {rpc} respondió que no la tiene. Puede estar en otra red, puede que este nodo todavía no la haya visto, puede haberse descartado o reemplazado (eso es lo que ve un mempool, y ningún nodo lo guarda como un hecho), o puede no ser el hash de una transacción: puede ser el de una operación de usuario, el de una transacción de Safe, el de un mensaje o el de un bloque.',
	TxNotFoundMaybeUserOperation:
		'{host} también muestra operaciones de usuario ERC-4337 por su hash en sus páginas de transacciones: esta puede ser una, y Elume todavía no busca operaciones de usuario.',
	TxIsBlockHash: 'Este es el hash del bloque {block} en {network}, no el de una transacción.',
	TxNotOnRelay:
		'El relay de Elume no encontró ninguna transacción con este hash en las {n} redes que atiende ({networks}). Elige en qué red buscar: se consultará ahí, a través de sus RPC.',
	TxRelayIncomplete:
		'El relay de Elume obtuvo respuesta de {answered} de las {n} redes que atiende y no encontró ninguna transacción con este hash en ellas; no hubo respuesta de {unanswered}. Elige en qué red buscar.',
	TxOnSeveral:
		'Hay una transacción con este hash en {n} redes: {networks}. Un mismo hash sí puede estar en varias (una transacción firmada sin ID de cadena y repetida en otra red; un despliegue sin clave privada, keyless): elige cuál explicar.',
	TxLookupFailed: 'No se pudo leer la transacción {hash} en {network}: {why}',
	TxNotRequestDeposit:
		'Un depósito que la cadena hizo desde L1 (tipo {kind}): nadie lo firmó en esta cadena, así que no hay ninguna solicitud que explicar. Solo se muestra su recibo.',
	TxNotRequestSystem:
		'Una transacción que hizo la propia cadena (tipo {kind}): nadie la firmó, así que no hay ninguna solicitud que explicar. Solo se muestra su recibo.',
	TxNotRequestTempo:
		'Una transacción de Tempo (tipo 0x76: un lote de llamadas con sus propias reglas de comisión), que Elume todavía no reconstruye: solo se muestra su recibo.',
	TxNotRequestUnknown:
		'Una transacción de tipo {kind}, que Elume no reconstruye: solo se muestra su recibo.',
	TxNotRebuilt:
		'La transacción, tal como la devolvió {rpc}, no se puede reconstruir como una solicitud: {why}',
	MinedSucceeded:
		'Tuvo éxito: en el bloque {block}, transacción {position} de {count}, con fecha {time}.',
	MinedFailed:
		'Falló (se revirtió): en el bloque {block}, transacción {position} de {count}, con fecha {time}. Una transacción revertida no cambia nada salvo el nonce y el saldo del remitente (la comisión).',
	MinedReceiptUnread:
		'En el bloque {block}, transacción {position} de {count}, con fecha {time}; no se pudo leer su recibo, así que no se sabe si tuvo éxito: {why}',
	MinedPending:
		'Todavía no está en un bloque, según respondió {rpc} (el bloque más reciente que informa es {head}). Se explica como si se enviara ahora.',
	MinedFee: 'Comisión pagada: {fee} ({gas} de gas a {price} por unidad de gas).',
	MinedFeeL1:
		'Comisión pagada: {fee} ({gas} de gas a {price} por unidad de gas, más una comisión por datos de L1 de {l1}).',
	MinedConfirmations:
		'{n|=0:Ningún bloque posterior todavía|one:{n} bloque posterior|many:{n} bloques posteriores|other:{n} bloques posteriores}, contando hasta el bloque {head}.',
	MinedFrom: 'Según respondió {rpc}: la transacción y su recibo.',
	MinedSenderIsCoinbase:
		'El remitente {sender} también es quien recibe las comisiones de este bloque (el coinbase del bloque), según su encabezado.',
	MinedPre155:
		'Firmada sin ID de cadena (antes de EIP-155): es válida en cualquier red que la acepte; esta es la red donde se encontró.',
	MinedRebuilt:
		'La solicitud de abajo se reconstruye a partir de la transacción {hash} tal como la devolvió {rpc}: su remitente, destinatario, valor, datos, límite de gas y nonce, y también su lista de acceso, sus hashes de blobs y sus autorizaciones, cuando los tiene.',
	MinedArbitrumGas:
		'El límite de gas reconstruido es el de la transacción, {limit}, menos {l1} de gas que, según el recibo, se fueron a datos de L1: lo que quedó para la ejecución.',
	MinedBundle:
		'Esta transacción es un bundle de {n|one:{n} operación de usuario|many:{n} operaciones de usuario|other:{n} operaciones de usuario} (handleOps de ERC-4337): lo que se explica abajo es la llamada del bundler. Para explicar una operación hace falta su propia solicitud; todavía no se puede buscar una operación por su hash.',
	MinedFeeNotIncluded:
		'Los saldos de la reejecución no incluyen la comisión: la comisión pagada es la del recibo.',
	MinedFeeNotIncludedBlob:
		'Los saldos de la reejecución no incluyen la comisión de gas (la comisión pagada es la del recibo), pero sí incluyen la comisión de blobs, que la ejecución cobra.',
	MinedLaterNotChecked:
		'Lo que dejó vigente es lo que muestra la reejecución, hecha sobre el estado de justo antes de que se confirmara; aquí no se comprueba si hoy sigue vigente.',
	MomentBeforeApplied:
		'Reejecutada justo antes de esta transacción: el estado después del bloque {parent}, con {n|one:la transacción anterior del bloque {block} ya aplicada|many:las {n} transacciones anteriores del bloque {block} ya aplicadas|other:las {n} transacciones anteriores del bloque {block} ya aplicadas}, según la traza del bloque que entregó {rpc}.',
	MomentBeforeFirst:
		'Reejecutada justo antes de esta transacción, la primera del bloque {block}: el estado después del bloque {parent}, sin nada anterior que aplicar.',
	MomentBeforeNotApplied:
		'Reejecutada al inicio del bloque {block}, no justo antes de esta transacción: no se aplica lo que {n|one:cambió la transacción anterior|many:cambiaron las {n} transacciones anteriores|other:cambiaron las {n} transacciones anteriores} de ese bloque ({why}).',
	MomentBeforeUnread: 'No se pudo leer el estado justo antes de esta transacción: {why}',
	MomentNow:
		'Reejecutada sobre el estado más reciente (bloque {block}), como si la misma llamada se enviara ahora.',
	NowPreface:
		'Esta transacción ya está confirmada (bloque {block}; en la cadena {status}). Su nonce {nonce} ya se usó, así que no se puede volver a enviar tal cual; esta ejecución ignora el nonce y solo ejecuta su llamada. Una llamada que funcionó una vez puede fallar al repetirse: una orden ya ejecutada, una firma o un nonce ya usados, una fecha límite o una hora de bloque que ya pasó.',
	NowPrefaceNext:
		'Esta transacción ya está confirmada (bloque {block}; en la cadena {status}). Su nonce {nonce} ya se usó (el siguiente del remitente es {next}), así que no se puede volver a enviar tal cual; esta ejecución ignora el nonce y solo ejecuta su llamada. Una llamada que funcionó una vez puede fallar al repetirse: una orden ya ejecutada, una firma o un nonce ya usados, una fecha límite o una hora de bloque que ya pasó.',
	NowAuthorizations:
		'{n|one:La autorización de la transacción se firmó para un nonce que ya se usó: el protocolo la omite, así que esta ejecución no la aplica, aunque la transacción original sí la aplicó.|many:Las {n} autorizaciones de la transacción se firmaron para nonces que ya se usaron: el protocolo las omite, así que esta ejecución no las aplica, aunque la transacción original sí las aplicó.|other:Las {n} autorizaciones de la transacción se firmaron para nonces que ya se usaron: el protocolo las omite, así que esta ejecución no las aplica, aunque la transacción original sí las aplicó.}',
	MinedOriginal: 'La transacción original {status} en la cadena (recibo).',
	RerunAgrees: 'La reejecución {status}, igual que la transacción en la cadena (recibo).',
	RerunNotReproduced:
		'En la cadena {chain}; aquí la reejecución {run}: la reejecución no reproduce esta transacción, así que lo que movió la reejecución no se muestra como lo que ocurrió.',
	RerunGasSame: 'Gas: {gas}, igual que en el recibo.',
	RerunGasDiffers:
		'El gas no coincide: {run} aquí, {chain} en la cadena. El estado o las reglas de aquí no son exactamente los de la cadena, así que la reejecución no es exacta.',
	RerunGasNotCompared: 'El gas no se compara con el del recibo: {why}.',
	NetworkByIdListed: 'cadena {id}',
	ListNoEntriesForChain: 'cargada, sin entradas para la red {chain}: ahí no verifica nada',
	DelegateScopeVenus:
		'en Venus, un delegado aprobado puede pedir prestado por la cuenta, con la deuda a cargo de la cuenta y los fondos para el delegado (borrowBehalf), y canjear los activos que la cuenta depositó, pagados al delegado (redeemBehalf, redeemUnderlyingBehalf): puede llevarse el colateral y dejarle la deuda a la cuenta (el código de los mercados de Venus revisa comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;

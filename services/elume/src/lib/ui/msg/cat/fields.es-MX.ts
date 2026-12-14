/**
 * Mensajes del núcleo, campos (posición del estado, procedencia de la ABI, listas, elementos de
 * un plan, vigencia), en español de México. Mismo sentido que la plantilla del núcleo, mismos
 * slots; ningún artículo pegado a un valor ("del bloque {block}", "en la red {chain}"). Los
 * valores {channel} pueden ser "el servicio" (BasisTheChannel), por eso van como sujeto ("la ABI
 * que entrega {channel}"), nunca después de "de" o "a". Se esparce en `ES_MX` (`../es-MX.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_FIELDS = {
	StatePosFirst:
		'justo antes de la primera transacción (índice 0) del bloque {block}: el estado después del bloque {parent} ({hash})',
	StatePosApplied:
		'justo antes de la transacción n.º {nth} (índice {index}) del bloque {block}: el estado después del bloque {parent} ({hash}), con {index|one:la transacción anterior del bloque ya aplicada|many:las {index} transacciones anteriores del bloque ya aplicadas|other:las {index} transacciones anteriores del bloque ya aplicadas}',
	StatePosNotApplied:
		'el estado después del bloque {parent} ({hash}), sin {index|one:la transacción anterior|many:las {index} transacciones anteriores|other:las {index} transacciones anteriores} del bloque {block} (la transacción n.º {nth}, índice {index})',
	StatePosRunIn:
		'el estado después del bloque {parent} ({hash}), con la ejecución dentro del bloque {block}',
	StatePosAfter: 'el estado después del bloque {parent} ({hash})',
	AbiNamesReproduced:
		'Los nombres de la función y de los parámetros vienen de la ABI del código fuente que entrega {channel}, compilado aquí y que coincide con el código en la cadena, no de un descriptor de Clear Signing.',
	AbiNamesReproducedVia:
		'Los nombres de la función y de los parámetros vienen de la ABI (la de su implementación, {implementation}) del código fuente que entrega {channel}, compilado aquí y que coincide con el código en la cadena, no de un descriptor de Clear Signing.',
	AbiNamesChannel:
		'Los nombres de la función y de los parámetros vienen de la ABI que entrega {channel}, tomada tal como la da {channel} (sin compilar aquí), no de un descriptor de Clear Signing.',
	AbiNamesChannelVia:
		'Los nombres de la función y de los parámetros vienen de la ABI (la de su implementación, {implementation}) que entrega {channel}, tomada tal como la da {channel} (sin compilar aquí), no de un descriptor de Clear Signing.',
	AbiTypesFromDatabase:
		'Los tipos de la función vienen de una base de datos de firmas (4byte) que coincide con el selector: no hay nombres de parámetros, y otra función puede tener el mismo selector.',
	AbiFromListedCode:
		'La función viene de la firma publicada de un contrato que Elume tiene listado, y el código que hay aquí coincide con el que Elume tiene registrado para ese contrato.',
	AbiNotDecodedBecause: 'La llamada no se decodifica: {why}.',
	NotDecodedCheckRunning: 'la comprobación del contrato sigue en curso',
	NotDecodedNoChain: 'no hay una red en la cual buscar el contrato',
	NotCheckedNoChain: 'no hay una red en la cual buscar',
	SourcesNotCheckedBecause: 'código fuente sin comprobar: {why}',
	NotCheckedNoCode: 'no hay código en la dirección',
	NotCheckedUnreadable: 'no se pudo leer el código',
	NotCheckedDelegated:
		'una cuenta delegada a la dirección {delegate} (su código es el designador de delegación 0xef0100…): el código fuente del delegado está en la tarjeta de esa dirección',
	NoDescriptorNoCode:
		'la dirección no tiene código en el bloque leído: ahí no se ejecuta ninguna función, así que ningún descriptor lee la llamada',
	NoDescriptorNoneRegistered: 'no hay ningún descriptor registrado para este contrato',
	ReportScope:
		'Esto es una clasificación, no una revisión de seguridad. Identifica qué tipo de firma se pide, qué contiene la solicitud al pie de la letra, de dónde vienen el código fuente y la ABI del código al que se llama, cuáles son los argumentos de la llamada según esa ABI, cómo describe la solicitud un descriptor ERC-7730 cuando el registro tiene uno, y qué cambia al ejecutarla sobre el estado actual cuando se puede simular. Una simulación muestra el estado de ese bloque, no el que tendrá la cadena cuando se incluya la solicitud, así que una lista de riesgos vacía no significa que no haya riesgos.',
	ListLicenceNoneStated: 'no indica ninguna',
	ListLicenceNotStated: 'sin indicar',
	ListNoteFileNoLicence: 'el archivo de la lista no indica ninguna licencia',
	ListNoteRepoNoLicence: 'el repositorio no indica ninguna licencia',
	ListNoteOfacNightly:
		'se genera cada noche a partir de la lista del Departamento del Tesoro de EE. UU.',
	ListNoteFrozenSince: 'el archivo de direcciones no se actualiza desde {month}',
	ListNoteUserAdded: 'agregada en tu configuración',
	ListNoneEnabled: 'no hay ninguna lista activada',
	ListsNoneOfLoaded: 'no está en ninguna de las listas cargadas; sin comprobar: {missing}',
	ListCouldNotLoad: 'no se pudo cargar {title} ({why})',
	BasisTheChannel: 'el servicio',
	BasisCanonicalAddress:
		'el contrato verificador del dominio, leído en la solicitud, está en la dirección oficial de {name} (lista de Elume; aquí no se comprueba que el contrato en esta dirección y en esta red sea {name})',
	BasisSafeTargetCode:
		'el código del destino, leído en la cadena, con hash calculado aquí y encontrado entre los despliegues que publica Safe (safe-deployments, cada uno cotejado con Mainnet); la operación de la llamada se leyó en el mensaje firmado',
	BasisPrecompileTable:
		'la tabla de Elume con las reglas de cada red (simulate/chains.rs): los precompilados del fork más reciente que tiene ahí la red, los de Ethereum según las execution specs para ese fork (0x01–0x0a, BLS12-381 de EIP-2537 en 0x0b–0x11, P256VERIFY en 0x100) con los cambios propios de la red; en una red que no está en la tabla, solo los nueve originales',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'la autorización para delegar a la dirección {delegate} en la red {chain}, nonce {nonce}',
	CoversUserOperation:
		'la operación de usuario, para el EntryPoint {entry_point} en la red {chain}',
	DigestGapNoCalldata:
		'la llamada no lleva datos (una transferencia de valor simple): ERC-8213 define un Calldata Digest solo para datos de llamada que no estén vacíos',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'el valor máximo de uint{bits}',
	ArgBytes: '{n} bytes',
	ArgBytesMaybeCall:
		'{n} bytes; empiezan con {selector}, que puede ser un selector de función: puede tratarse de una llamada, que aquí no se decodifica',
	ArgBytesReadBelow: '{n} bytes; se leen abajo',
	SchemaRouterPlan: 'Plan del Universal Router: los comandos se ejecutan en orden',
	ItemParts: '{parts}',
	ItemCallTo: 'llamada a {target}',
	ItemDelegatecallTo: 'delegatecall a {target}',
	ItemStaticcallTo: 'staticcall a {target}',
	ItemTheContractItself: 'este mismo contrato',
	ItemValueWei: 'valor: {wei} wei',
	ItemNoCalldata: 'sin datos de llamada: una transferencia simple',
	ItemCalldataTooShort: '{n} bytes de datos de llamada, demasiado cortos para indicar una función',
	ItemCallsSeeSection: 'llama a {selector}; consulta la sección {section} › llamada {n}',
	ItemMayFail: 'puede fallar sin revertir el resto',
	ItemInputDecoded: 'entrada decodificada con la estructura del comando',
	ItemSubPlan:
		'un subplan de {n|one:{n} comando, numerado|many:{n} comandos, numerados|other:{n} comandos, numerados} como {number}.n',
	ItemV4Actions: 'acciones de V4: {actions}',
	ItemPositionManagerCall:
		'datos de llamada que el router envía al administrador de posiciones del router, función {selector}',
	ItemPositionManagerData:
		'datos de llamada que el router envía al administrador de posiciones del router',
	ItemNotInterpreted: 'sin interpretar',
	ItemDoesNotDecode: 'la entrada no se puede decodificar',
	RowWarnAddressName: 'No se pudo obtener el nombre de la dirección',
	RowWarnToken: 'No se pudo identificar el token',
	RowWarnChain: 'No se pudo obtener la información de la red',
	RowWarnTimestamp: 'No se pudo interpretar el valor de la marca de tiempo',
	RowWarnNftCollection: 'No se pudo obtener el nombre de la colección de NFT',
	RowWarnBlockTimestamp: 'No se pudo obtener la marca de tiempo del bloque',
	UntilAllowanceSpentOrRevoked: 'hasta que la aprobación se agote o se revoque',
	UntilRevoked: 'hasta que se revoque',
	UntilSpentOrRevoked: 'hasta que se agote o se revoque',
	UntilAllowanceDoesNotExpire: 'la aprobación en sí no vence',
	UntilAnyTime: 'en cualquier momento',
	UntilNowAndLater: 'ahora y más adelante',
	UntilRevokedBy:
		'{whose|AccountYours:hasta que revoques la aprobación|AccountTheSenders:hasta que el remitente revoque la aprobación|other:hasta que el Safe revoque la aprobación}',
	ExplorerNotKnown: 'Elume no conoce ningún explorador para esta red',
	NotStated: 'sin indicar',
	ChainSkippedFormat:
		'el formato no es uno que Elume interprete, o no se pudo calcular su resumen (digest)',
	ChainSkippedNoSigner:
		'la solicitud no indica quién la firma, y estas lecturas son sobre el estado de esa cuenta',
	ChainSkippedNoChain:
		'la solicitud no indica ninguna red: escribe un ID de red arriba y vuelve a analizarla',
	CreateByTheTransaction: 'CREATE ejecutado por la propia transacción, desde {creator}',
	CreateBy: 'CREATE ejecutado por {creator}',
	Create2By: 'CREATE2 ejecutado por {creator}, salt {salt}',
	CreationHow: '{scheme}; init code de {n} bytes, keccak {hash}',
	CreationHowSends: '{scheme}; init code de {n} bytes, keccak {hash}; envía {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;

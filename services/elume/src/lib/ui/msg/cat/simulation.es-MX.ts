/**
 * Mensajes del núcleo, simulación: la plantilla en español de México de cada id. Se esparce en
 * `ES_MX` (`../es-MX.ts`), cuyo `satisfies Templates` asegura que cada id tenga texto. Este archivo
 * es solo del autor de la localidad es-MX (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_SIMULATION = {
	RunOutcomeReverts: 'revierte: {reason}',
	RunOutcomeHalts: 'se detiene ({reason}) y consume todo su gas',
	RunOutcomeRefused: 'se rechaza antes de ejecutarse: {reason}',
	RunOutcomeApproximated: '{outcome} (en la aproximación)',
	ThroughEntryPointSucceeds:
		'handleOps la ejecuta: la validación pasa (la de la cuenta y la de cualquier paymaster, con las firmas propias de la operación) y la llamada de la cuenta tiene éxito',
	ThroughEntryPointReverts:
		'handleOps la ejecuta: la validación pasa, pero la llamada de la cuenta revierte',
	ThroughEntryPointRevertsBecause:
		'handleOps la ejecuta: la validación pasa, pero la llamada de la cuenta revierte: {reason}',
	OperationCallFails:
		'El EntryPoint la valida, así que se incluye y paga sus comisiones, pero la llamada de la cuenta revierte: sus efectos se deshacen.',
	OperationCallFailsBecause:
		'El EntryPoint la valida, así que se incluye y paga sus comisiones, pero la llamada de la cuenta revierte ({reason}): sus efectos se deshacen.',
	ValidationFailsHere:
		'aquí falla: {why}. La llamada de la cuenta, abajo, se ejecuta sin ella, como aproximación (una validación puede fallar aquí por falta de algo que aporta el bundler: un paymaster, fondos, un agregador)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:vacío|one:{n} elemento|many:{n} elementos|other:{n} elementos}',
	SimBlockUnread: 'no se pudo leer el bloque {block}: {why}',
	SimLatestBlockUnread: 'no se pudo leer el bloque más reciente: {why}',
	SimTheBlockUnread: 'no se pudo leer el bloque: {why}',
	SimParentBlockUnread: 'no se pudo leer el bloque anterior: {why}',
	SimNotRun: 'no se ejecutó',
	SimTooManyRounds:
		'después de {n} rondas de lecturas todavía necesitaba más estado, así que está incompleta; las llamadas leen demasiado estado para simularlas aquí',
	SimTooManyReads:
		'necesita más de {n} lecturas de estado, así que está incompleta; es demasiado para simularlo aquí',
	RpcAnsweredNotJson: '{method} respondió algo que no es JSON',
	RpcAnsweredNull: '{method} respondió null: el nodo no lo tiene',
	FieldNotHexQuantity: '{what} no es una cantidad hexadecimal',
	FieldTooLarge: '{what} es demasiado grande',
	FieldNotNBytes: '{what} no tiene {n} bytes',
	SimCodeNotHex: 'el código no está en hexadecimal',
	SimStorageWordTooLong: 'una palabra de almacenamiento ocupa más de 32 bytes',
	SimBlockHashOutOfRange:
		'el bloque {block} está fuera de los 256 bloques que BLOCKHASH puede leer',
	SimAncestorNotChained: 'un bloque anterior no se encadena con el bloque fijado',
	TraceNotAddress: '{key} en la traza no es una dirección',
	TraceNotHex: '{v} en la traza no está en hexadecimal',
	TraceLongerThanWord: '{v} en la traza ocupa más de una palabra',
	TraceNonceNotCount: 'un nonce de la traza no es un número entero',
	TraceCodeNotHex: 'el código de la traza no está en hexadecimal',
	TraceStorageNotString: 'un valor de almacenamiento de la traza no es una cadena de texto',
	TraceTxIndex: 'la transacción {k}',
	TraceTxIndexHash: 'la transacción {k} ({hash})',
	TraceTxNotTraced: 'el nodo no pudo generar la traza de {tx}: {err}',
	TraceNotPrestateDiff: 'la traza de {tx} no es un prestate diff',
	TraceInconsistentAccount:
		'la traza no es coherente: en {tx}, la cuenta {key} parte de un estado distinto del que dejaron las transacciones anteriores',
	TraceInconsistentSlot:
		'la traza no es coherente: en {tx}, la posición {slot} de la cuenta {key} parte de un valor distinto del que dejaron las transacciones anteriores',
	TraceNodeDidNotTrace: 'el nodo no generó la traza del bloque ({why})',
	TraceNotList: 'la traza del bloque no es una lista',
	TraceIndexTooLarge: 'el índice es demasiado grande',
	TraceTooShort:
		'la traza del bloque tiene {n|one:{n} transacción|many:{n} transacciones|other:{n} transacciones}, ninguna en el índice {index}',
	TraceOtherTxAtIndex: 'la traza del bloque tiene {hash} en el índice {index}, no esta transacción',
	PosTxOnOtherChain: 'la transacción {hash} está en la cadena {chain}, no en la cadena {asked}',
	PosTxUnread: 'no se pudo leer la transacción {hash} en la cadena {chain}: {why}',
	PosTxBlockHashNot32: 'el hash del bloque de la transacción no tiene 32 bytes',
	PosTxNotInBlockYet: 'la transacción {hash} todavía no está en un bloque',
	PosTxBlockUnread: 'no se pudo leer el bloque de la transacción: {why}',
	PosTxBlockNotRead: 'el bloque de la transacción no es el bloque que se leyó',
	PosTxBlockNumberMismatch: 'el número de bloque de la transacción no es el de su bloque',
	PositionJustBefore:
		'justo antes de la transacción {tx}, la n.º {nth} (índice {index}) del bloque {block}: el estado después del bloque {parent}, con las transacciones anteriores del bloque aplicadas',
	PositionJustBeforeOnChain:
		'justo antes de la transacción {tx}, la n.º {nth} (índice {index}) del bloque {block} en la cadena {chain}: el estado después del bloque {parent}, con las transacciones anteriores del bloque aplicadas',
	PositionBlockStart:
		'el estado después del bloque {parent}, no justo antes de la transacción {tx} (la n.º {nth}, índice {index}, del bloque {block}): sin {index|one:la transacción anterior|many:las {index} transacciones anteriores|other:las {index} transacciones anteriores} de ese bloque',
	PositionBlockStartOnChain:
		'el estado después del bloque {parent} en la cadena {chain}, no justo antes de la transacción {tx} (la n.º {nth}, índice {index}, del bloque {block}): sin {index|one:la transacción anterior|many:las {index} transacciones anteriores|other:las {index} transacciones anteriores} de ese bloque',
	StateReadAtPosition:
		'{heading}; el estado del bloque {block} (hash {hash}), tal como lo devolvió {rpc} (sin prueba); cada lectura está fijada a ese hash',
	StateReadAtBlock:
		'bloque {block} (hash {hash}), tal como lo devolvió {rpc} (sin prueba); cada lectura está fijada a ese hash',
	EarlierApplied:
		'lo que {n|one:cambió la transacción anterior|many:cambiaron las {n} transacciones anteriores|other:cambiaron las {n} transacciones anteriores} (cuentas: {accounts}; posiciones de almacenamiento: {slots}), aplicado sobre ese estado: tomado de la propia traza del bloque {block} que generó el nodo (debug_traceBlockByHash, prestateTracer), y el estado inicial de cada transacción se cotejó con lo que dejaron las anteriores; aquí no se ejecuta',
	RoundsPlain:
		'tras {n|one:{n} ronda|many:{n} rondas|other:{n} rondas} de lecturas ({reads|one:{reads} dato de estado|many:{reads} datos de estado|other:{reads} datos de estado})',
	RoundsListed:
		'tras {n|one:{n} ronda|many:{n} rondas|other:{n} rondas} de lecturas ({reads|one:{reads} dato de estado|many:{reads} datos de estado|other:{reads} datos de estado}; {listed|one:{listed} se leyó primero porque lo nombraba|many:{listed} se leyeron primero porque los nombraba|other:{listed} se leyeron primero porque los nombraba} una lista de acceso para las llamadas; para obtener esa lista, las llamadas se enviaron solo a {by}, nunca a un RPC público)',
	RoundsHinted:
		'tras {n|one:{n} ronda|many:{n} rondas|other:{n} rondas} de lecturas ({reads|one:{reads} dato de estado|many:{reads} datos de estado|other:{reads} datos de estado}; {hinted|one:{hinted} se leyó por adelantado porque la solicitud lo nombra|many:{hinted} se leyeron por adelantado porque la solicitud los nombra|other:{hinted} se leyeron por adelantado porque la solicitud los nombra})',
	RoundsListedHinted:
		'tras {n|one:{n} ronda|many:{n} rondas|other:{n} rondas} de lecturas ({reads|one:{reads} dato de estado|many:{reads} datos de estado|other:{reads} datos de estado}; {listed|one:{listed} se leyó primero porque lo nombraba|many:{listed} se leyeron primero porque los nombraba|other:{listed} se leyeron primero porque los nombraba} una lista de acceso para las llamadas; para obtener esa lista, las llamadas se enviaron solo a {by}, nunca a un RPC público; {hinted|one:{hinted} se leyó por adelantado porque la solicitud lo nombra|many:{hinted} se leyeron por adelantado porque la solicitud los nombra|other:{hinted} se leyeron por adelantado porque la solicitud los nombra})',
	YourRpcOrElumes: 'tu RPC o el de Elume',
	RunInBlock: 'bloque {run}, sobre el estado después del bloque {state} ({time}), {rounds}',
	RunInBlockHeader:
		'bloque {run}, con su propio encabezado (hora, límite de gas, destinatario de las comisiones), sobre {state}, {rounds}',
	TimeSameSecond: 'se supone que su hora es el mismo segundo que la de ese bloque',
	TimeSecondsAfter:
		'se supone que su hora es {n|one:{n} segundo|many:{n} segundos|other:{n} segundos} después de ese bloque',
	StateEarlierApplied: 'el estado con las transacciones anteriores del bloque aplicadas',
	StateEarlierNotApplied:
		'el estado después del bloque {block}, sin aplicar las transacciones anteriores del bloque',
	AnRpc: 'un RPC',
	ChainNotRead: '{reason^}. Se prefiere no mostrar nada antes que una respuesta parcial.',
	InconclusiveNoEffects:
		'{reason^}. No se puede mostrar si tendría éxito o fallaría, así que no se muestra ningún efecto.',
	InconclusiveUserOpCallFails:
		'la llamada de la cuenta falla en esta aproximación, pero su validación (validateUserOp) no se ejecutó, y una cuenta puede depender de un estado que fija su validación: en operaciones de muestra de mainnet, cuentas así fallaron aquí aunque sus operaciones reales tuvieron éxito',
	InconclusiveFactoryCallFails:
		'la llamada de la fábrica falla en esta aproximación (un EntryPoint real rechazaría la operación, AA13), pero se ejecutó sin el límite de gas de verificación de la operación y antes de cualquier validación, así que esto no muestra que la operación falle',
	FactoryReturnedNoAddress:
		'la fábrica no devolvió ninguna dirección, cuando el EntryPoint espera la del remitente {sender} (AA13 o AA14 en la cadena, si la fábrica se comporta igual ahí)',
	FactoryReturnedOther:
		'la fábrica devolvió {returned}, no la del remitente {sender}: un EntryPoint real rechaza eso (AA14), si la fábrica se comporta igual ahí',
	FactoryCreatedNone:
		'en esta ejecución, la fábrica no creó ninguna cuenta en la dirección del remitente {sender}: puede que la cuenta ya exista (en ese caso un EntryPoint real rechaza la operación, AA10), o que la fábrica la despliegue de otra forma',
	FactoryCreatedNoCode:
		'la fábrica creó al remitente {sender} sin código: un EntryPoint real rechaza eso (AA15)',
	NonceNotCurrent:
		'el nonce {n} de la solicitud no es el nonce actual del remitente (según lo informa el RPC): la transacción solo se puede ejecutar después de las otras transacciones del remitente, o nunca si el nonce {n} ya se usó, así que la simulación no corre sobre el estado que encontrará la transacción',
	AtSenderCurrentNonce: '{address} (con el nonce actual del remitente)',
	CallDoesNotSucceed: 'La llamada {n} no tiene éxito (consulta los hechos).',
	RequestDoesNotSucceed: 'La solicitud no tiene éxito (consulta los hechos).',
	BatchAtomicRevertsWhole:
		'el lote es atómico, así que se revierte completo: ninguna de sus llamadas surte efecto',
	BatchTakenAsAtomic:
		'se toma como atómico, así que no se muestra que nada surta efecto (la solicitud no lo dice)',
	BatchAtomicityNotStatedRun:
		'La solicitud no dice si el lote debe ser atómico. Si se ejecuta sin atomicidad, las llamadas anteriores a la que falla surtirían efecto, y las posteriores todavía podrían enviarse.',
	BatchNotAtomicCallsAfter:
		'El lote no es atómico: las llamadas anteriores a la llamada {n} surten efecto (se muestran), y si la billetera envía las posteriores depende de la billetera; esas no se simulan.',
	SafeExecutionRevertsWhole:
		'la ejecución del Safe se revierte completa (safeTxGas y gasPrice están en 0, como lo establecen Safe 1.3.0 y 1.4.1: GS013; los Safe más antiguos pueden ser distintos): no surte ningún efecto, y el nonce queda sin usar',
	SafeMarksFailed:
		'el Safe marca la transacción como fallida (ExecutionFailure): los efectos de la llamada se deshacen, pero el nonce queda usado y cualquier reembolso de gas se paga de todos modos',
	SimulationCannotPromise:
		'La cadena puede cambiar antes de que se incluya la solicitud (saldos, precios, límites de gasto, otras transacciones antes), así que el resultado puede ser distinto aunque cada número de arriba sea exacto para el estado sobre el que se ejecutó.',
	EventsAreTokensOwn:
		'Los eventos de un token son los que su contrato decidió emitir, y balanceOf, symbol() y decimals() también son su propio código: un contrato puede emitir o responder cualquier cosa. Los cambios en la moneda nativa salen del propio estado simulado.',
	BalancesUnchanged:
		'sin cambios para {account}: en esta ejecución no cambia ni su saldo nativo ni ningún saldo de token que se leyó (cada token que nombra un evento de la ejecución)',
	EventsDifferByRounding:
		'{token}: los eventos informan {reported} para {holder}, y su balanceOf cambia en {read} (una diferencia de {diff}, {units|one:{units} unidad base|many:{units} unidades base|other:{units} unidades base}): es el redondeo de un token que guarda los saldos como participaciones.',
	EventsDisagreeWithBalance:
		'{token}: los eventos informan {reported} para {holder}, y su balanceOf cambia en {read}. Así se comportan los tokens con comisión por transferencia y los de rebase; también un contrato que emite eventos que no corresponden a lo que hace. Los cambios observados usan balanceOf.',
	BalanceOfUnanswered:
		'El balanceOf del token {token} para {holder} no responde con una sola palabra, así que sus eventos no se pueden comparar con su estado; de este token solo se muestran los eventos.',
	KnownByAllowanceRead: 'allowance() leído después de las llamadas',
	KnownByApprovalEventOnly: 'solo el evento Approval: allowance() no respondió',
	KnownByOperatorRead: 'isApprovedForAll() leído después de las llamadas',
	KnownByOperatorEventOnly: 'solo el evento ApprovalForAll',
	KnownByPermit2Read: 'allowance() de Permit2 leído después de las llamadas',
	KnownByPermit2EventOnly: 'solo el evento de Permit2: su allowance() no respondió',
	MayTransferNft:
		'{approved} puede transferir el token #{id} de la colección {token} (según el evento Approval).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'sin límite (el valor máximo de uint256)',
	MoveUnlimitedUint160: 'sin límite (el valor máximo de uint160)',
	MoveUnlimitedInEffect: '{amount}: sin límite en la práctica (2^128 unidades base o más)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf: '{n} del #{id}',
	MovePermit2Until:
		'{amount}{until|TimeNeverLargest:; vencimiento: {until}|other:, hasta el {until}}',
	MoveAllGranted: 'todos los tokens: aprobado',
	MoveAllRevoked: 'todos los tokens: revocado',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'tokens del contrato {token}',
	MoveAssetNftOf: 'NFT de la colección {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: '{event}, emitido por {emitter}',
	RowControlEventBefore: '{event}, emitido por {emitter}; antes: {before}',
	RowControlEventAfter: '{event}, emitido por {emitter}; después: {after}',
	RowControlEventBeforeAfter: '{event}, emitido por {emitter}; antes: {before}; después: {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'el estado del bloque {block} ({hash}), tal como lo devolvió {rpc}',
	StateOfBlockAsReturned: 'el estado del bloque {block} ({hash}), tal como lo devolvió {rpc}',
	StateJustBeforeFirst:
		'el estado justo antes de la transacción {tx}, la primera del bloque {block}: {base}',
	StateJustBeforeApplied:
		'el estado justo antes de la transacción {tx} en el bloque {block}: {base}, con lo que {n|one:cambió la transacción anterior|many:cambiaron las {n} transacciones anteriores|other:cambiaron las {n} transacciones anteriores}, tomado de la traza del bloque que generó el nodo',
	StateAtBlockStart:
		'el estado al inicio del bloque {block}, no justo antes de la transacción {tx}: {base}, sin {n|one:la transacción anterior|many:las {n} transacciones anteriores|other:las {n} transacciones anteriores}',
	SafeHashDiffers:
		'El Safe calcula {computed} para esta transacción; lo que se firma es {signed}. Una firma sobre eso no autoriza esta transacción en este Safe (difiere su dominio, su cadena o su versión).',
	SafeNonceUsed:
		'El Safe está en el nonce {nonce}; el nonce {tx_nonce} de esta transacción ya se usó, así que nunca se podrá ejecutar.',
	SafeTooFewOwners:
		'El Safe necesita {threshold|one:{threshold} aprobación|many:{threshold} aprobaciones|other:{threshold} aprobaciones} y tiene {owners|one:{owners} propietario|many:{owners} propietarios|other:{owners} propietarios}.',
	OwnersThreshold:
		'{threshold|one:debe aprobar {threshold}|many:deben aprobar {threshold}|other:deben aprobar {threshold}} de {owners|one:{owners} propietario|many:{owners} propietarios|other:{owners} propietarios}: {list}',
	OwnersThresholdVersion:
		'{threshold|one:debe aprobar {threshold}|many:deben aprobar {threshold}|other:deben aprobar {threshold}} de {owners|one:{owners} propietario|many:{owners} propietarios|other:{owners} propietarios} (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, el firmante, en lugar de quien la ejecute; es propietario, así que su propia aprobación cuenta al enviar la transacción',
	ExecutorNotOwner:
		'{executor}, el firmante, en lugar de quien la ejecute; no es propietario de este Safe',
	SignerNotAnOwner:
		'{executor} no está entre los propietarios del Safe, así que una firma suya no cuenta para el umbral. En su lugar, la ejecución de abajo supone que aprueban {n|one:{n} propietario|many:{n} propietarios|other:{n} propietarios}.',
	NoOtherApprovalNeeded:
		'no hace falta ninguna otra aprobación: el umbral es 1 y el firmante es propietario',
	ApprovalsAssumed:
		'La ejecución supone que {owners} aprueban exactamente esta transacción (su hash, es decir, el hash que se firma): se escribe en los approvedHashes del Safe para ella, y no se cambia nada más del Safe (un Safe que borra una aprobación al usarla también lo hace aquí; esas escrituras no se muestran como cambios). Sin suficientes aprobaciones, el Safe no la ejecuta en absoluto. Qué propietarios aprueben no cambia lo que hace, salvo que un guard revise quiénes son.',
	SafeNonceNext: '{nonce}, el siguiente del Safe: se puede ejecutar ya',
	EarlierSafeTxsAssumed:
		'El Safe está en el nonce {nonce}; el de esta transacción es {n} mayor, así que antes {n|one:debe ejecutarse la transacción|many:deben ejecutarse las {n} transacciones|other:deben ejecutarse las {n} transacciones} en cola. La ejecución pone el nonce del Safe en el de esta y no supone nada más: lo que cambie la cola no se simula.',
	GuardNoneByVersion: 'ninguno: esta versión de Safe no tiene guards',
	GuardRuns:
		'{guard}: sus comprobaciones antes y después de la llamada se ejecutan en esta simulación',
	GuardNoneSet: 'no hay ninguno configurado',
	GuardNotRead:
		'no se leyó (getStorageAt no respondió); si hay un guard, de todos modos se ejecuta en esta simulación',
	SafeExecutesCallFails:
		'El Safe marca la transacción como fallida (ExecutionFailure): los efectos de la llamada se deshacen, pero el nonce queda usado y cualquier reembolso de gas se paga de todos modos (se muestra abajo).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (no es uno de los errores propios del Safe: puede que lo haya rechazado su guard o la propia llamada)',
	SafeWouldNotExecute:
		'execTransaction revierte con {why}. No surte ningún efecto y el nonce queda sin usar; no se muestra ningún efecto.',
	SafeExecutionFailsHere:
		'execTransaction revierte con {why}, tal como se ejecuta aquí: ejecutada por el firmante, sin enviar ETH junto con ella (execTransaction es payable, y el ETH que envía quien la ejecuta es del Safe para la llamada), sobre este estado. Otro ejecutor, ETH enviado junto con ella, más gas o un estado posterior pueden hacer que tenga éxito; no se muestra que pase nada.',
	SafeRefusedNothingSimulated: '{why} No se simuló nada y no se muestra ningún efecto.',
	NothingSimulated: ' No se simuló nada y no se muestra ningún efecto.',
	RevocationAssumed:
		'La solicitud no trae ninguna autorización firmada, así que la ejecución supone que el remitente la firma, para esta cadena, con el siguiente nonce de la cuenta: una autorización a la dirección cero borra la delegación de la cuenta, y desde ese momento la cuenta no ejecuta ningún código. Con un nonce o una cadena equivocados, la delegación queda como estaba.',
	SafeRefundAtZeroGasPrice:
		'Esta transacción fija un precio del gas, así que el Safe paga un reembolso de gas, y su código para eso se ejecuta aquí. Pero GASPRICE da 0 en esta simulación: un reembolso en ETH (que se paga al menor entre el precio del gas firmado y el de la transacción) aquí no paga nada y se muestra por debajo de lo real; un reembolso en un token de gas se paga como en la cadena.',
	DelegatecallEmulated:
		'El código del destino se ejecuta como el Safe (su dirección, su almacenamiento y su saldo) llamando al Safe con ese código en lugar del suyo, solo para esta llamada. En qué difiere de la ejecución real: quien llama, según ve el código, es el firmante, en lugar de quien la ejecute; el propio código del Safe, leído desde dentro de la llamada (EXTCODESIZE, EXTCODECOPY de su propia dirección), aquí es el del destino y en la cadena es el del proxy del Safe; y las comprobaciones, el guard y el reembolso del Safe alrededor de la llamada no se ejecutan.',
	SafeRefundNotSimulated:
		'Esta transacción fija un precio del gas, así que al ejecutarla el Safe también paga un reembolso de gas (su mínimo y su destinatario están arriba, en la sección de la firma); ese pago no está entre los cambios que se muestran aquí.',
	AccountDeploymentApproximated:
		'{caller} llama a la fábrica con sus datos; se toma como el SenderCreator del EntryPoint (su primer contrato; comprobado en Ethereum Mainnet para los EntryPoint canónicos, no en otras cadenas), así que tx.origin es ese contrato y no se aplica ningún límite de gas de verificación. Al resultado se le aplican las comprobaciones propias del EntryPoint (el remitente todavía no debe existir, y la fábrica debe crearlo y devolver su dirección); una ejecución que incumple alguna es no concluyente, no una falla.',
	AccountDeploymentApproximatedUnnamed:
		'Un contrato llama a la fábrica con sus datos; se toma como el SenderCreator del EntryPoint (su primer contrato; comprobado en Ethereum Mainnet para los EntryPoint canónicos, no en otras cadenas), así que tx.origin es ese contrato y no se aplica ningún límite de gas de verificación. Al resultado se le aplican las comprobaciones propias del EntryPoint (el remitente todavía no debe existir, y la fábrica debe crearlo y devolver su dirección); una ejecución que incumple alguna es no concluyente, no una falla.',
	ExecuteUserOpCalled:
		'El callData empieza con executeUserOp, así que se llama a la cuenta con la operación completa y su hash, calculado aquí como lo hace el EntryPoint; su campo de firma es el de la solicitud (vacío en una operación que todavía no se firma).',
	ValidationNotRun:
		'No se ejecutan el validateUserOp de la cuenta (firma, nonce) ni su depósito previo al EntryPoint, ni ningún paymaster: el depósito previo es un cambio de saldo que no se muestra, y una operación que no pasa la validación nunca se ejecuta.',
	BalancesTruncated:
		'Hubo movimientos para más titulares de tokens que las {n} lecturas de balanceOf que hace una simulación; los demás solo se muestran por sus eventos.',
	AddressPublishedOf: '{address} (la dirección publicada de {name})',
	OwnersAdded: 'agrega a {owners}',
	OwnersRemoved: 'quita a {owners}',
	OwnersCountChanges: 'de {from} a {to} propietarios',
	ThresholdChanges: 'de {from} a {to} aprobaciones de propietarios',
	ModulesEnabled:
		'habilita {modules}: un módulo puede ejecutar cualquier transacción desde el Safe sin la aprobación de los propietarios',
	ModulesDisabled: 'deshabilita {modules}',
	ModulesDuringRun:
		'habilita {modules} y {n|one:lo vuelve|many:los vuelve|other:los vuelve} a deshabilitar antes del final (eventos EnabledModule y DisabledModule del Safe): mientras se ejecuta esta transacción, {n|one:puede|many:pueden|other:pueden} actuar en nombre del Safe sin la aprobación de los propietarios; después, ya no',
	GuardChanges:
		'de {from} a {to}: un guard revisa cada transacción que ejecutan los propietarios, antes y después de que se ejecute, y puede rechazarla',
	FallbackHandlerChanges:
		'de {from} a {to}: el contrato que responde las llamadas que el propio Safe no implementa (entre ellas, las validaciones de firmas EIP-1271)',
	SingletonAtPublished: '{address} ({name}, en su dirección publicada)',
	SafeImplementationToSingleton:
		'de {from} a {to}: su código es el de {name}, según su hash. Desde ese momento el Safe ejecuta esa versión del código propio de Safe; sus propietarios, su umbral y sus módulos quedan como dice su almacenamiento.',
	SafeImplementationChanges:
		'La posición 0 (slot 0), donde un proxy de Safe guarda su implementación, pasa de {from} a {to}: desde ese momento el Safe ejecuta el código de esa dirección, que decide quién controla el Safe y lo que tiene. {what}',
	NewCodeNotSingleton:
		'Su código es el de {name}, que no es un singleton de Safe: el Safe ya no funcionaría como un Safe.',
	NewCodeNone:
		'Esa dirección no tiene código: desde ese momento el Safe no ejecutaría nada, y las llamadas a él no harían nada.',
	NewCodeUnknown:
		'Su código ({bytes} bytes) no es ninguno de los singletons que publica Safe (safe-deployments, por hash de código).',
	NewCodeUnread: 'No se pudo leer su código ({why}).',
	NewCodeNotRead: 'No se leyó su código.',
	SafeStateUnread:
		'No se pudo leer el estado del Safe, así que no se ejecutó su propio execTransaction: {reason}. En su lugar, la llamada se emula (más abajo): las comprobaciones del Safe no forman parte de ella.',
	NotRunAsSafe:
		'{account} no se ejecuta como un Safe: {check|SafeCheckOwners:no devuelve sus propietarios como lo hace un Safe (getOwners)|SafeCheckThreshold:no devuelve un umbral como lo hace un Safe (getThreshold)|SafeCheckNonce:no devuelve un nonce como lo hace un Safe (nonce)|SafeCheckHash:no calcula un hash de transacción como lo hace un Safe (getTransactionHash)}. En su lugar, la llamada se emula (más abajo).',
	AccountNotASafe:
		'{account} {check|SafeCheckOwners:no devuelve sus propietarios como lo hace un Safe (getOwners)|SafeCheckThreshold:no devuelve un umbral como lo hace un Safe (getThreshold)|SafeCheckNonce:no devuelve un nonce como lo hace un Safe (nonce)|SafeCheckHash:no calcula un hash de transacción como lo hace un Safe (getTransactionHash)}. Una transacción de Safe firmada para esa cuenta solo se ejecuta si es un Safe, o si funciona como uno: los efectos de abajo son la llamada emulada como si la hiciera un Safe, no una muestra de lo que ocurriría.',
	SimulationIncomplete: '{reason^}. Se prefiere no mostrar nada antes que un resultado parcial.',
	EarlierNotApplied:
		'no se aplica: a este estado le {n|one:falta la transacción anterior|many:faltan las {n} transacciones anteriores|other:faltan las {n} transacciones anteriores} del bloque {block} ({reason}); lo que {n|one:haya cambiado|many:hayan cambiado|other:hayan cambiado} no se refleja aquí',
	HandleOpsRunIncomplete: 'la ejecución no terminó ({why})',
	HandleOpsNoUserOperationEvent: 'handleOps no emitió ningún UserOperationEvent para la operación',
	EntryPointRefuses: 'el EntryPoint la rechaza: {reason}',
	EntryPointRefusesWithRevert: 'el EntryPoint la rechaza: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'el EntryPoint la rechaza: {reason} (BundlerNotAllowed: el paymaster solo acepta operaciones de los bundlers que permite, y el bundler que se usa aquí en su lugar no es uno de ellos)',
	HandleOpsReverts: 'handleOps revierte ({reason})',
	HandleOpsDidNotComplete: 'handleOps no terminó ({outcome})',
	HandleOpsDidNotRun: 'handleOps no se ejecutó',
	RevertDecodedChannel:
		'revierte: error personalizado {signature} ({selector}, tal como lo define la ABI del contrato {contract} que entrega un servicio de código fuente)',
	RevertDecodedChannelArgs:
		'revierte: error personalizado {signature} ({selector}, tal como lo define la ABI del contrato {contract} que entrega un servicio de código fuente): {args}',
	RevertDecodedReproduced:
		'revierte: error personalizado {signature} ({selector}, tal como lo define la ABI del código fuente reproducido del contrato {contract})',
	RevertDecodedReproducedArgs:
		'revierte: error personalizado {signature} ({selector}, tal como lo define la ABI del código fuente reproducido del contrato {contract}): {args}',
	DecodedCustomError:
		'{signature}: un error personalizado del contrato {contract}, tal como lo define su ABI',
	DecodedCustomErrorArgs:
		'{signature} ({args}): un error personalizado del contrato {contract}, tal como lo define su ABI',
	RevertedIn: '{address}, en la profundidad de llamada {depth} (1: el propio contrato llamado)',
	RevertedInRunning:
		'{address}, que ejecuta el código de {code}, en la profundidad de llamada {depth} (1: el propio contrato llamado)',
	RevertNoReason: 'no da ningún motivo',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom:
		'error personalizado {error} ({selector}, definido por {whose}), {bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes}',
	RevertCustom:
		'error personalizado {selector} ({bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes})',
	RevertNotAnError:
		'{bytes|one:{bytes} byte que no es|many:{bytes} bytes que no son|other:{bytes} bytes que no son} un error',
	CreatedNoCode: 'creado, sin código',
	CreatedWithCode: 'creado: {bytes} bytes de código',
	CreatedThenDestroyed:
		'destruido: se creó y luego se eliminó con su propio SELFDESTRUCT en la misma transacción',
	CreatedThenUndone: 'deshecho: se creó y luego una llamada superior lo revirtió',
	NotCreatedReverts: 'no se crea: el código de inicialización revierte',
	NotCreatedHalts: 'no se crea: el código de inicialización se detiene ({reason})',
	NotCreatedCollision: 'no se crea: la dirección ya tiene código o un nonce (una colisión)',
	NotCreatedNeverRuns: 'no se crea: nunca se ejecuta ({reason})',
	NotEveryCreationListed: 'Las llamadas intentan {n} creaciones; se listan las primeras {max}.',
	AccountCreatedWithImplementation:
		'la cuenta se crea en esta ejecución, con su posición de implementación EIP-1967 puesta en {implementation} (desde cero: su primera inicialización, no un cambio de control)',
	AccountImplementationChanges:
		'Su posición de implementación EIP-1967 pasa de {from} a {to}: desde ese momento la cuenta ejecuta el código de esa dirección, que decide quién controla la cuenta y lo que tiene.',
	ModuleBecomesValidator:
		'{module} pasa a ser un validador (ERC-7579): puede autorizar operaciones de la cuenta, como lo hace la clave de su propietario.',
	ModuleBecomesExecutor:
		'{module} pasa a ser un ejecutor (ERC-7579): puede hacer que la cuenta llame a lo que sea, sin el propietario.',
	ModuleInstalledFallback:
		'{module}, un fallback handler (ERC-7579): responde las llamadas que la cuenta no implementa',
	ModuleInstalledHook:
		'{module}, un hook (ERC-7579): se ejecuta antes y después de las llamadas de la cuenta, y puede rechazarlas',
	ModuleInstalledOther:
		'{module}, un módulo (ERC-7579): lo que puede hacer depende de su tipo, que no es uno de los que define ERC-7579',
	ModuleRemovedValidator: '{module}, un validador (ERC-7579)',
	ModuleRemovedExecutor: '{module}, un ejecutor (ERC-7579)',
	ModuleRemovedFallback: '{module}, un fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, un hook (ERC-7579)',
	ModuleRemovedOther: '{module}, un módulo (ERC-7579)',
	AccountOwnerChanges:
		'La cuenta informa que su propietario cambia de {from} a {to} (OwnershipTransferred): el nuevo propietario la controla.',
	AuthorizationAppliedCleared:
		'se aplica: se borra la delegación de la cuenta {who} (su nonce y su código lo permitían en el bloque)',
	AuthorizationApplied:
		'se aplica: desde ese momento, la cuenta {who} ejecuta el código de {to} (su nonce y su código lo permitían en el bloque)',
	AuthorizationNonceSender:
		'su nonce es {nonce}, y la cuenta {who} (el remitente) tiene el nonce {n} en el bloque, que su propia transacción sube a {next} antes de que se apliquen las autorizaciones, así que solo se acepta el nonce {next}',
	AuthorizationNonceOther: 'su nonce es {nonce}, y la cuenta {who} tiene el nonce {n} en el bloque',
	AuthorizationNonceUnread:
		'su nonce ({nonce}) no es el nonce de la cuenta {who} en el bloque, o la cuenta {who} tiene un código que no es una delegación (la ejecución no muestra ninguna delegación aplicada; aquí no se lee el nonce de esa cuenta)',
	AuthorizationSkipped:
		'El protocolo omite en esta ejecución la autorización a {to} que firmó la cuenta {who}: {why}. La cuenta no queda delegada por ella, y así lo muestra la ejecución.',
	MaySpend:
		'{spender} podrá gastar {unlimited|true:{largest|true:un monto sin límite (el valor máximo de uint{bits})|false:un monto sin límite en la práctica (hasta {amount}: 2^128 unidades base o más)}|false:hasta {amount}} del saldo de {token} {whose|AccountYours:de tu cuenta|AccountTheSenders:de la cuenta del remitente|other:del Safe} en cualquier momento; la aprobación sigue vigente hasta que {whose|AccountYours:la revoques|AccountTheSenders:el remitente la revoque|other:el Safe la revoque} ({known}).',
	BecomesOperator:
		'{operator} pasa a ser operador de todos los tokens de la colección {token} que {whose|AccountYours:tienes ahora o tengas después|AccountTheSenders:tiene ahora o tenga después el remitente|other:tiene ahora o tenga después el Safe} ({known}).',
	MayMoveThroughPermit2:
		'{spender} podrá mover a través de Permit2 {unlimited|true:{largest|true:un monto sin límite (el valor máximo de uint{bits})|false:un monto sin límite en la práctica (hasta {amount}: 2^128 unidades base o más)}|false:hasta {amount}} del saldo de {token} {whose|AccountYours:de tu cuenta|AccountTheSenders:de la cuenta del remitente|other:del Safe}; {until|TimeNeverLargest:la aprobación sigue vigente (vencimiento: {until}) hasta que {whose|AccountYours:la revoques|AccountTheSenders:el remitente la revoque|other:el Safe la revoque}|other:la aprobación sigue vigente hasta el {until} o hasta que {whose|AccountYours:la revoques|AccountTheSenders:el remitente la revoque|other:el Safe la revoque}} ({known}). Permit2 solo mueve un token si {whose|AccountYours:tu cuenta aprobó|AccountTheSenders:la cuenta del remitente aprobó|other:el Safe aprobó} a Permit2 en ese token.',
	StorageSafeSingleton:
		'la implementación del proxy del Safe (masterCopy), su primera variable de almacenamiento en el código fuente publicado',
	StorageSafeNonce: 'el nonce del Safe (de Safe 1.1.1 a 1.4.1 se guarda en la posición 5)'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * Mensajes del núcleo, contratos (RPC, compilación local, proxies, servicios de código fuente),
 * en español de México. Mismo sentido que la plantilla del núcleo, mismos slots. Los nombres de
 * RPC (RpcName*) llevan su artículo ("el RPC público (…)", "tu RPC (…)"), así que {rpc} va como
 * sujeto, después de "según" o "tal como lo devolvió", nunca después de "de" o "a". Se esparce en
 * `ES_MX` (`../es-MX.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_CONTRACTS = {
	ValueNone: 'no hay',
	ValueUnknown: 'se desconoce',
	ItemList: '{items}',
	RpcNameUser: 'tu RPC ({host})',
	RpcNamePrivate: 'el servicio RPC de Elume',
	RpcNamePublic: 'el RPC público ({host})',
	RpcAttemptError: '{rpc}: error {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain: 'no se conoce ningún RPC para la red {chain}: agrega uno',
	LatestBlockReadDropped: 'se descartó la lectura del bloque más reciente',
	NoRpcAnswered: 'ningún RPC respondió',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'la transacción no está en un bloque',
	PinTxInGenesis: 'la transacción está en el bloque génesis',
	PinNoBlock: 'el nodo no devolvió ningún bloque',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode no devolvió una cadena de texto',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} bytes, tal como los devolvió {rpc} (sin prueba)',
	BytecodeNone: 'no hay código, según {rpc} (sin prueba)',
	DelegationRunsCodeOf:
		'la cuenta ejecuta el código de la dirección {delegate}: {bytes} bytes, tal como los devolvió {rpc} (sin prueba)',
	CheckedThroughDelegate:
		'El código fuente y la ABI de abajo son los del delegado. La cuenta puede cambiar su delegación más adelante; esto la describe tal como está ahora.',
	CodeNotReadByAnyRpc:
		'Ningún RPC devolvió el código ({attempts}), así que no se pudo comparar nada con él. Para comprobarlo, agrega un RPC de esta red.',
	LocalCompileExact:
		'solc {version} en el navegador reprodujo el código en la cadena: coincidencia exacta, metadatos incluidos',
	LocalCompilePartial:
		'solc {version} en el navegador reprodujo el código en la cadena: coincide, salvo los metadatos',
	FilledLibraryAddresses: 'direcciones de bibliotecas {addresses}',
	FilledImmutables:
		'{n|one:{n} valor inmutable|many:{n} valores inmutables|other:{n} valores inmutables}',
	FilledMetadataSections:
		'{n|one:{n} sección de metadatos, ubicada|many:{n} secciones de metadatos, ubicadas|other:{n} secciones de metadatos, ubicadas} con una segunda compilación (el código incluye otros contratos)',
	PartialMatchSourcesMayDiffer:
		'El código es el mismo, pero el código fuente puede diferir del que se desplegó en partes que no lo cambian: comentarios, nombres, organización de los archivos.',
	SourcesDoNotReproduce:
		'{channel} dice que este código fuente está verificado, pero al compilarlo con solc {version} en el navegador se obtuvo otro código ({reason}). La ABI de ese código fuente es solo una afirmación.',
	SourcesDoNotReproduceNoChannel:
		'el servicio dice que este código fuente está verificado, pero al compilarlo con solc {version} en el navegador se obtuvo otro código ({reason}). La ABI de ese código fuente es solo una afirmación.',
	SourcesNotCompiled:
		'No se pudo compilar aquí el código fuente: {reason}. La ABI que entrega {channel} es solo una afirmación.',
	SourcesNotCompiledNoChannel:
		'No se pudo compilar aquí el código fuente: {reason}. La ABI que entrega el servicio es solo una afirmación.',
	NotCompiledTakenOnWord:
		'{reason}: la verificación ({claim}) y la ABI que da {channel} se toman tal cual, sin reproducirlas aquí.',
	AbiFromLocalCompile:
		'de la compilación local ({n|one:{n} función|many:{n} funciones|other:{n} funciones})',
	AbiAsChannelServes:
		'tal como la entrega {channel}, sin reproducir ({n|one:{n} función|many:{n} funciones|other:{n} funciones})',
	AbiAsTheChannelServes:
		'tal como la entrega el servicio, sin reproducir ({n|one:{n} función|many:{n} funciones|other:{n} funciones})',
	CompileUnavailable: 'solc no pudo ejecutarse en el navegador: {reason}',
	CompileSecondFailed:
		'falló la segunda compilación, la que ubica los metadatos incluidos: {reason}',
	CompileNoSources: 'la entrada JSON estándar no tiene código fuente',
	CompileInputNotObject: 'la entrada JSON estándar no es un objeto',
	CompileSettingsNotObject: 'los ajustes de la entrada JSON estándar no son un objeto',
	CompileOutputNotJson: 'la salida del compilador no es JSON',
	CompileOutputNotObject: 'la salida del compilador no es un objeto',
	CompileReportedErrors: 'el compilador reportó errores: {errors}',
	CompileOutputNoContracts: 'la salida del compilador no tiene contratos',
	CompileOutputNoContract: 'la salida del compilador no tiene el contrato {name}',
	CompileNoDeployedBytecode: 'el contrato {name} no tiene bytecode desplegado en la salida',
	CompileNoBytecodeObject: 'el contrato {name} no tiene objeto de bytecode',
	CompileReferenceListUnreadable: 'una lista de referencias no se puede leer',
	CompileSourcesNotInput:
		'el código fuente del servicio no forma una entrada válida para el compilador',
	CompileEditedOtherMetadata: 'la compilación editada tiene otras secciones de metadatos',
	MismatchLength:
		'el código recompilado mide {compiled} bytes, y el código en la cadena, {on_chain}',
	MismatchBytes: 'el código recompilado difiere del código en la cadena',
	MismatchBadOutput: 'la salida del compilador no se puede usar: {reason}',
	BadOutputLibraryNot20: 'una referencia a una biblioteca no mide 20 bytes',
	BadOutputOutsideCode: 'una referencia apunta fuera del código',
	BadOutputTruncatedPlaceholder: 'un marcador de biblioteca truncado',
	BadOutputNotHex: 'el bytecode no es hexadecimal',
	GetCodeNotHex: 'eth_getCode no devolvió bytes en hexadecimal',
	NotAttemptedTrustChannel:
		'Elume está configurado para tomar la verificación del servicio en lugar de compilar',
	NotAttemptedNotSolidity: 'Solo se compila localmente código fuente en Solidity',
	NotAttemptedNotRelease: 'El compilador no es una versión publicada (release) de Solidity',
	NotAttemptedNoCode:
		'No se pudo leer el código en la cadena, así que no hay nada con qué comparar',
	ProxyNoDelegatecall: 'no: el código no tiene DELEGATECALL, así que solo ejecuta su propio código',
	ProxyUnrecognized:
		'El código puede delegar llamadas, pero no coincide con ninguna de las estructuras de proxy estándar (EIP-1167, EIP-7511, EIP-1967, beacon EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Así se ve un proxy hecho a la medida, o un código que delega en bibliotecas. Aquí no se sigue a dónde llevan sus llamadas delegadas (una simulación muestra las que hace su ejecución).',
	ProxyNotRead: 'No se pudo leer si esto es un proxy: {reason}.',
	ProxyRunsCodeOf: '{kind^}: ejecuta el código de {implementation}',
	ProxyKindBeacon: 'proxy beacon EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet: 'diamante EIP-2535: la faceta para {selector} es {implementation}',
	ProxyDiamondFacetThisCall: 'diamante EIP-2535: la faceta para esta llamada es {implementation}',
	ProxyEvidenceEmbedded: 'la dirección está incrustada en el código del proxy',
	ProxyEvidenceSlot:
		'posición de almacenamiento {name} ({value}…), tal como la devolvió {rpc} (sin prueba)',
	ProxyEvidenceBeacon: '{slot}, y luego implementation() en el beacon {beacon}',
	ProxyEvidenceFacet:
		'facetAddress({selector}) en el diamante, tal como lo devolvió {rpc} (sin prueba)',
	ProxyEvidenceGetter:
		'la respuesta del propio contrato a {getter}, tal como la devolvió {rpc} (sin prueba)',
	ProxyBeaconNoImplementation: 'implementation() del beacon {beacon} no devolvió ninguna dirección',
	ProxyCodeNotRead: 'no se pudo leer el código en la cadena',
	UpgradeableProxyAtBlock:
		'El proxy guarda la dirección del código que se ejecuta (su implementación), así que quien controla el proxy puede apuntarlo a otro código en cualquier momento. Lo que sigue lo describe tal como estaba en el bloque leído.',
	UpgradeableProxyNow:
		'El proxy guarda la dirección del código que se ejecuta (su implementación), así que quien controla el proxy puede apuntarlo a otro código en cualquier momento. Lo que sigue lo describe tal como está ahora.',
	ProxyDetectionAgrees: 'coincide ({kind})',
	NoVerifiedSourcesFound:
		'Ninguno de los servicios que respondieron tiene código fuente para este código, así que no se puede leer qué hace.',
	NoVerifiedSourcesSomeNotAsked:
		'Ninguno de los servicios que respondieron tiene código fuente para este código, así que no se puede leer qué hace. No se pudo consultar a estos servicios: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Ningún servicio de código fuente cubre esta red.',
	NoChannelUsableAnswer:
		'Ningún servicio dio una respuesta utilizable: {channels}. No se sabe si existe código fuente verificado.',
	ChannelRateLimited: 'se alcanzó el límite de consultas',
	ChannelAnswerUnreadable: 'una respuesta que no se puede leer',
	ChannelInstanceRefused: 'la instancia rechazó la consulta',
	ChannelNoAnswer: 'sin respuesta',
	CalledFunctionCandidates:
		'De la base de datos de firmas 4byte.sourcify.dev: {list}. El hash de cada una da {selector} (comprobado aquí), pero funciones distintas pueden compartir un selector, y nada liga este contrato a ninguna de ellas.',
	SignatureSeenVerified: '{signature} (vista en contratos verificados)',
	FourByteKnowsNone: '4byte.sourcify.dev no conoce ninguna firma para este selector',
	FourByteNotAsked: 'no se pudo consultar 4byte.sourcify.dev: {reason}',
	FunctionNoVerifiedSources: 'sin código fuente verificado',
	FunctionNoCodeAtAddress: 'no hay código de contrato en esta dirección',
	ReadAtLatestNotPosition:
		'No se pudo leer el bloque de la posición pedida ({reason}), así que el código, las posiciones de almacenamiento y las llamadas de este contrato se leyeron en el bloque más reciente: pueden diferir del estado sobre el que corre la simulación.',
	NoCodeAtListedAddress:
		'La tabla de Elume lista esta dirección como {name}, pero en esta red la dirección no tiene código: aquí no es ese contrato, así que no se le asigna ningún nombre de protocolo.',
	CodeOnFile:
		'el código aquí es el código publicado de {name} (su hash, {hash}, es el que está registrado)',
	CodeNotTheOneOnFile:
		'La tabla de Elume lista esta dirección como {name}, pero el hash del código aquí es {hash}, no {expected}: no es el código que Elume tiene registrado para ese contrato en esta red.',
	ImplementationHasNoCode:
		'El proxy apunta a {implementation}, donde no hay código: las llamadas al proxy no harían nada o se revertirían.',
	StepReadingCode: 'Leyendo el código en la cadena…',
	StepAskingChannel: 'Consultando el código fuente verificado en {channel}…',
	StepAskingChannelImplementation:
		'Consultando el código fuente verificado de la implementación en {channel}…',
	StepCompiling:
		'Compilando {contract} con solc {version} en el navegador, con el código fuente que entrega {channel}…',
	StepCompilingImplementation:
		'Compilando {contract}, la implementación, con solc {version} en el navegador, con el código fuente que entrega {channel}…',
	StepResolvingProxy: 'Comprobando si es un proxy…',
	StepReadingImplementation: 'Leyendo el código de la implementación…',
	StepLookingUpSignature: 'Buscando el selector en 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;

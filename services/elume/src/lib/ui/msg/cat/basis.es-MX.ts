/**
 * Mensajes del núcleo, base (cómo se sabe cada dato), en español de México: fragmentos en
 * minúscula que aparecen debajo de cada dato. Mismo sentido que la plantilla del núcleo, mismos
 * slots; ningún artículo pegado a un valor ("en la red {chain}", "en el bloque {block}"). Los
 * valores {on} son frases del propio núcleo que empiezan con "el estado …" (simulation.es-MX.ts),
 * por eso van después de "sobre"; los valores {rpc} empiezan con artículo ("el RPC público (…)",
 * "tu RPC (…)"), por eso van después de "según", "desde" o entre paréntesis, nunca después de
 * "de" o "a". Se esparce en `ES_MX` (`../es-MX.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_BASIS = {
	BasisReadFromRequest: 'leído en la solicitud',
	BasisSimulatedOn: '{how}, sobre {on}',
	BasisByContractEvent:
		'{on}; según el evento que emitió el contrato (lo que el contrato dice de sí mismo)',
	BasisByApprovalEvent:
		'{on}; según el propio evento Approval del token (lo que el token dice de una aprobación)',
	ReadOnChainAt: '{what}: se leyó en la red {chain}, en {at} ({rpc})',
	AtBlockN: 'el bloque {block}',
	AtLatestBlock: 'el bloque más reciente',
	TheRpc: 'el RPC',
	ProfileReadCode: 'el código',
	ProfileReadNonce: 'el nonce (eth_getTransactionCount)',
	ProfileReadBalance: 'el saldo (eth_getBalance)',
	ProfileReadCodeNonce: 'el código y el nonce',
	ProfileReadCreationTx: 'la transacción de creación (eth_getTransactionByHash)',
	ProfileReadTimes: 'la hora del bloque de creación y la de este bloque',
	BlockscoutAnswerFor: 'la respuesta de Blockscout sobre la dirección ({url})',
	RpcTraceOfBlock: 'la traza del bloque {block}, según {rpc}',
	BasisDecodedWithTheABIOfSourcesCompiled:
		'decodificado con la ABI de un código fuente compilado aquí que coincide con el código en la cadena',
	BasisDecodedWithThePublishedSignatureOfThe:
		'decodificado con la firma publicada del código listado que se ejecuta aquí',
	BasisTheTokenSOwnTransferEventIn:
		'el propio evento Transfer del token, en el marco de llamada de la dirección autorizada dentro de la ejecución; el límite de gasto, leído después de las llamadas, sigue sin límite y no cambió',
	BasisTheAllowanceWasNotReadAfterThe: 'no se leyó el límite de gasto después de las llamadas',
	BasisDecodedWithTheABIASourceChannel:
		'decodificado con la ABI que entrega un servicio de código fuente, sin reproducirla aquí',
	BasisTheABIASourceChannelServes: 'la ABI que entrega un servicio de código fuente',
	BasisAListSPublisher: 'quien publica una lista',
	BasisTheExplorerSNameForTheAddress:
		'el nombre que el explorador (Blockscout) da a la dirección, sin comprobar aquí',
	BasisTheReRunComparedWithTheReceipt: 'la reejecución, comparada con el recibo',
	BasisTheReRunDoesNotReproduceThe: 'la reejecución no reproduce el estado del recibo',
	BasisTheGasIsNotCompared: 'el gas no se compara',
	BasisStillLooking: 'búsqueda en curso',
	BasisDecodedStrictlyHereWithTheReproducedABI:
		'decodificado aquí de forma estricta, con la ABI reproducida',
	BasisEachCandidateDecodedStrictlyHere: 'cada candidato decodificado aquí de forma estricta',
	BasisReadFromTheCalldataHere: 'leído aquí en los datos de la llamada',
	BasisReadHereFromTheDecodedArgumentsBy:
		'leído aquí en los argumentos decodificados, según el esquema de reenvío',
	BasisDecodedStrictlyHereFromTheRequestS:
		'decodificado aquí de forma estricta, a partir de los bytes de la solicitud',
	BasisTheCodeSHashReadAtThe:
		'el hash del código, leído en el bloque, es el que está registrado; la firma de la función es la que publica Uniswap',
	BasisTheOfficialERC7730Registry: 'el registro oficial de ERC-7730',
	BasisCheckedHereTheRequestAgainstTheDescriptor:
		'comprobado aquí: la solicitud comparada con el descriptor',
	BasisSignatureAndHashCheckedHereEASRevocation:
		'firma y hash comprobados aquí; la revocación en EAS, tal como la devolvió un RPC',
	BasisNoAuditorIsTrusted: 'no elegiste ningún auditor en quien confiar',
	BasisEachTrustedAuditorSAttestationCheckedHere:
		'comprobada aquí la atestación de cada auditor en quien confías',
	BasisCrossCheckedHereAgainstAStrictDecoding:
		'contrastado aquí con una decodificación estricta de la solicitud',
	BasisTheTokenSOwnUNDERLYINGASSETADDRESS:
		'las respuestas del propio token a UNDERLYING_ASSET_ADDRESS(), POOL() y borrowAllowance() después de las llamadas',
	BasisNotModelledByThisSimulation: 'fuera del modelo de esta simulación',
	BasisTheAccountSAnswersToASafe: 'las respuestas de la cuenta a las funciones de lectura de un Safe',
	BasisThisSimulationSOwnSetting: 'un ajuste propio de esta simulación',
	SimHowReceiptStyleGasUsedRefundsApplied:
		'gas usado contado como en el recibo, con los reembolsos aplicados',
	SimHowTheEntryPointSUserOperationEventAndUserOperationRevert:
		'los eventos UserOperationEvent y UserOperationRevertReason del EntryPoint en la ejecución',
	SimHowHandleOpsOnTheEntryPointFromAStand:
		'handleOps en el EntryPoint, desde un bundler sustituto, con la operación tal como se firmó',
	SimHowThisCallSResultApproximatedTheAccount:
		'el resultado de esta llamada, aproximado: no se ejecutó la validación de la cuenta',
	SimHowThisCallSResult: 'el resultado de esta llamada',
	BasisNotConfirmedAgainstTheNetworkSOwn: 'sin confirmar con las fuentes propias de la red',
	SimHowTheFailingCallAndAtomicRequiredAsThe:
		'la llamada que falla, y atomicRequired tal como lo indica la solicitud',
	SimHowTheAccountSBalance: 'el saldo de la cuenta',
	SimHowTheTokenSBalanceOfBeforeAndAfter:
		'balanceOf del token, antes y después (responde el propio código del token)',
	BasisTheTokenSOwnEvent: 'el propio evento del token',
	SimHowTheAccountSBalanceAndBalanceOfFor:
		'el saldo de la cuenta, y balanceOf de cada token que nombra un evento de la ejecución',
	SimHowTheTokenSBalanceOfAgainstItsEvents: 'balanceOf del token, comparado con sus eventos',
	BasisBalanceOfDoesNotAnswerASingleWord:
		'balanceOf no responde con una sola palabra de 32 bytes',
	BasisTheTokenSAllowanceDoesNotAnswer:
		'allowance() del token no responde después de las llamadas, y la ejecución usó parte del límite de gasto',
	SimHowAllowanceReadAfterTheCalls: 'allowance() leído después de las llamadas',
	BasisTheTokenSOwnApprovalEvent: 'el propio evento Approval del token',
	SimHowIsApprovedForAllReadAfterTheCalls: 'isApprovedForAll() leído después de las llamadas',
	BasisTheTokenSOwnApprovalForAllEvent: 'el propio evento ApprovalForAll del token',
	SimHowPermit2SAllowanceReadAfterTheCalls:
		'allowance() de Permit2 leído después de las llamadas',
	BasisPermit2SOwnApprovalOrPermitEvent: 'el propio evento Approval o Permit de Permit2',
	SimHowCREATEAtTheSenderSCurrentNonce:
		'CREATE con el nonce actual del remitente, tal como lo informa el RPC; el nonce lo fija la billetera, y si antes se incluye cualquier otra transacción del remitente, el contrato se crea en otra dirección',
	BasisTheEngineSAddressDiffersFromCREATE2:
		'la dirección que da el motor no coincide con la definición de CREATE2, recalculada aquí a partir del creador, el salt y el hash del init code',
	SimHowThisCreationItsCREATE2AddressIsRecomputed:
		'esta creación; su dirección CREATE2 se recalcula aquí a partir del creador, el salt y el hash del init code, y no depende de ningún nonce',
	SimHowThisCreationAtTheSenderSNonce:
		'esta creación, con el nonce del remitente que usó esta simulación (consulta el dato de la dirección del contrato)',
	SimHowTheSafeSStorageAfterTheCall: 'el almacenamiento del Safe después de la llamada',
	SimHowTheAccountSStorageAfterTheCall: 'el almacenamiento de la cuenta después de la llamada',
	SimHowTheAccountSStorageAfterTheCalls: 'el almacenamiento de la cuenta después de las llamadas',
	SimHowTheAccountSOwnModuleInstalledModuleUninstalledEvent:
		'el propio evento ModuleInstalled / ModuleUninstalled de la cuenta en la ejecución',
	SimHowTheAccountSOwnOwnershipTransferredEventIn:
		'el propio evento OwnershipTransferred de la cuenta en la ejecución',
	SimHowTheSafeSStorageAfterTheCall2:
		'el almacenamiento del Safe después de la llamada, leído con la distribución de almacenamiento que publica Safe',
	SimHowTheSafeSOwnEventsInThe: 'los propios eventos del Safe en la ejecución',
	BasisTheGuardSlotCouldNotBeRead: 'no se pudo leer la posición de almacenamiento del guard',
	SimHowExecTransactionSReturnValue: 'el valor que devuelve execTransaction',
	SimHowExecTransactionSResult: 'el resultado de execTransaction',
	SimHowTheAccountSCodeAndNonceAfter: 'el código y el nonce de la cuenta después de la ejecución',
	BasisTheRequestDoesNotSayWhetherIt:
		'la solicitud no dice si se envía o solo se firma',
	BasisCREATESAddressFollowsFromTheSender:
		'la dirección de CREATE depende del remitente y de su nonce',
	BasisCREATESAddressFollowsFromTheSender2:
		'la dirección de CREATE depende del nonce del remitente en el momento en que se incluya la transacción; la simulación de abajo la muestra con el nonce actual',
	BasisRecoveredHereFromTheTupleSSignature:
		'recuperado aquí a partir de la firma de la tupla sobre keccak(0x05 ‖ rlp([chain_id, address, nonce])), como lo define EIP-7702',
	BasisNotDeterminedFromTheRequest: 'no se puede determinar a partir de la solicitud',
	BasisEIP5792LeavesItToTheWallet: 'EIP-5792 lo deja en manos de la billetera y de la cuenta',
	BasisComputedHereKeccak256X19EthereumSignedMessageN:
		'calculado aquí: keccak256("\\x19Ethereum Signed Message:\\n" ‖ longitud ‖ mensaje), como lo define personal_sign',
	BasisReadHereFromTheMessageSText: 'leído aquí en el texto del mensaje',
	BasisReadFromTheMessageSOwnLines:
		'leído en las líneas del propio mensaje, tal como las organiza EIP-4361',
	BasisTheMessageSOwnFirstLine: 'la primera línea del propio mensaje',
	BasisComputedHereKeccak2560x05RlpChainId:
		'calculado aquí: keccak256(0x05 ‖ rlp([chain_id, address, nonce])), como lo define EIP-7702',
	BasisRecoveredHereFromTheTupleSSignature2:
		'recuperado aquí a partir de la firma de la tupla y de su gemela con s invertida, sobre keccak(0x05 ‖ rlp([chain_id, address, nonce])), como lo define EIP-7702',
	BasisComputedHereKeccak256X19EthereumSignedMessageN2:
		'calculado aquí: keccak256("\\x19Ethereum Signed Message:\\n" ‖ longitud ‖ bytes), como lo definen EIP-191 y geth',
	BasisThe32BytesThemselvesAsTheRequest: 'los propios 32 bytes, tal como vienen en la solicitud',
	BasisTheCaseOfEachLetterComparedHere:
		'las mayúsculas y minúsculas de cada letra, comparadas aquí con el checksum EIP-55',
	BasisReadHereFromTheRequestSJSON: 'leído aquí en el texto JSON de la solicitud',
	BasisWhetherTheWalletPrependsTheMessagePrefix:
		'no se puede determinar a partir de la solicitud si la billetera antepone el prefijo de mensaje',
	BasisTheAddressIsOneElumeSOwn:
		'la tabla propia de Elume lista esta dirección con este nombre en esta red',
	BasisElumeSOwnDescriptionOfAListed:
		'la descripción propia de Elume de un contrato listado, a partir de su código fuente publicado',
	BasisTheContractNameInTheSourcesA:
		'el nombre del contrato en el código fuente con el que una compilación local reprodujo el código en la cadena',
	BasisTheTokenSOwnSymbol: 'symbol() del propio token',
	BasisNotAsked: 'no se consultó',
	BasisNotAnsweredYet: 'todavía sin respuesta',
	BasisTheRevertDataDecodedWithTheError:
		'los datos del revert, decodificados con las entradas de error de la ABI del código fuente reproducido',
	BasisTheRevertDataDecodedWithTheError2:
		'los datos del revert, decodificados con las entradas de error de la ABI que entrega un servicio de código fuente, sin reproducir',
	BasisTheABIASourceChannelServesNot:
		'la ABI que entrega un servicio de código fuente, sin reproducirla aquí',
	BasisTheABIOfTheCodeSReproduced:
		'la ABI del código fuente reproducido o publicado de este código',
	BasisNoOutcomeFact: 'no hay dato del resultado',
	ChainDirectoryAt: 'el directorio de redes en {host}',
	BasisStillRunning: 'todavía en ejecución',
	BasisComputedHereFromTheRequestKeccak2560x1901:
		'calculado aquí a partir de la solicitud: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message)), como lo define EIP-712',
	BasisComputedHereHashStructMessage: 'calculado aquí: hashStruct(message)',
	BasisComparedHereWithTheRequestSOwn: 'comparado aquí con los tipos de la propia solicitud',
	BasisReadFromTheSignedMessage: 'leído en el mensaje firmado',
	BasisTheRequestSDomainTypeReadHere: 'el tipo del dominio de la solicitud, leído aquí',
	BasisTheRequestSDomainComparedHereWith:
		'el dominio de la solicitud, comparado aquí con la dirección oficial',
	BasisTheDomainNamesNone: 'el dominio no indica ninguno',
	BasisNamedByTheDomainButNotPart:
		'lo indica el dominio, pero no forma parte de lo que se firma',
	BasisTheRequestSSpenderAndChainCompared:
		'la dirección autorizada y la red de la solicitud, comparadas aquí con la lista de Elume',
	BasisNotReducedToTheSummarySItems: 'sin reducirlo a los elementos del resumen',
	BasisTheTokenSOwnSymbolAndDecimals:
		'symbol() y decimals() del propio token, leídos en la cadena',
	BasisTheSafeSOwnVERSIONReadOn: 'VERSION() del propio Safe, leído en la cadena',
	BasisTheCodeSKeccak256ComputedHereEquals:
		'el keccak256 del código, calculado aquí, es igual al hash que publica safe-deployments para ese despliegue (cada uno cotejado con su código en Ethereum Mainnet, noviembre de 2026)',
	BasisComputedHereFromTheSignedAmountsAnd:
		'calculado aquí a partir de los montos y las horas firmados, como lo hace _locateCurrentAmount de Seaport, con la hora del bloque leída en la cadena',
	BasisTheSimulationDoesNotShowTheRequest:
		'la simulación no muestra los efectos de la solicitud',
	BasisTheAppDataHasNotBeenRead: 'todavía no se leyeron los datos de la app (appData)',
	BasisElumeSTokenList: 'la lista de tokens de Elume',
	BasisTheTokenSOwnSymbolComparedHere:
		'symbol() del propio token, comparado aquí con la lista de tokens de Elume',
	BasisDecodedWithTheABIOfTheCode:
		'decodificado con la ABI del código fuente reproducido o publicado del propio código',
	BasisElumeSTablesOrTheReportS: 'las tablas de Elume o las tarjetas del informe',
	BasisComparedHereWithTheRequest: 'comparado aquí con la solicitud',
	BasisTheSignedAppDataIsZero: 'el appData firmado es cero',
	BasisKeccak256OfTheSuppliedTextComputedHere:
		'keccak256 del texto proporcionado, calculado aquí',
	BasisNoRequestWasMade: 'no se hizo ninguna consulta',
	BasisKeccak256OfTheReturnedBytesComputedHere:
		'keccak256 de los bytes devueltos, calculado aquí',
	BasisTheRequestMadeFromThisBrowserIt:
		'la consulta hecha desde este navegador: envió el hash del appData firmado y nada más (ni dirección ni orden)',
	BasisNoVerifiedAppDataDocument: 'no hay un documento de datos de la app verificado',
	BasisReadFromTheVerifiedDocument: 'leído en el documento verificado',
	BasisTheDocumentIsNotJSON: 'el documento no es JSON',
	BasisTheAppSOwnNameForItself: 'el nombre que la app se da a sí misma en el documento',
	BasisReadFromTheVerifiedDocumentNotInterpreted:
		'leído en el documento verificado; aquí no se interpreta',
	BasisAnAnomalousEncoding: 'una codificación anómala',
	BasisNotInCoWSHookFormat: 'no está en el formato de hooks de CoW',
	BasisReadFromTheVerifiedDocumentHowIt:
		'leído en el documento verificado; cómo se cobra lo decide una regla de CoW fuera de la cadena',
	BasisCompiledHereAndComparedWithTheCode:
		'compilado aquí y comparado con el código que devolvió el RPC',
	BasisNoRPCReturnedTheCode: 'ningún RPC devolvió el código',
	BasisEachChannelSOwnAnswer: 'la respuesta de cada servicio',
	BasisNotCheckedYet: 'todavía sin comprobar',
	BasisTheBlockThePositionNamesAsThe:
		'el bloque que indica la posición, tal como lo identificó el nodo; cada lectura de abajo está fijada a su hash',
	BasisTheLatestBlockAsTheNodeIdentified:
		'el bloque más reciente tal como lo identificó el nodo, sobre el que corre la simulación; cada lectura de abajo está fijada a su hash',
	BasisScannedHereInTheCodeTheRPC: 'buscado aquí en el código que devolvió el RPC',
	BasisHashedHereFromTheReproducedABI: 'hash calculado aquí a partir de la ABI reproducida',
	BasisFromSourcesCompiledHereThatReproduceThe:
		'a partir de código fuente compilado aquí que reproduce el código',
	BasisNoABIWasFound: 'no se encontró ninguna ABI',
	BasisNoReport: 'sin informe',
	BasisTheERC7730DescriptorSRendering: 'lo que muestra el descriptor ERC-7730',
	BasisNoItemStatesWhatTheRequestDoes: 'ningún elemento dice qué hace la solicitud',
	BasisTheListsAsked: 'las listas consultadas',
	BasisTheCodeReadHasNoBasis: 'no hay respaldo para el código leído',
	BasisReadFromTheMessageSOwnLines2:
		'leído en las líneas del propio mensaje, tal como las organiza EIP-4361, comparado con la hora del bloque que devolvió un RPC',
	BasisTheSignerSNonceWasNotRead: 'no se leyó el nonce del firmante',
	BasisTheSignerOrItsNonceIsNot: 'se desconoce el firmante o su nonce',
	BasisComputedHereFromTheOperationSFields:
		'calculado aquí a partir de los campos de la operación, como lo define getUserOpHash del EntryPoint de la operación',
	BasisTheTokenSOwnSymbolAndDecimals2: 'symbol() y decimals() del propio token',
	BasisSourcifyAndBlockscout: 'Sourcify y Blockscout',
	BasisComputedHereFromTheRequestSOwn:
		'calculado aquí a partir de los propios bytes de la solicitud, como lo define ERC-8213',
	BasisGoPlusSAddressSecurityAPIAClosed:
		'la API de seguridad de direcciones de GoPlus (un servicio cerrado)',
	AnswerNotJson: 'la respuesta no es JSON',
	SourcesNotCompiledBasis: 'no se pudo compilar aquí el código fuente: {reason}',
	Capitalized: '{text^}',
	UnitsTokenAnswers:
		'symbol() y decimals() del propio token, leídos en la cadena por RPC',
	NoAbiHasSelector: 'ninguna ABI tiene una función con este selector',
	NotDecoded: 'sin decodificar',
	CalldataNoSelector: 'los datos de la llamada no tienen selector',
	DescriptorAttestedRendering:
		'el descriptor ERC-7730, atestado por un auditor en quien confías (comprobado aquí)',
	AbiChannelServes: 'la ABI que entrega {channel}',
	DebtTokenConfirmedByPool:
		'getReserveData() del pool, después de las llamadas, identifica el token como el token de deuda de la reserva',
	OnStateAnd: '{on}; {what}',
	AllowanceFellByTransfer:
		'el Transfer del token desde el propietario, en el marco de llamada de la dirección autorizada, y allowance() leído antes y después de las llamadas, que disminuye en la misma cantidad que se movió',
	Permit2AllowanceReadAfter: 'allowance() de Permit2 leído después de las llamadas',
	TokenAllowanceReadAfter: 'allowance() del token leído después de las llamadas',
	Permit2AllowanceNoAnswer:
		'allowance() de Permit2 no respondió con tres palabras dentro de rango después de las llamadas',
	TokenAllowanceNoAnswer:
		'allowance() del token no respondió con una sola palabra después de las llamadas',
	BasisChannel: '{channel}',
	CodeReadHashed: 'el código, leído en la red {chain} en el bloque {block}, con hash calculado aquí',
	CodeReadAt: 'el código, leído en la red {chain} en el bloque {block}',
	RegistryUnreadable:
		'{why}. Sin el registro, nada de lo que se muestra aquí se basa en un descriptor.',
	ProviderFailed: '{who}: {why}',
	TemplateBasis: '{named}, y el significado que da el estándar ERC-20 a {signature}',
	ListNamesAddressAs:
		'la lista {title}, publicada por {publisher}, que identifica esta dirección como {symbol}',
	ListNamesAddressAsS:
		'la lista {title}, publicada por {publisher}, que identifica esta dirección como {symbol}',
	ElumeListNamesAddressAs:
		'la lista de tokens de Elume ({issuer}), que identifica esta dirección como {symbol}',
	SimHowSafeStorageAnd: 'el almacenamiento del Safe después de la llamada; {how}',
	NewImplementationFound:
		'el hash del código de la nueva implementación, calculado aquí, aparece entre los despliegues que publica Safe (safe-deployments, cada uno cotejado con Mainnet)',
	NewImplementationCompared:
		'el código de la nueva implementación, comparado con los despliegues que publica Safe',
	ImplementationNameReproduced:
		'el nombre del contrato de la implementación, en el código fuente reproducido aquí; el código fuente del propio proxy lo llama {proxy}',
	ImplementationNameChannel:
		'el nombre del contrato de la implementación, en el código fuente que entrega un servicio; el código fuente del propio proxy lo llama {proxy}',
	SafeReadRunOn: '{what}, con ejecución sobre {on}',
	SafeReadOwnersThreshold: 'getOwners y getThreshold del Safe',
	SafeReadOwners: 'getOwners del Safe',
	SafeReadNonce: 'nonce() del Safe',
	SafeReadVersion: 'VERSION() del Safe',
	SafeReadGuardSlot: 'la posición de almacenamiento del guard del Safe',
	SafeReadViewFunctions: 'las funciones de lectura propias del Safe',
	SimHowYourObservedChanges: 'los cambios de saldo observados en tu cuenta',
	SimHowSendersObservedChanges: 'los cambios de saldo observados en la cuenta del remitente',
	SimHowSafesObservedChanges: 'los cambios de saldo observados en el Safe',
	DomainHashTyped: 'calculado aquí: hashStruct del dominio, con el tipo {ty}',
	VerifyingContractSigned: 'el contrato verificador del dominio, firmado: {role}',
	RoleTokenChecksPermit: 'el token que valida este permit',
	RoleTokenChecksAuthorization: 'el token que valida esta autorización',
	RoleTokenChecksCancellation: 'el token que valida esta cancelación',
	RoleContractChecksAuthorization: 'el contrato que valida esta autorización',
	RoleSafeOwnersSignMessage: 'el Safe cuyos propietarios firman este mensaje',
	RoleSafeOwnersSign: 'el Safe cuyos propietarios firman',
	FormatCheckedPublished:
		'su tipo es exactamente el de este formato, según el typehash que define {source} (leído en noviembre de 2026; no se cotejó con el código desplegado)',
	FormatCheckedUniswapX:
		'su tipo es exactamente el de este formato: el inicio fijo de Permit2 (encontrado en el código desplegado de Permit2) y luego el tipo witness que el reactor {reactor} de UniswapX le pasa a Permit2; se recuperaron firmas de usuarios sobre exactamente este tipo a partir de órdenes que ese reactor ejecutó en {on} (comprobado en noviembre de 2026)',
	FilledOnArbitrumOnly: 'Arbitrum (en Ethereum Mainnet no ha ejecutado ninguna)',
	FormatCheckedIn:
		'su tipo es exactamente el de este formato; ese typehash se encontró en {place} en Ethereum Mainnet (comprobado en noviembre de 2026)',
	CheckedInEip2612: 'el código desplegado de USDC, UNI y AAVE',
	CheckedInDai: 'el código desplegado de DAI',
	CheckedInPermit2: 'el código desplegado de Permit2',
	CheckedInPermit2Witness:
		'el código desplegado de Permit2 (el inicio fijo del tipo; el tipo witness lo pone la dirección autorizada)',
	CheckedInSafeTx: 'el código desplegado de los singletons de Safe 1.1.1, 1.3.0 y 1.4.1',
	CheckedInSeaport: 'el código desplegado de Seaport 1.1, 1.4, 1.5 y 1.6',
	CheckedInCow: 'el código desplegado del contrato de liquidación de CoW Protocol',
	CheckedInOneInch: 'el código desplegado de AggregationRouterV6 de 1inch',
	CheckedInFiatToken: 'el código desplegado de FiatTokenV2_2 de USDC',
	CheckedInSafeMessage:
		'el código desplegado de CompatibilityFallbackHandler 1.3.0 y 1.4.1 de Safe',
	CheckedInComet: 'CometExt de Compound III',
	CheckedInMorpho: 'Morpho Blue',
	CheckedInAave: 'los tokens de deuda de Aave V3',
	ProbesRunOn:
		'sondeos ejecutados después de la solicitud, sobre {on}, suponiendo que la delegación está aplicada y que la cuenta que sondea tiene ETH',
	ChannelContractName:
		'{channel}: el nombre del contrato en el código fuente que entrega, sin reproducirlo aquí',
	WellKnownDeployment:
		'la tabla propia de Elume de despliegues conocidos lista esta dirección con este nombre en esta red, según los despliegues que publica el protocolo ({url})',
	GapNoExplorerForChain: 'ninguna instancia de Blockscout que conozca Elume cubre la red {chain}',
	GapSignersOwnAccount:
		'no se consultó: es la propia cuenta del firmante (solo se lee su estado en la cadena)',
	GapBlockscoutUnknownAddress: 'Blockscout no conoce la dirección',
	GapBlockscoutNoName: 'Blockscout no le da ningún nombre',
	GapIdentifiedByCodeHash:
		'no se consultó: el hash de su código la identifica como {name} (el código leído aquí es el que Elume tiene registrado para ese contrato)',
	GapSourcifyNotAnswered: 'Sourcify todavía no responde',
	GapSourcifyNoRecord: 'Sourcify no tiene ningún registro de su despliegue',
	GapBlockscoutNotAskedSigner: 'no se consultó a Blockscout (es la propia cuenta del firmante)',
	GapBlockscoutNoCreation: 'Blockscout no indica ninguna transacción de creación',
	GapBlockscoutUnknown: 'Blockscout no la conoce',
	GapBoth: '{first}; {second}',
	GapGoPlusOff: 'GoPlus está desactivado en la configuración',
	GapBlockTimesNotRead: 'no se leyeron las horas de los bloques',
	ChainReadOnState:
		'leído en la red {chain} sobre {on}, con cada lectura fijada a ese hash; las llamadas se ejecutan en revm como lo haría eth_call; sin prueba',
	ChainReadAtBlock:
		'leído en la red {chain} en el bloque {block} ({hash}) desde {rpc}, con cada lectura fijada a ese hash; las llamadas se ejecutan en revm como lo haría eth_call; sin prueba',
	BasisRpcAnswerAboutTx: 'la respuesta sobre la transacción {hash}, según {rpc}',
	BasisRpcHeaderOfBlock: 'el encabezado del bloque {block}, según {rpc}',
	BasisRpcTraceOfBlock: 'la traza del bloque {block}, según {rpc}',
	BasisTheRpcAsked: 'el RPC consultado'
} satisfies Partial<Record<MsgKey, Template>>;

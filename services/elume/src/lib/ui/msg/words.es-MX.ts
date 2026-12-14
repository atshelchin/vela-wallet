/**
 * Palabras de los conjuntos cerrados del núcleo (`MsgWord`), atribuciones de citas (`QuoteBy`),
 * separadores (`MsgSep`) y posiciones (`Ordinal`), en español de México.
 *
 * Cada familia está escrita para el lugar donde la ponen las plantillas, y ninguna plantilla
 * pega un artículo o una contracción delante de ella:
 * - con artículo, como sujeto o después de "para", "que", "es", "sin cambios para":
 *   Spender* ("la dirección autorizada"), Account* ("tu cuenta"), Field* ("el número de bloque"),
 *   Builtin* ("uno de los precompilados…");
 * - Subject*: base para empezar una oración ("Permit2", "El contrato verificador"), y las formas
 *   `de` ("de Permit2", "del contrato verificador") y `en` ("en Permit2", "en el contrato
 *   verificador") para los títulos;
 * - Message y Call: base "mensaje" / "llamada", con género y la forma `de` ("del mensaje",
 *   "de la llamada");
 * - sin artículo, después de dos puntos, entre paréntesis o en una lista: Panic*, SafeGs*, Gap*,
 *   Unconfirmed*, Trace*, Gas*, Format*, Proxy*, Template*, SignIn*, HookPre/HookPost;
 * - Status* (pretérito: lo que la transacción hizo en la cadena) y Run*Word (presente: lo que
 *   hace la reejecución) son predicados;
 * - Net*: nombres propios, tal como son ("en la red {network}").
 */
import type { LocaleWords } from './words.ts';

export const WORDS_ES_MX = {
	words: {
		SpenderTheSpender: 'la dirección autorizada',
		Spender1inchRouter: 'el router de 1inch',
		SpenderNotCanonicalPermit2:
			'el contrato verificador (no está en la dirección oficial de Permit2)',
		SignInUri: 'URI',
		SignInVersion: 'versión',
		SignInChainId: 'ID de cadena',
		SignInNonce: 'nonce',
		SignInIssuedAt: 'fecha de emisión',
		SignInExpirationTime: 'fecha de vencimiento',
		SignInNotBefore: 'válido desde',
		SignInRequestId: 'ID de la solicitud',
		NotSet: 'sin definir',
		FormatEip2612: 'Permit EIP-2612 (aprobación de un token)',
		FormatDai: 'Permit al estilo de DAI (aprobación de un token)',
		FormatPermit2Single: 'Aprobación de Permit2 (PermitSingle)',
		FormatPermit2Batch: 'Aprobaciones de Permit2 (PermitBatch)',
		FormatPermit2Transfer: 'Transferencia única con Permit2 (PermitTransferFrom)',
		FormatPermit2BatchTransfer: 'Transferencias únicas con Permit2 (PermitBatchTransferFrom)',
		FormatPermit2Witness:
			'Transferencia única con Permit2 y datos adicionales firmados (PermitWitnessTransferFrom)',
		FormatUniswapXExclusive: 'Orden de UniswapX (ExclusiveDutchOrder, firmada a través de Permit2)',
		FormatUniswapXV2: 'Orden de UniswapX (V2DutchOrder, firmada a través de Permit2)',
		FormatUniswapXV3: 'Orden de UniswapX (V3DutchOrder, firmada a través de Permit2)',
		FormatSafeTx: 'Transacción de Safe (SafeTx, Safe 1.1.1 o posterior)',
		FormatSeaport: 'Orden de Seaport (OrderComponents)',
		FormatCow: 'Orden de CoW Protocol',
		FormatOneInch: 'Orden límite de 1inch (v4)',
		FormatTransferAuthorization: 'Transferencia firmada (EIP-3009 TransferWithAuthorization)',
		FormatReceiveAuthorization:
			'Transferencia firmada a favor de su beneficiario (EIP-3009 ReceiveWithAuthorization)',
		FormatCancelAuthorization:
			'Cancelación de una transferencia firmada (EIP-3009 CancelAuthorization)',
		FormatSafeMessage:
			'Mensaje de Safe (SafeMessage, ERC-1271 a través del fallback handler del Safe)',
		FormatCometAuthorization: 'Autorización de administrador en Compound III (Comet allowBySig)',
		FormatMorphoAuthorization: 'Autorización en Morpho Blue (setAuthorizationWithSig)',
		FormatAaveDelegation: 'Delegación de crédito en Aave V3 (DelegationWithSig)',
		SubjectPermit2: {
			base: 'Permit2',
			gender: 'm',
			forms: { de: 'de Permit2', en: 'en Permit2' }
		},
		SubjectVerifyingContract: {
			base: 'El contrato verificador',
			gender: 'm',
			forms: { de: 'del contrato verificador', en: 'en el contrato verificador' }
		},
		FieldBlockNumber: 'el número de bloque',
		FieldBlockHash: 'el hash del bloque',
		FieldParentHash: 'el hash del bloque anterior',
		FieldTimestamp: 'la marca de tiempo del bloque',
		FieldGasLimit: 'el límite de gas del bloque',
		FieldMiner: 'el destinatario de las comisiones del bloque (miner)',
		FieldMixHash: 'el mixHash del bloque',
		FieldBaseFee: 'la comisión base',
		FieldDifficulty: 'la dificultad del bloque',
		FieldExcessBlobGas: 'el gas de blobs excedente (excessBlobGas)',
		FieldBlobGasUsed: 'el gas de blobs usado',
		FieldL1BlockNumber: 'el número de bloque de L1',
		FieldBalance: 'un saldo',
		FieldNonce: 'un nonce',
		FieldStorageWord: 'una palabra de almacenamiento',
		FieldTraceNonce: 'un nonce de la traza',
		FieldTraceBalance: 'un saldo de la traza',
		FieldTxIndex: 'la posición de la transacción en el bloque',
		FieldTxBlockNumber: 'el número de bloque de la transacción',
		PanicAssert: 'falló una aserción',
		PanicOverflow: 'desbordamiento aritmético (overflow o underflow)',
		PanicDivisionByZero: 'división o módulo entre cero',
		PanicInvalidEnum: 'un valor de enum no válido',
		PanicCorruptStorage: 'un arreglo de bytes corrupto en el almacenamiento',
		PanicPopEmpty: 'pop sobre un arreglo vacío',
		PanicOutOfBounds: 'un índice de arreglo fuera de rango',
		PanicTooMuchMemory: 'se asignó demasiada memoria',
		PanicUninitializedFunction: 'una llamada a una función sin inicializar',
		PanicUnknown: 'un código de panic desconocido',
		SafeGs010: 'no alcanza el gas para la transacción del Safe (safeTxGas)',
		SafeGs011: 'no se pudo pagar en ETH el reembolso de gas',
		SafeGs012: 'no se pudo pagar en el token de gas el reembolso de gas',
		SafeGs013: 'la llamada falló y, con safeTxGas y gasPrice en 0, toda la ejecución se revierte',
		SafeGs020: 'las firmas son demasiado cortas para el umbral',
		SafeGs021: 'la firma de un propietario que es un contrato no es válida',
		SafeGs025: 'falta la aprobación de este hash por parte de un propietario',
		SafeGs026: 'un firmante no es propietario, o los firmantes no están en orden ascendente',
		SafeGs001: 'el Safe no tiene umbral definido',
		ProxyEip1167: 'proxy mínimo EIP-1167',
		ProxyEip7511: 'proxy mínimo EIP-7511',
		ProxyEip1967: 'proxy EIP-1967',
		ProxyEip1822: 'proxy EIP-1822 (UUPS)',
		ProxyZeppelinOs: 'proxy de ZeppelinOS',
		ProxyEip2535: 'diamante EIP-2535',
		ProxySafe: 'proxy de Safe',
		ProxyEip897: 'proxy EIP-897',
		ProxyCompoundUnitroller: 'Unitroller al estilo de Compound (comptrollerImplementation)',
		Message: { base: 'mensaje', gender: 'm', forms: { de: 'del mensaje' } },
		Call: { base: 'llamada', gender: 'f', forms: { de: 'de la llamada' } },
		TemplateSend: 'Enviar',
		TemplateSendFrom: 'Enviar desde',
		TemplateApprove: 'Aprobar',
		TemplateIncreaseAllowance: 'Aumentar el límite de gasto',
		TemplateDecreaseAllowance: 'Reducir el límite de gasto',
		NetEthereum: 'Ethereum',
		NetSepolia: 'Sepolia',
		NetHoodi: 'Hoodi',
		NetBnbChain: 'BNB Chain',
		NetPolygon: 'Polygon',
		NetAvalanche: 'Avalanche C-Chain',
		NetGnosis: 'Gnosis',
		NetArbitrumOne: 'Arbitrum One',
		NetArbitrumNova: 'Arbitrum Nova',
		NetRobinhood: 'Robinhood Chain',
		NetOptimism: 'OP Mainnet',
		NetBase: 'Base',
		NetWorldChain: 'World Chain',
		NetUnichain: 'Unichain',
		NetInk: 'Ink',
		NetSoneium: 'Soneium',
		NetMantle: 'Mantle',
		NetCelo: 'Celo',
		NetXLayer: 'X Layer',
		NetArc: 'Arc',
		NetArcTestnet: 'Arc Testnet',
		NetTempo: 'Tempo',
		NetTempoModerato: 'Tempo Moderato',
		NetMonad: 'Monad',
		NetKaia: 'Kaia',
		NetKaiaKairos: 'Kaia Kairos',
		GapL1DataFee: 'la comisión por datos de L1, que se cobra además del gas',
		GapOperatorFee: 'la comisión del operador',
		GapArbitrumL1Gas:
			'el gas que se cobra por los datos de L1, que cuenta dentro del límite de gas (la ejecución aquí usa el límite completo)',
		GapFeeRecipient: 'a dónde envía la red las comisiones (Ethereum quema la comisión base)',
		GapSystemTransactions: 'las transacciones de sistema de la propia red',
		GapNoRefunds: 'que la red no reembolsa gas (aquí la cifra de gas sale más baja)',
		GapHalfLimitCharged: 'que la red cobra al menos la mitad del límite de gas',
		GapGasLimitCharged: 'que la red cobra el límite de gas completo',
		GapPip88Gas:
			'los costos de gas de PIP-88 de Polygon para el almacenamiento y algunos precompilados (aquí la cifra de gas sale más baja; un límite de gas justo puede agotarse en la cadena)',
		GapMonadGas:
			'los costos de gas propios de Monad para accesos en frío, almacenamiento, memoria y precompilados (un límite de gas justo puede agotarse en la cadena)',
		GapTempoGas:
			'el gas de Tempo por crear estado: 250,000 por cada nueva posición de almacenamiento o cuenta (un límite de gas justo puede agotarse en la cadena)',
		GapMantleTokenRatio:
			'el ajuste del gas de Mantle según su proporción de tokens, antes de Arsia',
		GapKaiaComputationCost:
			'el límite de costo de cómputo de Kaia, que puede detener una transacción a la que todavía le queda gas',
		GapFeeToken: 'las comisiones pagadas en un token en lugar de la moneda nativa',
		GapArcTransferLogs: 'el log Transfer que Arc escribe por cada movimiento de USDC nativo',
		GapSubsecondBlocks:
			'con qué segundo se marca el siguiente bloque: Base produce un bloque cada 200 ms y marca cinco con el mismo segundo, así que la ejecución toma el segundo del último bloque, y el siguiente puede llevar un segundo más',
		GapMonadDelegatedLimits: 'lo que Monad le rechaza a una cuenta delegada con EIP-7702',
		UnconfirmedTxGasCap: 'el límite de gas por transacción',
		UnconfirmedCodeSize: 'los límites de tamaño de los contratos',
		UnconfirmedPrecompileLimits: 'los límites de entrada de los precompilados',
		UnconfirmedP256Price: 'el precio en gas de P256VERIFY',
		UnconfirmedCalldataFloor: 'si se aplica el mínimo de calldata de EIP-7623',
		UnconfirmedGenesisRules: 'con qué reglas de Ethereum arrancó la red',
		UnconfirmedRevmAmsterdam: 'si las reglas Amsterdam de revm cubren todas las de la red',
		AccountYours: 'tu cuenta',
		AccountTheSenders: 'la cuenta del remitente',
		AccountTheSafe: 'el Safe',
		BuiltinArbitrumPrecompile: 'uno de los precompilados de Arbitrum (ArbSys y similares)',
		BuiltinArbitrumNodeInterface: 'NodeInterface de Arbitrum, al que solo responde un nodo',
		BuiltinArbOs: 'la cuenta propia de ArbOS',
		BuiltinStylusProgram: 'un programa Stylus (WebAssembly)',
		BuiltinBnbPrecompile: 'uno de los precompilados propios de BNB Chain',
		BuiltinCas20Token: 'un token CAS20 (los tokens nativos de BNB Chain, BEP-702)',
		BuiltinCas20System: 'la fábrica de CAS20 o uno de sus registros',
		BuiltinB20Token: 'un token B20 (los tokens nativos de Base)',
		BuiltinBaseSystem:
			'uno de los precompilados de sistema de Base (la fábrica y los registros de B20, el contexto de la transacción, el administrador de nonces)',
		BuiltinCeloTransfer: 'el precompilado de transferencias de Celo, que usa el token CELO',
		BuiltinAvalancheNativeAsset: 'uno de los precompilados de activos nativos de Avalanche',
		BuiltinAvalancheWarp: 'la mensajería Warp de Avalanche',
		BuiltinArcNativeCoin:
			'uno de los precompilados de la moneda nativa de Arc (USDC como moneda del gas)',
		BuiltinTip20Token: 'un token TIP-20 (las stablecoins de Tempo)',
		BuiltinTempoSystem:
			'uno de los precompilados de sistema de Tempo (comisiones, intercambio, registros, claves)',
		BuiltinMonadStaking: 'el precompilado de staking de Monad',
		BuiltinMonadReserve: 'el precompilado de saldo de reserva de Monad',
		BuiltinKaiaPrecompile: 'uno de los precompilados propios de Kaia',
		BuiltinKaiaLegacyPrecompile:
			'una dirección que es un precompilado propio de Kaia para los contratos desplegados antes de su fork Istanbul',
		StatusSucceeded: 'tuvo éxito',
		StatusFailed: 'falló',
		RunSucceedsWord: 'tiene éxito',
		RunFailsWord: 'falla',
		TraceRefused: 'los RPC consultados no entregaron la traza del bloque',
		TraceTooLarge: 'la traza del bloque era demasiado grande para descargarla',
		TraceInconsistent: 'la traza del bloque se contradecía, así que no se usó nada de ella',
		TraceOther: 'no se pudo usar la traza del bloque',
		GasNetworkRules:
			'las reglas de gas de esta red no están modeladas aquí, así que las cifras no son comparables',
		GasArbitrumNoL1: 'el recibo no dice cuánto de su gas se fue a datos de L1',
		GasRunInconclusive: 'la reejecución no terminó',
		SpenderPermit2: 'Permit2',
		NetEthereumMainnet: 'Ethereum Mainnet',
		HookPre: 'previo',
		HookPost: 'posterior',
		SafeCheckOwners: 'getOwners',
		SafeCheckThreshold: 'getThreshold',
		SafeCheckNonce: 'nonce',
		SafeCheckHash: 'getTransactionHash',
		SignInStatement: 'declaración',
		SignInResources: 'recursos'
	},
	/** De quién son las palabras de una cita (`QuoteBy`), como lo dice el título de la cita. */
	quoteBy: {
		Node: 'texto del nodo',
		Contract: 'texto del contrato',
		Channel: 'texto del servicio de código fuente',
		Descriptor: 'texto de quien publica el descriptor',
		List: 'texto de la lista de tokens',
		Provider: 'texto del proveedor',
		Request: 'texto de la propia solicitud',
		Tool: 'texto de la herramienta',
		Template: 'plantilla ERC-20 de Elume',
		Transport: 'texto de la propia consulta de red'
	},
	/**
	 * Cómo se une una lista que no es de sustantivos (`MsgSep`: cláusulas, oraciones, etiquetas y
	 * valores); una lista de sustantivos la une `Intl.ListFormat` (y → e, o → u).
	 */
	seps: {
		Comma: ', ',
		Semicolon: '; ',
		Dot: ' · ',
		And: ' y ',
		Colon: ': ',
		Space: ' '
	},
	/**
	 * Una posición en un orden: el número solo, agrupado como en México ("1,168"); la plantilla
	 * pone el sustantivo y "n.º" ("la transacción n.º {nth}"), porque el ordinal escrito
	 * ("168.º", "168.ª") depende del género del sustantivo.
	 */
	ordinal: (n: number, intl: string) => new Intl.NumberFormat(intl).format(n)
} satisfies LocaleWords;

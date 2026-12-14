/**
 * Mensajes del núcleo, firmas: la plantilla en español de México de cada id. Se esparce en `ES_MX`
 * (`../es-MX.ts`), cuyo `satisfies Templates` asegura que cada id tenga texto. Este archivo es solo
 * del autor de la localidad es-MX (docs/locales.md).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'No es JSON válido.',
	SigWhoSignsIt:
		'La solicitud no indica quién la firma, así que aquí no se determina si el firmante es el propietario de los tokens o de la orden, ni si lo obtenido va para el firmante.',
	SigNoPracticalDeadline:
		'La firma se puede enviar en cualquier momento, hasta que se use su nonce.',
	SigWhichTokenThisIs:
		'Aquí no se leen su nombre, su símbolo ni sus decimales; los montos están en unidades base.',
	SigWhetherTheNonceIsCurrent:
		'La firma solo se puede usar mientras el nonce del propietario en el token sea igual al firmado; aquí no se lee.',
	SigWhoTheSpenderIs:
		'Aquí no se comprueba si la dirección autorizada es un contrato conocido o la cuenta de alguien.',
	SigNoPracticalDeadline2:
		'La autorización se puede enviar en cualquier momento, hasta que se use o se cancele.',
	SigWhetherTheTokenHonoursThis:
		'Aquí no se comprueba si el contrato verificador implementa EIP-3009 tal como está especificado; eso depende de su código.',
	SigDataMayBeAHash:
		'El mensaje interno tiene 32 bytes: puede ser el hash de cualquier cosa (una transacción, otro mensaje), y la solicitud no muestra de qué.',
	SigWhatTheInnerMessageIs:
		'Sus bytes se muestran arriba; su significado lo pone quien pide la firma, y aquí no se interpreta.',
	SigNoDeadline:
		'Vencimiento 0: la firma se puede enviar en cualquier momento, hasta que se use su nonce.',
	SigWhichTokenThisIs2: 'Aquí no se leen su nombre ni su símbolo.',
	SigWhetherTheNonceIsCurrent2: 'Aquí no se lee el nonce del titular en el token.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 solo puede transferir un token si el firmante aprobó a Permit2 en ese token (un límite de gasto ERC-20); aquí no se lee.',
	SigWhetherTheNoncesAreCurrent:
		'Cada nonce firmado tiene que ser igual al nonce actual de Permit2 para este propietario, este token y esta dirección autorizada; aquí no se lee.',
	SigWhichTokensTheseAre:
		'Aquí no se leen nombres, símbolos ni decimales; los montos están en unidades base.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 solo puede transferir un token si el firmante aprobó a Permit2 en ese token; aquí no se lee.',
	SigWhetherTheNonceIsUnused:
		'Los nonces de Permit2 son de un solo uso, en cualquier orden; aquí no se lee si este ya se usó.',
	SigNothingGuaranteedInReturn:
		'Cada salida para el firmante tiene un mínimo de 0: una ejecución puede no pagarle nada al firmante.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 solo puede transferir un token si quien hace el intercambio aprobó a Permit2 en ese token; aquí no se lee.',
	SigWhoOwnsTheSafe:
		'Aquí no se lee si el firmante es uno de los propietarios, ni el umbral del Safe.',
	SigWhetherTheNonceIsCurrent3:
		'Aquí no se lee el nonce actual del Safe; un nonce futuro se puede seguir usando más adelante.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'El código que se ejecuta con DELEGATECALL actúa como el propio Safe. La simulación lo ejecuta una vez, sobre el estado de un bloque; no se sabe qué hace ese código en otros estados, ni qué efecto tendrá más adelante lo que cambie.',
	SigNothingComesBackToTheOfferer:
		'Ningún artículo de contraprestación se le paga al oferente: quien ejecute la orden se lleva los artículos ofrecidos, y cualquier pago va para otros.',
	SigWhatTheItemsAreWorth:
		'Aquí no se conocen los precios: compara lo que da la orden con lo que regresa al oferente.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Un artículo por criterios coincide con cualquier id bajo una raíz de Merkle (o con cualquier id, si la raíz es 0); aquí no se determina con cuáles.',
	SigWhetherTheCounterIsCurrent:
		'Aquí no se lee el contador del oferente en Seaport; si el oferente lo sube, la orden queda cancelada.',
	SigWhetherTheItemsCanMove:
		'Seaport (o el conduit) necesita la aprobación del oferente para cada token ofrecido; aquí no se lee.',
	SigWhatTheAppDataSays:
		'El appData es el hash de un documento que se guarda fuera de la cadena; puede incluir hooks que se ejecutan alrededor de la liquidación y una comisión de socio. Lo que dice solo se lee de un documento cuyo hash, calculado aquí, sea el firmado (consulta la sección appData).',
	SigWhetherTheTokensCanMove:
		'La liquidación necesita la aprobación del propietario para el token que vende (a favor del vault relayer de CoW Protocol); aquí no se lee.',
	SigTheOrderNeverExpires: 'Sus maker traits no fijan ningún vencimiento.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'La orden incluye una extensión o llamadas de interacción (ligadas a su salt); aquí no se interpreta lo que hacen.',
	SigWhetherTheTokensCanMove2:
		'El router necesita la aprobación de quien creó la orden para el activo que ofrece; aquí no se lee.',
	UnlimitedPermit2Allowance:
		'{spender} podría transferir todo el saldo del token {token} que tenga el firmante, hasta que venza la aprobación.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:La aprobación para el token {token} no vence. Vencimiento: {until}.|other:La aprobación para el token {token} sigue vigente hasta el {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} podría transferir todos los tokens del propietario, ahora y más adelante.',
	SpenderCouldTakeAllHolders:
		'{spender} podría transferir todos los tokens del titular, ahora y más adelante.',
	DelegatecallRunsAsSafe:
		'El código de la dirección {to} se ejecutaría como el propio Safe, con control total del almacenamiento y los activos del Safe.',
	DelegatecallReadsAsTokenCall:
		'Los datos son {name}, que parece una llamada normal a un token, pero con DELEGATECALL lo que se ejecuta es el propio código de {to}, como si fuera el Safe: haga lo que haga ese código con el nombre {name}, puede reescribir el almacenamiento del Safe (sus propietarios, su implementación) o mover los activos del Safe.',
	ChangesTheSafeItself:
		'La transacción llama a la función {name} del propio Safe: cambia quién controla el Safe o qué puede actuar en su nombre.',
	OneOwnerAlone:
		'La llamada pone el umbral del Safe en 1: a partir de ahí, cualquier propietario puede ejecutar lo que sea desde el Safe por sí solo.',
	OneOwnerAloneAdded:
		'La llamada pone el umbral del Safe en 1: a partir de ahí, cualquier propietario, incluido el que se agrega ({added}), puede ejecutar lo que sea desde el Safe por sí solo.',
	TokenSymbolDecimals:
		'{symbol}, {decimals|one:{decimals} decimal|many:{decimals} decimales|other:{decimals} decimales}',
	TokenSymbolNoDecimals: '{symbol} (no informa decimales)',
	TokenNoSymbolDecimals:
		'no informa símbolo; {decimals|one:{decimals} decimal|many:{decimals} decimales|other:{decimals} decimales}',
	TokenAnswersNeither: 'no responde a symbol() ni a decimals(): tal vez no sea un token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'sin límite',
	RawUnitsParen: '{n} (unidades base)',
	AmountAtBlock: '{amount} en el bloque {block}',
	SignedIsWholeBalance:
		'el monto firmado es igual a todo el saldo de este token que tiene quien paga, en el bloque {block}',
	BalanceUndetermined: 'sin determinar: el token no responde a balanceOf',
	AuthorizationStateUnused:
		'sin usar en el bloque {block}: authorizationState es false, así que el token la aceptaría una vez',
	AuthorizationStateUsed:
		'authorizationState es true en el bloque {block}: este nonce ya se usó o se canceló, así que el token ya no acepta esta firma.',
	AuthorizationStateUnanswered:
		'El contrato no responde a authorizationState(authorizer, nonce): no se determina si esta autorización ya se usó, y puede que el contrato no implemente EIP-3009.',
	TokenNonceCurrent: 'vigente: {nonce} es el siguiente que espera el token',
	TokenNonceUsed:
		'El token espera el nonce {nonce}; el nonce {signed} de esta firma ya se usó, así que la firma ya no se puede enviar.',
	TokenNonceLater:
		'El token espera el nonce {nonce}; esta firma (nonce {signed}) solo se podrá usar después de que se usen los anteriores.',
	TokenNonceUnanswered:
		'El contrato no responde a nonces(owner): puede que no implemente este permit.',
	DomainMatches:
		'coincide con {getter} del propio contrato: el dominio que firma la solicitud es el que valida este contrato (si se limita a una cadena depende del propio dominio, como se indica arriba)',
	DomainDiffers:
		'En el contrato, {getter} da {theirs}, no el valor {computed} calculado a partir de la solicitud: una firma sobre esta solicitud no se validaría ahí (difieren el nombre, la versión, la cadena o el contrato).',
	DomainUnanswered: 'El contrato no responde a {getter}.',
	Permit2NotApproved:
		'El firmante no ha aprobado a Permit2 en el token {token}: mientras no se envíe una aprobación de Permit2 en ese token, la firma no puede moverlo.',
	NonceCurrent: 'vigente: {nonce}',
	NonceUnused: 'sin usar',
	Permit2NonceUsed:
		'{who} espera el nonce {nonce} para este token y esta dirección autorizada; el nonce firmado {signed} ya no se puede usar.',
	Permit2NonceLater:
		'{who} espera el nonce {nonce}; el nonce firmado {signed} todavía no se puede usar.',
	Permit2NonceMarkedUsed: '{who} marcó como usado el nonce de esta firma: ya no se puede usar.',
	SignerNotSafeOwner:
		'{signer} no está entre los propietarios del Safe: el Safe no cuenta esta firma.',
	NoGetOwners: 'El contrato verificador no responde a getOwners().',
	SafeThresholdNeeded:
		'{n|one:se necesita {n} firma|many:se necesitan {n} firmas|other:se necesitan {n} firmas}',
	SafeNonceCurrent: 'vigente: {nonce}, la siguiente transacción por ejecutar',
	SafeNonceAlreadyUsed:
		'El nonce del Safe es {nonce}: ya se ejecutó una transacción con el nonce {signed}, así que esta ya no se puede ejecutar.',
	SafeNonceLater:
		'El nonce del Safe es {nonce}: esta transacción (nonce {signed}) solo se puede ejecutar después de las anteriores.',
	NftNotOfferers:
		'{collection} #{id} pertenece a {owner}, no al oferente: la orden no se puede ejecutar mientras sea así.',
	OperatorMayMoveItems:
		'{operator} puede mover los artículos de esta colección que tiene el oferente',
	OperatorNotApproved:
		'El oferente no ha aprobado a {operator} en la colección {collection}: los artículos ofrecidos no se pueden mover hasta que lo haga, así que la orden no se puede ejecutar tal como está.',
	OperatorUnanswered:
		'La colección {collection} no responde a isApprovedForAll: no se sabe si los artículos se pueden mover.',
	SeaportCancelled:
		'El contador del oferente es {counter}, no el valor firmado {signed}: Seaport ya no acepta esta orden.',
	NoGetCounter: 'El contrato verificador no responde a getCounter().',
	PartyNoCode: '{address}: sin código en el bloque {block}',
	PartyNoCodeSigner: '{address}: sin código en el bloque {block} (el firmante)',
	PartyDelegated: '{address}: una cuenta delegada (EIP-7702) a {delegate}',
	PartyContract:
		'{address}: un contrato ({bytes|one:{bytes} byte|many:{bytes} bytes|other:{bytes} bytes} de código)',
	CodeIsPublishedHere:
		'{name}: su código es el del despliegue publicado de {kind} ({address}), y esta es esa dirección',
	CodeIsPublishedElsewhere:
		'{name}: su código es el del despliegue publicado de {kind} ({address}), desplegado de nuevo en esta dirección',
	DeadlineInDays:
		'{days|one:alrededor de {days} día|many:alrededor de {days} días|other:alrededor de {days} días} después de la hora del bloque {block} ({time}), según se lee en la cadena',
	DeadlineUnderADay:
		'menos de un día después de la hora del bloque {block} ({time}), según se lee en la cadena',
	WhatIsSignedUndetermined:
		'Sin determinar: la exportación no dice qué Safe ni en qué cadena (no incluye {fields}), y el hash que firman los propietarios se calcula sobre ambos.',
	FieldsNotSigned:
		'{n|one:{fields} es un campo que ningún tipo declara, así que no forma parte de lo que se firma, aunque una página podría mostrarlo.|many:{fields} son campos que ningún tipo declara, así que no forman parte de lo que se firma, aunque una página podría mostrarlos.|other:{fields} son campos que ningún tipo declara, así que no forman parte de lo que se firma, aunque una página podría mostrarlos.}',
	FormatNotRecognized:
		'Lo que permite esta firma lo decide el código del contrato {contract}: los campos del mensaje se muestran arriba, pero aquí no se interpreta su significado.',
	FormatNotRecognizedNoContract:
		'Lo que permite esta firma lo decide el código del contrato que la valida: los campos del mensaje se muestran arriba, pero aquí no se interpreta su significado.',
	DomainNoChainId:
		'El dominio no tiene chainId, así que la misma firma es válida en todas las cadenas donde el contrato verificador acepte este dominio.',
	DomainChainNotSigned:
		'El dominio nombra una cadena, pero su tipo no incluye chainId, así que la cadena no se firma: la misma firma es válida en todas las cadenas donde el contrato verificador acepte este dominio.',
	OrderBuysPaidElsewhere: 'Lo que compra la orden se le paga a {receiver}, no al firmante.',
	OrderReceivesPaidElsewhere: 'Lo que recibe la orden se le paga a {receiver}, no al firmante.',
	LibraryMultiSendCallOnly:
		'El código del destino es {name} (su hash es el que publica safe-deployments): una biblioteca que Safe publica para usarse con DELEGATECALL, que ejecuta las llamadas del lote una tras otra, cada una desde el Safe, y rechaza el lote completo si alguna es un DELEGATECALL. Se ejecuta como el Safe, así que lo que hace lo hace el propio Safe.',
	LibraryMultiSend:
		'El código del destino es {name} (su hash es el que publica safe-deployments): una biblioteca que Safe publica para usarse con DELEGATECALL, que ejecuta las llamadas del lote una tras otra, cada una desde el Safe. Se ejecuta como el Safe, así que lo que hace lo hace el propio Safe.',
	LibrarySignMessageLib:
		'El código del destino es {name} (su hash es el que publica safe-deployments): una biblioteca que Safe publica para usarse con DELEGATECALL, que marca un mensaje como firmado por el Safe (para las validaciones EIP-1271), en el almacenamiento del Safe. Se ejecuta como el Safe, así que lo que hace lo hace el propio Safe.',
	LibraryCreateCall:
		'El código del destino es {name} (su hash es el que publica safe-deployments): una biblioteca que Safe publica para usarse con DELEGATECALL, que despliega un contrato desde el Safe, que figura como quien lo despliega. Se ejecuta como el Safe, así que lo que hace lo hace el propio Safe.',
	LibrarySafeMigration:
		'El código del destino es {name} (su hash es el que publica safe-deployments): una biblioteca que Safe publica para usarse con DELEGATECALL, que cambia el Safe a otro singleton de Safe publicado y puede configurar su fallback handler. Se ejecuta como el Safe, así que lo que hace lo hace el propio Safe.',
	LibrarySafeToL2Migration:
		'El código del destino es {name} (su hash es el que publica safe-deployments): una biblioteca que Safe publica para usarse con DELEGATECALL, que cambia el Safe a la versión L2 de su singleton. Se ejecuta como el Safe, así que lo que hace lo hace el propio Safe.',
	LibraryWithBatch:
		'{library} El lote tiene {n|one:{n} llamada, que no es un DELEGATECALL; la simulación muestra lo que hace.|many:{n} llamadas, ninguna con DELEGATECALL; la simulación muestra lo que hacen.|other:{n} llamadas, ninguna con DELEGATECALL; la simulación muestra lo que hacen.}',
	UnlimitedPermit2Expired:
		'La firma otorga una aprobación sin límite de monto para el token {token}, pero esa aprobación venció antes del bloque leído (vencimiento: {at}): nadie puede transferir nada con ella.',
	GrantHolds: '{meaning} Esto se cumple si {rests}.',
	GrantMeansPermit:
		'Quien tenga esta firma puede enviarla al contrato del token. Con eso, {spender} obtiene una aprobación {unlimited|true:sin límite|false:de {amount} {amount|one:unidad base|many:unidades base|other:unidades base}} sobre los tokens de {owner} (que reemplaza cualquier aprobación vigente) y puede transferir hasta esa cantidad en cualquier momento: la aprobación en sí no vence, y la fecha límite solo marca hasta cuándo se puede enviar la firma.',
	GrantMeansTransferAuth:
		'{receive|true:Solo {to} (el beneficiario del pago, como quien llama a receiveWithAuthorization) puede enviar esta firma|false:Quien tenga esta firma puede enviarla} al contrato del token, que entonces mueve {unlimited|true:un monto sin límite|false:{amount} {amount|one:unidad base|many:unidades base|other:unidades base}} de ese token desde {from} a {to}, una sola vez: después, el nonce queda usado. Solo se puede enviar después de la hora de “Se puede usar después de” y antes de la hora de “Se puede usar antes de”.',
	GrantMeansSafeMessage:
		'Cuando firmen esto tantos propietarios del Safe (dirección: {safe}) como pide su umbral, el Safe pasa a responder a isValidSignature (ERC-1271) que el mensaje interno está firmado por el Safe: cualquier contrato que acepte la firma del Safe sobre ese mensaje actúa entonces en consecuencia. El propio mensaje interno no dice qué significa.',
	GrantMeansAuthority:
		'Quien tenga esta firma puede enviarla al contrato de destino ({at}, función {function}), y entonces {who} puede actuar ahí en nombre {signer|true:del firmante|false:de {owner}}: {scope}',
	GrantMeansAuthorityRevoked:
		'Quien tenga esta firma puede enviarla al contrato de destino ({at}, función {function}), y entonces {who} pierde el derecho de actuar ahí en nombre {signer|true:del firmante|false:de {owner}}.',
	ScopeComet:
		'en Compound III (Comet; allowBySig está en su extensión CometExt), un gestor (manager) puede retirar y transferir el activo base y el colateral de la cuenta, y pedir préstamos con cargo a la cuenta (hasPermission de Comet).',
	ScopeMorpho:
		'en Morpho Blue, una dirección con autorización puede retirar activos, pedir préstamos y retirar colateral en nombre de la cuenta (_isSenderAuthorized de Morpho).',
	ScopeAave:
		'en Aave V3, quien recibe la delegación puede pedir préstamos con el crédito de quien delega, hasta el monto firmado (delegación de crédito): la deuda es de quien delega.',
	GrantMeansCancelAuth:
		'Quien tenga esta firma puede enviarla al contrato del token, que entonces marca como usada la autorización de {authorizer} con este nonce: esa autorización ya no se puede enviar.',
	GrantMeansDaiAllowed:
		'Quien tenga esta firma puede enviarla al contrato del token. Con eso, el límite de gasto de {spender} sobre los tokens de {holder} queda en el máximo de uint256 (sin límite), y la dirección autorizada puede usarlo en cualquier momento.',
	GrantMeansDaiRevoked:
		'Quien tenga esta firma puede enviarla para poner en 0 el límite de gasto de {spender} sobre los tokens de {holder}.',
	GrantMeansPermit2Allowance:
		'Quien tenga esta firma puede enviarla a Permit2 hasta la fecha límite de la firma. Con eso, Permit2 permite que {spender} transfiera, a través de Permit2, {unlimited|true:un monto sin límite|false:hasta {amount} {amount|one:unidad base|many:unidades base|other:unidades base}} del token {token} desde la cuenta del firmante, hasta que venza la aprobación; cada transferencia reduce el límite de gasto{largest|true:, salvo que una aprobación sin límite nunca se reduce|false:}.',
	GrantMeansPermit2Transfer:
		'Solo {spender} puede usar esta firma, una sola vez y hasta la fecha límite, para transferir {unlimited|true:un monto sin límite|false:hasta {amount} {amount|one:unidad base|many:unidades base|other:unidades base}} del token {token} desde la cuenta del firmante a la dirección que elija: el destinatario no forma parte de lo firmado.',
	GrantMeansUniswapXRejected:
		'El reactor rechaza esta orden tal como está firmada: {reasons}. No puede usar esta firma, así que con ella no se transfiere nada.',
	GrantMeansUniswapX:
		'Hasta la fecha límite de la orden, un ejecutor puede hacer que el reactor la ejecute, una sola vez: el reactor toma {unlimited|true:un monto sin límite|false:hasta {amount} {amount|one:unidad base|many:unidades base|other:unidades base}} del token {token} de {swapper} a través de Permit2 y se lo da al ejecutor, {pays|UniswapXPaysNothing:que no tiene que pagar nada a cambio (la orden no tiene salidas)|other:que en la misma transacción tiene que pagar {pays}}; si alguna salida se queda corta, toda la ejecución revierte. Dentro de estos límites, los montos dependen de cuándo se ejecute la orden{cosigner|true: y del cofirmante|false:}.',
	UniswapXPays:
		'{unlimited|true:un monto sin límite|false:al menos {amount} {amount|one:unidad base|many:unidades base|other:unidades base}} del token {token} para {to}',
	UniswapXPaysNothing: 'nada (la orden no tiene salidas)',
	UxRejectInputAbove: 'el monto inicial de su entrada es mayor que el final (IncorrectAmounts)',
	UxRejectOutputBelow: 'el monto inicial de una salida es menor que el final (IncorrectAmounts)',
	UxRejectBothDecay: 'tanto su entrada como una salida tienen decaimiento (InputAndOutputDecay)',
	UxRejectEndBeforeStart: 'su decaimiento termina antes de empezar (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'su fecha límite llega antes de que termine el decaimiento (DeadlineBeforeEndTime)',
	UxRejectCurve: 'una curva de decaimiento tiene más de 16 puntos (InvalidDecayCurve)',
	UxRejectReactor:
		'la orden indica {reactor} como su reactor, no la dirección autorizada (InvalidReactor)',
	UxRejectToken:
		'la transferencia firmada es del token {signed}, no del token {input}, que es la entrada de la orden',
	UxRejectAmount:
		'la transferencia firmada es de hasta {signed} {signed|one:unidad base|many:unidades base|other:unidades base}, no de la entrada máxima de la orden ({input})',
	UxRejectNonce: 'el nonce firmado no es el de la orden',
	UxRejectDeadline: 'la fecha límite firmada no es la de la orden',
	UxRejectedNotFillable:
		'{reasons^}. Lo que muestra la orden no es lo que se puede ejecutar: el reactor arma la transferencia a partir de la orden y la comprueba, así que esta firma no sirve para ella.',
	GrantMeansSafeTx:
		'Con esta firma, un propietario aprueba exactamente esta transacción (este nonce). Cuando la hayan aprobado suficientes propietarios (el umbral del Safe), cualquiera puede ejecutarla, y el Safe {delegate|true:hace un DELEGATECALL a la dirección {to}|false:llama a la dirección {to}}{data|true: con los datos de arriba|false:}{paid|true:, y luego le paga a {receiver} un reembolso de gas: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:El oferente|false:La propia zona}, o quien apruebe la zona {zone}, puede ejecutar la orden mientras sea válida (una orden restringida, como Seaport define FULL_RESTRICTED y PARTIAL_RESTRICTED), y quien la ejecute recibe del oferente todos los artículos ofrecidos, siempre que cada artículo de la contraprestación se le pague a su destinatario en la misma ejecución.',
	GrantMeansSeaportOpen:
		'Quien ejecute la orden mientras sea válida (cualquiera: el tipo de orden no lo restringe) recibe del oferente todos los artículos ofrecidos, siempre que cada artículo de la contraprestación se le pague a su destinatario en la misma ejecución.',
	GrantMeansCowSell:
		'Hasta que la orden venza, los solvers pueden liquidarla: vender hasta {sell_amount} {sell_amount|one:unidad base|many:unidades base|other:unidades base} del token {sell} (más una comisión de hasta {fee}) por al menos {buy_amount} {buy_amount|one:unidad base|many:unidades base|other:unidades base} del token {buy}, y lo obtenido va {owner|true:para el propietario de la orden|false:para {to}}.',
	GrantMeansCowBuy:
		'Hasta que la orden venza, los solvers pueden liquidarla: comprar exactamente {buy_amount} {buy_amount|one:unidad base|many:unidades base|other:unidades base} del token {buy} por como máximo {sell_amount} {sell_amount|one:unidad base|many:unidades base|other:unidades base} del token {sell} (más una comisión de hasta {fee}); lo comprado va {owner|true:para el propietario de la orden|false:para {to}}.',
	GrantMeansCowKindUnknown:
		'El tipo de la orden es {kind}, ni sell ni buy: el contrato de liquidación la rechaza.',
	GrantMeansOneInchExtension:
		'Quien pueda ejecutar la orden (más arriba) puede, hasta que venza, quedarse con el activo de quien creó la orden a cambio del activo que pide la orden; la orden tiene una extensión, que puede cambiar los montos, así que el tipo de cambio firmado no es un límite (más abajo).',
	GrantMeansOneInch:
		'Quien pueda ejecutar la orden (más arriba) puede, hasta que venza, quedarse con el activo de quien creó la orden a cambio del activo que pide la orden, al tipo de cambio firmado; una ejecución parcial toma una parte proporcional, salvo que la orden no permita ejecuciones parciales.',
	RestsEip2612: 'el token implementa EIP-2612 tal como lo especifica la EIP',
	RestsEip3009: 'el token implementa EIP-3009 tal como lo especifica la EIP',
	RestsSafeFallbackHandler:
		'el fallback handler del Safe es el CompatibilityFallbackHandler de Safe, tal como Safe lo publica',
	RestsPublishedSource: 'el contrato implementa esto tal como lo hace su código fuente publicado',
	RestsDaiPermit:
		'el token implementa el permit de DAI (allowed: el máximo de uint256, si no, 0; expiry 0: sin vencimiento)',
	RestsPermit2Allowance:
		'el contrato verificador es Permit2, tal como se publicó (AllowanceTransfer)',
	RestsPermit2Signature:
		'el contrato verificador es Permit2, tal como se publicó (SignatureTransfer)',
	RestsNotPermit2:
		'el contrato verificador se comporta como Permit2, cosa que aquí no ocurre (consulta los riesgos)',
	RestsUniswapX:
		'la dirección autorizada es el contrato {reactor} de UniswapX, tal como se publicó, en la dirección que UniswapX lista para la red {chain} (lista de Elume; aquí no se comprueba que el código en esa dirección sea este reactor){canonical|true:|false:, y el contrato verificador se comporta como Permit2, cosa que aquí no ocurre (consulta los riesgos)}',
	RestsSafeVersion:
		'el Safe en la dirección verificadora es un Safe 1.1.1 o posterior, tal como se publicó',
	RestsSeaport: 'el contrato verificador es Seaport, tal como se publicó',
	RestsNotSeaport:
		'el contrato verificador se comporta como Seaport, cosa que aquí no ocurre (consulta los riesgos)',
	RestsCow:
		'el contrato verificador es el contrato de liquidación de CoW Protocol, tal como se publicó (GPv2Order)',
	RestsNotCow:
		'el contrato verificador se comporta como el contrato de liquidación de CoW Protocol, cosa que aquí no ocurre (consulta los riesgos)',
	RestsOneInch:
		'el contrato verificador es el router de 1inch, y sus maker traits siguen la disposición que indica el MakerTraitsLib que publica el protocolo (leído de su código fuente, sin compararlo con el código desplegado)',
	RestsNotOneInch:
		'el contrato verificador se comporta como el router de 1inch, cosa que aquí no ocurre (consulta los riesgos)',
	OrderPaysTheOfferer:
		'Por {n|one:el elemento|many:los {n} elementos|other:los {n} elementos} que entrega, la orden paga al oferente {back}, tal como está firmada. Aquí no se conocen los precios: compara lo que valen esos elementos con esa cantidad.',
	SigDeadlineFarOff:
		'El plazo de la firma es {time}: hasta entonces se puede enviar en cualquier momento, mientras no se use su nonce.',
	CancelPermitNonce:
		'Mientras no se envíe, esta firma se puede usar hasta su plazo. Poner la autorización en 0 no la cancela: eso deja como está el nonce de permit del propietario, y la firma todavía se puede enviar después. Solo agotar ese nonce la cancela: enviar otro permit del propietario con el mismo nonce (ni EIP-2612 ni DAI definen una función que cancele un permit).',
	CancelPermit2Allowance:
		'Mientras no se envíe, esta firma se puede usar hasta su plazo. Revocar la autorización de Permit2 (approve a 0, o lockdown) no la cancela: ninguno de los dos cambia el nonce para el que está firmada, y enviarla después vuelve a fijar la autorización. {function} de Permit2, enviada desde la cuenta de quien firma, la cancela al hacer avanzar ese nonce.',
	CancelPermit2Unordered:
		'Mientras no se use, esta firma se puede usar hasta su plazo, sin importar qué autorización se revoque. {function} de Permit2, enviada desde la cuenta de quien firma, la cancela al marcar su nonce como usado.',
	SafeModuleActsAlone:
		'La llamada habilita {module} como módulo del Safe: a partir de ahí, esa dirección puede ejecutar cualquier transacción desde el Safe (execTransactionFromModule), moviendo todo lo que tiene, sin la firma de ningún propietario, hasta que se deshabilite el módulo.',
	UxEveryOutputToOthers: 'Cada salida paga a otra dirección, ninguna a quien firma: {outputs}.',
	UxOutputTo: 'al menos {amount} del token {token} a {to}',
	FormatNotContractDetail:
		'El mensaje tiene el formato de {what}, pero su dominio indica {at}, no el contrato canónico de {what}. Solo el código en {at} decide qué hace ahí esta firma.',
	RecipientNotSigned: 'El spender ({spender}) decide a dónde van los tokens cuando usa la firma.',
	WitnessSigned: 'tipo {kind}, que se muestra en el mensaje de arriba',
	WitnessNotInterpreted:
		'El witness ({kind}) se firma junto con la transferencia; a qué compromete (una orden, sus salidas, sus destinatarios) lo decide el código del spender y aquí no se interpreta.'
} satisfies Partial<Record<MsgKey, Template>>;

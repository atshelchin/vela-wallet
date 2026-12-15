/**
 * El modo simple en español de México: cada oración, leyenda y condición es una plantilla
 * (src/lib/locale/text/template.ts) que `variants.ts` elige y llena. El selector de perspectiva
 * (`{@who|signer:…|observer:…}`) le habla a quien va a firmar (presente, tú) o habla de una
 * transacción ya enviada (pretérito: "Esta transacción permitió que…").
 *
 * Cómo encajan las frases. `variants.ts` mete frases de esta tabla dentro de otras (activo,
 * cuenta, contraparte), y ningún valor recibe de la plantilla un artículo o una contracción:
 * - contraparte ({whom}, {spender}, {to}, {from}, {controller}…: un nombre, una dirección, "una
 *   dirección que la solicitud no indica"): nunca empieza con "el", así que puede ir después de
 *   "a", "de", "que", un verbo, o como sujeto (`{spender^}`);
 * - cuenta ({owner}, {whose}, {account}: "tu cuenta", "la cuenta del remitente", "el Safe 0x…",
 *   "el Safe", "esa cuenta", una dirección): puede empezar con "el", así que nunca va después de
 *   "a" o "de": va como sujeto, después de "que" ("los USDT que tiene {owner}", "de lo que tiene
 *   {owner}"), de "desde", "sobre", "en", "por", "con", "como";
 * - activo ({asset}, {symbol}: "USDT", "tus USDT", "los USDT que tiene el Safe 0x…", "tokens del
 *   contrato 0x…", "tokens"): sin artículo de la plantilla; después de "de" solo cuando es un
 *   activo con nombre, nunca después de "a";
 * - de quién es el activo va detrás: "tus {asset}", "los {asset} del remitente", "que tiene {owner}".
 * "Sin límite" es siempre de monto, nunca de tiempo; "hasta" antes de una fecha es el fin de la
 * validez; "antes de" solo donde el inglés dice "before".
 */
export const BRIEF_ES_MX = {
	w: {
		noone: 'una dirección que esta línea no indica (ver el paso ①)',
		tokens: 'tokens',
		you: '{@who|signer:tu cuenta|observer:la cuenta del remitente}',
		yourAccount: '{@who|signer:tu cuenta|observer:la cuenta del remitente}',
		balanceAt:
			'{@who|signer:{all|true:todos |false:}{owned|true:los tokens del contrato {at} que tiene {owner}|false:tus tokens del contrato {at}}|observer:{all|true:todos |false:}{owned|true:los tokens del contrato {at} que tiene {owner}|false:los tokens del contrato {at} que tiene el remitente}}',
		assets: 'activos',
		thisAccount: '{safe|true:el Safe|false:esa cuenta}',
		nativeNote: 'moneda nativa: la propia de la red en que se use (la solicitud no define una red)',
		prose: '{text}',
		sep: ' · ',
		contains: 'Lo que contiene (nada de esto ocurre):',
		notHappening: 'lo que la solicitud intenta hacer; en esta simulación no ocurre',
		customError: 'error personalizado {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{units} {wei|true:wei|false:unidades base} {less|true:menos|false:más}',
		callIndex: 'llamada {n}',
		verbatim: '{text} (redacción propia de Elume)',
		owned: 'los {asset} que tiene {owner}',
		yours: '{@who|signer:tus {asset}|observer:los {asset} del remitente}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} unidades base{hasAsset|true: de {asset}|false:}',
		unlimited: 'sin límite',
		safe: 'el Safe {address}',
		tokenPending: 'tokens (leyendo su nombre)',
		tokenAt: 'tokens del contrato {address}',
		tokensAt: 'tokens del contrato {address}',
		describedBy:
			'según el descriptor ERC-7730 que publicó {hasOwner|true:{owner}|false:alguien que el descriptor no nombra}{via|true: para la implementación que ejecuta este proxy|false:} · {attested|true:con atestación|false:sin atestación}',
		field: '{label}: {value}',
		unresolved: 'unidades sin determinar (valor sin convertir: {raw})',
		undisplayed: 'argumentos que el descriptor no muestra: {names}',
		notEffective: 'no tiene efecto ahora',
		controlAny: 'la configuración de control',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL a {target}{named|true:, {name}|false:}|named:llamada a {name} en {target}|selector:llamada a {target}, que por su selector se lee como {name}|other:llamada a {target}}',
		payment: '{amount} para {to}',
		payments: '{list}{hasMore|true:; +{more} más|false:}',
		giveMany: '{asset} ×{n}',
		gives:
			'{list}{more|=0:|one:, +{more} grupo más|many:, +{more} grupos más|other:, +{more} grupos más}',
		proceed: '{amount} para {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'los elementos de arriba',
		aSource: 'una fuente',
		explorerName: '{name} (el nombre que le da un explorador de bloques)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} y {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Permites que {whom} gaste un monto sin límite en la práctica: hasta {amount} {owned|true:de lo que tiene {owner}|false:de tu cuenta}.|observer:Esta transacción permitió que {whom} gastara un monto sin límite en la práctica: hasta {amount} {owned|true:de lo que tiene {owner}|false:de la cuenta del remitente}.}',
		upToCapped:
			'{@who|signer:Permites que {whom} gaste hasta {amount} {owned|true:de lo que tiene {owner}|false:de tu cuenta}.|observer:Esta transacción permitió que {whom} gastara hasta {amount} {owned|true:de lo que tiene {owner}|false:de la cuenta del remitente}.}',
		unlimitedAll:
			'{@who|signer:Permites que {whom} gaste {unnamed|true:{balance}|false:cualquier monto de {asset}}.|observer:Esta transacción permitió que {whom} gastara {unnamed|true:{balance}|false:cualquier monto de {asset}}.}',
		upToAll:
			'{@who|signer:Permites que {whom} gaste {unnamed|true:{balance}|false:{hasAmount|true:cualquier monto de {asset}|false:{asset}}}.|observer:Esta transacción permitió que {whom} gastara {unnamed|true:{balance}|false:{hasAmount|true:cualquier monto de {asset}|false:{asset}}}.}',
		allNote: 'monto: {amount}',
		all: '{@who|signer:Permites que {whom} mueva {unnamed|true:{balance}|false:cualquier monto de {asset}}.|observer:Esta transacción permitió que {whom} moviera {unnamed|true:{balance}|false:cualquier monto de {asset}}.}',
		onceAny:
			'{@who|signer:Permites que {whom} tome una sola vez cualquier monto de {asset}.|observer:Esta transacción permitió que {whom} tomara una sola vez cualquier monto de {asset}.}',
		onceUpTo:
			'{@who|signer:Permites que {whom} tome una sola vez hasta {amount} {owned|true:de lo que tiene {owner}|false:de tu cuenta}.|observer:Esta transacción permitió que {whom} tomara una sola vez hasta {amount} {owned|true:de lo que tiene {owner}|false:de la cuenta del remitente}.}',
		once: '{@who|signer:Permites que {whom} tome {asset} una sola vez.|observer:Esta transacción permitió que {whom} tomara {asset} una sola vez.}',
		revokeNote: 'límite de gasto fijado en {amount}',
		revoke:
			'{@who|signer:Revocas la aprobación de {asset} que tiene {whom}.|observer:Esta transacción revocó la aprobación de {asset} que tenía {whom}.}'
	},
	run: {
		unread: 'no se leyó el saldo de {token}',
		balances: 'saldos: {list}',
		changesInAll: '{n|one:{n} cambio|many:{n} cambios|other:{n} cambios} en total',
		changesIn: 'los cambios ocurren en {owner}',
		controlAny: 'cambia qué código ejecuta una cuenta o quién la administra',
		grants: '{n|one:{n} aprobación|many:{n} aprobaciones|other:{n} aprobaciones}',
		grant:
			'Aprobación vigente: {unlimited|true:{unnamed|true:{symbol} sin límite de monto|false:{hasSymbol|true:{symbol}|false:tokens} sin límite de monto}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:un límite de gasto}}}{hasSpender|true: para {spender}|false:}',
		readBack: 'límite de gasto leído después: {amount}',
		revocations: '{n|one:{n} revocación|many:{n} revocaciones|other:{n} revocaciones} en total',
		revoked:
			'Aprobación revocada: {hasSpender|true:{spender}|false:la dirección autorizada} ya no puede gastar {hasSymbol|true:{symbol}|false:el token}',
		nonce:
			'nonce de la autorización {n}: {used|yes:ya se usó (esta firma no se puede usar)|no:todavía sin usar|other:no se determinó si ya se usó}'
	},
	order: {
		toYou: '{@who|signer:{n} para ti|observer:{n} para el remitente}',
		toOthers: '{n} para otras direcciones',
		pays: 'quien la ejecute entrega {n|one:{n} artículo|many:{n} artículos|other:{n} artículos}{hasSplit|true:: {split}|false:}',
		paysSplit: 'quien la ejecute entrega: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} envía|false:Envías} {what} a {to}.|observer:{owned|true:{owner^} envió|false:El remitente envió} {what} a {to}.}',
		ReceiveAsset:
			'{@who|signer:Recibes {what}{hasFrom|true: de {from}|false:}.|observer:El remitente recibió {what}{hasFrom|true: de {from}|false:}.}',
		SwapOther: 'otro token',
		SwapVia: 'a través de {via}',
		Swap: '{@who|signer:Intercambias {give} por {get}.|observer:Esta transacción intercambió {give} por {get}.}',
		Order:
			'{@who|signer:Colocas una orden para vender {give}{hasGet|true: a cambio de {get}|false:}.|observer:Esta transacción colocó una orden para vender {give}{hasGet|true: a cambio de {get}|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} artículo|many:{items} artículos|other:{items} artículos} de {kinds|one:{kinds} colección|many:{kinds} colecciones|other:{kinds} colecciones}',
		OrderManyItems: '{items|one:{items} artículo|many:{items} artículos|other:{items} artículos}',
		OrderManyAmong: 'entre ellos {asset}',
		OrderMany:
			'{@who|signer:Colocas una orden para vender {what} de una sola vez{hasGet|true:, a cambio de {get} en total|false:}.|observer:Esta transacción colocó una orden para vender {what} de una sola vez{hasGet|true:, a cambio de {get} en total|false:}.}',
		HandControl:
			'{@who|signer:Le entregas a {to} el control sobre {hasWhose|true:{whose}|false:la cuenta}.|observer:Esta transacción le entregó a {to} el control sobre {hasWhose|true:{whose}|false:la cuenta}.}',
		NameDelegate:
			'{@who|signer:Permites que {controller} opere en {hasScope|true:{scope}|false:un contrato} {hasWhose|true:con lo que tiene {whose}|false:en tu nombre}{hasAmount|true:, hasta {amount}|false:}.|observer:Esta transacción permitió que {controller} operara en {hasScope|true:{scope}|false:un contrato} {hasWhose|true:con lo que tiene {whose}|false:en nombre del remitente}{hasAmount|true:, hasta {amount}|false:}.}',
		DelegateAccountThis: 'esta cuenta',
		DelegateAccount:
			'{@who|signer:Entregas el control sobre {whose} al código de {delegate}{hasN|true: (en {n|one:{n} autorización|many:{n} autorizaciones|other:{n} autorizaciones})|false:}{hasBefore|true:, en lugar del código de {before}, que es el que ejecuta ahora|false:}.|observer:Esta transacción entregó el control sobre {whose} al código de {delegate}{hasN|true: (en {n|one:{n} autorización|many:{n} autorizaciones|other:{n} autorizaciones})|false:}{hasBefore|true:, en lugar del código de {before}, que era el que ejecutaba|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Firmas una autorización de transferencia{hasGive|true: por {give}|false:}{hasOwner|true: desde {owner}|false:} para {to}, de un solo uso{ends|true:, válida solo antes del {until}|false:, que nunca vence}{hasBy|true:, que solo {by} puede presentar|false:} (EIP-3009).|observer:El firmante firma una autorización de transferencia{hasGive|true: por {give}|false:}{hasOwner|true: desde {owner}|false:} para {to}, de un solo uso{ends|true:, válida solo antes del {until}|false:, que nunca vence}{hasBy|true:, que solo {by} puede presentar|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Firmas la cancelación de una autorización de transferencia sin usar (EIP-3009): una vez cancelada, esa autorización ya no se puede usar.|observer:El firmante firma la cancelación de una autorización de transferencia sin usar (EIP-3009): una vez cancelada, esa autorización ya no se puede usar.}',
		SignForContract:
			'Es una firma{hasType|true: de tipo {type}|false:} para {hasVerifier|true:{verifier}|false:un contrato}; aquí no se lee qué hace ese contrato con la firma una vez que la tiene.',
		ApproveSafeMessage:
			'{named|true:El Safe {safe}|false:El Safe} tratará este mensaje{hasType|true: {type}|false:} como firmado{hasThreshold|true: (umbral {threshold}{hasOwners|true: de {owners|one:{owners} propietario|many:{owners} propietarios|other:{owners} propietarios}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Firmas un mensaje{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}; Elume no puede saber qué lo acepta ni qué se hace con él después.|observer:El firmante firma un mensaje{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}; Elume no puede saber qué lo acepta ni qué se hace con él después.}',
		PrimaryTypeNote: 'tipo principal {type}',
		DescribedMessage:
			'El descriptor interpreta esta firma como “{title}”{hasVerifier|true:, para {verifier}|false:}.',
		ValueWord: 'moneda nativa',
		ValueToPrecompile:
			'{@who|signer:Envías {what} al precompilado {precompile}, que ejecuta código integrado de la red: ahí no se puede desplegar nada y lo que se le envía no se puede recuperar.|observer:Esta transacción envió {what} al precompilado {precompile}, que ejecuta código integrado de la red: ahí no se puede desplegar nada y lo que se le envía no se puede recuperar.}',
		Precompile:
			'La contraparte es el precompilado {precompile}, que ejecuta código integrado de la red: ahí no se puede desplegar nada y la moneda nativa que se le envía no se puede recuperar.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:Permites que {hasWhose|true:{whose}|false:tu cuenta} ejecute como propio el código de {code}{hasGive|true:, con {give}|false:}.|observer:Esta transacción permitió que {hasWhose|true:{whose}|false:la cuenta del remitente} ejecutara como propio el código de {code}{hasGive|true:, con {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Haces que {whose} llame a {to}|false:Llamas a {to}}{hasGive|true:, con {give}|false:}.|observer:{hasWhose|true:Esta transacción hizo que {whose} llamara a {to}|false:Esta transacción llamó a {to}}{hasGive|true:, con {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Llamas a {to}; Elume no pudo saber qué hace.|observer:Esta transacción llamó a {to}; Elume no pudo saber qué hace.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Llamas a la función {fn} de {to}.|false:Llamas a {to}.}|observer:{hasFn|true:Esta transacción llamó a la función {fn} de {to}.|false:Esta transacción llamó a {to}.}}',
		Deploy:
			'{@who|signer:Despliegas un contrato nuevo{hasTarget|true:: {target}|false:}.|observer:Esta transacción desplegó un contrato nuevo{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'un sitio',
		SignIn:
			'{@who|signer:{hasHost|true:Inicias sesión en {site}, pero el URI del mensaje está en {host}: la sesión es de {host}.|false:Inicias sesión en {site}.}|observer:{hasHost|true:El firmante inicia sesión en {site}, pero el URI del mensaje está en {host}: la sesión es de {host}.|false:El firmante inicia sesión en {site}.}}',
		SignMessageNote: 'Elume no puede saber quién acepta esta firma ni qué hace con ella',
		SignMessage:
			'{@who|signer:Firmas un mensaje{hasVerifier|true: para {verifier}|false:}.|observer:El firmante firma un mensaje{hasVerifier|true: para {verifier}|false:}.}',
		SignRawHashNote:
			'puede ser el hash de una transacción o de una transacción de Safe: firmarlo puede aprobar esa transacción',
		SignRawHash:
			'{@who|signer:Firmas 32 bytes de datos sin formato.|observer:El firmante firma 32 bytes de datos sin formato.}',
		Hook: 'Cuando se ejecute la orden, también se ejecuta una llamada a {target}.',
		NothingMoves:
			'{@who|signer:No se envía nada desde {hasAccount|true:{account}|false:tu billetera}.|observer:No se envió nada desde {hasAccount|true:{account}|false:la billetera del remitente}.}',
		RevertsCall: 'la llamada {n} falla',
		Reverts:
			'En la simulación con el estado actual de la cadena, esta transacción falla{short|true:: {why}|false:}.',
		Refused: 'Con el estado actual de la cadena, el EntryPoint rechaza esta operación.',
		SkippedAuthorization:
			'La red omite esta autorización{hasBy|true: firmada por {by}|false:}: no tiene efecto{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'fecha de vencimiento: {time}',
		Expired: 'Esta firma ya venció y no se puede usar.',
		DomainMismatch:
			'Este token no aceptará esta firma: el separador de dominio del token no es el que se firmó.',
		NonceUsed:
			'El nonce de esta firma ya se usó: con el estado actual de la cadena, la firma no se puede usar.',
		NotYetEffective: 'Esta firma todavía no tiene efecto{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'límite de gasto: {amount}',
		CanMoveOnlyAs:
			'{@who|signer:{spender^} {hasRole|true:{role}|false:no mueve tus activos por iniciativa propia}.|observer:{spender^} {hasRole|true:{role}|false:no mueve los activos del remitente por iniciativa propia}.}',
		CanTakeAllUntilRevokedAt:
			'{spender^} puede tomar {balance} en cualquier momento{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:{spender^} puede tomar en cualquier momento todos {owned|true:los {symbol} que tiene {owner}|false:tus {symbol}}{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.|observer:{spender^} puede tomar en cualquier momento todos {owned|true:los {symbol} que tiene {owner}|false:los {symbol} del remitente}{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.}',
		CanTakeUpToUntil:
			'{@who|signer:Mientras dure la aprobación, {spender} puede tomar hasta {what} {owned|true:de lo que tiene {owner}|false:de tu cuenta}.|observer:Mientras dure la aprobación, {spender} puede tomar hasta {what} {owned|true:de lo que tiene {owner}|false:de la cuenta del remitente}.}',
		RevokedCannotMoveAt: 'Una vez revocada la aprobación, {whom} ya no podrá mover {balance}.',
		RevokedCannotMove:
			'{@who|signer:Una vez revocada la aprobación, {whom} ya no podrá mover {owned|true:los {symbol} que tiene {owner}|false:tus {symbol}}.|observer:Una vez revocada la aprobación, {whom} ya no podrá mover {owned|true:los {symbol} que tiene {owner}|false:los {symbol} del remitente}.}',
		CounterpartyUnnamed: 'Elume no reconoce {subject}: no tiene un nombre para esa dirección.',
		NoCodeNowMany:
			'{n} direcciones no tienen código de contrato en este bloque; más adelante todavía se puede desplegar código ahí, y Elume no puede saber cuál será.',
		NoCodeNow:
			'{subject^} no tiene código de contrato en este bloque; más adelante todavía se puede desplegar código ahí, y Elume no puede saber cuál será.',
		FirstSeenAt: 'primera actividad: {time}',
		BlockReadAt: 'este bloque: {time}',
		NewUnlistedSeen:
			'La contraparte, {subject}, no está en ninguna de las listas consultadas; su primera actividad fue {blocks|one:{blocks} bloque|many:{blocks} bloques|other:{blocks} bloques} antes de este bloque{hasAbout|true: (aprox. {about})|false:}, y no se encontró su creación.',
		NewUnlisted:
			'La contraparte, {subject}, se desplegó {age|unknown:poco antes de este bloque|zero:menos de un día antes de este bloque|other:{days|one:{days} día|many:{days} días|other:{days} días} antes de este bloque} y no está en ninguna de las listas consultadas.',
		DelegatedAccountOther: 'otra dirección',
		DelegatedAccount: '{subject^} es una cuenta delegada: ejecuta el código de {to}.'
	},
	role: {
		'Amount.Give': 'se entrega {v}',
		'Amount.Get': 'se recibe {v}',
		'Amount.Permitted': 'límite de gasto: {v}',
		'Amount.Min': 'al menos {v} (el argumento del contrato con el mínimo a recibir)',
		'Amount.Max': 'se paga como máximo {v}',
		'Amount.Quoted': 'cotización: {v}',
		'Amount.Total': '{v} en total',
		'Asset.Give': 'se entrega {v}',
		'Asset.Get': 'se recibe {v}',
		'Asset.Permitted': 'sobre {v}',
		'Party.Spender': 'dirección autorizada: {v}',
		'Party.Recipient': 'destinatario: {v}',
		'Party.Sender': 'remitente: {v}',
		'Party.Operator': 'operador: {v}',
		'Party.Delegate': 'delegado: {v}',
		'Party.Controller': 'obtiene el control: {v}',
		'Party.Target': 'llamada a {v}',
		'Party.Via': 'a través de {v}',
		'Party.Verifier': 'validado por {v}',
		'Party.Site': 'sitio: {v}',
		'Party.Scope': 'en {v}',
		'Party.Subject': 'sobre {v}',
		'Party.PreviousDelegate': 'reemplaza al delegado actual, {v}',
		'Account.Owner': 'cuenta: {v}',
		'Account.Signer': 'firmante: {v}',
		'Time.Expires': 'vence: {v}',
		'Time.UsableUntil': 'la firma se puede usar hasta {v}',
		'Time.ReadAt': 'lectura: {v}',
		'Time.FirstSeen': 'primera actividad: {v}',
		'Time.BlockRead': 'este bloque: {v}',
		'Count.Members': '{v} en total',
		'Count.Items': '{v|one:{v} artículo|many:{v} artículos|other:{v} artículos}',
		'Count.Collections': '{v|one:{v} colección|many:{v} colecciones|other:{v} colecciones}',
		'Text.Reason': 'motivo: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'delegación a {v}',
		'Text.EventAmount': 'el evento registra {v}',
		'Count.CallIndex': 'llamada {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'argumentos: {v}',
		NotRun: 'no se simuló: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v|one:{v} argumento|many:{v} argumentos|other:{v} argumentos}',
		'Count.Changes': '{v|one:{v} cambio|many:{v} cambios|other:{v} cambios}',
		'Count.CodeRead': 'código leído de {v|one:{v} contrato|many:{v} contratos|other:{v} contratos}',
		'Count.Calls': '{v|one:{v} llamada|many:{v} llamadas|other:{v} llamadas}',
		'Count.Statements': '{v|one:{v} dato|many:{v} datos|other:{v} datos}',
		'Count.Descriptors':
			'{v|one:{v} descriptor ERC-7730|many:{v} descriptores ERC-7730|other:{v} descriptores ERC-7730}',
		'Count.Generic':
			'{v|one:{v} salvedad que vale para cualquier ejecución|many:{v} salvedades que valen para cualquier ejecución|other:{v} salvedades que valen para cualquier ejecución}',
		'Count.Others':
			'{v|one:{v} acción más|many:{v} acciones más|other:{v} acciones más}, en los pasos de abajo',
		Proceeds: 'lo obtenido: {v}',
		'Text.Function': 'función {v}',
		'Text.Change': 'cambio: {v}',
		'Text.Selector': 'selector {v}',
		Abi: '{v}',
		'Count.TokenClaims':
			'{v|one:{v} afirmación que hace un token sobre sí mismo|many:{v} afirmaciones que hacen los tokens sobre sí mismos|other:{v} afirmaciones que hacen los tokens sobre sí mismos}',
		'Count.Consideration':
			'{v|one:{v} artículo que la orden pide a cambio|many:{v} artículos que la orden pide a cambio|other:{v} artículos que la orden pide a cambio}',
		'Count.ConsiderationToOfferer':
			'{@who|signer:{v} de ellos para ti|observer:{v} de ellos para el remitente}',
		'Count.ConsiderationToOthers': '{v} de ellos para otras direcciones',
		'Count.FirstSeenBlocks':
			'primera actividad {v|one:{v} bloque|many:{v} bloques|other:{v} bloques} antes; no se encontró la creación',
		'Text.PrimaryType': 'tipo principal {v}',
		InnerCall: 'transacción de Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'cambio de saldo: {v}',
		BalanceUnread: 'no se pudo leer el saldo de {v}',
		'Count.AgeDays': 'desplegado {v|one:{v} día|many:{v} días|other:{v} días} antes de este bloque',
		Payments: 'pagos: {v}',
		Gives: 'se entrega {v}',
		Control: 'control: {v}',
		ControlWrite: '{v}',
		Allowances: 'cada una: {v}',
		Described: 'según el descriptor: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} no tiene código en este bloque',
		CurrentNonce: 'el Safe está en el nonce {v}',
		AuthorizationNonce: 'nonce de la autorización: {v}',
		'Party.Caller': 'solo {v} puede presentarla',
		'Time.UsableFrom': 'se puede usar desde el {v}',
		'Count.Contracts': 'contratos: {v}',
		Precompile: 'precompilado {v}',
		'Text.UriHost': 'el URI está en {v}',
		'Count.Threshold': 'firmas necesarias: {v}',
		'Count.Owners': 'propietarios: {v}',
		'Count.Specific':
			'{v|=0:ninguna incógnita propia de esta solicitud|one:{v} incógnita propia de esta solicitud|many:{v} incógnitas propias de esta solicitud|other:{v} incógnitas propias de esta solicitud}',
		'Count.Cited':
			'{v|=0:ninguna de ellas aparece en el resumen|one:{v} de ellas aparece en el resumen|many:{v} de ellas aparecen en el resumen|other:{v} de ellas aparecen en el resumen}'
	},
	notRun: {
		NoNetwork: 'no se eligió ninguna red',
		Pending: 'todavía en ejecución',
		Failed: 'no se pudo hacer (falló una lectura o se interrumpió una comprobación)',
		NotRunnable: 'no es una llamada que se pueda ejecutar',
		Inconclusive: 'no se pudo establecer su resultado'
	},
	namedBy: {
		ElumeTable: 'función y argumentos leídos con la tabla de Elume',
		SignatureDatabase:
			'nombre probable de la función, tomado de una base pública de firmas de funciones',
		ChannelAbi: 'función y argumentos leídos con la ABI que ofrece una fuente',
		ReproducedAbi: 'función y argumentos leídos con el código fuente reproducido aquí',
		ListedCode: 'función y argumentos leídos con un contrato que Elume tiene en su lista'
	},
	validation: {
		InsufficientFunds: 'el remitente no tiene saldo suficiente para pagarla',
		Nonce: 'su nonce no coincide',
		GasLimit: 'su límite de gas es demasiado bajo',
		Other: 'la red la rechaza antes de ejecutarla'
	},
	skip: {
		BadSignature: 'de su firma no se recupera ninguna clave',
		WrongNonce: 'su nonce no coincide',
		WrongChain: 'su red no coincide',
		NonceOrCode: 'su nonce no coincide, o la cuenta que firma ya tiene otro código',
		NotDetermined: 'no se determinó por qué',
		Other: 'el motivo está en la vista Pro'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:aún no has aprobado Permit2 para este token|observer:el remitente aún no había aprobado Permit2 para este token}',
		NoApprovalToConduit: 'lo que se vende aún no está aprobado para Seaport (o su conduit)',
		NotOwner: 'la dirección que firma no es la propietaria de estos activos',
		EarlierNonce: 'todavía hay una firma con un nonce anterior sin usar'
	},
	outcome: {
		NonceUsed: 'su nonce ya se usó',
		Expired: 'la firma ya venció',
		Skipped: 'se omite la autorización',
		DomainMismatch: 'su separador de dominio no es el que se firmó',
		NotYetEffective: 'todavía no tiene efecto',
		Refused: 'el EntryPoint la rechaza',
		Reverts: 'falla'
	},
	control: {
		Implementation: 'el código que ejecuta',
		Owner: 'la propiedad',
		Owners: 'los propietarios',
		Threshold: 'el umbral de firmas',
		Module: 'los módulos',
		Guard: 'el guard',
		FallbackHandler: 'el fallback handler',
		Delegate: 'los derechos de un delegado',
		Admin: 'los derechos de administrador',
		Role: 'un rol',
		Assets: 'los activos',
		Settings: 'la configuración'
	},
	controlSlot: {
		SafeImplementation: 'la implementación',
		Eip1967Implementation: 'la implementación',
		Eip1967Admin: 'el administrador',
		Eip1967Beacon: 'el beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'la propiedad',
		OwnershipTransferStarted: 'el propietario pendiente',
		AdminChanged: 'el administrador',
		Upgraded: 'la implementación',
		BeaconUpgraded: 'el beacon',
		RoleGranted: 'los roles',
		RoleRevoked: 'los roles',
		AddedOwner: 'los propietarios',
		RemovedOwner: 'los propietarios',
		ChangedThreshold: 'el umbral',
		ChangedMasterCopy: 'la implementación',
		EnabledModule: 'los módulos',
		DisabledModule: 'los módulos',
		ChangedGuard: 'el guard',
		ChangedFallbackHandler: 'el fallback handler'
	},
	condition: {
		InThisSimulation: 'en esta simulación',
		NotOnThisState: 'no ocurre con el estado actual de la cadena',
		IfUnitIsReceivedToken:
			'el mínimo se lee en las unidades del token recibido: eso solo vale si el parámetro del contrato está en esas unidades',
		AssetsBelongTo:
			'{@who|signer:estos activos los tiene {hasAccount|true:{account}|false:otra cuenta}, no tú|observer:estos activos los tiene {hasAccount|true:{account}|false:otra cuenta}, no el remitente}',
		OnlyOnceExecuted:
			'firmar no cambia nada por sí solo; lo firmado tiene efecto cuando la cuenta{hasKind|true: {kind}|false:} lo ejecute',
		AsOfBlock: 'en el bloque {block}',
		NoCodeAtThisBlock: 'más adelante todavía se puede desplegar código ahí',
		RawUnits: 'unidades base: no se aplican los decimales del token',
		PerElumeList:
			'nombre y decimales tomados de la lista de tokens de Elume; el token en sí todavía no se lee',
		OnlyWithZoneApproval:
			'solo el oferente, o alguien que {hasZone|true:{zone}|false:la zona} apruebe, puede ejecutarla',
		NotStatedWhetherSent: 'el objeto pegado no dice si se envía o solo se firma',
		UsableUntil: '{never|true:la firma nunca vence|false:la firma se puede usar hasta el {time}}',
		AmountsDiffer: 'lo que sale difiere un poco del monto solicitado',
		OnlyIfItBecomesEffective:
			'solo cuando la firma tenga efecto{hasReason|true: (ahora: {reason})|false:}',
		AcceptsAnyAmount: 'lo mínimo que acepta es cero: acepta recibir cualquier monto, incluso cero',
		FeesAside: 'sin contar comisiones',
		PerChannelAbi: 'leído con la ABI que ofrece {hasChannel|true:{channel}|false:una fuente}',
		PerChainDirectory: 'el nombre de la red y su moneda vienen de un directorio de cadenas',
		DelegationStays:
			'la llamada falla, pero la delegación tiene efecto de todos modos: desde entonces la cuenta ejecuta {hasDelegate|true:el código de {delegate}|false:el código del delegado}',
		AlreadyExpired: 'esta aprobación ya venció{hasAt|true: ({at})|false:}: no se puede usar',
		AmountIsWholeBalance:
			'{@who|signer:es {you|true:todo tu saldo|false:todo el saldo de quien paga} en ese momento{hasBlock|true: (bloque {block})|false:}|observer:es {you|true:todo el saldo del remitente|false:todo el saldo de quien paga} en ese momento{hasBlock|true: (bloque {block})|false:}}',
		PerTokenEvent:
			'según el propio evento del token{hasToken|true: {token}|false:}, no una lectura de su estado',
		SignInNoExpiration:
			'el mensaje no indica una hora de vencimiento: la sesión no tiene un fin indicado',
		SignInDomainNotChecked:
			'el sitio que nombra es solo lo que dice el mensaje: solo la wallet ve qué sitio lo pide',
		SignInAccountNotSigner:
			'{@who|signer:el mensaje indica {account} como la cuenta que inicia sesión, no tú|observer:el mensaje indica {account} como la cuenta que inicia sesión, no el remitente}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 es un contrato de aprobaciones que comparten muchas apps: mueve tus {asset} para una app solo dentro de una aprobación o una firma de permiso que le hayas dado a esa app, incluidas las anteriores.|observer:Permit2 es un contrato de aprobaciones que comparten muchas apps: mueve los {asset} del remitente para una app solo dentro de una aprobación o una firma de permiso que el remitente le haya dado a esa app, incluidas las anteriores.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:El Universal Router es el router de intercambios de Uniswap: solo puede gastar tus tokens dentro de un intercambio que tú envíes, y solo lo que pida ese intercambio.|observer:El Universal Router es el router de intercambios de Uniswap: solo puede gastar los tokens del remitente dentro de un intercambio que el remitente envíe, y solo lo que pida ese intercambio.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly es la herramienta de lotes de Safe: solo hace estas llamadas en orden y no ejecuta ningún otro código como si fuera el Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Este es el vault relayer de CoW Protocol: mueve tus {asset} solo cuando CoW liquida una orden que firmaste.|observer:Este es el vault relayer de CoW Protocol: mueve los {asset} del remitente solo cuando CoW liquida una orden que firmó el remitente.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:no toma tus {asset} por sí solo: solo los mueve para una app que también apruebes dentro de Permit2 (con una aprobación o una firma de permiso), y hasta lo que apruebes ahí|observer:no toma los {asset} del remitente por sí solo: solo los mueve para una app que el remitente también apruebe dentro de Permit2 (con una aprobación o una firma de permiso), y hasta lo que el remitente apruebe ahí}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:solo puede gastar tus tokens dentro de un intercambio que tú envíes, y solo lo que pida ese intercambio|observer:solo puede gastar los tokens del remitente dentro de un intercambio que el remitente envíe, y solo lo que pida ese intercambio}',
		MultiSendCallOnlyCallsOnly:
			'solo hace estas llamadas en orden y no ejecuta ningún otro código como si fuera el Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:mueve tus {asset} solo cuando CoW liquida una orden que firmaste|observer:mueve los {asset} del remitente solo cuando CoW liquida una orden que firmó el remitente}'
	},
	revertKind: {
		ErrorString: 'el motivo que da el contrato: {t}',
		CustomError: 'el contrato revierte con el error personalizado {t}',
		Panic: 'el contrato lanza un panic ({t})',
		Halt: 'la ejecución se detiene ({t})',
		NoData: 'el contrato revierte sin dar motivo',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'código comprobado: tal como lo publicó este protocolo',
		Rpc: 'código leído de la cadena',
		Claim: 'código según lo describe un tercero'
	},
	known: {
		matches: 'La contraparte es {name} · código tal como se publicó',
		differs:
			'Elume tiene esta dirección en su lista como {name}, pero el código leído aquí no coincide con el registrado.',
		notRead: 'La contraparte es {name} en la lista de Elume · esta vez no se comprobó su código',
		noHash:
			'La contraparte es {name} en la lista de Elume · no hay código registrado con qué compararla',
		source:
			'La contraparte dice llamarse {name} · nombre tomado de su código fuente ({reproduced|true:reproducido aquí|false:según Sourcify})',
		onList:
			'La contraparte es {name} · la nombra {lists|=0:una lista|one:la lista {names}|many:las listas {names}|other:las listas {names}}, según lo que afirma {hasPubs|true:{pubs}|false:quien la publica}'
	},
	tag: {
		Listed: '{matches|true:[protocolo en la lista]|false:[en la lista, el código no coincide]}',
		NamedBySource: '[nombre de su código fuente]',
		OnList: '[nombre según una lista]',
		Unnamed: '[desconocido para Elume]'
	},
	tagNote: {
		Listed:
			'{matches|true:contraparte: un protocolo que Elume tiene en su lista|false:contraparte: en la lista, pero su código no coincide}',
		NamedBySource: 'contraparte: nombre tomado de su código fuente',
		OnList:
			'contraparte: nombre según {hasLists|true:{lists}|false:una lista} (lo afirma quien la publica)',
		Unnamed: 'contraparte: una dirección que Elume no conoce'
	},
	namedByChannel: 'función y argumentos leídos con la ABI que ofrece {channel}',
	source:
		'{standing|Reproduced:código fuente de {channel}, reproducido aquí|ChannelSays:código fuente de {channel}|NotFound:no se encontró código fuente|other:código fuente sin comprobar}',
	allowance: {
		token: '{unnamed|true:tokens del contrato {at}|false:{symbol}}',
		expired: 'venció: {time}',
		never: 'nunca vence',
		until: 'hasta el {time}'
	},
	compared: {
		same: 'Inferencia: la ejecución entregó {received}; si {argument} está expresado en ese token, pide al menos {least}{scaled|true: (en el argumento {argument}, el valor {rawLeast} es el mismo número, expresado en unidades base del token)|false:}{hasShort|true:, así que faltarían {short}|false:}',
		other:
			'la ejecución recibió {received}: {hasShort|true:faltan {short} para llegar al mínimo de {least}|false:menos que el mínimo de {least}} que pide la solicitud{scaled|true: (en el argumento {argument}, el valor {rawLeast} es el mismo número, expresado en unidades base del token)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:según el evento que emitió el contrato: |false:}',
		of: '{@who|signer:{yours|true:en tu cuenta|false:en {account}}, {slot}|observer:{yours|true:en la cuenta del remitente|false:en {account}}, {slot}}',
		add: '{lead}{hasV|true:{account} agrega {v} a {slot}|false:se suma un miembro a {slot} en {account}}',
		remove:
			'{lead}{hasV|true:{account} quita {v} de {slot}|false:sale un miembro de {slot} en {account}}',
		transfer:
			'{lead}{of} {state|both:pasa de {before} a {after}|after:pasa a {after}|before:deja de pertenecer a {before}|other:se transfiere}',
		grant: '{lead}{account} otorga {role}{hasV|true: a {v}|false:}',
		revoke: '{lead}{account} revoca {role}{hasV|true: a {v}|false:}',
		change:
			'{lead}{of} {state|both:cambia de {before} a {after}|after:pasa a ser {after}|before:deja de ser {before}|other:cambia}',
		role: '{hasRole|true:el rol {role}|false:un rol}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:un descriptor ERC-7730 con atestación describe la llamada|false:un descriptor ERC-7730 del registro, sin atestación, describe la llamada}',
		descriptorTemplate: 'la plantilla ERC-20 lee la llamada por su selector',
		descriptorListedToken:
			'una lista de tokens nombra el token, y la plantilla ERC-20 lee la llamada',
		descriptorNone: 'el registro consultado no tiene ningún descriptor ERC-7730 para él',
		descriptorNotRead: 'no se leyó ningún descriptor ERC-7730',
		descriptor: 'un descriptor ERC-7730',
		sourceReproduced: 'su código fuente, de {channel}, se reproduce aquí',
		sourceChannel: '{channel} ofrece su código fuente',
		sourceNotFound: 'no se encontró código fuente publicado para él',
		sourceNotChecked: 'no se comprobó su código fuente',
		source: 'su código fuente',
		name: {
			ContractName: 'en su código fuente se llama {name}',
			SelfDeclared: 'dice llamarse {name}',
			Ens: 'su nombre ENS es {name}',
			KnownProtocol: 'se llama {name}',
			ExplorerName: 'un explorador lo llama {name} (es lo que dice el explorador, sin comprobar)'
		},
		nameOther: 'se llama {name}',
		listsBlocked:
			'{n|one:la lista de bloqueo {names} lo incluye|many:las listas de bloqueo {names} lo incluyen|other:las listas de bloqueo {names} lo incluyen}',
		listsOn:
			'{n|one:la lista {names} lo incluye|many:las listas {names} lo incluyen|other:las listas {names} lo incluyen}',
		coverage: {
			OnNoList: 'ninguna de las listas consultadas lo incluye',
			NotOnLoadedLists: 'las listas que se cargaron no lo incluyen',
			NoListEnabled: 'no hay ninguna lista activada',
			Listed: 'una lista lo incluye'
		},
		coverageOther: 'una lista lo incluye',
		tokensNameThemselves:
			'{n|one:el nombre de un token viene solo del propio token|many:los nombres de {n} tokens vienen solo de los propios tokens|other:los nombres de {n} tokens vienen solo de los propios tokens}',
		explorerProfiles:
			'un explorador tiene un perfil de {n|one:una dirección|many:{n} direcciones|other:{n} direcciones}',
		claims:
			'{n|one:una afirmación de un tercero|many:{n} afirmaciones de terceros|other:{n} afirmaciones de terceros}',
		other: 'hay terceros que afirman cosas sobre él',
		namedReproduced: 'su código fuente, de {channel} y reproducido aquí, lo llama {name}',
		namedChannel: '{channel} ofrece su código fuente, que lo llama {name}',
		namedOther: '{clause}; su código fuente lo llama {name}'
	},
	inference: {
		which: '{hasCall|true:la llamada {call}|false:la llamada}',
		callNamed: {
			ElumeTable: '{which} se interpreta como {name}, con la tabla de funciones de Elume',
			SignatureDatabase:
				'{which} se toma como {name}, una suposición a partir de una base pública de firmas de funciones',
			ChannelAbi: '{which} se interpreta como {name}, con la ABI que ofrece {channel}',
			ReproducedAbi: '{which} se interpreta como {name}, con el código fuente reproducido aquí',
			ListedCode:
				'{which} se interpreta como {name}, con la ABI de un contrato que Elume tiene en su lista'
		},
		callNamedOther: '{which} se interpreta como {name}',
		aChannel: 'una fuente de código',
		selectorUnderDelegatecall:
			'el selector es igual al de {signature}; el código que realmente se ejecuta es el de la dirección de destino',
		readFromSelector: 'lo que hace la llamada se interpreta a partir de su selector de 4 bytes',
		requestKind: 'el tipo de solicitud se infiere de sus campos',
		runReading: 'los eventos y cambios de la ejecución se interpretan con reglas generales',
		other: '{n|one:{n} inferencia más|many:{n} inferencias más|other:{n} inferencias más}',
		own: 'la interpretación que hace Elume de la solicitud'
	},
	head: {
		CallsFunction:
			'{hasFn|true:Llama a la función {fn}{hasTo|true: de {to}|false:}|false:Llama a {to}}',
		CallsUnnamed:
			'Llama a una función sin nombre conocido{hasSel|true: {sel}|false:}{hasTo|true: de {to}|false:}',
		SendsValue: 'Envía moneda nativa a {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Firmas un mensaje estructurado{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}{hasInner|true:; transacción de Safe: {inner}|false:}|observer:El firmante firma un mensaje estructurado{hasType|true: {type}|false:}{hasVerifier|true: para {verifier}|false:}{hasInner|true:; transacción de Safe: {inner}|false:}}',
		SignsMessage: '{@who|signer:Firmas un mensaje|observer:El firmante firma un mensaje}',
		SignsRawHash:
			'{@who|signer:Firmas un hash sin formato de 32 bytes|observer:El firmante firma un hash sin formato de 32 bytes}',
		FactsOnly: 'Lo que dice la solicitud, leído o calculado',
		RunReverts: 'Falla{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: 'paga a {n|one:otra parte|many:otras {n} partes|other:otras {n} partes}',
		RunSucceedsNone:
			'{power|true:Esta transacción en sí no mueve ningún activo; lo que permite más adelante aparece en “Después”, en la tarjeta|false:{@who|signer:Tiene éxito; {other|true:no cambia ningún saldo en {owner}|false:tus saldos no cambian}|observer:Tiene éxito; {other|true:no cambia ningún saldo en {owner}|false:los saldos del remitente no cambian}}}',
		RunSucceedsOther: 'Tiene éxito; {owner}: {list}',
		RunSucceedsList: 'Tiene éxito: {list}',
		RunNotRun: '{stopped|true:Se detuvo a medias|false:No se ejecutó}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Una firma no se simula',
		NotEffectiveNow: '{full|true:No tiene efecto ahora: {why}|false:{x^}}',
		DeclaredDefault: 'hay terceros que afirman cosas sobre él',
		NothingDeclared: 'Ninguna de las fuentes consultadas afirma nada sobre él',
		NothingInferred: 'Elume no infiere nada aquí',
		SpecificNote:
			'{n|one:{n} aspecto propio de esta solicitud|many:{n} aspectos propios de esta solicitud|other:{n} aspectos propios de esta solicitud}',
		GenericNote:
			'{n|one:{n} salvedad que vale para cualquier ejecución|many:{n} salvedades que valen para cualquier ejecución|other:{n} salvedades que valen para cualquier ejecución}',
		SpecificUnknowns: 'Parte de lo que hace esta solicitud no está determinado',
		NothingSpecific: 'No hay nada sin determinar que sea propio de esta solicitud',
		NothingUnknown: 'No hay nada sin determinar'
	},
	overview: {
		each: 'cada una: {list}',
		manyMore: '{first} y {more} más',
		manyOf:
			'{@who|signer:{at|true:{owned|true:el saldo que tiene {owner} de estos tokens: {list}|false:tu saldo de estos tokens: {list}}|false:{owned|true:los {hasList|true:{list}|false:tokens} que tiene {owner}|false:tus {hasList|true:{list}|false:tokens}}}|observer:{at|true:{owned|true:el saldo que tiene {owner} de estos tokens: {list}|false:el saldo del remitente de estos tokens: {list}}|false:{owned|true:los {hasList|true:{list}|false:tokens} que tiene {owner}|false:los {hasList|true:{list}|false:tokens} del remitente}}}',
		many: '{@who|signer:{unlimited|true:Permites que {whom} gaste {at|true:todo|false:todos} {of}.|false:Permites que {whom} gaste {of}.}|observer:{unlimited|true:Esta transacción permitió que {whom} gastara {at|true:todo|false:todos} {of}.|false:Esta transacción permitió que {whom} gastara {of}.}}',
		changesInAll: '{n} cambios en total',
		SendManyPays: '{pays}',
		SendManyEach: 'cada pago: {list}',
		SendMany:
			'{@who|signer:Envías {hasTotal|true:{total}|false:{asset}}{hasN|true: en {n|one:{n} pago|many:{n} pagos|other:{n} pagos}|false:}{hasTo|true: a {to}|false:}.|observer:Esta transacción envió {hasTotal|true:{total}|false:{asset}}{hasN|true: en {n|one:{n} pago|many:{n} pagos|other:{n} pagos}|false:}{hasTo|true: a {to}|false:}.}',
		HandControl:
			'{@who|signer:{by|none:Le entregas a {to} el control de {target}|yours:Desde {whose}, le entregas a {to} el control de {target}|other:Haces que {whose} le entregue a {to} el control de {target}}{hasControl|true:: {control}|false:}.|observer:{by|none:Esta transacción le entregó a {to} el control de {target}|yours:Desde {whose}, el remitente le entregó a {to} el control de {target}|other:Esta transacción hizo que {whose} le entregara a {to} el control de {target}}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:En la ejecución, el propio evento del token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} registra tu aprobación {size|unlimited:sin límite de monto |amount:de {amount} |other:}para {spender}.|observer:En la ejecución, el propio evento del token{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} registra la aprobación del remitente {size|unlimited:sin límite de monto |amount:de {amount} |other:}para {spender}.}',
		Unclear: 'Nada en esta solicitud indica qué hace.',
		Batch:
			'{hasN|true:{n|one:{n} llamada|many:{n} llamadas|other:{n} llamadas}|false:Varias llamadas}, en este orden:',
		DescribedCall:
			'El descriptor la interpreta como “{title}”{hasFn|true: ({fn})|false:}{hasTo|true:, una llamada a {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Tu billetera: {n|one:{n} cambio|many:{n} cambios|other:{n} cambios}|list:Tu billetera: {list}|power:Esta transacción en sí no mueve ningún activo; lo que permite más adelante aparece en “Después”.|other:Tiene éxito; tus saldos no cambian.}|observer:{state|count:La billetera del remitente: {n|one:{n} cambio|many:{n} cambios|other:{n} cambios}|list:La billetera del remitente: {list}|power:Esta transacción en sí no mueve ningún activo; lo que permite más adelante aparece en “Después”.|other:Tiene éxito; los saldos del remitente no cambian.}}',
		WhenExecuted:
			'{state|count:Una vez ejecutada: {n|one:{n} cambio|many:{n} cambios|other:{n} cambios}|list:Una vez ejecutada: {list}|power:Una vez ejecutada, esta transacción en sí no mueve ningún activo; lo que permite más adelante aparece en “Después”.|other:Una vez ejecutada, no se lee ningún cambio de saldo.}',
		Reverts: '{hasWhy|true:Falla: {why}|false:Falla: el contrato revierte}',
		OffChainSignature:
			'{@who|signer:{hasSpender|true:Una firma no se ejecuta ni se envía a la cadena cuando firmas; {spender} puede usarla más adelante (ver “Después”).|false:Una firma no se ejecuta ni se envía a la cadena cuando firmas.}|observer:{hasSpender|true:Una firma no se ejecuta ni se envía a la cadena cuando se firma; {spender} puede usarla más adelante (ver “Después”).|false:Una firma no se ejecuta ni se envía a la cadena cuando se firma.}}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simulando…|Inconclusive:La ejecución se detuvo a medias: {why}|other:No se simuló: {why}}',
		MaySpendAllAbove:
			'{@who|signer:{spender^} puede tomar en cualquier momento {owned|true:todo el saldo que tiene {owner}|false:todo tu saldo} de los {above} tokens de arriba{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.|observer:{spender^} puede tomar en cualquier momento {owned|true:todo el saldo que tiene {owner}|false:todo el saldo del remitente} de los {above} tokens de arriba{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.}',
		MaySpendAllMore: '{first} y otros ({total} tokens en total)',
		MaySpendAllUntilRevoked:
			'{@who|signer:{at|true:{spender^} puede tomar en cualquier momento {owned|true:todo el saldo que tiene {owner}|false:todo tu saldo} de estos tokens: {list}{sig|true:. Revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.|false:{spender^} puede tomar en cualquier momento todos {owned|true:los {list} que tiene {owner}|false:tus {list}}{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.}|observer:{at|true:{spender^} puede tomar en cualquier momento {owned|true:todo el saldo que tiene {owner}|false:todo el saldo del remitente} de estos tokens: {list}{sig|true:. Revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.|false:{spender^} puede tomar en cualquier momento todos {owned|true:los {list} que tiene {owner}|false:los {list} del remitente}{sig|true:: revocar la aprobación no anula esta firma antes de que se use; solo deja de servir cuando vence o cuando su nonce ya se usó|false:, hasta que se revoque la aprobación}.}}',
		MaySpendUpToAbove:
			'{@who|signer:{spender^} puede tomar {owned|true:de lo que tiene {owner}|false:de tu cuenta} hasta el monto de cada aprobación de arriba ({above} tokens).|observer:{spender^} puede tomar {owned|true:de lo que tiene {owner}|false:de la cuenta del remitente} hasta el monto de cada aprobación de arriba ({above} tokens).}',
		MayControl:
			'{@who|signer:{hasOwner|true:Cuando {owner} entregue el control, {controller} podrá controlar {hasT|true:{t}|false:tu cuenta}{hasControl|true:: {control}|false:}.|false:{controller^} podrá controlar {hasT|true:{t}|false:tu cuenta} a partir de ese momento{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Cuando {owner} entregue el control, {controller} podrá controlar {hasT|true:{t}|false:la cuenta del remitente}{hasControl|true:: {control}|false:}.|false:{controller^} podrá controlar {hasT|true:{t}|false:la cuenta del remitente} a partir de ese momento{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:{controller^} podrá operar{hasWhere|true: en {where}|false:} {hasWhose|true:con lo que tiene {whose}|false:en tu nombre} a partir de ese momento.|observer:{controller^} podrá operar{hasWhere|true: en {where}|false:} {hasWhose|true:con lo que tiene {whose}|false:en nombre del remitente} a partir de ese momento.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:En esta llamada, el código de {code} se ejecuta como {hasOwner|true:{owner}|false:tu cuenta}: puede hacer todo lo que esa cuenta puede hacer, incluso mover todo lo que tiene.|false:El código de {code} puede ejecutarse como {hasOwner|true:{owner}|false:tu cuenta}: puede hacer todo lo que esa cuenta puede hacer, incluso mover todo lo que tiene.}|observer:{called|true:En esta llamada, el código de {code} se ejecuta como {hasOwner|true:{owner}|false:la cuenta del remitente}: puede hacer todo lo que esa cuenta puede hacer, incluso mover todo lo que tiene.|false:El código de {code} puede ejecutarse como {hasOwner|true:{owner}|false:la cuenta del remitente}: puede hacer todo lo que esa cuenta puede hacer, incluso mover todo lo que tiene.}}',
		MayFill:
			'{hasUntil|true:Válida hasta {until}: esta orden|false:Esta orden} se puede ejecutar{hasVia|true: a través de {via}|false:}{hasGives|true:; quien la ejecute se lleva {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:La firma hecha por {signer}|false:Tu firma} puede usarse más adelante.|observer:{hasSigner|true:La firma hecha por {signer}|false:La firma del remitente} puede usarse más adelante.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} puede mover cada token de {collection} que tenga {hasOwner|true:{owner}|false:tu cuenta}, incluidos los que reciba después, hasta que se revoque la aprobación.|observer:{operator^} puede mover cada token de {collection} que tenga {hasOwner|true:{owner}|false:la cuenta del remitente}, incluidos los que reciba después, hasta que se revoque la aprobación.}',
		MayTransferWithSignature:
			'{by|payee:Solo el beneficiario, {caller}, puede presentar esta firma y mover|caller:Solo {caller} puede presentar esta firma y mover|other:Cualquiera que tenga esta firma puede mover} {hasWhat|true:{what}|false:los tokens}{hasOwner|true: desde {owner}|false:} a {to}, una sola vez{hasFrom|true:, después del {from}|false:}{never|true: (la firma nunca vence)|false:, antes del {until}}.'
	},
	listNames: {
		'OFAC sanctions': 'Sanciones de la OFAC',
		'Safe deployments': 'Despliegues de Safe',
		'Uniswap deployments': 'Despliegues de Uniswap'
	}
};

/**
 * El detalle de cada dato en español de México (plantillas: `details.ts` elige cada oración con el
 * mismo código para toda localidad y la llena). `fixed` va por el título del núcleo en inglés
 * (la clave), y cada valor es su detalle fijo. Ningún valor recibe artículo de la plantilla: una
 * parte va como sujeto o después de "que" ("el límite de gasto que tiene {spender}"), una
 * dirección después de un sustantivo ("la cuenta {account}", "el token {token}"). "Channel" es el
 * servicio de código fuente (Sourcify, Etherscan…).
 */
import type { DetailsText } from './details.ts';

export const DETAILS_ES_MX = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Código',
		Nonce: 'Nonce',
		Balance: 'Saldo nativo',
		Name: 'Nombre',
		Creation: 'Creación',
		Age: 'Antigüedad',
		Deployer: 'Desplegado por',
		Transactions: 'Transacciones',
		FirstTransaction: 'Primera transacción',
		Tokens: 'Tokens que tiene',
		ExplorerMark: 'Etiqueta del explorador',
		GoPlus: 'GoPlus'
	},
	rawUnits:
		'{n|one:{n} unidad base|many:{n} unidades base|other:{n} unidades base} del token {token}',
	channelToday: ' (como lo tiene hoy el servicio)',
	profile: {
		delegated: 'ejecuta el código de {delegate} (delegación EIP-7702)',
		contract: 'un contrato ({bytes} bytes de código)',
		account: 'sin código en este bloque: es una cuenta externa, no un contrato',
		nonceContract: '{n} (en un contrato: los contratos que creó, más uno)',
		nonceAccount:
			'{n|one:{n} transacción enviada|many:{n} transacciones enviadas|other:{n} transacciones enviadas}',
		creationTx: 'en la transacción {hash}',
		creationBlock: 'bloque {block}',
		creationCalled: 'una transacción hacia {address}',
		age: 'creado {days|one:{days} día|many:{days} días|other:{days} días} ({blocks|one:{blocks} bloque|many:{blocks} bloques|other:{blocks} bloques}) antes del bloque {block}',
		deployer: '{address} envió la transacción de creación',
		transactionsAtLeast: '{n} o más (solo se leyó la primera página de Blockscout)',
		noFirstTransaction: 'no aparece ninguna',
		firstTransaction:
			'{hash}{inBlock|true: en el bloque {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'el explorador no muestra ningún token ERC-20',
		moreTokens: ', y más',
		goplusSource: ' (su data_source: {sources})',
		goplusNoFlag:
			'la respuesta de GoPlus no activa ninguno de sus indicadores para esta dirección; GoPlus solo marca las direcciones de las que tiene registro',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus responde {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name}: no se sabe ({why})',
		deployerOf: 'Quien lo desplegó ({address}) · '
	},
	refusal: {
		UsageLimit: 'se alcanzó el límite de uso',
		MethodNotOffered: 'no ofrece el método',
		StatePruned: 'el nodo ya no guarda ese estado (podado)',
		AnswerTooLarge: 'respuesta demasiado grande',
		Timeout: 'se agotó el tiempo de espera',
		Other: 'rechazado'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} respondió{coded|true: (código de error {code})|false:} , textualmente: “{message}”',
	SignInUriHost:
		'El mensaje nombra {domain} como sitio, pero su URI {uri} está en {host}: la sesión que se inicia es la de {host}, no la de {domain}.',
	SignInResourceHosts:
		'Además de su dominio {domain}, con este mensaje se otorga acceso a recursos en {hosts}.',
	SignInNoExpiry:
		'El mensaje no indica fecha de vencimiento (Expiration Time), así que la sesión que se inicia no tiene un fin indicado.',
	SignInLongExpiryFromBlock:
		'El mensaje no indica fecha de emisión (Issued At); contando desde el bloque leído, {block}{dated|true: ({time})|false:}, su fecha de vencimiento es {expires}: la sesión que se inicia puede seguir vigente un año o más.',
	SignInLongExpiry:
		'Fecha de emisión: {issued}; fecha de vencimiento: {expires}. La sesión que se inicia puede seguir vigente un año o más.',
	TypedDataOtherChain:
		'La solicitud indica la cadena {request} junto al mensaje estructurado; su dominio nombra la cadena {domain}. La firma se valida en la cadena {domain}, sin importar en qué cadena esté la billetera.',
	PastDeadline:
		'{forToken|true:Para el token {token}, la|false:La} fecha {deadline} es anterior a la del bloque {block} ({blockTime}).',
	DelegatecallTargets:
		'El lote hace DELEGATECALL a {targets}: ese código se ejecuta como si fuera el propio Safe, con control de su almacenamiento y de sus activos.',
	InitCode: 'Código de inicialización con el que se crea el contrato ({bytes} bytes).',
	NoDatabaseNameFits:
		'La base de datos de firmas tiene {n|one:{n} nombre|many:{n} nombres|other:{n} nombres} para {selector}, pero {n|one:sus argumentos no encajan|many:ninguno tiene argumentos que encajen|other:ninguno tiene argumentos que encajen} con la longitud de los datos de la llamada: la función no está identificada.',
	ZoneWithoutCode: 'La zona {zone} de la orden no tiene código en el bloque {block}.',
	ZoneSeaport11:
		'{head} Según el código publicado de Seaport 1.1, la zona de una orden restringida tiene que aprobar a quien la ejecute si no es el oferente ni la propia zona; una cuenta sin código no aprueba a nadie, así que solo el oferente o quien tenga la clave privada de la zona puede ejecutarla (hasta que se despliegue código ahí).',
	ZoneSeaport:
		'{head} Según el código publicado de Seaport {version}, la zona de una orden restringida tiene que aprobar toda ejecución que no envíe ella misma, incluida la del oferente; una cuenta sin código no aprueba ninguna, así que solo quien tenga la clave privada de la zona puede ejecutarla, con una transacción enviada desde la zona (hasta que se despliegue código ahí).',
	AllowanceAtBlock:
		'En el bloque {block}, el límite de gasto que tiene {spender} sobre el token {token} es de {amount} unidades base{expires|true:, con fecha de vencimiento {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: 'El servicio respondió hoy; Elume leyó el bloque solicitado.',
		BothNow: 'Las dos son lecturas del momento actual.',
		Unknown: ''
	},
	proxyNone: 'ninguna',
	ProxyReadingsDisagree:
		'{channel} lo identifica como {kind}, con la implementación {implementations}; lectura de Elume: {own}{atBlock|true: (bloque {block})|false:}. {when}',
	earlierWhat:
		' ({accounts|one:{accounts} cuenta|many:{accounts} cuentas|other:{accounts} cuentas}, {slots|one:{slots} posición de almacenamiento|many:{slots} posiciones de almacenamiento|other:{slots} posiciones de almacenamiento})',
	EarlierApplied:
		'Se aplican las transacciones anteriores a esta en el bloque {block} ({n}){what}.',
	EarlierNotApplied:
		'No se aplican las transacciones anteriores a esta en el bloque {block} ({n}).{why|refused: {refused}|node: Los nodos respondieron, textualmente: “{node}”|other:}',
	AuthorizationAllChains:
		'El chainId de esta autorización es 0: es válida en todas las redes, y en cualquiera de ellas delega la cuenta al código de {delegate}.',
	nonceAt: ' (bloque {block})',
	nonceOnChain:
		' Este dato es de la cadena {chain}; la autorización es válida en todas las redes, y en otra red su situación puede ser distinta.',
	nonceStanding: {
		AlreadyUsed:
			'Su nonce es {signed}; el nonce de la cuenta{atBlock|true:{at}|false:} es {current}: ya se usó, así que no entrará en vigor.',
		UsableNow:
			'Su nonce es {signed}, igual al nonce de la cuenta{atBlock|true:{at}|false:}: puede entrar en vigor ya, si la incluye una transacción enviada desde otra cuenta.',
		UsableInOwnTransaction:
			'Su nonce es {signed}, uno más que el nonce de la cuenta{at}, {current}: puede entrar en vigor en una transacción que envíe la propia cuenta.',
		LaterNonce:
			'Su nonce es {signed}, posterior al nonce de la cuenta{at}, {current}: solo puede entrar en vigor cuando se usen los nonces anteriores.',
		NotDetermined:
			'Su nonce es {signed}; el nonce de la cuenta no está determinado (no se sabe quién la firmó, o no se leyó su nonce), así que no se sabe si puede entrar en vigor.'
	},
	DelegationAssumed:
		'La solicitud se lee como si la cuenta ejecutara el código de {delegate} (se supone, no se leyó).',
	OtherEvents:
		'{n|one:{n} log no es un evento estándar de token; lo que pueda reportar no se muestra.|many:{n} logs no son eventos estándar de token; lo que puedan reportar no se muestra.|other:{n} logs no son eventos estándar de token; lo que puedan reportar no se muestra.}',
	RegistryUnread:
		'No se pudo leer el registro ERC-7730 ({reason}): nada de lo que se ve aquí se muestra como lo describe un descriptor.',
	envOwnHeader: 'la hora, el coinbase y la aleatoriedad del bloque son los de su propio encabezado',
	envShifted:
		'la hora del bloque (+{seconds} s), el coinbase y la aleatoriedad se toman del bloque en el que se leyó el estado',
	envEthereums: ' (las de Ethereum; las de la cadena {chain} pueden ser distintas)',
	RunEnvironment:
		'No se cobra comisión de red (GASPRICE y BASEFEE se leen como 0), así que al enviarla de verdad además se paga esa comisión; no se revisa el nonce de la cuenta del remitente; {header}. Reglas: {rules}{other}.',
	ordersNamed:
		'; tampoco {n|one:para la dirección que aparece en el código de su delegado|many:para las {n} direcciones que aparecen en el código de su delegado|other:para las {n} direcciones que aparecen en el código de su delegado}',
	OrdersRefused:
		'Rechazado: cuando una dirección distinta de la cuenta le pide, a través de {tried}, que le envíe 1 wei, la cuenta no lo hace{named} (comprobado con un sondeo; no se prueban otras funciones ni otros remitentes).',
	Precompile:
		'{address} es un contrato precompilado ({name}): en esa dirección se ejecuta código integrado en la red, no se puede desplegar nada en ella, y el valor que se le envíe no se puede recuperar.',
	NoCodeAt: '{role^}: {address} no tiene código en el bloque {block}.',
	signerIsSender: ', el remitente',
	signerNotSender: ', no el remitente: delega esa cuenta, no la del remitente',
	signerForm: {
		YParity: '',
		LegacyV: ' (dada con el v heredado = {v}, leído como paridad v − 27)',
		HighS:
			' (su s está en la mitad superior: se rechaza tal como está escrita, y es válida si s se cambia a su forma baja)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'La autorización {index} está firmada con un valor s alto. El protocolo la rechaza tal como está escrita (EIP-2), pero cualquiera que la tenga puede cambiar s a su forma baja, y eso es una autorización válida de {signer}: la delegación todavía puede ocurrir.{given|true: En esta transacción viene tal como está escrita, así que el protocolo omite esta autorización.|false:}',
	SafeSignsMessage:
		'Al ejecutarse, esto hace que el Safe {safe} marque como firmado un mensaje de {bytes} bytes (hash de SafeMessage {hash}): desde entonces, su validación ERC-1271 acepta ese mensaje como firma del Safe, sin que ningún propietario vuelva a firmar.{mayBeHash|true: El mensaje mide 32 bytes: puede ser el hash de cualquier cosa, así que no se puede leer de él qué acepta el Safe.|false:}',
	TrailingBytes:
		'{bytes} bytes de los datos de la llamada vienen después de todos los argumentos mostrados: el código en esa dirección puede leerlos, y nada aquí muestra qué contienen.',
	DutchAuctionAt:
		'{now} a la hora del bloque {block}{dated|true: ({time})|false:}; pasa de {startAmount} ({start}) a {endAmount} ({end}){zero|true:, es decir, llega a cero|false:}.',
	DutchAuction:
		'El artículo de contraprestación {item} baja de {startAmount} a {endAmount} en el periodo de {start} a {end}{zero|true:: si la orden se ejecuta cerca del final, quien la ejecuta no paga (casi) nada por este artículo|false:}.',
	proceedsNone: '{@who|signer:tú no recibes nada|observer:el remitente no recibe nada}',
	proceedsSome:
		'{@who|signer:tú recibes al menos {amount}|observer:el remitente recibe al menos {amount}}',
	proceedsEach:
		'al menos {other} va para {recipient}, {share} de lo que paga la orden en ese token ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1% o menos, y el resto es {@who|signer:para ti|observer:para el remitente}; es decir, una comisión, no una parte de lo obtenido.',
	SignerDelegated:
		'La cuenta {account} ejecuta el código de {delegate}{atBlock|true: en el bloque {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' en la cadena {chain}',
	ReadAtFirst:
		'Bloque {block}{h}{chain}, el anterior al bloque de la transacción {tx}: el estado desde el que parte la simulación (la transacción es la primera de su bloque).',
	ReadAtApplied:
		'Justo antes de la transacción {tx} (índice {position} del bloque {next}){chain}: el estado después del bloque {block}, con las transacciones anteriores del bloque aplicadas.',
	ReadAtNotApplied:
		'El estado después del bloque {block}{h}{chain}, no justo antes de la transacción {tx} (índice {position} del bloque {next}): no se aplican las{indexed|true: {index}|false:} transacciones anteriores a ella en ese bloque.',
	ReadAt:
		'bloque {block}{h}{chain}{latest|true:, el más reciente cuando empezó la revisión|false:}',
	channel: {
		SaysVerified: 'dice que está verificado{said|true: ({text})|false:}',
		NotVerified: 'no verificado',
		NoAnswer: 'sin una respuesta utilizable{said|true: ({text})|false:}',
		NotForThisChain: 'no cubre esta red',
		NotAsked: 'no consultado'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} en {channel}, {language}, compilador {compiler}{today}',
	calledWhose: { implementation: 'de la implementación', contract: 'del contrato' },
	channelUnnamed: 'el servicio',
	CalledReproduced: '{signature} (hash calculado aquí a partir de la ABI reproducida {whose})',
	CalledFunction:
		'{signature}, de la ABI {whose}. La firma de la función sí corresponde al selector {selector}, pero la ABI de la que sale es lo que afirma {channel}, no algo reproducido aquí.',
	DecodedReproduced:
		'decodificado aquí con la ABI del código fuente que reproduce el código en la cadena (los nombres vienen de ese código fuente)',
	Decoded:
		'Decodificado aquí con la ABI que entrega {channel}, que no se reprodujo aquí: los tipos y los nombres de los parámetros son lo que afirma ese servicio.',
	fixed: {
		'No verified sources':
			'Ninguno de los servicios que respondieron tiene código fuente verificado para este código, así que no se puede leer qué hace.',
		'What a simulation cannot promise':
			'La cadena puede cambiar antes de que se incluya la solicitud (saldos, precios, aprobaciones, otras transacciones que se incluyan antes), así que el resultado puede ser distinto aunque cada número de arriba sea exacto para el estado sobre el que se ejecutó.',
		"Events are the tokens' own account":
			'Los eventos de un token son lo que el contrato del token decidió emitir, y balanceOf, symbol() y decimals() también son su propio código: un contrato puede emitir o responder cualquier cosa. Los cambios en la moneda nativa salen del propio estado simulado.',
		'Upgradeable proxy':
			'El código que se ejecuta está guardado en el proxy, así que quien controle el proxy puede cambiarlo por otro código en cualquier momento. Lo que sigue describe ese código tal como está ahora.',
		'Delegates the account (EIP-7702)':
			'La transacción lleva autorizaciones EIP-7702: cada una que el protocolo aplica pone en la cuenta de su firmante el código del contrato indicado, que desde entonces controla todo lo que tiene esa cuenta. Con cada una se indica si se aplica.',
		'What the signed authorization does':
			'Una vez firmada, esta tupla es un permiso que cualquiera que la tenga puede incluir en una transacción EIP-7702 (tipo 4), enviada desde cualquier cuenta: el protocolo pone entonces en la cuenta del firmante el código del delegado, y ese código controla todo lo que tiene la cuenta, hasta que otra autorización lo reemplace.',
		'Transaction type: not stated':
			'Sin tipo y sin campos propios de un tipo: lo decide la billetera.',
		'Names shown for addresses':
			'Los nombres y símbolos de los tokens vienen de los propios contratos de los tokens, y los nombres ENS, de registros inversos comprobados en sentido directo: un contrato puede ponerse cualquier nombre. Junto a cada nombre se muestra la dirección.',
		'What the items are worth':
			'Aquí no se conocen los precios: compara lo que da la orden con lo que le regresa al oferente.',
		'Who the spender is':
			'Aquí no se revisa si la dirección autorizada es un contrato conocido o la cuenta de alguien.',
		'What accepts this signature':
			'La firma de un mensaje la valida el código o el servicio que la reciba; la solicitud no dice cuál, así que no está determinado qué se acepta con ella.',
		'Where this signature is used':
			'Nada en la firma de un mensaje la vincula a un sitio, un contrato o una red, a menos que su texto lo haga; a partir de la solicitud no está determinado dónde se usará.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'La primera línea tiene el formato de inicio de sesión. El dominio que nombra no se ha comparado con el sitio que pide la firma, y el resto del mensaje no se ha analizado.'
	}
} satisfies DetailsText;

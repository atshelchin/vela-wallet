/**
 * Las palabras de las partes en el paso ①, de las vistas de la llamada y de los digests del paso
 * ⑤, en español de México (plantillas; `party-words.ts` elige cada oración con el mismo código
 * para toda localidad). Los indicadores de GoPlus son palabras de GoPlus, siempre después de
 * "GoPlus informa:", y hablan de una dirección (femenino: "involucrada en…"). "Allow list" es
 * "lista de direcciones conocidas": "lista de permitidos" se confundiría con una aprobación.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_ES_MX = {
	tag: {
		ListedProtocol: 'aparece en la tabla de Elume como {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'en la lista de bloqueo {list}',
		OnAllowList: 'aparece en la lista {list} como {label}',
		OnTokenList: 'en la lista de tokens {list}{sym|true: como {symbol}|false:}',
		OnNoList:
			'{any|false:no aparece en ninguna de las listas consultadas|true:{n|one:no aparece en la lista consultada: {lists}|many:no aparece en ninguna de las {n} listas consultadas: {lists}|other:no aparece en ninguna de las {n} listas consultadas: {lists}}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'contrato',
		NoCodeAtBlock: 'sin código en el bloque',
		DelegatedAccount: 'cuenta delegada (EIP-7702)',
		DeployedDaysBefore:
			'{pinned|true:desplegado {days|=0:menos de un día|one:{days} día|many:{days} días|other:{days} días} antes de este bloque|false:desplegado {days|=0:hace menos de un día|one:hace {days} día|many:hace {days} días|other:hace {days} días}}',
		SourceReproduced: 'código fuente reproducido aquí',
		SourceByChannel: 'código fuente de {channel}',
		SourceNotFound: 'no se encontró código fuente'
	},
	cardTag: {
		ListedProtocol: 'aparece en la tabla de Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'aparece en la lista {list}'
	},
	tagTitle: {
		OnBlockList:
			'una lista de bloqueo publicada por {publisher}: que la dirección aparezca en ella es un hecho sobre la lista',
		DeployedDaysBefore: 'antes del bloque {block}, en el que se leyó el perfil',
		OnNoList: 'en ninguna de las listas activadas',
		ListedProtocol:
			'La tabla de Elume registra esta dirección con este nombre en esta cadena, y la revisión del código compara su código con el registrado: esto dice qué contrato es, no qué hará con lo que firmes.',
		OnAllowList:
			'La lista que un protocolo publica de sus propios contratos: dice qué contrato es este, no qué hará con lo que firmes.'
	},
	code: {
		Matches: 'código como el registrado',
		Differs: 'el código no coincide',
		NotRead: 'código no leído',
		NoHashOnFile: 'no hay hash registrado'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (respuesta registrada{dated|true:, {day}|false:})',
	flagAnswered: ' ({dated|true:respondido: {day}|false:respondido hoy})',
	atBlock: 'leído en el bloque {block}',
	claimBy:
		'{by|GoPlus:según GoPlus ({hasHost|true:{host}, |false:}un servicio de código cerrado)|other:según Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	days: '{pinned|true:{d|=0:menos de un día|one:{d} día|many:{d} días|other:{d} días} antes de este bloque|false:{d|=0:hace menos de un día|one:hace {d} día|many:hace {d} días|other:hace {d} días}}',
	daysTitle: 'antes del bloque {block}',
	block: 'bloque {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:{n} o más transacciones|false:{n|one:{n} transacción|many:{n} transacciones|other:{n} transacciones}}',
	list: {
		BlockList: 'en la lista de bloqueo {list} (publicada por {publisher})',
		AllowList: 'aparece en la lista {list}{hasLabel|true: como {label}|false:}',
		TokenList: 'en la lista de tokens {list}{hasLabel|true: como {label}|false:}'
	},
	notLoaded: 'no se pudo leer: {titles}',
	goplusCreated:
		'creó {n|one:{n} contrato malicioso|many:{n} contratos maliciosos|other:{n} contratos maliciosos}',
	from: {
		kind: {
			Descriptor: 'un descriptor ERC-7730',
			TokenList: 'una lista de tokens, con la plantilla ERC-20',
			SelectorTemplate: 'la plantilla ERC-20, por el selector',
			AbiReproduced: 'código fuente reproducido aquí{named|true: ({channel})|false:}',
			Reproduced: 'código fuente reproducido aquí{named|true: ({channel})|false:}',
			AbiByChannel:
				'la ABI que entrega {named|true:{channel}|false:un servicio de código fuente}, sin reproducir aquí',
			ChannelWord:
				'la ABI que entrega {named|true:{channel}|false:un servicio de código fuente}, sin reproducir aquí',
			ListedCode: 'la ABI de un contrato de la lista de Elume',
			SignatureDatabase:
				'una base de datos pública de firmas que coincide con el selector: sin nombres de parámetros, y otra función puede tener el mismo selector'
		},
		none: 'nada lo nombra',
		via: '; a través de la implementación {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'cuando se registró'
				: recorded
					? `cuando se registró (${d})`
					: d === 'today'
						? 'hoy'
						: `el ${d}`;
		return `respondido ${when}, no en el bloque ${readable(a.after, intl).full}`;
	},
	unlisted:
		'{n|one:{n} token más que no está en ninguna de las listas consultadas|many:{n} tokens más que no están en ninguna de las listas consultadas|other:{n} tokens más que no están en ninguna de las listas consultadas}',
	likeListed:
		'{kind|Same:mismo símbolo que {symbol} de la lista {list}, en otra dirección|CaseDiffers:el símbolo solo difiere de {symbol} de la lista {list} en mayúsculas y minúsculas, en otra dirección|HiddenCharacters:sin los caracteres invisibles, el símbolo es {symbol} de la lista {list}, en otra dirección|LookAlike:el símbolo se parece a {symbol} de la lista {list}, en otra dirección|other:símbolo parecido a {symbol} de la lista {list}, en otra dirección}',
	disagree: 'Según {list}, {field} es {listed}; la tabla de Elume tiene {elume}',
	gapReasons: {
		NotAnsweredYet: 'aún sin respuesta',
		NoAnswer: 'el proveedor no respondió',
		ErrorStatus: 'el proveedor respondió con un error',
		RpcNull: 'el RPC no devolvió nada',
		NoRecord: 'el proveedor no tiene registro',
		ChainNotCovered: 'esta red está fuera de la cobertura del proveedor',
		SwitchedOff: 'desactivado en la configuración',
		SkippedForBudget: 'se omitió para no hacer demasiadas consultas',
		NotRead: 'no leído',
		IdentifiedByCodeHash: 'no consultado (identificado por el hash de su código)',
		SignersOwnAccount: 'no consultado (es la cuenta del propio firmante)'
	},
	gapReason: ': {reason}',
	proxyNames: 'nombre de su implementación: {impl} · nombre que declara el propio proxy: {proxy}',
	claimant: {
		Erc7730Descriptor: 'Descriptor ERC-7730',
		Attestation: 'Atestación (ERC-8176)',
		SourceChannel: 'Servicio de código fuente',
		TheToken: 'El propio token',
		ExplorerProfile: 'Perfil del explorador',
		ElumeList: 'Listas de Elume',
		ChainDirectory: 'Directorio de redes',
		CowApi: 'API de CoW',
		ListPublisher: 'Quien publica la lista',
		GoPlus: 'GoPlus',
		ElumeInference: 'Inferencia de Elume',
		Other: 'Otras fuentes'
	},
	profile: 'Perfil de la dirección',
	deployerOf: 'Perfil de quien lo desplegó',
	label: {
		kind: 'Tipo',
		age: 'Desplegado',
		deployer: 'Desplegado por',
		activity: 'Actividad',
		balance: 'Saldo',
		holdings: 'Tokens que tiene',
		name: 'Nombre en el explorador',
		mark: 'Etiqueta del explorador',
		goplus: 'GoPlus',
		lists: 'Listas',
		differences: 'Las dos fuentes no coinciden'
	},
	word: {
		contract: 'contrato',
		noCode: 'sin código (cuenta externa)',
		noCodeAtBlock: 'sin código en ese bloque',
		deployerSender: 'quien lo desplegó (remitente de la transacción de creación)',
		creatorInTx: 'creador (la dirección que ejecutó la creación dentro de la transacción)',
		deployerPerSourcify: 'Sourcify: quien lo desplegó (remitente de la transacción de creación)',
		creatorPerBlockscout: 'Blockscout: creador (la dirección que ejecutó la creación)',
		delegatedTo: 'delegada a',
		goplusOff: 'desactivado en la configuración',
		goplusPending: 'consultando…',
		goplusNoFlag: 'ninguno de sus indicadores en su respuesta (solo marca lo que tiene registrado)',
		goplusNoData: 'sin datos en esta red',
		onNoList: 'en ninguna de las listas activadas',
		notOnLoaded: 'en ninguna de las listas leídas',
		noListEnabled: 'ninguna lista activada',
		listsLoading: 'cargando las listas…',
		moreTokens: 'y más',
		atLeast: 'o más'
	},
	noProfile: 'Sin perfil de la dirección',
	gap: 'no determinado',
	firstSeen: 'primera transacción',
	why: 'por qué',
	copy: 'Copiar',
	goplusSays: 'GoPlus informa: ',
	goplusFlag: {
		Cybercrime: 'involucrada en ciberdelitos',
		MoneyLaundering: 'involucrada en lavado de dinero',
		FinancialCrime: 'involucrada en delitos financieros',
		DarkwebTransactions: 'tiene transacciones en la dark web',
		PhishingActivities: 'involucrada en phishing',
		StealingAttack: 'involucrada en ataques de robo',
		BlackmailActivities: 'involucrada en extorsión',
		Sanctioned: 'sancionada',
		Mixer: 'es un mezclador (mixer)',
		FakeKyc: 'involucrada en KYC falso',
		FakeToken: 'involucrada en tokens falsos',
		FakeStandardInterface: 'imita una interfaz estándar',
		HoneypotRelatedAddress:
			'relacionada con honeypots (tokens que se pueden comprar pero no vender)',
		MaliciousMiningActivities: 'involucrada en minería maliciosa',
		GasAbuse: 'relacionada con abuso de gas',
		Reinit: 'involucrada en reinicialización (reinit)',
		BlacklistDoubt: 'bajo sospecha de comportamiento malicioso'
	},
	views: {
		label: 'Tres lecturas de los mismos datos de la llamada',
		key: { descriptor: 'Descriptor', abi: 'ABI', raw: 'Sin procesar' },
		absent: {
			descriptor: 'sin descriptor',
			abi: 'sin ABI para decodificar',
			raw: 'sin datos de la llamada'
		},
		noDescriptor: {
			NoneRegistered: 'no hay ningún descriptor registrado para este contrato',
			NoCodeAtAddress: 'no hay código en esta dirección en esta red: no aplica ningún descriptor'
		},
		provenance: 'Nombres tomados de: ',
		registry: 'registro ERC-7730',
		official: 'el registro oficial',
		attested: 'con atestación',
		unattested: 'sin atestación',
		template: 'por una plantilla de selector',
		listed: 'por la lista de tokens de {by} y la plantilla ERC-20',
		selector: 'Selector',
		length: 'Longitud',
		hex: 'Datos',
		digest: 'Hash de los datos de la llamada (calldata digest)',
		showAll: 'Mostrar {n|one:el byte|many:los {n} bytes|other:los {n} bytes}'
	},
	compare: {
		title: 'Hashes que se firman',
		term: {
			calldata: 'Calldata Digest (ERC-8213)',
			eip712: 'EIP-712 Digest',
			domain: 'Domain Hash',
			message: 'Message Hash',
			erc191: 'Hash que se firma (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Hash de la autorización EIP-7702'
		},
		hint: {
			calldata:
				'Una billetera o billetera de hardware compatible con ERC-8213 muestra este hash de los datos de la llamada al firmar a ciegas; tiene que coincidir exactamente',
			eip712:
				'El hash que realmente se firma; una billetera que muestra un solo hash debería mostrar este',
			domain:
				'Las billeteras de hardware que firman a ciegas mensajes estructurados lo muestran como “Domain hash”; tiene que coincidir',
			message:
				'Las billeteras de hardware que firman a ciegas mensajes estructurados lo muestran como “Message hash”; tiene que coincidir',
			erc191:
				'El hash que realmente se firma, con el prefijo EIP-191; una billetera que muestra un hash debería mostrar este',
			userOpHash:
				'El hash que calcula el EntryPoint para esta operación de usuario; una billetera o un bundler que muestra el userOpHash debería mostrar este',
			authorization:
				'El hash que realmente se firma para esta autorización; una billetera o billetera de hardware que muestra un hash de autorización debería mostrar este'
		},
		call: 'llamada {n}',
		notComputed: 'no calculado',
		bytes: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}'
	},
	claimMark: 'autodeclarado',
	claimTitle: 'el símbolo que declara el propio token (su symbol()), no el de una lista',
	listsLink: 'Listas y fuentes'
} satisfies PartyText;

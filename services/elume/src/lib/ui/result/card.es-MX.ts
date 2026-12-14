/**
 * Las palabras de la tarjeta en español de México (plantillas que liga `card.ts`). Las etiquetas
 * son las del glosario: Contenido · Con quién · Simulación (ya enviada: Reejecución) · Después;
 * "Dirección autorizada" para quien puede gastar. Ningún valor recibe artículo de la plantilla
 * ("de la cuenta {short}", "la cuenta {account}"); un cambio de control se lee después de dos
 * puntos ("Propietarios del Safe: se agrega 0x…"), así el verbo no tiene que concordar con el
 * sustantivo.
 */
import type { CardTemplates } from './card.ts';

export const CARD_ES_MX = {
	titleAs: {
		RunCodeAs: '{safe|true:Ejecutar código como el Safe|false:Ejecutar código como esa cuenta}',
		CallAs: '{safe|true:Llamar como el Safe|false:Llamar como esa cuenta}'
	},
	payments: '{n|one:{n} pago|many:{n} pagos|other:{n} pagos}',
	total: 'total',
	gives:
		'{some|true:Entrega {n|one:{n} artículo|many:{n} artículos|other:{n} artículos}:|false:Entrega:}',
	gets: 'Recibe',
	moreGroups:
		'{tokens|true:+{n} más|false:{n|one:+{n} colección más|many:+{n} colecciones más|other:+{n} colecciones más}}',
	details: 'desglose',
	less: 'menos',
	whose:
		'{whose|safe:{slot^} del Safe|you:{@who|signer:{slot^} de tu cuenta|observer:{slot^} de la cuenta del remitente}|other:{slot^} de la cuenta {short}}',
	byEvent: 'Según el evento que emitió el contrato · ',
	agrees: 'Lo mismo que en “Contenido”, arriba',
	agreesLead: 'La ejecución muestra lo que dice la primera línea',
	deadlinePassed: 'esa fecha ya pasó',
	signInNoExpiry:
		'el mensaje no indica fecha de vencimiento: nada en él termina este inicio de sesión',
	otherLoses: 'En la reejecución, {account} pierde:',
	notExecuted: 'Sin determinar: esta llamada no se ejecutó (ver el paso ②)',
	cannotSend:
		'Tal como está, un nodo rechaza esta transacción antes de ejecutarla: no se puede enviar, y no cuesta ninguna comisión.',
	walletAmount: 'Monto',
	walletToken: 'Contrato del token',
	messageFrame:
		'El mensaje que se firma, tal como lo escribió la solicitud (no son palabras de Elume):',
	hiddenChars:
		'Este mensaje tiene caracteres ocultos o que cambian la dirección del texto, mostrados abajo como secuencias de escape \\u….',
	signInDomain:
		'el nombre del sitio es solo lo que dice el mensaje: Elume no puede ver qué sitio lo pide (tu billetera sí)',
	failsReason: 'Falla: el motivo que da el contrato',
	argCount:
		'{n|=0:sin argumentos ›|one:{n} argumento ›|many:{n} argumentos ›|other:{n} argumentos ›}',
	// Después de dos puntos: el cambio se lee como un solo texto con los valores adentro.
	change: {
		add: ': se agrega {value}',
		remove: ': se quita {value}',
		grant: ': lo recibe {value}',
		revoke: ': lo pierde {value}',
		change: {
			both: ': cambia de {before} a {after}',
			after: ': pasa a ser {after}',
			before: ': deja de ser {before}',
			none: ': cambia'
		},
		transfer: {
			both: ': antes lo tenía {before}; ahora lo tiene {after}',
			after: ': ahora lo tiene {after}',
			before: ': ya no lo tiene {before}',
			none: ': cambia de manos'
		}
	},
	delegate: 'Delegado',
	moreTokens: '{n|one:+{n} token más|many:+{n} tokens más|other:+{n} tokens más}',
	moreMembers: '{n} más',
	balanceUnread: 'no se pudo leer el saldo del token {token}',
	notObserved: 'no aparece en la ejecución',
	observed: 'la ejecución muestra {amount}',
	firstSeen:
		'{n|=0:primera aparición en este mismo bloque|one:primera aparición {n} bloque antes|many:primera aparición {n} bloques antes|other:primera aparición {n} bloques antes} · no se encontró su creación',
	title: {
		AuthorizeTransfer: 'Autorizar una transferencia',
		CancelAuthorization: 'Cancelar una autorización de transferencia',
		SignForContract: 'Firmar para un contrato',
		ApproveSafeMessage: 'Aprobar un mensaje de Safe',
		AllowUnlimited: 'Aprobar',
		AllowUpTo: 'Aprobar',
		AllowAll: 'Aprobar toda la colección',
		AllowOnce: 'Aprobar una vez',
		AllowMany: 'Aprobar',
		AllowManyUnlimited: 'Aprobar',
		Revoke: 'Revocar',
		SendAsset: 'Enviar',
		SendMany: 'Enviar',
		ReceiveAsset: 'Recibir',
		Swap: 'Intercambiar',
		Order: 'Orden',
		OrderMany: 'Orden',
		HandControl: 'Ceder el control',
		NameDelegate: 'Designar un delegado',
		DelegateAccount: 'Delegar la cuenta',
		RunCodeAs: '{@who|signer:Ejecutar código como tú|observer:Ejecutar código como el remitente}',
		CallAs: '{@who|signer:Llamar en tu nombre|observer:Llamar en nombre del remitente}',
		CallFunction: 'Llamada a un contrato',
		CallUnknown: 'Llamada a un contrato',
		Deploy: 'Desplegar un contrato',
		SignIn: 'Iniciar sesión',
		SignMessage: 'Firmar un mensaje',
		SignRawHash: 'Firmar un hash sin formato',
		Hook: 'Hook',
		Unclear: 'Sin clasificar',
		DescribedCall: 'Llamada a un contrato'
	},
	unlimited: 'sin límite',
	labels: {
		content: 'Contenido',
		party: 'Con quién',
		sim: '{@who|signer:Simulación|observer:Reejecución}',
		later: 'Después'
	},
	role: {
		Spender: 'Dirección autorizada',
		Operator: 'Operador',
		Recipient: 'Destinatario',
		Via: 'A través de',
		Site: 'Sitio',
		contract: 'Contrato',
		to: 'Para'
	},
	sender: {
		signer: '{@who|signer:Firmante|observer:Remitente}',
		smartAccount: 'Cuenta inteligente'
	},
	noSender: {
		signer:
			'{@who|signer:La solicitud no indica quién firma|observer:La solicitud no indica el remitente}',
		smartAccount: 'La solicitud no indica la cuenta inteligente'
	},
	unknownCall: 'una función no reconocida',
	identifying: 'Identificando…',
	call: 'Llamar a {fn}',
	batchTitle:
		'{n|one:{n} llamada|many:{n} llamadas, en este orden|other:{n} llamadas, en este orden}',
	callN: 'Llamada {n}',
	you: '{@who|signer:tú|observer:el remitente}',
	expired: 'venció ({time})',
	neverExpires: 'no vence',
	until: 'hasta el {time}',
	delegationStays: [
		'La llamada falla, pero la delegación entra en vigor de todos modos: desde ese momento, la cuenta ejecuta el código de',
		'',
		'La llamada falla, pero la delegación entra en vigor de todos modos: desde ese momento, la cuenta ejecuta el código de la dirección a la que se delega'
	],
	callPlain: 'Llamada',
	authored: 'texto de quien publica el descriptor',
	callAccount:
		'{named|true:Llamar a {fn} de la cuenta inteligente|false:Llamar a la cuenta inteligente}',
	claimMark: 'autodeclarado',
	claimTitle: 'el símbolo que declara el propio token (su symbol()), no el de una lista',
	claimSay:
		'Autodeclarado: el contrato del token declara este símbolo por sí mismo (su symbol()); ninguna de las listas consultadas tiene esta dirección. Cualquier contrato puede declarar este mismo símbolo.',
	implementationPoint:
		'Al ejecutarse, la cuenta {account} cambia su implementación a {implementation}: desde entonces, ese código se ejecuta como la cuenta y la controla, con todo lo que tiene.',
	signerDelegated: [
		'{@who|signer:En este momento, tu cuenta ejecuta el código de|observer:En este momento, la cuenta del remitente ejecuta el código de}',
		'(delegación EIP-7702)'
	],
	failFee:
		'{@who|signer:Si la envías de todos modos, falla y aun así pagas la comisión de red|observer:Una nueva transacción con esta llamada fallaría y aun así pagaría la comisión de red}',
	lowBitsYou:
		'{@who|signer:tú (los últimos 20 bytes de este número son tu dirección)|observer:el remitente (los últimos 20 bytes de este número son su dirección)}',
	amountPending: 'monto pendiente: de qué token se trata depende de la red',
	refusedUndetermined:
		'No determinado: la ejecución rechazó esta solicitud, y lo que se ejecutó después del rechazo no cuenta',
	precompile:
		'{address} es el contrato precompilado {name}: en esa dirección se ejecuta código integrado en la red, y nunca se puede desplegar otro código en ella',
	laterNoCodeAt:
		'no tiene código en esta red en el bloque leído. Una cuenta sin código de todos modos puede usar esta aprobación si alguien tiene su clave privada, y más adelante se puede desplegar código en esa dirección',
	unresolved: 'unidades no determinadas · {raw} en unidades base',
	fieldWarning:
		'{kind|Other:nota del descriptor: {code}|UnknownAddress:no se resolvió el nombre de la dirección|UnknownToken:no se reconoció el token|UnknownChain:no se reconoció la red|UnknownEncoding:no se reconoció la codificación|UnknownNftCollection:no se reconoció la colección de NFT|UnknownBlock:no se reconoció el bloque|other:{raw}}',
	laterNoCode:
		'Una de las direcciones que figuran en esta aprobación no tiene código en esta red en el bloque leído. Una cuenta sin código de todos modos puede usar esta aprobación si alguien tiene su clave privada, y más adelante se puede desplegar código en esa dirección',
	cleaning: {
		removed: 'se quitaron caracteres ocultos o que cambian el sentido de escritura: {chars}',
		cut: 'recortado (tenía {n} caracteres)',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;

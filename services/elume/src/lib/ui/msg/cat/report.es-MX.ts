/**
 * Mensajes del núcleo, informe (sobre, campos de la solicitud, tuplas EIP-7702, notas), en
 * español de México. Mismo sentido que la plantilla del núcleo, mismos slots; ningún artículo
 * pegado a un valor ("la dirección {address}", "en la red {id}"). Se esparce en `ES_MX`
 * (`../es-MX.ts`).
 */
import type { MsgKey, Template } from '../types.ts';

export const ES_MX_REPORT = {
	EnvelopeReadAsTransaction: 'no hay: se lee como una transacción porque tiene {fields}',
	EnvelopeReadAsTypedData:
		'no hay: se lee como un mensaje estructurado EIP-712 porque tiene {fields}',
	EnvelopeReadAsUserOperation:
		'no hay: se lee como una operación de usuario ERC-4337 porque tiene {fields}',
	EnvelopeReadAsSafeExport:
		'no hay: se lee como una transacción de Safe (tal como la exporta la interfaz de Safe) porque tiene {fields}',
	EnvelopeReadAsAuthorization:
		'no hay: se lee como una autorización EIP-7702 porque tiene {fields}',
	EnvelopeReadAsAuthorizationList:
		'no hay: se lee como una lista de autorizaciones EIP-7702 con una sola autorización, porque tiene {fields}',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'sin definir',
	ByteCount: '{n|one:{n} byte|many:{n} bytes|other:{n} bytes}',
	ByteCountSelector: '{bytes} (selector {selector})',
	BroadcastNotStated:
		'sin indicar: un objeto de transacción suelto no dice si se envía o solo se firma',
	BroadcastYes: 'sí: se firma y se envía a la red',
	BroadcastNo: 'no: solo se firma; quien la reciba puede enviarla después',
	ToNoRecipient: 'no hay (no tiene campo de destinatario)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} de la moneda nativa de la red (18 decimales)',
	TxTypeNotStated: 'Sin tipo ni campos propios de un tipo: lo decide la billetera.',
	TxTypeFromGasPrice: 'Se toma de “type”, o de “gasPrice”.',
	TxTypeFromAccessList: 'Se toma de “type”, o de “accessList”.',
	TxTypeFromFeeFields: 'Se toma de “type”, o de los campos de comisión de EIP-1559.',
	TxTypeFromBlobFields: 'Se toma de “type”, o de los campos de blobs.',
	TxTypeFromAuthorizationList: 'Se toma de “type”, o de la lista de autorizaciones.',
	CallSummary: 'destino {to} · valor {value} · datos de la llamada {calldata}',
	TypedDataFlatV1: 'una lista plana de valores con tipo (v1)',
	SignerNotStated: 'sin indicar',
	ContentUtf8Text: 'texto UTF-8',
	ContentBytesNotText: 'bytes que no son texto legible, {bytes}',
	TupleUnsigned: 'no hay: la tupla todavía no está firmada',
	SignatureIsAnothers:
		'La firma de la tupla recupera la dirección {who}, no la de la cuenta a la que se le pidió firmarla: la cuenta que se delegaría es la de la dirección {who}.',
	SignedAuthorizationDoes:
		'Una vez firmada, esta tupla es un permiso que cualquiera que la tenga puede incluir en una transacción EIP-7702 (tipo 4), enviada desde cualquier cuenta: el protocolo entonces cambia el código de la cuenta del firmante por el del delegado, y ese código controla todo lo que tiene la cuenta, hasta que otra autorización lo reemplace.',
	WhatAcceptsSignature:
		'La firma de un mensaje la valida el código o el servicio que la reciba; la solicitud no dice cuál, así que no se puede determinar como qué se aceptará.',
	WhereSignatureUsed:
		'Nada en la firma de un mensaje la liga a un sitio, un contrato o una red, a menos que lo diga su texto; dónde se usará no se puede determinar a partir de la solicitud.',
	SubmittedNotStated: 'sin indicar: se pegó solo la operación',
	SubmittedToBundler: 'eth_sendUserOperation (RPC del bundler)',
	SubmittedAsTypedData: 'una firma EIP-712 sobre la operación',
	TreatedAsUserOperation:
		'El tipo principal {primary} es un formato de firma conocido para operaciones ERC-4337 (EntryPoint v0.8 o posterior, o el módulo 4337 de Safe), así que se clasifica según lo que haría la operación. Esto se basa solo en el nombre y los campos del tipo.',
	DeploysAccountYes: 'sí (initCode / factory está definido)',
	DeploysAccountEip7702:
		'no: initCode es el marcador de EIP-7702 (EntryPoint v0.8 o posterior), así que el remitente de la operación es una cuenta EIP-7702',
	DeploysAccountNo: 'no',
	FactoryChoosesAccount:
		'El EntryPoint llama a la fábrica (factory) y le exige crear exactamente la cuenta remitente que se indica aquí; que lo haga depende del código de la fábrica, que se ejecuta en la simulación de abajo.',
	EntryPointCanonical:
		'La dirección coincide con un despliegue oficial del EntryPoint. No se comprobó que el contrato en esta dirección y en esta red sea ese despliegue.',
	EntryPointUnrecognized:
		'La dirección {address} no es ninguno de los despliegues oficiales del EntryPoint (de v0.6 a v0.9). La operación la validaría un código que aquí no se identificó.',
	EntryPointNotStated: 'La solicitud no indica el EntryPoint, así que no se sabe su versión.',
	AccountCallInterpretedByCode:
		'callData lo interpreta el código de la cuenta inteligente, que cambia según la implementación de cada cuenta; abajo se muestra solo si el registro ERC-7730 describe esa cuenta.',
	BadChecksum:
		'{n|one:La dirección|many:Las direcciones|other:Las direcciones} {addresses} {n|one:está escrita|many:están escritas|other:están escritas} con una mezcla de mayúsculas y minúsculas que no corresponde a su checksum EIP-55: puede deberse a un error de escritura o a una edición a mano. {n|one:La dirección se lee|many:Cada dirección se lee|other:Cada dirección se lee} por sus dígitos hexadecimales; no se sabe si es la que se quería indicar.',
	DuplicateKeys:
		'{n|one:La clave|many:Las claves|other:Las claves} {keys} {n|one:aparece|many:aparecen|other:aparecen} dos veces en un mismo objeto del JSON del mensaje estructurado. Los analizadores se quedan con uno de los dos valores (la mayoría, con el último, como aquí), así que lo que muestra una página y lo que firma una billetera pueden ser distintos.',
	HiddenCharacters:
		'El texto contiene {points}: caracteres invisibles o que invierten la dirección en que se muestra el texto, así que lo que muestra una pantalla puede ser distinto de lo que se firma.',
	NoteParamsSwapped:
		'La dirección del firmante y los datos están invertidos respecto a la especificación del método. Las billeteras aceptan este orden, aunque la especificación los pone al revés.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 no liga la firma a ninguna app, contrato ni red: cualquier cosa que acepte estos campos aceptará esta firma.',
	NoteDomainWithoutChainId:
		'La firma no está ligada a una sola red y podría volver a usarse en otras.',
	NoteLooksLikeHash:
		'Los 32 bytes que se van a firmar no son legibles. Si son un hash, podría ser el hash de cualquier cosa, incluso de una transacción.',
	NoteBlindSigning:
		'eth_sign pide firmar 32 bytes cuyo significado la solicitud no puede mostrar. La especificación de JSON-RPC y geth anteponen "\\x19Ethereum Signed Message:\\n32" antes de firmar; algunas billeteras firman los bytes tal cual, y un hash sin formato firmado así puede ser el de una transacción. Cuál de las dos cosas hace esta billetera no se puede determinar a partir de la solicitud, ni qué autorizan los bytes.',
	NoteDelegatesAccount:
		'La transacción lleva autorizaciones EIP-7702: cada una que el protocolo aplique cambia el código de la cuenta de su firmante por el del contrato indicado, que a partir de ahí controla todo lo que tiene esa cuenta. Junto a cada una se indica si se aplica.',
	AuthorizationNWouldBeSkipped:
		'El protocolo omitiría la autorización n.º {n}: {why}. De ella no resulta ninguna delegación.',
	AuthorizationWouldBeSkipped:
		'El protocolo omitiría la autorización: {why}. De ella no resulta ninguna delegación.',
	AuthorizationNUndetermined: 'Autorización n.º {n}: {why}.',
	AuthorizationUndetermined: '{why^}.',
	TupleParityNot01: 'su yParity es {parity}, no 0 ni 1',
	TupleHighS:
		'su valor s está en la mitad superior del orden de la curva, y EIP-7702 lo rechaza (EIP-2)',
	TupleRsOutOfRange: 'su r o su s es cero o no es menor que el orden de la curva',
	TupleParityInvalid: 'su yParity no es 0 ni 1',
	TupleNoKey: 'su firma no corresponde a ninguna clave',
	TupleIncomplete: 'su firma está incompleta (se necesitan r, s y yParity)',
	TupleRsTooLong: 'su r o su s no cabe en 32 bytes',
	TupleAddressInvalid: 'su dirección no es una dirección válida',
	TupleNoNonce:
		'la solicitud no indica su nonce, que la firma cubre: no se puede recuperar quién la firmó',
	TupleNonceTooLarge: 'su nonce no cabe en 64 bits',
	TupleNonceMax: 'su nonce es 2^64 − 1, y EIP-7702 lo rechaza',
	TupleNoChainId:
		'la solicitud no indica su chainId, que la firma cubre: no se puede recuperar quién la firmó',
	TupleOtherChain: 'está firmada para la red {signed}, y la transacción es para la red {tx}',
	TupleChainUnnamed: 'está firmada para la red {signed}, y la transacción no indica ninguna red',
	AuthorizationDelegateOnEvery: 'delegar a la dirección {address} en todas las redes (ID de red 0)',
	AuthorizationDelegateOnChain: 'delegar a la dirección {address} en la red {id}',
	AuthorizationDelegateOnUnstated: 'delegar a la dirección {address} en una red sin indicar',
	AuthorizationClearOnEvery:
		'quitar la delegación de la cuenta (la dirección cero) en todas las redes (ID de red 0)',
	AuthorizationClearOnChain: 'quitar la delegación de la cuenta (la dirección cero) en la red {id}',
	AuthorizationClearOnUnstated:
		'quitar la delegación de la cuenta (la dirección cero) en una red sin indicar',
	TupleNonceNotCurrent:
		'está firmada para el nonce {signed}, y el nonce de la cuenta en el bloque {block} es {current}: {sender|true:la propia cuenta envía esta transacción, así que la tupla debe llevar {need}|false:la tupla debe llevar {need}}',
	SiweAccountNotSigner:
		'El mensaje indica {account} como la cuenta que inicia sesión, y la solicitud pide a {signer} que lo firme: la firma sería de {signer}, sobre un mensaje que indica otra cuenta.',
	NoCodeSoNoGrant:
		'En el bloque {block} no hay código en la dirección llamada, así que la llamada no ejecuta nada ahí y no autoriza ni mueve nada. Leída según la función que nombran sus datos, sería: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;

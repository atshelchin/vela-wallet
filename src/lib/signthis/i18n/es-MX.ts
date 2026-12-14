/** Textos del panel de SignThis, español de México (estructura: ver en.ts). */
import type { SignThisStrings } from './en.ts';

export const signthisEsMx = {
	title: 'Una solicitud de firma de SignThis',
	lede: 'Elume leyó esta solicitud como la lee la página de firma de SignThis, con el propio código de esa página, en este navegador.',
	method: {
		get: 'Firma con una llave de acceso (passkey) existente',
		create: 'Crea una llave de acceso (passkey) nueva'
	},
	challenge: {
		label: 'El desafío que Elume calculó a partir de la solicitud',
		compare: 'Compárala con la huella que muestra la página de firma. Deben ser iguales.',
		equal: 'Es igual al desafío que calculó quien hace la solicitud (expect).',
		differs: 'No es el desafío que calculó quien hace la solicitud (expect), que es',
		differsMeans:
			'La página de firma responde “mismatch” a esta solicitud y no firma nada. Lo de abajo es lo que dice la receta.',
		how: 'calculado aquí a partir de la solicitud por el propio código de SignThis',
		copy: 'Copiar el desafío',
		fingerprint: 'Huella',
		fingerprintSha256: 'La huella es el inicio del SHA-256 de este desafío.'
	},
	stopped: {
		malformed: 'La página de firma no puede leer esta solicitud: responde “malformed”.',
		unsupported: 'La página de firma no admite esta solicitud: responde “unsupported”.',
		refused: 'La página de firma no firmará esta solicitud: responde “refused”.',
		reason: 'Motivo que da el código de SignThis',
		rule: 'Es una regla de SignThis, aplicada por su propio código. No se firma nada, así que Elume no tiene un desafío que comparar ni nada que explicar.',
		why: {
			hash_of_signed_message:
				'Un hash sobre datos que empiezan con 0x19 debe escribirse como un paso EIP-712 o EIP-191, para que se muestre como lo que es.',
			bad_operation: 'El operation de una ejecución no es 0 (call) ni 1 (delegatecall).',
			delegatecall_target:
				'Un delegatecall a una dirección fuera de la lista de SignThis (MultiSend, MultiSendCallOnly): entrega la cuenta al código de esa dirección.',
			delegatecall_data:
				'Un delegatecall cuyos datos no son un multiSend bien formado: la página debe poder leer cada entrada.',
			delegatecall_in_batch: 'Una entrada de un lote que es a su vez un delegatecall.',
			no_expiry: 'Un SafeOp con validUntil igual a 0: su firma valdría para siempre.',
			too_large: 'La solicitud pesa más de 1 MiB, lo máximo que lee la página de firma.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId que espera quien hace la solicitud',
		note: 'Solo la página de firma puede comprobarlo; Elume no lo comprueba.'
	},
	facts: {
		amount: 'Monto, en unidades del token',
		noLimit: '(sin límite)',
		tokenHow:
			'deducido por el código de SignThis a partir de la red y la dirección del token firmadas, con la tabla de tokens propia de SignThis (no la lista de tokens de Elume, que usa el reporte de abajo)',
		coinHow: 'en la moneda propia de la red, como la nombra la tabla de SignThis',
		networkHow: 'nombrada a partir del chain id firmado por la tabla de redes propia de SignThis'
	},
	differ: {
		says: (said: string, signed: string) =>
			`Quien hace la solicitud dice ${said}. Lo que se firma es ${signed}.`,
		title: 'No coincide con lo que se firma',
		how: 'lo encontró el propio código de SignThis, que solo señala una diferencia evidente y nunca dice que algo de lo declarado sea cierto'
	},
	read: {
		title: 'Lo que se firma',
		forAccount: (kind: string) => `Se firma para la cuenta, como ${kind}`,
		chain: 'Red',
		module: 'Módulo Safe 4337 (contrato verificador)',
		entryPoint: 'EntryPoint',
		multisig: 'Multifirma cuya transacción se aprueba',
		calls: 'Lo que ejecuta la cuenta',
		message: 'El mensaje',
		messageHex: 'El mensaje, en bytes (no es texto imprimible)',
		typed: (type: string) => `Datos tipados: ${type}`,
		text: 'El desafío es este texto, firmado tal cual',
		values:
			'SignThis no reconoce ninguna estructura en esta receta: todos los valores están en “Todos los valores”.',
		send: (value: string) => `Envía ${value} wei`,
		to: 'A',
		token: 'Contrato del token',
		value: 'Valor (wei)',
		unread: (bytes: number) => `Una llamada con ${bytes} bytes de datos que SignThis no puede leer`,
		opaque: 'opaco: puede ocultar contenido',
		batch: (n: number) => (n === 1 ? 'Un lote de 1 llamada' : `Un lote de ${n} llamadas`),
		delegate: (name: string) => `ejecutado por delegatecall a ${name}`,
		executes: 'Esta cuenta ejecuta:',
		controls: 'Cambia quién controla la cuenta',
		refund: 'Paga un reembolso de gas (gasPrice mayor que 0)',
		fee: 'Comisión de red máxima (wei)',
		feeNote:
			'Calculada con los límites de gas firmados y maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'Se indica un paymaster (paymasterAndData no está vacío): puede pagar la comisión en su lugar.',
		validUntil: 'Válido hasta',
		validAfter: 'Válido desde',
		deploys: (bytes: number) =>
			`initCode no está vacío (${bytes} bytes): la operación despliega primero la cuenta.`,
		byDelegatecall: 'por delegatecall',
		found: 'SignThis las encontró dentro de los valores que se hashean.',
		sender: 'Remitente (la cuenta)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Primero crea la cuenta',
			factory: 'Fábrica',
			singleton: 'Implementación (singleton)',
			owners: 'Propietarios',
			threshold: 'Umbral',
			fallbackHandler: 'Fallback handler',
			setup: 'luego setup ejecuta, por delegatecall:',
			payment: 'Pago por la creación'
		},
		claims: 'Lo que dice quien hace la solicitud (no se firma)',
		name: 'Nombre de la nueva llave de acceso',
		all: (values: number, opaque: number) =>
			opaque === 0
				? `Todos los valores (${values})`
				: `Todos los valores (${values}, ${opaque} opacos)`
	},
	source: {
		signed: 'firmado',
		signedMeans:
			'forma parte de lo que se firma: un nombre o valor distinto da una firma que el contrato rechaza',
		page: 'deducido',
		pageMeans: 'deducido por el código de SignThis a partir de los bytes firmados',
		requester: 'dicho por quien solicita',
		requesterMeans: 'solo lo dice quien hace la solicitud: no se firma y no se puede comprobar'
	},
	derived: {
		title: 'Lo que Elume explica abajo',
		'safe-op': (n: number) =>
			n === 1
				? 'La llamada que hace la Safe cuando se ejecuta esta operación, enviada desde la dirección de la Safe en su red.'
				: `Las ${n} llamadas que hace la Safe, en orden, cuando se ejecuta esta operación, enviadas desde la dirección de la Safe en su red como un solo lote indivisible.`,
		'safe-op-whole':
			'La operación completa: el motor lee el SafeOp como una operación de usuario ERC-4337 de esta cuenta.',
		'user-op': (n: number) =>
			n === 1
				? 'La llamada que hace la cuenta cuando se ejecuta esta operación de usuario, enviada desde la dirección de la cuenta en su red.'
				: `Las ${n} llamadas que hace la cuenta, en orden, cuando se ejecuta esta operación de usuario, enviadas desde la dirección de la cuenta en su red como un solo lote indivisible.`,
		'user-op-whole':
			'La operación de usuario completa: el motor la lee como una operación de usuario ERC-4337 de esta cuenta.',
		creation:
			'Estos propietarios, umbral, fábrica y setup son lo que codifica el initCode firmado.',
		creationAddress:
			'No se comprueba aquí si la fábrica crea la cuenta en la dirección de la Safe del SafeOp.',
		creationSetup:
			'Lo que hace el delegatecall de setup a la nueva cuenta no se ejecuta ni se explica aquí.',
		attributed: (v: string) =>
			`El remitente y la red son los valores hasheados en las posiciones donde EntryPoint v${v} los pone en una operación de usuario; nada más en la solicitud los nombra.`,
		executesAccount:
			'Que la cuenta haga estas llamadas depende de lo que hace su función execute en las implementaciones habituales (Coinbase Smart Wallet, cuentas ERC-7579); el código de la cuenta no se comprueba aquí.',
		atomicAccount:
			'Se toma la función de lote de la cuenta como una que deshace todas las llamadas si una falla; el motor las recibe como un solo lote indivisible. El código de la cuenta no se comprueba aquí.',
		runAccount:
			'El reporte ejecuta las llamadas como si la cuenta las enviara directamente. No ejecuta el EntryPoint ni la validación de la cuenta (la firma de la llave de acceso, el nonce), así que no dice si la operación se aceptará.',
		'safe-tx':
			'La transacción de la Safe en sí: el motor la ejecuta con el propio execTransaction de la Safe.',
		message: 'El mensaje que firma la Safe, leído como una solicitud personal_sign de la Safe.',
		'typed-data':
			'Los datos tipados que firma la Safe, leídos como una solicitud eth_signTypedData_v4 de la Safe.',
		approval:
			'La transacción de la multifirma que aprueba esta firma, leída como una solicitud eth_signTypedData_v4 de la cuenta miembro.',
		checks:
			'Al reconstruir la solicitud con lo que recibe el motor se obtiene el mismo desafío: el motor lee exactamente lo que se firma.',
		checksFailed:
			'Al reconstruir la solicitud con lo que recibiría el motor no se obtiene el mismo desafío, así que Elume no la explica.',
		checksHow: 'el desafío calculado de nuevo con la solicitud del motor',
		executes:
			'Que la Safe haga estas llamadas depende del código de Safe4337Module: executeUserOp hace que la Safe ejecute la llamada, y un delegatecall a MultiSend ejecuta cada entrada como una llamada desde la Safe. El módulo del contrato verificador no se comprueba aquí.',
		erc1271:
			'Que esto cuente como la firma de la propia Safe (ERC-1271) depende del fallback handler de la Safe (CompatibilityFallbackHandler), que no se comprueba aquí.',
		approves:
			'Que esto cuente como la aprobación del miembro depende de que la multifirma verifique una firma de contrato con el isValidSignature del miembro sobre los datos de esta transacción, lo cual no se comprueba aquí.',
		signer:
			'La solicitud no dice qué propietario firma: el motor recibe la dirección de la propia Safe como firmante, así que las aprobaciones que necesita su ejecución se suponen (el reporte dice cuáles).',
		atomic:
			'MultiSend ejecuta las entradas en orden y deshace todas si una falla; el motor las recibe como un solo lote indivisible.',
		limitsTitle: 'Lo que el reporte de abajo no puede decir',
		run: 'El reporte ejecuta las llamadas como si la Safe las enviara directamente. No ejecuta el EntryPoint, el módulo ni la validación de la cuenta (la firma de la llave de acceso, el nonce), así que no dice si la operación se aceptará.',
		gas: 'No se indica paymaster: según ERC-4337, la cuenta paga la comisión de red, hasta la comisión máxima de arriba. La ejecución del reporte no la cobra.',
		gasPaymaster:
			'Se indica un paymaster: puede pagar la comisión de red en lugar de la cuenta. Elume no lo lee ni lo comprueba.',
		window:
			'El EntryPoint acepta la operación solo dentro de su periodo de validez firmado; la ejecución del reporte no aplica ese periodo.',
		undeployed:
			'La cuenta se despliega primero con initCode. La ejecución del reporte no la despliega: las llamadas salen de la dirección tal como está ahora en la red.',
		userOp: 'Explicar el SafeOp como una operación de usuario',
		calls: 'Explicar las llamadas que hace la Safe',
		userOpAccount: 'Explicarla como una operación de usuario',
		callsAccount: 'Explicar las llamadas que hace la cuenta',
		request: 'La solicitud que recibe el motor',
		below:
			'Abajo está el reporte habitual de Elume sobre esa solicitud. Cada afirmación lleva su propia etiqueta.'
	},
	none: {
		text: 'Este desafío es un texto, como un nonce para iniciar sesión o para una prueba. Elume puede mostrar lo que se firma, pero no puede decir qué hace un sitio o un contrato con él.',
		create:
			'Una llave de acceso nueva. El autenticador registra este desafío al certificar la llave; no autoriza ninguna transacción. El motor de Elume no tiene nada que explicar.',
		unattributed:
			'SignThis encontró llamadas dentro de lo que se hashea, pero nada en la solicitud dice con certeza qué cuenta las hace ni en qué red. Elume muestra lo que se firma y no atribuye estas llamadas a ninguna cuenta.',
		other:
			'Elume puede mostrar lo que se firma, pero no puede decir qué hace un contrato con ello: SignThis no reconoce ninguna transacción, mensaje ni datos tipados en esta receta.'
	},
	privacy:
		'Leer esta solicitud y calcular su desafío ocurre en esta página: la solicitud no se envía al servidor de Elume (un enlace la lleva después de #, una parte de la dirección que el navegador nunca envía). Para explicar lo que hace, Elume lee la red como con cualquier solicitud: la llamada y sus direcciones van a un nodo RPC (el relay de Elume, de forma predeterminada) y a registros públicos.',
	privacyLink: 'Qué se envía y a dónde'
} satisfies SignThisStrings;

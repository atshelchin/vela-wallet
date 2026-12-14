/** Textos del panel de AirKeys, español de México (estructura: ver en.ts). */
import type { AirKeysStrings } from './en.ts';

export const airkeysEsMx = {
	title: 'Una solicitud de firma de AirKeys',
	digits: {
		label: 'Compara con tu celular',
		compare: 'El celular muestra los primeros dígitos de lo que firma. Deben ser iguales.',
		how: 'calculado aquí por Elume a partir de la solicitud'
	},
	what: {
		safeTx: 'Una transacción de Safe',
		typed: (type: string) => `Datos tipados: ${type}`,
		message: 'Un mensaje (personal_sign)',
		messageHex: 'Un mensaje, en bytes (no es texto imprimible)',
		safe: 'Safe',
		contract: 'Contrato verificador',
		chain: 'Red',
		chainHow: 'nombrada a partir del chainId firmado',
		safeTxHash: 'El digest es el safeTxHash de esta transacción.',
		safeTxHashHow:
			'el hash propio de Safe para una transacción; supone que el contrato es una Safe (v1.3.0 o posterior), lo que no se comprueba aquí'
	},
	signer: {
		label: (index: number) => `Firma con la cuenta #${index} de AirKeys`,
		eoa: 'una cuenta común (EOA)',
		how: 'la solicitud la nombra; el celular solo firma si es su propia cuenta con ese número'
	},
	proves: {
		title: 'Lo que prueban los mismos dígitos',
		yes: 'El celular está por firmar los datos que Elume leyó aquí.',
		no: 'Elume no puede ver el celular, así que no puede saber si el celular escaneó este mismo código. Ocho dígitos son una comprobación corta: alguien decidido podría crear otros datos que empiecen con ellos.',
		not: 'Los dígitos no dicen nada de lo que hacen los datos. Eso lo explica el reporte de abajo.'
	},
	details: {
		title: 'El digest y lo que explica Elume',
		digest: 'El digest completo',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ longitud ‖ mensaje)',
		copy: 'Copiar el digest',
		id: 'ID de la solicitud',
		checks: (method: string) =>
			`Abajo, Elume la explica como ${method} desde esta cuenta. Al reconstruir esa solicitud se obtiene el mismo digest.`,
		checksHow: 'el digest calculado de nuevo con la solicitud del motor',
		checksFailed:
			'Al reconstruir la solicitud que Elume le daría a su motor no se obtiene el mismo digest, así que Elume no la explica.',
		threshold:
			'La firma de un solo propietario no la ejecuta. La Safe la ejecuta cuando han firmado suficientes propietarios (su umbral). El reporte de abajo lee de la red los propietarios, el umbral y el nonce cuando puede.',
		request: 'La solicitud que recibe el motor',
		below:
			'Abajo está el reporte habitual de Elume sobre esa solicitud. Cada afirmación lleva su propia etiqueta.'
	},
	stopped: {
		head: 'Es una solicitud de AirKeys, pero no es válida. El celular la rechaza.',
		reason: 'Motivo',
		rule: 'Lo comprobó aquí Elume, con las reglas del protocolo AirKeys. No se firma nada, así que no hay dígitos que comparar.',
		why: {
			too_large: 'La solicitud pesa más de 1 MiB.',
			not_json: 'La solicitud no es un solo objeto JSON en UTF-8.',
			member_twice: 'Un objeto tiene el mismo miembro dos veces.',
			bad_number:
				'Un número JSON que no es un entero de hasta 2^53 − 1 (escribe uno mayor como cadena).',
			lone_surrogate:
				'Un texto tiene un escape de sustituto (surrogate) suelto, que no es un carácter.',
			null_field: 'Un campo es null.',
			version: 'Solo se lee la versión 1 del protocolo ("airkeys": 1).',
			type: 'Elume solo lee solicitudes "evm-sign" de AirKeys.',
			unknown_field: 'Un campo que el protocolo no define.',
			missing_field: 'Falta un campo que el protocolo exige.',
			bad_id: 'El id debe tener de 1 a 64 letras, dígitos, "_" o "-".',
			bad_from: '"from" debe ser un objeto con "index" y "address".',
			bad_index: 'El número de cuenta debe ser un entero de 0 a 2147483647.',
			bad_address: 'La dirección no es 0x seguido de 40 dígitos hexadecimales.',
			bad_checksum:
				'Las mayúsculas y minúsculas de la dirección no coinciden con su checksum EIP-55.',
			both_payloads: 'Hay "typedData" y "message": una solicitud lleva exactamente uno.',
			no_payload: 'No hay "typedData" ni "message": no hay nada que firmar.',
			bad_message:
				'El mensaje debe ser 0x y hexadecimal en minúsculas, dos dígitos por byte, al menos un byte.',
			bad_typed_data: 'Los datos tipados no se pueden hashear como los hashea eth_signTypedData_v4.'
		} as Record<string, string>
	},
	privacy:
		'Leer esta solicitud y calcular su digest ocurre en esta página: la solicitud no se envía al servidor de Elume. Para explicar lo que hace, Elume lee la red como con cualquier solicitud.',
	privacyLink: 'Qué se envía y a dónde'
} satisfies AirKeysStrings;

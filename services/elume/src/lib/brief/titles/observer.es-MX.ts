/**
 * Títulos del núcleo dichos de una transacción ya enviada (quien lee no es el remitente): solo los
 * que le hablan a quien va a firmar ("tu cuenta", "tus tokens") pasan aquí a la tercera persona
 * ("la cuenta del remitente", "los tokens del remitente").
 */
export const OBSERVER_ES_MX: Record<string, string> = {
	'Assets leave your account and nothing comes back':
		'Salen activos de la cuenta del remitente y no regresa nada',
	'Lets another address move all your tokens of a collection':
		'Permite que otra dirección mueva todos los tokens que el remitente tiene de una colección',
	'Lets another address move one of your tokens':
		'Permite que otra dirección mueva uno de los tokens del remitente'
};

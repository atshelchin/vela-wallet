/**
 * Las respuestas fijas y los formatos de oración del núcleo, en español de México: la clave es el
 * inglés del núcleo (`{}` sus valores) y cada valor es la plantilla que muestra la página (`{v0}`,
 * `{v1}`… los valores en orden). Ningún valor recibe artículo de la plantilla.
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_ES_MX = {
	'yes: signed and sent to the network': 'sí: se firma y se envía a la red',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'no se indica: el objeto de transacción, por sí solo, no dice si se va a enviar o solo a firmar',
	succeeds: 'tiene éxito',
	'reverts: Error("{}")': 'revierte: Error("{v0}")',
	none: 'ninguno',
	'{} bytes': '{v0} bytes',
	'{}': '{v0}',
	'not set': 'sin definir',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'no: el código no tiene DELEGATECALL, así que solo ejecuta su propio código',
	'EIP-1967 proxy: runs the code of {}': 'proxy EIP-1967: ejecuta el código de {v0}',
	'Safe proxy: runs the code of {}': 'proxy de Safe: ejecuta el código de {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'el descriptor muestra todos los argumentos de la llamada o los marca como ocultos',
	'every argument of the message is shown or marked hidden by the descriptor':
		'el descriptor muestra todos los argumentos del mensaje o los marca como ocultos',
	'has code': 'tiene código',
	'no code': 'sin código',
	'{}: has code': '{v0}: tiene código',
	'{}: no code': '{v0}: sin código',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:sin cambios para tu cuenta: en esta ejecución no cambian ni el saldo nativo de tu cuenta ni los saldos de token que se leyeron (los de cada token que nombra un evento de la ejecución)|observer:sin cambios para la cuenta del remitente: en esta ejecución no cambian ni el saldo nativo de esa cuenta ni los saldos de token que se leyeron (los de cada token que nombra un evento de la ejecución)}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'sin cambios para el Safe: en esta ejecución no cambian ni el saldo nativo del Safe ni los saldos de token que se leyeron (los de cada token que nombra un evento de la ejecución)',
	'none: read as a transaction because it has {}':
		'ninguno: se lee como transacción porque tiene {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'ninguno: se lee como autorización EIP-7702 porque tiene {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Fija en {v3} el límite de gasto que tiene {v1} sobre los tokens del remitente en el contrato {v2}, sin límite en la práctica (al menos {v4} unidades base): desde entonces puede transferirlos en cualquier momento, hasta que se agote el límite o se revoque la aprobación. La función se identifica por su selector de {v5} bytes como {v6}; otra función podría tener el mismo selector, y lo que hace lo decide el código de su contrato.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume está configurado para aceptar la verificación del servicio en lugar de compilar: la verificación de {v0} ({v1}) y su ABI se toman tal como las entrega el servicio, sin reproducirlas aquí.',
	'not on any list': 'no está en ninguna de las listas consultadas',
	'not checked: {} could not be loaded ({}: no list files here)':
		'no revisado: no se pudo cargar {v0} ({v1}: aquí no hay archivos de listas)',
	'{} serves verified sources': '{v0} entrega código fuente verificado',
	'no verified sources found': 'no se encontró código fuente verificado',
	'as {} serves it, not reproduced ({} functions)':
		'tal como lo entrega {v0}, sin reproducir ({v1} funciones)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} bytes, tal como los devolvió el servicio RPC de Elume (sin prueba)',
	"none, as returned by Elume's RPC service (not proven)":
		'ninguno, tal como lo devolvió el servicio RPC de Elume (sin prueba)',
	'Deployer: {} sent the creation transaction':
		'Desplegado por: {v0} envió la transacción de creación',
	'Age: created {} days ({} blocks) before block {}':
		'Antigüedad: {v0} días ({v1} bloques) antes del bloque {v2}',
	'Code: a contract ({} bytes of code)': 'Código: un contrato ({v0} bytes de código)',
	'Code: no code at this block: an account':
		'Código: ninguno en este bloque (cuenta externa, no un contrato)',
	'Nonce: {} transactions sent': 'Nonce: {v0} (transacciones enviadas)',
	'Native balance: {} wei': 'Saldo nativo: {v0} wei',
	'Name: {}': 'Nombre: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: no activa ninguno de sus indicadores para esta dirección',
	'Name not known: Blockscout gives it no name': 'Nombre: no se sabe (Blockscout no le da nombre)',
	'Name not known: Blockscout: HTTP {}': 'Nombre: no se sabe (Blockscout: HTTP {v0})',
	'Name not known: Blockscout: no answer in time':
		'Nombre: no se sabe (Blockscout no respondió a tiempo)',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'Quien lo desplegó ({v0}) · Nombre: no se sabe (Blockscout no le da nombre)',
	"Transactions: {} or more (Blockscout's first page)":
		'Transacciones: {v0} o más (solo se leyó la primera página de Blockscout)',
	'answered ({})': 'respondido ({v0})',
	'Token holdings: no ERC-20 tokens':
		'Tokens que tiene: el explorador no muestra ningún token ERC-20',
	'First transaction: {} in block {} ({})': 'Primera transacción: {v0} en el bloque {v1} ({v2})'
} satisfies ValueTemplates;

/**
 * Le risposte fisse e i formati di frase del core, in italiano: chiavi nell’inglese del core
 * (`{}` i suoi valori), ognuna con il modello che la pagina mostra (`{v0}`, `{v1}`… i valori in ordine).
 * Un valore sta dopo un nome italiano o dopo «di», «da», «su», un verbo, i due punti.
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_IT = {
	'yes: signed and sent to the network': 'sì: firmata e inviata alla rete',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'non indicato: un semplice oggetto transazione non dice se è stata inviata o solo firmata',
	succeeds: 'va a buon fine',
	'reverts: Error("{}")': 'fallisce: Error("{v0}")',
	none: 'nessuno',
	'{} bytes': '{v0} byte',
	'{}': '{v0}',
	'not set': 'non impostato',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'no: il codice non contiene DELEGATECALL, quindi esegue solo il proprio codice',
	'EIP-1967 proxy: runs the code of {}': 'Proxy EIP-1967: esegue il codice di {v0}',
	'Safe proxy: runs the code of {}': 'Proxy Safe: esegue il codice di {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'ogni argomento della chiamata è mostrato o indicato come nascosto dal descrittore',
	'every argument of the message is shown or marked hidden by the descriptor':
		'ogni argomento del messaggio è mostrato o indicato come nascosto dal descrittore',
	'has code': 'ha codice',
	'no code': 'nessun codice',
	'{}: has code': '{v0}: ha codice',
	'{}: no code': '{v0}: nessun codice',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:invariato per il tuo account: in questa simulazione non cambiano né il suo saldo nativo né alcun saldo di token letto (ogni token indicato da un evento della simulazione)|observer:invariato per l’account del mittente: in questa simulazione non cambiano né il suo saldo nativo né alcun saldo di token letto (ogni token indicato da un evento della simulazione)}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'invariato per il Safe: in questa simulazione non cambiano né il suo saldo nativo né alcun saldo di token letto (ogni token indicato da un evento della simulazione)',
	'none: read as a transaction because it has {}':
		'nessuno: letto come transazione perché contiene {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'nessuno: letto come autorizzazione EIP-7702 perché contiene {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Imposta a {v3} l’autorizzazione a favore di {v1} sui token del contratto {v2} posseduti dal mittente, di fatto illimitata ({v4} unità grezze o più): da allora può trasferirli in qualsiasi momento, finché l’autorizzazione non viene esaurita o revocata. La funzione è identificata come {v6} dal suo selettore di {v5} byte; un’altra funzione potrebbe avere lo stesso selettore, e ciò che fa lo decide il codice del suo contratto.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume è impostato per fidarsi della verifica del canale invece di compilare: la verifica ({v1}) e l’ABI di {v0} sono accettate sulla sua parola, non riprodotte qui.',
	'not on any list': 'in nessuna lista',
	'not checked: {} could not be loaded ({}: no list files here)':
		'non controllato: non è stato possibile caricare {v0} ({v1}: qui non ci sono file di lista)',
	'{} serves verified sources': '{v0} fornisce codice sorgente verificato',
	'no verified sources found': 'nessun codice sorgente verificato trovato',
	'as {} serves it, not reproduced ({} functions)':
		'come lo fornisce {v0}, non riprodotto ({v1} funzioni)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} byte, come restituiti dal servizio RPC di Elume (non dimostrato)',
	"none, as returned by Elume's RPC service (not proven)":
		'nessuno, come restituito dal servizio RPC di Elume (non dimostrato)',
	'Deployer: {} sent the creation transaction':
		'Creatore: {v0} ha inviato la transazione di creazione',
	'Age: created {} days ({} blocks) before block {}':
		'Età: creato {v0} giorni ({v1} blocchi) prima del blocco {v2}',
	'Code: a contract ({} bytes of code)': 'Codice: un contratto ({v0} byte di codice)',
	'Code: no code at this block: an account': 'Codice: nessun codice a questo blocco: un account',
	'Nonce: {} transactions sent': 'Nonce: {v0} transazioni inviate',
	'Native balance: {} wei': 'Saldo nativo: {v0} wei',
	'Name: {}': 'Nome: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: per questo indirizzo GoPlus non imposta nessuno dei suoi campi di segnalazione',
	'Name not known: Blockscout gives it no name': 'Nome non noto: Blockscout non gli dà un nome',
	'Name not known: Blockscout: HTTP {}': 'Nome non noto: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'Nome non noto: Blockscout: nessuna risposta in tempo',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'il creatore {v0}: nome non noto: Blockscout non gli dà un nome',
	"Transactions: {} or more (Blockscout's first page)":
		'Transazioni: {v0} o più (prima pagina di Blockscout)',
	'answered ({})': 'ha risposto ({v0})',
	'Token holdings: no ERC-20 tokens': 'Token posseduti: nessun token ERC-20',
	'First transaction: {} in block {} ({})': 'Prima transazione: {v0} nel blocco {v1} ({v2})'
} satisfies ValueTemplates;

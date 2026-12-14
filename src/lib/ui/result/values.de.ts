/**
 * Die festen Antworten und Satzformen des Kerns, auf Deutsch: Schlüssel ist das Englisch des
 * Kerns (`{}` seine Werte), Wert die Vorlage, die die Seite zeigt (`{v0}`, `{v1}`… die Werte der
 * Reihe nach). Vor einem Wert steht ein deutsches Nomen oder ein Doppelpunkt; nichts hängt an ihm.
 * Datei des Autors der deutschen Lokalisierung (docs/locales.md).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_DE = {
	'yes: signed and sent to the network': 'ja: signiert und an das Netzwerk gesendet',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'nicht angegeben: Ein bloßes Transaktionsobjekt sagt nicht, ob es gesendet oder nur signiert wird',
	succeeds: 'erfolgreich',
	'reverts: Error("{}")': 'schlägt fehl: Error("{v0}")',
	none: 'keine',
	'{} bytes': '{v0} Bytes',
	'{}': '{v0}',
	'not set': 'nicht festgelegt',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'nein: Der Code enthält kein DELEGATECALL und führt daher nur seinen eigenen Code aus',
	'EIP-1967 proxy: runs the code of {}': 'EIP-1967-Proxy: führt den Code von {v0} aus',
	'Safe proxy: runs the code of {}': 'Safe-Proxy: führt den Code von {v0} aus',
	'every argument of the call is shown or marked hidden by the descriptor':
		'jedes Argument des Aufrufs wird angezeigt oder von der Beschreibung als ausgeblendet markiert',
	'every argument of the message is shown or marked hidden by the descriptor':
		'jedes Argument der Nachricht wird angezeigt oder von der Beschreibung als ausgeblendet markiert',
	'has code': 'hat Code',
	'no code': 'kein Code',
	'{}: has code': '{v0}: hat Code',
	'{}: no code': '{v0}: kein Code',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:unverändert für Ihr Konto: In dieser Simulation ändert sich weder sein Guthaben in nativer Währung noch eines der gelesenen Token-Guthaben (jeder Token, den ein Event der Simulation nennt)|observer:unverändert für das Konto des Absenders: In dieser Simulation ändert sich weder sein Guthaben in nativer Währung noch eines der gelesenen Token-Guthaben (jeder Token, den ein Event der Simulation nennt)}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'unverändert für den Safe: In dieser Simulation ändert sich weder sein Guthaben in nativer Währung noch eines der gelesenen Token-Guthaben (jeder Token, den ein Event der Simulation nennt)',
	'none: read as a transaction because it has {}':
		'keine: als Transaktion gelesen, weil sie das Feld {v0} enthält',
	'none: read as an EIP-7702 authorization because it has {}':
		'keine: als EIP-7702-Autorisierung gelesen, weil sie das Feld {v0} enthält',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Setzt die Genehmigung, mit der die Adresse {v1} Token des Absenders (Token-Adresse {v2}) ausgeben darf, auf {v3}, faktisch unbegrenzt ({v4} kleinste Einheiten oder mehr): Diese Adresse kann die Token danach jederzeit übertragen, bis die Genehmigung aufgebraucht oder widerrufen ist. Die Funktion ist über ihren Selektor (Länge: {v5} Bytes) als {v6} erkannt; eine andere Funktion könnte denselben Selektor haben, und was sie tut, entscheidet der Code ihres Smart Contracts.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Elume ist so eingestellt, dass es der Verifizierung der Quelle vertraut, statt zu kompilieren: Verifizierung ({v1}) und ABI von {v0} werden allein auf deren Angabe hin übernommen und hier nicht reproduziert.',
	'not on any list': 'auf keiner Liste',
	'not checked: {} could not be loaded ({}: no list files here)':
		'nicht geprüft: {v0} konnte nicht geladen werden ({v1}: hier keine Listendateien)',
	'{} serves verified sources': '{v0} liefert verifizierten Quellcode',
	'no verified sources found': 'kein verifizierter Quellcode gefunden',
	'as {} serves it, not reproduced ({} functions)':
		'so wie von {v0} geliefert, nicht reproduziert (Funktionen: {v1})',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} Bytes, wie vom RPC-Dienst von Elume geliefert (nicht bewiesen)',
	"none, as returned by Elume's RPC service (not proven)":
		'kein Code, wie vom RPC-Dienst von Elume geliefert (nicht bewiesen)',
	'Deployer: {} sent the creation transaction':
		'Bereitgestellt von: Die Erstellungstransaktion kam von der Adresse {v0}',
	'Age: created {} days ({} blocks) before block {}':
		'Alter: erstellt vor Block {v2} (Tage: {v0}, Blöcke: {v1})',
	'Code: a contract ({} bytes of code)': 'Code: ein Smart Contract ({v0} Bytes Code)',
	'Code: no code at this block: an account': 'Code: in diesem Block kein Code: ein Konto',
	'Nonce: {} transactions sent': 'Nonce: {v0} (gesendete Transaktionen)',
	'Native balance: {} wei': 'Guthaben in nativer Währung: {v0} wei',
	'Name: {}': 'Name: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus setzt für diese Adresse keines seiner Markierungsfelder',
	'Name not known: Blockscout gives it no name': 'Name unbekannt: Blockscout nennt keinen Namen',
	'Name not known: Blockscout: HTTP {}': 'Name unbekannt: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time':
		'Name unbekannt: Blockscout: keine rechtzeitige Antwort',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'bereitstellende Adresse {v0}: Name unbekannt: Blockscout nennt keinen Namen',
	"Transactions: {} or more (Blockscout's first page)":
		'Transaktionen: {v0} oder mehr (erste Seite von Blockscout)',
	'answered ({})': 'beantwortet ({v0})',
	'Token holdings: no ERC-20 tokens': 'Token-Bestand: keine ERC-20-Token aufgeführt',
	'First transaction: {} in block {} ({})': 'Erste Transaktion: {v0} in Block {v1} ({v2})'
} satisfies ValueTemplates;

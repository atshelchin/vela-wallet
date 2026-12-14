/**
 * Die statischen Titel und Abschnittsüberschriften des Kerns auf Deutsch: was jeder Titel
 * bedeutet, in schlichten Worten und nicht stärker als im Englischen. Nur die Titel: Die
 * Einzelheiten bleiben die englischen Worte des Kerns, als „Original“ gekennzeichnet.
 *
 * Die Werte des Kerns werden unverändert eingesetzt ({0}, {1} …). Davor steht deshalb ein
 * deutsches Wort, das den Fall trägt („an die Adresse {0}“, „Aufruf {0}“), eine Präposition
 * allein oder ein Doppelpunkt; nie ein Artikel direkt vor dem Wert und nie etwas daran angehängt.
 * Überschriften sind Aussagen oder Nomen, keine Aufforderungen.
 */
import { deLabels } from './labels.de.ts';

export const de: Record<string, string> = {
	// Ein Name je Konto: Das Konto einer UserOperation heißt überall „Smart-Konto“.
	'Sender (smart account)': 'Smart-Konto',
	'Smart account (sender)': 'Smart-Konto',

	// Anfragen und Signaturen
	'A raw transaction': 'Eine Rohtransaktion',
	'Calldata only': 'Nur Aufrufdaten',
	'More than one way to read it': 'Mehr als eine Lesart möglich',
	'Not a request Elume reads': 'Keine Anfrage, die Elume liest',
	'Not a request': 'Keine Anfrage',
	'Not a signature request': 'Keine Signaturanfrage',
	'Not valid JSON': 'Kein gültiges JSON',
	'Malformed parameters': 'Fehlerhafte Parameter',
	'Parameters in non-standard order': 'Parameter in unüblicher Reihenfolge',
	'This batch of calls cannot be read': 'Dieses Bündel von Aufrufen lässt sich nicht lesen',
	'This link is not looked up': 'Dieser Link wird nicht abgefragt',
	'Who signs it': 'Wer signiert',
	'What is signed': 'Was signiert wird',
	'What is signed cannot be computed unambiguously':
		'Was signiert wird, lässt sich nicht eindeutig berechnen',
	'What accepts this signature': 'Wer diese Signatur annimmt',
	'Where this signature is used': 'Wo diese Signatur verwendet wird',
	'What this signature permits': 'Was diese Signatur erlaubt',
	'What it lets someone do': 'Was damit jemandem möglich wird',
	'Blind signature': 'Blindsignatur',
	'Data may be a hash': 'Die Daten könnten ein Hash sein',
	'More than one signature fits these bytes':
		'Mehr als eine Funktionssignatur passt zu diesen Bytes',
	'No candidate signature fits the calldata':
		'Keine mögliche Funktionssignatur passt zu den Aufrufdaten',
	'An address fails its checksum': 'Eine Adresse besteht die Prüfsumme nicht',
	'A key appears twice in the typed data':
		'Ein Feldname kommt in der strukturierten Nachricht doppelt vor',
	'The typed data could not be read': 'Die strukturierte Nachricht konnte nicht gelesen werden',
	'The typed data is for another chain': 'Die strukturierte Nachricht gilt für eine andere Chain',
	'Domain has no chain ID': 'Die Domain hat keine Chain-ID',
	'Not bound to a chain': 'An keine Chain gebunden',
	'No domain separator': 'Kein Domain-Separator',
	'No domain separator answered': 'Keine Antwort zum Domain-Separator',
	"The contract's domain differs": 'Die Domain des Smart Contracts weicht ab',
	'Fields that are not signed': 'Felder, die nicht signiert werden',
	'The recipient is not signed': 'Der Empfänger wird nicht mitsigniert',
	'The message holds hidden or direction-changing characters':
		'Die Nachricht enthält versteckte oder richtungsändernde Zeichen',
	'The message mentions what a transaction would':
		'Die Nachricht erwähnt, was eine Transaktion bewirken würde',
	'What the inner message is': 'Was die innere Nachricht ist',
	'Treated as a user operation, not plain typed data':
		'Als UserOperation behandelt, nicht als einfache strukturierte Nachricht',
	'Not a format Elume recognizes': 'Kein Format, das Elume erkennt',
	"The signature is another account's": 'Die Signatur gehört zu einem anderen Konto',
	"The signature may be checked as a contract's":
		'Die Signatur wird möglicherweise als Signatur eines Smart Contracts geprüft',
	'The holder is not the signer': 'Der Besitzer ist nicht der Unterzeichner',
	'The maker is not the signer': 'Der Ersteller der Order ist nicht der Unterzeichner',
	'The offerer is not the signer': 'Der Ersteller der Order ist nicht der Unterzeichner',
	'The owner is not the signer': 'Der Inhaber ist nicht der Unterzeichner',
	'The payer is not the signer': 'Der Zahler ist nicht der Unterzeichner',
	'The signer is not an owner': 'Der Unterzeichner ist kein Inhaber',
	'The signer is not an owner of this Safe': 'Der Unterzeichner ist kein Inhaber dieses Safe',

	// Anmeldung
	'Looks like Sign-In with Ethereum (EIP-4361)': 'Sieht aus wie Sign-In with Ethereum (EIP-4361)',
	'Sign-in resources on other hosts': 'Anmelderessourcen auf anderen Hosts',
	'The sign-in URI is on another host than its domain':
		'Die Anmelde-URI liegt auf einem anderen Host als ihre Domain',
	"The sign-in domain is the message's claim": 'Die Anmelde-Domain ist eine Angabe der Nachricht',
	'The sign-in expires far in the future': 'Die Anmeldung läuft erst in ferner Zukunft ab',
	'The sign-in has no expiration time': 'Die Anmeldung hat keine Ablaufzeit',
	'Sign-in URI': 'Anmeldung: URI',
	'Sign-in version': 'Anmeldung: Version',
	'Sign-in chain ID': 'Anmeldung: Chain-ID',
	'Sign-in nonce': 'Anmeldung: Nonce',
	'Sign-in issued at': 'Anmeldung: Ausstellungszeit',
	'Sign-in expiration time': 'Anmeldung: Ablaufzeit',
	'Sign-in not before': 'Anmeldung: Gültig ab',
	'Sign-in request ID': 'Anmeldung: Anfrage-ID',

	// Genehmigungen
	'Grants a Permit2 allowance': 'Erteilt eine Permit2-Genehmigung',
	'Grants a delegate': 'Ernennt einen Delegierten',
	'Grants a role': 'Vergibt eine Rolle',
	'Grants a token allowance': 'Erteilt eine Token-Genehmigung',
	'Grants a token allowance by permit': 'Erteilt eine Token-Genehmigung per Permit-Signatur',
	'Grants an allowance': 'Erteilt eine Genehmigung',
	'Grants an unlimited Permit2 allowance': 'Erteilt eine Permit2-Genehmigung in unbegrenzter Höhe',
	'Grants an unlimited token allowance': 'Erteilt eine Token-Genehmigung in unbegrenzter Höhe',
	'Grants an unlimited token allowance by permit':
		'Erteilt per Permit-Signatur eine Token-Genehmigung in unbegrenzter Höhe',
	'Unlimited Permit2 allowance': 'Permit2-Genehmigung in unbegrenzter Höhe',
	'Unlimited allowance': 'Genehmigung in unbegrenzter Höhe',
	'Unlimited input amount': 'Unbegrenzter Eingabebetrag',
	'Unlimited transfer amount': 'Unbegrenzter Übertragungsbetrag',
	'Token allowance': 'Token-Genehmigung',
	'Token allowance (unlimited)': 'Token-Genehmigung in unbegrenzter Höhe',
	'Token allowance revoked': 'Token-Genehmigung ist widerrufen',
	'Permit2 allowance': 'Permit2-Genehmigung',
	'Approval for a whole collection': 'Genehmigung für eine ganze Sammlung',
	'An allowance has already expired': 'Eine Genehmigung ist bereits abgelaufen',
	'Already expired': 'Bereits abgelaufen',
	'The allowance never expires': 'Die Genehmigung läuft nie ab',
	'No deadline': 'Keine Frist',
	'No practical deadline': 'Praktisch keine Frist',
	'No approval answered': 'Keine Antwort zur Genehmigung',
	'Whether Permit2 may move these tokens': 'Ob Permit2 diese Token übertragen darf',
	'Permit2 cannot move this token yet': 'Permit2 kann diesen Token noch nicht übertragen',
	'Who the spender is': 'Wer die berechtigte Adresse ist',
	'The spender': 'Die berechtigte Adresse',
	'The spender has no code': 'Die berechtigte Adresse hat keinen Code',
	'the spender': 'die berechtigte Adresse',
	'the 1inch router': 'der 1inch-Router',
	"the verifying contract (not Permit2's canonical address)":
		'der prüfende Smart Contract (nicht die kanonische Adresse von Permit2)',
	"The verifying contract (not Permit2's canonical address)":
		'Der prüfende Smart Contract (nicht die kanonische Adresse von Permit2)',
	Permit2: 'Permit2',
	'Lets another address move all your tokens of a collection':
		'Erlaubt einer anderen Adresse, alle Ihre Token einer Sammlung zu übertragen',
	"Lets another address move all the sender's tokens of a collection":
		'Erlaubt einer anderen Adresse, alle Token des Absenders aus einer Sammlung zu übertragen',
	"Lets another address move all the Safe's tokens of a collection":
		'Erlaubt einer anderen Adresse, alle Token des Safe aus einer Sammlung zu übertragen',
	'Lets another address move one of your tokens':
		'Erlaubt einer anderen Adresse, einen Ihrer Token zu übertragen',
	"Lets another address move one of the sender's tokens":
		'Erlaubt einer anderen Adresse, einen Token des Absenders zu übertragen',
	"Lets another address move one of the Safe's tokens":
		'Erlaubt einer anderen Adresse, einen Token des Safe zu übertragen',
	'Revocation assumed': 'Widerruf als erfolgt angenommen',

	// Übertragungen, Signierte Übertragungen, Autorisierungen
	'One-time transfer': 'Einmalige Übertragung',
	'Signed transfer': 'Signierte Übertragung',
	'Signed transfer to its payee': 'Signierte Übertragung an den Zahlungsempfänger',
	'Cancelled authorization': 'Annullierte Autorisierung',
	'Sends tokens': 'Sendet Token',
	'What the signed authorization does': 'Was die signierte Autorisierung bewirkt',
	'An authorization is signed with a high s':
		'Eine Autorisierung ist mit hohem s signiert (high-s)',
	'An authorization is skipped': 'Eine Autorisierung wird übersprungen',
	'An authorization valid on every chain': 'Eine Autorisierung, die auf jeder Chain gilt',
	'An authorization would be skipped': 'Eine Autorisierung würde übersprungen',
	'No authorization state answered': 'Keine Antwort zum Stand der Autorisierung',
	'The authorization is already used': 'Die Autorisierung ist bereits verbraucht',
	'The authorization is for a later nonce': 'Die Autorisierung gilt für eine spätere Nonce',
	"The authorization's nonce is already used": 'Die Nonce der Autorisierung ist bereits verbraucht',
	'Whether an authorization applies is not determined':
		'Ob eine Autorisierung greift, wurde nicht ermittelt',
	"Whether the authorization's nonce is current is not determined":
		'Ob die Nonce der Autorisierung aktuell ist, wurde nicht ermittelt',
	'Delegate authorization': 'Autorisierung zur Delegierung',
	'the contract that checks this authorization':
		'der Smart Contract, der diese Autorisierung prüft',
	'Whether the token honours this': 'Ob der Token dies umsetzt',

	// Nonces und Zähler
	'A later nonce': 'Eine spätere Nonce',
	'No nonce answered': 'Keine Antwort zur Nonce',
	'No counter answered': 'Keine Antwort zum Zähler',
	'The nonce is already used': 'Die Nonce ist bereits verbraucht',
	'Whether the counter is current': 'Ob der Zähler aktuell ist',
	'Whether the nonce is current': 'Ob die Nonce aktuell ist',
	'Whether the nonce is unused': 'Ob die Nonce unverbraucht ist',
	'Whether the nonces are current': 'Ob die Nonces aktuell sind',
	counter: 'Zähler',
	nonce: 'Nonce',
	'Fees, nonce and block': 'Gebühren, Nonce und Block',

	// Domain und prüfender Smart Contract
	'Verifying contract': 'Prüfender Smart Contract',
	'The verifying contract': 'Der prüfende Smart Contract',
	'No verifying contract': 'Kein prüfender Smart Contract',
	'The verifying contract is not signed': 'Der prüfende Smart Contract wird nicht mitsigniert',
	'No contract at the verifying address':
		'An der Adresse von verifyingContract liegt kein Smart Contract',
	verifyingContract: 'verifyingContract',
	'not named': 'nicht genannt',
	'the domain names none': 'die Domain nennt keinen',
	"the request's domain type, read here": 'der Domain-Typ der Anfrage, hier gelesen',
	'named by the domain, but not part of what is signed':
		'von der Domain genannt, aber nicht Teil dessen, was signiert wird',
	"the domain's verifying contract, signed: {}":
		'prüfender Smart Contract der Domain, mitsigniert: {0}',
	'The domain names no verifying contract, so the signature is not bound to {}.':
		'Die Domain nennt keinen prüfenden Smart Contract; die Signatur ist daher an Folgendes nicht gebunden: {0}.',
	'The domain names {}, but its type does not include verifyingContract: the signature is not bound to {}.':
		'Die Domain nennt {0}, ihr Typ enthält aber kein Feld verifyingContract; die Signatur ist daher an Folgendes nicht gebunden: {1}.',
	'0x000000000022d473030f116ddee9f6b43ac78ba3': '0x000000000022d473030f116ddee9f6b43ac78ba3',

	// Orders
	'1inch limit order': '1inch-Limit-Order',
	'CoW Protocol order': 'Order bei CoW Protocol',
	'Seaport order': 'Seaport-Order',
	'UniswapX order': 'UniswapX-Order',
	makerAsset: 'makerAsset',
	'What comes back to the offerer': 'Was der Ersteller der Order zurückerhält',
	'Nothing comes back to the offerer': 'Der Ersteller der Order erhält nichts zurück',
	'The data reads as a grant, but the address has no code':
		'Die Daten lesen sich wie eine Freigabe, doch an der Adresse liegt kein Code',
	"Another account's assets move": 'Vermögenswerte eines anderen Kontos bewegen sich',
	'A module can act for the Safe alone': 'Ein Modul kann allein für den Safe handeln',
	'The sign-in account is not the signer': 'Das Anmeldekonto ist nicht der Unterzeichner',
	'Cancelling it before it is used': 'Vor der Verwendung widerrufen',
	'Nothing guaranteed in return': 'Keine verbindliche Gegenleistung',
	'Nothing in return': 'Keine Gegenleistung',
	'The offerer does not own an offered item':
		'Der Ersteller der Order besitzt eine angebotene Position nicht',
	'The order cannot be filled yet': 'Die Order kann noch nicht ausgeführt werden',
	'The order is cancelled': 'Die Order ist storniert',
	'The order never expires': 'Die Order läuft nie ab',
	"The order spends another address's tokens": 'Die Order gibt Token einer anderen Adresse aus',
	"The order's zone has no code": 'Die Zone der Order hat keinen Code',
	'Orders from another address': 'Orders von einer anderen Adresse',
	'The reactor cannot fill this order as signed':
		'Der Reactor kann diese Order so, wie sie signiert ist, nicht ausführen',
	"UniswapX's order format, but not a reactor Elume lists":
		'Order-Format von UniswapX, aber kein Reactor aus der Liste von Elume',
	'How much the order sells, with its fee': 'Wie viel die Order verkauft, samt Gebühr',
	'What comes back for each item given': 'Was für jede gegebene Position zurückkommt',
	'What the items are worth': 'Was die Positionen wert sind',
	'What the order pays, address by address': 'Was die Order zahlt, Adresse für Adresse',
	"What the order's extension or interactions do":
		'Was die Erweiterung oder die Interaktionen der Order bewirken',
	'Whether the items can move': 'Ob die Positionen übertragen werden können',
	'Whether the tokens can move': 'Ob die Token übertragen werden können',
	'Which token ids a criteria item covers': 'Welche Token-IDs eine Kriterienposition abdeckt',
	'Accepts less than this run returned': 'Akzeptiert weniger, als die Simulation ergab',
	'A price falls to zero': 'Ein Preis fällt auf null',
	'Part of the proceeds goes to another address':
		'Ein Teil des Erlöses geht an eine andere Adresse',
	'Nothing comes back to the signer': 'Der Unterzeichner erhält nichts zurück',
	'Payments to others': 'Zahlungen an andere',
	'App data': 'App-Daten',
	'What the app data says': 'Was die App-Daten besagen',
	'The supplied app data is not the signed one':
		'Die gelieferten App-Daten sind nicht die signierten',
	"CoW's API answered another document": 'Die API von CoW lieferte ein anderes Dokument',
	'Whether the order has hooks': 'Ob die Order Hooks hat',
	'Whether the order has hooks: its app data is still being fetched':
		'Ob die Order Hooks hat: Die App-Daten werden noch abgerufen',
	'Hooks the document does not state clearly': 'Hooks, die das Dokument nicht eindeutig angibt',
	"A hook's call that is not read": 'Ein Aufruf eines Hooks, der nicht gelesen wird',
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer":
		'Ein Hook genehmigt oder sendet Token des Unterzeichners an eine andere Adresse als den Vault Relayer von CoW',
	"{} ({} hook to {}), in the token's units":
		'{0} (Hook: {1}, Aufruf an {2}), in Einheiten des Tokens',
	'What the witness means': 'Was der Witness bedeutet',
	'The router plan is malformed': 'Der Plan des Routers ist fehlerhaft',
	'Universal Router commands': 'Befehle des Universal Router',
	'A router command calls the position manager': 'Ein Router-Befehl ruft den Positionsmanager auf',
	'A router command is not interpreted': 'Ein Router-Befehl wird nicht ausgewertet',
	"A router command's input does not decode":
		'Die Eingabe eines Router-Befehls lässt sich nicht dekodieren',
	"A router command's input is not encoded canonically":
		'Die Eingabe eines Router-Befehls ist nicht kanonisch kodiert',
	'V4 swap actions are listed by name only': 'V4-Tauschaktionen werden nur mit Namen aufgeführt',
	path: 'Pfad',
	token: 'Token',

	// Safe
	'The Safe': 'Der Safe',
	'Who owns the Safe': 'Wem der Safe gehört',
	'One owner can act alone': 'Ein Inhaber kann allein handeln',
	'Safe message': 'Safe-Nachricht',
	'Safe transaction approval': 'Bestätigung einer Safe-Transaktion',
	'Safe transaction target': 'Ziel der Safe-Transaktion',
	'Safe execution context': 'Ausführungskontext des Safe',
	'Approvals assumed': 'Bestätigungen als erteilt angenommen',
	'Approvals given as approved hashes': 'Bestätigungen per approveHash',
	'Changes the Safe itself': 'Ändert den Safe selbst',
	'Not a Safe, as far as it answers': 'Laut seinen Antworten kein Safe',
	'The account does not answer as a Safe': 'Das Konto antwortet nicht wie ein Safe',
	'The Safe executes it, but its call fails':
		'Der Safe führt die Transaktion aus, aber ihr Aufruf schlägt fehl',
	'The Safe marks a message as signed': 'Der Safe markiert eine Nachricht als signiert',
	'The Safe pays a gas refund': 'Der Safe zahlt eine Gaserstattung',
	'The Safe would not execute it as signed':
		'Der Safe würde die Transaktion so, wie sie signiert ist, nicht ausführen',
	"The Safe's execution fails when run here":
		'Die Ausführung des Safe schlägt in der Simulation hier fehl',
	"The Safe's implementation changes": 'Die Implementierung des Safe ändert sich',
	"What the Safe's call does": 'Was der Aufruf des Safe bewirkt',
	'The gas refund is not simulated': 'Die Gaserstattung wird nicht simuliert',
	'The gas refund, at a gas price of 0': 'Die Gaserstattung bei einem Gaspreis von 0',
	'Assets leave the Safe and nothing comes back':
		'Vermögenswerte verlassen den Safe, und nichts kommt zurück',
	"Assets leave the sender's account and nothing comes back":
		'Vermögenswerte verlassen das Konto des Absenders, und nichts kommt zurück',
	'Assets leave your account and nothing comes back':
		'Vermögenswerte verlassen Ihr Konto, und nichts kommt zurück',
	'Whether assets move: only once the Safe executes it':
		'Ob Vermögenswerte übertragen werden, zeigt sich erst, wenn der Safe die Transaktion ausführt',

	// Konten, Delegierung, Smart-Konten
	'Another address can make the account send its assets':
		'Eine andere Adresse kann das Konto dazu bringen, seine Vermögenswerte zu senden',
	'Anyone can make the account send its assets':
		'Jeder kann das Konto dazu bringen, seine Vermögenswerte zu senden',
	'Tokens the account holds leave it when another address calls it':
		'Token des Kontos verlassen es, wenn eine andere Adresse es aufruft',
	'ETH sent to the account afterwards': 'Danach an das Konto gesendetes ETH',
	'ETH sent to the account afterwards leaves it':
		'Später an das Konto gesendete ETH fließt wieder ab',
	'Ownership of the account changes': 'Die Inhaberschaft des Kontos ändert sich',
	'Transfers ownership': 'Überträgt die Inhaberschaft',
	"Changes a proxy's admin": 'Ändert den Admin eines Proxys',
	'Upgrades a contract': 'Führt ein Upgrade eines Smart Contracts aus',
	'Installs a module that can act for the account':
		'Installiert ein Modul, das für das Konto handeln kann',
	'Delegates the account (EIP-7702)': 'Delegiert das Konto (EIP-7702)',
	'Delegate (EIP-7702)': 'Ziel der Delegierung (EIP-7702)',
	'Delegation assumed': 'Delegierung als gegeben angenommen',
	'Checked through the delegate': 'Über den delegierten Code geprüft',
	"The account's implementation changes": 'Die Implementierung des Kontos ändert sich',
	"The account's own call is interpreted by its code":
		'Der eigene Aufruf des Kontos wird von dessen Code ausgewertet',
	"Where the account is deployed is the factory's choice":
		'Wo das Konto bereitgestellt wird, entscheidet die Factory',
	'Account deployment approximated': 'Bereitstellung des Kontos näherungsweise simuliert',
	'User operation call data': 'Aufrufdaten der UserOperation',
	'User operation execution context': 'Ausführungskontext der UserOperation',
	"What the operation's call does": 'Was der Aufruf der Operation bewirkt',
	"The operation's call fails": 'Der Aufruf der Operation schlägt fehl',
	'A failing operation is still included':
		'Eine fehlschlagende Operation wird trotzdem aufgenommen',
	'Refused by the EntryPoint, then run without it':
		'Vom EntryPoint abgelehnt, danach ohne ihn ausgeführt',
	'Run through the EntryPoint': 'Über den EntryPoint ausgeführt',
	'EntryPoint not stated': 'EntryPoint nicht angegeben',
	'Unrecognized EntryPoint': 'Nicht erkannter EntryPoint',
	'Validation not run': 'Validierung nicht ausgeführt',
	'What the validation contract checks': 'Was der zusätzliche Validierungs-Smart-Contract prüft',
	executeUserOp: 'executeUserOp',
	"an EIP-7702 sender's hash covers its delegate, which is not read here":
		'der Hash eines Absenders mit EIP-7702 umfasst dessen Delegierung, die hier nicht gelesen wird',
	'its hash needs the chain, and none is known':
		'ihr Hash braucht die Chain, und keine ist bekannt',
	'its packed fields are malformed': 'ihre gepackten Felder sind fehlerhaft',
	'the EntryPoint is not a known v0.7 or later deployment':
		'der EntryPoint ist keine bekannte Bereitstellung ab v0.7',
	'the request lacks fields the account would receive':
		'der Anfrage fehlen Felder, die das Konto erhalten würde',

	// Aufrufe, Bündel, DELEGATECALL
	'A DELEGATECALL that reads as a token call':
		'Ein DELEGATECALL, der wie ein Token-Aufruf aussieht',
	'A call in the batch is a DELEGATECALL': 'Ein Aufruf im Bündel ist ein DELEGATECALL',
	"A forwarded call runs another contract's code as this one":
		'Ein weitergeleiteter Aufruf führt den Code eines anderen Smart Contracts im Kontext dieses Smart Contracts aus',
	DELEGATECALL: 'DELEGATECALL',
	'DELEGATECALL, emulated': 'DELEGATECALL, nachgebildet',
	'What the delegatecall does beyond one run':
		'Was der DELEGATECALL über eine einzelne Simulation hinaus bewirkt',
	'What the call forwards, by its signature':
		'Was der Aufruf weiterleitet, laut seiner Funktionssignatur',
	'The forwarded calls do not fit their schema':
		'Die weitergeleiteten Aufrufe passen nicht zu ihrem Schema',
	'Atomicity not stated': 'Atomarität nicht angegeben',
	'Batch execution context': 'Ausführungskontext des Bündels',
	'Batch execution order': 'Ausführungsreihenfolge des Bündels',
	'How the batch is executed': 'Wie das Bündel ausgeführt wird',
	'Calls after a failure': 'Aufrufe nach einem Fehlschlag',
	'What these calls do': 'Was diese Aufrufe bewirken',
	'What this call does': 'Was dieser Aufruf bewirkt',
	'Called contract': 'Aufgerufener Smart Contract',
	'Called function: no database name fits':
		'Aufgerufene Funktion: Kein Name aus der Datenbank passt',
	"Called function, per the channel's ABI": 'Aufgerufene Funktion laut ABI der Quelle',
	"Arguments, per the channel's ABI": 'Argumente laut ABI der Quelle',
	'Arguments the descriptor hides on purpose':
		'Argumente, die die Beschreibung absichtlich verbirgt',
	'Arguments this rendering does not show': 'Argumente, die diese Darstellung nicht zeigt',
	'Bytes after the arguments that no rendering shows':
		'Bytes nach den Argumenten, die keine Darstellung zeigt',
	'A string argument may not read as what it holds':
		'Ein Text-Argument wird möglicherweise anders angezeigt, als es gespeichert ist',
	'Function not in the ABI': 'Funktion nicht in der ABI',
	'The calldata does not fit the function': 'Die Aufrufdaten passen nicht zur Funktion',
	'The calldata is not encoded canonically': 'Die Aufrufdaten sind nicht kanonisch kodiert',
	'call without a function selector': 'Aufruf ohne Funktionsselektor',
	'contract call': 'Aufruf eines Smart Contracts',
	'contract deployment': 'Bereitstellung eines Smart Contracts',
	'plain transfer, by shape': 'einfache Übertragung, der Form nach',
	value: 'Betrag',
	Transaction: 'Transaktion',
	Contract: 'Smart Contract',

	// Transaktionstypen
	'Transaction type: access list (EIP-2930)': 'Transaktionstyp: Zugriffsliste (EIP-2930)',
	'Transaction type: blob (EIP-4844)': 'Transaktionstyp: Blob (EIP-4844)',
	'Transaction type: dynamic fee (EIP-1559)': 'Transaktionstyp: dynamische Gebühr (EIP-1559)',
	'Transaction type: legacy': 'Transaktionstyp: Legacy',
	'Transaction type: not stated': 'Transaktionstyp: nicht angegeben',
	'Transaction type: set code (EIP-7702)': 'Transaktionstyp: Code setzen (EIP-7702)',

	// ERC-7730, Vorlagen, Token-Listen
	'ERC-7730 rendering': 'Darstellung nach ERC-7730',
	'Descriptor not attested': 'Beschreibung nicht attestiert',
	'No auditor you trust attested this descriptor':
		'Kein Prüfer, dem Sie vertrauen, hat diese Beschreibung attestiert',
	'The attestation could not be checked': 'Die Attestierung konnte nicht geprüft werden',
	'The ERC-7730 registry could not be read': 'Das ERC-7730-Register konnte nicht gelesen werden',
	'The descriptor reads the call with other types than the ABI':
		'Die Beschreibung liest den Aufruf mit anderen Typen als die ABI',
	'The rendering is incomplete': 'Die Darstellung ist unvollständig',
	'The rendering rests on bytes that do not decode strictly':
		'Die Darstellung beruht auf Bytes, die sich nicht streng dekodieren lassen',
	'The rendering shows a value the bytes do not hold':
		'Die Darstellung zeigt einen Wert, den die Bytes nicht enthalten',
	'The request contradicts its descriptor': 'Die Anfrage widerspricht ihrer Beschreibung',
	'What the descriptor says this does': 'Was laut Beschreibung geschieht',
	'What the template says this does': 'Was laut Vorlage geschieht',
	'What the token list and the ERC-20 template say this does':
		'Was laut Token-Liste und ERC-20-Vorlage geschieht',
	"Rendered with Elume's ERC-20 template": 'Mit der ERC-20-Vorlage von Elume dargestellt',
	"A token list differs from Elume's list": 'Eine Token-Liste weicht von der Liste von Elume ab',
	"A token's answer differs from Elume's list":
		'Die Antwort eines Tokens weicht von der Liste von Elume ab',
	'Which token this is': 'Um welchen Token es sich handelt',
	'Which tokens these are': 'Um welche Token es sich handelt',
	'The token': 'Der Token',
	'Names shown for addresses': 'Angezeigte Namen für Adressen',

	// Quellcode, Proxys, Adressen
	'No verified sources': 'Kein verifizierter Quellcode',
	'Not compiled locally': 'Nicht lokal kompiliert',
	'Not verified locally': 'Nicht lokal verifiziert',
	'Partial match': 'Teilweise Übereinstimmung',
	'Source check': 'Prüfung des Quellcodes',
	'Sources could not be looked up': 'Der Quellcode konnte nicht abgefragt werden',
	'The sources do not reproduce the code': 'Der Quellcode ergibt nicht den Code on-chain',
	'Not a contract': 'Kein Smart Contract',
	'Not a recognized proxy': 'Kein erkannter Proxy',
	'Proxy not checked': 'Proxy nicht geprüft',
	'Proxy readings disagree': 'Die Angaben zum Proxy widersprechen sich',
	'Upgradeable proxy': 'Upgradefähiger Proxy',
	'The implementation has no code': 'Die Implementierung hat keinen Code',
	'The new contract is not examined': 'Der neue Smart Contract wird nicht untersucht',
	'Code on chain not read': 'Code on-chain nicht gelesen',
	'No code at a listed address': 'Kein Code an einer aufgeführten Adresse',
	'The code at a listed address is not the one on file':
		'Der Code an einer aufgeführten Adresse ist nicht der hinterlegte',
	'Address lists': 'Adresslisten',
	'Address profile': 'Adressprofil',
	'On a block list': 'Auf einer Sperrliste',
	'Not every creation is listed': 'Nicht jede Erstellung ist aufgeführt',
	age: 'Alter',
	profile: 'Profil',

	// Simulation
	Simulation: 'Simulation',
	'Chain reads': 'Abfragen der Chain',
	'The chain could not be read': 'Die Chain konnte nicht gelesen werden',
	'The request fails in simulation': 'Die Anfrage schlägt in der Simulation fehl',
	'The simulation is incomplete': 'Die Simulation ist unvollständig',
	'The simulation is inconclusive': 'Die Simulation ist nicht eindeutig',
	'What a simulation cannot promise': 'Was eine Simulation nicht versprechen kann',
	'What the request moves when it runs': 'Was die Anfrage bei der Ausführung überträgt',
	'Whether assets move: the simulation did not run':
		'Ob Vermögenswerte übertragen werden: Die Simulation lief nicht',
	'Whether assets move: the simulation has not finished':
		'Ob Vermögenswerte übertragen werden: Die Simulation ist noch nicht abgeschlossen',
	'Read at the latest block, not the position asked for':
		'Im neuesten Block gelesen, nicht an der angefragten Position',
	'Earlier transactions assumed executed': 'Frühere Transaktionen als ausgeführt angenommen',
	"Events are the tokens' own account": 'Die Events sind eigene Angaben der Token',
	"A token's balance could not be read": 'Der Kontostand eines Tokens konnte nicht gelesen werden',
	"A token's events and its balances disagree":
		'Die Events eines Tokens und seine Kontostände widersprechen sich',
	'Not every balance was read': 'Nicht jeder Kontostand wurde gelesen',
	'Read from the chain': 'Von der Chain gelesen',
	'Other events': 'Weitere Events',
	Capabilities: 'Wallet-Funktionen',

	// Dynamische Titel und Abschnitte
	'Call {}': 'Aufruf {0}',
	'One-time transfer {}': 'Einmalige Übertragung {0}',
	'Permit2 allowance {}': 'Permit2-Genehmigung {0}',
	'Arguments, if the function is {}': 'Argumente, falls die Funktion {0} ist',
	"Arguments, per {}'s ABI": 'Argumente laut ABI von {0}',
	"Called function, per {}'s ABI": 'Aufgerufene Funktion laut ABI von {0}',
	'Called function, probably {}': 'Aufgerufene Funktion, vermutlich {0}',
	'Called function: one of {} candidates': 'Aufgerufene Funktion: einer von {0} Kandidaten',
	'DELEGATECALL to {}': 'DELEGATECALL an {0}',
	'EntryPoint {}': 'EntryPoint {0}',
	'Implementation: {}': 'Implementierung: {0}',
	"{}'s format, but not {}'s contract": 'Format von {0}, aber nicht der Smart Contract von {1}',

	// Bezeichnungen der Zeilen und die übrigen dynamischen Titel (allgemeine Muster zuletzt).
	...deLabels
};

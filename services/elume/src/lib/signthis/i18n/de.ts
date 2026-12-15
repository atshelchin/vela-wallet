/** Texte des SignThis-Bereichs, Deutsch (Aufbau: siehe en.ts). */
import type { SignThisStrings } from './en.ts';

export const signthisDe = {
	title: 'Eine Signaturanfrage von SignThis',
	lede: 'Elume hat diese Anfrage so gelesen, wie die Signaturseite von SignThis sie liest, mit dem Code dieser Seite selbst, in diesem Browser.',
	method: {
		get: 'Signiert mit einem vorhandenen Passkey',
		create: 'Erstellt einen neuen Passkey'
	},
	challenge: {
		label: 'Die Challenge, die Elume aus der Anfrage berechnet hat',
		compare:
			'Vergleichen Sie ihn mit dem Fingerabdruck, den die Signaturseite zeigt. Beide müssen gleich sein.',
		equal:
			'Sie stimmt mit der Challenge überein, die der Anfragende selbst berechnet hat (expect).',
		differs:
			'Sie ist nicht die Challenge, die der Anfragende selbst berechnet hat (expect); diese lautet',
		differsMeans:
			'Die Signaturseite beantwortet diese Anfrage mit „mismatch“ und signiert nichts. Das Folgende ist, was das Rezept angibt.',
		how: 'hier aus der Anfrage mit dem Code von SignThis berechnet',
		copy: 'Challenge kopieren',
		fingerprint: 'Fingerabdruck',
		fingerprintSha256: 'Der Fingerabdruck ist der Anfang des SHA-256 dieser Challenge.'
	},
	stopped: {
		malformed: 'Die Signaturseite kann diese Anfrage nicht lesen: Sie antwortet „malformed“.',
		unsupported: 'Die Signaturseite unterstützt diese Anfrage nicht: Sie antwortet „unsupported“.',
		refused: 'Die Signaturseite lehnt es ab, diese Anfrage zu signieren: Sie antwortet „refused“.',
		reason: 'Grund laut dem Code von SignThis',
		rule: 'Das ist eine Regel von SignThis, angewendet von dessen eigenem Code. Es wird nichts signiert, daher hat Elume keine Challenge zu vergleichen und nichts zu erklären.',
		why: {
			hash_of_signed_message:
				'Ein Hash über Daten, die mit 0x19 beginnen, muss als EIP-712- oder EIP-191-Schritt geschrieben werden, damit er als das angezeigt wird, was er ist.',
			bad_operation: 'Die operation einer Ausführung ist weder 0 (call) noch 1 (delegatecall).',
			delegatecall_target:
				'Ein delegatecall an eine Adresse außerhalb der Liste von SignThis (MultiSend, MultiSendCallOnly): Er würde das Konto dem Code an dieser Adresse überlassen.',
			delegatecall_data:
				'Ein delegatecall, dessen Daten kein wohlgeformtes multiSend sind: Die Seite muss jeden Eintrag lesen können.',
			delegatecall_in_batch: 'Ein Eintrag eines Stapels, der selbst ein delegatecall ist.',
			no_expiry: 'Ein SafeOp mit validUntil 0: Seine Signatur wäre für immer gültig.',
			too_large: 'Die Anfrage ist größer als 1 MiB, das Höchste, was die Signaturseite liest.'
		} as Record<string, string>
	},
	rp: {
		label: 'Vom Anfragenden erwartete rpId',
		note: 'Nur die Signaturseite kann sie prüfen; Elume prüft sie nicht.'
	},
	facts: {
		amount: 'Betrag, in Einheiten des Tokens',
		noLimit: '(ohne Limit)',
		tokenHow:
			'vom Code von SignThis aus dem signierten Netzwerk und der Token-Adresse abgeleitet, mit der eigenen Token-Tabelle von SignThis (nicht der Token-Liste von Elume, die der Bericht unten verwendet)',
		coinHow: 'in der Netzwerkwährung, wie die Tabelle von SignThis sie nennt',
		networkHow: 'aus der signierten Chain-ID von der Netzwerktabelle von SignThis benannt'
	},
	differ: {
		says: (said: string, signed: string) => `Der Anfragende sagt ${said}. Signiert wird ${signed}.`,
		title: 'Weicht vom Signierten ab',
		how: 'vom Code von SignThis gefunden: Er zeigt nur einen klaren Unterschied auf und sagt nie, dass eine Angabe stimmt'
	},
	read: {
		title: 'Was signiert wird',
		forAccount: (kind: string) => `Für das Konto signiert, als ${kind}`,
		chain: 'Netzwerk',
		module: 'Safe-4337-Modul (prüfender Vertrag)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig, deren Transaktion genehmigt wird',
		calls: 'Was das Konto ausführt',
		message: 'Die Nachricht',
		messageHex: 'Die Nachricht als Bytes (kein druckbarer Text)',
		typed: (type: string) => `Typisierte Daten: ${type}`,
		text: 'Die Challenge ist dieser Text, so signiert, wie er ist',
		values:
			'SignThis erkennt in diesem Rezept keine Struktur: Alle Werte stehen unter „Alle Werte“.',
		send: (value: string) => `Sendet ${value} Wei`,
		to: 'An',
		token: 'Token-Vertrag',
		value: 'Wert (Wei)',
		unread: (bytes: number) => `Ein Aufruf mit ${bytes} Bytes Daten, die SignThis nicht lesen kann`,
		opaque: 'undurchsichtig: kann Inhalt verbergen',
		batch: (n: number) => (n === 1 ? 'Ein Stapel mit 1 Aufruf' : `Ein Stapel mit ${n} Aufrufen`),
		delegate: (name: string) => `per delegatecall an ${name} ausgeführt`,
		executes: 'Dieses Konto führt aus:',
		controls: 'Ändert, wer das Konto kontrolliert',
		refund: 'Zahlt eine Gas-Erstattung (gasPrice über 0)',
		fee: 'Höchste Netzwerkgebühr (Wei)',
		feeNote:
			'Berechnet aus den signierten Gas-Limits und maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'Ein Paymaster ist angegeben (paymasterAndData ist nicht leer): Er kann die Gebühr stattdessen zahlen.',
		validUntil: 'Gültig bis',
		validAfter: 'Gültig ab',
		deploys: (bytes: number) =>
			`initCode ist nicht leer (${bytes} Bytes): Die Operation stellt zuerst das Konto bereit.`,
		byDelegatecall: 'per delegatecall',
		found: 'Von SignThis in den gehashten Werten gefunden.',
		sender: 'Absender (das Konto)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Erstellt zuerst das Konto',
			factory: 'Factory',
			singleton: 'Implementierung (Singleton)',
			owners: 'Eigentümer',
			threshold: 'Schwelle',
			fallbackHandler: 'Fallback-Handler',
			setup: 'danach führt setup per delegatecall aus:',
			payment: 'Zahlung für die Erstellung'
		},
		claims: 'Was der Anfragende angibt (nicht signiert)',
		name: 'Name des neuen Passkeys',
		all: (values: number, opaque: number) =>
			opaque === 0
				? `Alle Werte (${values})`
				: `Alle Werte (${values}, davon ${opaque} undurchsichtig)`
	},
	source: {
		signed: 'signiert',
		signedMeans:
			'Teil dessen, was signiert wird: Ein geänderter Name oder Wert ergibt eine Signatur, die der Vertrag ablehnt',
		page: 'abgeleitet',
		pageMeans: 'vom Code von SignThis aus den signierten Bytes abgeleitet',
		requester: 'Angabe des Anfragenden',
		requesterMeans: 'nur die Angabe des Anfragenden: nicht signiert und nicht prüfbar'
	},
	derived: {
		title: 'Was Elume unten erklärt',
		'safe-op': (n: number) =>
			n === 1
				? 'Den Aufruf, den die Safe macht, wenn diese Operation ausgeführt wird, gesendet von der Adresse der Safe in ihrem Netzwerk.'
				: `Die ${n} Aufrufe, die die Safe der Reihe nach macht, wenn diese Operation ausgeführt wird, gesendet von der Adresse der Safe in ihrem Netzwerk als ein unteilbarer Stapel.`,
		'safe-op-whole':
			'Die ganze Operation: Die Engine liest den SafeOp als ERC-4337-Benutzeroperation dieses Kontos.',
		'user-op': (n: number) =>
			n === 1
				? 'Den Aufruf, den das Konto macht, wenn diese Benutzeroperation ausgeführt wird, gesendet von der Adresse des Kontos in seinem Netzwerk.'
				: `Die ${n} Aufrufe, die das Konto der Reihe nach macht, wenn diese Benutzeroperation ausgeführt wird, gesendet von der Adresse des Kontos in seinem Netzwerk als ein unteilbarer Stapel.`,
		'user-op-whole':
			'Die ganze Benutzeroperation: Die Engine liest sie als ERC-4337-Benutzeroperation dieses Kontos.',
		creation:
			'Diese Eigentümer, diese Schwelle, diese Factory und dieses setup sind, was der signierte initCode codiert.',
		creationAddress:
			'Ob die Factory das Konto an der Safe-Adresse des SafeOp erstellt, wird hier nicht geprüft.',
		creationSetup:
			'Was der delegatecall von setup mit dem neuen Konto tut, wird hier weder ausgeführt noch erklärt.',
		attributed: (v: string) =>
			`Absender und Netzwerk sind die gehashten Werte an den Stellen, an die EntryPoint v${v} sie in einer Benutzeroperation setzt; nichts sonst in der Anfrage nennt sie.`,
		executesAccount:
			'Dass das Konto diese Aufrufe macht, beruht darauf, was seine execute-Funktion in den üblichen Implementierungen tut (Coinbase Smart Wallet, ERC-7579-Konten); der Code des Kontos wird hier nicht geprüft.',
		atomicAccount:
			'Die Stapelfunktion des Kontos wird so angenommen, dass sie alle Aufrufe rückgängig macht, wenn einer fehlschlägt; die Engine erhält sie als einen unteilbaren Stapel. Der Code des Kontos wird hier nicht geprüft.',
		runAccount:
			'Der Bericht führt die Aufrufe aus, als ob das Konto sie direkt senden würde. Er führt weder den EntryPoint noch die Prüfung des Kontos aus (die Passkey-Signatur, die Nonce); er sagt daher nicht, ob die Operation angenommen wird.',
		'safe-tx':
			'Die Safe-Transaktion selbst: Die Engine führt sie über das execTransaction der Safe aus.',
		message: 'Die Nachricht, die die Safe signiert, gelesen als personal_sign-Anfrage der Safe.',
		'typed-data':
			'Die typisierten Daten, die die Safe signiert, gelesen als eth_signTypedData_v4-Anfrage der Safe.',
		approval:
			'Die Multisig-Transaktion, die diese Signatur genehmigt, gelesen als eth_signTypedData_v4-Anfrage des Mitgliedskontos.',
		checks:
			'Aus dem, was die Engine erhält, zurückgebaut, ergibt die Anfrage dieselbe Challenge: Die Engine liest genau das, was signiert wird.',
		checksFailed:
			'Aus dem, was die Engine erhalten würde, zurückgebaut, ergibt die Anfrage nicht dieselbe Challenge; daher erklärt Elume sie nicht.',
		checksHow: 'die Challenge, aus der Anfrage an die Engine neu berechnet',
		executes:
			'Dass die Safe diese Aufrufe macht, beruht auf dem Code von Safe4337Module: executeUserOp lässt die Safe den Aufruf ausführen, und ein delegatecall an MultiSend führt jeden Eintrag als Aufruf der Safe aus. Das Modul am prüfenden Vertrag wird hier nicht geprüft.',
		erc1271:
			'Dass dies als eigene Signatur der Safe (ERC-1271) gilt, beruht auf dem Fallback-Handler der Safe (CompatibilityFallbackHandler), der hier nicht geprüft wird.',
		approves:
			'Dass dies als Genehmigung des Mitglieds gilt, beruht darauf, dass die Multisig eine Vertragssignatur mit dem isValidSignature des Mitglieds über die Daten dieser Transaktion prüft; das wird hier nicht geprüft.',
		signer:
			'Die Anfrage sagt nicht, welcher Eigentümer signiert: Die Engine erhält die Adresse der Safe selbst als Signierenden, daher werden die Genehmigungen, die ihr Lauf braucht, angenommen (der Bericht nennt sie).',
		atomic:
			'MultiSend führt die Einträge der Reihe nach aus und macht alle rückgängig, wenn einer fehlschlägt; die Engine erhält sie als einen unteilbaren Stapel.',
		limitsTitle: 'Was der Bericht unten nicht sagen kann',
		run: 'Der Bericht führt die Aufrufe aus, als ob die Safe sie direkt senden würde. Er führt weder den EntryPoint noch das Modul noch die Prüfung des Kontos aus (die Passkey-Signatur, die Nonce); er sagt daher nicht, ob die Operation angenommen wird.',
		gas: 'Kein Paymaster ist angegeben: Nach ERC-4337 zahlt das Konto die Netzwerkgebühr, höchstens die höchste Gebühr oben. Der Lauf des Berichts zieht sie nicht ab.',
		gasPaymaster:
			'Ein Paymaster ist angegeben: Er kann die Netzwerkgebühr anstelle des Kontos zahlen. Elume liest und prüft ihn nicht.',
		window:
			'Der EntryPoint nimmt die Operation nur innerhalb ihres signierten Gültigkeitszeitraums an; der Lauf des Berichts wendet diesen Zeitraum nicht an.',
		undeployed:
			'Das Konto wird zuerst per initCode bereitgestellt. Der Lauf des Berichts stellt es nicht bereit: Die Aufrufe gehen von der Adresse aus, so wie das Netzwerk sie jetzt enthält.',
		userOp: 'Den SafeOp stattdessen als Benutzeroperation erklären',
		calls: 'Stattdessen die Aufrufe der Safe erklären',
		userOpAccount: 'Stattdessen als Benutzeroperation erklären',
		callsAccount: 'Stattdessen die Aufrufe des Kontos erklären',
		request: 'Die Anfrage an die Engine',
		below:
			'Unten steht der übliche Bericht von Elume zu dieser Anfrage. Jede seiner Aussagen trägt ihre eigene Kennzeichnung.'
	},
	none: {
		text: 'Diese Challenge ist ein Text, etwa eine Nonce für eine Anmeldung oder einen Nachweis. Elume kann zeigen, was signiert wird, aber nicht sagen, was eine Website oder ein Vertrag damit tut.',
		create:
			'Ein neuer Passkey. Der Authenticator hält diese Challenge fest, wenn er den Schlüssel bestätigt; sie autorisiert keine Transaktion. Für die Engine von Elume gibt es nichts zu erklären.',
		unattributed:
			'SignThis hat in dem, was gehasht wird, Aufrufe gefunden, aber nichts in der Anfrage legt fest, welches Konto sie macht und in welchem Netzwerk. Elume zeigt, was signiert wird, und ordnet diese Aufrufe keinem Konto zu.',
		other:
			'Elume kann zeigen, was signiert wird, aber nicht sagen, was ein Vertrag damit tut: SignThis erkennt in diesem Rezept keine Transaktion, keine Nachricht und keine typisierten Daten.'
	},
	privacy:
		'Das Lesen dieser Anfrage und das Berechnen ihrer Challenge geschehen auf dieser Seite: Die Anfrage wird nicht an den Server von Elume gesendet (ein Link trägt sie nach #, einem Teil der Adresse, den der Browser nie sendet). Um zu erklären, was sie tut, liest Elume das Netzwerk wie bei jeder Anfrage: Der Aufruf und seine Adressen gehen an einen RPC-Knoten (standardmäßig das Relay von Elume) und an öffentliche Verzeichnisse.',
	privacyLink: 'Was gesendet wird, und wohin'
} satisfies SignThisStrings;

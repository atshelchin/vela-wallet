/** Texte des AirKeys-Bereichs, Deutsch (Aufbau: siehe en.ts). */
import type { AirKeysStrings } from './en.ts';

export const airkeysDe = {
	title: 'Eine Signaturanfrage von AirKeys',
	digits: {
		label: 'Mit Ihrem Smartphone vergleichen',
		compare:
			'Das Smartphone zeigt die ersten Ziffern dessen, was es signiert. Sie müssen gleich sein.',
		how: 'hier von Elume aus der Anfrage berechnet'
	},
	what: {
		safeTx: 'Eine Safe-Transaktion',
		typed: (type: string) => `Typisierte Daten: ${type}`,
		message: 'Eine Nachricht (personal_sign)',
		messageHex: 'Eine Nachricht als Bytes (kein druckbarer Text)',
		safe: 'Safe',
		contract: 'Prüfender Vertrag',
		chain: 'Netzwerk',
		chainHow: 'benannt nach der signierten chainId',
		safeTxHash: 'Der Digest ist der safeTxHash dieser Transaktion.',
		safeTxHashHow:
			'der eigene Hash von Safe für eine Transaktion; setzt voraus, dass der Vertrag eine Safe ist (v1.3.0 oder neuer), was hier nicht geprüft wird'
	},
	signer: {
		label: (index: number) => `Signiert mit dem AirKeys-Konto #${index}`,
		eoa: 'ein gewöhnliches Konto (EOA)',
		how: 'die Anfrage nennt es; das Smartphone signiert nur, wenn es sein eigenes Konto unter dieser Nummer ist'
	},
	proves: {
		title: 'Was gleiche Ziffern belegen',
		yes: 'Das Smartphone wird gleich die Daten signieren, die Elume hier gelesen hat.',
		no: 'Elume kann das Smartphone nicht sehen und daher nicht wissen, ob es genau diesen Code gefilmt hat. Acht Ziffern sind eine kurze Prüfung: Wer es darauf anlegt, könnte andere Daten erzeugen, die mit ihnen beginnen.',
		not: 'Die Ziffern sagen nichts darüber, was die Daten tun. Das erklärt der Bericht unten.'
	},
	details: {
		title: 'Der Digest und was Elume erklärt',
		digest: 'Der vollständige Digest',
		typedHow: 'EIP-712: keccak256(0x1901 ‖ domainSeparator ‖ hashStruct(message))',
		messageHow: 'EIP-191: keccak256("\\x19Ethereum Signed Message:\\n" ‖ Länge ‖ Nachricht)',
		copy: 'Digest kopieren',
		id: 'Anfrage-ID',
		checks: (method: string) =>
			`Elume erklärt sie unten als ${method} von diesem Konto. Aus dieser Anfrage zurückgebaut, ergibt sich derselbe Digest.`,
		checksHow: 'der Digest, aus der Anfrage an die Engine neu berechnet',
		checksFailed:
			'Aus der Anfrage zurückgebaut, die Elume seiner Engine geben würde, ergibt sich nicht derselbe Digest; daher erklärt Elume sie nicht.',
		threshold:
			'Die Signatur eines einzelnen Eigentümers führt sie nicht aus. Die Safe führt sie aus, sobald genug Eigentümer (ihre Schwelle) signiert haben. Der Bericht unten liest die Eigentümer, die Schwelle und die Nonce aus dem Netzwerk, wenn er kann.',
		request: 'Die Anfrage an die Engine',
		below:
			'Unten steht der übliche Bericht von Elume zu dieser Anfrage. Jede seiner Aussagen trägt ihre eigene Kennzeichnung.'
	},
	stopped: {
		head: 'Das ist eine AirKeys-Anfrage, aber sie ist nicht gültig. Das Smartphone lehnt sie ab.',
		reason: 'Grund',
		rule: 'Hier von Elume nach den Regeln des AirKeys-Protokolls geprüft. Es wird nichts signiert, daher gibt es keine Ziffern zu vergleichen.',
		why: {
			too_large: 'Die Anfrage ist größer als 1 MiB.',
			not_json: 'Die Anfrage ist nicht ein einzelnes JSON-Objekt in UTF-8.',
			member_twice: 'Ein Objekt hat dasselbe Mitglied zweimal.',
			bad_number:
				'Eine JSON-Zahl, die keine ganze Zahl bis 2^53 − 1 ist (eine größere als String schreiben).',
			lone_surrogate: 'Ein Text enthält ein einzelnes Surrogat-Escape, das kein Zeichen ist.',
			null_field: 'Ein Feld ist null.',
			version: 'Nur Version 1 des Protokolls ("airkeys": 1) wird gelesen.',
			type: 'Elume liest nur "evm-sign"-Anfragen von AirKeys.',
			unknown_field: 'Ein Feld, das das Protokoll nicht definiert.',
			missing_field: 'Ein Feld, das das Protokoll verlangt, fehlt.',
			bad_id: 'Die id muss aus 1 bis 64 Buchstaben, Ziffern, "_" oder "-" bestehen.',
			bad_from: '"from" muss ein Objekt mit "index" und "address" sein.',
			bad_index: 'Die Kontonummer muss eine ganze Zahl von 0 bis 2147483647 sein.',
			bad_address: 'Die Adresse besteht nicht aus 0x und 40 Hex-Ziffern.',
			bad_checksum: 'Groß- und Kleinbuchstaben der Adresse passen nicht zu ihrer EIP-55-Prüfsumme.',
			both_payloads:
				'Sowohl "typedData" als auch "message": Eine Anfrage enthält genau eines davon.',
			no_payload: 'Weder "typedData" noch "message": Es gibt nichts zu signieren.',
			bad_message:
				'Die Nachricht muss aus 0x und Hex in Kleinbuchstaben bestehen, zwei Ziffern pro Byte, mindestens ein Byte.',
			bad_typed_data:
				'Die typisierten Daten lassen sich nicht so hashen, wie eth_signTypedData_v4 sie hasht.'
		} as Record<string, string>
	},
	privacy:
		'Das Lesen dieser Anfrage und das Berechnen ihres Digests geschehen auf dieser Seite: Die Anfrage wird nicht an den Server von Elume gesendet. Um zu erklären, was sie tut, liest Elume das Netzwerk wie bei jeder Anfrage.',
	privacyLink: 'Was gesendet wird, und wohin'
} satisfies AirKeysStrings;

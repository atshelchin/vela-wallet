/**
 * Die Meldungen des Kerns, Bericht: Form der Anfrage, Signaturen, UserOperations, Autorisierungen
 * nach EIP-7702. Wird in `DE` (`../de.ts`) eingefügt. Diese Datei bearbeitet nur, wer die deutsche
 * Fassung schreibt (docs/locales.md).
 *
 * Die Gründe zu einer Autorisierung (`Tuple*`) folgen auf „Autorisierung {n} würde übersprungen:“
 * und sprechen deshalb von „ihr“/„ihre“ (der Autorisierung).
 */
import type { MsgKey, Template } from '../types.ts';

export const DE_REPORT = {
	EnvelopeReadAsTransaction: 'keine: als Transaktion gelesen, weil die Anfrage {fields} enthält',
	EnvelopeReadAsTypedData:
		'keine: als strukturierte EIP-712-Nachricht gelesen, weil die Anfrage {fields} enthält',
	EnvelopeReadAsUserOperation:
		'keine: als UserOperation nach ERC-4337 gelesen, weil die Anfrage {fields} enthält',
	EnvelopeReadAsSafeExport:
		'keine: als Safe-Transaktion gelesen (so, wie die Oberfläche von Safe sie exportiert), weil die Anfrage {fields} enthält',
	EnvelopeReadAsAuthorization:
		'keine: als Autorisierung nach EIP-7702 gelesen, weil die Anfrage {fields} enthält',
	EnvelopeReadAsAuthorizationList:
		'keine: als Autorisierungsliste nach EIP-7702 mit einem Eintrag gelesen, weil die Anfrage {fields} enthält',
	RequestValue: '{text}',
	AsIdent: '{ident}',
	ValueNotSet: 'nicht festgelegt',
	ByteCount: '{n} {n|one:Byte|other:Bytes}',
	ByteCountSelector: '{bytes} (Selektor {selector})',
	BroadcastNotStated:
		'nicht angegeben: Ein bloßes Transaktionsobjekt sagt nicht, ob es gesendet oder nur signiert wird',
	BroadcastYes: 'ja: signiert und an das Netzwerk gesendet',
	BroadcastNo: 'nein: nur signiert; wer die signierte Transaktion erhält, kann sie später senden',
	ToNoRecipient: 'keiner (kein Empfängerfeld)',
	NativeAmountEth: '{amount} ETH',
	NativeAmountCoin: '{amount} in der nativen Währung der Chain (18 Dezimalstellen)',
	TxTypeNotStated: 'Kein Typ und keine typspezifischen Felder: Die Wallet entscheidet.',
	TxTypeFromGasPrice: 'Aus „type“ übernommen oder aus „gasPrice“ abgeleitet.',
	TxTypeFromAccessList: 'Aus „type“ übernommen oder aus „accessList“ abgeleitet.',
	TxTypeFromFeeFields:
		'Aus „type“ übernommen oder aus den Gebührenfeldern nach EIP-1559 abgeleitet.',
	TxTypeFromBlobFields: 'Aus „type“ übernommen oder aus den Blob-Feldern abgeleitet.',
	TxTypeFromAuthorizationList: 'Aus „type“ übernommen oder aus der Autorisierungsliste abgeleitet.',
	CallSummary: 'an {to} · Wert {value} · Aufrufdaten {calldata}',
	TypedDataFlatV1: 'eine flache Liste typisierter Werte (v1)',
	SignerNotStated: 'nicht angegeben',
	ContentUtf8Text: 'UTF-8-Text',
	ContentBytesNotText: 'Bytes, die kein lesbarer Text sind: {bytes}',
	TupleUnsigned: 'keine: Das Tupel muss noch signiert werden',
	SignatureIsAnothers:
		'Die Signatur des Tupels führt auf {who} zurück, nicht auf das Konto, das signieren soll: Delegiert wird damit das Konto von {who}.',
	SignedAuthorizationDoes:
		'Sobald dieses Tupel signiert ist, ist es eine Autorisierung, die jeder, der sie besitzt, in eine EIP-7702-Transaktion (Typ 4) aufnehmen kann, gesendet von einem beliebigen Konto: Das Protokoll setzt dann den Code des Kontos des Unterzeichners auf den Code des Delegierungsziels, und dieser Code kontrolliert alles, was das Konto hält, bis eine andere Autorisierung ihn ersetzt.',
	WhatAcceptsSignature:
		'Eine Nachrichtensignatur prüft der Code oder Dienst, dem sie übergeben wird; die Anfrage sagt nicht, welcher, daher ist nicht ermittelt, als was sie akzeptiert wird.',
	WhereSignatureUsed:
		'Nichts in einer Nachrichtensignatur bindet sie an eine Website, einen Smart Contract oder eine Chain, sofern ihr Text das nicht tut; wo sie verwendet wird, ist aus der Anfrage nicht ermittelt.',
	SubmittedNotStated: 'nicht angegeben: Die Operation wurde allein eingefügt',
	SubmittedToBundler: 'eth_sendUserOperation (Bundler-RPC)',
	SubmittedAsTypedData: 'eine EIP-712-Signatur über die Operation',
	TreatedAsUserOperation:
		'Der Primärtyp {primary} ist ein bekanntes Signaturformat für ERC-4337-Operationen (EntryPoint v0.8+ oder das 4337-Modul von Safe), daher wird er nach dem eingeordnet, was die Operation täte. Das stützt sich allein auf Namen und Felder des Typs.',
	DeploysAccountYes: 'ja (initCode / factory ist gesetzt)',
	DeploysAccountEip7702:
		'nein: initCode ist der EIP-7702-Marker (EntryPoint v0.8+), der Absender ist also ein EIP-7702-Konto',
	DeploysAccountNo: 'nein',
	FactoryChoosesAccount:
		'Der EntryPoint ruft die Factory auf und verlangt, dass sie genau den hier genannten Absender erzeugt; ob sie das tut, hängt vom Code der Factory ab, den die Simulation unten ausführt.',
	EntryPointCanonical:
		'Die Adresse entspricht einer kanonischen Bereitstellung des EntryPoint. Ob der Smart Contract an dieser Adresse auf dieser Chain diese Bereitstellung ist, wurde nicht geprüft.',
	EntryPointUnrecognized:
		'{address} ist keine der kanonischen Bereitstellungen des EntryPoint (v0.6 bis v0.9). Die Operation würde von Code validiert, den hier niemand identifiziert hat.',
	EntryPointNotStated: 'Die Anfrage nennt den EntryPoint nicht, daher ist seine Version unbekannt.',
	AccountCallInterpretedByCode:
		'callData wird vom Code des Smart-Kontos ausgelegt, der von Implementierung zu Implementierung verschieden ist; unten dargestellt wird es nur, wenn das ERC-7730-Register dieses Konto beschreibt.',
	BadChecksum:
		'{addresses} {n|one:ist|other:sind} in gemischter Groß- und Kleinschreibung geschrieben, die nicht der jeweiligen EIP-55-Prüfsumme entspricht: Ein Tippfehler oder eine Bearbeitung von Hand kann das verursachen. {n|one:Die Adresse wird nach ihren Hex-Ziffern gelesen; ob es die gemeinte ist, ist nicht bekannt.|other:Die Adressen werden nach ihren Hex-Ziffern gelesen; ob es die gemeinten sind, ist nicht bekannt.}',
	DuplicateKeys:
		'{keys} {n|one:kommt|other:kommen} in einem Objekt im JSON der strukturierten Daten doppelt vor. Parser behalten einen der beiden Einträge (die meisten den letzten, wie hier), daher kann sich das, was eine Seite anzeigt, von dem unterscheiden, was eine Wallet signiert.',
	HiddenCharacters:
		'Der Text enthält {points}: Zeichen, die unsichtbar sind oder die Laufrichtung der Anzeige umkehren; was ein Bildschirm zeigt, kann daher von dem abweichen, was signiert wird.',
	NoteParamsSwapped:
		'Adresse des Unterzeichners und Daten sind gegenüber der Spezifikation der Methode vertauscht. Wallets akzeptieren diese Reihenfolge, obwohl die Spezifikation sie umgekehrt vorsieht.',
	NoteNoDomainSeparator:
		'eth_signTypedData v1 bindet die Signatur an keine App, keinen Smart Contract und keine Chain: Alles, was diese Felder akzeptiert, akzeptiert auch diese Signatur.',
	NoteDomainWithoutChainId:
		'Die Signatur ist nicht an eine einzelne Chain gebunden und kann womöglich auf anderen erneut verwendet werden.',
	NoteLooksLikeHash:
		'Die 32 Bytes, die signiert werden sollen, sind nicht lesbar. Sind sie ein Hash, könnten sie der Hash von irgendetwas sein, auch von einer Transaktion.',
	NoteBlindSigning:
		'eth_sign verlangt, 32 Bytes zu signieren, deren Bedeutung die Anfrage nicht zeigen kann. Die JSON-RPC-Spezifikation und geth stellen vor dem Signieren "\\x19Ethereum Signed Message:\\n32" voran; manche Wallets signieren die Bytes unverändert, und ein so signierter Roh-Hash kann der Hash einer Transaktion sein. Welches von beiden diese Wallet tut, ist aus der Anfrage nicht ermittelt, ebenso wenig, was die Bytes autorisieren.',
	NoteDelegatesAccount:
		'Die Transaktion enthält Autorisierungen nach EIP-7702: Jede, die das Protokoll anwendet, lässt das Konto ihres Unterzeichners den Code des aufgeführten Smart Contracts ausführen, und dieser Code kontrolliert dann alles, was das Konto hält. Ob jede einzelne angewendet wird, steht jeweils dabei.',
	AuthorizationNWouldBeSkipped:
		'Autorisierung {n} würde vom Protokoll übersprungen: {why}. Daraus folgt keine Delegierung.',
	AuthorizationWouldBeSkipped:
		'Die Autorisierung würde vom Protokoll übersprungen: {why}. Daraus folgt keine Delegierung.',
	AuthorizationNUndetermined: 'Autorisierung {n}: {why}.',
	AuthorizationUndetermined: '{why^}.',
	TupleParityNot01: 'ihre y-Parität ist {parity}, nicht 0 oder 1',
	TupleHighS:
		'ihr s-Wert liegt in der oberen Hälfte der Kurvenordnung, was EIP-7702 ablehnt (EIP-2)',
	TupleRsOutOfRange: 'ihr r oder s ist null oder nicht kleiner als die Kurvenordnung',
	TupleParityInvalid: 'ihre y-Parität ist nicht 0 oder 1',
	TupleNoKey: 'ihre Signatur führt auf keinen Schlüssel zurück',
	TupleIncomplete: 'ihre Signatur ist unvollständig (r, s und yParity werden alle gebraucht)',
	TupleRsTooLong: 'ihr r oder s passt nicht in 32 Bytes',
	TupleAddressInvalid: 'ihre Adresse ist keine gültige Adresse',
	TupleNoNonce:
		'die Anfrage gibt die Nonce der Autorisierung nicht an; die Signatur deckt diese Nonce ab, daher lässt sich nicht ermitteln, wer die Autorisierung signiert hat',
	TupleNonceTooLarge: 'ihre Nonce passt nicht in 64 Bit',
	TupleNonceMax: 'ihre Nonce ist 2^64 − 1, was EIP-7702 ablehnt',
	TupleNoChainId:
		'die Anfrage gibt die chainId der Autorisierung nicht an; die Signatur deckt diese chainId ab, daher lässt sich nicht ermitteln, wer die Autorisierung signiert hat',
	TupleOtherChain: 'sie ist für Chain {signed} signiert, die Transaktion aber für Chain {tx}',
	TupleChainUnnamed: 'sie ist für Chain {signed} signiert, und die Transaktion nennt keine Chain',
	AuthorizationDelegateOnEvery: 'an die Adresse {address} delegieren, auf jeder Chain (Chain-ID 0)',
	AuthorizationDelegateOnChain: 'an die Adresse {address} delegieren, Chain-ID {id}',
	AuthorizationDelegateOnUnstated:
		'an die Adresse {address} delegieren, auf einer nicht angegebenen Chain',
	AuthorizationClearOnEvery:
		'die Delegierung des Kontos aufheben (Nulladresse), auf jeder Chain (Chain-ID 0)',
	AuthorizationClearOnChain: 'die Delegierung des Kontos aufheben (Nulladresse), Chain-ID {id}',
	AuthorizationClearOnUnstated:
		'die Delegierung des Kontos aufheben (Nulladresse), auf einer nicht angegebenen Chain',
	TupleNonceNotCurrent:
		'sie ist für Nonce {signed} signiert, und die Nonce des Kontos in Block {block} ist {current}: {sender|true:Das Konto sendet diese Transaktion selbst, also muss das Tupel {need} tragen|false:Das Tupel muss {need} tragen}',
	SiweAccountNotSigner:
		'Die Nachricht nennt {account} als das Konto, das sich anmeldet, und die Anfrage bittet {signer}, sie zu signieren: Die Signatur wäre die von {signer}, über eine Nachricht, die ein anderes Konto nennt.',
	NoCodeSoNoGrant:
		'In Block {block} liegt an der aufgerufenen Adresse kein Code, also führt der Aufruf dort nichts aus und gibt nichts frei und bewegt nichts. Nach der Funktion gelesen, die seine Daten nennen, wäre er: {reading}'
} satisfies Partial<Record<MsgKey, Template>>;

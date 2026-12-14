/**
 * Die Meldungen des Kerns, Zeilen: der deutsche Text jeder id. In `DE` (`../de.ts`) eingefügt.
 * Ein Wert im Slot wird nie gebeugt: Ein deutsches Nomen davor trägt den Fall („des Tokens
 * {token}“, „an {to}“), und vor einer Zahl steht kein Artikel. Aktionen der ERC-20-Vorlage sind
 * Infinitivgruppen („{amount} an {to} senden“), weil sie nach „laut {per}:“ stehen.
 */
import type { MsgKey, Template } from '../types.ts';

export const DE_ROWS = {
	ElumeTokenList: 'die Token-Liste von Elume ({issuer})',
	TemplateUnlimitedInEffect: 'faktisch unbegrenzt ({amount})',
	TemplateUsesOwn: 'die Beträge verwenden die eigenen Dezimalstellen des Tokens',
	TemplateUsesListed:
		'die Beträge verwenden die Dezimalstellen der Liste (die eigenen Dezimalstellen des Tokens sind nicht bekannt)',
	TemplateSymbolDiffers:
		'{per^} gibt {listed} als Symbol des Tokens an; die eigene Funktion symbol() des Tokens liefert {own}. Beide Angaben bleiben stehen; {uses}.',
	TemplateDecimalsDiffers:
		'{per^} gibt {listed} als Dezimalstellen des Tokens an; die eigene Funktion decimals() des Tokens liefert {own}. Beide Angaben bleiben stehen; {uses}.',
	UnixTimeRaw: 'Unix-Zeit {n}',
	TemplateSend: '{amount} an {to} senden',
	TemplateSendFrom: '{amount} von {from} an {to} senden',
	TemplateAllow: '{spender} erlauben, {amount} auszugeben',
	TemplateRaise: 'die Genehmigung für {spender} um {amount} erhöhen',
	TemplateLower: 'die Genehmigung für {spender} um {amount} verringern',
	TemplatePermit:
		'die Permit-Signatur von {owner} einreichen, mit der Erlaubnis für {spender}, {amount} auszugeben; {deadline|TimeNeverLargest:sie kann jederzeit eingereicht werden (Frist: {deadline})|other:Frist zum Einreichen (einschließlich): {deadline}}',
	TemplateSentence: 'laut {per}: {action}',
	TokenTemplateSays:
		'{sentence^}. Den Token benennt die Liste, die Funktion der ERC-20-Standard. Was der Aufruf wirklich bewirkt, entscheidet der Code des Tokens.',
	TokenTemplateSaysDiffers:
		'{sentence^}. Den Token benennt die Liste, die Funktion der ERC-20-Standard. Was der Aufruf wirklich bewirkt, entscheidet der Code des Tokens; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify nennt {deployer} als bereitstellende Adresse (Absender der Erstellungstransaktion); Blockscout nennt {creator} als Ersteller (die Adresse, die die Erstellung ausgeführt hat und von der Transaktion aufgerufen wurde)',
	CreatorDiffersInside:
		'Sourcify nennt {deployer} als bereitstellende Adresse (Absender der Erstellungstransaktion); Blockscout nennt {creator} als Ersteller (die Adresse, die die Erstellung innerhalb der Transaktion ausgeführt hat)',
	ProfileOfDeployer: 'bereitstellende Adresse {address}: {says}',
	DecodedWithRouterSignature:
		'dekodiert mit der von Uniswap veröffentlichten Funktionssignatur {signature}: Der Code hier ist der Code des Universal Router {version}, den Elume für diese Adresse hinterlegt hat',
	NoCandidateSignatureFits:
		'Keine der Funktionssignaturen, die die Datenbank für diesen Selektor kennt, passt zu diesen Bytes; die Argumente lassen sich daher nicht anzeigen.',
	SeveralSignaturesFit:
		'{signatures} dekodieren diese Aufrufdaten jeweils, aber unterschiedlich. Welche davon der Smart Contract tatsächlich hat, ist nicht bekannt; angezeigt wird die erste.',
	DecodedWithDatabaseSignature:
		'Dekodiert mit einer Funktionssignatur von 4byte.sourcify.dev, die keine Parameternamen enthält. Ein 4-Byte-Selektor kann auch zu anderen Funktionssignaturen gehören, die dieselben Bytes anders lesen.',
	BytesAfterArguments:
		'{n|one:Auf die Argumente folgt {n} Byte|other:Auf die Argumente folgen {n} Bytes}: Diese Daten ändern kein dekodiertes Argument, und der aufgerufene Smart Contract kann sie lesen (Frontends hängen dort häufig eine Partnerkennung oder einen ERC-2771-Absender an)',
	RouterCommandsV2:
		'Mit der Befehlstabelle von Uniswap gelesen, weil die verifizierten Quellen den Smart Contract UniversalRouter nennen; seine ABI weist auf Router v2 oder neuer hin. Ob sein Code die Befehle so verarbeitet wie der Code von Uniswap, wird hier nicht geprüft.',
	RouterCommandsUnknownVersion:
		'Mit der Befehlstabelle von Uniswap gelesen, weil die verifizierten Quellen den Smart Contract UniversalRouter nennen; die Router-Version ist nicht ermittelt, daher werden nur die Befehle gelesen, die alle Versionen gemeinsam haben. Ob sein Code die Befehle so verarbeitet wie der Code von Uniswap, wird hier nicht geprüft.',
	ForwardingRestsOnSignature:
		'{schema^}. Das setzt voraus, dass der Smart Contract tut, was seine Funktionssignatur sagt: Was wirklich ausgeführt wird, entscheidet sein Code.',
	ForwardedDelegatecall:
		'Aufruf {n} führt einen DELEGATECALL an {target} aus: Dieser Code läuft mit dem Speicher und den Guthaben dieses Smart Contracts und kann daher alles tun, was dieser Smart Contract kann.',
	ForwardedDelegatecallItself:
		'Aufruf {n} führt einen DELEGATECALL an den Smart Contract selbst aus: Dieser Code läuft mit dem Speicher und den Guthaben dieses Smart Contracts und kann daher alles tun, was dieser Smart Contract kann.',
	V4ActionsByNameOnly: '{number}. {name}: Die Parameter der Aktionen werden hier nicht dekodiert.',
	RouterCommandByte: 'Befehl {byte}',
	SchemaMulticall: 'multicall: Jeder Eintrag ist ein Aufruf an den Smart Contract selbst',
	SchemaMulticallDeadline:
		'multicall mit Frist: Jeder Eintrag ist ein Aufruf an den Smart Contract selbst',
	SchemaMulticallBlockHash:
		'multicall mit Prüfung des Block-Hashes: Jeder Eintrag ist ein Aufruf an den Smart Contract selbst',
	SchemaAggregate: 'Multicall aggregate: Jeder Eintrag ist ein Aufruf an sein Ziel',
	SchemaTryAggregate: 'Multicall tryAggregate: Jeder Eintrag ist ein Aufruf an sein Ziel',
	SchemaAggregate3: 'Multicall3 aggregate3: Jeder Eintrag ist ein Aufruf an sein Ziel',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: Jeder Eintrag ist ein Aufruf an sein Ziel, mit mitgesendetem Wert',
	SchemaExecute: 'Smart-Konto execute: ein Aufruf an das Ziel, mit mitgesendetem Wert',
	SchemaExecuteBatch: 'Smart-Konto executeBatch: ein Aufruf je Ziel',
	SchemaExecuteBatchValue: 'Smart-Konto executeBatch: ein Aufruf je Ziel, mit mitgesendetem Wert',
	SchemaExecuteBatchItems:
		'Smart-Konto executeBatch: ein Aufruf je Eintrag, mit mitgesendetem Wert',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute: Aufrufe nach Ausführungsmodus',
	SchemaSafeModule:
		'Ausführung über ein Safe-Modul: ein Aufruf durch den Safe, kraft der Befugnis eines Moduls',
	SchemaMultiSend: 'Safe MultiSend: gepackte Aufrufe, nacheinander ausgeführt',
	SchemaSafeExec:
		'Safe execTransaction: ein Aufruf durch den Safe, sobald die Signaturen seiner Inhaber die Prüfung bestehen',
	RequestText: '{text}',
	MessageMentions:
		'Der Text erwähnt {what}. Eine Nachrichtensignatur bewegt von sich aus nichts; was eine prüfende Stelle damit tut, geht aus der Anfrage nicht hervor.',
	MentionsAddress: 'eine Adresse',
	MentionsAmount: 'einen Betrag',
	MentionsWording: 'Formulierungen zu Übertragung oder Genehmigung',
	SiweFieldsRead:
		'Die Nachricht hat das Anmeldeformat; ihre Felder sind unten in der Reihenfolge aufgeführt, die EIP-4361 vorgibt. Die genannte Domain wurde nicht mit der Website abgeglichen, die die Signatur anfordert (nur die Wallet sieht diese Website).',
	SiweFieldsNotRead:
		'Die erste Zeile hat das Anmeldeformat, die folgenden Zeilen stehen aber nicht in der Reihenfolge, die EIP-4361 vorgibt (das Konto in Zeile 2, Zeile 3 leer, dann „URI: “ in Zeile 4 oder, nach einer einzeiligen Erklärung und einer Leerzeile, in Zeile 6); die Felder werden daher nicht gelesen. Die genannte Domain wurde nicht mit der Website abgeglichen, die die Signatur anfordert.',
	SiweDomainIsClaim:
		'Laut Nachricht fordert {domain} die Signatur an. Eine Wallet gleicht das mit der Website ab, die tatsächlich anfragt (EIP-4361); Elume sieht diese Website nicht, die Domain ist also nur das, was die Nachricht angibt.',
	AppDataNoDocumentZero: 'keines: kein Dokument ergibt den Hash null',
	AppDataZeroIsEmpty:
		'Kein Dokument zu lesen: Die Dienste von CoW behandeln einen appData-Wert von null nach ihrer eigenen Konvention als leeres Dokument (das geht aus der Signatur dieser Order nicht hervor).',
	AppDataNotAtApi:
		'Die API von CoW hat dieses Dokument nicht. Die App-Daten einer Order erreichen die API meist zusammen mit der Order, nachdem sie signiert ist; die Seite, die die Signatur anfordert, hält das Dokument bereit. Es lässt sich oben einfügen (Feld „App-Daten“) und wird verwendet, wenn sein Hash dem signierten appData entspricht.',
	AppDataNoneAvailable:
		'Es lag kein Dokument vor, dessen Hash dem signierten appData entspricht. Es lässt sich oben einfügen (Feld „App-Daten“) und wird verwendet, wenn sein Hash dem signierten appData entspricht.',
	AppDataHooksUndetermined:
		'{why} Solange kein Dokument gelesen ist, dessen Hash dem signierten appData entspricht, sind Hooks (Aufrufe rund um die Abwicklung) und eine Partnergebühr nicht ermittelt: Das heißt nicht, dass es keine gibt.',
	AmountLargest: 'unbegrenzt (der größte Wert von uint{bits})',
	AmountUnlimitedInEffect: '{n}: faktisch unbegrenzt (2^128 kleinste Einheiten oder mehr)',
	AmountRawUnread:
		'{n} (kleinste Einheiten; die Dezimalstellen des Tokens werden hier nicht gelesen)',
	AmountInTokenUnits:
		'{amount} ({raw|one:{raw} kleinste Einheit|other:{raw} kleinste Einheiten}; Dezimalstellen: {decimals}, laut Antwort des Smart Contracts des Tokens)',
	TokenPerList:
		'{symbol}, {decimals} Dezimalstellen: laut der Token-Liste von Elume ({issuer}), bis der Token selbst gelesen ist',
	TokenSymbolDiffersFromList:
		'{address} gibt {own} als Symbol zurück; die Token-Liste von Elume ({issuer}) führt für diese Adresse in diesem Netzwerk {symbol}.',
	AcceptsLessThanReturned:
		'Mit dem Parameter {name} akzeptiert der Aufruf auch nur {least}, falls dieser Wert in Einheiten des erhaltenen Tokens angegeben ist; diese Simulation hat {returned} zurückgegeben.',
	GrantNotNamed: 'nicht angegeben',
	GrantFromTheStart: 'von Anfang an (validAfter 0)',
	GrantBytes: '{n|one:{n} Byte|other:{n} Bytes}',
	GrantTheSigner: 'der Unterzeichner',
	GrantYes: 'ja',
	GrantNoRevoked: 'nein: widerrufen',
	GrantTrue: 'ja',
	GrantFalse: 'nein',
	GrantExpiryZero: 'nie: Ablauf 0 bedeutet kein Ablaufdatum',
	GrantExpirationZero: 'am Ende des Blocks, in dem die Genehmigung gesetzt wird (expiration 0)',
	GrantAddressTheSigner: '{address} (der Unterzeichner)',
	GrantUniswapXReactor: '{address} ({reactor} von UniswapX)',
	GrantOfToken: '{amount} des Tokens {token}',
	GrantGivesAtFirstDecay:
		'{n}, danach entlang der Abklingkurve und mit der Basisgebühr veränderlich, nie über dem Höchstbetrag',
	GrantGivesAtFirstRising: '{n}, im Verlauf der Auktion steigend bis zum Höchstbetrag',
	GrantOutput: 'mindestens {amount} des Tokens {token} an {to}',
	GrantOutputStarting: 'mindestens {amount} des Tokens {token} an {to} (Startwert {start})',
	GrantAuction: 'von {from} bis {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:ausschließlich {filler}; Ende der Exklusivität: {until}|other:ausschließlich {filler}, bis zum {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}; Ende der Exklusivität: {until}; andere können nur ausführen, wenn sie jeden Ausgabebetrag um {bps} Basispunkte erhöhen|other:{filler} bis zum {until}; andere können vorher nur ausführen, wenn sie jeden Ausgabebetrag um {bps} Basispunkte erhöhen}',
	GrantCosigner:
		'{cosigner}: Bei der Ausführung der Order legt diese Adresse fest, wann die Auktion läuft und wer zuerst ausführen darf, und kann die Beträge verbessern; nichts davon ist hier signiert',
	GrantGasAdjustment:
		'die Beträge ändern sich mit der Basisgebühr, ab {wei} wei, innerhalb der Grenzen oben',
	GrantValidationContract:
		'{address}, vor jeder Ausführung abgefragt: Diese Adresse kann eine Ausführung ablehnen, aber keine Token übertragen',
	GrantSignedTransfer: 'bis zu {amount} des Tokens {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n|one:{n} Byte|other:{n} Bytes}, Funktionsselektor {selector}',
	SafeDataShort: '{n|one:{n} Byte|other:{n} Bytes} (kürzer als ein Selektor)',
	SafeOperationInvalid: '{n}: keine gültige Operation (0 ist CALL, 1 ist DELEGATECALL)',
	WhoeverExecutesIt: 'die ausführende Adresse',
	RefundAtLeastEth:
		'mindestens baseGas × Gaspreis = {wei} wei (sofern die ausführende Adresse diesen Gaspreis zahlt; begrenzt wird er durch ihren eigenen), zuzüglich des bei der Ausführung verbrauchten Gases × Gaspreis, in ETH',
	RefundAtLeastToken:
		'mindestens baseGas × Gaspreis = {n} kleinste Einheiten des Tokens {token}, zuzüglich des bei der Ausführung verbrauchten Gases × Gaspreis (nicht durch den Gaspreis der ausführenden Adresse begrenzt)',
	SafeRefundPaidTo: 'vom Safe gezahlt an {receiver}: {refund}',
	SafePaysRefund:
		'Bei der Ausführung zahlt der Safe aus seinen Mitteln an {receiver}: {refund}; gezahlt wird auch dann, wenn der Aufruf fehlschlägt.',
	SafePaysRefundNamed:
		'Bei der Ausführung zahlt der Safe aus seinen Mitteln an {receiver}: {refund}; gezahlt wird auch dann, wenn der Aufruf fehlschlägt. Der Empfänger ist in der Transaktion festgelegt, die Zahlung geht also dorthin, gleich wer sie ausführt.',
	PaymentsToOthers:
		'{n|one:{n} Position der Gegenleistung geht|other:{n} Positionen der Gegenleistung gehen} an {to} statt an den Ersteller der Order (so sehen Gebühren und Lizenzgebühren aus – aber auch eine Umleitung).',
	RecipientOfItems: '{address} ({n} {n|one:Position|other:Positionen})',
	AllowanceEmptyReturn: 'nicht ermittelt: {token} liefert keinen Genehmigungswert (leere Rückgabe)',
	BatchCall: '{op} an {to}',
	BatchCallWithValue: '{op} an {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, keine Daten',
	BatchCallData: '{call}, {n|one:{n} Byte|other:{n} Bytes} Daten (Selektor {selector})',
	BatchCallDelegate:
		'{call}, {n|one:{n} Byte|other:{n} Bytes} Daten (Selektor {selector}): Der Code von {to} läuft als der Safe selbst (DELEGATECALL), mit voller Kontrolle über den Speicher und die Vermögenswerte des Safe; was sein Selektor in der ABI eines Tokens bedeutet, gilt hier nicht',
	BatchCallDataSays:
		'{call}, {n|one:{n} Byte|other:{n} Bytes} Daten (Selektor {selector}): {effects}',
	SeaportFullOpen: 'nur vollständige Ausführung, jede Adresse kann ausführen',
	SeaportPartialOpen: 'Teilausführung möglich, jede Adresse kann ausführen',
	SeaportFullRestrictedOfferer:
		'nur vollständige Ausführung, eingeschränkt: durch den Ersteller der Order oder mit Zustimmung der Zone (eine Zone kann jeder Adresse zustimmen)',
	SeaportPartialRestrictedOfferer:
		'Teilausführung möglich, eingeschränkt: durch den Ersteller der Order oder mit Zustimmung der Zone (eine Zone kann jeder Adresse zustimmen)',
	SeaportFullRestrictedZone:
		'nur vollständige Ausführung, eingeschränkt: durch die Zone selbst oder mit ihrer Zustimmung, auch Ausführungen durch den Ersteller der Order (eine Zone kann jeder Adresse zustimmen)',
	SeaportPartialRestrictedZone:
		'Teilausführung möglich, eingeschränkt: durch die Zone selbst oder mit ihrer Zustimmung, auch Ausführungen durch den Ersteller der Order (eine Zone kann jeder Adresse zustimmen)',
	SeaportContractOrder: 'Smart-Contract-Order',
	SeaportUnknownOrderType: 'unbekannt',
	SeaportNoConduit: 'keiner: Seaport überträgt die Positionen selbst',
	SeaportThroughConduit: '{key}: Die Positionen werden über diesen Conduit übertragen',
	SeaportItemNative: 'native Währung (ETH bei Ethereum)',
	SeaportItemCriteria: '{standard}, jede ID, die zu einer Kriterien-Root passt',
	SeaportItemUnknown: 'ein unbekannter Positionstyp',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} zu Beginn, gleitend bis {end} am Ende',
	SeaportItem: '{kind}, Token {token}, Betrag {amount}',
	SeaportItemId: '{kind}, Token {token}, ID oder Kriterium {id}, Betrag {amount}',
	SeaportItemTo: '{kind}, Token {token}, Betrag {amount}, an {to}',
	SeaportItemIdTo: '{kind}, Token {token}, ID oder Kriterium {id}, Betrag {amount}, an {to}',
	CowSell: 'Verkauf',
	CowBuy: 'Kauf',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'der Inhaber der Order (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} von {asset}',
	OneInchProceedsMaker: 'der Ersteller der Order (receiver 0)',
	OneInchNeverExpires: 'nie (expiration 0)',
	OneInchAnyoneFills: 'jede Adresse',
	OneInchOnlySuffix: 'nur eine Adresse mit der Endung {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'keine Teilausführungen',
	OneInchMultipleFills: 'mehrfache Ausführung erlaubt',
	OneInchPreInteraction: 'Aufruf vor der Ausführung (pre-interaction)',
	OneInchPostInteraction: 'Aufruf nach der Ausführung (post-interaction)',
	OneInchEpochManager: 'Prüfung durch den Epochen-Manager',
	OneInchHasExtension: 'hat eine Erweiterung',
	OneInchUsesPermit2: 'nutzt Permit2',
	OneInchUnwrapsWeth: 'wandelt WETH in ETH um',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'bleibt im Konto: 1 ETH, das eine andere Adresse an das Konto sendet, ist nach dem Aufruf noch da (per Testaufruf geprüft)',
	EthRefusedByAccount:
		'wird abgelehnt: Eine einfache Übertragung von 1 ETH an das Konto schlägt fehl, sobald es den delegierten Code ausführt (per Testaufruf geprüft)',
	EthForwardedGone:
		'1 ETH, das eine andere Adresse an das Konto sendet, bleibt nicht dort, sobald das Konto den Code von {delegate} ausführt: Es ist aus dem Konto verschwunden. So arbeitet ein sogenannter Sweeper, der Eingänge sofort weiterleitet; wer bestimmt, wohin es geht, erhält alles, was das Konto empfängt (per Testaufruf geprüft).',
	EthForwardedTo:
		'1 ETH, das eine andere Adresse an das Konto sendet, bleibt nicht dort, sobald das Konto den Code von {delegate} ausführt: Es geht an {to}. So arbeitet ein sogenannter Sweeper, der Eingänge sofort weiterleitet; wer bestimmt, wohin es geht, erhält alles, was das Konto empfängt (per Testaufruf geprüft).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'eine andere Adresse',
	TokensLeaveAccount:
		'Angenommen, das Konto hält etwas USDC, USDT und WETH: Sobald es den Code von {delegate} ausführt, fließen bei Aufrufen durch {callers} diese Token aus dem Konto ab: {symbols}. Was das Konto hält, lässt sich also ohne seinen Schlüssel abziehen (per Testaufruf geprüft).',
	ControllerNamedByCode:
		'{controller}, eine Adresse, die der Code von {delegate} nennt, hat das Konto über {through} ETH senden lassen, ohne Signatur des Kontos: Sobald das Konto den Code von {delegate} ausführt, verfügt, wer diese Adresse kontrolliert, über alles, was das Konto hält (per Testaufruf geprüft).',
	ControllerIsOwner:
		'{controller}, die Adresse, die das Konto als seinen Inhaber nennt, hat das Konto über {through} ETH senden lassen, ohne Signatur des Kontos: Sobald das Konto den Code von {delegate} ausführt, verfügt, wer diese Adresse kontrolliert, über alles, was das Konto hält (per Testaufruf geprüft).',
	OrdersRefused:
		'abgelehnt: Fordert eine Adresse, die nicht das Konto ist, das Konto über {tried} auf, ihr 1 wei zu senden, tut es das nicht (per Testaufruf geprüft; andere Funktionen und Aufrufer wurden nicht getestet)',
	OrdersRefusedNamed:
		'abgelehnt: Fordert eine Adresse, die nicht das Konto ist, das Konto über {tried} auf, ihr 1 wei zu senden, tut es das nicht; auch nicht für {n|one:die eine Adresse|other:die insgesamt {n} Adressen}, die der delegierte Code nennt (per Testaufruf geprüft; andere Funktionen und Aufrufer wurden nicht getestet)',
	AnyoneMakesSend:
		'Eine Adresse, die nicht das Konto ist, hat es ohne Schlüssel oder Signatur über {through} ETH senden lassen: Sobald das Konto an {delegate} delegiert ist, kann jede beliebige Adresse die Vermögenswerte des Kontos an sich nehmen (per Testaufruf geprüft).',
	BatchChangesSafe:
		'{n|one:Ein Aufruf im Bündel geht|other:Aufrufe im Bündel gehen} an eigene Funktionen des Safe ({names}): {n|one:Dieser Aufruf ändert|other:Diese Aufrufe ändern}, wer den Safe kontrolliert oder was für ihn handeln darf.'
} satisfies Partial<Record<MsgKey, Template>>;

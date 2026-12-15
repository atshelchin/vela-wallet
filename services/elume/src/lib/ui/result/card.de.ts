/**
 * Die Wörter der Karte auf Deutsch (Vorlagen; `card.ts` bindet sie). Zeilenbezeichnungen sind
 * kurz (eine Zeile bei 360 px), Kartentitel nennen die Handlung der Anfrage im Infinitiv
 * („Genehmigen“, „Widerrufen“), nie einen Rat. Ein eingesetzter Wert wird nie gebeugt: Ein
 * deutsches Nomen davor trägt den Fall („des Tokens {token}“, „an die Adresse {value}“).
 * Datei des Autors der deutschen Lokalisierung (docs/locales.md).
 */
import type { CardTemplates } from './card.ts';

export const CARD_DE = {
	titleAs: {
		RunCodeAs:
			'{safe|true:Code im Namen des Safe ausführen|false:Code im Namen dieses Kontos ausführen}',
		CallAs: '{safe|true:Im Namen des Safe aufrufen|false:Im Namen dieses Kontos aufrufen}'
	},
	payments: '{n} {n|one:Zahlung|other:Zahlungen}',
	total: 'gesamt',
	gives: '{some|true:Gibt {n} {n|one:Position|other:Positionen}:|false:Gibt:}',
	gets: 'Erhält',
	moreGroups:
		'{tokens|true:+{n} {n|one:weiterer Token|other:weitere Token}|false:+{n} weitere {n|one:Sammlung|other:Sammlungen}}',
	details: 'einzeln',
	less: 'weniger',
	// Das Nomen der Zeile zuerst, wessen es ist, im Genitiv dahinter: „Inhaber des Safe“.
	whose:
		'{whose|safe:{slot^} des Safe|you:{@who|signer:{slot^} Ihres Kontos|observer:{slot^} des Kontos des Absenders}|other:{slot^} des Kontos {short}}',
	byEvent: 'Laut dem Event, das der Smart Contract ausgelöst hat: ',
	agrees: 'Wie bei „Inhalt“ oben',
	agreesLead: 'Der Durchlauf zeigt, was in der ersten Zeile steht',
	deadlinePassed: 'dieser Zeitpunkt ist bereits vorbei',
	signInNoExpiry: 'die Nachricht nennt keine Ablaufzeit: Nichts darin beendet diese Anmeldung',
	otherLoses: 'In der Wiederholung verliert {account}:',
	notExecuted: 'Nicht ermittelt: Dieser Aufruf wurde nicht ausgeführt (siehe Schritt ②)',
	cannotSend:
		'So, wie sie ist, lehnt ein Knoten diese Transaktion ab, bevor er sie ausführt: Sie kann nicht gesendet werden und kostet keine Gebühr.',
	walletAmount: 'Betrag',
	walletToken: 'Token-Smart-Contract',
	messageFrame:
		'Die zu signierende Nachricht, so wie die Anfrage sie schreibt (nicht in Elumes Worten):',
	hiddenChars:
		'Diese Nachricht enthält versteckte oder die Schreibrichtung ändernde Zeichen, unten als \\u…-Escapes dargestellt.',
	signInDomain:
		'der Name der Website ist nur das, was die Nachricht angibt: Elume kann nicht sehen, welche Website fragt (Ihre Wallet schon)',
	failsReason: 'Schlägt fehl: Grund laut Smart Contract',
	argCount: '{n} {n|one:Argument|other:Argumente} ›',
	// Nach dem Gegenstand der Zeile („Inhaber des Safe“): ein Doppelpunkt, dann was mit ihm geschieht.
	change: {
		add: ': {value} kommt hinzu',
		remove: ': {value} wird entfernt',
		grant: ': an die Adresse {value} erteilt',
		revoke: ': der Adresse {value} entzogen',
		change: {
			both: ': ändert sich von {before} auf {after}',
			after: ': wird zu {after}',
			before: ': nicht mehr {before}',
			none: ': ändert sich'
		},
		transfer: {
			both: ': geht von der Adresse {before} an die Adresse {after}',
			after: ': geht an die Adresse {after}',
			before: ': gehört nicht mehr der Adresse {before}',
			none: ': wechselt'
		}
	},
	delegate: 'Delegiert an',
	moreTokens: '+{n} {n|one:weiterer Token|other:weitere Token}',
	moreMembers: '{n} weitere',
	balanceUnread: 'Guthaben des Tokens {token} konnte nicht gelesen werden',
	notObserved: 'in der Simulation nicht zu sehen',
	observed: 'die Simulation zeigt {amount}',
	firstSeen: 'erstmals vor {n} {n|one:Block|other:Blöcken} gesehen · Erstellung nicht gefunden',
	title: {
		AuthorizeTransfer: 'Übertragung autorisieren',
		CancelAuthorization: 'Übertragungsautorisierung annullieren',
		SignForContract: 'Für einen Smart Contract signieren',
		ApproveSafeMessage: 'Safe-Nachricht bestätigen',
		AllowUnlimited: 'Genehmigen',
		AllowUpTo: 'Genehmigen',
		AllowAll: 'Ganze Sammlung genehmigen',
		AllowOnce: 'Einmal genehmigen',
		AllowMany: 'Genehmigen',
		AllowManyUnlimited: 'Genehmigen',
		Revoke: 'Widerrufen',
		SendAsset: 'Senden',
		SendMany: 'Senden',
		ReceiveAsset: 'Empfangen',
		Swap: 'Tauschen',
		Order: 'Order signieren',
		OrderMany: 'Order signieren',
		HandControl: 'Kontrolle übergeben',
		NameDelegate: 'Delegierten ernennen',
		DelegateAccount: 'Konto delegieren',
		RunCodeAs:
			'{@who|signer:Code in Ihrem Namen ausführen|observer:Code im Namen des Absenders ausführen}',
		CallAs: '{@who|signer:In Ihrem Namen aufrufen|observer:Im Namen des Absenders aufrufen}',
		CallFunction: 'Smart-Contract-Aufruf',
		CallUnknown: 'Smart-Contract-Aufruf',
		Deploy: 'Smart Contract bereitstellen',
		SignIn: 'Mit Wallet anmelden',
		SignMessage: 'Nachricht signieren',
		SignRawHash: 'Roh-Hash signieren',
		Hook: 'Hook',
		Unclear: 'Nicht eingeordnet',
		DescribedCall: 'Smart-Contract-Aufruf'
	},
	unlimited: 'unbegrenzt',
	labels: {
		content: 'Inhalt',
		party: 'Gegenüber',
		sim: '{@who|signer:Simulation|observer:Wiederholt}',
		later: 'Danach'
	},
	role: {
		Spender: 'Berechtigt',
		Operator: 'Operator',
		Recipient: 'Empfänger',
		Via: 'Über',
		Site: 'Website',
		contract: 'Smart Contract',
		to: 'An'
	},
	sender: { signer: '{@who|signer:Ihr Konto|observer:Absender}', smartAccount: 'Smart-Konto' },
	noSender: {
		signer:
			'{@who|signer:Die Anfrage nennt keinen Unterzeichner|observer:Die Anfrage nennt keinen Absender}',
		smartAccount: 'Die Anfrage nennt kein Smart-Konto'
	},
	unknownCall: 'eine nicht erkannte Funktion',
	identifying: 'Wird ermittelt…',
	call: 'Aufruf von {fn}',
	batchTitle: '{n} {n|one:Aufruf|other:Aufrufe, in dieser Reihenfolge}',
	callN: 'Aufruf {n}',
	you: '{@who|signer:Sie|observer:Absender}',
	expired: 'abgelaufen seit {time}',
	neverExpires: 'läuft nie ab',
	until: 'bis {time}',
	// Die Adresse steht in der Verbklammer: „führt … den Code von 0x… aus“.
	delegationStays: [
		'Der Aufruf schlägt fehl, die Delegierung wird aber trotzdem wirksam: Das Konto führt ab dann den Code von',
		' aus',
		'Der Aufruf schlägt fehl, die Delegierung wird aber trotzdem wirksam: Ab dann führt das Konto den Code der Adresse aus, an die es delegiert'
	],
	callPlain: 'Aufruf',
	authored: 'eigener Wortlaut des Herausgebers der Beschreibung',
	callAccount: '{named|true:Smart-Konto aufrufen: {fn}|false:Smart-Konto aufrufen}',
	claimMark: 'eigene Angabe',
	claimTitle: 'das eigene Symbol des Tokens (sein symbol()), nicht das einer Liste',
	claimSay:
		'Eigene Angabe: Der Smart Contract des Tokens nennt dieses Symbol selbst (sein symbol()); keine der abgefragten Listen führt diese Adresse. Jeder Smart Contract kann sich so nennen.',
	implementationPoint:
		'Bei der Ausführung wird die Implementierung von {account} auf {implementation} umgestellt: Ab dann läuft dieser Code als das Konto und kontrolliert es, samt allem, was darin liegt.',
	signerDelegated: [
		'{@who|signer:Ihr Konto führt derzeit den Code von|observer:Das Konto des Absenders führt derzeit den Code von}',
		' aus (eine EIP-7702-Delegierung)'
	],
	failFee:
		'{@who|signer:Wird die Transaktion trotzdem gesendet, schlägt sie fehl, und die Netzwerkgebühr fällt dennoch an|observer:Eine neue Transaktion mit diesem Aufruf würde fehlschlagen, und die Netzwerkgebühr fiele trotzdem an}',
	lowBitsYou:
		'{@who|signer:Sie (die letzten 20 Byte dieser Zahl sind Ihre Adresse)|observer:der Absender (die letzten 20 Byte dieser Zahl sind dessen Adresse)}',
	amountPending: 'Betrag offen: Welcher Token es ist, hängt vom Netzwerk ab',
	refusedUndetermined:
		'Nicht ermittelt: Die Simulation hat diese Anfrage abgelehnt, und was nach der Ablehnung lief, zählt nicht',
	precompile:
		'{address} ist der Precompile {name}: Dort läuft eingebauter Code, und dort kann nie anderer Code bereitgestellt werden',
	laterNoCodeAt:
		'hat auf dieser Chain im gelesenen Block keinen Code. Ein Konto ohne Code kann diese Genehmigung trotzdem nutzen, wenn jemand den privaten Schlüssel dazu besitzt, und dort kann später Code bereitgestellt werden',
	unresolved: 'Einheiten nicht ermittelt · Rohwert {raw}',
	fieldWarning:
		'{kind|Other:Hinweis der Beschreibung: {code}|UnknownAddress:Der Name der Adresse wurde nicht aufgelöst|UnknownToken:Der Token wurde nicht erkannt|UnknownChain:Die Chain wurde nicht erkannt|UnknownEncoding:Die Kodierung wurde nicht erkannt|UnknownNftCollection:Die NFT-Sammlung wurde nicht erkannt|UnknownBlock:Der Block wurde nicht erkannt|other:{raw}}',
	laterNoCode:
		'Eine Adresse, die diese Genehmigung nennt, hat auf dieser Chain im gelesenen Block keinen Code. Ein Konto ohne Code kann diese Genehmigung trotzdem nutzen, wenn jemand den privaten Schlüssel dazu besitzt, und dort kann später Code bereitgestellt werden',
	cleaning: {
		removed: 'versteckte oder richtungsändernde Zeichen entfernt: {chars}',
		cut: 'gekürzt, ursprünglich {n} Zeichen',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;

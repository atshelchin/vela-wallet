/**
 * Die Erläuterung einer Aussage auf Deutsch (Vorlagen; `details.ts` wählt jeden Satz mit demselben
 * sprachneutralen Code für jede Sprache und füllt ihn). `fixed` ist nach dem englischen Titel des
 * Kerns geordnet. Ein eingesetzter Wert wird nie gebeugt: Ein deutsches Nomen davor trägt den Fall
 * („in Block {block}“, „die Zone {zone}“, „der Safe {safe}“); vor einem Wert steht nie ein Artikel
 * allein. „Sie“ steht nie am Satzanfang für etwas anderes als die Leserin oder den Leser: Die
 * Autorisierung, die Nachricht, die Order wird beim Namen genannt. Datei des Autors der deutschen
 * Lokalisierung (docs/locales.md).
 */
import type { DetailsText } from './details.ts';

export const DETAILS_DE = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Code',
		Nonce: 'Nonce',
		Balance: 'Guthaben in nativer Währung',
		Name: 'Name',
		Creation: 'Erstellt',
		Age: 'Alter',
		Deployer: 'Bereitgestellt von',
		Transactions: 'Transaktionen',
		FirstTransaction: 'Erste Transaktion',
		Tokens: 'Token-Bestand',
		ExplorerMark: 'Explorer-Markierung',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{n|one:{n} kleinste Einheit|other:{n} kleinste Einheiten} des Tokens {token}',
	channelToday: ' (heutiger Stand der Quelle)',
	profile: {
		delegated: 'führt den Code von {delegate} aus (EIP-7702-Delegierung)',
		contract: 'ein Smart Contract ({bytes} Bytes Code)',
		account: 'in diesem Block kein Code: ein Konto',
		nonceContract:
			'{n} (bei einem Smart Contract: die Zahl der von ihm erstellten Smart Contracts plus eins)',
		nonceAccount: '{n|one:{n} gesendete Transaktion|other:{n} gesendete Transaktionen}',
		creationTx: 'in der Transaktion {hash}',
		creationBlock: 'Block {block}',
		creationCalled: 'eine Transaktion an die Adresse {address}',
		age: 'erstellt {days|one:{days} Tag|other:{days} Tage} ({blocks|one:{blocks} Block|other:{blocks} Blöcke}) vor Block {block}',
		deployer: 'die Erstellungstransaktion kam von der Adresse {address}',
		transactionsAtLeast: '{n} oder mehr (erste Seite von Blockscout)',
		noFirstTransaction: 'keine aufgeführt',
		firstTransaction: '{hash}{inBlock|true: in Block {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'keine ERC-20-Token aufgeführt',
		moreTokens: ' und weitere',
		goplusSource: ' (data_source: {sources})',
		goplusNoFlag:
			'In der Antwort von GoPlus ist für diese Adresse keines seiner Markierungsfelder gesetzt; GoPlus markiert nur Adressen, zu denen es einen Eintrag hat',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus antwortet: {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} unbekannt: {why}',
		deployerOf: 'bereitstellende Adresse {address}: '
	},
	refusal: {
		UsageLimit: 'Nutzungslimit erreicht',
		MethodNotOffered: 'bietet die Methode nicht an',
		StatePruned: 'Zustand nicht mehr vorhanden (pruned)',
		AnswerTooLarge: 'Antwort zu groß',
		Timeout: 'Zeitüberschreitung',
		Other: 'abgelehnt'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} hat wörtlich geantwortet{coded|true: (Fehlercode {code})|false:}: „{message}“',
	SignInUriHost:
		'Die Nachricht nennt {domain} als Website, und ihre URI {uri} liegt auf {host}: Die Anmeldung gilt für eine Sitzung bei {host}, nicht bei {domain}.',
	SignInResourceHosts:
		'Neben ihrer Domain {domain} gewährt die Nachricht Zugriff auf Ressourcen auf {hosts}.',
	SignInNoExpiry:
		'Die Nachricht nennt keine Ablaufzeit (Expiration Time), daher hat die Sitzung, die sie startet, kein angegebenes Ende.',
	SignInLongExpiryFromBlock:
		'Die Nachricht nennt keine Ausstellungszeit (Issued At); gerechnet ab dem gelesenen Block {block}{dated|true: ({time})|false:}, ist ihr Ablaufzeitpunkt {expires}: Die damit angemeldete Sitzung kann ein Jahr oder länger gültig bleiben.',
	SignInLongExpiry:
		'Ausstellung: {issued}; Ablauf: {expires}. Die damit angemeldete Sitzung kann ein Jahr oder länger gültig bleiben.',
	TypedDataOtherChain:
		'Die Anfrage nennt neben der strukturierten Nachricht die Chain {request}; die Domain der Nachricht nennt die Chain {domain}. Die Signatur wird auf der Chain {domain} geprüft, unabhängig davon, mit welcher Chain die Wallet gerade verbunden ist.',
	PastDeadline:
		'{forToken|true:Für den Token {token} liegt der Zeitpunkt {deadline} vor dem Zeitpunkt von Block {block} ({blockTime}).|false:Der Zeitpunkt {deadline} liegt vor dem Zeitpunkt von Block {block} ({blockTime}).}',
	DelegatecallTargets:
		'Das Bündel führt DELEGATECALL auf {targets} aus: Dieser Code läuft als der Safe selbst, mit Kontrolle über dessen Speicher und Vermögenswerte.',
	InitCode: 'Der Init-Code der Smart-Contract-Erstellung, {bytes} Bytes.',
	NoDatabaseNameFits:
		'Die Signaturdatenbank hat {n|one:einen Namen|other:{n} Namen} für {selector}, aber keinen, dessen Argumente zur Länge der Aufrufdaten passen: Die Funktion ist nicht erkannt.',
	ZoneWithoutCode: 'Die Zone {zone} der Order hat in Block {block} keinen Code.',
	ZoneSeaport11:
		'{head} Nach dem veröffentlichten Code von Seaport 1.1 muss die Zone einer eingeschränkten Order jedem Ausführenden außer dem Ersteller der Order und der Zone selbst zustimmen; ein Konto ohne Code stimmt niemandem zu, daher können nur der Ersteller der Order oder der Inhaber des privaten Schlüssels der Zone die Order ausführen (bis dort Code bereitgestellt wird).',
	ZoneSeaport:
		'{head} Nach dem veröffentlichten Code von Seaport {version} muss die Zone einer eingeschränkten Order jeder Ausführung zustimmen, die sie nicht selbst sendet, auch der des Erstellers der Order; ein Konto ohne Code stimmt keiner zu, daher kann nur, wer den Schlüssel der Zone hält und als Zone sendet, die Order ausführen (bis dort Code bereitgestellt wird).',
	AllowanceAtBlock:
		'In Block {block} beträgt die Genehmigung beim Token {token} {amount} kleinste Einheiten (berechtigt: {spender}){expires|true:, Ablauf: {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'Die Quelle hat heute geantwortet; Elume hat den angefragten Block gelesen.',
		BothNow: 'Beide geben den aktuellen Stand wieder.',
		Unknown: ''
	},
	proxyNone: 'keine',
	ProxyReadingsDisagree:
		'{channel} gibt als Art des Proxys {kind} an, mit der Implementierung {implementations}; Elume hat {own} gelesen{atBlock|true: (Block {block})|false:}. {when}',
	earlierWhat:
		' ({accounts|one:{accounts} Konto|other:{accounts} Konten}, {slots|one:{slots} Speicherslot|other:{slots} Speicherslots})',
	EarlierApplied:
		'{n|one:Die vorherige Transaktion in Block {block} ist berücksichtigt|other:Die vorherigen {n} Transaktionen in Block {block} sind berücksichtigt}{what}.',
	EarlierNotApplied:
		'{n|one:Die vorherige Transaktion in Block {block} ist nicht berücksichtigt.|other:Die vorherigen {n} Transaktionen in Block {block} sind nicht berücksichtigt.}{why|refused: {refused}|node: Die Knoten haben wörtlich geantwortet: „{node}“|other:}',
	AuthorizationAllChains:
		'Die chainId dieser Autorisierung ist 0: Die Autorisierung gilt daher auf jeder Chain und delegiert das Konto auf jeder davon an den Code von {delegate}.',
	nonceAt: ' (Block {block})',
	nonceOnChain:
		' Das gilt auf der Chain {chain}; die Autorisierung ist auf jeder Chain gültig, und auf einer anderen Chain kann es anders aussehen.',
	nonceStanding: {
		AlreadyUsed:
			'Die Nonce der Autorisierung ist {signed}; die Nonce des Kontos{atBlock|true:{at}|false:} ist {current}: bereits verbraucht, die Autorisierung wird nicht wirksam.',
		UsableNow:
			'Die Nonce der Autorisierung ist {signed}, gleich der Nonce des Kontos{atBlock|true:{at}|false:}: Die Autorisierung kann jetzt wirksam werden, wenn jemand anderes sie sendet.',
		UsableInOwnTransaction:
			'Die Nonce der Autorisierung ist {signed}, eins höher als die Nonce des Kontos{at}, die bei {current} liegt: Die Autorisierung kann in einer Transaktion wirksam werden, die das Konto selbst sendet.',
		LaterNonce:
			'Die Nonce der Autorisierung ist {signed}, höher als die Nonce des Kontos{at}, die bei {current} liegt: Die Autorisierung kann erst wirksam werden, wenn die Nonces davor verbraucht sind.',
		NotDetermined:
			'Die Nonce der Autorisierung ist {signed}; die Nonce des Kontos ist nicht ermittelt (der Unterzeichner ist unbekannt, oder die Nonce des Kontos wurde nicht gelesen), daher ist nicht bekannt, ob die Autorisierung wirksam werden kann.'
	},
	DelegationAssumed:
		'Die Anfrage wird so gelesen, als führte das Konto den Code von {delegate} aus (angenommen, nicht gelesen).',
	OtherEvents:
		'{n|one:{n} Log-Eintrag ist kein Standard-Event eines Tokens; was er melden mag, wird nicht angezeigt.|other:{n} Log-Einträge sind keine Standard-Events eines Tokens; was sie melden mögen, wird nicht angezeigt.}',
	RegistryUnread:
		'Das ERC-7730-Register konnte nicht gelesen werden ({reason}): Nichts hier wird so dargestellt, wie eine Beschreibung es vorsieht.',
	envOwnHeader: 'Zeit, Coinbase und Zufallswert des Blocks stammen aus seinem eigenen Header',
	envShifted:
		'Zeit (+{seconds} s), Coinbase und Zufallswert des Blocks stammen aus dem Block, in dem der Zustand gelesen wurde',
	envEthereums: ' (die von Ethereum; die eigenen Regeln der Chain {chain} können abweichen)',
	RunEnvironment:
		'Es wird keine Gasgebühr berechnet (GASPRICE und BASEFEE ergeben 0), bei der echten Anfrage fällt also zusätzlich die Gasgebühr an; die Nonce des Kontos des Absenders wird nicht geprüft; {header}. Regeln: {rules}{other}.',
	ordersNamed:
		', ebenso wenig {n|one:die eine vom Code des Delegierungsziels genannte Adresse|other:die vom Code des Delegierungsziels genannten {n} Adressen}',
	OrdersRefused:
		'Abgelehnt: Bittet eine Adresse, die nicht das Konto selbst ist, über {tried} darum, ihr 1 wei zu senden, tut das Konto das nicht (per Testaufruf geprüft; andere Funktionen und Aufrufer wurden nicht getestet{named}).',
	Precompile:
		'{address} ist ein Precompile ({name}): Dort läuft eingebauter Code, dort kann nichts bereitgestellt werden, und dorthin gesendete Werte lassen sich nicht zurückholen.',
	NoCodeAt: '{role^} {address} hat in Block {block} keinen Code.',
	signerIsSender: ', der Absender',
	signerNotSender:
		', nicht der Absender: Die Autorisierung delegiert dieses Konto, nicht das des Absenders',
	signerForm: {
		YParity: '',
		LegacyV: ' (mit dem alten v = {v} angegeben, gelesen als Parität v − 27)',
		HighS:
			' (das s der Signatur liegt in der oberen Hälfte: so wie geschrieben abgelehnt, aber gültig, sobald s in die niedrige Form umgerechnet wird)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'Autorisierung {index} ist mit einem hohen s-Wert signiert. Das Protokoll lehnt die Autorisierung so wie geschrieben ab (EIP-2), aber wer sie besitzt, kann s in die niedrige Form umrechnen, und das ergibt eine gültige Autorisierung von {signer}: Die Delegierung kann trotzdem folgen.{given|true: In dieser Transaktion ist sie so wie geschrieben angegeben, daher wird sie hier übersprungen.|false:}',
	SafeSignsMessage:
		'Bei Ausführung markiert der Safe {safe} eine Nachricht von {bytes} Bytes (SafeMessage-Hash {hash}) als signiert: Ab dann akzeptiert seine ERC-1271-Prüfung diese Nachricht als Signatur des Safe, ohne dass ein Inhaber erneut signiert.{mayBeHash|true: Die Nachricht ist 32 Bytes lang und kann daher der Hash beliebiger Daten sein; was der Safe akzeptiert, lässt sich aus ihr nicht ablesen.|false:}',
	TrailingBytes:
		'{bytes} Bytes der Aufrufdaten folgen nach allen angezeigten Argumenten: Der Code an der Adresse kann sie lesen, und nichts hier zeigt, was sie enthalten.',
	DutchAuctionAt:
		'{now} zum Zeitpunkt von Block {block}{dated|true: ({time})|false:}; der Betrag bewegt sich von {startAmount} zum Zeitpunkt {start} bis {endAmount} zum Zeitpunkt {end}{zero|true:, dann ist er null|false:}.',
	DutchAuction:
		'Position {item} der Gegenleistung fällt zwischen {start} und {end} von {startAmount} auf {endAmount}{zero|true:: Wird die Order kurz vor dem Ende ausgeführt, zahlt diese Position (fast) nichts|false:}.',
	proceedsNone: '{@who|signer:Sie erhalten nichts davon|observer:der Absender erhält nichts davon}',
	proceedsSome:
		'{@who|signer:Sie erhalten mindestens {amount}|observer:der Absender erhält mindestens {amount}}',
	proceedsEach:
		'mindestens {other} geht an {recipient}, also {share} dessen, was die Order in diesem Token auszahlt ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1 % oder weniger, der Rest geht an {@who|signer:Sie|observer:den Absender} – also eine Gebühr, kein Anteil am Erlös.',
	SignerDelegated:
		'{account} führt{atBlock|true: in Block {block}|false:} den Code von {delegate} aus.',
	readHash: ' ({hash})',
	readChain: ' auf der Chain {chain}',
	ReadAtFirst:
		'Block {block}{h}{chain}, der Vorgängerblock des Blocks von Transaktion {tx}: der Zustand, von dem die Simulation ausgeht (die Transaktion ist die erste ihres Blocks).',
	ReadAtApplied:
		'Unmittelbar vor Transaktion {tx} (Index {position} in Block {next}){chain}: der Zustand nach Block {block}, einschließlich der früheren Transaktionen des Blocks.',
	ReadAtNotApplied:
		'Der Zustand nach Block {block}{h}{chain}, nicht unmittelbar vor Transaktion {tx} (Index {position} in Block {next}): {indexed|true:{index|one:Die vorherige Transaktion in diesem Block ist|other:Die vorherigen {index} Transaktionen in diesem Block sind}|false:Die vorherigen Transaktionen in diesem Block sind} nicht berücksichtigt.',
	ReadAt: 'Block {block}{h}{chain}{latest|true:, der neueste beim Start der Prüfung|false:}',
	channel: {
		SaysVerified: 'meldet: verifiziert{said|true: ({text})|false:}',
		NotVerified: 'nicht verifiziert',
		NoAnswer: 'keine verwertbare Antwort{said|true: ({text})|false:}',
		NotForThisChain: 'deckt diese Chain nicht ab',
		NotAsked: 'nicht abgefragt'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} bei {channel}, {language}, Compiler {compiler}{today}',
	calledWhose: { implementation: 'der Implementierung', contract: 'des Smart Contracts' },
	// Steht als Subjekt („was die Quelle angibt“, „so wie die Quelle sie liefert“).
	channelUnnamed: 'die Quelle',
	CalledReproduced: '{signature} (hier aus der reproduzierten ABI {whose} gehasht)',
	CalledFunction:
		'{signature}, aus der ABI {whose}. Der Hash der Signatur ergibt zwar {selector}, aber die ABI, aus der sie stammt, beruht darauf, was {channel} angibt, und wurde hier nicht reproduziert.',
	DecodedReproduced:
		'hier dekodiert mit der ABI des Quellcodes, der den Code on-chain reproduziert (Namen aus diesem Quellcode)',
	Decoded:
		'Hier dekodiert mit der ABI, so wie {channel} sie liefert; diese ABI wurde hier nicht reproduziert: Typen und Namen der Parameter sind eine Angabe dieser Quelle.',
	fixed: {
		'No verified sources':
			'Keine Quelle, die geantwortet hat, liefert Quellcode zu diesem Code; was er tut, lässt sich daher nicht nachlesen.',
		'What a simulation cannot promise':
			'Die Chain kann sich ändern, bevor die Anfrage aufgenommen wird (Guthaben, Kurse, Genehmigungen, andere Transaktionen, die vorher aufgenommen werden); das Ergebnis kann daher abweichen, selbst wenn jede Zahl oben für den simulierten Zustand exakt ist.',
		"Events are the tokens' own account":
			'Token-Events löst jeweils der Smart Contract des Tokens selbst aus, und auch balanceOf, symbol() und decimals() sind sein eigener Code: Ein Smart Contract kann beliebige Events auslösen und beliebig antworten. Änderungen in nativer Währung stammen aus dem simulierten Zustand selbst.',
		'Upgradeable proxy':
			'Welcher Code ausgeführt wird, legt der Proxy fest; wer den Proxy kontrolliert, kann ihn daher jederzeit auf anderen Code umstellen. Das Folgende beschreibt den Code, wie er jetzt ist.',
		'Delegates the account (EIP-7702)':
			'Die Transaktion enthält EIP-7702-Autorisierungen: Jede, die das Protokoll anwendet, setzt den Code des Kontos ihres Unterzeichners auf den genannten Smart Contract, der dann über alles verfügt, was dieses Konto hält. Ob jede einzelne angewendet wird, steht jeweils dabei.',
		'What the signed authorization does':
			'Signiert ist dieses Tupel eine Erlaubnis, die jeder, der es besitzt, in eine EIP-7702-Transaktion (Typ 4) aufnehmen kann, gesendet von einem beliebigen Konto: Das Protokoll setzt dann den Code des Kontos des Unterzeichners auf den des Delegierungsziels, und dieser Code verfügt über alles, was das Konto hält, bis eine andere Autorisierung ihn ersetzt.',
		'Transaction type: not stated':
			'Weder Typ noch typspezifische Felder angegeben: Die Wallet entscheidet.',
		'Names shown for addresses':
			'Namen und Symbole von Token stammen aus den Smart Contracts der Token selbst, ENS-Namen aus Reverse-Einträgen, die in Vorwärtsrichtung geprüft werden: Ein Smart Contract kann sich beliebig nennen. Neben jedem Namen steht die Adresse.',
		'What the items are worth':
			'Preise sind hier nicht bekannt: Vergleichen Sie, was die Order gibt, mit dem, was an den Ersteller der Order zurückgeht.',
		'Who the spender is':
			'Ob die berechtigte Adresse ein bekannter Smart Contract oder das Konto einer Person ist, wird hier nicht geprüft.',
		'What accepts this signature':
			'Eine Signatur einer Nachricht prüft der Code oder Dienst, dem sie übergeben wird; die Anfrage sagt nicht, welcher, daher ist nicht ermittelt, als was sie akzeptiert wird.',
		'Where this signature is used':
			'Nichts in der Signatur einer Nachricht bindet sie an eine Website, einen Smart Contract oder eine Chain, es sei denn, ihr Text tut es; wo sie verwendet wird, ist aus der Anfrage nicht ermittelt.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'Die erste Zeile hat das Anmeldeformat. Die darin genannte Domain wurde nicht mit der Website abgeglichen, die die Signatur anfordert, und der Rest der Nachricht wurde nicht ausgewertet.'
	}
} satisfies DetailsText;

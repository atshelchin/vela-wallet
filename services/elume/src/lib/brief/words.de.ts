/**
 * Der einfache Modus auf Deutsch: jeder Satz, jede Bildunterschrift und jede Bedingung als Vorlage
 * (src/lib/locale/text/template.ts), ausgewählt und befüllt von `variants.ts`. Ein Perspektiv-Selektor
 * (`{@who|signer:…|observer:…}`) spricht die Person an, die gleich signiert, oder sagt etwas über eine
 * bereits gesendete Transaktion (dann im Perfekt: „Diese Transaktion hat … erlaubt“).
 *
 * Wie hier Sätze gebaut werden. `variants.ts` setzt Wendungen dieser Tabelle in andere Sätze ein
 * (Vermögenswert, Konto, Gegenüber), und der aufnehmende Satz bestimmt den Fall. Deshalb:
 * - Eine Partei (Adresse, Name) steht immer hinter einem deutschen Nomen, das Artikel und Fall trägt:
 *   „der Adresse {whom}“, „an die Adresse {to}“, „die Adresse {spender} kann …“; `noone` ist eine
 *   Klammer, die hinter jedem solchen Nomen in jedem Fall passt.
 * - Konten und Vermögenswerte sind Wendungen, deren Nominativ und Akkusativ gleich lauten („Ihr
 *   Konto“, „das Konto des Absenders“, „dieses Safe-Konto“, „Safe 0x…“, „Ihre USDT“, „Token des Smart
 *   Contracts 0x…“). Sie stehen nur als Subjekt, als Akkusativobjekt, nach „für“/„über“/„als“ oder nach
 *   einem Doppelpunkt, nie nach einer Präposition mit Dativ.
 * - Wessen Vermögenswerte es sind, sagt eine Präpositionalgruppe („aus Ihrem Konto“, „aus dem Konto des
 *   Absenders“) oder eine Klammer („(Konto: Safe 0x…)“), die vom Fall unabhängig ist. Nie „sein“ oder
 *   „ihr“ für einen Dritten.
 * - unbegrenzt heißt hier immer: ohne Betragsgrenze („in unbegrenzter Höhe“), nie zeitlich unbegrenzt.
 *   „bis“ (until) schließt ein, „vor“ (before) nicht, wie im Englischen.
 */
import type { BriefTemplates } from './templates.ts';

export const BRIEF_DE = {
	w: {
		noone: '(in dieser Zeile nicht genannt, siehe Schritt ①)',
		tokens: 'Token',
		you: '{@who|signer:Sie|observer:der Absender}',
		yourAccount: '{@who|signer:Ihr Konto|observer:das Konto des Absenders}',
		balanceAt:
			'{@who|signer:{all|true:alle |false:}Token mit der Smart-Contract-Adresse {at} {owned|true:(Konto: {owner})|false:aus Ihrem Konto}|observer:{all|true:alle |false:}Token mit der Smart-Contract-Adresse {at} {owned|true:(Konto: {owner})|false:aus dem Konto des Absenders}}',
		assets: 'Vermögenswerte',
		thisAccount: '{safe|true:dieses Safe-Konto|false:dieses Konto}',
		nativeNote: 'native Währung: die eigene Währung dieses Netzwerks (kein Netzwerk festgelegt)',
		prose: '{text} (Original, Englisch)',
		sep: ' · ',
		contains: 'Was die Anfrage enthält (nichts davon geschieht):',
		notHappening: 'was die Anfrage zu tun versucht; in dieser Simulation geschieht es nicht',
		customError: 'benutzerdefinierter Fehler {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff:
			'{wei|true:{units} wei|false:{units|one:{units} kleinste Einheit|other:{units} kleinste Einheiten}} {less|true:weniger|false:mehr}',
		callIndex: 'Aufruf {n}',
		verbatim: '{text} (Wortlaut von Elume)',
		owned: '{asset} (Konto: {owner})',
		yours: '{@who|signer:Ihre {asset}|observer:{asset} aus dem Konto des Absenders}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} (in kleinsten Einheiten{hasAsset|true: von {asset}|false:})',
		unlimited: 'unbegrenzt',
		safe: 'Safe {address}',
		tokenPending: 'Token (Name wird geladen)',
		tokenAt: 'Token mit der Smart-Contract-Adresse {address}',
		tokensAt: 'Token mit der Smart-Contract-Adresse {address}',
		describedBy:
			'laut ERC-7730-Beschreibung{via|true: für die Implementierung, die dieser Proxy ausführt|false:}, veröffentlicht von {hasOwner|true:{owner}|false:einem nicht genannten Herausgeber} · {attested|true:attestiert|false:nicht attestiert}',
		field: '{label}: {value}',
		unresolved: 'Einheiten nicht ermittelt (Rohwert {raw})',
		undisplayed: 'Argumente, die die Beschreibung nicht anzeigt: {names}',
		notEffective: 'wird jetzt nicht wirksam',
		controlAny: 'Einstellungen, die das Konto steuern',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL an die Adresse {target}{named|true:, {name}|false:}|named:Aufruf von {name} an der Adresse {target}|selector:Aufruf an die Adresse {target}, per Selektor gelesen als {name}|other:Aufruf an die Adresse {target}}',
		payment: '{amount} (Empfänger: {to})',
		payments: '{list}{hasMore|true: sowie {more} weitere|false:}',
		giveMany: '{asset} ×{n}',
		gives: '{list}{more|=0:|one: sowie {more} weitere Gruppe|other: sowie {more} weitere Gruppen}',
		proceed: '{amount} (Empfänger: {to}{hasShare|true:, {share}|false:})',
		itemsAbove: 'die oben genannten Positionen',
		aSource: 'einer Quelle',
		explorerName: '{name} (Name laut einem Block-Explorer)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: '; ',
			last: '{head}; {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped:
			'{@who|signer:Sie erlauben der Adresse {whom}, einen faktisch unbegrenzten Betrag auszugeben: bis zu {amount} {owned|true:(Konto: {owner})|false:aus Ihrem Konto}.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, einen faktisch unbegrenzten Betrag auszugeben: bis zu {amount} {owned|true:(Konto: {owner})|false:aus dem Konto des Absenders}.}',
		upToCapped:
			'{@who|signer:Sie erlauben der Adresse {whom}, bis zu {amount} {owned|true:(Konto: {owner})|false:aus Ihrem Konto} auszugeben.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, bis zu {amount} {owned|true:(Konto: {owner})|false:aus dem Konto des Absenders} auszugeben.}',
		unlimitedAll:
			'{@who|signer:Sie erlauben der Adresse {whom}, {unnamed|true:{balance}|false:alle {asset}} auszugeben – ohne Betragsgrenze.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, {unnamed|true:{balance}|false:alle {asset}} auszugeben – ohne Betragsgrenze.}',
		upToAll:
			'{@who|signer:Sie erlauben der Adresse {whom}, {unnamed|true:{balance}|false:{hasAmount|true:alle |false:}{asset}} auszugeben.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, {unnamed|true:{balance}|false:{hasAmount|true:alle |false:}{asset}} auszugeben.}',
		allNote: 'Betrag: {amount}',
		all: '{@who|signer:Sie erlauben der Adresse {whom}, {unnamed|true:{balance}|false:alle {asset}} zu übertragen.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, {unnamed|true:{balance}|false:alle {asset}} zu übertragen.}',
		onceAny:
			'{@who|signer:Sie erlauben der Adresse {whom}, einmalig {asset} in beliebiger Höhe zu entnehmen.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, einmalig {asset} in beliebiger Höhe zu entnehmen.}',
		onceUpTo:
			'{@who|signer:Sie erlauben der Adresse {whom}, einmalig bis zu {amount} {owned|true:(Konto: {owner})|false:aus Ihrem Konto} zu entnehmen.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, einmalig bis zu {amount} {owned|true:(Konto: {owner})|false:aus dem Konto des Absenders} zu entnehmen.}',
		once: '{@who|signer:Sie erlauben der Adresse {whom}, einmalig {asset} zu entnehmen.|observer:Diese Transaktion hat der Adresse {whom} erlaubt, einmalig {asset} zu entnehmen.}',
		revokeNote: 'Genehmigung auf {amount} gesetzt',
		revoke:
			'{@who|signer:Sie widerrufen der Adresse {whom} den Zugriff auf {asset}.|observer:Diese Transaktion hat der Adresse {whom} den Zugriff auf {asset} widerrufen.}'
	},
	run: {
		unread: 'Guthaben nicht gelesen: {token}',
		balances: 'Guthaben: {list}',
		changesInAll: 'insgesamt {n|one:{n} Änderung|other:{n} Änderungen}',
		changesIn: 'die Änderungen betreffen: {owner}',
		controlAny: 'sie ändert, welchen Code ein Konto ausführt oder wer es verwaltet',
		grants: '{n|one:{n} Genehmigung|other:{n} Genehmigungen}',
		grant:
			'Genehmigung wirksam{hasSpender|true: für die Adresse {spender}|false:}{unlimited|true:: {unnamed|true:{symbol}|false:{hasSymbol|true:{symbol}|false:Token}} in unbegrenzter Höhe|false:{hasAmount|true:: {amount}|false:{hasSymbol|true:: {symbol}|false:}}}',
		readBack: 'Genehmigung nach der Simulation gelesen: {amount}',
		revocations: 'insgesamt {n|one:{n} Widerruf|other:{n} Widerrufe}',
		revoked:
			'Genehmigung widerrufen: {hasSpender|true:Die Adresse {spender}|false:Die berechtigte Adresse} kann {hasSymbol|true:{symbol}|false:den Token} nicht mehr ausgeben',
		nonce:
			'Nonce {n} der Autorisierung: {used|yes:bereits verwendet (diese Signatur ist nicht mehr verwendbar)|no:noch nicht verwendet|other:nicht ermittelt, ob sie verwendet wurde}'
	},
	order: {
		toYou: '{@who|signer:{n} an Sie|observer:{n} an den Absender}',
		toOthers: '{n} an andere Adressen',
		pays: 'wer die Order ausführt, zahlt {n|one:{n} Position|other:{n} Positionen}{hasSplit|true:: {split}|false:}',
		paysSplit: 'wer die Order ausführt, zahlt: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset:
			'{@who|signer:{owned|true:{owner^} sendet {what} an die Adresse {to}.|false:Sie senden {what} an die Adresse {to}.}|observer:{owned|true:{owner^} hat {what} an die Adresse {to} gesendet.|false:Diese Transaktion hat {what} an die Adresse {to} gesendet.}}',
		ReceiveAsset:
			'{@who|signer:Sie erhalten {what}{hasFrom|true: von der Adresse {from}|false:}.|observer:Diese Transaktion hat {what}{hasFrom|true: von der Adresse {from}|false:} erhalten.}',
		SwapOther: 'einen anderen Token',
		SwapVia: 'über {via}',
		Swap: '{@who|signer:Sie tauschen {give} gegen {get}.|observer:Diese Transaktion hat {give} gegen {get} getauscht.}',
		Order:
			'{@who|signer:Sie geben eine Order auf: {give} verkaufen{hasGet|true:, {get} erhalten|false:}.|observer:Diese Transaktion hat eine Order aufgegeben: {give} verkaufen{hasGet|true:, {get} erhalten|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} Position|other:{items} Positionen} aus {kinds|one:{kinds} Sammlung|other:{kinds} Sammlungen}',
		OrderManyItems: '{items|one:{items} Position|other:{items} Positionen}',
		OrderManyAmong: 'darunter {asset}',
		OrderMany:
			'{@who|signer:Sie geben eine Order auf: {what} auf einmal verkaufen{hasGet|true:, dafür insgesamt {get} erhalten|false:}.|observer:Diese Transaktion hat eine Order aufgegeben: {what} auf einmal verkaufen{hasGet|true:, dafür insgesamt {get} erhalten|false:}.}',
		HandControl:
			'{@who|signer:Sie übergeben die Kontrolle über {hasWhose|true:{whose}|false:das Konto} an die Adresse {to}.|observer:Diese Transaktion hat die Kontrolle über {hasWhose|true:{whose}|false:das Konto} an die Adresse {to} übergeben.}',
		NameDelegate:
			'{@who|signer:Sie erlauben der Adresse {controller}, {hasScope|true:im Smart Contract {scope}|false:in einem Smart Contract} für {hasWhose|true:{whose}|false:Sie} zu handeln{hasAmount|true:, bis zu {amount}|false:}.|observer:Diese Transaktion hat der Adresse {controller} erlaubt, {hasScope|true:im Smart Contract {scope}|false:in einem Smart Contract} für {hasWhose|true:{whose}|false:den Absender} zu handeln{hasAmount|true:, bis zu {amount}|false:}.}',
		DelegateAccountThis: 'dieses Konto',
		DelegateAccount:
			'{@who|signer:Sie übergeben die Kontrolle über {whose} an den Code an der Adresse {delegate}{hasN|true: (mit {n|one:{n} Autorisierung|other:{n} Autorisierungen})|false:}{hasBefore|true:, statt an den Code an der Adresse {before}, den das Konto derzeit ausführt|false:}.|observer:Diese Transaktion hat die Kontrolle über {whose} an den Code an der Adresse {delegate} übergeben{hasN|true: (mit {n|one:{n} Autorisierung|other:{n} Autorisierungen})|false:}{hasBefore|true:, statt an den Code an der Adresse {before}, den das Konto bis dahin ausführte|false:}.}',
		AuthorizeTransfer:
			'{@who|signer:Sie signieren eine Übertragungsautorisierung{hasGive|true: über {give}|false:}{hasOwner|true: (Konto: {owner})|false:} an die Adresse {to}: einmal verwendbar{ends|true:, nur vor dem {until} gültig|false:, läuft nie ab}{hasBy|true:, einreichen kann sie nur die Adresse {by}|false:} (EIP-3009).|observer:Der Unterzeichner signiert eine Übertragungsautorisierung{hasGive|true: über {give}|false:}{hasOwner|true: (Konto: {owner})|false:} an die Adresse {to}: einmal verwendbar{ends|true:, nur vor dem {until} gültig|false:, läuft nie ab}{hasBy|true:, einreichen kann sie nur die Adresse {by}|false:} (EIP-3009).}',
		CancelAuthorization:
			'{@who|signer:Sie signieren die Annullierung einer unbenutzten Übertragungsautorisierung (EIP-3009): Danach ist diese Autorisierung nicht mehr verwendbar.|observer:Der Unterzeichner signiert die Annullierung einer unbenutzten Übertragungsautorisierung (EIP-3009): Danach ist diese Autorisierung nicht mehr verwendbar.}',
		SignForContract:
			'Dies ist eine Signatur für {hasVerifier|true:den Smart Contract {verifier}|false:einen Smart Contract}{hasType|true: (Typ: {type})|false:}; was dieser Smart Contract mit der Signatur tut, sobald er sie hat, wird hier nicht ermittelt.',
		ApproveSafeMessage:
			'{named|true:Der Safe {safe}|false:Der Safe} wird diese Nachricht{hasType|true: vom Typ {type}|false:} als signiert behandeln{hasThreshold|true: (Schwellenwert: {threshold}{hasOwners|true: von {owners|one:{owners} Inhaber|other:{owners} Inhabern}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Sie signieren eine Nachricht{hasType|true: vom Typ {type}|false:}{hasVerifier|true: für die Adresse {verifier}|false:}; wer die Nachricht annimmt und was dann geschieht, kann Elume nicht sagen.|observer:Der Unterzeichner signiert eine Nachricht{hasType|true: vom Typ {type}|false:}{hasVerifier|true: für die Adresse {verifier}|false:}; wer die Nachricht annimmt und was dann geschieht, kann Elume nicht sagen.}',
		PrimaryTypeNote: 'Primärtyp {type}',
		DescribedMessage:
			'Laut Beschreibung bedeutet diese Signatur „{title}“{hasVerifier|true:, für die Adresse {verifier}|false:}.',
		ValueWord: 'native Währung',
		ValueToPrecompile:
			'{@who|signer:Sie senden {what} an den Precompile {precompile}: Dort läuft integrierter Code, dort lässt sich nichts bereitstellen, und was dorthin gesendet wird, lässt sich nicht zurückholen.|observer:Diese Transaktion hat {what} an den Precompile {precompile} gesendet: Dort läuft integrierter Code, dort lässt sich nichts bereitstellen, und was dorthin gesendet wird, lässt sich nicht zurückholen.}',
		Precompile:
			'Das Gegenüber ist der Precompile {precompile}: Dort läuft integrierter Code, dort lässt sich nichts bereitstellen, und was dorthin gesendet wird, lässt sich nicht zurückholen.',
		RunCodeAsWithNote: '',
		RunCodeAs:
			'{@who|signer:Sie lassen {hasWhose|true:{whose}|false:Ihr Konto} den Code an der Adresse {code} im eigenen Namen ausführen{hasGive|true:, mit {give}|false:}.|observer:Diese Transaktion hat {hasWhose|true:{whose}|false:das Konto des Absenders} den Code an der Adresse {code} im eigenen Namen ausführen lassen{hasGive|true:, mit {give}|false:}.}',
		CallAs:
			'{@who|signer:{hasWhose|true:Sie lassen {whose} die Adresse {to} aufrufen|false:Sie rufen die Adresse {to} auf}{hasGive|true:, mit {give}|false:}.|observer:{hasWhose|true:Diese Transaktion hat {whose} die Adresse {to} aufrufen lassen|false:Diese Transaktion hat die Adresse {to} aufgerufen}{hasGive|true:, mit {give}|false:}.}',
		CallUnknown:
			'{@who|signer:Sie rufen die Adresse {to} auf; was das bewirkt, konnte Elume nicht ermitteln.|observer:Diese Transaktion hat die Adresse {to} aufgerufen; was das bewirkt, konnte Elume nicht ermitteln.}',
		CallFunction:
			'{@who|signer:{hasFn|true:Sie rufen die Funktion {fn} an der Adresse {to} auf.|false:Sie rufen die Adresse {to} auf.}|observer:{hasFn|true:Diese Transaktion hat die Funktion {fn} an der Adresse {to} aufgerufen.|false:Diese Transaktion hat die Adresse {to} aufgerufen.}}',
		Deploy:
			'{@who|signer:Sie stellen einen neuen Smart Contract bereit{hasTarget|true:: {target}|false:}.|observer:Diese Transaktion hat einen neuen Smart Contract bereitgestellt{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'einer Website',
		SignIn:
			'{@who|signer:{hasHost|true:Sie melden sich bei {site} an, aber die URI der Nachricht liegt auf {host}: Die Sitzung gilt für {host}.|false:Sie melden sich bei {site} an.}|observer:{hasHost|true:Der Unterzeichner meldet sich bei {site} an, aber die URI der Nachricht liegt auf {host}: Die Sitzung gilt für {host}.|false:Der Unterzeichner meldet sich bei {site} an.}}',
		SignMessageNote: 'wer diese Signatur annimmt und was damit geschieht, kann Elume nicht sagen',
		SignMessage:
			'{@who|signer:Sie signieren eine Nachricht{hasVerifier|true: für die Adresse {verifier}|false:}.|observer:Der Unterzeichner signiert eine Nachricht{hasVerifier|true: für die Adresse {verifier}|false:}.}',
		SignRawHashNote:
			'es kann der Hash einer Transaktion oder einer Safe-Transaktion sein: Wer ihn signiert, kann damit diese Transaktion bestätigen',
		SignRawHash:
			'{@who|signer:Sie signieren 32 Byte Rohdaten.|observer:Der Unterzeichner signiert 32 Byte Rohdaten.}',
		Hook: 'Wenn die Order ausgeführt wird, läuft zusätzlich ein Aufruf an die Adresse {target}.',
		NothingMoves:
			'{@who|signer:Nichts verlässt {hasAccount|true:{account}|false:Ihre Wallet}.|observer:Nichts verlässt {hasAccount|true:{account}|false:die Wallet des Absenders}.}',
		RevertsCall: 'Aufruf {n} schlägt fehl',
		Reverts:
			'In einer Simulation auf dem aktuellen Stand der Chain schlägt diese Transaktion fehl{short|true:: {why}|false:}.',
		Refused: 'Auf dem aktuellen Stand der Chain lehnt der EntryPoint diese Operation ab.',
		SkippedAuthorization:
			'Das Netzwerk überspringt diese Autorisierung{hasBy|true: (Unterzeichner: {by})|false:}; sie wird daher nicht wirksam{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'abgelaufen: {time}',
		Expired: 'Diese Signatur ist abgelaufen und nicht mehr verwendbar.',
		DomainMismatch:
			'Dieser Token nimmt diese Signatur nicht an: Sein Domain-Separator ist nicht der signierte.',
		NonceUsed:
			'Die Nonce dieser Signatur wurde bereits verwendet: Auf dem aktuellen Stand der Chain ist die Signatur nicht verwendbar.',
		NotYetEffective: 'Diese Signatur wird noch nicht wirksam{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'Genehmigung: {amount}',
		CanMoveOnlyAs:
			'{@who|signer:Die Adresse {spender} {hasRole|true:{role}|false:bewegt Ihre Vermögenswerte nicht von sich aus}.|observer:Die Adresse {spender} {hasRole|true:{role}|false:bewegt die Vermögenswerte des Absenders nicht von sich aus}.}',
		CanTakeAllUntilRevokedAt:
			'Die Adresse {spender} kann jederzeit {balance} entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.',
		CanTakeAllUntilRevoked:
			'{@who|signer:Die Adresse {spender} kann jederzeit {owned|true:alle {symbol} (Konto: {owner})|false:alle Ihre {symbol}} entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.|observer:Die Adresse {spender} kann jederzeit {owned|true:alle {symbol} (Konto: {owner})|false:alle {symbol} aus dem Konto des Absenders} entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.}',
		CanTakeUpToUntil:
			'{@who|signer:Die Adresse {spender} kann, solange die Genehmigung besteht, bis zu {what} {owned|true:(Konto: {owner})|false:aus Ihrem Konto} entnehmen.|observer:Die Adresse {spender} kann, solange die Genehmigung besteht, bis zu {what} {owned|true:(Konto: {owner})|false:aus dem Konto des Absenders} entnehmen.}',
		RevokedCannotMoveAt:
			'Nach dem Widerruf kann die Adresse {whom} {balance} nicht mehr übertragen.',
		RevokedCannotMove:
			'{@who|signer:Nach dem Widerruf kann die Adresse {whom} {owned|true:{symbol} (Konto: {owner})|false:Ihre {symbol}} nicht mehr übertragen.|observer:Nach dem Widerruf kann die Adresse {whom} {owned|true:{symbol} (Konto: {owner})|false:{symbol} aus dem Konto des Absenders} nicht mehr übertragen.}',
		CounterpartyUnnamed:
			'Elume kennt die Adresse {subject} nicht: Ein Name ist für sie nicht bekannt.',
		NoCodeNowMany:
			'{n} Adressen haben in diesem Block keinen Smart-Contract-Code; dort kann später noch Code bereitgestellt werden, und Elume kann nicht wissen, welcher.',
		NoCodeNow:
			'Die Adresse {subject} hat in diesem Block keinen Smart-Contract-Code; dort kann später noch Code bereitgestellt werden, und Elume kann nicht wissen, welcher.',
		FirstSeenAt: 'erstmals gesehen: {time}',
		BlockReadAt: 'dieser Block: {time}',
		NewUnlistedSeen:
			'Das Gegenüber, die Adresse {subject}, steht auf keiner Liste; erstmals {blocks|one:{blocks} Block|other:{blocks} Blöcke} vor diesem Block gesehen{hasAbout|true: (etwa {about})|false:}, ihre Erstellung wurde nicht gefunden.',
		NewUnlisted:
			'Das Gegenüber, der Smart Contract {subject}, wurde {age|unknown:kurz vor diesem Block|zero:weniger als einen Tag vor diesem Block|other:{days|one:{days} Tag|other:{days} Tage} vor diesem Block} bereitgestellt und steht auf keiner Liste.',
		DelegatedAccountOther: 'eine andere Adresse',
		DelegatedAccount: 'Die Adresse {subject} ist ein Konto, das seinen Code an {to} delegiert hat.'
	},
	role: {
		'Amount.Give': 'Abgabe: {v}',
		'Amount.Get': 'Erhalt: {v}',
		'Amount.Permitted': 'Genehmigung: {v}',
		'Amount.Min': 'mindestens {v} (Mindestbetrag laut Argument des Smart Contracts)',
		'Amount.Max': 'höchstens {v} zu zahlen',
		'Amount.Quoted': 'Kursangebot: {v}',
		'Amount.Total': 'insgesamt {v}',
		'Asset.Give': 'Abgabe: {v}',
		'Asset.Get': 'Erhalt: {v}',
		'Asset.Permitted': 'betrifft: {v}',
		'Party.Spender': 'berechtigte Adresse: {v}',
		'Party.Recipient': 'Empfänger: {v}',
		'Party.Sender': 'Absender: {v}',
		'Party.Operator': 'Operator: {v}',
		'Party.Delegate': 'Delegierter: {v}',
		'Party.Controller': 'erhält die Kontrolle: {v}',
		'Party.Target': 'Aufruf an: {v}',
		'Party.Via': 'über: {v}',
		'Party.Verifier': 'geprüft von: {v}',
		'Party.Site': 'Website: {v}',
		'Party.Scope': 'in: {v}',
		'Party.Subject': 'betrifft: {v}',
		'Party.PreviousDelegate': 'ersetzt den aktuellen Delegierten: {v}',
		'Account.Owner': 'Konto: {v}',
		'Account.Signer': 'Unterzeichner: {v}',
		'Time.Expires': 'läuft ab: {v}',
		'Time.UsableUntil': 'Signatur verwendbar bis zum {v}',
		'Time.ReadAt': 'gelesen: {v}',
		'Time.FirstSeen': 'erstmals gesehen: {v}',
		'Time.BlockRead': 'dieser Block: {v}',
		'Count.Members': 'Anzahl: {v}',
		'Count.Items': '{v|one:{v} Position|other:{v} Positionen}',
		'Count.Collections': '{v|one:{v} Sammlung|other:{v} Sammlungen}',
		'Text.Reason': 'Grund: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'delegiert an {v}',
		'Text.EventAmount': 'das Event verzeichnet {v}',
		'Count.CallIndex': 'Aufruf {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'Argumente: {v}',
		NotRun: 'nicht simuliert: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v|one:{v} Argument|other:{v} Argumente}',
		'Count.Changes': '{v|one:{v} Änderung|other:{v} Änderungen}',
		'Count.CodeRead': 'Code gelesen für {v|one:{v} Smart Contract|other:{v} Smart Contracts}',
		'Count.Calls': '{v|one:{v} Aufruf|other:{v} Aufrufe}',
		'Count.Statements': '{v|one:{v} Aussage|other:{v} Aussagen}',
		'Count.Descriptors': '{v|one:{v} ERC-7730-Beschreibung|other:{v} ERC-7730-Beschreibungen}',
		'Count.Generic':
			'{v|one:{v} Grenze, die für jede Simulation gilt|other:{v} Grenzen, die für jede Simulation gelten}',
		'Count.Others': '{v|one:{v} weitere Aktion|other:{v} weitere Aktionen}, in den Schritten unten',
		Proceeds: 'Erlös: {v}',
		'Text.Function': 'Funktion {v}',
		'Text.Change': 'Änderung: {v}',
		'Text.Selector': 'Selektor {v}',
		Abi: '{v}',
		'Count.TokenClaims':
			'{v|one:{v} Selbstbeschreibung eines Tokens|other:{v} Selbstbeschreibungen von Token}',
		'Count.Consideration':
			'{v|one:{v} Position als Zahlung verlangt|other:{v} Positionen als Zahlung verlangt}',
		'Count.ConsiderationToOfferer':
			'{@who|signer:davon {v} an Sie|observer:davon {v} an den Absender}',
		'Count.ConsiderationToOthers': 'davon {v} an andere',
		'Count.FirstSeenBlocks':
			'erstmals {v|one:{v} Block|other:{v} Blöcke} vorher gesehen; Erstellung nicht gefunden',
		'Text.PrimaryType': 'Primärtyp {v}',
		InnerCall: 'Safe-Transaktion: {v}',
		SafeVersion: '{v}',
		Balance: 'Guthabenänderung: {v}',
		BalanceUnread: 'Guthaben nicht lesbar: {v}',
		'Count.AgeDays': 'bereitgestellt {v|one:{v} Tag|other:{v} Tage} vor diesem Block',
		Payments: 'Zahlungen: {v}',
		Gives: 'Abgabe: {v}',
		Control: 'Kontrolle: {v}',
		ControlWrite: '{v}',
		Allowances: 'jeweils: {v}',
		Described: 'laut Beschreibung: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: 'die Adresse {v} hat in diesem Block keinen Code',
		CurrentNonce: 'der Safe steht bei Nonce {v}',
		AuthorizationNonce: 'Nonce der Autorisierung {v}',
		'Party.Caller': 'einreichen kann sie nur: {v}',
		'Time.UsableFrom': 'verwendbar ab {v}',
		'Count.Contracts': '{v|one:{v} Smart Contract|other:{v} Smart Contracts}',
		Precompile: 'Precompile {v}',
		'Text.UriHost': 'die URI liegt auf {v}',
		'Count.Threshold': '{v|one:{v} Signatur erforderlich|other:{v} Signaturen erforderlich}',
		'Count.Owners': '{v} Inhaber',
		'Count.Specific':
			'{v|=0:keine Unklarheiten speziell zu dieser Anfrage|one:{v} Unklarheit speziell zu dieser Anfrage|other:{v} Unklarheiten speziell zu dieser Anfrage}',
		'Count.Cited':
			'{v|=0:keine davon in der Übersicht genannt|one:{v} davon in der Übersicht genannt|other:{v} davon in der Übersicht genannt}'
	},
	notRun: {
		NoNetwork: 'kein Netzwerk gewählt',
		Pending: 'läuft noch',
		Failed:
			'die Simulation kam nicht zustande (ein Lesezugriff ist fehlgeschlagen, eine Prüfung hat aufgegeben)',
		NotRunnable: 'dies ist kein Aufruf, der sich ausführen lässt',
		Inconclusive: 'das Ergebnis ließ sich nicht feststellen'
	},
	namedBy: {
		ElumeTable: 'Funktion und Argumente mit der Tabelle von Elume gelesen',
		SignatureDatabase:
			'Funktionsname aus einer öffentlichen Datenbank für Funktionssignaturen geraten',
		ChannelAbi: 'Funktion und Argumente mit der ABI einer Quelle gelesen',
		ReproducedAbi: 'Funktion und Argumente mit dem hier reproduzierten Quellcode gelesen',
		ListedCode: 'Funktion und Argumente mit einem Smart Contract aus der Liste von Elume gelesen'
	},
	validation: {
		InsufficientFunds: 'der Absender kann sie nicht bezahlen',
		Nonce: 'ihre Nonce passt nicht',
		GasLimit: 'ihr Gaslimit ist zu niedrig',
		Other: 'das Netzwerk lehnt sie vor der Ausführung ab'
	},
	skip: {
		BadSignature: 'aus ihrer Signatur lässt sich kein Schlüssel ableiten',
		WrongNonce: 'ihre Nonce passt nicht',
		WrongChain: 'ihre Chain passt nicht',
		NonceOrCode: 'ihre Nonce passt nicht, oder das signierende Konto hat bereits anderen Code',
		NotDetermined: 'der Grund wurde nicht ermittelt',
		Other: 'den Grund zeigt die Ansicht „Ausführlich“'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:Sie haben Permit2 für diesen Token noch nicht genehmigt|observer:der Absender hat Permit2 für diesen Token noch nicht genehmigt}',
		NoApprovalToConduit:
			'was verkauft wird, ist für Seaport (oder seinen Conduit) noch nicht genehmigt',
		NotOwner: 'die signierende Adresse ist nicht Inhaber dieser Positionen',
		EarlierNonce: 'eine Signatur mit einer früheren Nonce ist noch unbenutzt'
	},
	outcome: {
		NonceUsed: 'ihre Nonce ist bereits verwendet',
		Expired: 'die Signatur ist abgelaufen',
		Skipped: 'die Autorisierung wird übersprungen',
		DomainMismatch: 'ihr Domain-Separator ist nicht der signierte',
		NotYetEffective: 'sie wird noch nicht wirksam',
		Refused: 'der EntryPoint lehnt sie ab',
		Reverts: 'sie schlägt fehl'
	},
	control: {
		Implementation: 'der ausgeführte Code',
		Owner: 'die Inhaberschaft',
		Owners: 'die Inhaber',
		Threshold: 'der Schwellenwert für Signaturen',
		Module: 'die Module',
		Guard: 'der Guard',
		FallbackHandler: 'der Fallback-Handler',
		Delegate: 'die Rechte eines Delegierten',
		Admin: 'die Admin-Rechte',
		Role: 'eine Rolle',
		Assets: 'die Vermögenswerte',
		Settings: 'die Einstellungen'
	},
	controlSlot: {
		SafeImplementation: 'Implementierung',
		Eip1967Implementation: 'Implementierung',
		Eip1967Admin: 'Admin',
		Eip1967Beacon: 'Beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'Inhaberschaft',
		OwnershipTransferStarted: 'künftiger Inhaber',
		AdminChanged: 'Admin',
		Upgraded: 'Implementierung',
		BeaconUpgraded: 'Beacon',
		RoleGranted: 'Rolle',
		RoleRevoked: 'Rolle',
		AddedOwner: 'Inhaber',
		RemovedOwner: 'Inhaber',
		ChangedThreshold: 'Schwellenwert',
		ChangedMasterCopy: 'Implementierung',
		EnabledModule: 'Module',
		DisabledModule: 'Module',
		ChangedGuard: 'Guard',
		ChangedFallbackHandler: 'Fallback-Handler'
	},
	condition: {
		InThisSimulation: 'in dieser Simulation',
		NotOnThisState: 'geschieht auf dem aktuellen Stand der Chain nicht',
		IfUnitIsReceivedToken:
			'der Mindestbetrag wird in Einheiten des empfangenen Tokens gelesen: Das gilt nur, wenn der Parameter des Smart Contracts in diesen Einheiten angegeben ist',
		AssetsBelongTo:
			'{@who|signer:Inhaber dieser Vermögenswerte: {hasAccount|true:{account}|false:ein anderes Konto}, nicht Sie|observer:Inhaber dieser Vermögenswerte: {hasAccount|true:{account}|false:ein anderes Konto}, nicht der Absender}',
		OnlyOnceExecuted:
			'das Signieren allein ändert nichts; wirksam wird die Signatur erst, wenn das Konto{hasKind|true: ({kind})|false:} die signierte Transaktion ausführt',
		AsOfBlock: 'Stand: Block {block}',
		NoCodeAtThisBlock: 'dort kann später noch Code bereitgestellt werden',
		RawUnits: 'kleinste Einheiten: Die Dezimalstellen des Tokens sind nicht angewendet',
		PerElumeList:
			'Name und Dezimalstellen aus der Token-Liste von Elume; der Token selbst wurde noch nicht gelesen',
		OnlyWithZoneApproval:
			'ausführen können die Order nur ihr Ersteller oder eine von {hasZone|true:der Zone {zone}|false:der Zone} zugelassene Adresse',
		NotStatedWhetherSent: 'das eingefügte Objekt sagt nicht, ob es gesendet oder nur signiert wird',
		UsableUntil: '{never|true:die Signatur läuft nie ab|false:Signatur verwendbar bis zum {time}}',
		AmountsDiffer: 'was abfließt, weicht leicht vom verlangten Betrag ab',
		OnlyIfItBecomesEffective:
			'nur, sobald die Signatur wirksam wird{hasReason|true: (derzeit: {reason})|false:}',
		AcceptsAnyAmount: 'der Mindestbetrag ist null: Jeder zurückerhaltene Betrag wird angenommen',
		FeesAside: 'Gebühren nicht eingerechnet',
		PerChannelAbi: 'gelesen mit der ABI {hasChannel|true:von {channel}|false:einer Quelle}',
		PerChainDirectory: 'Name und Währung des Netzwerks sind Angaben eines Chain-Verzeichnisses',
		DelegationStays:
			'der Aufruf schlägt fehl, aber die Delegierung wird trotzdem wirksam: Das Konto führt ab dann den Code {hasDelegate|true:der Adresse {delegate}|false:des Delegierungsziels} aus',
		AlreadyExpired:
			'diese Genehmigung ist bereits abgelaufen{hasAt|true: ({at})|false:}; sie ist nicht mehr verwendbar',
		AmountIsWholeBalance:
			'{@who|signer:das ist {you|true:Ihr gesamtes Guthaben|false:das gesamte Guthaben des Zahlers} zu diesem Zeitpunkt{hasBlock|true: (Block {block})|false:}|observer:das ist {you|true:das gesamte Guthaben des Absenders|false:das gesamte Guthaben des Zahlers} zu diesem Zeitpunkt{hasBlock|true: (Block {block})|false:}}',
		PerTokenEvent:
			'laut eigenem Event des Tokens{hasToken|true: {token}|false:}, nicht durch Lesen seines Zustands',
		SignInNoExpiration:
			'die Nachricht nennt keine Ablaufzeit: Die Sitzung hat kein angegebenes Ende',
		SignInDomainNotChecked:
			'die genannte Website ist nur die Angabe der Nachricht: Welche Website anfragt, sieht nur die Wallet',
		SignInAccountNotSigner:
			'{@who|signer:die Nachricht nennt {account} als das Konto, das sich anmeldet, nicht Sie|observer:die Nachricht nennt {account} als das Konto, das sich anmeldet, nicht den Absender}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 ist ein Genehmigungs-Smart-Contract, den viele Apps gemeinsam nutzen: Er überträgt Ihre {asset} für eine App nur im Rahmen einer Genehmigung oder Permit-Signatur, die Sie dieser App gegeben haben, frühere eingeschlossen.|observer:Permit2 ist ein Genehmigungs-Smart-Contract, den viele Apps gemeinsam nutzen: Er überträgt {asset} aus dem Konto des Absenders für eine App nur im Rahmen einer Genehmigung oder Permit-Signatur, die der Absender dieser App gegeben hat, frühere eingeschlossen.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:Der Universal Router ist der Handelsrouter von Uniswap: Er kann Ihre Token nur innerhalb eines Tauschs ausgeben, den Sie senden, und nur so viel, wie dieser Tausch verlangt.|observer:Der Universal Router ist der Handelsrouter von Uniswap: Er kann die Token des Absenders nur innerhalb eines Tauschs ausgeben, den der Absender sendet, und nur so viel, wie dieser Tausch verlangt.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly ist das Werkzeug von Safe für gebündelte Aufrufe: Es führt nur diese Aufrufe der Reihe nach aus und führt keinen anderen Code im Namen des Safe aus.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:Dies ist der Vault Relayer von CoW Protocol: Er überträgt Ihre {asset} nur, wenn CoW eine von Ihnen signierte Order abwickelt.|observer:Dies ist der Vault Relayer von CoW Protocol: Er überträgt {asset} aus dem Konto des Absenders nur, wenn CoW eine vom Absender signierte Order abwickelt.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:nimmt Ihre {asset} nicht von sich aus: Er überträgt sie nur für eine App, die Sie zusätzlich in Permit2 genehmigen (per Genehmigung oder signiertem Permit), und höchstens so viel, wie Sie dort genehmigen|observer:nimmt {asset} aus dem Konto des Absenders nicht von sich aus: Er überträgt sie nur für eine App, die der Absender zusätzlich in Permit2 genehmigt (per Genehmigung oder signiertem Permit), und höchstens so viel, wie der Absender dort genehmigt}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:kann Ihre Token nur innerhalb eines Tauschs ausgeben, den Sie senden, und nur so viel, wie dieser Tausch verlangt|observer:kann die Token des Absenders nur innerhalb eines Tauschs ausgeben, den der Absender sendet, und nur so viel, wie dieser Tausch verlangt}',
		MultiSendCallOnlyCallsOnly:
			'führt nur diese Aufrufe der Reihe nach aus und führt keinen anderen Code im Namen des Safe aus',
		CowRelayerOnlyForSettlement:
			'{@who|signer:überträgt Ihre {asset} nur, wenn CoW eine von Ihnen signierte Order abwickelt|observer:überträgt {asset} aus dem Konto des Absenders nur, wenn CoW eine vom Absender signierte Order abwickelt}'
	},
	revertKind: {
		ErrorString: 'Fehlergrund des Smart Contracts: {t}',
		CustomError: 'der Smart Contract schlägt mit dem benutzerdefinierten Fehler {t} fehl',
		Panic: 'der Smart Contract löst einen Panic aus ({t})',
		Halt: 'die Ausführung bricht ab ({t})',
		NoData: 'der Smart Contract schlägt ohne Angabe eines Grundes fehl',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'Code geprüft: so, wie dieses Protokoll ihn veröffentlicht hat',
		Rpc: 'Code von der Chain gelesen',
		Claim: 'Code laut Angabe eines Dritten'
	},
	known: {
		matches: 'Gegenüber: {name} · Code wie veröffentlicht',
		differs:
			'Elume führt diese Adresse als {name}, aber der hier gelesene Code weicht vom hinterlegten ab.',
		notRead: 'Gegenüber: {name} auf der Liste von Elume · Code diesmal nicht geprüft',
		noHash: 'Gegenüber: {name} auf der Liste von Elume · kein Code zum Vergleich hinterlegt',
		source:
			'Das Gegenüber nennt sich {name} · Name aus dem Quellcode ({reproduced|true:hier reproduziert|false:laut Sourcify})',
		onList:
			'Gegenüber: {name} · genannt von {lists|=0:einer Liste|one:der Liste {names}|other:den Listen {names}}, Angabe {hasPubs|true:von {pubs}|false:des Herausgebers}'
	},
	tag: {
		Listed: '{matches|true:[gelistetes Protokoll]|false:[gelistet, Code weicht ab]}',
		NamedBySource: '[Name aus dem Quellcode]',
		OnList: '[von einer Liste benannt]',
		Unnamed: '[Elume unbekannt]'
	},
	tagNote: {
		Listed:
			'{matches|true:Gegenüber: ein Protokoll auf der Liste von Elume|false:Gegenüber: gelistet, aber der Code weicht ab}',
		NamedBySource: 'Gegenüber: Name aus dem Quellcode',
		OnList:
			'Gegenüber: von einer Liste benannt{hasLists|true: ({lists})|false:} – Angabe des Herausgebers der Liste',
		Unnamed: 'Gegenüber: eine Adresse, die Elume nicht kennt'
	},
	namedByChannel: 'Funktion und Argumente mit der ABI von {channel} gelesen',
	source:
		'{standing|Reproduced:Quellcode von {channel}, hier reproduziert|ChannelSays:Quellcode von {channel}|NotFound:kein Quellcode gefunden|other:Quellcode nicht geprüft}',
	allowance: {
		token: '{unnamed|true:Token mit der Smart-Contract-Adresse {at}|false:{symbol}}',
		expired: 'abgelaufen ({time})',
		never: 'läuft nie ab',
		until: 'gültig bis {time}'
	},
	compared: {
		same: 'Deutung: Die Simulation hat {received} geliefert; falls das Argument {argument} in diesem Token angegeben ist, verlangt die Anfrage mindestens {least}{scaled|true: (der Wert {rawLeast} im Argument {argument} ist dieselbe Zahl, gezählt in den kleinsten Einheiten des Tokens)|false:}{hasShort|true:, der Fehlbetrag wäre also {short}|false:}',
		other:
			'die Simulation hat {received} erhalten: {hasShort|true:{short} weniger als der verlangte Mindestbetrag von {least}|false:weniger als der verlangte Mindestbetrag von {least}}{scaled|true: (der Wert {rawLeast} im Argument {argument} ist dieselbe Zahl, gezählt in den kleinsten Einheiten des Tokens)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:laut dem vom Smart Contract ausgelösten Event: |false:}',
		of: '{@who|signer:{slot^} {yours|true:Ihres Kontos|false:von {account}}|observer:{slot^} {yours|true:des Kontos des Absenders|false:von {account}}}',
		add: '{lead}{hasV|true:{of}: {v} kommt hinzu|false:{of}: ein Mitglied mehr}',
		remove: '{lead}{hasV|true:{of}: {v} wird entfernt|false:{of}: ein Mitglied weniger}',
		transfer:
			'{lead}{of} {state|both:geht von {before} auf {after} über|after:geht auf {after} über|before:gehört nicht mehr {before}|other:wird übertragen}',
		grant: '{lead}{account^} vergibt {role}{hasV|true: an die Adresse {v}|false:}',
		revoke: '{lead}{account^} entzieht {hasV|true:der Adresse {v} |false:}{role}',
		change:
			'{lead}{of} {state|both:wechselt von {before} zu {after}|after:ist jetzt {after}|before:ist nicht mehr {before}|other:ändert sich}',
		role: '{hasRole|true:die Rolle {role}|false:eine Rolle}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:eine attestierte ERC-7730-Beschreibung beschreibt den Aufruf|false:eine ERC-7730-Beschreibung aus dem Register, nicht attestiert, beschreibt den Aufruf}',
		descriptorTemplate: 'die ERC-20-Vorlage liest den Aufruf anhand seines Selektors',
		descriptorListedToken:
			'eine Token-Liste nennt den Token, und die ERC-20-Vorlage liest den Aufruf',
		descriptorNone: 'für diese Adresse ist keine ERC-7730-Beschreibung registriert',
		descriptorNotRead: 'es wurde keine ERC-7730-Beschreibung gelesen',
		descriptor: 'eine ERC-7730-Beschreibung',
		sourceReproduced: 'der Quellcode von {channel} wird hier reproduziert',
		sourceChannel: '{channel} stellt den Quellcode bereit',
		sourceNotFound: 'für diese Adresse ist kein Quellcode veröffentlicht',
		sourceNotChecked: 'der Quellcode wurde nicht geprüft',
		source: 'der Quellcode',
		name: {
			ContractName: 'Name laut Quellcode: {name}',
			SelfDeclared: 'Selbstbezeichnung: {name}',
			Ens: 'ENS-Name: {name}',
			KnownProtocol: 'Name: {name}',
			ExplorerName: 'Name laut einem Block-Explorer: {name} (Angabe des Explorers, nicht geprüft)'
		},
		nameOther: 'Name: {name}',
		listsBlocked:
			'{n|one:die Sperrliste {names} führt diese Adresse|other:die Sperrlisten {names} führen diese Adresse}',
		listsOn:
			'{n|one:die Liste {names} führt diese Adresse|other:die Listen {names} führen diese Adresse}',
		coverage: {
			OnNoList: 'keine Liste führt diese Adresse',
			NotOnLoadedLists: 'die geladenen Listen führen diese Adresse nicht',
			NoListEnabled: 'keine Liste ist aktiviert',
			Listed: 'eine Liste führt diese Adresse'
		},
		coverageOther: 'eine Liste führt diese Adresse',
		tokensNameThemselves:
			'{n|one:der Name eines Tokens stammt nur vom Token selbst|other:die Namen von {n} Token stammen nur von den Token selbst}',
		explorerProfiles:
			'ein Block-Explorer führt ein Profil zu {n|one:einer Adresse|other:{n} Adressen}',
		claims: '{n|one:eine Angabe eines Dritten|other:{n} Angaben von Dritten}',
		other: 'Dritte machen Angaben dazu',
		namedReproduced: 'der Quellcode von {channel}, hier reproduziert, nennt den Namen {name}',
		namedChannel: '{channel} stellt den Quellcode bereit; er nennt den Namen {name}',
		namedOther: '{clause}; der Quellcode nennt den Namen {name}'
	},
	inference: {
		which: '{hasCall|true:Aufruf {call}|false:der Aufruf}',
		callNamed: {
			ElumeTable: '{which} wird mit der Funktionstabelle von Elume als {name} gelesen',
			SignatureDatabase:
				'{which} gilt als {name}, geraten anhand einer öffentlichen Datenbank für Funktionssignaturen',
			ChannelAbi: '{which} wird mit der ABI von {channel} als {name} gelesen',
			ReproducedAbi: '{which} wird mit dem hier reproduzierten Quellcode als {name} gelesen',
			ListedCode:
				'{which} wird mit der ABI eines Smart Contracts aus der Liste von Elume als {name} gelesen'
		},
		callNamedOther: '{which} wird als {name} gelesen',
		aChannel: 'einer Quelle',
		selectorUnderDelegatecall:
			'der Selektor stimmt mit dem von {signature} überein; tatsächlich läuft der Code der Zieladresse',
		readFromSelector: 'was der Aufruf bewirkt, wird aus seinem 4-Byte-Selektor gelesen',
		requestKind: 'die Art der Anfrage wird aus ihren Feldern gelesen',
		runReading: 'Events und Änderungen der Simulation werden nach Faustregeln gelesen',
		other: '{n|one:{n} weitere Deutung|other:{n} weitere Deutungen}',
		own: 'die eigene Lesart der Anfrage durch Elume'
	},
	head: {
		CallsFunction:
			'{hasFn|true:Ruft {fn}{hasTo|true: an der Adresse {to}|false:} auf|false:Ruft die Adresse {to} auf}',
		CallsUnnamed:
			'Ruft eine unbenannte Funktion{hasSel|true: {sel}|false:}{hasTo|true: an der Adresse {to}|false:} auf',
		SendsValue: 'Sendet native Währung an die Adresse {to}',
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Sie signieren eine strukturierte Nachricht{hasType|true: vom Typ {type}|false:}{hasVerifier|true: für die Adresse {verifier}|false:}{hasInner|true:; Safe-Transaktion: {inner}|false:}|observer:Der Unterzeichner signiert eine strukturierte Nachricht{hasType|true: vom Typ {type}|false:}{hasVerifier|true: für die Adresse {verifier}|false:}{hasInner|true:; Safe-Transaktion: {inner}|false:}}',
		SignsMessage:
			'{@who|signer:Sie signieren eine Nachricht|observer:Der Unterzeichner signiert eine Nachricht}',
		SignsRawHash:
			'{@who|signer:Sie signieren einen rohen 32-Byte-Hash|observer:Der Unterzeichner signiert einen rohen 32-Byte-Hash}',
		FactsOnly: 'Was die Anfrage angibt, gelesen oder berechnet',
		RunReverts: 'Schlägt fehl{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: 'sie zahlt an {n|one:{n} andere Partei|other:{n} andere Parteien}',
		RunSucceedsNone:
			'{power|true:In dieser Transaktion selbst werden keine Vermögenswerte bewegt; was sie später erlaubt, steht auf der Karte unter „Danach“|false:{@who|signer:{other|true:Erfolgreich; keine Änderung der Guthaben (Konto: {owner})|false:Erfolgreich; keine Änderung Ihrer Guthaben}|observer:{other|true:Erfolgreich; keine Änderung der Guthaben (Konto: {owner})|false:Erfolgreich; keine Änderung der Guthaben des Absenders}}}',
		RunSucceedsOther: 'Erfolgreich; {owner}: {list}',
		RunSucceedsList: 'Erfolgreich: {list}',
		RunNotRun:
			'{stopped|true:Mittendrin angehalten|false:Nicht ausgeführt}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Eine Signatur wird nicht simuliert',
		NotEffectiveNow: '{full|true:Wird jetzt nicht wirksam: {why}|false:{x^}}',
		DeclaredDefault: 'Dritte machen Angaben dazu',
		NothingDeclared: 'Kein Dritter macht Angaben dazu',
		NothingInferred: 'Elume nimmt hier keine Deutung vor',
		SpecificNote:
			'{n|one:{n} Unklarheit speziell zu dieser Anfrage|other:{n} Unklarheiten speziell zu dieser Anfrage}',
		GenericNote:
			'{n|one:{n} Grenze, die für jede Simulation gilt|other:{n} Grenzen, die für jede Simulation gelten}',
		SpecificUnknowns: 'Einiges von dem, was diese Anfrage bewirkt, ist nicht ermittelt',
		NothingSpecific: 'Nichts, was speziell diese Anfrage betrifft, ist unbekannt',
		NothingUnknown: 'Nichts ist unbekannt'
	},
	overview: {
		each: 'jeweils: {list}',
		manyMore: '{first} und {more} weitere',
		manyOf:
			'{@who|signer:{at|true:{owned|true:das Guthaben (Konto: {owner}) an {list}|false:Ihr Guthaben an {list}}|false:{owned|true:{hasList|true:{list}|false:Token} (Konto: {owner})|false:Ihre {hasList|true:{list}|false:Token}}}|observer:{at|true:{owned|true:das Guthaben (Konto: {owner}) an {list}|false:das Guthaben des Absenders an {list}}|false:{owned|true:{hasList|true:{list}|false:Token} (Konto: {owner})|false:{hasList|true:{list}|false:Token} aus dem Konto des Absenders}}}',
		many: '{@who|signer:{unlimited|true:Sie erlauben der Adresse {whom}, {of} vollständig auszugeben.|false:Sie erlauben der Adresse {whom}, {of} auszugeben.}|observer:{unlimited|true:Diese Transaktion hat der Adresse {whom} erlaubt, {of} vollständig auszugeben.|false:Diese Transaktion hat der Adresse {whom} erlaubt, {of} auszugeben.}}',
		changesInAll: '{n|one:insgesamt {n} Änderung|other:insgesamt {n} Änderungen}',
		SendManyPays: '{pays}',
		SendManyEach: 'jeweils: {list}',
		SendMany:
			'{@who|signer:Sie senden {hasTotal|true:{total}|false:{asset}}{hasN|true: in {n|one:{n} Zahlung|other:{n} Zahlungen}|false:}{hasTo|true: an die Adresse {to}|false:}.|observer:Diese Transaktion hat {hasTotal|true:{total}|false:{asset}}{hasN|true: in {n|one:{n} Zahlung|other:{n} Zahlungen}|false:}{hasTo|true: an die Adresse {to}|false:} gesendet.}',
		HandControl:
			'{@who|signer:{by|none:Sie übergeben den Smart Contract {target} an die Adresse {to}|yours:Sie übergeben den Smart Contract {target} von Ihrem Konto aus an die Adresse {to}|other:Sie lassen {whose} den Smart Contract {target} an die Adresse {to} übergeben}{hasControl|true:: {control}|false:}.|observer:{by|none:Diese Transaktion hat den Smart Contract {target} an die Adresse {to} übergeben|yours:Diese Transaktion hat den Smart Contract {target} vom Konto des Absenders aus an die Adresse {to} übergeben|other:Diese Transaktion hat {whose} den Smart Contract {target} an die Adresse {to} übergeben lassen}{hasControl|true:: {control}|false:}.}',
		RunEmitsApproval:
			'{@who|signer:In der Simulation verzeichnet das eigene Event des Tokens{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} Ihre Genehmigung{size|unlimited: in unbegrenzter Höhe|amount: über {amount}|other:} für die Adresse {spender}.|observer:In der Simulation verzeichnet das eigene Event des Tokens{hasSymbol|true: {symbol}|false:}{hasTarget|true: ({target})|false:} die Genehmigung des Absenders{size|unlimited: in unbegrenzter Höhe|amount: über {amount}|other:} für die Adresse {spender}.}',
		Unclear: 'Nichts in dieser Anfrage gibt an, was sie bewirkt.',
		Batch:
			'{hasN|true:{n|one:{n} Aufruf|other:{n} Aufrufe}|false:Mehrere Aufrufe}, in dieser Reihenfolge:',
		DescribedCall:
			'Laut Beschreibung bedeutet dies „{title}“{hasFn|true: ({fn})|false:}{hasTo|true:, ein Aufruf an die Adresse {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Ihre Wallet: {n|one:{n} Änderung|other:{n} Änderungen}|list:Ihre Wallet: {list}|power:In dieser Transaktion selbst werden keine Vermögenswerte bewegt; was sie später erlaubt, steht unter „Danach“.|other:Erfolgreich; keine Änderung Ihrer Guthaben.}|observer:{state|count:Wallet des Absenders: {n|one:{n} Änderung|other:{n} Änderungen}|list:Wallet des Absenders: {list}|power:In dieser Transaktion selbst werden keine Vermögenswerte bewegt; was sie später erlaubt, steht unter „Danach“.|other:Erfolgreich; keine Änderung der Guthaben des Absenders.}}',
		WhenExecuted:
			'{state|count:Nach der Ausführung: {n|one:{n} Änderung|other:{n} Änderungen}|list:Nach der Ausführung: {list}|power:Nach der Ausführung werden in dieser Transaktion selbst keine Vermögenswerte bewegt; was sie später erlaubt, steht unter „Danach“.|other:Nach der Ausführung wird keine Guthabenänderung gelesen.}',
		Reverts:
			'{hasWhy|true:Schlägt fehl: {why}|false:Schlägt fehl: Der Smart Contract bricht mit einem Revert ab}',
		OffChainSignature:
			'{hasSpender|true:Eine Signatur wird beim Signieren weder ausgeführt noch an die Chain gesendet; die Adresse {spender} kann sie später verwenden (siehe „Danach“).|false:Eine Signatur wird beim Signieren weder ausgeführt noch an die Chain gesendet.}',
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simulation läuft …|Inconclusive:Die Simulation hat mittendrin angehalten: {why}|other:Nicht simuliert: {why}}',
		MaySpendAllAbove:
			'{@who|signer:Die Adresse {spender} kann jederzeit {owned|true:das gesamte Guthaben (Konto: {owner})|false:Ihr gesamtes Guthaben} an den oben genannten {above} Token entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.|observer:Die Adresse {spender} kann jederzeit {owned|true:das gesamte Guthaben (Konto: {owner})|false:das gesamte Guthaben des Absenders} an den oben genannten {above} Token entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.}',
		MaySpendAllMore: '{first} und weitere ({total} Token insgesamt)',
		MaySpendAllUntilRevoked:
			'{@who|signer:Die Adresse {spender} kann jederzeit {at|true:{owned|true:das gesamte Guthaben (Konto: {owner}) an {list}|false:Ihr gesamtes Guthaben an {list}}|false:{owned|true:alle {list} (Konto: {owner})|false:alle Ihre {list}}} entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.|observer:Die Adresse {spender} kann jederzeit {at|true:{owned|true:das gesamte Guthaben (Konto: {owner}) an {list}|false:das gesamte Guthaben des Absenders an {list}}|false:{owned|true:alle {list} (Konto: {owner})|false:alle {list} aus dem Konto des Absenders}} entnehmen{sig|true:: Ein Widerruf annulliert diese Signatur nicht, solange sie unbenutzt ist; unbrauchbar wird sie erst, wenn sie abläuft oder ihre Nonce verbraucht ist|false:, bis die Genehmigung widerrufen wird}.}',
		MaySpendUpToAbove:
			'{@who|signer:Die Adresse {spender} kann jeweils bis zur oben genannten Genehmigung ({above} Token) {owned|true:(Konto: {owner})|false:aus Ihrem Konto} entnehmen.|observer:Die Adresse {spender} kann jeweils bis zur oben genannten Genehmigung ({above} Token) {owned|true:(Konto: {owner})|false:aus dem Konto des Absenders} entnehmen.}',
		MayControl:
			'{@who|signer:{hasOwner|true:Sobald {owner} die Kontrolle übergibt, kann die Adresse {controller} von da an {hasT|true:{t}|false:Ihr Konto} kontrollieren{hasControl|true:: {control}|false:}.|false:Die Adresse {controller} kann von da an {hasT|true:{t}|false:Ihr Konto} kontrollieren{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Sobald {owner} die Kontrolle übergibt, kann die Adresse {controller} von da an {hasT|true:{t}|false:das Konto des Absenders} kontrollieren{hasControl|true:: {control}|false:}.|false:Die Adresse {controller} kann von da an {hasT|true:{t}|false:das Konto des Absenders} kontrollieren{hasControl|true:: {control}|false:}.}}',
		MayActAsDelegate:
			'{@who|signer:Die Adresse {controller} kann von da an für {hasWhose|true:{whose}|false:Sie}{hasWhere|true: im Smart Contract {where}|false:} handeln.|observer:Die Adresse {controller} kann von da an für {hasWhose|true:{whose}|false:den Absender}{hasWhere|true: im Smart Contract {where}|false:} handeln.}',
		MayRunAsAccount:
			'{@who|signer:{called|true:Bei der Ausführung läuft der Code an der Adresse {code} als {hasOwner|true:{owner}|false:Ihr Konto}: Er kann alles tun, was dieses Konto kann, auch alles übertragen, was darin liegt.|false:Der Code an der Adresse {code} kann als {hasOwner|true:{owner}|false:Ihr Konto} laufen: Er kann alles tun, was dieses Konto kann, auch alles übertragen, was darin liegt.}|observer:{called|true:Bei der Ausführung läuft der Code an der Adresse {code} als {hasOwner|true:{owner}|false:das Konto des Absenders}: Er kann alles tun, was dieses Konto kann, auch alles übertragen, was darin liegt.|false:Der Code an der Adresse {code} kann als {hasOwner|true:{owner}|false:das Konto des Absenders} laufen: Er kann alles tun, was dieses Konto kann, auch alles übertragen, was darin liegt.}}',
		MayFill:
			'{hasUntil|true:Gültig bis {until}: Diese Order|false:Diese Order} kann{hasVia|true: über {via}|false:} ausgeführt werden{hasGives|true:; bei der Ausführung wird entnommen: {gives}|false:}.',
		MayUseSignature:
			'{@who|signer:{hasSigner|true:Die Signatur (Unterzeichner: {signer})|false:Ihre Signatur} kann später verwendet werden.|observer:{hasSigner|true:Die Signatur (Unterzeichner: {signer})|false:Die Signatur des Absenders} kann später verwendet werden.}',
		MayMoveEveryToken:
			'{@who|signer:{operator^} darf jeden Token der Sammlung {collection} im Besitz {hasOwner|true:von {owner}|false:Ihres Kontos} übertragen, auch später hinzukommende, bis die Genehmigung widerrufen wird.|observer:{operator^} darf jeden Token der Sammlung {collection} im Besitz {hasOwner|true:von {owner}|false:des Kontos des Absenders} übertragen, auch später hinzukommende, bis die Genehmigung widerrufen wird.}',
		MayTransferWithSignature:
			'{by|payee:Einreichen kann diese Signatur nur der Zahlungsempfänger {caller}|caller:Einreichen kann diese Signatur nur die Adresse {caller}|other:Einreichen kann diese Signatur jeder, der sie besitzt}: einmalige Übertragung von {hasWhat|true:{what}|false:den Token}{hasOwner|true: (Konto: {owner})|false:} an die Adresse {to}{hasFrom|true:, gültig erst nach dem {from}|false:}{never|true:, läuft nie ab|false:, nur gültig vor dem {until}}.'
	},
	listNames: {
		'OFAC sanctions': 'OFAC-Sanktionen',
		'Safe deployments': 'Safe-Bereitstellungen',
		'Uniswap deployments': 'Uniswap-Bereitstellungen'
	}
} satisfies BriefTemplates;

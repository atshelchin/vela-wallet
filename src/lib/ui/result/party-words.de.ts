/**
 * Die Wörter der Beteiligten in Schritt ①, der drei Lesarten eines Aufrufs und der Hashes in
 * Schritt ⑤, auf Deutsch (Vorlagen; `party-words.ts` wählt jeden Satz mit demselben Code wie für
 * jede andere Sprache). `listName` und `answered` bleiben Code: Listennamen sind Eigennamen, der
 * Name eines gelisteten Protokolls kommt aus `identity/name.de.ts`. Die Markierungen von GoPlus
 * sind Angaben von GoPlus und stehen nach „GoPlus meldet: “ als dessen Wortlaut, nie als Urteil
 * von Elume. Datei des Autors der deutschen Lokalisierung (docs/locales.md).
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_DE = {
	tag: {
		ListedProtocol: 'in Elumes Tabelle als {name} eingetragen{hasCode|true: · {code}|false:}',
		OnBlockList: 'auf der Sperrliste {list}',
		OnAllowList: 'in der Liste {list} als {label} genannt',
		OnTokenList: 'auf der Token-Liste {list}{sym|true: als {symbol}|false:}',
		OnNoList: '{any|false:auf keiner Liste|true:auf keiner von {n} geprüften Listen: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'Smart Contract',
		NoCodeAtBlock: 'kein Code im Block',
		DelegatedAccount: 'delegiertes Konto (EIP-7702)',
		DeployedDaysBefore:
			'{pinned|true:{days} {days|one:Tag|other:Tage} vor diesem Block bereitgestellt|false:vor {days} {days|one:Tag|other:Tagen} bereitgestellt}',
		SourceReproduced: 'Quellcode hier reproduziert',
		SourceByChannel: 'Quellcode von {channel}',
		SourceNotFound: 'kein Quellcode gefunden'
	},
	cardTag: {
		ListedProtocol: 'in Elumes Tabelle eingetragen{hasCode|true: · {code}|false:}',
		OnAllowList: 'in der Liste {list} genannt'
	},
	tagTitle: {
		OnBlockList: 'eine von {publisher} veröffentlichte Sperrliste: ein Fakt über die Liste',
		DeployedDaysBefore: 'vor Block {block}, in dem das Profil gelesen wurde',
		OnNoList: 'auf keiner der aktivierten Listen',
		ListedProtocol:
			'Elumes Tabelle führt diese Adresse auf dieser Chain unter diesem Namen, und die Code-Prüfung vergleicht ihren Code mit dem hinterlegten: Das sagt, um welchen Smart Contract es sich handelt, nicht, was er mit dem tun wird, was Sie signieren.',
		OnAllowList:
			'Eine Liste, die ein Protokoll über seine eigenen Smart Contracts veröffentlicht: Sie sagt, um welchen Smart Contract es sich handelt, nicht, was er mit dem tun wird, was Sie signieren.'
	},
	code: {
		Matches: 'Code wie hinterlegt',
		Differs: 'Code weicht ab',
		NotRead: 'Code nicht gelesen',
		NoHashOnFile: 'kein Hash hinterlegt'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (beantwortet bei der Aufzeichnung{dated|true:, {day}|false:})',
	flagAnswered: ' ({dated|true:Antwortdatum: {day}|false:heute beantwortet})',
	atBlock: 'gelesen in Block {block}',
	claimBy:
		'{by|GoPlus:laut GoPlus ({hasHost|true:{host}, |false:}ein nicht quelloffener Dienst)|other:laut Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} Bytes',
	days: '{pinned|true:{d} {d|one:Tag|other:Tage} vor diesem Block|false:vor {d} {d|one:Tag|other:Tagen}}',
	daysTitle: 'vor Block {block}',
	block: 'Block {n}',
	nonce: 'Nonce {n}',
	txs: '{more|true:{n} oder mehr Transaktionen|false:{n|one:{n} Transaktion|other:{n} Transaktionen}}',
	list: {
		BlockList: 'auf der Sperrliste {list} (veröffentlicht von {publisher})',
		AllowList: 'in der Liste {list}{hasLabel|true: als {label}|false:} genannt',
		TokenList: 'auf der Token-Liste {list}{hasLabel|true: als {label}|false:}'
	},
	notLoaded: 'nicht lesbar: {titles}',
	goplusCreated:
		'hat {n} {n|one:schädlichen Smart Contract|other:schädliche Smart Contracts} erstellt',
	from: {
		kind: {
			Descriptor: 'eine ERC-7730-Beschreibung',
			TokenList: 'eine Token-Liste, mit der ERC-20-Vorlage',
			SelectorTemplate: 'die ERC-20-Vorlage, anhand des Selektors',
			AbiReproduced: 'Quellcode hier reproduziert{named|true: ({channel})|false:}',
			Reproduced: 'Quellcode hier reproduziert{named|true: ({channel})|false:}',
			AbiByChannel:
				'die von {named|true:{channel}|false:einer Quelle} gelieferte ABI, hier nicht kompiliert',
			ChannelWord:
				'die von {named|true:{channel}|false:einer Quelle} gelieferte ABI, hier nicht kompiliert',
			ListedCode: 'die ABI eines Smart Contracts aus der Liste von Elume',
			SignatureDatabase:
				'eine öffentliche Datenbank für Funktionssignaturen, passend zum Selektor: keine Parameternamen, und eine andere Funktion kann denselben Selektor haben'
		},
		none: 'keine Quelle nennt einen Namen',
		via: '; über die Implementierung {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'bei der Aufzeichnung'
				: recorded
					? `bei der Aufzeichnung (${d})`
					: d === 'today'
						? 'heute'
						: `am ${d}`;
		return `beantwortet ${when}, nicht in Block ${readable(a.after, intl).full}`;
	},
	unlisted: '{n} {n|one:weiterer Token|other:weitere Token} auf keiner Liste',
	likeListed:
		'{kind|Same:gleiches Symbol wie {symbol} auf der Liste {list}, andere Adresse|CaseDiffers:Symbol unterscheidet sich von {symbol} auf der Liste {list} nur in Groß- und Kleinschreibung, andere Adresse|HiddenCharacters:Symbol ist {symbol} auf der Liste {list}, sobald unsichtbare Zeichen entfernt sind, andere Adresse|LookAlike:Symbol sieht aus wie {symbol} auf der Liste {list}, andere Adresse|other:Symbol ähnlich wie {symbol} auf der Liste {list}, andere Adresse}',
	disagree: '{list} gibt für {field} den Wert {listed} an; die Tabelle von Elume nennt {elume}',
	gapReasons: {
		NotAnsweredYet: 'noch nicht beantwortet',
		NoAnswer: 'der Anbieter hat nicht geantwortet',
		ErrorStatus: 'ein Fehlerstatus kam zurück',
		RpcNull: 'der RPC-Knoten hat nichts geliefert',
		NoRecord: 'der Anbieter hat keinen Eintrag dazu',
		ChainNotCovered: 'der Anbieter deckt diese Chain nicht ab',
		SwitchedOff: 'in den Einstellungen ausgeschaltet',
		SkippedForBudget: 'übersprungen, um die Zahl der Anfragen gering zu halten',
		NotRead: 'nicht gelesen',
		IdentifiedByCodeHash: 'nicht abgefragt (über den Code-Hash erkannt)',
		SignersOwnAccount: 'nicht abgefragt (das eigene Konto des Unterzeichners)'
	},
	gapReason: ': {reason}',
	proxyNames: 'benannt nach der Implementierung: {impl} · der Proxy nennt sich selbst {proxy}',
	claimant: {
		Erc7730Descriptor: 'ERC-7730-Beschreibung',
		Attestation: 'Attestierung (ERC-8176)',
		SourceChannel: 'Quelle des Quellcodes',
		TheToken: 'Der Token selbst',
		ExplorerProfile: 'Explorer-Profil',
		ElumeList: 'Listen von Elume',
		ChainDirectory: 'Chain-Verzeichnis',
		CowApi: 'API von CoW',
		ListPublisher: 'Herausgeber der Liste',
		GoPlus: 'GoPlus',
		ElumeInference: 'Deutung von Elume',
		Other: 'Andere Quellen'
	},
	profile: 'Adressprofil',
	deployerOf: 'Profil der bereitstellenden Adresse',
	label: {
		kind: 'Art',
		age: 'Bereitgestellt',
		deployer: 'Bereitgestellt von',
		activity: 'Aktivität',
		balance: 'Guthaben',
		holdings: 'Bestand',
		name: 'Name im Explorer',
		mark: 'Explorer-Markierung',
		goplus: 'GoPlus',
		lists: 'Listen',
		differences: 'Die beiden Quellen definieren es unterschiedlich'
	},
	word: {
		contract: 'Smart Contract',
		noCode: 'kein Code (ein Konto)',
		noCodeAtBlock: 'kein Code in diesem Block',
		deployerSender: 'bereitstellende Adresse (Absender der Erstellungstransaktion)',
		creatorInTx: 'Ersteller (die Adresse, die darin die Erstellung ausgeführt hat)',
		deployerPerSourcify: 'Sourcify: bereitstellende Adresse (Absender der Erstellungstransaktion)',
		creatorPerBlockscout: 'Blockscout: Ersteller (die Adresse, die die Erstellung ausgeführt hat)',
		delegatedTo: 'delegiert an',
		goplusOff: 'in den Einstellungen ausgeschaltet',
		goplusPending: 'wird abgefragt…',
		goplusNoFlag:
			'keine seiner Markierungen in seiner Antwort (es markiert nur, wozu es einen Eintrag hat)',
		goplusNoData: 'keine Daten für diese Chain',
		onNoList: 'auf keiner der aktivierten Listen',
		notOnLoaded: 'auf keiner der gelesenen Listen',
		noListEnabled: 'keine Liste aktiviert',
		listsLoading: 'Listen werden geladen…',
		moreTokens: 'und weitere',
		atLeast: 'oder mehr'
	},
	noProfile: 'Kein Adressprofil',
	gap: 'nicht ermittelt',
	firstSeen: 'erste Transaktion',
	why: 'warum',
	copy: 'Kopieren',
	goplusSays: 'GoPlus meldet: ',
	goplusFlag: {
		Cybercrime: 'in Verbindung mit Cyberkriminalität',
		MoneyLaundering: 'in Verbindung mit Geldwäsche',
		FinancialCrime: 'in Verbindung mit Finanzkriminalität',
		DarkwebTransactions: 'hat Transaktionen mit Darknet-Bezug',
		PhishingActivities: 'in Verbindung mit Phishing',
		StealingAttack: 'in Verbindung mit Diebstahlangriffen',
		BlackmailActivities: 'in Verbindung mit Erpressung',
		Sanctioned: 'sanktioniert',
		Mixer: 'ein Mixer',
		FakeKyc: 'in Verbindung mit gefälschten KYC-Nachweisen',
		FakeToken: 'in Verbindung mit gefälschten Token',
		FakeStandardInterface: 'täuscht eine Standardschnittstelle vor',
		HoneypotRelatedAddress:
			'in Verbindung mit Honeypots (Token, die sich kaufen, aber nicht verkaufen lassen)',
		MaliciousMiningActivities: 'in Verbindung mit schädlichem Mining',
		GasAbuse: 'missbraucht Gas',
		Reinit: 'in Verbindung mit Neuinitialisierung (reinit)',
		BlacklistDoubt: 'Verdacht auf schädliches Verhalten'
	},
	views: {
		label: 'Drei Lesarten derselben Aufrufdaten',
		key: { descriptor: 'Beschreibung', abi: 'ABI', raw: 'Roh' },
		absent: {
			descriptor: 'keine Beschreibung',
			abi: 'keine ABI zum Dekodieren',
			raw: 'keine Aufrufdaten'
		},
		noDescriptor: {
			NoneRegistered: 'dafür ist keine Beschreibung registriert',
			NoCodeAtAddress:
				'kein Code an dieser Adresse in diesem Netzwerk: daher ist keine Beschreibung anwendbar'
		},
		provenance: 'Namen aus: ',
		registry: 'ERC-7730-Register',
		official: 'dem offiziellen Register',
		attested: 'attestiert',
		unattested: 'nicht attestiert',
		template: 'anhand einer Selektor-Vorlage',
		listed: 'anhand der Token-Liste von {by} und der ERC-20-Vorlage',
		selector: 'Selektor',
		length: 'Länge',
		hex: 'Daten',
		digest: 'Hash der Aufrufdaten',
		showAll: 'Alle {n} Bytes anzeigen'
	},
	compare: {
		title: 'Hashes',
		term: {
			calldata: 'Hash der Aufrufdaten (ERC-8213)',
			eip712: 'EIP-712 Digest',
			domain: 'Domain Hash',
			message: 'Message Hash',
			erc191: 'Signatur-Hash (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Hash der EIP-7702-Autorisierung'
		},
		hint: {
			calldata:
				'Eine Wallet oder Hardware-Wallet, die ERC-8213 unterstützt, zeigt beim Blind Signing diesen Hash der Aufrufdaten; er muss genau übereinstimmen',
			eip712:
				'Der tatsächlich signierte Hash; eine Wallet, die einen einzelnen Hash zeigt, sollte diesen zeigen',
			domain:
				'Hardware-Wallets zeigen ihn beim Blind Signing strukturierter Nachrichten als „Domain hash“; er muss übereinstimmen',
			message:
				'Hardware-Wallets zeigen ihn beim Blind Signing strukturierter Nachrichten als „Message hash“; er muss übereinstimmen',
			erc191:
				'Der tatsächlich signierte Hash, mit dem Präfix nach EIP-191; eine Wallet, die einen Hash zeigt, sollte diesen zeigen',
			userOpHash:
				'Der Hash, den der EntryPoint für diese UserOperation berechnet; Wallets oder Bundler, die den userOpHash zeigen, sollten diesen zeigen',
			authorization:
				'Der tatsächlich für diese Autorisierung signierte Hash; eine Wallet oder Hardware-Wallet, die einen Autorisierungs-Hash zeigt, sollte diesen zeigen'
		},
		call: 'Aufruf {n}',
		notComputed: 'nicht berechnet',
		bytes: '{n} Bytes'
	},
	claimMark: 'eigene Angabe',
	claimTitle: 'das eigene Symbol des Tokens (sein symbol()), nicht das einer Liste',
	listsLink: 'Listen und Quellen'
} satisfies PartyText;

/**
 * Le parole delle parti del passaggio ①, delle viste della chiamata e dei digest del passaggio ⑤,
 * in italiano (modelli; `party-words.ts` sceglie ogni frase con lo stesso codice per ogni lingua).
 * `listName` e `answered` restano codice. Il nome di una lista o di un fornitore sta dopo un nome
 * italiano («nella lista {list}», «secondo GoPlus»), mai dopo un articolo.
 */
import { readable } from '#lib/format/amount.ts';
import { answeredDay } from './party-day.ts';
import type { PartyText } from './party-words.ts';

export const PARTY_IT = {
	tag: {
		ListedProtocol: 'presente nella tabella di Elume come {name}{hasCode|true: · {code}|false:}',
		OnBlockList: 'nella lista {list}',
		OnAllowList: 'presente nella lista {list} come {label}',
		OnTokenList: 'nella lista di token {list}{sym|true: come {symbol}|false:}',
		OnNoList: '{any|false:in nessuna lista|true:in nessuna delle {n} liste controllate: {lists}}',
		ProviderFlag: '{provider}{day}: {flag}',
		Contract: 'contratto',
		NoCodeAtBlock: 'nessun codice al blocco',
		DelegatedAccount: 'account delegato (EIP-7702)',
		DeployedDaysBefore:
			'creato {days|one:{days} giorno|many:{days} giorni|other:{days} giorni} {pinned|true:prima di questo blocco|false:fa}',
		SourceReproduced: 'codice sorgente riprodotto qui',
		SourceByChannel: 'codice sorgente da {channel}',
		SourceNotFound: 'nessun codice sorgente trovato'
	},
	cardTag: {
		ListedProtocol: 'presente nella tabella di Elume{hasCode|true: · {code}|false:}',
		OnAllowList: 'presente nella lista {list}'
	},
	tagTitle: {
		OnBlockList:
			'un elenco di indirizzi bloccati pubblicato da {publisher}: un fatto che riguarda l’elenco',
		DeployedDaysBefore: 'prima del blocco {block}, in cui è stato letto il profilo',
		OnNoList: 'in nessuna delle liste attive',
		ListedProtocol:
			'La tabella di Elume registra questo indirizzo con questo nome su questa rete, e il controllo del codice confronta il suo codice con quello registrato: dice di quale contratto si tratta, non che cosa farà con ciò che firmi.',
		OnAllowList:
			'La lista che un protocollo pubblica dei propri contratti: dice di quale contratto si tratta, non che cosa farà con ciò che firmi.'
	},
	code: {
		Matches: 'codice come registrato',
		Differs: 'il codice è diverso',
		NotRead: 'codice non letto',
		NoHashOnFile: 'nessun hash registrato'
	},
	listName: (title) => title,
	listSep: ', ',
	flagRecorded: ' (risposta al momento della registrazione{dated|true:, {day}|false:})',
	flagAnswered: ' (risposta {dated|true:del giorno {day}|false:di oggi})',
	atBlock: 'letto al blocco {block}',
	claimBy:
		'{by|GoPlus:secondo GoPlus ({hasHost|true:{host}, |false:}un servizio a codice chiuso)|other:secondo Blockscout{hasHost|true: ({host})|false:}}',
	bytes: '{n} byte',
	days: '{d|one:{d} giorno|many:{d} giorni|other:{d} giorni} {pinned|true:prima di questo blocco|false:fa}',
	daysTitle: 'prima del blocco {block}',
	block: 'blocco {n}',
	nonce: 'nonce {n}',
	txs: '{more|true:{n} o più transazioni|false:{n|one:{n} transazione|many:{n} transazioni|other:{n} transazioni}}',
	list: {
		BlockList: 'nella lista {list} (pubblicata da {publisher})',
		AllowList: 'presente nella lista {list}{hasLabel|true: come {label}|false:}',
		TokenList: 'nella lista di token {list}{hasLabel|true: come {label}|false:}'
	},
	notLoaded: 'non è stato possibile leggere: {titles}',
	goplusCreated:
		'ha creato {n|one:{n} contratto malevolo|many:{n} contratti malevoli|other:{n} contratti malevoli}',
	from: {
		kind: {
			Descriptor: 'un descrittore ERC-7730',
			TokenList: 'una lista di token, con il modello ERC-20',
			SelectorTemplate: 'il modello ERC-20, dal selettore',
			AbiReproduced: 'codice sorgente riprodotto qui{named|true: ({channel})|false:}',
			Reproduced: 'codice sorgente riprodotto qui{named|true: ({channel})|false:}',
			AbiByChannel:
				'l’ABI fornita da {named|true:{channel}|false:un canale del codice sorgente}, non compilata qui',
			ChannelWord:
				'l’ABI fornita da {named|true:{channel}|false:un canale del codice sorgente}, non compilata qui',
			ListedCode: 'l’ABI di un contratto della lista di Elume',
			SignatureDatabase:
				'un database pubblico di nomi di funzione, cercati per selettore: nessun nome di parametro, e un’altra funzione può avere lo stesso selettore'
		},
		none: 'nulla gli dà un nome',
		via: '; tramite l’implementazione {via}'
	},
	answered: (a, intl, recorded) => {
		const d = answeredDay(a, intl, recorded);
		const when =
			d === 'recorded'
				? 'al momento della registrazione'
				: recorded
					? `al momento della registrazione (${d})`
					: d === 'today'
						? 'oggi'
						: `il giorno ${d}`;
		return `risposta data ${when}, non al blocco ${readable(a.after, intl).full}`;
	},
	unlisted:
		'{n|one:{n} altro token in nessuna lista|many:altri {n} token in nessuna lista|other:altri {n} token in nessuna lista}',
	likeListed:
		'{kind|Same:stesso simbolo di {symbol} nella lista {list}, ma un altro indirizzo|CaseDiffers:il simbolo differisce da {symbol} nella lista {list} solo per maiuscole e minuscole, ma è un altro indirizzo|HiddenCharacters:il simbolo è {symbol} nella lista {list} una volta rimossi i caratteri invisibili, ma è un altro indirizzo|LookAlike:il simbolo somiglia a {symbol} nella lista {list}, ma è un altro indirizzo|other:simbolo simile a {symbol} nella lista {list}, ma un altro indirizzo}',
	disagree: '{list} indica {field} come {listed}; la tabella di Elume ha {elume}',
	gapReasons: {
		NotAnsweredYet: 'nessuna risposta per ora',
		NoAnswer: 'il fornitore non ha risposto',
		ErrorStatus: 'il fornitore ha restituito un errore',
		RpcNull: 'l’RPC non ha restituito nulla',
		NoRecord: 'il fornitore non ne ha traccia',
		ChainNotCovered: 'questa rete non rientra tra quelle coperte dal fornitore',
		SwitchedOff: 'disattivato nelle impostazioni',
		SkippedForBudget: 'saltato per limitare il numero di richieste',
		NotRead: 'non letto',
		IdentifiedByCodeHash: 'non consultato (identificato dall’hash del codice)',
		SignersOwnAccount: 'non consultato (è l’account del firmatario stesso)'
	},
	gapReason: ': {reason}',
	proxyNames: 'nome dato dalla sua implementazione: {impl} · il proxy si chiama {proxy}',
	claimant: {
		Erc7730Descriptor: 'Descrittore ERC-7730',
		Attestation: 'Attestazione (ERC-8176)',
		SourceChannel: 'Canale del codice sorgente',
		TheToken: 'Il token stesso',
		ExplorerProfile: 'Profilo dell’explorer',
		ElumeList: 'Liste di Elume',
		ChainDirectory: 'Elenco di reti',
		CowApi: 'API di CoW',
		ListPublisher: 'Chi pubblica la lista',
		GoPlus: 'GoPlus',
		ElumeInference: 'Inferenza di Elume',
		Other: 'Altre fonti'
	},
	profile: 'Profilo dell’indirizzo',
	deployerOf: 'Profilo del creatore',
	label: {
		kind: 'Tipo',
		age: 'Creazione',
		deployer: 'Creatore',
		activity: 'Attività',
		balance: 'Saldo',
		holdings: 'Token posseduti',
		name: 'Nome sull’explorer',
		mark: 'Segnalazione dell’explorer',
		goplus: 'GoPlus',
		lists: 'Liste',
		differences: 'Le due fonti lo definiscono in modo diverso'
	},
	word: {
		contract: 'contratto',
		noCode: 'nessun codice (un account)',
		noCodeAtBlock: 'nessun codice a quel blocco',
		deployerSender: 'creatore (il mittente della transazione di creazione)',
		creatorInTx: 'creatore (l’indirizzo che vi ha eseguito la creazione)',
		deployerPerSourcify: 'Sourcify: creatore (il mittente della transazione di creazione)',
		creatorPerBlockscout: 'Blockscout: creatore (l’indirizzo che ha eseguito la creazione)',
		delegatedTo: 'delegato a',
		goplusOff: 'disattivato nelle impostazioni',
		goplusPending: 'richiesta in corso…',
		goplusNoFlag:
			'nessuna delle sue segnalazioni nella risposta (segnala solo ciò di cui ha un registro)',
		goplusNoData: 'nessun dato su questa rete',
		onNoList: 'in nessuna delle liste attive',
		notOnLoaded: 'in nessuna delle liste lette',
		noListEnabled: 'nessuna lista attiva',
		listsLoading: 'caricamento delle liste…',
		moreTokens: 'e altri',
		atLeast: 'o più'
	},
	noProfile: 'Nessun profilo dell’indirizzo',
	gap: 'non determinato',
	firstSeen: 'prima transazione',
	why: 'perché',
	copy: 'Copia',
	goplusSays: 'GoPlus segnala: ',
	goplusFlag: {
		Cybercrime: 'coinvolto in crimini informatici',
		MoneyLaundering: 'coinvolto in riciclaggio di denaro',
		FinancialCrime: 'coinvolto in reati finanziari',
		DarkwebTransactions: 'ha transazioni sul dark web',
		PhishingActivities: 'coinvolto in phishing',
		StealingAttack: 'coinvolto in attacchi per sottrarre fondi',
		BlackmailActivities: 'coinvolto in estorsioni',
		Sanctioned: 'sottoposto a sanzioni',
		Mixer: 'un mixer',
		FakeKyc: 'coinvolto in KYC falsi',
		FakeToken: 'coinvolto in token falsi',
		FakeStandardInterface: 'imita un’interfaccia standard',
		HoneypotRelatedAddress: 'legato a honeypot (token che si possono comprare ma non vendere)',
		MaliciousMiningActivities: 'coinvolto in mining malevolo',
		GasAbuse: 'abusa del gas',
		Reinit: 'coinvolto in reinizializzazioni (reinit)',
		BlacklistDoubt: 'sospettato di comportamenti malevoli'
	},
	views: {
		label: 'Tre letture degli stessi dati della chiamata',
		key: { descriptor: 'Descrittore', abi: 'ABI', raw: 'Grezzi' },
		absent: {
			descriptor: 'nessun descrittore',
			abi: 'nessuna ABI con cui decodificare',
			raw: 'nessun dato della chiamata'
		},
		noDescriptor: {
			NoneRegistered: 'non è registrato nessun descrittore',
			NoCodeAtAddress:
				'nessun codice a questo indirizzo su questa rete: non si applica nessun descrittore'
		},
		provenance: 'Nomi da: ',
		registry: 'registro ERC-7730',
		official: 'il registro ufficiale',
		attested: 'attestato',
		unattested: 'non attestato',
		template: 'da un modello per selettore',
		listed: 'dalla lista di token di {by} e dal modello ERC-20',
		selector: 'Selettore',
		length: 'Lunghezza',
		hex: 'Dati',
		digest: 'Digest dei dati della chiamata',
		showAll: 'Mostra tutti i byte ({n})'
	},
	compare: {
		title: 'Digest',
		term: {
			calldata: 'Calldata Digest (ERC-8213)',
			eip712: 'Digest EIP-712',
			domain: 'Domain Hash',
			message: 'Message Hash',
			erc191: 'Digest di firma (EIP-191)',
			userOpHash: 'userOpHash',
			authorization: 'Hash dell’autorizzazione EIP-7702'
		},
		hint: {
			calldata:
				'Un wallet o un hardware wallet compatibile con ERC-8213 mostra questo digest dei dati della chiamata quando firmi alla cieca; deve coincidere esattamente',
			eip712:
				'L’hash che viene davvero firmato; un wallet che mostra un solo hash dovrebbe mostrare questo',
			domain:
				'Gli hardware wallet che firmano alla cieca messaggi strutturati lo mostrano come “Domain hash”; deve coincidere',
			message:
				'Gli hardware wallet che firmano alla cieca messaggi strutturati lo mostrano come “Message hash”; deve coincidere',
			erc191:
				'L’hash che viene davvero firmato, con il prefisso EIP-191; un wallet che mostra un hash dovrebbe mostrare questo',
			userOpHash:
				'L’hash che l’EntryPoint calcola per questa operazione utente; un wallet o un bundler che mostra lo userOpHash dovrebbe mostrare questo',
			authorization:
				'L’hash che viene davvero firmato per questa autorizzazione; un wallet o un hardware wallet che mostra un hash di autorizzazione dovrebbe mostrare questo'
		},
		call: 'chiamata {n}',
		notComputed: 'non calcolato',
		bytes: '{n} byte'
	},
	claimMark: 'dichiarato dal token',
	claimTitle: 'il simbolo dichiarato dal token stesso (il suo symbol()), non quello di una lista',
	listsLink: 'Liste e fonti'
} satisfies PartyText;

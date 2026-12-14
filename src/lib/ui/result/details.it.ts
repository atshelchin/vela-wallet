/**
 * Il dettaglio di un’affermazione in italiano (modelli: `details.ts` sceglie ogni frase con lo
 * stesso codice per ogni lingua e la riempie). `fixed` ha come chiavi l’inglese del core per ogni
 * titolo. Un valore citato sta dopo un nome italiano («il blocco {block}», «del token {token}»,
 * «all’indirizzo {address}») o dopo «di», «da», «su», un verbo, i due punti; una data dopo «il
 * giorno».
 */
import type { DetailsText } from './details.ts';

export const DETAILS_IT = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Codice',
		Nonce: 'Nonce',
		Balance: 'Saldo nativo',
		Name: 'Nome',
		Creation: 'Creazione',
		Age: 'Età',
		Deployer: 'Creatore',
		Transactions: 'Transazioni',
		FirstTransaction: 'Prima transazione',
		Tokens: 'Token posseduti',
		ExplorerMark: 'Segnalazione dell’explorer',
		GoPlus: 'GoPlus'
	},
	rawUnits:
		'{n|one:{n} unità grezza|many:{n} unità grezze|other:{n} unità grezze} del token {token}',
	channelToday: ' (come lo indica oggi il canale)',
	profile: {
		delegated: 'esegue il codice di {delegate} (delega EIP-7702)',
		contract: 'un contratto ({bytes} byte di codice)',
		account: 'nessun codice a questo blocco: un account',
		nonceContract: '{n} (per un contratto: i contratti che ha creato, più uno)',
		nonceAccount:
			'{n|one:{n} transazione inviata|many:{n} transazioni inviate|other:{n} transazioni inviate}',
		creationTx: 'nella transazione {hash}',
		creationBlock: 'blocco {block}',
		creationCalled: 'una transazione verso {address}',
		age: 'creato {days|one:{days} giorno|many:{days} giorni|other:{days} giorni} ({blocks|one:{blocks} blocco|many:{blocks} blocchi|other:{blocks} blocchi}) prima del blocco {block}',
		deployer: '{address} ha inviato la transazione di creazione',
		transactionsAtLeast: '{n} o più (prima pagina di Blockscout)',
		noFirstTransaction: 'nessuna in elenco',
		firstTransaction:
			'{hash}{inBlock|true: nel blocco {block}|false:}{dated|true: ({time})|false:}',
		noTokens: 'nessun token ERC-20',
		moreTokens: ' e altri',
		goplusSource: ' (data_source: {sources})',
		goplusNoFlag:
			'nella risposta di GoPlus nessuno dei suoi campi di segnalazione è impostato per questo indirizzo; GoPlus segnala solo gli indirizzi di cui ha un registro',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus risponde {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} non noto: {why}',
		deployerOf: 'il creatore {address}: '
	},
	refusal: {
		UsageLimit: 'limite di utilizzo raggiunto',
		MethodNotOffered: 'non offre il metodo',
		StatePruned: 'stato eliminato (pruned)',
		AnswerTooLarge: 'risposta troppo grande',
		Timeout: 'tempo scaduto',
		Other: 'richiesta rifiutata'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint} ha risposto{coded|true: (codice di errore {code})|false:} (testo originale): “{message}”',
	SignInUriHost:
		'Il messaggio indica {domain} come sito, ma il suo URI {uri} è su {host}: la sessione a cui dà accesso è di {host}, non di {domain}.',
	SignInResourceHosts: 'Oltre al suo dominio {domain}, il messaggio include risorse su {hosts}.',
	SignInNoExpiry:
		'Il messaggio non indica nessun campo Expiration Time, quindi la sessione che apre non ha una fine dichiarata.',
	SignInLongExpiryFromBlock:
		'Il messaggio non indica nessun Issued At; contando dal blocco letto, {block}{dated|true: ({time})|false:}, scade il giorno {expires}: la sessione a cui dà accesso può restare valida per un anno o più.',
	SignInLongExpiry:
		'Emesso il giorno {issued}, scade il giorno {expires}: la sessione a cui dà accesso può restare valida per un anno o più.',
	TypedDataOtherChain:
		'Accanto al messaggio strutturato, la richiesta indica la rete con chain ID {request}; il suo dominio indica la rete con chain ID {domain}. La firma viene controllata sulla rete con chain ID {domain}, qualunque sia la rete su cui si trova il wallet.',
	PastDeadline:
		'{forToken|true:Per il token {token}, l’orario|false:L’orario} {deadline} è precedente a quello del blocco {block} ({blockTime}).',
	DelegatecallTargets:
		'Il gruppo di chiamate esegue DELEGATECALL verso {targets}: quel codice gira come se fosse il Safe stesso, con il controllo del suo storage e dei suoi asset.',
	InitCode: 'Il codice di inizializzazione della creazione del contratto, {bytes} byte.',
	NoDatabaseNameFits:
		'Il database pubblico di selettori ha {n|one:{n} nome|many:{n} nomi|other:{n} nomi} per {selector}, ma nessuno con argomenti adatti alla lunghezza dei dati della chiamata: la funzione non è identificata.',
	ZoneWithoutCode: 'La zona {zone} dell’ordine non ha codice al blocco {block}.',
	ZoneSeaport11:
		'{head} Secondo il codice pubblicato di Seaport 1.1, la zona di un ordine con restrizioni deve approvare chiunque lo esegua, tranne chi ha creato l’ordine e la zona stessa; un account senza codice non approva nessuno, quindi solo chi ha creato l’ordine o chi possiede la chiave della zona può eseguirlo (finché non vi viene creato del codice).',
	ZoneSeaport:
		'{head} Secondo il codice pubblicato di Seaport {version}, la zona di un ordine con restrizioni deve approvare ogni esecuzione che non invia lei stessa, comprese quelle di chi ha creato l’ordine; un account senza codice non approva nessuno, quindi solo chi possiede la chiave della zona, inviando come zona, può eseguirlo (finché non vi viene creato del codice).',
	AllowanceAtBlock:
		'Al blocco {block}, l’autorizzazione a favore di {spender} sul token {token} è di {amount} unità grezze{expires|true:, con scadenza il giorno {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock:
			'Il canale ha risposto oggi; Elume ha letto il blocco richiesto.',
		BothNow: 'Entrambe sono letture del momento attuale.',
		Unknown: ''
	},
	proxyNone: 'nessuna',
	ProxyReadingsDisagree:
		'{channel} indica come tipo di proxy {kind}, con implementazione {implementations}; Elume ha letto {own}{atBlock|true: (blocco {block})|false:}. {when}',
	earlierWhat:
		' ({accounts|one:{accounts} account|many:{accounts} account|other:{accounts} account}, {slots|one:{slots} slot di storage|many:{slots} slot di storage|other:{slots} slot di storage})',
	EarlierApplied:
		'{n|one:La transazione precedente nel blocco {block} è applicata{what}.|many:Le {n} transazioni precedenti nel blocco {block} sono applicate{what}.|other:Le {n} transazioni precedenti nel blocco {block} sono applicate{what}.}',
	EarlierNotApplied:
		'{n|one:La transazione precedente nel blocco {block} non è applicata.|many:Le {n} transazioni precedenti nel blocco {block} non sono applicate.|other:Le {n} transazioni precedenti nel blocco {block} non sono applicate.}{why|refused: {refused}|node: I nodi hanno risposto (testo originale): “{node}”|other:}',
	AuthorizationAllChains:
		'Il chain ID di questa autorizzazione è 0: è valida su tutte le reti e, su ognuna, delega l’account al codice di {delegate}.',
	nonceAt: ' (blocco {block})',
	nonceOnChain:
		' Questo vale sulla rete con chain ID {chain}; l’autorizzazione è valida su tutte le reti e su un’altra rete la situazione può essere diversa.',
	nonceStanding: {
		AlreadyUsed:
			'Il suo nonce è {signed}; il nonce dell’account{atBlock|true:{at}|false:} è {current}: già usato, non avrà effetto.',
		UsableNow:
			'Il suo nonce è {signed}, lo stesso dell’account{atBlock|true:{at}|false:}: può avere effetto subito se la invia qualcun altro.',
		UsableInOwnTransaction:
			'Il suo nonce è {signed}, uno in più del nonce dell’account{at}, {current}: può avere effetto in una transazione inviata dall’account stesso.',
		LaterNonce:
			'Il suo nonce è {signed}, successivo al nonce dell’account{at}, {current}: può avere effetto solo dopo che saranno usati i nonce che lo precedono.',
		NotDetermined:
			'Il suo nonce è {signed}; il nonce dell’account non è determinato (il suo firmatario non è noto, oppure il suo nonce non è stato letto), quindi non si sa se possa avere effetto.'
	},
	DelegationAssumed:
		'La richiesta viene letta come se l’account eseguisse il codice di {delegate} (ipotesi, non lettura).',
	OtherEvents:
		'{n|one:{n} log non è un evento di token standard; ciò che può riportare non viene mostrato.|many:{n} log non sono eventi di token standard; ciò che possono riportare non viene mostrato.|other:{n} log non sono eventi di token standard; ciò che possono riportare non viene mostrato.}',
	RegistryUnread:
		'Non è stato possibile leggere il registro ERC-7730 ({reason}): qui niente viene mostrato come lo descriverebbe un descrittore.',
	envOwnHeader:
		'l’orario, il coinbase e la casualità del blocco sono quelli della sua intestazione',
	envShifted:
		'l’orario del blocco (+{seconds} s), il coinbase e la casualità sono presi dal blocco in cui è stato letto lo stato',
	envEthereums:
		' (quelle di Ethereum; quelle proprie della rete con chain ID {chain} possono essere diverse)',
	RunEnvironment:
		'Non viene addebitata nessuna commissione di gas (GASPRICE e BASEFEE valgono 0), mentre la richiesta reale paga anche il gas; il nonce dell’account del mittente non viene controllato; {header}. Regole: {rules}{other}.',
	ordersNamed:
		'; né per {n|one:l’unico indirizzo indicato|many:gli indirizzi ({n}) indicati|other:gli indirizzi ({n}) indicati} dal codice del suo delegato',
	OrdersRefused:
		'Rifiutata: un indirizzo diverso dall’account ha chiesto all’account 1 wei tramite {tried}, e l’account non l’ha inviato{named} (rilevato con una chiamata di prova; altre funzioni e altri chiamanti non sono stati provati).',
	Precompile:
		'{address} è un contratto precompilato ({name}): è codice integrato nella rete, a quell’indirizzo non si può creare nessun contratto e il valore inviato non si può recuperare.',
	NoCodeAt: '{role^} {address} non ha codice al blocco {block}.',
	signerIsSender: ', il mittente',
	signerNotSender: ', non il mittente: delega quell’account, non quello del mittente',
	signerForm: {
		YParity: '',
		LegacyV: ' (indicato con il v legacy = {v}, letto come parità v − 27)',
		HighS:
			' (il suo s è nella metà superiore: rifiutato così com’è scritto, valido una volta portato s nella forma bassa)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'L’autorizzazione {index} è firmata con un s alto. Il protocollo la rifiuta così com’è scritta (EIP-2), ma chiunque la possieda può portare s nella forma bassa, e quella è un’autorizzazione valida di {signer}: la delega può comunque avvenire.{given|true: In questa transazione è fornita così com’è scritta, quindi viene ignorata.|false:}',
	SafeSignsMessage:
		'Una volta eseguita, fa sì che il Safe {safe} segni come firmato un messaggio di {bytes} byte (hash SafeMessage {hash}): da quel momento il suo controllo ERC-1271 accetta quel messaggio come firma del Safe, senza che nessun proprietario firmi di nuovo.{mayBeHash|true: Il messaggio è di 32 byte: potrebbe essere l’hash di qualsiasi cosa, quindi non se ne può ricavare che cosa accetta il Safe.|false:}',
	TrailingBytes:
		'{bytes} byte dei dati della chiamata vengono dopo tutti gli argomenti mostrati: il codice chiamato può leggerli, e qui nulla mostra che cosa contengano.',
	DutchAuctionAt:
		'{now} all’orario del blocco {block}{dated|true: ({time})|false:}; passa da {startAmount} il giorno {start} a {endAmount} il giorno {end}{zero|true:, quando vale zero|false:}.',
	DutchAuction:
		'L’elemento di contropartita {item} scende da {startAmount} a {endAmount} tra il giorno {start} e il giorno {end}{zero|true:: se l’ordine viene eseguito verso la fine, per questo elemento si paga (quasi) nulla|false:}.',
	proceedsNone: '{@who|signer:non ne ricevi nulla|observer:il mittente non ne riceve nulla}',
	proceedsSome: '{@who|signer:ricevi almeno {amount}|observer:il mittente riceve almeno {amount}}',
	proceedsEach:
		'almeno {other} va a {recipient}, cioè {share} di ciò che l’ordine paga in quel token ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: 1% o meno, il resto è pagato {@who|signer:a te|observer:al mittente}, quindi è una commissione, non una quota dei ricavi.',
	SignerDelegated:
		'{account} esegue il codice di {delegate}{atBlock|true: al blocco {block}|false:}.',
	readHash: ' ({hash})',
	readChain: ' sulla rete con chain ID {chain}',
	ReadAtFirst:
		'Blocco {block}{h}{chain}, quello precedente al blocco della transazione {tx}: lo stato da cui parte la simulazione (la transazione è la prima del suo blocco).',
	ReadAtApplied:
		'Subito prima della transazione {tx} (indice {position} del blocco {next}){chain}: lo stato dopo il blocco {block}, con le transazioni precedenti del blocco applicate.',
	ReadAtNotApplied:
		'Lo stato dopo il blocco {block}{h}{chain}, non subito prima della transazione {tx} (indice {position} del blocco {next}): le{indexed|true: {index}|false:} transazioni che la precedono in quel blocco non sono applicate.',
	ReadAt:
		'blocco {block}{h}{chain}{latest|true:, il più recente quando è iniziata l’analisi|false:}',
	channel: {
		SaysVerified: 'dichiara verificato{said|true: ({text})|false:}',
		NotVerified: 'non verificato',
		NoAnswer: 'nessuna risposta utilizzabile{said|true: ({text})|false:}',
		NotForThisChain: 'non copre questa rete',
		NotAsked: 'non consultato'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} su {channel}, {language}, compilatore {compiler}{today}',
	calledWhose: { implementation: 'dell’implementazione', contract: 'del contratto' },
	channelUnnamed: 'il canale',
	CalledReproduced: '{signature} (hash calcolato qui dall’ABI riprodotta {whose})',
	CalledFunction:
		'{signature}, dall’ABI {whose}. La firma di funzione corrisponde davvero a {selector}, ma l’ABI da cui viene è una dichiarazione di {channel}, non riprodotta qui.',
	DecodedReproduced:
		'decodificato qui con l’ABI del codice sorgente che riproduce il codice sulla blockchain (nomi da quel codice sorgente)',
	Decoded:
		'Decodificato qui con l’ABI fornita da {channel}, che non è stata riprodotta qui: i tipi e i nomi dei parametri sono una sua dichiarazione.',
	fixed: {
		'No verified sources':
			'Nessun canale che ha risposto ha il codice sorgente di questo contratto, quindi non si può leggere che cosa fa.',
		'What a simulation cannot promise':
			'La blockchain può cambiare prima che la richiesta venga inclusa (saldi, prezzi, autorizzazioni, altre transazioni prima), quindi l’esito può essere diverso anche se ogni numero qui sopra è esatto per lo stato su cui è stata eseguita la simulazione.',
		"Events are the tokens' own account":
			'Gli eventi dei token sono ciò che i contratti dei token hanno scelto di emettere, e anche balanceOf, symbol() e decimals() sono codice loro: un contratto può emettere o rispondere qualsiasi cosa. Le variazioni della moneta nativa vengono invece dallo stato simulato stesso.',
		'Upgradeable proxy':
			'Il codice che viene eseguito è indicato nel proxy, quindi chi lo controlla può sostituirlo con altro codice in qualsiasi momento. Ciò che segue lo descrive com’è adesso.',
		'Delegates the account (EIP-7702)':
			'La transazione contiene autorizzazioni EIP-7702: ciascuna di quelle che il protocollo applica imposta il codice dell’account del suo firmatario su quello del contratto indicato, che da quel momento controlla tutto ciò che l’account possiede. Accanto a ciascuna è indicato se viene applicata.',
		'What the signed authorization does':
			'Una volta firmata, questa tupla è un permesso che chiunque la possieda può includere in una transazione EIP-7702 (tipo 4), inviata da qualsiasi account: il protocollo imposta allora il codice dell’account del firmatario su quello del delegato, e quel codice controlla tutto ciò che l’account possiede, finché un’altra autorizzazione non lo sostituisce.',
		'Transaction type: not stated':
			'Nessun tipo e nessun campo specifico di un tipo: decide il wallet.',
		'Names shown for addresses':
			'Nomi e simboli dei token vengono dai contratti dei token stessi, e i nomi ENS da record inversi verificati anche con la risoluzione diretta: un contratto può darsi qualsiasi nome. Accanto a ogni nome è mostrato l’indirizzo.',
		'What the items are worth':
			'Qui i prezzi non sono noti: confronta ciò che l’ordine cede con ciò che torna a chi lo ha creato.',
		'Who the spender is':
			'Qui non si controlla se l’indirizzo autorizzato sia un contratto noto o l’account di qualcuno.',
		'What accepts this signature':
			'La firma di un messaggio viene controllata dal codice o dal servizio a cui viene consegnata; la richiesta non dice quale, quindi non è determinato come verrà accettata.',
		'Where this signature is used':
			'Nulla, nella firma di un messaggio, la lega a un sito, a un contratto o a una rete, a meno che non lo faccia il suo testo; dove verrà usata non è determinato dalla richiesta.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'La prima riga ha il formato di un messaggio di accesso (Sign-In with Ethereum). Il dominio che indica non è stato confrontato con il sito che chiede la firma, e il resto del messaggio non è stato analizzato.'
	}
} satisfies DetailsText;

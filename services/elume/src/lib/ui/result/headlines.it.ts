/**
 * Le parole dei passaggi in italiano (modelli: li collega `headlines.ts`). Le etichette sono nomi
 * brevi, in minuscolo dopo la prima parola; i conteggi scelgono la forma con le categorie italiane
 * (one, many, other), con «nessun…» per lo zero dove suona naturale.
 */
import type { LayerTemplates } from './headlines.ts';

export const LAYER_IT = {
	name: {
		facts: 'Fatti',
		simulation: 'Simulazione',
		declarations: 'Dichiarazioni',
		interpretation: 'Inferenza',
		unknown: 'Non noto'
	},
	call: 'chiama la funzione {fn} del contratto {contract}',
	facts:
		'{n|one:{n} fatto letto o calcolato|many:{n} fatti letti o calcolati|other:{n} fatti letti o calcolati}',
	fails: '{known|true:fallisce: {why}|false:fallisce sullo stato attuale della blockchain}',
	changes:
		'{n|one:{n} modifica di saldo o di autorizzazione|many:{n} modifiche di saldo o di autorizzazione|other:{n} modifiche di saldo o di autorizzazione}',
	noChange: 'nessuna modifica agli asset',
	notRun: 'questa volta non simulata',
	noSim: 'le firme non vengono simulate',
	declarations:
		'{n|=0:nessuna dichiarazione di terzi|one:{n} dichiarazione di terzi|many:{n} dichiarazioni di terzi|other:{n} dichiarazioni di terzi}',
	interpretation:
		'{n|=0:nessuna inferenza|one:{n} inferenza|many:{n} inferenze|other:{n} inferenze}',
	unknown:
		'{some|false:{limits|false:nessuno|true:{g|one:{g} limite valido per ogni simulazione|many:{g} limiti validi per ogni simulazione|other:{g} limiti validi per ogni simulazione}}|true:{n|one:{n} aspetto non determinato questa volta|many:{n} aspetti non determinati questa volta|other:{n} aspetti non determinati questa volta}{limits|true:, {g|one:{g} limite valido per ogni simulazione|many:{g} limiti validi per ogni simulazione|other:{g} limiti validi per ogni simulazione}|false:}}',
	none: 'nessuno',
	more: 'Altro ({n})',
	generic: 'Limiti di ogni simulazione · {n}',
	legend: {
		rows: 'Il grado di ogni valore',
		steps: 'Ogni passaggio',
		fact: 'Fatto: letto direttamente dalla richiesta o dalla blockchain',
		simulation:
			'Simulazione: ciò che ha mostrato un’esecuzione di prova qui; sulla blockchain può andare diversamente',
		claim:
			'Dichiarazione: ciò che afferma qualcun altro, riportato com’è, con l’indicazione di chi lo dice',
		interpretation: 'Inferenza: ciò che Elume o l’AI deducono dalle prove; può essere sbagliato',
		established: 'completato',
		toRead: 'qui qualcosa non è stato determinato',
		checking: 'controllo ancora in corso; ciò che vedi si aggiorna qui'
	},
	raw: 'Dati grezzi',
	notable: 'da notare',
	listing: 'I loghi vengono dalla lista di token {host}',
	legendAsk: 'Che cosa significano i gradi',
	steps: {
		facts: 'Richiesta e contratto',
		simulation: 'Simulazione',
		declarations: 'Dichiarazioni',
		interpretation: 'Inferenza',
		unknown: 'Non noto',
		compare: '{@who|signer:Confronta con il tuo wallet|observer:Confronta con un wallet}'
	},
	established: 'completato',
	toRead: 'qui qualcosa non è stato determinato',
	toReadWhat:
		'{first}{hasSecond|true:, {second}|false:}{more|=0:|one: e {more} altro|many: e altri {more}|other: e altri {more}}',
	toReadCount:
		'{n|one:{n} aspetto non determinato|many:{n} aspetti non determinati|other:{n} aspetti non determinati}',
	status:
		'{parts|=0:{network|true:Il resto è completato; scegli una rete per simulare la richiesta.|false:{complete|true:Tutti i controlli sono terminati; ciò che non è stato possibile determinare è elencato nei passaggi.|false:Tutti i controlli sono stati eseguiti, ma il report non è completo{sim|true:: la simulazione non è stata eseguita|false:{read|true:: alcune letture non sono avvenute|false:{open|=0:: vedi che cosa segna ◐ in ciascun passaggio|one:: {open} elemento non è stato determinato (◐ nei passaggi)|many:: {open} elementi non sono stati determinati (◐ nei passaggi)|other:: {open} elementi non sono stati determinati (◐ nei passaggi)}}}.}}|one:{parts} parte del report è ancora in fase di controllo.{network|true: Scegli una rete per simulare la richiesta.|false:}|many:{parts} parti del report sono ancora in fase di controllo.{network|true: Scegli una rete per simulare la richiesta.|false:}|other:{parts} parti del report sono ancora in fase di controllo.{network|true: Scegli una rete per simulare la richiesta.|false:}}',
	log: 'Log',
	compareHead:
		'{@who|signer:{n|one:{n} valore da confrontare con il tuo wallet|many:{n} valori da confrontare con il tuo wallet|other:{n} valori da confrontare con il tuo wallet}|observer:{n|one:{n} valore da confrontare con ciò che mostra un wallet|many:{n} valori da confrontare con ciò che mostra un wallet|other:{n} valori da confrontare con ciò che mostra un wallet}}',
	asRpc: 'come l’ha restituito un RPC, non dimostrato',
	checking: 'Controllo in corso…',
	all: '{n|one:L’unica affermazione|many:Tutte le {n} affermazioni|other:Tutte le {n} affermazioni}',
	noDigest:
		'Nessun riepilogo · {n|one:l’unica affermazione|many:tutte le {n} affermazioni|other:tutte le {n} affermazioni}',
	digest: {
		label: {
			network: 'Rete',
			from: 'Da',
			signer: 'Firmatario',
			sender: 'Mittente',
			smartAccount: 'Smart account',
			to: 'Verso',
			verifying: 'Contratto di verifica',
			amount: 'Importo',
			primaryType: 'Tipo',
			safeVersion: 'Versione del Safe',
			attempted: 'Trasferimenti tentati prima del fallimento',
			eventDiff: 'Eventi e saldo',
			code: 'Codice',
			source: 'Codice sorgente',
			proxy: 'Proxy',
			delegate: 'Delegato',
			function: 'Funzione',
			outcome: 'Esito',
			gas: 'Gas',
			changes: '{@who|signer:I tuoi asset|observer:Gli asset del mittente}',
			state: 'Stato letto',
			erc7730: 'ERC-7730',
			token: 'Token',
			fnName: 'Funzione',
			contractName: 'Nome',
			selector: 'Selettore',
			compiler: 'Compilatore',
			otherChanges: 'Un altro account',
			signerChanges: '{@who|signer:Tu (il firmatario)|observer:Il firmatario}',
			signerDelegated: '{@who|signer:Il tuo account esegue|observer:L’account del mittente esegue}',
			orderGives: 'Cede',
			orderGets: 'Riceve in cambio',
			orderToOthers: 'Pagato ad altri',
			allowance: 'Autorizzazione',
			spender: 'Autorizzato'
		},
		word: {
			delegateCode: ' (codice delegato con EIP-7702)',
			reachedThenReverted: 'raggiunto (poi l’intera chiamata è fallita)',
			safeBySingletonAtSlot0: 'dal singleton Safe pubblicato nello slot 0 del proxy',
			safeByVersionCall: 'da VERSION() del contratto',
			safeByGetOwners: 'dalla risposta a getOwners()',
			safeByRequestTypeOnly: 'solo dal tipo della richiesta',
			rawUnits: 'unità grezze',
			contractReason: 'il motivo indicato dal contratto',
			to: '→',
			completed: 'completata',
			notCompleted: 'non completata',
			chosen: 'scelta',
			hasCode: 'ha codice',
			noCode: 'nessun codice',
			reproduced: '{named|true:da {c}, riprodotto qui|false:riprodotto qui}',
			channelSays: 'da {named|true:{c}|false:un canale}, non riprodotto qui',
			notFound: 'non trovato',
			notChecked: 'non controllato',
			noProxy: 'no',
			proxy: 'sì',
			upgradeable: 'con codice sostituibile',
			succeeds: 'arriva fino in fondo (nessun revert)',
			reverts: 'fallisce',
			panic: 'panic',
			halt: 'interrotta',
			noData: 'nessun dato sul fallimento',
			refused: 'rifiutata',
			inconclusive: 'non conclusiva',
			notRun: 'non eseguita',
			noChain: 'nessuna rete',
			skipped: 'ignorata',
			noRunSignature: 'le firme non vengono simulate',
			noChange: 'nessuna modifica letta',
			noChangePower:
				'nessuna in questa transazione in sé; ciò che consente dopo si trova sulla scheda alla voce “In seguito”',
			wei: 'wei',
			descriptor: 'ha un descrittore',
			attested: 'attestato',
			notAttested: 'non attestato',
			registryOfficial: 'dal registro ufficiale',
			viaImplementation: 'per l’implementazione eseguita dal proxy',
			noDescriptor: 'nessun descrittore',
			pending: 'controllo in corso…',
			notAnswered: 'nessuna risposta',
			sourceServed: 'fornisce il codice sorgente',
			sourceServedReproduced: 'fornisce il codice sorgente, riprodotto qui',
			chainNamed: 'indica la rete',
			listed: 'in lista',
			codeMatches: 'il codice coincide',
			codeDiffers: 'il codice è diverso',
			selfDeclared: 'simbolo dichiarato dal token',
			logos: 'loghi dei token',
			byReproduced: 'dal codice sorgente riprodotto qui',
			byChannel: '{named|true:dall’ABI fornita da {c}|false:dall’ABI di un canale}',
			byDatabase: 'ipotizzato da un database di selettori',
			byListedCode: 'dal codice nella lista di Elume',
			nameFromSources: 'il nome nel codice sorgente riprodotto qui',
			nameFromChannel:
				'{named|true:il nome nel codice sorgente fornito da {c}|false:il nome nel codice sorgente di un canale}',
			nameListed: 'la lista di Elume',
			nameEns: 'ENS',
			nameSelf: 'autodichiarato'
		},
		group: { request: 'Richiesta', contract: 'Contratto' },
		you: '{@who|signer:te|observer:il mittente}',
		items: '{n|one:{n} elemento|many:{n} elementi|other:{n} elementi}',
		bytesOf: '{n} byte',
		moreItems: '{n|one:{n} altro|many:altri {n}|other:altri {n}}',
		less: 'meno',
		assetsOf: '{safe|true:Asset del Safe {short}|false:Asset dell’indirizzo {short}}',
		statements: '{n|one:{n} affermazione|many:{n} affermazioni|other:{n} affermazioni}',
		eventDiff:
			'{rounding|true:l’evento indica {event}{sym|true: {symbol}|false:}, il saldo è cambiato di {balance}: {difference} {difference|one:unità|many:unità|other:unità} di base (arrotondamento)|false:gli eventi del token e la variazione del suo saldo non coincidono: l’evento indica {event}{sym|true: {symbol}|false:}, il saldo è cambiato di {balance}, una differenza di {difference}}',
		created:
			'{block|true:creato nel blocco {b}|false:}{both|true: · |false:}{time|true:creato il giorno {at}|false:}',
		txs: '{n|one:{n} transazione|many:{n} transazioni|other:{n} transazioni}',
		creator: 'creato da',
		copy: 'Copia',
		lowBitsSender:
			'{@who|signer:i suoi ultimi 20 byte sono il tuo indirizzo|observer:i suoi ultimi 20 byte sono l’indirizzo del mittente}',
		rawValue: 'valore grezzo',
		argYou: '{@who|signer:tu, il mittente|observer:il mittente stesso}'
	},
	subject: {
		request: 'La richiesta',
		simulation: 'Questa simulazione',
		signature: 'La firma',
		chain: 'Letto dalla blockchain',
		gaps: 'Non determinato',
		listing: 'Loghi',
		call: 'Chiamata'
	}
} satisfies LayerTemplates;

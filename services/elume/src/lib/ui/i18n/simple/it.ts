/**
 * Le parole della vista semplice intorno all’immagine, il selettore della rete, le schermate di
 * errore e gli strumenti. Le frasi vere e proprie vengono dal brief del core. Si dà del tu; numeri
 * e plurali da `#lib/locale/format.ts` (categorie one / many / other).
 */
import { formatNumber, pluralOf } from '#lib/locale/format.ts';
import type { PluralForms } from '../format.ts';
import type { SimpleMessages } from './types.ts';

/** Un numero con il raggruppamento italiano anche a quattro cifre («1.234»). */
const num = (n: number) => formatNumber('it', n);
/** La forma per `n` (one / many / other); `{n}` nella forma è il numero. */
const form = (n: number, forms: PluralForms) =>
	(forms[pluralOf('it', n)] ?? forms.other).replaceAll('{n}', num(n));

export const simpleIt: SimpleMessages = {
	code: 'it',
	mode: { label: 'Vista', simple: 'Semplice', pro: 'Pro' },
	// Senza rete non c’è un simbolo: «0,5 in moneta nativa» si legge con qualsiasi numero.
	native: (s) => (s ? `${s} (la moneta nativa di questa rete)` : 'in moneta nativa'),
	nativeAlone: 'moneta nativa',
	/** An array argument by its length ("3 items"). */
	arrayItems: (n) => form(n, { one: '{n} elemento', many: '{n} elementi', other: '{n} elementi' }),
	tokenPending: 'un token (lettura del nome in corso)',
	kindPlain: {
		Transaction: 'Transazione',
		'Typed data (EIP-712)': 'Messaggio da firmare',
		'Message (personal_sign)': 'Messaggio da firmare',
		'Raw signature (eth_sign)': 'Messaggio da firmare',
		'ERC-4337 user operation': 'Operazione di uno smart account',
		'Batch of calls (EIP-5792)': 'Gruppo di chiamate',
		'EIP-7702 authorization': 'Autorizzazione EIP-7702'
	},
	backToSimple: 'Torna alla Vista semplice',
	safeLater: {
		revoke:
			'La firma da sola non cambia nulla; quando il Safe esegue la transazione, il permesso viene revocato.',
		grant:
			'La firma da sola non cambia nulla; il permesso ha effetto quando il Safe esegue la transazione.',
		control:
			'La firma da sola non cambia nulla; il controllo viene ceduto quando il Safe esegue la transazione.',
		moves:
			'La firma da sola non cambia nulla; gli asset si spostano quando il Safe esegue la transazione.'
	},
	// Prima dell’indirizzo, senza articolo: «Safe 0x12…».
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Questa firma è scaduta${d ? ` (scadenza: ${d})` : ''}: sulla blockchain così com’è ora, non si può più usare.`,
		nonceUsed:
			'Il nonce di questa firma è già stato usato: sulla blockchain così com’è ora, non si può più usare.',
		notYet: (why) =>
			why ? `Questa firma non ha ancora effetto: ${why}.` : 'Questa firma non ha ancora effetto.',
		ignored: () =>
			'La rete ignorerebbe questa delega: non ha effetto (il motivo è indicato sotto).',
		reasons: {
			NoApprovalToPermit2: 'il firmatario non ha autorizzato Permit2 a spendere questo token',
			NoApprovalToConduit: 'ciò che l’ordine cede non è autorizzato per Seaport (o il suo conduit)',
			NotOwner: 'il firmatario non possiede questi elementi',
			EarlierNonce: 'una firma con un nonce precedente non è ancora stata usata'
		},
		was: ' Cosa dice: ',
		ifEffective: ' Se avesse effetto: ',
		caption: {
			Expired: 'scaduta: non si può più usare',
			NonceUsed: 'nonce usato: non si può più usare',
			NotYetEffective: 'non ha ancora effetto',
			Ignored: 'ignorata dalla rete'
		}
	},
	skipped: (w) =>
		({
			simulated:
				'Questa volta non è stata eseguita alcuna simulazione (il motivo è nella Vista Pro).',
			read: 'Questa volta non è stato letto nulla dalla blockchain (il motivo è nella Vista Pro).',
			checked: 'Questa volta il contratto non è stato controllato (il motivo è nella Vista Pro).',
			rendered:
				'Questa volta non è stato usato alcun descrittore per wallet (il motivo è nella Vista Pro).'
		})[w],
	moreItems: (n) =>
		`${form(n, { one: 'Un altro elemento', many: 'Altri {n} elementi', other: 'Altri {n} elementi' })} in questa richiesta`,
	fewer: 'Mostra meno',
	watch: 'Da tenere d’occhio',
	moreArgs: (n) =>
		form(n, {
			one: 'Un altro argomento',
			many: 'Altri {n} argomenti',
			other: 'Altri {n} argomenti'
		}),
	watchMore: (n) => form(n, { one: 'Un altro', many: 'Altri {n}', other: 'Altri {n}' }),
	means: 'Cosa significa',
	unsure: (n) =>
		form(n, {
			one: '1 cosa di cui Elume non è certo',
			many: '{n} cose di cui Elume non è certo',
			other: '{n} cose di cui Elume non è certo'
		}),
	checking: 'Controllo ancora in corso: può cambiare.',
	howKnown: 'Come lo sa Elume?',
	failsCaption: 'Non avviene',
	unglossedUnknown: (n) =>
		form(n, {
			one: 'Una di queste non ha ancora una spiegazione in parole semplici: vedila nella Vista Pro',
			many: '{n} di queste non hanno ancora una spiegazione in parole semplici: vedile nella Vista Pro',
			other:
				'{n} di queste non hanno ancora una spiegazione in parole semplici: vedile nella Vista Pro'
		}),
	signingMovesNothing: 'la firma da sola non sposta alcun asset',
	noBrief:
		'Questa registrazione non ha una lettura in parole semplici: quando è stata fatta, il motore non la forniva ancora.',
	unglossed: (n) =>
		`${form(n, { one: 'Un altro rilievo', many: 'Altri {n} rilievi', other: 'Altri {n} rilievi' })} per cui Elume non ha ancora una spiegazione in parole semplici`,
	raw: {
		raw: 'Richiesta grezza',
		reading: 'La lettura di Elume',
		label: 'Mostra',
		formatted: 'Come l’hai incollata, impaginata per la lettura',
		expand: 'Espandi',
		collapse: 'Comprimi',
		copy: 'Copia la richiesta',
		typed: 'Messaggio strutturato, espanso',
		typedNote:
			'Lo stesso messaggio, solo con un nuovo rientro per leggerlo: il testo del messaggio strutturato nei params, interpretato e riscritto.',
		copyTyped: 'Copia il messaggio strutturato'
	},
	legend: {
		solid: 'linea continua: avviene quando la transazione viene inclusa in un blocco',
		dashed: 'linea tratteggiata: può avvenire in seguito'
	},
	flow: {
		label: 'Chi riceve cosa',
		you: 'Tu',
		yourAccount: 'Il tuo account',
		yourAsset: (s) => `I tuoi ${s}`,
		// `o` è «Safe 0x…» (m.safe) o un indirizzo nudo: «USDC del Safe 0x…», «USDC di 0x…».
		ownedAsset: (o, s) => (o.startsWith('Safe ') ? `${s} del ${o}` : `${s} di ${o}`),
		someone: 'Qualcuno',
		anyone: 'Chi esegue l’ordine',
		newContract: 'Nuovo contratto',
		canUse: 'può spendere',
		unlimited: 'senza limite',
		upTo: (a) => `fino a ${a}`,
		forever: 'senza scadenza',
		until: (d) => `fino al giorno ${d}`,
		once: 'una volta',
		control: 'controllo',
		signIn: 'accesso',
		signature: 'firma',
		call: 'chiamata',
		deploy: 'creazione',
		revoke: 'permesso revocato',
		about: 'circa',
		atLeast: 'almeno',
		nothingMoves: 'Quando firmi, dal tuo wallet non esce nulla.',
		nothingMovesAccount: 'Quando viene eseguita, da quell’account non esce nulla.',
		hookBefore: 'prima dello scambio',
		hookAfter: 'dopo lo scambio',
		runsCode: 'esegue quel codice come se fosse il proprio',
		items: (n, k) =>
			`${form(n, { one: '{n} elemento', many: '{n} elementi', other: '{n} elementi' })}${k ? ` (${form(k, { one: '{n} collezione', many: '{n} collezioni', other: '{n} collezioni' })})` : ''}`,
		knownCaption: {
			listed: 'codice uguale a quello registrato',
			differs: 'il codice è diverso da quello registrato',
			source: 'nome dal suo codice sorgente',
			unnamed: 'Elume non conosce questo indirizzo'
		}
	},
	network: {
		ask: 'Questa richiesta non indica una rete: scegline una per simularla',
		anyChain:
			'Questa autorizzazione ha chain ID 0: è valida su ogni rete in cui il nonce dell’account corrisponde. Scegli la rete su cui simularla',
		more: 'Altre',
		fewer: 'Meno',
		other: 'Altra',
		chainId: 'Chain ID',
		rpc: 'URL RPC (facoltativo)',
		run: 'Simula',
		last: (name) => `Usata l’ultima volta: ${name}`,
		useLast: (name) => `Simula sulla rete ${name}`,
		change: 'Cambia',
		chosen: (name) => `Rete scelta da te: ${name}`,
		linked: (name) => `Rete impostata dal link che hai aperto: ${name}`,
		recorded: (name) => `Rete registrata: ${name}`,
		badChain: 'Un chain ID è un numero',
		search: 'Cerca una rete per nome o chain ID',
		noMatch: 'Nessuna rete con questo nome; inserisci il suo chain ID qui sotto',
		notListed:
			'Non è in elenco? Inserisci il chain ID della rete (lo trovi nelle impostazioni di rete del tuo wallet).',
		loading:
			'Caricamento dell’elenco completo delle reti; le reti di Elume si possono già cercare.',
		unreachable:
			'Non è stato possibile caricare l’elenco completo delle reti, quindi la ricerca riguarda solo le reti di Elume. Per qualsiasi altra rete, inserisci il suo chain ID qui sotto.',
		closest: 'Nessuna rete con esattamente questo nome; la più vicina:',
		testnet: 'testnet',
		notRuled: (name) =>
			`Elume non ha regole proprie per la rete ${name}: la simulazione usa le regole attuali di Ethereum e lo indica.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Questa richiesta è troncata o danneggiata',
				body: 'Inizia come una richiesta copiata da un wallet, ma non si riesce a leggerla fino alla fine. Copiala di nuovo per intero.',
				whole: true
			},
			'Not a request': {
				title: 'Questa non è una richiesta',
				body: 'Elume legge una transazione o una richiesta di firma copiata da un wallet: un oggetto JSON con un campo "method" (il nome del metodo).',
				whole: true
			},
			'Not a signature request': {
				title: 'Questo metodo non chiede una firma',
				body: 'Non ti chiede di firmare né di inviare nulla. Elume legge transazioni, firme di messaggi strutturati, messaggi e operazioni utente.'
			},
			'Malformed parameters': {
				title: 'I parametri non sono utilizzabili',
				body: 'Il metodo è riconosciuto, ma i suoi parametri sono incompleti o hanno una forma sbagliata.'
			},
			'Not a request Elume reads': {
				title: 'Elume non riconosce questo oggetto',
				body: 'Non ha un campo "method" e non sembra una transazione, un gruppo di chiamate (wallet_sendCalls), un messaggio strutturato EIP-712, un’operazione utente o l’esportazione di una transazione Safe.',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: 'Questo gruppo di chiamate non si può leggere',
				body: 'Sembra un gruppo di chiamate di un wallet (wallet_sendCalls), ma una sua parte non è corretta.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Questo oggetto si può leggere in più modi',
				body: 'Non dice che tipo di richiesta sia e corrisponde a più formati, quindi Elume non tira a indovinare. Incolla la richiesta intera, con il suo "method".'
			},
			'Calldata only': {
				title: 'Questi sono solo dati della chiamata',
				body: 'Manca il contratto a cui sono inviati. Aggiungi quell’indirizzo ed Elume li legge come una transazione; aggiungi anche il firmatario per simularla.',
				whole: true
			},
			'A raw transaction': {
				title: 'Questa è una transazione grezza firmata',
				body: 'Le transazioni grezze firmate non si possono ancora leggere. Incolla invece i dati della transazione copiati dal wallet (JSON).'
			}
		},
		original: 'Dettagli: originale in inglese',
		to: 'Inviata a (indirizzo del contratto)',
		from: 'Firmatario (facoltativo, per simulare)',
		wrap: 'Leggi come transazione',
		badAddress: 'Un indirizzo è 0x seguito da 40 cifre esadecimali',
		example: 'Vedi un esempio',
		selector: (s) => `Inizia con il numero di funzione ${s}.`,
		arg: (n) => `argomento ${num(n)}`,
		decoded: (sig, from) =>
			`Secondo ${from}, si legge come ${sig} (senza il contratto a cui è inviata, non si sa che cosa faccia davvero):`,
		standing: {
			Reproduced: 'il codice sorgente del contratto, riprodotto qui',
			Channel: 'l’interfaccia pubblicata del contratto',
			Database:
				'un database pubblico di selettori (lo stesso numero può corrispondere a un’altra funzione)',
			ListedCode: 'il codice di un protocollo che Elume elenca'
		},
		notRequest: {
			address: {
				title: 'Questo è un indirizzo, non una richiesta',
				body: 'Un indirizzo da solo non contiene nulla da firmare, quindi qui non c’è niente da leggere.'
			},
			key: {
				title: 'Sembra una chiave privata',
				body: 'Sono 64 cifre esadecimali senza 0x, la forma in cui viene mostrata una chiave privata. Se è una chiave privata, non incollarla da nessuna parte, nemmeno qui: chi la possiede controlla l’account. Elume non ne chiede mai una e non ha inviato questo testo da nessuna parte.',
				lookup: 'È un hash di transazione: cercalo'
			},
			oddHex: {
				title: 'Questo esadecimale è troncato',
				body: 'Ha un numero dispari di cifre esadecimali, mentre ogni byte ne occupa due: ne manca una parte. Copialo di nuovo per intero.'
			},
			text: {
				title: 'Questo è testo, non una richiesta copiata da un wallet',
				body: 'Se un sito ti chiede di firmare questo testo come messaggio, Elume può leggerlo come quel messaggio.',
				signer: 'L’account a cui si chiede di firmare (il tuo indirizzo)',
				signerNamed:
					'Il testo nomina questo indirizzo; cambialo se la firma viene chiesta a un altro account.',
				inspect: 'Analizzalo come messaggio da firmare',
				developers:
					'Per sviluppatori: non è JSON, né esadecimale, né un hash di transazione, né un link a un explorer.'
			},
			reads:
				'Elume legge una richiesta copiata da un wallet, un hash di transazione (0x e 64 cifre esadecimali) o il link a una transazione su un block explorer.'
		}
	},
	glossary: { close: 'Chiudi', terms: 'Termini presenti qui:' },
	copyJson: 'Copia il JSON del report',
	block: (n) => `Stato dopo il blocco ${n}`,
	blockBefore: (b, i, parent) =>
		i === 0
			? `Stato subito prima della prima transazione del blocco ${b}${parent ? `; blocco padre ${parent}` : ''}`
			: `Stato subito prima della transazione n. ${num(i + 1)} (indice ${num(i)}) del blocco ${b}${parent ? `; blocco padre ${parent}` : ''}`,
	jsonCopied: 'Copiato',
	jsonWhat: 'il JSON del report'
};

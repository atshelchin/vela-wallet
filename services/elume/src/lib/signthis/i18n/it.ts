/** Testi del pannello SignThis, italiano (struttura: vedi en.ts). */
import type { SignThisStrings } from './en.ts';

export const signthisIt = {
	title: 'Una richiesta di firma SignThis',
	lede: 'Elume ha letto questa richiesta come la legge la pagina di firma di SignThis, con il codice stesso di quella pagina, in questo browser.',
	method: {
		get: 'Firma con una passkey esistente',
		create: 'Crea una nuova passkey'
	},
	challenge: {
		label: 'Il challenge che Elume ha calcolato dalla richiesta',
		compare: 'Confrontala con l’impronta mostrata dalla pagina di firma. Devono essere uguali.',
		equal: 'Coincide con il challenge calcolato da chi fa la richiesta (expect).',
		differs: 'Non è il challenge calcolato da chi fa la richiesta (expect), che è',
		differsMeans:
			'La pagina di firma risponde “mismatch” a questa richiesta e non firma nulla. Quello che segue è ciò che dice la ricetta.',
		how: 'calcolato qui dalla richiesta con il codice di SignThis',
		copy: 'Copia il challenge',
		fingerprint: 'Impronta',
		fingerprintSha256: 'L’impronta è l’inizio dello SHA-256 di questo challenge.'
	},
	stopped: {
		malformed: 'La pagina di firma non riesce a leggere questa richiesta: risponde “malformed”.',
		unsupported: 'La pagina di firma non supporta questa richiesta: risponde “unsupported”.',
		refused: 'La pagina di firma non firmerà questa richiesta: risponde “refused”.',
		reason: 'Motivo indicato dal codice di SignThis',
		rule: 'È una regola di SignThis, applicata dal suo stesso codice. Non viene firmato nulla, quindi Elume non ha un challenge da confrontare né qualcosa da spiegare.',
		why: {
			hash_of_signed_message:
				'Un hash di dati che iniziano con 0x19 va scritto come passo EIP-712 o EIP-191, perché venga mostrato per quello che è.',
			bad_operation: 'L’operation di un’esecuzione non è né 0 (call) né 1 (delegatecall).',
			delegatecall_target:
				'Un delegatecall verso un indirizzo fuori dalla lista di SignThis (MultiSend, MultiSendCallOnly): affiderebbe l’account al codice di quell’indirizzo.',
			delegatecall_data:
				'Un delegatecall i cui dati non sono un multiSend ben formato: la pagina deve poter leggere ogni voce.',
			delegatecall_in_batch: 'Una voce di un lotto che è a sua volta un delegatecall.',
			no_expiry: 'Un SafeOp con validUntil uguale a 0: la sua firma varrebbe per sempre.',
			too_large: 'La richiesta supera 1 MiB, il massimo che la pagina di firma legge.'
		} as Record<string, string>
	},
	rp: {
		label: 'rpId che si aspetta chi fa la richiesta',
		note: 'Solo la pagina di firma può verificarlo; Elume non lo verifica.'
	},
	facts: {
		amount: 'Importo, nelle unità del token',
		noLimit: '(senza limite)',
		tokenHow:
			'ricavato dal codice di SignThis dalla rete e dall’indirizzo del token firmati, con la tabella dei token di SignThis (non l’elenco dei token di Elume, che usa il report qui sotto)',
		coinHow: 'nella moneta propria della rete, come la chiama la tabella di SignThis',
		networkHow: 'nominata dal chain id firmato con la tabella delle reti di SignThis'
	},
	differ: {
		says: (said: string, signed: string) =>
			`Chi fa la richiesta dice ${said}. Ciò che viene firmato è ${signed}.`,
		title: 'Diverso da ciò che viene firmato',
		how: 'trovato dal codice di SignThis, che segnala solo una differenza netta e non dice mai che un’affermazione è vera'
	},
	read: {
		title: 'Che cosa viene firmato',
		forAccount: (kind: string) => `Firmato per l’account, come ${kind}`,
		chain: 'Rete',
		module: 'Modulo Safe 4337 (contratto di verifica)',
		entryPoint: 'EntryPoint',
		multisig: 'Multisig di cui si approva la transazione',
		calls: 'Che cosa esegue l’account',
		message: 'Il messaggio',
		messageHex: 'Il messaggio, in byte (non è testo stampabile)',
		typed: (type: string) => `Dati tipizzati: ${type}`,
		text: 'Il challenge è questo testo, firmato così com’è',
		values:
			'SignThis non riconosce alcuna struttura in questa ricetta: tutti i valori sono in “Tutti i valori”.',
		send: (value: string) => `Invia ${value} wei`,
		to: 'A',
		token: 'Contratto del token',
		value: 'Valore (wei)',
		unread: (bytes: number) => `Una chiamata con ${bytes} byte di dati che SignThis non sa leggere`,
		opaque: 'opaco: può nascondere contenuto',
		batch: (n: number) => (n === 1 ? 'Un lotto di 1 chiamata' : `Un lotto di ${n} chiamate`),
		delegate: (name: string) => `eseguito con delegatecall verso ${name}`,
		executes: 'Questo account esegue:',
		controls: 'Cambia chi controlla l’account',
		refund: 'Paga un rimborso del gas (gasPrice maggiore di 0)',
		fee: 'Commissione di rete massima (wei)',
		feeNote:
			'Calcolata dai limiti di gas firmati e da maxFeePerGas: (verificationGasLimit + callGasLimit + preVerificationGas) × maxFeePerGas.',
		paymaster:
			'È indicato un paymaster (paymasterAndData non è vuoto): può pagare lui la commissione.',
		validUntil: 'Valido fino a',
		validAfter: 'Valido da',
		deploys: (bytes: number) =>
			`initCode non è vuoto (${bytes} byte): l’operazione distribuisce prima l’account.`,
		byDelegatecall: 'con delegatecall',
		found: 'Trovate da SignThis dentro i valori sottoposti a hash.',
		sender: 'Mittente (l’account)',
		entryPointVersion: (v: string) => `EntryPoint (v${v})`,
		creation: {
			title: 'Crea prima l’account',
			factory: 'Factory',
			singleton: 'Implementazione (singleton)',
			owners: 'Proprietari',
			threshold: 'Soglia',
			fallbackHandler: 'Fallback handler',
			setup: 'poi setup esegue, con delegatecall:',
			payment: 'Pagamento per la creazione'
		},
		claims: 'Che cosa dice chi fa la richiesta (non firmato)',
		name: 'Nome della nuova passkey',
		all: (values: number, opaque: number) =>
			opaque === 0
				? `Tutti i valori (${values})`
				: `Tutti i valori (${values}, di cui ${opaque} opachi)`
	},
	source: {
		signed: 'firmato',
		signedMeans:
			'fa parte di ciò che viene firmato: un nome o un valore cambiato dà una firma che il contratto rifiuta',
		page: 'ricavato',
		pageMeans: 'ricavato dal codice di SignThis dai byte firmati',
		requester: 'detto da chi richiede',
		requesterMeans: 'lo dice solo chi fa la richiesta: non è firmato e non si può verificare'
	},
	derived: {
		title: 'Che cosa spiega Elume qui sotto',
		'safe-op': (n: number) =>
			n === 1
				? 'La chiamata che la Safe fa quando questa operazione viene eseguita, inviata dall’indirizzo della Safe sulla sua rete.'
				: `Le ${n} chiamate che la Safe fa, in ordine, quando questa operazione viene eseguita, inviate dall’indirizzo della Safe sulla sua rete come un unico lotto indivisibile.`,
		'safe-op-whole':
			'L’operazione intera: il motore legge il SafeOp come un’operazione utente ERC-4337 di questo account.',
		'user-op': (n: number) =>
			n === 1
				? 'La chiamata che l’account fa quando questa operazione utente viene eseguita, inviata dall’indirizzo dell’account sulla sua rete.'
				: `Le ${n} chiamate che l’account fa, in ordine, quando questa operazione utente viene eseguita, inviate dall’indirizzo dell’account sulla sua rete come un unico lotto indivisibile.`,
		'user-op-whole':
			'L’operazione utente intera: il motore la legge come un’operazione utente ERC-4337 di questo account.',
		creation:
			'Questi proprietari, questa soglia, questa factory e questo setup sono ciò che codifica l’initCode firmato.',
		creationAddress:
			'Se la factory crei l’account all’indirizzo della Safe del SafeOp non viene controllato qui.',
		creationSetup:
			'Che cosa faccia il delegatecall di setup al nuovo account qui non viene eseguito né spiegato.',
		attributed: (v: string) =>
			`Il mittente e la rete sono i valori sottoposti a hash nelle posizioni in cui EntryPoint v${v} li mette in un’operazione utente; nient’altro nella richiesta li nomina.`,
		executesAccount:
			'Che l’account faccia queste chiamate dipende da ciò che fa la sua funzione execute nelle implementazioni consuete (Coinbase Smart Wallet, account ERC-7579); il codice dell’account non viene controllato qui.',
		atomicAccount:
			'Si assume che la funzione di lotto dell’account annulli tutte le chiamate se una fallisce; il motore le riceve come un unico lotto indivisibile. Il codice dell’account non viene controllato qui.',
		runAccount:
			'Il report esegue le chiamate come se l’account le inviasse direttamente. Non esegue l’EntryPoint né la convalida dell’account (la firma della passkey, il nonce), quindi non dice se l’operazione sarà accettata.',
		'safe-tx': 'La transazione Safe stessa: il motore la esegue con l’execTransaction della Safe.',
		message: 'Il messaggio che la Safe firma, letto come una richiesta personal_sign della Safe.',
		'typed-data':
			'I dati tipizzati che la Safe firma, letti come una richiesta eth_signTypedData_v4 della Safe.',
		approval:
			'La transazione della multisig che questa firma approva, letta come una richiesta eth_signTypedData_v4 dell’account membro.',
		checks:
			'Ricostruendo la richiesta da ciò che riceve il motore si ottiene lo stesso challenge: il motore legge esattamente ciò che viene firmato.',
		checksFailed:
			'Ricostruendo la richiesta da ciò che riceverebbe il motore non si ottiene lo stesso challenge, quindi Elume non la spiega.',
		checksHow: 'il challenge ricalcolato dalla richiesta data al motore',
		executes:
			'Che la Safe faccia queste chiamate dipende dal codice di Safe4337Module: executeUserOp fa eseguire la chiamata alla Safe, e un delegatecall verso MultiSend esegue ogni voce come una chiamata dalla Safe. Il modulo del contratto di verifica non viene controllato qui.',
		erc1271:
			'Che questo valga come firma della Safe stessa (ERC-1271) dipende dal fallback handler della Safe (CompatibilityFallbackHandler), che qui non viene controllato.',
		approves:
			'Che questo valga come approvazione del membro dipende dal fatto che la multisig verifichi una firma di contratto con l’isValidSignature del membro sui dati di questa transazione, cosa che qui non viene controllata.',
		signer:
			'La richiesta non dice quale proprietario firma: il motore riceve l’indirizzo della Safe stessa come firmatario, quindi le approvazioni necessarie alla sua esecuzione sono presunte (il report dice quali).',
		atomic:
			'MultiSend esegue le voci in ordine e le annulla tutte se una fallisce; il motore le riceve come un unico lotto indivisibile.',
		limitsTitle: 'Che cosa il report qui sotto non può dire',
		run: 'Il report esegue le chiamate come se la Safe le inviasse direttamente. Non esegue l’EntryPoint, il modulo né la convalida dell’account (la firma della passkey, il nonce), quindi non dice se l’operazione sarà accettata.',
		gas: 'Nessun paymaster è indicato: secondo l’ERC-4337 la commissione di rete la paga l’account, al massimo la commissione massima qui sopra. L’esecuzione del report non la addebita.',
		gasPaymaster:
			'È indicato un paymaster: può pagare lui la commissione di rete al posto dell’account. Elume non lo legge e non lo verifica.',
		window:
			'L’EntryPoint accetta l’operazione solo entro il periodo di validità firmato; l’esecuzione del report non applica questo periodo.',
		undeployed:
			'L’account viene prima distribuito da initCode. L’esecuzione del report non lo distribuisce: le chiamate partono dall’indirizzo così com’è ora sulla rete.',
		userOp: 'Spiega invece il SafeOp come operazione utente',
		calls: 'Spiega invece le chiamate che fa la Safe',
		userOpAccount: 'Spiega invece come operazione utente',
		callsAccount: 'Spiega invece le chiamate che fa l’account',
		request: 'La richiesta data al motore',
		below:
			'Qui sotto c’è il report abituale di Elume su quella richiesta. Ogni sua affermazione ha la propria etichetta.'
	},
	none: {
		text: 'Questo challenge è un testo, per esempio un nonce di accesso o di prova. Elume può mostrare che cosa viene firmato, ma non può dire che cosa ne fa un sito o un contratto.',
		create:
			'Una nuova passkey. L’autenticatore registra questo challenge quando attesta la chiave; non autorizza alcuna transazione. Il motore di Elume non ha nulla da spiegare.',
		unattributed:
			'SignThis ha trovato chiamate dentro ciò che viene sottoposto a hash, ma nulla nella richiesta dice con certezza quale account le faccia, né su quale rete. Elume mostra che cosa viene firmato e non attribuisce queste chiamate a nessun account.',
		other:
			'Elume può mostrare che cosa viene firmato, ma non può dire che cosa ne fa un contratto: SignThis non riconosce in questa ricetta né transazioni, né messaggi, né dati tipizzati.'
	},
	privacy:
		'La lettura di questa richiesta e il calcolo del suo challenge avvengono in questa pagina: la richiesta non viene inviata al server di Elume (un link la porta dopo #, una parte dell’indirizzo che il browser non invia mai). Per spiegare che cosa fa, Elume legge la rete come per qualsiasi richiesta: la chiamata e i suoi indirizzi vanno a un nodo RPC (il relay di Elume, per impostazione predefinita) e a registri pubblici.',
	privacyLink: 'Che cosa viene inviato, e dove'
} satisfies SignThisStrings;

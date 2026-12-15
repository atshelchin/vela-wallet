/**
 * Le parole della scheda in italiano (modelli: li collega `card.ts`). I titoli sono nomi
 * («Invio», «Revoca», «Autorizzazione di spesa»), non imperativi: dicono che cosa fa la richiesta,
 * non che cosa fare. Un valore citato sta dopo un nome italiano o dopo «a», «di», «da», «per»
 * («all’indirizzo {x}», «il codice di {x}»); `whose` è un gruppo nominale con il suo articolo.
 */
import type { CardTemplates } from './card.ts';

export const CARD_IT = {
	titleAs: {
		RunCodeAs:
			'{safe|true:Esecuzione di codice a nome del Safe|false:Esecuzione di codice a nome di quell’account}',
		CallAs: '{safe|true:Chiamata per conto del Safe|false:Chiamata per conto di quell’account}'
	},
	payments: '{n|one:{n} pagamento|many:{n} pagamenti|other:{n} pagamenti}',
	total: 'totale',
	gives: '{some|true:Cede {n|one:{n} elemento|many:{n} elementi|other:{n} elementi}:|false:Cede:}',
	gets: 'Riceve',
	moreGroups:
		'{tokens|true:+{n} {n|one:altro|many:altri|other:altri}|false:+{n} {n|one:altra collezione|many:altre collezioni|other:altre collezioni}}',
	details: 'per ciascuno',
	less: 'meno',
	whose:
		'{whose|safe:{slot^} del Safe|you:{@who|signer:{slot^} del tuo account|observer:{slot^} dell’account del mittente}|other:{slot^} dell’indirizzo {short}}',
	byEvent: 'Secondo l’evento emesso dal contratto: ',
	agrees: 'Come in “Contenuto” qui sopra',
	agreesLead: 'L’esecuzione mostra ciò che dice la prima riga',
	deadlinePassed: 'quel momento è già passato',
	signInNoExpiry:
		'il messaggio non indica una scadenza: nulla nel messaggio pone fine a questo accesso',
	otherLoses: 'Nella riesecuzione, {account} perde:',
	notExecuted: 'Non determinato: questa chiamata non è stata eseguita (vedi il passaggio ②)',
	cannotSend:
		'Così com’è, un nodo rifiuta questa transazione prima di eseguirla: non può essere inviata e non costa alcuna commissione.',
	walletAmount: 'Importo',
	walletToken: 'Contratto del token',
	messageFrame:
		'Il messaggio da firmare, come l’ha scritto la richiesta (non sono parole di Elume):',
	hiddenChars:
		'Questo messaggio contiene caratteri nascosti o che cambiano la direzione del testo, mostrati qui sotto come sequenze di escape \\u….',
	signInDomain:
		'il nome del sito è solo ciò che dice il messaggio: Elume non può vedere quale sito lo chiede (il tuo wallet sì)',
	failsReason: 'Fallisce: il motivo indicato dal contratto',
	argCount: '{n|one:{n} argomento|many:{n} argomenti|other:{n} argomenti} ›',
	// Con gli spazi: la modifica si legge come un solo testo con i valori dentro.
	change: {
		add: ': aggiunto {value}',
		remove: ': rimosso {value}',
		grant: ': concesso a {value}',
		revoke: ': revocato a {value}',
		change: {
			both: ': cambia da {before} a {after}',
			after: ': ora {after}',
			before: ': non più {before}',
			none: ': cambia'
		},
		transfer: {
			both: ': passa da {before} a {after}',
			after: ': passa a {after}',
			before: ': non appartiene più a {before}',
			none: ': cambia'
		}
	},
	delegate: 'Delegato',
	moreTokens: '{n|one:+{n} altro token|many:+{n} altri token|other:+{n} altri token}',
	moreMembers: '{n|one:{n} altro|many:altri {n}|other:altri {n}}',
	balanceUnread: 'non è stato possibile leggere il saldo: {token}',
	notObserved: 'non compare nella simulazione',
	observed: 'la simulazione mostra {amount}',
	firstSeen:
		'prima apparizione: {n|one:{n} blocco prima di questo|many:{n} blocchi prima di questo|other:{n} blocchi prima di questo} · creazione non trovata',
	title: {
		AuthorizeTransfer: 'Autorizzazione al trasferimento',
		CancelAuthorization: 'Annullamento di un’autorizzazione',
		SignForContract: 'Firma per un contratto',
		ApproveSafeMessage: 'Approvazione di un messaggio Safe',
		AllowUnlimited: 'Autorizzazione di spesa',
		AllowUpTo: 'Autorizzazione di spesa',
		AllowAll: 'Autorizzazione su tutti i token',
		AllowOnce: 'Autorizzazione una tantum',
		AllowMany: 'Autorizzazione di spesa',
		AllowManyUnlimited: 'Autorizzazione di spesa',
		Revoke: 'Revoca',
		SendAsset: 'Invio',
		SendMany: 'Invio',
		ReceiveAsset: 'Ricezione',
		Swap: 'Swap',
		Order: 'Ordine',
		OrderMany: 'Ordine',
		HandControl: 'Cessione del controllo',
		NameDelegate: 'Nomina di un delegato',
		DelegateAccount: 'Delega dell’account',
		RunCodeAs:
			'{@who|signer:Esecuzione di codice a tuo nome|observer:Esecuzione di codice a nome del mittente}',
		CallAs: '{@who|signer:Chiamata per conto tuo|observer:Chiamata per conto del mittente}',
		CallFunction: 'Chiamata a un contratto',
		CallUnknown: 'Chiamata a un contratto',
		Deploy: 'Creazione di un contratto',
		SignIn: 'Accesso',
		SignMessage: 'Firma di un messaggio',
		SignRawHash: 'Firma di un hash grezzo',
		Hook: 'Hook',
		Unclear: 'Non classificata',
		DescribedCall: 'Chiamata a un contratto'
	},
	unlimited: 'senza limite',
	labels: {
		content: 'Contenuto',
		party: 'Con chi',
		sim: '{@who|signer:Simulazione|observer:Riesecuzione}',
		later: 'In seguito'
	},
	role: {
		Spender: 'Autorizzato',
		Operator: 'Operatore',
		Recipient: 'Destinatario',
		Via: 'Tramite',
		Site: 'Sito',
		contract: 'Contratto',
		to: 'Verso'
	},
	sender: { signer: '{@who|signer:Firmatario|observer:Mittente}', smartAccount: 'Smart account' },
	noSender: {
		signer:
			'{@who|signer:La richiesta non indica nessun firmatario|observer:La richiesta non indica nessun mittente}',
		smartAccount: 'La richiesta non indica nessuno smart account'
	},
	unknownCall: 'una funzione non riconosciuta',
	identifying: 'Identificazione in corso…',
	call: 'Chiamata a {fn}',
	batchTitle:
		'{n|one:{n} chiamata|many:{n} chiamate, in quest’ordine|other:{n} chiamate, in quest’ordine}',
	callN: 'Chiamata {n}',
	you: '{@who|signer:te|observer:il mittente}',
	expired: 'scaduta ({time})',
	neverExpires: 'non scade mai',
	until: 'fino al giorno {time}',
	delegationStays: [
		'La chiamata fallisce, ma la delega ha comunque effetto: da quel momento l’account esegue il codice del contratto',
		'',
		'La chiamata fallisce, ma la delega ha comunque effetto: da quel momento l’account esegue il codice dell’indirizzo a cui è delegato'
	],
	callPlain: 'Chiamata',
	authored: 'il testo originale dell’autore del descrittore',
	callAccount:
		'{named|true:Chiamata alla funzione {fn} dello smart account|false:Chiamata allo smart account}',
	claimMark: 'dichiarato dal token',
	claimTitle: 'il simbolo dichiarato dal token stesso (il suo symbol()), non quello di una lista',
	claimSay:
		'Dichiarato dal token: è il contratto del token a indicare questo simbolo (il suo symbol()); nessuna delle liste consultate contiene questo indirizzo. Qualsiasi contratto può darsi questo nome.',
	implementationPoint:
		'Quando viene eseguita, {account} sostituisce la propria implementazione con {implementation}: da quel momento quel codice agisce come l’account e lo controlla, con tutto ciò che contiene.',
	signerDelegated: [
		'{@who|signer:Il tuo account esegue attualmente il codice del contratto|observer:L’account del mittente esegue attualmente il codice del contratto}',
		'(delega EIP-7702)'
	],
	failFee:
		'{@who|signer:Se la invii lo stesso, fallisce e paghi comunque la commissione|observer:Una nuova transazione con questa chiamata fallirebbe e la commissione verrebbe pagata comunque}',
	lowBitsYou:
		'{@who|signer:tu (gli ultimi 20 byte di questo numero sono il tuo indirizzo)|observer:il mittente (gli ultimi 20 byte di questo numero sono l’indirizzo del mittente)}',
	amountPending: 'importo in attesa: il token dipende dalla rete',
	refusedUndetermined:
		'Non determinato: nella simulazione questa richiesta è stata rifiutata, e ciò che è stato eseguito dopo il rifiuto non conta',
	precompile:
		'{address} è il contratto precompilato {name}: è codice integrato nella rete, e a quell’indirizzo non si potrà mai creare altro codice',
	laterNoCodeAt:
		'non ha codice su questa rete al blocco letto. Un account senza codice può comunque usare questa autorizzazione se qualcuno ne possiede la chiave, e in seguito vi si può creare del codice',
	unresolved: 'unità non determinate · valore grezzo {raw}',
	fieldWarning:
		'{kind|Other:nota del descrittore: {code}|UnknownAddress:il nome dell’indirizzo non è stato risolto|UnknownToken:il token non è stato riconosciuto|UnknownChain:la rete non è stata riconosciuta|UnknownEncoding:la codifica non è stata riconosciuta|UnknownNftCollection:la collezione NFT non è stata riconosciuta|UnknownBlock:il blocco non è stato riconosciuto|other:{raw}}',
	laterNoCode:
		'Un indirizzo indicato da questa autorizzazione non ha codice su questa rete al blocco letto. Un account senza codice può comunque usare questa autorizzazione se qualcuno ne possiede la chiave, e in seguito vi si può creare del codice',
	cleaning: {
		removed: 'caratteri nascosti o che cambiano la direzione del testo rimossi: {chars}',
		cut: 'tagliato da {n} caratteri',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;

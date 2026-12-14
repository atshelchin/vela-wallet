/**
 * I titoli dei risultati del core in parole semplici: una frase su che cos’è, una riga su che
 * cosa significa (si apre con un tocco). Solo che cos’è e che cosa permette; mai «sicuro»,
 * «pericoloso», «truffa», mai un consiglio. «Non determinato» non diventa mai «nessuno».
 * I titoli dinamici seguono il modello di CORE_TITLES (`{}`), con i valori in `v.args`: davanti
 * a un valore c’è un nome italiano che porta l’articolo («il codice di …», «dell’EntryPoint …»),
 * o un verbo, o i due punti; il valore non cambia mai.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'Il codice che questo proxy esegue davvero non ha codice sorgente pubblicato e controllabile.',
	'Partial match':
		'Il codice che questo proxy esegue davvero corrisponde al codice sorgente pubblicato, anche se non alla lettera.',
	Verified:
		'Il codice che questo proxy esegue davvero ha codice sorgente pubblicato e controllabile.',
	'Code on chain not read':
		'Questa volta il codice che questo proxy esegue davvero non è stato letto sulla blockchain.',
	'The sources do not reproduce the code':
		'Il codice che questo proxy esegue davvero non corrisponde a ciò che si ottiene compilando il codice sorgente pubblicato.',
	'Not verified locally':
		'Il codice che questo proxy esegue davvero non è stato ricontrollato nel tuo browser.',
	'Not compiled locally':
		'Il codice sorgente dell’implementazione di questo proxy non è stato ricompilato nel tuo browser per controllarlo.',
	'Sources could not be looked up':
		'Questa volta non è stato possibile consultare il codice sorgente dell’implementazione di questo proxy.'
};

/** Il contratto di cui parla la nota, se il core lo nomina («Il contratto del token USDC»). */
const conSoggetto = (s: string | undefined, conNome: (s: string) => string, senza: string) =>
	s ? conNome(s) : senza;

const TX_TYPE = 'Il tipo stabilisce come si impostano le commissioni e i campi collegati.';
const OUTFLOW =
	'Si presentano così un pagamento o un regalo, ma anche asset sottratti; la differenza sta in dove vanno.';

export const plainIt: Catalogue = {
	'What the signed authorization does': {
		say: 'Con questa firma, il codice delegato viene eseguito a nome del tuo account in qualsiasi transazione che la includa.',
		observer:
			'Con questa firma, il codice delegato viene eseguito a nome dell’account del mittente in qualsiasi transazione che la includa.',
		means:
			'Chiunque abbia l’autorizzazione firmata può includerla in una transazione EIP-7702 inviata da qualsiasi account; da quel momento l’account esegue il codice delegato, che controlla tutto ciò che l’account possiede, finché un’altra autorizzazione non lo sostituisce.'
	},
	"The authorization's nonce is already used": {
		say: 'Il nonce di questa autorizzazione è già stato usato: l’autorizzazione non avrà effetto.',
		means:
			'Il nonce dell’account ha già superato quello firmato; il protocollo ignora un’autorizzazione il cui nonce non corrisponde.'
	},
	'The authorization is for a later nonce': {
		say: 'Questa autorizzazione è firmata per un nonce successivo a quello attuale dell’account.',
		means: 'Può avere effetto solo dopo che l’account avrà usato i nonce precedenti.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Non è determinato se il nonce di questa autorizzazione sia quello attuale.',
		means:
			'Senza l’account (un’autorizzazione non firmata non ne indica nessuno), non è stato possibile leggere il nonce dell’account: non si sa se il protocollo la applicherebbe.'
	},
	"The signature is another account's": {
		say: 'La firma risulta fatta da un account diverso da quello a cui viene chiesto di firmare.',
		means:
			'L’autorizzazione è firmata da un’altra chiave: delegherebbe l’account di quella chiave, non quello indicato.'
	},
	"The order's zone has no code": {
		say: 'L’ordine indica una zona che, al blocco letto, non ha codice.',
		means:
			'Un ordine con restrizioni viene eseguito solo da chi l’ha creato o con l’approvazione della zona; a questo indirizzo non c’è codice di contratto che possa darla.'
	},
	"The signature may be checked as a contract's": {
		say: 'Il tuo account esegue codice delegato, quindi questa firma potrebbe essere controllata da quel codice.',
		observer:
			'L’account del mittente esegue codice delegato, quindi questa firma potrebbe essere controllata da quel codice.',
		means:
			'Un verificatore che controlla le firme con ERC-1271 interroga il codice eseguito dal tuo account (EIP-7702), ed è quel codice a decidere che cosa accettare.',
		observerMeans:
			'Un verificatore che controlla le firme con ERC-1271 interroga il codice eseguito dall’account del mittente (EIP-7702), ed è quel codice a decidere che cosa accettare.'
	},
	// Prova alla cieca 4 (core): la scadenza propria di un elemento del gruppo, un’altra rete, una DELEGATECALL in un gruppo, l’accesso.
	'An allowance has already expired': {
		say: 'Una delle autorizzazioni di spesa in questa firma è già scaduta.',
		means:
			'Nel gruppo ogni token ha la propria scadenza; quella di questo token è passata, quindi solo questa autorizzazione non si può più usare. Le altre restano valide fino alle rispettive scadenze.'
	},
	'The typed data is for another chain': {
		say: 'Il messaggio strutturato indica una rete diversa da quella dichiarata accanto.',
		means:
			'Una firma viene controllata sulla rete indicata dal suo dominio, qualunque sia la rete su cui si trova il wallet.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Una chiamata all’interno del gruppo è una DELEGATECALL.',
		means:
			'Quel codice viene eseguito come se fosse il Safe stesso, con il controllo dello storage e degli asset del Safe; il passaggio ① indica l’indirizzo.'
	},
	'Data may be a hash': {
		say: 'Il messaggio è di 32 byte: potrebbe essere l’hash di qualsiasi cosa.',
		means:
			'Firmare un hash significa firmare ciò che rappresenta (una transazione, una transazione Safe, un messaggio), e i 32 byte non mostrano di che cosa si tratti.'
	},
	'A key appears twice in the typed data': {
		say: 'Un campo compare due volte nel messaggio strutturato.',
		means:
			'Programmi diversi potrebbero leggerne valori diversi: ciò che mostra il wallet e ciò che controlla il contratto potrebbero non coincidere.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'Il messaggio contiene caratteri nascosti o che cambiano la direzione del testo.',
		means:
			'Il testo sullo schermo può essere diverso da ciò che viene firmato; Elume mostra quei caratteri come sequenze di escape.'
	},
	'One owner can act alone': {
		say: 'Dopo questa transazione basta la firma di un solo proprietario per agire a nome di questo Safe.',
		means:
			'La soglia è 1: qualsiasi proprietario, da solo, può usare tutto ciò che il Safe possiede.'
	},
	'What the inner message is': {
		say: 'Qui non si può determinare che cosa sia il messaggio interno.',
		means:
			'I dati racchiusi nel messaggio Safe non hanno un formato leggibile: Elume ne indica la lunghezza e i byte.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'L’URI del messaggio di accesso è su un host diverso dal dominio che il messaggio indica.',
		means:
			'La sessione a cui dà accesso appartiene all’host dell’URI, non al dominio indicato nel messaggio.'
	},
	'Sign-in resources on other hosts': {
		say: 'Il messaggio di accesso include anche risorse su altri host.',
		means:
			'Oltre al proprio dominio, il messaggio elenca risorse su altri siti; il passaggio ① le indica.'
	},
	'The sign-in has no expiration time': {
		say: 'Il messaggio di accesso non indica una scadenza.',
		means: 'Il messaggio non indica quando finisce la sessione a cui dà accesso.'
	},
	'The sign-in expires far in the future': {
		say: 'L’accesso può restare valido per un anno o più.',
		means: 'La scadenza cade un anno o più dopo la creazione del messaggio.'
	},
	"The sign-in domain is the message's claim": {
		say: 'Il sito indicato nel messaggio di accesso è solo ciò che il messaggio dichiara.',
		means:
			'Un wallet lo confronta con il sito che sta davvero chiedendo la firma; Elume non vede quel sito, quindi il dominio resta una dichiarazione del messaggio.'
	},
	'Called function: no database name fits': {
		say: 'Nessun nome del database pubblico di selettori corrisponde a questa chiamata.',
		means:
			'Il database ha dei nomi per questo selettore, ma nessuno con argomenti che corrispondano ai dati della chiamata: la funzione non è identificata.'
	},
	'On a block list': {
		say: 'L’altra parte è in un elenco di indirizzi bloccati.',
		means:
			'Chi pubblica la lista lo indica come un indirizzo da rifiutare; è un fatto che riguarda la lista, non un giudizio di Elume. Il passaggio ① indica la lista.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Gli eventi del token e la variazione di saldo differiscono per un arrotondamento.',
		means:
			'L’importo riportato dagli eventi del token e la variazione effettiva del saldo differiscono di circa un’unità, come succede con un token che tiene i conti in quote e arrotonda.'
	},
	"A token's events and its balances disagree": {
		say: 'Gli eventi del token e la variazione di saldo non coincidono.',
		means:
			'L’importo riportato dagli eventi del token non coincide con la variazione effettiva dei saldi in questa simulazione (un token che tiene i conti in quote può differire di un’unità quando arrotonda).'
	},
	'The request fails in simulation': {
		say: 'In questa simulazione la richiesta fallisce: il contratto la blocca e non succede nulla di ciò che farebbe.',
		means:
			'La simulazione l’ha eseguita sullo stato letto; su quello stato la chiamata fallisce (revert). Il passaggio ② ne indica il motivo, così come l’ha dato il contratto.'
	},
	'The calldata is not encoded canonically': {
		say: 'I dati della chiamata contengono byte in più, o in posizioni insolite, oltre a quelli che la funzione legge.',
		means:
			'Un wallet che li decodifica potrebbe mostrare qualcosa di diverso da ciò che esegue il contratto; i byte in più (riempimento, dati in coda) vengono ignorati dalla funzione ma sono comunque firmati.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Uno dei comandi del router contiene byte in più o in posizioni insolite.',
		means:
			'Ciò che un wallet mostra per quel comando potrebbe essere diverso da ciò che il router esegue.'
	},
	'The calldata does not fit the function': {
		say: 'I dati della chiamata non hanno la forma che la funzione si aspetta.',
		means:
			'Elume non è riuscito a leggerne gli argomenti come li leggerebbe la funzione; che cosa faccia non è determinato.'
	},
	'No candidate signature fits the calldata': {
		say: 'Nessuna funzione nota corrisponde a questi byte.',
		means: 'Elume non è riuscito a capire quale funzione venga chiamata, né con quali argomenti.'
	},
	'More than one signature fits these bytes': {
		say: 'Più di una funzione nota corrisponde a questi byte.',
		means: 'Dai soli byte non si può capire di quale funzione si tratti.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'La descrizione leggibile si basa su byte che non si decodificano in modo pulito.',
		means: 'Ciò che mostra potrebbe non essere esattamente ciò che legge il contratto.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'La descrizione leggibile mostra un valore che non è nei byte firmati.',
		means:
			'I valori che Elume ha decodificato qui sono letti dai byte della richiesta; la descrizione è ciò che dichiara chi l’ha scritta.'
	},
	// Autorizzazioni di spesa e firme
	'Grants an allowance': {
		say: 'Così l’altra parte può spendere i tuoi token finché non revochi l’autorizzazione.',
		observer:
			'Così l’altra parte può spendere i token del mittente finché il mittente non revoca l’autorizzazione.',
		means:
			'Con un’autorizzazione di spesa, l’altra parte può spostare token entro quel limite senza chiederti di nuovo il permesso.',
		observerMeans:
			'Con un’autorizzazione di spesa, l’altra parte può spostare token entro quel limite senza chiedere di nuovo il permesso al mittente.'
	},
	'Grants a token allowance': {
		say: 'Così l’altra parte può spendere una quantità stabilita dei tuoi token.',
		observer: 'Così l’altra parte può spendere una quantità stabilita dei token del mittente.',
		means:
			'Finché l’importo non è esaurito o non revochi l’autorizzazione, l’altra parte può spostare quei token in qualsiasi momento.',
		observerMeans:
			'Finché l’importo non è esaurito o il mittente non revoca l’autorizzazione, l’altra parte può spostare quei token in qualsiasi momento.'
	},
	'Grants an unlimited token allowance': {
		say: 'Così l’altra parte può spendere qualsiasi importo di questo token che possiedi.',
		observer:
			'Così l’altra parte può spendere qualsiasi importo di questo token che possiede il mittente.',
		means:
			'Un’autorizzazione di spesa senza limite di importo copre anche i token di questo tipo che riceverai in seguito, finché non la revochi.',
		observerMeans:
			'Un’autorizzazione di spesa senza limite di importo copre anche i token di questo tipo che il mittente riceverà in seguito, finché il mittente non la revoca.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Questa firma permette all’altra parte di spendere qualsiasi importo di questo token, senza che tu invii una transazione.',
		observer:
			'Questa firma permette all’altra parte di spendere qualsiasi importo di questo token, senza che il mittente invii una transazione.',
		means:
			'Chiunque può inviare alla rete una firma Permit come questa; una volta inviata, funziona come un’autorizzazione di spesa senza limite di importo.'
	},
	'Grants a Permit2 allowance': {
		say: 'Così l’altra parte può spostare i tuoi token tramite Permit2.',
		observer: 'Così l’altra parte può spostare i token del mittente tramite Permit2.',
		means:
			'Entro l’importo e il periodo che l’autorizzazione stabilisce, l’altra parte può spostare i tuoi token tramite Permit2 senza chiedere di nuovo il permesso.',
		observerMeans:
			'Entro l’importo e il periodo che l’autorizzazione stabilisce, l’altra parte può spostare i token del mittente tramite Permit2 senza chiedere di nuovo il permesso.'
	},
	'Grants an unlimited Permit2 allowance': {
		say: 'Così l’altra parte può spostare qualsiasi importo di questo token tramite Permit2.',
		means:
			'Tutto ciò che possiedi di questo token può essere spostato tramite Permit2 finché l’autorizzazione non scade o non viene revocata.',
		observerMeans:
			'Tutto ciò che il mittente possiede di questo token può essere spostato tramite Permit2 finché l’autorizzazione non scade o non viene revocata.'
	},
	'Unlimited Permit2 allowance': {
		say: 'L’altra parte può spostare tramite Permit2 tutto ciò che possiedi di questo token.',
		observer:
			'L’altra parte può spostare tramite Permit2 tutto ciò che il mittente possiede di questo token.',
		means:
			'Non c’è un limite di importo: tutto ciò che hai di questo token nel wallet può essere spostato fino alla scadenza.',
		observerMeans:
			'Non c’è un limite di importo: tutto ciò che il mittente ha di questo token nel wallet può essere spostato fino alla scadenza.'
	},
	'Unlimited allowance': {
		say: 'L’altra parte può spostare tutto ciò che possiedi di questo token, ora e in futuro.',
		observer:
			'L’altra parte può spostare tutto ciò che il mittente possiede di questo token, ora e in futuro.',
		means: 'Resta in vigore finché non la revochi.',
		observerMeans: 'Resta in vigore finché il mittente non la revoca.'
	},
	'The allowance never expires': {
		say: 'In pratica questa autorizzazione di spesa non ha una data di fine.',
		means: 'Dura finché non la revochi o finché non viene esaurita.',
		observerMeans: 'Dura finché il mittente non la revoca o finché non viene esaurita.'
	},
	'No practical deadline': {
		say: 'In pratica questa firma non ha una scadenza.',
		means: 'Finché non viene usata, può essere inviata alla rete in qualsiasi momento.'
	},
	'Already expired': {
		say: 'La scadenza di questa firma è già passata.',
		means:
			'La scadenza è precedente all’ultimo blocco, quindi la rete la rifiuta: la firma non si può più usare.'
	},
	'The nonce is already used': {
		say: 'Il nonce di questa firma è già stato usato.',
		means:
			'Ogni nonce vale una sola volta; questo è già stato usato, quindi la firma non ha più effetto.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Non hai autorizzato Permit2 a spendere questo token, quindi la firma non può ancora spostarlo.',
		observer:
			'Il mittente non ha autorizzato Permit2 a spendere questo token, quindi la firma non può ancora spostarlo.',
		means:
			'Questa firma si potrebbe usare solo dopo un’autorizzazione separata a favore di Permit2.'
	},
	'The recipient is not signed': {
		say: 'La firma non indica dove vanno i token.',
		observer: 'La firma del mittente non indica dove vanno i token.',
		means: 'Chi usa la firma sceglie dove vanno.'
	},
	'The spender has no code': {
		say: 'L’indirizzo autorizzato non ha codice di contratto.',
		means:
			'Potrebbe essere un account controllato da una chiave, o un contratto non creato su questa rete.'
	},
	'Who the spender is': {
		say: 'Elume non ha cercato chi sia l’indirizzo autorizzato.',
		means: 'Non è stato controllato se sia un contratto noto o l’account di qualcuno.'
	},
	'What it lets someone do': {
		say: 'Una volta consegnata, chi la riceve può usare questa firma per fare ciò che prevede.',
		observer:
			'Una volta che il mittente l’ha consegnata, chi la riceve può usare questa firma per fare ciò che prevede.',
		means: 'Se e quando venga usata dipende da chi la possiede.'
	},
	'Grants a delegate': {
		say: 'Così un altro indirizzo può agire a nome tuo all’interno di un contratto.',
		observer: 'Così un altro indirizzo può agire a nome del mittente all’interno di un contratto.',
		means:
			'Che cosa possa fare lì un delegato (prendere in prestito, riscattare, spostare posizioni) dipende dal codice di quel contratto.'
	},
	'Transfers ownership': {
		say: 'Così la proprietà di un contratto passa a un altro indirizzo.',
		means:
			'Che cosa possa fare il nuovo proprietario (sostituire il codice, cambiare le impostazioni, spostare ciò che il contratto possiede) dipende dal codice del contratto.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Così il tuo account esegue il codice di un altro contratto (EIP-7702).',
		observer: 'Così l’account del mittente esegue il codice di un altro contratto (EIP-7702).',
		means: 'Una volta impostato, quel codice può controllare tutto ciò che l’account possiede.'
	},
	'Delegation assumed': {
		say: 'Questo controllo presuppone che tu firmi la delega.',
		observer: 'Questo controllo presuppone che il mittente abbia firmato la delega.',
		means:
			'La richiesta non contiene una delega firmata, quindi Elume ne presuppone una per questa rete e per il tuo prossimo nonce; una delega diversa cambia il risultato.',
		observerMeans:
			'La richiesta non contiene una delega firmata, quindi Elume ne presuppone una per questa rete e per il prossimo nonce del mittente; una delega diversa cambia il risultato.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Dopo la delega, gli ETH inviati al tuo account non restano lì: vanno a un altro indirizzo.',
		observer:
			'Dopo la delega, gli ETH inviati all’account del mittente non restano lì: vanno a un altro indirizzo.',
		means:
			'È ciò che ha mostrato la simulazione: il nuovo codice dell’account inoltra gli ETH che riceve.'
	},
	'Checked through the delegate': {
		say: 'Qui si esamina il codice a cui il tuo account delega.',
		observer: 'Qui si esamina il codice a cui l’account del mittente delega.',
		means: 'L’account può cambiare la delega in seguito; questa descrizione vale per com’è ora.'
	},
	'Domain has no chain ID': {
		say: 'La richiesta firmata non indica una rete.',
		means:
			'Il dominio della richiesta non ha un chain ID. Se la firma venga accettata anche su un’altra rete dipende dal fatto che il contratto che la controlla aggiunga da sé la rete; Elume non l’ha determinato.'
	},
	'Not bound to a chain': {
		say: 'Questa firma potrebbe essere usabile anche su altre reti.',
		means: 'Se lo stesso contratto su un’altra rete la accetta, la firma vale anche lì.'
	},
	'Whether the token honours this': {
		say: 'Elume non ha controllato che questo token gestisca firme di questo tipo come prevede lo standard.',
		means: 'Che cosa faccia davvero il token dipende dal codice del token.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Questo è un messaggio per accedere a un sito con il tuo wallet.',
		observer: 'Questo è un messaggio per accedere a un sito con il wallet del mittente.',
		means: 'Elume non ha controllato che il sito indicato sia quello che ti chiede di firmare.',
		observerMeans:
			'Elume non ha controllato che il sito indicato sia quello che ha chiesto al mittente di firmare.'
	},

	// Ordini
	'Part of the proceeds goes to another address': {
		say: 'Parte di ciò che l’ordine paga va a un altro indirizzo.',
		means: 'Oltre a ciò che ricevi tu, l’ordine indica un pagamento a qualcun altro.',
		observerMeans:
			'Oltre a ciò che riceve il mittente, l’ordine indica un pagamento a qualcun altro.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Questo ordine cede degli elementi in cambio di quasi nulla.',
		means: 'Ciò che l’ordine ti paga, in tutto, è molto poco; chi lo esegue prende ciò che cedi.',
		observerMeans:
			'Ciò che l’ordine paga al mittente, in tutto, è molto poco; chi lo esegue prende ciò che il mittente cede.'
	},
	'What comes back to the offerer': {
		say: 'Questo ordine indica che cosa ricevi in cambio di ciò che cedi; qui i prezzi non sono noti.',
		observer: 'Questo ordine indica che cosa riceve il mittente in cambio di ciò che cede; qui i prezzi non sono noti.',
		means: 'Elume legge gli importi, non quanto valgono gli elementi: confronta da te i due lati.'
	},
	'Nothing comes back to the signer': {
		say: 'Tu cedi, e tutto ciò che questo ordine paga va ad altri indirizzi.',
		observer: 'Il mittente cede, e tutto ciò che questo ordine paga va ad altri indirizzi.',
		means: 'Chi lo esegue prende ciò che cedi; nulla di ciò che l’ordine paga arriva a te.',
		observerMeans: 'Chi lo esegue prende ciò che cede il mittente; nulla di ciò che l’ordine paga arriva al mittente.'
	},
	'Cancelling it before it is used': {
		say: 'Come si annulla questa firma prima che venga usata: con il suo nonce, non revocando un’autorizzazione.',
		means: 'Revocare un’autorizzazione lascia la firma utilizzabile; solo consumare il suo nonce la annulla.'
	},
	'The sign-in account is not the signer': {
		say: 'Il messaggio fa accedere un account diverso da quello a cui si chiede di firmarlo.',
		means: 'La firma sarebbe tua, su un messaggio che indica un altro account.',
		observerMeans: 'La firma sarebbe del mittente, su un messaggio che indica un altro account.'
	},
	'A module can act for the Safe alone': {
		say: 'Questa transazione abilita un modulo: da quel momento può spostare qualsiasi cosa dal Safe senza la firma di alcun proprietario.',
		means: 'Finché il modulo non viene disabilitato, la soglia dei proprietari non vale per quel modulo.'
	},
	"Another account's assets move": {
		say: 'In questa simulazione escono asset da un altro account.',
		means: 'La riesecuzione mostra asset che lasciano un account diverso da quello del mittente.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'I dati si leggono come un’autorizzazione, ma l’indirizzo chiamato non ha codice, quindi lì non viene eseguito nulla.',
		means: 'Al blocco letto, la chiamata non autorizza né sposta nulla; in seguito lì potrebbe ancora essere creato del codice.'
	},
	'Nothing comes back to the offerer': {
		say: 'Questo ordine cede degli elementi e non ti paga nulla.',
		observer: 'Questo ordine cede degli elementi e non paga nulla al mittente.',
		means: 'Chi lo esegue prende ciò che cedi; qualsiasi pagamento va ad altri.',
		observerMeans: 'Chi lo esegue prende ciò che il mittente cede; qualsiasi pagamento va ad altri.'
	},
	'Payments to others': {
		say: 'I pagamenti di questo ordine vanno a indirizzi diversi dal tuo.',
		observer: 'I pagamenti di questo ordine vanno a indirizzi diversi da quello del mittente.',
		means: 'Una parte di ciò che l’ordine paga è destinata a qualcun altro.'
	},
	'What comes back for each item given': {
		say: 'Questo ordine vende più elementi insieme; non dice che cosa porta in cambio ciascuno.',
		means: 'È indicato solo il totale che si riceve in cambio, non la ripartizione per elemento.'
	},
	'What the items are worth': {
		say: 'Elume non sa quanto valgono questi elementi.',
		means: 'Qui non ci sono prezzi: solo ciò che viene ceduto e ciò che si riceve in cambio.'
	},
	'Whether the items can move': {
		say: 'Elume non ha controllato se questi elementi possano essere spostati in questo momento.',
		means:
			'Per eseguire l’ordine serve che tu abbia autorizzato Seaport (o il suo conduit) a spostarli; questo dato non è stato letto.',
		observerMeans:
			'Per eseguire l’ordine serve che il mittente abbia autorizzato Seaport (o il suo conduit) a spostarli; questo dato non è stato letto.'
	},
	'Whether the tokens can move': {
		say: 'Elume non ha controllato se il contratto di regolamento sia autorizzato a spendere il token che vendi.',
		observer:
			'Elume non ha controllato se il contratto di regolamento sia autorizzato a spendere il token che il mittente vende.',
		means:
			'Uno scambio CoW richiede che tu abbia autorizzato il vault relayer di CoW; questo dato non è stato letto.',
		observerMeans:
			'Uno scambio CoW richiede che il mittente abbia autorizzato il vault relayer di CoW; questo dato non è stato letto.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'L’importo nella firma non corrisponde all’ordine, quindi l’ordine non può essere eseguito così come è firmato.',
		means:
			'Il reactor ricostruisce il trasferimento a partire dall’ordine e controlla la firma; se non corrispondono, l’ordine viene rifiutato.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Si legge come un ordine UniswapX, ma l’indirizzo che riceve la firma non è tra i contratti di UniswapX nella lista di Elume.',
		means:
			'Di solito gli ordini UniswapX vanno ai contratti reactor pubblicati da UniswapX; questo indirizzo non è in quella lista.'
	},
	'What the witness means': {
		say: 'L’ordine allegato alla firma viene interpretato dal contratto dell’altra parte.',
		means: 'Elume non ha interpretato a che cosa impegna esattamente quell’ordine.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Un hook di questo ordine autorizza la spesa dei tuoi token, o li invia, a un indirizzo diverso dal vault relayer di CoW.',
		observer:
			'Un hook di questo ordine autorizza la spesa dei token del mittente, o li invia, a un indirizzo diverso dal vault relayer di CoW.',
		means:
			'Gli hook vengono eseguiti in automatico attorno allo scambio; questo usa la tua firma per concedere ad altri l’uso dei tuoi token.',
		observerMeans:
			'Gli hook vengono eseguiti in automatico attorno allo scambio; questo usa la firma del mittente per concedere ad altri l’uso dei token del mittente.'
	},

	// Swap
	'Accepts less than this run returned': {
		say: (v) =>
			v.min && v.got
				? `Il minimo che questo swap accetta è ${v.min}${v.assumed ? ' (se è espresso in unità del token ricevuto)' : ''}; questa simulazione ha ottenuto ${v.got}.`
				: 'Il minimo che questo swap accetta è inferiore a ciò che ha ottenuto questa simulazione.',
		means:
			'Se il prezzo cambia o qualcuno scambia prima, potresti ricevere molto meno di quanto mostrato ora.',
		observerMeans:
			'Se il prezzo cambia o qualcuno scambia prima, il mittente potrebbe ricevere molto meno di quanto mostrato ora.'
	},

	// Contratti
	'Upgradeable proxy': {
		say: (v) =>
			conSoggetto(
				v.subject,
				(s) => `${s}: chi gestisce il contratto può sostituirne il codice.`,
				'Chi gestisce questo contratto può sostituirne il codice.'
			),
		means:
			'Il proxy conserva l’indirizzo del codice che esegue: ciò che vedi è quel codice oggi, e chi controlla il proxy può farlo puntare ad altro codice in qualsiasi momento.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			conSoggetto(
				v.subject,
				(s) => `${s}: due fonti non concordano su quale codice esegua davvero.`,
				'Due fonti non concordano su quale codice esegua davvero questo contratto.'
			),
		means: 'Un proxy passa ogni chiamata a un altro codice; le fonti indicano codici diversi.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			conSoggetto(
				v.subject,
				(s) => `${s}: chiama altro codice, ma non secondo uno schema di proxy comune.`,
				'Questo contratto chiama altro codice, ma non secondo uno schema di proxy comune.'
			),
		means:
			'Potrebbe essere un proxy personalizzato o un codice che usa librerie; non è del tutto certo che cosa venga eseguito.'
	},
	'No verified sources': {
		say: (v) =>
			conSoggetto(
				v.subject,
				(s) => `${s}: non ha codice sorgente pubblicato e controllabile.`,
				'Questo contratto non ha codice sorgente pubblicato e controllabile.'
			),
		means: 'Senza il codice sorgente, non si può leggere che cosa faccia il contratto.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `Il codice che questo proxy esegue: ${v.args[0]}.`,
		means:
			'Un proxy passa ogni chiamata a quel codice, quindi è quel codice a decidere che cosa fa il contratto.'
	},
	'Partial match': {
		say: (v) =>
			conSoggetto(
				v.subject,
				(s) =>
					`${s}: il codice sorgente pubblicato corrisponde al codice sulla blockchain, anche se non alla lettera.`,
				'Il codice sorgente pubblicato di questo contratto corrisponde al codice sulla blockchain, anche se non alla lettera.'
			),
		means:
			'Il codice è lo stesso; possono cambiare solo i commenti, i nomi o l’organizzazione dei file.'
	},
	'Function not in the ABI': {
		say: 'La funzione chiamata non è nell’interfaccia pubblicata di questo contratto.',
		means:
			'La chiamata potrebbe arrivare a codice che Elume non ha identificato, come un proxy personalizzato o una funzione di fallback.'
	},
	'Called function, probably {}': {
		say: (v) => `La funzione chiamata è probabilmente ${v.args[0]}.`,
		means:
			'È stata cercata tramite il suo numero in un database pubblico; funzioni diverse possono avere lo stesso numero.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Se la funzione è ${v.args[0]}, gli argomenti si leggono così.`,
		means:
			'Senza l’interfaccia del contratto, gli argomenti sono letti secondo la funzione trovata.'
	},
	'Not a contract': {
		say: 'Quando è stato letto, questo indirizzo non aveva codice di contratto (in seguito vi si può ancora creare un contratto).',
		means:
			'I dati inviati a questo indirizzo ora non eseguono alcun codice; Elume non può sapere che cosa potrebbe esservi creato in seguito.'
	},
	'Address profile': {
		say: 'Elume ha chiesto informazioni su questo indirizzo a un block explorer.',
		means:
			'Per esempio chi l’ha creato, quando e quante transazioni ha; è il resoconto dell’explorer.'
	},
	'EntryPoint {}': {
		say: (v) => `Questo è l’indirizzo standard dell’EntryPoint ${v.args[0]}.`,
		means:
			'L’EntryPoint è il contratto di ingresso condiviso dagli smart account; è stato controllato solo il suo indirizzo.'
	},
	'Names shown for addresses': {
		say: 'I nomi in questa pagina sono ciò che token e indirizzi dicono di sé.',
		means:
			'Un contratto può darsi qualsiasi nome, quindi accanto a ogni nome è mostrato l’indirizzo.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Questa azione è mostrata come un’azione standard su un token.',
		means:
			'Per questo contratto non è stato trovato alcun descrittore; il numero della funzione è quello di una funzione di token, quindi la chiamata è letta come tale. Il contratto potrebbe non comportarsi come un token standard.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'Questa è l’azione come la leggono una lista di token e il modello standard per i token.',
		means:
			'La lista dà il nome del token e lo standard quello della funzione; è il codice del token a decidere che cosa succede davvero.'
	},
	'What the template says this does': {
		say: 'Questa è l’azione come la legge il modello standard per i token.',
		means:
			'Il modello segue il numero della funzione; è il codice del contratto a decidere che cosa succede davvero.'
	},
	'What the descriptor says this does': {
		say: 'Questa è l’azione come la descrive il descrittore per i wallet.',
		means: 'Viene da chi ha scritto il descrittore, non dal codice del contratto.'
	},
	'Descriptor not attested': {
		say: 'Nessun auditor di cui ti fidi ha attestato questo descrittore.',
		means: 'Ciò che mostra è quindi solo un’anteprima.'
	},
	'Arguments the descriptor hides on purpose': {
		say: 'Il descrittore nasconde di proposito alcuni argomenti.',
		means: 'Sono comunque in ciò che firmi; un wallet semplicemente non li mostra.',
		observerMeans:
			'Sono comunque in ciò che il mittente ha firmato; un wallet semplicemente non li mostra.'
	},
	'Arguments this rendering does not show': {
		say: 'Alcuni argomenti sono in ciò che firmi, ma questa visualizzazione non li mostra.',
		observer:
			'Alcuni argomenti sono in ciò che il mittente ha firmato, ma questa visualizzazione non li mostra.',
		means: 'Il descrittore non li mostra né li segna come nascosti.'
	},
	'The rendering is incomplete': {
		say: 'Il descrittore per i wallet non copre tutta questa richiesta.',
		means: 'Una parte della richiesta non ha un formato di visualizzazione.'
	},
	'contract call': {
		say: 'Questa è una chiamata a un contratto.',
		means:
			'La transazione chiama una funzione di un contratto; che cosa succede dipende dal codice del contratto.'
	},
	'plain transfer, by shape': {
		say: 'Sembra un semplice trasferimento.',
		means:
			'Non contiene dati della chiamata; se il destinatario è un contratto, il codice del destinatario potrebbe comunque essere eseguito.'
	},
	'Transaction type: not stated': {
		say: 'La richiesta non indica un tipo di transazione; lo decide il wallet.',
		means: TX_TYPE
	},
	'Transaction type: set code (EIP-7702)': {
		say: 'Questa transazione cambia il codice di un account (EIP-7702).',
		means:
			'Una transazione di questo tipo può impostare come codice del tuo account il codice di un contratto.',
		observerMeans:
			'Una transazione di questo tipo può impostare come codice dell’account del mittente il codice di un contratto.'
	},
	'Transaction type: legacy': {
		say: 'Tipo di transazione: legacy.',
		means: TX_TYPE
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'Tipo di transazione: con lista di accesso (EIP-2930).',
		means: TX_TYPE
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'Tipo di transazione: commissione dinamica (EIP-1559).',
		means: TX_TYPE
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'Tipo di transazione: blob (EIP-4844).',
		means: TX_TYPE
	},
	"The account's own call is interpreted by its code": {
		say: 'Ciò che lo smart account esegue è interpretato dal codice dell’account stesso.',
		means:
			'Gli smart account sono diversi tra loro; viene mostrato solo dove esiste un descrittore.'
	},
	'What the call forwards, by its signature': {
		say: 'Stando al nome della funzione, questa chiamata inoltra altre chiamate.',
		means: 'Lo si deduce dal nome; ciò che viene eseguito davvero dipende dal codice del contratto.'
	},

	// Smart account e Safe
	'A failing operation is still included': {
		say: 'Anche se questa operazione utente fallisce, viene comunque inclusa e le commissioni vengono pagate.',
		means: 'Un fallimento annulla solo gli effetti, non le commissioni.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'L’EntryPoint ha rifiutato questa operazione utente; ciò che segue è la sua esecuzione diretta, senza l’EntryPoint.',
		means:
			'Inviata così com’è, non verrebbe eseguita, a meno che ciò che è fallito non sia qualcosa che fornisce solo un bundler.'
	},
	Validation: {
		say: 'Questa operazione utente non supera la validazione dell’EntryPoint.',
		means:
			'Un’operazione che non la supera non viene eseguita; Elume l’ha eseguita senza la validazione, come approssimazione.'
	},
	'User operation execution context': {
		say: 'Questa simulazione viene eseguita in modo un po’ diverso da un bundle reale.',
		means:
			'Il chiamante corrisponde a uno reale, ma il mittente della transazione e il limite di gas sono approssimati.'
	},
	'Safe execution context': {
		say: 'La simulazione ha eseguito questa transazione come se fosse il Safe stesso.',
		means: 'Come sulla blockchain, è il Safe a fare la chiamata.'
	},
	'Approvals assumed': {
		say: 'La simulazione presuppone che gli altri proprietari abbiano approvato.',
		means:
			'Un Safe richiede l’approvazione di un numero sufficiente di proprietari; qui la si presuppone, senza controllarla su firme reali.'
	},
	'Approvals given as approved hashes': {
		say: 'La simulazione fornisce le approvazioni dei proprietari in un’altra forma.',
		means:
			'Per il Safe è lo stesso; un guard che controlla i byte delle firme potrebbe vedere una differenza.'
	},
	DELEGATECALL: {
		say: 'Questa chiamata esegue altro codice come se fosse il tuo Safe stesso.',
		observer: 'Questa chiamata esegue altro codice come se fosse il Safe del mittente.',
		means: 'Quel codice ottiene il pieno controllo dello storage e degli asset del Safe.'
	},
	'DELEGATECALL to {}': {
		say: (v) =>
			`Questa chiamata esegue il codice di ${v.args[0]} come se fosse il tuo Safe stesso.`,
		observer: (v) =>
			`Questa chiamata esegue il codice di ${v.args[0]} come se fosse il Safe del mittente.`,
		means:
			'Una DELEGATECALL esegue il codice di destinazione all’interno del Safe, con i permessi del Safe.'
	},
	'DELEGATECALL, emulated': {
		say: 'La simulazione esegue il codice di destinazione come se fosse il Safe, ma con un’emulazione: non esattamente come farebbe il Safe.',
		means:
			'Il chiamante che quel codice vede, il codice del Safe letto dall’interno della chiamata, e i controlli, il guard e il rimborso del Safe attorno alla chiamata possono differire dall’esecuzione reale.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Sembra un trasferimento di token, ma esegue altro codice come se fosse il Safe stesso.',
		means:
			'Il nome della funzione è solo un nome; viene eseguito il codice di destinazione, che può usare tutto ciò che il Safe possiede.'
	},
	'The Safe would not execute it as signed': {
		say: 'Il Safe non eseguirebbe questa transazione così come è firmata.',
		means:
			'Per esempio il nonce è già stato usato; quindi non è stato simulato nulla e non si mostra alcun effetto.'
	},
	"The Safe's implementation changes": {
		say: 'Questa transazione sostituisce il codice eseguito dal tuo Safe.',
		observer: 'Questa transazione sostituisce il codice eseguito dal Safe del mittente.',
		means: 'Da quel momento, è il nuovo codice a decidere tutto ciò che fa il Safe.'
	},
	"What the Safe's call does": {
		say: 'Elume non è riuscito a ridurre questa transazione Safe a poche azioni chiare.',
		means: 'Il report completo nella Vista Pro elenca ciò che se ne sa.'
	},
	'Whether the nonce is current': {
		say: 'Elume non ha controllato se il nonce di questa transazione Safe sia quello attuale.',
		means: 'Se è un nonce futuro, la firma potrebbe essere usata anche più avanti.'
	},
	'Who owns the Safe': {
		say: 'Elume non ha controllato se questo Safe sia tuo né quanti proprietari debbano firmare.',
		observer:
			'Elume non ha controllato se il mittente sia un proprietario di questo Safe né quanti proprietari debbano firmare.',
		means: 'Questa volta il dato non è stato letto dalla blockchain.'
	},
	'What the delegatecall does beyond one run': {
		say: 'Che cosa faccia quel codice in altre situazioni, questa simulazione non può mostrarlo.',
		means: 'La simulazione l’ha eseguito una volta, sullo stato di un solo blocco.'
	},
	'Who signs it': {
		say: 'La richiesta non dice chi la firma.',
		means: 'Quindi qui non si può capire se chi firma possieda gli asset o riceva il ricavato.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'Il contratto che controlla questa firma non è all’indirizzo standard di Permit2.',
		means:
			'Usa il formato di Permit2 ma indica un altro indirizzo per il controllo; è il codice a quell’indirizzo a decidere che cosa può fare la firma.'
	},
	'What is signed': {
		say: 'Elume non è riuscito a determinare con esattezza che cosa venga firmato.',
		means:
			'L’esportazione non dice di quale Safe si tratti né su quale rete, e l’hash che firmano i proprietari è calcolato su entrambi.'
	},
	'Not compiled locally': {
		say: 'Il codice sorgente del contratto non è stato ricompilato nel tuo browser per controllarlo.',
		means:
			'Qui si prende per buono il controllo fatto dal canale del codice sorgente, senza ripeterlo.'
	},
	"Called function, per {}'s ABI": {
		say: (v) => `La funzione chiamata, come la legge l’interfaccia fornita da ${v.args[0]}.`,
		means: 'L’interfaccia viene da quella fonte: è ciò che dichiara, e qui non viene ricostruita.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Gli argomenti, come li legge l’interfaccia fornita da ${v.args[0]}.`,
		means: 'Tipi e nomi degli argomenti vengono da quella fonte: è ciò che dichiara.'
	},
	'Universal Router commands': {
		say: 'Un elenco di comandi del router di Uniswap, letti con la tabella dei comandi pubblicata da Uniswap.',
		means: 'Se il contratto li esegua come dice la tabella dipende dal codice del contratto.'
	},
	'V4 swap actions are listed by name only': {
		say: 'Le azioni dello swap V4 sono elencate solo per nome; i loro parametri non vengono letti.',
		means: 'Quanto scambia ogni azione, e per conto di chi, qui non viene letto.'
	},
	'Run through the EntryPoint': {
		say: 'Questa simulazione ha eseguito l’operazione utente tramite l’EntryPoint, come farebbe un bundler.',
		means: 'Quindi sono stati eseguiti anche i controlli dell’EntryPoint (firma, commissioni).'
	},
	'An authorization would be skipped': {
		say: 'La firma, il nonce o la rete di questa delega non corrispondono: la rete la ignora e non viene delegato nulla.',
		means:
			'La rete applica solo le autorizzazioni in cui firma, nonce e rete corrispondono tutti; le altre vengono ignorate.'
	},
	'An authorization is skipped': {
		say: 'Nella simulazione la rete ha ignorato questa delega: l’account non è stato delegato.',
		means:
			'Un’autorizzazione ignorata non cambia il codice dell’account; il resto della transazione viene eseguito.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume non è riuscito a determinare se questa delega abbia effetto.',
		means:
			'Dipende dalla firma, dal nonce dell’account in quel momento e dalla rete, e qui non è stato controllato tutto.'
	},
	'An authorization valid on every chain': {
		say: 'Questa delega è valida su tutte le reti.',
		means:
			'Il suo chain ID è 0: ovunque il nonce dell’account corrisponda, la stessa firma delega l’account su qualsiasi rete EVM.'
	},
	'An address fails its checksum': {
		say: 'Un indirizzo nella richiesta non supera il checksum delle maiuscole e minuscole.',
		means:
			'Può succedere per un refuso o una modifica a mano; l’indirizzo è letto così com’è scritto, ma non si sa se sia quello voluto.'
	},
	'The account does not answer as a Safe': {
		say: 'Questo account non risponde come un Safe.',
		means:
			'Una transazione Safe firmata per questo account viene eseguita solo se l’account è un Safe (o funziona come tale); gli effetti mostrati qui sono emulati come se lo fosse.'
	},
	'No approval answered': {
		say: 'Elume non è riuscito a leggere se questi elementi siano autorizzati per chi esegue l’ordine.',
		means:
			'Il contratto non ha risposto alla richiesta sull’approvazione, quindi non si sa se gli elementi possano spostarsi.'
	},
	'No code at a listed address': {
		say: 'Questo indirizzo è nella lista di Elume, ma su questa rete non ha codice.',
		means:
			'Su questa rete l’indirizzo non è il contratto della lista, quindi Elume non gli dà alcun nome.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Questo contratto è stato letto all’ultimo blocco, non al blocco richiesto.',
		means:
			'Non è stato possibile leggere quel blocco, quindi il codice e lo stato del contratto potrebbero essere diversi da quelli usati dalla simulazione.'
	},
	'The message mentions what a transaction would': {
		say: 'Il testo del messaggio parla di cose che fa solo una transazione (un trasferimento, un’approvazione).',
		means:
			'Firmare un messaggio di per sé non sposta nulla; non si sa che cosa ne farà chi possiede la firma.'
	},
	'The order cannot be filled yet': {
		say: 'Ciò che l’ordine cede non è autorizzato per Seaport (o il suo conduit), quindi l’ordine non può ancora essere eseguito.',
		means:
			'Finché non dai l’autorizzazione, gli elementi non possono spostarsi, quindi allo stato attuale l’ordine non può essere eseguito.',
		observerMeans:
			'Finché il mittente non dà l’autorizzazione, gli elementi non possono spostarsi, quindi allo stato attuale l’ordine non può essere eseguito.'
	},
	'What accepts this signature': {
		say: 'Elume non può sapere che cosa accetta questa firma.',
		means:
			'La firma di un messaggio viene controllata dal codice o dal servizio a cui viene consegnata; la richiesta non dice quale.'
	},
	'Where this signature is used': {
		say: 'Elume non può sapere dove verrà usata questa firma.',
		means:
			'A meno che il testo non lo dica, la firma di un messaggio non è legata ad alcun sito, contratto o rete.'
	},
	'The offerer does not own an offered item': {
		say: 'Chi firma non possiede uno degli elementi che questo ordine cede.',
		means:
			'Finché non lo possiede, quell’elemento non può spostarsi, quindi allo stato attuale l’ordine non può essere eseguito.'
	},
	ABI: {
		say: 'Per questo contratto non è stata trovata un’interfaccia (ABI), quindi la chiamata non si può leggere voce per voce.',
		means:
			'Un’ABI elenca le funzioni e gli argomenti di un contratto; senza, c’è solo il numero della funzione su cui basarsi.'
	},
	// Simulazione
	'Fees, nonce and block': {
		say: 'La simulazione non addebita commissioni e non controlla il nonce.',
		means:
			'Una transazione reale paga anche il gas; l’ora del blocco e dati simili vengono dal blocco su cui è stato letto lo stato.'
	},
	'What a simulation cannot promise': {
		say: 'La blockchain può cambiare prima che la richiesta venga inclusa, quindi il risultato può essere diverso.',
		means:
			'Saldi, prezzi, autorizzazioni di spesa e transazioni che precedono la tua possono cambiarlo.',
		observerMeans:
			'Saldi, prezzi, autorizzazioni di spesa e transazioni che precedono questa possono cambiarlo.'
	},
	"Events are the tokens' own account": {
		say: 'I trasferimenti di token mostrati sono ciò che riportano i contratti dei token.',
		means:
			'Un contratto può riportare qualsiasi cosa; le variazioni di ETH vengono dalla simulazione stessa.'
	},
	'Other events': {
		say: 'La transazione emette anche eventi che non sono eventi standard dei token.',
		means: 'Ciò che potrebbero riportare non è mostrato qui.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Gli asset escono dal tuo account e non torna nulla.',
		observer: 'Gli asset escono dall’account del mittente e non torna nulla.',
		means: OUTFLOW
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Gli asset escono dall’account del mittente e non torna nulla.',
		means: OUTFLOW
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Gli asset escono dal Safe e non torna nulla.',
		means: OUTFLOW
	},
	'The simulation is incomplete': {
		say: 'La simulazione non è terminata, quindi non viene mostrato alcun risultato.',
		means: 'Elume preferisce non mostrare nulla piuttosto che un risultato a metà.'
	},
	'The chain could not be read': {
		say: 'Elume non è riuscito a leggere dalla blockchain ciò che gli serviva.',
		means: 'Quindi non viene mostrata una risposta parziale.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Non è stata eseguita alcuna simulazione, quindi non si sa se si spostano asset.',
		means: 'La richiesta non indica una rete, e non ne è stata scelta nessuna.'
	},
	'What the request moves when it runs': {
		say: 'Questo è ciò che indicano i dati della richiesta, non ciò che mostra la sua esecuzione.',
		means: 'La simulazione non lo mostra, quindi si leggono solo i dati della richiesta.'
	},
	'Sends tokens': {
		say: 'Questa transazione invia token a un altro indirizzo.',
		means: 'È stata riconosciuta dal numero della funzione come un trasferimento standard di token.'
	},
	'Which tokens these are': {
		say: 'Elume non ha letto il nome e i decimali di questi token.',
		means: 'Quindi gli importi sono numeri grezzi, nella più piccola unità del token.'
	}
};

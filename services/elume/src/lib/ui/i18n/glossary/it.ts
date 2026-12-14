/**
 * Il glossario della vista semplice: un termine è sottolineato a puntini dove compare e, toccandolo,
 * si aprono due righe che lo spiegano lì dove si trova. `forms` sono i modi in cui è scritto nel
 * testo (dal più lungo, parola intera, senza distinguere maiuscole); `say` dice che cos’è e che
 * cosa permette, mai un giudizio né un consiglio.
 */
import type { Glossary } from './types.ts';

export const glossaryIt: Glossary = {
	allowance: {
		forms: [
			'autorizzazione di spesa',
			'autorizzazioni di spesa',
			'autorizzazione',
			'autorizzazioni'
		],
		say: 'Permette a un altro indirizzo di spostare un tuo token senza chiedertelo di nuovo. Resta valida finché non viene esaurita, non scade o non la revochi.'
	},
	unlimited: {
		forms: ['senza limite di importo', 'qualsiasi importo', 'senza limite'],
		say: 'L’autorizzazione non ha un tetto: tutto ciò che hai di quel token, ora o in futuro, può essere spostato.'
	},
	permit2: {
		forms: ['Permit2'],
		say: 'Un contratto di Uniswap che gestisce le autorizzazioni in un solo punto. Le app ti chiedono di autorizzarlo una volta, poi basta una tua firma perché altri spostino i tuoi token.'
	},
	signature: {
		forms: ['firma', 'firme'],
		say: 'Una conferma di un contenuto fatta con la tua chiave. Una firma non deve per forza finire sulla blockchain, ma chi la possiede può usarla per fare ciò che dice.'
	},
	contract: {
		forms: ['contratto', 'contratti'],
		say: 'Un programma sulla blockchain. Ciò che fa lo decide il suo codice; il suo nome dice solo come si presenta.'
	},
	proxy: {
		forms: ['proxy'],
		say: 'Un contratto che conserva l’indirizzo di un altro codice e lo esegue a ogni chiamata. Chi lo gestisce può cambiare quell’indirizzo, quindi in futuro può comportarsi in modo diverso.'
	},
	hook: {
		forms: ['hook'],
		say: 'Una chiamata in più legata a un ordine CoW, eseguita in automatico prima o dopo lo scambio. Ciò che fa dipende dal contratto che chiama.'
	},
	simulation: {
		forms: ['simulazione', 'simulazioni', 'simulata', 'simulato'],
		say: 'La richiesta eseguita prima su una copia dello stato attuale della blockchain, per vedere che cosa succede. Quando la invii, la blockchain potrebbe essere già cambiata.'
	},
	order: {
		forms: ['ordine', 'ordini'],
		say: 'Un’offerta di scambio firmata: che cosa dai e il minimo che ricevi in cambio. Qualcun altro può eseguirla fino alla scadenza.'
	},
	settlement: {
		forms: ['contratto di regolamento', 'regolamento'],
		say: 'Il contratto che esegue un ordine: prende ciò che dai e paga ciò che ricevi.'
	},
	reactor: {
		forms: ['reactor'],
		say: 'Il contratto attraverso cui UniswapX esegue gli ordini. Ricava i trasferimenti dall’ordine e controlla la tua firma.'
	},
	safe: {
		forms: ['Safe'],
		say: 'Un wallet multifirma: gli asset stanno in un contratto e, prima che si spostino, deve essere d’accordo un numero stabilito dei suoi proprietari.'
	},
	smartAccount: {
		forms: ['smart account'],
		say: 'Un account controllato dal codice di un contratto. Come esegue un’operazione dipende dal codice dell’account stesso.'
	},
	entryPoint: {
		forms: ['EntryPoint'],
		say: 'Il contratto di ingresso condiviso dagli smart account. I bundler gli consegnano le operazioni utente; EntryPoint le controlla una per una e poi le esegue.'
	},
	delegatecall: {
		forms: ['DELEGATECALL'],
		say: 'Esegue il codice di un altro contratto come chiamante, con i suoi permessi e asset. Un Safe raggruppa così le chiamate via MultiSend; verso altro codice, gli cede il controllo del Safe.'
	},
	eip7702: {
		forms: ['EIP-7702'],
		say: 'Un aggiornamento che permette a un account normale di eseguire il codice di un contratto. Una volta impostato, quel codice può controllare ciò che l’account possiede.'
	},
	nonce: {
		forms: ['nonce'],
		say: 'Un numero monouso su ogni firma o transazione. Un numero già usato non vale una seconda volta, quindi la stessa firma non può essere presentata di nuovo.'
	},
	deadline: {
		forms: ['scadenza', 'scade'],
		say: 'L’ultimo momento in cui una firma o un ordine si può usare. Dopo, la blockchain li rifiuta.'
	},
	minimum: {
		forms: ['il minimo che accetti', 'minimo'],
		say: 'La quantità più bassa che accetti da uno swap. Se il prezzo cambia, lo swap va a buon fine solo se ricevi almeno questa quantità; altrimenti fallisce.'
	},
	quote: {
		forms: ['quotazione', 'quotato'],
		say: 'La stima dell’app di quanto restituisce lo swap, scritta nella richiesta. Non è una promessa.'
	},
	gas: {
		forms: ['gas', 'commissioni', 'commissione'],
		say: 'Ciò che la rete fa pagare per eseguire una transazione, in ETH (o nella moneta propria della rete).'
	},
	source: {
		forms: ['codice sorgente'],
		say: 'Il codice di un contratto come lo scrivono le persone. Solo quando è pubblicato e corrisponde al codice sulla blockchain puoi leggere che cosa fa il contratto.'
	},
	descriptor: {
		forms: ['descrittore'],
		say: 'Un file (ERC-7730) che descrive come un wallet dovrebbe mostrare la chiamata a un contratto. È la versione del suo autore, non ricavata dal codice.'
	},
	explorer: {
		forms: ['block explorer', 'explorer'],
		say: 'Un sito che mostra indirizzi, transazioni e contratti sulla blockchain (Etherscan, Blockscout). Ciò che dice è la sua versione dei fatti.'
	},
	block: {
		forms: ['blocco', 'blocchi'],
		say: 'Un gruppo di transazioni sulla blockchain, uno ogni pochi secondi. Una simulazione legge lo stato a un certo blocco.'
	},
	universalRouter: {
		forms: ['Universal Router'],
		say: 'Il contratto attraverso cui l’app di Uniswap esegue gli swap. Ti prende solo ciò che chiede lo swap che invii.'
	},
	implementation: {
		forms: ['contratto di implementazione', 'implementazione'],
		say: 'Il codice che esegue un account proxy (un Safe, un contratto aggiornabile). Chi lo imposta decide cosa fa l’account, con tutto ciò che contiene.'
	},
	delegate: {
		forms: ['del delegato', 'al delegato', 'il delegato', 'un delegato', 'Delegato'],
		say: 'Un indirizzo autorizzato ad agire per un account dentro un protocollo (prendere in prestito, riscattare, spostare posizioni), nei limiti che il codice del protocollo consente.'
	},
	attested: {
		forms: ['non attestato', 'attestato'],
		say: 'Attestato: un auditor di cui ti fidi ha firmato una dichiarazione a sostegno del descrittore (ERC-8176). Non attestato: chiunque può averlo pubblicato; è ciò che afferma il suo autore.'
	},
	selector: {
		forms: ['selettore di funzione', 'selettore'],
		say: 'I primi 4 byte di una chiamata, che indicano la funzione. Funzioni diverse possono avere lo stesso, quindi un nome letto solo da lì è un’ipotesi.'
	},
	sourcify: {
		forms: ['Sourcify'],
		say: 'Un servizio pubblico che conserva il codice sorgente pubblicato dei contratti, confrontato con il codice sulla blockchain.'
	},
	abi: {
		forms: ['ABI'],
		say: 'L’elenco delle funzioni di un contratto e dei loro argomenti, usato per leggere una chiamata. Viene fornito con il codice sorgente pubblicato.'
	}
};

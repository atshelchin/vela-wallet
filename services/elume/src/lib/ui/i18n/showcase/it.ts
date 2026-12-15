/**
 * Le parole della vetrina in italiano: la home, /cases, /scan e la finestra Lumen Code. Stesse
 * chiavi di en.ts (showcase.spec.ts). I fatti degli incidenti (cosa è successo, la perdita, il
 * nome) riformulano la scheda dell’incidente (fixture), senza aggiunte né giudizi: chi ha firmato,
 * che cosa, e che cosa ne è seguito. Le parole delle schede sono modelli: `{n}` viene dal gist.
 */
import { localTime } from '../../../format/time.ts';
import { formatNumber, pluralOf } from '#lib/locale/format.ts';
import type { PluralForms } from '../format.ts';
import type { CaseWords, ShowcaseMessages } from './en.ts';

/** Un numero con il raggruppamento italiano anche a quattro cifre («20.957.741»). */
const num = (n: number) => formatNumber('it', n);
/** La forma per `n` (one / many / other); `{n}` nella forma è il numero. */
const form = (n: number, forms: PluralForms) =>
	(forms[pluralOf('it', n)] ?? forms.other).replaceAll('{n}', num(n));
/** Una sola convenzione per l’ora in tutta la pagina (#lib/format/time.ts). */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'it');
const kib = (bytes: number) =>
	bytes < 1024 ? `${num(bytes)} byte` : `${formatNumber('it', bytes / 1024, 1)} KiB`;

export const showcaseIt: ShowcaseMessages = {
	nav: { cases: 'Casi' },

	landing: {
		what: 'Vedi in parole semplici cosa ti chiede di firmare il tuo wallet.',
		scan: 'Scansiona',
		scanHint: 'Ricevi una richiesta mostrata sullo schermo di un altro dispositivo',
		privacy:
			'Nessuna connessione al wallet, nessuna chiave; Analizza invia gli indirizzi della richiesta per leggere la blockchain',
		dataLink: 'Dove vanno i dati',
		howTitle: 'Come funziona',
		steps: ['Copia la richiesta dal tuo wallet', 'Incollala o scansionala', 'Guarda cosa fa'],
		principle: 'Fatti, simulazioni, dichiarazioni e inferenze, tenuti distinti; nessun verdetto.',
		examplesTitle: 'Esempi',
		examples: [
			['send-usdc', 'Invio di USDC'],
			['uniswap-swap', 'Swap su Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Tutti i casi',
		shelfIncidents: 'Incidenti passati',
		shelfEveryday: 'Operazioni quotidiane'
	},

	cases: {
		metaTitle: 'Casi · Elume',
		description:
			'Incidenti di firma noti e operazioni quotidiane: la richiesta grezza accanto alla lettura di Elume, da report registrati.',
		title: 'Casi',
		lede: 'Richieste di firma reali, ognuna con la lettura registrata di Elume. Tutto ciò che è inventato è indicato come esempio.',
		filters: 'Mostra',
		filter: { everyday: 'Quotidiane', incident: 'Incidenti' },
		open: 'Apri',
		example: 'Esempio (inventato)',
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Tutti i casi'
	},

	case: {
		metaTitle: (title: string) => `${title} · Casi di Elume`,
		recordingTitle: 'Questa registrazione',
		rawTitle: 'La richiesta così come è stata firmata',
		rawSub:
			'Esattamente ciò che è stato chiesto di firmare al wallet. Come l’abbia mostrato un determinato wallet non è registrato qui.',
		rawVerbatim: 'Testo esatto',
		rawUnfold: 'Mostra l’intera richiesta',
		rawFold: 'Richiudi',
		rawUnfolded: 'Messaggio strutturato, espanso',
		rawUnfoldedNote:
			'Lo stesso messaggio, solo con un nuovo rientro per leggerlo: params[1] interpretato e riscritto.',
		elumeTitle: 'Cosa mostra Elume',
		elumeSub:
			'Registrato per aprirsi subito; “Riesegui sullo stesso blocco” lo elabora di nuovo adesso, leggendo la blockchain in tempo reale.',
		mode: 'Vista',
		simple: 'Semplice',
		pro: 'Pro',
		sourcesTitle: 'Fonti e dettagli',
		happenedTitle: 'Cosa è successo',
		usedForTitle: 'A cosa serve:',
		labelGap: ' ',
		fields: {
			date: 'Data',
			who: 'Incidente',
			chain: 'Rete',
			loss: 'Perdita',
			noLoss: 'Non indicata nella scheda dell’incidente',
			sources: 'Fonti',
			tx: 'Transazione',
			attribution: 'Collegata all’incidente da'
		},
		attribution: {
			published:
				'una fonte che ha pubblicato la transazione; la transazione è confermata sulla blockchain',
			matched:
				'corrispondenza di data, token e importi; nessuna fonte ha pubblicato questa transazione',
			weak: 'solo il mese, il token, il tipo e l’ordine di grandezza; nessuna fonte ha pubblicato questa transazione'
		} as Record<string, string>,
		readingShows: 'La lettura di Elume mostra:',
		readingMissing: (titles: string[]) =>
			`Non presenti in questa lettura registrata: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'Queste righe sono state scelte a posteriori. Un nuovo attacco può basarsi su altro, e richieste ordinarie possono mostrare le stesse righe: Elume descrive, non giudica.',
		devTitle: 'Per sviluppatori: come è stata ricostruita questa richiesta',
		rebuild: 'Controllo della ricostruzione',
		signerNote: 'Firmatario',
		notKnowable: 'Ciò che la richiesta da sola non può dire',
		sourceOf: 'Preso da',
		source: {
			corpus: (name: string, entry: string | null) =>
				`Corpus di test di Elume (${name}${entry ? `, voce ${entry}` : ''})`,
			examples: (note: string | null) => `Esempi di Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`transazione confermata ${hash} (blocco ${num(block)}), ricostruita come la chiamata eth_sendTransaction inviata dal wallet del suo mittente`,
			permit2: (hash: string, block: number) =>
				`il comando PERMIT2_PERMIT della transazione Universal Router ${hash} (blocco ${num(block)}), ricostruito come il messaggio strutturato firmato dal suo proprietario; la firma che contiene non viene ricontrollata qui`,
			filled: (hash: string, block: number, file: string) =>
				`eseguito in ${hash} (blocco ${num(block)}), secondo ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed: 'Un esempio costruito dal corpus, non una richiesta vista sulla blockchain.',
		recorded: (when: string) => `Registrato: ${dateTime(when)}`,
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Questo report è stato registrato il giorno ${dateTime(when)}${block != null ? `, sulla blockchain com’era ${tx ? 'subito prima di questa transazione nel' : 'al'} blocco ${num(block)}` : ''}. “Riesegui sullo stesso blocco” controlla di nuovo la stessa richiesta adesso, sullo stesso blocco.`,
		techTitle: 'Dettagli tecnici',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, eseguito come lo esegue il server (codice sorgente non compilato qui: si usa la verifica del canale); limite di tempo ${deadline} s, al massimo ${requests} richieste`,
		stateTx: (block: number, index: number) =>
			`stato subito prima di questa transazione (n. ${num(index)} nel blocco ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `stato all’inizio del blocco ${num(block)}, senza ${form(missing, { one: 'la transazione che precede questa', many: 'le {n} transazioni che precedono questa', other: 'le {n} transazioni che precedono questa' })}`
				: `stato all’inizio del blocco ${num(block)}`,
		stateAfter: (block: number) => `stato dopo il blocco ${num(block)}`,
		stateNone: 'non è stato letto alcuno stato della blockchain',
		contractsNow:
			'I dettagli dei contratti in questa lettura (nomi, codice sorgente, quale codice esegue un proxy) sono stati letti sulla blockchain com’è oggi, non a quel blocco.',
		notIncidentPosition: 'non la posizione dell’incidente stesso',
		aboutRecording: 'Informazioni su questa registrazione',
		whyNoTx: (method: string, chain: string) =>
			`Il nodo interpellato da Elume ha risposto a ${method} per questa transazione con null sulla rete ${chain}, quindi non è stato possibile leggere lo stato subito prima di essa; il caso è stato registrato sullo stato all’inizio del suo blocco.`,
		whyPartial: (n: number, hosts: string[]) =>
			`I nodi a cui è stato chiesto di tracciare questo blocco non ci sono riusciti${hosts.length ? ` (${hosts.join(', ')})` : ''}, quindi ${form(n, { one: 'la transazione precedente del blocco non è applicata', many: 'le {n} transazioni precedenti del blocco non sono applicate', other: 'le {n} transazioni precedenti del blocco non sono applicate' })} a questo stato.`,
		whyOther:
			'Non è stato possibile usare la posizione dell’incidente stesso; il motivo indicato dal motore è qui sotto.',
		original: 'Originale in inglese',
		engine: 'Motore',
		runLive: 'Riesegui sullo stesso blocco',
		runLiveHint:
			'Simula di nuovo adesso la stessa richiesta, leggendo in tempo reale la blockchain allo stesso blocco (subito prima della stessa transazione), non da questa registrazione.',
		showCode: 'Invia a un altro dispositivo',
		copyRequest: 'Copia la richiesta',
		copied: 'Copiato',
		notRecorded: 'Questo caso non ha ancora un report registrato.',
		failed: (why: string) => `Non è stato possibile leggere il report registrato: ${why}`
	},

	scan: {
		metaTitle: 'Scansiona una richiesta · Elume',
		description:
			'Ricevi una richiesta di firma da un altro schermo tramite Lumen Code, poi analizzala. L’immagine della fotocamera non esce mai da questa pagina.',
		title: 'Scansiona una richiesta',
		back: 'Indietro',
		lede: 'Inquadra con la fotocamera il codice mostrato da un altro dispositivo. L’immagine viene letta solo in questa pagina e non viene mai caricata.',
		privacyTitle: 'Prima che si apra la fotocamera',
		privacy: [
			'Il browser ti chiederà l’accesso alla fotocamera. Elume la usa solo per leggere il codice sull’altro schermo.',
			'Tutto viene decodificato all’interno di questa pagina. Nessuna immagine e nessun byte della richiesta viene inviato altrove.',
			'Il testo ricevuto ti viene mostrato prima. Nulla viene analizzato finché non lo decidi tu.'
		],
		start: 'Apri la fotocamera',
		fromFile: 'Usa un file video',
		fromFileHint:
			'Una registrazione dello schermo o un video di un Lumen Code girato con il telefono.',
		stop: 'Interrompi',
		again: 'Scansiona di nuovo',
		starting: 'Apertura della fotocamera…',
		aim: 'Inquadra il codice. Tienilo tutto nell’inquadratura; meglio più vicino che inclinato.',
		seen: 'Codice trovato: ricezione in corso…',
		notSeen: 'Ricerca di un codice…',
		progress: (got: number, need: number | null) =>
			need
				? `${num(got)} di circa ${form(need, { one: '{n} pacchetto', many: '{n} pacchetti', other: '{n} pacchetti' })}`
				: `${form(got, { one: '{n} pacchetto', many: '{n} pacchetti', other: '{n} pacchetti' })}, in attesa della dimensione`,
		percent: (p: number) => `${num(p)}%`,
		restarted:
			'Il file non ha superato il controllo, quindi il trasferimento è ricominciato da solo (succede di rado).',
		stats: (frames: number, ms: number) =>
			`${form(frames, { one: '{n} fotogramma letto', many: '{n} fotogrammi letti', other: '{n} fotogrammi letti' })} · ${num(ms)} ms ciascuno`,
		denied:
			'L’accesso alla fotocamera non è stato consentito. Puoi consentirlo nelle impostazioni del browser per questo sito, oppure usare un video registrato.',
		noCamera: 'Non è stata trovata alcuna fotocamera. Puoi usare invece un video registrato.',
		unsupported:
			'Questo browser non può aprire una fotocamera qui (la pagina deve essere su https o localhost). Puoi usare invece un video registrato.',
		failedCamera: (why: string) => `Non è stato possibile aprire la fotocamera: ${why}`,
		receivedTitle: 'Ricevuto',
		receivedLede:
			'Questo è esattamente ciò che è arrivato. Controlla che sia la richiesta che volevi inviare, poi analizzala.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · inviato come “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `rete ${chain}` : '', at ? `stato: ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Analizza questa richiesta',
		refusedTitle: 'Non è una richiesta di firma',
		problem: {
			empty: 'Non è stato ricevuto nulla.',
			'too-large': (bytes: number) =>
				`Il dispositivo che invia ha annunciato ${kib(bytes)}; una richiesta può essere al massimo di 1 MiB, quindi non è stata ricevuta.`,
			'not-text': 'Ciò che è arrivato non è testo UTF-8, quindi non è una richiesta JSON-RPC.',
			'not-json': 'Ciò che è arrivato è testo, ma non JSON.',
			'not-request': 'Ciò che è arrivato è JSON, ma non una richiesta JSON-RPC (manca "method").',
			method: (method: string) =>
				`“${method}” non è un metodo di firma che Elume legge (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'La richiesta non ha params da leggere.'
		},
		helpTitle: 'Come inviare qui una richiesta',
		help: [
			'Su un altro dispositivo, apri un caso su Elume e scegli “Invia a un altro dispositivo”.',
			'Oppure apri lumencode.link/send, incolla il testo della richiesta e mostra il suo codice.',
			'Dal computer al telefono funziona allo stesso modo: mostra il codice sul computer e apri questa pagina sul telefono.'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'Lumen Code è un protocollo aperto (MIT); questa pagina usa il suo ricevitore di riferimento.'
	},

	show: {
		title: 'Mostra in un Lumen Code',
		lede: 'Lumen Code trasferisce dati da uno schermo a una fotocamera con una griglia animata di celle colorate. Apri elume.dev/scan su un altro dispositivo e inquadra questo schermo: la richiesta arriva senza passare da internet e senza account.',
		close: 'Chiudi',
		paused: 'In pausa',
		pause: 'Pausa',
		resume: 'Riprendi',
		size: (bytes: number) => `Invio di ${kib(bytes)}`,
		reduced:
			'Il codice è animato: è così che trasporta i dati. Si muove solo mentre questa finestra è aperta.',
		failed: 'Questa richiesta è troppo grande per essere mostrata qui come codice.'
	},

	items: {
		'bybit-2025': {
			title: 'Cold wallet di Bybit',
			verb: 'Transazione Safe',
			asset: 'il Safe stesso',
			line: 'Una transazione Safe che esegue un DELEGATECALL verso un altro contratto: quel codice viene poi eseguito come se fosse il Safe stesso, con i suoi permessi e i suoi asset.',
			usedFor: null,
			happened:
				'I firmatari hanno visto un normale trasferimento in un’interfaccia Safe{Wallet} compromessa e hanno firmato una SafeTx che eseguiva un DELEGATECALL verso un contratto dell’attaccante; la sua funzione transfer() ha sovrascritto l’implementazione del Safe, e il wallet è stato svuotato.',
			loss: 'circa 1,4–1,5 miliardi di dollari',
			name: 'Cold wallet di Bybit',
			cardTitle: 'Il codice di un Safe viene sostituito · Bybit 2025',
			cardLine:
				'Pensavano di approvare un normale trasferimento; la firma ha permesso a un altro codice di prendere il controllo dell’intero wallet multifirma.'
		},
		'curve-dns-approve-2022': {
			title: 'Dirottamento del front-end di Curve',
			verb: 'Autorizzazione',
			asset: 'USDC',
			line: 'Un’autorizzazione di spesa senza limite sugli USDC, chiesta dal sito dirottato del progetto.',
			usedFor: null,
			happened:
				'Gli utenti hanno firmato un’autorizzazione di spesa senza limite sugli USDC a favore del contratto dell’attaccante.',
			loss: 'circa 570.000 dollari',
			name: 'Dirottamento del front-end di Curve (autorizzazione senza limite)',
			cardTitle: 'Autorizzazione senza limite sugli USDC a uno sconosciuto · Curve 2022',
			cardLine: 'Un sito dirottato ha chiesto un’autorizzazione di spesa senza limite.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Firma Permit2 su più token (PEPE, APU)',
			verb: 'Firma Permit',
			asset: 'PEPE, APU',
			line: 'Una sola firma off-chain: autorizzazioni Permit2 senza limite su due token, che non scadono mai.',
			usedFor: null,
			happened:
				'Un PermitBatch di Permit2 con gli importi e le scadenze massimi, a favore dell’indirizzo del drainer. Quell’indirizzo non aveva codice prima del blocco 20957741 (il blocco della transazione dell’incidente) e dopo contiene un contratto: ciò che il report legge al blocco padre è l’assenza di codice, ed è corretto per quello stato.',
			loss: 'circa 1,39 milioni di dollari',
			name: 'Phishing con PermitBatch di Permit2 (PEPE, APU)',
			cardTitle: 'Una firma, due token spendibili senza scadenza · PEPE 2024',
			cardLine:
				'Una firma off-chain permette a un altro indirizzo di spostare l’intero saldo di entrambi i token, senza data di fine.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Ordine Seaport di Kevin Rose',
			verb: 'Firma di un ordine',
			asset: '{n} {n|one:elemento|many:elementi|other:elementi}',
			line: 'Un solo ordine Seaport che cede {n} {n|one:elemento|many:elementi|other:elementi} quasi per niente.',
			usedFor: null,
			happened: 'Un solo ordine Seaport 1.1 che offriva 40 NFT e WETH per 0,001 ETH in tutto.',
			loss: 'circa 1,1–2 milioni di dollari in NFT',
			name: 'Ordine Seaport di Kevin Rose',
			cardTitle:
				'{n} {n|one:elemento|many:elementi|other:elementi} quasi per niente · Kevin Rose 2023',
			cardLine: 'Un ordine su un marketplace cede gli elementi quasi senza nulla in cambio.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Phishing su Instagram di Bored Ape',
			verb: 'Invio',
			asset: 'un NFT',
			line: 'Un semplice trasferimento di NFT, firmato su una pagina di phishing (il link veniva dall’account Instagram del progetto).',
			usedFor: null,
			happened: 'Le vittime hanno inviato da sole i propri NFT all’attaccante (safeTransferFrom).',
			loss: 'circa 2,8 milioni di dollari',
			name: 'Phishing su Instagram di Bored Ape',
			cardTitle: 'Un NFT inviato dritto a uno sconosciuto · BAYC 2022',
			cardLine: 'Un semplice trasferimento, firmato su una pagina di phishing.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Più autorizzazioni in una transazione EIP-7702',
			verb: 'Autorizzazione ×{n}',
			asset: '{n} token',
			line: 'Una sola transazione verso l’account delegato del firmatario stesso, che esegue {n} {n|one:autorizzazione|many:autorizzazioni|other:autorizzazioni} senza limite.',
			usedFor: null,
			happened:
				'Una sola transazione verso l’account della vittima stessa, delegato con EIP-7702 (il delegator di MetaMask), ha eseguito un gruppo di 10 autorizzazioni di spesa senza limite a favore di un drainer (nove chiamate approve e una increaseAllowance, ciascuna su un token diverso).',
			loss: 'circa 146.000 dollari',
			name: 'Phishing con più autorizzazioni via EIP-7702',
			cardTitle:
				'{n} {n|one:autorizzazione|many:autorizzazioni|other:autorizzazioni} senza limite in un colpo solo · 2025',
			cardLine:
				'Una sola transazione verso l’account del firmatario stesso permette a uno sconosciuto di spostare {n} token.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Transazione Safe',
			asset: 'un contratto del protocollo',
			line: 'Una transazione Safe che trasferisce la proprietà dell’addresses provider del lending pool.',
			usedFor: null,
			happened:
				'Un malware mostrava ai firmatari una transazione di routine mentre i loro hardware wallet firmavano una SafeTx che trasferiva la proprietà dell’addresses provider del lending pool a un contratto dell’attaccante, che poi ha sostituito il codice del pool.',
			loss: 'circa 50 milioni di dollari (insieme a BNB Chain)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'La proprietà di un protocollo ceduta ad altri · Radiant 2024',
			cardLine:
				'Firmata come una normale transazione Safe, cede un contratto a un nuovo proprietario.'
		},
		'venus-update-delegate-2025': {
			title: 'Utente di Venus (updateDelegate)',
			verb: 'Delega',
			asset: 'una posizione di prestito',
			line: 'Una sola chiamata che permette a un altro indirizzo di agire sulla posizione di prestito del firmatario.',
			usedFor: null,
			happened:
				'Un client compromesso ha trasformato un redeem in updateDelegate(attacker, true), permettendo all’attaccante di prendere in prestito a fronte della posizione e di svuotarla.',
			loss: 'circa 13,5 milioni di dollari',
			name: 'Utente di Venus (updateDelegate)',
			cardTitle: 'Uno sconosciuto può agire sulla posizione di prestito · Venus 2025',
			cardLine:
				'Una sola chiamata permette a un altro indirizzo di agire per conto del firmatario in un protocollo di prestito.'
		},
		'send-usdc': {
			title: 'Invio di USDC',
			verb: 'Invio',
			asset: 'USDC',
			line: 'Un trasferimento di stablecoin a un altro indirizzo.',
			usedFor: 'pagare qualcuno, o spostare stablecoin su un exchange o su un altro wallet.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Invio di ETH',
			verb: 'Invio',
			asset: 'ETH',
			line: 'Un semplice trasferimento di ETH, senza contratti coinvolti.',
			usedFor: 'pagare qualcuno in ETH, o ricaricare un altro wallet.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Autorizzazione di spesa USDT per Uniswap',
			verb: 'Autorizzazione',
			asset: 'USDT',
			line: 'Permette al contratto di autorizzazione di Uniswap di spostare in seguito i tuoi USDT.',
			usedFor:
				'autorizzare un token una volta, prima del tuo primo swap con quel token su Uniswap e app simili.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Swap su Uniswap',
			verb: 'Swap',
			asset: 'USDC → USDT',
			line: 'Uno swap tra due stablecoin su Uniswap.',
			usedFor: 'scambiare un token con un altro al prezzo di mercato.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Staking di ETH con Lido',
			verb: 'Staking',
			asset: 'ETH → stETH',
			line: 'Consegna ETH a Lido e riceve in cambio stETH.',
			usedFor:
				'mettere ETH in staking con Lido, ricevendo stETH, che rappresenta la quota in staking. Elume non ha un modello proprio per questa chiamata: la scheda prende il titolo dal descrittore ERC-7730 pubblicato da Lido DAO, lo dichiara e mostra la simulazione accanto.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Prestito di USDT su Aave',
			verb: 'Prestito',
			asset: 'USDT',
			line: 'Prende in prestito USDT da Aave e registra quanto devi.',
			usedFor:
				'prendere in prestito token a fronte di asset depositati in Aave. Elume non ha un modello proprio per questa chiamata: la scheda prende il titolo dal descrittore ERC-7730 pubblicato da Aave DAO, lo dichiara e mostra la simulazione accanto.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Uno swap che fallirebbe (router OKX)',
			verb: 'Swap',
			asset: 'token',
			line: 'Restituirebbe meno del minimo che hai impostato, quindi l’intera chiamata fallirebbe (revert).',
			usedFor:
				'scambiare un token con un altro tramite un contratto di swap. La simulazione mostra perché fallisce: l’esecuzione riceve meno del minimo richiesto dalla chiamata.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Uno swap che fallirebbe (contratto UTB)',
			verb: 'Swap',
			asset: 'token',
			line: 'Una delle sue chiamate ai token fallisce, quindi l’intera chiamata fallisce (revert).',
			usedFor:
				'scambiare un token con un altro tramite un contratto di swap. L’esecuzione fallisce durante un trasferimento di token, di cui la scheda cita l’errore; perché quel trasferimento fallisca, Elume non lo determina.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Un’autorizzazione firmata per Uniswap',
			verb: 'Firma Permit',
			asset: 'un token',
			line: 'La firma off-chain che Uniswap chiede prima di uno swap.',
			usedFor:
				'permettere a Uniswap di spendere un token per questo swap senza una transazione di autorizzazione separata.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'Ordine UniswapX',
			verb: 'Firma di un ordine',
			asset: 'USDT → WETH',
			line: 'Un ordine firmato che qualcun altro completa per te.',
			usedFor:
				'fare uno swap in cui la commissione di rete la paga chi esegue l’ordine: altri competono per eseguirlo.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Pagamento multiplo da un Safe',
			verb: 'Transazione Safe',
			asset: 'ETH',
			line: 'La firma di un proprietario su un gruppo di pagamenti da un account Safe condiviso.',
			usedFor: 'pagare più persone in una volta da un account condiviso, come fanno team e DAO.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Accesso con Ethereum',
			verb: 'Accesso',
			asset: 'un sito web',
			line: 'Un messaggio di accesso: nessuna transazione, nessun token.',
			usedFor: 'accedere a un sito web con il tuo wallet invece che con una password.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Revoca di un’autorizzazione di spesa',
			verb: 'Revoca',
			asset: 'LBTC',
			line: 'Un Safe riporta a zero l’autorizzazione di spesa di un’app su un token.',
			usedFor: 'togliere a un’app il permesso di spostare i tuoi token, quando non la usi più.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Pagamento da smart account',
			verb: 'Invio',
			asset: 'USDC',
			line: 'Un pagamento in USDC da uno smart account.',
			usedFor:
				'inviare da uno smart account (passkey, gas sponsorizzato): invia un’operazione utente invece di una transazione.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	} satisfies Record<string, CaseWords> as Record<string, CaseWords>
};

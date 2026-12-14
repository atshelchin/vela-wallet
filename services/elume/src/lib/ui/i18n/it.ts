/**
 * Italiano. Stesse chiavi di en.ts (il tipo `Messages` lo controlla). Si dà del tu, senza il
 * pronome; i pulsanti sono all’imperativo («Copia il link»). Nessun giudizio né consiglio: Elume
 * dice che cosa ha letto e come lo sa, mai se firmare. Numeri, date e plurali da `Intl`
 * (`#lib/locale/format.ts`, raggruppamento sempre attivo: «1.234 punti»; categorie one / many /
 * other). Le affermazioni del core (titoli, dettagli, basi) non si traducono qui.
 */
import type { GistPart, TicketLine } from '../gist/parts.ts';
import { signInUntil, type GistItem, type GistKind, type GistRole } from '../gist/types.ts';
import type { Messages, TemplateWords } from './en.ts';
import { dateFor, type PluralForms } from './format.ts';
import { formatNumber, pluralOf } from '#lib/locale/format.ts';

const d = dateFor('it');
/** Un numero con il raggruppamento italiano anche a quattro cifre («1.234»). */
const num = (n: number) => formatNumber('it', n);
/** La forma per `n` (one / many / other). */
const form = (n: number, forms: PluralForms) => forms[pluralOf('it', n)] ?? forms.other;
/** `n` e la forma del sostantivo: «1 fatto», «3 fatti». */
const count = (n: number, forms: PluralForms) => `${num(n)} ${form(n, forms)}`;
/** «1 punto», «2 punti», «1.000.000 punti». */
const pts = (n: number) => count(n, { one: 'punto', many: 'punti', other: 'punti' });
/** «1 punto in più», «3 punti in più». */
const more = (n: number) =>
	count(n, { one: 'punto in più', many: 'punti in più', other: 'punti in più' });

type Template = (item: GistItem, w: TemplateWords) => TicketLine[];

type Leg = { amount: GistItem['amount']; asset: GistItem['asset'] };
/** Un importo e il suo asset, valori del core; i qualificatori come parole. */
const value = (leg: Leg, w: TemplateWords, lead: string[] = []): GistPart[] => {
	const a = leg.amount;
	return [
		...lead.map((text) => ({ t: 'word' as const, text })),
		...(a?.at_least && !lead.length ? [{ t: 'word' as const, text: 'almeno' }] : []),
		...(a?.at_most && !lead.length ? [{ t: 'word' as const, text: 'fino a' }] : []),
		...(a?.increase ? [{ t: 'word' as const, text: '+' }] : []),
		...(a ? [{ t: 'amount' as const, amount: a, text: w.amount(a) }] : []),
		...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
		...(a?.raw && !a.unlimited ? [{ t: 'note' as const, text: 'unità grezze' }] : [])
	];
};
const action = (text: string): TicketLine => ({ line: 'action', parts: [{ t: 'verb', text }] });
const valueLine = (leg: Leg, w: TemplateWords, lead: string[] = []): TicketLine[] =>
	leg.amount || leg.asset ? [{ line: 'value', parts: value(leg, w, lead) }] : [];
const partyLine = (p: GistItem['party'], w: TemplateWords): TicketLine[] =>
	p ? [{ line: 'party', parts: [{ t: 'party', party: p, label: w.role(p) }] }] : [];
const untilLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.until
		? [{ line: 'until', parts: [{ t: 'until', until: i.until, text: w.until(i.until) }] }]
		: i.usable_until
			? [
					{
						line: 'until',
						parts: [{ t: 'until', until: i.usable_until, text: w.usable(i.usable_until) }]
					}
				]
			: [];
const accountLine = (i: GistItem, w: TemplateWords, label = w.fromAccount): TicketLine[] =>
	i.account ? [{ line: 'account', parts: [{ t: 'account', address: i.account, label }] }] : [];
const viaLine = (i: GistItem, w: TemplateWords): TicketLine[] =>
	i.via ? [{ line: 'via', parts: [{ t: 'note', text: w.hook(i.via.phase) }] }] : [];
/** `sign`: una variazione di saldo si legge come tale («− 1 ETH», «+ 207,48 USDC»). */
const simple =
	(verb: string, sign?: '−' | '+'): Template =>
	(i, w) => [
		...viaLine(i, w),
		action(verb),
		...valueLine(i, w, sign ? [sign] : []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	];

/** Un lato come riga etichetta–valore: importo e asset, senza parola iniziale (la dice l’etichetta). */
const rowLine = (label: string, leg: Leg, w: TemplateWords, star = false): TicketLine[] =>
	leg.amount || leg.asset
		? [
				{
					line: 'row',
					label,
					parts: [
						...(leg.amount?.increase ? [{ t: 'word' as const, text: '+' }] : []),
						...(leg.amount
							? [{ t: 'amount' as const, amount: leg.amount, text: w.amount(leg.amount) }]
							: []),
						...(leg.asset ? [{ t: 'asset' as const, asset: leg.asset }] : []),
						...(star ? [{ t: 'note' as const, text: '*' }] : []),
						...(leg.amount?.raw && !leg.amount.unlimited && !star
							? [{ t: 'note' as const, text: 'unità grezze' }]
							: [])
					]
				}
			]
		: [];

/** Il limite di uno swap (minimo, quotazione) come riga; `*` quando l’unità è presupposta. */
const boundRow = (i: GistItem, bound: GistItem['counter_min'], label: string, w: TemplateWords) =>
	bound
		? rowLine(
				label,
				{
					amount: bound.amount,
					asset: bound.amount.raw && !bound.unit_assumed ? null : (i.counter?.asset ?? null)
				},
				w,
				bound.unit_assumed
			)
		: [];

const templates: Record<GistKind, Template> = {
	Send: simple('Invio', '−'),
	Receive: simple('Ricezione', '+'),
	Allow: simple('Autorizzazione di spesa'),
	AllowOnce: simple('Autorizzazione una tantum'),
	AllowAll: simple('Autorizzazione su tutti i token'),
	Revoke: simple('Revoca'),
	Order: (i, w) => [
		action('Ordine di scambio'),
		...rowLine(i.amount?.at_most ? 'Dai fino a' : 'Dai', i, w),
		...(i.counter
			? rowLine(
					`${i.counter.amount?.at_least ? 'Ricevi almeno' : 'Ricevi'}${i.counter_for_all ? ', in totale' : ''}`,
					i.counter,
					w
				)
			: []),
		...partyLine(i.party, w),
		...accountLine(i, w),
		...untilLine(i, w)
	],
	Delegate: simple('Cessione del controllo dell’account'),
	Control: (i, w) => [
		...viaLine(i, w),
		action('Cessione del controllo'),
		...accountLine(i, w, 'di'),
		...partyLine(i.party, w),
		...untilLine(i, w)
	],
	Execute: simple('Esecuzione'),
	Deploy: simple('Creazione di un contratto'),
	SignMessage: simple('Firma di un messaggio'),
	SignIn: (i, w) => simple('Accesso')(signInUntil(i), w),
	Call: simple('Chiamata'),
	NoMovement: simple('Nessun movimento di asset'),
	Hook: simple('Esecuzione di una chiamata'),
	Swap: (i, w) => [
		...viaLine(i, w),
		action('Swap'),
		...rowLine('Paghi', i, w),
		...(i.counter ? rowLine('Ricevi', i.counter, w) : []),
		...(i.counter && i.counter.amount?.simulated !== false
			? [
					{
						line: 'caption' as const,
						parts: [{ t: 'note' as const, text: 'secondo la simulazione sullo stato attuale' }]
					}
				]
			: []),
		...boundRow(i, i.counter_min, 'Almeno', w),
		...boundRow(i, i.counter_quoted, 'Quotazione', w),
		...(i.counter_min?.unit_assumed || i.counter_quoted?.unit_assumed
			? [
					{
						line: 'caption' as const,
						parts: [
							{
								t: 'note' as const,
								text: `* presupponendo che il valore sia espresso in unità di ${i.counter?.asset?.symbol ?? ''}`
							}
						]
					}
				]
			: []),
		...partyLine(i.party, w),
		...untilLine(i, w)
	]
};

/** La parola prima dell’altra parte: una preposizione semplice, che non dipende dal valore. */
const roles: Record<GistRole, string> = {
	Recipient: 'a',
	Sender: 'da',
	Spender: 'a',
	Operator: 'a',
	Delegate: 'a',
	Verifier: 'presso',
	Target: 'su',
	Site: 'su',
	Controller: 'a',
	Via: 'tramite'
};

export const IT = {
	meta: {
		originalShort: 'Originale',
		original: 'Originale in inglese',
		language: 'Lingua',
		offer: 'Leggi questa pagina in italiano',
		offerDismiss: 'No, grazie'
	},
	common: {
		copy: (what: string) => `Copia ${what}`,
		copied: (what: string) => `Copiato: ${what}`,
		copyFailed: 'Impossibile copiare: il browser ha negato l’accesso agli appunti',
		value: 'valore',
		address: 'indirizzo',
		token: 'token',
		account: 'account',
		callData: 'dati della chiamata',
		hookTarget: 'destinazione dell’hook',
		slot: 'slot',
		code: 'codice',
		link: 'Link',
		none: 'Nessuno.',
		enlargeIcon: 'Ingrandisci l’icona',
		close: 'Chiudi',
		whole: 'tutto',
		less: 'meno',
		escapes: 'caratteri invisibili mostrati come sequenze di escape',
		/** Una serie di righe vuote o di spazi nel testo di terzi, compressa in questo segno (u23 F4). */
		blankLines: (n: number) =>
			`[${count(n, { one: 'riga vuota compressa', many: 'righe vuote compresse', other: 'righe vuote compresse' })}]`,
		blankSpaces: (n: number) =>
			`[${count(n, { one: 'spazio compresso', many: 'spazi compressi', other: 'spazi compressi' })}]`,
		/** Risposte grezze dei nodi, ripiegate in una frase (u23 D8): la frase e il pulsante che le apre. */
		foldedAttempts: 'nessuno dei nodi interpellati ci è riuscito',
		foldedDetail: 'dettaglio tecnico',
		you: 'tu'
	},
	nav: {
		skip: 'Vai al contenuto',
		home: 'Elume, pagina iniziale',
		main: 'Principale',
		inspect: 'Analizza',
		docs: 'Sviluppatori',
		account: 'Account',
		accountOf: 'Account:',
		theme: (which: 'system' | 'light' | 'dark') =>
			`Tema: ${{ system: 'di sistema', light: 'chiaro', dark: 'scuro' }[which]}. Cambia tema`,
		footer: 'Piè di pagina',
		principle: 'Ti spieghiamo cosa firmi e ti mostriamo cosa fa.'
	},
	basis: {
		tag: {
			Verified: 'controllato',
			Rpc: 'RPC, non provato',
			Claim: 'dichiarazione',
			Simulated: 'simulazione',
			Inference: 'inferenza',
			Inconclusive: 'non conclusivo'
		},
		short: {
			Inconclusive: 'incerto'
		},
		meaning: {
			Verified:
				'Calcolato o controllato qui, dalla richiesta stessa o da dati controllati (un hash, una decodifica, una compilazione).',
			Rpc: 'Ciò che un nodo dice dello stato della blockchain. Non provato: un nodo può sbagliare, o mentire.',
			Claim:
				'Ciò che dichiarano terzi: un canale del codice sorgente (un servizio come Sourcify o Blockscout), un registro di descrittori, un evento emesso dal token stesso. Preso sulla parola.',
			Simulated:
				'Osservato eseguendo la richiesta in revm sullo stato di un blocco indicato. Un risultato in quelle condizioni, non una promessa.',
			Inference:
				'La lettura di Elume, in base alla forma, al selettore o a una convenzione. Incerta per natura, e lo dice.',
			Inconclusive:
				'Non è stato possibile determinarlo qui; il motivo è indicato. Non equivale mai a “nessuno”.'
		}
	},
	kind: {
		Transaction: 'Transazione',
		'Batch of calls (EIP-5792)': 'Gruppo di chiamate',
		'Typed data (EIP-712)': 'Messaggio strutturato',
		'Message (personal_sign)': 'Messaggio',
		'Raw signature (eth_sign)': 'Firma grezza',
		'ERC-4337 user operation': 'Operazione utente',
		'EIP-7702 authorization': 'Autorizzazione EIP-7702'
	} as Record<string, string>,
	chain: (id: string) => `rete ${id}`,
	gist: {
		templates,
		roles,
		count: (n: number) => `×${num(n)}`,
		unlimited: 'Senza limite',
		never: 'Non scade mai',
		usable: (when: string) => `utilizzabile fino al giorno ${when}`,
		until: (when: string) => `fino al giorno ${when}`,
		native: 'moneta nativa',
		fromAccount: 'dall’account',
		hook: (phase: string): string =>
			phase === 'pre'
				? 'Tramite un hook, prima dello scambio'
				: phase === 'post'
					? 'Tramite un hook, dopo lo scambio'
					: 'Tramite un hook'
	},
	ticket: {
		notReduced: 'Elume non è riuscito a ridurre questa richiesta a un’azione semplice',
		editRequest: 'Modifica la richiesta',
		copyAddress: (address: string) => `Copia l’indirizzo ${address}`
	},
	amount: {
		what: 'importo',
		copy: (value: string) => `Copia ${value}`
	},
	identity: {
		KnownProtocol: 'Un indirizzo che Elume elenca con questo nome',
		ContractName: 'Il nome che il contratto ha nel proprio codice sorgente verificato',
		Ens: 'Il nome ENS a cui rimanda l’indirizzo',
		SelfDeclared: 'Un nome che il contratto dà a sé stesso: chiunque può usare qualsiasi nome',
		ExplorerName:
			'Il nome che gli dà un block explorer: è una sua dichiarazione, non controllata qui',
		unnamed: 'senza nome'
	},
	details: {
		compare: 'Confronta con il wallet',
		compareLede:
			'La schermata di conferma del wallet dovrebbe mostrare esattamente questi valori. Una pagina può mostrare a Elume una richiesta e al wallet un’altra: un valore diverso lo rivela.',
		compareTechnical:
			'Se il wallet mostra anche i campi tecnici (una vista avanzata come i dettagli avanzati di MetaMask o “View Raw” di Rabby, oppure lo schermo di un hardware wallet), anche questi devono coincidere:',
		compareKey: {
			network: 'Rete',
			from: 'Firmatario',
			to: 'Destinatario',
			value: 'Valore',
			calldata: 'Dati della chiamata',
			selector: 'Selettore della funzione',
			verifying: 'Contratto di verifica',
			domain: 'Nome del dominio',
			primaryType: 'Tipo principale',
			separator: 'Separatore di dominio',
			messageHash: 'Hash del messaggio',
			digest: 'Hash da firmare',
			digestPrefixed: 'Hash da firmare, se il wallet aggiunge il prefisso del messaggio',
			digestRaw: 'Hash da firmare, se il wallet firma i byte così come sono',
			entryPoint: 'EntryPoint',
			nonce: 'Nonce',
			data: 'Dati firmati',
			callTo: 'Destinatario',
			callValue: 'Valore'
		},
		compareCall: (n: number) => `Chiamata ${num(n)}`,
		compareUpgrade:
			'Se il wallet dice che trasformerà il tuo account in uno smart account, è così che esegue questo gruppo di chiamate: si tratta di una modifica separata del tuo account, che non fa parte di questa richiesta.',
		notSet: 'non impostato'
	},
	report: {
		stale:
			'La richiesta o le impostazioni sono cambiate dopo questo risultato. Analizza di nuovo per aggiornarlo.',
		classification: 'Classificazione',
		classificationPrefix: 'Classificazione: ',
		copyLink: 'Copia il link',
		linkCopied: 'Link copiato',
		atBlock: (n: string) => `Simulazione sul blocco storico ${num(Number(n))}`,
		atTx: (hash: string) =>
			`Simulazione subito prima della transazione ${hash.length > 14 ? `${hash.slice(0, 8)}…${hash.slice(-4)}` : hash}`,
		atClear: 'Riesegui sullo stato più recente',
		sections: 'Sezioni del report',
		part: {
			signing: 'Cosa stai firmando',
			sent: 'Cosa è stato inviato',
			now: 'Cosa fa adesso',
			later: 'Cosa permette ad altri in seguito',
			unknown: 'Cosa non è noto',
			evidence: 'Prove'
		},
		nextShare: (n: number) => `I prossimi ${num(n)}:`,
		stillChecking: (sections: string[]) =>
			`Controllo ancora in corso: ${sections.join(' · ')}. Le sezioni si completano man mano che arrivano le risposte.`,
		factsFromRequest: 'Fatti letti dalla richiesta',
		whatIsSigned: 'Cosa viene firmato',
		notComputed: 'Non calcolato (vedi sotto).',
		descriptorSays: 'Cosa dice il suo descrittore ERC-7730',
		noRendering: 'Nessuna visualizzazione.',
		seeWhy: 'Vedi il motivo, nelle prove',
		inferences: 'Inferenze (incerte)',
		effects: 'Effetti (cosa fa la richiesta)',
		simulation: 'Simulazione',
		nowEmpty:
			'Questo report non elenca effetti e non ha una simulazione per questa richiesta. Questo non significa che non faccia nulla: vedi cosa non è noto.',
		permissions: 'Permessi concessi',
		noneInterpreted: 'Nessuno interpretato: vedi sotto cosa non si può determinare.',
		chainShows: 'Cosa mostra la blockchain su questa firma',
		hooks: 'Hook indicati nell’app data dell’ordine',
		hookBefore: 'Prima degli scambi:',
		hookAfter: 'Dopo gli scambi:',
		hookLine: (gas: string) => `Limite di gas ${gas}; dati della chiamata`,
		hookFrom: (dapp: string) => `; da ${dapp}`,
		risks: 'Rischi potenziali',
		noRisks:
			'Nessuno trovato in questa fase. Questo non significa che la richiesta non comporti rischi.',
		noRisksYet: (notFinished: string[], notChecked: string[]) =>
			[
				'Finora non è elencato alcun rischio potenziale.',
				notFinished.length ? `Non terminato: ${notFinished.join('; ')}.` : '',
				notChecked.length ? `Non controllato: ${notChecked.join('; ')}.` : '',
				'Questo non significa che la richiesta non comporti rischi.'
			]
				.filter(Boolean)
				.join(' '),
		unknownLede:
			'Tutto ciò che il report non ha potuto stabilire, raccolto da ogni sezione. Ogni voce resta anche al suo posto nelle prove.',
		notFinished: 'Non ancora terminato',
		notCheckedHeading: 'Non controllato',
		undetermined: 'Non determinato, non conclusivo o non modellato',
		nothingUnknown:
			'Nessuna sezione di questo report indica qualcosa come non determinato o non conclusivo. Questo non significa che tutto sia noto: leggi l’ambito dell’analisi.',
		evidenceLede:
			'Ogni sezione del report per intero, così come l’ha prodotta il motore di Elume. Ogni affermazione qui sopra viene da una di queste.',
		expandAll: 'Espandi tutto',
		collapseAll: 'Comprimi tutto',
		request: 'La richiesta',
		requestMeta: (facts: number, risks: number, effects: number, inferences: number) =>
			[
				count(facts, { one: 'fatto', many: 'fatti', other: 'fatti' }),
				risks > 0
					? count(risks, {
							one: 'rischio potenziale',
							many: 'rischi potenziali',
							other: 'rischi potenziali'
						})
					: '',
				effects > 0 ? count(effects, { one: 'effetto', many: 'effetti', other: 'effetti' }) : '',
				count(inferences, { one: 'inferenza', many: 'inferenze', other: 'inferenze' })
			]
				.filter(Boolean)
				.join(' · '),
		showInEvidence: 'Mostra nelle prove: ',
		notRun: {
			noChainChecked: 'Non controllato: la richiesta non indica una rete.',
			noChainRendered: 'Non visualizzato: la richiesta non indica una rete.',
			noChainSimulated: 'Non simulato: la richiesta non indica una rete.',
			noChainRead: 'Non letto: la richiesta non indica una rete.',
			skippedSimulation: (why: string) => `Non simulato: ${why}.`,
			skippedChain: (why: string) => `Non letto: ${why}.`,
			hint: 'Inserisci un chain ID qui sopra e analizza di nuovo.',
			hintEmbed: 'Passa un chain ID insieme alla richiesta.'
		},
		panel: {
			signature: 'Cosa permette questa firma',
			simulation: 'Simulazione',
			chain: 'Letto dalla blockchain',
			appData: 'L’app data dell’ordine',
			readable: (title: string) => `ERC-7730 · ${title}`
		}
	},
	findings: {
		risks: 'Rischi potenziali',
		noRisks:
			'Nessuno trovato in questa fase. Questo non significa che la richiesta non comporti rischi.',
		effects: 'Effetti (cosa fa la richiesta)',
		inferences: 'Inferenze (incerte)',
		factsContract: 'Fatti accertati su questo contratto',
		factsDescriptor: 'Fatti sul descrittore',
		contractMeta: (facts: number, risks: number, inferences: number) =>
			[
				count(facts, { one: 'fatto', many: 'fatti', other: 'fatti' }),
				risks > 0
					? count(risks, {
							one: 'rischio potenziale',
							many: 'rischi potenziali',
							other: 'rischi potenziali'
						})
					: '',
				inferences > 0
					? count(inferences, { one: 'inferenza', many: 'inferenze', other: 'inferenze' })
					: ''
			].filter(Boolean),
		notCheckedContract:
			'Non controllato: la richiesta non indica una rete. Inserisci un chain ID qui sopra e analizza di nuovo.',
		notRenderedReadable:
			'Non visualizzato: la richiesta non indica una rete. Inserisci un chain ID qui sopra e analizza di nuovo.',
		readableMeta: (intent: string) => `“${intent}” · la versione del descrittore`,
		noRendering: 'Nessuna visualizzazione'
	},
	signature: {
		meta: (grants: number, chain: boolean, appData: boolean, unknowns: boolean) =>
			[
				'Cosa viene firmato',
				grants > 0 ? count(grants, { one: 'permesso', many: 'permessi', other: 'permessi' }) : '',
				chain ? 'letto dalla blockchain' : '',
				appData ? 'l’app data dell’ordine' : '',
				unknowns ? 'cosa non si può determinare' : ''
			].filter(Boolean),
		signed: 'Cosa viene firmato',
		notComputed: 'Non calcolato (vedi sotto).',
		grants: 'Permessi concessi',
		noneInterpreted: 'Nessuno interpretato: vedi sotto cosa non si può determinare.',
		risks: 'Rischi potenziali (letti dal messaggio)',
		noRisks:
			'Nessuno trovato nel messaggio. Questo non significa che firmarlo non comporti rischi.',
		chain: 'Letto dalla blockchain (non provato)',
		notRead: (why: string) => `Non letto: ${why}.`,
		chainFindings: 'Cosa mostra la blockchain su questa firma',
		nothingStops: 'Nulla che ne impedisca l’uso.',
		appData: 'L’app data dell’ordine (ciò che indica il suo hash appData firmato)',
		askedOutside: 'Richiesto a un servizio esterno',
		before: 'Prima degli scambi',
		after: 'Dopo gli scambi',
		appRisks: 'Rischi potenziali (letti dall’app data)',
		undetermined: 'Non determinato',
		effects: 'Effetti della chiamata approvata (cosa fa, non un rischio di per sé)',
		unknowns: 'Cosa non si può determinare qui',
		nothingListed: 'Nessuna voce.'
	},
	simulation: {
		notSimulated: 'Non simulato',
		notSimulatedNoChain: 'Non simulato: nessuna rete indicata',
		skipped: (why: string) => `Non simulato: ${why}.`,
		noChain:
			'Non simulato: la richiesta non indica una rete. Inserisci un chain ID qui sopra e analizza di nuovo.',
		meta: (observed: number, movements: number, storage: number, created: number) =>
			[
				'Com’è andata l’esecuzione',
				count(observed, {
					one: 'variazione di saldo',
					many: 'variazioni di saldo',
					other: 'variazioni di saldo'
				}),
				count(movements, {
					one: 'evento di token',
					many: 'eventi di token',
					other: 'eventi di token'
				}),
				storage > 0
					? count(storage, {
							one: 'modifica dello storage',
							many: 'modifiche dello storage',
							other: 'modifiche dello storage'
						})
					: '',
				created > 0
					? count(created, {
							one: 'contratto creato',
							many: 'contratti creati',
							other: 'contratti creati'
						})
					: ''
			]
				.filter(Boolean)
				.join(' · '),
		howItRan: 'Com’è andata l’esecuzione',
		problems: 'Problemi osservati',
		noProblems: 'Nessuno osservato in questa simulazione.',
		observed: 'Variazioni di saldo (osservate nello stato simulato)',
		noObserved: 'Nessuna variazione di saldo osservata.',
		movements: 'Movimenti di token (come li riportano gli eventi dei token)',
		noMovements: 'Nessun evento di token standard.',
		storage: 'Modifiche dello storage (nello stato simulato)',
		created: 'Contratti creati (secondo la simulazione)',
		heuristics: 'Euristiche (schemi da guardare, non conclusioni)',
		noHeuristics:
			'Nessuno schema riconosciuto. Questo non significa che la richiesta non comporti rischi.',
		unsupported: 'Non simulato, o approssimato',
		noUnsupported: 'Nulla oltre i limiti indicati sotto.',
		inferences: 'Ipotesi, e cosa una simulazione non può promettere',
		col: {
			account: 'Account',
			asset: 'Asset',
			change: 'Variazione',
			readFrom: 'Letto da',
			event: 'Evento',
			from: 'Da',
			to: 'A',
			amount: 'Importo',
			slot: 'Slot',
			before: 'Prima',
			after: 'Dopo',
			holds: 'Cosa contiene',
			address: 'Indirizzo',
			how: 'Come',
			result: 'Risultato'
		},
		you: '(tu)',
		notKnown: 'non noto',
		notDerived: 'non ricavato',
		token: 'token',
		from: 'da',
		to: 'a',
		more: 'Modifiche dello storage e contratti creati, nelle prove della simulazione'
	},
	args: {
		standing: {
			Reproduced: {
				label: 'Argomenti, decodificati con l’ABI riprodotta',
				note: 'I byte come li leggono i tipi del contratto stesso. Ciò che fa la chiamata lo decide il suo codice.'
			},
			Channel: {
				label: 'Argomenti, decodificati con l’ABI del canale del codice sorgente (non riprodotta)',
				note: 'I tipi e i nomi sono una dichiarazione del canale.'
			},
			Database: {
				label: 'Argomenti, se la funzione corrisponde a questa firma del database',
				note: 'Da 4byte, senza nomi: il selettore può appartenere a un’altra firma di funzione.'
			},
			ListedCode: {
				label:
					'Argomenti, decodificati con l’interfaccia del protocollo che Elume elenca a questo indirizzo',
				note: 'Il codice qui è quello registrato per quel protocollo, quindi vale la sua interfaccia.'
			}
		},
		none: 'Nessun argomento.',
		name: 'Nome',
		type: 'Tipo',
		value: 'Valore'
	},
	rendering: {
		standing: {
			Attested: {
				label: 'Versione del descrittore, attestata da un auditor di cui ti fidi',
				note: 'L’attestazione riguarda il descrittore, non questa richiesta né il suo esito.'
			},
			Unattested: {
				label: 'Anteprima: versione del descrittore, non attestata da un auditor di cui ti fidi',
				note: 'Chiunque può inviare un descrittore al registro. Leggilo come una dichiarazione.'
			},
			Template: {
				label: 'Inferenza: il modello ERC-20 di Elume, scelto in base al selettore della funzione',
				note: 'Non è stato confermato che il contratto si comporti come un token standard.'
			}
		}
	},
	form: {
		request:
			'Una transazione, una richiesta di firma o un’autorizzazione EIP-7702 copiata da un wallet',
		placeholder:
			'Incolla ciò che il wallet ti chiede di firmare (una transazione, una richiesta di firma, un’autorizzazione EIP-7702), oppure l’hash o il link di una transazione su un explorer',
		local:
			'Nessuna connessione al wallet, nessuna chiave. Analizza invia gli indirizzi e la chiamata della richiesta ai servizi elencati',
		examplesLink: 'Vedi gli esempi →',
		guide: {
			ask: 'Come copio la richiesta dal mio wallet?',
			sent: 'Già inviata? Incolla l’hash della transazione, o la sua pagina su un block explorer (Etherscan, Blockscout, OKLink…): Elume la legge dalla blockchain e la spiega com’era subito prima della conferma, oppure come se venisse inviata adesso.',
			hide: 'Nascondi',
			pick: 'Il tuo wallet',
			transaction: 'Una transazione',
			signature: 'Una firma',
			missing: 'Non incluso nella copia:',
			wallets: {
				metamask: {
					name: 'MetaMask',
					tx: [
						'Clicca l’icona dei cursori in alto a destra (“Show advanced details”); resta attiva anche per le conferme successive.',
						'Scorri fino alla sezione “Data”.',
						'Clicca l’icona di copia sulla riga “Data”: copia tutti i dati della chiamata (una chiamata che MetaMask non sa decodificare li mostra sotto “Hex”). Incollali qui.',
						'L’indirizzo a cui è inviata: sotto “Interacting with”, clicca l’indirizzo, poi “Copy address to clipboard”.'
					],
					sig: [
						'Clicca l’icona di copia sulla riga “Message” (c’è anche quando la riga è compressa).',
						'Messaggio strutturato: copia l’intero oggetto EIP-712 (domain, types, primaryType, message). Incollalo qui.',
						'Messaggio semplice (personal_sign): l’icona copia il testo decodificato, con i caratteri invisibili scritti come \\uXXXX, quindi non sempre i byte esatti. Per una “Sign-in request” copia i campi già interpretati (JSON), non il testo originale.'
					],
					missing:
						'La copia di una transazione contiene solo i dati della chiamata. L’indirizzo a cui è inviata e la rete non ci sono: Elume chiede l’indirizzo (si copia come al passaggio 4), poi la rete. Manca anche l’importo in moneta nativa inviato con la transazione, e qui non c’è un campo per inserirlo: leggilo sullo schermo del wallet. Una transazione raggruppata (EIP-7702) non ha un “Data” principale: ogni chiamata ha il suo.'
				},
				metamaskMobile: {
					name: 'MetaMask Mobile',
					tx: [
						'Tocca la riga “Advanced details”.',
						'Nel pannello “Advanced details”, tocca l’icona di copia sulla riga “Data”. Incolla qui.'
					],
					sig: [
						'Tocca la riga “Message”.',
						'Tocca l’icona di copia in cima al pannello “Message”: il messaggio strutturato viene copiato così come l’ha inviato il sito. Incollalo qui.'
					],
					missing:
						'La copia di una transazione contiene solo i dati della chiamata: Elume chiede l’indirizzo a cui è inviata e la rete; l’importo in moneta nativa inviato con la transazione non c’è, e qui non c’è un campo per inserirlo. Una transazione EIP-7702 non ha la riga “Data”; un gruppo di chiamate mostra il “Data” di ogni chiamata.'
				},
				rabby: {
					name: 'Rabby',
					tx: [
						'Clicca “View Raw >” in alto a destra nella scheda dell’azione.',
						'La scheda DATA è l’intera transazione (chainId, from, to, value, data, più il nonce e il gas impostati da Rabby); HEX contiene solo i dati della chiamata.',
						'Nel popup non c’è un pulsante di copia: seleziona il testo di DATA, copialo e incollalo qui.'
					],
					sig: [
						'Messaggio strutturato: clicca l’icona di copia accanto al titolo “Sign Typed Data”; copia esattamente ciò che ha inviato il sito.',
						'Testo: l’icona di copia accanto a “Sign Text” copia il testo decodificato; “View Raw >” → DATA mostra il parametro grezzo (di solito in esadecimale).',
						'Incollalo qui.'
					],
					missing:
						'DATA non tralascia nulla (il nonce e il gas sono quelli impostati da Rabby). HEX da solo contiene i dati della chiamata: Elume chiede allora l’indirizzo a cui è inviata e la rete, e l’importo non c’è.'
				},
				rabbyMobile: {
					name: 'Rabby Mobile',
					tx: [
						'Tocca “View Raw”.',
						'Tocca l’icona di copia su DATA (l’intera transazione; HEX contiene solo i dati della chiamata) e incolla qui.'
					],
					sig: [
						'La richiesta ha il titolo “Sign Typed Data” o “Sign Text”.',
						'Tocca “View Raw”, poi l’icona di copia su DATA, e incolla qui.'
					],
					missing:
						'DATA non tralascia nulla (il nonce e il gas sono quelli impostati da Rabby). HEX da solo contiene i dati della chiamata: Elume chiede allora l’indirizzo a cui è inviata e la rete, e l’importo non c’è.'
				},
				safe: {
					name: 'Safe{Wallet}',
					tx: [
						'Apri la transazione nella coda (o in “Review details”) ed espandi “Transaction details”.',
						'La scheda “JSON” contiene i campi SafeTx con un pulsante di copia: copiali e incollali qui.',
						'La scheda “Data” elenca To, Value, Data (con un pulsante di copia), Operation (“0 (call)” / “1 (delegate call)”) e Nonce.',
						'La scheda “Hashes” contiene “Domain hash”, “Message hash” e “safeTxHash”, ognuno copiabile: confrontali al passaggio ⑤.'
					],
					sig: [
						'Un messaggio off-chain: il pulsante di copia accanto a “Message:”. Incollalo qui.',
						'“SafeMessage details” mostra “SafeMessage hash”, “Domain hash” e “Message hash”: confrontali al passaggio ⑤.'
					],
					missing:
						'Il JSON contiene solo i campi SafeTx: l’indirizzo del Safe e la rete non ci sono.'
				},
				rainbow: {
					name: 'Rainbow',
					tx: [
						'Apri la scheda “Data” (tra “Overview / Details / Data”).',
						'Clicca “Copy”: copia i dati della chiamata. Incollali qui.'
					],
					sig: [
						'Estensione: clicca il pulsante di copia in “Overview”.',
						'App mobile: la scheda “Message” ha “Copy”. Incollalo qui.'
					],
					missing:
						'La copia di una transazione contiene solo i dati della chiamata: Elume chiede l’indirizzo a cui è inviata e la rete; l’importo in moneta nativa inviato con la transazione non c’è, e qui non c’è un campo per inserirlo. Rainbow Mobile non mostra i dati grezzi della chiamata per le transazioni.'
				}
			},
			other: {
				name: 'Un altro wallet',
				says: [
					'Questa guida copre solo i wallet qui sopra, i cui pulsanti di copia sono stati controllati nel loro stesso codice. Se il tuo wallet non offre un modo per copiare una richiesta, Elume non può leggerla prima che tu firmi.',
					'Cosa funziona comunque: una volta inviata la transazione, incolla qui il suo hash o la sua pagina su un block explorer.',
					'Non incollare mai codice nella console del browser perché te lo chiede un sito o una persona: è così che iniziano molti furti dai wallet.'
				],
				docs: 'Per sviluppatori: catturare una richiesta sul proprio computer'
			}
		},
		advanced: 'Impostazioni avanzate',
		set: {
			chain: (id: string) => `rete ${id}`,
			at: 'stato in un momento scelto',
			rpc: 'il tuo RPC',
			trust: 'fiducia nei canali del codice sorgente',
			auditors: 'auditor di cui ti fidi',
			appData: 'app data dell’ordine'
		},
		contractChecks: 'Controlli sui contratti',
		at: 'Stato a un blocco, o subito prima di una transazione (facoltativo; vuoto: il più recente)',
		atPlaceholder: 'latest, un numero di blocco o un hash di transazione',
		atByMoment:
			'Non si usa per una transazione inserita tramite il suo hash: lo stato lo stabilisce il momento indicato sopra il suo report.',
		rpc: 'Il tuo RPC per la rete della richiesta (facoltativo)',
		verify: 'Verifica del codice sorgente',
		verifyBrowser: 'compilandolo in questo browser',
		verifyTrust: 'no: usa la verifica di Sourcify o di Blockscout',
		descriptors: 'Descrittori ERC-7730',
		auditors: 'Auditor di cui ti fidi (indirizzi, facoltativo; ERC-8176)',
		auditorsHint:
			'Per impostazione predefinita non ti fidi di nessun auditor. Senza un auditor, ogni descrittore viene mostrato come anteprima.',
		appDataLegend: 'L’app data di un ordine CoW (il documento che porta con sé)',
		appData: 'Il documento app data, se la pagina che chiede la firma lo mostra (facoltativo)',
		appDataHint:
			'Si usa solo se il suo keccak256 corrisponde all’appData firmato dell’ordine. Altrimenti si interpella l’API di CoW, con quel solo hash, e la sua risposta si usa solo se ha lo stesso hash.',
		inspect: 'Analizza',
		clear: 'Svuota'
	},
	inspect: {
		title: 'Analizza una richiesta di firma',
		metaTitle: 'Analizza una richiesta di firma · Elume',
		badLink:
			'Non è stato possibile leggere la richiesta di questo link: la parte dopo #r= è danneggiata o troncata. Incolla direttamente la richiesta.',
		description:
			'Incolla una richiesta di firma e scopri cosa fa, cosa permette ad altri di fare e cosa resta non noto, con ogni affermazione etichettata secondo il tipo di prova.'
	},
	privacy: {
		metaTitle: 'Dove vanno i tuoi dati · Elume',
		title: 'Dove vanno i tuoi dati',
		description:
			'Cosa resta nel tuo browser quando analizzi una richiesta, e ogni servizio che la pagina o il server contatta, con esattamente ciò che viene inviato.',
		lede:
			'Elume non si collega mai al tuo wallet e non ha mai bisogno delle tue chiavi. Ciò che incolli resta in questa pagina finché non premi Analizza; da quel momento ciò che la richiesta nomina viene inviato per leggere la blockchain, i contratti e le liste. Chi riceve cosa:',
		summary: (data: string) => [
			'Prima di Analizza, le statistiche delle pagine di Elume (tj.appsdata.org): una visualizzazione per ogni pagina che apri (indirizzo senza la parte dopo #, titolo, referrer, lingua, dimensioni dello schermo), mai ciò che incolli. L’interruttore è qui sotto.',
			'Con Analizza, il relay di Elume (questo sito, che inoltra ad Alchemy): le letture della blockchain per gli indirizzi coinvolti e l’intera transazione (from, to, value, dati della chiamata) per la simulazione; per un hash di transazione, l’hash.',
			'Con Analizza, Sourcify e Blockscout: gli indirizzi coinvolti (sorgenti dei contratti, nomi, profili degli indirizzi); GoPlus: al massimo quattro indirizzi nominati nel report, finché il suo interruttore è attivo.',
			`Con Analizza, ${data}: il chain ID e gli indirizzi dei token (nomi, loghi); le liste che tieni attive (GitHub, Uniswap) vengono scaricate per intero, al massimo una volta al giorno, senza nulla della richiesta.`,
			'Solo quando lo chiedi tu: la spiegazione con l’IA (openrouter.ai, tramite il server di Elume) e l’accesso (sub3.dev). L’elenco completo degli host è in fondo a questa pagina.'
		],
		analytics:
			"Le statistiche (Rybbit, su `tj.appsdata.org`) si caricano solo su elume.dev, mai in `/embed`, e sono impostate per contare soltanto le visualizzazioni di pagina: Elume controlla questa impostazione prima di caricarle e, se non è così, non le carica. La registrazione delle sessioni è disattivata nel tag dello script e bloccata dalla Content Security Policy della pagina. Lo script conserva in questo browser un identificativo casuale del visitatore (localStorage `rybbit-visitor-id`). Non si carica nulla quando il tuo browser invia Global Privacy Control o Do Not Track; negli altri casi, per disattivarle in questo browser, disattiva l’interruttore qui sotto.",
		countViews: 'Conta le mie visualizzazioni di pagina nelle statistiche di Elume (questo browser)',
		countViewsOff: 'Disattivato: da ora questo browser non invia più visualizzazioni di pagina.',
		staysTitle: 'Cosa resta nella pagina',
		stays: [
			'Il report si elabora in questo browser. Ciò che incolli resta solo in questa scheda (resta se ricarichi la pagina, sparisce quando chiudi la scheda).',
			'Un link a un report (`/inspect#r=…`) porta la richiesta dopo il `#`: i browser non inviano mai quella parte a un server.',
			'Elume non ha mai bisogno della tua chiave privata o della frase di recupero, e l’analisi non chiede nulla al tuo wallet. L’accesso (facoltativo) richiede la firma di un messaggio.',
			'Questo browser conserva il tuo fuso orario in un cookie (`elume.tz`, solo il nome, come `Europe/Rome`), inviato con ogni richiesta di pagina perché gli orari scritti dal server siano nel tuo fuso. La lingua che scegli resta salvata in localStorage (`elume.lang`), solo perché il sito non te ne proponga un’altra.'
		],
		rpcTitle: 'Lettura della blockchain',
		rpc: 'Per leggere la blockchain, la pagina invia la chiamata (mittente, destinatario, valore, dati della chiamata) a un nodo RPC: per impostazione predefinita il relay di Elume; se ne imposti uno tuo nelle Impostazioni avanzate viene interpellato per primo e, se non risponde, si passa al relay di Elume e poi ai nodi pubblici.',
		ownRpc: 'Interpella prima il tuo nodo RPC',
		listsTitle: 'Liste di indirizzi e GoPlus',
		listsLede:
			'Questi interruttori valgono per ogni analisi in questo browser e restano salvati qui (localStorage). Una lista si scarica per intero, al massimo una volta al giorno: il suo host vede il tuo indirizzo IP, e nulla della richiesta; una lista disattivata non si scarica, e il report non la usa per confrontare gli indirizzi.',
		list: {
			'uniswap-default': {
				name: 'Uniswap Labs Default',
				what: 'Lista di token, di Uniswap Labs: dà un nome ai token (simbolo, decimali). Da tokens.uniswap.org.'
			},
			'safe-deployments': {
				name: 'Safe deployments',
				what: 'Elenco di indirizzi consentiti, di Safe: gli indirizzi dei contratti di Safe stessi. Da GitHub.'
			},
			'uniswap-deployments': {
				name: 'Uniswap deployments',
				what: 'Elenco di indirizzi consentiti, di Uniswap Labs: i contratti di Uniswap su ogni rete. Da GitHub, con il chain ID nel nome del file.'
			},
			ofac: {
				name: 'Sanzioni OFAC',
				what: 'Elenco di indirizzi bloccati, di 0xB10C: indirizzi sanzionati, generati ogni notte dalla lista del Tesoro degli Stati Uniti. Da GitHub.'
			},
			scamsniffer: {
				name: 'ScamSniffer',
				what: 'Elenco di indirizzi bloccati, di ScamSniffer: indirizzi segnalati come scam; il file non cambia da febbraio 2024. Da GitHub.'
			}
		} as Record<string, { name: string; what: string }>,
		goplus: {
			name: 'GoPlus, profilo degli indirizzi',
			what: 'Un servizio a codice chiuso, consultabile senza chiave API; la sua risposta viene mostrata come dichiarazione di GoPlus. Attivo per impostazione predefinita.',
			sent: 'Quando è attivo, ogni indirizzo profilato viene inviato a GoPlus su api.gopluslabs.io, con il chain ID: gli indirizzi nominati nel riepilogo del report e la zona di un ordine Seaport con restrizioni, al massimo quattro per analisi; mai l’account del firmatario, e mai il creatore di un contratto.'
		},
		tokenList: {
			label: 'La tua lista di token',
			hint: 'Un URL https verso una lista nel formato Uniswap Token Lists. Il tuo browser la scarica al massimo una volta al giorno; il suo host vede il tuo indirizzo IP, nulla della richiesta.',
			invalid: 'Non salvato: l’URL deve iniziare con https:// e indicare un host.',
			save: 'Salva',
			remove: 'Rimuovi'
		},
		profiles:
			'I profili degli indirizzi non hanno un interruttore: ogni indirizzo profilato va all’istanza Blockscout della rete, e ogni contratto profilato a Sourcify (vedi la tabella sotto).',
		saved: 'Salvato. Vale dalla prossima analisi.',
		hostsTitle: 'Ogni servizio che il sito o un’analisi può contattare',
		hosts:
			'La stessa lista che il server pubblica su `/api/v1/config`: scritta una sola volta nel codice e messa alla prova con test sugli host che il motore contatta davvero.',
		cols: {
			host: 'Host',
			use: 'A cosa serve',
			sends: 'Cosa viene inviato',
			when: 'Quando, e da dove'
		},
		side: {
			browser: 'il tuo browser',
			server: 'il server di Elume',
			both: 'il tuo browser o il server di Elume'
		} as Record<string, string>,
		aiTitle: '“Spiega in parole semplici”',
		ai: (provider: string, writer: string, verifier: string) =>
			`“Spiega in parole semplici” invia il report, che contiene il tuo indirizzo e i dati della chiamata, al server di Elume, che lo passa tramite ${provider} al modello che scrive la spiegazione (${writer}) e al modello che la controlla (${verifier}).`,
		aiOff: 'Questo server non offre spiegazioni in parole semplici.',
		aiUnknown:
			'Non è stato possibile leggere le impostazioni del server, quindi questa pagina non può dire quali modelli usa “Spiega in parole semplici”.',
		aiCache:
			'Le righe di spiegazione controllate restano in cache sul server fino a 7 giorni, indicizzate da un hash delle prove, senza nulla che identifichi l’account.',
		csp: 'La Content Security Policy della pagina non limita le connessioni verso questi host: qui si dice ciò che la pagina fa, non ciò che le è impedito di fare.'
	},
	examples: {
		items: {
			'unlimited-approve': {
				title: 'Autorizzazione di spesa senza limite',
				blurb:
					'L’approve di USDC firmato durante il dirottamento del front-end di Curve (agosto 2022), simulato sullo stato attuale della blockchain.'
			},
			'permit2-approve': {
				title: 'Autorizzazione Permit2 a un indirizzo sconosciuto',
				blurb: 'Permit2.approve per USDC: importo massimo, senza scadenza, a un indirizzo di test.'
			},
			'uniswapx-order': {
				title: 'Ordine UniswapX',
				blurb: 'Un vero ordine Dutch V2, firmato tramite Permit2 ed eseguito su mainnet.'
			},
			'cow-hooks': {
				title: 'Ordine CoW con hook',
				blurb:
					'Un vero ordine di CoW Protocol il cui app data indica degli hook; il documento si recupera tramite il suo hash.'
			},
			eip7702: {
				title: 'Delega EIP-7702',
				blurb:
					'Un account che delega il proprio codice a un contratto di 29 byte, simulato subito prima della transazione, nel suo stesso blocco.'
			},
			userop: {
				title: 'Operazione utente ERC-4337',
				blurb: 'Uno smart account che invia USDC, con una firma che l’account non accetta.'
			},
			'safe-multisend': {
				title: 'Transazione Safe',
				blurb:
					'Un vero gruppo di chiamate Safe{Wallet} (MultiSend) così come lo firma un proprietario, ricostruito dalla sua esecuzione su mainnet.'
			},
			'personal-sign': {
				title: 'Accesso con Ethereum',
				blurb: 'Un messaggio di accesso personal_sign (formato EIP-4361).'
			}
		}
	},
	landing: {
		metaTitle: 'Elume · Capisci cosa stai firmando',
		description:
			'Elume spiega le richieste di firma su Ethereum con affermazioni etichettate secondo le prove: cosa firmi, cosa permette ad altri di fare e cosa resta non noto. Elume non ti dice se firmare o no.',
		title: 'Capisci cosa stai firmando.'
	},
	ai: {
		auto: 'Spiega automaticamente',
		firstAuto: (n: number | null, billed: boolean, explained: boolean) =>
			`${explained ? 'Spiegato automaticamente' : 'La spiegazione dell’AI è partita automaticamente'}${billed && n ? `; usa ${pts(n)} solo quando viene prodotta una spiegazione` : ''}`,
		askEachTime: 'Chiedimelo ogni volta',
		dismiss: 'Continua a spiegare in automatico',
		no: 'No',
		gate: {
			line: (n: number | null) =>
				n
					? `La spiegazione dell’AI richiede l’accesso · ${pts(n)} per richiesta`
					: 'La spiegazione dell’AI richiede l’accesso',
			go: 'Accedi e spiega',
			details: 'Dettagli',
			points: [
				'Firmi con il tuo wallet un messaggio di accesso su sub3.dev; non costa nulla',
				'Questo report (con il tuo indirizzo) viene inviato a Elume e ai modelli di AI',
				'Tutto il resto nel browser è gratuito, senza accesso'
			],
			privacy: 'Dove vanno i tuoi dati'
		},
		costTag: (n: number) => pts(n),
		sent: (ai: { provider?: string; writer?: string; verifier?: string } | null) =>
			`Cosa viene inviato: questo report, che contiene il tuo indirizzo e i dati della chiamata (mai le tue chiavi). Va al server di Elume, che lo passa ${ai?.provider ? `tramite ${ai.provider} ` : ''}${ai?.writer ? `al modello che scrive la spiegazione (${ai.writer})` : 'al modello che scrive la spiegazione'} e ${ai?.verifier ? `al modello che la controlla (${ai.verifier})` : 'al modello che la controlla'}.`,
		sendGo: 'Invia e spiega',
		signin: {
			what: 'L’accesso avviene tramite sub3.dev, il servizio di accesso e pagamento che Elume usa: il tuo wallet mostra un solo messaggio di accesso da firmare (una firma che puoi prima incollare qui e analizzare). Accedere non costa nulla.',
			window:
				'Il pulsante apre una nuova finestra su sub3.dev. Dopo l’accesso torni qui e la spiegazione comincia.',
			cost: (n: number) =>
				`Una spiegazione in parole semplici di una richiesta usa ${pts(n)} (i punti sono inclusi nel piano); se non viene prodotta, non si usa nulla.`,
			free: 'Analizzare nel browser è gratuito e non richiede l’accesso.',
			go: 'Accedi con sub3 e spiega',
			back: 'Accesso con sub3 eseguito: spiegazione in corso.'
		},
		cancel: 'Annulla',
		waiting: 'In attesa che il report sia completo…',
		noPoints:
			'Punti esauriti. Acquista un pacchetto di punti o attendi il prossimo ciclo del tuo piano.',
		noPlan: (frozen: number) =>
			`Nessun piano attivo: i punti si possono usare solo con un piano attivo.${frozen > 0 ? ` ${form(frozen, { one: 'Con un abbonamento, il tuo punto torna utilizzabile', other: `Con un abbonamento, i tuoi ${num(frozen)} punti tornano utilizzabili` })}.` : ''}`,
		subscribe: (price: string) => `Abbonati · ${price} al mese`,
		buy: (price: string) => `Acquista un pacchetto di punti · ${price}`,
		yourAccount: 'Il tuo account',
		tooMany: (seconds?: number) =>
			seconds
				? `Troppe richieste. Riprova tra ${num(seconds)} s.`
				: 'Troppe richieste. Riprova tra poco.',
		notConfigured:
			'Le spiegazioni in parole semplici non sono disponibili su questo server al momento.',
		noAnswer: 'Nessuna risposta dal server di Elume. Controlla la connessione.',
		retry: 'Riprova',
		ownWording: 'il testo del report stesso',
		recorded: 'Questa spiegazione dell’AI è stata registrata insieme al caso',
		cost: (n: number) =>
			`La spiegazione di una richiesta usa ${pts(n)}; nessuno se la spiegazione non viene prodotta. Se riapri la stessa richiesta entro un giorno vedi l’ultimo risultato e non usi punti.`,
		charged: (c: { kind: string; points: number; left?: number | null; reason?: string }) =>
			c.reason === 'already_counted'
				? 'Questa richiesta è già stata conteggiata nelle ultime 24 ore: nessun punto usato.'
				: c.kind === 'plan' || c.kind === 'pack'
					? `${form(c.points, { one: 'Usato', other: 'Usati' })} ${pts(c.points)}${c.kind === 'plan' ? ' del tuo piano' : ' da un pacchetto di punti'}${typeof c.left === 'number' ? `; ${form(c.left, { one: 'resta', other: 'restano' })} ${pts(c.left)}` : ''}.`
					: ''
	},
	sandbox: {
		badge: 'Sandbox — denaro di prova',
		hint: 'I pagamenti passano dalla sandbox di sub3: USDC di prova su Arc Testnet'
	},
	account: {
		metaTitle: 'Account · Elume',
		title: 'Account',
		lede: 'Analizzare nel browser è gratuito e non richiede un account: incollare una richiesta, il report completo, la simulazione, le prove, i link diretti e l’embed. Un account serve solo per la spiegazione in parole semplici e per l’API HTTP.',
		yours: 'Il tuo account',
		unavailableTitle: 'Non disponibile qui',
		unavailable:
			'Gli account non sono configurati su questo server. Per analizzare non ne serve uno:',
		inspectLink: 'analizza una richiesta',
		offTitle: 'Pagamenti disattivati su questo server',
		off: 'Una configurazione di sviluppo locale: l’API e le spiegazioni sono aperte, con un’identità di sviluppo fissa.',
		signInTitle: 'Accedi',
		signInText:
			'sub3 è il servizio di accesso e pagamento che Elume usa. Accedere lì è già una firma: il tuo wallet mostra un messaggio di accesso, che puoi prima incollare qui e analizzare. Nessuna transazione, nessun costo, ed Elume non vede mai una chiave. La sessione resta in questo browser per un massimo di sette giorni.',
		signIn: 'Accedi con sub3',
		freeNote:
			'Analizzare nel browser è gratuito, senza accesso; una spiegazione dell’AI e l’analisi tramite l’API usano punti.',
		signedIn: 'Accesso eseguito',
		confirming: 'Conferma dell’indirizzo con il server in corso…',
		validUntil: (when: number) => `Sessione valida fino al giorno ${d.time(when)}.`,
		refresh: 'Aggiorna',
		signOut: 'Esci',
		plan: 'Piano e punti',
		activeUntil: (end: number) => `attivo fino al giorno ${d.day(end)}`,
		ended: (end: number) => `terminato il giorno ${d.day(end)}`,
		noPlan: 'Nessun piano.',
		balance: (n: number) =>
			count(n, { one: 'punto disponibile', many: 'punti disponibili', other: 'punti disponibili' }),
		planPart: (n: number, end: number | null) =>
			`Di questi, ${count(n, { one: 'punto viene', many: 'punti vengono', other: 'punti vengono' })} dal piano di questo ciclo e ${form(n, { one: 'scade', other: 'scadono' })} ${end ? `il giorno ${d.day(end)}` : 'con il ciclo'}.`,
		frozen: (n: number) =>
			`${form(n, { one: 'Un altro punto diventa utilizzabile', other: `Altri ${num(n)} punti diventano utilizzabili` })} con un piano.`,
		rule: (n: number) =>
			`Analizzare nel browser non usa punti. Una spiegazione dell’AI di una richiesta usa ${pts(n)}, e lo stesso vale per l’analisi di una richiesta tramite l’API. Se riapri la stessa richiesta entro un giorno ottieni l’ultimo risultato senza usare punti; elaborarla di nuovo usa ${more(n)}. Se qualcosa non va a buon fine, non si usa nulla.`,
		autoExplain: (n: number) =>
			`Spiega automaticamente con l’AI quando si apre un report (${pts(n)} per richiesta)`,
		pending: 'Un pagamento è ancora in attesa di conferma.',
		buyTitle: 'Piano e pacchetti di punti',
		buyText: (sandbox: boolean) =>
			`Pagamento in USDC tramite il checkout di sub3${sandbox ? ', su una rete di test con USDC di prova' : ''}. Elume aggiunge i punti quando il pagamento è confermato sulla blockchain.`,
		planEyebrow: 'Piano',
		planPoints: (n: number) => `${pts(n)} per ciclo`,
		packEyebrow: 'Pacchetto di punti',
		perMonth: 'al mese',
		packTitle: (n: string) => `${n} ${form(Number(n), { one: 'punto', other: 'punti' })}`,
		packNeedsPlan:
			'I pacchetti di punti si aggiungono a un piano attivo: serve prima un abbonamento.',
		renew: 'Rinnova',
		subscribe: 'Abbonati',
		buy: 'Acquista',
		freeTitle: 'Gratis, senza account',
		free: [
			'Il report completo per qualsiasi richiesta: classificazione, contratti e codice sorgente, argomenti, descrittori ERC-7730, letture dalla blockchain, la simulazione, tutto ciò che non è noto.',
			'Link diretti a un report (`/inspect#r=…`) e il report incorporabile (`/embed`) per wallet e dapp.',
			'Il report si elabora nel tuo browser, che legge la blockchain tramite un nodo RPC. Per l’API, vedi la documentazione.'
		],
		docsLink: 'la documentazione per sviluppatori',
		apiError: {
			invalid_request: 'Il server non ha accettato la richiesta.',
			sign_in: 'Accedi di nuovo.',
			payment_required: 'Servono punti.',
			not_found: 'Non disponibile su questo server.',
			too_large: 'Il report è troppo grande per essere inviato.',
			rate_limited: 'Troppe richieste. Riprova tra poco.',
			not_configured: 'Non disponibile su questo server.',
			upstream: 'Un servizio da cui dipende il server non ha risposto. Riprova tra poco.',
			network: 'Nessuna risposta dal server.',
			other: (status: number) => `Il server ha risposto con un errore (HTTP ${status}).`,
			saidBy: { server: 'testo originale del server', browser: 'testo originale del browser' }
		},
		notice: {
			expired: 'La sessione è scaduta o non è più valida. Accedi di nuovo.',
			explainExpired: 'La sessione è scaduta. Accedi di nuovo per avere la spiegazione.',
			invalid: 'Sessione non valida: accedi di nuovo.',
			mismatch: 'Non è stato possibile confermare l’accesso per questo indirizzo. Accedi di nuovo.',
			notConfigured: 'L’accesso non è configurato su questo server.',
			wrongSite: 'Quel link non porta al sito sub3 di questo server.',
			confirmed: 'Pagamento confermato.',
			confirming: 'Pagamento ricevuto, in attesa di conferma…',
			stillConfirming:
				'Conferma ancora in corso. Aggiorna tra un minuto: il pagamento compare qui appena viene confermato.',
			closed: 'La finestra di sub3 è stata chiusa prima del termine.',
			cancelled: 'Annullato.',
			ignored:
				'Questa pagina ha ignorato un risultato di accesso o di pagamento che non aveva richiesto.',
			sub3: 'sub3 si è interrotto prima del termine.',
			sub3By: 'testo originale di sub3',
			audience: (origin: string, audience: string) =>
				`Questa pagina è aperta da ${origin}, ma questo sito gestisce l’accesso da ${audience}: apri il sito da lì per accedere`
		}
	},
	embed: {
		metaTitle: 'Report di Elume',
		open: 'Apri in Elume',
		waiting: 'In attesa di una richiesta.',
		waitingHint:
			"Passane una nel frammento dell’URL (`#r=…`) o con `postMessage({ type: 'elume:inspect', request })`.",
		foot: 'Ti spieghiamo cosa firmi e ti mostriamo cosa fa.'
	},
	docs: {
		metaTitle: 'Sviluppatori · Elume',
		description:
			'Elume per agenti e sviluppatori di app: l’API HTTP, i pacchetti di punti x402, il report incorporabile, i link diretti e il modello delle prove.',
		eyebrow: 'Per agenti e sviluppatori di app',
		title: 'Sviluppatori',
		lede: 'Un solo motore, due modi di usarlo: il report gratuito nel browser (anche come embed e tramite link diretto) e un’API HTTP per agenti e backend. Gli agenti possono leggere tutto ciò che segue con una sola richiesta a `/llms.txt`, e lo schema leggibile dalle macchine a `/api/v1/openapi.json`.',
		shortcut: 'Nella pagina Analizza, premi ⌘/Ctrl + Invio per analizzare.',
		server: 'Questo server',
		billing: 'pagamenti',
		billingMode: {
			live: 'attivi',
			sandbox: 'sandbox',
			off: 'disattivati',
			unconfigured: 'non configurati'
		},
		colon: ': ',
		sentenceGap: ' ',
		aiAvailable: 'Spiegazione dell’AI',
		available: 'disponibile',
		notConfigured: 'non configurata',
		prices: (n: number) => `prezzo: ${pts(n)} per richiesta`,
		notAvailable: 'API a pagamento non disponibile qui: ',
		onPage: 'In questa pagina',
		toc: {
			evidence: 'Il modello delle prove',
			deepLink: 'Link diretti',
			capture: 'Catturare una richiesta (sviluppatori)',
			embed: 'Report incorporabile',
			api: 'API HTTP',
			x402: 'Pagamenti degli agenti (x402)',
			errors: 'Errori'
		},
		evidenceText:
			'Un report è un insieme di affermazioni: fatti (un’etichetta e un valore) e rilievi (un titolo e un dettaglio), classificati come fatti, effetti, rischi potenziali, inferenze, elementi non noti. Ognuno porta un `basis`: il modo in cui è noto. Nessun campo contiene un verdetto; non ricavarne uno.',
		evidencePoints: [
			'Dal più forte al più debole: Verified, Rpc, Claim, Simulated, Inference, Inconclusive. Un’affermazione costruita su più basi vale quanto la più debole.',
			'Una sezione ancora in corso è pending; le parti pending, saltate o non controllate sono non determinate, mai “nessuno”.',
			'Ogni report porta anche un `gist`: il breve elenco, scritto dal motore stesso, di ciò che la richiesta fa e permette; ogni voce riformula un’affermazione del report, con la base di quell’affermazione.',
			'E un `brief`: la lettura in parole semplici come dati, ogni riga un id con slot etichettati per ruolo e condizioni. Mostra tutte le condizioni di una riga, oppure non mostrare la riga. Slot e condizioni di ogni id: `/api/v1/brief-table.json`.',
			'La spiegazione dell’AI è una riformulazione: ogni frase cita id di prove (`E1`, `E2`, …, da `evidence`), porta la base più debole tra queste e viene scartata se non cita nulla o se esprime un verdetto.'
		],
		deepLinkText:
			'Puoi collegarti direttamente a un report: `/inspect#r=<base64url JSON>`, con `{ request, chain?, at?, appData? }`. Il frammento non viene mai inviato a un server; il browser del visitatore elabora il report e, per leggere la blockchain, invia la chiamata e gli indirizzi a un nodo RPC (per impostazione predefinita il relay di Elume) e a registri pubblici. Per scegliere una lingua, inizia il percorso con il suo prefisso (`/it/inspect#r=…` per l’italiano). “Copia il link” su un report ne crea uno.',
		deepLinkCode: 'Crea un link diretto',
		captureText:
			'Per gli sviluppatori che provano il proprio sito sul proprio computer, con un wallet che non sa copiare una richiesta: nella console per sviluppatori di quella pagina, prima di cliccare il pulsante del sito, esegui la riga qui sotto. Ogni richiesta che il sito fa al wallet viene allora registrata nel log come JSON; incolla in Elume la riga con eth_sendTransaction, wallet_sendCalls, eth_signTypedData_v4 o personal_sign. Fallo solo su un sito che controlli tu, e non eseguire mai codice che ti manda qualcun altro.',
		captureCode: 'Registrare ciò che una pagina chiede al wallet',
		captureCaveats: [
			'Mostra ciò che il sito ha inviato, non ciò che il wallet firmerà: il wallet può cambiare il nonce e il gas.',
			'Se nel log non compare nulla, il sito usa un altro oggetto provider (EIP-6963).',
			'La scheda Network (Rete) non mostra le richieste al wallet (passano per messaggi interni alla pagina): un eth_estimateGas o un eth_call lì è solo la stima del sito stesso.'
		],
		embedText:
			'`/embed` è il report senza il resto del sito, per un iframe in un wallet o in una dapp. Elabora il report nel browser dell’utente finale (che legge la blockchain tramite un nodo RPC, per impostazione predefinita il relay di Elume) ed è gratuito. Passa la richiesta tramite frammento (come sopra, `/embed#r=…`) o tramite messaggio:',
		embedCode: 'Incorporarlo e comunicare con il frame',
		embedTable: {
			message: 'Messaggio',
			direction: 'Direzione',
			body: 'Contenuto',
			toFrame: 'verso il frame',
			fromFrame: 'dal frame',
			inspect: '`request` (oggetto o testo esatto), `chain?`, `at?`, `appData?`, `lang?`',
			ready: 'è in ascolto',
			report:
				'`report`: il risultato del motore come JSON semplice, quando tutte le sezioni sono terminate',
			resize: '`height` in pixel CSS'
		},
		embedNote:
			'Si leggono solo i messaggi della finestra che incorpora il frame; il primo ne fissa l’origine, e `elume:report` ed `elume:resize` vanno solo a quell’origine. Una richiesta passata solo nel frammento viene mostrata, ma non viene inviato alcun report. Aggiungi `?theme=light` o `?theme=dark` per fissare il tema, `?lang=it` per la lingua.',
		apiText:
			'JSON in entrata e in uscita, CORS aperto, interi grandi come stringhe decimali. Il server esegue lo stesso motore del browser, con due differenze che dichiara in `meta`: gira sul server (`ranOn`) e non compila mai il codice sorgente dei contratti, quindi la verifica è quella del canale del codice sorgente (`sources: "trusted-channel"`).',
		configNoteStrong: 'Dipende dalla configurazione del server.',
		configNote:
			'Gli endpoint a pagamento richiedono che i pagamenti sub3 siano configurati (live o sandbox); altrimenti rispondono `503 not_configured`. Con i pagamenti disattivati (solo sviluppo locale) sono aperti. La spiegazione richiede anche un modello linguistico configurato (`ai` in `/api/v1/config`).',
		endpoints: {
			endpoint: 'Endpoint',
			auth: 'Autenticazione',
			what: 'Cosa fa',
			public: 'pubblico',
			bearerOrX402: 'Bearer (pacchetti di punti x402)',
			bearer: 'Bearer',
			config: 'Modalità di pagamento, sito e prodotto sub3, disponibilità dell’AI, prezzi.',
			inspect:
				'Un report per una richiesta; con `explain: true`, anche una spiegazione, allo stesso prezzo.',
			explain:
				'Una spiegazione di un report (dal browser o da inspect). Le prove si ricalcolano sul server.',
			account: 'Piano, punti e link di acquisto.',
			openapi: 'Lo schema.'
		},
		inspectTitle: 'Analisi (inspect)',
		inspectText:
			'Campi facoltativi: `chain` (se la richiesta non ne indica una), `at` (`"latest"`, un numero di blocco o un hash di transazione: lo stato subito prima di essa), `rpc` (solo https), `appData` (il documento di un ordine CoW, byte esatti), `auditors` (indirizzi di auditor ERC-8176), `explain`, `locale`.',
		request: 'Richiesta',
		deadline:
			'Se una scadenza interrompe l’esecuzione, la risposta è comunque 200, con `meta.complete: false` e le sezioni non terminate in `meta.pending`: quelle sono non determinate, non assenti.',
		explainTitle: 'Spiegazione (explain)',
		signInTitle: 'Accesso',
		signInText:
			'L’identità è un token di sessione sub3 (un JWT EdDSA la cui audience è questa origine), inviato come `Authorization: Bearer`. Le persone lo ottengono accedendo con sub3 (lo fa la pagina dell’account); gli agenti che hanno solo la chiave di un wallet seguono l’accesso headless descritto in `/llms.txt`.',
		x402Cost: (n: number) =>
			`Costo: ${pts(n)} per richiesta (inspect, con o senza \`explain\`; oppure explain). Si usano prima i punti del piano, poi i pacchetti di punti, che ricaricano un piano e sono utilizzabili solo mentre ce n’è uno attivo. Non si usa nulla per un’esecuzione che fallisce o non produce nulla. La stessa richiesta inviata di nuovo entro un giorno restituisce il risultato salvato l’ultima volta (\`meta.stored\`) e non usa punti; per elaborarla di nuovo, invia \`fresh: true\`, per ${more(n)}.`,
		x402Steps: [
			'Chiama l’API. Se i punti sono esauriti, risponde `402 payment_required`: con `reason: "no_points"`, i link `purchase` (le risorse x402 di sub3 per i pacchetti di punti) e un `checkout` ospitato; oppure, senza un piano attivo, con `reason: "no_plan"` e la pagina `subscribe` del piano, per una persona.',
			'Se `pending` > 0, un pagamento è ancora in attesa di conferma: attendi e riprova; non pagare di nuovo.',
			'Altrimenti fai GET su un `purchase[].url` con un client x402 (schema `exact`). sub3 lo salda e risponde con l’ordine.',
			'Ripeti la stessa richiesta (una `Idempotency-Key` la limita a un solo addebito). Elume legge l’ordine da sub3 e ne aggiunge i punti una sola volta.'
		],
		x402More:
			'I passaggi esatti, gli header e le regole per i nuovi tentativi sono in `/llms.txt`.',
		errorsShape: '`{ "error": "<per le persone>", "code": "<per i programmi>" }`',
		errorCols: { status: 'Stato', code: 'Codice', meaning: 'Significato' },
		errors: {
			invalid_request: 'Il corpo non è una richiesta che questa API sa leggere.',
			sign_in: 'Il token manca, è scaduto o è per un’altra origine.',
			payment_required:
				'Nessun punto da usare: punti esauriti (`no_points`) o nessun piano attivo (`no_plan`); la risposta indica cosa acquistare.',
			too_large: 'Il corpo è troppo grande.',
			conflict:
				'La stessa richiesta è già in esecuzione per questo account; riprova quando è terminata.',
			rate_limited:
				'Troppe richieste da questo account o indirizzo in poco tempo (inspect ed explain allo stesso modo); attendi i secondi indicati da `Retry-After`.',
			unfaithful: 'Nessuna spiegazione ha superato il controllo sulle prove. Nessun punto usato.',
			not_configured:
				'Non configurato qui, oppure sub3 o il modello non hanno risposto: stato non noto, mai “non pagato”.'
		}
	},
	error: {
		notFoundTitle: 'Pagina non trovata',
		notFound: 'A questo indirizzo non c’è nessuna pagina.',
		noCase: 'A questo indirizzo non c’è nessun caso.',
		failedTitle: 'Impossibile mostrare questa pagina',
		failed: 'Qualcosa è andato storto durante la visualizzazione. Prova a ricaricare la pagina.',
		status: (code: number) => `Errore ${code}`,
		metaTitle: (title: string) => `${title} · Elume`,
		inspect: 'Analizza una richiesta',
		cases: 'Sfoglia i casi'
	}
} satisfies Messages;

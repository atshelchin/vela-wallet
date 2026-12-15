/**
 * La vista semplice in italiano: ogni frase, didascalia e condizione è un modello
 * (src/lib/locale/text/template.ts) che `variants.ts` sceglie e riempie. Il selettore di
 * prospettiva (`{@who|signer:…|observer:…}`) parla a chi sta per firmare, oppure descrive una
 * transazione già inviata (al presente, come l’inglese: dice che cosa fa la transazione, non che
 * cosa è successo, che resta la ricevuta a dirlo).
 *
 * Come si incastrano le frasi. `variants.ts` inserisce alcune frasi di questa tabella in altre
 * (asset, account, controparte) e nessun valore riceve dal modello un articolo, un’elisione o una
 * preposizione articolata:
 * - una controparte (nome, indirizzo, «te» / «il mittente», «un indirizzo che la richiesta non
 *   indica») sta dopo un verbo, «per», «tramite», «secondo», come soggetto, oppure dopo un nome
 *   italiano scelto per tipo (`address`: «all’indirizzo {x}», `account`: «dell’account {x}»);
 * - un account («il tuo account», «Safe 0x…», «questo Safe», «quell’account», un indirizzo) è
 *   detto per tipo con la sua preposizione: «dal tuo account», «dall’account Safe 0x…»,
 *   «dall’indirizzo 0x…», «da quell’account»;
 * - un asset con proprietario comincia con il suo articolo («i tuoi USDT», «i token USDT del
 *   mittente»): sta dopo un verbo, «tutti», «tra cui», «con», mai dopo «di», «a», «da»;
 * - una data ha sempre «il giorno» davanti («fino al giorno {date}», «prima del giorno {date}»):
 *   «l’8», «dell’11» dipendono dal valore.
 * «Senza limite» riguarda sempre l’importo, mai la durata; «fino a {importo}» è un tetto,
 * «prima del giorno {data}» una scadenza.
 */
import type { BriefTemplates } from './templates.ts';

/** A party after "a": its own noun by kind ("all’indirizzo 0x…", "a te", "a Permit2"). */
const A = (x: string) =>
	`{${x}|address:all’indirizzo {${x}}|account:all’account {${x}}|you:{@who|signer:a te|observer:al mittente}|other:a {${x}}}`;
/** A party after "da" (from). */
const DA = (x: string) =>
	`{${x}|address:dall’indirizzo {${x}}|account:dall’account {${x}}|you:{@who|signer:dal tuo account|observer:dall’account del mittente}|other:da {${x}}}`;
/** A party after "di" (of, whose). */
const DI = (x: string) =>
	`{${x}|address:dell’indirizzo {${x}}|account:dell’account {${x}}|you:{@who|signer:del tuo account|observer:dell’account del mittente}|other:di {${x}}}`;
/** A party as an object or inside a sentence ("l’indirizzo 0x…", "Permit2", "il tuo account"). */
const OBJ = (x: string) =>
	`{${x}|address:l’indirizzo {${x}}|account:l’account {${x}}|other:{${x}}}`;
/** A party opening a sentence. */
const SUBJ = (x: string) =>
	`{${x}|address:L’indirizzo {${x}}|account:L’account {${x}}|other:{${x}^}}`;
/** A contract-like scope ("nel contratto 0x…", "su Aave"). */
const SU = (x: string) =>
	`{${x}|address:nel contratto {${x}}|account:nell’account {${x}}|other:su {${x}}}`;
/** Whose asset: an owner named ("i token USDT dell’indirizzo 0x…"), else the signer's. */
const OWNED_SYMBOL = (sym: string) =>
	`{owned|true:i token {${sym}} ${DI('owner')}|false:{@who|signer:i tuoi {${sym}}|observer:i token {${sym}} del mittente}}`;
const UNTIL_REVOKED = 'finché l’autorizzazione non viene revocata';

export const BRIEF_IT = {
	w: {
		noone: 'un indirizzo che questa riga non indica (vedi il passaggio ①)',
		tokens: 'token',
		you: '{@who|signer:te|observer:il mittente}',
		yourAccount: '{@who|signer:il tuo account|observer:l’account del mittente}',
		balanceAt:
			'{@who|signer:{all|true:tutti |false:}{owned|true:i token del contratto {at} che {owner} possiede|false:i tuoi token del contratto {at}}|observer:{all|true:tutti |false:}{owned|true:i token del contratto {at} che {owner} possiede|false:i token del contratto {at} che possiede il mittente}}',
		assets: 'asset',
		thisAccount: '{safe|true:questo Safe|false:quell’account}',
		nativeNote: 'moneta nativa: quella propria della rete (nessuna rete impostata)',
		prose: '{text}',
		sep: ' · ',
		contains: 'Che cosa contiene (niente di tutto questo avviene):',
		notHappening: 'ciò che la richiesta tenta di fare; in questa simulazione non avviene',
		customError: 'errore personalizzato {name}',
		near: '{hasDiff|true:{near} ({diff})|false:{near}}',
		nearDiff: '{units} {wei|true:wei|false:unità di base} {less|true:in meno|false:in più}',
		callIndex: 'chiamata {n}',
		verbatim: '{text} (formulazione di Elume)',
		owned: `{owner|you:{@who|signer:i tuoi {asset}|observer:i token {asset} del mittente}|other:i token {asset} ${DI('owner')}}`,
		yours: '{@who|signer:i tuoi {asset}|observer:i token {asset} del mittente}',
		leg: '{amount}{hasAsset|true: {asset}|false:}',
		raw: '{digits} unità grezze{hasAsset|true: di {asset}|false:}',
		unlimited: 'illimitato',
		safe: 'Safe {address}',
		tokenPending: 'un token (lettura del nome in corso)',
		tokenAt: 'token del contratto {address}',
		tokensAt: 'token del contratto {address}',
		describedBy:
			'secondo il descrittore ERC-7730 pubblicato da {hasOwner|true:{owner}|false:un autore che il descrittore non indica}{via|true: per l’implementazione eseguita da questo proxy|false:} · {attested|true:attestato|false:non attestato}',
		field: '{label}: {value}',
		unresolved: 'unità non determinate (valore grezzo {raw})',
		undisplayed: 'argomenti che il descrittore non mostra: {names}',
		notEffective: 'ora non ha effetto',
		controlAny: 'impostazioni di controllo',
		safeVersion: '{hasVersion|true:Safe {version}|false:Safe}',
		innerCall:
			'{how|delegate:DELEGATECALL verso {target}{named|true:, {name}|false:}|named:chiamata alla funzione {name} del contratto {target}|selector:chiamata all’indirizzo {target}, identificata dal selettore come {name}|other:chiamata all’indirizzo {target}}',
		payment: '{amount} per {to}',
		payments:
			'{list}{hasMore|true:; {more|one:e {more} altro|many:e altri {more}|other:e altri {more}}|false:}',
		giveMany: '{asset} ×{n}',
		gives:
			'{list}{more|=0:|one:, +{more} altro gruppo|many:, +{more} altri gruppi|other:, +{more} altri gruppi}',
		proceed: '{amount} per {to}{hasShare|true: ({share})|false:}',
		itemsAbove: 'gli elementi qui sopra',
		aSource: 'una fonte',
		explorerName: '{name} (nome dato da un explorer)',
		tagged: ' {tag}',
		sentence: '{x^}'
	},
	join: {
		writes: {
			sep: ', ',
			last: '{head} e {last}'
		},
		changes: ', ',
		split: ', ',
		subjects: ', ',
		times: '; ',
		args: ', ',
		allowances: '; ',
		names: ', ',
		payments: '; ',
		gives: ', ',
		proceeds: '; ',
		lead: '; ',
		syms: ', ',
		each: ', '
	},
	allow: {
		unlimitedCapped: `{@who|signer:Autorizzi ${OBJ('whom')} a spendere un importo di fatto illimitato: fino a {amount} {owned|true:${DA('owner')}|false:dal tuo account}.|observer:Questa transazione autorizza ${OBJ('whom')} a spendere un importo di fatto illimitato: fino a {amount} {owned|true:${DA('owner')}|false:dall’account del mittente}.}`,
		upToCapped: `{@who|signer:Autorizzi ${OBJ('whom')} a spendere fino a {amount} {owned|true:${DA('owner')}|false:dal tuo account}.|observer:Questa transazione autorizza ${OBJ('whom')} a spendere fino a {amount} {owned|true:${DA('owner')}|false:dall’account del mittente}.}`,
		unlimitedAll: `{@who|signer:Autorizzi ${OBJ('whom')} a spendere {unnamed|true:{balance}|false:{whose|yours:tutti i tuoi {sym}|owned:tutti i token {sym} ${DI('owner')}|other:tutti i token {sym}}}.|observer:Questa transazione autorizza ${OBJ('whom')} a spendere {unnamed|true:{balance}|false:{whose|yours:tutti i token {sym} del mittente|owned:tutti i token {sym} ${DI('owner')}|other:tutti i token {sym}}}.}`,
		upToAll: `{@who|signer:Autorizzi ${OBJ('whom')} a spendere {unnamed|true:{balance}|false:{hasAmount|true:{whose|yours:tutti i tuoi {sym}|owned:tutti i token {sym} ${DI('owner')}|other:tutti i token {sym}}|false:{asset}}}.|observer:Questa transazione autorizza ${OBJ('whom')} a spendere {unnamed|true:{balance}|false:{hasAmount|true:{whose|yours:tutti i token {sym} del mittente|owned:tutti i token {sym} ${DI('owner')}|other:tutti i token {sym}}|false:{asset}}}.}`,
		allNote: 'importo {amount}',
		all: `{@who|signer:Autorizzi ${OBJ('whom')} a spostare {unnamed|true:{balance}|false:{whose|yours:tutti i tuoi {sym}|owned:tutti i token {sym} ${DI('owner')}|other:tutti i token {sym}}}.|observer:Questa transazione autorizza ${OBJ('whom')} a spostare {unnamed|true:{balance}|false:{whose|yours:tutti i token {sym} del mittente|owned:tutti i token {sym} ${DI('owner')}|other:tutti i token {sym}}}.}`,
		onceAny: `{@who|signer:Permetti ${A('whom')} di prendere {asset} in qualsiasi quantità, una sola volta.|observer:Questa transazione permette ${A('whom')} di prendere {asset} in qualsiasi quantità, una sola volta.}`,
		onceUpTo: `{@who|signer:Permetti ${A('whom')} di prendere fino a {amount} {owned|true:${DA('owner')}|false:dal tuo account}, una sola volta.|observer:Questa transazione permette ${A('whom')} di prendere fino a {amount} {owned|true:${DA('owner')}|false:dall’account del mittente}, una sola volta.}`,
		once: `{@who|signer:Permetti ${A('whom')} di prendere {asset}, una sola volta.|observer:Questa transazione permette ${A('whom')} di prendere {asset}, una sola volta.}`,
		revokeNote: 'autorizzazione impostata a {amount}',
		revoke: `{@who|signer:Revochi ${A('whom')} il permesso di spostare {asset}.|observer:Questa transazione revoca ${A('whom')} il permesso di spostare {asset}.}`
	},
	run: {
		unread: 'saldo non letto: {token}',
		balances: 'saldi: {list}',
		changesInAll:
			'{n|one:{n} modifica in tutto|many:{n} modifiche in tutto|other:{n} modifiche in tutto}',
		changesIn: 'le modifiche riguardano {owner}',
		controlAny: 'cambia il codice che un account esegue, oppure chi lo amministra',
		grants: '{n|one:{n} autorizzazione|many:{n} autorizzazioni|other:{n} autorizzazioni}',
		grant:
			'Autorizzazione in vigore: {unlimited|true:{unnamed|true:importo illimitato di {symbol}|false:{hasSymbol|true:{symbol}|false:token} senza limite}|false:{hasAmount|true:{amount}|false:{hasSymbol|true:{symbol}|false:un’autorizzazione di spesa}}}{hasSpender|true: per {spender}|false:}',
		readBack: 'limite di spesa riletto: {amount}',
		revocations: '{n|one:{n} revoca in tutto|many:{n} revoche in tutto|other:{n} revoche in tutto}',
		revoked:
			'Autorizzazione revocata: {hasSpender|true:{spender}|false:l’indirizzo autorizzato} non può più spendere {hasSymbol|true:{symbol}|false:il token}',
		nonce:
			'nonce dell’autorizzazione {n}: {used|yes:già usato (questa firma non si può usare)|no:non ancora usato|other:non è determinato se sia stato usato}'
	},
	order: {
		toYou: '{@who|signer:{n} a te|observer:{n} al mittente}',
		toOthers: '{n} ad altri indirizzi',
		pays: 'chi lo esegue paga {n|one:{n} elemento|many:{n} elementi|other:{n} elementi}{hasSplit|true:: {split}|false:}',
		paysSplit: 'chi lo esegue paga: {split}'
	},
	limits: {
		inlineReason: 40
	},
	line: {
		SendAsset: `{@who|signer:{owned|true:${SUBJ('owner')} invia|false:Invii} {what} ${A('to')}.|observer:{owned|true:${SUBJ('owner')} invia|false:Questa transazione invia} {what} ${A('to')}.}`,
		ReceiveAsset: `{@who|signer:Ricevi {what}{hasFrom|true: ${DA('from')}|false:}.|observer:Il mittente riceve {what}{hasFrom|true: ${DA('from')}|false:}.}`,
		SwapOther: 'un altro token',
		SwapVia: 'tramite {via}',
		Swap: '{@who|signer:Scambi {give} con {get}.|observer:Questa transazione scambia {give} con {get}.}',
		Order:
			'{@who|signer:Crei un ordine per vendere {give}{hasGet|true: e ricevere {get}|false:}.|observer:Questa transazione crea un ordine per vendere {give}{hasGet|true: e ricevere {get}|false:}.}',
		OrderManyItemsFrom:
			'{items|one:{items} elemento|many:{items} elementi|other:{items} elementi} di {kinds|one:{kinds} collezione|many:{kinds} collezioni|other:{kinds} collezioni}',
		OrderManyItems: '{items|one:{items} elemento|many:{items} elementi|other:{items} elementi}',
		OrderManyAmong: 'tra cui {asset}',
		OrderMany:
			'{@who|signer:Crei un ordine per vendere insieme {what}{hasGet|true: e ricevere in tutto {get}|false:}.|observer:Questa transazione crea un ordine per vendere insieme {what}{hasGet|true: e ricevere in tutto {get}|false:}.}',
		HandControl: `{@who|signer:Cedi il controllo {hasWhose|true:${DI('whose')}|false:dell’account} ${A('to')}.|observer:Questa transazione cede il controllo {hasWhose|true:${DI('whose')}|false:dell’account} ${A('to')}.}`,
		NameDelegate: `{@who|signer:Permetti ${A('controller')} di agire per conto {hasWhose|true:${DI('whose')}|false:tuo} {hasScope|true:${SU('scope')}|false:in un contratto}{hasAmount|true:, fino a {amount}|false:}.|observer:Questa transazione permette ${A('controller')} di agire per conto {hasWhose|true:${DI('whose')}|false:del mittente} {hasScope|true:${SU('scope')}|false:in un contratto}{hasAmount|true:, fino a {amount}|false:}.}`,
		DelegateAccountThis: 'questo account',
		DelegateAccount: `{@who|signer:Cedi il controllo ${DI('whose')} al codice del contratto {delegate}{hasN|true: (con {n|one:{n} autorizzazione|many:{n} autorizzazioni|other:{n} autorizzazioni})|false:}{hasBefore|true:, che sostituisce il codice di {before} eseguito finora dall’account|false:}.|observer:Questa transazione cede il controllo ${DI('whose')} al codice del contratto {delegate}{hasN|true: (con {n|one:{n} autorizzazione|many:{n} autorizzazioni|other:{n} autorizzazioni})|false:}{hasBefore|true:, che sostituisce il codice di {before} eseguito finora dall’account|false:}.}`,
		AuthorizeTransfer: `{@who|signer:Firmi un’autorizzazione al trasferimento{hasGive|true: per {give}|false:}{hasOwner|true: ${DA('owner')}|false:} ${A('to')}, utilizzabile una sola volta{ends|true:, valida solo prima del giorno {until}|false:, che non scade mai}{hasBy|true:, e solo {by} può usarla|false:} (EIP-3009).|observer:Questa firma è un’autorizzazione al trasferimento{hasGive|true: per {give}|false:}{hasOwner|true: ${DA('owner')}|false:} ${A('to')}, utilizzabile una sola volta{ends|true:, valida solo prima del giorno {until}|false:, che non scade mai}{hasBy|true:, e solo {by} può usarla|false:} (EIP-3009).}`,
		CancelAuthorization:
			'{@who|signer:Firmi l’annullamento di un’autorizzazione al trasferimento non ancora usata (EIP-3009): una volta annullata, non si può più usare.|observer:Questa firma annulla un’autorizzazione al trasferimento non ancora usata (EIP-3009): una volta annullata, non si può più usare.}',
		SignForContract:
			'È una firma per {hasVerifier|true:{verifier}|false:un contratto}{hasType|true: (tipo: {type})|false:}; qui non si legge che cosa ne fa quel contratto una volta ricevuta.',
		ApproveSafeMessage:
			'{named|true:Il Safe {safe}|false:Il Safe} considererà firmato questo messaggio{hasType|true: {type}|false:}{hasThreshold|true: (soglia: {threshold}{hasOwners|true: su {owners|one:{owners} proprietario|many:{owners} proprietari|other:{owners} proprietari}|false:})|false:}.',
		DescribedMessageUnread:
			'{@who|signer:Firmi un messaggio{hasType|true: {type}|false:}{hasVerifier|true: per {verifier}|false:}; Elume non può stabilire chi lo accetta né che cosa succede dopo.|observer:Questa firma riguarda un messaggio{hasType|true: {type}|false:}{hasVerifier|true: per {verifier}|false:}; Elume non può stabilire chi lo accetta né che cosa succede dopo.}',
		PrimaryTypeNote: 'tipo primario {type}',
		DescribedMessage:
			'Il descrittore legge questa firma come “{title}”{hasVerifier|true:, per {verifier}|false:}.',
		ValueWord: 'moneta nativa',
		ValueToPrecompile:
			'{@who|signer:Invii {what} al contratto precompilato {precompile}: è codice integrato nella rete, a quell’indirizzo non si può creare nessun contratto e ciò che invii non si può recuperare.|observer:Questa transazione invia {what} al contratto precompilato {precompile}: è codice integrato nella rete, a quell’indirizzo non si può creare nessun contratto e ciò che viene inviato non si può recuperare.}',
		Precompile:
			'L’altra parte è il contratto precompilato {precompile}: è codice integrato nella rete, a quell’indirizzo non si può creare nessun contratto e il valore inviato non si può recuperare.',
		RunCodeAsWithNote: '',
		RunCodeAs: `{@who|signer:Fai sì che {hasWhose|true:${OBJ('whose')}|false:il tuo account} esegua il codice all’indirizzo {code} come se fosse il proprio{hasGive|true:, inviando {give}|false:}.|observer:Con questa transazione {hasWhose|true:${OBJ('whose')}|false:l’account del mittente} esegue il codice all’indirizzo {code} come se fosse il proprio{hasGive|true:, inviando {give}|false:}.}`,
		CallAs: `{@who|signer:{hasWhose|true:Fai sì che ${OBJ('whose')} chiami ${OBJ('to')}|false:Chiami ${OBJ('to')}}{hasGive|true:, inviando {give}|false:}.|observer:{hasWhose|true:Con questa transazione ${OBJ('whose')} chiama|false:Questa transazione chiama} ${OBJ('to')}{hasGive|true:, inviando {give}|false:}.}`,
		CallUnknown: `{@who|signer:Chiami ${OBJ('to')}; Elume non ha potuto stabilire che cosa fa.|observer:Questa transazione chiama ${OBJ('to')}; Elume non ha potuto stabilire che cosa fa.}`,
		CallFunction: `{@who|signer:{hasFn|true:Chiami la funzione {fn} del contratto {to}.|false:Chiami ${OBJ('to')}.}|observer:{hasFn|true:Questa transazione chiama la funzione {fn} del contratto {to}.|false:Questa transazione chiama ${OBJ('to')}.}}`,
		Deploy:
			'{@who|signer:Crei un nuovo contratto{hasTarget|true:: {target}|false:}.|observer:Questa transazione crea un nuovo contratto{hasTarget|true:: {target}|false:}.}',
		SignInSite: 'un sito',
		SignIn:
			'{@who|signer:{hasHost|true:Accedi a {site}, ma l’URI del messaggio è su {host}: la sessione è di {host}.|false:Accedi a {site}.}|observer:{hasHost|true:Il firmatario accede a {site}, ma l’URI del messaggio è su {host}: la sessione è di {host}.|false:Il firmatario accede a {site}.}}',
		SignMessageNote: 'Elume non può stabilire chi accetta questa firma né che cosa ne fa',
		SignMessage:
			'{@who|signer:Firmi un messaggio{hasVerifier|true: per {verifier}|false:}.|observer:Questa firma riguarda un messaggio{hasVerifier|true: per {verifier}|false:}.}',
		SignRawHashNote:
			'potrebbe essere l’hash di una transazione o di una transazione Safe: firmarlo potrebbe approvare quella transazione',
		SignRawHash:
			'{@who|signer:Firmi 32 byte di dati grezzi.|observer:Questa firma riguarda 32 byte di dati grezzi.}',
		Hook: `Quando l’ordine viene eseguito, parte anche una chiamata ${A('target')}.`,
		NothingMoves: `{@who|signer:Nulla esce {hasAccount|true:${DA('account')}|false:dal tuo wallet}.|observer:Nulla esce {hasAccount|true:${DA('account')}|false:dal wallet del mittente}.}`,
		RevertsCall: 'la chiamata {n} fallisce',
		Reverts:
			'Nella simulazione sullo stato attuale della blockchain, questa transazione fallisce{short|true:: {why}|false:}.',
		Refused: 'Sullo stato attuale della blockchain, l’EntryPoint rifiuta questa operazione.',
		SkippedAuthorization:
			'La rete ignora questa autorizzazione{hasBy|true: firmata da {by}|false:}: non ha effetto{hasReason|true: ({reason})|false:}.',
		ExpiredNote: 'scadenza: {time}',
		Expired: 'Questa firma è scaduta e non si può usare.',
		DomainMismatch:
			'Questo token non accetterà questa firma: il separatore di dominio del token non è quello firmato.',
		NonceUsed:
			'Il nonce di questa firma è già stato usato: sullo stato attuale della blockchain, la firma non si può usare.',
		NotYetEffective: 'Questa firma non ha ancora effetto{hasReason|true:: {reason}|false:}.',
		CanMoveOnlyAsNote: 'limite di spesa: {amount}',
		CanMoveOnlyAs: `{@who|signer:${SUBJ('spender')} {hasRole|true:{role}|false:non sposta i tuoi asset di sua iniziativa}.|observer:${SUBJ('spender')} {hasRole|true:{role}|false:non sposta gli asset del mittente di sua iniziativa}.}`,
		CanTakeAllUntilRevokedAt: `${SUBJ('spender')} può prendere {balance} in qualsiasi momento{sig|true:: revocare l’autorizzazione non invalida questa firma finché non viene usata; la firma smette di valere solo quando scade o quando il suo nonce viene consumato|false:, ${UNTIL_REVOKED}}.`,
		CanTakeAllUntilRevoked: `${SUBJ('spender')} può prendere tutti ${OWNED_SYMBOL('symbol')} in qualsiasi momento{sig|true:: revocare l’autorizzazione non invalida questa firma finché non viene usata; la firma smette di valere solo quando scade o quando il suo nonce viene consumato|false:, ${UNTIL_REVOKED}}.`,
		CanTakeUpToUntil: `{@who|signer:${SUBJ('spender')} può prendere fino a {what} {owned|true:${DA('owner')}|false:dal tuo account} finché l’autorizzazione resta valida.|observer:${SUBJ('spender')} può prendere fino a {what} {owned|true:${DA('owner')}|false:dall’account del mittente} finché l’autorizzazione resta valida.}`,
		RevokedCannotMoveAt: `Una volta revocata l’autorizzazione, ${OBJ('whom')} perde il permesso di spostare {balance}.`,
		RevokedCannotMove: `Una volta revocata l’autorizzazione, ${OBJ('whom')} non può più spostare ${OWNED_SYMBOL('symbol')}.`,
		CounterpartyUnnamed: `Elume non ha un nome per ${OBJ('subject')}.`,
		NoCodeNowMany:
			'{n} indirizzi non hanno codice di contratto a questo blocco; in seguito a quegli indirizzi si possono ancora creare contratti, ed Elume non può sapere quali.',
		NoCodeNow: `${SUBJ('subject')} non ha codice di contratto a questo blocco; in seguito a quell’indirizzo si può ancora creare un contratto, ed Elume non può sapere quale.`,
		FirstSeenAt: 'prima apparizione: {time}',
		BlockReadAt: 'questo blocco: {time}',
		NewUnlistedSeen:
			'L’altra parte, {subject}, non è in nessuna lista; è comparsa per la prima volta {blocks|one:{blocks} blocco|many:{blocks} blocchi|other:{blocks} blocchi}{hasAbout|true: (circa {about})|false:} prima di questo blocco ed Elume non ne ha trovato la creazione.',
		NewUnlisted:
			'L’altra parte, {subject}, è stata creata {age|unknown:poco prima di questo blocco|zero:meno di un giorno prima di questo blocco|other:{days|one:{days} giorno|many:{days} giorni|other:{days} giorni} prima di questo blocco} e non è in nessuna lista.',
		DelegatedAccountOther: 'un altro indirizzo',
		DelegatedAccount: `${SUBJ('subject')} è un account che ha delegato il proprio codice ${A('to')}.`
	},
	role: {
		'Amount.Give': 'in uscita: {v}',
		'Amount.Get': 'in entrata: {v}',
		'Amount.Permitted': 'limite di spesa: {v}',
		'Amount.Min': 'almeno {v} (il minimo da ricevere indicato negli argomenti della chiamata)',
		'Amount.Max': 'spesa massima: {v}',
		'Amount.Quoted': 'quotazione: {v}',
		'Amount.Total': '{v} in tutto',
		'Asset.Give': 'in uscita: {v}',
		'Asset.Get': 'in entrata: {v}',
		'Asset.Permitted': 'token: {v}',
		'Party.Spender': 'autorizzato: {v}',
		'Party.Recipient': 'destinatario: {v}',
		'Party.Sender': 'mittente: {v}',
		'Party.Operator': 'operatore: {v}',
		'Party.Delegate': 'delegato: {v}',
		'Party.Controller': 'ottiene il controllo: {v}',
		'Party.Target': 'chiamato: {v}',
		'Party.Via': 'tramite {v}',
		'Party.Verifier': 'contratto di verifica: {v}',
		'Party.Site': 'sito: {v}',
		'Party.Scope': 'ambito: {v}',
		'Party.Subject': 'riguarda: {v}',
		'Party.PreviousDelegate': 'al posto del delegato attuale {v}',
		'Account.Owner': 'account: {v}',
		'Account.Signer': 'firmatario: {v}',
		'Time.Expires': 'scadenza: {v}',
		'Time.UsableUntil': 'scadenza della firma: {v}',
		'Time.ReadAt': 'lettura: {v}',
		'Time.FirstSeen': 'prima apparizione: {v}',
		'Time.BlockRead': 'questo blocco: {v}',
		'Count.Members': '{v} in tutto',
		'Count.Items': '{v|one:{v} elemento|many:{v} elementi|other:{v} elementi}',
		'Count.Collections': '{v|one:{v} collezione|many:{v} collezioni|other:{v} collezioni}',
		'Text.Reason': 'motivo: {v}',
		'Text.Title': '{v}',
		'Text.DelegatedTo': 'delegato a {v}',
		'Text.EventAmount': 'l’evento registra {v}',
		'Count.CallIndex': 'chiamata {v}',
		Revert: '{v}',
		Skip: '{v}',
		NotYet: '{v}',
		Note: '{v}',
		Args: 'argomenti: {v}',
		NotRun: 'non simulata: {v}',
		Source: '{v}',
		Declared: '{v}',
		Inferred: '{v}',
		'Count.Args': '{v|one:{v} argomento|many:{v} argomenti|other:{v} argomenti}',
		'Count.Changes': '{v|one:{v} modifica|many:{v} modifiche|other:{v} modifiche}',
		'Count.CodeRead':
			'codice letto per {v|one:{v} contratto|many:{v} contratti|other:{v} contratti}',
		'Count.Calls': '{v|one:{v} chiamata|many:{v} chiamate|other:{v} chiamate}',
		'Count.Statements': '{v|one:{v} affermazione|many:{v} affermazioni|other:{v} affermazioni}',
		'Count.Descriptors':
			'{v|one:{v} descrittore ERC-7730|many:{v} descrittori ERC-7730|other:{v} descrittori ERC-7730}',
		'Count.Generic':
			'{v|one:{v} limite valido per ogni simulazione|many:{v} limiti validi per ogni simulazione|other:{v} limiti validi per ogni simulazione}',
		'Count.Others':
			'{v|one:{v} altra azione, nei passaggi qui sotto|many:{v} altre azioni, nei passaggi qui sotto|other:{v} altre azioni, nei passaggi qui sotto}',
		Proceeds: 'ricavi: {v}',
		'Text.Function': 'funzione {v}',
		'Text.Change': 'modifica {v}',
		'Text.Selector': 'selettore {v}',
		Abi: '{v}',
		'Count.TokenClaims':
			'{v|one:{v} descrizione fornita da un token stesso|many:{v} descrizioni fornite dai token stessi|other:{v} descrizioni fornite dai token stessi}',
		'Count.Consideration':
			'{v|one:{v} elemento da pagare|many:{v} elementi da pagare|other:{v} elementi da pagare}',
		'Count.ConsiderationToOfferer': '{@who|signer:di cui {v} a te|observer:di cui {v} al mittente}',
		'Count.ConsiderationToOthers': 'di cui {v} ad altri',
		'Count.FirstSeenBlocks':
			'prima apparizione: {v|one:{v} blocco prima di questo|many:{v} blocchi prima di questo|other:{v} blocchi prima di questo}; creazione non trovata',
		'Text.PrimaryType': 'tipo primario {v}',
		InnerCall: 'transazione Safe: {v}',
		SafeVersion: '{v}',
		Balance: 'variazione del saldo: {v}',
		BalanceUnread: 'saldo non leggibile: {v}',
		'Count.AgeDays':
			'creato {v|one:{v} giorno|many:{v} giorni|other:{v} giorni} prima di questo blocco',
		Payments: 'pagamenti: {v}',
		Gives: 'in uscita: {v}',
		Control: 'controllo: {v}',
		ControlWrite: '{v}',
		Allowances: 'per ciascuno: {v}',
		Described: 'secondo il descrittore: {v}',
		Fields: '{v}',
		Undisplayed: '{v}',
		Compared: '{v}',
		Outcome: '{v}',
		NoCode: '{v} non ha codice a questo blocco',
		CurrentNonce: 'il Safe è al nonce {v}',
		AuthorizationNonce: 'nonce dell’autorizzazione {v}',
		'Party.Caller': 'solo {v} può inviarla',
		'Time.UsableFrom': 'inizio di validità: {v}',
		'Count.Contracts': '{v|one:{v} contratto|many:{v} contratti|other:{v} contratti}',
		Precompile: 'precompilato {v}',
		'Text.UriHost': 'l’URI del messaggio punta a {v}',
		'Count.Threshold': '{v|one:serve {v} firma|many:servono {v} firme|other:servono {v} firme}',
		'Count.Owners': '{v|one:{v} proprietario|many:{v} proprietari|other:{v} proprietari}',
		'Count.Specific':
			'{v|=0:nessun aspetto non determinato specifico di questa richiesta|one:{v} aspetto non determinato specifico di questa richiesta|many:{v} aspetti non determinati specifici di questa richiesta|other:{v} aspetti non determinati specifici di questa richiesta}',
		'Count.Cited':
			'{v|=0:nessuno citato nella panoramica|one:{v} citato nella panoramica|many:{v} citati nella panoramica|other:{v} citati nella panoramica}'
	},
	notRun: {
		NoNetwork: 'nessuna rete scelta',
		Pending: 'ancora in corso',
		Failed:
			'non è stato possibile eseguirla (una lettura non è riuscita o un controllo si è interrotto)',
		NotRunnable: 'non è una chiamata che si possa eseguire',
		Inconclusive: 'non è stato possibile stabilirne l’esito'
	},
	namedBy: {
		ElumeTable: 'funzione e argomenti letti con la tabella di Elume',
		SignatureDatabase: 'nome della funzione ipotizzato da un database pubblico di selettori',
		ChannelAbi: 'funzione e argomenti letti con l’ABI fornita da una fonte',
		ReproducedAbi: 'funzione e argomenti letti con il codice sorgente riprodotto qui',
		ListedCode: 'funzione e argomenti letti con un contratto della lista di Elume'
	},
	validation: {
		InsufficientFunds: 'il mittente non ha fondi sufficienti per pagarla',
		Nonce: 'il suo nonce non corrisponde',
		GasLimit: 'il suo limite di gas è troppo basso',
		Other: 'la rete la rifiuta prima di eseguirla'
	},
	skip: {
		BadSignature: 'dalla sua firma non si ricava nessuna chiave',
		WrongNonce: 'il suo nonce non corrisponde',
		WrongChain: 'la sua rete non corrisponde',
		NonceOrCode: 'il suo nonce non corrisponde, oppure l’account che firma ha già altro codice',
		NotDetermined: 'il motivo non è stato determinato',
		Other: 'il motivo è nella Vista Pro'
	},
	notYet: {
		NoApprovalToPermit2:
			'{@who|signer:non hai ancora autorizzato Permit2 per questo token|observer:il mittente non ha ancora autorizzato Permit2 per questo token}',
		NoApprovalToConduit:
			'Seaport (o il suo conduit) non è ancora autorizzato a spostare ciò che viene venduto',
		NotOwner: 'l’indirizzo che firma non possiede questi asset',
		EarlierNonce: 'una firma con un nonce precedente non è ancora stata usata'
	},
	outcome: {
		NonceUsed: 'il suo nonce è già stato usato',
		Expired: 'la firma è scaduta',
		Skipped: 'l’autorizzazione viene ignorata',
		DomainMismatch: 'il suo separatore di dominio non è quello firmato',
		NotYetEffective: 'non ha ancora effetto',
		Refused: 'l’EntryPoint la rifiuta',
		Reverts: 'fallisce'
	},
	control: {
		Implementation: 'il codice eseguito',
		Owner: 'la proprietà',
		Owners: 'i proprietari',
		Threshold: 'la soglia di firme',
		Module: 'i moduli',
		Guard: 'il guard',
		FallbackHandler: 'il fallback handler',
		Delegate: 'i diritti di un delegato',
		Admin: 'i diritti di amministratore',
		Role: 'un ruolo',
		Assets: 'gli asset',
		Settings: 'le impostazioni'
	},
	controlSlot: {
		SafeImplementation: 'l’implementazione',
		Eip1967Implementation: 'l’implementazione',
		Eip1967Admin: 'l’amministratore',
		Eip1967Beacon: 'il beacon'
	},
	controlEvent: {
		OwnershipTransferred: 'la proprietà',
		OwnershipTransferStarted: 'il proprietario in attesa',
		AdminChanged: 'l’amministratore',
		Upgraded: 'l’implementazione',
		BeaconUpgraded: 'il beacon',
		RoleGranted: 'il ruolo',
		RoleRevoked: 'il ruolo',
		AddedOwner: 'i proprietari',
		RemovedOwner: 'i proprietari',
		ChangedThreshold: 'la soglia',
		ChangedMasterCopy: 'l’implementazione',
		EnabledModule: 'i moduli',
		DisabledModule: 'i moduli',
		ChangedGuard: 'il guard',
		ChangedFallbackHandler: 'il fallback handler'
	},
	condition: {
		InThisSimulation: 'in questa simulazione',
		NotOnThisState: 'non avviene sullo stato attuale della blockchain',
		IfUnitIsReceivedToken:
			'il minimo è letto nelle unità del token ricevuto: vale solo se il parametro del contratto è espresso in quelle unità',
		AssetsBelongTo: `{@who|signer:questi asset appartengono {hasAccount|true:${A('account')}|false:a un altro account}, non a te|observer:questi asset appartengono {hasAccount|true:${A('account')}|false:a un altro account}, non al mittente}`,
		OnlyOnceExecuted:
			'la sola firma non cambia nulla; ha effetto solo quando {hasKind|true:{kind|Safe:il Safe|other:l’account {kind}}|false:l’account} la esegue',
		AsOfBlock: 'al blocco {block}',
		NoCodeAtThisBlock: 'in seguito vi si può ancora creare del codice',
		RawUnits: 'unità grezze: i decimali del token non sono applicati',
		PerElumeList:
			'nome e decimali dalla lista di token di Elume; il token stesso non è ancora stato letto',
		OnlyWithZoneApproval:
			'solo l’autore dell’ordine, o qualcuno approvato {hasZone|true:dalla zona {zone}|false:dalla zona}, può eseguirlo',
		NotStatedWhetherSent:
			'i dati incollati non dicono se la transazione è stata inviata o solo firmata',
		UsableUntil:
			'{never|true:la firma non scade mai|false:firma utilizzabile fino al giorno {time}}',
		AmountsDiffer: 'ciò che esce è leggermente diverso dall’importo richiesto',
		OnlyIfItBecomesEffective:
			'solo quando la firma avrà effetto{hasReason|true: (ora: {reason})|false:}',
		AcceptsAnyAmount:
			'il minimo da ricevere è zero: il contratto accetta in cambio qualsiasi importo',
		FeesAside: 'commissioni escluse',
		PerChannelAbi: 'letto con l’ABI fornita da {hasChannel|true:{channel}|false:una fonte}',
		PerChainDirectory: 'nome e moneta della rete secondo un elenco di reti',
		DelegationStays:
			'la chiamata fallisce, ma la delega ha comunque effetto: da quel momento l’account esegue il codice {hasDelegate|true:di {delegate}|false:del delegato}',
		AlreadyExpired:
			'questa autorizzazione è già scaduta{hasAt|true: ({at})|false:}: non si può usare',
		AmountIsWholeBalance:
			'{@who|signer:è {you|true:tutto il tuo saldo|false:tutto il saldo di chi paga} in quel momento{hasBlock|true: (blocco {block})|false:}|observer:è {you|true:tutto il saldo del mittente|false:tutto il saldo di chi paga} in quel momento{hasBlock|true: (blocco {block})|false:}}',
		PerTokenEvent:
			'secondo l’evento emesso dal token{hasToken|true: {token}|false:} stesso, non secondo una lettura del suo stato',
		SignInNoExpiration:
			'il messaggio non indica una scadenza: la sessione non ha una fine indicata',
		SignInDomainNotChecked:
			'il sito che nomina è solo ciò che dice il messaggio: solo il wallet vede quale sito lo chiede',
		SignInAccountNotSigner:
			'{@who|signer:il messaggio indica {account} come l’account che accede, non tu|observer:il messaggio indica {account} come l’account che accede, non il mittente}'
	},
	note: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:Permit2 è un contratto di autorizzazioni condiviso da molte app: sposta i tuoi {asset} per conto di un’app solo nei limiti di un’autorizzazione di spesa o di una firma Permit che hai concesso a quell’app, ora o in passato.|observer:Permit2 è un contratto di autorizzazioni condiviso da molte app: sposta i token {asset} del mittente per conto di un’app solo nei limiti di un’autorizzazione di spesa o di una firma Permit che il mittente ha concesso a quell’app, ora o in passato.}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:L’Universal Router è il router di scambio di Uniswap: può spendere i tuoi token solo all’interno di uno scambio avviato da te, e solo per l’importo che quello scambio richiede.|observer:L’Universal Router è il router di scambio di Uniswap: può spendere i token del mittente solo all’interno di uno scambio avviato dal mittente, e solo per l’importo che quello scambio richiede.}',
		MultiSendCallOnlyCallsOnly:
			'MultiSendCallOnly è lo strumento di Safe per i gruppi di chiamate: esegue solo queste chiamate, nell’ordine, e non esegue altro codice a nome del Safe.',
		CowRelayerOnlyForSettlement:
			'{@who|signer:È il vault relayer di CoW Protocol: sposta i tuoi {asset} solo quando CoW esegue un ordine che hai firmato.|observer:È il vault relayer di CoW Protocol: sposta i token {asset} del mittente solo quando CoW esegue un ordine firmato dal mittente.}'
	},
	noteShort: {
		Permit2MovesOnlyWhatOwnersGrant:
			'{@who|signer:non prende i tuoi {asset} di sua iniziativa: li sposta solo per un’app che autorizzi anche dentro Permit2 (con un’autorizzazione di spesa o una firma Permit), e fino a quanto autorizzi lì|observer:non prende i token {asset} del mittente di sua iniziativa: li sposta solo per un’app che il mittente autorizza anche dentro Permit2 (con un’autorizzazione di spesa o una firma Permit), e fino a quanto il mittente autorizza lì}',
		UniversalRouterPaysFromCaller:
			'{@who|signer:può spendere i tuoi token solo all’interno di uno scambio avviato da te, e solo per l’importo che quello scambio richiede|observer:può spendere i token del mittente solo all’interno di uno scambio avviato dal mittente, e solo per l’importo che quello scambio richiede}',
		MultiSendCallOnlyCallsOnly:
			'esegue solo queste chiamate, nell’ordine, e non esegue altro codice a nome del Safe',
		CowRelayerOnlyForSettlement:
			'{@who|signer:sposta i tuoi {asset} solo quando CoW esegue un ordine che hai firmato|observer:sposta i token {asset} del mittente solo quando CoW esegue un ordine firmato dal mittente}'
	},
	revertKind: {
		ErrorString: 'il motivo indicato dal contratto {t}',
		CustomError: 'il contratto fallisce con l’errore personalizzato {t}',
		Panic: 'il contratto si arresta con un errore panic ({t})',
		Halt: 'l’esecuzione si interrompe ({t})',
		NoData: 'il contratto fallisce senza indicare un motivo',
		Validation: '{t}',
		Other: '{t}'
	},
	codeRead: {
		Verified: 'codice controllato: come lo ha pubblicato questo protocollo',
		Rpc: 'codice letto dalla blockchain',
		Claim: 'codice come lo descrive una terza parte'
	},
	known: {
		matches: 'L’altra parte è {name} · codice come pubblicato',
		differs:
			'Elume elenca questo indirizzo come {name}, ma il codice letto qui è diverso da quello registrato.',
		notRead:
			'L’altra parte è {name} secondo la lista di Elume · questa volta il suo codice non è stato controllato',
		noHash:
			'L’altra parte è {name} secondo la lista di Elume · nessun codice registrato con cui confrontarlo',
		source:
			'L’altra parte si presenta come {name} · nome dal suo codice sorgente ({reproduced|true:riprodotto qui|false:secondo Sourcify})',
		onList:
			'L’altra parte è {name} · nome dato {lists|=0:da una lista|one:dalla lista {names}|many:dalle liste {names}|other:dalle liste {names}}: una dichiarazione di {hasPubs|true:{pubs}|false:{lists|=0:chi la pubblica|one:chi la pubblica|many:chi le pubblica|other:chi le pubblica}}'
	},
	tag: {
		Listed: '{matches|true:[protocollo in lista]|false:[in lista, codice diverso]}',
		NamedBySource: '[nome dal codice sorgente]',
		OnList: '[nome da una lista]',
		Unnamed: '[sconosciuto a Elume]'
	},
	tagNote: {
		Listed:
			'{matches|true:altra parte: un protocollo nella lista di Elume|false:altra parte: in lista, ma il suo codice è diverso}',
		NamedBySource: 'altra parte: nome dal suo codice sorgente',
		OnList:
			'altra parte: nome dato da {hasLists|true:{lists} (una dichiarazione di chi pubblica ciascuna lista)|false:una lista (una dichiarazione di chi la pubblica)}',
		Unnamed: 'altra parte: un indirizzo che Elume non conosce'
	},
	namedByChannel: 'funzione e argomenti letti con l’ABI fornita da {channel}',
	source:
		'{standing|Reproduced:codice sorgente da {channel}, riprodotto qui|ChannelSays:codice sorgente da {channel}|NotFound:nessun codice sorgente trovato|other:codice sorgente non controllato}',
	allowance: {
		token: '{unnamed|true:il token del contratto {at}|false:{symbol}}',
		expired: 'scaduta ({time})',
		never: 'non scade mai',
		until: 'fino al giorno {time}'
	},
	compared: {
		same: 'Inferenza: nella simulazione l’importo ricevuto è {received}; se {argument} è espresso in quel token, chiede almeno {least}{scaled|true: (nell’argomento {argument}, il valore {rawLeast} è lo stesso numero espresso nelle unità grezze del token)|false:}{hasShort|true:: {short} in meno del minimo|false:}',
		other:
			'nella simulazione l’importo ricevuto è {received}: {hasShort|true:{short} in meno del minimo di {least}|false:meno del minimo di {least}} richiesto{scaled|true: (nell’argomento {argument}, il valore {rawLeast} è lo stesso numero espresso nelle unità grezze del token)|false:}'
	},
	controlWrite: {
		lead: '{byEvent|true:secondo l’evento emesso dal contratto: |false:}',
		of: `{@who|signer:{yours|true:{slot} del tuo account|false:{slot} ${DI('account')}}|observer:{yours|true:{slot} dell’account del mittente|false:{slot} ${DI('account')}}}`,
		add: `{lead}{hasV|true:${OBJ('account')} aggiunge {v} tra {slot}|false:{of}: un membro in più}`,
		remove: `{lead}{hasV|true:${OBJ('account')} rimuove {v}, che non è più tra {slot}|false:{of}: un membro in meno}`,
		transfer:
			'{lead}{of}: {state|both:passa da {before} a {after}|after:passa a {after}|before:non appartiene più a {before}|other:cambia di mano}',
		grant: `{lead}${OBJ('account')} concede {role}{hasV|true: a {v}|false:}`,
		revoke: `{lead}${OBJ('account')} revoca {role}{hasV|true: a {v}|false:}`,
		change:
			'{lead}{of}: {state|both:cambia da {before} a {after}|after:diventa {after}|before:non è più {before}|other:cambia}',
		role: '{hasRole|true:il ruolo {role}|false:un ruolo}'
	},
	declaration: {
		descriptorRegistry:
			'{attested|true:un descrittore ERC-7730 attestato descrive la chiamata|false:un descrittore ERC-7730 del registro, non attestato, descrive la chiamata}',
		descriptorTemplate: 'il modello ERC-20 legge la chiamata dal suo selettore',
		descriptorListedToken:
			'una lista di token indica il token e il modello ERC-20 legge la chiamata',
		descriptorNone: 'per questa chiamata non è registrato nessun descrittore ERC-7730',
		descriptorNotRead: 'non è stato letto nessun descrittore ERC-7730',
		descriptor: 'un descrittore ERC-7730',
		sourceReproduced: 'il suo codice sorgente, da {channel}, è riprodotto qui',
		sourceChannel: '{channel} fornisce il suo codice sorgente',
		sourceNotFound: 'non è pubblicato nessun codice sorgente',
		sourceNotChecked: 'il suo codice sorgente non è stato controllato',
		source: 'il suo codice sorgente',
		name: {
			ContractName: 'il suo codice sorgente lo chiama {name}',
			SelfDeclared: 'si presenta come {name}',
			Ens: 'il suo nome ENS è {name}',
			KnownProtocol: 'si chiama {name}',
			ExplorerName: 'un explorer lo chiama {name} (dichiarazione dell’explorer, non controllata)'
		},
		nameOther: 'si chiama {name}',
		listsBlocked:
			'{n|one:la lista {names} (elenco di indirizzi bloccati) lo indica|many:le liste {names} (elenchi di indirizzi bloccati) lo indicano|other:le liste {names} (elenchi di indirizzi bloccati) lo indicano}',
		listsOn:
			'{n|one:la lista {names} lo indica|many:le liste {names} lo indicano|other:le liste {names} lo indicano}',
		coverage: {
			OnNoList: 'nessuna lista lo indica',
			NotOnLoadedLists: 'le liste caricate non lo indicano',
			NoListEnabled: 'nessuna lista è attiva',
			Listed: 'una lista lo indica'
		},
		coverageOther: 'una lista lo indica',
		tokensNameThemselves:
			'{n|one:il nome di un token viene solo dal token stesso|many:i nomi di {n} token vengono solo dai token stessi|other:i nomi di {n} token vengono solo dai token stessi}',
		explorerProfiles:
			'un explorer descrive {n|one:un indirizzo|many:{n} indirizzi|other:{n} indirizzi}',
		claims:
			'{n|one:una dichiarazione di terzi|many:{n} dichiarazioni di terzi|other:{n} dichiarazioni di terzi}',
		other: 'terzi dichiarano qualcosa al riguardo',
		namedReproduced: 'il suo codice sorgente, da {channel} e riprodotto qui, lo chiama {name}',
		namedChannel: '{channel} fornisce il suo codice sorgente, che lo chiama {name}',
		namedOther: '{clause}; il suo codice sorgente lo chiama {name}'
	},
	inference: {
		which: '{hasCall|true:la chiamata {call}|false:la chiamata}',
		callNamed: {
			ElumeTable: '{which} viene letta come {name}, con la tabella delle funzioni di Elume',
			SignatureDatabase:
				'{which} viene interpretata come {name}, un’ipotesi tratta da un database pubblico di selettori',
			ChannelAbi: '{which} viene letta come {name}, con l’ABI fornita da {channel}',
			ReproducedAbi: '{which} viene letta come {name}, con il codice sorgente riprodotto qui',
			ListedCode: '{which} viene letta come {name}, con l’ABI di un contratto della lista di Elume'
		},
		callNamedOther: '{which} viene letta come {name}',
		aChannel: 'un canale del codice sorgente',
		selectorUnderDelegatecall:
			'il selettore coincide con quello di {signature}; il codice che viene davvero eseguito è quello dell’indirizzo di destinazione',
		readFromSelector: 'ciò che fa la chiamata è letto dal suo selettore di 4 byte',
		requestKind: 'il tipo di richiesta è ricavato dai suoi campi',
		runReading:
			'gli eventi e le modifiche della simulazione sono interpretati con regole empiriche',
		other: '{n|one:{n} altra inferenza|many:{n} altre inferenze|other:{n} altre inferenze}',
		own: 'la lettura della richiesta fatta da Elume'
	},
	head: {
		CallsFunction: `{hasFn|true:Chiama la funzione {fn}{hasTo|true: del contratto {to}|false:}|false:Chiama ${OBJ('to')}}`,
		CallsUnnamed:
			'Chiama una funzione senza nome{hasSel|true: {sel}|false:}{hasTo|true: del contratto {to}|false:}',
		SendsValue: `Invia la moneta nativa ${A('to')}`,
		SignsTypedDataInner: '{what} · {inner}',
		SignsTypedData:
			'{@who|signer:Firmi un messaggio strutturato{hasType|true: {type}|false:}{hasVerifier|true: per {verifier}|false:}{hasInner|true:; transazione Safe: {inner}|false:}|observer:Firma di un messaggio strutturato{hasType|true: {type}|false:}{hasVerifier|true: per {verifier}|false:}{hasInner|true:; transazione Safe: {inner}|false:}}',
		SignsMessage: '{@who|signer:Firmi un messaggio|observer:Firma di un messaggio}',
		SignsRawHash:
			'{@who|signer:Firmi un hash grezzo di 32 byte|observer:Firma di un hash grezzo di 32 byte}',
		FactsOnly: 'Che cosa indica la richiesta, letto o calcolato',
		RunReverts: 'Fallisce{hasWhy|true:: {why}|false:}',
		RunSucceedsPays: 'paga {n|one:{n} altra parte|many:{n} altre parti|other:{n} altre parti}',
		RunSucceedsNone: `{power|true:Questa transazione, di per sé, non sposta alcun asset; ciò che consente dopo si trova sulla scheda alla voce “In seguito”|false:{@who|signer:Va a buon fine; {other|true:nessuna modifica ai saldi ${DI('owner')}|false:nessuna modifica ai tuoi saldi}|observer:Va a buon fine; {other|true:nessuna modifica ai saldi ${DI('owner')}|false:nessuna modifica ai saldi del mittente}}}`,
		RunSucceedsOther: 'Va a buon fine; {owner}: {list}',
		RunSucceedsList: 'Va a buon fine: {list}',
		RunNotRun: '{stopped|true:Interrotta a metà|false:Non eseguita}{hasWhy|true:: {why}|false:}',
		NoRunForSignature: 'Le firme non vengono simulate',
		NotEffectiveNow: '{full|true:Ora non ha effetto: {why}|false:{x^}}',
		DeclaredDefault: 'terzi dichiarano qualcosa al riguardo',
		NothingDeclared: 'Nessuna dichiarazione di terzi al riguardo',
		NothingInferred: 'Qui Elume non fa inferenze',
		SpecificNote:
			'{n|one:{n} aspetto specifico di questa richiesta|many:{n} aspetti specifici di questa richiesta|other:{n} aspetti specifici di questa richiesta}',
		GenericNote:
			'{n|one:{n} limite valido per ogni simulazione|many:{n} limiti validi per ogni simulazione|other:{n} limiti validi per ogni simulazione}',
		SpecificUnknowns: 'Una parte di ciò che fa questa richiesta non è determinata',
		NothingSpecific: 'Nessun aspetto specifico di questa richiesta resta non determinato',
		NothingUnknown: 'Nulla resta non determinato'
	},
	overview: {
		each: 'per ciascuno: {list}',
		manyMore: '{first} {more|one:e {more} altro|many:e altri {more}|other:e altri {more}}',
		manyOf: `{@who|signer:{at|true:{owned|true:il saldo ${DI('owner')} di {list}|false:il tuo saldo di {list}}|false:{owned|true:i token{hasList|true: {list}|false:} ${DI('owner')}|false:{hasList|true:i tuoi {list}|false:i tuoi token}}}|observer:{at|true:{owned|true:il saldo ${DI('owner')} di {list}|false:il saldo del mittente di {list}}|false:{owned|true:i token{hasList|true: {list}|false:} ${DI('owner')}|false:i token{hasList|true: {list}|false:} del mittente}}}`,
		many: `{@who|signer:{unlimited|true:Autorizzi ${OBJ('whom')} a spendere {at|true:tutto |false:tutti }{of}.|false:Autorizzi ${OBJ('whom')} a spendere {of}.}|observer:{unlimited|true:Questa transazione autorizza ${OBJ('whom')} a spendere {at|true:tutto |false:tutti }{of}.|false:Questa transazione autorizza ${OBJ('whom')} a spendere {of}.}}`,
		changesInAll:
			'{n|one:{n} modifica in tutto|many:{n} modifiche in tutto|other:{n} modifiche in tutto}',
		SendManyPays: '{pays}',
		SendManyEach: 'per ciascuno: {list}',
		SendMany: `{@who|signer:Invii {hasTotal|true:{total}|false:{asset}}{hasN|true: in {n|one:{n} pagamento|many:{n} pagamenti|other:{n} pagamenti}|false:}{hasTo|true: ${A('to')}|false:}.|observer:Questa transazione invia {hasTotal|true:{total}|false:{asset}}{hasN|true: in {n|one:{n} pagamento|many:{n} pagamenti|other:{n} pagamenti}|false:}{hasTo|true: ${A('to')}|false:}.}`,
		HandControl: `{@who|signer:{by|none:Cedi|yours:Tramite {whose} cedi|other:Fai sì che ${OBJ('whose')} ceda} {target} ${A('to')}{hasControl|true:: {control}|false:}.|observer:{by|none:Questa transazione cede|yours:Tramite {whose} il mittente cede|other:Con questa transazione ${OBJ('whose')} cede} {target} ${A('to')}{hasControl|true:: {control}|false:}.}`,
		RunEmitsApproval:
			'{@who|signer:Nella simulazione, il token{hasSymbol|true: {symbol}|false:} stesso{hasTarget|true: ({target})|false:} registra in un evento la tua autorizzazione {size|unlimited:illimitata |amount:di {amount} |other:}per {spender}.|observer:Nella simulazione, il token{hasSymbol|true: {symbol}|false:} stesso{hasTarget|true: ({target})|false:} registra in un evento l’autorizzazione del mittente {size|unlimited:illimitata |amount:di {amount} |other:}per {spender}.}',
		Unclear: 'Nulla in questa richiesta indica che cosa fa.',
		Batch:
			'{hasN|true:{n|one:{n} chiamata|many:{n} chiamate|other:{n} chiamate}|false:Più chiamate}, in quest’ordine:',
		DescribedCall:
			'Il descrittore la legge come “{title}”{hasFn|true: ({fn})|false:}{hasTo|true:, una chiamata al contratto {to}|false:}.',
		RunSucceeds:
			'{@who|signer:{state|count:Il tuo wallet: {n|one:{n} modifica|many:{n} modifiche|other:{n} modifiche}|list:Il tuo wallet: {list}|power:Questa transazione, di per sé, non sposta alcun asset; ciò che consente dopo si trova alla voce “In seguito”.|other:Va a buon fine; nessuna modifica ai tuoi saldi.}|observer:{state|count:Wallet del mittente: {n|one:{n} modifica|many:{n} modifiche|other:{n} modifiche}|list:Wallet del mittente: {list}|power:Questa transazione, di per sé, non sposta alcun asset; ciò che consente dopo si trova alla voce “In seguito”.|other:Va a buon fine; nessuna modifica ai saldi del mittente.}}',
		WhenExecuted:
			'{state|count:Una volta eseguita: {n|one:{n} modifica|many:{n} modifiche|other:{n} modifiche}|list:Una volta eseguita: {list}|power:Una volta eseguita, questa transazione di per sé non sposta alcun asset; ciò che consente dopo si trova alla voce “In seguito”.|other:Una volta eseguita, non viene letta nessuna variazione di saldo.}',
		Reverts:
			'{hasWhy|true:Fallisce: {why}|false:Fallisce: il contratto interrompe l’esecuzione (revert)}',
		OffChainSignature: `{@who|signer:{hasSpender|true:Una firma non viene eseguita né inviata alla blockchain quando firmi; ${OBJ('spender')} può usarla dopo (vedi “In seguito”).|false:Una firma non viene eseguita né inviata alla blockchain quando firmi.}|observer:{hasSpender|true:Una firma non viene eseguita né inviata alla blockchain nel momento in cui viene firmata; ${OBJ('spender')} può usarla dopo (vedi “In seguito”).|false:Una firma non viene eseguita né inviata alla blockchain nel momento in cui viene firmata.}}`,
		Sentence: '{x^}.',
		NotSimulated:
			'{state|Pending:Simulazione in corso…|Inconclusive:La simulazione si è interrotta a metà: {why}|other:Non simulata: {why}}',
		MaySpendAllAbove: `{@who|signer:${SUBJ('spender')} può prendere in qualsiasi momento {owned|true:tutto il saldo dei token qui sopra ({above}) ${DI('owner')}|false:tutto il tuo saldo dei token qui sopra ({above})}{sig|true:: revocare l’autorizzazione non invalida questa firma finché non viene usata; la firma smette di valere solo quando scade o quando il suo nonce viene consumato|false:, ${UNTIL_REVOKED}}.|observer:${SUBJ('spender')} può prendere in qualsiasi momento {owned|true:tutto il saldo dei token qui sopra ({above}) ${DI('owner')}|false:tutto il saldo del mittente dei token qui sopra ({above})}{sig|true:: revocare l’autorizzazione non invalida questa firma finché non viene usata; la firma smette di valere solo quando scade o quando il suo nonce viene consumato|false:, ${UNTIL_REVOKED}}.}`,
		MaySpendAllMore: '{first} e altri ({total} token in tutto)',
		MaySpendAllUntilRevoked: `{@who|signer:${SUBJ('spender')} può prendere in qualsiasi momento {at|true:{owned|true:tutto il saldo ${DI('owner')} di|false:tutto il tuo saldo di} {list}|false:{owned|true:tutti i token {list} ${DI('owner')}|false:tutti i tuoi {list}}}{sig|true:: revocare l’autorizzazione non invalida questa firma finché non viene usata; la firma smette di valere solo quando scade o quando il suo nonce viene consumato|false:, ${UNTIL_REVOKED}}.|observer:${SUBJ('spender')} può prendere in qualsiasi momento {at|true:{owned|true:tutto il saldo ${DI('owner')} di|false:tutto il saldo del mittente di} {list}|false:{owned|true:tutti i token {list} ${DI('owner')}|false:tutti i token {list} del mittente}}{sig|true:: revocare l’autorizzazione non invalida questa firma finché non viene usata; la firma smette di valere solo quando scade o quando il suo nonce viene consumato|false:, ${UNTIL_REVOKED}}.}`,
		MaySpendUpToAbove: `{@who|signer:${SUBJ('spender')} può prendere {owned|true:${DA('owner')}|false:dal tuo account} fino all’importo di ciascuna autorizzazione qui sopra ({above} token).|observer:${SUBJ('spender')} può prendere {owned|true:${DA('owner')}|false:dall’account del mittente} fino all’importo di ciascuna autorizzazione qui sopra ({above} token).}`,
		MayControl: `{@who|signer:{hasOwner|true:Quando ${OBJ('owner')} ne avrà ceduto il controllo, ${OBJ('controller')} potrà controllare {hasT|true:{t}|false:il tuo account} da quel momento in poi{hasControl|true:: {control}|false:}.|false:${SUBJ('controller')} potrà controllare {hasT|true:{t}|false:il tuo account} da quel momento in poi{hasControl|true:: {control}|false:}.}|observer:{hasOwner|true:Quando ${OBJ('owner')} ne avrà ceduto il controllo, ${OBJ('controller')} potrà controllare {hasT|true:{t}|false:l’account del mittente} da quel momento in poi{hasControl|true:: {control}|false:}.|false:${SUBJ('controller')} potrà controllare {hasT|true:{t}|false:l’account del mittente} da quel momento in poi{hasControl|true:: {control}|false:}.}}`,
		MayActAsDelegate: `{@who|signer:${SUBJ('controller')} potrà agire per conto {hasWhose|true:${DI('whose')}|false:tuo}{hasWhere|true: ${SU('where')}|false:} da quel momento in poi.|observer:${SUBJ('controller')} potrà agire per conto {hasWhose|true:${DI('whose')}|false:del mittente}{hasWhere|true: ${SU('where')}|false:} da quel momento in poi.}`,
		MayRunAsAccount: `{@who|signer:{called|true:Quando viene eseguito, il codice all’indirizzo {code} agisce come se fosse {hasOwner|true:${OBJ('owner')}|false:il tuo account}: può fare tutto ciò che può fare quell’account, compreso spostare tutto ciò che contiene.|false:Il codice all’indirizzo {code} può agire come se fosse {hasOwner|true:${OBJ('owner')}|false:il tuo account}: può fare tutto ciò che può fare quell’account, compreso spostare tutto ciò che contiene.}|observer:{called|true:Quando viene eseguito, il codice all’indirizzo {code} agisce come se fosse {hasOwner|true:${OBJ('owner')}|false:l’account del mittente}: può fare tutto ciò che può fare quell’account, compreso spostare tutto ciò che contiene.|false:Il codice all’indirizzo {code} può agire come se fosse {hasOwner|true:${OBJ('owner')}|false:l’account del mittente}: può fare tutto ciò che può fare quell’account, compreso spostare tutto ciò che contiene.}}`,
		MayFill:
			'{hasUntil|true:Fino al giorno {until} questo ordine|false:Questo ordine} può essere eseguito{hasVia|true: tramite {via}|false:}{hasGives|true:; eseguirlo preleva {gives}|false:}.',
		MayUseSignature: `{@who|signer:{hasSigner|true:La firma ${DI('signer')}|false:La tua firma} può essere usata in seguito.|observer:{hasSigner|true:La firma ${DI('signer')}|false:La firma del mittente} può essere usata in seguito.}`,
		MayMoveEveryToken:
			'{@who|signer:{operator^} può spostare ogni token {collection} che {hasOwner|true:{owner} detiene|false:il tuo account detiene}, compresi quelli ricevuti in seguito, finché l’approvazione non viene revocata.|observer:{operator^} può spostare ogni token {collection} che {hasOwner|true:{owner} detiene|false:l’account del mittente detiene}, compresi quelli ricevuti in seguito, finché l’approvazione non viene revocata.}',
		MayTransferWithSignature: `{by|payee:Solo il destinatario {caller} può usarla per spostare|caller:Solo {caller} può usarla per spostare|other:Chiunque abbia questa firma può spostare} {hasWhat|true:{what}|false:i token}{hasOwner|true: ${DA('owner')}|false:} ${A('to')}{hasFrom|true: dopo il giorno {from}|false:}{never|true:|false: prima del giorno {until}}, una sola volta{never|true: (non scade mai)|false:}.`
	},
	listNames: {
		'OFAC sanctions': 'Sanzioni OFAC',
		'Safe deployments': 'Contratti ufficiali di Safe',
		'Uniswap deployments': 'Contratti ufficiali di Uniswap'
	}
} satisfies BriefTemplates;

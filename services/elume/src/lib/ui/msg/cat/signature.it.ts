/**
 * Messaggi del core, firme: ciò che una firma non determina, nonce, domini, Safe, ordini Seaport,
 * autorizzazioni di spesa Permit2. Confluisce in `IT` (`../it.ts`). Una data (`{until}`, `{at}`)
 * segue «il giorno» («fino al giorno {until}»), così nessun articolo dipende dal numero.
 */
import type { MsgKey, Template } from '../types.ts';

const LIBRARY = (what: string) =>
	`Il codice della destinazione è {name} (il suo hash è quello pubblicato da safe-deployments): una libreria che Safe pubblica per essere chiamata con DELEGATECALL, che ${what}. Viene eseguita come il Safe, quindi ciò che fa lo fa il Safe stesso.`;

export const IT_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Non è un JSON valido.',
	SigWhoSignsIt:
		'La richiesta non indica il suo firmatario, quindi qui non è determinato se il firmatario sia chi possiede i token o l’ordine, né se i proventi vadano al firmatario.',
	SigNoPracticalDeadline:
		'La firma si può presentare in qualsiasi momento, finché il suo nonce non viene usato.',
	SigWhichTokenThisIs:
		'Nome, simbolo e decimali non vengono letti qui; gli importi sono in unità grezze.',
	SigWhetherTheNonceIsCurrent:
		'La firma è utilizzabile solo finché il nonce del proprietario presso il token è uguale a quello firmato; qui non viene letto.',
	SigWhoTheSpenderIs:
		'Qui non si controlla se l’indirizzo autorizzato sia un contratto noto o l’account di qualcuno.',
	SigNoPracticalDeadline2:
		'L’autorizzazione si può presentare in qualsiasi momento, finché non viene usata o annullata.',
	SigWhetherTheTokenHonoursThis:
		'Se il contratto all’indirizzo di verifica implementi EIP-3009 come da specifica lo decide il suo codice.',
	SigDataMayBeAHash:
		'Il messaggio interno è di 32 byte: potrebbe essere l’hash di qualsiasi cosa (una transazione, un altro messaggio), che la richiesta non mostra.',
	SigWhatTheInnerMessageIs:
		'I suoi byte sono mostrati sopra; il loro significato è quello che gli dà chi fa la richiesta, e qui non viene interpretato.',
	SigNoDeadline:
		'Scadenza 0: la firma si può presentare in qualsiasi momento, finché il suo nonce non viene usato.',
	SigWhichTokenThisIs2: 'Nome e simbolo non vengono letti qui.',
	SigWhetherTheNonceIsCurrent2: 'Il nonce del detentore presso il token non viene letto qui.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 può spostare un token solo se il firmatario ha autorizzato Permit2 su quel token (un’autorizzazione di spesa ERC-20); qui non viene letto.',
	SigWhetherTheNoncesAreCurrent:
		'Ogni nonce firmato deve essere uguale al nonce attuale di Permit2 per questo proprietario, questo token e questo indirizzo autorizzato; qui non viene letto.',
	SigWhichTokensTheseAre:
		'Nomi, simboli e decimali non vengono letti qui; gli importi sono in unità grezze.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 può spostare un token solo se il firmatario ha autorizzato Permit2 su quel token; qui non viene letto.',
	SigWhetherTheNonceIsUnused:
		'I nonce di Permit2 sono monouso, in qualsiasi ordine; qui non si legge se questo sia già stato usato.',
	SigNothingGuaranteedInReturn:
		'Ogni importo che il firmatario deve ricevere ha un minimo di 0: un’esecuzione può non pagare nulla al firmatario.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 può spostare un token solo se chi scambia ha autorizzato Permit2 su quel token; qui non viene letto.',
	SigWhoOwnsTheSafe:
		'Qui non si legge se il firmatario sia un proprietario, né la soglia del Safe.',
	SigWhetherTheNonceIsCurrent3:
		'Il nonce attuale del Safe non viene letto qui; un nonce futuro resta utilizzabile in seguito.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'Il codice eseguito con DELEGATECALL agisce come il Safe stesso. La simulazione lo esegue una volta, sullo stato di un blocco; che cosa faccia quel codice in altri stati, o in seguito attraverso ciò che ha cambiato, non è noto.',
	SigNothingComesBackToTheOfferer:
		'Nessun elemento della contropartita viene pagato a chi crea l’ordine: chi esegue l’ordine prende gli elementi offerti, e qualsiasi pagamento va ad altri.',
	SigWhatTheItemsAreWorth:
		'Qui i prezzi non sono noti: confronta ciò che l’ordine dà con ciò che torna a chi lo crea.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Un elemento a criteri corrisponde a qualsiasi id sotto una radice di Merkle (o a qualsiasi id, se la radice è 0); quali id copra non è determinato qui.',
	SigWhetherTheCounterIsCurrent:
		'Il contatore di chi crea l’ordine presso Seaport non viene letto qui; aumentarlo annulla l’ordine.',
	SigWhetherTheItemsCanMove:
		'Seaport (o il conduit) può spostare ogni token offerto solo se chi crea l’ordine lo ha autorizzato su quel token; qui non viene letto.',
	SigWhatTheAppDataSays:
		'Il campo appData è l’hash di un documento conservato fuori dalla blockchain; il documento può contenere hook eseguiti attorno al regolamento e una commissione partner. Ciò che dice si legge solo da un documento il cui hash, calcolato qui, è quello firmato (vedi la sezione app data).',
	SigWhetherTheTokensCanMove:
		'Il regolamento richiede che il proprietario abbia autorizzato il vault relayer di CoW Protocol sul token venduto; qui non viene letto.',
	SigTheOrderNeverExpires: 'I maker traits dell’ordine non impostano una scadenza.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'L’ordine contiene un’estensione o chiamate di interazione (vincolate al suo salt); che cosa facciano non viene interpretato qui.',
	SigWhetherTheTokensCanMove2:
		'Il router può spostare l’asset che l’ordine vende (maker asset) solo se chi crea l’ordine lo ha autorizzato; qui non viene letto.',
	UnlimitedPermit2Allowance:
		'{spender} potrebbe trasferire tutto ciò che il firmatario detiene del token {token}, finché l’autorizzazione non scade.',
	AllowanceLastsUntil:
		'{until|TimeAt:L’autorizzazione per il token {token} resta valida fino al giorno {until}.|TimeLargestDate:L’autorizzazione per il token {token} resta valida fino al giorno {until}.|TimeNeverInPractice:L’autorizzazione per il token {token} resta valida fino al giorno {until}.|TimeNeverLargest:L’autorizzazione per il token {token} non scade. Scadenza: {until}.|other:Scadenza dell’autorizzazione per il token {token}: {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} potrebbe trasferire tutti i token del proprietario, ora e in futuro.',
	SpenderCouldTakeAllHolders:
		'{spender} potrebbe trasferire tutti i token del detentore, ora e in futuro.',
	DelegatecallRunsAsSafe:
		'Il codice all’indirizzo {to} verrebbe eseguito come il Safe stesso, con pieno controllo dello storage e degli asset del Safe.',
	DelegatecallReadsAsTokenCall:
		'I dati della chiamata sono quelli di {name}, che si legge come una normale chiamata a un token, ma con DELEGATECALL viene eseguito il codice di {to}, come se fosse il Safe: qualunque cosa faccia quel codice con il nome {name}, può riscrivere lo storage del Safe (i proprietari, l’implementazione) o spostarne gli asset.',
	ChangesTheSafeItself:
		'La transazione chiama {name} del Safe stesso: cambia chi controlla il Safe o che cosa può agire per suo conto.',
	OneOwnerAlone:
		'La chiamata imposta a 1 la soglia del Safe: da quel momento basta un qualsiasi proprietario, da solo, per eseguire qualsiasi transazione dal Safe.',
	OneOwnerAloneAdded:
		'La chiamata imposta a 1 la soglia del Safe: da quel momento basta un qualsiasi proprietario, compreso quello che la chiamata aggiunge ({added}), per eseguire da solo qualsiasi transazione dal Safe.',
	TokenSymbolDecimals: '{symbol}, {decimals} decimali',
	TokenSymbolNoDecimals: '{symbol} (decimali non indicati)',
	TokenNoSymbolDecimals: 'simbolo non indicato, {decimals} decimali',
	TokenAnswersNeither: 'non risponde né a symbol() né a decimals(): forse non è un token',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'senza limite',
	RawUnitsParen: '{n} (unità grezze)',
	AmountAtBlock: '{amount} al blocco {block}',
	SignedIsWholeBalance:
		'l’importo firmato è pari all’intero saldo del pagatore per questo token, al blocco {block}',
	BalanceUndetermined: 'non determinato: il token non risponde a balanceOf',
	AuthorizationStateUnused:
		'non usata al blocco {block}: authorizationState è false, quindi il token la accetterebbe una volta',
	AuthorizationStateUsed:
		'authorizationState è true al blocco {block}: questo nonce è stato usato o annullato, quindi il token non accetta più questa firma.',
	AuthorizationStateUnanswered:
		'Il contratto non risponde ad authorizationState(authorizer, nonce): non è determinato se questa autorizzazione sia stata usata, e il contratto potrebbe non implementare EIP-3009.',
	TokenNonceCurrent: 'attuale: {nonce} è il prossimo che il token si aspetta',
	TokenNonceUsed:
		'Il token si aspetta il nonce {nonce}; il nonce {signed} di questa firma è già stato usato, quindi la firma non si può più presentare.',
	TokenNonceLater:
		'Il token si aspetta il nonce {nonce}; questa firma (nonce {signed}) diventa utilizzabile solo dopo che saranno stati usati i precedenti.',
	TokenNonceUnanswered:
		'Il contratto non risponde a nonces(owner): potrebbe non implementare questa firma Permit.',
	DomainMatches:
		'corrisponde a {getter} del contratto stesso: il dominio che la richiesta firma è quello che questo contratto controlla (se la firma sia legata a una rete dipende dal dominio stesso, indicato sopra)',
	DomainDiffers:
		'Il valore di {getter} del contratto è {theirs}, non {computed}, quello calcolato dalla richiesta: una firma su questa richiesta lì non risulterebbe valida (nome, versione, rete o contratto sono diversi).',
	DomainUnanswered: 'Il contratto non risponde a {getter}.',
	Permit2NotApproved:
		'Il firmatario non ha autorizzato Permit2 sul token {token}: finché non viene inviata un’autorizzazione a favore di Permit2 su quel token, la firma non può spostarlo.',
	NonceCurrent: 'attuale: {nonce}',
	NonceUnused: 'non usato',
	Permit2NonceUsed:
		'{who^} si aspetta il nonce {nonce} per questo token e questo indirizzo autorizzato; il nonce firmato {signed} non si può più usare.',
	Permit2NonceLater:
		'{who^} si aspetta il nonce {nonce}; il nonce firmato {signed} non è ancora utilizzabile.',
	Permit2NonceMarkedUsed:
		'{who^} ha segnato come usato il nonce di questa firma: non si può più usare.',
	SignerNotSafeOwner: '{signer} non è tra i proprietari del Safe: il Safe non conta questa firma.',
	NoGetOwners: 'Il contratto di verifica non risponde a getOwners().',
	SafeThresholdNeeded: '{n|one:serve {n} firma|many:servono {n} firme|other:servono {n} firme}',
	SafeNonceCurrent: 'attuale: {nonce}, la prossima transazione da eseguire',
	SafeNonceAlreadyUsed:
		'Il nonce del Safe è {nonce}: una transazione con nonce {signed} è già stata eseguita, quindi questa non può più essere eseguita.',
	SafeNonceLater:
		'Il nonce del Safe è {nonce}: questa transazione (nonce {signed}) si può eseguire solo dopo quelle che la precedono.',
	NftNotOfferers:
		'{collection} #{id} appartiene a {owner}, non a chi crea l’ordine: l’ordine non può essere eseguito finché è così.',
	OperatorMayMoveItems:
		'{operator} può spostare gli elementi di questa collezione che appartengono a chi crea l’ordine',
	OperatorNotApproved:
		'Chi crea l’ordine non ha autorizzato {operator} sulla collezione {collection}: gli elementi offerti non possono essere spostati finché non lo fa, quindi l’ordine, così com’è, non può essere eseguito.',
	OperatorUnanswered:
		'La collezione {collection} non risponde a isApprovedForAll: non si sa se gli elementi possano essere spostati.',
	SeaportCancelled:
		'Il contatore di chi crea l’ordine è {counter}, non il valore firmato {signed}: Seaport non accetta più questo ordine.',
	NoGetCounter: 'Il contratto di verifica non risponde a getCounter().',
	PartyNoCode: '{address}: nessun codice al blocco {block}',
	PartyNoCodeSigner: '{address}: nessun codice al blocco {block} (il firmatario)',
	PartyDelegated: '{address}: un account delegato (EIP-7702) a {delegate}',
	PartyContract: '{address}: un contratto ({bytes} byte di codice)',
	CodeIsPublishedHere:
		'{name}: il suo codice è quello di {kind} come è stato pubblicato ({address}), e questo è proprio quell’indirizzo',
	CodeIsPublishedElsewhere:
		'{name}: il suo codice è quello di {kind} come è stato pubblicato ({address}), creato di nuovo qui',
	DeadlineInDays:
		'circa {days|one:{days} giorno|many:{days} giorni|other:{days} giorni} dopo l’orario del blocco {block} ({time}), letto sulla blockchain',
	DeadlineUnderADay:
		'meno di un giorno dopo l’orario del blocco {block} ({time}), letto sulla blockchain',
	WhatIsSignedUndetermined:
		'Non determinato: l’esportazione non dice quale Safe su quale rete ({fields} non indicati), e il digest che i proprietari firmano è calcolato su entrambi.',
	FieldsNotSigned:
		'{fields} {n|one:è un campo che nessun tipo dichiara, quindi non fa parte di ciò che si firma, anche se una pagina potrebbe mostrarlo|many:sono campi che nessun tipo dichiara, quindi non fanno parte di ciò che si firma, anche se una pagina potrebbe mostrarli|other:sono campi che nessun tipo dichiara, quindi non fanno parte di ciò che si firma, anche se una pagina potrebbe mostrarli}.',
	FormatNotRecognized:
		'Che cosa permetta questa firma lo decide il codice all’indirizzo {contract}: i campi del messaggio sono mostrati sopra, ma qui il loro significato non viene interpretato.',
	FormatNotRecognizedNoContract:
		'Che cosa permetta questa firma lo decide il codice del contratto che la controlla: i campi del messaggio sono mostrati sopra, ma qui il loro significato non viene interpretato.',
	DomainNoChainId:
		'Il dominio non ha chainId, quindi la stessa firma è valida su ogni rete in cui il contratto di verifica accetta questo dominio.',
	DomainChainNotSigned:
		'Il dominio indica una rete, ma il suo tipo non include chainId, quindi la rete non fa parte di ciò che si firma: la stessa firma è valida su ogni rete in cui il contratto di verifica accetta questo dominio.',
	OrderBuysPaidElsewhere: 'Ciò che l’ordine compra va a {receiver}, non al firmatario.',
	OrderReceivesPaidElsewhere: 'Ciò che l’ordine riceve va a {receiver}, non al firmatario.',
	LibraryMultiSendCallOnly: LIBRARY(
		'esegue le chiamate del gruppo una dopo l’altra, ciascuna dal Safe, e rifiuta l’intero gruppo se una di esse è una DELEGATECALL'
	),
	LibraryMultiSend: LIBRARY('esegue le chiamate del gruppo una dopo l’altra, ciascuna dal Safe'),
	LibrarySignMessageLib: LIBRARY(
		'segna un messaggio come firmato dal Safe (per i controlli EIP-1271), nello storage del Safe'
	),
	LibraryCreateCall: LIBRARY('crea un contratto, con il Safe come creatore'),
	LibrarySafeMigration: LIBRARY(
		'passa il Safe a un altro singleton Safe pubblicato e può impostarne il fallback handler'
	),
	LibrarySafeToL2Migration: LIBRARY('passa il Safe alla versione L2 del suo singleton'),
	LibraryWithBatch:
		'{library} Il gruppo contiene {n|one:{n} chiamata, che non è una DELEGATECALL; la simulazione mostra che cosa fa|many:{n} chiamate, nessuna delle quali è una DELEGATECALL; la simulazione mostra che cosa fanno|other:{n} chiamate, nessuna delle quali è una DELEGATECALL; la simulazione mostra che cosa fanno}.',
	UnlimitedPermit2Expired:
		'La firma concede un’autorizzazione di spesa senza limite per il token {token}, ma quell’autorizzazione è scaduta il giorno {at}, prima del blocco letto: nessuno può trasferire nulla con essa.',
	GrantHolds: '{meaning} Questo vale se {rests}.',
	GrantMeansPermit:
		'Chiunque abbia questa firma può presentarla al token. Così l’autorizzazione di spesa di {spender} sui token di {owner} viene impostata a {unlimited|true:un importo senza limite|false:{amount} (unità grezze)} (al posto di qualsiasi autorizzazione di spesa attuale), e l’indirizzo autorizzato può poi trasferire fino a quell’importo, in qualsiasi momento: l’autorizzazione di spesa in sé non scade, la scadenza limita solo il momento in cui la firma si può presentare.',
	GrantMeansTransferAuth:
		'{receive|true:Solo {to} (il destinatario, in quanto chiamante di receiveWithAuthorization) può presentare questa firma al token|false:Chiunque abbia questa firma può presentarla al token}, che allora sposta {unlimited|true:un importo senza limite|false:{amount} (unità grezze)} di quel token da {from} a {to}, una sola volta: dopo di che il nonce risulta usato. Si può presentare solo dopo l’orario “Utilizzabile dopo” e prima dell’orario “Utilizzabile prima di”.',
	GrantMeansSafeMessage:
		'Quando questo messaggio è firmato da tanti proprietari del Safe {safe|GrantNotNamed:(indirizzo non indicato)|other:all’indirizzo {safe}} quanti ne richiede la sua soglia, il Safe, interrogato con isValidSignature (ERC-1271), risponde che il messaggio interno è firmato dal Safe: qualsiasi contratto che accetti la firma del Safe su quel messaggio agisce poi di conseguenza. Il messaggio interno non dice che cosa significhi.',
	GrantMeansAuthority:
		'Chiunque abbia questa firma può presentarla {at|GrantNotNamed:a un contratto non indicato|other:al contratto {at}} ({function}), che allora permette a {who} di agire per conto {signer|true:del firmatario|false:di {owner}} su quel contratto: {scope}',
	GrantMeansAuthorityRevoked:
		'Chiunque abbia questa firma può presentarla {at|GrantNotNamed:a un contratto non indicato|other:al contratto {at}} ({function}), che allora toglie a {who} il diritto di agire per conto {signer|true:del firmatario|false:di {owner}} su quel contratto.',
	ScopeComet:
		'in Compound III (Comet; allowBySig si trova nella sua estensione CometExt) un gestore (manager) può prelevare e trasferire l’asset base e il collaterale dell’account, e prendere in prestito a carico dell’account (hasPermission di Comet).',
	ScopeMorpho:
		'in Morpho Blue un indirizzo autorizzato può prelevare asset, prendere in prestito e prelevare collaterale per conto dell’account (_isSenderAuthorized di Morpho).',
	ScopeAave:
		'in Aave V3 il delegato può prendere in prestito sul credito del delegante, fino all’importo firmato (delega di credito): il debito è del delegante.',
	GrantMeansCancelAuth:
		'Chiunque abbia questa firma può presentarla al token, che allora segna come usata l’autorizzazione di {authorizer} con questo nonce: non si può più presentare.',
	GrantMeansDaiAllowed:
		'Chiunque abbia questa firma può presentarla al token. Così l’autorizzazione di spesa di {spender} sui token di {holder} viene impostata al valore massimo di uint256 (senza limite), che l’indirizzo autorizzato può usare in qualsiasi momento.',
	GrantMeansDaiRevoked:
		'Chiunque abbia questa firma può presentarla per impostare a 0 l’autorizzazione di spesa di {spender} sui token di {holder}.',
	GrantMeansPermit2Allowance:
		'Chiunque abbia questa firma può presentarla a Permit2 fino alla scadenza della firma. Permit2 permette allora a {spender} di trasferire dal firmatario, tramite Permit2, {unlimited|true:un importo senza limite|false:fino a {amount} (unità grezze)} del token {token}, finché l’autorizzazione di spesa non scade; ogni trasferimento la riduce{largest|true:, ma un’autorizzazione senza limite non viene mai ridotta|false:}.',
	GrantMeansPermit2Transfer:
		'Solo {spender} può usare questa firma, una sola volta e fino alla scadenza, per trasferire {unlimited|true:un importo senza limite|false:fino a {amount} (unità grezze)} del token {token} dal firmatario a un indirizzo scelto da {spender}: il destinatario non fa parte di ciò che si firma.',
	GrantMeansUniswapXRejected:
		'Il reactor rifiuta questo ordine così come è firmato: {reasons}. Non può usare questa firma, quindi con essa non viene trasferito nulla.',
	GrantMeansUniswapX:
		'Fino alla scadenza dell’ordine, un esecutore può farlo eseguire al reactor, una sola volta: il reactor preleva tramite Permit2 {unlimited|true:un importo senza limite|false:fino a {amount} (unità grezze)} del token {token} da {swapper} e lo consegna all’esecutore, {pays|UniswapXPaysNothing:che non deve pagare nulla in cambio (l’ordine non ha output)|other:che nella stessa transazione deve pagare {pays}}; se anche un solo output risulta inferiore, l’intera esecuzione fallisce (revert). Entro questi limiti, gli importi dipendono da quando l’ordine viene eseguito{cosigner|true: e dal cofirmatario|false:}.',
	UniswapXPays:
		'{unlimited|true:un importo senza limite|false:almeno {amount} (unità grezze)} del token {token} a {to}',
	UniswapXPaysNothing: 'nulla (l’ordine non ha output)',
	UxRejectInputAbove:
		'l’importo iniziale dell’input dell’ordine è superiore a quello finale (IncorrectAmounts)',
	UxRejectOutputBelow:
		'l’importo iniziale di un output è inferiore a quello finale (IncorrectAmounts)',
	UxRejectBothDecay:
		'sia l’input dell’ordine sia uno dei suoi output sono soggetti a decadimento (InputAndOutputDecay)',
	UxRejectEndBeforeStart:
		'il decadimento dell’ordine finisce prima di iniziare (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'la scadenza dell’ordine viene prima della fine del decadimento (DeadlineBeforeEndTime)',
	UxRejectCurve: 'una curva di decadimento ha più di 16 punti (InvalidDecayCurve)',
	UxRejectReactor:
		'l’ordine indica come reactor {reactor}, non l’indirizzo autorizzato (InvalidReactor)',
	UxRejectToken:
		'il trasferimento firmato riguarda il token {signed}, non il token in input dell’ordine ({input})',
	UxRejectAmount:
		'il trasferimento firmato arriva fino a {signed} (unità grezze), non fino all’input massimo dell’ordine ({input})',
	UxRejectNonce: 'il nonce firmato non è quello dell’ordine',
	UxRejectDeadline: 'la scadenza firmata non è quella dell’ordine',
	UxRejectedNotFillable:
		'{reasons^}. Ciò che l’ordine mostra non è ciò che si può eseguire: il reactor costruisce il trasferimento a partire dall’ordine e lo controlla, quindi questa firma non si può usare per questo ordine.',
	GrantMeansSafeTx:
		'Questa firma è l’approvazione, da parte di un proprietario, di questa precisa transazione (questo nonce). Quando abbastanza proprietari l’hanno approvata (la soglia del Safe), chiunque può eseguirla, e il Safe {delegate|true:esegue una DELEGATECALL a {to}|false:chiama {to}}{data|true: con i dati mostrati sopra|false:}{paid|true:, poi paga a {receiver} un rimborso del gas: {refund}|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:Chi crea l’ordine|false:La zona stessa}, o chiunque sia approvato dalla zona {zone}, può eseguire l’ordine finché è valido (un ordine con restrizioni, come Seaport definisce FULL_RESTRICTED e PARTIAL_RESTRICTED) e riceve da chi crea l’ordine ogni elemento offerto, a condizione che ogni elemento della contropartita sia pagato al suo destinatario nella stessa esecuzione.',
	GrantMeansSeaportOpen:
		'Chi esegue l’ordine finché è valido (chiunque: il tipo di ordine non lo limita) riceve da chi crea l’ordine ogni elemento offerto, a condizione che ogni elemento della contropartita sia pagato al suo destinatario nella stessa esecuzione.',
	GrantMeansCowSell:
		'I solver possono regolare questo ordine finché non scade: vendono fino a {sell_amount} (unità grezze) del token {sell} (più una commissione fino a {fee}) in cambio di almeno {buy_amount} (unità grezze) del token {buy}, che vanno {owner|true:al proprietario dell’ordine|false:a {to}}.',
	GrantMeansCowBuy:
		'I solver possono regolare questo ordine finché non scade: comprano esattamente {buy_amount} (unità grezze) del token {buy}, che vanno {owner|true:al proprietario dell’ordine|false:a {to}}, in cambio di al massimo {sell_amount} (unità grezze) del token {sell} (più una commissione fino a {fee}).',
	GrantMeansCowKindUnknown:
		'Il tipo dell’ordine è {kind}, né sell né buy: il contratto di regolamento lo rifiuta.',
	GrantMeansOneInchExtension:
		'Chi può eseguire l’ordine (vedi sopra) può, finché l’ordine non scade, prendere l’asset di chi crea l’ordine dando in cambio il proprio; l’ordine ha un’estensione, che può cambiare gli importi, quindi il tasso firmato non è un limite (vedi sotto).',
	GrantMeansOneInch:
		'Chi può eseguire l’ordine (vedi sopra) può, finché l’ordine non scade, prendere l’asset di chi crea l’ordine dando in cambio il proprio, al tasso firmato; le esecuzioni parziali prendono una parte proporzionale, a meno che l’ordine non le vieti.',
	RestsEip2612: 'il token implementa EIP-2612 come da specifica',
	RestsEip3009: 'il token implementa EIP-3009 come da specifica',
	RestsSafeFallbackHandler:
		'il fallback handler del Safe è il CompatibilityFallbackHandler così come Safe lo pubblica',
	RestsPublishedSource: 'il contratto lo implementa così come fa il suo codice sorgente pubblicato',
	RestsDaiPermit:
		'il token implementa il permit di DAI (allowed: il valore massimo di uint256, altrimenti 0; expiry 0: nessuna scadenza)',
	RestsPermit2Allowance:
		'il contratto di verifica è Permit2, così come è stato pubblicato (AllowanceTransfer)',
	RestsPermit2Signature:
		'il contratto di verifica è Permit2, così come è stato pubblicato (SignatureTransfer)',
	RestsNotPermit2:
		'il contratto di verifica si comporta come Permit2, ma qui non è così (vedi i rischi)',
	RestsUniswapX:
		'l’indirizzo autorizzato è il reactor {reactor} di UniswapX, così come è stato pubblicato, all’indirizzo che UniswapX elenca per la rete con chain ID {chain} (lista di Elume; che il codice a quell’indirizzo sia questo reactor non è controllato qui){canonical|true:|false:, e il contratto di verifica si comporta come Permit2, ma qui non è così (vedi i rischi)}',
	RestsSafeVersion:
		'il Safe all’indirizzo di verifica è un Safe 1.1.1 o successivo, così come è stato pubblicato',
	RestsSeaport: 'il contratto di verifica è Seaport, così come è stato pubblicato',
	RestsNotSeaport:
		'il contratto di verifica si comporta come Seaport, ma qui non è così (vedi i rischi)',
	RestsCow:
		'il contratto di verifica è il contratto di regolamento di CoW Protocol, così come è stato pubblicato (GPv2Order)',
	RestsNotCow:
		'il contratto di verifica si comporta come il contratto di regolamento di CoW Protocol, ma qui non è così (vedi i rischi)',
	RestsOneInch:
		'il contratto di verifica è il router di 1inch e i maker traits dell’ordine sono disposti come indica la MakerTraitsLib pubblicata dal protocollo (ricavato dal suo codice sorgente, non confrontato con il codice sulla blockchain)',
	RestsNotOneInch:
		'il contratto di verifica si comporta come il router di 1inch, ma qui non è così (vedi i rischi)',
	OrderPaysTheOfferer:
		'In cambio {n|one:dell’elemento|many:di {n} elementi|other:di {n} elementi} che cede, l’ordine paga all’autore {back}, come firmato. Qui i prezzi non sono noti: confronta il valore di questi elementi con questo importo.',
	SigDeadlineFarOff:
		'La scadenza della firma è {time}: fino ad allora può essere inviata in qualsiasi momento, finché il suo nonce non viene usato.',
	CancelPermitNonce:
		'Finché non viene inviata, questa firma resta utilizzabile fino alla scadenza. Portare l’autorizzazione a 0 non la annulla: lascia com’è il nonce di permit del proprietario, e la firma si può ancora inviare dopo. La annulla solo consumare quel nonce: inviare un altro permit del proprietario con lo stesso nonce (né EIP-2612 né DAI definiscono una funzione che annulli un permit).',
	CancelPermit2Allowance:
		'Finché non viene inviata, questa firma resta utilizzabile fino alla scadenza. Revocare l’autorizzazione Permit2 (approve a 0, o lockdown) non la annulla: nessuno dei due cambia il nonce per cui è firmata, e inviarla dopo reimposta l’autorizzazione. {function} di Permit2, inviata dall’account del firmatario, la annulla facendo avanzare quel nonce.',
	CancelPermit2Unordered:
		'Finché non viene usata, questa firma resta utilizzabile fino alla scadenza, qualunque autorizzazione venga revocata. {function} di Permit2, inviata dall’account del firmatario, la annulla segnando il suo nonce come usato.',
	SafeModuleActsAlone:
		'La chiamata abilita {module} come modulo del Safe: da quel momento questo indirizzo può eseguire qualsiasi transazione dal Safe (execTransactionFromModule), spostando tutto ciò che detiene, senza la firma di alcun proprietario, finché il modulo non viene disabilitato.',
	UxEveryOutputToOthers: 'Ogni output paga un altro indirizzo, nessuno il firmatario: {outputs}.',
	UxOutputTo: 'almeno {amount} del token {token} a {to}',
	FormatNotContractDetail:
		'Il messaggio ha il formato di {what}, ma il suo dominio indica {at}, non il contratto canonico di {what}. Solo il codice a {at} decide che cosa fa lì questa firma.',
	RecipientNotSigned: 'Lo spender ({spender}) decide dove vanno i token quando usa la firma.',
	WitnessSigned: 'tipo {kind}, mostrato nel messaggio sopra',
	WitnessNotInterpreted:
		'Il witness ({kind}) viene firmato insieme al trasferimento; ciò a cui impegna (un ordine, i suoi output, i destinatari) lo decide il codice dello spender e qui non viene interpretato.'
} satisfies Partial<Record<MsgKey, Template>>;

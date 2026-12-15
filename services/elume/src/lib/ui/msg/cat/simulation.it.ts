/**
 * I messaggi del core, simulazione: il modello italiano di ogni id. Confluisce in `IT` (`../it.ts`),
 * il cui `satisfies Templates` garantisce che ogni id sia scritto. Le frasi parlano di ciò che la
 * simulazione esegue e legge, mai di sicurezza; un valore citato ({rpc}, {by}) arriva con il suo
 * articolo, quindi sta dopo «secondo», dopo i due punti o come soggetto.
 */
import type { MsgKey, Template } from '../types.ts';

export const IT_SIMULATION = {
	RunOutcomeReverts: 'fallisce (revert): {reason}',
	RunOutcomeHalts: 'si interrompe ({reason}) e consuma tutto il gas',
	RunOutcomeRefused: 'viene rifiutata prima dell’esecuzione: {reason}',
	RunOutcomeApproximated: '{outcome} (nell’approssimazione)',
	ThroughEntryPointSucceeds:
		'handleOps la esegue: la validazione viene superata (quella dell’account e quella dell’eventuale paymaster, con le firme dell’operazione stessa) e la chiamata dell’account va a buon fine',
	ThroughEntryPointReverts:
		'handleOps la esegue: la validazione viene superata, ma la chiamata dell’account fallisce (revert)',
	ThroughEntryPointRevertsBecause:
		'handleOps la esegue: la validazione viene superata, ma la chiamata dell’account fallisce (revert): {reason}',
	OperationCallFails:
		'L’operazione supera la validazione dell’EntryPoint, quindi viene inclusa e paga le sue commissioni, ma la chiamata dell’account fallisce (revert): i suoi effetti vengono annullati.',
	OperationCallFailsBecause:
		'L’operazione supera la validazione dell’EntryPoint, quindi viene inclusa e paga le sue commissioni, ma la chiamata dell’account fallisce ({reason}): i suoi effetti vengono annullati.',
	ValidationFailsHere:
		'qui non viene superata: {why}. Come approssimazione, la chiamata dell’account qui sotto viene eseguita comunque, senza validazione (in questa simulazione una validazione può non essere superata perché manca ciò che fornisce il bundler: un paymaster, dei fondi, un aggregatore)',
	CallArgs: '{signature}: {args}',
	ArgIs: '{name} = {value}',
	ArgArrayItems: '{n|=0:vuoto|one:{n} elemento|many:{n} elementi|other:{n} elementi}',
	SimBlockUnread: 'non è stato possibile leggere il blocco {block}: {why}',
	SimLatestBlockUnread: 'non è stato possibile leggere l’ultimo blocco: {why}',
	SimTheBlockUnread: 'non è stato possibile leggere il blocco: {why}',
	SimParentBlockUnread: 'non è stato possibile leggere il blocco padre: {why}',
	SimNotRun: 'non eseguita',
	SimTooManyRounds:
		'dopo {n|one:{n} ciclo|many:{n} cicli|other:{n} cicli} di lettura servivano ancora altri dati di stato, quindi è incompleta; le chiamate coinvolgono troppi dati di stato per poterle simulare qui',
	SimTooManyReads:
		'servono più di {n} letture dello stato, quindi è incompleta; è troppo da simulare qui',
	RpcAnsweredNotJson: '{method} ha risposto con qualcosa che non è JSON',
	RpcAnsweredNull: '{method} ha risposto null: il nodo non ha questo dato',
	FieldNotHexQuantity: '{what^} non è una quantità esadecimale',
	FieldTooLarge: '{what^} è troppo grande',
	FieldNotNBytes: '{what^} non è di {n} byte',
	SimCodeNotHex: 'il codice non è esadecimale',
	SimStorageWordTooLong: 'una parola di storage supera i 32 byte',
	SimBlockHashOutOfRange: 'il blocco {block} è fuori dai 256 blocchi che BLOCKHASH può leggere',
	SimAncestorNotChained: 'un blocco antenato non si collega al blocco fissato',
	TraceNotAddress: 'nella traccia, il valore {key} non è un indirizzo',
	TraceNotHex: 'nella traccia, il valore {v} non è esadecimale',
	TraceLongerThanWord: 'nella traccia, il valore {v} supera la lunghezza di una parola',
	TraceNonceNotCount: 'un nonce nella traccia non è un conteggio',
	TraceCodeNotHex: 'il codice nella traccia non è esadecimale',
	TraceStorageNotString: 'un valore di storage nella traccia non è una stringa',
	TraceTxIndex: 'transazione {k}',
	TraceTxIndexHash: 'transazione {k} ({hash})',
	TraceTxNotTraced: '{tx}: il nodo non è riuscito a ottenerne la traccia ({err})',
	TraceNotPrestateDiff: '{tx}: la traccia non è una differenza di stato iniziale (prestate diff)',
	TraceInconsistentAccount:
		'la traccia non è coerente ({tx}): l’account {key} parte da uno stato diverso da quello lasciato dalle transazioni precedenti',
	TraceInconsistentSlot:
		'la traccia non è coerente ({tx}): lo slot {slot} dell’account {key} parte da un valore diverso da quello lasciato dalle transazioni precedenti',
	TraceNodeDidNotTrace: 'il nodo non ha fornito la traccia del blocco ({why})',
	TraceNotList: 'la traccia del blocco non è un elenco',
	TraceIndexTooLarge: 'l’indice è troppo grande',
	TraceTooShort:
		'la traccia del blocco contiene {n|one:{n} transazione|many:{n} transazioni|other:{n} transazioni} e nessuna all’indice {index}',
	TraceOtherTxAtIndex: 'la traccia del blocco ha {hash} all’indice {index}, non questa transazione',
	PosTxOnOtherChain:
		'la transazione {hash} è sulla rete con chain ID {chain}, non sulla rete con chain ID {asked}',
	PosTxUnread:
		'non è stato possibile leggere la transazione {hash} sulla rete con chain ID {chain}: {why}',
	PosTxBlockHashNot32: 'l’hash del blocco della transazione non è di 32 byte',
	PosTxNotInBlockYet: 'la transazione {hash} non è ancora in un blocco',
	PosTxBlockUnread: 'non è stato possibile leggere il blocco della transazione: {why}',
	PosTxBlockNotRead: 'il blocco della transazione non è il blocco letto',
	PosTxBlockNumberMismatch:
		'il numero di blocco della transazione non corrisponde a quello del suo blocco',
	PositionJustBefore:
		'subito prima della transazione {tx}, la transazione n. {nth} (indice {index}) del blocco {block}: lo stato dopo il blocco {parent}, con le transazioni precedenti del blocco già applicate',
	PositionJustBeforeOnChain:
		'subito prima della transazione {tx}, la transazione n. {nth} (indice {index}) del blocco {block} sulla rete con chain ID {chain}: lo stato dopo il blocco {parent}, con le transazioni precedenti del blocco già applicate',
	PositionBlockStart:
		'lo stato dopo il blocco {parent}, non subito prima della transazione {tx} (la transazione n. {nth}, indice {index}, del blocco {block}): senza {index|one:l’unica transazione che la precede|many:le {index} transazioni che la precedono|other:le {index} transazioni che la precedono} in quel blocco',
	PositionBlockStartOnChain:
		'lo stato dopo il blocco {parent} sulla rete con chain ID {chain}, non subito prima della transazione {tx} (la transazione n. {nth}, indice {index}, del blocco {block}): senza {index|one:l’unica transazione che la precede|many:le {index} transazioni che la precedono|other:le {index} transazioni che la precedono} in quel blocco',
	StateReadAtPosition:
		'{heading}; lo stato del blocco {block} (hash {hash}) secondo {rpc} (non dimostrato); ogni lettura è vincolata a quell’hash',
	StateReadAtBlock:
		'il blocco {block} (hash {hash}) secondo {rpc} (non dimostrato); ogni lettura è vincolata a quell’hash',
	EarlierApplied:
		'ciò che {n|one:la transazione che la precede ha cambiato|many:le {n} transazioni che la precedono hanno cambiato|other:le {n} transazioni che la precedono hanno cambiato} ({accounts} account, {slots} slot di storage), sovrapposto a quello stato: dalla traccia del blocco {block} fornita dal nodo stesso (debug_traceBlockByHash, prestateTracer), con lo stato iniziale di ogni transazione confrontato con quello lasciato dalle precedenti; questa parte non viene eseguita qui',
	RoundsPlain:
		'dopo {n|one:{n} ciclo|many:{n} cicli|other:{n} cicli} di lettura (elementi di stato: {reads})',
	RoundsListed:
		'dopo {n|one:{n} ciclo|many:{n} cicli|other:{n} cicli} di lettura (elementi di stato: {reads}, di cui {listed|one:{listed} letto per primo perché lo indicava|many:{listed} letti per primi perché li indicava|other:{listed} letti per primi perché li indicava} una lista di accesso delle chiamate; RPC a cui sono state inviate le chiamate per ottenerla: solo {by}, mai un RPC pubblico)',
	RoundsHinted:
		'dopo {n|one:{n} ciclo|many:{n} cicli|other:{n} cicli} di lettura (elementi di stato: {reads}, di cui {hinted|one:{hinted} letto in anticipo perché la richiesta lo indica|many:{hinted} letti in anticipo perché la richiesta li indica|other:{hinted} letti in anticipo perché la richiesta li indica})',
	RoundsListedHinted:
		'dopo {n|one:{n} ciclo|many:{n} cicli|other:{n} cicli} di lettura (elementi di stato: {reads}, di cui {listed|one:{listed} letto per primo perché lo indicava|many:{listed} letti per primi perché li indicava|other:{listed} letti per primi perché li indicava} una lista di accesso delle chiamate e {hinted|one:{hinted} letto in anticipo perché la richiesta lo indica|many:{hinted} letti in anticipo perché la richiesta li indica|other:{hinted} letti in anticipo perché la richiesta li indica}; RPC a cui sono state inviate le chiamate per ottenere la lista: solo {by}, mai un RPC pubblico)',
	YourRpcOrElumes: 'il tuo RPC o quello di Elume',
	RunInBlock: 'blocco {run}, sullo stato successivo al blocco {state} ({time}), {rounds}',
	RunInBlockHeader:
		'blocco {run}, con la sua intestazione (orario, limite di gas, destinatario delle commissioni), sullo stato {state}, {rounds}',
	TimeSameSecond: 'orario ipotizzato: lo stesso secondo di quel blocco',
	TimeSecondsAfter:
		'orario ipotizzato: {n|one:{n} secondo|many:{n} secondi|other:{n} secondi} dopo quel blocco',
	StateEarlierApplied: 'con le transazioni precedenti del blocco già applicate',
	StateEarlierNotApplied:
		'successivo al blocco {block}, senza le transazioni precedenti del blocco',
	AnRpc: 'un RPC',
	ChainNotRead: '{reason^}. Per non dare una risposta parziale, Elume non mostra nulla.',
	InconclusiveNoEffects:
		'{reason^}. Non si può stabilire se va a buon fine o se fallisce, quindi non vengono mostrati effetti.',
	InconclusiveUserOpCallFails:
		'in questa approssimazione la chiamata dell’account fallisce, ma la sua validazione (validateUserOp) non è stata eseguita, e un account può dipendere da uno stato impostato dalla validazione: su un campione di operazioni della mainnet, account di questo tipo fallivano in questa approssimazione mentre le loro operazioni reali andavano a buon fine',
	InconclusiveFactoryCallFails:
		'in questa approssimazione la chiamata della factory fallisce (un vero EntryPoint rifiuterebbe l’operazione, AA13), ma è stata eseguita senza il limite di gas di verifica dell’operazione e prima di qualsiasi validazione, quindi questo non dimostra che l’operazione fallisca',
	FactoryReturnedNoAddress:
		'la factory non ha restituito nessun indirizzo, mentre l’EntryPoint si aspetta il mittente {sender} (AA13 o AA14 sulla blockchain, se lì la factory si comporta allo stesso modo)',
	FactoryReturnedOther:
		'la factory ha restituito {returned}, non il mittente {sender}: un vero EntryPoint rifiuta l’operazione (AA14), se sulla blockchain la factory si comporta allo stesso modo',
	FactoryCreatedNone:
		'in questa simulazione la factory non ha creato nessun account all’indirizzo del mittente {sender}: l’account potrebbe esistere già (in quel caso un vero EntryPoint rifiuta l’operazione, AA10), oppure la factory lo crea in un altro modo',
	FactoryCreatedNoCode:
		'la factory ha creato il mittente {sender} senza codice: un vero EntryPoint rifiuta l’operazione (AA15)',
	NonceNotCurrent:
		'il nonce {n} della richiesta non è il nonce attuale del mittente (secondo l’RPC): la transazione può essere eseguita solo dopo le altre transazioni del mittente, o mai se il nonce {n} è già stato usato, quindi la simulazione non usa lo stato che la transazione troverà',
	AtSenderCurrentNonce: '{address} (al nonce attuale del mittente)',
	CallDoesNotSucceed: 'La chiamata {n} non va a buon fine (vedi i fatti).',
	RequestDoesNotSucceed: 'La richiesta non va a buon fine (vedi i fatti).',
	BatchAtomicRevertsWhole:
		'il gruppo di chiamate è atomico, quindi fallisce per intero: nessuna delle sue chiamate ha effetto',
	BatchTakenAsAtomic:
		'trattato come atomico, quindi nulla viene mostrato come avvenuto (la richiesta non lo indica)',
	BatchAtomicityNotStatedRun:
		'La richiesta non dice se il gruppo di chiamate debba essere atomico. Con un’esecuzione non atomica, le chiamate prima di quella che fallisce avrebbero effetto, e quelle successive potrebbero essere inviate comunque.',
	BatchNotAtomicCallsAfter:
		'Il gruppo di chiamate non è atomico: le chiamate prima della chiamata {n} hanno effetto (mostrato); se inviare le successive lo decide il wallet, e queste non sono simulate.',
	SafeExecutionRevertsWhole:
		'l’esecuzione del Safe fallisce per intero (safeTxGas e gasPrice sono 0, e con Safe 1.3.0 e 1.4.1 vale la regola GS013; i Safe più vecchi possono comportarsi diversamente): non succede nulla e il nonce resta inutilizzato',
	SafeMarksFailed:
		'il Safe segna la transazione come fallita (ExecutionFailure): gli effetti della chiamata vengono annullati, ma il nonce viene usato e l’eventuale rimborso del gas viene pagato comunque',
	SimulationCannotPromise:
		'La blockchain può cambiare prima che la richiesta venga inclusa (saldi, prezzi, autorizzazioni di spesa, altre transazioni eseguite prima), quindi l’esito può essere diverso anche se ogni cifra qui sopra è esatta per lo stato su cui è stata simulata.',
	EventsAreTokensOwn:
		'Gli eventi dei token sono ciò che i contratti dei token hanno scelto di emettere, e anche balanceOf, symbol() e decimals() sono codice loro: un contratto può emettere o rispondere qualsiasi cosa. Le variazioni della moneta nativa vengono dallo stato simulato stesso.',
	BalancesUnchanged:
		'nessuna variazione per {account}: in questa simulazione non cambia né il saldo in moneta nativa né alcun saldo di token letto (sono letti i saldi di ogni token citato da un evento della simulazione)',
	EventsDifferByRounding:
		'{token}: per {holder} gli eventi riportano {reported}, ma il balanceOf varia di {read} (differenza: {diff}, in unità grezze {units}): è l’arrotondamento di un token che tiene i saldi come quote.',
	EventsDisagreeWithBalance:
		'{token}: per {holder} gli eventi riportano {reported}, ma il balanceOf varia di {read}. Succede con i token che trattengono una commissione sul trasferimento e con i token rebasing; succede anche con un contratto che emette eventi a cui non dà seguito. Le variazioni osservate si basano su balanceOf.',
	BalanceOfUnanswered:
		'Il balanceOf del token {token} per {holder} non restituisce una singola parola, quindi gli eventi del token non si possono confrontare con il suo stato; per questo token vengono mostrati solo gli eventi.',
	KnownByAllowanceRead: 'allowance() letto dopo le chiamate',
	KnownByApprovalEventOnly: 'solo l’evento Approval: allowance() non ha risposto',
	KnownByOperatorRead: 'isApprovedForAll() letto dopo le chiamate',
	KnownByOperatorEventOnly: 'solo l’evento ApprovalForAll',
	KnownByPermit2Read: 'allowance() di Permit2 letto dopo le chiamate',
	KnownByPermit2EventOnly: 'solo l’evento di Permit2: allowance() di Permit2 non ha risposto',
	MayTransferNft:
		'{approved} può trasferire il token #{id} della collezione {token} (secondo l’evento Approval).',
	MoveAmount: '{amount}',
	MoveUnlimitedUint256: 'senza limite (il valore massimo di uint256)',
	MoveUnlimitedUint160: 'senza limite (il valore massimo di uint160)',
	MoveUnlimitedInEffect: '{amount}: di fatto senza limite (2^128 unità grezze o più)',
	MoveNftToken: 'token #{id}',
	MoveMultiOf: '{n} unità del token #{id}',
	MovePermit2Until:
		'{amount}{until|TimeAt:, fino al giorno {until}|TimeLargestDate:, fino al giorno {until}|TimeNeverInPractice:, fino al giorno {until}|other:; scadenza: {until}}',
	MoveAllGranted: 'tutti i token: autorizzazione concessa',
	MoveAllRevoked: 'tutti i token: autorizzazione revocata',
	MoveAssetSymbol: '{symbol}',
	MoveAssetTokensOf: 'token del contratto {token}',
	MoveAssetNftOf: 'NFT del contratto {token}',
	RowObserved: '{account} {change} {token}',
	RowObservedNative: '{account} {change}',
	RowStorage: '{before} → {after}',
	RowControlEvent: 'evento {event} emesso da {emitter}',
	RowControlEventBefore: 'evento {event} emesso da {emitter}, prima: {before}',
	RowControlEventAfter: 'evento {event} emesso da {emitter}, dopo: {after}',
	RowControlEventBeforeAfter: 'evento {event} emesso da {emitter}, prima: {before}, dopo: {after}',
	RowMovement: '{asset} {from} → {to} {amount}',
	StateOfBlockReturned: 'lo stato del blocco {block} ({hash}) secondo {rpc}',
	StateOfBlockAsReturned: 'lo stato del blocco {block} ({hash}) secondo {rpc}',
	StateJustBeforeFirst:
		'lo stato subito prima della transazione {tx}, la prima del blocco {block}: {base}',
	StateJustBeforeApplied:
		'lo stato subito prima della transazione {tx} nel blocco {block}: {base}, con le modifiche {n|one:della transazione che la precede|many:delle {n} transazioni che la precedono|other:delle {n} transazioni che la precedono}, prese dalla traccia del blocco fornita dal nodo',
	StateAtBlockStart:
		'lo stato all’inizio del blocco {block}, non subito prima della transazione {tx}: {base}, senza {n|one:la transazione che la precede|many:le {n} transazioni che la precedono|other:le {n} transazioni che la precedono}',
	SafeHashDiffers:
		'Il Safe calcola {computed} per questa transazione; ciò che viene firmato è {signed}. Una firma sul secondo valore non autorizza questa transazione su questo Safe (il dominio, la rete o la versione sono diversi).',
	SafeNonceUsed:
		'Il Safe è al nonce {nonce}; il nonce {tx_nonce} di questa transazione è già stato usato, quindi la transazione non potrà mai essere eseguita.',
	SafeTooFewOwners:
		'Il Safe richiede {threshold|one:{threshold} approvazione|many:{threshold} approvazioni|other:{threshold} approvazioni} e ha {owners|one:{owners} proprietario|many:{owners} proprietari|other:{owners} proprietari}.',
	OwnersThreshold:
		'{threshold|one:{threshold} proprietario su {owners} deve approvare|many:{threshold} proprietari su {owners} devono approvare|other:{threshold} proprietari su {owners} devono approvare}: {list}',
	OwnersThresholdVersion:
		'{threshold|one:{threshold} proprietario su {owners} deve approvare|many:{threshold} proprietari su {owners} devono approvare|other:{threshold} proprietari su {owners} devono approvare} (Safe {version}): {list}',
	ExecutorIsOwner:
		'{executor}, il firmatario, che fa le veci di chi la eseguirà; è un proprietario, quindi la sua approvazione conta già con l’invio della transazione',
	ExecutorNotOwner:
		'{executor}, il firmatario, che fa le veci di chi la eseguirà; non è un proprietario di questo Safe',
	SignerNotAnOwner:
		'{executor} non è tra i proprietari del Safe, quindi una sua firma non conta ai fini della soglia. La simulazione qui sotto presuppone invece l’approvazione di {n|one:{n} proprietario|many:{n} proprietari|other:{n} proprietari}.',
	NoOtherApprovalNeeded:
		'non serve nessun’altra approvazione: la soglia è 1 e il firmatario è un proprietario',
	ApprovalsAssumed:
		'La simulazione presuppone l’approvazione di questa precisa transazione (il suo hash, cioè l’hash di firma) da parte di {owners}: l’approvazione viene scritta negli approvedHashes del Safe per questa transazione, senza cambiare nient’altro del Safe (un Safe che cancella un’approvazione quando la usa lo fa anche qui; queste scritture non sono mostrate come modifiche). Senza abbastanza approvazioni il Safe non la esegue affatto. Quali proprietari approvino non cambia ciò che fa, a meno che un guard non controlli chi sono.',
	SafeNonceNext: '{nonce}, il prossimo del Safe: la transazione può essere eseguita subito',
	EarlierSafeTxsAssumed:
		'Il Safe è al nonce {nonce}; il nonce di questa transazione è più alto di {n}, quindi prima deve essere eseguito ciò che è in coda: {n|one:{n} transazione|many:{n} transazioni|other:{n} transazioni}. La simulazione imposta il nonce del Safe su quello di questa transazione e non presuppone altro: ciò che quelle transazioni cambiano non è simulato.',
	GuardNoneByVersion: 'nessuno: questa versione del Safe non prevede guard',
	GuardRuns:
		'{guard}: i suoi controlli prima e dopo la chiamata vengono eseguiti in questa simulazione',
	GuardNoneSet: 'nessuno impostato',
	GuardNotRead:
		'non letto (getStorageAt non ha risposto); un eventuale guard viene comunque eseguito in questa simulazione',
	SafeExecutesCallFails:
		'Il Safe segna la transazione come fallita (ExecutionFailure): gli effetti della chiamata vengono annullati, ma il nonce viene usato e l’eventuale rimborso del gas viene pagato comunque (mostrato qui sotto).',
	SafeRevertMeaning: '{revert}: {meaning}',
	SafeRevertNotOwnError:
		'{revert} (non è uno degli errori propri del Safe: potrebbe averla rifiutata il guard del Safe, o la chiamata stessa)',
	SafeWouldNotExecute:
		'execTransaction fallisce (revert): {why}. Non succede nulla e il nonce resta inutilizzato; non vengono mostrati effetti.',
	SafeExecutionFailsHere:
		'execTransaction, così come viene eseguita qui, fallisce (revert): {why}. Qui viene eseguita dal firmatario, senza invio di ETH (execTransaction è payable, e gli ETH inviati da chi la esegue vanno al Safe per la chiamata), su questo stato. Con un altro esecutore, con un invio di ETH, con più gas o su uno stato successivo potrebbe andare a buon fine; nulla viene mostrato come avvenuto.',
	SafeRefusedNothingSimulated: '{why}. Non è stato simulato nulla e non vengono mostrati effetti.',
	NothingSimulated: ' Non è stato simulato nulla e non vengono mostrati effetti.',
	RevocationAssumed:
		'La richiesta non contiene un’autorizzazione firmata, quindi la simulazione presuppone che il mittente la firmi, per questa rete, con il prossimo nonce dell’account: un’autorizzazione verso l’indirizzo zero rimuove la delega dell’account, che da quel momento non esegue più codice. Con un nonce o una rete sbagliati la delega resta com’era.',
	SafeRefundAtZeroGasPrice:
		'Questa transazione imposta un prezzo del gas, quindi il Safe paga un rimborso del gas, e il codice che lo paga viene eseguito qui. Ma in questa simulazione GASPRICE vale 0: un rimborso in ETH (pagato al minore tra il prezzo del gas firmato e quello della transazione) qui risulta pari a zero, quindi è mostrato più basso del reale; un rimborso in un token del gas viene pagato come sulla blockchain.',
	DelegatecallEmulated:
		'Il codice del contratto di destinazione viene eseguito come se fosse il Safe (con indirizzo, storage e saldo del Safe), chiamando il Safe con quel codice al posto del proprio, solo per questa chiamata. Dove differisce dall’esecuzione reale: il chiamante che il codice vede è il firmatario, che fa le veci di chi la eseguirà; il codice del Safe letto dall’interno della chiamata (EXTCODESIZE, EXTCODECOPY del suo stesso indirizzo) qui è quello del contratto di destinazione, sulla blockchain quello del proxy del Safe; e i controlli, il guard e il rimborso del Safe attorno alla chiamata non vengono eseguiti.',
	SafeRefundNotSimulated:
		'Questa transazione imposta un prezzo del gas, quindi eseguirla fa anche pagare al Safe un rimborso del gas (il minimo e chi lo riceve sono nella sezione della firma qui sopra); questo pagamento non è tra le modifiche mostrate qui.',
	AccountDeploymentApproximated:
		'La factory viene chiamata con i suoi dati da {caller}, che si presume sia il SenderCreator dell’EntryPoint (il primo contratto creato dall’EntryPoint; controllato su Ethereum mainnet per gli EntryPoint canonici, non su altre reti), quindi tx.origin è quel contratto e non si applica nessun limite di gas di verifica. Al risultato vengono applicati i controlli propri dell’EntryPoint (il mittente non deve ancora esistere, e la factory deve crearlo e restituirne l’indirizzo); se una simulazione ne viola uno, il risultato è non conclusivo, non un fallimento.',
	AccountDeploymentApproximatedUnnamed:
		'La factory viene chiamata con i suoi dati da un contratto che si presume sia il SenderCreator dell’EntryPoint (il primo contratto creato dall’EntryPoint; controllato su Ethereum mainnet per gli EntryPoint canonici, non su altre reti), quindi tx.origin è quel contratto e non si applica nessun limite di gas di verifica. Al risultato vengono applicati i controlli propri dell’EntryPoint (il mittente non deve ancora esistere, e la factory deve crearlo e restituirne l’indirizzo); se una simulazione ne viola uno, il risultato è non conclusivo, non un fallimento.',
	ExecuteUserOpCalled:
		'Il campo callData inizia con executeUserOp, quindi l’account viene chiamato con l’intera operazione e il suo hash, calcolato qui come fa l’EntryPoint; il campo signature dell’operazione è quello della richiesta (vuoto per un’operazione ancora da firmare).',
	ValidationNotRun:
		'La funzione validateUserOp dell’account (firma, nonce) e il prefinanziamento dell’account verso l’EntryPoint (prefund) non vengono eseguiti, e nemmeno l’eventuale paymaster: il prefinanziamento è una variazione di saldo non mostrata, e un’operazione che non supera la validazione non viene mai eseguita.',
	BalancesTruncated:
		'I detentori di token coinvolti sono più di {n}, il numero massimo di letture di balanceOf per simulazione; per gli altri vengono mostrati solo gli eventi.',
	AddressPublishedOf: '{address} (l’indirizzo pubblicato di {name})',
	OwnersAdded: 'aggiunge {owners}',
	OwnersRemoved: 'rimuove {owners}',
	OwnersCountChanges: 'da {from} a {to} proprietari',
	ThresholdChanges: 'da {from} a {to} approvazioni dei proprietari',
	ModulesEnabled:
		'abilita {modules}: un modulo può eseguire qualsiasi transazione dal Safe senza l’approvazione dei proprietari',
	ModulesDisabled: 'disabilita {modules}',
	ModulesDuringRun:
		'abilita {modules} e {n|one:lo disabilita|many:li disabilita|other:li disabilita} di nuovo prima della fine (eventi EnabledModule e DisabledModule del Safe): mentre questa transazione è in esecuzione, {n|one:il modulo può agire|many:i moduli possono agire|other:i moduli possono agire} per conto del Safe senza l’approvazione dei proprietari; dopo non più',
	GuardChanges:
		'da {from} a {to}: un guard controlla ogni transazione eseguita dai proprietari, prima e dopo la sua esecuzione, e può rifiutarla',
	FallbackHandlerChanges:
		'da {from} a {to}: il contratto che risponde alle chiamate che il Safe non implementa da sé (tra cui i controlli di firma EIP-1271)',
	SingletonAtPublished: '{address} ({name}, al suo indirizzo pubblicato)',
	SafeImplementationToSingleton:
		'da {from} a {to}: in base all’hash, il codice è quello di {name}. Da quel momento il Safe esegue quella versione del codice di Safe; proprietari, soglia e moduli restano quelli indicati dallo storage del Safe.',
	SafeImplementationChanges:
		'Lo slot 0, dove un proxy Safe tiene la sua implementazione, passa da {from} a {to}: da quel momento il Safe esegue il codice di quell’indirizzo, che decide chi controlla il Safe e ciò che il Safe detiene. {what}',
	NewCodeNotSingleton:
		'Il codice del nuovo indirizzo è quello di {name}, che non è un singleton Safe: il Safe non funzionerebbe più come un Safe.',
	NewCodeNone:
		'Quell’indirizzo non ha codice: da quel momento il Safe non eseguirebbe nulla, e le chiamate al Safe non farebbero nulla.',
	NewCodeUnknown:
		'Il codice del nuovo indirizzo ({bytes} byte) non corrisponde a nessuno dei singleton pubblicati da Safe (safe-deployments, in base all’hash del codice).',
	NewCodeUnread: 'Non è stato possibile leggere il codice del nuovo indirizzo ({why}).',
	NewCodeNotRead: 'Il codice del nuovo indirizzo non è stato letto.',
	SafeStateUnread:
		'Non è stato possibile leggere lo stato del Safe, quindi l’execTransaction del Safe stesso non è stata eseguita: {reason}. La chiamata viene invece emulata (vedi sotto): i controlli del Safe non ne fanno parte.',
	NotRunAsSafe:
		'L’account {account} non viene eseguito come Safe: {check|SafeCheckOwners:non restituisce i propri proprietari come fa un Safe (getOwners)|SafeCheckThreshold:non restituisce una soglia come fa un Safe (getThreshold)|SafeCheckNonce:non restituisce un nonce come fa un Safe (nonce)|SafeCheckHash:non calcola l’hash di una transazione come fa un Safe (getTransactionHash)}. La chiamata viene invece emulata (vedi sotto).',
	AccountNotASafe:
		'L’account {account} {check|SafeCheckOwners:non restituisce i propri proprietari come fa un Safe (getOwners)|SafeCheckThreshold:non restituisce una soglia come fa un Safe (getThreshold)|SafeCheckNonce:non restituisce un nonce come fa un Safe (nonce)|SafeCheckHash:non calcola l’hash di una transazione come fa un Safe (getTransactionHash)}. Una transazione Safe firmata per questo account viene eseguita solo se è un Safe o funziona come tale: gli effetti qui sotto sono quelli della chiamata emulata come se la facesse un Safe, e non è dimostrato che avvengano davvero.',
	SimulationIncomplete: '{reason^}. Per non dare un risultato parziale, Elume non mostra nulla.',
	EarlierNotApplied:
		'{n|one:non applicata: la transazione che la precede nel blocco {block} non è inclusa in questo stato ({reason}); qualunque cosa abbia cambiato, qui non si vede|many:non applicate: le {n} transazioni che la precedono nel blocco {block} non sono incluse in questo stato ({reason}); qualunque cosa abbiano cambiato, qui non si vede|other:non applicate: le {n} transazioni che la precedono nel blocco {block} non sono incluse in questo stato ({reason}); qualunque cosa abbiano cambiato, qui non si vede}',
	HandleOpsRunIncomplete: 'la simulazione non è arrivata alla fine ({why})',
	HandleOpsNoUserOperationEvent:
		'handleOps non ha emesso nessun UserOperationEvent per l’operazione',
	EntryPointRefuses: 'l’EntryPoint la rifiuta: {reason}',
	EntryPointRefusesWithRevert: 'l’EntryPoint la rifiuta: {reason} ({inner})',
	EntryPointRefusesBundlerNotAllowed:
		'l’EntryPoint la rifiuta: {reason} (BundlerNotAllowed: il paymaster accetta operazioni solo dai bundler che autorizza, e il bundler sostitutivo usato qui non è tra questi)',
	HandleOpsReverts: 'handleOps fallisce ({reason})',
	HandleOpsDidNotComplete: 'handleOps non è arrivato alla fine ({outcome})',
	HandleOpsDidNotRun: 'handleOps non è stato eseguito',
	RevertDecodedChannel:
		'fallisce (revert): errore personalizzato {signature} ({selector}, come lo definisce l’ABI del contratto {contract} fornita da un canale di origine)',
	RevertDecodedChannelArgs:
		'fallisce (revert): errore personalizzato {signature} ({selector}, come lo definisce l’ABI del contratto {contract} fornita da un canale di origine): {args}',
	RevertDecodedReproduced:
		'fallisce (revert): errore personalizzato {signature} ({selector}, come lo definisce l’ABI del codice sorgente riprodotto del contratto {contract})',
	RevertDecodedReproducedArgs:
		'fallisce (revert): errore personalizzato {signature} ({selector}, come lo definisce l’ABI del codice sorgente riprodotto del contratto {contract}): {args}',
	DecodedCustomError:
		'{signature}: un errore personalizzato del contratto {contract}, come lo definisce la sua ABI',
	DecodedCustomErrorArgs:
		'{signature} ({args}): un errore personalizzato del contratto {contract}, come lo definisce la sua ABI',
	RevertedIn: '{address}, alla profondità di chiamata {depth} (1: il contratto chiamato stesso)',
	RevertedInRunning:
		'{address}, che esegue il codice di {code}, alla profondità di chiamata {depth} (1: il contratto chiamato stesso)',
	RevertNoReason: 'nessun motivo indicato',
	RevertErrorString: 'Error("{text}")',
	RevertErrorStringCut: 'Error("{text}…")',
	RevertPanic: 'Panic({code}): {what}',
	RevertKnownCustom: 'errore personalizzato {error} ({selector}, di {whose}), {bytes} byte',
	RevertCustom: 'errore personalizzato {selector} ({bytes} byte)',
	RevertNotAnError: '{bytes} byte che non sono un errore',
	CreatedNoCode: 'creato, senza codice',
	CreatedWithCode: 'creato: {bytes} byte di codice',
	CreatedThenDestroyed:
		'distrutto: creato e poi rimosso dal proprio SELFDESTRUCT nella stessa transazione',
	CreatedThenUndone: 'annullato: creato, poi annullato dal revert di un chiamante',
	NotCreatedReverts: 'non creato: il codice di inizializzazione fallisce (revert)',
	NotCreatedHalts: 'non creato: il codice di inizializzazione si interrompe ({reason})',
	NotCreatedCollision: 'non creato: l’indirizzo ha già codice o un nonce (una collisione)',
	NotCreatedNeverRuns: 'non creato: non viene mai eseguito ({reason})',
	NotEveryCreationListed:
		'Le chiamate tentano {n|one:{n} creazione|many:{n} creazioni|other:{n} creazioni}; sono elencate le prime {max}.',
	AccountCreatedWithImplementation:
		'l’account viene creato in questa simulazione, con lo slot di implementazione EIP-1967 impostato su {implementation} (lo slot era vuoto: è la sua prima inizializzazione, non un cambio di controllo)',
	AccountImplementationChanges:
		'Lo slot di implementazione EIP-1967 dell’account passa da {from} a {to}: da quel momento l’account esegue il codice di quell’indirizzo, che decide chi controlla l’account e ciò che l’account detiene.',
	ModuleBecomesValidator:
		'{module} diventa un validatore (ERC-7579): può autorizzare operazioni per l’account, come fa la chiave del proprietario.',
	ModuleBecomesExecutor:
		'{module} diventa un esecutore (ERC-7579): può far eseguire all’account qualsiasi chiamata, senza il consenso del proprietario.',
	ModuleInstalledFallback:
		'{module}, un fallback handler (ERC-7579): risponde alle chiamate che l’account non implementa',
	ModuleInstalledHook:
		'{module}, un hook (ERC-7579): viene eseguito prima e dopo le chiamate dell’account e può rifiutarle',
	ModuleInstalledOther:
		'{module}, un modulo (ERC-7579): ciò che può fare dipende dal suo tipo, che non è uno di quelli definiti da ERC-7579',
	ModuleRemovedValidator: '{module}, un validatore (ERC-7579)',
	ModuleRemovedExecutor: '{module}, un esecutore (ERC-7579)',
	ModuleRemovedFallback: '{module}, un fallback handler (ERC-7579)',
	ModuleRemovedHook: '{module}, un hook (ERC-7579)',
	ModuleRemovedOther: '{module}, un modulo (ERC-7579)',
	AccountOwnerChanges:
		'L’account segnala che il suo proprietario passa da {from} a {to} (OwnershipTransferred): il nuovo proprietario controlla l’account.',
	AuthorizationAppliedCleared:
		'applicata: la delega di {who} viene rimossa (in quel blocco il nonce e il codice dell’account lo consentivano)',
	AuthorizationApplied:
		'applicata: da quel momento {who} esegue il codice di {to} (in quel blocco il nonce e il codice dell’account lo consentivano)',
	AuthorizationNonceSender:
		'il nonce dell’autorizzazione è {nonce}, e in quel blocco {who} (il mittente) ha il nonce {n}, che la sua stessa transazione porta a {next} prima che si applichino le autorizzazioni, quindi è accettato solo il nonce {next}',
	AuthorizationNonceOther:
		'il nonce dell’autorizzazione è {nonce}, e in quel blocco {who} ha il nonce {n}',
	AuthorizationNonceUnread:
		'il nonce dell’autorizzazione ({nonce}) non è il nonce di {who} al blocco, oppure {who} contiene codice diverso da una delega (la simulazione non mostra nessuna delega applicata; il nonce di quell’account qui non viene letto)',
	AuthorizationSkipped:
		'L’autorizzazione verso {to}, firmata da {who}, viene ignorata dal protocollo in questa simulazione: {why}. Questa autorizzazione non delega l’account, e la simulazione lo mostra.',
	MaySpend:
		'{spender} può quindi spendere in qualsiasi momento {whose|AccountYours:i tuoi token {token}|AccountTheSenders:i token {token} del mittente|other:i token {token} del Safe}, {unlimited|true:{largest|true:senza limite di importo (il valore massimo di uint{bits})|false:di fatto senza limite di importo (fino a {amount}: 2^128 unità grezze o più)}|false:fino a {amount}}, finché {whose|AccountYours:non revochi|AccountTheSenders:il mittente non revoca|other:il Safe non revoca} l’autorizzazione ({known}).',
	BecomesOperator:
		'{operator} diventa operatore di tutti i token della collezione {token} che {whose|AccountYours:possiedi|AccountTheSenders:il mittente possiede|other:il Safe possiede}, attuali e futuri ({known}).',
	MayMoveThroughPermit2:
		'{spender} può quindi spostare tramite Permit2 {whose|AccountYours:i tuoi token {token}|AccountTheSenders:i token {token} del mittente|other:i token {token} del Safe}, {unlimited|true:{largest|true:senza limite di importo (il valore massimo di uint{bits})|false:di fatto senza limite di importo (fino a {amount}: 2^128 unità grezze o più)}|false:fino a {amount}}{until|TimeNeverLargest: (scadenza: {until}), finché|TimeAt:, entro il giorno {until} e finché|TimeLargestDate:, entro il giorno {until} e finché|TimeNeverInPractice:, entro il giorno {until} e finché|other:, entro la scadenza ({until}) e finché} {whose|AccountYours:non revochi|AccountTheSenders:il mittente non revoca|other:il Safe non revoca} l’autorizzazione ({known}). Permit2 sposta un token solo se {whose|AccountYours:il tuo account ha|AccountTheSenders:l’account del mittente ha|other:il Safe ha} autorizzato Permit2 su quel token.',
	StorageSafeSingleton:
		'l’implementazione del proxy Safe (masterCopy), la prima variabile di storage nel codice sorgente pubblicato',
	StorageSafeNonce: 'il nonce del Safe (da Safe 1.1.1 a 1.4.1 si trova nello slot 5)'
} satisfies Partial<Record<MsgKey, Template>>;

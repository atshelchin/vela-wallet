/**
 * Messaggi del core, righe: il modello ERC-20, gli argomenti inoltrati, il messaggio, le voci di
 * un ordine e di una transazione Safe, le chiamate di prova su un account delegato. Confluisce in `IT`
 * (`../it.ts`). Le azioni del modello ERC-20 sono al presente («invia», «autorizza»): dicono che
 * cosa fa la chiamata, non danno un ordine.
 */
import type { MsgKey, Template } from '../types.ts';

export const IT_ROWS = {
	ElumeTokenList: 'la lista di token di Elume ({issuer})',
	TemplateUnlimitedInEffect: 'di fatto senza limite ({amount})',
	TemplateUsesOwn: 'gli importi usano i decimali del token stesso',
	TemplateUsesListed:
		'gli importi usano quelli della lista (i decimali del token stesso non sono noti)',
	TemplateSymbolDiffers:
		'{per^} indica come simbolo del token {listed}; symbol() del token stesso risponde {own}. Nessuno dei due prevale; {uses}.',
	TemplateDecimalsDiffers:
		'{per^} indica come decimali del token {listed}; decimals() del token stesso risponde {own}. Nessuno dei due prevale; {uses}.',
	UnixTimeRaw: 'timestamp unix {n}',
	TemplateSend: 'invia {amount} a {to}',
	TemplateSendFrom: 'invia {amount} da {from} a {to}',
	TemplateAllow: 'autorizza {spender} a spendere {amount}',
	TemplateRaise: 'aumenta di {amount} l’autorizzazione di spesa di {spender}',
	TemplateLower: 'riduce di {amount} l’autorizzazione di spesa di {spender}',
	TemplatePermit:
		'presenta la firma Permit di {owner} che autorizza {spender} a spendere {amount}; {deadline|TimeNeverLargest:la firma si può presentare in qualsiasi momento (scadenza: {deadline})|other:la firma si può presentare fino alla scadenza compresa ({deadline})}',
	TemplateSentence: 'secondo {per}: {action}',
	TokenTemplateSays:
		'{sentence^}. La lista indica il token; lo standard ERC-20 indica la funzione. È il codice del token a decidere che cosa fa davvero la chiamata.',
	TokenTemplateSaysDiffers:
		'{sentence^}. La lista indica il token; lo standard ERC-20 indica la funzione. È il codice del token a decidere che cosa fa davvero la chiamata; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify indica {deployer} come chi ha pubblicato il contratto (il mittente della transazione di creazione); Blockscout indica {creator} come creatore (l’indirizzo che ha eseguito la creazione, chiamato dalla transazione)',
	CreatorDiffersInside:
		'Sourcify indica {deployer} come chi ha pubblicato il contratto (il mittente della transazione di creazione); Blockscout indica {creator} come creatore (l’indirizzo che ha eseguito la creazione, all’interno della transazione)',
	ProfileOfDeployer: 'chi ha creato il contratto, {address}: {says}',
	DecodedWithRouterSignature:
		'decodificato con la firma di funzione {signature} pubblicata da Uniswap: il codice qui è quello dello Universal Router {version} che Elume ha in archivio per questo indirizzo',
	NoCandidateSignatureFits:
		'Nessuna delle firme di funzione del database per questo selettore legge questi byte, quindi gli argomenti non si possono mostrare.',
	SeveralSignaturesFit:
		'Le firme di funzione {signatures} decodificano ciascuna questi dati della chiamata, in modo diverso. Non si sa quale abbia il contratto; viene mostrata la prima.',
	DecodedWithDatabaseSignature:
		'Decodificato con una firma di funzione di 4byte.sourcify.dev, che non ha nomi dei parametri. Un selettore di 4 byte può appartenere ad altre firme che leggono gli stessi byte in modo diverso.',
	BytesAfterArguments:
		'{n|one:Dopo gli argomenti segue {n} byte: non cambia nessun argomento decodificato, e il contratto chiamato può leggerlo|many:Dopo gli argomenti seguono {n} byte: non cambiano nessun argomento decodificato, e il contratto chiamato può leggerli|other:Dopo gli argomenti seguono {n} byte: non cambiano nessun argomento decodificato, e il contratto chiamato può leggerli} (le interfacce spesso aggiungono un tag di referral o un mittente ERC-2771)',
	RouterCommandsV2:
		'Letto con la tabella dei comandi di Uniswap perché nel codice sorgente verificato il contratto si chiama UniversalRouter; la sua ABI indica la versione 2 del router o una successiva. Se il suo codice gestisca i comandi come quello di Uniswap non è controllato qui.',
	RouterCommandsUnknownVersion:
		'Letto con la tabella dei comandi di Uniswap perché nel codice sorgente verificato il contratto si chiama UniversalRouter; la versione del router non è accertata, quindi si leggono solo i comandi comuni a tutte le versioni. Se il suo codice gestisca i comandi come quello di Uniswap non è controllato qui.',
	ForwardingRestsOnSignature:
		'{schema^}. Questo presuppone che il contratto faccia ciò che dice la sua firma di funzione: è il suo codice a decidere che cosa viene davvero eseguito.',
	ForwardedDelegatecall:
		'La chiamata n. {n} esegue una delegatecall a {target}: quel codice gira con lo storage e i fondi di questo contratto, quindi può fare tutto ciò che può fare questo contratto.',
	ForwardedDelegatecallItself:
		'La chiamata n. {n} esegue una delegatecall al contratto stesso: quel codice gira con lo storage e i fondi di questo contratto, quindi può fare tutto ciò che può fare questo contratto.',
	V4ActionsByNameOnly: '{number}. {name}: i parametri delle azioni non sono decodificati qui.',
	RouterCommandByte: 'comando {byte}',
	SchemaMulticall: 'multicall: ogni voce è una chiamata al contratto stesso',
	SchemaMulticallDeadline: 'multicall con scadenza: ogni voce è una chiamata al contratto stesso',
	SchemaMulticallBlockHash:
		'multicall con controllo dell’hash del blocco: ogni voce è una chiamata al contratto stesso',
	SchemaAggregate: 'Multicall aggregate: ogni voce è una chiamata alla sua destinazione',
	SchemaTryAggregate: 'Multicall tryAggregate: ogni voce è una chiamata alla sua destinazione',
	SchemaAggregate3: 'Multicall3 aggregate3: ogni voce è una chiamata alla sua destinazione',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: ogni voce è una chiamata alla sua destinazione, con valore',
	SchemaExecute: 'execute di uno smart account: una chiamata alla destinazione, con valore',
	SchemaExecuteBatch: 'executeBatch di uno smart account: una chiamata per destinazione',
	SchemaExecuteBatchValue:
		'executeBatch di uno smart account: una chiamata per destinazione, con valore',
	SchemaExecuteBatchItems: 'executeBatch di uno smart account: una chiamata per voce, con valore',
	SchemaErc7579: 'execute ERC-7579 / ERC-7821: chiamate secondo la modalità di esecuzione',
	SchemaSafeModule:
		'esecuzione tramite modulo Safe: una chiamata del Safe, su autorizzazione di un modulo',
	SchemaMultiSend: 'Safe MultiSend: chiamate impacchettate, eseguite una dopo l’altra',
	SchemaSafeExec:
		'Safe execTransaction: una chiamata del Safe, quando le firme dei proprietari risultano valide',
	RequestText: '{text}',
	MessageMentions:
		'Il testo menziona {what}. La firma di un messaggio da sola non sposta nulla; che cosa ne faccia chi la verifica non si sa dalla richiesta.',
	MentionsAddress: 'un indirizzo',
	MentionsAmount: 'un importo',
	MentionsWording: 'parole come trasferimento o approvazione',
	SiweFieldsRead:
		'Il messaggio ha il formato di un messaggio di accesso (Sign-In with Ethereum); i suoi campi sono letti qui sotto, nell’ordine stabilito da EIP-4361. Il dominio che indica non è stato confrontato con il sito che chiede la firma (solo il wallet vede quel sito).',
	SiweFieldsNotRead:
		'La prima riga ha il formato di un messaggio di accesso (Sign-In with Ethereum), ma le righe successive non sono nell’ordine stabilito da EIP-4361 (l’account alla riga 2, una riga 3 vuota, poi “URI: ” alla riga 4, oppure alla riga 6 dopo una dichiarazione di una riga e una riga vuota), quindi i suoi campi non vengono letti. Il dominio che indica non è stato confrontato con il sito che chiede la firma.',
	SiweDomainIsClaim:
		'Il messaggio dice che a chiedere la firma è {domain}. Un wallet lo confronta con il sito che la chiede davvero (EIP-4361); Elume non può vedere quel sito, quindi il dominio è solo ciò che dichiara il messaggio.',
	AppDataNoDocumentZero: 'nessuno: nessun documento ha come hash zero',
	AppDataZeroIsEmpty:
		'Nessun documento da leggere: i servizi di CoW trattano un appData zero come un documento vuoto, per una loro convenzione (non è qualcosa che mostra la firma di questo ordine).',
	AppDataNotAtApi:
		'L’API di CoW non ha questo documento. Di solito gli app data di un ordine arrivano all’API insieme all’ordine, dopo la firma; li ha la pagina che chiede la firma. Si possono incollare qui sopra (nel campo app data) e vengono usati se il loro hash è l’appData firmato.',
	AppDataNoneAvailable:
		'Non era disponibile nessun documento il cui hash sia l’appData firmato. Si può incollare qui sopra (nel campo app data) e viene usato se il suo hash è l’appData firmato.',
	AppDataHooksUndetermined:
		'{why} Finché non si legge un documento il cui hash sia l’appData firmato, gli hook (chiamate eseguite attorno al regolamento) e una commissione partner restano non determinati: non assenti.',
	AmountLargest: 'senza limite (il valore massimo di uint{bits})',
	AmountUnlimitedInEffect: '{n}: di fatto senza limite (2^128 unità grezze o più)',
	AmountRawUnread: '{n} (unità grezze; i decimali del token non sono letti qui)',
	AmountInTokenUnits:
		'{amount} ({raw} {raw|one:unità grezza|many:unità grezze|other:unità grezze}; decimali {decimals}, come risponde il contratto del token)',
	TokenPerList:
		'{symbol}, {decimals} decimali: secondo la lista di token di Elume ({issuer}) finché il token non viene letto',
	TokenSymbolDiffersFromList:
		'{address} risponde {own} come simbolo; la lista di token di Elume ({issuer}) ha {symbol} per questo indirizzo su questa rete.',
	AcceptsLessThanReturned:
		'Con il parametro {name}, la chiamata accetta come minimo {least}, se espresso nelle unità del token ricevuto; questa esecuzione ha restituito {returned}.',
	GrantNotNamed: 'non indicato',
	GrantFromTheStart: 'dall’inizio (validAfter 0)',
	GrantBytes: '{n} byte',
	GrantTheSigner: 'il firmatario',
	GrantYes: 'sì',
	GrantNoRevoked: 'no: è una revoca',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'mai: la scadenza 0 indica che non c’è scadenza',
	GrantExpirationZero: 'alla fine del blocco in cui viene impostata (expiration 0)',
	GrantAddressTheSigner: '{address} (il firmatario)',
	GrantUniswapXReactor: '{address} (il reactor {reactor} di UniswapX)',
	GrantOfToken: '{amount} del token {token}',
	GrantGivesAtFirstDecay:
		'{n}, poi varia lungo la curva di decadimento e con la commissione base, senza mai superare il massimo',
	GrantGivesAtFirstRising: '{n}, poi sale fino al massimo man mano che l’asta procede',
	GrantOutput: 'almeno {amount} del token {token} a {to}',
	GrantOutputStarting: 'almeno {amount} del token {token} a {to} (partendo da {start})',
	GrantAuction: 'da {from} a {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeAt:{filler}, in esclusiva, fino al giorno {until}|TimeLargestDate:{filler}, in esclusiva, fino al giorno {until}|TimeNeverInPractice:{filler}, in esclusiva, fino al giorno {until}|other:{filler}, in esclusiva; l’esclusiva termina: {until}}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler}; l’esclusiva termina: {until}; gli altri possono eseguire l’ordine solo pagando {bps} punti base in più su ogni importo in uscita|TimeAt:{filler} fino al giorno {until}; prima di allora gli altri possono eseguire l’ordine solo pagando {bps} punti base in più su ogni importo in uscita|TimeLargestDate:{filler} fino al giorno {until}; prima di allora gli altri possono eseguire l’ordine solo pagando {bps} punti base in più su ogni importo in uscita|TimeNeverInPractice:{filler} fino al giorno {until}; prima di allora gli altri possono eseguire l’ordine solo pagando {bps} punti base in più su ogni importo in uscita|other:{filler} (l’esclusiva termina: {until}); prima di allora gli altri possono eseguire l’ordine solo pagando {bps} punti base in più su ogni importo in uscita}',
	GrantCosigner:
		'{cosigner}: quando l’ordine viene eseguito, stabilisce quando si svolge l’asta e chi può eseguirlo per primo, e può migliorare gli importi; niente di tutto questo è firmato qui',
	GrantGasAdjustment:
		'gli importi variano con la commissione base, a partire da {wei} wei, entro i limiti indicati sopra',
	GrantValidationContract:
		'{address}, interpellato prima di ogni esecuzione: può rifiutarne una, non spostare token',
	GrantSignedTransfer: 'fino a {amount} del token {token}',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} byte, selettore di funzione {selector}',
	SafeDataShort: '{n} byte (meno di un selettore)',
	SafeOperationInvalid: '{n}: operazione non valida (0 è CALL, 1 è DELEGATECALL)',
	WhoeverExecutesIt: 'chi la esegue',
	RefundAtLeastEth:
		'almeno baseGas × prezzo del gas = {wei} wei (se l’esecutore paga quel prezzo del gas; è limitato da quello dell’esecutore), più il gas usato dall’esecuzione × prezzo del gas, in ETH',
	RefundAtLeastToken:
		'almeno baseGas × prezzo del gas = {n} unità grezze del token {token}, più il gas usato dall’esecuzione × prezzo del gas (non limitato dal prezzo del gas dell’esecutore)',
	SafeRefundPaidTo: 'pagato dal Safe a {receiver}: {refund}',
	SafePaysRefund:
		'Quando viene eseguita, il Safe paga con i propri fondi a {receiver}: {refund}; il pagamento avviene anche se la chiamata fallisce.',
	SafePaysRefundNamed:
		'Quando viene eseguita, il Safe paga con i propri fondi a {receiver}: {refund}; il pagamento avviene anche se la chiamata fallisce. Il destinatario è indicato nella transazione, quindi il pagamento va lì chiunque la esegua.',
	PaymentsToOthers:
		'{n|one:{n} elemento della contropartita va|many:{n} elementi della contropartita vanno|other:{n} elementi della contropartita vanno} a {to} invece che a chi crea l’ordine (commissioni e royalty si presentano così; e così anche una deviazione dei fondi).',
	RecipientOfItems: '{address} ({n|one:{n} elemento|many:{n} elementi|other:{n} elementi})',
	AllowanceEmptyReturn:
		'non determinato: {token} non risponde con un’autorizzazione di spesa (risposta vuota)',
	BatchCall: '{op} a {to}',
	BatchCallWithValue: '{op} a {to}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, nessun dato',
	BatchCallData: '{call}, {n} byte di dati (selettore {selector})',
	BatchCallDelegate:
		'{call}, {n} byte di dati (selettore {selector}): il codice di {to} viene eseguito come il Safe stesso (DELEGATECALL), con pieno controllo dello storage e degli asset del Safe; ciò che il selettore indica nell’ABI di un token qui non vale',
	BatchCallDataSays: '{call}, {n} byte di dati (selettore {selector}): {effects}',
	SeaportFullOpen: 'solo esecuzione completa, chiunque può eseguirlo',
	SeaportPartialOpen: 'esecuzione parziale ammessa, chiunque può eseguirlo',
	SeaportFullRestrictedOfferer:
		'solo esecuzione completa, con restrizioni: può eseguirlo chi ha creato l’ordine, oppure chiunque con l’approvazione della zona (una zona può approvare chiunque)',
	SeaportPartialRestrictedOfferer:
		'esecuzione parziale ammessa, con restrizioni: può eseguirlo chi ha creato l’ordine, oppure chiunque con l’approvazione della zona (una zona può approvare chiunque)',
	SeaportFullRestrictedZone:
		'solo esecuzione completa, con restrizioni: può eseguirlo la zona stessa, oppure chiunque con la sua approvazione, comprese le esecuzioni di chi ha creato l’ordine (una zona può approvare chiunque)',
	SeaportPartialRestrictedZone:
		'esecuzione parziale ammessa, con restrizioni: può eseguirlo la zona stessa, oppure chiunque con la sua approvazione, comprese le esecuzioni di chi ha creato l’ordine (una zona può approvare chiunque)',
	SeaportContractOrder: 'ordine di contratto',
	SeaportUnknownOrderType: 'non noto',
	SeaportNoConduit: 'nessuno: è Seaport stesso a trasferire gli elementi',
	SeaportThroughConduit: '{key}: gli elementi passano da quel conduit',
	SeaportItemNative: 'moneta nativa (ETH su Ethereum)',
	SeaportItemCriteria: '{standard}, qualsiasi id che corrisponde a una radice di criteri',
	SeaportItemUnknown: 'un tipo di elemento non noto',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: '{start} all’inizio, poi gradualmente {end} alla fine',
	SeaportItem: '{kind}, token {token}, importo {amount}',
	SeaportItemId: '{kind}, token {token}, id o criteri {id}, importo {amount}',
	SeaportItemTo: '{kind}, token {token}, importo {amount}, destinatario {to}',
	SeaportItemIdTo: '{kind}, token {token}, id o criteri {id}, importo {amount}, destinatario {to}',
	CowSell: 'vendita',
	CowBuy: 'acquisto',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'il proprietario dell’ordine (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} ({asset})',
	OneInchProceedsMaker: 'chi crea l’ordine (receiver 0)',
	OneInchNeverExpires: 'mai (expiration 0)',
	OneInchAnyoneFills: 'chiunque',
	OneInchOnlySuffix: 'solo un indirizzo che termina con {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'nessuna esecuzione parziale',
	OneInchMultipleFills: 'più esecuzioni consentite',
	OneInchPreInteraction: 'chiamata di pre-interazione',
	OneInchPostInteraction: 'chiamata di post-interazione',
	OneInchEpochManager: 'controllo dell’epoch manager',
	OneInchHasExtension: 'ha un’estensione',
	OneInchUsesPermit2: 'usa Permit2',
	OneInchUnwrapsWeth: 'converte i WETH in ETH',
	DisplayRows: '{rows}',
	DisplayRow: '{label} {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label} {value}',
	EthStaysInAccount:
		'resta nell’account: 1 ETH inviato all’account da un altro indirizzo c’è ancora dopo la chiamata (rilevato con una chiamata di prova)',
	EthRefusedByAccount:
		'viene rifiutato: un semplice trasferimento di 1 ETH all’account fallisce quando l’account esegue il codice del delegato (rilevato con una chiamata di prova)',
	EthForwardedGone:
		'1 ETH che un altro indirizzo invia all’account, quando l’account esegue il codice di {delegate}, non resta: sparisce dall’account. Così si comporta uno sweeper: chi controlla l’indirizzo in cui finisce ottiene ciò che l’account riceve (rilevato con una chiamata di prova).',
	EthForwardedTo:
		'1 ETH che un altro indirizzo invia all’account, quando l’account esegue il codice di {delegate}, non resta: va a {to}. Così si comporta uno sweeper: chi controlla quell’indirizzo ottiene ciò che l’account riceve (rilevato con una chiamata di prova).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'un altro indirizzo',
	TokensLeaveAccount:
		'Con l’account che detiene un po’ di USDC, USDT e WETH (ipotesi), i token {symbols} sono usciti dall’account su chiamata di {callers}, quando l’account esegue il codice di {delegate}: ciò che l’account possiede può essere preso senza la sua chiave (rilevato con una chiamata di prova).',
	ControllerNamedByCode:
		'{controller}, indicato dal codice di {delegate}, ha fatto sì che l’account inviasse ETH tramite {through}, senza nessuna firma dell’account: quando l’account esegue il codice di {delegate}, chi controlla quell’indirizzo controlla ciò che l’account possiede (rilevato con una chiamata di prova).',
	ControllerIsOwner:
		'{controller}, che l’account indica come proprio proprietario, ha fatto sì che l’account inviasse ETH tramite {through}, senza nessuna firma dell’account: quando l’account esegue il codice di {delegate}, chi controlla quell’indirizzo controlla ciò che l’account possiede (rilevato con una chiamata di prova).',
	OrdersRefused:
		'rifiutato: quando un indirizzo diverso dall’account gli chiede, tramite {tried}, di inviargli 1 wei, l’account non lo fa (rilevato con una chiamata di prova; altre funzioni e altri chiamanti non sono stati provati)',
	OrdersRefusedNamed:
		'rifiutato: quando un indirizzo diverso dall’account gli chiede, tramite {tried}, di inviargli 1 wei, l’account non lo fa; e nemmeno per {n|one:l’indirizzo indicato|many:gli indirizzi indicati ({n})|other:gli indirizzi indicati ({n})} dal codice del suo delegato (rilevato con una chiamata di prova; altre funzioni e altri chiamanti non sono stati provati)',
	AnyoneMakesSend:
		'Un indirizzo diverso dall’account, senza chiave né firma, ha fatto sì che l’account inviasse ETH tramite {through}: quando l’account è delegato a {delegate}, chiunque può prenderne gli asset (rilevato con una chiamata di prova).',
	BatchChangesSafe:
		'{n|one:Una chiamata del gruppo è diretta a|many:{n} chiamate del gruppo sono dirette a|other:{n} chiamate del gruppo sono dirette a} {names} del Safe stesso: {n|one:cambia|many:cambiano|other:cambiano} chi controlla il Safe o che cosa può agire per suo conto.'
} satisfies Partial<Record<MsgKey, Template>>;

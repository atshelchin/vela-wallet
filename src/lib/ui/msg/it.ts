/**
 * Il testo italiano di ogni id dei messaggi del core (core round 24): per chi usa un wallet, con
 * frasi semplici e le parole del glossario della lingua. Il significato è quello del modello
 * inglese del core: che cosa è stato letto, che cosa non è stato controllato, di chi sono le
 * parole, che cosa non è determinato, né più forte né più debole. Gli slot sono gli stessi
 * (`msg.spec.ts` li confronta). La citazione la mette tra virgolette il renderer: il modello non
 * aggiunge virgolette sue.
 *
 * Un valore non si accorda: articolo e preposizione li porta il nome italiano davanti («la rete
 * {network}», «il token {token}», «il contratto {contract}»). Le frasi annidate degli RPC (`Rpc*`)
 * hanno il loro articolo e stanno come soggetto o dopo «secondo», «tramite». `NetworkById` comincia
 * con «con chain ID» e segue «la rete». Un orario che può anche essere «mai» o «la fine del blocco»
 * va dopo i due punti («scadenza: {until}»).
 */
import type { Templates } from './types.ts';
import { IT_CONTRACTS } from './cat/contracts.it.ts';
import { IT_SIMULATION } from './cat/simulation.it.ts';
import { IT_REPORT } from './cat/report.it.ts';
import { IT_BASIS } from './cat/basis.it.ts';
import { IT_TITLES } from './cat/titles.it.ts';
import { IT_ROWS } from './cat/rows.it.ts';
import { IT_SIGNATURE } from './cat/signature.it.ts';
import { IT_FIELDS } from './cat/fields.it.ts';

const NO_EFFECTS =
	'Non è possibile mostrare né un esito positivo né un fallimento, quindi non si mostra nessun effetto.';

const NETWORK_RULES =
	'Le regole proprie della rete {network} in vigore a questo blocco, secondo la tabella di Elume: {fork}, basate sulle regole {spec} di Ethereum';

const DESCRIPTOR_ACCOUNT =
	'È la versione dell’autore del descrittore, applicata agli argomenti della richiesta; non è ricavata dal codice del contratto';

const NOW_PREFACE_END =
	'quindi non può essere inviata di nuovo così com’è; questa esecuzione ignora il nonce ed esegue solo la sua chiamata. Una chiamata riuscita una volta può fallire se ripetuta: un ordine già eseguito, una firma o un nonce già usati, una scadenza o un orario del blocco già passati.';

export const IT = {
	...IT_CONTRACTS,
	...IT_SIMULATION,
	...IT_REPORT,
	...IT_SIGNATURE,
	...IT_ROWS,
	...IT_BASIS,
	...IT_TITLES,
	...IT_FIELDS,
	// --- La richiesta ---
	MethodNotStated: 'non indicato: la richiesta non ha un involucro JSON-RPC',
	EnvelopeReadAsBatch:
		'nessuno: letta come parametri di wallet_sendCalls (un gruppo di chiamate, EIP-5792), perché contiene {fields}',
	UnknownObjectFields:
		'L’oggetto non ha un campo "method" e non è né una transazione ({{"to", "data", "value", …}}), né un gruppo di chiamate (wallet_sendCalls: {{"calls", …}}), né un messaggio strutturato EIP-712 ({{"types", "primaryType", "domain", "message"}}), né un’operazione utente ERC-4337 ({{"sender", "nonce", "callData", …}}), né una transazione Safe nel formato in cui Safe la esporta. I suoi campi: {fields}.',
	ChosenChainDiffers:
		'La richiesta indica il chain ID {request}; tu hai scelto il chain ID {chosen}. Viene letta e simulata sulla rete con chain ID {request}, quella su cui il wallet la invierebbe.',
	// --- Gruppi di chiamate (EIP-5792) ---
	BatchNoCalls: 'Il gruppo non ha chiamate: “calls” è vuoto.',
	BatchCallsNotList: '“calls” deve essere una lista di chiamate.',
	BatchCallNotObject: 'La chiamata n. {call} non è un oggetto con “to”, “data” o “value”.',
	BatchCallEmpty:
		'La chiamata n. {call} non ha né un destinatario (“to”) né dati (“data”): non c’è niente da inviare.',
	BatchAtomicNotBool: '“atomicRequired” deve essere true o false.',
	BatchChainsDiffer:
		'Le chiamate indicano reti diverse (chain ID {first} e {second}); una richiesta si invia su una sola rete.',
	BatchUnknownField:
		'Ha “calls”, come un gruppo di chiamate (wallet_sendCalls), ma anche il campo {field}, che un gruppo non ha.',
	BatchPreparedCalls:
		'Ha “calls” e “key”: è wallet_prepareCalls di ERC-7836, che prepara chiamate da firmare in seguito; Elume non lo legge ancora.',
	BatchAtomic:
		'{n|one:Il wallet deve eseguire la chiamata senza nient’altro in mezzo: o ha effetto per intero o non ha effetto|many:Il wallet deve eseguire tutte e {n} le chiamate insieme: o hanno effetto tutte o nessuna, senza nient’altro in mezzo|other:Il wallet deve eseguire tutte e {n} le chiamate insieme: o hanno effetto tutte o nessuna, senza nient’altro in mezzo}.',
	BatchNotAtomic:
		'{n|one:Il wallet può inviare la chiamata da sola, come una transazione a parte|many:Il wallet può inviare le {n} chiamate una per una: se una fallisce, quelle precedenti potrebbero aver già avuto effetto|other:Il wallet può inviare le {n} chiamate una per una: se una fallisce, quelle precedenti potrebbero aver già avuto effetto}.',
	BatchAtomicityNotStated: 'La richiesta non dice se le chiamate debbano essere eseguite insieme.',
	BatchExecutionUndetermined:
		'Come il wallet esegue il gruppo (come una sola transazione tramite il codice dell’account stesso, o come più transazioni) dipende dal wallet e dall’account, non da questa richiesta.',
	BatchVersionUnknown:
		'{version}: non è una versione che Elume conosce (1.0, 2.0.0); i suoi campi sono letti come nella 2.0.0',
	CapabilityPaymaster:
		'La commissione potrebbe pagarla qualcun altro: la richiesta chiede al wallet di usare il paymaster su {host} (ERC-7677). Chi paga, e a quali condizioni, riguarda il wallet e quel servizio; non viene simulato.',
	CapabilityPaymasterNoHost:
		'La commissione potrebbe pagarla qualcun altro: la richiesta chiede al wallet di usare un paymaster (ERC-7677). Chi paga, e a quali condizioni, riguarda il wallet e quel servizio; non viene simulato.',
	CapabilityOptional:
		'La richiesta chiede al wallet la funzionalità {name}, indicata come facoltativa: un wallet che non ce l’ha può ignorarla.',
	CapabilityRequired:
		'La richiesta esige dal wallet la funzionalità {name}: un wallet che non la gestisce deve rifiutare l’intera richiesta (EIP-5792). Che cosa faccia la funzionalità non è modellato qui.',
	BatchRunInOrder:
		'Le chiamate sono simulate in ordine; ognuna vede ciò che hanno cambiato quelle precedenti.',
	BatchRunAccountNoCode:
		'Eseguite come {n|one:{n} transazione inviata|many:{n} transazioni inviate|other:{n} transazioni inviate} dall’account, in ordine; in ogni chiamata il mittente (msg.sender) è l’account. Per eseguirle insieme, un wallet deve prima aggiornare questo account (EIP-7702); quell’aggiornamento non è in questa richiesta e non viene simulato.',
	BatchRunAccountDelegated:
		'L’account ha delegato il proprio codice a {delegate} (EIP-7702). Le chiamate vengono simulate come se le inviasse direttamente l’account; quel codice, tramite cui il wallet le eseguirebbe, non viene eseguito e può aggiungere controlli o effetti non mostrati qui.',
	BatchRunAccountContract:
		'L’account è un contratto (uno smart account). Le chiamate vengono eseguite come se l’account le inviasse una per una; in realtà le esegue il suo codice, che può aggiungere controlli, commissioni o effetti non mostrati qui.',
	BatchRunAccountNotRead:
		'Ogni chiamata viene eseguita come inviata dall’account stesso, in ordine (msg.sender e tx.origin sono l’account). Non è stato controllato se l’account sia un account semplice, un account delegato o un contratto: uno smart account, o un wallet che usa EIP-7702, esegue un gruppo tramite codice che può aggiungere controlli o effetti non mostrati qui.',
	BatchCapabilitiesNotRun: 'Le funzionalità del wallet richieste ({names}) non vengono eseguite.',
	RunStoppedInBuiltin: `L’esecuzione si è fermata dentro {address}, il cui codice su questa rete fa le veci di una funzione integrata che Elume non esegue. ${NO_EFFECTS}`,
	RunStoppedInNamedBuiltin: `L’esecuzione si è fermata dentro {address}, che su questa rete è {builtin}: una funzione integrata che Elume non esegue. ${NO_EFFECTS}`,
	RunStoppedAtReservedAddress: `L’esecuzione ha chiamato {address}, che non ha codice e non è un precompilato di Ethereum: su questa rete potrebbe essere una funzione integrata, che Elume non esegue. ${NO_EFFECTS}`,
	RunUsedAbsentOpcode: `Durante l’esecuzione è stato eseguito {opcode}, che questa rete non ha; Elume lo ha eseguito come su Ethereum. ${NO_EFFECTS}`,
	RunReadUnknownValue: `Durante l’esecuzione è stato letto {opcode}, il cui valore su questa rete Elume non conosce. ${NO_EFFECTS}`,
	RunOutcomeInconclusive: 'non conclusivo: né un esito positivo né un fallimento',
	RunOutcomeNotRun: 'non eseguita: una chiamata precedente non è andata a buon fine',
	RunOutcomeSucceeds: 'va a buon fine',
	RunUsedOpcodeNotModelled: `Durante l’esecuzione è stato eseguito {opcode} con un trasferimento di valore, che questa rete controlla e registra a modo suo; Elume non lo modella. ${NO_EFFECTS}`,
	RunReadL1BlockHash: `Durante l’esecuzione è stato letto BLOCKHASH, che su questa rete risponde con gli hash dei blocchi di Ethereum come li conserva ArbOS; Elume non lo modella. ${NO_EFFECTS}`,
	RunUsedMissingNativeCoin: `L’esecuzione sposta o legge la moneta nativa, che questa rete non ha: la rete rifiuta i trasferimenti di valore e legge ogni saldo come 0. ${NO_EFFECTS}`,
	RunPrecompileInputTooLarge: `L’esecuzione ha dato al precompilato {address} un input di {length} byte, più di quanto questa rete accetti lì ({max} byte): sulla blockchain potrebbe fallire dove l’esecuzione di Elume non fallisce. ${NO_EFFECTS}`,
	RunValueRefused: `L’esecuzione sposta USDC nativi verso o da {address}, cosa che questa rete rifiuta (l’indirizzo zero, o un account nel suo elenco di indirizzi bloccati). ${NO_EFFECTS}`,
	RunBelowReserve: `L’esecuzione lascia {address} con meno di 10 MON dopo aver speso i suoi MON, e la regola del saldo di riserva di Monad può far fallire (revert) una transazione così. ${NO_EFFECTS}`,
	RunGasAboveUnconfirmedCap: `La richiesta indica {gas} gas, oltre il limite di {cap} per transazione che Elume presume per questa rete, un limite non confermato dalle fonti della rete: non si sa se la rete la rifiuti. ${NO_EFFECTS}`,
	NetworkRules: `${NETWORK_RULES}. Fuori dal modello: {gaps}.`,
	NetworkRulesComplete: `${NETWORK_RULES}. Non manca niente di ciò che la tabella indica come diverso.`,
	NetworkRulesReplayed: `${NETWORK_RULES}. {n|one:{n} transazione campione della rete, rieseguita e confrontata con le tracce della rete (novembre 2026), ha riprodotto|many:{n} transazioni campione della rete, rieseguite e confrontate con le tracce della rete (novembre 2026), hanno riprodotto ciascuna|other:{n} transazioni campione della rete, rieseguite e confrontate con le tracce della rete (novembre 2026), hanno riprodotto ciascuna} l’esito, il gas di esecuzione, i log e le modifiche di stato della blockchain, commissioni a parte. Fuori dal modello: {gaps}.`,
	NetworkRulesBuiltinsReplayed: `${NETWORK_RULES}, con le funzioni integrate della moneta nativa della rete eseguite qui. {n|one:{n} transazione della rete (blocchi interi, campionati a novembre 2026), rieseguita e confrontata con le ricevute della blockchain, ha riprodotto|many:{n} transazioni della rete (blocchi interi, campionati a novembre 2026), rieseguite e confrontate con le ricevute della blockchain, hanno riprodotto ciascuna|other:{n} transazioni della rete (blocchi interi, campionati a novembre 2026), rieseguite e confrontate con le ricevute della blockchain, hanno riprodotto ciascuna} l’esito, il gas usato e i log, e il saldo nativo di ogni account alla fine del suo blocco corrispondeva, commissioni a parte. Fuori dal modello: {gaps}.`,
	NetworkRulesBuiltinsUnreplayed: `${NETWORK_RULES}, con le funzioni integrate della moneta nativa della rete eseguite qui da un codice controllato solo rieseguendo transazioni sulle ricevute della testnet, non su quelle di questa rete. Fuori dal modello: {gaps}.`,
	NetworkRulesUnknown:
		'Le regole attuali di Ethereum ({fork}, su {spec}): Elume non conosce le regole della rete con chain ID {chain}, quindi dove differiscono (costi del gas, commissioni, funzioni integrate, valori letti dal blocco) l’esito mostrato potrebbe non essere quello che produce quella rete.',
	NetworkRulesUnknownAtBlock:
		'Le regole attuali di Ethereum ({fork}, su {spec}): la tabella di Elume ha le regole della rete {network} solo da un blocco successivo, quindi dove differiscono l’esito mostrato potrebbe non essere quello che ha prodotto quella rete.',
	RulesUnconfirmed:
		'Non confermato dalle fonti della rete {network}, quindi l’esecuzione può differire dalla blockchain su questi punti: {items}.',
	// --- Pezzi che altre frasi incorporano ---
	InCode: '{ident}',
	// --- Visualizzazione ERC-7730 ---
	DescriptorInRegistry: '{path} nel registro ufficiale',
	DescriptorInRegistryViaImplementation:
		'{path} nel registro ufficiale, legato all’implementazione del proxy (vedi il controllo del contratto)',
	DescriptorNoneFoundNoReason: 'nessuno trovato',
	DescriptorNoneForAddress:
		'nessuno trovato: nessun descrittore per la rete con chain ID {chain} e l’indirizzo {address}',
	DescriptorNoneUnsupportedDomain:
		'non cercato: i descrittori si cercano solo per messaggi EIP-712 il cui dominio ha chainId e verifyingContract',
	RenderedWithErc20Template:
		'Il registro non ha un descrittore per questo contratto, ma il selettore della funzione è uno di quelli ERC-20, quindi gli argomenti sono mostrati come una chiamata ERC-20. Un selettore è di soli 4 byte: non è confermato che questo contratto si comporti come un token standard.',
	TemplateSaysWithFields:
		'{intent}, con i campi qui sotto: gli argomenti decodificati secondo la funzione ERC-20 indicata dal selettore. È il codice del contratto a decidere che cosa fa davvero la chiamata.',
	TemplateSays:
		'{intent}: gli argomenti decodificati secondo la funzione ERC-20 indicata dal selettore. È il codice del contratto a decidere che cosa fa davvero la chiamata.',
	DescriptorSaysWithFieldsAttested: `{intent}, con i campi qui sotto. ${DESCRIPTOR_ACCOUNT}, anche se un auditor di cui ti fidi ha attestato il descrittore.`,
	DescriptorSaysAttested: `{intent}. ${DESCRIPTOR_ACCOUNT}, anche se un auditor di cui ti fidi ha attestato il descrittore.`,
	DescriptorSaysWithFields: `{intent}, con i campi qui sotto. ${DESCRIPTOR_ACCOUNT}, e nessun auditor di cui ti fidi ha attestato il descrittore.`,
	DescriptorSays: `{intent}. ${DESCRIPTOR_ACCOUNT}, e nessun auditor di cui ti fidi ha attestato il descrittore.`,
	NamesShownForAddresses:
		'I nomi e i simboli dei token vengono dai contratti dei token stessi, e i nomi ENS da record inversi controllati anche con la risoluzione diretta: un contratto può chiamarsi in qualsiasi modo. L’indirizzo è mostrato accanto a ogni nome.',
	DescriptorAttested:
		'{auditor} ha attestato questo descrittore (UID {uid}): dalla firma si recupera l’auditor, la firma copre l’hash del descrittore così come è mostrato qui, e l’attestazione non è revocata su EAS',
	NoTrustedAuditors:
		'Nelle impostazioni non hai indicato nessun auditor, quindi non si è controllato se qualcuno abbia attestato questo descrittore. Considera la visualizzazione un’anteprima: aggiungi l’indirizzo di un auditor per controllarne le attestazioni.',
	DescriptorKeyDiffers:
		'La chiave di formato del descrittore è {key}, mentre la funzione dell’ABI verificata è {abi}: stesso selettore con tipi diversi, quindi il descrittore mostra questi byte come qualcosa che non sono.',
	RenderingMisreads:
		'{path}: il motore dei descrittori ha letto {shown}, una decodifica rigorosa legge {strict}.',
	UnshownArgumentsInMessage:
		'{paths} {n|one:è nel messaggio, ma il descrittore non lo mostra né lo segna come nascosto|many:sono nel messaggio, ma il descrittore non li mostra né li segna come nascosti|other:sono nel messaggio, ma il descrittore non li mostra né li segna come nascosti}.',
	UnshownArgumentsInCall:
		'{paths} {n|one:è nella chiamata, ma il descrittore non lo mostra né lo segna come nascosto|many:sono nella chiamata, ma il descrittore non li mostra né li segna come nascosti|other:sono nella chiamata, ma il descrittore non li mostra né li segna come nascosti}; gli argomenti decodificati nel controllo del contratto li mostrano tutti.',
	CoverageButTrailing:
		'ogni argomento {whole:di} è mostrato o segnato come nascosto dal descrittore; nessuna visualizzazione mostra i byte che seguono ({bytes})',
	TrailingBytesNoRendering:
		'Dopo tutti gli argomenti letti dalla visualizzazione, i dati della chiamata contengono ancora {bytes} byte: il contratto chiamato può leggerli, e niente qui mostra che cosa contengono.',
	CoverageComplete: 'ogni argomento {whole:di} è mostrato o segnato come nascosto dal descrittore',
	HiddenOnPurpose:
		'{paths}: l’autore del descrittore li ha segnati come mai visibili, ritenendo che non valesse la pena mostrarli.',
	// --- Schede: codice, codice sorgente, nomi, profili ---
	CardHasCode: '{address}: ha codice',
	CardNoCode: '{address}: nessun codice',
	HasCode: 'ha codice',
	NoCode: 'nessun codice',
	SourcesReproduced: 'codice sorgente riprodotto qui',
	ChannelServesSources: '{channel} fornisce codice sorgente verificato',
	NoVerifiedSources: 'nessun codice sorgente verificato trovato',
	SourcesNotCheckedNoCode: 'codice sorgente non controllato: nessun codice all’indirizzo',
	SourcesNotCheckedUnreadable:
		'codice sorgente non controllato: non è stato possibile leggere il codice',
	SourcesNotCheckedDelegated:
		'codice sorgente non controllato: un account delegato a {delegate} (il suo codice è il designatore di delega 0xef0100…): il codice sorgente del delegato è nella scheda del delegato',
	Name: '{name}',
	ProfileNotAskedNoExplorer: 'non interpellato: Elume non conosce un explorer per questa rete',
	ProfileAskedNoAnswerYet: 'interpellato ({url}), ancora nessuna risposta',
	ProfileAnswered: 'ha risposto ({url})',
	ProfileAskedNoUsableAnswer: 'interpellato ({url}), nessuna risposta utilizzabile',
	ProfileAskedHttp: 'interpellato ({url}), nessuna risposta utilizzabile: HTTP {status}',
	// --- Liste ---
	OnBlockList:
		'questo indirizzo è nella lista {title}, un elenco di indirizzi bloccati pubblicato da {publisher} (la voce: {entry})',
	TokenListNamesTokenWithDecimals:
		'la lista {title} di {publisher} indica questo indirizzo come il token {token} ({decimals} decimali)',
	TokenListNamesTokenWithDecimalsS:
		'la lista {title} di {publisher} indica questo indirizzo come il token {token} ({decimals} decimali)',
	TokenListNamesToken:
		'la lista {title} di {publisher} indica questo indirizzo come il token {token}',
	TokenListNamesTokenS:
		'la lista {title} di {publisher} indica questo indirizzo come il token {token}',
	AllowListNames: 'la lista {title} di {publisher} indica questo indirizzo come {entry}',
	AllowListNamesS: 'la lista {title} di {publisher} indica questo indirizzo come {entry}',
	OnNoList: 'in nessuna lista',
	ListNotLoaded: 'non controllato: non è stato possibile caricare la lista {title} ({why})',
	ListNotFetchedYet: 'non ancora scaricata',
	ListNotFetchedForChain: 'non scaricata per la rete con chain ID {chain}',
	ListTooManyEntries: 'più di {n} voci',
	ListFileHttp: '{file}: HTTP {status}',
	ListFileTooLarge: '{file}: oltre il limite di dimensione',
	ListFileNotJson: '{file}: non è JSON',
	ListFileFailed: '{file}: {reason}',
	// --- Digest ---
	DigestOf: '{digest} ({covers})',
	CoversCalldataTo: 'i dati della chiamata (verso {to}), {bytes} byte',
	CoversCalldataCreation: 'i dati della chiamata (una creazione di contratto), {bytes} byte',
	CoversCallTo: 'la chiamata n. {n} (verso {to}), {bytes} byte',
	CoversCallCreation: 'la chiamata n. {n} (una creazione di contratto), {bytes} byte',
	CoversTypedData: 'il messaggio strutturato',
	CoversMessage: 'il messaggio, {bytes} byte',
	// --- Orari ---
	TimeAt: '{time} ({unix})',
	TimeLargestDate: '{time} ({unix}, il valore massimo di uint{bits}: una data, non “mai”)',
	TimeNeverLargest: 'mai (il valore massimo di uint{bits})',
	TimeNeverInPractice: '{time} ({unix}): in pratica mai',
	TimeBeyond9999: '{n}, oltre l’anno 9999: in pratica mai',
	// --- Che cosa concede una chiamata, in base al selettore ---
	RawUnitsUnlimitedInEffect: '{n}, di fatto senza limite (2^128 unità grezze o più)',
	RawUnits: '{n|one:{n} unità grezza|many:{n} unità grezze|other:{n} unità grezze}',
	ExpiresEndOfBlock: 'la fine del blocco in cui viene impostata (expiration 0)',
	Permit2At: 'Permit2 ({address})',
	NotPermit2At: '{address} (con le funzioni di Permit2, ma non all’indirizzo canonico di Permit2)',
	DelegateScopeComet:
		'in Compound III (Comet; allow si trova nella sua estensione CometExt) un manager può prelevare e trasferire l’asset base e il collaterale dell’account, e prendere in prestito per conto dell’account (hasPermission di Comet).',
	DelegateScopeMorpho:
		'in Morpho Blue un indirizzo autorizzato può prelevare, prendere in prestito e prelevare collaterale per conto dell’account (_isSenderAuthorized di Morpho).',
	DelegateScopeAave:
		'in Aave V3 chi riceve la delega può prendere in prestito a carico di chi delega, fino all’importo firmato (delega di credito): il debito è di chi delega.',
	DelegateScopeUnknown:
		'che cosa possa fare lì un delegato (prendere in prestito, riscattare, spostare posizioni) dipende dal suo codice.',
	SetsAllowance:
		'Imposta a {amount} l’autorizzazione di spesa di {spender} sui token del mittente presso il contratto {contract}: {spender} può poi trasferirli in qualsiasi momento, finché l’autorizzazione non viene esaurita o revocata.',
	RaisesAllowance:
		'Aumenta di {amount} l’autorizzazione di spesa di {spender} sui token del mittente presso il contratto {contract}: {spender} può poi trasferirli in qualsiasi momento, finché l’autorizzazione non viene esaurita o revocata.',
	ApprovesCollection:
		'Permette a {operator} di trasferire ogni token che il mittente detiene presso il contratto {contract}, ora e in futuro, fino alla revoca.',
	MakesOwner:
		'Rende {owner} proprietario del contratto {contract}: ciò che il proprietario può fare lì (sostituirne il codice, impostarne i parametri, spostare ciò che detiene) dipende dal suo codice.',
	PointsAtNewCode:
		'Fa puntare il contratto {contract} a un nuovo codice, {code}: da quel momento è quel codice a decidere che cosa fa il contratto {contract}.',
	MakesAdmin:
		'Rende {admin} amministratore del contratto {contract}, con la possibilità di sostituirne il codice.',
	CreditDelegation:
		'Permette a {delegatee} di prendere in prestito fino a {amount} dell’asset di questo token di debito a carico del mittente (delega di credito di Aave V3, approveDelegation sul contratto {contract}, come la definisce DebtTokenBase di Aave): il debito è del mittente, gli asset presi in prestito vanno a chi riceve la delega.',
	SubmitsDelegateSignature:
		'Presenta la firma di {owner} che permette a {who} di agire per conto di quell’account presso il contratto {contract} ({function}): {scope}',
	GrantsDelegate:
		'Permette a {who} di agire per conto del mittente presso il contratto {contract} ({function}): {scope}',
	GrantsRole:
		'Assegna a {who} il ruolo {role} presso il contratto {contract}: ciò che il ruolo permette dipende dal suo codice.',
	SendsRawUnits:
		'Invia {n|one:{n} unità grezza|many:{n} unità grezze|other:{n} unità grezze} del token {contract} a {recipient}.',
	SetsAllowanceByPermit:
		'Imposta a {amount} l’autorizzazione di spesa di {spender} sui token {senders|true:del mittente|false:di {owner} (non del mittente)} presso il contratto {contract}, con una firma Permit di {owner} ({usable}): {spender} può poi trasferirli in qualsiasi momento, finché l’autorizzazione non viene esaurita o revocata.',
	SetsAllowanceByDaiPermit:
		'Imposta a {amount} l’autorizzazione di spesa di {spender} sui token {senders|true:del mittente|false:di {owner} (non del mittente)} presso il contratto {contract}, con una firma Permit di {owner} ({usable}; il permit allowed di DAI, senza limite): {spender} può poi trasferirli in qualsiasi momento, finché l’autorizzazione non viene esaurita o revocata.',
	UsableAnyTimeDai:
		'utilizzabile in qualsiasi momento: per DAI, expiry 0 significa nessuna scadenza',
	UsableUntil: 'utilizzabile fino alla scadenza ({time})',
	SelfPermit:
		'Fa sì che il contratto {contract} presenti al token {token} la firma Permit del mittente (selfPermit): presso quel token, l’autorizzazione di spesa del contratto {contract} sui token del mittente diventa {amount}, fino a esaurimento o revoca.',
	SelfPermitIfNecessary:
		'Fa sì che il contratto {contract} presenti al token {token} la firma Permit del mittente (selfPermit): presso quel token, l’autorizzazione di spesa del contratto {contract} sui token del mittente diventa {amount}, fino a esaurimento o revoca (IfNecessary: solo se l’autorizzazione attuale è inferiore a quel valore; altrimenti non si presenta niente e l’autorizzazione resta com’è).',
	Permit2Approves:
		'Permette a {spender} di spostare, tramite {permit2}, i token {token} del mittente fino a {amount} (scadenza: {until}). Permit2 sposta un token solo se il mittente ha autorizzato Permit2 su quel token.',
	Permit2SubmitsPermit:
		'Presenta a {permit2} una firma Permit di {owner} (scadenza: {deadline}): {spender} può poi spostare token {senders|true:del mittente|false:di {owner} (non del mittente)} entro questi limiti: {allowances}. Permit2 sposta un token solo se il suo proprietario ha autorizzato Permit2 su quel token.',
	UpToAtUntil: 'fino a {amount} del token {token}, scadenza: {until}',
	Permit2MovesUnderAllowances:
		'Tramite {permit2} sposta {moves}, in base alle autorizzazioni di spesa registrate in Permit2 a favore del chiamante.',
	Permit2MovesBySignature:
		'Tramite {permit2} sposta {moves}, con una firma del proprietario dei token.',
	MovesFromSender: '{amount} del token {token} dal mittente a {to}',
	MovesFrom: '{amount} del token {token} da {from} a {to}',
	MovesAt: 'Sposta {what} da {from} a {to} presso il contratto {contract}.',
	AmountOfTokenId: '{n} del token con id {id}',
	TokenId: 'il token con id {id}',
	RawUnitsOrTokenId:
		'{id|one:{id} unità grezza|many:{id} unità grezze|other:{id} unità grezze} (o il token con id {id})',
	BySelector:
		'{what} La funzione è identificata dal suo selettore di 4 byte come {signature}; un’altra funzione potrebbe avere lo stesso selettore, ed è il codice del suo contratto a decidere che cosa fa.',
	InCallsBySelector:
		'{path^}: {what} La funzione è identificata dal suo selettore di 4 byte come {signature}; un’altra funzione potrebbe avere lo stesso selettore, ed è il codice del suo contratto a decidere che cosa fa.',
	InnerCall: 'nella chiamata interna n. {n} ({signature})',
	// --- La forma della richiesta ---
	AddressIfIncluded: '{address} (se la transazione viene inclusa)',
	CreateAddressNoSender: 'non noto: la richiesta non indica un mittente',
	CreateAddressNoNonce: 'non noto: dipende dal nonce, che la richiesta lascia al wallet',
	PlainTransferByShape:
		'Non ci sono dati della chiamata, quindi non si indica nessuna funzione. Se il destinatario è un contratto, il suo codice receive o fallback viene comunque eseguito; questo non è stato controllato.',
	CallsFunctionOn:
		'Chiama la funzione {selector} su {to}. Il controllo del contratto qui sotto identifica la funzione e ne decodifica gli argomenti dove può; la sezione ERC-7730 mostra come li descrive un descrittore, se ne esiste uno.',
	CallsFunctionOnRecipient:
		'Chiama la funzione {selector} sul destinatario. Il controllo del contratto qui sotto identifica la funzione e ne decodifica gli argomenti dove può; la sezione ERC-7730 mostra come li descrive un descrittore, se ne esiste uno.',
	CallWithoutSelector:
		'I dati della chiamata sono più corti di 4 byte, quindi non indicano nessuna funzione; li riceverebbe il codice fallback del destinatario.',
	DeploymentInitCode:
		'Non c’è un destinatario, quindi i dati della chiamata vengono usati come init code di un nuovo contratto. Che cosa faccia quel contratto non è stato esaminato.',
	// --- Il riepilogo ---
	NotReducedToItems:
		'Non è ridotto alle voci del riepilogo: il report completo qui sotto dice che cosa se ne sa.',
	ItemsFromRequestData:
		'La simulazione non lo mostra, quindi le voci qui sono ciò che indicano i dati della richiesta, non ciò che mostra la sua esecuzione.',
	BackNotSplitPerItem:
		'L’ordine dà {given} elementi insieme in cambio di un solo elemento pagato a chi lo crea: ciò che torna indietro non è diviso tra gli elementi dati, quindi è elencato nell’ordine qui sopra, non con ciascun elemento qui.',
	// --- Firme ---
	TokenHonoursPermitUnchecked:
		'Non si controlla se il contratto all’indirizzo di verifica implementi EIP-2612 come da specifica; lo decide il suo codice.',
	// --- Autorizzazioni di spesa usate da un’esecuzione ---
	OnlyLosesAssets:
		'Nello stato osservato {account} perde soltanto asset (gas a parte). Un pagamento o un regalo si presentano così, e così anche una richiesta che li invia dove il firmatario non intendeva: controlla dove vanno.',
	AllowanceLeftNotDetermined:
		'{owner} ha concesso a {spender} un’autorizzazione di spesa su {token} in questa esecuzione, e poi {spender} ha spostato quei token: quanto ne resta non è determinato, perché allowance() del token non risponde dopo le chiamate.',
	// --- Controlli del contratto ---
	SelectorNotInAbi:
		'Il selettore {selector} non è nell’ABI qui sopra. La chiamata potrebbe raggiungere codice che questo controllo non ha identificato (un proxy personalizzato, o una funzione fallback).',
	NotAContract:
		'L’RPC non ha restituito codice a questo indirizzo al blocco letto: lì ora non viene eseguita nessuna funzione e i dati della chiamata sono solo dati; in seguito vi si può ancora creare un contratto. Non è stato cercato nient’altro.',
	// --- Ciò che la simulazione non modella ---
	SafeExecViaExecTransaction:
		'Eseguita come se il firmatario chiamasse execTransaction del Safe, quindi è il codice del Safe stesso a fare la chiamata, come sulla blockchain (msg.sender è il Safe; una DELEGATECALL esegue il codice della destinazione nel contesto del Safe stesso). Il firmatario fa le veci di chi la esegue: qui tx.origin e il chiamante di execTransaction sono il firmatario, e un guard che limita gli esecutori potrebbe decidere diversamente per un altro. Qui non vengono inviati ETH insieme alla chiamata: un esecutore che li invia aggiunge ETH a ciò che il Safe detiene per la chiamata.',
	ApprovalsAsApprovedHashes:
		'Le approvazioni dei proprietari sono fornite come firme approved-hash di Safe (v = 1); la transazione reale porta le loro firme vere. I controlli del Safe le trattano allo stesso modo; un guard che esamina i byte delle firme qui vede byte diversi.',
	SafeExecDirect:
		'Eseguita come se il Safe chiamasse direttamente la destinazione: msg.sender è il Safe, come sulla blockchain; qui tx.origin è il Safe invece di chi la esegue. Non vengono eseguiti i controlli delle firme dei proprietari e della soglia, il controllo del nonce, i controlli di un guard prima e dopo la chiamata, né l’eventuale rimborso del gas (gasPrice). Non viene eseguito nemmeno il codice del Safe; la chiamata è fatta come la fanno Safe 1.3.0 e 1.4.1 (il loro codice sorgente pubblicato).',
	NewContractNotExamined:
		'Del suo codice si mostra solo la dimensione: che cosa faccia, e se corrisponda a un codice sorgente pubblicato, qui non è controllato.',
	UserOpExecutionContext:
		'L’account viene chiamato dall’EntryPoint (msg.sender, come per un’operazione reale), ma qui tx.origin è l’EntryPoint invece del bundler, e callGasLimit non viene applicato.',
	RunThroughEntryPoint:
		'Inviata come la invia un bundler: handleOps con questa sola operazione, da un bundler sostitutivo che ne è anche il beneficiario, quindi la validazione dell’EntryPoint (firma, nonce, prefund, paymaster), l’esecuzione e postOp girano come sulla blockchain. Qui il gas ha un prezzo senza commissione base, quindi le commissioni pagate sono diverse; le altre operazioni di un bundler nello stesso bundle non vengono eseguite.',
	RefusedThenRunDirectly:
		'L’EntryPoint ha rifiutato questa operazione (vedi Validazione): inviata così com’è, non verrebbe eseguita, a meno che ciò che qui è fallito non sia qualcosa che fornisce solo un bundler. Ciò che si vede è la chiamata dell’account eseguita direttamente, senza validateUserOp, prefund o paymaster: ciò che farebbe la chiamata se fosse eseguita, non ciò che fa l’invio di questa operazione.',
	FailingOperationStillIncluded:
		'Quando la chiamata dell’account fallisce (revert), l’EntryPoint include comunque l’operazione e l’account (o il suo paymaster) ne paga le commissioni; vengono annullati solo gli effetti della chiamata.',
	// --- Una transazione indicata con il suo hash o con un link ---
	RpcYours: 'l’RPC personalizzato ({host})',
	RpcRelay: 'il relay di Elume',
	RpcPublic: 'l’RPC pubblico {host}',
	NetworkById: 'con chain ID {id}',
	LinkTestnet:
		'{host} è un explorer della rete {network}, una testnet che Elume non gestisce. Le transazioni di quell’explorer non vengono cercate su altre reti.',
	LinkUserOperation:
		'{host} rimanda a un’operazione utente ERC-4337: il suo hash non è quello di una transazione, ed Elume non cerca ancora le operazioni utente. Per spiegare il bundle che l’ha trasportata, incolla l’hash di quella transazione.',
	LinkSafeTransaction:
		'{host} rimanda a una transazione Safe: il suo hash è un hash proprio di Safe, non quello di una transazione sulla blockchain, ed Elume non cerca ancora queste transazioni. Incolla la richiesta di firma, oppure l’hash della transazione che l’ha eseguita.',
	LinkNetworkNotRun: '{host} indica la rete con chain ID {chain}, che Elume non gestisce.',
	LinkNotATransaction:
		'{host} è un explorer che Elume conosce, ma questa pagina non è quella di una transazione: incolla il link a una transazione (…/tx/0x…), o il suo hash.',
	LinkHostUnknown:
		'Il sito del link, {host}, non è tra quelli che Elume conosce: la rete non viene ricavata dal link.',
	LinkNamesNoNetwork: 'Il link ({host}) non indica nessuna rete.',
	LinkUnknownNetwork:
		'Il link ({host}) indica la rete {name}, che Elume non conosce con quel nome: la rete non viene ricavata dal link.',
	TxProbing:
		'Ricerca della transazione {hash} tramite il relay di Elume sulle {n} reti che serve (risposte finora: {answered})…',
	TxFetching: 'Ricerca della transazione {hash} sulla rete {network}…',
	TxNotFound:
		'Nessuna transazione con hash {hash} sulla rete {network}: {rpc} ha risposto che non ne ha. Potrebbe essere su un’altra rete, non ancora vista da questo nodo, scartata o sostituita (dipende da ciò che ogni nodo vede della propria mempool, e nessun nodo lo conserva come fatto), oppure non essere affatto l’hash di una transazione, ma di un’operazione utente, di una transazione Safe, di un messaggio o di un blocco.',
	TxNotFoundMaybeUserOperation:
		'{host} mostra anche le operazioni utente ERC-4337 tramite il loro hash nelle sue pagine delle transazioni: questa potrebbe essere una di esse, ed Elume non cerca ancora le operazioni utente.',
	TxIsBlockHash: 'Questo è l’hash del blocco {block} sulla rete {network}, non di una transazione.',
	TxNotOnRelay:
		'Il relay di Elume non ha trovato nessuna transazione con questo hash sulle {n} reti che serve ({networks}). Scegli la rete in cui cercare: la ricerca verrà fatta lì, tramite i suoi RPC.',
	TxRelayIncomplete:
		'Il relay di Elume ha risposto per {answered} delle {n} reti che serve e non ha trovato nessuna transazione con questo hash su quelle reti; non hanno risposto: {unanswered}. Scegli la rete in cui cercare.',
	TxOnSeveral:
		'Una transazione con questo hash si trova su {n} reti: {networks}. Lo stesso hash può davvero trovarsi su più reti (una transazione firmata senza chain ID e riproposta su un’altra rete; una creazione di contratto keyless, da un mittente di cui nessuno ha la chiave privata): scegli quale spiegare.',
	TxLookupFailed: 'Non è stato possibile leggere la transazione {hash} sulla rete {network}: {why}',
	TxNotRequestDeposit:
		'Un deposito da L1 eseguito dalla rete (tipo {kind}): su questa rete nessuno l’ha firmato, quindi non c’è una richiesta da spiegare. Si mostra solo la sua ricevuta.',
	TxNotRequestSystem:
		'Una transazione fatta dalla rete stessa (tipo {kind}): nessuno l’ha firmata, quindi non c’è una richiesta da spiegare. Si mostra solo la sua ricevuta.',
	TxNotRequestTempo:
		'Una transazione Tempo (tipo 0x76: un gruppo di chiamate con regole proprie per le commissioni), che Elume non ricostruisce ancora: si mostra solo la sua ricevuta.',
	TxNotRequestUnknown:
		'Una transazione di tipo {kind}, che Elume non ricostruisce: si mostra solo la sua ricevuta.',
	TxNotRebuilt:
		'Non è possibile ricostruire una richiesta dalla transazione così come l’ha restituita {rpc}: {why}',
	MinedSucceeded:
		'Andata a buon fine: nel blocco {block}, transazione {position} di {count}, il giorno {time}.',
	MinedFailed:
		'Fallita (revert): nel blocco {block}, transazione {position} di {count}, il giorno {time}. Una transazione fallita non cambia nulla tranne il nonce e il saldo del mittente (la commissione).',
	MinedReceiptUnread:
		'Nel blocco {block}, transazione {position} di {count}, il giorno {time}; non è stato possibile leggerne la ricevuta, quindi non si sa se sia andata a buon fine: {why}',
	MinedPending:
		'Secondo {rpc}, non è ancora in un blocco (ultimo blocco del nodo: {head}). Viene spiegata come se fosse inviata ora.',
	MinedFee: 'Commissione pagata: {fee} ({gas} gas a {price} per unità di gas).',
	MinedFeeL1:
		'Commissione pagata: {fee} ({gas} gas a {price} per unità di gas, più una commissione per i dati su L1 di {l1}).',
	MinedConfirmations:
		'{n|one:{n} blocco successivo|many:{n} blocchi successivi|other:{n} blocchi successivi}, contati al blocco {head}.',
	MinedFrom: 'Come ha risposto {rpc}: la transazione e la sua ricevuta.',
	MinedSenderIsCoinbase:
		'Il mittente {sender} è anche il destinatario delle commissioni di questo blocco (la sua coinbase), secondo l’intestazione del blocco.',
	MinedPre155:
		'Firmata senza chain ID (prima di EIP-155): è valida su qualsiasi rete che la accetti; questa è la rete su cui è stata trovata.',
	MinedRebuilt:
		'La richiesta qui sotto è ricostruita dalla transazione {hash} così come l’ha restituita {rpc}: mittente, destinatario, valore, dati, limite di gas e nonce, e anche access list, hash dei blob e autorizzazioni, se la transazione li ha.',
	MinedArbitrumGas:
		'Il limite di gas ricostruito è il limite della transazione ({limit}) meno il gas che secondo la ricevuta è andato ai dati su L1 ({l1}): ciò di cui disponeva l’esecuzione.',
	MinedBundle:
		'Questa transazione è un bundle di {n|one:{n} operazione utente|many:{n} operazioni utente|other:{n} operazioni utente} (handleOps ERC-4337): ciò che viene spiegato qui sotto è la chiamata del bundler. Per spiegare una singola operazione serve la sua richiesta; cercarne una tramite il suo hash non è ancora possibile.',
	MinedFeeNotIncluded:
		'I saldi della riesecuzione escludono la commissione: la commissione pagata è quella della ricevuta.',
	MinedFeeNotIncludedBlob:
		'I saldi della riesecuzione escludono la commissione del gas (la commissione pagata è quella della ricevuta), ma includono la commissione dei blob, che l’esecuzione addebita.',
	MinedLaterNotChecked:
		'Ciò che la transazione ha lasciato in vigore è quello che risulta dalla riesecuzione, partita dallo stato subito prima della conferma; se sia ancora in vigore oggi qui non si controlla.',
	MomentBeforeApplied:
		'Rieseguita subito prima di questa transazione: lo stato dopo il blocco {parent}, {n|one:con applicata la transazione che la precede|many:con applicate le {n} transazioni che la precedono|other:con applicate le {n} transazioni che la precedono} nel blocco {block}, dalla traccia del blocco fornita da {rpc}.',
	MomentBeforeFirst:
		'Rieseguita subito prima di questa transazione, la prima del blocco {block}: lo stato dopo il blocco {parent}, senza nulla da applicare prima.',
	MomentBeforeNotApplied:
		'Rieseguita all’inizio del blocco {block}, non subito prima di questa transazione: ciò che {n|one:ha cambiato la transazione che la precede|many:hanno cambiato le {n} transazioni che la precedono|other:hanno cambiato le {n} transazioni che la precedono} in quel blocco non è applicato ({why}).',
	MomentBeforeUnread:
		'Non è stato possibile leggere lo stato subito prima di questa transazione: {why}',
	MomentNow:
		'Rieseguita sullo stato più recente (blocco {block}) come se la stessa chiamata venisse inviata ora.',
	NowPreface: `Questa transazione è già confermata (blocco {block}; sulla blockchain {status}). Il suo nonce {nonce} è già usato, ${NOW_PREFACE_END}`,
	NowPrefaceNext: `Questa transazione è già confermata (blocco {block}; sulla blockchain {status}). Il suo nonce {nonce} è già usato (il prossimo del mittente è {next}), ${NOW_PREFACE_END}`,
	NowAuthorizations:
		'{n|one:L’autorizzazione EIP-7702 di questa transazione è stata firmata per un nonce ora già usato: il protocollo ignora un’autorizzazione così, quindi l’esecuzione non la applica come ha fatto l’originale|many:Le {n} autorizzazioni EIP-7702 di questa transazione sono state firmate per nonce ora già usati: il protocollo ignora autorizzazioni così, quindi l’esecuzione non le applica come ha fatto l’originale|other:Le {n} autorizzazioni EIP-7702 di questa transazione sono state firmate per nonce ora già usati: il protocollo ignora autorizzazioni così, quindi l’esecuzione non le applica come ha fatto l’originale}.',
	MinedOriginal: 'La transazione originale {status} sulla blockchain (ricevuta).',
	RerunAgrees: 'La riesecuzione {status}, come la transazione sulla blockchain (ricevuta).',
	RerunNotReproduced:
		'Sulla blockchain la transazione {chain}; qui la riesecuzione {run}: la riesecuzione non riproduce questa transazione, quindi ciò che ha spostato non viene mostrato come ciò che è successo.',
	RerunGasSame: 'Gas {gas}, lo stesso della ricevuta.',
	RerunGasDiffers:
		'Il gas è diverso: {run} qui, {chain} sulla blockchain. Lo stato o le regole qui non sono esattamente quelli della blockchain, quindi la riesecuzione non è esatta.',
	RerunGasNotCompared: 'Il gas non viene confrontato con quello della ricevuta: {why}.',
	NetworkByIdListed: 'la rete con chain ID {id}',
	ListNoEntriesForChain: 'caricata, senza voci per la chain {chain}: lì non verifica nulla',
	DelegateScopeVenus:
		'in Venus un delegato approvato può prendere in prestito per l’account, con il debito a carico dell’account e i fondi al delegato (borrowBehalf), e riscattare gli asset depositati dall’account, pagati al delegato (redeemBehalf, redeemUnderlyingBehalf): può portarsi via il collaterale e lasciare il debito all’account (il codice dei mercati di Venus controlla comptroller.approvedDelegates).',
	GapRpcFailed: '{method}: {why}'
} satisfies Templates;

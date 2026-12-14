/**
 * Messaggi del core, contratti: codice, codice sorgente, compilazione, proxy, RPC. Confluisce in `IT`
 * (`../it.ts`). I nomi degli RPC (`RpcName*`) hanno il loro articolo («il tuo RPC», «il servizio RPC
 * di Elume», «un RPC pubblico»): i modelli li usano come soggetto o dopo «secondo», «tramite».
 */
import type { MsgKey, Template } from '../types.ts';

export const IT_CONTRACTS = {
	ValueNone: 'nessuno',
	ValueUnknown: 'non noto',
	ItemList: '{items}',
	RpcNameUser: 'il tuo RPC ({host})',
	RpcNamePrivate: 'il servizio RPC di Elume',
	RpcNamePublic: 'un RPC pubblico ({host})',
	RpcAttemptError: '{rpc}: errore {code}: {message}',
	RpcAttemptFailed: '{rpc}: {reason}',
	RpcNoneKnownForChain:
		'non si conosce nessun RPC per la rete con chain ID {chain}: aggiungine uno',
	LatestBlockReadDropped: 'la lettura dell’ultimo blocco è stata scartata',
	NoRpcAnswered: 'nessun RPC ha risposto',
	RpcAnswerUnreadable: '{error}',
	PinTxNotInBlock: 'la transazione non è in un blocco',
	PinTxInGenesis: 'la transazione è nel blocco genesi',
	PinNoBlock: 'il nodo non ha restituito nessun blocco',
	RpcSaid: '{rpc}: {what}',
	GetCodeNotString: 'eth_getCode non ha restituito una stringa',
	RpcAttempts: '{attempts}',
	HttpStatus: 'HTTP {status}',
	TransportSaid: '{reason}',
	BytecodeRead: '{bytes} byte, secondo {rpc} (non dimostrato)',
	BytecodeNone: 'nessun codice, secondo {rpc} (non dimostrato)',
	DelegationRunsCodeOf:
		'l’account esegue il codice di {delegate}: {bytes} byte, secondo {rpc} (non dimostrato)',
	CheckedThroughDelegate:
		'Il codice sorgente e l’ABI qui sotto sono quelli del contratto delegato. L’account può cambiare la delega in seguito; questa descrizione vale per la delega attuale.',
	CodeNotReadByAnyRpc:
		'Nessun RPC ha restituito il codice ({attempts}), quindi non è stato possibile confrontarlo con nulla. Aggiungi un RPC per questa rete per controllarlo.',
	LocalCompileExact:
		'solc {version} nel browser ha riprodotto il codice sulla blockchain: corrispondenza esatta, metadati inclusi',
	LocalCompilePartial:
		'solc {version} nel browser ha riprodotto il codice sulla blockchain: corrispondenza, tranne i metadati',
	FilledLibraryAddresses: 'indirizzi delle librerie: {addresses}',
	FilledImmutables:
		'{n|one:{n} valore immutable|many:{n} valori immutable|other:{n} valori immutable}',
	FilledMetadataSections:
		'{n|one:{n} sezione di metadati, individuata|many:{n} sezioni di metadati, individuate|other:{n} sezioni di metadati, individuate} con una seconda compilazione (il codice incorpora altri contratti)',
	PartialMatchSourcesMayDiffer:
		'Il codice è lo stesso, ma il codice sorgente può differire da quello usato per creare il contratto in parti che non cambiano il codice: commenti, nomi, struttura dei file.',
	SourcesDoNotReproduce:
		'Secondo {channel} questo codice sorgente è verificato, ma solc {version} nel browser lo ha compilato in un codice diverso ({reason}). L’ABI fornita è solo una dichiarazione.',
	SourcesDoNotReproduceNoChannel:
		'Secondo il canale, questo codice sorgente è verificato, ma solc {version} nel browser lo ha compilato in un codice diverso ({reason}). L’ABI fornita è solo una dichiarazione.',
	SourcesNotCompiled:
		'Non è stato possibile compilare qui il codice sorgente: {reason}. L’ABI di {channel} è solo una dichiarazione.',
	SourcesNotCompiledNoChannel:
		'Non è stato possibile compilare qui il codice sorgente: {reason}. L’ABI del canale è solo una dichiarazione.',
	NotCompiledTakenOnWord:
		'{reason^}: per la verifica ({claim}) e per l’ABI ci si basa su ciò che dichiara {channel}, senza riprodurle qui.',
	AbiFromLocalCompile:
		'dalla compilazione locale ({n|one:{n} funzione|many:{n} funzioni|other:{n} funzioni})',
	AbiAsChannelServes:
		'come la fornisce {channel}, non riprodotta ({n|one:{n} funzione|many:{n} funzioni|other:{n} funzioni})',
	AbiAsTheChannelServes:
		'come la fornisce il canale, non riprodotta ({n|one:{n} funzione|many:{n} funzioni|other:{n} funzioni})',
	CompileUnavailable: 'non è stato possibile eseguire solc nel browser: {reason}',
	CompileSecondFailed:
		'la seconda compilazione, che individua i metadati incorporati, è fallita: {reason}',
	CompileNoSources: 'l’input JSON standard non contiene codice sorgente',
	CompileInputNotObject: 'l’input JSON standard non è un oggetto',
	CompileSettingsNotObject: 'le impostazioni del JSON standard non sono un oggetto',
	CompileOutputNotJson: 'l’output del compilatore non è JSON',
	CompileOutputNotObject: 'l’output del compilatore non è un oggetto',
	CompileReportedErrors: 'il compilatore ha segnalato errori: {errors}',
	CompileOutputNoContracts: 'l’output del compilatore non contiene contratti',
	CompileOutputNoContract: 'l’output del compilatore non contiene il contratto {name}',
	CompileNoDeployedBytecode:
		'nell’output il contratto {name} non ha il bytecode di runtime (deployedBytecode)',
	CompileNoBytecodeObject: 'il contratto {name} non ha un oggetto bytecode',
	CompileReferenceListUnreadable: 'una lista di riferimenti non è leggibile',
	CompileSourcesNotInput:
		'il codice sorgente del canale non costituisce un input valido per il compilatore',
	CompileEditedOtherMetadata: 'la compilazione modificata ha sezioni di metadati diverse',
	MismatchLength:
		'il codice ricompilato è di {compiled} byte, quello sulla blockchain di {on_chain}',
	MismatchBytes: 'il codice ricompilato è diverso dal codice sulla blockchain',
	MismatchBadOutput: 'l’output del compilatore non è utilizzabile: {reason}',
	BadOutputLibraryNot20: 'un riferimento a una libreria non è di 20 byte',
	BadOutputOutsideCode: 'un riferimento punta fuori dal codice',
	BadOutputTruncatedPlaceholder: 'un segnaposto di libreria troncato',
	BadOutputNotHex: 'il bytecode non è esadecimale',
	GetCodeNotHex: 'eth_getCode non ha restituito byte esadecimali',
	NotAttemptedTrustChannel:
		'Elume è impostato per accettare la verifica del canale invece di compilare',
	NotAttemptedNotSolidity: 'In locale si compila solo codice sorgente Solidity',
	NotAttemptedNotRelease: 'Il compilatore non è una versione stabile (release) di Solidity',
	NotAttemptedNoCode:
		'Non è stato possibile leggere il codice sulla blockchain, quindi non c’è nulla con cui confrontare',
	ProxyNoDelegatecall:
		'no: il codice non contiene DELEGATECALL, quindi esegue solo il proprio codice',
	ProxyUnrecognized:
		'Il codice può delegare chiamate, ma nessuno degli schemi di proxy standard corrisponde (EIP-1167, EIP-7511, EIP-1967, beacon EIP-1967, EIP-1822, ZeppelinOS, EIP-2535, Safe, EIP-897). Un proxy personalizzato, o un codice che delega a librerie, si presenta così. Qui non si segue dove portano le sue chiamate delegate (una simulazione mostra quelle che fa durante l’esecuzione).',
	ProxyNotRead: 'Non è stato possibile stabilire se è un proxy: {reason}.',
	ProxyRunsCodeOf: '{kind}: esegue il codice di {implementation}',
	ProxyKindBeacon: 'Proxy beacon EIP-1967 (beacon {beacon})',
	ProxyDiamondFacet: 'Diamond EIP-2535: la facet per {selector} è {implementation}',
	ProxyDiamondFacetThisCall: 'Diamond EIP-2535: la facet per questa chiamata è {implementation}',
	ProxyEvidenceEmbedded: 'l’indirizzo è incorporato nel codice del proxy',
	ProxyEvidenceSlot: 'slot di storage {name} ({value}…), secondo {rpc} (non dimostrato)',
	ProxyEvidenceBeacon: '{slot}, poi implementation() sul beacon {beacon}',
	ProxyEvidenceFacet: 'facetAddress({selector}) sul diamond, secondo {rpc} (non dimostrato)',
	ProxyEvidenceGetter:
		'la risposta del contratto stesso a {getter}, secondo {rpc} (non dimostrato)',
	ProxyBeaconNoImplementation: 'il beacon {beacon} non ha dato una risposta a implementation()',
	ProxyCodeNotRead: 'non è stato possibile leggere il codice sulla blockchain',
	UpgradeableProxyAtBlock:
		'Il proxy conserva l’indirizzo del codice che viene eseguito (la sua implementazione), quindi chi controlla il proxy può farlo puntare a un altro codice in qualsiasi momento. Ciò che segue lo descrive com’era al blocco letto.',
	UpgradeableProxyNow:
		'Il proxy conserva l’indirizzo del codice che viene eseguito (la sua implementazione), quindi chi controlla il proxy può farlo puntare a un altro codice in qualsiasi momento. Ciò che segue lo descrive com’è ora.',
	ProxyDetectionAgrees: 'concorda ({kind})',
	NoVerifiedSourcesFound:
		'Nessuno dei canali che hanno risposto ha il codice sorgente di questo contratto, quindi non si può leggere che cosa fa.',
	NoVerifiedSourcesSomeNotAsked:
		'Nessuno dei canali che hanno risposto ha il codice sorgente di questo contratto, quindi non si può leggere che cosa fa. Non è stato possibile interpellare tutti i canali: {channels}.',
	ChannelNoAnswerBecause: '{channel} ({reason})',
	NoSourceChannelForChain: 'Nessun canale del codice sorgente copre questa rete.',
	NoChannelUsableAnswer:
		'Nessun canale ha dato una risposta utilizzabile: {channels}. Non si sa se esista codice sorgente verificato.',
	ChannelRateLimited: 'limite di richieste raggiunto',
	ChannelAnswerUnreadable: 'una risposta illeggibile',
	ChannelInstanceRefused: 'l’istanza ha rifiutato la richiesta',
	ChannelNoAnswer: 'nessuna risposta',
	CalledFunctionCandidates:
		'Dal database pubblico di selettori 4byte.sourcify.dev: {list}. Ognuna dà come selettore {selector} (controllato qui), ma funzioni diverse possono avere lo stesso selettore, e nulla lega questo contratto a una di esse.',
	SignatureSeenVerified: '{signature} (vista in contratti verificati)',
	FourByteKnowsNone:
		'4byte.sourcify.dev non conosce nessuna firma di funzione per questo selettore',
	FourByteNotAsked: 'non è stato possibile interpellare 4byte.sourcify.dev: {reason}',
	FunctionNoVerifiedSources: 'nessun codice sorgente verificato',
	FunctionNoCodeAtAddress: 'a questo indirizzo non c’è codice di contratto',
	ReadAtLatestNotPosition:
		'Non è stato possibile leggere il blocco della posizione richiesta ({reason}), quindi codice, slot e chiamate di questo contratto sono stati letti all’ultimo blocco: possono differire dallo stato su cui gira la simulazione.',
	NoCodeAtListedAddress:
		'La tabella di Elume elenca questo indirizzo come {name}, ma su questa rete lì non c’è codice: qui non è quel contratto, e non gli si attribuisce nessun nome di protocollo.',
	CodeOnFile:
		'il codice qui è quello pubblicato di {name} (il suo hash, {hash}, è quello in archivio)',
	CodeNotTheOneOnFile:
		'La tabella di Elume elenca questo indirizzo come {name}, ma l’hash del codice qui è {hash}, non {expected}: non è il codice che Elume ha in archivio per quel contratto su questa rete.',
	ImplementationHasNoCode:
		'Il proxy punta a {implementation}, dove non c’è codice: le chiamate al proxy non farebbero nulla, oppure fallirebbero (revert).',
	StepReadingCode: 'Lettura del codice sulla blockchain…',
	StepAskingChannel: 'Richiesta del codice sorgente verificato a {channel}…',
	StepAskingChannelImplementation:
		'Richiesta a {channel} del codice sorgente verificato dell’implementazione…',
	StepCompiling:
		'Compilazione di {contract} con il codice sorgente fornito da {channel}, con solc {version} nel browser…',
	StepCompilingImplementation:
		'Compilazione di {contract} per l’implementazione, con il codice sorgente fornito da {channel}, con solc {version} nel browser…',
	StepResolvingProxy: 'Rilevamento del proxy…',
	StepReadingImplementation: 'Lettura del codice dell’implementazione…',
	StepLookingUpSignature: 'Ricerca del selettore su 4byte.sourcify.dev…'
} satisfies Partial<Record<MsgKey, Template>>;

/**
 * Messaggi del core, campi: posizione dello stato, provenienza dei nomi dell’ABI, liste, digest,
 * voci decodificate, scadenze. Confluisce in `IT` (`../it.ts`). `ItemTheContractItself` va dopo
 * «a» («chiamata a {target}»), quindi non ha articolo («questo stesso contratto»).
 */
import type { MsgKey, Template } from '../types.ts';

export const IT_FIELDS = {
	StatePosFirst:
		'subito prima della prima transazione (indice 0) del blocco {block}: lo stato dopo il blocco {parent} ({hash})',
	StatePosApplied:
		'subito prima della transazione n. {nth} (indice {index}) del blocco {block}: lo stato dopo il blocco {parent} ({hash}), con {index|one:la transazione precedente del blocco applicata|many:le {index} transazioni precedenti del blocco applicate|other:le {index} transazioni precedenti del blocco applicate}',
	StatePosNotApplied:
		'lo stato dopo il blocco {parent} ({hash}), senza {index|one:la transazione precedente|many:le {index} transazioni precedenti|other:le {index} transazioni precedenti} del blocco {block} (la transazione n. {nth}, indice {index})',
	StatePosRunIn: 'lo stato dopo il blocco {parent} ({hash}), con esecuzione nel blocco {block}',
	StatePosAfter: 'lo stato dopo il blocco {parent} ({hash})',
	AbiNamesReproduced:
		'I nomi della funzione e dei parametri vengono dall’ABI del codice sorgente ottenuto da {channel}, compilato qui e corrispondente al codice sulla blockchain, non da un descrittore Clear Signing.',
	AbiNamesReproducedVia:
		'I nomi della funzione e dei parametri vengono dall’ABI (quella della sua implementazione {implementation}) del codice sorgente ottenuto da {channel}, compilato qui e corrispondente al codice sulla blockchain, non da un descrittore Clear Signing.',
	AbiNamesChannel:
		'I nomi della funzione e dei parametri vengono dall’ABI fornita da {channel}, accettata come la dichiara {channel} (non compilata qui), non da un descrittore Clear Signing.',
	AbiNamesChannelVia:
		'I nomi della funzione e dei parametri vengono dall’ABI (quella della sua implementazione {implementation}) fornita da {channel}, accettata come la dichiara {channel} (non compilata qui), non da un descrittore Clear Signing.',
	AbiTypesFromDatabase:
		'I tipi della funzione vengono da un database pubblico di selettori (4byte) che corrisponde al selettore: nessun nome di parametro, e un’altra funzione può avere lo stesso selettore.',
	AbiFromListedCode:
		'La funzione viene dalla firma di funzione pubblicata di un contratto elencato da Elume, il cui codice qui corrisponde a quello in archivio.',
	AbiNotDecodedBecause: 'La chiamata non è decodificata: {why}.',
	NotDecodedCheckRunning: 'il controllo del contratto è ancora in corso',
	NotDecodedNoChain: 'manca la rete su cui cercare il contratto',
	NotCheckedNoChain: 'manca la rete in cui cercare',
	SourcesNotCheckedBecause: 'codice sorgente non controllato: {why}',
	NotCheckedNoCode: 'nessun codice all’indirizzo',
	NotCheckedUnreadable: 'non è stato possibile leggere il codice',
	NotCheckedDelegated:
		'un account delegato a {delegate} (il suo codice è il designatore di delega 0xef0100…): il codice sorgente del delegato è nella scheda del delegato',
	NoDescriptorNoCode:
		'l’indirizzo non ha codice al blocco letto: lì non viene eseguita nessuna funzione, quindi nessun descrittore legge la chiamata',
	NoDescriptorNoneRegistered: 'nessun descrittore è registrato per questo contratto',
	ReportScope:
		'Questa è una classificazione, non una valutazione dei rischi. Indica che tipo di firma viene richiesta, che cosa contiene letteralmente la richiesta, da dove vengono il codice sorgente e l’ABI del codice chiamato, quali sono gli argomenti della chiamata secondo quell’ABI, come un descrittore ERC-7730 descrive la richiesta quando il registro ne ha uno, e che cosa cambia eseguendola sullo stato attuale quando la si può simulare. Una simulazione mostra lo stato a quel blocco, non lo stato che la richiesta troverà sulla blockchain, quindi un elenco di rischi vuoto non significa che la richiesta non ne comporti.',
	ListLicenceNoneStated: 'nessuna licenza indicata',
	ListLicenceNotStated: 'non indicata',
	ListNoteFileNoLicence: 'il file della lista non indica una licenza',
	ListNoteRepoNoLicence: 'il repository non indica una licenza',
	ListNoteOfacNightly: 'generata ogni notte dalla lista del Tesoro degli Stati Uniti',
	ListNoteFrozenSince: 'il file degli indirizzi non è più aggiornato da {month}',
	ListNoteUserAdded: 'aggiunta nelle tue impostazioni',
	ListNoneEnabled: 'nessuna lista è attiva',
	ListsNoneOfLoaded: 'in nessuna delle liste caricate; non controllato: {missing}',
	ListCouldNotLoad: 'non è stato possibile caricare la lista {title} ({why})',
	BasisTheChannel: 'il canale',
	BasisCanonicalAddress:
		'il contratto di verifica del dominio, letto dalla richiesta, è l’indirizzo canonico di {name} (lista di Elume; che il contratto a questo indirizzo su questa rete sia {name} non è controllato qui)',
	BasisSafeTargetCode:
		'il codice della destinazione, letto sulla blockchain, con l’hash calcolato qui e trovato tra i contratti pubblicati da Safe (safe-deployments, ognuno controllato sulla mainnet); l’operazione della chiamata letta dal messaggio firmato',
	BasisPrecompileTable:
		'la tabella di Elume con le regole di ogni rete (simulate/chains.rs): i precompilati dell’ultimo fork della rete nella tabella, cioè quelli di Ethereum dalle execution specs come li ha quel fork (0x01–0x0a, BLS12-381 di EIP-2537 0x0b–0x11, P256VERIFY 0x100), con le modifiche proprie della rete; su una rete che la tabella non contiene, solo i nove originali',
	GapSourcifyFailed: 'Sourcify: {why}',
	GapBlockscoutFailed: 'Blockscout: {why}',
	CoversAuthorization:
		'l’autorizzazione a delegare a {delegate} sulla rete con chain ID {chain}, nonce {nonce}',
	CoversUserOperation:
		'l’operazione utente, per il suo EntryPoint {entry_point} sulla rete con chain ID {chain}',
	DigestGapNoCalldata:
		'la chiamata non porta dati (un semplice trasferimento di valore): ERC-8213 definisce un Calldata Digest solo per dati della chiamata non vuoti',
	LabelFunction: '{function}',
	LabelEvent: '{event}',
	LabelSlot: '{slot}',
	LabelAsset: '{asset}',
	LabelAddress: '{address}',
	ArgLargestUint: 'il valore massimo di uint{bits}',
	ArgBytes: '{n} byte',
	ArgBytesMaybeCall:
		'{n} byte; iniziano con {selector}, che potrebbe essere un selettore di funzione: potrebbe trattarsi di una chiamata, non decodificata qui',
	ArgBytesReadBelow: '{n} byte; letti qui sotto',
	SchemaRouterPlan:
		'Sequenza di comandi dello Universal Router: i comandi vengono eseguiti in ordine',
	ItemParts: '{parts}',
	ItemCallTo: 'chiamata a {target}',
	ItemDelegatecallTo: 'delegatecall a {target}',
	ItemStaticcallTo: 'staticcall a {target}',
	ItemTheContractItself: 'questo stesso contratto',
	ItemValueWei: 'valore {wei} wei',
	ItemNoCalldata: 'nessun dato della chiamata: un semplice trasferimento',
	ItemCalldataTooShort: '{n} byte di dati della chiamata, troppo pochi per indicare una funzione',
	ItemCallsSeeSection: 'chiama {selector}; vedi la sezione {section} › chiamata {n}',
	ItemMayFail: 'può fallire senza far fallire il resto',
	ItemInputDecoded: 'input decodificato con lo schema del comando',
	ItemSubPlan:
		'una sotto-sequenza di {n|one:{n} comando, elencato|many:{n} comandi, elencati|other:{n} comandi, elencati} come {number}.n',
	ItemV4Actions: 'azioni V4: {actions}',
	ItemPositionManagerCall:
		'dati della chiamata che il router invia al suo position manager, funzione {selector}',
	ItemPositionManagerData: 'dati della chiamata che il router invia al suo position manager',
	ItemNotInterpreted: 'non interpretato',
	ItemDoesNotDecode: 'non è possibile decodificare l’input',
	RowWarnAddressName: 'Impossibile ricavare il nome dell’indirizzo',
	RowWarnToken: 'Impossibile ricavare il token',
	RowWarnChain: 'Impossibile ricavare i dati della rete',
	RowWarnTimestamp: 'Impossibile leggere il valore del timestamp',
	RowWarnNftCollection: 'Impossibile ricavare il nome della collezione NFT',
	RowWarnBlockTimestamp: 'Impossibile ricavare il timestamp del blocco',
	UntilAllowanceSpentOrRevoked: 'finché l’autorizzazione non viene esaurita o revocata',
	UntilRevoked: 'fino alla revoca',
	UntilSpentOrRevoked: 'fino a esaurimento o revoca',
	UntilAllowanceDoesNotExpire: 'l’autorizzazione in sé non scade',
	UntilAnyTime: 'in qualsiasi momento',
	UntilNowAndLater: 'ora e in futuro',
	UntilRevokedBy:
		'{whose|AccountYours:finché non revochi l’autorizzazione|AccountTheSenders:finché il mittente non revoca l’autorizzazione|other:finché il Safe non revoca l’autorizzazione}',
	ExplorerNotKnown: 'Elume non conosce un explorer per questa rete',
	NotStated: 'non indicato',
	ChainSkippedFormat:
		'il formato non è tra quelli che Elume interpreta, oppure non è stato possibile calcolarne il digest',
	ChainSkippedNoSigner:
		'la richiesta non indica il suo firmatario, al cui stato si riferiscono queste letture',
	ChainSkippedNoChain:
		'la richiesta non indica una rete: inserisci un chain ID qui sopra e ripeti l’analisi',
	CreateByTheTransaction: 'CREATE da parte della transazione stessa, inviata da {creator}',
	CreateBy: 'CREATE da parte di {creator}',
	Create2By: 'CREATE2 da parte di {creator}, salt {salt}',
	CreationHow: '{scheme}; init code di {n} byte, keccak {hash}',
	CreationHowSends: '{scheme}; init code di {n} byte, keccak {hash}; invia {wei} wei',
	TemplateIntentIs: '{intent}'
} satisfies Partial<Record<MsgKey, Template>>;

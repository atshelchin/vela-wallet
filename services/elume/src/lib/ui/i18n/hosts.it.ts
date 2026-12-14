/**
 * L’elenco degli host (#lib/hosts.ts) in italiano: le voci per `id`, una a una; cambia solo la
 * lingua, non i fatti. Che cosa viene inviato, a chi e quando: frase per frase come in inglese;
 * l’inglese resta l’unica fonte, ed è ciò che `/api/v1/config` continua a servire. Una voce in più
 * o mancante non supera il controllo dei tipi.
 *
 * Nomi di host, percorsi e metodi tra backtick (la pagina li mostra come codice). `host` c’è solo
 * dove la colonna host inglese contiene una descrizione (per esempio «(this site)»).
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** Corrisponde a `CHAIN_READS` in inglese: le righe ripetute si dicono allo stesso modo. */
const CHAIN_READS =
	'letture JSON-RPC: codice, slot di storage, saldi e nonce degli indirizzi coinvolti, chiamate in sola lettura (`eth_call`) verso di essi e intestazioni dei blocchi; e, per una transazione inserita tramite il suo hash o link (o per lo stato subito prima di una transazione), l’hash di quella transazione, per leggere la transazione, la sua ricevuta e il suo blocco';

/** Corrisponde a `BLOCK_TRACE`: chiesto solo agli RPC pubblici, mai al relay di Elume (non fornisce tracce). */
const BLOCK_TRACE =
	'per lo stato subito prima di una transazione (una transazione inserita tramite il suo hash, o lo “stato a” l’hash di una transazione), la traccia del blocco: `debug_traceBlockByHash` con l’hash del blocco';

const NOTHING_ABOUT_YOU = 'nulla su di te o sulla richiesta';
const ONCE_A_DAY = 'al massimo una volta al giorno, quando una lista ha più di un giorno';
const AFTER_INSPECT = 'solo dal browser, dopo che hai premuto Analizza';
const FIVE_INSTANCES = '(Blockscout) le cinque istanze indicate sopra';

export const hostsIt = {
	'site-rpc-relay': {
		host: '(questo sito) `/api/rpc`',
		use: 'il relay RPC di Elume, per le letture della blockchain e la lista di accesso della simulazione',
		sends: `${CHAIN_READS}; per la simulazione, l’intera transazione (mittente, destinatario, valore, dati della chiamata) in una chiamata \`eth_createAccessList\`; per l’hash di una transazione inserito senza la sua rete, quell’hash su ogni rete servita dal relay (\`eth_getTransactionByHash\`), per trovarla`,
		when: 'a ogni analisi su una rete gestita, a meno che non risponda il tuo RPC'
	},
	'alchemy-relay-node': {
		use: 'il nodo dietro il relay RPC di Elume (inoltra solo chiamate di lettura)',
		sends: `ciò che il relay ha ricevuto: ${CHAIN_READS}, e l’intera transazione in \`eth_createAccessList\`; mai una traccia`,
		when: 'ogni volta che il relay RPC di Elume o un’analisi sul server legge la blockchain'
	},
	'own-rpc': {
		host: '(il tuo RPC, se ne indichi uno)',
		use: 'letture della blockchain e lista di accesso, chieste per prime',
		sends: `${CHAIN_READS}; l’intera transazione in \`eth_createAccessList\`; ${BLOCK_TRACE}`,
		when: 'quando imposti un RPC'
	},
	'ethereum-data-chain': {
		use: 'dati della rete: le liste di RPC pubblici della rete, il suo nome e la sua moneta nativa (nome, simbolo, decimali); mai descrittori ERC-7730',
		sends: `il chain ID nell’URL (\`${R.chain}\`)`,
		when: 'quando il motore ha bisogno di un RPC pubblico (relay di Elume non disponibile, o un’altra rete), e per dare un nome alla rete e alla sua moneta'
	},
	'ethereum-data-logos': {
		use: `loghi di reti e token (\`${R.logos}\`)`,
		sends: `il chain ID e, per il logo di un token, l’indirizzo del token, nell’URL; ${AFTER_INSPECT}`,
		when: 'quando viene mostrato un report che nomina la rete o il token'
	},
	'ethereum-data-tokens': {
		use: `dati dei token: nome, simbolo e decimali di un token (\`${R.token}\`)`,
		sends: `il chain ID e l’indirizzo del token, nell’URL; ${AFTER_INSPECT}`,
		when: 'quando un report nomina un token'
	},
	'ethereum-data-chain-index': {
		use: `l’elenco di tutte le reti presenti nella directory (chain ID, nome, nome breve, simbolo della moneta), per trovare una rete per nome nel selettore della rete (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: l’intero file dell’elenco, che il tuo browser conserva per un giorno (secondo l’intestazione di cache del servizio stesso); ciò che scrivi nel selettore si cerca nella pagina e non viene mai inviato`,
		when: 'la prima volta, su una pagina, che un campo di “Altra” nel selettore della rete riceve il focus; finché la copia del browser ha meno di un giorno, la risposta viene da quella copia'
	},
	'chain-data-public-rpcs': {
		host: '(RPC pubblici dai dati della rete)',
		use: 'letture della blockchain, come ripiego',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, chiesta solo agli RPC pubblici perché il relay di Elume non fornisce tracce; mai l’intera transazione (a un RPC pubblico non si chiede alcuna lista di accesso)`,
		when: 'solo quando non rispondono né il tuo RPC né il relay di Elume, e per la traccia di un blocco; il report indica quale RPC ha risposto'
	},
	'publicnode-fallback': {
		use: 'gli RPC pubblici integrati nel motore (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), come ultimo ripiego',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (la maggior parte la rifiuta); mai l’intera transazione`,
		when: 'solo quando non risponde nessun RPC pubblico dai dati della rete'
	},
	'sourcify-sources': {
		use: 'codice sorgente verificato dei contratti, ABI e risoluzione dei proxy (il server di Sourcify)',
		sends:
			'il chain ID e l’indirizzo di ogni contratto (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'per ogni contratto coinvolto nella richiesta'
	},
	'blockscout-address': {
		use: 'un profilo per ogni indirizzo nominato nel riepilogo del report (chi è, se ha codice), destinatari compresi, sull’istanza Blockscout di quella rete',
		sends: 'ciascuno di questi indirizzi (`GET /api/v2/addresses/<address>`)',
		when: 'a ogni analisi su Ethereum, OP Mainnet, Base, Arbitrum One o Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, e inoltre \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'il resto del profilo di un indirizzo: la prima pagina delle sue transazioni (dalla più vecchia: la prima transazione e un conteggio), i token ERC-20 che detiene (per un indirizzo nominato nella richiesta), e l’indirizzo e le transazioni del creatore del contratto',
		sends:
			'ogni indirizzo profilato (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'a ogni analisi, per al massimo quattro indirizzi nominati nel riepilogo del report e per il creatore del contratto chiamato, su una rete con un’istanza nota a Elume'
	},
	'sourcify-deployment': {
		use: 'i dati di creazione di un contratto (transazione di creazione, blocco, creatore) per il suo profilo',
		sends:
			'il chain ID e l’indirizzo del contratto (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'per ogni indirizzo profilato che ha codice'
	},
	'goplus-address-security': {
		use: 'l’API address security di GoPlus, un servizio a codice chiuso consultabile senza chiave API; la sua risposta viene mostrata come dichiarazione di GoPlus (attiva per impostazione predefinita; si disattiva nelle impostazioni delle liste)',
		sends:
			'ogni indirizzo profilato, con il chain ID (`GET /api/v1/address_security/<address>?chain_id=<id>`): gli indirizzi nominati nel riepilogo del report e la zona di un ordine Seaport con restrizioni, al massimo quattro per analisi; mai l’account del firmatario, e mai il creatore di un contratto',
		when: 'a ogni analisi che indica una rete, finché l’impostazione è attiva'
	},
	'uniswap-token-list': {
		use: 'la lista di token Uniswap Labs Default (formato Uniswap Token Lists), e qualsiasi lista di token che aggiungi, sul suo host',
		sends: `${NOTHING_ABOUT_YOU}: l’intero file della lista (\`GET /\`), in cache per un giorno`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'liste di indirizzi: le liste dei contratti pubblicati da Safe e da Uniswap (indirizzi consentiti), i file delle sanzioni OFAC di 0xB10C e il file di indirizzi di ScamSniffer (indirizzi bloccati)',
		sends: `${NOTHING_ABOUT_YOU}: i file interi delle liste (\`safe-global/safe-deployments\`, \`Uniswap/contracts\` \`deployments/json/<chain>.json\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), in cache per un giorno; il chain ID nel nome del file di Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'codice sorgente verificato dei contratti, quando Sourcify non ce l’ha',
		sends: 'l’indirizzo del contratto (`GET /api/v2/smart-contracts/<address>`)',
		when: 'per un contratto che Sourcify non ha, su quelle reti'
	},
	'sourcify-4byte': {
		use: 'nomi delle firme di funzione per i selettori che nessuna ABI verificata spiega (database 4byte)',
		sends: 'solo il selettore di 4 byte (`GET …/lookup?function=<selector>`)',
		when: 'quando il selettore di una chiamata non è in un’ABI verificata'
	},
	'github-erc7730-registry': {
		use: 'descrittori ERC-7730 per la firma chiara (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'i due file di indice del registro, poi i file dei descrittori che l’indice indica per il contratto o il dominio EIP-712 della richiesta (i nomi dei file rivelano di quale protocollo si tratta)',
		when: 'a ogni analisi di una chiamata a un contratto o di un messaggio EIP-712'
	},
	'cow-app-data': {
		use: 'il documento app data di un ordine CoW',
		sends: 'solo l’hash appData dell’ordine (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'per gli ordini CoW di cui non hai fornito l’app data'
	},
	'solc-binaries': {
		use: 'il compilatore solc, per ricompilare nel tuo browser il codice sorgente verificato di un contratto',
		sends:
			'la versione del compilatore (`GET list.json`, poi quella build); mai il codice sorgente',
		when: 'quando il codice sorgente viene compilato nel browser (mai sul server)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'per la spiegazione: i file sorgente completi del contratto chiamato, dal servizio da cui il report ha preso il codice sorgente, per leggere che cosa fa la funzione chiamata (una lettura controllata viene conservata, una per ogni versione della funzione)',
		sends:
			'il chain ID e l’indirizzo del contratto chiamato (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`, oppure `/api/v2/smart-contracts/<address>`); dal server di Elume, mai la richiesta',
		when: 'solo quando chiedi una spiegazione, la prima volta che si legge una versione della funzione'
	},
	'openrouter-explain': {
		use: 'la spiegazione dell’AI (un modello che scrive e un modello che controlla)',
		sends:
			'le prove del report (i suoi fatti e rilievi come testo, con gli indirizzi e gli importi che nominano) e la lingua',
		when: 'solo quando chiedi una spiegazione'
	},
	'sub3-account': {
		use: 'accesso, piano e pagamenti',
		sends:
			'l’indirizzo del tuo wallet, il messaggio di accesso firmato e le letture dei tuoi accessi e ordini; mai la richiesta che analizzi',
		when: 'solo per l’account, la spiegazione e l’API a pagamento'
	},
	'analytics-page-views': {
		use: 'le statistiche delle visualizzazioni di pagina di elume.dev (Rybbit, gestito dal proprietario di Elume): lo script di tracciamento, le sue impostazioni e una visualizzazione per ogni pagina che apri',
		sends:
			'l’indirizzo della pagina senza la parte dopo `#` (quindi mai la richiesta di un link a un report), solo con i parametri propri di Elume, come `?lang=` e i tag delle campagne (mai lo stato di accesso); il titolo della pagina, il referrer indicato dal tuo browser (vuoto quando arrivi da un’altra pagina di Elume), la tua lingua e le dimensioni dello schermo, e un punteggio di probabilità che il visitatore sia un bot, calcolato nella pagina; come per qualsiasi richiesta, il tuo indirizzo IP e lo user agent; mai la richiesta che incolli, i tuoi indirizzi o il report. Richieste: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (chiesta prima da Elume, per controllare che siano attive solo le visualizzazioni di pagina), `POST /api/track`; lo script conserva in questo browser un identificativo casuale del visitatore (localStorage `rybbit-visitor-id`), che non viene inviato con le visualizzazioni',
		when: 'a ogni caricamento di pagina su elume.dev, prima che tu abbia incollato qualcosa; mai in `/embed` o su un’altra installazione, e non quando il tuo browser invia Global Privacy Control o Do Not Track, o dopo che hai scelto di disattivarle'
	},
	'client-sign-in-rpc': {
		host: '(il nodo di Elume sulla rete su cui sub3 fattura, se c’è; altrimenti l’RPC che sub3 indica per essa: nella sandbox `rpc.testnet.arc.io`)',
		use: 'verificare la firma con cui un’app accede, sulla rete su cui sub3 fattura (ERC-1271, o ERC-6492 per un account non ancora distribuito)',
		sends:
			'una sola `eth_call` che non distribuisce nulla: l’indirizzo che firma, l’hash del messaggio di accesso, la firma e il codice del validatore ERC-6492; mai la richiesta che ispezioni',
		when: 'solo quando un’app accede per ottenere una credenziale client (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;

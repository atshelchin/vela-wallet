/**
 * Die Liste der Hosts (#lib/hosts.ts) auf Deutsch: Einträge nach `id`, einer zu einem; nur die
 * Sprache ändert sich, nicht die Fakten. Was gesendet wird, an wen und wann, steht Satz für Satz
 * wie im Englischen; das Englische bleibt die einzige Quelle, und `/api/v1/config` liefert
 * weiterhin dieses aus. Ein fehlender oder überzähliger Eintrag besteht die Typprüfung nicht.
 * Jedes „never“ des Englischen ist hier ein „nie“.
 *
 * Hostnamen, Pfade und Methoden stehen in Backticks (die Seite zeigt sie als Code). `host` steht
 * nur dort, wo die englische Host-Spalte eine Erläuterung enthält (etwa „(this site)“).
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** Entspricht dem englischen `CHAIN_READS`: Wiederkehrendes ist gleich formuliert. */
const CHAIN_READS =
	'lesende JSON-RPC-Anfragen: Code, Speicherslots, Kontostände und Nonces der beteiligten Adressen, lesende Aufrufe an sie (`eth_call`) und Block-Header; außerdem bei einer Transaktion, die über ihren Hash oder Link eingegeben wurde (oder einem Zustand unmittelbar davor), der Hash dieser Transaktion, um die Transaktion selbst, ihren Beleg und ihren Block zu lesen';

/** Entspricht dem englischen `BLOCK_TRACE`: nur an öffentliche RPCs, nie an das Relay von Elume (es liefert keinen Trace). */
const BLOCK_TRACE =
	'für den Zustand unmittelbar vor einer Transaktion (eine über ihren Hash eingegebene Transaktion oder ein Transaktions-Hash im Feld für den Zustand) der Trace des Blocks: `debug_traceBlockByHash` mit dem Hash des Blocks';

const NOTHING_ABOUT_YOU = 'nichts über Sie oder die Anfrage';
const ONCE_A_DAY = 'höchstens einmal am Tag, wenn eine Liste älter als ein Tag ist';
const AFTER_INSPECT = 'nur aus dem Browser und erst nach „Prüfen“';
const FIVE_INSTANCES = '(Blockscout) die fünf oben genannten Instanzen';

export const hostsDe = {
	'site-rpc-relay': {
		host: '(diese Website) `/api/rpc`',
		use: 'das RPC-Relay von Elume, für Lesezugriffe auf die Chain und die Zugriffsliste der Simulation',
		sends: `${CHAIN_READS}; für die Simulation die ganze Transaktion (Absender, Empfänger, Wert, Aufrufdaten) in einem Aufruf von \`eth_createAccessList\`; bei einem Transaktions-Hash, der ohne sein Netzwerk eingegeben wurde, dieser Hash in jedem Netzwerk, das das Relay bedient (\`eth_getTransactionByHash\`), um die Transaktion zu finden`,
		when: 'bei jeder Prüfung in einem unterstützten Netzwerk, sofern nicht Ihr eigener RPC antwortet'
	},
	'alchemy-relay-node': {
		use: 'der Knoten hinter dem RPC-Relay von Elume (das Relay leitet nur lesende Aufrufe weiter)',
		sends: `was an das Relay gesendet wurde, also ${CHAIN_READS}, und die ganze Transaktion in \`eth_createAccessList\`; nie ein Trace`,
		when: 'immer wenn das RPC-Relay von Elume oder eine Prüfung auf dem Server die Chain liest'
	},
	'own-rpc': {
		host: '(Ihr RPC, falls Sie einen angeben)',
		use: 'Lesezugriffe auf die Chain und die Zugriffsliste, als Erstes angefragt',
		sends: `${CHAIN_READS}; die ganze Transaktion in \`eth_createAccessList\`; ${BLOCK_TRACE}`,
		when: 'wenn Sie einen RPC festgelegt haben'
	},
	'ethereum-data-chain': {
		use: 'Daten zur Chain: ihre öffentlichen RPC-Listen sowie ihr Name und ihre native Währung (Name, Symbol, Dezimalstellen); nie ERC-7730-Beschreibungen',
		sends: `die Chain-ID in der URL (\`${R.chain}\`)`,
		when: 'wenn die Engine einen öffentlichen RPC braucht (das Relay von Elume ist nicht erreichbar, oder es geht um eine andere Chain), und um die Chain und ihre Währung zu benennen'
	},
	'ethereum-data-logos': {
		use: `Logos von Netzwerken und Token (\`${R.logos}\`)`,
		sends: `die Chain-ID und bei einem Token-Logo die Adresse des Tokens, in der URL; ${AFTER_INSPECT}`,
		when: 'wenn ein Bericht angezeigt wird, der die Chain oder den Token nennt'
	},
	'ethereum-data-tokens': {
		use: `Token-Daten: Name, Symbol und Dezimalstellen eines Tokens (\`${R.token}\`)`,
		sends: `die Chain-ID und die Adresse des Tokens, in der URL; ${AFTER_INSPECT}`,
		when: 'wenn ein Bericht einen Token nennt'
	},
	'ethereum-data-chain-index': {
		use: `die Liste aller Chains, die das Verzeichnis führt (Chain-ID, Name, Kurzname, Symbol der Währung), um in der Netzwerkauswahl ein Netzwerk nach Namen zu finden (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: die ganze Listendatei, die Ihr Browser einen Tag lang aufbewahrt (laut dem Cache-Header des Dienstes); was Sie in der Auswahl eingeben, wird auf der Seite durchsucht und nie gesendet`,
		when: 'beim ersten Mal auf einer Seite, wenn ein Feld unter „Anderes“ in der Netzwerkauswahl den Fokus erhält; solange die Kopie in Ihrem Browser jünger als ein Tag ist, antwortet diese Kopie'
	},
	'chain-data-public-rpcs': {
		host: '(öffentliche RPCs aus den Chain-Daten)',
		use: 'Lesezugriffe auf die Chain, als Ausweichlösung',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, nur bei öffentlichen RPCs angefragt, weil das Relay von Elume keinen Trace liefert; nie die ganze Transaktion (bei einem öffentlichen RPC wird keine Zugriffsliste angefragt)`,
		when: 'nur wenn weder Ihr RPC noch das Relay von Elume antwortet, sowie für den Trace eines Blocks; der Bericht nennt, welcher RPC geantwortet hat'
	},
	'publicnode-fallback': {
		use: 'die in die Engine eingebauten öffentlichen RPCs (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), als letzte Ausweichlösung',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (die meisten lehnen das ab); nie die ganze Transaktion`,
		when: 'nur wenn kein öffentlicher RPC aus den Chain-Daten antwortet'
	},
	'sourcify-sources': {
		use: 'verifizierter Quellcode von Smart Contracts, ABI und Auflösung von Proxys (der Server von Sourcify)',
		sends:
			'die Chain-ID und die Adresse jedes Smart Contracts (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'für jeden Smart Contract, den die Anfrage betrifft'
	},
	'blockscout-address': {
		use: 'ein Adressprofil für jede Adresse, die die Zusammenfassung des Berichts nennt (wer dahintersteht, ob sie Code hat), Empfänger eingeschlossen, bei der Instanz der jeweiligen Chain',
		sends: 'jede dieser Adressen (`GET /api/v2/addresses/<address>`)',
		when: 'bei jeder Prüfung auf Ethereum, OP Mainnet, Base, Arbitrum One oder Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES} sowie \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'der Rest eines Adressprofils: die erste Seite ihrer Transaktionen (die ältesten zuerst: die erste Transaktion und eine Anzahl), ihre ERC-20-Bestände (bei einer Adresse, die die Anfrage nennt) sowie die Adresse und die Transaktionen dessen, der den Smart Contract bereitgestellt hat',
		sends:
			'jede Adresse, für die ein Profil erstellt wird (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'bei jeder Prüfung, für höchstens vier Adressen, die die Zusammenfassung des Berichts nennt, und für den Bereitsteller des aufgerufenen Smart Contracts, auf einer Chain mit einer Instanz, die Elume kennt'
	},
	'sourcify-deployment': {
		use: 'der Bereitstellungseintrag eines Smart Contracts (Erstellungstransaktion, Block, Bereitsteller) für sein Profil',
		sends:
			'die Chain-ID und die Adresse des Smart Contracts (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'für jede Adresse mit Code, für die ein Profil erstellt wird'
	},
	'goplus-address-security': {
		use: 'die Adress-API von GoPlus (address security), ein nicht quelloffener Dienst, der ohne API-Schlüssel antwortet; seine Antwort wird als Angabe von GoPlus angezeigt (standardmäßig an; in den Listeneinstellungen abschaltbar)',
		sends:
			'jede Adresse, für die ein Profil erstellt wird, mit der Chain-ID (`GET /api/v1/address_security/<address>?chain_id=<id>`): die Adressen, die die Zusammenfassung des Berichts nennt, und die Zone einer eingeschränkten Seaport-Order, höchstens vier pro Prüfung; nie das eigene Konto des Unterzeichners und nie die Adresse, die einen Smart Contract bereitgestellt hat',
		when: 'bei jeder Prüfung, die eine Chain nennt, solange die Einstellung an ist'
	},
	'uniswap-token-list': {
		use: 'die Token-Liste Uniswap Labs Default (Format Uniswap Token Lists) und jede Token-Liste, die Sie hinzufügen, von deren eigenem Host',
		sends: `${NOTHING_ABOUT_YOU}: die ganze Listendatei (\`GET /\`), einen Tag lang zwischengespeichert`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'Adresslisten: die Deployment-Listen von Safe und Uniswap (Positivlisten), die OFAC-Sanktionsdateien von 0xB10C und die Adressdatei von ScamSniffer (Sperrlisten)',
		sends: `${NOTHING_ABOUT_YOU}: die ganzen Listendateien (\`safe-global/safe-deployments\`, \`Uniswap/contracts\` \`deployments/json/<chain>.json\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), einen Tag lang zwischengespeichert; die Chain-ID im Dateinamen von Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'verifizierter Quellcode von Smart Contracts, wenn Sourcify keinen hat',
		sends: 'die Adresse des Smart Contracts (`GET /api/v2/smart-contracts/<address>`)',
		when: 'für einen Smart Contract, den Sourcify nicht hat, auf diesen Chains'
	},
	'sourcify-4byte': {
		use: 'Namen von Funktionssignaturen für Selektoren, die kein verifiziertes ABI erklärt (4byte-Datenbank)',
		sends: 'nur der 4-Byte-Selektor (`GET …/lookup?function=<selector>`)',
		when: 'wenn der Selektor eines Aufrufs in keinem verifizierten ABI steht'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730-Beschreibungen für Clear Signing (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'die zwei Indexdateien des Registers, danach die Beschreibungsdateien, die der Index für den Smart Contract oder die EIP-712-Domain der Anfrage nennt (die Dateinamen verraten, um welches Protokoll es geht)',
		when: 'bei jeder Prüfung eines Smart-Contract-Aufrufs oder einer EIP-712-Nachricht'
	},
	'cow-app-data': {
		use: 'das App-Daten-Dokument einer CoW-Order',
		sends: 'nur der appData-Hash der Order (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'für CoW-Orders, deren App-Daten Sie nicht mitgeliefert haben'
	},
	'solc-binaries': {
		use: 'der Compiler solc, um den verifizierten Quellcode eines Smart Contracts in Ihrem Browser neu zu kompilieren',
		sends: 'die Compilerversion (`GET list.json`, dann dieser Build); nie der Quellcode',
		when: 'wenn Quellcode im Browser kompiliert wird (nie auf dem Server)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'für die Erklärung: die vollständigen Quelldateien des aufgerufenen Smart Contracts, von dem Dienst, aus dem der Bericht seinen Quellcode hat, um zu lesen, was die aufgerufene Funktion tut (eine geprüfte Lesart wird aufbewahrt, eine je Funktionsversion)',
		sends:
			'die Chain-ID und die Adresse des aufgerufenen Smart Contracts (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation` oder `/api/v2/smart-contracts/<address>`); vom Server von Elume, nie die Anfrage',
		when: 'nur wenn Sie eine Erklärung anfordern, beim ersten Lesen einer Funktionsversion'
	},
	'openrouter-explain': {
		use: 'die KI-Erklärung (ein Modell schreibt, ein zweites prüft)',
		sends:
			'die Belegpunkte des Berichts (seine Fakten und Befunde als Text, mit den darin genannten Adressen und Beträgen) und die Sprache',
		when: 'nur wenn Sie eine Erklärung anfordern'
	},
	'sub3-account': {
		use: 'Anmeldung, Abo und Zahlungen',
		sends:
			'Ihre Wallet-Adresse, die signierte Anmeldenachricht und Abfragen Ihres Zugangs und Ihrer Bestellungen; nie die Anfrage, die Sie prüfen',
		when: 'nur für das Konto, die Erklärung und die kostenpflichtige API'
	},
	'analytics-page-views': {
		use: 'Statistik der Seitenaufrufe von elume.dev (Rybbit, betrieben vom Inhaber von Elume): das Tracker-Skript, seine Einstellungen und ein Seitenaufruf für jede Seite, die Sie öffnen',
		sends:
			'die Adresse der Seite ohne den Teil nach `#` (also nie die Anfrage aus einem Berichtslink), nur mit den eigenen Abfrageparametern von Elume wie `?lang=` und Kampagnen-Tags (nie der Anmeldestatus); der Seitentitel, der Referrer, den Ihr Browser meldet (leer, wenn Sie von einer anderen Seite von Elume kommen), Ihre Sprache und Bildschirmgröße sowie ein auf der Seite berechneter Bot-Score; wie bei jeder Anfrage Ihre IP-Adresse und Ihr User-Agent; nie die Anfrage, die Sie einfügen, Ihre Adressen oder der Bericht. Anfragen: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (zuerst von Elume selbst abgefragt, um zu prüfen, dass nur Seitenaufrufe aktiv sind), `POST /api/track`; das Skript speichert in diesem Browser eine zufällige Besucher-ID (localStorage `rybbit-visitor-id`), die mit Seitenaufrufen nicht gesendet wird',
		when: 'bei jedem Laden einer Seite auf elume.dev, bevor etwas eingefügt wird; nie in `/embed` oder auf einer anderen Installation, und nicht, wenn Ihr Browser Global Privacy Control oder Do Not Track sendet oder Sie der Statistik widersprochen haben'
	},
	'client-sign-in-rpc': {
		host: '(Elumes eigener Knoten für das Netz, in dem sub3 abrechnet, falls vorhanden; sonst der RPC, den sub3 dafür nennt: in der Sandbox `rpc.testnet.arc.io`)',
		use: 'die Signatur prüfen, mit der sich eine App anmeldet, in dem Netz, in dem sub3 abrechnet (ERC-1271, oder ERC-6492 für ein noch nicht bereitgestelltes Konto)',
		sends:
			'ein einziger `eth_call`, der nichts bereitstellt: die signierende Adresse, der Hash der Anmeldenachricht, die Signatur und der Code des ERC-6492-Validators; nie die Anfrage, die Sie prüfen',
		when: 'nur wenn sich eine App für einen Client-Zugang anmeldet (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;

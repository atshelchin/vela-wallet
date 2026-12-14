/**
 * La lista de hosts (#lib/hosts.ts) en español de México: entrada por entrada, por su `id`; cambia
 * solo el idioma, nunca los hechos. Qué se envía, a quién y cuándo es lo mismo que en inglés, que
 * sigue siendo la única fuente (`/api/v1/config` sigue sirviendo el inglés). Una entrada de más o
 * de menos falla en la comprobación de tipos. Los nombres de host, las rutas y los nombres de
 * método van entre comillas invertidas (la página los muestra como código); `host` aparece solo
 * donde el host en inglés es una descripción.
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** El `CHAIN_READS` del inglés: el mismo contenido, la misma frase. */
const CHAIN_READS =
	'lecturas JSON-RPC: código, posiciones de almacenamiento, saldos y nonces de las direcciones involucradas, llamadas de solo lectura (`eth_call`) a ellas y encabezados de bloque; y, para una transacción que ingresas por su hash o por un enlace (o para el estado justo antes de una transacción), el hash de esa transacción, para leer la transacción, su recibo y su bloque';

/** El `BLOCK_TRACE` del inglés: se pide solo a RPC públicos, porque el relay de Elume no entrega trazas. */
const BLOCK_TRACE =
	'para el estado justo antes de una transacción (una transacción que ingresas por su hash, o “estado en” con el hash de una transacción), la traza del bloque: `debug_traceBlockByHash` con el hash del bloque';

const NOTHING_ABOUT_YOU = 'nada sobre ti ni sobre la solicitud';
const ONCE_A_DAY = 'como máximo una vez al día, cuando la lista guardada tiene más de un día';
const AFTER_INSPECT = 'solo desde el navegador, después de que haces clic en Analizar';
const FIVE_INSTANCES = '(Blockscout) las cinco instancias de arriba';

export const hostsEsMx = {
	'site-rpc-relay': {
		host: '(este sitio) `/api/rpc`',
		use: 'el relay de RPC de Elume, para leer la cadena y obtener la lista de acceso de la simulación',
		sends: `${CHAIN_READS}; para la simulación, la transacción completa (remitente, destinatario, valor, datos de la llamada) en una llamada \`eth_createAccessList\`; para un hash de transacción que ingresas sin su red, ese hash en cada red que atiende el relay (\`eth_getTransactionByHash\`), para encontrarla`,
		when: 'en cada análisis en una red compatible, salvo que responda tu propio RPC'
	},
	'alchemy-relay-node': {
		use: 'el nodo detrás del relay de RPC de Elume (el relay solo reenvía llamadas de lectura)',
		sends: `lo que recibió el relay: ${CHAIN_READS}, y la transacción completa en \`eth_createAccessList\`; nunca una consulta de traza`,
		when: 'siempre que el relay de RPC de Elume, o un análisis en el servidor, lee la cadena'
	},
	'own-rpc': {
		host: '(tu RPC, si indicas uno)',
		use: 'lecturas de la cadena y la lista de acceso; se le consulta primero',
		sends: `${CHAIN_READS}; la transacción completa en \`eth_createAccessList\`; ${BLOCK_TRACE}`,
		when: 'cuando configuras un RPC'
	},
	'ethereum-data-chain': {
		use: 'datos de la red: sus listas de RPC públicos, y su nombre y su moneda nativa (nombre, símbolo, decimales); nunca descriptores ERC-7730',
		sends: `el ID de cadena, en la URL (\`${R.chain}\`)`,
		when: 'cuando el motor necesita un RPC público (el relay de Elume no está disponible, o es otra red) y para nombrar la red y su moneda'
	},
	'ethereum-data-logos': {
		use: `logos de redes y de tokens (\`${R.logos}\`)`,
		sends: `el ID de cadena y, para el logo de un token, la dirección del token, en la URL; ${AFTER_INSPECT}`,
		when: 'cuando se muestra un reporte que nombra la red o el token'
	},
	'ethereum-data-tokens': {
		use: `datos de tokens: el nombre, el símbolo y los decimales de un token (\`${R.token}\`)`,
		sends: `el ID de cadena y la dirección del token, en la URL; ${AFTER_INSPECT}`,
		when: 'cuando un reporte nombra un token'
	},
	'ethereum-data-chain-index': {
		use: `la lista de todas las redes que registra el directorio (ID de cadena, nombre, nombre corto, símbolo de la moneda), para encontrar una red por su nombre en el selector de redes (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: el archivo completo de la lista, que tu navegador guarda por un día (según el encabezado de caché del propio servicio); lo que escribes en el selector se busca dentro de la página y nunca se envía`,
		when: 'la primera vez, en cada página, que un campo de “Otra” del selector de redes recibe el foco; mientras la copia de tu navegador tenga menos de un día, responde esa copia'
	},
	'chain-data-public-rpcs': {
		host: '(RPC públicos de los datos de la red)',
		use: 'lecturas de la cadena, como respaldo',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, que se pide solo a RPC públicos porque el relay de Elume no entrega trazas; nunca la transacción completa (a un RPC público no se le pide lista de acceso)`,
		when: 'solo cuando no responden ni tu RPC ni el relay de Elume, y para la traza de un bloque; el reporte dice qué RPC respondió'
	},
	'publicnode-fallback': {
		use: 'los RPC públicos integrados en el motor (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), como último respaldo',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (la mayoría la rechaza); nunca la transacción completa`,
		when: 'solo cuando no responde ningún RPC público de los datos de la red'
	},
	'sourcify-sources': {
		use: 'código fuente verificado de contratos, ABI y resolución de proxies (el servidor de Sourcify)',
		sends:
			'el ID de cadena y la dirección de cada contrato (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'para cada contrato que involucra la solicitud'
	},
	'blockscout-address': {
		use: 'un perfil de dirección para cada dirección que nombra el resumen del reporte (quién es, si tiene código), incluidos los destinatarios, en la instancia de esa red',
		sends: 'cada una de esas direcciones (`GET /api/v2/addresses/<address>`)',
		when: 'en cada análisis en Ethereum, OP Mainnet, Base, Arbitrum One o Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, además de \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'el resto del perfil de una dirección: su primera página de transacciones (de la más antigua a la más reciente: la primera transacción y un conteo), sus tokens ERC-20 (para una dirección que nombra la solicitud), y la dirección y las transacciones de quien desplegó el contrato',
		sends:
			'cada dirección con perfil (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'en cada análisis, para como máximo cuatro direcciones que nombra el resumen del reporte y para quien desplegó el contrato llamado, en una red con una instancia que Elume conoce'
	},
	'sourcify-deployment': {
		use: 'el registro de despliegue de un contrato (transacción de creación, bloque, quien lo desplegó), para su perfil',
		sends:
			'el ID de cadena y la dirección del contrato (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'para cada dirección con perfil que tiene código'
	},
	'goplus-address-security': {
		use: 'la API de seguridad de direcciones de GoPlus, un servicio de código cerrado que responde sin clave de API; su respuesta se muestra como afirmación de GoPlus (activada de forma predeterminada; se desactiva en la configuración de listas)',
		sends:
			'cada dirección con perfil, con el ID de cadena (`GET /api/v1/address_security/<address>?chain_id=<id>`): las direcciones que nombra el resumen del reporte y la zona de una orden restringida de Seaport, como máximo cuatro por análisis; nunca la cuenta del propio firmante ni quien desplegó un contrato',
		when: 'en cada análisis que indica una red, mientras la opción esté activada'
	},
	'uniswap-token-list': {
		use: 'la lista de tokens Uniswap Labs Default (formato Uniswap Token Lists) y cualquier lista de tokens que agregues, cada una en su propio servidor',
		sends: `${NOTHING_ABOUT_YOU}: el archivo completo de la lista (\`GET /\`), guardado en caché por un día`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'listas de direcciones: las listas de despliegues de Safe y de Uniswap (listas de direcciones conocidas), los archivos de sanciones de la OFAC que mantiene 0xB10C y el archivo de direcciones de ScamSniffer (listas de bloqueo)',
		sends: `${NOTHING_ABOUT_YOU}: los archivos completos de las listas (\`safe-global/safe-deployments\`, \`deployments/json/<chain>.json\` de \`Uniswap/contracts\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), guardados en caché por un día; el ID de cadena va en el nombre del archivo de Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'código fuente verificado de contratos, cuando Sourcify no lo tiene',
		sends: 'la dirección del contrato (`GET /api/v2/smart-contracts/<address>`)',
		when: 'para un contrato que Sourcify no tiene, en esas redes'
	},
	'sourcify-4byte': {
		use: 'nombres de firmas de función para selectores que ninguna ABI verificada explica (base de datos 4byte)',
		sends: 'solo el selector de 4 bytes (`GET …/lookup?function=<selector>`)',
		when: 'cuando el selector de una llamada no está en una ABI verificada'
	},
	'github-erc7730-registry': {
		use: 'descriptores de firma clara ERC-7730 (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'los dos archivos de índice del registro y, después, los archivos de descriptor que el índice indica para el contrato o el dominio EIP-712 de la solicitud (los nombres de los archivos revelan de qué protocolo se trata)',
		when: 'en cada análisis de una llamada a un contrato o de un mensaje EIP-712'
	},
	'cow-app-data': {
		use: 'el appData de una orden de CoW',
		sends: 'solo el hash appData de la orden (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'para órdenes de CoW cuyo appData no proporcionaste'
	},
	'solc-binaries': {
		use: 'el compilador solc, para recompilar en tu navegador el código fuente verificado de un contrato',
		sends:
			'la versión del compilador (`GET list.json` y luego esa versión); nunca el código fuente',
		when: 'cuando el código fuente se compila en el navegador (nunca en el servidor)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'para la explicación: los archivos completos del código fuente del contrato llamado, del mismo servicio del que el reporte tomó el código fuente, para leer qué hace la función llamada (se guarda una lectura comprobada, una por versión de la función)',
		sends:
			'el ID de cadena y la dirección del contrato llamado (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`, o `/api/v2/smart-contracts/<address>`); desde el servidor de Elume, nunca la solicitud',
		when: 'solo cuando pides una explicación, la primera vez que se lee una versión de la función'
	},
	'openrouter-explain': {
		use: 'la explicación de IA (un modelo que la escribe y un modelo que la revisa)',
		sends:
			'los elementos de evidencia del reporte (sus hechos y hallazgos como texto, con las direcciones y los montos que nombran) y el idioma',
		when: 'solo cuando pides una explicación'
	},
	'sub3-account': {
		use: 'inicio de sesión, plan y pagos',
		sends:
			'la dirección de tu billetera, el mensaje de inicio de sesión firmado y consultas de tu acceso y tus compras; nunca la solicitud que analizas',
		when: 'solo para la cuenta, la explicación y la API de pago'
	},
	'analytics-page-views': {
		use: 'estadísticas de visitas de elume.dev (Rybbit, operado por el dueño de Elume): el script de seguimiento, su configuración y una visita por cada página que abres',
		sends:
			'la dirección de la página sin la parte después de `#` (así que nunca la solicitud de un enlace a un reporte), solo con los parámetros de consulta propios de Elume, como `?lang=`, y etiquetas de campaña (nunca el estado de la sesión); el título de la página, la página de procedencia que informa tu navegador (vacía cuando vienes de otra página de Elume), tu idioma y el tamaño de tu pantalla, y una puntuación de bot calculada en la página; como en cualquier consulta de red, tu dirección IP y tu user agent; nunca la solicitud que pegas, tus direcciones ni el reporte. Consultas: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (Elume lo consulta primero, para comprobar que solo estén activadas las visitas), `POST /api/track`; el script guarda en este navegador un identificador de visitante aleatorio (localStorage `rybbit-visitor-id`), que no se envía con las visitas',
		when: 'en cada carga de página en elume.dev, antes de que pegues nada; nunca en `/embed` ni en otro despliegue, ni cuando tu navegador envía Global Privacy Control o Do Not Track, ni después de que las desactivas'
	},
	'client-sign-in-rpc': {
		host: '(el nodo propio de Elume en la red en la que cobra sub3, si lo tiene; si no, el RPC que sub3 indica para ella: en el sandbox, `rpc.testnet.arc.io`)',
		use: 'comprobar la firma con la que una app inicia sesión, en la red en la que cobra sub3 (ERC-1271, o ERC-6492 para una cuenta aún no desplegada)',
		sends:
			'una sola `eth_call` que no despliega nada: la dirección que firma, el hash del mensaje de inicio de sesión, la firma y el código del validador de ERC-6492; nunca la solicitud que inspeccionas',
		when: 'solo cuando una app inicia sesión para obtener una credencial de cliente (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;

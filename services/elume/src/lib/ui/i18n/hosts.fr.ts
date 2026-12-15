/**
 * La liste des hôtes (#lib/hosts.ts) en français, entrée par entrée, par `id` : seule la langue
 * change, jamais les faits. Ce qui est envoyé, à qui et quand, reste celui de l’anglais, qui demeure
 * la seule source (`/api/v1/config` sert toujours l’anglais). Une entrée en trop ou en moins fait
 * échouer la vérification de types. Les noms d’hôtes, les chemins et les noms de méthodes sont entre
 * accents graves (la page les affiche comme du code) ; `host` n’apparaît que lorsque l’hôte anglais
 * contient un texte explicatif.
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** Le `CHAIN_READS` de l’anglais : le même contenu, la même phrase. */
const CHAIN_READS =
	'des lectures JSON-RPC\u00a0: code, emplacements de stockage, soldes et nonces des adresses concernées, appels de lecture (`eth_call`) vers elles et en-têtes de bloc\u202f; et, pour une transaction saisie par son hash ou par un lien (ou pour l’état juste avant une transaction), le hash de cette transaction, pour lire la transaction, son reçu et son bloc';

/** Le `BLOCK_TRACE` de l’anglais : demandé seulement aux RPC publics, le relais d’Elume ne fournissant pas de trace. */
const BLOCK_TRACE =
	'pour l’état juste avant une transaction (une transaction saisie par son hash, ou «\u202fétat à\u202f» avec le hash d’une transaction), la trace du bloc\u00a0: `debug_traceBlockByHash` avec le hash du bloc';

const NOTHING_ABOUT_YOU = 'rien sur vous ni sur la demande';
const ONCE_A_DAY = 'au plus une fois par jour, quand la liste conservée a plus d’un jour';
const AFTER_INSPECT = 'depuis le navigateur uniquement, après un clic sur Analyser';
const FIVE_INSTANCES = '(Blockscout) les cinq instances ci-dessus';

export const hostsFr = {
	'site-rpc-relay': {
		host: '(ce site) `/api/rpc`',
		use: 'le relais RPC d’Elume, pour les lectures sur la blockchain et la liste d’accès de la simulation',
		sends: `${CHAIN_READS}\u202f; pour la simulation, la transaction entière (expéditeur, destinataire, valeur, données d’appel) dans un appel \`eth_createAccessList\`\u202f\u202f; pour un hash de transaction saisi sans son réseau, ce hash sur chaque réseau que dessert le relais (\`eth_getTransactionByHash\`), pour la retrouver`,
		when: 'à chaque analyse sur un réseau pris en charge, sauf si votre propre RPC répond'
	},
	'alchemy-relay-node': {
		use: 'le nœud derrière le relais RPC d’Elume (le relais ne transmet que des appels de lecture)',
		sends: `ce que le relais a reçu\u00a0: ${CHAIN_READS}, et la transaction entière dans \`eth_createAccessList\`\u202f\u202f; jamais de demande de trace`,
		when: 'chaque fois que le relais RPC d’Elume, ou une analyse effectuée sur le serveur, lit la blockchain'
	},
	'own-rpc': {
		host: '(votre RPC, si vous en indiquez un)',
		use: 'les lectures sur la blockchain et la liste d’accès, consulté en premier',
		sends: `${CHAIN_READS}\u202f; la transaction entière dans \`eth_createAccessList\`\u202f\u202f; ${BLOCK_TRACE}`,
		when: 'quand vous définissez un RPC'
	},
	'ethereum-data-chain': {
		use: 'des données de réseau\u00a0: les listes de RPC publics du réseau, ainsi que son nom et sa monnaie native (nom, symbole, décimales)\u202f; jamais de descripteurs ERC-7730',
		sends: `l’ID de chaîne, dans l’URL (\`${R.chain}\`)`,
		when: 'quand le moteur a besoin d’un RPC public (relais d’Elume indisponible, ou autre réseau), et pour nommer le réseau et sa monnaie'
	},
	'ethereum-data-logos': {
		use: `les logos de réseaux et de jetons (\`${R.logos}\`)`,
		sends: `l’ID de chaîne et, pour le logo d’un jeton, l’adresse du jeton, dans l’URL\u202f; ${AFTER_INSPECT}`,
		when: 'quand s’affiche un rapport qui nomme le réseau ou le jeton'
	},
	'ethereum-data-tokens': {
		use: `des données de jetons\u00a0: nom, symbole et décimales d’un jeton (\`${R.token}\`)`,
		sends: `l’ID de chaîne et l’adresse du jeton, dans l’URL\u202f; ${AFTER_INSPECT}`,
		when: 'quand un rapport nomme un jeton'
	},
	'ethereum-data-chain-index': {
		use: `la liste de toutes les chaînes que répertorie l’annuaire (ID de chaîne, nom, nom court, symbole de la monnaie), pour retrouver un réseau par son nom dans le sélecteur de réseau (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}\u00a0: le fichier de la liste entier, que votre navigateur conserve un jour (d’après l’en-tête de cache du service lui-même)\u202f; ce que vous tapez dans le sélecteur est recherché dans la page et n’est jamais envoyé`,
		when: 'la première fois, sur une page donnée, que vous activez un champ de l’option «\u202fAutre\u202f» du sélecteur de réseau\u202f; tant que la copie de votre navigateur a moins d’un jour, la réponse vient de cette copie'
	},
	'chain-data-public-rpcs': {
		host: '(RPC publics issus des données de réseau)',
		use: 'les lectures sur la blockchain, en solution de repli',
		sends: `${CHAIN_READS}\u202f; ${BLOCK_TRACE}, demandée uniquement aux RPC publics, car le relais d’Elume ne fournit pas de trace\u202f; jamais la transaction entière (aucune liste d’accès n’est demandée à un RPC public)`,
		when: 'seulement quand ni votre RPC ni le relais d’Elume ne répondent, et pour la trace d’un bloc\u202f; le rapport indique quel RPC a répondu'
	},
	'publicnode-fallback': {
		use: 'les RPC publics intégrés au moteur (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), en dernier recours',
		sends: `${CHAIN_READS}\u202f; ${BLOCK_TRACE} (la plupart la refusent)\u202f; jamais la transaction entière`,
		when: 'seulement quand aucun RPC public issu des données de réseau ne répond'
	},
	'sourcify-sources': {
		use: 'le code source vérifié des contrats, leur ABI et la résolution des proxys (le serveur de Sourcify)',
		sends:
			'l’ID de chaîne et l’adresse de chaque contrat (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'pour chaque contrat que concerne la demande'
	},
	'blockscout-address': {
		use: 'un profil d’adresse pour chaque adresse que nomme le résumé du rapport (de qui il s’agit, si elle a du code), destinataires compris, sur l’instance du réseau concerné',
		sends: 'chacune de ces adresses (`GET /api/v2/addresses/<address>`)',
		when: 'à chaque analyse sur Ethereum, OP Mainnet, Base, Arbitrum One ou Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, ainsi que \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'le reste du profil d’une adresse\u00a0: sa première page de transactions (les plus anciennes d’abord\u00a0: la première transaction et un décompte), les jetons ERC-20 qu’elle détient (pour une adresse que nomme la demande), ainsi que l’adresse et les transactions du déployeur',
		sends:
			'chaque adresse profilée (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'à chaque analyse, pour au plus quatre adresses que nomme le résumé du rapport et pour le déployeur du contrat appelé, sur un réseau dont Elume connaît une instance'
	},
	'sourcify-deployment': {
		use: 'l’enregistrement du déploiement d’un contrat (transaction de création, bloc, déployeur), pour son profil',
		sends:
			'l’ID de chaîne et l’adresse du contrat (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'pour chaque adresse profilée qui a du code'
	},
	'goplus-address-security': {
		use: 'l’API d’analyse d’adresses de GoPlus, un service propriétaire interrogeable sans clé d’API\u202f; sa réponse est présentée comme une déclaration de GoPlus (activée par défaut\u202f; les paramètres des listes permettent de la désactiver)',
		sends:
			'chaque adresse profilée, avec l’ID de chaîne (`GET /api/v1/address_security/<address>?chain_id=<id>`)\u00a0: les adresses que nomme le résumé du rapport et la zone d’un ordre Seaport restreint, au plus quatre par analyse\u202f; jamais le compte du signataire lui-même, ni le déployeur d’un contrat',
		when: 'à chaque analyse qui indique un réseau, tant que l’option est activée'
	},
	'uniswap-token-list': {
		use: 'la liste de jetons Uniswap Labs Default (format Uniswap Token Lists), et toute liste de jetons que vous ajoutez, sur son propre hôte',
		sends: `${NOTHING_ABOUT_YOU}\u00a0: le fichier de la liste entier (\`GET /\`), mis en cache pendant un jour`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'des listes d’adresses\u00a0: les listes de déploiements de Safe et d’Uniswap (listes d’adresses connues), les fichiers de sanctions de l’OFAC tenus par 0xB10C et le fichier d’adresses de ScamSniffer (listes de blocage)',
		sends: `${NOTHING_ABOUT_YOU}\u00a0: les fichiers des listes entiers (\`safe-global/safe-deployments\`, \`deployments/json/<chain>.json\` de \`Uniswap/contracts\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), mis en cache pendant un jour\u202f; l’ID de chaîne dans le nom du fichier d’Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'le code source vérifié des contrats, quand Sourcify n’en a pas',
		sends: 'l’adresse du contrat (`GET /api/v2/smart-contracts/<address>`)',
		when: 'pour un contrat que Sourcify n’a pas, sur ces réseaux'
	},
	'sourcify-4byte': {
		use: 'les noms de signatures de fonction pour les sélecteurs qu’aucune ABI vérifiée n’explique (base 4byte)',
		sends: 'le sélecteur de 4 octets seulement (`GET …/lookup?function=<selector>`)',
		when: 'quand le sélecteur d’un appel ne figure dans aucune ABI vérifiée'
	},
	'github-erc7730-registry': {
		use: 'les descripteurs Clear Signing ERC-7730 (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'les deux fichiers d’index du registre, puis les fichiers de descripteurs que l’index désigne pour le contrat ou le domaine EIP-712 de la demande (les noms de fichiers révèlent de quel protocole il s’agit)',
		when: 'à chaque analyse d’un appel de contrat ou d’un message EIP-712'
	},
	'cow-app-data': {
		use: 'le document app data d’un ordre CoW',
		sends: 'le hash appData de l’ordre seulement (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'pour les ordres CoW dont vous n’avez pas fourni les app data'
	},
	'solc-binaries': {
		use: 'le compilateur solc, pour recompiler dans votre navigateur le code source vérifié d’un contrat',
		sends:
			'la version du compilateur (`GET list.json`, puis cette version)\u202f; jamais les sources',
		when: 'quand les sources sont compilées dans le navigateur (jamais sur le serveur)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'pour l’explication\u00a0: les fichiers source complets du contrat appelé, auprès du service dont le rapport a tiré ses sources, pour lire ce que fait la fonction appelée (une lecture vérifiée est conservée, une par version de la fonction)',
		sends:
			'l’ID de chaîne et l’adresse du contrat appelé (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`, ou `/api/v2/smart-contracts/<address>`)\u202f; depuis le serveur d’Elume, jamais la demande',
		when: 'seulement quand vous demandez une explication, la première fois qu’une version de la fonction est lue'
	},
	'openrouter-explain': {
		use: 'l’explication par l’IA (un modèle qui rédige et un modèle qui vérifie)',
		sends:
			'les éléments de preuve du rapport (ses constats et ses conclusions sous forme de texte, avec les adresses et les montants qu’ils citent) et la langue',
		when: 'seulement quand vous demandez une explication'
	},
	'sub3-account': {
		use: 'la connexion, l’abonnement et les paiements',
		sends:
			'l’adresse de votre portefeuille, le message de connexion signé, et des lectures de vos droits d’accès et de vos commandes\u202f; jamais la demande que vous analysez',
		when: 'seulement pour le compte, l’explication et l’API payante'
	},
	'analytics-page-views': {
		use: 'les statistiques de pages vues d’elume.dev (Rybbit, exploité par le propriétaire d’Elume)\u00a0: le script de suivi, ses paramètres, et une page vue pour chaque page que vous ouvrez',
		sends:
			'l’adresse de la page sans la partie qui suit `#` (donc jamais la demande d’un lien de rapport), avec seulement les paramètres de requête propres à Elume, comme `?lang=`, et les balises de campagne (jamais l’état de connexion)\u202f; le titre de la page, le référent que signale votre navigateur (vide quand vous venez d’une autre page d’Elume), votre langue et la taille de votre écran, et un score de robot calculé dans la page\u202f; comme pour toute requête, votre adresse IP et votre user agent\u202f; jamais la demande que vous collez, vos adresses ni le rapport. Requêtes\u00a0: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (consulté d’abord par Elume, pour vérifier que seules les pages vues sont activées), `POST /api/track`\u202f\u202f; le script conserve un identifiant de visiteur aléatoire dans ce navigateur (localStorage `rybbit-visitor-id`), qui n’est pas envoyé avec les pages vues',
		when: 'à chaque chargement de page sur elume.dev, avant que quoi que ce soit ne soit collé\u202f; jamais dans `/embed` ni sur un autre déploiement, ni quand votre navigateur envoie Global Privacy Control ou Do Not Track, ni après que vous avez désactivé les statistiques'
	},
	'client-sign-in-rpc': {
		host: '(le nœud d’Elume sur le réseau où sub3 facture, s’il en a un\u202f; sinon le RPC que sub3 indique pour ce réseau\u00a0: sur le bac à sable, `rpc.testnet.arc.io`)',
		use: 'vérifier la signature avec laquelle une appli se connecte, sur le réseau où sub3 facture (ERC-1271, ou ERC-6492 pour un compte pas encore déployé)',
		sends:
			'un seul `eth_call` qui ne déploie rien\u00a0: l’adresse qui signe, le hachage du message de connexion, la signature et le code du validateur d’ERC-6492\u202f; jamais la requête que vous inspectez',
		when: 'seulement quand une appli se connecte pour obtenir un identifiant client (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;

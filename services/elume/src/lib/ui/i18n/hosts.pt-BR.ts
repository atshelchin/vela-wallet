/**
 * A lista de hosts (#lib/hosts.ts) em português do Brasil: entrada por entrada, pelo `id`; muda só
 * a língua, nunca os fatos. O que é enviado, para quem e quando é o mesmo do inglês, que continua
 * sendo a única fonte (o `/api/v1/config` segue servindo o inglês). Uma entrada a mais ou a menos
 * falha na checagem de tipos. Nomes de host, caminhos e nomes de método ficam entre crases (a
 * página os mostra como código); `host` só aparece quando o host em inglês traz um texto explicativo.
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** O `CHAIN_READS` do inglês: o mesmo conteúdo, a mesma frase. */
const CHAIN_READS =
	'leituras JSON-RPC: código, slots de armazenamento, saldos e nonces dos endereços envolvidos, chamadas de leitura (`eth_call`) a eles e cabeçalhos de bloco; e, para uma transação informada pelo hash ou por um link (ou para o estado logo antes de uma transação), o hash dessa transação, para ler a transação, o recibo e o bloco dela';

/** O `BLOCK_TRACE` do inglês: pedido só a RPCs públicos, porque o relay do Elume não fornece traces. */
const BLOCK_TRACE =
	'para o estado logo antes de uma transação (uma transação informada pelo hash, ou “estado em” com o hash de uma transação), o trace do bloco: `debug_traceBlockByHash` com o hash do bloco';

const NOTHING_ABOUT_YOU = 'nada sobre você nem sobre a solicitação';
const ONCE_A_DAY = 'no máximo uma vez por dia, quando a lista guardada tem mais de um dia';
const AFTER_INSPECT = 'só pelo navegador, depois que você clica em Analisar';
const FIVE_INSTANCES = '(Blockscout) as cinco instâncias acima';

export const hostsPtBr = {
	'site-rpc-relay': {
		host: '(este site) `/api/rpc`',
		use: 'o relay de RPC do Elume, para ler a blockchain e obter a lista de acesso da simulação',
		sends: `${CHAIN_READS}; para a simulação, a transação inteira (remetente, destinatário, valor, dados da chamada) numa chamada \`eth_createAccessList\`; para um hash de transação informado sem a rede, esse hash em cada rede que o relay atende (\`eth_getTransactionByHash\`), para encontrá-la`,
		when: 'em toda análise numa rede atendida, a não ser que o seu próprio RPC responda'
	},
	'alchemy-relay-node': {
		use: 'o nó por trás do relay de RPC do Elume (o relay só repassa chamadas de leitura)',
		sends: `o que o relay recebeu: ${CHAIN_READS}, e a transação inteira no \`eth_createAccessList\`; nunca um pedido de trace`,
		when: 'sempre que o relay de RPC do Elume, ou uma análise feita no servidor, lê a blockchain'
	},
	'own-rpc': {
		host: '(o seu RPC, se você informar um)',
		use: 'leituras da blockchain e a lista de acesso, consultado primeiro',
		sends: `${CHAIN_READS}; a transação inteira no \`eth_createAccessList\`; ${BLOCK_TRACE}`,
		when: 'quando você configura um RPC'
	},
	'ethereum-data-chain': {
		use: 'dados da rede: as listas de RPCs públicos da rede, e o nome e a moeda nativa dela (nome, símbolo, casas decimais); nunca descritores ERC-7730',
		sends: `o ID da rede, na URL (\`${R.chain}\`)`,
		when: 'quando o mecanismo precisa de um RPC público (relay do Elume indisponível, ou outra rede) e para dar nome à rede e à moeda dela'
	},
	'ethereum-data-logos': {
		use: `logos de redes e de tokens (\`${R.logos}\`)`,
		sends: `o ID da rede e, para o logo de um token, o endereço do token, na URL; ${AFTER_INSPECT}`,
		when: 'quando aparece um relatório que menciona a rede ou o token'
	},
	'ethereum-data-tokens': {
		use: `dados de tokens: nome, símbolo e casas decimais de um token (\`${R.token}\`)`,
		sends: `o ID da rede e o endereço do token, na URL; ${AFTER_INSPECT}`,
		when: 'quando um relatório menciona um token'
	},
	'ethereum-data-chain-index': {
		use: `a lista de todas as redes que o diretório registra (ID da rede, nome, nome curto, símbolo da moeda), para encontrar uma rede pelo nome no seletor de redes (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: o arquivo da lista inteiro, que o seu navegador guarda por um dia (pelo cabeçalho de cache do próprio serviço); o que você digita no seletor é buscado na página e nunca é enviado`,
		when: 'na primeira vez, em cada página, que você clica num campo de “Outra” no seletor de redes; enquanto a cópia do navegador tiver menos de um dia, a resposta vem dessa cópia'
	},
	'chain-data-public-rpcs': {
		host: '(RPCs públicos dos dados da rede)',
		use: 'leituras da blockchain, como alternativa',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, pedido só a RPCs públicos, já que o relay do Elume não fornece traces; nunca a transação inteira (nenhuma lista de acesso é pedida a um RPC público)`,
		when: 'só quando nem o seu RPC nem o relay do Elume respondem, e para o trace de um bloco; o relatório diz qual RPC respondeu'
	},
	'publicnode-fallback': {
		use: 'os RPCs públicos embutidos no mecanismo (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), como última alternativa',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (a maioria recusa); nunca a transação inteira`,
		when: 'só quando nenhum RPC público dos dados da rede responde'
	},
	'sourcify-sources': {
		use: 'código-fonte verificado de contratos, ABI e resolução de proxies (o servidor da Sourcify)',
		sends:
			'o ID da rede e o endereço de cada contrato (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'para cada contrato envolvido na solicitação'
	},
	'blockscout-address': {
		use: 'um perfil de endereço para cada endereço citado no resumo do relatório (quem é, se tem código), destinatários incluídos, na instância daquela rede',
		sends: 'cada um desses endereços (`GET /api/v2/addresses/<address>`)',
		when: 'em toda análise no Ethereum, OP Mainnet, Base, Arbitrum One ou Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, além de \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'o restante do perfil de um endereço: a primeira página de transações (das mais antigas para as mais recentes: a primeira transação e uma contagem), os tokens ERC-20 que ele tem (para um endereço citado na solicitação), e o endereço e as transações de quem implantou o contrato',
		sends:
			'cada endereço com perfil (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'em toda análise, para no máximo quatro endereços citados no resumo do relatório e para quem implantou o contrato chamado, numa rede com uma instância que o Elume conhece'
	},
	'sourcify-deployment': {
		use: 'o registro de implantação de um contrato (transação de criação, bloco, implantador), para o perfil dele',
		sends:
			'o ID da rede e o endereço do contrato (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'para cada endereço com perfil que tem código'
	},
	'goplus-address-security': {
		use: 'a API de segurança de endereços da GoPlus, um serviço de código fechado que responde sem chave de API; a resposta aparece como declaração da GoPlus (ligada por padrão; dá para desligar nas configurações de listas)',
		sends:
			'cada endereço com perfil, com o ID da rede (`GET /api/v1/address_security/<address>?chain_id=<id>`): os endereços citados no resumo do relatório e a zona de uma ordem restrita do Seaport, no máximo quatro por análise; nunca a conta do próprio signatário, nem quem implantou um contrato',
		when: 'em toda análise que indica uma rede, enquanto a opção estiver ligada'
	},
	'uniswap-token-list': {
		use: 'a lista de tokens Uniswap Labs Default (formato Uniswap Token Lists) e qualquer lista de tokens que você adicionar, no host de cada uma',
		sends: `${NOTHING_ABOUT_YOU}: o arquivo da lista inteiro (\`GET /\`), guardado em cache por um dia`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'listas de endereços: as listas de implantações do Safe e da Uniswap (listas de endereços conhecidos), os arquivos de sanções da OFAC mantidos por 0xB10C e o arquivo de endereços da ScamSniffer (listas de bloqueio)',
		sends: `${NOTHING_ABOUT_YOU}: os arquivos das listas inteiros (\`safe-global/safe-deployments\`, \`deployments/json/<chain>.json\` de \`Uniswap/contracts\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), guardados em cache por um dia; o ID da rede no nome do arquivo da Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'código-fonte verificado de contratos, quando a Sourcify não tem',
		sends: 'o endereço do contrato (`GET /api/v2/smart-contracts/<address>`)',
		when: 'para um contrato que a Sourcify não tem, nessas redes'
	},
	'sourcify-4byte': {
		use: 'nomes de assinaturas de função para seletores que nenhuma ABI verificada explica (banco de dados 4byte)',
		sends: 'só o seletor de 4 bytes (`GET …/lookup?function=<selector>`)',
		when: 'quando o seletor de uma chamada não está numa ABI verificada'
	},
	'github-erc7730-registry': {
		use: 'descritores de assinatura clara ERC-7730 (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'os dois arquivos de índice do registro e, depois, os arquivos de descritor que o índice indica para o contrato ou o domínio EIP-712 da solicitação (os nomes dos arquivos revelam de qual protocolo se trata)',
		when: 'em toda análise de uma chamada a contrato ou de uma mensagem EIP-712'
	},
	'cow-app-data': {
		use: 'o documento de app data de uma ordem da CoW',
		sends: 'só o hash appData da ordem (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'para ordens da CoW cujo app data você não forneceu'
	},
	'solc-binaries': {
		use: 'o compilador solc, para recompilar no seu navegador o código-fonte verificado de um contrato',
		sends: 'a versão do compilador (`GET list.json` e depois essa versão); nunca o código-fonte',
		when: 'quando o código-fonte é compilado no navegador (nunca no servidor)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'para a explicação: os arquivos completos do código-fonte do contrato chamado, do mesmo serviço de onde o relatório tirou o código-fonte, para ler o que a função chamada faz (uma leitura conferida é guardada, uma por versão da função)',
		sends:
			'o ID da rede e o endereço do contrato chamado (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`, ou `/api/v2/smart-contracts/<address>`); a partir do servidor do Elume, nunca a solicitação',
		when: 'só quando você pede uma explicação, na primeira vez que uma versão da função é lida'
	},
	'openrouter-explain': {
		use: 'a explicação da IA (um modelo que escreve e um modelo que confere)',
		sends:
			'os itens de evidência do relatório (os fatos e as constatações dele em texto, com os endereços e os valores que citam) e o idioma',
		when: 'só quando você pede uma explicação'
	},
	'sub3-account': {
		use: 'login, plano e pagamentos',
		sends:
			'o endereço da sua carteira, a mensagem de login assinada e consultas ao seu acesso e às suas compras; nunca a solicitação que você analisa',
		when: 'só para a conta, a explicação e a API paga'
	},
	'analytics-page-views': {
		use: 'estatísticas de visualização de páginas do elume.dev (Rybbit, operado pelo dono do Elume): o script de rastreamento, as configurações dele e uma visualização de página para cada página que você abre',
		sends:
			'o endereço da página sem a parte depois de `#` (portanto nunca a solicitação de um link de relatório), só com os parâmetros de consulta do próprio Elume, como `?lang=`, e marcações de campanha (nunca o estado do login); o título da página, o referenciador que o seu navegador informa (vazio quando você vem de outra página do Elume), o seu idioma e o tamanho da tela, e uma pontuação de robô calculada na página; como em qualquer requisição, o seu endereço IP e o user agent; nunca a solicitação que você cola, os seus endereços nem o relatório. Requisições: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (consultado antes pelo Elume, para conferir que só as visualizações de página estão ligadas), `POST /api/track`; o script guarda um ID aleatório de visitante neste navegador (localStorage `rybbit-visitor-id`), que não é enviado com as visualizações de página',
		when: 'em todo carregamento de página no elume.dev, antes de qualquer coisa ser colada; nunca no `/embed` nem em outra implantação, e não quando o seu navegador envia Global Privacy Control ou Do Not Track, nem depois que você desativa as estatísticas'
	},
	'client-sign-in-rpc': {
		host: '(o nó próprio do Elume na rede em que o sub3 cobra, se houver; senão, o RPC que o sub3 indica para ela: no sandbox, `rpc.testnet.arc.io`)',
		use: 'verificar a assinatura com que um app entra, na rede em que o sub3 cobra (ERC-1271, ou ERC-6492 para uma conta ainda não implantada)',
		sends:
			'uma única `eth_call` que não implanta nada: o endereço que assina, o hash da mensagem de entrada, a assinatura e o código do validador do ERC-6492; nunca a solicitação que você inspeciona',
		when: 'só quando um app entra para obter uma credencial de cliente (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;

/**
 * 主机清单（#lib/hosts.ts）的中文：按 `id` 一一对应，只改语言，不改事实。
 * 发送什么、发给谁、什么时候，都与英文原文逐句一致；英文仍是唯一来源，
 * `/api/v1/config` 照旧按英文提供。少一条、多一条都过不了类型检查。
 *
 * 写法：主机名、路径、方法名放在反引号里（页面按代码显示）。`host` 只在英文
 * 主机一栏带有说明文字时才给出。
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** 与英文的 `CHAIN_READS` 对应：重复出现的几行用同一句话。 */
const CHAIN_READS =
	'JSON-RPC 读取：涉及的地址的代码、存储槽、余额和 nonce（序号），对这些地址的只读调用（`eth_call`），以及区块头；对按哈希或链接输入的交易（或选择某笔交易之前的状态），还有那笔交易的哈希，用来读取交易、它的回执和它所在的区块';

/** 与英文的 `BLOCK_TRACE` 对应：只问公共节点，从不问 Elume 的中转（它不提供追踪）。 */
const BLOCK_TRACE =
	'为了得到某笔交易之前的状态（按哈希输入的交易，或“状态位置”填的是交易哈希），还有该区块的追踪：带区块哈希的 `debug_traceBlockByHash`';

const NOTHING_ABOUT_YOU = '没有任何关于你或这个请求的内容';
const ONCE_A_DAY = '最多一天一次，在列表存了超过一天时';
const AFTER_INSPECT = '只由浏览器发出，在按下“检查”之后';
const FIVE_INSTANCES = '（Blockscout）上面那五个实例';

export const hostsZh = {
	'site-rpc-relay': {
		host: '（本站）`/api/rpc`',
		use: 'Elume 的 RPC 中转：读取链上状态，以及为模拟取得访问列表',
		sends: `${CHAIN_READS}；为了模拟，还有整笔交易（发送方、接收方、金额、调用数据），放在一次 \`eth_createAccessList\` 调用里；输入的交易哈希没有写网络时，在中转服务的每个网络上查这个哈希（\`eth_getTransactionByHash\`），以找到它`,
		when: '在支持的链上的每次检查，除非你自己的 RPC 节点给出了回答'
	},
	'alchemy-relay-node': {
		use: 'Elume 的 RPC 中转背后的节点（中转只转发读取类调用）',
		sends: `中转收到的内容：${CHAIN_READS}；还有 \`eth_createAccessList\` 里的整笔交易；从不发送追踪请求`,
		when: '每当 Elume 的 RPC 中转或服务器上的检查读取链上状态时'
	},
	'own-rpc': {
		host: '（你的 RPC 节点，如果你设置了）',
		use: '读取链上状态和访问列表，最先询问它',
		sends: `${CHAIN_READS}；还有 \`eth_createAccessList\` 里的整笔交易；${BLOCK_TRACE}`,
		when: '你设置了 RPC 节点时'
	},
	'ethereum-data-chain': {
		use: '链的资料：这条链的公共 RPC 列表，以及它的名称和原生币（名称、符号、精度）；从不用于 ERC-7730 描述文件',
		sends: `网址里的链 ID（\`${R.chain}\`）`,
		when: '引擎需要公共 RPC 节点时（Elume 的中转不可用，或是别的链），以及显示链和原生币的名称时'
	},
	'ethereum-data-logos': {
		use: `网络和代币的图标（\`${R.logos}\`）`,
		sends: `网址里的链 ID，代币图标还带有代币的地址；${AFTER_INSPECT}`,
		when: '显示一份提到这条链或这个代币的报告时'
	},
	'ethereum-data-tokens': {
		use: `代币资料：代币的名称、符号和精度（\`${R.token}\`）`,
		sends: `网址里的链 ID 和代币的地址；${AFTER_INSPECT}`,
		when: '报告提到某个代币时'
	},
	'ethereum-data-chain-index': {
		use: `链目录列出的全部链（链 ID、名称、简称、原生币符号），用于在网络选择器里按名称查找网络（\`${R.index}\`）`,
		sends: `${NOTHING_ABOUT_YOU}：整个列表文件，由你的浏览器保存一天（按该服务自己的缓存标头）；你在选择器里输入的内容只在页面里搜索，从不发送出去`,
		when: '在一个页面上，网络选择器“其他”里的输入框第一次获得焦点时；浏览器的副本不满一天时，直接用这份副本回答'
	},
	'chain-data-public-rpcs': {
		host: '（链资料中的公共 RPC 节点）',
		use: '读取链上状态，作为后备',
		sends: `${CHAIN_READS}；${BLOCK_TRACE}，只问公共节点，因为 Elume 的中转不提供追踪；从不发送整笔交易（不向公共节点请求访问列表）`,
		when: '只在你的 RPC 节点和 Elume 的中转都没有回答时，以及请求区块追踪时；报告会写明是哪个节点回答的'
	},
	'publicnode-fallback': {
		use: '引擎内置的公共 RPC 节点（以太坊、OP、BNB Chain、Gnosis、Unichain、Polygon、Soneium、Tempo、Robinhood Chain、Mantle、Arc、Base、Arbitrum、Celo、Avalanche、Sepolia），作为最后的后备',
		sends: `${CHAIN_READS}；${BLOCK_TRACE}（大多会拒绝）；从不发送整笔交易`,
		when: '只在链资料中的公共 RPC 节点都没有回答时'
	},
	'sourcify-sources': {
		use: '已验证的合约源代码、ABI 和代理合约解析（Sourcify 的服务器）',
		sends: '链 ID 和每个合约地址（`GET /server/v2/contract/<chain>/<address>`）',
		when: '请求涉及的每个合约'
	},
	'blockscout-address': {
		use: '报告摘要提到的每个地址（收款方也包括在内）的地址档案（它是谁、有没有代码），向该链的实例查询',
		sends: '每个这样的地址（`GET /api/v2/addresses/<address>`）',
		when: '在 Ethereum、OP Mainnet、Base、Arbitrum One 或 Sepolia 上的每次检查'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}，以及 \`explorer.testnet.arc.io\`、\`api-explorer.linea.build\`、\`celo.blockscout.com\`、\`unichain.blockscout.com\`、\`soneium.blockscout.com\`、\`explorer.inkonchain.com\`、\`worldchain-mainnet.explorer.alchemy.com\``,
		use: '地址档案的其余部分：它的第一页交易（从最早的开始：第一笔交易和交易数量），它持有的 ERC-20 代币（对请求里提到的地址），以及部署者自己的地址和交易',
		sends:
			'每个要查档案的地址（`GET /api/v2/addresses/<address>`、`…/transactions?sort=block_number&order=asc`、`…/tokens?type=ERC-20`）',
		when: '每次检查，在有 Elume 已知实例的链上：报告摘要提到的最多四个地址，以及被调用合约的部署者'
	},
	'sourcify-deployment': {
		use: '合约的部署记录（创建交易、区块、部署者），用于它的档案',
		sends: '链 ID 和合约地址（`GET /server/v2/contract/<chain>/<address>?fields=deployment`）',
		when: '每个要查档案且有代码的地址'
	},
	'goplus-address-security': {
		use: 'GoPlus 的地址安全 API：一个闭源服务，无需密钥即可查询；它的回答作为 GoPlus 的说法展示（默认开启；在列表设置里可以关掉）',
		sends:
			'每个要查档案的地址，连同链 ID（`GET /api/v1/address_security/<address>?chain_id=<id>`）：报告摘要提到的地址，以及受限 Seaport 订单的 zone，每次检查最多四个；从不发送签名者自己的账户，也从不发送合约的部署者',
		when: '设置开着时，每次指明了链的检查'
	},
	'uniswap-token-list': {
		use: 'Uniswap Labs Default 代币列表（Uniswap Token Lists 格式），以及你添加的任何代币列表（从它自己的主机下载）',
		sends: `${NOTHING_ABOUT_YOU}：整份列表文件（\`GET /\`），缓存一天`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: '地址列表：Safe 和 Uniswap 的部署列表（白名单），0xB10C 的 OFAC 制裁文件和 ScamSniffer 的地址文件（黑名单）',
		sends: `${NOTHING_ABOUT_YOU}：整份列表文件（\`safe-global/safe-deployments\`、\`Uniswap/contracts\` 的 \`deployments/json/<chain>.json\`、\`0xB10C/ofac-sanctioned-digital-currency-addresses\`、\`scamsniffer/scam-database\`），缓存一天；Uniswap 的文件名里带链 ID`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: '已验证的合约源代码，在 Sourcify 没有时',
		sends: '合约地址（`GET /api/v2/smart-contracts/<address>`）',
		when: '在这些链上，Sourcify 没有的合约'
	},
	'sourcify-4byte': {
		use: '已验证的 ABI 解释不了的函数选择器：查它的函数签名名称（4byte 数据库）',
		sends: '只有 4 字节的函数选择器（`GET …/lookup?function=<selector>`）',
		when: '调用的函数选择器不在已验证的 ABI 里时'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730 明文签名描述文件（`ethereum/clear-signing-erc7730-registry`）',
		sends:
			'注册表的两个索引文件，然后是索引为这个请求的合约或 EIP-712 域列出的描述文件（文件名会透露是哪个协议）',
		when: '每次检查合约调用或 EIP-712 消息时'
	},
	'cow-app-data': {
		use: 'CoW 订单的 app data 文档',
		sends: '只有订单的 appData 哈希（`GET /<network>/api/v1/app_data/<hash>`）',
		when: '你没有提供 app data 的 CoW 订单'
	},
	'solc-binaries': {
		use: 'solc 编译器，用于在你的浏览器里重新编译合约已验证的源代码',
		sends: '编译器版本（`GET list.json`，然后是那个版本的编译器）；从不发送源代码',
		when: '在浏览器里编译源代码时（从不在服务器上）'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`，${FIVE_INSTANCES}`,
		use: '用于解释：被调用合约的全部源代码文件，取自报告获取源代码的那个服务，用来读懂被调用的函数做什么（核对通过的解读会保留，每个函数版本一份）',
		sends:
			'链 ID 和被调用合约的地址（`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`，或 `/api/v2/smart-contracts/<address>`）；由 Elume 的服务器发出，从不发送请求本身',
		when: '只在你要求解释时，且这个函数版本第一次被读取时'
	},
	'openrouter-explain': {
		use: 'AI 解释（一个写解释的模型和一个核对的模型）',
		sends: '报告的证据条目（以文字写出的事实和发现，连同其中提到的地址和数额），以及解释所用的语言',
		when: '只在你要求解释时'
	},
	'sub3-account': {
		use: '登录、套餐和付款',
		sends: '你的钱包地址、签好的登录消息，以及对你的权限和订单的查询；从不发送你检查的请求',
		when: '只用于账户、解释和付费 API'
	},
	'analytics-page-views': {
		use: 'elume.dev 的访问统计（Rybbit，由 Elume 的所有者运营）：统计脚本、它的设置，以及你打开的每个页面各一次浏览记录',
		sends:
			'页面地址，不含 `#` 之后的部分（所以从不包含报告链接里的请求），查询参数只有 Elume 自己的设置（如 `?lang=`）和推广标记，从不包含登录状态；页面标题、浏览器报告的来源页（从 Elume 的另一个页面过来时为空）、你的语言和屏幕尺寸，以及在页面里算出的机器人评分；和任何请求一样，还有你的 IP 地址和浏览器标识（user agent）。从不发送你粘贴的请求、你的地址或报告。请求：`GET /api/script.js`、`GET /api/site/tracking-config/<site>`（Elume 会先自己查一次，确认只开了浏览统计）、`POST /api/track`。脚本会在这个浏览器里保存一个随机访客 ID（localStorage 的 `rybbit-visitor-id`），浏览记录里不带它',
		when: '在 elume.dev 上每次打开页面时，在你粘贴任何东西之前；从不在 `/embed` 里或别的部署上；浏览器发出全局隐私控制（GPC）或“请勿追踪”（DNT）信号时，或者你选择退出之后，都不会发送'
	},
	'client-sign-in-rpc': {
		host: '（Elume 自己在 sub3 计费的网络上的节点，有的话；否则用 sub3 为该网络给出的 RPC：沙盒上是 `rpc.testnet.arc.io`）',
		use: '在 sub3 计费的网络上核对应用登录时的签名（ERC-1271；账户尚未部署时用 ERC-6492）',
		sends:
			'一次不部署任何东西的 `eth_call`：签名的地址、登录消息的哈希、签名本身，以及 ERC-6492 验证合约的代码；从不发送你检查的请求',
		when: '只在应用登录以取得客户端凭证时（`POST /api/v1/clients`）'
	}
} satisfies Record<HostId, HostWords>;

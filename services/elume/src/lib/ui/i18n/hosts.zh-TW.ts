/**
 * 主機清單（#lib/hosts.ts）的繁體中文（台灣）：依 `id` 一一對應，只換語言，不改事實。
 * 傳送什麼、傳給誰、什麼時候傳，都與英文一致；英文仍是唯一來源，`/api/v1/config` 照舊提供英文。
 * 少一筆、多一筆都無法通過型別檢查。主機名稱、路徑、方法名稱放在反引號裡（頁面以程式碼顯示）；
 * 英文主機欄附有說明文字時，才給出 `host`。
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** 對應英文的 `CHAIN_READS`：重複出現的內容用同一句話。 */
const CHAIN_READS =
	'JSON-RPC 讀取：相關地址的程式碼、儲存槽、餘額和 Nonce，對這些地址的唯讀呼叫（`eth_call`），以及區塊標頭；若交易是用雜湊或連結輸入的（或選擇了某筆交易之前的狀態），還有那筆交易的雜湊，用來讀取交易本身、它的交易收據和它所在的區塊';

/** 對應英文的 `BLOCK_TRACE`：只向公開 RPC 請求，Elume 的中繼服務不提供追蹤資料。 */
const BLOCK_TRACE =
	'為了取得某筆交易之前的狀態（用雜湊輸入的交易，或「指定的狀態時間點」填的是交易雜湊），還會請求那個區塊的追蹤資料：帶上區塊雜湊的 `debug_traceBlockByHash`';

const NOTHING_ABOUT_YOU = '不含任何關於你或這筆請求的內容';
const ONCE_A_DAY = '最多一天一次，在清單存放超過一天時';
const AFTER_INSPECT = '只由瀏覽器傳送，而且在你按下「檢查」之後';
const FIVE_INSTANCES = '（Blockscout）上面那五個執行個體';

export const hostsZhTw = {
	'site-rpc-relay': {
		host: '（本站）`/api/rpc`',
		use: 'Elume 的 RPC 中繼服務：讀取鏈上狀態，以及為模擬取得存取清單',
		sends: `${CHAIN_READS}；模擬時，還有整筆交易（發送方、接收方、金額、呼叫資料），放在一次 \`eth_createAccessList\` 呼叫裡；若輸入的交易雜湊沒有指定網路，會在中繼服務支援的每個網路上查詢這個雜湊（\`eth_getTransactionByHash\`），以找出它`,
		when: '在支援的鏈上每次檢查時，除非你自己的 RPC 已經回應'
	},
	'alchemy-relay-node': {
		use: 'Elume 的 RPC 中繼服務背後的節點（中繼服務只轉送讀取類的呼叫）',
		sends: `中繼服務收到的內容：${CHAIN_READS}，以及 \`eth_createAccessList\` 裡的整筆交易；從不傳送追蹤資料的請求`,
		when: '每當 Elume 的 RPC 中繼服務，或伺服器上的檢查，需要讀取鏈上狀態時'
	},
	'own-rpc': {
		host: '（你的 RPC，如果你有設定）',
		use: '讀取鏈上狀態和存取清單，最先詢問它',
		sends: `${CHAIN_READS}；\`eth_createAccessList\` 裡的整筆交易；${BLOCK_TRACE}`,
		when: '你設定了 RPC 時'
	},
	'ethereum-data-chain': {
		use: '鏈的資料：這條鏈的公開 RPC 清單，以及它的名稱和原生代幣（名稱、符號、小數位數）；從不用來取得 ERC-7730 描述檔',
		sends: `網址中的鏈 ID（\`${R.chain}\`）`,
		when: '引擎需要公開 RPC 時（Elume 的中繼服務無法使用，或是其他鏈），以及顯示鏈和原生代幣的名稱時'
	},
	'ethereum-data-logos': {
		use: `網路和代幣的圖示（\`${R.logos}\`）`,
		sends: `網址中的鏈 ID，代幣圖示另外帶有代幣的地址；${AFTER_INSPECT}`,
		when: '顯示提到這條鏈或這個代幣的報告時'
	},
	'ethereum-data-tokens': {
		use: `代幣資料：代幣的名稱、符號和小數位數（\`${R.token}\`）`,
		sends: `網址中的鏈 ID 和代幣的地址；${AFTER_INSPECT}`,
		when: '報告提到某個代幣時'
	},
	'ethereum-data-chain-index': {
		use: `鏈目錄列出的所有鏈（鏈 ID、名稱、簡稱、原生代幣符號），用來在網路選擇器中依名稱搜尋網路（\`${R.index}\`）`,
		sends: `${NOTHING_ABOUT_YOU}：整個清單檔案，由你的瀏覽器保留一天（依那項服務自己的快取標頭）；你在選擇器中輸入的內容只在頁面裡搜尋，從不傳送出去`,
		when: '在某個頁面上，網路選擇器「其他」裡的欄位第一次取得焦點時；瀏覽器保留的副本未滿一天時，直接用這份副本'
	},
	'chain-data-public-rpcs': {
		host: '（鏈資料中的公開 RPC）',
		use: '讀取鏈上狀態，作為備援',
		sends: `${CHAIN_READS}；${BLOCK_TRACE}，因為 Elume 的中繼服務不提供追蹤資料，這只向公開 RPC 請求；從不傳送整筆交易（不向公開 RPC 請求存取清單）`,
		when: '只在你的 RPC 和 Elume 的中繼服務都沒有回應時，以及需要區塊追蹤資料時；報告會註明是哪個 RPC 回應的'
	},
	'publicnode-fallback': {
		use: '引擎內建的公開 RPC（Ethereum、OP、BNB Chain、Gnosis、Unichain、Polygon、Soneium、Tempo、Robinhood Chain、Mantle、Arc、Base、Arbitrum、Celo、Avalanche、Sepolia），作為最後的備援',
		sends: `${CHAIN_READS}；${BLOCK_TRACE}（大多會拒絕）；從不傳送整筆交易`,
		when: '只在鏈資料中的公開 RPC 都沒有回應時'
	},
	'sourcify-sources': {
		use: '已驗證的合約原始碼、ABI 和代理合約解析（Sourcify 的伺服器）',
		sends: '鏈 ID 和每個合約地址（`GET /server/v2/contract/<chain>/<address>`）',
		when: '請求涉及的每個合約'
	},
	'blockscout-address': {
		use: '報告摘要提到的每個地址（包括接收方）的地址概況（它是誰、有沒有程式碼），向那條鏈的執行個體查詢',
		sends: '每個這樣的地址（`GET /api/v2/addresses/<address>`）',
		when: '在 Ethereum、OP Mainnet、Base、Arbitrum One 或 Sepolia 上每次檢查時'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}，以及 \`explorer.testnet.arc.io\`、\`api-explorer.linea.build\`、\`celo.blockscout.com\`、\`unichain.blockscout.com\`、\`soneium.blockscout.com\`、\`explorer.inkonchain.com\`、\`worldchain-mainnet.explorer.alchemy.com\``,
		use: '地址概況的其餘部分：它的第一頁交易（從最早的開始，取得第一筆交易和交易數量）、它持有的 ERC-20 代幣（請求提到的地址才查），以及部署者本身的地址和交易',
		sends:
			'每個要查詢概況的地址（`GET /api/v2/addresses/<address>`、`…/transactions?sort=block_number&order=asc`、`…/tokens?type=ERC-20`）',
		when: '每次檢查時，在 Elume 知道有執行個體的鏈上：報告摘要提到的最多四個地址，以及被呼叫合約的部署者'
	},
	'sourcify-deployment': {
		use: '合約的部署紀錄（建立交易、區塊、部署者），用於它的概況',
		sends: '鏈 ID 和合約地址（`GET /server/v2/contract/<chain>/<address>?fields=deployment`）',
		when: '每個要查詢概況、而且有程式碼的地址'
	},
	'goplus-address-security': {
		use: 'GoPlus 的地址安全 API：一項不公開原始碼、不需金鑰即可查詢的服務；它的回應會標示為 GoPlus 的說法（預設開啟，可在清單設定中關閉）',
		sends:
			'每個要查詢概況的地址，連同鏈 ID（`GET /api/v1/address_security/<address>?chain_id=<id>`）：報告摘要提到的地址，以及受限 Seaport 訂單的 zone，每次檢查最多四個；從不傳送簽署者自己的帳戶，也從不傳送合約的部署者',
		when: '設定開啟時，每次指定了鏈的檢查'
	},
	'uniswap-token-list': {
		use: 'Uniswap Labs Default 代幣清單（Uniswap Token Lists 格式），以及你加入的任何代幣清單（從它自己的主機下載）',
		sends: `${NOTHING_ABOUT_YOU}：整份清單檔案（\`GET /\`），快取一天`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: '地址清單：Safe 和 Uniswap 的部署清單（允許清單），0xB10C 的 OFAC 制裁名單檔案，以及 ScamSniffer 的地址檔案（封鎖清單）',
		sends: `${NOTHING_ABOUT_YOU}：整份清單檔案（\`safe-global/safe-deployments\`、\`Uniswap/contracts\` 的 \`deployments/json/<chain>.json\`、\`0xB10C/ofac-sanctioned-digital-currency-addresses\`、\`scamsniffer/scam-database\`），快取一天；Uniswap 的檔名裡帶有鏈 ID`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: '已驗證的合約原始碼，在 Sourcify 沒有時',
		sends: '合約地址（`GET /api/v2/smart-contracts/<address>`）',
		when: '在這幾條鏈上，Sourcify 沒有的合約'
	},
	'sourcify-4byte': {
		use: '沒有已驗證 ABI 可以解讀的函式選擇器：查詢它的函式簽名名稱（4byte 資料庫）',
		sends: '只有 4 位元組的函式選擇器（`GET …/lookup?function=<selector>`）',
		when: '呼叫的函式選擇器不在已驗證的 ABI 中時'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730 Clear Signing 描述檔（`ethereum/clear-signing-erc7730-registry`）',
		sends:
			'註冊表的兩個索引檔案，接著是索引為這筆請求的合約或 EIP-712 簽名域列出的描述檔（檔名會透露是哪個協定）',
		when: '每次檢查合約呼叫或 EIP-712 訊息時'
	},
	'cow-app-data': {
		use: 'CoW 訂單的 app data 文件',
		sends: '只有訂單的 appData 雜湊（`GET /<network>/api/v1/app_data/<hash>`）',
		when: '你沒有提供 app data 的 CoW 訂單'
	},
	'solc-binaries': {
		use: 'solc 編譯器，用來在你的瀏覽器中重新編譯合約已驗證的原始碼',
		sends: '編譯器版本（`GET list.json`，接著是那個版本的編譯器）；從不傳送原始碼',
		when: '在瀏覽器中編譯原始碼時（從不在伺服器上編譯）'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`，${FIVE_INSTANCES}`,
		use: '用於 AI 說明：被呼叫合約的完整原始碼檔案，取自報告取得原始碼的那項服務，用來讀懂被呼叫的函式會做什麼（查核通過的解讀會保留下來，每個函式版本一份）',
		sends:
			'鏈 ID 和被呼叫合約的地址（`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`，或 `/api/v2/smart-contracts/<address>`）；由 Elume 的伺服器傳送，從不包含請求本身',
		when: '只在你要求 AI 說明，而且這個函式版本第一次被讀取時'
	},
	'openrouter-explain': {
		use: 'AI 說明（一個撰寫說明的模型，和一個查核的模型）',
		sends: '報告的證據項目（以文字寫成的事實和發現，連同其中提到的地址和金額），以及說明使用的語言',
		when: '只在你要求 AI 說明時'
	},
	'sub3-account': {
		use: '登入、訂閱方案和付款',
		sends: '你的錢包地址、簽好的登入訊息，以及查詢你的使用權限和訂單；從不傳送你檢查的請求',
		when: '只用於帳號、AI 說明和付費 API'
	},
	'analytics-page-views': {
		use: 'elume.dev 的網頁瀏覽統計（Rybbit，由 Elume 的擁有者營運）：統計指令碼、它的設定，以及你開啟的每個頁面各一筆瀏覽紀錄',
		sends:
			'頁面網址，不含 `#` 之後的部分（所以從不包含報告連結裡的請求），查詢參數只保留 Elume 自己的參數（例如 `?lang=`）和活動標記，從不包含登入狀態；頁面標題、瀏覽器回報的來源頁面（從 Elume 的其他頁面過來時為空白）、你的語言和螢幕尺寸，以及在頁面中算出的機器人分數；和任何請求一樣，還有你的 IP 地址和瀏覽器識別字串（user agent）。從不傳送你貼上的請求、你的地址或報告。請求：`GET /api/script.js`、`GET /api/site/tracking-config/<site>`（Elume 會先自行查詢，確認只開啟了瀏覽統計）、`POST /api/track`。指令碼會在這個瀏覽器中儲存一個隨機訪客 ID（localStorage 的 `rybbit-visitor-id`），瀏覽紀錄不會帶上它',
		when: '在 elume.dev 上每次載入頁面時，在你貼上任何東西之前；從不在 `/embed` 裡或其他部署上傳送；瀏覽器送出「全球隱私控制」（GPC）或「不要追蹤」（DNT）訊號時，或在你選擇退出之後，都不會傳送'
	},
	'client-sign-in-rpc': {
		host: '（Elume 自己在 sub3 計費的網路上的節點，有的話；否則用 sub3 為該網路提供的 RPC：沙盒上是 `rpc.testnet.arc.io`）',
		use: '在 sub3 計費的網路上核對應用程式登入時的簽章（ERC-1271；帳戶尚未部署時用 ERC-6492）',
		sends:
			'一次不部署任何東西的 `eth_call`：簽章的地址、登入訊息的雜湊、簽章本身，以及 ERC-6492 驗證合約的程式碼；從不傳送你檢查的請求',
		when: '只在應用程式登入以取得用戶端憑證時（`POST /api/v1/clients`）'
	}
} satisfies Record<HostId, HostWords>;

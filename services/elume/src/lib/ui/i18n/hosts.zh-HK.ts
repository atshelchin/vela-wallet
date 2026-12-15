/**
 * 主機清單（#lib/hosts.ts）的繁體中文（香港）：按 `id` 逐一對應，只改語言，不改事實。
 * 發送什麼、發給誰、何時發送，都與英文逐句一致；英文仍是唯一來源，`/api/v1/config` 照舊以英文提供。
 * 主機名稱、路徑和方法名稱放在反引號內（頁面按程式碼顯示）；英文「never」一律寫作「從不」。
 * `host` 只在英文主機一欄帶有說明文字時才提供。
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** 對應英文的 `CHAIN_READS`：重複出現的部分用同一句。 */
const CHAIN_READS =
	'JSON-RPC 讀取：所涉地址的程式碼、儲存槽、餘額和 Nonce，對這些地址的唯讀調用（`eth_call`），以及區塊頭；如交易是按哈希或連結輸入（或選了某筆交易之前的狀態），還有該交易的哈希，用來讀取交易本身、交易收據和所在區塊';

/** 對應英文的 `BLOCK_TRACE`：只向公共 RPC 查詢，Elume 的中繼不提供追蹤數據。 */
const BLOCK_TRACE =
	'如需某筆交易之前的狀態（按哈希輸入的交易，或「狀態時間點」填的是交易哈希），還有該區塊的追蹤數據：以區塊哈希調用 `debug_traceBlockByHash`';

const NOTHING_ABOUT_YOU = '不包含任何有關你或這項請求的內容';
const ONCE_A_DAY = '最多每日一次：已儲存的列表超過一天時才重新下載';
const ONCE_A_DAY_LISTS = '最多每日一次：已儲存的名單超過一天時才重新下載';
const AFTER_INSPECT = '在你按「檢查」之後，只由瀏覽器發出';
const FIVE_INSTANCES = '（Blockscout）上述五個實例';

export const hostsZhHk = {
	'site-rpc-relay': {
		host: '（本網站）`/api/rpc`',
		use: 'Elume 的 RPC 中繼，用於讀取鏈上數據，以及取得模擬所需的存取列表',
		sends: `${CHAIN_READS}；模擬時，還有整筆交易（發送方、接收方、金額、調用數據），放在一次 \`eth_createAccessList\` 調用中；如輸入的交易哈希沒有註明網絡，便在中繼支援的每個網絡上查詢這個哈希（\`eth_getTransactionByHash\`），以找出該交易`,
		when: '在支援的鏈上每次檢查都會用到，除非你自己的 RPC 已經回應'
	},
	'alchemy-relay-node': {
		use: 'Elume 的 RPC 中繼背後的節點（中繼只轉發讀取類調用）',
		sends: `中繼收到的內容，即 ${CHAIN_READS}；以及 \`eth_createAccessList\` 中的整筆交易；從不包括追蹤數據`,
		when: '每當 Elume 的 RPC 中繼或伺服器上的檢查讀取鏈上數據時'
	},
	'own-rpc': {
		host: '（你的 RPC，如有提供）',
		use: '讀取鏈上數據和存取列表；Elume 會最先查詢這個 RPC',
		sends: `${CHAIN_READS}；\`eth_createAccessList\` 中的整筆交易；${BLOCK_TRACE}`,
		when: '你設定了 RPC 時'
	},
	'ethereum-data-chain': {
		use: '鏈數據：該鏈的公共 RPC 列表，以及該鏈的名稱和原生代幣（名稱、符號、小數位數）；從不用於 ERC-7730 描述檔案',
		sends: `網址中的鏈 ID（\`${R.chain}\`）`,
		when: '引擎需要公共 RPC 時（Elume 的中繼無法使用，或屬其他鏈），以及顯示鏈和原生代幣的名稱時'
	},
	'ethereum-data-logos': {
		use: `網絡和代幣的標誌（\`${R.logos}\`）`,
		sends: `網址中的鏈 ID，代幣標誌另加代幣地址；${AFTER_INSPECT}`,
		when: '顯示註明了該鏈或該代幣的報告時'
	},
	'ethereum-data-tokens': {
		use: `代幣數據：代幣的名稱、符號和小數位數（\`${R.token}\`）`,
		sends: `網址中的鏈 ID 和代幣地址；${AFTER_INSPECT}`,
		when: '報告提及某種代幣時'
	},
	'ethereum-data-chain-index': {
		use: `鏈目錄列出的所有鏈（鏈 ID、名稱、簡稱、原生代幣符號），用於在網絡選擇器中按名稱搜尋網絡（\`${R.index}\`）`,
		sends: `${NOTHING_ABOUT_YOU}：整個列表檔案，由你的瀏覽器保留一天（按該服務本身的快取標頭）；你在選擇器中輸入的內容只在頁面內搜尋，從不發送出去`,
		when: '首次在某個頁面上進入網絡選擇器「其他」的輸入欄時；如瀏覽器保存的副本未滿一天，會直接使用該副本'
	},
	'chain-data-public-rpcs': {
		host: '（鏈數據中的公共 RPC）',
		use: '讀取鏈上數據，作為後備',
		sends: `${CHAIN_READS}；${BLOCK_TRACE}，只向公共 RPC 查詢，因為 Elume 的中繼不提供追蹤數據；從不包括整筆交易（不會向公共 RPC 要求存取列表）`,
		when: '只在你的 RPC 和 Elume 的中繼都沒有回應時，以及需要區塊追蹤數據時；報告會註明由哪個 RPC 回應'
	},
	'publicnode-fallback': {
		use: '引擎內置的公共 RPC（以太坊、OP、BNB Chain、Gnosis、Unichain、Polygon、Soneium、Tempo、Robinhood Chain、Mantle、Arc、Base、Arbitrum、Celo、Avalanche、Sepolia），作為最後的後備',
		sends: `${CHAIN_READS}；${BLOCK_TRACE}（大部分會拒絕）；從不包括整筆交易`,
		when: '只在鏈數據中的公共 RPC 都沒有回應時'
	},
	'sourcify-sources': {
		use: '已驗證的合約源代碼、ABI 及代理合約解析（Sourcify 的伺服器）',
		sends: '鏈 ID 和每個合約地址（`GET /server/v2/contract/<chain>/<address>`）',
		when: '請求涉及的每個合約'
	},
	'blockscout-address': {
		use: '報告摘要提及的每個地址（包括接收方）的地址概況（地址屬於誰、有沒有程式碼），向該鏈的實例查詢',
		sends: '每個這類地址（`GET /api/v2/addresses/<address>`）',
		when: '在以太坊、OP Mainnet、Base、Arbitrum One 或 Sepolia 上的每次檢查'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}，以及 \`explorer.testnet.arc.io\`、\`api-explorer.linea.build\`、\`celo.blockscout.com\`、\`unichain.blockscout.com\`、\`soneium.blockscout.com\`、\`explorer.inkonchain.com\`、\`worldchain-mainnet.explorer.alchemy.com\``,
		use: '地址概況的其餘部分：該地址的第一頁交易（由最早的開始：第一筆交易及交易數目）、持有的 ERC-20 代幣（限於請求提及的地址），以及部署者本身的地址和交易',
		sends:
			'每個要查概況的地址（`GET /api/v2/addresses/<address>`、`…/transactions?sort=block_number&order=asc`、`…/tokens?type=ERC-20`）',
		when: '在 Elume 知道其實例的鏈上，每次檢查時：報告摘要提及的最多四個地址，以及被調用合約的部署者'
	},
	'sourcify-deployment': {
		use: '合約的部署紀錄（建立交易、區塊、部署者），用於其概況',
		sends: '鏈 ID 和合約地址（`GET /server/v2/contract/<chain>/<address>?fields=deployment`）',
		when: '每個要查概況、而且有程式碼的地址'
	},
	'goplus-address-security': {
		use: 'GoPlus 的地址安全 API：一個閉源服務，毋須 API 密鑰即可查詢；GoPlus 的回應以其聲明顯示（預設開啟；可在名單設定中關閉）',
		sends:
			'每個要查概況的地址，連同鏈 ID（`GET /api/v1/address_security/<address>?chain_id=<id>`）：報告摘要提及的地址，以及受限 Seaport 訂單的 zone，每次檢查最多四個；從不包括簽署人自己的帳戶，亦從不包括合約的部署者',
		when: '設定開啟時，每次註明了鏈的檢查'
	},
	'uniswap-token-list': {
		use: 'Uniswap Labs Default 代幣列表（Uniswap Token Lists 格式），以及你加入的任何代幣列表（各自從其主機下載）',
		sends: `${NOTHING_ABOUT_YOU}：整個列表檔案（\`GET /\`），快取一天`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: '地址名單：Safe 和 Uniswap 的部署名單（允許名單）、0xB10C 的 OFAC 制裁檔案和 ScamSniffer 的地址檔案（封鎖名單）',
		sends: `${NOTHING_ABOUT_YOU}：整個名單檔案（\`safe-global/safe-deployments\`、\`Uniswap/contracts\` 的 \`deployments/json/<chain>.json\`、\`0xB10C/ofac-sanctioned-digital-currency-addresses\`、\`scamsniffer/scam-database\`），快取一天；Uniswap 的檔案名稱中帶有鏈 ID`,
		when: ONCE_A_DAY_LISTS
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: '已驗證的合約源代碼，在 Sourcify 沒有時使用',
		sends: '合約地址（`GET /api/v2/smart-contracts/<address>`）',
		when: '在這些鏈上、Sourcify 沒有收錄的合約'
	},
	'sourcify-4byte': {
		use: '已驗證 ABI 未能解釋的函數選擇器：查詢其函數簽名名稱（4byte 數據庫）',
		sends: '只有 4 字節的函數選擇器（`GET …/lookup?function=<selector>`）',
		when: '調用的函數選擇器不在已驗證的 ABI 中時'
	},
	'github-erc7730-registry': {
		use: 'ERC-7730 明文簽署描述檔案（`ethereum/clear-signing-erc7730-registry`）',
		sends:
			'註冊表的兩個索引檔案，然後是索引為這項請求的合約或 EIP-712 簽名域所列的描述檔案（檔案名稱會透露是哪個協議）',
		when: '每次檢查合約調用或 EIP-712 訊息時'
	},
	'cow-app-data': {
		use: 'CoW 訂單的 app data 文件',
		sends: '只有訂單的 appData 哈希（`GET /<network>/api/v1/app_data/<hash>`）',
		when: '你沒有提供 app data 的 CoW 訂單'
	},
	'solc-binaries': {
		use: 'solc 編譯器，用於在你的瀏覽器內重新編譯合約的已驗證源代碼',
		sends: '編譯器版本（`GET list.json`，然後是該版本的編譯器）；從不包括源代碼',
		when: '在瀏覽器內編譯源代碼時（從不在伺服器上編譯）'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`、${FIVE_INSTANCES}`,
		use: '用於 AI 解說：被調用合約的全部源代碼檔案，取自提供報告所用源代碼的同一服務，用來了解被調用函數的作用（核對通過的解讀會保留，每個函數版本一份）',
		sends:
			'鏈 ID 和被調用合約的地址（`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`，或 `/api/v2/smart-contracts/<address>`）；由 Elume 的伺服器發出，從不包括請求本身',
		when: '只在你要求 AI 解說，而該函數版本是首次讀取時'
	},
	'openrouter-explain': {
		use: 'AI 解說（一個撰寫模型和一個核對模型）',
		sends: '報告的證據項目（以文字列出的事實和發現，連同其中提及的地址和數額），以及所用語言',
		when: '只在你要求 AI 解說時'
	},
	'sub3-account': {
		use: '登入、訂閱計劃和付款',
		sends: '你的錢包地址、已簽署的登入訊息，以及對你的使用權限和訂單的查詢；從不包括你檢查的請求',
		when: '只用於帳戶、AI 解說和付費 API'
	},
	'analytics-page-views': {
		use: 'elume.dev 的瀏覽統計（Rybbit，由 Elume 的擁有人營運）：統計程式碼及其設定，以及你開啟的每個頁面各一次瀏覽紀錄',
		sends:
			'頁面網址，不含 `#` 之後的部分（因此從不包括報告連結中的請求），查詢參數只有 Elume 自己的參數，例如 `?lang=` 和推廣標記（從不包括登入狀態）；頁面標題、瀏覽器報告的來源網頁（從 Elume 另一個頁面進入時為空）、你的語言和螢幕尺寸，以及在頁面內計算出的機械人評分；與任何請求一樣，還有你的 IP 地址和用戶代理（user agent）；從不包括你貼上的請求、你的地址或報告。請求：`GET /api/script.js`、`GET /api/site/tracking-config/<site>`（Elume 會先自行查詢，確認只開啟了瀏覽統計）、`POST /api/track`；程式碼會在這個瀏覽器中保存一個隨機訪客 ID（localStorage 的 `rybbit-visitor-id`），瀏覽紀錄不會附帶這個 ID',
		when: '在 elume.dev 上每次載入頁面時，在你貼上任何內容之前；從不在 `/embed` 中或其他部署上發送；如你的瀏覽器發出 Global Privacy Control（GPC）或 Do Not Track（DNT）信號，或你已選擇退出，亦不會發送'
	},
	'client-sign-in-rpc': {
		host: '（Elume 自己在 sub3 收費的網絡上的節點，有的話；否則用 sub3 為該網絡提供的 RPC：沙盒上是 `rpc.testnet.arc.io`）',
		use: '在 sub3 收費的網絡上核對應用程式登入時的簽署（ERC-1271；帳戶尚未部署時用 ERC-6492）',
		sends:
			'一次不部署任何東西的 `eth_call`：簽署的地址、登入訊息的哈希、簽署本身，以及 ERC-6492 驗證合約的程式碼；從不傳送你檢查的請求',
		when: '只在應用程式登入以取得用戶端憑證時（`POST /api/v1/clients`）'
	}
} satisfies Record<HostId, HostWords>;

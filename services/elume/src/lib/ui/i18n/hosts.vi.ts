/**
 * Danh sách máy chủ (#lib/hosts.ts) bằng tiếng Việt: mỗi mục theo `id`, một đối một; chỉ đổi ngôn
 * ngữ, không đổi dữ kiện. Gửi gì, gửi cho ai, khi nào: từng ý khớp với bản tiếng Anh; tiếng Anh vẫn
 * là nguồn duy nhất, và `/api/v1/config` vẫn trả về bản tiếng Anh. Thiếu hay thừa một mục đều không
 * qua được kiểm tra kiểu.
 *
 * Tên máy chủ, đường dẫn và tên phương thức nằm trong dấu backtick (trang hiển thị chúng như mã).
 * `host` chỉ có ở những mục mà cột máy chủ tiếng Anh có lời giải thích (ví dụ “(this site)”).
 */
import { ETHEREUM_DATA_REQUESTS as R, type HostId, type HostWords } from '#lib/hosts.ts';

/** Ứng với `CHAIN_READS` của bản tiếng Anh: những dòng lặp lại được nói giống hệt nhau. */
const CHAIN_READS =
	'các lệnh đọc JSON-RPC: mã, ô lưu trữ, số dư và nonce của các địa chỉ liên quan, các lệnh gọi chỉ đọc (`eth_call`) đến những địa chỉ đó, và tiêu đề khối; với giao dịch được nhập bằng mã băm hoặc liên kết (hoặc trạng thái ngay trước một giao dịch), thêm mã băm của giao dịch đó, để đọc chính giao dịch, biên nhận và khối chứa nó';

/** Ứng với `BLOCK_TRACE` của bản tiếng Anh: chỉ hỏi RPC công khai, không bao giờ hỏi relay của Elume (relay không cung cấp trace). */
const BLOCK_TRACE =
	'để có trạng thái ngay trước một giao dịch (giao dịch được nhập bằng mã băm, hoặc “trạng thái tại” là mã băm của một giao dịch): bản ghi thực thi (trace) của khối, tức `debug_traceBlockByHash` kèm mã băm của khối';

const NOTHING_ABOUT_YOU = 'không có gì về bạn hay về yêu cầu';
const ONCE_A_DAY = 'tối đa một lần mỗi ngày, khi danh sách đã lưu cũ hơn một ngày';
const AFTER_INSPECT = 'chỉ từ trình duyệt, và chỉ sau khi bạn bấm “Kiểm tra”';
const FIVE_INSTANCES = '(Blockscout) năm máy chủ nêu ở trên';

export const hostsVi = {
	'site-rpc-relay': {
		host: '(trang này) `/api/rpc`',
		use: 'relay RPC của Elume: đọc dữ liệu chuỗi và lấy danh sách truy cập (access list) cho mô phỏng',
		sends: `${CHAIN_READS}; để mô phỏng, toàn bộ giao dịch (người gửi, người nhận, số lượng, calldata) trong một lệnh gọi \`eth_createAccessList\`; với mã băm giao dịch được nhập mà không kèm mạng, mã băm đó trên từng mạng relay phục vụ (\`eth_getTransactionByHash\`), để tìm ra giao dịch`,
		when: 'mỗi lần kiểm tra trên một mạng được hỗ trợ, trừ khi RPC của chính bạn trả lời'
	},
	'alchemy-relay-node': {
		use: 'node đứng sau relay RPC của Elume (relay chỉ chuyển tiếp các lệnh gọi đọc)',
		sends: `những gì relay đã nhận: ${CHAIN_READS}, và toàn bộ giao dịch trong \`eth_createAccessList\`; không bao giờ có trace`,
		when: 'mỗi khi relay RPC của Elume hoặc một lần kiểm tra trên máy chủ đọc dữ liệu chuỗi'
	},
	'own-rpc': {
		host: '(RPC của bạn, nếu bạn nhập)',
		use: 'đọc dữ liệu chuỗi và lấy danh sách truy cập; được hỏi trước tiên',
		sends: `${CHAIN_READS}; toàn bộ giao dịch trong \`eth_createAccessList\`; ${BLOCK_TRACE}`,
		when: 'khi bạn đặt một RPC'
	},
	'ethereum-data-chain': {
		use: 'dữ liệu về mạng: danh sách RPC công khai của mạng, tên mạng và coin gốc (tên, ký hiệu, số chữ số thập phân); không bao giờ dùng cho tệp mô tả ERC-7730',
		sends: `chain ID trong URL (\`${R.chain}\`)`,
		when: 'khi lõi phân tích cần một RPC công khai (relay của Elume không dùng được, hoặc là mạng khác), và để hiển thị tên mạng cùng coin gốc của mạng'
	},
	'ethereum-data-logos': {
		use: `logo của mạng và của token (\`${R.logos}\`)`,
		sends: `chain ID, và với logo token thì thêm địa chỉ token, trong URL; ${AFTER_INSPECT}`,
		when: 'khi hiển thị một báo cáo có nêu tên mạng hoặc token'
	},
	'ethereum-data-tokens': {
		use: `dữ liệu token: tên, ký hiệu và số chữ số thập phân của token (\`${R.token}\`)`,
		sends: `chain ID và địa chỉ token, trong URL; ${AFTER_INSPECT}`,
		when: 'khi một báo cáo nêu tên một token'
	},
	'ethereum-data-chain-index': {
		use: `danh sách mọi mạng mà danh mục này liệt kê (chain ID, tên, tên viết tắt, ký hiệu coin), để tìm mạng theo tên trong phần chọn mạng (\`${R.index}\`)`,
		sends: `${NOTHING_ABOUT_YOU}: toàn bộ tệp danh sách, được trình duyệt giữ trong một ngày (theo header bộ nhớ đệm của chính dịch vụ); những gì bạn gõ vào phần chọn mạng được tìm ngay trong trang và không bao giờ được gửi đi`,
		when: 'lần đầu trên một trang, khi bạn chọn một ô trong mục “Khác” của phần chọn mạng; nếu bản sao trong trình duyệt chưa quá một ngày, trình duyệt trả lời từ bản sao đó'
	},
	'chain-data-public-rpcs': {
		host: '(các RPC công khai lấy từ dữ liệu mạng)',
		use: 'đọc dữ liệu chuỗi, làm phương án dự phòng',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE}, chỉ hỏi RPC công khai vì relay của Elume không cung cấp trace; không bao giờ có toàn bộ giao dịch (không hỏi danh sách truy cập từ RPC công khai)`,
		when: 'chỉ khi cả RPC của bạn lẫn relay của Elume đều không trả lời, và để lấy trace của khối; báo cáo ghi rõ RPC nào đã trả lời'
	},
	'publicnode-fallback': {
		use: 'các RPC công khai có sẵn trong lõi phân tích (Ethereum, OP, BNB Chain, Gnosis, Unichain, Polygon, Soneium, Tempo, Robinhood Chain, Mantle, Arc, Base, Arbitrum, Celo, Avalanche, Sepolia), là phương án dự phòng cuối cùng',
		sends: `${CHAIN_READS}; ${BLOCK_TRACE} (phần lớn từ chối); không bao giờ có toàn bộ giao dịch`,
		when: 'chỉ khi không RPC công khai nào lấy từ dữ liệu mạng trả lời'
	},
	'sourcify-sources': {
		use: 'mã nguồn hợp đồng đã xác minh, ABI và việc xác định proxy (máy chủ của Sourcify)',
		sends: 'chain ID và địa chỉ của từng hợp đồng (`GET /server/v2/contract/<chain>/<address>`)',
		when: 'với mỗi hợp đồng có liên quan đến yêu cầu'
	},
	'blockscout-address': {
		use: 'hồ sơ của mọi địa chỉ mà phần tóm tắt của báo cáo nêu tên, kể cả người nhận (đó là ai, có mã hay không), lấy từ máy chủ Blockscout của mạng đó',
		sends: 'từng địa chỉ như vậy (`GET /api/v2/addresses/<address>`)',
		when: 'mỗi lần kiểm tra trên Ethereum, OP Mainnet, Base, Arbitrum One hoặc Sepolia'
	},
	'blockscout-profile': {
		host: `${FIVE_INSTANCES}, cùng \`explorer.testnet.arc.io\`, \`api-explorer.linea.build\`, \`celo.blockscout.com\`, \`unichain.blockscout.com\`, \`soneium.blockscout.com\`, \`explorer.inkonchain.com\`, \`worldchain-mainnet.explorer.alchemy.com\``,
		use: 'phần còn lại của hồ sơ địa chỉ: trang giao dịch đầu tiên của địa chỉ (cũ nhất trước: giao dịch đầu tiên và tổng số), các token ERC-20 địa chỉ đang giữ (với địa chỉ mà yêu cầu nêu tên), cùng địa chỉ và các giao dịch của bên triển khai hợp đồng',
		sends:
			'từng địa chỉ Elume tra cứu hồ sơ (`GET /api/v2/addresses/<address>`, `…/transactions?sort=block_number&order=asc`, `…/tokens?type=ERC-20`)',
		when: 'mỗi lần kiểm tra, với tối đa bốn địa chỉ mà phần tóm tắt của báo cáo nêu tên và bên triển khai hợp đồng mà yêu cầu gọi tới, trên mạng có máy chủ Blockscout mà Elume biết'
	},
	'sourcify-deployment': {
		use: 'hồ sơ triển khai của một hợp đồng (giao dịch tạo hợp đồng, khối, bên triển khai) cho hồ sơ địa chỉ',
		sends:
			'chain ID và địa chỉ hợp đồng (`GET /server/v2/contract/<chain>/<address>?fields=deployment`)',
		when: 'với mỗi địa chỉ có mã mà Elume tra cứu hồ sơ'
	},
	'goplus-address-security': {
		use: 'API kiểm tra địa chỉ của GoPlus, một dịch vụ mã nguồn đóng, trả lời mà không cần khóa API; câu trả lời được hiển thị là tuyên bố của GoPlus (bật sẵn; có thể tắt trong phần cài đặt danh sách)',
		sends:
			'từng địa chỉ Elume tra cứu hồ sơ, kèm chain ID (`GET /api/v1/address_security/<address>?chain_id=<id>`): các địa chỉ mà phần tóm tắt của báo cáo nêu tên và địa chỉ zone của một lệnh Seaport loại hạn chế (restricted), tối đa bốn địa chỉ mỗi lần kiểm tra; không bao giờ có tài khoản của chính người ký, và không bao giờ có bên triển khai hợp đồng',
		when: 'mỗi lần kiểm tra có nêu mạng, khi cài đặt này đang bật'
	},
	'uniswap-token-list': {
		use: 'danh sách token Uniswap Labs Default (định dạng Uniswap Token Lists), và mọi danh sách token bạn thêm, lấy từ máy chủ riêng của danh sách đó',
		sends: `${NOTHING_ABOUT_YOU}: toàn bộ tệp danh sách (\`GET /\`), lưu đệm trong một ngày`,
		when: ONCE_A_DAY
	},
	'github-address-lists': {
		use: 'các danh sách địa chỉ: danh sách triển khai của Safe và Uniswap (danh sách cho phép), các tệp trừng phạt OFAC của 0xB10C và tệp địa chỉ của ScamSniffer (danh sách chặn)',
		sends: `${NOTHING_ABOUT_YOU}: toàn bộ các tệp danh sách (\`safe-global/safe-deployments\`, \`Uniswap/contracts\` \`deployments/json/<chain>.json\`, \`0xB10C/ofac-sanctioned-digital-currency-addresses\`, \`scamsniffer/scam-database\`), lưu đệm trong một ngày; chain ID nằm trong tên tệp của Uniswap`,
		when: ONCE_A_DAY
	},
	'blockscout-sources': {
		host: FIVE_INSTANCES,
		use: 'mã nguồn hợp đồng đã xác minh, khi Sourcify không có',
		sends: 'địa chỉ hợp đồng (`GET /api/v2/smart-contracts/<address>`)',
		when: 'với hợp đồng mà Sourcify không có, trên các mạng đó'
	},
	'sourcify-4byte': {
		use: 'tên chữ ký hàm cho những selector mà không ABI đã xác minh nào giải thích được (cơ sở dữ liệu 4byte)',
		sends: 'chỉ selector 4 byte (`GET …/lookup?function=<selector>`)',
		when: 'khi selector của một lệnh gọi không có trong ABI đã xác minh'
	},
	'github-erc7730-registry': {
		use: 'tệp mô tả ERC-7730 cho clear signing (ví hiển thị rõ nội dung cần ký) (`ethereum/clear-signing-erc7730-registry`)',
		sends:
			'hai tệp chỉ mục của sổ đăng ký, sau đó là các tệp mô tả mà chỉ mục nêu cho hợp đồng hoặc domain EIP-712 của yêu cầu (tên tệp cho thấy đó là giao thức nào)',
		when: 'mỗi lần kiểm tra một lệnh gọi hợp đồng hoặc một thông điệp EIP-712'
	},
	'cow-app-data': {
		use: 'tài liệu app data của một lệnh CoW',
		sends: 'chỉ mã băm appData của lệnh (`GET /<network>/api/v1/app_data/<hash>`)',
		when: 'với các lệnh CoW mà bạn không cung cấp app data'
	},
	'solc-binaries': {
		use: 'trình biên dịch solc, để biên dịch lại mã nguồn đã xác minh của một hợp đồng ngay trong trình duyệt của bạn',
		sends:
			'phiên bản trình biên dịch (`GET list.json`, rồi bản build đó); không bao giờ có mã nguồn',
		when: 'khi mã nguồn được biên dịch trong trình duyệt (không bao giờ trên máy chủ)'
	},
	'explain-sources': {
		host: `\`sourcify.dev\`, ${FIVE_INSTANCES}`,
		use: 'cho phần giải thích: toàn bộ các tệp mã nguồn của hợp đồng được gọi, lấy từ dịch vụ mà báo cáo đã lấy mã nguồn, để đọc hàm được gọi làm gì (Elume giữ lại một kết quả đọc đã kiểm tra cho mỗi phiên bản hàm)',
		sends:
			'chain ID và địa chỉ hợp đồng được gọi (`GET /server/v2/contract/<chain>/<address>?fields=sources,abi,compilation`, hoặc `/api/v2/smart-contracts/<address>`); gửi từ máy chủ của Elume, không bao giờ có yêu cầu',
		when: 'chỉ khi bạn yêu cầu giải thích, vào lần đầu một phiên bản hàm được đọc'
	},
	'openrouter-explain': {
		use: 'giải thích của AI (một mô hình viết và một mô hình kiểm tra)',
		sends:
			'các mục bằng chứng của báo cáo (dữ kiện và phát hiện của báo cáo dưới dạng văn bản, cùng các địa chỉ và số lượng được nêu trong đó) và ngôn ngữ',
		when: 'chỉ khi bạn yêu cầu giải thích'
	},
	'sub3-account': {
		use: 'đăng nhập, gói và thanh toán',
		sends:
			'địa chỉ ví của bạn, thông điệp đăng nhập đã ký, và các lệnh đọc quyền truy cập cùng đơn hàng của bạn; không bao giờ có yêu cầu mà bạn kiểm tra',
		when: 'chỉ cho tài khoản, phần giải thích và API trả phí'
	},
	'analytics-page-views': {
		use: 'thống kê lượt xem trang của elume.dev (Rybbit, do chủ sở hữu Elume vận hành): script đếm lượt, phần cài đặt của script, và một lượt xem cho mỗi trang bạn mở',
		sends:
			'địa chỉ trang, bỏ phần sau `#` (nên không bao giờ có yêu cầu trong liên kết báo cáo), chỉ kèm các tham số truy vấn riêng của Elume như `?lang=` và thẻ chiến dịch (không bao giờ có trạng thái đăng nhập); tiêu đề trang, trang dẫn tới (referrer) mà trình duyệt của bạn báo (để trống khi bạn đến từ một trang khác của Elume), ngôn ngữ và kích thước màn hình của bạn, và một chỉ số ước lượng khả năng là bot, tính ngay trong trang; như mọi yêu cầu mạng, địa chỉ IP và user agent của bạn; không bao giờ có yêu cầu bạn dán, các địa chỉ của bạn hay báo cáo. Các yêu cầu: `GET /api/script.js`, `GET /api/site/tracking-config/<site>` (Elume hỏi trước, để chắc rằng chỉ bật lượt xem trang), `POST /api/track`; script giữ một mã khách truy cập ngẫu nhiên trong trình duyệt này (localStorage `rybbit-visitor-id`), không gửi kèm lượt xem trang',
		when: 'mỗi lần tải trang trên elume.dev, trước khi bạn dán bất cứ thứ gì; không bao giờ trong `/embed` hay trên một bản triển khai khác, và không chạy khi trình duyệt của bạn gửi Global Privacy Control hoặc Do Not Track, hoặc sau khi bạn từ chối'
	},
	'client-sign-in-rpc': {
		host: '(nút riêng của Elume trên mạng mà sub3 tính phí, nếu có; nếu không, RPC mà sub3 nêu cho mạng đó: trên sandbox là `rpc.testnet.arc.io`)',
		use: 'kiểm tra chữ ký mà một ứng dụng dùng để đăng nhập, trên mạng mà sub3 tính phí (ERC-1271, hoặc ERC-6492 cho tài khoản chưa triển khai)',
		sends:
			'một lệnh `eth_call` không triển khai gì: địa chỉ ký, mã băm của thông điệp đăng nhập, chữ ký, và mã của hợp đồng xác minh ERC-6492; không bao giờ gửi yêu cầu bạn kiểm tra',
		when: 'chỉ khi một ứng dụng đăng nhập để nhận thông tin xác thực máy khách (`POST /api/v1/clients`)'
	}
} satisfies Record<HostId, HostWords>;

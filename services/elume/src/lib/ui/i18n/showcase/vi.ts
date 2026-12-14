/**
 * Phần trưng bày bằng tiếng Việt: trang chủ, /cases, /scan và hộp thoại Lumen Code. Khóa giống hệt
 * en.ts (showcase.spec.ts). Dữ kiện của các sự cố (chuyện gì đã xảy ra, thiệt hại, tên gọi) kể lại
 * đúng hồ sơ sự cố (fixture), không thêm và không đánh giá: ai đã ký, ký gì, rồi điều gì xảy ra.
 * Không có lời phán xét nào của Elume: “phishing” chỉ nằm trong tên vụ việc, “liên kết giả mạo”
 * nói về đường dẫn, “drainer” giữ nguyên như hồ sơ gọi.
 */
import { localTime } from '../../../format/time.ts';
import type { ShowcaseMessages } from './en.ts';

const num = (n: number) => new Intl.NumberFormat('vi').format(n);
/** Một quy ước thời gian cho cả trang (#lib/format/time.ts). */
const dateTime = (iso: string) => localTime(Date.parse(iso) / 1000, 'vi');
const kib = (bytes: number) =>
	bytes < 1024
		? `${num(bytes)} byte`
		: `${new Intl.NumberFormat('vi', { maximumFractionDigits: 1 }).format(bytes / 1024)} KiB`;

export const showcaseVi: ShowcaseMessages = {
	nav: { cases: 'Các trường hợp' },

	landing: {
		what: 'Xem ví đang yêu cầu bạn ký gì, bằng lời dễ hiểu.',
		scan: 'Quét',
		scanHint: 'Nhận yêu cầu đang hiển thị trên màn hình của thiết bị khác',
		privacy:
			'Không kết nối ví, không cần khóa; khi Kiểm tra, các địa chỉ trong yêu cầu được gửi đi để đọc dữ liệu chuỗi',
		dataLink: 'Dữ liệu đi đâu',
		howTitle: 'Cách hoạt động',
		steps: ['Sao chép yêu cầu trong ví', 'Dán hoặc quét yêu cầu', 'Xem yêu cầu làm gì'],
		principle:
			'Dữ kiện, mô phỏng, tuyên bố và suy luận được tách riêng. Elume không cho bạn biết có nên ký hay không.',
		examplesTitle: 'Ví dụ',
		examples: [
			['send-usdc', 'Gửi USDC'],
			['uniswap-swap', 'Hoán đổi trên Uniswap'],
			['bybit-2025', 'Bybit, 2025']
		] as [string, string][],
		allCases: 'Tất cả trường hợp',
		shelfIncidents: 'Sự cố đã xảy ra',
		shelfEveryday: 'Thao tác thường ngày'
	},

	cases: {
		metaTitle: 'Các trường hợp · Elume',
		description:
			'Các sự cố nổi tiếng liên quan đến chữ ký và các thao tác thường ngày: yêu cầu gốc đặt cạnh cách Elume đọc nó, lấy từ các báo cáo đã ghi lại.',
		title: 'Các trường hợp',
		lede: 'Những yêu cầu chữ ký có thật, mỗi yêu cầu kèm cách Elume đã đọc nó, ghi lại sẵn. Yêu cầu nào là dựng sẵn đều được ghi rõ là ví dụ.',
		filters: 'Hiển thị',
		filter: { everyday: 'Thường ngày', incident: 'Sự cố' },
		open: 'Mở',
		example: 'Ví dụ (dựng sẵn)',
		/** A card's accessible name: its title, the example badge, its line and its date, apart. */
		cardLabel: (title: string, example: string | null, line: string, when: string | null) =>
			`${title}${example ? ` (${example})` : ''}: ${line}${when ? ` ${when}.` : ''}`,
		back: 'Tất cả trường hợp'
	},

	case: {
		metaTitle: (title: string) => `${title} · Các trường hợp trên Elume`,
		recordingTitle: 'Bản ghi này',
		rawTitle: 'Yêu cầu đúng như đã ký',
		rawSub:
			'Đúng nội dung mà ví nhận được để ký. Bản ghi không lưu cách một ví cụ thể đã hiển thị yêu cầu này.',
		rawVerbatim: 'Như đã ký',
		rawUnfold: 'Hiện toàn bộ yêu cầu',
		rawFold: 'Thu gọn',
		rawUnfolded: 'Dữ liệu có cấu trúc, đã mở ra',
		rawUnfoldedNote:
			'Vẫn là thông điệp đó, chỉ thụt lề lại cho dễ đọc: params[1] được phân tích rồi in ra.',
		elumeTitle: 'Elume hiển thị gì',
		elumeSub:
			'Báo cáo ghi sẵn để mở ngay; nút “Chạy lại trên cùng khối” chạy lại yêu cầu ngay bây giờ, đọc trực tiếp dữ liệu từ chuỗi.',
		mode: 'Chế độ xem',
		simple: 'Đơn giản',
		pro: 'Pro',
		sourcesTitle: 'Nguồn và chi tiết',
		happenedTitle: 'Chuyện gì đã xảy ra',
		usedForTitle: 'Dùng để:',
		/** After a bold label that ends in a colon. */
		labelGap: ' ',
		fields: {
			date: 'Ngày',
			who: 'Sự cố',
			chain: 'Mạng',
			loss: 'Thiệt hại',
			noLoss: 'Hồ sơ sự cố không ghi',
			sources: 'Nguồn',
			tx: 'Giao dịch',
			attribution: 'Gắn với sự cố dựa trên'
		},
		attribution: {
			published: 'một nguồn đã công bố giao dịch này, đã đối chiếu trên chuỗi',
			matched: 'trùng ngày, token và số lượng; chưa nguồn nào công bố giao dịch này',
			weak: 'chỉ trùng tháng, token, loại giao dịch và quy mô ước chừng; chưa nguồn nào công bố giao dịch này'
		} as Record<string, string>,
		readingShows: 'Cách Elume đọc cho thấy:',
		readingMissing: (titles: string[]) =>
			`Báo cáo ghi sẵn này không có: ${titles.map((t) => `“${t}”`).join(', ')}.`,
		readingNote:
			'Những dòng này được chọn sau khi sự việc đã xảy ra. Một vụ tấn công mới có thể dựa vào điều khác, và yêu cầu bình thường cũng có thể hiện đúng những dòng này: Elume mô tả, không phán xét.',
		devTitle: 'Cho nhà phát triển: yêu cầu này được dựng lại như thế nào',
		rebuild: 'Kiểm tra dựng lại',
		signerNote: 'Người ký',
		notKnowable: 'Những gì không thể biết nếu chỉ dựa vào yêu cầu',
		sourceOf: 'Lấy từ',
		/** The recording's source line, in these words (#lib/ui/showcase/source.ts). */
		source: {
			corpus: (name: string, entry: string | null) =>
				`Bộ dữ liệu kiểm thử của Elume (${name}${entry ? `, mục ${entry}` : ''})`,
			examples: (note: string | null) => `Các ví dụ của Elume${note ? ` (${note})` : ''}`,
			mined: (hash: string, block: number) =>
				`giao dịch đã vào khối ${hash} (khối ${num(block)}), dựng lại thành lệnh eth_sendTransaction mà ví của người gửi đã gửi`,
			permit2: (hash: string, block: number) =>
				`lệnh PERMIT2_PERMIT trong giao dịch Universal Router ${hash} (khối ${num(block)}), dựng lại thành dữ liệu có cấu trúc mà chủ sở hữu đã ký; Elume không xác minh lại chữ ký đi kèm`,
			filled: (hash: string, block: number, file: string) =>
				`được khớp trong giao dịch ${hash} (khối ${num(block)}), theo ${file}`,
			join: (a: string, b: string) => `${a}; ${b}`
		},
		constructed: 'Một ví dụ dựng từ bộ dữ liệu kiểm thử, không phải yêu cầu đã thấy trên chuỗi.',
		recorded: (when: string) => `Ghi lại lúc ${dateTime(when)}`,
		/** "About this recording", in plain words: when, at which block, and that it can run live. */
		recordingPlain: (when: string, block: number | null, tx: boolean) =>
			`Báo cáo này được ghi lúc ${dateTime(when)}${block != null ? `, với trạng thái chuỗi ${tx ? 'ngay trước giao dịch này trong' : 'tại'} khối ${num(block)}` : ''}. “Chạy lại trên cùng khối” kiểm tra lại cùng yêu cầu này ngay bây giờ, trên đúng khối đó.`,
		techTitle: 'Chi tiết kỹ thuật',
		engineWords: (version: string, deadline: string, requests: string) =>
			`elume-core ${version}, chạy giống như trên máy chủ (không biên dịch mã nguồn ở đây: dùng kết quả xác minh của kênh cung cấp mã nguồn); giới hạn thời gian ${deadline} giây, tối đa ${requests} yêu cầu`,
		stateTx: (block: number, index: number) =>
			`trạng thái ngay trước giao dịch này (giao dịch thứ ${num(index)} trong khối ${num(block)})`,
		stateBlock: (block: number, missing: number) =>
			missing
				? `trạng thái đầu khối ${num(block)}, chưa tính ${num(missing)} giao dịch đứng trước giao dịch này`
				: `trạng thái đầu khối ${num(block)}`,
		stateAfter: (block: number) => `trạng thái sau khối ${num(block)}`,
		stateNone: 'không đọc trạng thái chuỗi nào',
		contractsNow:
			'Chi tiết hợp đồng trong báo cáo này (tên, mã nguồn, proxy đang chạy mã nào) được đọc theo trạng thái hiện nay của chuỗi, không phải tại khối đó.',
		notIncidentPosition: 'không phải vị trí đúng của sự cố',
		aboutRecording: 'Về bản ghi này',
		whyNoTx: (method: string, chain: string) =>
			`Node mà Elume hỏi trả về null cho ${method} với giao dịch này trên mạng ${chain}, nên không đọc được trạng thái ngay trước giao dịch; trường hợp này được ghi trên trạng thái đầu khối của giao dịch.`,
		whyPartial: (n: number, hosts: string[]) =>
			`Các node được hỏi không lấy được bản ghi thực thi (trace) của khối này${hosts.length ? ` (${hosts.join(', ')})` : ''}, nên ${num(n)} giao dịch đứng trước trong khối chưa được áp vào trạng thái này.`,
		whyOther: 'Không dùng được vị trí đúng của sự cố; lý do do lõi phân tích đưa ra ở bên dưới.',
		original: 'Nguyên văn của lõi phân tích (tiếng Anh)',
		engine: 'Lõi phân tích',
		runLive: 'Chạy lại trên cùng khối',
		runLiveHint:
			'Mô phỏng lại cùng yêu cầu này ngay bây giờ, đọc trực tiếp trạng thái chuỗi tại cùng khối đó (ngay trước cùng giao dịch đó), không lấy từ bản ghi này.',
		showCode: 'Gửi sang thiết bị khác',
		copyRequest: 'Sao chép yêu cầu',
		copied: 'Đã sao chép',
		notRecorded: 'Trường hợp này chưa có báo cáo ghi sẵn.',
		failed: (why: string) => `Không đọc được báo cáo đã ghi: ${why}`
	},

	scan: {
		metaTitle: 'Quét yêu cầu · Elume',
		description:
			'Nhận một yêu cầu chữ ký từ màn hình khác qua Lumen Code, rồi kiểm tra nó. Hình ảnh từ camera không bao giờ rời khỏi trang này.',
		title: 'Quét yêu cầu',
		back: 'Quay lại',
		lede: 'Hướng camera vào mã đang hiển thị trên thiết bị khác. Hình ảnh chỉ được đọc trong trang này và không bao giờ được tải lên.',
		privacyTitle: 'Trước khi mở camera',
		privacy: [
			'Trình duyệt sẽ xin quyền dùng camera. Elume chỉ dùng camera để đọc mã trên màn hình kia.',
			'Mọi thứ được giải mã ngay trong trang này. Không hình ảnh nào, không byte nào của yêu cầu được gửi đi đâu cả.',
			'Nội dung nhận được sẽ hiện ra cho bạn xem trước. Elume chỉ kiểm tra khi bạn bấm.'
		],
		start: 'Mở camera',
		fromFile: 'Dùng tệp video',
		fromFileHint: 'Bản quay màn hình, hoặc video quay bằng điện thoại, có hiện một Lumen Code.',
		stop: 'Dừng',
		again: 'Quét lại',
		starting: 'Đang mở camera…',
		aim: 'Hướng camera vào mã. Giữ trọn mã trong khung hình; đưa máy lại gần sẽ tốt hơn là nghiêng máy.',
		seen: 'Đã thấy mã: đang nhận…',
		notSeen: 'Đang tìm mã…',
		progress: (got: number, need: number | null) =>
			need
				? `Đã nhận ${num(got)} trên khoảng ${num(need)} gói`
				: `Đã nhận ${num(got)} gói, đang chờ biết tổng kích thước`,
		percent: (p: number) => `${p}%`,
		restarted:
			'Tệp nhận được không khớp khi kiểm tra, nên quá trình truyền tự bắt đầu lại (hiếm gặp).',
		stats: (frames: number, ms: number) =>
			`Đã đọc ${num(frames)} khung hình · ${num(ms)} ms mỗi khung`,
		denied:
			'Trang chưa được cấp quyền dùng camera. Bạn có thể cho phép trong phần cài đặt trang web của trình duyệt, hoặc dùng một video đã quay.',
		noCamera: 'Không tìm thấy camera. Bạn có thể dùng một video đã quay sẵn.',
		unsupported:
			'Trình duyệt này không mở được camera ở đây (trang phải chạy trên https hoặc localhost). Bạn có thể dùng một video đã quay sẵn.',
		failedCamera: (why: string) => `Không mở được camera: ${why}`,
		receivedTitle: 'Đã nhận',
		receivedLede:
			'Đây đúng là nội dung đã nhận được. Hãy xem có đúng là yêu cầu bạn định gửi không, rồi mới kiểm tra.',
		receivedMeta: (method: string, bytes: number, name: string) =>
			`${method} · ${kib(bytes)}${name ? ` · gửi dưới tên “${name}”` : ''}`,
		settings: (chain?: string, at?: string) =>
			[chain ? `mạng ${chain}` : '', at ? `trạng thái tại ${at}` : ''].filter(Boolean).join(' · '),
		inspect: 'Kiểm tra yêu cầu này',
		refusedTitle: 'Không phải yêu cầu chữ ký',
		problem: {
			empty: 'Không nhận được gì.',
			'too-large': (bytes: number) =>
				`Bên gửi báo kích thước ${kib(bytes)}; một yêu cầu chỉ được tối đa 1 MiB, nên Elume không nhận yêu cầu này.`,
			'not-text': 'Nội dung nhận được không phải văn bản UTF-8, nên không phải yêu cầu JSON-RPC.',
			'not-json': 'Nội dung nhận được là văn bản, nhưng không phải JSON.',
			'not-request':
				'Nội dung nhận được là JSON, nhưng không phải yêu cầu JSON-RPC (không có “method”).',
			method: (method: string) =>
				`Phương thức “${method}” không phải phương thức ký mà Elume đọc (eth_sendTransaction, eth_signTypedData_v4, personal_sign, eth_sendUserOperation…).`,
			params: 'Yêu cầu không có params để đọc.'
		},
		helpTitle: 'Cách gửi yêu cầu đến đây',
		help: [
			'Trên thiết bị khác, mở một trường hợp trên Elume và chọn “Gửi sang thiết bị khác”.',
			'Hoặc mở lumencode.link/send, dán nội dung yêu cầu và hiển thị mã của nó.',
			'Từ máy tính sang điện thoại cũng làm như vậy: hiển thị mã trên máy tính, mở trang này trên điện thoại.'
		],
		sendLink: 'lumencode.link/send',
		protocol:
			'Lumen Code là một giao thức mở (MIT); trang này dùng bộ nhận tham chiếu của giao thức.'
	},

	show: {
		title: 'Hiển thị dưới dạng Lumen Code',
		lede: 'Lumen Code truyền dữ liệu từ một màn hình sang camera bằng một lưới ô màu chuyển động. Mở elume.dev/scan trên thiết bị khác và hướng camera vào đây: yêu cầu sẽ đến mà không cần kết nối Internet hay tài khoản.',
		close: 'Đóng',
		paused: 'Đã tạm dừng',
		pause: 'Tạm dừng',
		resume: 'Tiếp tục',
		size: (bytes: number) => `Đang gửi ${kib(bytes)}`,
		reduced:
			'Mã này chuyển động: đó là cách nó mang dữ liệu. Mã chỉ chạy khi hộp thoại này đang mở.',
		failed: 'Yêu cầu này quá lớn để hiển thị thành mã ở đây.'
	},

	items: {
		'bybit-2025': {
			title: 'Ví lạnh của Bybit',
			verb: 'Giao dịch Safe',
			asset: 'chính ví Safe',
			line: 'Một giao dịch Safe dùng DELEGATECALL gọi một hợp đồng khác: mã đó sau đó chạy dưới danh nghĩa Safe.',
			usedFor: null,
			happened:
				'Trên giao diện Safe{Wallet} đã bị xâm nhập, những người ký thấy một lệnh chuyển trông bình thường, và đã ký một SafeTx dùng DELEGATECALL gọi hợp đồng của kẻ tấn công; hàm transfer() của hợp đồng này ghi đè implementation của Safe, rồi ví bị rút sạch.',
			loss: 'khoảng 1,4–1,5 tỷ USD',
			name: 'Ví lạnh của Bybit',
			cardTitle: 'Mã của một ví Safe bị tráo · Bybit 2025',
			cardLine:
				'Người ký tưởng mình đang xác nhận một lệnh chuyển bình thường; chữ ký lại cho mã khác nắm quyền kiểm soát toàn bộ ví đa chữ ký.'
		},
		'curve-dns-approve-2022': {
			title: 'Giao diện web của Curve bị chiếm',
			verb: 'Cấp quyền',
			asset: 'USDC',
			line: 'Một lần cấp quyền USDC không giới hạn, do trang web của dự án yêu cầu khi trang đã bị chiếm quyền.',
			usedFor: null,
			happened: 'Một lần cấp quyền chi tiêu USDC không giới hạn cho hợp đồng của kẻ tấn công.',
			loss: 'khoảng 570.000 USD',
			name: 'Giao diện web của Curve bị chiếm (cấp quyền không giới hạn)',
			cardTitle: 'Một địa chỉ lạ được quyền chi tiêu USDC không giới hạn · Curve 2022',
			cardLine: 'Một trang web đã bị chiếm yêu cầu cấp quyền không giới hạn.'
		},
		'pepe-permit2-batch-2024': {
			title: 'Chữ ký Permit2 cho nhiều token (PEPE, APU)',
			verb: 'Ký permit',
			asset: 'PEPE, APU',
			line: 'Một chữ ký ngoài chuỗi: quyền chi tiêu Permit2 không giới hạn số lượng đối với hai token, không bao giờ hết hạn.',
			usedFor: null,
			happened:
				'Một PermitBatch của Permit2 với số lượng và thời hạn lớn nhất có thể, cấp cho địa chỉ của drainer. Địa chỉ đó chưa có mã trước khối 20957741 (khối của giao dịch trong sự cố) và có một hợp đồng sau khối này: báo cáo đọc ở khối cha thấy địa chỉ chưa có mã, và điều đó đúng với trạng thái ấy.',
			loss: 'khoảng 1,39 triệu USD',
			name: 'Phishing bằng PermitBatch của Permit2 (PEPE, APU)',
			cardTitle: 'Một chữ ký mở quyền chi tiêu hai token, không hết hạn · PEPE 2024',
			cardLine:
				'Một chữ ký ngoài chuỗi cho phép một địa chỉ khác chuyển toàn bộ cả hai token, không có thời hạn.'
		},
		'kevin-rose-seaport-2023': {
			title: 'Lệnh Seaport của Kevin Rose',
			verb: 'Ký lệnh',
			asset: '{n} mục',
			line: 'Một lệnh Seaport cho đi {n} mục với giá gần như bằng không.',
			usedFor: null,
			happened: 'Một lệnh Seaport 1.1 đưa ra 40 NFT và WETH để đổi lấy tổng cộng 0,001 ETH.',
			loss: 'NFT trị giá khoảng 1,1–2 triệu USD',
			name: 'Lệnh Seaport của Kevin Rose',
			cardTitle: '{n} mục gần như cho không · Kevin Rose 2023',
			cardLine: 'Một lệnh trên sàn NFT cho đi các mục mà gần như không nhận lại gì.'
		},
		'bayc-instagram-transfer-2022': {
			title: 'Vụ phishing qua Instagram của Bored Ape',
			verb: 'Gửi',
			asset: 'một NFT',
			line: 'Một lệnh chuyển NFT thông thường, được ký trên một trang giả mạo (liên kết đăng từ tài khoản Instagram của dự án).',
			usedFor: null,
			happened: 'Chủ sở hữu tự tay gửi NFT của họ đến kẻ tấn công (safeTransferFrom).',
			loss: 'khoảng 2,8 triệu USD',
			name: 'Vụ phishing qua Instagram của Bored Ape',
			cardTitle: 'Một NFT gửi thẳng cho người lạ · BAYC 2022',
			cardLine: 'Một lệnh chuyển thông thường, được ký trên một trang giả mạo.'
		},
		'eip7702-batch-approve-2025': {
			title: 'Nhiều lần cấp quyền cùng lúc qua EIP-7702',
			verb: 'Cấp quyền ×{n}',
			asset: '{n} token',
			line: 'Một giao dịch gửi đến chính tài khoản của người ký (đã ủy quyền tài khoản theo EIP-7702), chạy {n} lần cấp quyền không giới hạn.',
			usedFor: null,
			happened:
				'Một giao dịch gửi đến chính tài khoản đã ủy quyền EIP-7702 của người ký (delegator của MetaMask) đã chạy một loạt 10 lần cấp quyền không giới hạn cho một drainer (chín lệnh gọi approve và một increaseAllowance, mỗi lệnh cho một token khác nhau).',
			loss: 'khoảng 146.000 USD',
			name: 'Phishing qua EIP-7702: nhiều lần cấp quyền cùng lúc',
			cardTitle: '{n} lần cấp quyền không giới hạn cùng lúc · 2025',
			cardLine:
				'Một giao dịch gửi đến chính tài khoản của người ký cho phép một địa chỉ lạ chuyển {n} loại token.'
		},
		'radiant-2024-arbitrum': {
			title: 'Radiant Capital (Arbitrum)',
			verb: 'Giao dịch Safe',
			asset: 'một hợp đồng giao thức',
			line: 'Một giao dịch Safe chuyển quyền sở hữu hợp đồng addresses provider của pool cho vay.',
			usedFor: null,
			happened:
				'Phần mềm độc hại cho người ký thấy một giao dịch thường lệ, trong khi ví phần cứng của họ ký một SafeTx chuyển quyền sở hữu addresses provider của pool cho vay cho hợp đồng của kẻ tấn công; hợp đồng này sau đó nâng cấp pool.',
			loss: 'khoảng 50 triệu USD (tính cả BNB Chain)',
			name: 'Radiant Capital (Arbitrum)',
			cardTitle: 'Quyền sở hữu một giao thức được chuyển giao · Radiant 2024',
			cardLine:
				'Giao dịch này được ký như một giao dịch Safe thường lệ, nhưng lại trao một hợp đồng cho chủ sở hữu mới.'
		},
		'venus-update-delegate-2025': {
			title: 'Người dùng Venus (updateDelegate)',
			verb: 'Trao quyền thao tác',
			asset: 'một vị thế vay',
			line: 'Một lệnh gọi cho phép một địa chỉ khác thao tác trên vị thế vay của người ký.',
			usedFor: null,
			happened:
				'Một giao diện web đã bị xâm nhập biến lệnh redeem thành updateDelegate(attacker, true), cho phép kẻ tấn công vay dựa trên vị thế này rồi rút sạch nó.',
			loss: 'khoảng 13,5 triệu USD',
			name: 'Người dùng Venus (updateDelegate)',
			cardTitle: 'Người lạ được thao tác trên vị thế vay của bạn · Venus 2025',
			cardLine:
				'Một lệnh gọi cho phép một địa chỉ khác hành động thay bạn trong một giao thức cho vay.'
		},
		'send-usdc': {
			title: 'Gửi USDC',
			verb: 'Gửi',
			asset: 'USDC',
			line: 'Chuyển một stablecoin đến địa chỉ khác.',
			usedFor: 'trả tiền cho ai đó, hoặc chuyển stablecoin lên sàn hay sang ví khác.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'send-eth': {
			title: 'Gửi ETH',
			verb: 'Gửi',
			asset: 'ETH',
			line: 'Một lệnh chuyển ETH đơn thuần, không có hợp đồng nào tham gia.',
			usedFor: 'trả tiền cho ai đó bằng ETH, hoặc nạp thêm cho một ví khác.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'approve-permit2': {
			title: 'Cấp quyền USDT cho Uniswap',
			verb: 'Cấp quyền',
			asset: 'USDT',
			line: 'Cho phép hợp đồng quản lý quyền chi tiêu của Uniswap chuyển USDT của bạn về sau.',
			usedFor:
				'cấp quyền chi tiêu một token một lần, trước lần đầu hoán đổi token đó trên Uniswap và các ứng dụng tương tự.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswap-swap': {
			title: 'Hoán đổi trên Uniswap',
			verb: 'Hoán đổi',
			asset: 'USDC → USDT',
			line: 'Hoán đổi giữa hai stablecoin trên Uniswap.',
			usedFor: 'đổi một token lấy token khác theo giá thị trường.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'lido-stake': {
			title: 'Staking ETH với Lido',
			verb: 'Staking',
			asset: 'ETH → stETH',
			line: 'Gửi ETH vào Lido và nhận lại stETH.',
			usedFor:
				'staking ETH với Lido, nhận lại stETH đại diện cho phần ETH đã staking. Elume chưa có mô hình riêng cho lệnh gọi này: thẻ lấy tiêu đề từ tệp mô tả ERC-7730 do Lido DAO phát hành, có ghi rõ điều đó, và hiển thị mô phỏng ngay bên cạnh.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'aave-borrow': {
			title: 'Vay USDT trên Aave',
			verb: 'Vay',
			asset: 'USDT',
			line: 'Vay USDT từ Aave và ghi lại khoản bạn nợ.',
			usedFor:
				'vay token dựa trên tài sản đã gửi vào Aave. Elume chưa có mô hình riêng cho lệnh gọi này: thẻ lấy tiêu đề từ tệp mô tả ERC-7730 do Aave DAO phát hành, có ghi rõ điều đó, và hiển thị mô phỏng ngay bên cạnh.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'okx-swap-fails': {
			title: 'Giao dịch hoán đổi thất bại khi mô phỏng (router của OKX)',
			verb: 'Hoán đổi',
			asset: 'token',
			line: 'Khi mô phỏng, số nhận về thấp hơn mức tối thiểu bạn đặt, nên toàn bộ lệnh gọi thất bại.',
			usedFor:
				'hoán đổi một token lấy token khác qua một hợp đồng hoán đổi. Mô phỏng cho thấy vì sao lệnh gọi thất bại: lần chạy nhận về ít hơn mức tối thiểu mà lệnh gọi yêu cầu.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'utb-swap-fails': {
			title: 'Giao dịch hoán đổi thất bại khi mô phỏng (hợp đồng UTB)',
			verb: 'Hoán đổi',
			asset: 'token',
			line: 'Một lệnh gọi token bên trong thất bại, nên toàn bộ lệnh gọi thất bại theo.',
			usedFor:
				'hoán đổi một token lấy token khác qua một hợp đồng hoán đổi. Lần chạy thất bại ở một lệnh chuyển token, thẻ trích nguyên văn lỗi của lệnh chuyển đó, và Elume chưa xác định được vì sao lệnh chuyển ấy thất bại.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'permit2-signature': {
			title: 'Chữ ký cấp quyền cho Uniswap',
			verb: 'Ký permit',
			asset: 'một token',
			line: 'Chữ ký ngoài chuỗi mà Uniswap yêu cầu trước khi hoán đổi.',
			usedFor:
				'cho phép Uniswap chi tiêu một token cho lần hoán đổi này mà không cần một giao dịch cấp quyền riêng.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'uniswapx-order': {
			title: 'Lệnh UniswapX',
			verb: 'Ký lệnh',
			asset: 'USDT → WETH',
			line: 'Một lệnh đã ký, do bên khác khớp lệnh thay bạn.',
			usedFor: 'hoán đổi mà không phải tự trả phí mạng: các bên khác cạnh tranh nhau để khớp lệnh.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-multisend': {
			title: 'Nhiều khoản thanh toán cùng lúc từ Safe',
			verb: 'Giao dịch Safe',
			asset: 'ETH',
			line: 'Một chủ sở hữu ký một loạt khoản thanh toán từ tài khoản Safe dùng chung.',
			usedFor:
				'trả cho nhiều người cùng lúc từ một tài khoản dùng chung, như các nhóm và DAO vẫn làm.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		siwe: {
			title: 'Đăng nhập bằng Ethereum',
			verb: 'Đăng nhập',
			asset: 'một trang web',
			line: 'Một thông điệp đăng nhập: không có giao dịch, không có token.',
			usedFor: 'đăng nhập vào trang web bằng ví thay cho mật khẩu.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		'safe-revoke': {
			title: 'Thu hồi quyền chi tiêu token',
			verb: 'Thu hồi quyền',
			asset: 'LBTC',
			line: 'Một Safe đặt hạn mức chi tiêu của một ứng dụng đối với một token về lại mức không.',
			usedFor:
				'thu hồi quyền chuyển token của bạn mà một ứng dụng đang giữ, khi bạn không dùng ứng dụng đó nữa.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		},
		userop: {
			title: 'Thanh toán từ tài khoản thông minh',
			verb: 'Gửi',
			asset: 'USDC',
			line: 'Một khoản thanh toán bằng USDC từ tài khoản thông minh.',
			usedFor:
				'gửi từ tài khoản thông minh (passkey, gas được tài trợ): ví gửi một UserOperation như thế này thay cho một giao dịch.',
			happened: null,
			loss: null,
			name: null,
			cardTitle: null,
			cardLine: null
		}
	}
};

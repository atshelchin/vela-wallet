/**
 * Chế độ Đơn giản bằng tiếng Việt: các dòng chữ quanh hình minh họa, phần chọn mạng, màn hình lỗi
 * và thanh công cụ. Bản thân các câu đến từ brief của lõi (src/lib/brief/words.vi.ts). Thuật ngữ
 * trong bảng chú giải (quyền chi tiêu, cấp quyền, không giới hạn, chữ ký, mô phỏng, hợp đồng…) viết
 * đúng như trong glossary/vi.ts để phần gạch chân tìm thấy chúng.
 */
import { sayIn } from '#lib/locale/text/say.ts';
import type { SimpleMessages } from './types.ts';
import { pluralFor } from '../format.ts';

const p = pluralFor('vi');
const num = p.number;

export const simpleVi: SimpleMessages = {
	code: 'vi',
	mode: { label: 'Chế độ xem', simple: 'Đơn giản', pro: 'Pro' },
	// No network set: "1 coin gốc", explained once in the caption.
	native: (s) => (s ? `${s} (coin gốc của mạng này)` : 'coin gốc'),
	nativeAlone: 'coin gốc',
	/** An array argument by its length ("3 mục"). */
	arrayItems: (n) => sayIn('vi', '{n} mục', { n }),
	tokenPending: 'một token (đang đọc tên)',
	kindPlain: {
		Transaction: 'Giao dịch',
		'Typed data (EIP-712)': 'Thông điệp cần ký',
		'Message (personal_sign)': 'Thông điệp cần ký',
		'Raw signature (eth_sign)': 'Thông điệp cần ký',
		'ERC-4337 user operation': 'Thao tác của tài khoản thông minh',
		'Batch of calls (EIP-5792)': 'Một loạt lệnh gọi',
		'EIP-7702 authorization': 'Ủy quyền tài khoản (EIP-7702)'
	},
	backToSimple: 'Quay lại chế độ Đơn giản',
	safeLater: {
		revoke: 'Chỉ ký thì chưa thay đổi gì; quyền chỉ được thu hồi khi Safe thực thi giao dịch.',
		grant: 'Chỉ ký thì chưa thay đổi gì; quyền chỉ có hiệu lực khi Safe thực thi giao dịch.',
		control:
			'Chỉ ký thì chưa thay đổi gì; quyền kiểm soát chỉ được chuyển giao khi Safe thực thi giao dịch.',
		moves: 'Chỉ ký thì chưa thay đổi gì; tài sản chỉ được chuyển đi khi Safe thực thi giao dịch.'
	},
	safe: 'Safe ',
	standing: {
		expired: (d) =>
			`Chữ ký này đã hết hạn${d ? ` (thời hạn: ${d})` : ''}: với trạng thái hiện tại của chuỗi, chữ ký không còn dùng được nữa.`,
		nonceUsed:
			'Nonce của chữ ký này đã được dùng: với trạng thái hiện tại của chuỗi, chữ ký không còn dùng được nữa.',
		// The core's reason is technical: it is said in "Đáng lưu ý", in plain words.
		notYet: (why) =>
			why ? `Chữ ký này chưa có hiệu lực: ${why}.` : 'Chữ ký này chưa có hiệu lực.',
		ignored: () =>
			'Mạng sẽ bỏ qua bản ủy quyền tài khoản này, nên nó không có hiệu lực (lý do ở bên dưới).',
		reasons: {
			NoApprovalToPermit2: 'người ký chưa cấp quyền cho Permit2 với token này',
			NoApprovalToConduit:
				'chưa cấp quyền cho Seaport (hoặc conduit của nó) chuyển các tài sản đem bán',
			NotOwner: 'người ký không sở hữu các tài sản này',
			EarlierNonce: 'vẫn còn một chữ ký có nonce nhỏ hơn chưa được dùng'
		},
		was: ' Nội dung của chữ ký: ',
		ifEffective: ' Nếu có hiệu lực: ',
		caption: {
			Expired: 'đã hết hạn: không còn dùng được',
			NonceUsed: 'nonce đã dùng: không còn dùng được',
			NotYetEffective: 'chưa có hiệu lực',
			Ignored: 'mạng sẽ bỏ qua'
		}
	},
	skipped: (w) =>
		({
			simulated: 'Lần này không chạy mô phỏng (lý do có ở chế độ Pro).',
			read: 'Lần này Elume không đọc gì từ chuỗi (lý do có ở chế độ Pro).',
			checked: 'Lần này Elume không kiểm tra hợp đồng (lý do có ở chế độ Pro).',
			rendered: 'Lần này không dùng tệp mô tả nào để hiển thị cho ví (lý do có ở chế độ Pro).'
		})[w],
	moreItems: (n) => `Còn ${num(n)} mục khác trong yêu cầu này`,
	fewer: 'Thu gọn',
	watch: 'Đáng lưu ý',
	moreArgs: (n) => `Thêm ${num(n)} đối số`,
	watchMore: (n) => `Thêm ${num(n)}`,
	means: 'Điều này nghĩa là gì',
	unsure: (n) =>
		n === 1 ? 'Một điều Elume chưa chắc chắn' : `${num(n)} điều Elume chưa chắc chắn`,
	checking: 'Vẫn đang kiểm tra: nội dung có thể thay đổi.',
	howKnown: 'Elume biết điều này bằng cách nào?',
	failsCaption: 'Không xảy ra',
	unglossedUnknown: (n) =>
		n === 1
			? 'Một điều trong số đó chưa có cách nói đơn giản: xem ở chế độ Pro'
			: `${num(n)} điều trong số đó chưa có cách nói đơn giản: xem ở chế độ Pro`,
	signingMovesNothing: 'riêng việc ký không chuyển tài sản nào',
	noBrief:
		'Bản ghi này không có phần Hiểu đơn giản: lúc ghi, lõi phân tích của Elume chưa tạo phần này.',
	unglossed: (n) =>
		n === 1
			? 'Thêm một phát hiện Elume chưa có cách nói đơn giản'
			: `Thêm ${num(n)} phát hiện Elume chưa có cách nói đơn giản`,
	raw: {
		raw: 'Yêu cầu gốc',
		reading: 'Cách Elume đọc',
		label: 'Hiển thị',
		formatted: 'Đúng như khi dán, trình bày cho dễ đọc',
		expand: 'Mở rộng',
		collapse: 'Thu gọn',
		copy: 'Sao chép yêu cầu',
		typed: 'Dữ liệu có cấu trúc, đã mở ra',
		typedNote:
			'Vẫn là thông điệp đó, chỉ thụt lề lại cho dễ đọc: phần dữ liệu có cấu trúc trong params được phân tích rồi in lại.',
		copyTyped: 'Sao chép dữ liệu có cấu trúc'
	},
	legend: {
		solid: 'nét liền: xảy ra khi giao dịch vào khối',
		dashed: 'nét đứt: có thể xảy ra về sau'
	},
	flow: {
		label: 'Ai nhận được gì',
		you: 'Bạn',
		yourAccount: 'Tài khoản của bạn',
		yourAsset: (s) => `${s} của bạn`,
		ownedAsset: (o, s) => `${s} của ${o}`,
		someone: 'Một địa chỉ',
		anyone: 'Bất kỳ ai khớp lệnh',
		newContract: 'Hợp đồng mới',
		canUse: 'có thể chi tiêu',
		unlimited: 'không giới hạn',
		upTo: (a) => `tối đa ${a}`,
		forever: 'không có thời hạn',
		until: (d) => `đến ${d}`,
		once: 'một lần',
		control: 'quyền kiểm soát',
		signIn: 'đăng nhập',
		signature: 'chữ ký',
		call: 'lệnh gọi',
		deploy: 'triển khai',
		revoke: 'thu hồi quyền',
		about: 'khoảng',
		atLeast: 'ít nhất',
		nothingMoves: 'Khi ký, không có tài sản nào rời khỏi tài khoản của bạn.',
		nothingMovesAccount: 'Khi chạy, không có tài sản nào rời khỏi tài khoản đó.',
		hookBefore: 'trước khi khớp lệnh',
		hookAfter: 'sau khi khớp lệnh',
		runsCode: 'chạy mã của hợp đồng này dưới danh nghĩa chính tài khoản',
		items: (n, k) => (k ? `${num(n)} mục (${num(k)} bộ sưu tập)` : `${num(n)} mục`),
		knownCaption: {
			listed: 'mã đúng như bản đã công bố',
			differs: 'mã khác với bản đã ghi nhận',
			source: 'tên lấy từ mã nguồn',
			unnamed: 'Elume chưa biết địa chỉ này'
		}
	},
	network: {
		ask: 'Yêu cầu này không ghi mạng: hãy chọn một mạng để mô phỏng',
		anyChain:
			'Ủy quyền này có chain ID 0: nó có hiệu lực trên mọi mạng mà nonce của tài khoản khớp. Hãy chọn mạng để mô phỏng',
		more: 'Thêm',
		fewer: 'Thu gọn',
		other: 'Khác',
		chainId: 'Chain ID',
		rpc: 'URL RPC (không bắt buộc)',
		run: 'Mô phỏng',
		last: (name) => `Dùng lần trước: ${name}`,
		useLast: (name) => `Mô phỏng trên mạng ${name}`,
		change: 'Đổi',
		chosen: (name) => `Mạng do bạn chọn: ${name}`,
		linked: (name) => `Mạng do liên kết bạn mở chỉ định: ${name}`,
		recorded: (name) => `Mạng theo bản ghi: ${name}`,
		badChain: 'Chain ID phải là một số',
		search: 'Tìm mạng theo tên hoặc chain ID',
		noMatch: 'Không có mạng nào mang tên này; hãy nhập chain ID ở bên dưới',
		notListed:
			'Không có trong danh sách? Hãy nhập chain ID của mạng (xem trong phần cài đặt mạng của ví).',
		loading: 'Đang tải danh sách đầy đủ các mạng; đã có thể tìm các mạng có sẵn của Elume.',
		unreachable:
			'Không tải được danh sách đầy đủ các mạng, nên chỉ tìm được trong các mạng có sẵn của Elume. Với mạng khác, hãy nhập chain ID ở bên dưới.',
		closest: 'Không có mạng nào trùng đúng tên này; gần nhất là:',
		testnet: 'testnet',
		notRuled: (name) =>
			`Elume chưa có quy tắc riêng cho mạng ${name}: mô phỏng chạy theo quy tắc hiện hành của Ethereum và có ghi rõ điều này.`
	},
	failure: {
		known: {
			'Not valid JSON': {
				title: 'Yêu cầu này bị cắt ngắn hoặc bị hỏng',
				body: 'Phần đầu trông giống một yêu cầu sao chép từ ví, nhưng không đọc được đến cuối. Hãy sao chép lại toàn bộ.',
				whole: true
			},
			'Not a request': {
				title: 'Đây không phải là một yêu cầu',
				body: 'Elume đọc một giao dịch hoặc một yêu cầu chữ ký sao chép từ ví (một đoạn JSON).',
				whole: true
			},
			'Not a signature request': {
				title: 'Phương thức này không yêu cầu chữ ký',
				body: 'Nó không yêu cầu bạn ký hay gửi gì cả. Elume đọc giao dịch, chữ ký dữ liệu có cấu trúc, thông điệp và UserOperation.'
			},
			'Malformed parameters': {
				title: 'Không dùng được các tham số',
				body: 'Elume nhận ra phương thức, nhưng tham số của nó còn thiếu hoặc sai định dạng.'
			},
			'Not a request Elume reads': {
				title: 'Elume không nhận ra đối tượng này',
				body: 'Đối tượng này không có “method”, và không giống một giao dịch, một loạt lệnh gọi (wallet_sendCalls), dữ liệu có cấu trúc EIP-712, một UserOperation hay một giao dịch Safe được xuất ra.',
				whole: true
			},
			'This batch of calls cannot be read': {
				title: 'Không đọc được loạt lệnh gọi này',
				body: 'Nó trông giống một loạt lệnh gọi do ví gửi (wallet_sendCalls), nhưng có một phần không hợp lệ.',
				whole: true
			},
			'More than one way to read it': {
				title: 'Đối tượng này có thể đọc theo nhiều cách',
				body: 'Nó không cho biết đây là loại yêu cầu nào và khớp với nhiều định dạng, nên Elume không đoán. Hãy dán toàn bộ yêu cầu, kèm “method” của nó.'
			},
			'Calldata only': {
				title: 'Đây chỉ là dữ liệu lệnh gọi',
				body: 'Còn thiếu hợp đồng nhận lệnh gọi này. Thêm địa chỉ hợp đồng để Elume đọc nó như một giao dịch; thêm cả địa chỉ người ký để mô phỏng.',
				whole: true
			},
			'A raw transaction': {
				title: 'Đây là một giao dịch thô đã ký',
				body: 'Elume chưa đọc được giao dịch thô đã ký. Hãy dán dữ liệu giao dịch sao chép từ ví (dạng JSON) thay cho nó.'
			}
		},
		original: 'Chi tiết (bản gốc tiếng Anh)',
		to: 'Gửi đến (địa chỉ hợp đồng)',
		from: 'Người ký (không bắt buộc, để mô phỏng)',
		wrap: 'Đọc như một giao dịch',
		badAddress: 'Địa chỉ gồm 0x và 40 chữ số hex',
		example: 'Xem một ví dụ',
		selector: (s) => `Dữ liệu bắt đầu bằng mã hàm (selector) ${s}.`,
		arg: (n) => `đối số ${num(n)}`,
		decoded: (sig, from) =>
			`Theo ${from}, dữ liệu này đọc được là ${sig} (khi chưa biết hợp đồng nhận, chưa thể biết nó thực sự làm gì):`,
		standing: {
			Reproduced: 'mã nguồn hợp đồng, đã biên dịch lại khớp mã trên chuỗi',
			Channel: 'ABI đã công bố của hợp đồng',
			Database: 'một cơ sở dữ liệu chữ ký hàm (cùng một mã số hàm có thể ứng với một hàm khác)',
			ListedCode: 'mã giao thức có trong danh sách của Elume'
		},
		notRequest: {
			address: {
				title: 'Đây là một địa chỉ, không phải một yêu cầu',
				body: 'Chỉ một địa chỉ thì không có gì để ký, nên ở đây không có gì để đọc.'
			},
			key: {
				title: 'Đây có vẻ là một khóa riêng tư',
				body: 'Đây là 64 chữ số thập lục phân không có 0x, đúng dạng hiển thị của một khóa riêng tư. Nếu đây là khóa riêng tư, đừng dán nó vào bất cứ đâu, kể cả ở đây: ai có nó thì kiểm soát được tài khoản. Elume không bao giờ yêu cầu khóa riêng tư, và chưa gửi nội dung này đi đâu cả.',
				lookup: 'Đây là mã băm giao dịch: tra cứu'
			},
			oddHex: {
				title: 'Đoạn hex này bị cắt ngắn',
				body: 'Đoạn này có số chữ số hex lẻ, mà mỗi byte cần hai chữ số: một phần đã bị thiếu. Hãy sao chép lại toàn bộ.'
			},
			text: {
				title: 'Đây là văn bản, không phải yêu cầu sao chép từ ví',
				body: 'Nếu một trang web yêu cầu bạn ký văn bản này như một thông điệp, Elume có thể đọc nó như thông điệp đó.',
				signer: 'Tài khoản được yêu cầu ký (địa chỉ của bạn)',
				signerNamed:
					'Văn bản có nêu địa chỉ này; hãy đổi nếu tài khoản được yêu cầu ký là một tài khoản khác.',
				inspect: 'Kiểm tra như một thông điệp cần ký',
				developers:
					'Dành cho nhà phát triển: đây không phải JSON, hex, mã băm giao dịch hay liên kết trình khám phá khối.'
			},
			reads:
				'Elume đọc một yêu cầu sao chép từ ví, một mã băm giao dịch (0x và 64 chữ số hex) hoặc một liên kết đến giao dịch trên trình khám phá khối.'
		}
	},
	glossary: { close: 'Đóng', terms: 'Thuật ngữ ở đây:' },
	copyJson: 'Sao chép JSON báo cáo',
	block: (n) => `Trạng thái sau khối ${n}`,
	blockBefore: (b, i, parent) =>
		i === 0
			? `Trạng thái ngay trước giao dịch đầu tiên của khối ${b}${parent ? `; khối cha ${parent}` : ''}`
			: `Trạng thái ngay trước giao dịch thứ ${num(i + 1)} (index ${num(i)}) của khối ${b}${parent ? `; khối cha ${parent}` : ''}`,
	jsonCopied: 'Đã sao chép',
	jsonWhat: 'JSON báo cáo'
};

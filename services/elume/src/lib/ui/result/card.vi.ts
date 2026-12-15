/**
 * Lời của thẻ bằng tiếng Việt (mẫu câu: `card.ts` gắn chúng). Bốn hàng: Nội dung · Bên liên quan ·
 * Mô phỏng (giao dịch đã vào khối: Chạy lại) · Về sau. Tệp của người viết bản tiếng Việt
 * (docs/locales.md).
 */
import type { CardTemplates } from './card.ts';

export const CARD_VI = {
	titleAs: {
		RunCodeAs:
			'{safe|true:Chạy mã dưới danh nghĩa Safe|false:Chạy mã dưới danh nghĩa tài khoản đó}',
		CallAs: '{safe|true:Gọi dưới danh nghĩa Safe|false:Gọi dưới danh nghĩa tài khoản đó}'
	},
	payments: '{n} khoản thanh toán',
	total: 'tổng',
	gives: '{some|true:Đưa ra {n} mục:|false:Đưa ra:}',
	gets: 'Nhận về',
	moreGroups: '{tokens|true:+{n} mục khác|false:+{n} bộ sưu tập khác}',
	details: 'xem chi tiết',
	less: 'thu gọn',
	whose:
		'{whose|safe:{slot^} của Safe|you:{@who|signer:{slot^} của tài khoản bạn|observer:{slot^} của tài khoản người gửi}|other:{slot^} của {short}}',
	byEvent: 'Theo sự kiện hợp đồng phát ra: ',
	agrees: 'Giống mục “Nội dung” ở trên',
	agreesLead: 'Kết quả {@who|signer:mô phỏng|observer:chạy lại} đúng như dòng đầu tiên nói',
	deadlinePassed: 'thời điểm đó đã qua',
	signInNoExpiry:
		'thông điệp không ghi thời điểm hết hạn: không có gì trong thông điệp chấm dứt lần đăng nhập này',
	otherLoses: 'Trong lần chạy lại, {account} mất:',
	notExecuted: 'Chưa xác định được: lệnh gọi này đã không được chạy (xem bước ②)',
	cannotSend:
		'Như hiện tại, node từ chối giao dịch này trước khi chạy: giao dịch không gửi được, và không tốn phí.',
	walletAmount: 'Số lượng',
	walletToken: 'Hợp đồng token',
	messageFrame: 'Thông điệp cần ký, đúng như yêu cầu ghi (không phải lời của Elume):',
	hiddenChars:
		'Thông điệp này có ký tự ẩn hoặc ký tự đổi chiều văn bản, hiển thị bên dưới dưới dạng mã thoát \\u….',
	signInDomain:
		'tên trang web chỉ là điều thông điệp tự ghi: Elume không thấy được trang nào đang yêu cầu (ví của bạn thấy được)',
	failsReason: 'Thất bại: lý do hợp đồng đưa ra',
	argCount: '{n} đối số ›',
	// Có khoảng trắng đầu: phần thay đổi đọc liền một câu với các giá trị trong đó.
	change: {
		add: ' thêm {value}',
		remove: ' bỏ {value}',
		grant: ' được cấp cho {value}',
		revoke: ' được thu hồi khỏi {value}',
		change: {
			both: ' đổi từ {before} thành {after}',
			after: ' thành {after}',
			before: ' không còn là {before}',
			none: ' thay đổi'
		},
		transfer: {
			both: ' chuyển từ {before} sang {after}',
			after: ' chuyển sang {after}',
			before: ' không còn thuộc về {before}',
			none: ' thay đổi'
		}
	},
	delegate: 'Bên được ủy quyền',
	moreTokens: '+{n} token khác',
	moreMembers: 'thêm {n}',
	balanceUnread: 'không đọc được số dư của token {token}',
	notObserved: 'không thấy trong lần chạy',
	observed: 'lần chạy cho thấy {amount}',
	firstSeen: 'xuất hiện lần đầu {n} khối trước đó · không tìm thấy giao dịch tạo',
	title: {
		AuthorizeTransfer: 'Ký lệnh chuyển',
		CancelAuthorization: 'Hủy lệnh chuyển đã ký',
		SignForContract: 'Ký cho một hợp đồng',
		ApproveSafeMessage: 'Xác nhận thông điệp Safe',
		AllowUnlimited: 'Cấp quyền',
		AllowUpTo: 'Cấp quyền',
		AllowAll: 'Cấp quyền toàn bộ',
		AllowOnce: 'Cấp quyền một lần',
		AllowMany: 'Cấp quyền',
		AllowManyUnlimited: 'Cấp quyền',
		Revoke: 'Thu hồi quyền',
		SendAsset: 'Gửi',
		SendMany: 'Gửi',
		ReceiveAsset: 'Nhận',
		Swap: 'Hoán đổi',
		Order: 'Đặt lệnh',
		OrderMany: 'Đặt lệnh',
		HandControl: 'Trao quyền kiểm soát',
		NameDelegate: 'Chỉ định bên thay mặt',
		DelegateAccount: 'Ủy quyền tài khoản',
		RunCodeAs:
			'{@who|signer:Chạy mã dưới danh nghĩa bạn|observer:Chạy mã dưới danh nghĩa người gửi}',
		CallAs: '{@who|signer:Gọi dưới danh nghĩa bạn|observer:Gọi dưới danh nghĩa người gửi}',
		CallFunction: 'Gọi hợp đồng',
		CallUnknown: 'Gọi hợp đồng',
		Deploy: 'Triển khai hợp đồng',
		SignIn: 'Đăng nhập',
		SignMessage: 'Ký thông điệp',
		SignRawHash: 'Ký mã băm thô',
		Hook: 'Hook',
		Unclear: 'Chưa phân loại',
		DescribedCall: 'Gọi hợp đồng'
	},
	unlimited: 'không giới hạn',
	labels: {
		content: 'Nội dung',
		party: 'Bên liên quan',
		sim: '{@who|signer:Mô phỏng|observer:Chạy lại}',
		later: 'Về sau'
	},
	role: {
		Spender: 'Bên được cấp quyền',
		Operator: 'Bên điều hành',
		Recipient: 'Người nhận',
		Via: 'Qua',
		Site: 'Trang web',
		contract: 'Hợp đồng',
		to: 'Đến'
	},
	sender: {
		signer: '{@who|signer:Người ký|observer:Người gửi}',
		smartAccount: 'Tài khoản thông minh'
	},
	noSender: {
		signer: '{@who|signer:Yêu cầu không ghi người ký|observer:Yêu cầu không ghi người gửi}',
		smartAccount: 'Yêu cầu không ghi tài khoản thông minh'
	},
	unknownCall: 'một hàm chưa nhận diện được',
	identifying: 'Đang nhận diện…',
	call: 'Gọi hàm {fn}',
	batchTitle: '{n} lệnh gọi, theo thứ tự này',
	callN: 'Lệnh gọi {n}',
	you: '{@who|signer:bạn|observer:người gửi}',
	expired: 'đã hết hạn ({time})',
	neverExpires: 'không bao giờ hết hạn',
	until: 'đến {time}',
	delegationStays: [
		'Lệnh gọi thất bại, nhưng ủy quyền tài khoản vẫn có hiệu lực: từ đó trở đi, tài khoản chạy mã của',
		'',
		'Lệnh gọi thất bại, nhưng ủy quyền tài khoản vẫn có hiệu lực: từ đó trở đi, tài khoản chạy mã của địa chỉ được ủy quyền'
	],
	callPlain: 'Gọi',
	authored: 'nguyên văn của bên phát hành tệp mô tả',
	callAccount: '{named|true:Gọi hàm {fn} của tài khoản thông minh|false:Gọi tài khoản thông minh}',
	claimMark: 'tự nhận',
	claimTitle: 'ký hiệu do chính token tự nhận (hàm symbol() của nó), không lấy từ danh sách nào',
	claimSay:
		'Tự nhận: chính hợp đồng token nêu ký hiệu này (qua symbol()); không danh sách nào đã tra có địa chỉ này. Hợp đồng nào cũng có thể tự đặt cho mình ký hiệu như vậy.',
	implementationPoint:
		'Khi thực thi, {account} chuyển implementation sang {implementation}: từ đó trở đi, mã đó chạy với tư cách tài khoản này và kiểm soát tài khoản, cùng mọi thứ tài khoản đang giữ.',
	signerDelegated: [
		'{@who|signer:Tài khoản của bạn hiện đang chạy mã của|observer:Tài khoản của người gửi hiện đang chạy mã của}',
		' (ủy quyền tài khoản EIP-7702)'
	],
	failFee:
		'{@who|signer:Nếu vẫn gửi, giao dịch thất bại mà vẫn mất phí|observer:Nếu gửi một giao dịch mới với lệnh gọi này, giao dịch đó thất bại mà vẫn mất phí}',
	lowBitsYou:
		'{@who|signer:bạn (20 byte cuối của số này là địa chỉ của bạn)|observer:người gửi (20 byte cuối của số này là địa chỉ của người gửi)}',
	amountPending: 'số lượng chưa xác định: là token nào còn tùy vào mạng',
	refusedUndetermined:
		'Chưa xác định được: lần chạy từ chối yêu cầu này, và phần chạy tiếp sau lần từ chối đó không tính vào kết quả',
	precompile:
		'Địa chỉ {address} là precompile {name}: tại địa chỉ này chạy mã có sẵn của mạng, và không ai triển khai được mã nào khác lên địa chỉ này',
	laterNoCodeAt:
		'không có mã trên mạng này tại khối đã đọc. Một tài khoản không có mã vẫn dùng được quyền này nếu có người nắm giữ khóa riêng tư của nó, và về sau vẫn có thể có người triển khai mã lên địa chỉ đó',
	unresolved: 'chưa xác định được đơn vị · giá trị gốc {raw}',
	fieldWarning:
		'{kind|Other:ghi chú của tệp mô tả: {code}|UnknownAddress:chưa phân giải được tên của địa chỉ|UnknownToken:chưa nhận diện được token|UnknownChain:chưa nhận diện được mạng|UnknownEncoding:chưa nhận diện được kiểu mã hóa|UnknownNftCollection:chưa nhận diện được bộ sưu tập NFT|UnknownBlock:chưa nhận diện được khối|other:{raw}}',
	laterNoCode:
		'Một địa chỉ mà quyền này nêu tên không có mã trên mạng này tại khối đã đọc. Một tài khoản không có mã vẫn dùng được quyền này nếu có người nắm giữ khóa riêng tư của nó, và về sau vẫn có thể có người triển khai mã lên địa chỉ đó',
	cleaning: {
		removed: 'đã bỏ các ký tự ẩn hoặc ký tự đổi chiều văn bản: {chars}',
		cut: 'đã cắt ngắn (bản gốc dài {n} ký tự)',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;

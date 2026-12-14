/**
 * Các câu trả lời cố định và khuôn câu của lõi, bằng tiếng Việt: khóa là nguyên văn tiếng Anh của
 * lõi (`{}` là chỗ giá trị), giá trị là mẫu câu trang hiển thị (`{v0}`, `{v1}`… các giá trị theo
 * thứ tự). Tệp của người viết bản tiếng Việt (docs/locales.md).
 */
import type { ValueTemplates } from './values.ts';

export const VALUES_VI = {
	'yes: signed and sent to the network': 'có: được ký và gửi lên mạng',
	'not stated: a bare transaction object does not say whether it is sent or only signed':
		'không nêu: một đối tượng giao dịch đơn thuần không cho biết nó được gửi đi hay chỉ được ký',
	succeeds: 'thành công',
	'reverts: Error("{}")': 'thất bại: Error("{v0}")',
	none: 'không có',
	'{} bytes': '{v0} byte',
	'{}': '{v0}',
	'not set': 'chưa đặt',
	'no: the code has no DELEGATECALL, so it runs only its own code':
		'không: mã không có DELEGATECALL, nên chỉ chạy mã của chính nó',
	'EIP-1967 proxy: runs the code of {}': 'proxy EIP-1967: chạy mã của {v0}',
	'Safe proxy: runs the code of {}': 'proxy của Safe: chạy mã của {v0}',
	'every argument of the call is shown or marked hidden by the descriptor':
		'mọi đối số của lệnh gọi đều được tệp mô tả hiển thị hoặc đánh dấu là ẩn',
	'every argument of the message is shown or marked hidden by the descriptor':
		'mọi đối số của thông điệp đều được tệp mô tả hiển thị hoặc đánh dấu là ẩn',
	'has code': 'có mã',
	'no code': 'không có mã',
	'{}: has code': '{v0}: có mã',
	'{}: no code': '{v0}: không có mã',
	'unchanged for your account: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'{@who|signer:tài khoản của bạn không thay đổi: trong lần chạy này, cả số dư coin gốc lẫn mọi số dư token đã đọc (mỗi token mà một sự kiện của lần chạy nêu tên) đều không đổi|observer:tài khoản của người gửi không thay đổi: trong lần chạy này, cả số dư coin gốc lẫn mọi số dư token đã đọc (mỗi token mà một sự kiện của lần chạy nêu tên) đều không đổi}',
	'unchanged for the Safe: in this run, neither its native balance nor any token balance read (each token an event of the run names) changes':
		'ví Safe không thay đổi: trong lần chạy này, cả số dư coin gốc lẫn mọi số dư token đã đọc (mỗi token mà một sự kiện của lần chạy nêu tên) đều không đổi',
	'none: read as a transaction because it has {}':
		'không có: được đọc như một giao dịch vì có {v0}',
	'none: read as an EIP-7702 authorization because it has {}':
		'không có: được đọc như một bản ủy quyền EIP-7702 vì có {v0}',
	"{}Sets the allowance of {} over the sender's tokens at {} to {}, unlimited in effect ({} raw units or more): it can then transfer them, at any time, until the allowance is spent or revoked. The function is identified by its {}-byte selector as {}; another function could share it, and its contract's code decides what it does.":
		'{v0} Đặt hạn mức chi tiêu của {v1} đối với token của người gửi tại hợp đồng {v2} thành {v3}, trên thực tế là không giới hạn số lượng (từ {v4} đơn vị gốc trở lên): sau đó bên này có thể chuyển số token đó bất cứ lúc nào, cho đến khi dùng hết hạn mức hoặc quyền này được thu hồi. Hàm được nhận diện qua selector {v5} byte là {v6}; một hàm khác có thể trùng selector này, và chính mã của hợp đồng quyết định hàm làm gì.',
	"Elume is set to trust the channel's verification instead of compiling: {}'s verification ({}) and ABI are taken on its word, not reproduced here.":
		'Theo cài đặt hiện tại, Elume tin kết quả xác minh của kênh thay vì tự biên dịch: kết quả xác minh ({v1}) và ABI của {v0} được lấy đúng như kênh nói, không biên dịch lại tại đây.',
	'not on any list': 'không có trong danh sách nào',
	'not checked: {} could not be loaded ({}: no list files here)':
		'chưa kiểm tra: không tải được {v0} ({v1}: ở đây không có tệp danh sách)',
	'{} serves verified sources': '{v0} có cung cấp mã nguồn đã xác minh',
	'no verified sources found': 'không tìm thấy mã nguồn đã xác minh',
	'as {} serves it, not reproduced ({} functions)':
		'theo dữ liệu {v0} cung cấp, chưa biên dịch lại ({v1} hàm)',
	"{} bytes, as returned by Elume's RPC service (not proven)":
		'{v0} byte, theo phản hồi của dịch vụ RPC của Elume (chưa kiểm chứng)',
	"none, as returned by Elume's RPC service (not proven)":
		'không có, theo phản hồi của dịch vụ RPC của Elume (chưa kiểm chứng)',
	'Deployer: {} sent the creation transaction':
		'Bên triển khai: {v0} đã gửi giao dịch tạo hợp đồng',
	'Age: created {} days ({} blocks) before block {}':
		'Tuổi: tạo {v0} ngày ({v1} khối) trước khối {v2}',
	'Code: a contract ({} bytes of code)': 'Mã: một hợp đồng ({v0} byte mã)',
	'Code: no code at this block: an account': 'Mã: không có mã tại khối này: một tài khoản thường',
	'Nonce: {} transactions sent': 'Nonce: đã gửi {v0} giao dịch',
	'Native balance: {} wei': 'Số dư coin gốc: {v0} wei',
	'Name: {}': 'Tên: {v0}',
	'GoPlus: GoPlus sets none of its flag fields for this address':
		'GoPlus: GoPlus không bật trường cảnh báo nào cho địa chỉ này',
	'Name not known: Blockscout gives it no name':
		'Tên chưa biết: Blockscout không ghi tên cho địa chỉ này',
	'Name not known: Blockscout: HTTP {}': 'Tên chưa biết: Blockscout: HTTP {v0}',
	'Name not known: Blockscout: no answer in time': 'Tên chưa biết: Blockscout không phản hồi kịp',
	'the deployer {}: Name not known: Blockscout gives it no name':
		'bên triển khai {v0}: Tên chưa biết: Blockscout không ghi tên cho địa chỉ này',
	"Transactions: {} or more (Blockscout's first page)":
		'Giao dịch: từ {v0} trở lên (trang đầu của Blockscout)',
	'answered ({})': 'đã trả lời ({v0})',
	'Token holdings: no ERC-20 tokens': 'Token đang giữ: không có token ERC-20 nào',
	'First transaction: {} in block {} ({})': 'Giao dịch đầu tiên: {v0} ở khối {v1} ({v2})'
} satisfies ValueTemplates;

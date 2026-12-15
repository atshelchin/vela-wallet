/**
 * Lời của trang về một giao dịch đã vào khối, bằng tiếng Việt. Tệp của người viết bản tiếng Việt.
 */
import type { MinedWords } from './mined.ts';

export const MINED_VI = {
	onChain: 'Trên chuỗi',
	moment: 'Thời điểm',
	before: 'Ngay trước khi vào khối',
	now: 'Nếu gửi bây giờ',
	switchLabel: 'Thời điểm lần chạy lại đọc trạng thái',
	lookup: 'Giao dịch tra theo mã băm',
	choose: 'Chọn mạng để tra',
	switchExplain:
		'Elume chạy lại giao dịch này để giải thích nó: “Ngay trước khi vào khối” phát lại giao dịch trên trạng thái chuỗi lúc đó; “Nếu gửi bây giờ” thử nó trên trạng thái chuỗi hôm nay.',
	nextStep:
		'Để xem tài khoản này hôm nay vẫn còn cấp những quyền nào, hoặc để thu hồi một quyền chi tiêu, hãy tra địa chỉ này trong danh sách quyền đã cấp của ví, hoặc trên trang quyền token (token approvals) của một trình khám phá khối.',
	recordedCase: 'Elume có một trường hợp đã ghi lại, dựng từ giao dịch này.',
	openCase: 'Mở trường hợp này'
} satisfies MinedWords;

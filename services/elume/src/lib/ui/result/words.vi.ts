/**
 * Lời cố định của phần tổng quan bằng tiếng Việt (mẫu câu: `words.ts` gắn chúng). Bốn mức căn cứ:
 * Dữ kiện · Mô phỏng · Tuyên bố · Suy luận. Điểm là “điểm”, không bao giờ “điểm thưởng”. Tệp của
 * người viết bản tiếng Việt (docs/locales.md).
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_VI = {
	what: '{@who|signer:Bạn đang ký gì|observer:Giao dịch này đã yêu cầu gì}',
	now: '{@who|signer:Mô phỏng|observer:Chạy lại}',
	later: 'Về sau',
	grade: { fact: 'Dữ kiện', simulation: 'Mô phỏng', claim: 'Tuyên bố', interpretation: 'Suy luận' },
	offChain: 'Riêng việc ký không thay đổi gì trên chuỗi',
	ai: 'Giải thích của AI',
	aiUnbacked: 'không có kết quả thực thi nào để đối chiếu',
	aiRunning: 'Đang giải thích…',
	aiRunningFor: 'Đang giải thích… {s} giây',
	aiEnglish: 'bản gốc tiếng Anh',
	aiUnverified: 'Lần này không có phần giải thích nào qua được bước kiểm tra; không trừ điểm.',
	aiNothingToAdd: 'Thẻ và các bước đã nói đủ; AI không có gì để thêm ở đây. Không trừ điểm.',
	aiNoCode:
		'Yêu cầu này không gọi hợp đồng nào, nên AI không có mã để đọc và không có gì để thêm. Không trừ điểm.',
	aiNoTopic: 'Thẻ và các bước đã nói đủ; AI không có gì để thêm ở đây. Không trừ điểm.',
	aiNoSource:
		'Không tìm thấy mã nguồn của hợp đồng {contract}, nên AI không có mã nào để kiểm tra và không thêm gì. Không trừ điểm.',
	aiPlain: 'Hiểu đơn giản',
	aiFromSource: 'Từ mã nguồn',
	aiSupplementNone: {
		no_source:
			'Không tìm thấy mã nguồn của hợp đồng {contract}, nên không có gì được bổ sung từ mã nguồn.',
		nothing_new: 'AI đã đọc mã nguồn và không thấy điều gì mà thẻ chưa nói.'
	},
	aiDisclaimer: 'Do AI viết, có thể sai. Hãy căn cứ vào thẻ.',
	aiBasis: 'Căn cứ',
	aiBasisKind: { card: 'Thẻ', simulation: 'Mô phỏng', source: 'Mã nguồn' },
	aiBasisCall: 'Lệnh gọi {k}',
	aiBasisColon: ': ',
	aiBasisFoot: 'Do {model} viết; một mô hình thứ hai và một bộ quy tắc đã kiểm tra từng ý.',
	aiAgain: '{free|true:Giải thích lại|false:Giải thích lại · {n} điểm}',
	aiAgainTitle:
		'Giải thích lại từ đầu và thay phần này bằng phần mới; chỉ trừ điểm khi có phần giải thích mới.',
	aiExhausted:
		'Hôm nay chưa tạo được phần giải thích nào cho yêu cầu này; bạn có thể thử lại vào ngày mai. Không trừ điểm.',
	aiConflict: 'Điều AI đọc được trong mã nguồn khác với suy luận của thẻ.',
	aiConflictCard: 'Dòng trên là cách AI đọc mã nguồn; suy luận của thẻ là:',
	aiNothingNew: 'AI đã đọc và không thấy gì để thêm ngoài thẻ và các bước. Không trừ điểm.',
	aiRejected:
		'Nội dung mô hình viết không qua được bước kiểm tra, nên Elume không hiển thị. Không trừ điểm.',
	aiNoService: 'Lần này dịch vụ AI không phản hồi, nên không có phần giải thích. Không trừ điểm.',
	aiRefused: 'Dịch vụ AI tạm thời từ chối yêu cầu, nên không có phần giải thích. Không trừ điểm.',
	aiBroken: 'Không hiển thị được phần giải thích của AI; báo cáo vẫn giữ nguyên.',
	explainLink: 'Giải thích dễ hiểu',
	notHappening: 'điều yêu cầu định làm; trong lần mô phỏng này, điều đó không xảy ra',
	same: 'thành công, như trên',
	recorded: 'đã ghi lại',
	example: 'ví dụ',
	chainTag: { chosen: 'đã chọn', link: 'từ liên kết', recorded: 'đã ghi lại' },
	changeNetwork: 'Đổi mạng',
	chainClaim: 'Tên mạng là tuyên bố của một danh mục mạng'
} satisfies OverviewTemplates;

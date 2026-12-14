/**
 * Lời của thẻ về một giao dịch đã vào khối, bằng tiếng Việt (mẫu câu: `mined-card.ts` gắn
 * chúng). `{status|…}` là từ trạng thái giữa câu (“đã thành công”). Tệp của người viết bản
 * tiếng Việt.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_VI = {
	status: {
		Succeeded: 'Thành công',
		Failed: 'Thất bại',
		Pending: 'Chưa vào khối',
		NotRead: 'Chưa đọc được biên nhận'
	},
	fee: 'phí {fee}',
	moment: {
		before: 'trên trạng thái ngay trước khi giao dịch vào khối',
		blockStart: 'trên trạng thái đầu khối {block} (chưa áp dụng {n} giao dịch đứng trước nó)',
		unread: 'không đọc được trạng thái ngay trước giao dịch',
		now: 'trên trạng thái mới nhất (khối {block})'
	},
	preface:
		'Giao dịch đã vào khối {block} ({status|Succeeded:thành công|Failed:thất bại|Pending:chưa vào khối|NotRead:chưa đọc được biên nhận}); nonce {nonce} đã được dùng, nên không gửi lại nguyên như cũ được, và một lệnh gọi lặp lại có thể thất bại.',
	rerun: {
		matches: 'khớp với kết quả trên chuỗi',
		matchesGasNotCompared: 'khớp với kết quả trên chuỗi (chưa so sánh gas)',
		notReproduced:
			'Lần chạy lại không lặp lại đúng kết quả trên chuỗi: các thay đổi ở trên là của lần chạy lại, và có thể khác với những gì đã xảy ra',
		gasDiffers:
			'Gas khác với gas trên chuỗi: ở đây {run}, trên chuỗi {chain}; lần chạy lại không khớp hoàn toàn',
		blockStart:
			'Không chạy trên trạng thái ngay trước giao dịch: kết quả có thể khác với những gì đã xảy ra trên chuỗi',
		notCompared: 'Chưa so sánh với kết quả trên chuỗi',
		original:
			'giao dịch gốc {status|Succeeded:thành công|Failed:thất bại|Pending:chưa vào khối|NotRead:chưa đọc được biên nhận} trên chuỗi'
	},
	receiptDetails: 'Chi tiết biên nhận'
} satisfies MinedCardTemplates;

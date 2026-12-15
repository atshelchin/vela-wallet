/**
 * Một nhận định chung được trả lời bằng một dữ kiện có kiểu, theo cách trang tiếng Việt nói.
 * Tệp của người viết bản tiếng Việt (docs/locales.md).
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_VI = {
	plainTransfer: {
		noCode:
			'Không có calldata, nên giao dịch không gọi đích danh hàm nào. Người nhận không có mã tại khối đã đọc (đây là một tài khoản thường): khi nhận, không có mã nào chạy.',
		contract:
			'Không có calldata, nên giao dịch không gọi đích danh hàm nào. Người nhận là một hợp đồng: khi nhận, mã receive hoặc fallback của hợp đồng vẫn chạy; Elume chưa kiểm tra mã đó.',
		unknown:
			'Không có calldata, nên giao dịch không gọi đích danh hàm nào. Nếu người nhận là một hợp đồng, mã receive hoặc fallback của nó vẫn chạy; Elume chưa kiểm tra điều này.'
	}
} satisfies AnsweredText;

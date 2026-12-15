/**
 * Một đối số được đọc như một số lượng (bước ① và thẻ): số lượng theo đơn vị gốc, và lý do đọc
 * như vậy. Tệp của người viết bản tiếng Việt (docs/locales.md).
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_VI = {
	raw: '{n}{at|true: của token tại địa chỉ {token}|false:}; chưa xác định được số chữ số thập phân',
	because: {
		out: 'lần chạy đã chuyển đúng số token này ra khỏi tài khoản {@who|signer:của bạn|observer:của người gửi}',
		in: 'lần chạy đã chuyển đúng số token này vào tài khoản {@who|signer:của bạn|observer:của người gửi}',
		least: 'đối chiếu với số mà lần chạy đã nhận được (đối số về số nhận tối thiểu)'
	}
} satisfies InferredText;

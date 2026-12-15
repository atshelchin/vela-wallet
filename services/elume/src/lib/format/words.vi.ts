/**
 * Từ tiếng Việt của các bộ định dạng dùng chung (`gist-amount.ts`, `integer.ts`): lời đi kèm một
 * số lượng và độ dài của một số nguyên dài, dưới dạng mẫu câu (`#lib/locale/text/template.ts`).
 * Số lượng là con số và ký hiệu, không viết tắt (nghìn, triệu, tỷ, k): “ít nhất 1.000 USDT”,
 * “khoảng 0,5 ETH”. “Ít nhất” và “tối đa” không bao giờ đổi chỗ cho nhau; “không giới hạn” nói về
 * số lượng, không nói về thời hạn.
 */
import type { FormatWords } from './words.ts';

export const FORMAT_VI = {
	amount: {
		unlimited: 'không giới hạn',
		raw: '{n} (đơn vị gốc)',
		near: 'khoảng {n}',
		atLeast: 'ít nhất {n}',
		atMost: 'tối đa {n}',
		increase: 'thêm {n}'
	},
	longInteger: '{ty} · {n} chữ số'
} satisfies FormatWords;

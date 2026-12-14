/**
 * Vietnamese: nothing attaches to a value. A slot is followed by a space or punctuation, never by
 * a letter (“{n}k”, “{token}s”); a head noun goes before the value instead (“hợp đồng {x}”,
 * “token {x}”, “mạng {x}”).
 *
 * The verdicts are statements that the request is safe, legitimate, dangerous or a scam, advice to
 * sign or not, reassurance and promises (docs/locales/style/vi.md §6–§7). A third party's flag shown
 * as its words (“GoPlus cho biết: liên quan đến hoạt động phishing”, “đã tạo 2 hợp đồng độc hại”)
 * is that party's claim, as in English; saying that something *is* phishing, malicious or fake is a
 * verdict. Elume's own denials (“Elume không cho bạn biết có nên ký hay không”, “không có nghĩa là
 * yêu cầu này an toàn”) are taken out first.
 *
 * The same list holds the words the style guide forbids in any of Elume's strings, since the gate
 * runs it over every one of them: gambling and bait words (“đặt cược” for stake, “điểm thưởng” for
 * points), investment framing, the pejorative or wrong crypto words, the approval words that also
 * mean confirming a transaction, the bank's “quý khách”, the “new” tone placement (“hoá”, “uỷ”: the
 * locale writes “hóa”, “ủy”, and NFC does not unify the two), the “i” spellings (“kí”, “lí do”), a
 * capitalised “Bạn” mid-sentence, and any decomposed (non-NFC) text: Vietnamese in NFC has no
 * combining mark, so one is a string typed in decomposed form.
 */
import type { LocaleRules } from './types.ts';

/** Not inside a longer word (JS `\b` is ASCII-only). */
const W = '(?<![\\p{L}\\p{N}])';
const E = '(?![\\p{L}\\p{N}])';
const word = (alternatives: string) => new RegExp(`${W}(?:${alternatives})${E}`, 'iu');

export const RULES_VI: LocaleRules = {
	suffixAfterSlot: /^\p{L}/u,
	prefixBeforeSlot: null,
	verdicts: [
		// "safe / unsafe", "dangerous", "harmless", "legitimate", "trustworthy".
		word(
			'(?:không |chưa |kém )?an toàn|nguy hiểm|vô hại|hợp pháp|đáng tin(?: cậy)?|uy tín|đáng ngờ|khả nghi'
		),
		// A scam, fraud, a drainer (slang labels: never Elume's own word).
		word('lừa đảo|lừa gạt|lùa gà|rug ?pull'),
		// “scam” as a word, not inside a name (the repository scamsniffer/scam-database).
		/(?<![\p{L}\p{N}/_.-])scam(?![\p{L}\p{N}/_.-])/iu,
		// Saying that something is phishing, malicious, fake or a trap (a third party's flag name,
		// “liên quan đến hoạt động phishing” after “GoPlus cho biết:”, is that party's claim).
		word(
			'(?:là|có vẻ là|có thể là|đúng là|chắc chắn là|rõ ràng là|thực chất là)(?: một)? (?:phishing|độc hại|giả mạo|cái bẫy|bẫy|drainer)'
		),
		// Advice: sign / do not sign, should, we recommend or advise.
		word(
			'(?:không )?nên (?:ký|gửi|thu hồi|cấp quyền|tránh|dừng|tiếp tục|xác nhận)|bạn (?:không )?nên|đừng (?:ký|gửi|cấp quyền|lo)|hãy yên tâm|khuyên|khuyến nghị|khuyến cáo|đề nghị bạn'
		),
		// Reassurance and promises.
		word(
			'yên tâm|không sao(?! chép| lưu)(?: cả)?|không có (?:gì|vấn đề gì) (?:phải|đáng) (?:lo|ngại)|không có vấn đề gì|không vấn đề gì|không có rủi ro|không rủi ro|rủi ro cao|ít rủi ro|đảm bảo|bảo đảm|cam kết|chính xác 100|tuyệt đối'
		),
		// Gambling and bait words: stake is “staking”, points are “điểm” (docs/locales/style/vi.md §6).
		word(
			'đặt cược|cá cược|cờ bạc|đánh bạc|đỏ đen|nhà cái|kèo|điểm thưởng|chơi coin|ký gửi|đặt cọc'
		),
		// Investment framing, and crypto words with the wrong meaning or baggage.
		word(
			'đầu tư|lợi nhuận|sinh lời|thu nhập thụ động|tiền ảo|tiền điện tử|mã thông báo|chỉ mang tính(?: chất)? tham khảo'
		),
		// Approval words that also mean confirming the transaction: approve is “cấp quyền”.
		word('phê duyệt|chấp thuận'),
		// The bank's form of address, the chatty “mình”-free register.
		word('quý khách(?: hàng)?'),
		// The “new” tone placement on an open syllable (hoá, hoà, khoẻ, uỷ, thuỷ; “quý” is right).
		/(?<![qQ])[uU][ýỳỷỹỵÝỲỶỸỴ](?![\p{L}\p{N}])|[oO][áàảãạÁÀẢÃẠéèẻẽẹÉÈẺẼẸ](?![\p{L}\p{N}])/u,
		// The “i” spellings: the locale writes ký, kỹ, lý.
		word('kí|kĩ|lí do|lí thuyết|quản lí|xử lí'),
		// “Bạn” is not a courtesy capital: lowercase mid-sentence.
		/(?<=[\p{Ll}\p{N},;] )Bạn/u,
		// Decomposed text (Unikey “Unicode tổ hợp”, macOS file names): NFC Vietnamese has no
		// combining mark.
		/[̀-ͯ]/u
	],
	disclaimers: [
		// “Elume không cho bạn biết có nên ký hay không”, “không có nghĩa là … an toàn”,
		// “không phải là kết luận rằng …”, “không đánh giá … có an toàn hay không”.
		/(?<![\p{L}\p{N}])(?:không|chẳng|chưa) (?:cho (?:bạn )?biết|có nghĩa(?: là)?|nói (?:lên |rằng )?|khẳng định|phải là|phải|đánh giá|kết luận|xét|nhận định|đưa ra)[^.!?;]*/giu,
		// “… hay không” questions Elume leaves to the reader: “có nên ký hay không”.
		/(?<![\p{L}\p{N}])có (?:nên|an toàn)[^.!?;]* hay không/giu
	]
};

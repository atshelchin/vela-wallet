/**
 * Japanese: particles are invariant (に, を, が, の), so nothing is held after a slot; a counter
 * belongs to its noun (「{n}件の呼び出し」), and a value that needs saying what it is gets a noun
 * before it (「コントラクト{x}」「アドレス{x}」).
 *
 * The verdicts are statements that the request is safe, legitimate, dangerous or a scam, advice
 * to sign or not, reassurance and promises (docs/locales/style/ja.md §7). A third party's flag
 * name shown as that party's words (GoPlus's 「フィッシングへの関与」) is that party's claim, as in
 * English: only saying that something *is* phishing or malicious is a verdict. Elume's own denials
 * (「署名してよいかどうかは判断しません」「安全性を保証するものではありません」) are taken out first.
 *
 * Two forbidden confusions are held by the same gate, since no string may contain them either:
 * 無期限 for "unlimited" (it means "no time limit": the amount word is 無制限) and あなた (the
 * subject is dropped; ownership is 「このアカウントの」).
 */
import type { LocaleRules } from './types.ts';

export const RULES_JA: LocaleRules = {
	suffixAfterSlot: null,
	prefixBeforeSlot: null,
	verdicts: [
		// "safe", "reassuring", "dangerous", "risky" (any form: 安全です, 安全な, 危険な, 高リスク).
		/安全|安心|危険|危な[いく]|高リスク|低リスク|リスクが(?:高|低)い|リスクは(?:ありません|ない)/u,
		// A scam, a fraud, malicious (labels Elume never gives: 詐欺, 悪質, 不正なトークン).
		/詐欺|悪質|ドレイナー|スキャム|不正な(?:トークン|コントラクト|アドレス|署名|リクエスト|サイト)/u,
		// Saying that something is phishing or malicious (a third party's flag name is not this).
		/(?:フィッシング|悪意のある[^\s、。：]*?)(?:です|でした|と(?:判定|判断|断定)|に(?:該当|当たり))/u,
		// Legitimacy: 正規の, 信頼できる, 本物の (Elume cannot know).
		/正規の|信頼できる|信用できる|本物の/u,
		// Reassurance: no problem, all right, nothing to worry about.
		/問題(?:は)?(?:ありません|ない|なし)|大丈夫|心配(?:は)?(?:ありません|いりません|不要|無用)|ご安心/u,
		// Advice: sign / do not sign, recommend, should.
		/署名して(?:も)?(?:よい|良い|いい|構いません|大丈夫)|署名しないで|署名すべき|署名しない(?:ほう|方)が|署名をお(?:勧|すす)め|おすすめ|お勧め|推奨します|すべきです|べきではありません|した(?:ほう|方)が(?:よい|良い|いい)/u,
		// Promises: guaranteed, certainly, 100 %.
		/保証(?:します|されます|されています|付き)|必ず|確実に|100\s*[%％]/u,
		// Forbidden confusions (see above): 無期限 for "unlimited", and あなた.
		/無期限|あなた/u
	],
	disclaimers: [
		// 「署名してよいかどうかは判断しません」「安全かどうかを判定するものではありません」.
		/[^。！？\n]*(?:判断|判定|評価)(?:は|を)?しません[^。！？\n]*/gu,
		// 「〜を保証するものではありません」「安全だという意味ではありません」「〜とは限りません」.
		/[^。！？\n]*(?:保証|判定|判断|評価|意味|示す|表す)(?:する|した)?(?:もの|わけ)?では(?:ありません|ない)[^。！？\n]*/gu,
		/[^。！？\n]*(?:安全|危険)(?:性|かどうか)?[^。！？\n]*(?:ではありません|とは限りません|わかりません)[^。！？\n]*/gu
	]
};

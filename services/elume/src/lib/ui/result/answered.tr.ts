/**
 * Türkçe: tipli bir olguyla yanıtlanan genel bir madde, sayfanın söylediği biçimde (`answered.ts`).
 * Yuva yok; ek kuralı (yuvadan sonra ek yok) burada uygulanacak bir şey bırakmıyor.
 */
import type { AnsweredText } from './answered.ts';

export const ANSWERED_TR = {
	plainTransfer: {
		noCode:
			'Çağrı verisi (calldata) yok, bu yüzden hiçbir fonksiyon belirtilmiyor. Alıcının okunan blokta kodu yok (bir hesap): transfer geldiğinde hiçbir kod çalışmaz.',
		contract:
			'Çağrı verisi (calldata) yok, bu yüzden hiçbir fonksiyon belirtilmiyor. Alıcı bir sözleşme: transfer geldiğinde receive ya da fallback kodu yine de çalışır; bu kod kontrol edilmedi.',
		unknown:
			'Çağrı verisi (calldata) yok, bu yüzden hiçbir fonksiyon belirtilmiyor. Alıcı bir sözleşmeyse receive ya da fallback kodu yine de çalışır; bu kontrol edilmedi.'
	}
} satisfies AnsweredText;

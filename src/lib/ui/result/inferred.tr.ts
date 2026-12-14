/**
 * Türkçe: tutar olarak okunan bir argüman (adım ① ve kart): ham birimdeki tutar ve neden böyle
 * okunduğu (`inferred.ts`). Bir yuvadan sonra ek yok: token adresi "{token} adresindeki" ile gelir.
 */
import type { InferredText } from './inferred.ts';

export const INFERRED_TR = {
	raw: '{n} ham birim{at|true: ({token} adresindeki token)|false:}; ondalık basamak sayısı belirlenemedi',
	because: {
		out: 'çalıştırmada o tokendan tam bu miktar {@who|signer:hesabınızdan|observer:gönderenin hesabından} çıktı',
		in: 'çalıştırmada o tokendan tam bu miktar {@who|signer:hesabınıza|observer:gönderenin hesabına} geldi',
		least: 'çalıştırmada alınan token cinsinden okundu (alınacak en az tutar argümanı)'
	}
} satisfies InferredText;

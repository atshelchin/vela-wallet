/**
 * Türkçe: bloğa eklenmiş bir işlem hakkında sayfanın kendi sözleri (`mined.ts`).
 */
import type { MinedWords } from './mined.ts';

export const MINED_TR = {
	onChain: 'Zincirde',
	moment: 'Okunan an',
	before: 'Bloğa eklenmeden hemen önce',
	now: 'Şimdi gönderilirse',
	switchLabel: 'Yeniden çalıştırmanın okuduğu an',
	lookup: 'Hash’i ile aranan bir işlem',
	choose: 'Aranacak ağı seçin',
	switchExplain:
		'Elume bu işlemi açıklamak için yeniden çalıştırır: “Bloğa eklenmeden hemen önce” işlemi zincirin o anki durumunda tekrar yürütür; “Şimdi gönderilirse” işlemi zincirin bugünkü durumunda dener.',
	nextStep:
		'Bu hesabın bugün hâlâ neye izin verdiğini görmek ya da bir harcama iznini geri almak için adresini cüzdanınızdaki harcama izinleri listesinde veya bir blok gezgininin token harcama izinleri sayfasında arayın.',
	recordedCase: 'Elume bu işlemden oluşturulmuş, kaydedilmiş bir vakayı saklıyor.',
	openCase: 'Vakayı aç'
} satisfies MinedWords;

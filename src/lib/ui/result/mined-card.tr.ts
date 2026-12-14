/**
 * Türkçe: bloğa eklenmiş bir işlem için kartın kendi sözleri (`mined-card.ts` bağlar). Bir yuvadan
 * sonra ek yok: blok numarası "{block} numaralı blok", nonce "nonce’u ({nonce})" ile gelir.
 */
import type { MinedCardTemplates } from './mined-card.ts';

export const MINED_CARD_TR = {
	status: {
		Succeeded: 'Başarılı',
		Failed: 'Başarısız',
		Pending: 'Henüz bloğa eklenmedi',
		NotRead: 'Makbuz okunamadı'
	},
	fee: 'ağ ücreti: {fee}',
	moment: {
		before: 'bloğa eklenmeden hemen önceki durumda',
		blockStart:
			'{block} numaralı bloğun başındaki durumda (bu işlemden önce bloktaki {n} işlem uygulanmadan)',
		unread: 'bloğa eklenmeden hemen önceki durum okunamadı',
		now: 'en son durumda (blok {block})'
	},
	preface:
		'Bu işlem {block} numaralı bloğa zaten eklendi ({status|Succeeded:başarılı|Failed:başarısız|Pending:henüz bloğa eklenmedi|NotRead:makbuz okunamadı}); nonce’u ({nonce}) kullanıldığı için aynı hâliyle yeniden gönderilemez ve tekrarlanan bir çağrı başarısız olabilir.',
	rerun: {
		matches: 'zincirdeki sonuçla aynı',
		matchesGasNotCompared: 'zincirdeki sonuçla aynı (gaz karşılaştırılmadı)',
		notReproduced:
			'Yeniden çalıştırma zincirdeki sonucu yeniden üretmiyor: yukarıdaki değişiklikler yeniden çalıştırmaya ait ve gerçekte olandan farklı olabilir',
		gasDiffers:
			'Gaz zincirdekinden farklı: burada {run}, zincirde {chain}; yeniden çalıştırma birebir değil',
		blockStart:
			'İşlemden hemen önceki durumda çalıştırılmadı: sonuç zincirdekinden farklı olabilir',
		notCompared: 'Zincirdeki sonuçla karşılaştırılmadı',
		original:
			'{status|Succeeded:özgün işlem zincirde başarılı oldu|Failed:özgün işlem zincirde başarısız oldu|Pending:özgün işlem henüz bloğa eklenmedi|NotRead:özgün işlemin makbuzu okunamadı}'
	},
	receiptDetails: 'Makbuz ayrıntıları'
} satisfies MinedCardTemplates;

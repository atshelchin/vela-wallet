/** The account page's client rows, Türkçe (the shape is en.ts's). */
import type { ClientsStrings } from './en.ts';

export const clientsTr = {
	title: 'Oturum açmış uygulamalar',
	lede: 'Sizin adınıza Elume’dan açıklama isteyen uygulamalar. Puanlarınızı kullanırlar; satın alamaz, hiçbir şeyi değiştiremezler.',
	none: 'Oturum açmış uygulama yok.',
	app: 'Uygulama',
	firstUsed: 'İlk kullanım',
	lastUsed: 'Son kullanım',
	remove: 'Kaldır',
	removing: 'Kaldırılıyor…',
	removed: (label: string) => `${label} kaldırıldı: yeniden oturum açması gerekir.`
} satisfies ClientsStrings;

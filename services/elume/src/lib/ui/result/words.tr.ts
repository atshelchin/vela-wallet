/**
 * Türkçe: genel bakışın sabit sözleri (`words.ts` bağlar). Satır adları ve dayanak türleri
 * sözlükteki sabit adlardır. Bir yuvadan sonra ek yok: sözleşme "{contract} sözleşmesinin", model
 * özne olarak ("{model} yazdı") gelir; Elume’ye ek gelmez.
 */
import type { OverviewTemplates } from './words.ts';

export const OVERVIEW_TR = {
	what: '{@who|signer:İmzaladığınız içerik|observer:Bu işlemin istedikleri}',
	now: '{@who|signer:Simülasyon|observer:Yeniden çalıştırma sonucu}',
	later: '{@who|signer:İmzadan sonra|observer:İşlemden sonra}',
	grade: { fact: 'Olgu', simulation: 'Simülasyon', claim: 'Beyan', interpretation: 'Çıkarım' },
	offChain: 'İmzanın kendisi zincirde hiçbir şeyi değiştirmez',
	ai: 'Yapay zekâ açıklaması',
	aiUnbacked: 'karşılaştırılabileceği bir çalıştırma sonucu yok',
	aiRunning: 'Açıklanıyor…',
	aiRunningFor: 'Açıklanıyor… {s} sn',
	aiEnglish: 'Orijinal (İngilizce)',
	aiUnverified: 'Bu kez hiçbir açıklama doğrulanamadı; puan kullanılmadı.',
	aiNothingToAdd:
		'Kart ve adımlar her şeyi zaten söylüyor; yapay zekânın burada ekleyeceği bir şey yok. Puan kullanılmadı.',
	aiNoCode:
		'Bu istek hiçbir sözleşmeyi çağırmıyor; yapay zekânın okuyacağı bir kod ve ekleyeceği bir şey yok. Puan kullanılmadı.',
	aiNoTopic:
		'Kart ve adımlar her şeyi zaten söylüyor; yapay zekânın burada ekleyeceği bir şey yok. Puan kullanılmadı.',
	aiNoSource:
		'{contract} sözleşmesinin kaynak kodu elde edilemiyor; bu yüzden yapay zekânın kontrol edebileceği bir kod yok ve bir şey eklemiyor. Puan kullanılmadı.',
	aiPlain: 'Sade bir dille',
	aiFromSource: 'Kaynak koddan',
	aiSupplementNone: {
		no_source:
			'{contract} sözleşmesinin kaynak kodu elde edilemiyor; bu yüzden ondan bir şey eklenmedi.',
		nothing_new: 'Yapay zekâ kaynak kodu okudu ve kartın söylemediği bir şey bulmadı.'
	},
	aiDisclaimer: 'Bunu yapay zekâ yazdı; hatalı olabilir. Kartı esas alın.',
	aiBasis: 'Dayanak',
	aiBasisKind: { card: 'Kart', simulation: 'Simülasyon', source: 'Kaynak kodu' },
	aiBasisCall: 'Çağrı {k}',
	aiBasisColon: ': ',
	aiBasisFoot: 'Bunu {model} yazdı; her ifadeyi ikinci bir model ve bir dizi kural kontrol etti.',
	aiAgain: '{free|true:Yeniden açıkla|false:Yeniden açıkla · {n} puan}',
	aiAgainTitle:
		'Açıklamayı yeniden hazırlar ve bunun yerine yenisini koyar; puan yalnızca yeni bir açıklama hazırlanırsa kullanılır.',
	aiExhausted:
		'Bugün bu istek için bir açıklama hazırlanamadı; yarın yeniden deneyebilirsiniz. Puan kullanılmadı.',
	aiConflict: 'Yapay zekânın kaynak kodda okuduğu, kartın çıkarımından farklı.',
	aiConflictCard: 'Yukarıdaki satır, yapay zekânın kaynak koddan okuduğudur; kartın çıkarımı şu:',
	aiNothingNew:
		'Yapay zekâ okudu ve kartla adımların ötesinde ekleyecek bir şey bulmadı. Puan kullanılmadı.',
	aiRejected: 'Modelin yazdığı kontrolden geçmedi, bu yüzden gösterilmiyor. Puan kullanılmadı.',
	aiNoService:
		'Yapay zekâ hizmeti bu kez yanıt vermedi, bu yüzden açıklama yok. Puan kullanılmadı.',
	aiRefused:
		'Yapay zekâ hizmeti isteği şimdilik reddetti, bu yüzden açıklama yok. Puan kullanılmadı.',
	aiBroken: 'Yapay zekâ açıklaması gösterilemedi; rapor bundan etkilenmez.',
	explainLink: 'Sade bir dille açıkla',
	notHappening: 'isteğin yapmaya çalıştığı; bu simülasyonda gerçekleşmiyor',
	same: 'başarılı, yukarıdaki gibi',
	recorded: 'kayıttan',
	example: 'örnek',
	chainTag: { chosen: 'seçilen', link: 'bağlantıdan', recorded: 'kayıttan' },
	changeNetwork: 'Ağı değiştir',
	chainClaim: 'Ağın adı bir zincir dizininin beyanı'
} satisfies OverviewTemplates;

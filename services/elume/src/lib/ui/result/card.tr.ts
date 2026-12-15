/**
 * Türkçe: kartın sözleri (`card.ts` bağlar). Kart başlıkları, satır adları ve roller sözlükteki
 * sabit adlardır; başlıklar adlaşmış biçimdedir, emir kipi yok.
 *
 * Bir yuvadan sonra ek yok: adres "{x} adresinin / adresine", sözleşme "{contract} sözleşmesinin",
 * zaman "{time} tarihine kadar", sayıdan sonra ad tekil ("{n} ödeme"). `whose` bir ad öbeğidir
 * ("Safe hesabında {slot}", "{short} adresinde {slot}"): `{slot}` Elume tablosundaki bir sözcüktür ve
 * ona da ek gelmez, bu yüzden `change.*` onu yalın halde özne alır ve fiil sonda gelir
 * ("… eşik değişir: 2 → 3", "… sahipler: 0x… eklenir"). `delegationStays` ve `signerDelegated`
 * adres çipinin iki yanına bölünmüş cümlelerdir: ikinci parça bir ad ile başlar
 * (" adresinin kodunu çalıştırır").
 */
import type { CardTemplates } from './card.ts';

export const CARD_TR = {
	titleAs: {
		RunCodeAs: '{safe|true:Safe adına kod çalıştırılması|false:O hesap adına kod çalıştırılması}',
		CallAs: '{safe|true:Safe adına çağrı|false:O hesap adına çağrı}'
	},
	payments: '{n} ödeme',
	total: 'toplam',
	gives: '{some|true:Verilen {n} kalem:|false:Verilenler:}',
	gets: 'Karşılığında alınan',
	moreGroups: '{tokens|true:+{n} tane daha|false:+{n} koleksiyon daha}',
	details: 'ayrıntı',
	less: 'daha az',
	whose:
		'{whose|safe:Safe hesabında {slot}|you:{@who|signer:Hesabınızda {slot}|observer:Gönderenin hesabında {slot}}|other:{short} adresinde {slot}}',
	byEvent: 'Sözleşmenin yaydığı olaya göre: ',
	agrees: 'Yukarıdaki “İçerik” satırıyla aynı',
	agreesLead: 'Çalıştırma, ilk satırın söylediğini gösteriyor',
	deadlinePassed: 'bu zaman çoktan geçti',
	signInNoExpiry:
		'mesaj bir geçerlilik sonu belirtmiyor: mesajdaki hiçbir şey bu cüzdanla girişi sona erdirmiyor',
	otherLoses: 'Yeniden çalıştırmada kaybedilenler ({account}):',
	notExecuted: 'Belirlenemedi: bu çağrı çalıştırılmadı (bkz. Adım ②)',
	cannotSend:
		'Bu hâliyle bir düğüm bu işlemi çalıştırmadan önce reddediyor: işlem gönderilemez ve ağ ücreti de ödenmez.',
	walletAmount: 'Tutar',
	walletToken: 'Token sözleşmesi',
	messageFrame: 'İmzalanacak mesaj, isteğin yazdığı biçimiyle (bu metni Elume yazmadı):',
	hiddenChars:
		'Bu mesajda gizli ya da yazı yönünü değiştiren karakterler var; aşağıda \\u… kaçış dizileri olarak gösteriliyor.',
	signInDomain:
		'site adı yalnızca mesajın yazdığı addır: Elume isteği hangi sitenin yaptığını göremez (cüzdanınız görebilir)',
	failsReason: 'Başarısız: sözleşmenin belirttiği neden',
	argCount: '{n} argüman ›',
	// Boşlukla: değişiklik, değerleriyle birlikte tek bir metin olarak okunur; fiil sonda.
	change: {
		add: ': {value} eklenir',
		remove: ': {value} çıkarılır',
		grant: ': {value} adresine verilir',
		revoke: ': {value} adresinden geri alınır',
		change: {
			both: ' değişir: {before} → {after}',
			after: ' {after} olur',
			before: ' artık {before} değil',
			none: ' değişir'
		},
		transfer: {
			both: ' {before} adresinden {after} adresine geçer',
			after: ' {after} adresine geçer',
			before: ' artık {before} adresine ait değil',
			none: ' el değiştirir'
		}
	},
	delegate: 'Yetki devredilen',
	moreTokens: '+{n} token daha',
	moreMembers: '{n} tane daha',
	balanceUnread: '{token} bakiyesi okunamadı',
	notObserved: 'çalıştırmada görülmedi',
	observed: 'çalıştırma {amount} gösteriyor',
	firstSeen: 'ilk kez {n} blok önce görüldü · oluşturma işlemi bulunamadı',
	title: {
		AuthorizeTransfer: 'İmzalı transfer',
		CancelAuthorization: 'İmzalı transfer iptali',
		SignForContract: 'Sözleşme için imza',
		ApproveSafeMessage: 'Safe mesajı onayı',
		AllowUnlimited: 'Harcama izni',
		AllowUpTo: 'Harcama izni',
		AllowAll: 'Tüm bakiye için izin',
		AllowOnce: 'Tek seferlik izin',
		AllowMany: 'Harcama izni',
		AllowManyUnlimited: 'Harcama izni',
		Revoke: 'İznin geri alınması',
		SendAsset: 'Gönderim',
		SendMany: 'Gönderim',
		ReceiveAsset: 'Gelen transfer',
		Swap: 'Takas',
		Order: 'Emir',
		OrderMany: 'Emir',
		HandControl: 'Kontrolün devri',
		NameDelegate: 'Vekil ataması',
		DelegateAccount: 'Hesap için yetki devri',
		RunCodeAs:
			'{@who|signer:Hesabınız adına kod çalıştırılması|observer:Gönderen adına kod çalıştırılması}',
		CallAs: '{@who|signer:Hesabınız adına çağrı|observer:Gönderen adına çağrı}',
		CallFunction: 'Sözleşme çağrısı',
		CallUnknown: 'Sözleşme çağrısı',
		Deploy: 'Sözleşme oluşturulması',
		SignIn: 'Cüzdanla giriş',
		SignMessage: 'Mesaj imzası',
		SignRawHash: 'Ham hash imzası',
		Hook: 'Hook',
		Unclear: 'Sınıflandırılmadı',
		DescribedCall: 'Sözleşme çağrısı'
	},
	unlimited: 'sınırsız',
	labels: {
		content: 'İçerik',
		party: 'Karşı taraf',
		sim: '{@who|signer:Simülasyon|observer:Yeniden çalıştırma sonucu}',
		later: '{@who|signer:İmzadan sonra|observer:İşlemden sonra}'
	},
	role: {
		Spender: 'Harcayan',
		Operator: 'Operatör',
		Recipient: 'Alıcı',
		Via: 'Aracı',
		Site: 'Site',
		contract: 'Sözleşme',
		to: 'Hedef'
	},
	sender: { signer: '{@who|signer:İmzalayan|observer:Gönderen}', smartAccount: 'Akıllı hesap' },
	noSender: {
		signer: '{@who|signer:İstekte imzalayan belirtilmiyor|observer:İstekte gönderen belirtilmiyor}',
		smartAccount: 'İstekte akıllı hesap belirtilmiyor'
	},
	unknownCall: 'tanınmayan bir fonksiyon',
	identifying: 'Tanımlanıyor…',
	call: '{fn} çağrısı',
	batchTitle: 'Bu sırayla {n} çağrı',
	callN: 'Çağrı {n}',
	you: '{@who|signer:hesabınız|observer:gönderenin hesabı}',
	expired: 'süresi doldu ({time})',
	neverExpires: 'süresi dolmaz',
	until: '{time} tarihine kadar',
	delegationStays: [
		'Çağrı başarısız oluyor, ama yetki devri yine de yürürlüğe giriyor: hesap bundan sonra',
		' adresinin kodunu çalıştırır',
		'Çağrı başarısız oluyor, ama yetki devri yine de yürürlüğe giriyor: hesap bundan sonra yetkisini devrettiği adresin kodunu çalıştırır'
	],
	callPlain: 'Çağrı',
	authored: 'tanımlama dosyası yayıncısının kendi ifadesi',
	callAccount: '{named|true:Akıllı hesabın {fn} fonksiyonuna çağrı|false:Akıllı hesaba çağrı}',
	claimMark: 'kendi beyanı',
	claimTitle: 'token sözleşmesinin kendi sembolü (symbol() yanıtı), bir listeden değil',
	claimSay:
		'Kendi beyanı: bu sembolü token sözleşmesinin kendisi bildiriyor (symbol() yanıtı); sorgulanan listelerin hiçbirinde bu adres yok. Her sözleşme kendine bu adı verebilir.',
	implementationPoint:
		'Yürütüldüğünde {account} hesabının uygulama sözleşmesi {implementation} adresindeki sözleşme olur: bundan sonra o kod hesap olarak çalışır ve hesabı, içindeki her şeyle birlikte kontrol eder.',
	signerDelegated: [
		'{@who|signer:Hesabınız şu anda|observer:Gönderenin hesabı şu anda}',
		' adresinin kodunu çalıştırıyor (EIP-7702 yetki devri)'
	],
	failFee:
		'{@who|signer:Yine de gönderilirse başarısız olur ve ağ ücreti yine ödenir|observer:Bu çağrıyla gönderilecek yeni bir işlem başarısız olur ve ağ ücreti yine ödenir}',
	lowBitsYou:
		'{@who|signer:siz (bu sayının son 20 baytı adresiniz)|observer:gönderen (bu sayının son 20 baytı gönderenin adresi)}',
	amountPending: 'tutar beklemede: hangi token olduğu ağa bağlı',
	refusedUndetermined:
		'Belirlenemedi: çalıştırma bu isteği reddetti; reddedildiği noktadan sonra çalışan kısım hesaba katılmaz',
	precompile:
		'{address} adresi bir precompile ({name}): orada kod çalışır ve orada hiçbir zaman başka bir sözleşme oluşturulamaz',
	laterNoCodeAt:
		'adresinin bu zincirde, okunan blokta kodu yok. Kodu olmayan bir hesap, anahtarı birinin elindeyse bu izni yine de kullanabilir; bu adreste daha sonra bir sözleşme de oluşturulabilir',
	unresolved: 'birimler belirlenemedi · ham değer {raw}',
	fieldWarning:
		'{kind|Other:tanımlama dosyasının notu: {code}|UnknownAddress:adresin adı çözümlenemedi|UnknownToken:token tanınmadı|UnknownChain:zincir tanınmadı|UnknownEncoding:kodlama tanınmadı|UnknownNftCollection:NFT koleksiyonu tanınmadı|UnknownBlock:blok tanınmadı|other:{raw}}',
	laterNoCode:
		'Bu izinde adı geçen bir adresin bu zincirde, okunan blokta kodu yok. Kodu olmayan bir hesap, anahtarı birinin elindeyse bu izni yine de kullanabilir; bu adreste daha sonra bir sözleşme de oluşturulabilir',
	cleaning: {
		removed: 'gizli ya da yön değiştiren karakterler kaldırıldı: {chars}',
		cut: '{n} karakterlik metin kısaltıldı',
		charSep: ', ',
		sep: '; '
	}
} satisfies CardTemplates;

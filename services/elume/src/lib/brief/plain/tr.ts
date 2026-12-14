/**
 * Çekirdeğin bulgu başlıkları sade bir dille: ne olduğu bir cümle, ne anlama geldiği bir satır
 * (dokununca gösterilir). Yalnızca ne olduğu ve neye imkân verdiği; asla bir değerlendirme ya da
 * tavsiye değil. Dinamik başlıklar CORE_TITLES kalıbıyla (`{}`) anahtarlanır; `v.args` değerleri
 * tutar. Ek kuralı: `${…}` ile eklenen bir değere hiçbir ek gelmez (ne kesme işaretiyle ne de
 * onsuz); ek, değerin ardından gelen Türkçe bir ada eklenir ("… adresindeki kod", "… platformunun")
 * ya da değer bir etiketten sonra iki noktayla verilir.
 */
import type { Catalogue } from './types.ts';

const IMPL: Record<string, string> = {
	'No verified sources':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kod için yayımlanmış, kontrol edilebilir bir kaynak kodu bulunamadı.',
	'Partial match':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kod, yayımlanmış kaynak koduyla eşleşiyor, ama birebir değil.',
	Verified:
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kodun yayımlanmış, kontrol edilebilir kaynak kodu var.',
	'Code on chain not read':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kod bu kez zincirden okunmadı.',
	'The sources do not reproduce the code':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kod, yayımlanmış kaynak kodunun derlenmiş hâliyle eşleşmiyor.',
	'Not verified locally':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kod, tarayıcınızda yeniden kontrol edilmedi.',
	'Not compiled locally':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kodun kaynak kodu, kontrol için tarayıcınızda yeniden derlenmedi.',
	'Sources could not be looked up':
		'Bu proxy sözleşmesinin gerçekte çalıştırdığı kodun kaynak kodu bu kez sorgulanamadı.'
};

export const plainTr: Catalogue = {
	'What the signed authorization does': {
		say: 'Bunu imzalarsanız, yetki devredilen adresin kodu, bu yetkilendirmeyi içeren her işlemde hesabınız olarak çalışabilir.',
		observer:
			'Bu imzayla, yetki devredilen adresin kodu, bu yetkilendirmeyi içeren her işlemde gönderenin hesabı olarak çalışabilir.',
		means:
			'İmzalı yetkilendirmeyi (tuple) elinde tutan herkes, onu herhangi bir hesabın gönderdiği bir EIP-7702 işlemine ekleyebilir. Ardından hesap, yetki devredilen adresin kodunu çalıştırır; başka bir yetkilendirme onun yerini alana kadar bu kod, hesabın tuttuğu her şeyi kontrol eder.'
	},
	"The authorization's nonce is already used": {
		say: 'Bu yetkilendirmenin nonce’u zaten kullanıldı: yetkilendirme yürürlüğe girmeyecek.',
		means:
			'Hesabın nonce’u imzalanan değeri geçti; protokol, nonce’u eşleşmeyen bir yetkilendirmeyi atlar.'
	},
	'The authorization is for a later nonce': {
		say: 'Bu yetkilendirme, hesabın şu anki nonce’undan daha sonraki bir nonce için imzalandı.',
		means:
			'Yetkilendirme ancak hesap ondan önceki nonce’ları kullandıktan sonra yürürlüğe girebilir.'
	},
	"Whether the authorization's nonce is current is not determined": {
		say: 'Bu yetkilendirmenin nonce’unun güncel olup olmadığı belirlenemedi.',
		means:
			'Hesap belli olmadığı için (imzasız bir tuple hesap belirtmez) nonce’u okunamadı; bu yüzden protokolün yetkilendirmeyi uygulayıp uygulamayacağı bilinmiyor.'
	},
	"The signature is another account's": {
		say: 'İmzadan çıkarılan hesap, imzalaması istenen hesap değil.',
		means:
			'Tuple başka bir anahtarla imzalandı: yetki devri belirtilen hesap için değil, o anahtarın hesabı için olur.'
	},
	"The order's zone has no code": {
		say: 'Emrin belirttiği zone adresinde, okunan blokta kod yok.',
		means:
			'Kısıtlı bir emri yalnızca emri veren ya da zone’un izniyle biri gerçekleştirebilir; bu adreste bu izni verecek bir sözleşme kodu yok.'
	},
	"The signature may be checked as a contract's": {
		observerMeans:
			'İmzaları ERC-1271 ile kontrol eden bir doğrulayıcı, gönderenin hesabının çalıştırdığı koda (EIP-7702) sorar; neyi kabul edeceğine o kod karar verir.',
		say: 'Hesabınız devredilmiş bir kod çalıştırıyor; bu yüzden bu imza o kod tarafından doğrulanabilir.',
		observer:
			'Gönderenin hesabı devredilmiş bir kod çalıştırıyor; bu yüzden bu imza o kod tarafından doğrulanabilir.',
		means:
			'İmzaları ERC-1271 ile kontrol eden bir doğrulayıcı, hesabınızın çalıştırdığı koda (EIP-7702) sorar; neyi kabul edeceğine o kod karar verir.'
	},
	// Kör test 4 (çekirdek): toplu iznin bir kaleminin kendi süresi, başka zincir, toplu çağrıda DELEGATECALL, giriş.
	'An allowance has already expired': {
		say: 'Bu imzadaki harcama izinlerinden birinin süresi zaten doldu.',
		means:
			'Toplu izinde her token için ayrı bir geçerlilik sonu var; bunun süresi geçti, bu yüzden yalnızca bu izin artık kullanılamaz. Diğerleri kendi sürelerine göre geçerli.'
	},
	'The typed data is for another chain': {
		say: 'Yapılandırılmış veri, yanında belirtilen zincirden başka bir zinciri belirtiyor.',
		means:
			'İmza, cüzdan hangi zincirde olursa olsun, domain içinde belirtilen zincirde kontrol edilir.'
	},
	'A call in the batch is a DELEGATECALL': {
		say: 'Toplu çağrının içindeki bir çağrı DELEGATECALL.',
		means:
			'O kod Safe’in kendisi olarak çalışır; Safe’in depolaması ve varlıkları üzerinde kontrolü vardır. Hangi adres olduğu Adım ① bölümünde yazılı.'
	},
	'Data may be a hash': {
		say: 'Mesaj 32 bayt: herhangi bir şeyin hash’i olabilir.',
		means:
			'Bir hash’i imzalamak, onun temsil ettiği şeyi (bir işlemi, bir Safe işlemini, bir mesajı) imzalamaktır; 32 bayt bunun ne olduğunu göstermez.'
	},
	'A key appears twice in the typed data': {
		say: 'Yapılandırılmış veride aynı anahtar iki kez geçiyor.',
		means:
			'Farklı programlar bu anahtar için farklı değerler okuyabilir: cüzdanın gösterdiği ile sözleşmenin kontrol ettiği farklı olabilir.'
	},
	'The message holds hidden or direction-changing characters': {
		say: 'Mesajda gizli ya da yazı yönünü değiştiren karakterler var.',
		means:
			'Ekranda görünen metin, imzalanan metinden farklı olabilir; Elume bu karakterleri kaçış dizisi olarak gösterir.'
	},
	'One owner can act alone': {
		say: 'Bundan sonra bu Safe adına işlem yapmak için tek bir sahibin imzası yeter.',
		means: 'Eşik 1: herhangi bir sahip, Safe’in tuttuğu her şeyi tek başına kullanabilir.'
	},
	'What the inner message is': {
		say: 'İç mesajın ne olduğu burada belirlenemiyor.',
		means:
			'Safe mesajının sardığı verinin okunabilir bir biçimi yok: Elume uzunluğunu ve baytlarını gösterir.'
	},
	'The sign-in URI is on another host than its domain': {
		say: 'Giriş mesajındaki URI, mesajın belirttiği alan adından başka bir sunucuda.',
		means:
			'İmzayla açılan oturum, mesajın belirttiği alan adına değil, URI’nin bulunduğu sunucuya aittir.'
	},
	'Sign-in resources on other hosts': {
		say: 'Giriş mesajı, başka sunuculardaki kaynaklar için de yetki veriyor.',
		means:
			'Mesaj, kendi alan adı dışında başka sitelerdeki kaynakları da listeliyor; hangileri olduğu Adım ① bölümünde yazılı.'
	},
	'The sign-in has no expiration time': {
		say: 'Giriş mesajı bir geçerlilik sonu belirtmiyor.',
		means: 'İmzayla açılan oturumun, mesajda belirtilen bir bitiş zamanı yok.'
	},
	'The sign-in expires far in the future': {
		say: 'Bu giriş bir yıl ya da daha uzun süre geçerli kalabilir.',
		means: 'Geçerlilik sonu, düzenlenme zamanından en az bir yıl sonraya denk geliyor.'
	},
	"The sign-in domain is the message's claim": {
		say: 'Giriş mesajında adı geçen site, yalnızca mesajın kendi beyanı.',
		means:
			'Cüzdan bunu, gerçekte istekte bulunan siteyle karşılaştırır. Elume o siteyi göremez; bu yüzden alan adı mesajın beyanıdır.'
	},
	'Called function: no database name fits': {
		say: 'İmza veritabanındaki hiçbir ad bu çağrıya uymuyor.',
		means:
			'Veritabanında bu seçici için adlar var, ama argümanları çağrı verisine uyan bir ad yok: hangi fonksiyon olduğu belirlenemedi.'
	},
	'On a block list': {
		say: 'Karşı taraf bir kara listede.',
		means:
			'Listenin yayıncısı bu adresi reddedilecek adresler arasında gösteriyor. Bu, listeyle ilgili bir olgu; Elume bir değerlendirme yapmıyor. Hangi liste olduğu Adım ① bölümünde yazılı.'
	},
	"A token's events and its balance differ by rounding": {
		say: 'Token olaylarındaki tutar ile bakiye değişimi arasında yuvarlama farkı var.',
		means:
			'Olayların bildirdiği tutar ile bakiyenin gerçekte değiştiği tutar yaklaşık bir birim farklı; pay (share) tutan bir token yuvarlama yaptığında böyle olur.'
	},
	"A token's events and its balances disagree": {
		say: 'Token olaylarındaki tutar ile bakiye değişimi farklı.',
		means:
			'Token sözleşmesinin kendi olaylarında bildirdiği tutar, bu çalıştırmada bakiyelerin gerçekte değiştiği tutarla aynı değil (pay tutan bir token yuvarlama yaptığında bir birimlik fark olabilir).'
	},
	'The request fails in simulation': {
		say: 'Bu simülasyonda istek başarısız oluyor: sözleşme onu durduruyor ve isteğin yapacağı hiçbir şey gerçekleşmiyor.',
		means:
			'Simülasyon isteği, okuduğu durum üzerinde çalıştırdı; bu durumda çağrı başarısız oluyor (revert). Nedeni, sözleşmenin verdiği hâliyle Adım ② bölümünde yazılı.'
	},
	'The calldata is not encoded canonically': {
		say: 'Çağrı verisi, fonksiyonun okuduğundan fazla ya da olağan dışı yerleştirilmiş baytlar taşıyor.',
		means:
			'Onu çözümleyen bir cüzdan, sözleşmenin çalıştırdığından farklı bir şey gösterebilir. Fonksiyon bu fazla baytları (dolgu, sondaki veri) yok sayar, ama bu baytlar yine de imzalanır.'
	},
	"A router command's input is not encoded canonically": {
		say: 'Yönlendiricinin komutlarından biri fazla ya da olağan dışı yerleştirilmiş baytlar taşıyor.',
		means: 'Cüzdanın bu komut için gösterdiği, yönlendiricinin çalıştırdığından farklı olabilir.'
	},
	'The calldata does not fit the function': {
		say: 'Çağrı verisi, fonksiyonun beklediği yapıda değil.',
		means:
			'Elume argümanları fonksiyonun okuyacağı şekilde okuyamadı; çağrının ne yaptığı belirlenemedi.'
	},
	'No candidate signature fits the calldata': {
		say: 'Bilinen fonksiyon imzalarından hiçbiri bu baytlara uymuyor.',
		means: 'Elume hangi fonksiyonun hangi argümanlarla çağrıldığını belirleyemedi.'
	},
	'More than one signature fits these bytes': {
		say: 'Bu baytlara bilinen birden fazla fonksiyon uyuyor.',
		means: 'Yalnızca baytlara bakarak bunun hangi fonksiyon olduğu anlaşılamaz.'
	},
	'The rendering rests on bytes that do not decode strictly': {
		say: 'Okunabilir açıklama, temiz biçimde çözümlenemeyen baytlara dayanıyor.',
		means: 'Gösterdiği şey, sözleşmenin okuduğuyla tam olarak aynı olmayabilir.'
	},
	'The rendering shows a value the bytes do not hold': {
		say: 'Okunabilir açıklama, imzalanan baytlarda olmayan bir değer gösteriyor.',
		means:
			'Burada Elume tarafından çözümlenen değerler isteğin baytlarından okundu; açıklama ise yazarının beyanı.'
	},
	// Harcama izinleri ve imzalar
	'Grants an allowance': {
		observerMeans:
			'Harcama izni verildikten sonra karşı taraf, izin kapsamındaki tokenları gönderene yeniden sormadan aktarabilir.',
		say: 'Bununla karşı taraf, izni siz geri alana kadar tokenlarınızı harcayabilir.',
		observer:
			'Bununla karşı taraf, gönderen izni geri alana kadar gönderenin tokenlarını harcayabilir.',
		means:
			'Harcama izni verildikten sonra karşı taraf, izin kapsamındaki tokenları size yeniden sormadan aktarabilir.'
	},
	'Grants a token allowance': {
		observerMeans:
			'İzin harcanana ya da gönderen izni geri alana kadar, karşı taraf bu tokenları istediği zaman aktarabilir.',
		say: 'Bununla karşı taraf, tokenlarınızdan belirli bir tutarı harcayabilir.',
		observer: 'Bununla karşı taraf, gönderenin tokenlarından belirli bir tutarı harcayabilir.',
		means:
			'İzin harcanana ya da izni siz geri alana kadar, karşı taraf bu tokenları istediği zaman aktarabilir.'
	},
	'Grants an unlimited token allowance': {
		observerMeans:
			'Sınırsız harcama izni, gönderen izni geri alana kadar, gönderenin hesabına ileride gelecek bu tokenları da kapsar.',
		say: 'Bununla karşı taraf, hesabınızdaki bu tokenları tutar sınırı olmadan harcayabilir.',
		observer:
			'Bununla karşı taraf, gönderenin hesabındaki bu tokenları tutar sınırı olmadan harcayabilir.',
		means:
			'Sınırsız harcama izni, izni siz geri alana kadar, hesabınıza ileride gelecek bu tokenları da kapsar.'
	},
	'Grants an unlimited token allowance by permit': {
		say: 'Bu imzayla karşı taraf, sizden bir işlem gerekmeden bu tokenları tutar sınırı olmadan harcayabilir.',
		observer:
			'Bu imzayla karşı taraf, gönderenden bir işlem gerekmeden bu tokenları tutar sınırı olmadan harcayabilir.',
		means:
			'Böyle bir permit imzasını herkes zincire gönderebilir; gönderildiğinde sınırsız bir harcama izni gibi çalışır.'
	},
	'Grants a Permit2 allowance': {
		observerMeans:
			'İznin belirlediği tutar ve süre içinde karşı taraf, gönderenin tokenlarını gönderene yeniden sormadan Permit2 sözleşmesi üzerinden aktarabilir.',
		say: 'Bununla karşı taraf, tokenlarınızı Permit2 sözleşmesi üzerinden aktarabilir.',
		observer:
			'Bununla karşı taraf, gönderenin tokenlarını Permit2 sözleşmesi üzerinden aktarabilir.',
		means:
			'İznin belirlediği tutar ve süre içinde karşı taraf, tokenlarınızı size yeniden sormadan Permit2 sözleşmesi üzerinden aktarabilir.'
	},
	'Grants an unlimited Permit2 allowance': {
		observerMeans:
			'Gönderenin hesabında bu tokenlardan ne varsa, izin süresi dolana ya da geri alınana kadar Permit2 sözleşmesi üzerinden aktarılabilir.',
		say: 'Bununla karşı taraf, bu tokenları Permit2 sözleşmesi üzerinden tutar sınırı olmadan aktarabilir.',
		means:
			'Hesabınızda bu tokenlardan ne varsa, izin süresi dolana ya da geri alınana kadar Permit2 sözleşmesi üzerinden aktarılabilir.'
	},
	'Unlimited Permit2 allowance': {
		observerMeans:
			'Tutar sınırı yok: gönderenin hesabında bu tokenlardan ne varsa, izin süresi dolana kadar aktarılabilir.',
		say: 'Karşı taraf, hesabınızdaki bu tokenların tamamını Permit2 sözleşmesi üzerinden aktarabilir.',
		observer:
			'Karşı taraf, gönderenin hesabındaki bu tokenların tamamını Permit2 sözleşmesi üzerinden aktarabilir.',
		means:
			'Tutar sınırı yok: hesabınızda bu tokenlardan ne varsa, izin süresi dolana kadar aktarılabilir.'
	},
	'Unlimited allowance': {
		observerMeans: 'Bu izin, gönderen geri alana kadar geçerli kalır.',
		say: 'Karşı taraf, hesabınızdaki bu tokenların tamamını aktarabilir: şimdi olanları da, sonradan gelecekleri de.',
		observer:
			'Karşı taraf, gönderenin hesabındaki bu tokenların tamamını aktarabilir: şimdi olanları da, sonradan gelecekleri de.',
		means: 'Bu izin, siz geri alana kadar geçerli kalır.'
	},
	'The allowance never expires': {
		observerMeans: 'Gönderen geri alana ya da izin harcanana kadar geçerli kalır.',
		say: 'Bu harcama izninin pratikte bir bitiş tarihi yok.',
		means: 'Siz geri alana ya da izin harcanana kadar geçerli kalır.'
	},
	'No practical deadline': {
		say: 'Bu imzanın pratikte bir son geçerlilik zamanı yok.',
		means: 'Kullanılana kadar her an zincire gönderilebilir.'
	},
	'Already expired': {
		say: 'Bu imzanın son geçerlilik zamanı geçti.',
		means:
			'Son geçerlilik zamanı en son bloktan önce; bu yüzden zincir imzayı reddeder ve imza artık kullanılamaz.'
	},
	'The nonce is already used': {
		say: 'Bu imzanın nonce’u zaten kullanıldı.',
		means:
			'Her nonce yalnızca bir kez kullanılabilir. Bu nonce kullanıldı; bu yüzden imza artık yürürlüğe girmez.'
	},
	'Permit2 cannot move this token yet': {
		say: 'Bu token için Permit2 sözleşmesine henüz harcama izni vermediniz; bu yüzden imza bu tokenları şimdilik aktaramaz.',
		observer:
			'Gönderen bu token için Permit2 sözleşmesine henüz harcama izni vermedi; bu yüzden imza bu tokenları şimdilik aktaramaz.',
		means:
			'Bu imza ancak Permit2 sözleşmesine ayrıca harcama izni verildikten sonra kullanılabilir.'
	},
	'The recipient is not signed': {
		say: 'Tokenların sonunda nereye gideceği, imzaladığınız içeriğin parçası değil.',
		observer: 'Tokenların sonunda nereye gideceği, gönderenin imzaladığı içeriğin parçası değil.',
		means: 'Tokenların nereye gideceğini imzayı kullanan kişi seçer.'
	},
	'The spender has no code': {
		say: 'İzin verilen adreste sözleşme kodu yok.',
		means:
			'Bir anahtarla kontrol edilen bir hesap ya da bu zincirde henüz oluşturulmamış bir sözleşme olabilir.'
	},
	'Who the spender is': {
		say: 'Elume harcayanın kim olduğunu aramadı.',
		means: 'Bilinen bir sözleşme mi yoksa birinin hesabı mı olduğu kontrol edilmedi.'
	},
	'What it lets someone do': {
		say: 'İmzayı teslim ettiğinizde, biri bu imzayı kullanarak imzada yazanı yapabilir.',
		observer:
			'Gönderen imzayı teslim ettiğinde, biri bu imzayı kullanarak imzada yazanı yapabilir.',
		means:
			'Kullanılıp kullanılmayacağına ve ne zaman kullanılacağına imzayı elinde tutan karar verir.'
	},
	'Grants a delegate': {
		say: 'Bununla başka bir adres, bir sözleşmenin içinde sizin adınıza işlem yapabilir.',
		observer: 'Bununla başka bir adres, bir sözleşmenin içinde gönderen adına işlem yapabilir.',
		means:
			'Vekilin orada neler yapabileceği (borç alma, varlık çekme, pozisyon aktarma gibi) o sözleşmenin koduna bağlıdır.'
	},
	'Transfers ownership': {
		say: 'Bu, bir sözleşmenin sahipliğini başka bir adrese devreder.',
		means:
			'Yeni sahibin neler yapabileceği (sözleşmeyi yükseltmek, ayarlarını değiştirmek, tuttuklarını aktarmak) sözleşmenin koduna bağlıdır.'
	},
	'Delegates the account (EIP-7702)': {
		say: 'Bu, hesabınızın başka bir sözleşmenin kodunu çalıştırmasını sağlar (EIP-7702).',
		observer:
			'Bu, gönderenin hesabının başka bir sözleşmenin kodunu çalıştırmasını sağlar (EIP-7702).',
		means: 'Ayarlandıktan sonra bu kod, hesabın tuttuğu her şeyi kontrol edebilir.'
	},
	'Delegation assumed': {
		observerMeans:
			'İstek imzalı bir yetki devri içermiyor. Elume bu zincir ve gönderenin sonraki nonce’u için bir yetki devri varsayıyor; farklı bir yetki devri sonucu değiştirir.',
		say: 'Bu kontrol, yetki devrini imzaladığınızı varsayıyor.',
		observer: 'Bu kontrol, gönderenin yetki devrini imzaladığını varsayıyor.',
		means:
			'İstek imzalı bir yetki devri içermiyor. Elume bu zincir ve sonraki nonce’unuz için bir yetki devri varsayıyor; farklı bir yetki devri sonucu değiştirir.'
	},
	'ETH sent to the account afterwards leaves it': {
		say: 'Yetki devrinden sonra hesabınıza gönderilen ETH hesapta kalmıyor: başka bir adrese gidiyor.',
		observer:
			'Yetki devrinden sonra gönderenin hesabına gönderilen ETH hesapta kalmıyor: başka bir adrese gidiyor.',
		means:
			'Simülasyonun gösterdiği bu: hesabın yeni kodu, hesaba gelen her ETH transferini başka yere aktarıyor.'
	},
	'Checked through the delegate': {
		say: 'Burada kontrol edilen, hesabınızın yetki devrettiği kod.',
		observer: 'Burada kontrol edilen, gönderenin hesabının yetki devrettiği kod.',
		means: 'Hesap yetki devrini daha sonra değiştirebilir; burada anlatılan, şu anki durumu.'
	},
	'Domain has no chain ID': {
		say: 'İmzalanan istek bir zincir belirtmiyor.',
		means:
			'Domain içinde zincir kimliği yok. İmzanın başka bir zincirde de kabul edilip edilmeyeceği, onu kontrol eden sözleşmenin zinciri kendisinin ekleyip eklemediğine bağlı; Elume bunu belirlemedi.'
	},
	'Not bound to a chain': {
		say: 'Bu imza başka zincirlerde de kullanılabilir.',
		means: 'Başka bir zincirde aynı sözleşme imzayı kabul ediyorsa, imza orada da geçerlidir.'
	},
	'Whether the token honours this': {
		say: 'Elume bu token sözleşmesinin bu tür imzaları standardın dediği gibi işleyip işlemediğini kontrol etmedi.',
		means: 'Token sözleşmesinin gerçekte ne yaptığı kendi koduna bağlıdır.'
	},
	'Looks like Sign-In with Ethereum (EIP-4361)': {
		say: 'Bu, cüzdanınızla bir siteye giriş yapmak için bir mesaj.',
		observer: 'Bu, gönderenin cüzdanıyla bir siteye giriş yapmak için bir mesaj.',
		means:
			'Elume, mesajda adı geçen sitenin sizden imza isteyen site olup olmadığını kontrol etmedi.',
		observerMeans:
			'Elume, mesajda adı geçen sitenin gönderenden imza isteyen site olup olmadığını kontrol etmedi.'
	},

	// Emirler
	'Part of the proceeds goes to another address': {
		say: 'Emrin ödediklerinin bir kısmı başka bir adrese gidiyor.',
		means: 'Emir, size ödenenin yanı sıra başka birine yapılacak bir ödeme de belirtiyor.',
		observerMeans:
			'Emir, gönderene ödenenin yanı sıra başka birine yapılacak bir ödeme de belirtiyor.'
	},
	'Almost nothing comes back to the offerer': {
		say: 'Bu emirle verilenlerin karşılığında neredeyse hiçbir şey gelmiyor.',
		means: 'Emrin size ödediği toplam çok küçük; emri gerçekleştiren, verdiklerinizi alır.',
		observerMeans:
			'Emrin gönderene ödediği toplam çok küçük; emri gerçekleştiren, gönderenin verdiklerini alır.'
	},
	'What comes back to the offerer': {
		say: 'Bu emir, verdiğinizin karşılığında ne alacağınızı belirtiyor; fiyatlar burada bilinmiyor.',
		observer: 'Bu emir, gönderenin verdiğinin karşılığında ne alacağını belirtiyor; fiyatlar burada bilinmiyor.',
		means: 'Elume tutarları okur, kalemlerin değerini değil: iki tarafı kendiniz karşılaştırın.'
	},
	'Nothing comes back to the signer': {
		say: 'Siz veriyorsunuz ve bu emrin ödediği her şey başka adreslere gidiyor.',
		observer: 'Gönderen veriyor ve bu emrin ödediği her şey başka adreslere gidiyor.',
		means: 'Emri gerçekleştiren, verdiklerinizi alır; emrin ödediklerinden hiçbiri size gelmez.',
		observerMeans: 'Emri gerçekleştiren, gönderenin verdiklerini alır; emrin ödediklerinden hiçbiri gönderene gelmez.'
	},
	'Cancelling it before it is used': {
		say: 'Bu imzayı kullanılmadan önce iptal etmenin yolu: harcama iznini geri almak değil, imzanın nonce’unu kullanmak.',
		means: 'Harcama iznini geri almak imzayı kullanılabilir bırakır; imzayı yalnızca nonce’unun kullanılması iptal eder.'
	},
	'The sign-in account is not the signer': {
		say: 'Mesaj, imzalaması istenen hesaptan farklı bir hesapla giriş yapıyor.',
		means: 'İmza sizin olur; imzalanan mesaj ise başka bir hesabı belirtiyor.',
		observerMeans: 'İmza gönderenin olur; imzalanan mesaj ise başka bir hesabı belirtiyor.'
	},
	'A module can act for the Safe alone': {
		say: 'Bu işlem bir modülü etkinleştiriyor: modül bundan sonra hiçbir sahip imzalamadan Safe’ten her şeyi aktarabilir.',
		means: 'Modül devre dışı bırakılana kadar sahiplerin gerekli onay sayısı (eşik) ona uygulanmaz.'
	},
	"Another account's assets move": {
		say: 'Bu çalıştırmada başka bir hesabın varlıkları dışarı çıkıyor.',
		means: 'Yeniden çalıştırma, varlıkların gönderenin hesabı dışında bir hesaptan çıktığını gösteriyor.'
	},
	'The data reads as a grant, but the address has no code': {
		say: 'Veri bir harcama izni gibi okunuyor, ama çağrılan adreste kod yok; bu yüzden orada hiçbir şey çalışmıyor.',
		means: 'Okunan blokta bu çağrı hiçbir izin vermiyor ve hiçbir şey aktarmıyor; o adreste ileride yine de kod oluşturulabilir.'
	},
	'Nothing comes back to the offerer': {
		say: 'Bu emirle varlık veriyorsunuz ve emir size hiçbir şey ödemiyor.',
		observer: 'Bu emirle gönderen varlık veriyor ve emir gönderene hiçbir şey ödemiyor.',
		means: 'Emri gerçekleştiren, verdiklerinizi alır; varsa ödemeler başkalarına gider.',
		observerMeans:
			'Emri gerçekleştiren, gönderenin verdiklerini alır; varsa ödemeler başkalarına gider.'
	},
	'Payments to others': {
		say: 'Bu emirdeki ödemeler sizin adresiniz dışındaki adreslere gidiyor.',
		observer: 'Bu emirdeki ödemeler gönderenin adresi dışındaki adreslere gidiyor.',
		means: 'Emir, ödediklerinin bir kısmını başka birine yönlendiriyor.'
	},
	'What comes back for each item given': {
		say: 'Bu emir birkaç kalemi birlikte satıyor; her birinin karşılığında ne geldiğini belirtmiyor.',
		means: 'Yalnızca karşılığında gelen toplam belirtiliyor, kalem başına bir dağılım yok.'
	},
	'What the items are worth': {
		say: 'Elume bu kalemlerin değerini bilmiyor.',
		means: 'Burada fiyat yok: yalnızca verilenler ve karşılığında gelenler var.'
	},
	'Whether the items can move': {
		say: 'Elume bu kalemlerin şu anda aktarılıp aktarılamayacağını kontrol etmedi.',
		means:
			'Emrin gerçekleşmesi için Seaport sözleşmesine (ya da conduit’e) izin vermiş olmanız gerekir; bu okunmadı.',
		observerMeans:
			'Emrin gerçekleşmesi için gönderenin Seaport sözleşmesine (ya da conduit’e) izin vermiş olması gerekir; bu okunmadı.'
	},
	'Whether the tokens can move': {
		say: 'Elume, sattığınız token için takas sözleşmesine harcama izni verilip verilmediğini kontrol etmedi.',
		observer:
			'Elume, gönderenin sattığı token için takas sözleşmesine harcama izni verilip verilmediğini kontrol etmedi.',
		means:
			'Bir CoW takası için CoW vault relayer sözleşmesine harcama izni vermiş olmanız gerekir; bu okunmadı.',
		observerMeans:
			'Bir CoW takası için gönderenin CoW vault relayer sözleşmesine harcama izni vermiş olması gerekir; bu okunmadı.'
	},
	'The reactor cannot fill this order as signed': {
		say: 'İmzadaki tutar emirle eşleşmiyor; bu yüzden emir imzalandığı hâliyle gerçekleştirilemez.',
		means:
			'Reactor sözleşmesi transferi emirden yeniden oluşturur ve imzayı kontrol eder; ikisi eşleşmezse reddeder.'
	},
	"UniswapX's order format, but not a reactor Elume lists": {
		say: 'Bu bir UniswapX emri gibi okunuyor, ama imzayı alan adres, Elume listesindeki UniswapX sözleşmelerinden biri değil.',
		means:
			'UniswapX emirleri normalde UniswapX tarafından yayımlanan reactor sözleşmelerine gider; bu adres o listede yok.'
	},
	'What the witness means': {
		say: 'İmzaya eklenen emri karşı tarafın sözleşmesi yorumlar.',
		means: 'Bu emrin tam olarak hangi yükümlülüğü getirdiğini Elume yorumlamadı.'
	},
	"A hook grants or sends the signer's tokens to another address than CoW's vault relayer": {
		say: 'Bu emirdeki bir hook, tokenlarınız için CoW relayer dışındaki bir adrese izin veriyor ya da tokenlarınızı oraya gönderiyor.',
		observer:
			'Bu emirdeki bir hook, gönderenin tokenları için CoW relayer dışındaki bir adrese izin veriyor ya da bu tokenları oraya gönderiyor.',
		means:
			'Hook’lar takasın öncesinde ve sonrasında otomatik olarak çalışır; bu hook, imzanızı tokenlarınızı kullanma yetkisini başkasına vermek için kullanıyor.',
		observerMeans:
			'Hook’lar takasın öncesinde ve sonrasında otomatik olarak çalışır; bu hook, gönderenin imzasını gönderenin tokenlarını kullanma yetkisini başkasına vermek için kullanıyor.'
	},

	// Takaslar
	'Accepts less than this run returned': {
		observerMeans:
			'Fiyat değişirse ya da başka biri önce işlem yaparsa, gönderen şu an gösterilenden çok daha azını alabilir.',
		say: (v) =>
			v.min && v.got
				? `Bu takas en az ${v.min}${v.assumed ? ' (alınan token cinsinden ise)' : ''} kabul ediyor; bu simülasyonda alınan tutar: ${v.got}.`
				: 'Bu takasın kabul ettiği en az tutar, bu simülasyonda alınan tutarın altında.',
		means:
			'Fiyat değişirse ya da başka biri önce işlem yaparsa, şu an gösterilenden çok daha azını alabilirsiniz.'
	},

	// Sözleşmeler
	'Upgradeable proxy': {
		say: (v) =>
			v.subject
				? `${v.subject}: onu kim yönetiyorsa kodunu değiştirebilir.`
				: 'Bu sözleşmeyi kim yönetiyorsa kodunu değiştirebilir.',
		means:
			'Bu sözleşme, çalıştırdığı kodun adresini saklar: gördüğünüz, şu an o adresteki kod. Proxy sözleşmesini kontrol eden adres, onu istediği an başka bir koda yönlendirebilir.'
	},
	'Proxy readings disagree': {
		say: (v) =>
			v.subject
				? `${v.subject}: gerçekte hangi kodu çalıştırdığı konusunda iki kaynak farklı şey söylüyor.`
				: 'Bu sözleşmenin gerçekte hangi kodu çalıştırdığı konusunda iki kaynak farklı şey söylüyor.',
		means:
			'Proxy sözleşmesi her çağrıyı başka bir koda devreder; kaynaklar farklı kodlar belirtiyor.'
	},
	'Not a recognized proxy': {
		say: (v) =>
			v.subject
				? `${v.subject}: başka bir kodu çağırıyor, ama bunu yaygın bir proxy düzeniyle yapmıyor.`
				: 'Bu sözleşme başka bir kodu çağırıyor, ama bunu yaygın bir proxy düzeniyle yapmıyor.',
		means:
			'Özel bir proxy ya da kütüphane kullanan bir kod olabilir; gerçekte neyin çalıştığı tam olarak belli değil.'
	},
	'No verified sources': {
		say: (v) =>
			v.subject
				? `${v.subject}: yayımlanmış, kontrol edilebilir bir kaynak kodu bulunamadı.`
				: 'Bu sözleşme için yayımlanmış, kontrol edilebilir bir kaynak kodu bulunamadı.',
		means: 'Kaynak kodu olmadan ne yaptığı okunamaz.'
	},
	'Implementation: {}': {
		say: (v) => IMPL[v.args[0]] ?? `Bu proxy sözleşmesinin çalıştırdığı kod: ${v.args[0]}.`,
		means:
			'Proxy sözleşmesi her çağrıyı bu koda devreder; bu yüzden sözleşmenin ne yaptığına bu kod karar verir.'
	},
	'Partial match': {
		say: (v) =>
			v.subject
				? `${v.subject}: yayımlanmış kaynak kodu zincirdeki koduyla eşleşiyor, ama birebir değil.`
				: 'Bu sözleşmenin yayımlanmış kaynak kodu zincirdeki koduyla eşleşiyor, ama birebir değil.',
		means: 'Kod aynı; yalnızca yorumlar, adlar ya da dosya düzeni farklı olabilir.'
	},
	'Function not in the ABI': {
		say: 'Çağrılan fonksiyon, bu sözleşmenin yayımlanmış arayüzünde (ABI) yok.',
		means:
			'Çağrı, Elume tarafından tanınmayan bir koda (özel bir proxy ya da fallback fonksiyonu gibi) ulaşabilir.'
	},
	'Called function, probably {}': {
		say: (v) => `Çağrılan fonksiyon büyük olasılıkla şu: ${v.args[0]}.`,
		means:
			'Fonksiyon, numarasıyla herkese açık bir veritabanında arandı; farklı fonksiyonlar aynı numarayı paylaşabilir.'
	},
	'Arguments, if the function is {}': {
		say: (v) => `Fonksiyon ${v.args[0]} ise, argümanları böyle okunur.`,
		means: 'Sözleşmenin kendi arayüzü olmadığı için argümanlar, aranan fonksiyona göre okunuyor.'
	},
	'Not a contract': {
		say: 'Bu adreste, okunduğu anda sözleşme kodu yoktu (daha sonra burada bir sözleşme oluşturulabilir).',
		means:
			'Bu adrese gönderilen veri şu an hiçbir kod çalıştırmaz; bu adreste daha sonra ne oluşturulabileceğini Elume bilemez.'
	},
	'Address profile': {
		say: 'Elume bu adresi bir blok gezgininde sorguladı.',
		means:
			'Örneğin adresi kimin ve ne zaman oluşturduğu, kaç işlemi olduğu gibi bilgiler; bunlar blok gezgininin beyanı.'
	},
	'EntryPoint {}': {
		say: (v) => `Bu, EntryPoint ${v.args[0]} için standart adres.`,
		means:
			'EntryPoint, akıllı hesapların ortak giriş sözleşmesidir; yalnızca adresi kontrol edildi.'
	},
	'Names shown for addresses': {
		say: 'Bu sayfadaki adlar, tokenların ve adreslerin kendileri hakkında söyledikleri.',
		means:
			'Bir sözleşme kendine istediği adı verebilir; bu yüzden her adın yanında adres gösterilir.'
	},
	"Rendered with Elume's ERC-20 template": {
		say: 'Bu, standart bir token işlemi olarak gösteriliyor.',
		means:
			'Bu sözleşme için tanımlama dosyası bulunamadı; fonksiyon numarası bir token fonksiyonuna ait, bu yüzden öyle okunuyor. Sözleşme standart bir token gibi davranmayabilir.'
	},
	'What the token list and the ERC-20 template say this does': {
		say: 'Bu, işlemin bir token listesine ve standart token şablonuna göre okunuşu.',
		means:
			'Token adı listeden, fonksiyonun anlamı standarttan gelir; gerçekte ne olacağına token sözleşmesinin kendi kodu karar verir.'
	},
	'What the template says this does': {
		say: 'Bu, işlemin standart token şablonuna göre okunuşu.',
		means:
			'Şablon fonksiyon numarasına göre uygulanır; gerçekte ne olacağına sözleşmenin kodu karar verir.'
	},
	'What the descriptor says this does': {
		say: 'Bu, cüzdan tanımlama dosyasının işlemi anlatışı.',
		means: 'Bu anlatım, tanımlama dosyasını yazan kişiden gelir; sözleşmenin kodundan değil.'
	},
	'Descriptor not attested': {
		say: 'Güvendiğiniz hiçbir denetçi bu tanımlama dosyasını tasdik etmedi.',
		means: 'Bu yüzden gösterdikleri yalnızca bir önizleme.'
	},
	'Arguments the descriptor hides on purpose': {
		observerMeans:
			'Bu argümanlar gönderenin imzaladığı içerikte yine de var; sadece cüzdanda gösterilmiyorlar.',
		say: 'Tanımlama dosyası bazı argümanları bilerek gizliyor.',
		means: 'Bu argümanlar imzaladığınız içerikte yine de var; sadece cüzdanda gösterilmiyorlar.'
	},
	'Arguments this rendering does not show': {
		say: 'Bazı argümanlar imzaladığınız içerikte var, ama bu gösterimde yer almıyor.',
		observer: 'Bazı argümanlar gönderenin imzaladığı içerikte var, ama bu gösterimde yer almıyor.',
		means: 'Tanımlama dosyası bu argümanları ne gösteriyor ne de gizli olarak işaretliyor.'
	},
	'The rendering is incomplete': {
		say: 'Cüzdan tanımlama dosyası bu isteğin tamamını okuyamadı.',
		means: 'İsteğin bir kısmı için gösterim biçimi yok.'
	},
	'contract call': {
		say: 'Bu bir sözleşme çağrısı.',
		means: 'İşlem bir sözleşmenin fonksiyonunu çağırır; ne olacağı sözleşmenin koduna bağlıdır.'
	},
	'plain transfer, by shape': {
		say: 'Bu, düz bir transfer gibi görünüyor.',
		means: 'Çağrı verisi taşımıyor; alıcı bir sözleşmeyse kodu yine de çalışabilir.'
	},
	'Transaction type: not stated': {
		say: 'İstek bir işlem türü belirtmiyor; türü cüzdan belirler.',
		means: 'Tür, ücretlerin ve benzeri alanların nasıl doldurulacağını belirler.'
	},
	'Transaction type: set code (EIP-7702)': {
		observerMeans:
			'Böyle bir işlem, gönderenin hesabının kodunu bir sözleşmenin koduna ayarlayabilir.',
		say: 'Bu işlem bir hesabın kodunu değiştirir (EIP-7702).',
		means: 'Böyle bir işlem, hesabınızın kodunu bir sözleşmenin koduna ayarlayabilir.'
	},
	'Transaction type: legacy': {
		say: 'İşlem türü: eski tip (legacy).',
		means: 'Tür, ücretlerin ve benzeri alanların nasıl doldurulacağını belirler.'
	},
	'Transaction type: access list (EIP-2930)': {
		say: 'İşlem türü: erişim listesi (EIP-2930).',
		means: 'Tür, ücretlerin ve benzeri alanların nasıl doldurulacağını belirler.'
	},
	'Transaction type: dynamic fee (EIP-1559)': {
		say: 'İşlem türü: dinamik ücret (EIP-1559).',
		means: 'Tür, ücretlerin ve benzeri alanların nasıl doldurulacağını belirler.'
	},
	'Transaction type: blob (EIP-4844)': {
		say: 'İşlem türü: blob (EIP-4844).',
		means: 'Tür, ücretlerin ve benzeri alanların nasıl doldurulacağını belirler.'
	},
	"The account's own call is interpreted by its code": {
		say: 'Akıllı hesabın çalıştırdığını hesabın kendi kodu yorumlar.',
		means:
			'Akıllı hesaplar birbirinden farklıdır; bu yüzden yalnızca bir tanımlama dosyası olduğunda gösterilir.'
	},
	'What the call forwards, by its signature': {
		say: 'Fonksiyon adına göre bu çağrı başka çağrıları iletiyor.',
		means: 'Bu, addan okunuyor; gerçekte neyin çalışacağı sözleşmenin koduna bağlıdır.'
	},

	// Akıllı hesaplar ve Safe
	'A failing operation is still included': {
		say: 'Bu kullanıcı işlemi başarısız olsa bile bloğa eklenir ve ücretleri ödenir.',
		means: 'Başarısızlık yalnızca işlemin etkilerini ortadan kaldırır; ücretler yine ödenir.'
	},
	'Refused by the EntryPoint, then run without it': {
		say: 'EntryPoint bu kullanıcı işlemini reddetti; aşağıda gösterilen, işlemin EntryPoint olmadan doğrudan çalıştırılması.',
		means:
			'Başarısızlığın nedeni yalnızca bir bundler’ın sağlayabileceği bir şey değilse, işlem olduğu gibi gönderildiğinde çalışmaz.'
	},
	Validation: {
		say: 'Bu kullanıcı işlemi EntryPoint kontrolünden geçmiyor.',
		means:
			'Kontrolden geçemeyen bir işlem çalışmaz; Elume, yaklaşık bir sonuç görmek için onu bu kontrolü atlayarak çalıştırdı.'
	},
	'User operation execution context': {
		say: 'Bu simülasyon, gerçek bir paketten (bundle) biraz farklı çalışıyor.',
		means: 'Çağıran adres gerçekteki gibi; ancak işlemin göndereni ve gaz limiti yaklaşık değerler.'
	},
	'Safe execution context': {
		say: 'Simülasyon bunu Safe’in kendisi olarak çalıştırdı.',
		means: 'Zincirde olduğu gibi çağrıyı Safe yapar.'
	},
	'Approvals assumed': {
		say: 'Simülasyon, diğer sahiplerin onay verdiğini varsayıyor.',
		means:
			'Bir Safe işlemi için yeterli sayıda sahibin onayı gerekir; burada bu varsayılıyor, gerçek imzalarla kontrol edilmiyor.'
	},
	'Approvals given as approved hashes': {
		say: 'Simülasyon, sahiplerin onaylarını başka bir biçimde sağlıyor.',
		means: 'Safe için sonuç aynı; imza baytlarını kontrol eden bir guard bir fark görebilir.'
	},
	DELEGATECALL: {
		say: 'Bu, başka bir kodu Safe hesabınızın kendisi olarak çalıştırır.',
		observer: 'Bu, başka bir kodu gönderenin Safe hesabının kendisi olarak çalıştırır.',
		means: 'O kod, Safe’in depolaması ve varlıkları üzerinde tam kontrol kazanır.'
	},
	'DELEGATECALL to {}': {
		say: (v) => `Bu, ${v.args[0]} adresindeki kodu Safe hesabınızın kendisi olarak çalıştırır.`,
		observer: (v) =>
			`Bu, ${v.args[0]} adresindeki kodu gönderenin Safe hesabının kendisi olarak çalıştırır.`,
		means: 'DELEGATECALL, hedef kodu Safe’in içinde, Safe’in kendi yetkileriyle çalıştırır.'
	},
	'DELEGATECALL, emulated': {
		say: 'Simülasyon hedefin kodunu Safe olarak emülasyonla çalıştırıyor; bu, Safe’in kendi yürütmesiyle tam olarak aynı değil.',
		means:
			'O kodun gördüğü çağıran adres, çağrının içinden okunan Safe kodu ve Safe’in çevresindeki kontroller (guard, ücret iadesi) gerçek yürütmedekinden farklı olabilir.'
	},
	'A DELEGATECALL that reads as a token call': {
		say: 'Bu bir token transferi gibi görünüyor, ama başka bir kodu Safe’in kendisi olarak çalıştırıyor.',
		means:
			'Fonksiyon adı yalnızca bir ad; çalışan, hedefin kodu ve bu kod Safe’teki her şeyi kullanabilir.'
	},
	'The Safe would not execute it as signed': {
		say: 'Safe bu işlemi imzalandığı hâliyle yürütmez.',
		means:
			'Örneğin nonce’u zaten kullanıldı; bu yüzden hiçbir şey simüle edilmedi ve hiçbir etki gösterilmiyor.'
	},
	"The Safe's implementation changes": {
		say: 'Bu, Safe hesabınızın çalıştırdığı kodu değiştirir.',
		observer: 'Bu, gönderenin Safe hesabının çalıştırdığı kodu değiştirir.',
		means: 'Bundan sonra Safe’in yaptığı her şeye yeni kod karar verir.'
	},
	"What the Safe's call does": {
		say: 'Elume bu Safe işlemini birkaç açık eyleme indirgeyemedi.',
		means: 'Ayrıntılı görünümdeki tam rapor, bu işlem hakkında bilinenleri listeler.'
	},
	'Whether the nonce is current': {
		say: 'Elume bu Safe işleminin nonce’unun güncel olup olmadığını kontrol etmedi.',
		means: 'Nonce gelecekteki bir nonce ise imza daha sonra yine kullanılabilir.'
	},
	'Who owns the Safe': {
		say: 'Elume bu Safe’in sahibi olup olmadığınızı ve kaç sahibin imzalaması gerektiğini kontrol etmedi.',
		observer:
			'Elume, gönderenin bu Safe’in sahibi olup olmadığını ve kaç sahibin imzalaması gerektiğini kontrol etmedi.',
		means: 'Bu bilgi bu kez zincirden okunmadı.'
	},
	'What the delegatecall does beyond one run': {
		say: 'O kodun başka durumlarda ne yaptığını bu simülasyon gösteremez.',
		means: 'Simülasyon onu bir kez, tek bir bloğun durumu üzerinde çalıştırdı.'
	},
	'Who signs it': {
		say: 'İstek, onu kimin imzaladığını belirtmiyor.',
		means:
			'Bu yüzden imzalayanın varlıkların sahibi olup olmadığı ya da satış gelirini alıp almadığı burada anlaşılamaz.'
	},
	"The verifying contract (not Permit2's canonical address)": {
		say: 'Bu imzayı kontrol eden sözleşme, Permit2’nin standart adresinde değil.',
		means:
			'Permit2 biçimini kullanıyor, ama kontrol için başka bir adres belirtiyor; imzanın ne yapabileceğine o adresteki kod karar verir.'
	},
	'What is signed': {
		say: 'Elume tam olarak neyin imzalandığını belirleyemedi.',
		means:
			'Dışa aktarılan veri, hangi zincirdeki hangi Safe olduğunu belirtmiyor; sahiplerin imzaladığı özet ise bu ikisi üzerinden hesaplanır.'
	},
	'Not compiled locally': {
		say: 'Sözleşmenin kaynak kodu, kontrol için tarayıcınızda yeniden derlenmedi.',
		means:
			'Kaynak kodu sağlayıcısının yaptığı kontrol, sağlayıcının beyanına dayanılarak kabul edildi; Elume bu kontrolü burada yeniden yapmadı.'
	},
	"Called function, per {}'s ABI": {
		say: (v) =>
			`Çağrılan fonksiyon, ${v.args[0]} platformunun verdiği arayüze göre böyle okunuyor.`,
		means: 'Arayüz o platformdan geliyor: platformun beyanı, burada yeniden üretilmedi.'
	},
	"Arguments, per {}'s ABI": {
		say: (v) => `Argümanlar, ${v.args[0]} platformunun verdiği arayüze göre böyle okunuyor.`,
		means: 'Argümanların türleri ve adları o platformdan geliyor: platformun beyanı.'
	},
	'Universal Router commands': {
		say: 'Uniswap yönlendiricisinin komutları; Uniswap tarafından yayımlanan komut tablosuyla okundu.',
		means: 'Sözleşmenin bunları tablonun dediği gibi çalıştırıp çalıştırmadığı koduna bağlıdır.'
	},
	'V4 swap actions are listed by name only': {
		say: 'V4 takas adımları yalnızca adlarıyla listeleniyor; parametreleri okunmuyor.',
		means: 'Her adımın ne kadar takas ettiği ve bunu kimin için yaptığı burada okunmuyor.'
	},
	'Run through the EntryPoint': {
		say: 'Bu simülasyon kullanıcı işlemini, bir bundler’ın yapacağı gibi EntryPoint üzerinden çalıştırdı.',
		means: 'Bu yüzden EntryPoint kontrolleri (imza, ücretler) de çalıştırıldı.'
	},
	'An authorization would be skipped': {
		say: 'Bu yetki devrinin imzası, nonce’u ya da zinciri eşleşmiyor: ağ onu atlar ve hiçbir yetki devredilmez.',
		means:
			'Ağ yalnızca imzası, nonce’u ve zinciri eşleşen yetkilendirmeleri uygular; diğerlerini atlar.'
	},
	'An authorization is skipped': {
		say: 'Simülasyonda ağ bu yetki devrini atladı: hesap için yetki devredilmedi.',
		means: 'Atlanan bir yetkilendirme hesabın kodunu değiştirmez; işlemin geri kalanı çalışır.'
	},
	'Whether an authorization applies is not determined': {
		say: 'Elume bu yetki devrinin yürürlüğe girip girmeyeceğini belirleyemedi.',
		means:
			'Bu, imzaya, hesabın o andaki nonce’una ve zincire bağlı; bunların hepsi burada kontrol edilmiş değil.'
	},
	'An authorization valid on every chain': {
		say: 'Bu yetki devri her zincirde geçerli.',
		means:
			'Zincir kimliği 0: hesabın nonce’u nerede eşleşirse, aynı imza herhangi bir EVM zincirinde hesabın yetkisini devreder.'
	},
	'An address fails its checksum': {
		say: 'İstekteki bir adresin büyük/küçük harf sağlama toplamı tutmuyor.',
		means:
			'Bir yazım hatası ya da elle yapılan bir düzenleme buna yol açabilir. Adres yazıldığı gibi okunur, ama kastedilen adres olup olmadığı bilinmiyor.'
	},
	'The account does not answer as a Safe': {
		say: 'Bu hesap bir Safe gibi yanıt vermiyor.',
		means:
			'Bu hesap için imzalanan bir Safe işlemi ancak hesap bir Safe ise (ya da Safe gibi çalışıyorsa) yürütülür; buradaki etkiler, hesabın bir Safe olduğu varsayılarak emüle edildi.'
	},
	'No approval answered': {
		say: 'Elume, bu kalemler için emri gerçekleştirene izin verilip verilmediğini okuyamadı.',
		means:
			'Sözleşme izin sorgusuna yanıt vermedi; bu yüzden kalemlerin aktarılıp aktarılamayacağı bilinmiyor.'
	},
	'No code at a listed address': {
		say: 'Bu adres Elume listesinde, ama bu zincirde bu adreste kod yok.',
		means: 'Bu zincirde bu adres listedeki sözleşme değil; bu yüzden ona bir ad verilmiyor.'
	},
	'Read at the latest block, not the position asked for': {
		say: 'Bu sözleşme, istenen konumda değil, en son blokta okundu.',
		means:
			'İstenen blok okunamadı; bu yüzden sözleşmenin kodu ve durumu, simülasyonun kullandığından farklı olabilir.'
	},
	'The message mentions what a transaction would': {
		say: 'Mesaj metni, yalnızca bir işlemle yapılabilecek şeylerden (bir transfer, bir harcama izni) söz ediyor.',
		means:
			'Mesaj imzalamak kendi başına hiçbir şeyi aktarmaz; imzayı elinde tutan tarafın onunla ne yapacağı bilinmiyor.'
	},
	'The order cannot be filled yet': {
		say: 'Emrin verdiği kalemler için Seaport sözleşmesine (ya da conduit’e) izin verilmedi; bu yüzden emir henüz gerçekleştirilemez.',
		means:
			'İzin vermediğiniz sürece kalemler aktarılamaz; bu yüzden emir şu anki durumda gerçekleştirilemez.',
		observerMeans:
			'Gönderen izin vermediği sürece kalemler aktarılamaz; bu yüzden emir şu anki durumda gerçekleştirilemez.'
	},
	'What accepts this signature': {
		say: 'Elume bu imzayı neyin kabul ettiğini belirleyemiyor.',
		means:
			'Bir mesaj imzasını kendisine verildiği kod ya da hizmet kontrol eder; istek bunun hangisi olduğunu belirtmiyor.'
	},
	'Where this signature is used': {
		say: 'Elume bu imzanın nerede kullanılacağını belirleyemiyor.',
		means:
			'Metninde belirtilmedikçe bir mesaj imzası hiçbir siteye, sözleşmeye ya da zincire bağlı değildir.'
	},
	'The offerer does not own an offered item': {
		say: 'İmzalayan, bu emrin verdiği kalemlerden birinin sahibi değil.',
		means:
			'İmzalayan o kalemin sahibi olmadıkça kalem aktarılamaz; bu yüzden emir şu anki durumda gerçekleştirilemez.'
	},
	ABI: {
		say: 'Bu sözleşme için arayüz (ABI) bulunamadı; bu yüzden çağrının içeriği tek tek okunamıyor.',
		means:
			'ABI, bir sözleşmenin fonksiyonlarını ve argümanlarını listeler; ABI olmadan elde yalnızca fonksiyon numarası var.'
	},
	// Simülasyon
	'Fees, nonce and block': {
		say: 'Simülasyon ücret almaz ve nonce’u kontrol etmez.',
		means:
			'Gerçek bir işlem ayrıca gaz ücreti öder; bloğun zamanı gibi değerler, durumun okunduğu bloktan alınır.'
	},
	'What a simulation cannot promise': {
		observerMeans:
			'Bakiyeler, fiyatlar, harcama izinleri ve bu işlemden önce gelen işlemler sonucu değiştirebilir.',
		say: 'İşlem bloğa eklenmeden önce zincirin durumu değişebilir; bu yüzden sonuç farklı olabilir.',
		means:
			'Bakiyeler, fiyatlar, harcama izinleri ve sizin işleminizden önce gelen işlemler sonucu değiştirebilir.'
	},
	"Events are the tokens' own account": {
		say: 'Gösterilen token transferleri, token sözleşmelerinin bildirdikleri.',
		means: 'Bir sözleşme her şeyi bildirebilir; ETH değişimleri ise doğrudan simülasyondan gelir.'
	},
	'Other events': {
		say: 'İşlem, standart token olayları dışında kayıtlar da bırakıyor.',
		means: 'Bu kayıtların neyi bildirebileceği burada gösterilmiyor.'
	},
	'Assets leave your account and nothing comes back': {
		say: 'Varlıklar hesabınızdan çıkıyor ve karşılığında hiçbir şey gelmiyor.',
		observer: 'Varlıklar gönderenin hesabından çıkıyor ve karşılığında hiçbir şey gelmiyor.',
		means:
			'Bir ödeme ya da hediye de böyle görünür, varlıkların alınıp götürülmesi de; fark, nereye gittiklerinde.'
	},
	"Assets leave the sender's account and nothing comes back": {
		say: 'Varlıklar gönderenin hesabından çıkıyor ve karşılığında hiçbir şey gelmiyor.',
		means:
			'Bir ödeme ya da hediye de böyle görünür, varlıkların alınıp götürülmesi de; fark, nereye gittiklerinde.'
	},
	'Assets leave the Safe and nothing comes back': {
		say: 'Varlıklar Safe hesabından çıkıyor ve karşılığında hiçbir şey gelmiyor.',
		means:
			'Bir ödeme ya da hediye de böyle görünür, varlıkların alınıp götürülmesi de; fark, nereye gittiklerinde.'
	},
	'The simulation is incomplete': {
		say: 'Simülasyon tamamlanmadı; bu yüzden sonuç gösterilmiyor.',
		means: 'Elume yarım bir sonuç göstermek yerine hiçbir şey göstermez.'
	},
	'The chain could not be read': {
		say: 'Elume ihtiyaç duyduğu verileri zincirden okuyamadı.',
		means: 'Bu yüzden kısmi bir yanıt gösterilmiyor.'
	},
	'Whether assets move: the simulation did not run': {
		say: 'Simülasyon çalıştırılmadı; bu yüzden varlıkların hareket edip etmediği bilinmiyor.',
		means: 'İstek bir ağ belirtmiyor ve bir ağ da seçilmedi.'
	},
	'What the request moves when it runs': {
		say: 'Bunlar, isteğin verisinde adı geçenler; isteğin çalıştırılmasının gösterdikleri değil.',
		means: 'Simülasyon bunu göstermiyor; bu yüzden yalnızca isteğin verisi okunuyor.'
	},
	'Sends tokens': {
		say: 'Bu, tokenları başka bir adrese gönderir.',
		means: 'Fonksiyon numarasından standart bir token transferi olarak tanındı.'
	},
	'Which tokens these are': {
		say: 'Elume bu tokenların adlarını ve ondalık basamaklarını okumadı.',
		means: 'Bu yüzden tutarlar, en küçük birimdeki ham sayılar.'
	}
};

/**
 * Türkçe: bir maddenin ayrıntısı (`details.ts` her dil için aynı kodla cümleyi seçer ve doldurur).
 * `fixed`, çekirdeğin her başlık için kendi İngilizce cümlesine karşılıktır.
 *
 * Bir yuvadan sonra ek yok: adres "{x} adresinin / adresine", blok "{block} numaralı blok", zaman
 * "{time} tarihinde", zincir "{chain} kimlikli zincir", token "{token} adresindeki token",
 * fonksiyon listesi "{tried} üzerinden"; üçüncü tarafın sözü iki noktadan sonra gelir. Sayıdan sonra
 * ad tekil kalır ("{n} işlem"). Elume’ye ek gelmez ("Elume okuması", "Elume ise …").
 */
import type { DetailsText } from './details.ts';

export const DETAILS_TR = {
	sep: { list: ', ', clause: '; ', comma: ', ', end: '.' },
	field: {
		Code: 'Kod',
		Nonce: 'Nonce',
		Balance: 'Yerel coin bakiyesi',
		Name: 'Ad',
		Creation: 'Oluşturma işlemi',
		Age: 'Oluşturulma zamanı',
		Deployer: 'Oluşturan adres',
		Transactions: 'İşlemler',
		FirstTransaction: 'İlk işlem',
		Tokens: 'Token varlıkları',
		ExplorerMark: 'Blok gezgini etiketi',
		GoPlus: 'GoPlus'
	},
	rawUnits: '{token} adresindeki tokendan {n} ham birim',
	channelToday: ' (kaynak kodu sağlayıcısında bugün olduğu hâliyle)',
	profile: {
		delegated: '{delegate} adresinin kodunu çalıştırıyor (EIP-7702 yetki devri)',
		contract: 'bir sözleşme ({bytes} bayt kod)',
		account: 'bu blokta kodu yok: bir hesap',
		nonceContract: '{n} (bir sözleşme için: oluşturduğu sözleşme sayısı artı bir)',
		nonceAccount: '{n} işlem gönderdi',
		creationTx: '{hash} işleminde',
		creationBlock: '{block} numaralı blokta',
		creationCalled: '{address} adresini çağıran bir işlem',
		age: '{block} numaralı bloktan {days} gün ({blocks} blok) önce oluşturuldu',
		deployer: 'oluşturma işlemini {address} adresi gönderdi',
		transactionsAtLeast: '{n} ya da daha fazla (Blockscout sonuçlarının ilk sayfası)',
		noFirstTransaction: 'listelenmiyor',
		firstTransaction:
			'{hash}{inBlock|true:, {block} numaralı blokta|false:}{dated|true: ({time})|false:}',
		noTokens: 'ERC-20 token yok',
		moreTokens: ' ve daha fazlası',
		goplusSource: ' (data_source değeri: {sources})',
		goplusNoFlag:
			'GoPlus yanıtında bu adres için işaretlenmiş bir alan yok; GoPlus yalnızca kaydı olan adresleri işaretler',
		goplusFlag: '{field}: {answer}',
		goplus: 'GoPlus yanıtı: {flags}{source}',
		row: '{whose}{name}: {value}',
		gap: '{whose}{name} belirlenemedi: {why}',
		deployerOf: 'oluşturan adres {address}: '
	},
	refusal: {
		UsageLimit: 'kullanım sınırına ulaşıldı',
		MethodNotOffered: 'bu yöntemi sunmuyor',
		StatePruned: 'durum verisi tutulmuyor (pruned)',
		AnswerTooLarge: 'yanıt çok büyük',
		Timeout: 'zaman aşımı',
		Other: 'reddetti'
	},
	refusalOf: '{endpoint}: {refusal}',
	more: '{endpoint}{coded|true: (hata kodu {code})|false:} yanıtı, olduğu gibi: “{message}”',
	SignInUriHost:
		'Mesaj site olarak {domain} alan adını gösteriyor, ama URI’si ({uri}) {host} sunucusunda: giriş yapılan oturum {domain} sitesine değil, {host} sitesine ait.',
	SignInResourceHosts:
		'Mesaj, {domain} alan adının yanı sıra şu sunuculardaki kaynaklara da yetki veriyor: {hosts}.',
	SignInNoExpiry:
		'Mesajda Expiration Time (son geçerlilik zamanı) belirtilmiyor; bu yüzden açtığı oturumun belirtilmiş bir bitişi yok.',
	SignInLongExpiryFromBlock:
		'Mesajda Issued At (düzenlenme zamanı) belirtilmiyor; okunan bloktan ({block}{dated|true:, {time}|false:}) sayıldığında {expires} tarihinde sona eriyor: giriş yapılan oturum bir yıl ya da daha uzun süre geçerli kalabilir.',
	SignInLongExpiry:
		'Düzenlenme zamanı {issued}, son geçerlilik zamanı {expires}: giriş yapılan oturum bir yıl ya da daha uzun süre geçerli kalabilir.',
	TypedDataOtherChain:
		'İstek, yapılandırılmış verinin yanında {request} zincir kimliğini belirtiyor; verinin domain alanı ise {domain} zincir kimliğini gösteriyor. İmza, cüzdan hangi zincirde olursa olsun {domain} kimlikli zincirde kontrol edilir.',
	PastDeadline:
		'{forToken|true:{token} adresindeki token için |false:}son geçerlilik zamanı ({deadline}), {block} numaralı bloğun zamanından ({blockTime}) önce.',
	DelegatecallTargets:
		'Toplu çağrı şu adreslere DELEGATECALL yapıyor: {targets}. Bu kod Safe’in kendisi olarak çalışır; depolamasını ve varlıklarını kontrol eder.',
	InitCode: 'Sözleşme oluşturmanın başlangıç kodu (init code): {bytes} bayt.',
	NoDatabaseNameFits:
		'İmza veritabanında {selector} için {n} ad var, ama hiçbirinin argümanları çağrı verisinin uzunluğuna uymuyor: fonksiyon tanımlanamadı.',
	ZoneWithoutCode: 'Emrin zone adresinde ({zone}) {block} numaralı blokta kod yok.',
	ZoneSeaport11:
		'{head} Seaport 1.1 sürümünün yayımlanmış koduna göre, kısıtlı bir emirde emri veren ve zone’un kendisi dışındaki her gerçekleştireni zone’un kabul etmesi gerekir; kodu olmayan bir hesap hiçbirini kabul etmez. Bu yüzden emri yalnızca emri veren ya da zone’un anahtarını elinde tutan gerçekleştirebilir (orada bir sözleşme oluşturulana kadar).',
	ZoneSeaport:
		'{head} Seaport {version} sürümünün yayımlanmış koduna göre, kısıtlı bir emirde zone’un kendisinin göndermediği her gerçekleşmeyi, emri verenin gönderdiği de dâhil, zone’un kabul etmesi gerekir; kodu olmayan bir hesap hiçbirini kabul etmez. Bu yüzden emri yalnızca zone’un anahtarını elinde tutan ve zone olarak gönderen gerçekleştirebilir (orada bir sözleşme oluşturulana kadar).',
	AllowanceAtBlock:
		'{block} numaralı blokta, {token} adresindeki tokenda {spender} için tanımlı harcama izni {amount} ham birim{expires|true:; son geçerlilik zamanı {time}|false:}.',
	proxyWhen: {
		ChannelTodayElumeAtPinnedBlock: 'Sağlayıcı bugün yanıt verdi; Elume istenen bloğu okudu.',
		BothNow: 'İkisi de şu anki durumun okuması.',
		Unknown: ''
	},
	proxyNone: 'yok',
	ProxyReadingsDisagree:
		'{channel} beyanına göre proxy türü {kind}, uygulama sözleşmesi {implementations}; Elume okuması ise şunu gösteriyor: {own}{atBlock|true: ({block} numaralı blok)|false:}. {when}',
	earlierWhat: ' ({accounts} hesap, {slots} depolama slotu)',
	EarlierApplied: '{block} numaralı blokta ondan önceki {n} işlem uygulandı{what}.',
	EarlierNotApplied:
		'{block} numaralı blokta ondan önceki {n} işlem uygulanmadı.{why|refused: {refused}|node: Düğümlerin yanıtı (olduğu gibi): “{node}”|other:}',
	AuthorizationAllChains:
		'Bu yetkilendirmenin chainId değeri 0: her zincirde geçerlidir ve herhangi birinde hesabın yetkisini {delegate} adresinin koduna devreder.',
	nonceAt: ' ({block} numaralı blok)',
	nonceOnChain:
		' Bu durum {chain} kimlikli zincir için geçerli; yetkilendirme her zincirde geçerli ve başka bir zincirde durum farklı olabilir.',
	nonceStanding: {
		AlreadyUsed:
			'Nonce değeri {signed}; hesabın nonce değeri{atBlock|true:{at}|false:} {current}: bu nonce zaten kullanıldı, yetkilendirme yürürlüğe girmez.',
		UsableNow:
			'Nonce değeri {signed}, hesabın nonce değeriyle{atBlock|true:{at}|false:} aynı: başka biri gönderdiğinde şimdi yürürlüğe girebilir.',
		UsableInOwnTransaction:
			'Nonce değeri {signed}; hesabın nonce değeri{at} {current}, imzalanan değer bundan bir fazla: hesabın kendi gönderdiği bir işlemde yürürlüğe girebilir.',
		LaterNonce:
			'Nonce değeri {signed}; hesabın nonce değeri{at} {current}, imzalanan değer bundan daha ileride: ancak ondan önceki nonce değerleri kullanıldıktan sonra yürürlüğe girebilir.',
		NotDetermined:
			'Nonce değeri {signed}; hesabın nonce değeri belirlenemedi (imzalayan bilinmiyor ya da nonce değeri okunmadı), bu yüzden yürürlüğe girip giremeyeceği bilinmiyor.'
	},
	DelegationAssumed:
		'İstek, hesap {delegate} adresinin kodunu çalıştırıyormuş gibi okundu (varsayıldı, okunmadı).',
	OtherEvents:
		'{n} log kaydı standart bir token olayı değil; bunların bildirebileceği şeyler gösterilmiyor.',
	RegistryUnread:
		'ERC-7730 kayıt deposu (registry) okunamadı ({reason}): burada hiçbir şey bir tanımlama dosyasının tarif ettiği gibi gösterilmiyor.',
	envOwnHeader: 'bloğun zamanı, coinbase ve rastgelelik değeri kendi blok başlığından alınır',
	envShifted:
		'bloğun zamanı (+{seconds} sn), coinbase ve rastgelelik değeri durumun okunduğu bloktan alınır',
	envEthereums: ' (Ethereum kuralları; {chain} kimlikli zincirin kendi kuralları farklı olabilir)',
	RunEnvironment:
		'Gaz ücreti alınmaz (GASPRICE ve BASEFEE 0 okunur), bu yüzden gerçek istek gaz için ayrıca ödeme yapar; gönderenin hesap nonce değeri kontrol edilmez; {header}. Kurallar: {rules}{other}.',
	ordersNamed: '; yetki devredilen kodun adını verdiği {n} adres için de',
	OrdersRefused:
		'Reddedildi: hesap olmayan bir adres, {tried} üzerinden hesaptan kendisine 1 wei göndermesini istedi ve hesap bunu yapmıyor{named} (deneme çağrısıyla sınandı; başka fonksiyonlar ve çağıranlar denenmedi).',
	Precompile:
		'{address} adresi bir precompile ({name}): orada yerleşik kod çalışır, orada hiçbir sözleşme oluşturulamaz ve oraya gönderilen değer geri alınamaz.',
	NoCodeAt: '{role^} {address} adresinin {block} numaralı blokta kodu yok.',
	signerIsSender: ', yani gönderen',
	signerNotSender: ', gönderen değil: gönderenin hesabının değil, bu hesabın yetkisini devreder',
	signerForm: {
		YParity: '',
		LegacyV: ' (eski biçimdeki v = {v} ile verildi; parite olarak v − 27 okundu)',
		HighS:
			' (s değeri üst yarıda: yazıldığı hâliyle reddedilir, s düşük biçimine çevrildiğinde geçerlidir)'
	},
	AuthorizationSigner: '{signer}{who}{form}.',
	AuthorizationHighS:
		'{index}. yetkilendirmenin imzasında s değeri yüksek. Protokol onu yazıldığı hâliyle reddeder (EIP-2), ama onu elinde tutan herkes s değerini düşük biçimine çevirebilir ve bu, {signer} adresinin geçerli yetkilendirmesi olur: yetki devri yine de yürürlüğe girebilir.{given|true: Bu işlemde yazıldığı hâliyle verildiği için bu yetkilendirme atlanır.|false:}',
	SafeSignsMessage:
		'Yürütüldüğünde bu işlem, {safe} Safe hesabının {bytes} baytlık bir mesajı (SafeMessage hash’i {hash}) imzalanmış olarak işaretlemesini sağlar: bundan sonra Safe’in ERC-1271 kontrolü, hiçbir sahip yeniden imzalamadan bu mesajı Safe’in imzası olarak kabul eder.{mayBeHash|true: Mesaj 32 bayt: herhangi bir şeyin hash’i olabilir, bu yüzden Safe’in neyi kabul ettiği mesajın kendisinden okunamaz.|false:}',
	TrailingBytes:
		'Çağrı verisinin {bytes} baytı gösterilen tüm argümanlardan sonra geliyor: adresteki kod bunları okuyabilir ve burada ne içerdikleri gösterilmiyor.',
	DutchAuctionAt:
		'{block} numaralı bloğun zamanında{dated|true: ({time})|false:} tutar {now}; {start} tarihindeki {startAmount} tutarından {end} tarihindeki {endAmount} tutarına doğru değişiyor{zero|true: ve sonunda sıfır oluyor|false:}.',
	DutchAuction:
		'{item} numaralı karşılık kalemi, {start} ile {end} arasında {startAmount} tutarından {endAmount} tutarına düşüyor{zero|true:: emir sonuna yakın gerçekleşirse bu kalem (neredeyse) hiçbir şey ödemez|false:}.',
	proceedsNone: '{@who|signer:size|observer:gönderene} bundan hiçbir şey ödenmez',
	proceedsSome: '{@who|signer:en az {amount} alıyorsunuz|observer:gönderen en az {amount} alır}',
	proceedsEach:
		'en az {other} {recipient} adresine gidiyor: emrin o token cinsinden ödediğinin {share} oranında bir payı ({mine})',
	ProceedsMaterial: '{list^}.',
	ProceedsFee:
		'{list^}: %1 ya da daha az; kalanı {@who|signer:size|observer:gönderene} ödenir, yani bu satış gelirinden bir pay değil, bir ücret.',
	SignerDelegated:
		'{account} adresi {delegate} adresinin kodunu çalıştırıyor{atBlock|true: ({block} numaralı blokta)|false:}.',
	readHash: ' ({hash})',
	readChain: ', zincir kimliği {chain}',
	ReadAtFirst:
		'{block} numaralı blok{h}{chain}; {tx} işleminin bulunduğu bloktan bir önceki blok: simülasyon bu durumdan başlar (işlem kendi bloğunun ilk işlemi).',
	ReadAtApplied:
		'{tx} işleminden hemen önce ({next} numaralı blokta sıra numarası {position}){chain}: {block} numaralı bloktan sonraki durum, bloğun önceki işlemleri uygulanmış olarak.',
	ReadAtNotApplied:
		'{block} numaralı bloktan sonraki durum{h}{chain}; {tx} işleminden hemen önceki durum değil ({next} numaralı blokta sıra numarası {position}): o blokta {indexed|true:ondan önceki {index} işlem|false:ondan önceki işlemler} uygulanmadı.',
	ReadAt: '{block} numaralı blok{h}{chain}{latest|true:, inceleme başladığında en son blok|false:}',
	channel: {
		SaysVerified: 'doğrulandığını söylüyor{said|true: ({text})|false:}',
		NotVerified: 'doğrulanmadı',
		NoAnswer: 'kullanılabilir yanıt yok{said|true: ({text})|false:}',
		NotForThisChain: 'bu zinciri kapsamıyor',
		NotAsked: 'sorgulanmadı'
	},
	channelOf: '{channel}: {what}',
	SourcesFound: '{contract} ({channel} üzerinde), {language}, derleyici {compiler}{today}',
	calledWhose: { implementation: 'uygulama sözleşmesinin', contract: 'sözleşmenin' },
	channelUnnamed: 'kaynak kodu sağlayıcısı',
	CalledReproduced: '{signature} (hash’i burada, {whose} yeniden üretilen ABI’sinden hesaplandı)',
	CalledFunction:
		'{signature}, {whose} ABI’sinden. İmzanın hash’i gerçekten {selector}, ama geldiği ABI {channel} beyanı; burada yeniden üretilmedi.',
	DecodedReproduced:
		'zincirdeki kodu yeniden üreten kaynak kodunun ABI’siyle burada çözümlendi (adlar bu kaynak kodundan)',
	Decoded:
		'{channel} tarafından sunulan ve burada yeniden üretilmeyen ABI ile burada çözümlendi: parametre türleri ve adları onun beyanı.',
	fixed: {
		'No verified sources':
			'Yanıt veren hiçbir kaynak kodu sağlayıcısında bu kodun kaynak kodu yok; bu yüzden ne yaptığı okunamıyor.',
		'What a simulation cannot promise':
			'Zincir, istek bloğa eklenmeden önce değişebilir (bakiyeler, fiyatlar, harcama izinleri, önce gelen başka işlemler); bu yüzden yukarıdaki her sayı simülasyonun çalıştığı durum için tam doğru olsa bile sonuç farklı olabilir.',
		"Events are the tokens' own account":
			'Token olayları, token sözleşmelerinin yaymayı seçtiği kayıtlardır; balanceOf, symbol() ve decimals() de onların kendi kodudur: bir sözleşme istediği olayı yayabilir, istediği yanıtı verebilir. Yerel coin değişiklikleri doğrudan simüle edilen durumdan gelir.',
		'Upgradeable proxy':
			'Proxy sözleşmesi, çalışan kodun adresini saklar; bu yüzden proxy sözleşmesini kontrol eden, onu istediği zaman başka bir koda yönlendirebilir. Aşağıdakiler şu anki hâlini anlatır.',
		'Delegates the account (EIP-7702)':
			'İşlem EIP-7702 yetkilendirmeleri taşıyor: protokolün uyguladığı her biri, imzalayanın hesap kodunu listelenen sözleşmeye ayarlar; o sözleşme de bundan sonra o hesaptaki her şeyi kontrol eder. Her birinin uygulanıp uygulanmadığı yanında belirtilir.',
		'What the signed authorization does':
			'İmzalandığında bu yetkilendirme, onu elinde tutan herkesin herhangi bir hesaptan gönderilen bir EIP-7702 işlemine (tür 4) ekleyebileceği bir izindir: protokol bunun üzerine imzalayanın hesap kodunu yetki devredilen adresin koduna ayarlar ve başka bir yetkilendirme onun yerini alana kadar hesaptaki her şeyi bu kod kontrol eder.',
		'Transaction type: not stated': 'Tür ve türe özgü alan yok: kararı cüzdan verir.',
		'Names shown for addresses':
			'Token adları ve sembolleri tokenların kendi sözleşmelerinden, ENS adları ise ileri yönde kontrol edilen ters kayıtlardan gelir: bir sözleşme kendine istediği adı verebilir. Her adın yanında adres gösterilir.',
		'What the items are worth':
			'Fiyatlar burada bilinmiyor: emrin verdikleriyle emri verene geri gelenleri karşılaştırın.',
		'Who the spender is':
			'Harcayanın bilinen bir sözleşme mi yoksa birinin hesabı mı olduğu burada kontrol edilmedi.',
		'What accepts this signature':
			'Bir mesaj imzasını, kendisine verildiği kod ya da hizmet kontrol eder; istek hangisi olduğunu söylemiyor, bu yüzden imzanın ne olarak kabul edileceği belirlenemedi.',
		'Where this signature is used':
			'Metninde açıkça belirtilmedikçe bir mesaj imzasını bir siteye, sözleşmeye ya da zincire bağlayan hiçbir şey yok; nerede kullanılacağı istekten belirlenemedi.',
		'Looks like Sign-In with Ethereum (EIP-4361)':
			'İlk satır giriş mesajı biçiminde. Adını verdiği alan adı, imzayı isteyen siteyle karşılaştırılmadı ve mesajın geri kalanı ayrıştırılmadı.'
	}
} satisfies DetailsText;

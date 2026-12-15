/**
 * Çekirdek mesajları, signature: her id'nin Türkçe şablonu. `TR` (`../tr.ts`) içine yayılır;
 * oradaki `satisfies Templates` her id'nin yazılmış olmasını sağlar. Bu dosya yalnızca Türkçe
 * yazarındır (docs/locales.md).
 *
 * Ek kuralı: bir slottan sonra hiçbir ek gelmez. Hâl eki bir Türkçe baş isme eklenir
 * ("{spender} adresi", "{token} için", "{block} numaralı blokta", "{collection} koleksiyonu"),
 * ya da değer bir etiketin ardından durur ("bitiş: {until}"). Elume'nin kendi okuduğu
 * olgular belirli geçmişle ya da şimdiki zamanla yazılır, -miş ile değil.
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_SIGNATURE = {
	SigTheTypedDataCouldNotBeRead: 'Geçerli bir JSON değil.',
	SigWhoSignsIt:
		'İstek imzalayanı belirtmiyor; bu yüzden tokenların ya da emrin imzalayana ait olup olmadığı ve satış gelirinin imzalayana gidip gitmediği burada belirlenemedi.',
	SigNoPracticalDeadline: 'İmza, nonce değeri kullanılana kadar her an gönderilebilir.',
	SigWhichTokenThisIs:
		'Tokenın adı, sembolü ve ondalık basamak sayısı burada okunmadı; tutarlar ham birim olarak gösteriliyor.',
	SigWhetherTheNonceIsCurrent:
		'İmza, yalnızca token sözleşmesinde sahibin nonce değeri imzalanan değere eşit olduğu sürece kullanılabilir; bu değer burada okunmadı.',
	SigWhoTheSpenderIs:
		'Harcayanın bilinen bir sözleşme mi, yoksa birinin hesabı mı olduğu burada kontrol edilmedi.',
	SigNoPracticalDeadline2:
		'Bu imzalı transfer, kullanılana ya da iptal edilene kadar her an gönderilebilir.',
	SigWhetherTheTokenHonoursThis:
		'Doğrulayan adresteki sözleşmenin EIP-3009 standardını belirtildiği gibi uygulayıp uygulamadığını kendi kodu belirler.',
	SigDataMayBeAHash:
		'İç mesaj 32 bayt: herhangi bir şeyin (bir işlemin, başka bir mesajın) hash’i olabilir; istek bunun ne olduğunu göstermiyor.',
	SigWhatTheInnerMessageIs:
		'İç mesajın baytları yukarıda gösteriliyor; anlamlarını isteği gönderen taraf belirler, burada yorumlanmadı.',
	SigNoDeadline: 'Expiry 0: imza, nonce değeri kullanılana kadar her an gönderilebilir.',
	SigWhichTokenThisIs2: 'Tokenın adı ve sembolü burada okunmadı.',
	SigWhetherTheNonceIsCurrent2: 'Token sözleşmesinde token sahibinin nonce değeri burada okunmadı.',
	SigWhetherPermit2MayMoveTheseTokens:
		'Permit2 ancak imzalayanın Permit2 sözleşmesine harcama izni verdiği tokenları aktarabilir (ERC-20 harcama izni); bu burada okunmadı.',
	SigWhetherTheNoncesAreCurrent:
		'İmzalanan her nonce değerinin, Permit2 sözleşmesinin bu sahip, token ve harcayan için tuttuğu güncel nonce değerine eşit olması gerekir; bu burada okunmadı.',
	SigWhichTokensTheseAre:
		'Tokenların adları, sembolleri ve ondalık basamak sayıları burada okunmadı; tutarlar ham birim olarak gösteriliyor.',
	SigWhetherPermit2MayMoveTheseTokens2:
		'Permit2 ancak imzalayanın Permit2 sözleşmesine harcama izni verdiği tokenları aktarabilir; bu burada okunmadı.',
	SigWhetherTheNonceIsUnused:
		'Permit2 nonce değerleri tek kullanımlıktır ve herhangi bir sırayla kullanılabilir; bu değerin kullanılıp kullanılmadığı burada okunmadı.',
	SigNothingGuaranteedInReturn:
		'İmzalayana giden her çıktının alt sınırı 0: bir gerçekleşme imzalayana hiçbir şey ödemeyebilir.',
	SigWhetherPermit2MayMoveTheseTokens3:
		'Permit2 ancak takas yapanın Permit2 sözleşmesine harcama izni verdiği tokenları aktarabilir; bu burada okunmadı.',
	SigWhoOwnsTheSafe:
		'İmzalayanın Safe sahiplerinden biri olup olmadığı ve Safe’in gerekli onay sayısı (eşik) burada okunmadı.',
	SigWhetherTheNonceIsCurrent3:
		'Safe’in güncel nonce değeri burada okunmadı; ileriki bir nonce değeri daha sonra da kullanılabilir.',
	SigWhatTheDelegatecallDoesBeyondOneRun:
		'DELEGATECALL ile çalışan kod, Safe’in kendisi olarak hareket eder. Simülasyon bu kodu bir kez, tek bir bloğun durumu üzerinde çalıştırır; kodun başka durumlarda ne yapacağı ya da yaptığı değişikliklerin daha sonra neye yol açacağı bilinmiyor.',
	SigNothingComesBackToTheOfferer:
		'Emri verene hiçbir karşılık kalemi ödenmiyor: teklif edilen kalemleri emri gerçekleştiren alır, yapılan her ödeme başkalarına gider.',
	SigWhatTheItemsAreWorth:
		'Fiyatlar burada bilinmiyor: emrin verdiklerini, emri verene geri gelenlerle karşılaştırın.',
	SigWhichTokenIdsACriteriaItemCovers:
		'Bir kriter kalemi, bir Merkle kökü altındaki herhangi bir id ile (kök 0 ise herhangi bir id ile) eşleşir; hangi id’ler olduğu burada belirlenemedi.',
	SigWhetherTheCounterIsCurrent:
		'Emri verenin Seaport sözleşmesindeki sayacı (counter) burada okunmadı; sayacın artırılması emri iptal eder.',
	SigWhetherTheItemsCanMove:
		'Teklif edilen her token için emri verenin Seaport sözleşmesine (ya da conduit’e) izin vermiş olması gerekir; bu burada okunmadı.',
	SigWhatTheAppDataSays:
		'Uygulama verisi (app data), zincir dışında tutulan bir belgenin hash’idir; bu belge takasın öncesinde ve sonrasında çalışan hook’lar ve bir iş ortağı ücreti içerebilir. Belgenin içeriği ancak, burada hesaplanan hash’i imzalanan değerle aynı olan bir belgeden okunabilir (“Uygulama verisi” bölümüne bakın).',
	SigWhetherTheTokensCanMove:
		'Takas için sahibin, satılan token için CoW Protocol vault relayer sözleşmesine harcama izni vermiş olması gerekir; bu burada okunmadı.',
	SigTheOrderNeverExpires: 'Emrin maker traits alanı bir son geçerlilik zamanı belirlemiyor.',
	SigWhatTheOrderSExtensionOrInteractionsDo:
		'Emir bir uzantı (extension) ya da etkileşim çağrıları taşıyor (salt değerine işlenmiş); bunların ne yaptığı burada yorumlanmadı.',
	SigWhetherTheTokensCanMove2:
		'Emri verenin, maker asset için yönlendirici (router) sözleşmesine harcama izni vermiş olması gerekir; bu burada okunmadı.',
	UnlimitedPermit2Allowance:
		'{spender} adresi, izin süresi dolana kadar imzalayanın {token} token bakiyesinin tamamını aktarabilir.',
	AllowanceLastsUntil:
		'{until|TimeNeverLargest:{token} için verilen harcama izninin süresi dolmaz. Bitiş: {until}.|other:{token} için verilen harcama izni şu zamana kadar geçerli: {until}.}',
	SpenderCouldTakeAllOwners:
		'{spender} adresi, sahibin tokenlarının tamamını şimdi ve ileride aktarabilir.',
	SpenderCouldTakeAllHolders:
		'{spender} adresi, tokenları tutan adresin tokenlarının tamamını şimdi ve ileride aktarabilir.',
	DelegatecallRunsAsSafe:
		'{to} adresindeki kod Safe’in kendisi olarak çalışır ve Safe’in depolamasını ve varlıklarını tamamen kontrol eder.',
	DelegatecallReadsAsTokenCall:
		'Veri bir {name} çağrısı ve sıradan bir token çağrısı gibi okunuyor; ama DELEGATECALL ile çalışan, {to} adresinin kendi kodudur ve Safe olarak çalışır: bu kod {name} adıyla ne yaparsa yapsın, Safe’in depolamasını (sahiplerini, uygulama sözleşmesini) yeniden yazabilir ya da varlıklarını aktarabilir.',
	ChangesTheSafeItself:
		'İşlem Safe’in kendi {name} fonksiyonunu çağırıyor: Safe’i kimin kontrol ettiğini ya da onun adına neyin işlem yapabileceğini değiştirir.',
	OneOwnerAlone:
		'Çağrı Safe’in gerekli onay sayısını (eşik) 1 yapıyor: bundan sonra herhangi bir sahip, Safe adına her işlemi tek başına yürütebilir.',
	OneOwnerAloneAdded:
		'Çağrı Safe’in gerekli onay sayısını (eşik) 1 yapıyor: bundan sonra, çağrının eklediği sahip ({added}) dahil herhangi bir sahip, Safe adına her işlemi tek başına yürütebilir.',
	TokenSymbolDecimals: '{symbol}, {decimals} ondalık basamak',
	TokenSymbolNoDecimals: '{symbol} (ondalık basamak sayısı bildirilmedi)',
	TokenNoSymbolDecimals: 'sembol bildirilmedi, {decimals} ondalık basamak',
	TokenAnswersNeither:
		'ne symbol() ne de decimals() çağrısına yanıt veriyor: bir token olmayabilir',
	AddressNamed: '{address} ({name})',
	FormatIs: '{format}',
	AmountUnlimited: 'sınırsız',
	RawUnitsParen: '{n} (ham birim)',
	AmountAtBlock: '{amount} ({block} numaralı blokta)',
	SignedIsWholeBalance:
		'imzalanan tutar, ödeyenin {block} numaralı bloktaki bu token bakiyesinin tamamına eşit',
	BalanceUndetermined: 'belirlenemedi: token balanceOf çağrısına yanıt vermiyor',
	AuthorizationStateUnused:
		'{block} numaralı blokta kullanılmadı: authorizationState false, yani token bunu bir kez kabul eder',
	AuthorizationStateUsed:
		'{block} numaralı blokta authorizationState true: bu nonce değeri kullanıldı ya da iptal edildi, yani token bu imzayı artık kabul etmiyor.',
	AuthorizationStateUnanswered:
		'Sözleşme authorizationState(authorizer, nonce) çağrısına yanıt vermiyor: bu imzalı transferin kullanılıp kullanılmadığı belirlenemedi; sözleşme EIP-3009 standardını uygulamıyor olabilir.',
	TokenNonceCurrent: 'güncel: {nonce}, tokenın beklediği sıradaki değer',
	TokenNonceUsed:
		'Token {nonce} nonce değerini bekliyor; bu imzanın nonce değeri ({signed}) zaten kullanıldı, bu yüzden imza artık gönderilemez.',
	TokenNonceLater:
		'Token {nonce} nonce değerini bekliyor; bu imza (nonce {signed}) ancak öncekiler kullanıldıktan sonra kullanılabilir.',
	TokenNonceUnanswered:
		'Sözleşme nonces(owner) çağrısına yanıt vermiyor: bu permit biçimini uygulamıyor olabilir.',
	DomainMatches:
		'sözleşmenin kendi {getter} değeriyle eşleşiyor: istekte imzalanan domain, bu sözleşmenin kontrol ettiği domain ile aynı (imzanın tek bir zincirle sınırlı olup olmadığı domain’in kendi alanlarına göre değişir; bu, yukarıda belirtildi)',
	DomainDiffers:
		'Sözleşmenin {getter} değeri {theirs}; istekten hesaplanan değer ise {computed}: bu istek için atılan bir imza bu sözleşmede doğrulanmaz (ad, sürüm, zincir ya da sözleşme bilgilerinden en az biri farklı).',
	DomainUnanswered: 'Sözleşme {getter} çağrısına yanıt vermiyor.',
	Permit2NotApproved:
		'İmzalayanın {token} için Permit2 sözleşmesine verdiği bir harcama izni yok: o token için Permit2 sözleşmesine harcama izni veren bir işlem gönderilene kadar imza bu tokenları aktaramaz.',
	NonceCurrent: 'güncel: {nonce}',
	NonceUnused: 'kullanılmadı',
	Permit2NonceUsed:
		'{who}, bu token ve harcayan için {nonce} nonce değerini bekliyor; imzalanan nonce değeri ({signed}) artık kullanılamaz.',
	Permit2NonceLater:
		'{who}, {nonce} nonce değerini bekliyor; imzalanan nonce değeri ({signed}) henüz kullanılamaz.',
	Permit2NonceMarkedUsed:
		'{who}, bu imzanın nonce değerini kullanıldı olarak işaretledi: imza artık kullanılamaz.',
	SignerNotSafeOwner: '{signer} adresi Safe sahipleri arasında değil: Safe bu imzayı saymaz.',
	NoGetOwners: 'Doğrulayan sözleşme getOwners() çağrısına yanıt vermiyor.',
	SafeThresholdNeeded: '{n} imza gerekli',
	SafeNonceCurrent: 'güncel: {nonce}, yürütülecek sıradaki işlem',
	SafeNonceAlreadyUsed:
		'Safe’in nonce değeri {nonce}: nonce değeri {signed} olan bir işlem zaten yürütüldü, bu yüzden bu işlem artık yürütülemez.',
	SafeNonceLater:
		'Safe’in nonce değeri {nonce}: bu işlem (nonce {signed}) ancak kendisinden öncekiler yürütüldükten sonra yürütülebilir.',
	NftNotOfferers:
		'{collection} koleksiyonundaki #{id} numaralı token, emri verene değil {owner} adresine ait: bu durum sürdükçe emir gerçekleştirilemez.',
	OperatorMayMoveItems: '{operator}, emri verenin bu koleksiyondaki kalemlerini aktarabilir',
	OperatorNotApproved:
		'Emri verenin {collection} koleksiyonunda {operator} için verdiği bir izin yok: izin verilene kadar teklif edilen kalemler aktarılamaz, bu yüzden emir şu hâliyle gerçekleştirilemez.',
	OperatorUnanswered:
		'{collection} sözleşmesi isApprovedForAll çağrısına yanıt vermiyor: kalemlerin aktarılıp aktarılamayacağı bilinmiyor.',
	SeaportCancelled:
		'Emri verenin sayacı (counter) {counter}, imzalanan değer ise {signed}: Seaport bu emri artık kabul etmiyor.',
	NoGetCounter: 'Doğrulayan sözleşme getCounter() çağrısına yanıt vermiyor.',
	PartyNoCode: '{address}: {block} numaralı blokta kodu yok',
	PartyNoCodeSigner: '{address}: {block} numaralı blokta kodu yok (imzalayan)',
	PartyDelegated: '{address}: {delegate} adresine yetki devredilmiş (EIP-7702) bir hesap',
	PartyContract: '{address}: bir sözleşme ({bytes} bayt kod)',
	CodeIsPublishedHere:
		'{name}: bu, yayımlanmış {kind} sözleşmesinin ({address}) kendisi; hem kodu hem adresi yayımlananla aynı',
	CodeIsPublishedElsewhere:
		'{name}: kodu, yayımlanmış {kind} sözleşmesinin ({address}) koduyla aynı; bu kod bu adreste ayrıca oluşturuldu',
	DeadlineInDays:
		'zincirden okunan {block} numaralı blok zamanından ({time}) itibaren yaklaşık {days} gün',
	DeadlineUnderADay:
		'zincirden okunan {block} numaralı blok zamanından ({time}) itibaren bir günden az',
	WhatIsSignedUndetermined:
		'Belirlenemedi: dışa aktarılan veri, işlemin hangi zincirdeki hangi Safe için olduğunu söylemiyor (eksik: {fields}); oysa sahiplerin imzaladığı özet (digest) bu ikisi kullanılarak hesaplanır.',
	FieldsNotSigned:
		'{fields}: {n|one:hiçbir türün tanımlamadığı bir alan; bu yüzden imzalanan verinin parçası değil, ama bir sayfa onu gösterebilir|other:hiçbir türün tanımlamadığı alanlar; bu yüzden imzalanan verinin parçası değiller, ama bir sayfa onları gösterebilir}.',
	FormatNotRecognized:
		'Bu imzanın neye izin verdiğini {contract} adresindeki kod belirler: mesajın alanları yukarıda gösteriliyor, ama anlamları burada yorumlanmadı.',
	FormatNotRecognizedNoContract:
		'Bu imzanın neye izin verdiğini, imzayı kontrol eden sözleşmenin kodu belirler: mesajın alanları yukarıda gösteriliyor, ama anlamları burada yorumlanmadı.',
	DomainNoChainId:
		'Domain’de chainId yok; bu yüzden aynı imza, doğrulayan sözleşmenin bu domain’i kabul ettiği her zincirde geçerlidir.',
	DomainChainNotSigned:
		'Domain bir zincir belirtiyor, ama türü chainId içermediği için zincir imzalanmıyor: aynı imza, doğrulayan sözleşmenin bu domain’i kabul ettiği her zincirde geçerlidir.',
	OrderBuysPaidElsewhere: 'Emrin satın aldığı tutar imzalayana değil, {receiver} adresine ödenir.',
	OrderReceivesPaidElsewhere: 'Emrin aldığı tutar imzalayana değil, {receiver} adresine ödenir.',
	LibraryMultiSendCallOnly:
		'Hedefteki kod {name} (kod hash’i, safe-deployments listesinde yayımlanan hash ile aynı): Safe’in DELEGATECALL ile çağrılmak üzere yayımladığı bir kütüphane. Toplu çağrıdaki çağrıları, her biri Safe’ten yapılmak üzere art arda çalıştırır; bunlardan biri DELEGATECALL ise toplu çağrının tamamını reddeder. Safe olarak çalıştığı için yaptığı her şeyi Safe’in kendisi yapmış olur.',
	LibraryMultiSend:
		'Hedefteki kod {name} (kod hash’i, safe-deployments listesinde yayımlanan hash ile aynı): Safe’in DELEGATECALL ile çağrılmak üzere yayımladığı bir kütüphane. Toplu çağrıdaki çağrıları, her biri Safe’ten yapılmak üzere art arda çalıştırır. Safe olarak çalıştığı için yaptığı her şeyi Safe’in kendisi yapmış olur.',
	LibrarySignMessageLib:
		'Hedefteki kod {name} (kod hash’i, safe-deployments listesinde yayımlanan hash ile aynı): Safe’in DELEGATECALL ile çağrılmak üzere yayımladığı bir kütüphane. Bir mesajı Safe’in depolamasında Safe tarafından imzalanmış olarak işaretler (EIP-1271 kontrolleri için). Safe olarak çalıştığı için yaptığı her şeyi Safe’in kendisi yapmış olur.',
	LibraryCreateCall:
		'Hedefteki kod {name} (kod hash’i, safe-deployments listesinde yayımlanan hash ile aynı): Safe’in DELEGATECALL ile çağrılmak üzere yayımladığı bir kütüphane. Oluşturan adres Safe olacak şekilde bir sözleşme oluşturur. Safe olarak çalıştığı için yaptığı her şeyi Safe’in kendisi yapmış olur.',
	LibrarySafeMigration:
		'Hedefteki kod {name} (kod hash’i, safe-deployments listesinde yayımlanan hash ile aynı): Safe’in DELEGATECALL ile çağrılmak üzere yayımladığı bir kütüphane. Safe’i yayımlanmış başka bir Safe singleton sözleşmesine geçirir ve fallback handler değerini de ayarlayabilir. Safe olarak çalıştığı için yaptığı her şeyi Safe’in kendisi yapmış olur.',
	LibrarySafeToL2Migration:
		'Hedefteki kod {name} (kod hash’i, safe-deployments listesinde yayımlanan hash ile aynı): Safe’in DELEGATECALL ile çağrılmak üzere yayımladığı bir kütüphane. Safe’i, singleton sözleşmesinin L2 sürümüne geçirir. Safe olarak çalıştığı için yaptığı her şeyi Safe’in kendisi yapmış olur.',
	LibraryWithBatch:
		'{library} Toplu çağrıda {n} çağrı var ve DELEGATECALL olan yok; ne yaptıklarını simülasyon gösteriyor.',
	UnlimitedPermit2Expired:
		'İmza {token} için sınırsız harcama izni veriyor, ama bu izin okunan bloktan önce, {at} tarihinde sona erdi: bu izinle kimse hiçbir şey aktaramaz.',
	GrantHolds: '{meaning} Bu açıklama şu koşulla geçerlidir: {rests}.',
	GrantMeansPermit:
		'Bu imzayı elinde bulunduran herkes onu token sözleşmesine gönderebilir. Gönderildiğinde {owner} adresinin tokenları için {spender} adresinin harcama izni {unlimited|true:sınırsız|false:{amount} ham birim} olarak ayarlanır (mevcut bir izin varsa onun yerine geçer); harcayan bundan sonra bu tutara kadar her an token aktarabilir: harcama izninin kendi süresi dolmaz, son geçerlilik zamanı yalnızca imzanın ne zamana kadar gönderilebileceğini sınırlar.',
	GrantMeansTransferAuth:
		'{receive|true:Bu imzayı token sözleşmesine yalnızca {to} adresi (ödeme alan; receiveWithAuthorization fonksiyonunu çağıran taraf olarak) gönderebilir|false:Bu imzayı elinde bulunduran herkes onu token sözleşmesine gönderebilir}; token sözleşmesi bunun üzerine {from} adresinden {to} adresine {unlimited|true:tutar sınırı olmadan|false:{amount} ham birim} token aktarır, yalnızca bir kez: nonce değeri bundan sonra kullanılmış olur. İmza yalnızca “Şu zamandan sonra kullanılabilir” satırındaki zamandan sonra ve “Şu zamandan önce kullanılabilir” satırındaki zamandan önce gönderilebilir.',
	GrantMeansSafeMessage:
		'{safe|GrantNotNamed:Adresi belirtilmeyen Safe’in|other:{safe} adresindeki Safe’in} gerekli onay sayısı (eşik) kadar sahibi bunu imzaladığında Safe, iç mesaj için ERC-1271 isValidSignature çağrısına mesajı Safe tarafından imzalanmış sayarak yanıt verir: Safe’in bu mesaj için verdiği imzayı kabul eden her sözleşme bundan sonra buna dayanarak işlem yapar. İç mesajın ne anlama geldiğini mesajın kendisi belirtmiyor.',
	GrantMeansAuthority:
		'Bu imzayı elinde bulunduran herkes onu {at|GrantNotNamed:adresi belirtilmeyen sözleşmeye|other:{at} adresindeki sözleşmeye} gönderebilir ({function} fonksiyonu); bunun üzerine {who} adresi orada {signer|true:imzalayan|false:{owner} adresi} adına işlem yapabilir: {scope}',
	GrantMeansAuthorityRevoked:
		'Bu imzayı elinde bulunduran herkes onu {at|GrantNotNamed:adresi belirtilmeyen sözleşmeye|other:{at} adresindeki sözleşmeye} gönderebilir ({function} fonksiyonu); bunun üzerine {who} adresinin orada {signer|true:imzalayan|false:{owner} adresi} adına işlem yapma yetkisi geri alınır.',
	ScopeComet:
		'Compound III protokolünde (Comet; allowBySig, CometExt uzantısında bulunur) bir yönetici, hesabın temel varlığını ve teminatını çekebilir ve aktarabilir, hesap adına borç alabilir (Comet hasPermission).',
	ScopeMorpho:
		'Morpho Blue protokolünde yetkilendirilmiş bir adres, hesap adına varlık çekebilir, borç alabilir ve teminat çekebilir (Morpho _isSenderAuthorized).',
	ScopeAave:
		'Aave V3 protokolünde yetkiyi devralan, yetkiyi devredenin kredisine dayanarak imzalanan tutara kadar borç alabilir (kredi yetkisi devri): borç yetkiyi devredene aittir.',
	GrantMeansCancelAuth:
		'Bu imzayı elinde bulunduran herkes onu token sözleşmesine gönderebilir; token sözleşmesi bunun üzerine {authorizer} adresinin bu nonce değerini taşıyan imzalı transferini kullanılmış olarak işaretler: o imzalı transfer artık gönderilemez.',
	GrantMeansDaiAllowed:
		'Bu imzayı elinde bulunduran herkes onu token sözleşmesine gönderebilir. Gönderildiğinde {holder} adresinin tokenları için {spender} adresinin harcama izni en büyük uint256 değeri (sınırsız) olarak ayarlanır; harcayan bu izni her an kullanabilir.',
	GrantMeansDaiRevoked:
		'Bu imzayı elinde bulunduran herkes onu gönderebilir; gönderildiğinde {holder} adresinin tokenları için {spender} adresinin harcama izni 0 olur.',
	GrantMeansPermit2Allowance:
		'Bu imzayı elinde bulunduran herkes, imzanın son geçerlilik zamanına kadar onu Permit2 sözleşmesine gönderebilir. Permit2 bunun üzerine, harcama izninin süresi dolana kadar, {spender} adresinin Permit2 üzerinden imzalayanın {token} tokenlarından {unlimited|true:tutar sınırı olmadan|false:en fazla {amount} ham birim} aktarmasına izin verir; her transfer izni azaltır{largest|true:, ancak sınırsız bir izin hiçbir zaman azaltılmaz|false:}.',
	GrantMeansPermit2Transfer:
		'Bu imzayı yalnızca {spender} adresi, son geçerlilik zamanına kadar ve yalnızca bir kez, imzalayanın {token} tokenlarından {unlimited|true:tutar sınırı olmadan|false:en fazla {amount} ham birim} kendi seçtiği bir adrese aktarmak için kullanabilir: alıcı, imzalanan verinin parçası değil.',
	GrantMeansUniswapXRejected:
		'Reactor sözleşmesi bu emri imzalandığı hâliyle reddeder: {reasons}. Reactor sözleşmesi bu imzayı kullanamaz; bu yüzden bu imzayla hiçbir şey aktarılmaz.',
	GrantMeansUniswapX:
		'Emrin son geçerlilik zamanına kadar emri gerçekleştiren bir taraf, reactor sözleşmesi aracılığıyla emri bir kez gerçekleştirebilir: reactor sözleşmesi Permit2 üzerinden {swapper} adresinden {token} tokenlarından {unlimited|true:tutar sınırı olmadan|false:en fazla {amount} ham birim} alır ve emri gerçekleştirene verir; emri gerçekleştiren de aynı işlem içinde şunları ödemek zorundadır: {pays}. Çıktılardan biri bile eksik ödenirse gerçekleşmenin tamamı başarısız olur (revert). Bu sınırlar içinde tutarlar, emrin ne zaman gerçekleştirildiğine{cosigner|true: ve ortak imzalayana|false:} bağlıdır.',
	UniswapXPays:
		'{unlimited|true:sınırsız bir tutar|false:en az {amount} ham birim} (token: {token}; alıcı: {to})',
	UniswapXPaysNothing: 'hiçbir şey (emrin çıktısı yok)',
	UxRejectInputAbove: 'girdinin başlangıç tutarı bitiş tutarından yüksek (IncorrectAmounts)',
	UxRejectOutputBelow: 'bir çıktının başlangıç tutarı bitiş tutarından düşük (IncorrectAmounts)',
	UxRejectBothDecay: 'hem girdinin hem de bir çıktının azalma eğrisi var (InputAndOutputDecay)',
	UxRejectEndBeforeStart:
		'azalmanın bitiş zamanı başlangıç zamanından önce (OrderEndTimeBeforeStartTime)',
	UxRejectDeadlineBeforeEnd:
		'emrin son geçerlilik zamanı azalmanın bitiş zamanından önce (DeadlineBeforeEndTime)',
	UxRejectCurve: 'bir azalma eğrisinde 16’dan fazla nokta var (InvalidDecayCurve)',
	UxRejectReactor:
		'emir, reactor olarak harcayanı değil {reactor} adresini belirtiyor (InvalidReactor)',
	UxRejectToken: 'imzalanan transferdeki token {signed}, emrin girdisi olan token ise {input}',
	UxRejectAmount:
		'imzalanan transfer en fazla {signed} ham birim, emrin en büyük girdisi ise {input} ham birim',
	UxRejectNonce: 'imzalanan nonce değeri emrin nonce değeri değil',
	UxRejectDeadline: 'imzalanan son geçerlilik zamanı emrin son geçerlilik zamanı değil',
	UxRejectedNotFillable:
		'{reasons^}. Emrin gösterdiği, yürütülebilecek olanla aynı değil: reactor sözleşmesi transferi emirden kendisi oluşturur ve kontrol eder; bu yüzden bu imza bu emir için kullanılamaz.',
	GrantMeansSafeTx:
		'Bu imza, bir sahibin tam olarak bu işleme (bu nonce değeriyle) verdiği onaydır. Yeterli sayıda sahip onay verdiğinde (Safe’in gerekli onay sayısı, yani eşik) işlemi herkes yürütebilir; Safe de {to} adresini {delegate|true:DELEGATECALL ile çağırır|false:çağırır}{data|true: (yukarıdaki veriyle)|false:}{paid|true:, ardından bir gaz iadesi öder (alıcı: {receiver}; tutar: {refund})|false:}.',
	GrantMeansSeaportRestricted:
		'{offerer|true:Emri veren|false:Zone’un kendisi} ya da {zone} zone sözleşmesinin kabul ettiği herhangi biri, emir geçerli olduğu sürece emri gerçekleştirebilir (kısıtlı bir emir: Seaport tanımında FULL_RESTRICTED ve PARTIAL_RESTRICTED) ve teklif edilen her kalemi emri verenden alır; yeter ki her karşılık kalemi aynı gerçekleşme içinde kendi alıcısına ödensin.',
	GrantMeansSeaportOpen:
		'Emir geçerli olduğu sürece emri gerçekleştiren taraf (herhangi biri olabilir: emir türü bunu kısıtlamıyor) teklif edilen her kalemi emri verenden alır; yeter ki her karşılık kalemi aynı gerçekleşme içinde kendi alıcısına ödensin.',
	GrantMeansCowSell:
		'Solver’lar, emrin süresi dolana kadar bu emrin takasını gerçekleştirebilir: {sell} tokenlarından en fazla {sell_amount} ham birim (artı en fazla {fee} ham birim ücret) satılır, karşılığında {buy} tokenlarından en az {buy_amount} ham birim alınır ve {owner|true:emrin sahibine|false:{to} adresine} ödenir.',
	GrantMeansCowBuy:
		'Solver’lar, emrin süresi dolana kadar bu emrin takasını gerçekleştirebilir: {buy} tokenlarından tam {buy_amount} ham birim alınır ve {owner|true:emrin sahibine|false:{to} adresine} ödenir; karşılığında {sell} tokenlarından en fazla {sell_amount} ham birim (artı en fazla {fee} ham birim ücret) satılır.',
	GrantMeansCowKindUnknown:
		'Emrin türü {kind}; bu ne sell ne de buy: takas sözleşmesi bu emri reddeder.',
	GrantMeansOneInchExtension:
		'Emri gerçekleştirebilecek taraf (yukarıya bakın), emrin süresi dolana kadar, emri gerçekleştirenin varlığı karşılığında emri verenin varlığını alabilir; emrin tutarları değiştirebilen bir uzantısı (extension) var, bu yüzden imzalanan takas oranı bir sınır değil (aşağıya bakın).',
	GrantMeansOneInch:
		'Emri gerçekleştirebilecek taraf (yukarıya bakın), emrin süresi dolana kadar, imzalanan takas oranıyla, emri gerçekleştirenin varlığı karşılığında emri verenin varlığını alabilir; emir kısmi gerçekleşmeyi yasaklamıyorsa, kısmi bir gerçekleşme orantılı bir kısmı alır.',
	RestsEip2612: 'token sözleşmesi EIP-2612 standardını, standartta belirtildiği gibi uygular',
	RestsEip3009: 'token sözleşmesi EIP-3009 standardını, standartta belirtildiği gibi uygular',
	RestsSafeFallbackHandler:
		'bu Safe’in fallback handler sözleşmesi, Safe projesinin yayımladığı hâliyle CompatibilityFallbackHandler sözleşmesidir',
	RestsPublishedSource: 'sözleşme bunu, yayımlanmış kaynak kodunda olduğu gibi uygular',
	RestsDaiPermit:
		'token sözleşmesi DAI permit biçimini uygular (allowed: en büyük uint256 değeri, aksi hâlde 0; expiry 0: süresi dolmaz)',
	RestsPermit2Allowance:
		'doğrulayan sözleşme, yayımlandığı hâliyle Permit2 sözleşmesidir (AllowanceTransfer)',
	RestsPermit2Signature:
		'doğrulayan sözleşme, yayımlandığı hâliyle Permit2 sözleşmesidir (SignatureTransfer)',
	RestsNotPermit2:
		'doğrulayan sözleşme Permit2 gibi davranır; buradaki doğrulayan sözleşmenin adresi ise Permit2 için standart adres değil (risklere bakın)',
	RestsUniswapX:
		'harcayan, UniswapX tarafından yayımlandığı hâliyle {reactor} sözleşmesidir ve UniswapX listesinde zincir kimliği {chain} olan ağ için verilen adrestedir (Elume listesi; oradaki kodun bu reactor sözleşmesi olduğu burada kontrol edilmedi){canonical|true:|false:; ayrıca doğrulayan sözleşme Permit2 gibi davranır, buradaki doğrulayan sözleşmenin adresi ise Permit2 için standart adres değil (risklere bakın)}',
	RestsSafeVersion:
		'doğrulayan adresteki Safe, yayımlanmış bir Safe 1.1.1 ya da daha yeni bir sürümdür',
	RestsSeaport: 'doğrulayan sözleşme, yayımlandığı hâliyle Seaport sözleşmesidir',
	RestsNotSeaport:
		'doğrulayan sözleşme Seaport gibi davranır; buradaki doğrulayan sözleşmenin adresi ise Seaport için standart adres değil (risklere bakın)',
	RestsCow:
		'doğrulayan sözleşme, yayımlandığı hâliyle CoW Protocol takas sözleşmesidir (settlement; GPv2Order)',
	RestsNotCow:
		'doğrulayan sözleşme CoW Protocol takas sözleşmesi gibi davranır; buradaki doğrulayan sözleşmenin adresi ise bu sözleşme için standart adres değil (risklere bakın)',
	RestsOneInch:
		'doğrulayan sözleşme 1inch yönlendirici sözleşmesidir ve maker traits alanının düzeni, protokolün yayımladığı MakerTraitsLib kütüphanesinin tanımladığı gibidir (kaynak kodundan okundu, zincirdeki kodla karşılaştırılmadı)',
	RestsNotOneInch:
		'doğrulayan sözleşme 1inch yönlendirici sözleşmesi gibi davranır; buradaki doğrulayan sözleşmenin adresi ise bu sözleşme için standart adres değil (risklere bakın)',
	OrderPaysTheOfferer:
		'Emir, verdiği {n} öğe karşılığında, imzalandığı haliyle emri verene {back} ödüyor. Fiyatlar burada bilinmiyor: öğelerin değerini bu tutarla karşılaştırın.',
	SigDeadlineFarOff:
		'İmzanın son tarihi {time}: o zamana kadar, nonce değeri kullanılmadıkça her an gönderilebilir.',
	CancelPermitNonce:
		'Gönderilene kadar bu imza son tarihine kadar kullanılabilir. Harcama iznini 0 yapmak onu iptal etmez: bu, sahibinin permit nonce değerini olduğu gibi bırakır ve imza sonrasında yine gönderilebilir. Onu yalnızca o nonce değerini tüketmek iptal eder: sahibinin aynı nonce için başka bir permit’ini göndermek (EIP-2612 ve DAI, bir permit’i iptal eden bir fonksiyon tanımlamaz).',
	CancelPermit2Allowance:
		'Gönderilene kadar bu imza son tarihine kadar kullanılabilir. Permit2 iznini geri almak (approve ile 0 ya da lockdown) onu iptal etmez: ikisi de imzalandığı nonce değerini değiştirmez ve sonradan gönderilirse izin yeniden ayarlanır. İmzalayanın hesabından gönderilen Permit2 {function} çağrısı, o nonce değerini ilerleterek onu iptal eder.',
	CancelPermit2Unordered:
		'Kullanılana kadar bu imza, hangi izin geri alınırsa alınsın son tarihine kadar kullanılabilir. İmzalayanın hesabından gönderilen Permit2 {function} çağrısı, nonce değerini kullanılmış olarak işaretleyerek onu iptal eder.',
	SafeModuleActsAlone:
		'Çağrı, {module} adresini Safe’in modülü olarak etkinleştiriyor: bundan sonra bu adres, hiçbir sahibin imzası olmadan Safe adına herhangi bir işlem yürütebilir (execTransactionFromModule) ve Safe’in tuttuğu her şeyi taşıyabilir; modül devre dışı bırakılana kadar.',
	UxEveryOutputToOthers:
		'Her çıktı imzalayan dışında bir adrese ödüyor, hiçbiri imzalayana değil: {outputs}.',
	UxOutputTo: '{token} token’ından en az {amount}, {to} adresine',
	FormatNotContractDetail:
		'Mesaj {what} biçiminde, ama alanı (domain) {what} için kanonik sözleşmeyi değil {at} adresini gösteriyor. Bu imzanın orada ne yapacağına yalnızca {at} adresindeki kod karar verir.',
	RecipientNotSigned:
		'İmza kullanıldığında token’ların nereye gideceğine harcayıcı ({spender}) karar verir.',
	WitnessSigned: 'bir {kind}, yukarıdaki mesajda gösteriliyor',
	WitnessNotInterpreted:
		'Witness ({kind}) transferle birlikte imzalanır; neyi taahhüt ettiği (bir emir, çıktıları, alıcıları) harcayıcının koduna bağlıdır ve burada yorumlanmaz.'
} satisfies Partial<Record<MsgKey, Template>>;

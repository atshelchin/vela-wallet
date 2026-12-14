/**
 * Çekirdek mesajları, rows: her id'nin Türkçe şablonu. `TR` (`../tr.ts`) içine yayılır; oradaki
 * `satisfies Templates` her id'nin yazılmış olmasını sağlar. Bu dosya yalnızca Türkçe yazarındır
 * (docs/locales.md).
 *
 * Ek kuralı: bir slottan sonra hiçbir ek gelmez. Hâl eki bir Türkçe baş isme eklenir
 * ("{to} adresine", "{token} sözleşmesi", "{amount} tutarında"), ya da değer bir etiketin
 * ardından durur ("alıcı: {to}", "token: {token}"). İmzadan gelen zamanlar (`until`, `deadline`,
 * açık artırmanın `from` / `to` değerleri) iç içe bir ifade olarak gelir ve "hiçbir zaman (…)"
 * olabilir: bu yüzden "… tarihine kadar" değil, "bitiş: {until}" biçiminde yazılır.
 */
import type { MsgKey, Template } from '../types.ts';

export const TR_ROWS = {
	ElumeTokenList: 'Elume token listesi ({issuer})',
	TemplateUnlimitedInEffect: 'fiilen sınırsız ({amount})',
	TemplateUsesOwn: 'tutarlarda tokenın kendi ondalık basamak sayısı kullanılıyor',
	TemplateUsesListed:
		'tutarlarda listedeki ondalık basamak sayısı kullanılıyor (tokenın kendi ondalık basamak sayısı bilinmiyor)',
	TemplateSymbolDiffers:
		'{per} kaydında token sembolü {listed} olarak geçiyor; tokenın kendi symbol() fonksiyonu ise {own} yanıtını veriyor. İki değer de olduğu gibi gösteriliyor; {uses}.',
	TemplateDecimalsDiffers:
		'{per} kaydında tokenın ondalık basamak sayısı {listed} olarak geçiyor; tokenın kendi decimals() fonksiyonu ise {own} yanıtını veriyor. İki değer de olduğu gibi gösteriliyor; {uses}.',
	UnixTimeRaw: 'unix zamanı {n}',
	TemplateSend: '{to} adresine {amount} gönderim',
	TemplateSendFrom: '{from} adresinden {to} adresine {amount} gönderim',
	TemplateAllow: '{spender} adresine {amount} harcama izni verilmesi',
	TemplateRaise: '{spender} adresinin harcama izninin {amount} artırılması',
	TemplateLower: '{spender} adresinin harcama izninin {amount} azaltılması',
	TemplatePermit:
		'{owner} adresinin permit imzasının gönderilmesi: bu imzayla {spender} adresi {amount} harcayabilir; {deadline|TimeNeverLargest:imza her an gönderilebilir (son geçerlilik zamanı: {deadline})|TimeAt:imza {deadline} tarihine kadar (bu an dahil) gönderilebilir|TimeLargestDate:imza {deadline} tarihine kadar (bu an dahil) gönderilebilir|other:imzanın gönderilebileceği son an (bu an dahil): {deadline}}',
	TemplateSentence: '{per} kaydına göre: {action}',
	TokenTemplateSays:
		'{sentence}. Token bilgisi listeden, fonksiyonun adı ERC-20 standardından geliyor. Çağrının gerçekte ne yaptığını tokenın kodu belirler.',
	TokenTemplateSaysDiffers:
		'{sentence}. Token bilgisi listeden, fonksiyonun adı ERC-20 standardından geliyor. Çağrının gerçekte ne yaptığını tokenın kodu belirler; {disagreements}',
	CreatorDiffersCalled:
		'Sourcify, oluşturan adres (oluşturma işlemini gönderen) olarak {deployer} adresini gösteriyor; Blockscout ise oluşturucu (oluşturmayı yürüten, yani işlemin çağırdığı adres) olarak {creator} adresini gösteriyor',
	CreatorDiffersInside:
		'Sourcify, oluşturan adres (oluşturma işlemini gönderen) olarak {deployer} adresini gösteriyor; Blockscout ise oluşturucu (sözleşmeyi işlemin içinde oluşturan adres) olarak {creator} adresini gösteriyor',
	ProfileOfDeployer: 'oluşturan adres {address}: {says}',
	DecodedWithRouterSignature:
		'Uniswap tarafından yayımlanan {signature} fonksiyon imzasıyla çözümlendi: buradaki kod, Elume kayıtlarında bu adres için bulunan Universal Router {version} kodu',
	NoCandidateSignatureFits:
		'Veritabanında bu seçici için bulunan imzaların hiçbiri bu baytları okuyamıyor; bu yüzden argümanlar gösterilemiyor.',
	SeveralSignaturesFit:
		'Şu imzaların her biri bu çağrı verisini farklı biçimde çözümlüyor: {signatures}. Sözleşmenin hangisini kullandığı bilinmiyor; ilki gösteriliyor.',
	DecodedWithDatabaseSignature:
		'4byte.sourcify.dev sitesindeki bir imzayla çözümlendi; bu imzada parametre adları yok. 4 baytlık bir seçici, aynı baytları farklı okuyan başka imzalara da ait olabilir.',
	BytesAfterArguments:
		'Argümanlardan sonra {n} bayt daha var: bu baytlar çözümlenen argümanların hiçbirini değiştirmez, ama çağrılan sözleşme bunları okuyabilir (arayüzler sona genellikle bir referans etiketi ya da ERC-2771 gönderen adresini ekler)',
	RouterCommandsV2:
		'Doğrulanmış kaynak kodu bu sözleşmenin adını UniversalRouter olarak verdiği için komutlar Uniswap komut tablosuna göre okundu; ABI’si yönlendiricinin v2 ya da sonraki bir sürüm olduğunu gösteriyor. Sözleşme kodunun, komutları Uniswap kodundaki gibi işleyip işlemediği burada kontrol edilmedi.',
	RouterCommandsUnknownVersion:
		'Doğrulanmış kaynak kodu bu sözleşmenin adını UniversalRouter olarak verdiği için komutlar Uniswap komut tablosuna göre okundu; yönlendiricinin sürümü belirlenemedi, bu yüzden yalnızca bütün sürümlerin ortak komutları okundu. Sözleşme kodunun, komutları Uniswap kodundaki gibi işleyip işlemediği burada kontrol edilmedi.',
	ForwardingRestsOnSignature:
		'{schema^}. Bu okuma, sözleşmenin fonksiyon imzasının söylediğini yaptığı varsayımına dayanır: gerçekte neyin çalıştığını kodu belirler.',
	ForwardedDelegatecall:
		'{n}. çağrı {target} adresine delegatecall yapıyor: o kod bu sözleşmenin depolaması ve varlıklarıyla çalışır, yani bu sözleşmenin yapabildiği her şeyi yapabilir.',
	ForwardedDelegatecallItself:
		'{n}. çağrı sözleşmenin kendisine delegatecall yapıyor: o kod bu sözleşmenin depolaması ve varlıklarıyla çalışır, yani bu sözleşmenin yapabildiği her şeyi yapabilir.',
	V4ActionsByNameOnly: '{number}. {name}: eylemlerin parametreleri burada çözümlenmedi.',
	RouterCommandByte: 'komut {byte}',
	SchemaMulticall: 'multicall: her öğe, sözleşmenin kendisine yapılan bir çağrı',
	SchemaMulticallDeadline:
		'son geçerlilik zamanı olan multicall: her öğe, sözleşmenin kendisine yapılan bir çağrı',
	SchemaMulticallBlockHash:
		'blok hash’i kontrollü multicall: her öğe, sözleşmenin kendisine yapılan bir çağrı',
	SchemaAggregate: 'Multicall aggregate: her öğe, kendi hedefine yapılan bir çağrı',
	SchemaTryAggregate: 'Multicall tryAggregate: her öğe, kendi hedefine yapılan bir çağrı',
	SchemaAggregate3: 'Multicall3 aggregate3: her öğe, kendi hedefine yapılan bir çağrı',
	SchemaAggregate3Value:
		'Multicall3 aggregate3Value: her öğe, kendi hedefine değer (value) de gönderen bir çağrı',
	SchemaExecute: 'akıllı hesap execute: hedefe değer (value) de gönderen tek bir çağrı',
	SchemaExecuteBatch: 'akıllı hesap executeBatch: her hedefe bir çağrı',
	SchemaExecuteBatchValue:
		'akıllı hesap executeBatch: her hedefe değer (value) de gönderen bir çağrı',
	SchemaExecuteBatchItems:
		'akıllı hesap executeBatch: her öğe için değer (value) de gönderen bir çağrı',
	SchemaErc7579: 'ERC-7579 / ERC-7821 execute: yürütme moduna göre çağrılar',
	SchemaSafeModule:
		'Safe modülü üzerinden yürütülen işlem: Safe’in bir modülün yetkisiyle yaptığı tek bir çağrı',
	SchemaMultiSend: 'Safe MultiSend: art arda çalışan, paketlenmiş çağrılar',
	SchemaSafeExec:
		'Safe execTransaction: sahiplerinin imzaları doğrulandığında Safe’in yaptığı tek bir çağrı',
	RequestText: '{text}',
	MessageMentions:
		'Metinde şunlar geçiyor: {what}. Mesaj imzası kendi başına hiçbir varlığı aktarmaz; doğrulayan tarafın bu imzayla ne yapacağı istekten anlaşılmıyor.',
	MentionsAddress: 'bir adres',
	MentionsAmount: 'bir tutar',
	MentionsWording: 'transfer ya da harcama izni ifadeleri',
	SiweFieldsRead:
		'Mesaj, Ethereum ile giriş (EIP-4361) biçiminde; alanları aşağıda standardın belirlediği sırayla okunuyor. Mesajın belirttiği alan adı, imzayı isteyen siteyle karşılaştırılmadı (o siteyi yalnızca cüzdan görür).',
	SiweFieldsNotRead:
		'İlk satır Ethereum ile giriş (EIP-4361) biçiminde, ama sonraki satırlar standardın belirlediği sırada değil (2. satırda hesap, 3. satır boş, ardından 4. satırda “URI: ”; ya da tek satırlık bir açıklama ve boş bir satırdan sonra 6. satırda), bu yüzden alanları okunmadı. Mesajın belirttiği alan adı, imzayı isteyen siteyle karşılaştırılmadı.',
	SiweDomainIsClaim:
		'Mesaja göre imzayı {domain} alan adı istiyor. Cüzdan bunu, imzayı gerçekte isteyen siteyle karşılaştırır (EIP-4361); Elume o siteyi göremez, bu yüzden bu alan adı yalnızca mesajın beyanıdır.',
	AppDataNoDocumentZero: 'yok: hash’i sıfır olan bir belge olamaz',
	AppDataZeroIsEmpty:
		'Okunacak belge yok: CoW hizmetleri kendi kuralları gereği sıfır değerli bir appData’yı boş belge sayar (bu, emrin imzasından anlaşılan bir şey değil).',
	AppDataNotAtApi:
		'Bu belge CoW API’sinde yok. Bir emrin uygulama verisi (app data) belgesi API’ye genellikle imzadan sonra, emirle birlikte ulaşır; o zamana kadar belge imzayı isteyen sayfadadır. Belge yukarıya (uygulama verisi alanına) yapıştırılabilir; hash’i imzalanan appData ile aynıysa kullanılır.',
	AppDataNoneAvailable:
		'Hash’i imzalanan appData ile aynı olan bir belge elde edilemedi. Belge yukarıya (uygulama verisi alanına) yapıştırılabilir; hash’i imzalanan appData ile aynıysa kullanılır.',
	AppDataHooksUndetermined:
		'{why} Hash’i imzalanan appData ile aynı olan bir belge okunana kadar hook’lar (takasın öncesinde ve sonrasında çalışan çağrılar) ve iş ortağı ücreti belirlenemez: bu, olmadıkları anlamına gelmez.',
	AmountLargest: 'sınırsız (en büyük uint{bits})',
	AmountUnlimitedInEffect: '{n}: fiilen sınırsız (2^128 ham birim ya da daha fazla)',
	AmountRawUnread: '{n} (ham birim; tokenın ondalık basamak sayısı burada okunmadı)',
	AmountInTokenUnits:
		'{amount} ({raw} ham birim; ondalık basamak sayısı {decimals}, token sözleşmesinin yanıtına göre)',
	TokenPerList:
		'{symbol}, {decimals} ondalık basamak: token okunana kadar Elume token listesine göre ({issuer})',
	TokenSymbolDiffersFromList:
		'{address} adresindeki sözleşme sembol olarak {own} yanıtını veriyor; Elume token listesinde ({issuer}) bu ağda aynı adres için {symbol} kayıtlı.',
	AcceptsLessThanReturned:
		'Çağrının {name} değeri alınan tokenın birimindeyse, kabul ettiği en düşük tutar {least}; bu çalıştırmada dönen tutar {returned}.',
	GrantNotNamed: 'belirtilmedi',
	GrantFromTheStart: 'en baştan (validAfter 0)',
	GrantBytes: '{n} bayt',
	GrantTheSigner: 'imzalayan',
	GrantYes: 'evet',
	GrantNoRevoked: 'hayır: yetki geri alınır',
	GrantTrue: 'true',
	GrantFalse: 'false',
	GrantExpiryZero: 'süresi dolmaz: expiry 0, bir son geçerlilik zamanı olmadığı anlamına gelir',
	GrantExpirationZero: 'ayarlandığı bloğun sonunda (expiration 0)',
	GrantAddressTheSigner: '{address} (imzalayan)',
	GrantUniswapXReactor: '{address} (UniswapX {reactor} sözleşmesi)',
	GrantOfToken: '{amount} (token: {token})',
	GrantGivesAtFirstDecay:
		'önce {n}; ardından azalma eğrisi boyunca ve taban ücretle birlikte değişir, en yüksek değeri hiçbir zaman aşmaz',
	GrantGivesAtFirstRising: 'önce {n}; açık artırma ilerledikçe en yüksek değere çıkar',
	GrantOutput: 'en az {amount} (token: {token}), alıcı: {to}',
	GrantOutputStarting: 'en az {amount} (token: {token}; başlangıç: {start}), alıcı: {to}',
	GrantAuction: 'başlangıç: {from}, bitiş: {to}',
	GrantExclusiveFillerAlone:
		'{until|TimeNeverLargest:yalnızca {filler} adresi; ayrıcalığın bitişi: {until}|other:yalnızca {filler} adresi (bitiş: {until})}',
	GrantExclusiveFillerOverride:
		'{until|TimeNeverLargest:{filler} adresi; ayrıcalığın bitişi: {until}; başkaları emri ancak her çıktıya {bps} baz puan fazla ödeyerek gerçekleştirebilir|other:{filler} adresi (bitiş: {until}); o zamana kadar başkaları emri ancak her çıktıya {bps} baz puan fazla ödeyerek gerçekleştirebilir}',
	GrantCosigner:
		'{cosigner}: emir gerçekleşirken açık artırmanın ne zaman ilerleyeceğini ve emri önce kimin gerçekleştirebileceğini belirler, tutarları da iyileştirebilir; bunların hiçbiri burada imzalanmıyor',
	GrantGasAdjustment:
		'tutarlar, {wei} wei değerinden başlayarak, yukarıdaki sınırlar içinde taban ücretle birlikte değişir',
	GrantValidationContract:
		'{address}: her gerçekleşmeden önce sorulur; bir gerçekleşmeyi reddedebilir, ama token aktaramaz',
	GrantSignedTransfer: 'en fazla {amount} (token: {token})',
	GrantIdent: '{ident}',
	GrantAmount: '{amount}',
	SafeDataSelector: '{n} bayt, fonksiyon seçicisi {selector}',
	SafeDataShort: '{n} bayt (bir seçiciden kısa)',
	SafeOperationInvalid: '{n}: geçerli bir operation değeri değil (0: CALL, 1: DELEGATECALL)',
	WhoeverExecutesIt: 'işlemi yürüten taraf, kim olursa olsun',
	RefundAtLeastEth:
		'en az baseGas × gaz fiyatı = {wei} wei (yürüten bu gaz fiyatını öderse; üst sınırı yürütenin gaz fiyatıdır), artı yürütmenin kullandığı gaz × gaz fiyatı, ETH olarak',
	RefundAtLeastToken:
		'en az baseGas × gaz fiyatı = {n} ham birim (token: {token}), artı yürütmenin kullandığı gaz × gaz fiyatı (yürütenin gaz fiyatıyla sınırlı değil)',
	SafeRefundPaidTo: 'Safe öder; alıcı: {receiver}; tutar: {refund}',
	SafePaysRefund:
		'İşlem yürütüldüğünde Safe’in varlıklarından ödeme yapılır; alıcı: {receiver}, tutar: {refund}. Çağrı başarısız olsa bile bu ödeme yapılır.',
	SafePaysRefundNamed:
		'İşlem yürütüldüğünde Safe’in varlıklarından ödeme yapılır; alıcı: {receiver}, tutar: {refund}. Çağrı başarısız olsa bile bu ödeme yapılır. Alıcı işlemde belirtildiği için ödeme, işlemi kim yürütürse yürütsün bu alıcıya gider.',
	PaymentsToOthers:
		'{n} karşılık kalemi emri verene değil, şu adreslere gidiyor: {to} (ücretler ve telif ücretleri böyle görünür; varlıkların başka yere yönlendirilmesi de böyle görünür).',
	RecipientOfItems: '{address} ({n} kalem)',
	AllowanceEmptyReturn:
		'belirlenemedi: {token} sözleşmesi izin tutarı olarak hiçbir değer döndürmüyor (boş yanıt)',
	BatchCall: '{to} adresine {op}',
	BatchCallWithValue: '{to} adresine {op}, {amount} ({wei} wei)',
	BatchCallNoData: '{call}, veri yok',
	BatchCallData: '{call}, {n} bayt veri (seçici {selector})',
	BatchCallDelegate:
		'{call}, {n} bayt veri (seçici {selector}): {to} adresinin kodu Safe’in kendisi olarak çalışır ve Safe’in depolamasını ve varlıklarını tamamen kontrol eder (DELEGATECALL); bu seçicinin bir token ABI’sindeki adı burada geçerli değildir',
	BatchCallDataSays: '{call}, {n} bayt veri (seçici {selector}): {effects}',
	SeaportFullOpen: 'yalnızca tamamı gerçekleştirilebilir; herkes gerçekleştirebilir',
	SeaportPartialOpen: 'kısmen de gerçekleştirilebilir; herkes gerçekleştirebilir',
	SeaportFullRestrictedOfferer:
		'yalnızca tamamı gerçekleştirilebilir; kısıtlı: emri veren gerçekleştirir ya da zone’un izniyle gerçekleştirilir (bir zone herkese izin verebilir)',
	SeaportPartialRestrictedOfferer:
		'kısmen de gerçekleştirilebilir; kısıtlı: emri veren gerçekleştirir ya da zone’un izniyle gerçekleştirilir (bir zone herkese izin verebilir)',
	SeaportFullRestrictedZone:
		'yalnızca tamamı gerçekleştirilebilir; kısıtlı: zone’un kendisi gerçekleştirir ya da onun izniyle gerçekleştirilir, emri verenin gerçekleştirmeleri de buna dahil (bir zone herkese izin verebilir)',
	SeaportPartialRestrictedZone:
		'kısmen de gerçekleştirilebilir; kısıtlı: zone’un kendisi gerçekleştirir ya da onun izniyle gerçekleştirilir, emri verenin gerçekleştirmeleri de buna dahil (bir zone herkese izin verebilir)',
	SeaportContractOrder: 'sözleşme emri',
	SeaportUnknownOrderType: 'bilinmiyor',
	SeaportNoConduit: 'yok: kalemleri Seaport kendisi aktarır',
	SeaportThroughConduit: '{key}: kalemler bu conduit üzerinden aktarılır',
	SeaportItemNative: 'yerel coin (Ethereum ağında ETH)',
	SeaportItemCriteria: '{standard}, bir kriter köküne (criteria root) uyan herhangi bir id',
	SeaportItemUnknown: 'bilinmeyen bir kalem türü',
	SeaportWei: '{n} wei ({eth})',
	SeaportAmountMoving: 'başlangıçta {start}, sonda {end} (arada değişir)',
	SeaportItem: '{kind}, token: {token}, miktar: {amount}',
	SeaportItemId: '{kind}, token: {token}, id ya da kriter: {id}, miktar: {amount}',
	SeaportItemTo: '{kind}, token: {token}, miktar: {amount}, alıcı: {to}',
	SeaportItemIdTo: '{kind}, token: {token}, id ya da kriter: {id}, miktar: {amount}, alıcı: {to}',
	CowSell: 'satış',
	CowBuy: 'alış',
	GrantQuoted: '{text}',
	CowProceedsOwner: 'emrin sahibi (receiver 0)',
	CowBalances: '{sell} / {buy}',
	GrantOfAsset: '{amount} (token: {asset})',
	OneInchProceedsMaker: 'emri veren (receiver 0)',
	OneInchNeverExpires: 'süresi dolmaz (expiration 0)',
	OneInchAnyoneFills: 'herkes',
	OneInchOnlySuffix: 'yalnızca sonu şu olan bir adres: {suffix}',
	GrantList: '{items}',
	OneInchNoPartialFills: 'kısmen gerçekleştirilemez',
	OneInchMultipleFills: 'birden çok kez gerçekleşebilir',
	OneInchPreInteraction: 'gerçekleşmeden önceki etkileşim çağrısı',
	OneInchPostInteraction: 'gerçekleşmeden sonraki etkileşim çağrısı',
	OneInchEpochManager: 'epoch yöneticisi kontrolü',
	OneInchHasExtension: 'uzantısı (extension) var',
	OneInchUsesPermit2: 'Permit2 kullanır',
	OneInchUnwrapsWeth: 'WETH tokenlarını ETH olarak öder (unwrap)',
	DisplayRows: '{rows}',
	DisplayRow: '{label}: {value}',
	DisplayThresholdAmount: '{message} {symbol}',
	GrantRows: '{rows}',
	GrantRow: '{label}: {value}',
	EthStaysInAccount:
		'hesapta kalır: başka bir adresin hesaba gönderdiği 1 ETH, çağrıdan sonra hâlâ hesapta (deneme çağrısıyla sınandı)',
	EthRefusedByAccount:
		'reddedilir: hesap yetki devredilen adresin kodunu çalıştırmaya başladıktan sonra, hesaba yapılan düz bir 1 ETH transferi başarısız oluyor (deneme çağrısıyla sınandı)',
	EthForwardedGone:
		'Hesap {delegate} adresinin kodunu çalıştırmaya başladıktan sonra, başka bir adresin hesaba gönderdiği 1 ETH hesapta kalmıyor: hesaptan çıkıp gidiyor. Bir süpürücü (sweeper) böyle çalışır; paranın nereye gideceğini kim kontrol ediyorsa, hesaba gelen her şeyi o alır (deneme çağrısıyla sınandı).',
	EthForwardedTo:
		'Hesap {delegate} adresinin kodunu çalıştırmaya başladıktan sonra, başka bir adresin hesaba gönderdiği 1 ETH hesapta kalmıyor: {to} adresine gidiyor. Bir süpürücü (sweeper) böyle çalışır; paranın nereye gideceğini kim kontrol ediyorsa, hesaba gelen her şeyi o alır (deneme çağrısıyla sınandı).',
	AddressGainedWei: '{address} (+{wei} wei)',
	AnotherAddress: 'başka bir adres',
	TokensLeaveAccount:
		'Hesapta bir miktar USDC, USDT ve WETH olduğu varsayıldı. Hesap {delegate} adresinin kodunu çalıştırırken, hesap {callers} tarafından çağrılınca hesaptan şu tokenlar çıktı: {symbols}. Hesaptaki varlıklar, hesabın anahtarı olmadan alınabiliyor (deneme çağrısıyla sınandı).',
	ControllerNamedByCode:
		'{delegate} adresinin kodunda adı geçen {controller} adresi, hesaptan hiçbir imza olmadan hesabın ETH göndermesini sağladı (kullanılan fonksiyon: {through}). Hesap {delegate} adresinin kodunu çalıştırdığı sürece, o adresi kim kontrol ediyorsa hesaptaki varlıkları da o kontrol eder (deneme çağrısıyla sınandı).',
	ControllerIsOwner:
		'Hesabın kendi sahibi olarak gösterdiği {controller} adresi, hesaptan hiçbir imza olmadan hesabın ETH göndermesini sağladı (kullanılan fonksiyon: {through}). Hesap {delegate} adresinin kodunu çalıştırdığı sürece, o adresi kim kontrol ediyorsa hesaptaki varlıkları da o kontrol eder (deneme çağrısıyla sınandı).',
	OrdersRefused:
		'reddedilir: hesabın kendisi dışındaki bir adres, hesaptan kendisine 1 wei göndermesini istediğinde hesap göndermiyor (denenen: {tried}; deneme çağrısıyla sınandı, başka fonksiyonlar ve çağıranlar denenmedi)',
	OrdersRefusedNamed:
		'reddedilir: hesabın kendisi dışındaki bir adres, hesaptan kendisine 1 wei göndermesini istediğinde hesap göndermiyor; yetki devredilen kodun adını verdiği {n} adres istediğinde de göndermiyor (denenen: {tried}; deneme çağrısıyla sınandı, başka fonksiyonlar ve çağıranlar denenmedi)',
	AnyoneMakesSend:
		'Hesabın kendisi dışındaki bir adres, hiçbir anahtar ya da imza olmadan hesabın ETH göndermesini sağladı (kullanılan fonksiyon: {through}): {delegate} adresine yetki devredildikten sonra hesaptaki varlıkları herkes alabilir (deneme çağrısıyla sınandı).',
	BatchChangesSafe:
		'{n|one:Toplu çağrıdaki bir çağrı Safe’in kendi fonksiyonuna gidiyor ({names}): bu çağrı|other:Toplu çağrıdaki bazı çağrılar Safe’in kendi fonksiyonlarına gidiyor ({names}): bu çağrılar} Safe’i kimin kontrol ettiğini ya da onun adına neyin işlem yapabileceğini değiştirir.'
} satisfies Partial<Record<MsgKey, Template>>;
